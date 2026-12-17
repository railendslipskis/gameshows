const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const QRCode = require('qrcode');
const { Server, Socket } = require('socket.io');
const hostAuth = require('./hostauth');
const store = require('./datastore');

// Aizsardzība pret avārijām: kļūda kādā socket notikuma apstrādē (piem., ja klients sūta nepareizus datus)
// nedrīkst nogāzt visu serveri — to tikai pieraksta žurnālā.
const origOn = Socket.prototype.on;
Socket.prototype.on = function (ev, fn) {
  if (typeof fn !== 'function') return origOn.call(this, ev, fn);
  return origOn.call(this, ev, function (...args) {
    try {
      const r = fn.apply(this, args);
      if (r && typeof r.catch === 'function') r.catch((e) => console.error('[socket]', ev, e && e.message));
      return r;
    } catch (e) { console.error('[socket]', ev, e && e.message); }
  });
};
process.on('unhandledRejection', (e) => console.error('[unhandled]', e && e.message));

const PORT = process.env.PORT || 3000;
const HOST_PIN = process.env.HOST_PIN || '1234';
const QUESTIONS_FILE = path.join(__dirname, 'questions.json');

const app = express();
app.set('trust proxy', true);
const server = http.createServer(app);
// Socket ziņām pietiek ar 2 MB; viktorīnas laukumu ar bildēm/audio saglabā pa HTTP (POST /api/jeopardy/board) pēc PIN pārbaudes
const ioServer = new Server(server, { maxHttpBufferSize: 2e6 });

// Drošības galvenes: pārlūks neuzmin failu tipus, lapas nevar ielikt svešā lapā (iframe)
app.use((req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'SAMEORIGIN', 'Content-Security-Policy': "frame-ancestors 'self'", 'Referrer-Policy': 'strict-origin-when-cross-origin' });
  next();
});

// ---------- Nomodā ballītes laikā ----------
// Render bezmaksas serveris aizmieg pēc ~15 min bez apmeklētājiem (un pazaudē spēles stāvokli).
// Kamēr pēdējās 3 stundās bijusi aktivitāte vai ir atvērts kāds ekrāns, serveris ik pēc 10 min pats sev „pieklauvē”.
const AWAKE_MS = 3 * 3600e3;
let lastActivity = Date.now();
const awakeUntil = () => lastActivity + AWAKE_MS;
app.use((req, res, next) => { if (req.path !== '/healthz') lastActivity = Date.now(); next(); });
ioServer.engine.on('connection', () => { lastActivity = Date.now(); });
app.get('/healthz', (req, res) => res.set('Cache-Control', 'no-store').json({ ok: true, awakeUntil: awakeUntil() }));
setInterval(() => {
  if (ioServer.engine.clientsCount > 0) lastActivity = Date.now(); // atvērts TV vai telefons = aktivitāte
  const url = process.env.RENDER_EXTERNAL_URL;
  if (url && Date.now() < awakeUntil()) fetch(url.replace(/\/$/, '') + '/healthz').catch(() => {});
}, 10 * 60e3).unref();
// Katrai spēlei savs Socket.IO kanāls, lai vairākas spēles netraucētu viena otrai
const io = ioServer.of('/jeopardy');
// 🏆 Vakara turnīrs (visām spēlēm kopīgs)
const tour = require('./turnirs')({ ioServer, HOST_PIN });

// Vecās adreses (pirms spēļu izvēles lapas) → jaunās
for (const f of ['screen.html', 'host.html', 'editor.html']) app.get('/' + f, (req, res) => res.redirect('/jeopardy/' + f));

// ---------- Sākuma lapa aiz paroles ----------
// Parole glabājas TIKAI Render vides mainīgajā HUB_PASSWORD (repozitorijs ir publisks, tāpēc kodā tās nav).
// Ja mainīgais nav iestatīts, sākuma lapu nevar atvērt neviens. Spēļu lapas (/alias/ u.c.) paliek atvērtas viesiem.
const HUB_PASSWORD = process.env.HUB_PASSWORD || '';
const HUB_FILE = path.join(__dirname, 'views', 'hub.html'); // ārpus public/, lai to nevar atvērt pa tiešo
hostAuth.configure({ pin: HOST_PIN, hubOk: (headers) => hubOk({ headers }) });
const hubToken = HUB_PASSWORD ? crypto.createHmac('sha256', HUB_PASSWORD).update('hub-access-v1').digest('hex') : null;
function hubOk(req) {
  if (!hubToken) return false;
  const m = /(?:^|;\s*)hub=([a-f0-9]{64})/.exec(req.headers.cookie || '');
  return !!m && crypto.timingSafeEqual(Buffer.from(m[1]), Buffer.from(hubToken));
}
// Minēšanas ierobežojumi: 5 kļūdas no vienas IP → 15 min bloķēts; kopā ne vairāk kā 20 kļūdas 15 minūtēs (pret daudzām IP)
const LOCK_MS = 15 * 60 * 1000, PER_IP = 5, GLOBAL = 20;
const fails = new Map(); let globalFails = [];
function limited(ip) {
  const now = Date.now();
  globalFails = globalFails.filter((t) => now - t < LOCK_MS);
  const f = (fails.get(ip) || []).filter((t) => now - t < LOCK_MS);
  fails.set(ip, f);
  if (f.length >= PER_IP) return Math.ceil((f[0] + LOCK_MS - now) / 60000);
  if (globalFails.length >= GLOBAL) return Math.ceil((globalFails[0] + LOCK_MS - now) / 60000);
  return 0;
}
function lockPage(msg = '') {
  return `<!doctype html><html lang="lv"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Spēļu vakars</title><meta name="robots" content="noindex"><meta name="theme-color" content="#120c1c"><link rel="icon" type="image/png" sizes="32x32" href="/icons/icon-32.png"><link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192.png"><link rel="apple-touch-icon" href="/icons/icon-180.png"><link rel="manifest" href="/manifest.webmanifest"><meta property="og:type" content="website"><meta property="og:site_name" content="Spēļu vakars"><meta property="og:title" content="Spēļu vakars"><meta property="og:description" content="Ballīšu spēles kompānijai: televizors ir skatuve, telefons — pults."><meta property="og:image" content="https://gameshows.onrender.com/og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><link rel="stylesheet" href="/brand.css"><style>
body{min-height:100dvh;display:flex;align-items:center;justify-content:center;padding:24px}
.box{width:100%;max-width:380px;display:flex;flex-direction:column;gap:16px;animation:k-up .5s both}
.box .onair{align-self:flex-start}
h1{margin:6px 0 0;font:400 64px/.88 var(--head);letter-spacing:-.035em}h1 em{display:block;margin-top:.26em;font:italic 300 1em/.95 var(--serif);color:var(--paper-dim);padding-left:1.05em}
p{margin:0;color:var(--paper-dim);font-family:var(--serif);font-size:18px;line-height:1.45}
input{font:700 24px var(--mono);text-align:center;letter-spacing:.35em;padding:14px;border-radius:12px;border:1.5px solid var(--rule-2);background:rgba(255,255,255,.03);color:var(--paper);outline:none}
input:focus{border-color:var(--paper)}.k-btn{height:52px;font-size:16px}
.err{color:#ff8a78;font-weight:600;min-height:1.3em;font-size:14px}</style></head><body>
<form class="box" method="post" action="/unlock"><span class="onair"><i></i>Pirms ētera</span>
<h1>Spēļu <em>vakars</em></h1><p>Studija vēl ir slēgta. Ievadi paroli, lai ieietu.</p>
<input name="pw" type="password" inputmode="numeric" autocomplete="current-password" maxlength="64" autofocus required aria-label="Parole">
<button class="k-btn solid">Ieiet studijā</button><div class="err">${msg}</div></form></body></html>`;
}
app.get(['/', '/index.html'], (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (hubOk(req)) return res.sendFile(HUB_FILE);
  res.type('html').send(lockPage());
});
app.post('/unlock', express.urlencoded({ extended: false, limit: '1kb' }), (req, res) => {
  res.set('Cache-Control', 'no-store');
  const ip = req.ip || 'unknown';
  const wait = limited(ip);
  if (wait) return res.status(429).type('html').send(lockPage(`Pārāk daudz mēģinājumu. Mēģini pēc ${wait} min.`));
  const pw = String((req.body && req.body.pw) || '').slice(0, 64);
  const a = crypto.createHash('sha256').update(pw).digest(), b = crypto.createHash('sha256').update(HUB_PASSWORD).digest();
  if (HUB_PASSWORD && crypto.timingSafeEqual(a, b)) {
    fails.delete(ip);
    res.cookie('hub', hubToken, { httpOnly: true, sameSite: 'lax', secure: req.secure, maxAge: 60 * 24 * 3600 * 1000, path: '/' });
    return res.redirect(303, '/');
  }
  const now = Date.now();
  fails.get(ip).push(now); globalFails.push(now);
  setTimeout(() => res.status(401).type('html').send(lockPage('Nepareiza parole')), 600);
});

app.get('/favicon.ico', (req, res) => res.redirect(301, '/icons/icon-32.png'));
// Fonti mainās reti — pārlūks tos glabā gadu
app.use('/fonts', express.static(path.join(__dirname, 'public', 'fonts'), { maxAge: '365d', immutable: true, setHeaders: (res, p) => { if (p.endsWith('.css')) res.set('Cache-Control', 'public, max-age=86400'); } }));
app.use(express.static(path.join(__dirname, 'public')));

// QR kods uz spēlētāja lapu (rāda TV ekrānā)
// 🎵 Publiska Spotify plašsaraksta nolasīšana (rezerves ceļš importam): Spotify API kopš 2026. gada
// izstrādes režīma lietotnēm neatdod svešu plašsarakstu dziesmas, bet publiskā "embed" lapa tās satur.
const plCache = new Map(); // id -> { t, tracks }
function findTrackList(o, depth = 0) {
  if (!o || typeof o !== 'object' || depth > 12) return null;
  if (Array.isArray(o.trackList) && o.trackList.length) return o.trackList;
  for (const v of Object.values(o)) { const r = findTrackList(v, depth + 1); if (r) return r; }
  return null;
}
app.get('/api/spotify-playlist/:id', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const id = String(req.params.id || '');
  if (!/^[A-Za-z0-9]{10,40}$/.test(id)) return res.status(400).json({ error: 'Nederīgs plašsaraksts' });
  const hit = plCache.get(id);
  if (hit && Date.now() - hit.t < 10 * 60 * 1000) return res.json({ tracks: hit.tracks });
  try {
    const r = await fetch('https://open.spotify.com/embed/playlist/' + id, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; gameshows)', 'Accept-Language': 'lv,en' }, signal: AbortSignal.timeout(12000) });
    if (!r.ok) return res.status(r.status === 404 ? 404 : 502).json({ error: 'Spotify atbildēja ' + r.status });
    const html = await r.text();
    const m = /<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(html);
    let list = null;
    if (m) { try { list = findTrackList(JSON.parse(m[1])); } catch (_) { list = null; } }
    const tracks = (list || []).map((t) => ({
      uri: String(t.uri || ''), title: String(t.title || '').trim(), artist: String(t.subtitle || '').replace(/ /g, ' ').trim(), year: null, cover: '',
    })).filter((t) => /^spotify:track:/.test(t.uri) && t.title);
    if (!tracks.length) return res.status(404).json({ error: 'Plašsarakstā neatradām dziesmas' });
    if (plCache.size > 50) plCache.clear();
    plCache.set(id, { t: Date.now(), tracks });
    res.json({ tracks });
  } catch (e) {
    res.status(502).json({ error: 'Neizdevās sazināties ar Spotify' });
  }
});

app.get('/qr.svg', async (req, res) => {
  const p = typeof req.query.path === 'string' && /^\/[\w\-\/.]*$/.test(req.query.path) && !req.query.path.includes('..') ? req.query.path : '/';
  const url = `${req.protocol}://${req.get('host')}${p}`;
  const svg = await QRCode.toString(url, { type: 'svg', margin: 1, color: { dark: '#2a0866', light: '#ffffff' } });
  res.type('image/svg+xml').send(svg);
});

// ---------- Mediji ----------
// Redaktorā augšupielādētie faili tiek glabāti jautājumos kā data: URL.
// Lai tos nesūtītu katram telefonam ar katru stāvokļa atjauninājumu, serveris tos pasniedz pa /m/<hash>.
const media = new Map();
const MEDIA_TYPE = /^(image\/(png|jpe?g|gif|webp|avif)|audio\/[\w.+-]+|video\/[\w.+-]+)$/i;
function mediaUrl(v) {
  if (!v || !v.startsWith('data:')) return v;
  const m = /^data:([^;,]+)(;base64)?,(.*)$/s.exec(v);
  // tikai bildes, audio un video — nekādu HTML/SVG, kas varētu palaist skriptu šīs vietnes vārdā
  if (!m || !MEDIA_TYPE.test(m[1])) return '';
  const hash = crypto.createHash('sha1').update(v).digest('hex').slice(0, 16);
  if (!media.has(hash)) media.set(hash, { type: m[1], buf: Buffer.from(m[3], m[2] ? 'base64' : 'utf8') });
  return '/m/' + hash;
}
require('./photos').route(app);
app.get('/m/:hash', (req, res) => {
  const f = media.get(req.params.hash);
  if (!f) return res.sendStatus(404);
  res.set({ 'Cache-Control': 'public, max-age=86400', 'Content-Security-Policy': "default-src 'none'; img-src 'self'; media-src 'self'; sandbox" });
  // Range atbalsts, lai audio/video var pārtīt
  const range = req.headers.range;
  if (range) {
    const mm = /^bytes=(\d*)-(\d*)$/.exec(range), len = f.buf.length;
    let start = mm && mm[1] !== '' ? +mm[1] : 0, end = mm && mm[2] !== '' ? +mm[2] : len - 1;
    if (mm && mm[1] === '' && mm[2] !== '') { start = Math.max(0, len - +mm[2]); end = len - 1; }
    end = Math.min(end, len - 1);
    if (!mm || start > end || start >= len) return res.status(416).set('Content-Range', `bytes */${len}`).end();
    res.status(206).set({ 'Content-Range': `bytes ${start}-${end}/${f.buf.length}`, 'Accept-Ranges': 'bytes', 'Content-Type': f.type });
    return res.end(f.buf.subarray(start, end + 1));
  }
  res.type(f.type).set('Accept-Ranges', 'bytes').send(f.buf);
});

// ---------- Jautājumu ielāde ----------
const MOODS = ['lobby', 'board', 'question', 'final', 'end']; // fona mūzikas brīži
const str = (v) => (v == null ? '' : String(v).trim());
const HEX = /^#[0-9a-f]{3,8}$/i;

// Kategoriju saraksts (1. vai 2. raunda laukums)
function vCats(list) {
  return list.map((c, ci) => {
    if (!Array.isArray(c.questions)) throw new Error(`Kategorijai #${ci + 1} trūkst "questions"`);
    return {
      name: str(c.name) || `Kategorija ${ci + 1}`,
      questions: c.questions.map((q) => ({
        value: Number(q.value) || 0,
        q: str(q.q),
        a: str(q.a),
        dd: !!q.dd,
        img: str(q.img),
        audio: str(q.audio),
        video: str(q.video),
        imgUrl: mediaUrl(str(q.img)),
        audioUrl: mediaUrl(str(q.audio)),
        videoUrl: mediaUrl(str(q.video)),
        used: false,
      })),
    };
  });
}

function validateBoard(b) {
  if (!b || !Array.isArray(b.categories)) throw new Error('Trūkst "categories" saraksta');
  const theme = {};
  for (const k of ['accent', 'tile', 'bg']) if (b.theme && HEX.test(str(b.theme[k]))) theme[k] = str(b.theme[k]);
  const num = (v, d) => (Number.isFinite(Number(v)) && v !== '' && v != null ? Math.max(0, Number(v)) : d);
  return {
    title: str(b.title) || 'Viktorīna',
    updatedAt: Number(b.updatedAt) || 0,
    theme,
    answerSeconds: num(b.answerSeconds, 10),
    buzzDelay: Number(b.buzzDelay) < 0 ? -1 : num(b.buzzDelay, 1.5), // -1 = pogas atver tikai vadītājs
    // katram brīdim — saraksts ar saviem mp3 (vecais formāts ar vienu saiti arī der)
    music: Object.fromEntries(MOODS.map((k) => [k, [].concat(b.music?.[k] || []).map(str).filter(Boolean)]).filter(([, v]) => v.length)),
    finalSeconds: num(b.finalSeconds, 30),
    categories: vCats(b.categories),
    round2: Array.isArray(b.round2) && b.round2.length ? vCats(b.round2) : null,
    final: b.final && str(b.final.q)
      ? { category: str(b.final.category) || 'Fināls', q: str(b.final.q), a: str(b.final.a), img: str(b.final.img), imgUrl: mediaUrl(str(b.final.img)) }
      : null,
  };
}

// Tīrs JSON rediģēšanai (bez spēles stāvokļa, bez tukšiem laukiem)
function cleanBoard(b) {
  const out = { title: b.title, updatedAt: b.updatedAt };
  if (Object.keys(b.theme).length) out.theme = b.theme;
  out.answerSeconds = b.answerSeconds;
  out.buzzDelay = b.buzzDelay;
  if (Object.keys(b.music).length) out.music = b.music;
  out.finalSeconds = b.finalSeconds;
  const cleanCats = (list) => list.map((c) => ({
    name: c.name,
    questions: c.questions.map((q) => {
      const o = { value: q.value, q: q.q, a: q.a };
      if (q.dd) o.dd = true;
      for (const k of ['img', 'audio', 'video']) if (q[k]) o[k] = q[k];
      return o;
    }),
  }));
  out.categories = cleanCats(b.categories);
  if (b.round2) out.round2 = cleanCats(b.round2);
  if (b.final) {
    out.final = { category: b.final.category, q: b.final.q, a: b.final.a };
    if (b.final.img) out.final.img = b.final.img;
  }
  return out;
}

function loadBoard() {
  try {
    return validateBoard(JSON.parse(fs.readFileSync(QUESTIONS_FILE, 'utf8')));
  } catch (e) {
    console.error('Neizdevās ielādēt questions.json:', e.message);
    return validateBoard({ categories: [] });
  }
}

// ---------- Spēles stāvoklis ----------
const state = {
  board: loadBoard(),
  activeQuiz: null, // glabātuves viktorīnas ID, kas pašlaik ielādēta spēlē
  phase: 'lobby', // lobby | board | dd_wager | question | reveal | final_wager | final_q | final_judge | end
  players: {},    // id -> { id, token, name, score, connected }
  order: [],
  controller: null,
  current: null,  // { c, q }
  buzzOpen: false,
  buzzed: null,
  lockedOut: [],
  buzzSeq: 0,
  dd: null,       // { playerId, wager }
  timer: null,    // { end, total }
  final: null,    // { eligible, wagers, answers, judged, revealed, shown, answerShown }
  musicOn: true,
  musicVolume: 0.5,
  help: true,     // palīdzības josla uz TV
  stats: {},      // id -> statistika apbalvojumiem
  buzzOpenedAt: 0,
  teamMode: false, // komandu režīms: punkti pieder komandām
  teams: [],       // { id, name, color, score }
  teamSeq: 0,
  auto: false,     // režīms bez vadītāja: spēli vada serveris, spēlētāji atbild telefonā
  answer: null,    // { by, name, text, ok, score } — pēdējā ierakstītā atbilde (bez vadītāja)
  vote: null,      // { text, by, name, yes: [], no: [], voters: [], end } — strīdīga atbilde
};
const { buildAwards, secs } = require('./awards');
const { COLORS: TEAM_COLORS } = require('./party');
const TEAM_NAMES = ['Sarkanie', 'Zilie', 'Dzeltenie', 'Zaļie', 'Violetie', 'Oranžie', 'Tirkīza', 'Rozā'];
function addTeam() {
  if (state.teams.length >= TEAM_COLORS.length) return null;
  const used = new Set(state.teams.map((t) => t.color));
  const i = TEAM_COLORS.findIndex((c) => !used.has(c));
  const t = { id: 't' + state.teamSeq++, name: TEAM_NAMES[i] || `Komanda ${state.teams.length + 1}`, color: TEAM_COLORS[i], score: 0 };
  state.teams.push(t);
  return t;
}
addTeam(); addTeam();
// Komandu režīma palīgi: "atslēga" ir komandas ID (komandās) vai spēlētāja ID (individuāli)
const teamById = (tid) => state.teams.find((t) => t.id === tid) || null;
const teamOf = (pid) => (state.players[pid] ? teamById(state.players[pid].teamId) : null);
const keyOf = (pid) => (state.teamMode ? teamOf(pid)?.id || null : pid);
const membersOf = (tid) => state.order.filter((id) => state.players[id].teamId === tid);
const scoreOf = (pid) => (state.teamMode ? teamOf(pid)?.score ?? 0 : state.players[pid]?.score ?? 0);
const canPlay = (pid) => !!state.players[pid] && (!state.teamMode || !!teamOf(pid));
function addScore(pid, delta) {
  const p = state.players[pid]; if (!p) return;
  p.score += delta;
  if (state.teamMode) { const t = teamOf(pid); if (t) t.score += delta; }
}
// Komandas vadību iedod pirmajam pieslēgtajam komandas biedram
function teamLeader(tid) {
  const m = membersOf(tid);
  return m.find((id) => state.players[id].connected) || m[0] || null;
}
function autoAssign(pid) {
  const p = state.players[pid]; if (!p || teamById(p.teamId) || !state.teams.length) return;
  const size = (t) => membersOf(t.id).length;
  p.teamId = [...state.teams].sort((a, b) => size(a) - size(b))[0].id;
}
function st(id) { const p = state.players[id]; if (!p) return null; return (state.stats[id] = state.stats[id] || { name: p.name, correct: 0, wrong: 0, react: [], bestGain: 0, minScore: 0 }); }
function trackScore(id, delta) {
  const s = st(id), p = state.players[id]; if (!s || !p) return;
  if (delta > 0) { s.correct++; s.bestGain = Math.max(s.bestGain, delta); } else if (delta < 0) s.wrong++;
  s.minScore = Math.min(s.minScore, p.score);
}
const AWARD_DEFS = [
  { icon: '🧠', title: 'Gudrinieks', get: (s) => s.correct, fmt: (v) => v + ' pareizas atbildes' },
  { icon: '⚡', title: 'Ātrākie pirksti', low: true, get: (s) => (s.react.length >= 2 ? s.react.reduce((a, b) => a + b, 0) / s.react.length : null), fmt: (v) => 'vidēji ' + secs(v) },
  { icon: '💥', title: 'Lielākais lēciens', get: (s) => s.bestGain, fmt: (v) => '+' + v + ' vienā jautājumā' },
  { icon: '🎯', title: 'Precizitāte', get: (s) => (s.correct + s.wrong >= 4 ? Math.round((100 * s.correct) / (s.correct + s.wrong)) : null), min: 60, fmt: (v) => v + '% pareizi' },
  { icon: '🚀', title: 'Atgriešanās', get: (s) => s.comeback, fmt: (v) => '+' + v + ' no mīnusiem' },
  { icon: '🔥', title: 'Drosminieks', get: (s) => s.wrong, min: 2, fmt: (v) => v + ' riskantas atbildes' },
];
function awards() {
  // "Atgriešanās": no zemākā punkta līdz beigām (tikai, ja bija mīnusos)
  const stats = {};
  for (const [id, s] of Object.entries(state.stats)) stats[id] = { ...s, comeback: s.minScore < 0 && state.players[id] ? state.players[id].score - s.minScore : null };
  return buildAwards(stats, AWARD_DEFS);
}

// Pogu automātiska atvēršana pēc jautājuma parādīšanas
let autoOpenHandle = null;
function cancelAutoOpen() {
  if (autoOpenHandle) clearTimeout(autoOpenHandle);
  autoOpenHandle = null;
}

let timerHandle = null;
function clearTimer() {
  if (timerHandle) clearTimeout(timerHandle);
  timerHandle = null;
  state.timer = null;
}
function startTimer(seconds, onEnd) {
  clearTimer();
  if (!seconds) return;
  state.timer = { end: Date.now() + seconds * 1000, total: seconds * 1000 };
  timerHandle = setTimeout(() => {
    timerHandle = null;
    state.timer = null;
    fx('timeup');
    if (onEnd) onEnd();
    broadcast();
  }, seconds * 1000);
}

function fx(type, extra = {}) {
  io.to('public').to('host').emit('fx', { type, ...extra });
}

const currentQuestion = () =>
  state.current ? cats()[state.current.c]?.questions[state.current.q] || null : null;

// Pašreizējā raunda laukums (2. raunds — atsevišķs laukums ar lielākām vērtībām)
const cats = () => (state.boardRound === 2 && state.board.round2 ? state.board.round2 : state.board.categories);

function currentValue() {
  const cq = currentQuestion();
  if (!cq) return 0;
  return state.dd && state.dd.wager != null ? state.dd.wager : cq.value;
}

const maxBoardValue = () => Math.max(0, ...cats().flatMap((c) => c.questions.map((q) => q.value)));

function markUsed() {
  const cq = currentQuestion();
  if (cq) cq.used = true;
}

function resetRound() {
  clearTimer();
  cancelAutoOpen();
  Object.assign(state, { current: null, buzzOpen: false, buzzed: null, lockedOut: [], dd: null, vote: null });
}

// Beigu apbalvojumi + turnīra punkti
function endInfo() {
  if (state.phase !== 'end') return { awards: null, tour: null };
  const aw = awards();
  if (!state.tourKey) state.tourKey = Date.now();
  const groups = tour.placeByScore(state.teamMode
    ? state.teams.filter((t) => membersOf(t.id).length).map((t) => ({ names: membersOf(t.id).map((id) => state.players[id].name), score: t.score }))
    : state.order.map((id) => ({ names: [state.players[id].name], score: state.players[id].score })));
  return { awards: aw, tour: tour.report('jeopardy', state.tourKey, { groups, awards: aw }) };
}

function snapshot(forHost) {
  const cq = currentQuestion();
  const B = state.board;
  const F = state.final;
  const finalVisible = ['final_q', 'final_judge', 'end'].includes(state.phase);
  return {
    title: B.title,
    theme: B.theme,
    music: Object.fromEntries(Object.entries(B.music).map(([k, v]) => [k, v.map(mediaUrl)])),
    musicOn: state.musicOn,
    musicVolume: state.musicVolume,
    autoOpenAt: autoOpenHandle ? state.autoOpenAt - Date.now() : null,
    phase: state.phase,
    help: state.help,
    auto: state.auto,
    autoIn: state.auto && state.autoNextAt ? Math.max(0, state.autoNextAt - Date.now()) : null,
    answer: state.answer && { by: state.answer.by, pid: state.answer.pid, name: state.answer.name, text: state.answer.text, ok: state.answer.ok, timeout: !!state.answer.timeout, voted: state.answer.voted || null },
    vote: state.vote && { text: state.vote.text, pid: state.vote.pid, name: state.vote.name, correct: cq && cq.a, yes: state.vote.yes.length, no: state.vote.no.length, voters: state.vote.voters, remaining: Math.max(0, state.vote.end - Date.now()) },
    ...endInfo(),
    hasFinal: !!B.final,
    maxBoardValue: maxBoardValue(),
    boardRound: state.boardRound || 1,
    hasRound2: !!B.round2,
    categories: cats().map((c) => ({
      name: c.name,
      questions: c.questions.map((q) => ({ value: q.value, used: q.used, dd: forHost ? q.dd : undefined })),
    })),
    teamMode: state.teamMode,
    players: state.teamMode
      ? state.teams.filter((t) => state.phase === 'lobby' || membersOf(t.id).length || t.score).map((t) => {
        const members = membersOf(t.id).map((id) => ({ id, name: state.players[id].name, connected: state.players[id].connected }));
        return { id: t.id, name: t.name, color: t.color, score: t.score, connected: members.some((m) => m.connected), members, team: true };
      })
      : state.order.map((id) => {
        const p = state.players[id];
        return { id: p.id, name: p.name, score: p.score, connected: p.connected };
      }),
    unassigned: state.teamMode ? state.order.filter((id) => !teamOf(id)).map((id) => ({ id, name: state.players[id].name, connected: state.players[id].connected })) : [],
    controller: keyOf(state.controller),
    controllerBy: state.players[state.controller] ? { id: state.controller, name: state.players[state.controller].name } : null,
    current: cq && {
      c: state.current.c,
      q: state.current.q,
      category: cats()[state.current.c].name,
      value: currentValue(),
      baseValue: cq.value,
      dd: cq.dd,
      // Daily Double jautājums nav redzams, kamēr nav veikta likme
      text: state.phase === 'dd_wager' && !forHost ? null : cq.q,
      img: cq.imgUrl, audio: cq.audioUrl, video: cq.videoUrl,
      answer: forHost || state.phase === 'reveal' ? cq.a : null,
    },
    dd: state.dd && { playerId: keyOf(state.dd.playerId), by: state.dd.playerId, wager: state.dd.wager },
    buzzOpen: state.buzzOpen,
    buzzed: keyOf(state.buzzed),
    buzzedBy: state.players[state.buzzed] ? { id: state.buzzed, name: state.players[state.buzzed].name } : null,
    lockedOut: [...new Set(state.lockedOut.map(keyOf).filter(Boolean))],
    buzzSeq: state.buzzSeq,
    timer: state.timer && { remaining: Math.max(0, state.timer.end - Date.now()), total: state.timer.total },
    final: F && {
      category: B.final.category,
      text: forHost || finalVisible ? B.final.q : null,
      img: forHost || finalVisible ? B.final.imgUrl : null,
      answer: forHost || F.answerShown ? B.final.a : null,
      answerShown: F.answerShown,
      eligible: F.eligible,
      wagered: Object.keys(F.wagers),
      submitted: Object.keys(F.answers),
      shown: F.shown,
      results: (forHost ? F.eligible : F.revealed).map((id) => ({
        id,
        wager: F.wagers[id] ?? 0,
        answer: F.answers[id] ?? '',
        judged: F.judged[id] ?? null,
      })),
    },
  };
}

function broadcast() {
  autoPlan();
  io.to('public').emit('state', snapshot(false));
  io.to('host').emit('state', { ...snapshot(true), screens: [...io.sockets.values()].filter((x) => x.data.isScreen).length });
}

// ---------- Socket.IO ----------
require('./photos').attach(io, broadcast);
const fairBuzz = require('./fairbuzz');
fairBuzz.track(io);
const buzzJudge = fairBuzz.judge(io, {
  factor: 1,
  award(id, pressedAt) {
    const p = state.players[id];
    if (!p || !canPlay(id) || state.phase !== 'question' || !state.buzzOpen || state.buzzed || state.lockedOut.includes(id)) return false;
    state.buzzed = p.id;
    state.buzzOpen = false;
    state.buzzSeq++;
    if (state.buzzOpenedAt && st(p.id)) st(p.id).react.push(Math.max(0, pressedAt - state.buzzOpenedAt));
    startTimer(answerSecs());
    fx('buzz', { id: keyOf(p.id), pid: p.id });
    broadcast();
    return true;
  },
});
io.on('connection', (socket) => {
  socket.on('screen:join', () => {
    socket.join('public');
    socket.data.isScreen = true;
    socket.emit('state', snapshot(false));
    broadcast();
  });
  socket.on('disconnect', () => { if (socket.data.isScreen) setTimeout(broadcast, 50); });

  // ===== Spēlētājs =====
  const myPlayer = () => state.players[socket.data.playerId];

  socket.on('player:join', ({ name, token } = {}, cb = () => {}) => {
    name = str(name).slice(0, 20);
    let player = token && Object.values(state.players).find((p) => p.token === token);
    // Telefons pazaudējis savu žetonu (cits pārlūks, notīrīta atmiņa)? Atvienotu spēlētāju ar to pašu vārdu var "pārņemt" — punkti saglabājas
    if (!player && name) {
      const same = Object.values(state.players).find((p) => p.name.toLowerCase() === name.toLowerCase());
      const online = same && [...io.sockets.values()].some((s) => s.data.playerId === same.id);
      if (same && online) return cb({ error: 'Šis vārds jau ir aizņemts — izvēlies citu' });
      if (same) player = same;
    }
    if (!player) {
      if (!name) return cb({ error: 'Ievadi vārdu' });
      const id = crypto.randomBytes(4).toString('hex');
      player = { id, token: crypto.randomBytes(16).toString('hex'), name, score: 0, connected: true };
      state.players[id] = player;
      state.order.push(id);
      if (state.teamMode && state.phase !== 'lobby') autoAssign(id); // vēlu pienācējs — uzreiz komandā
      if (!state.controller && canPlay(id)) state.controller = id;
    }
    player.connected = true;
    socket.data.playerId = player.id;
    socket.join('public');
    const F = state.final;
    cb({
      id: player.id, token: player.token, name: player.name,
      finalWager: F ? F.wagers[keyOf(player.id)] ?? null : null,
      finalAnswer: F ? F.answers[keyOf(player.id)] ?? null : null,
    });
    broadcast();
  });

  // Komandas izvēle (lobijā var mainīt; spēles laikā — tikai, ja vēl nav komandas)
  socket.on('player:team', (tid, cb = () => {}) => {
    if (typeof cb !== 'function') cb = () => {};
    const p = myPlayer();
    if (!p || !state.teamMode) return cb({ error: 'Komandu režīms nav ieslēgts' });
    if (!teamById(tid)) return cb({ error: 'Nav tādas komandas' });
    if (state.phase !== 'lobby' && teamById(p.teamId)) return cb({ error: 'Komandu var mainīt tikai pirms spēles' });
    p.teamId = tid;
    if (!canPlay(state.controller)) state.controller = p.id;
    cb({ ok: true });
    broadcast();
  });

  socket.on('player:buzz', () => {
    const p = myPlayer();
    if (!p || !canPlay(p.id) || state.phase !== 'question' || !state.buzzOpen || state.buzzed) return;
    if (state.lockedOut.includes(p.id)) return;
    buzzJudge.press(socket, p.id); // uzvarētāju nosaka pēc tīkla aiztures kompensācijas
  });

  socket.on('player:ddWager', (n, cb = () => {}) => {
    const p = myPlayer();
    if (!p || state.phase !== 'dd_wager' || !state.dd) return cb({ error: 'Likmi vairs nevar ievadīt' });
    if (keyOf(state.dd.playerId) !== keyOf(p.id)) return cb({ error: 'Likmi liek tikai izvēlētājs' });
    applyDDWager(n);
    cb({ ok: true });
    broadcast();
  });

  socket.on('player:finalWager', (n, cb = () => {}) => {
    const p = myPlayer();
    const F = state.final;
    const k = p && keyOf(p.id);
    if (!p || state.phase !== 'final_wager' || !F.eligible.includes(k)) return cb({ error: 'Likmi vairs nevar mainīt' });
    const w = Math.round(Math.min(Math.max(0, Number(n) || 0), Math.max(0, scoreOf(p.id))));
    F.wagers[k] = w;
    cb({ ok: true, wager: w });
    broadcast();
  });

  socket.on('player:finalAnswer', (text, cb = () => {}) => {
    const p = myPlayer();
    const F = state.final;
    const k = p && keyOf(p.id);
    if (!p || state.phase !== 'final_q' || !F.eligible.includes(k)) return cb({ error: 'Laiks beidzies' });
    F.answers[k] = str(text).slice(0, 120);
    cb({ ok: true });
    broadcast();
  });

  // ===== Bez vadītāja: telefoni vada spēli paši =====
  const pcb = (cb) => (typeof cb === 'function' ? cb : () => {});
  socket.on('player:auto', (on, cb) => {
    cb = pcb(cb);
    if (!myPlayer() || state.phase !== 'lobby') return cb({ error: 'Režīmu var mainīt tikai pirms spēles' });
    state.auto = !!on;
    cb({ ok: true }); broadcast();
  });
  socket.on('player:mode', (m, cb) => {
    cb = pcb(cb);
    if (!myPlayer() || !state.auto || state.phase !== 'lobby') return cb({ error: 'Režīmu var mainīt tikai pirms spēles' });
    act('host:mode', m === 'teams' ? 'teams' : 'solo'); cb({ ok: true });
  });
  socket.on('player:start', (cb) => {
    cb = pcb(cb);
    if (!myPlayer() || !state.auto || state.phase !== 'lobby') return cb({ error: 'Spēli tagad sākt nevar' });
    act('host:start'); cb({ ok: true });
  });
  socket.on('player:select', ({ c, q } = {}, cb) => {
    cb = pcb(cb);
    const p = myPlayer();
    if (!p || !state.auto || state.phase !== 'board') return cb({ error: 'Tagad jautājumu izvēlēties nevar' });
    if (keyOf(p.id) !== keyOf(state.controller)) return cb({ error: 'Jautājumu izvēlas ' + (state.players[state.controller]?.name || 'cits spēlētājs') });
    const cq = cats()[c]?.questions[q];
    if (!cq || cq.used) return cb({ error: 'Šis jautājums jau izspēlēts' });
    if (state.teamMode) state.controller = p.id; // komandā izvēlas un DD likmi liek tas, kurš piespieda
    act('host:select', { c, q }); cb({ ok: true });
  });
  socket.on('player:answer', (text, cb) => {
    cb = pcb(cb);
    const p = myPlayer();
    if (!p || !state.auto) return cb({ error: 'Atbildi nosaka vadītājs' });
    const err = autoAnswer(p.id, text);
    cb(err ? { error: err } : { ok: true });
  });
  socket.on('player:vote', (yes, cb) => {
    cb = pcb(cb);
    const p = myPlayer(), V = state.vote;
    if (!p || !V || !V.voters.includes(p.id)) return cb({ error: 'Tu šoreiz nebalso' });
    V.yes = V.yes.filter((x) => x !== p.id); V.no = V.no.filter((x) => x !== p.id);
    (yes ? V.yes : V.no).push(p.id);
    cb({ ok: true });
    if (V.yes.length + V.no.length >= V.voters.filter(online).length) autoVoteResolve(); else broadcast();
  });
  socket.on('player:again', (cb) => {
    cb = pcb(cb);
    if (!myPlayer() || !state.auto || state.phase !== 'end') return cb({ error: 'Vēl nevar' });
    act('host:resetGame'); cb({ ok: true });
  });

  socket.on('disconnect', () => {
    const id = socket.data.playerId;
    if (id && state.players[id]) {
      const stillOnline = [...io.sockets.values()].some((s) => s !== socket && s.data.playerId === id);
      if (!stillOnline) {
        state.players[id].connected = false;
        broadcast();
      }
    }
  });

  // ===== Vadītājs =====
  socket.on('host:auth', (pin, cb = () => {}) => {
    if (typeof cb !== 'function') return; const pinErr = require('./hostauth').checkSocket(socket, pin); if (pinErr) return cb({ error: pinErr });
    socket.data.isHost = true;
    socket.join('host');
    cb({ ok: true, updatedAt: state.board.updatedAt });
    socket.emit('state', { ...snapshot(true), screens: [...io.sockets.values()].filter((x) => x.data.isScreen).length });
  });

  // Admin (pieslēdzies sākuma lapai ar paroli) drīkst vadīt/rediģēt bez PIN
  socket.on('host:adminAuth', (cb = () => {}) => {
    if (typeof cb !== 'function') return;
    if (!hubOk({ headers: socket.handshake.headers })) return cb({ error: 'Nav admin piekļuves' });
    socket.data.isHost = true;
    socket.join('host');
    cb({ ok: true, updatedAt: state.board.updatedAt });
    socket.emit('state', { ...snapshot(true), screens: [...io.sockets.values()].filter((x) => x.data.isScreen).length });
  });

  const hostOn = (event, fn) => {
    ACTS[event] = fn; // tās pašas darbības izmanto arī automātiskais vadītājs
    socket.on(event, (...args) => {
      if (!socket.data.isHost) return;
      fn(...args);
      broadcast();
    });
  };

  hostOn('host:start', () => {
    if (state.phase !== 'lobby') return;
    if (state.teamMode) {
      state.order.forEach(autoAssign); // nevienu neatstājam ārpus komandām
      if (!canPlay(state.controller)) {
        const t = state.teams.find((x) => membersOf(x.id).length);
        state.controller = t ? teamLeader(t.id) : null;
      }
    }
    state.phase = 'board'; state.tourKey = Date.now();
  });

  // --- Komandu režīms (maina tikai lobijā) ---
  hostOn('host:mode', (m) => {
    if (state.phase !== 'lobby') return;
    state.teamMode = m === 'teams';
    if (state.teamMode && state.teams.length < 2) { addTeam(); addTeam(); }
    if (!canPlay(state.controller)) state.controller = state.order.find(canPlay) || null;
  });
  hostOn('host:auto', (on) => { if (state.phase === 'lobby') state.auto = !!on; });
  hostOn('host:teamAdd', () => { if (state.phase === 'lobby') addTeam(); });
  hostOn('host:teamRemove', (tid) => {
    if (state.phase !== 'lobby' || state.teams.length <= 2 || !teamById(tid)) return;
    for (const id of membersOf(tid)) state.players[id].teamId = null;
    state.teams = state.teams.filter((t) => t.id !== tid);
  });
  hostOn('host:teamRename', ({ id, name } = {}) => {
    const t = teamById(id); name = str(name).slice(0, 20);
    if (t && name) t.name = name;
  });
  hostOn('host:movePlayer', ({ id, teamId } = {}) => {
    const p = state.players[id];
    if (!p || (state.phase !== 'lobby' && !teamById(teamId))) return;
    p.teamId = teamById(teamId) ? teamId : null;
    if (!canPlay(state.controller)) state.controller = state.order.find(canPlay) || null;
  });
  hostOn('host:autoTeams', () => {
    if (state.phase !== 'lobby' || !state.teams.length) return;
    const ids = [...state.order].sort(() => Math.random() - 0.5);
    ids.forEach((id, i) => { state.players[id].teamId = state.teams[i % state.teams.length].id; });
    if (!canPlay(state.controller)) state.controller = state.order.find(canPlay) || null;
  });

  // 2. raunds: jauns laukums ar dubultām vērtībām; sāk spēlētājs ar mazāko punktu skaitu
  hostOn('host:round2', () => {
    if (!state.board.round2 || state.boardRound === 2 || !['board', 'reveal'].includes(state.phase)) return;
    resetRound();
    state.boardRound = 2; state.phase = 'board';
    if (state.teamMode) {
      const t = state.teams.filter((x) => membersOf(x.id).some((id) => state.players[id].connected)).sort((a, b) => a.score - b.score)[0];
      if (t) state.controller = teamLeader(t.id);
    } else {
      const low = [...state.order].filter((id) => state.players[id].connected).sort((a, b) => state.players[a].score - state.players[b].score)[0];
      if (low) state.controller = low;
    }
    fx('round2');
  });

  hostOn('host:select', ({ c, q }) => {
    const cq = cats()[c]?.questions[q];
    if (!cq) return;
    resetRound();
    state.answer = null;
    state.current = { c, q };
    if (cq.dd && state.players[state.controller]) {
      state.phase = 'dd_wager';
      state.dd = { playerId: state.controller, wager: null };
      fx('dd');
    } else {
      state.phase = 'question';
      scheduleAutoOpen();
    }
  });

  hostOn('host:music', ({ on, volume } = {}) => {
    if (typeof on === 'boolean') state.musicOn = on;
    if (Number.isFinite(Number(volume))) state.musicVolume = Math.min(1, Math.max(0, Number(volume)));
  });

  hostOn('host:help', (on) => { state.help = !!on; });

  hostOn('host:ddWager', (n) => {
    if (state.phase === 'dd_wager') applyDDWager(n);
  });

  hostOn('host:openBuzz', () => {
    if (state.phase !== 'question' || state.dd) return;
    clearTimer();
    cancelAutoOpen();
    state.buzzed = null;
    state.buzzOpen = true;
    state.buzzOpenedAt = Date.now();
  });

  hostOn('host:closeBuzz', () => {
    cancelAutoOpen();
    state.buzzOpen = false;
  });

  hostOn('host:correct', () => {
    const p = state.players[state.buzzed];
    if (state.phase !== 'question' || !p) return;
    addScore(p.id, currentValue());
    trackScore(p.id, currentValue());
    state.controller = p.id;
    state.buzzOpen = false;
    state.phase = 'reveal';
    clearTimer();
    markUsed();
    fx('correct', { id: keyOf(p.id), pid: p.id, delta: currentValue() });
  });

  hostOn('host:wrong', () => {
    const p = state.players[state.buzzed];
    if (state.phase !== 'question' || !p) return;
    const v = currentValue();
    addScore(p.id, -v);
    trackScore(p.id, -v);
    clearTimer();
    fx('wrong', { id: keyOf(p.id), pid: p.id, delta: -v });
    if (state.dd) {
      // Daily Double: atbild tikai viens — uzreiz rāda atbildi
      state.phase = 'reveal';
      markUsed();
      return;
    }
    // Komandās kļūda bloķē visu komandu
    const out = state.teamMode && teamOf(p.id) ? membersOf(teamOf(p.id).id) : [p.id];
    for (const id of out) if (!state.lockedOut.includes(id)) state.lockedOut.push(id);
    state.buzzed = null;
    const remaining = state.order.filter((id) => state.players[id].connected && canPlay(id) && !state.lockedOut.includes(id));
    state.buzzOpen = remaining.length > 0;
    state.buzzOpenedAt = Date.now();
  });

  hostOn('host:reveal', () => {
    if (!currentQuestion()) return;
    clearTimer();
    state.buzzOpen = false;
    state.phase = 'reveal';
    markUsed();
  });

  hostOn('host:toBoard', () => {
    if (['question', 'dd_wager'].includes(state.phase)) markUsed();
    resetRound();
    state.phase = 'board';
  });

  hostOn('host:toggleUsed', ({ c, q }) => {
    const cq = cats()[c]?.questions[q];
    if (cq) cq.used = !cq.used;
  });

  hostOn('host:adjust', ({ id, delta } = {}) => {
    const d = Number(delta) || 0;
    const t = teamById(id);
    if (state.teamMode && t) { t.score += d; return; }
    const p = state.players[id];
    if (p) addScore(id, d);
  });

  hostOn('host:setController', (id) => {
    if (state.teamMode && teamById(id)) { const l = teamLeader(id); if (l) state.controller = l; return; }
    if (canPlay(id)) state.controller = id;
  });

  hostOn('host:kick', (id) => {
    if (!state.players[id]) return;
    for (const s of io.sockets.values()) {
      if (s.data.playerId === id) {
        s.emit('kicked');
        s.data.playerId = null;
      }
    }
    delete state.players[id];
    state.order = state.order.filter((x) => x !== id);
    if (state.controller === id) state.controller = state.order.find(canPlay) || null;
    // izmests tieši tas, kurš atbild — spēle neiestrēgst
    if (state.buzzed === id) {
      state.buzzed = null; clearTimer();
      if (state.dd) { state.phase = 'reveal'; markUsed(); } else if (state.phase === 'question') { state.buzzOpen = true; state.buzzOpenedAt = Date.now(); }
    }
    if (state.dd && state.dd.playerId === id && state.phase === 'dd_wager') { state.phase = 'reveal'; markUsed(); }
    if (state.final && !state.teamMode) state.final.eligible = state.final.eligible.filter((x) => x !== id);
  });

  socket.on('host:getBoard', (cb = () => {}) => {
    if (socket.data.isHost) cb(cleanBoard(state.board));
  });

  socket.on('host:musicNext', () => {
    if (socket.data.isHost) io.to('public').emit('musicNext');
  });

  socket.on('host:media', (action) => {
    if (socket.data.isHost && ['play', 'pause', 'restart'].includes(action)) io.to('public').emit('media', action);
  });

  // --- Fināls ---
  hostOn('host:finalStart', () => {
    if (!state.board.final) return;
    resetRound();
    const all = state.teamMode ? state.teams.filter((t) => membersOf(t.id).length) : state.order.map((id) => state.players[id]);
    let eligible = all.filter((x) => x.score > 0).map((x) => x.id);
    if (!eligible.length) eligible = all.map((x) => x.id);
    state.final = { eligible, wagers: {}, answers: {}, judged: {}, revealed: [], shown: null, answerShown: false };
    state.phase = 'final_wager';
    fx('dd');
  });

  hostOn('host:finalQuestion', () => {
    if (state.phase !== 'final_wager') return;
    state.phase = 'final_q';
    startTimer(state.board.finalSeconds, () => {
      if (state.phase === 'final_q') state.phase = 'final_judge';
    });
  });

  hostOn('host:finalStopTime', () => {
    if (state.phase !== 'final_q') return;
    clearTimer();
    state.phase = 'final_judge';
  });

  hostOn('host:finalReveal', (id) => {
    const F = state.final;
    if (!F || !F.eligible.includes(id)) return;
    if (!F.revealed.includes(id)) F.revealed.push(id);
    F.shown = id;
  });

  hostOn('host:finalMark', ({ id, correct }) => {
    const F = state.final;
    const p = state.teamMode ? teamById(id) : state.players[id];
    if (!F || !p || !F.eligible.includes(id) || F.judged[id] != null) return;
    const w = F.wagers[id] ?? 0;
    p.score += correct ? w : -w;
    if (w && !state.teamMode) trackScore(id, correct ? w : -w);
    F.judged[id] = !!correct;
    if (!F.revealed.includes(id)) F.revealed.push(id);
    F.shown = id;
    fx(correct ? 'correct' : 'wrong', { id, delta: correct ? w : -w });
  });

  hostOn('host:finalShowAnswer', () => {
    if (state.final) state.final.answerShown = true;
  });

  hostOn('host:end', () => {
    resetRound();
    state.phase = 'end';
    fx('fanfare');
  });

  hostOn('host:backToBoard', () => {
    resetRound();
    state.phase = 'board';
  });

  hostOn('host:resetGame', () => {
    state.tourKey = null;
    for (const p of Object.values(state.players)) p.score = 0;
    for (const t of state.teams) t.score = 0;
    state.stats = {};
    for (const c of [...state.board.categories, ...(state.board.round2 || [])]) for (const q of c.questions) q.used = false;
    state.boardRound = 1;
    resetRound();
    state.final = null;
    state.phase = 'lobby';
    state.controller = state.order.find(canPlay) || null;
  });

  socket.on('host:saveBoard', (json, cb = () => {}) => {
    if (!socket.data.isHost || typeof cb !== 'function') return;
    saveBoard(json).then(cb);
  });
});

// Ielādē laukumu spēlē (saglabā "izmantots" atzīmes nemainītajiem jautājumiem)
function applyBoard(json) {
  const board = validateBoard(typeof json === 'string' ? JSON.parse(json) : json);
  const old = state.board;
  const keepUsed = (nw, ol) => (nw || []).forEach((c, ci) => c.questions.forEach((q, qi) => {
    const o = ol?.[ci]?.questions[qi];
    if (o && o.used && o.q === q.q) q.used = true;
  }));
  keepUsed(board.categories, old.categories); keepUsed(board.round2, old.round2);
  if (!board.round2) state.boardRound = 1;
  state.board = board;
  if (['dd_wager', 'question', 'reveal'].includes(state.phase)) { resetRound(); state.phase = 'board'; }
  if (state.phase.startsWith('final_') && !board.final) { resetRound(); state.final = null; state.phase = 'board'; }
  broadcast();
  return board;
}
// Aktīvās viktorīnas saglabāšana (vecais ceļš un rezerves kopijas atjaunošana no vadītāja ierīces)
async function saveBoard(json) {
  try {
    const board = applyBoard(json);
    if (state.activeQuiz) await store.put(state.activeQuiz, cleanBoard(board)).catch((e) => console.error('Glabātuve:', e.message));
    return { ok: true, updatedAt: board.updatedAt };
  } catch (e) {
    return { error: e.message };
  }
}

// Lielais saturs (bildes, audio) iet pa HTTP — tikai pēc PIN vai sākumlapas paroles pārbaudes, pirms ķermeņa nolasīšanas
app.post('/api/jeopardy/board', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  const err = hostAuth.checkReq(req, req.get('x-host-pin'));
  if (err) return res.status(err === 'Nepareizs PIN' || err === 'Ievadi PIN' ? 401 : 429).json({ error: err });
  next();
}, express.json({ limit: '120mb' }), async (req, res) => {
  const r = await saveBoard(req.body);
  res.status(r.ok ? 200 : 400).json(r);
});

// ---------- Vairākas viktorīnas (glabājas privātajā GitHub repozitorijā, ja tas iestatīts) ----------
const hostOnly = (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  const err = hostAuth.checkReq(req, req.get('x-host-pin'));
  if (err) return res.status(/Pārāk/.test(err) ? 429 : 401).json({ error: err });
  next();
};
const storeErr = (res, e) => res.status(502).json({ error: 'Glabātuve nav pieejama: ' + e.message, storage: store.status() });
// Gatavas viktorīnas (paraugi) no mapes viktorinas-paraugi/ — „＋ Jauna” redaktorā var sākt no tām
const TPL_DIR = path.join(__dirname, 'viktorinas-paraugi');
function templates() {
  try {
    return fs.readdirSync(TPL_DIR).filter((f) => /^[a-z0-9-]+\.json$/.test(f)).map((f) => {
      const b = JSON.parse(fs.readFileSync(path.join(TPL_DIR, f), 'utf8'));
      const count = [...(b.categories || []), ...(b.round2 || [])].reduce((n, c) => n + (c.questions || []).length, 0);
      return { id: f.slice(0, -5), title: b.title, count, cats: [...(b.categories || []), ...(b.round2 || [])].map((c) => c.name), board: b };
    });
  } catch (_) { return []; }
}
app.get('/api/viktorinas-paraugi', hostOnly, (req, res) => res.json(templates().map(({ board, ...t }) => t)));
app.get('/api/viktorinas-paraugi/:id', hostOnly, (req, res) => {
  const t = templates().find((x) => x.id === req.params.id);
  if (!t) return res.status(404).json({ error: 'Nav tāda parauga' });
  res.json(t.board);
});
app.get('/api/viktorinas', hostOnly, async (req, res) => {
  try { const l = await store.list(); res.json({ ...l, active: state.activeQuiz || l.active, storage: store.status(), phase: state.phase }); }
  catch (e) { storeErr(res, e); }
});
app.get('/api/viktorinas/:id', hostOnly, async (req, res) => {
  if (!store.validId(req.params.id)) return res.status(400).json({ error: 'Nederīgs ID' });
  try {
    const b = await store.get(req.params.id);
    if (b) return res.json(b);
    if (req.params.id === state.activeQuiz) return res.json(cleanBoard(state.board));
    res.status(404).json({ error: 'Tādas viktorīnas nav' });
  } catch (e) { storeErr(res, e); }
});
app.put('/api/viktorinas/:id', hostOnly, express.json({ limit: '120mb' }), async (req, res) => {
  const id = req.params.id;
  if (!store.validId(id)) return res.status(400).json({ error: 'Nederīgs ID' });
  let board;
  try { board = validateBoard(req.body); } catch (e) { return res.status(400).json({ error: e.message }); }
  if (!board.updatedAt) board.updatedAt = Date.now();
  if (id === state.activeQuiz) applyBoard(req.body); // aktīvā — izmaiņas uzreiz redzamas spēlē
  try { await store.put(id, cleanBoard(board)); res.json({ ok: true, updatedAt: board.updatedAt, live: id === state.activeQuiz }); }
  catch (e) { storeErr(res, e); }
});
app.post('/api/viktorinas/:id/activate', hostOnly, async (req, res) => {
  const id = req.params.id;
  if (!store.validId(id)) return res.status(400).json({ error: 'Nederīgs ID' });
  if (!['lobby', 'end'].includes(state.phase)) return res.status(409).json({ error: 'Spēle notiek — viktorīnu var nomainīt lobijā vai pēc „Jauna spēle”.' });
  try {
    const b = await store.get(id);
    if (!b) return res.status(404).json({ error: 'Tādas viktorīnas nav' });
    for (const c of [...(state.board.categories || []), ...(state.board.round2 || [])]) for (const q of c.questions) q.used = false;
    applyBoard(b);
    state.activeQuiz = id;
    await store.setActive(id);
    broadcast();
    res.json({ ok: true, title: state.board.title });
  } catch (e) { storeErr(res, e); }
});
app.delete('/api/viktorinas/:id', hostOnly, async (req, res) => {
  const id = req.params.id;
  if (!store.validId(id)) return res.status(400).json({ error: 'Nederīgs ID' });
  if (id === state.activeQuiz) return res.status(409).json({ error: 'Šī viktorīna ir ieslēgta spēlē — vispirms izvēlies citu.' });
  try { await store.del(id); res.json({ ok: true }); } catch (e) { storeErr(res, e); }
});

// Pēc servera starta (arī pēc Render miega) ielādē aktīvo viktorīnu no glabātuves.
// Pirmajā reizē, kad glabātuve tukša, tajā ieliek esošos jautājumus kā pirmo viktorīnu.
(async () => {
  try {
    const { active, items } = await store.list();
    if (!items.length) {
      const b = cleanBoard(state.board); b.updatedAt = b.updatedAt || Date.now();
      state.activeQuiz = 'pirma-viktorina';
      await store.put('pirma-viktorina', b);
      return;
    }
    const id = items.some((x) => x.id === active) ? active : items[0].id;
    const b = await store.get(id);
    if (b && state.phase === 'lobby') { applyBoard(b); state.activeQuiz = id; console.log(`Viktorīna ielādēta: ${b.title} (${store.status().mode})`); }
  } catch (e) { console.error('Viktorīnu glabātuve nav pieejama:', e.message, '— izmantoju questions.json'); }
})();

function scheduleAutoOpen() {
  cancelAutoOpen();
  const delay = state.board.buzzDelay;
  if (!(delay >= 0)) return;
  const key = state.current && state.current.c + '-' + state.current.q;
  state.autoOpenAt = Date.now() + delay * 1000;
  autoOpenHandle = setTimeout(() => {
    autoOpenHandle = null;
    const same = state.current && state.current.c + '-' + state.current.q === key;
    if (same && state.phase === 'question' && !state.dd && !state.buzzOpen && !state.buzzed) {
      state.buzzOpen = true;
      state.buzzOpenedAt = Date.now();
      fx('open');
      broadcast();
    }
  }, delay * 1000);
}

function applyDDWager(n) {
  const p = state.players[state.dd.playerId];
  if (!p) return;
  const max = Math.max(scoreOf(p.id), maxBoardValue());
  state.dd.wager = Math.round(Math.min(Math.max(0, Number(n) || 0), max));
  state.phase = 'question';
  state.buzzOpen = false;
  state.buzzed = p.id;
  startTimer(answerSecs() ? answerSecs() + 5 : 0);
}
// bez vadītāja atbilde jāieraksta telefonā — tam vajag vairāk laika nekā pateikt skaļi
function answerSecs() { return state.auto ? Math.max(20, state.board.answerSeconds || 0) : state.board.answerSeconds; }

// ===== Režīms bez vadītāja =====
// Serveris pats atver pogas, gaida atbildes, pārbauda ierakstītās atbildes (autojudge),
// strīdīgos gadījumos ļauj pārējiem nobalsot un pāriet uz nākamo soli.
// Darbības izsauc tos pašus vadītāja apdarinātājus (ACTS), tāpēc noteikumi nekur neatšķiras.
const ACTS = {};
const { judge: autoJudge } = require('./autojudge');
const AUTO = { BOARD_PICK: 30, OPEN: 4, NOBUZZ: 12, ANSWER: 20, VOTE: 12, REVEAL: 7, FWAGER: 45, FANSWER: 45, FSTEP: 4 };
if (process.env.AUTO_FAST) for (const k in AUTO) AUTO[k] /= 10; // tikai testiem
function act(ev, ...a) { if (ACTS[ev]) ACTS[ev](...a); broadcast(); }
const online = (id) => state.players[id] && state.players[id].connected;
const unusedCells = () => cats().flatMap((c, ci) => c.questions.map((q, qi) => (!q.used ? { c: ci, q: qi } : null))).filter(Boolean);
let autoHandle = null, autoSig = '';
function autoSchedule(ms, fn) { if (autoHandle) clearTimeout(autoHandle); state.autoNextAt = Date.now() + ms; autoHandle = setTimeout(() => { autoHandle = null; autoSig = ''; fn(); }, ms); }
function autoStop() { if (autoHandle) clearTimeout(autoHandle); autoHandle = null; autoSig = ''; state.autoNextAt = null; }

function autoAnswer(pid, text) {
  const cq = currentQuestion();
  const p = state.players[pid];
  if (!cq || !p || state.phase !== 'question' || state.buzzed !== pid || state.vote) return 'Tagad atbildēt nevar';
  text = str(text).slice(0, 120);
  if (!text) return 'Ieraksti atbildi';
  const r = autoJudge(text, cq.a);
  state.answer = { by: keyOf(pid), pid, name: p.name, text, ok: r.ok, score: r.score };
  if (r.sure) { act(r.ok ? 'host:correct' : 'host:wrong'); return null; }
  // Robežgadījums — izšķir pārējie (komandās: citu komandu spēlētāji)
  const mine = keyOf(pid);
  const voters = state.order.filter((id) => online(id) && id !== pid && (!state.teamMode || keyOf(id) !== mine));
  if (!voters.length) { act(r.ok ? 'host:correct' : 'host:wrong'); return null; }
  clearTimer();
  state.vote = { text, pid, name: p.name, guess: r.ok, yes: [], no: [], voters, end: Date.now() + AUTO.VOTE * 1000 };
  fx('vote');
  broadcast();
  return null;
}
function autoVoteResolve() {
  const V = state.vote; if (!V) return;
  state.vote = null;
  const ok = V.yes.length + V.no.length ? V.yes.length >= V.no.length : V.guess;
  if (state.answer) state.answer.ok = ok, state.answer.voted = { yes: V.yes.length, no: V.no.length };
  act(ok ? 'host:correct' : 'host:wrong');
  // balsotāji jau redzēja pareizo atbildi — pārējiem vairs nav godīgi spiest pogu
  if (!ok && state.phase === 'question') act('host:reveal');
}
function autoNextStage() {
  if (state.boardRound !== 2 && state.board.round2) return act('host:round2');
  if (state.board.final && !state.final) {
    act('host:finalStart');
    if (!state.final || !state.final.eligible.length) act('host:end');
    return;
  }
  act('host:end');
}

// Izsauc pēc katras izmaiņas: ja solis mainījies, ieplāno nākamo automātisko darbību
function autoPlan() {
  if (!state.auto || state.phase === 'lobby' || state.phase === 'end') { if (autoHandle) autoStop(); return; }
  const F = state.final;
  const sig = JSON.stringify([state.phase, state.current, state.buzzed, state.buzzOpen, state.lockedOut.length, !!state.vote,
    state.vote && state.vote.yes.length + state.vote.no.length, state.controller, online(state.controller), state.dd && state.dd.wager,
    F && [Object.keys(F.wagers).length, Object.keys(F.answers).length, Object.keys(F.judged).length, F.answerShown]]);
  if (sig === autoSig) return;
  autoStop(); // iepriekšējā soļa plāns vairs neder
  autoSig = sig;
  const ph = state.phase;
  if (ph === 'board') {
    if (!unusedCells().length) return autoSchedule(2500, autoNextStage);
    if (!online(state.controller) || !canPlay(state.controller)) {
      return autoSchedule(3000, () => {
        const next = state.order.filter((id) => online(id) && canPlay(id));
        if (next.length) state.controller = next[Math.floor(Math.random() * next.length)];
        broadcast();
      });
    }
    return autoSchedule(AUTO.BOARD_PICK * 1000, () => { const u = unusedCells(); if (u.length) act('host:select', u[Math.floor(Math.random() * u.length)]); });
  }
  if (ph === 'dd_wager') return autoSchedule(25000, () => { if (state.phase === 'dd_wager') { applyDDWager(Math.min(maxBoardValue(), Math.max(0, scoreOf(state.dd.playerId))) || 0); broadcast(); } });
  if (ph === 'question') {
    if (state.vote) return autoSchedule(Math.max(500, state.vote.end - Date.now()), autoVoteResolve);
    if (state.buzzed) {
      const secs = (state.dd ? 5 : 0) + answerSecs() * (AUTO.ANSWER / 20);
      return autoSchedule(secs * 1000 + 800, () => {
        if (state.phase !== 'question' || !state.buzzed || state.vote) return;
        state.answer = { by: keyOf(state.buzzed), pid: state.buzzed, name: state.players[state.buzzed].name, text: '', ok: false, timeout: true };
        act('host:wrong');
      });
    }
    if (state.buzzOpen) return autoSchedule(AUTO.NOBUZZ * 1000, () => act('host:reveal'));
    if (autoOpenHandle) return; // vadītāja iestatītā automātiskā atvēršana jau ieplānota
    return autoSchedule(AUTO.OPEN * 1000, () => { act('host:openBuzz'); fx('open'); });
  }
  if (ph === 'reveal') return autoSchedule(AUTO.REVEAL * 1000, () => {
    act('host:toBoard');
    // izvēlētājs paliek tas, kurš pēdējais atbildēja pareizi (to jau iestata host:correct)
  });
  if (ph === 'final_wager') {
    const all = F.eligible.every((k) => F.wagers[k] != null);
    return autoSchedule(all ? 1500 : AUTO.FWAGER * 1000, () => act('host:finalQuestion'));
  }
  if (ph === 'final_q') {
    const all = F.eligible.every((k) => F.answers[k] != null);
    if (all) return autoSchedule(1500, () => act('host:finalStopTime'));
    if (!state.timer) return autoSchedule(AUTO.FANSWER * 1000, () => act('host:finalStopTime'));
    return;
  }
  if (ph === 'final_judge') {
    const next = F.eligible.find((k) => F.judged[k] == null);
    if (next) return autoSchedule(AUTO.FSTEP * 1000, () => {
      const r = autoJudge(F.answers[next] || '', state.board.final.a);
      act('host:finalMark', { id: next, correct: !!F.answers[next] && r.ok });
    });
    if (!F.answerShown) return autoSchedule(AUTO.FSTEP * 1000, () => act('host:finalShowAnswer'));
    return autoSchedule(6000, () => act('host:end'));
  }
}

// 🎵 Uzmini dziesmu
const dziesmas = require('./dziesmas')({ ioServer, HOST_PIN, tour, mediaUrl });
// Dziesmu saraksts pa HTTP (pēc plašsarakstu importa tas var būt lielāks par socket ziņas limitu)
app.post('/api/dziesmas/library', hostOnly, express.json({ limit: '30mb' }), (req, res) => {
  const r = dziesmas.saveLibrary(req.body);
  res.status(r.ok ? 200 : 400).json({ ...r, storage: store.status() });
});
app.get('/api/glabatuve', hostOnly, (req, res) => res.json(store.status()));
// Render pirms izslēgšanas (miegs, jauna versija) sūta SIGTERM — paspējam pierakstīt nenosūtītās izmaiņas
process.once('SIGTERM', async () => {
  await Promise.race([dziesmas.flush(), new Promise((r) => setTimeout(r, 8000))]);
  process.exit(0);
});
// 🗣️ Alias un 🎭 Mēmais šovs
const alias = require('./alias')({ ioServer, HOST_PIN, tour });
const memais = require('./memais')({ ioServer, HOST_PIN, tour });
const tonis = require('./tonis')({ ioServer, HOST_PIN, tour });
// 🕵️ Kurmis
const kurmis = require('./kurmis')({ ioServer, HOST_PIN, tour });
// 🎭 Blefs
const blefs = require('./blefs')({ ioServer, HOST_PIN, tour });
// 🌘 Pilsētas noslēpums
const pilseta = require('./pilseta')({ ioServer, HOST_PIN, tour });
// ⚔️ Vīrieši pret sievietēm
const vs = require('./vs')({ ioServer, HOST_PIN, tour });
// 🛠️ Admin panelis (testa režīms ar botiem) — tikai ar sākuma lapas paroli
require('./admin')({ ioServer, PORT, HOST_PIN, tour, hubOkHeaders: (headers) => hubOk({ headers }) });
app.get('/admin/questions.json', (req, res) => {
  if (!hubOk(req)) return res.status(403).json({ error: 'forbidden' });
  res.set('Cache-Control', 'no-store').json(cleanBoard(state.board));
});
app.get(['/admin', '/admin/'], (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (!hubOk(req)) return res.redirect('/');
  res.sendFile(path.join(__dirname, 'views', 'admin.html'));
});

// Sākuma lapai: kura spēle notiek un cik tajā spēlētāju (bez personīgas informācijas)
app.get('/api/status', (req, res) => {
  if (!hubOk(req)) return res.status(401).set('Cache-Control', 'no-store').json({ error: 'locked' });
  res.set('Cache-Control', 'no-store').json({
    jeopardy: { players: Object.values(state.players).filter((p) => p.connected).length, phase: state.phase },
    dziesmas: dziesmas.status(),
    alias: alias.status(),
    memais: memais.status(),
    tonis: tonis.status(),
    kurmis: kurmis.status(),
    blefs: blefs.status(), pilseta: pilseta.status(), vs: vs.status(),
    turnirs: tour.status(),
    awakeUntil: awakeUntil(),
  });
});
// 📰 Vakara avīze — šī vakara partiju kopsavilkums (tikai vārdi un punkti, lai var nosūtīt draugiem)
app.get(['/avize', '/avize/'], (req, res) => res.set('Cache-Control', 'no-store').sendFile(path.join(__dirname, 'views', 'avize.html')));
app.get('/api/avize', (req, res) => res.set('Cache-Control', 'no-store').json({ ...tour.night(), canEdit: hubOk(req) }));
app.post('/api/avize/clear', (req, res) => { if (!hubOk(req)) return res.status(403).json({ error: 'forbidden' }); tour.clearNight(); res.json({ ok: true }); });
app.get('/vaditajs', (req, res) => res.redirect('/'));
app.get('/vaditajs/', (req, res) => res.redirect('/'));

server.listen(PORT, () => {
  console.log(`Viktorīna darbojas: http://localhost:${PORT}`);
  console.log(`  Spēles: /jeopardy/, /dziesmas/, /alias/, /memais/, /tonis/, /kurmis/, /blefs/, /pilseta/, /vs/, /turnirs/ (vadītāja PIN: ${HOST_PIN === '1234' ? '1234 — nomaini ar HOST_PIN' : 'iestatīts'})`);
});
