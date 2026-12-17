// 🎵 Uzmini dziesmu — komandu spēle ar pieaugošiem dziesmu fragmentiem.
// Socket.IO kanāls: /dziesmas. Dziesmas skan TV ekrānā (Spotify vai savs mp3).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const store = require('./datastore');
const STORE_DOC = 'dziesmas/biblioteka.json';

const SONGS_FILE = path.join(__dirname, 'songs.json');
const COLORS = ['#ff5e7e', '#4da3ff', '#ffd04d', '#5fe08a', '#c77dff', '#ff9f43', '#3ee0d0', '#ff7ad9'];
const DEFAULT_TEAMS = ['Sarkanie', 'Zilie'];

const str = (v) => (v == null ? '' : String(v).trim());
// 1 / 21 → vienskaitlis, citādi daudzskaitlis (latviešu skaitļa vārdu saskaņa)
const pl = (n, one, many) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? one : many}`;
const num = (v, d, min = 0, max = 1e9) => (Number.isFinite(Number(v)) && v !== '' && v != null ? Math.min(max, Math.max(min, Number(v))) : d);

// ---------- Atbilžu salīdzināšana ----------
function norm(s) {
  return str(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/\s+-\s+.*$/, '')            // "- Remastered 2011"
    .replace(/[([{].*?[)\]}]/g, ' ')      // (feat. ...), [Live]
    .replace(/\b(feat|ft|featuring)\b.*$/, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ').trim()
    .replace(/^(the|a) /, '');
}
function lev(a, b) {
  const m = a.length, n = b.length;
  if (!m || !n) return Math.max(m, n);
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
function similar(answer, correct) {
  // der arī teksts iekavās, piem. "The Ketchup Song (Aserejé)" → "Aserejé"
  const alts = [...str(correct).matchAll(/[([](.*?)[)\]]/g)].map((m) => m[1]).filter((x) => !/^(feat|ft|with|from|remaster|live|radio|single|version)/i.test(x));
  if (alts.some((x) => similar1(answer, x))) return true;
  return similar1(answer, correct);
}
function similar1(answer, correct) {
  const a = norm(answer), c = norm(correct);
  if (!a || !c) return false;
  if (a === c || a.replace(/ /g, '') === c.replace(/ /g, '')) return true;
  if (c.length >= 4 && (a.includes(c) || (a.length >= 4 && c.includes(a) && a.length >= c.length * 0.6))) return true;
  return 1 - lev(a, c) / Math.max(a.length, c.length) >= 0.75;
}
// Izpildītājs: pietiek ar vienu no vārdiem sarakstā ("A & B", "A feat. B", "A, B")
const artistMatch = (answer, artist) => str(artist).split(/\s*(?:,|&|\bx\b|\bfeat\.?|\bft\.?|\band\b)\s*/i).filter(Boolean).concat([artist]).some((p) => similar(answer, p));

// ---------- Dziesmu saraksts ----------
function validate(b) {
  if (!b || !Array.isArray(b.songs)) throw new Error('Trūkst "songs" saraksta');
  const frags = (Array.isArray(b.fragments) ? b.fragments : [2, 5, 10, 20]).map(Number).filter((x) => x > 0).slice(0, 8);
  const pts = (Array.isArray(b.points) ? b.points : []).map(Number);
  return {
    title: str(b.title) || 'Uzmini dziesmu',
    updatedAt: Number(b.updatedAt) || 0,
    spotifyClientId: str(b.spotifyClientId).replace(/[^a-zA-Z0-9]/g, ''),
    fragments: frags.length ? frags : [2, 5, 10, 20],
    points: (frags.length ? frags : [1, 2, 3, 4]).map((_, i) => (Number.isFinite(pts[i]) ? pts[i] : [500, 300, 200, 100, 50, 50, 50, 50][i])),
    songsPerGame: num(b.songsPerGame, 15, 1, 500),
    answerSeconds: num(b.answerSeconds, 30, 0, 600),
    attemptsPerFragment: num(b.attemptsPerFragment, 2, 1, 10),
    songs: b.songs.filter((s) => str(s.title)).map((s, i) => ({
      id: str(s.id) || 'u' + crypto.randomBytes(4).toString('hex') + i,
      title: str(s.title), artist: str(s.artist),
      year: Number(s.year) || null,
      uri: /^spotify:track:[A-Za-z0-9]+$/.test(str(s.uri)) ? str(s.uri) : '',
      cover: /^https:\/\//.test(str(s.cover)) ? str(s.cover) : '',
      audio: str(s.audio),
      start: num(s.start, 0, 0, 3600),
      // vairākas kategorijas, atdalītas ar komatu (piem., „Latviešu, Eirovīzija”)
      tag: tagsOf(s.tag).join(', ').slice(0, 160),
    })),
  };
}
function tagsOf(v) { return [...new Set(String(v == null ? '' : v).split(',').map((t) => t.trim().slice(0, 30)).filter(Boolean))]; }
function clean(b) {
  return {
    title: b.title, updatedAt: b.updatedAt, spotifyClientId: b.spotifyClientId,
    fragments: b.fragments, points: b.points, songsPerGame: b.songsPerGame, answerSeconds: b.answerSeconds, attemptsPerFragment: b.attemptsPerFragment,
    songs: b.songs.map((s) => {
      const o = { id: s.id, title: s.title, artist: s.artist };
      for (const k of ['year', 'uri', 'cover', 'audio', 'tag']) if (s[k]) o[k] = s[k];
      if (s.start) o.start = s.start;
      return o;
    }),
  };
}

const { buildAwards, secs } = require('./awards');
module.exports = function setupDziesmas({ ioServer, HOST_PIN, tour, mediaUrl }) {
  const io = ioServer.of('/dziesmas');
  require('./photos').attach(io, () => broadcast());
  const fairBuzz = require('./fairbuzz');
  fairBuzz.track(io);
  const buzzJudge = fairBuzz.judge(io, { factor: 0.5, award: (id, at) => awardBuzz(id, at) });
  let lib;
  try { lib = validate(JSON.parse(fs.readFileSync(SONGS_FILE, 'utf8'))); } catch (e) { console.error('songs.json:', e.message); lib = validate({ songs: [] }); }
  const BUILTIN_TAGS = new Map(lib.songs.filter((x) => x.tag).map((x) => [x.id, x.tag]));
  // Saglabā diskā un (ar nelielu aizturi, lai nav ieraksts par katru sīkumu) pastāvīgajā glabātuvē — privātajā GitHub
  let storeT = null, storeDirty = false;
  const flush = () => { clearTimeout(storeT); storeT = null; if (!storeDirty) return Promise.resolve(); storeDirty = false; return store.putDoc(STORE_DOC, clean(lib), `Dziesmas: ${lib.songs.length}`).catch((e) => { storeDirty = true; console.error('Glabātuve (dziesmas):', e.message); }); };
  const save = (delay = 30000) => {
    try { fs.writeFileSync(SONGS_FILE, JSON.stringify(clean(lib), null, 1)); } catch (_) {}
    storeDirty = true; clearTimeout(storeT); storeT = setTimeout(flush, delay);
  };

  const state = {
    mode: 'teams',    // teams | solo (katrs spēlē par sevi)
    phase: 'lobby',   // lobby | round | reveal | end
    teams: DEFAULT_TEAMS.map((name, i) => ({ id: 't' + i, name, color: COLORS[i], score: 0 })),
    players: {},      // id -> { id, token, name, teamId, connected }
    order: [],
    deck: [],         // dziesmu id šai spēlei
    roundNo: 0,
    round: null,      // { songId, stage, playing, buzzOpen, buzzed, locked[], answer, draft, titleBy, artistBy, log[] }
    screen: { spotify: 'nav', device: '', error: '' }, // TV ekrāna atskaņotāja statuss
    playSeq: 0,
    help: true,
    stats: {},        // spēlētāja id -> statistika apbalvojumiem
    missed: [],       // dziesmas, kuras neviens neuzminēja
    // Režīmi: "Uzmini gadu" bonuss pēc katras dziesmas; dziesmu atlase pēc desmitgadēm / kategorijām
    opts: { yearBonus: false, decades: [], tags: [] },
  };
  const YEAR_SECONDS = 20;
  const YEAR_PTS = [[0, 300], [2, 150], [5, 50]]; // [maks. kļūda gados, punkti]
  const yearPts = (diff) => (YEAR_PTS.find(([d]) => diff <= d) || [0, 0])[1];
  const decadeOf = (y) => (y ? Math.floor(y / 10) * 10 : null);
  // Dziesmas, kas atbilst izvēlētajām desmitgadēm/kategorijām (tukšs saraksts = visas)
  function pool() {
    const { decades, tags } = state.opts;
    return lib.songs.filter((s) => (!decades.length || decades.includes(decadeOf(s.year))) && (!tags.length || tagsOf(s.tag).some((t) => tags.includes(t))));
  }
  function poolInfo() {
    const dec = {}, tag = {};
    for (const s of lib.songs) { const d = decadeOf(s.year); if (d) dec[d] = (dec[d] || 0) + 1; for (const t of tagsOf(s.tag)) tag[t] = (tag[t] || 0) + 1; }
    return { decades: dec, tags: tag, size: pool().length, noYear: lib.songs.filter((s) => !s.year).length };
  }
  const AWARD_DEFS = [
    { icon: '🎧', title: 'Muzikālā enciklopēdija', get: (s) => s.titles + s.artists, fmt: (v) => pl(v, 'pareizs minējums', 'pareizi minējumi') },
    { icon: '⚡', title: 'No pirmajām notīm', get: (s) => s.first, fmt: (v) => v + '× jau pirmajā fragmentā' },
    { icon: '🏎️', title: 'Ātrākā poga', low: true, get: (s) => (s.react.length >= 2 ? s.react.reduce((a, b) => a + b, 0) / s.react.length : null), fmt: (v) => 'vidēji ' + secs(v) + ' līdz pogai' },
    { icon: '🎤', title: 'Izpildītāju eksperts', get: (s) => s.artists, min: 2, fmt: (v) => pl(v, 'uzminēts izpildītājs', 'uzminēti izpildītāji') },
    { icon: '⏱️', title: 'Laika mašīna', get: (s) => s.yearPts, min: 50, fmt: (v) => '+' + v + ' par gadu minēšanu' },
    { icon: '🎲', title: 'Drosmīgākais minētājs', get: (s) => s.wrong, min: 2, fmt: (v) => pl(v, 'neveiksmīgs minējums', 'neveiksmīgi minējumi') },
  ];
  function awards() {
    const list = buildAwards(state.stats, AWARD_DEFS, { max: 5 });
    const m = state.missed[0];
    if (m) list.push({ icon: '🎵', title: 'Neviens neuzminēja', ids: [], names: [m.title], value: m.artist + (state.missed.length > 1 ? ` (un vēl ${state.missed.length - 1})` : '') });
    return list;
  }
  let teamSeq = DEFAULT_TEAMS.length;

  // Individuālajā režīmā katram spēlētājam ir sava "komanda"
  const soloColor = (i) => COLORS[i] || `hsl(${(i * 67 + 20) % 360} 85% 66%)`;
  function syncSolo() {
    if (state.mode !== 'solo') return;
    const old = new Map(state.teams.map((t) => [t.solo, t]));
    state.teams = state.order.map((id, i) => {
      const p = state.players[id];
      const t = old.get(id) || { id: 'p' + id, score: 0, solo: id };
      Object.assign(t, { name: p.name, color: soloColor(i) });
      p.teamId = t.id;
      return t;
    });
  }
  let autoNext = null;
  const clearAuto = () => { if (autoNext) clearTimeout(autoNext.h); autoNext = null; };

  // ---------- Taimeris atbildei ----------
  let timer = null;
  function clearTimer() { if (timer) clearTimeout(timer.h); timer = null; }
  function startTimer(sec, onEnd) {
    clearTimer();
    if (!sec) return;
    timer = { end: Date.now() + sec * 1000, total: sec * 1000, h: setTimeout(() => { timer = null; onEnd(); broadcast(); }, sec * 1000) };
  }

  const song = () => state.round && lib.songs.find((s) => s.id === state.round.songId);
  const stagePoints = () => (state.round ? lib.points[Math.max(0, state.round.stage)] ?? 0 : 0);
  const teamOf = (pid) => state.players[pid]?.teamId;
  const fx = (type, extra = {}) => io.to('public').to('host').emit('fx', { type, ...extra });

  // TV ekrānam: ko atskaņot (tikai ekrānam un vadītājam — telefoniem dziesmu nesūtām)
  function playCmd(action, extra = {}) {
    const s = song();
    const payload = { action, seq: ++state.playSeq, ...extra };
    if (s) Object.assign(payload, {
      song: { id: s.id, title: s.title, artist: s.artist, uri: s.uri, audio: mediaUrl(s.audio), start: s.start },
    });
    io.to('screen').emit('play', payload);
  }

  function snapshot(forHost) {
    const R = state.round, s = song();
    const showSong = forHost || state.phase === 'reveal' || state.phase === 'end';
    return {
      title: lib.title,
      mode: state.mode,
      attemptsPerFragment: lib.attemptsPerFragment,
      phase: state.phase,
      help: state.help,
      ...endInfo(),
      fragments: lib.fragments,
      points: lib.points,
      spotifyClientId: lib.spotifyClientId,
      answerSeconds: lib.answerSeconds,
      roundNo: state.roundNo,
      totalRounds: state.deck.length + state.roundNo,
      teams: state.teams.map((t) => ({ ...t, members: state.order.filter((id) => state.players[id].teamId === t.id).map((id) => ({ id, name: state.players[id].name, connected: state.players[id].connected })) })),
      unassigned: state.order.filter((id) => !state.players[id].teamId).map((id) => ({ id, name: state.players[id].name })),
      screen: state.screen,
      librarySize: lib.songs.length, songsPerGame: lib.songsPerGame,
      opts: state.opts,
      pool: forHost ? poolInfo() : { size: pool().length },
      round: R && {
        stage: R.stage, playing: R.playing, buzzOpen: R.buzzOpen, buzzed: R.buzzed, locked: R.locked,
        answer: R.answer, draft: forHost ? R.draft : undefined, judged: R.judged,
        titleBy: R.titleBy, artistBy: R.artistBy, log: R.log,
        attempts: R.attempts, exhausted: R.exhausted, playFailed: R.playFailed || null,
        need: { title: !R.titleBy, artist: !R.artistBy },
        known: s && { title: R.titleBy ? s.title : null, artist: R.artistBy ? s.artist : null },
        autoNextIn: autoNext ? Math.max(0, autoNext.at - Date.now()) : null,
        lastStage: R.stage >= lib.fragments.length - 1,
        points: stagePoints(),
        suggest: forHost && R.answer ? { title: !R.titleBy && similar(R.answer.title, s?.title), artist: !R.artistBy && artistMatch(R.answer.artist, s?.artist) } : undefined,
        song: s && showSong ? { title: s.title, artist: s.artist, year: R.year && R.year.open && !forHost ? null : s.year, cover: s.cover } : null,
        year: R.year && {
          open: R.year.open, result: R.year.result,
          // kamēr minēšana atvērta, citiem nerāda, ko kurš minējis — tikai to, ka minējis
          guesses: Object.fromEntries(Object.entries(R.year.guesses).map(([tid, g]) => [tid, forHost || !R.year.open ? g : { by: g.by }])),
        },
      },
      timer: timer && { remaining: Math.max(0, timer.end - Date.now()), total: timer.total },
    };
  }
  function stat(id) { const p = state.players[id]; if (!p) return null; return (state.stats[id] = state.stats[id] || { name: p.name, titles: 0, artists: 0, first: 0, wrong: 0, react: [], yearPts: 0 }); }
  // Beigu apbalvojumi + turnīra punkti
  function endInfo() {
    if (state.phase !== 'end') return { awards: null, tour: null };
    const aw = awards();
    if (!state.tourKey) state.tourKey = Date.now();
    const groups = tour ? tour.placeByScore(state.teams.map((t) => ({ names: state.order.filter((id) => state.players[id].teamId === t.id).map((id) => state.players[id].name), label: t.name, score: t.score }))) : [];
    return { awards: aw, tour: tour ? tour.report('dziesmas', state.tourKey, { groups, awards: aw }) : null };
  }

  function awardBuzz(id, pressedAt) {
    const p = state.players[id], R = state.round;
    if (!p || !p.teamId || !R || state.phase !== 'round' || !R.buzzOpen || R.buzzed || R.exhausted || R.locked.includes(p.teamId)) return false;
    R.buzzed = p.teamId; R.buzzOpen = false; R.playing = false; R.buzzerId = p.id;
    { const t = stat(p.id); if (t && R.stageAt) t.react.push(Math.max(0, pressedAt - R.stageAt)); }
    R.draft = { title: '', artist: '', by: p.name };
    playCmd('pause');
    startTimer(lib.answerSeconds, submitAnswer);
    fx('buzz', { teamId: p.teamId, by: p.name });
    broadcast();
    return true;
  }

  function broadcast() {
    io.to('public').emit('state', snapshot(false));
    io.to('host').emit('state', snapshot(true));
  }

  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  // "Uzmini gadu": minēšanas beigas un punkti
  function closeYear() {
    const R = state.round, sg = song();
    if (!R || !R.year || !R.year.open) return;
    clearTimer();
    R.year.open = false;
    R.year.result = state.teams.map((t) => {
      const g = R.year.guesses[t.id];
      if (!g || !sg?.year) return { teamId: t.id, guess: null, diff: null, pts: 0 };
      const diff = Math.abs(g.y - sg.year), pts = yearPts(diff);
      t.score += pts;
      { const st = stat(g.pid); if (st) st.yearPts += pts; }
      return { teamId: t.id, guess: g.y, by: g.by, diff, pts };
    }).sort((a, b) => (a.diff ?? 1e9) - (b.diff ?? 1e9));
    fx('yearResult', { best: R.year.result[0]?.pts > 0 ? R.year.result[0].teamId : null });
  }

  // Jau atskaņotās dziesmas (id -> laiks): jaunā spēlē vispirms ņem neskanējušās, tad senāk skanējušās
  const PLAYED_FILE = require('path').join(__dirname, '.played.json');
  let played = new Map();
  try { played = new Map(Object.entries(JSON.parse(require('fs').readFileSync(PLAYED_FILE, 'utf8')))); } catch (_) { /* vēl nav */ }
  const savePlayed = () => { try { require('fs').writeFileSync(PLAYED_FILE, JSON.stringify(Object.fromEntries(played))); } catch (_) { /* nav kritiski */ } };
  function nextSong() {
    if (state.round && state.round.year && state.round.year.open) closeYear();
    clearTimer(); clearAuto();
    const id = state.deck.shift();
    if (!id) { state.phase = 'end'; state.round = null; playCmd('stop'); fx('fanfare'); return; }
    state.roundNo++;
    played.set(id, Date.now()); savePlayed();
    state.phase = 'round';
    state.round = { songId: id, stage: -1, playing: false, buzzOpen: false, buzzed: null, locked: [], attempts: 0, exhausted: false, answer: null, draft: null, judged: null, titleBy: null, artistBy: null, log: [] };
    playCmd('load');
  }

  function playStage(stage) {
    const R = state.round;
    if (!R || state.phase !== 'round' || stage < 0 || stage >= lib.fragments.length) return;
    const replay = stage === R.stage;
    clearTimer(); clearAuto();
    R.stage = stage;
    R.playing = true;
    R.stageAt = Date.now();
    R.buzzed = null; R.answer = null; R.draft = null; R.judged = null; R.playFailed = null;
    // jaunā fragmentā visi atkal var minēt (līdz N mēģinājumiem); atkārtojot to pašu — skaitītājs paliek
    if (!replay) { R.locked = []; R.attempts = 0; R.exhausted = false; }
    R.buzzOpen = !R.exhausted && state.teams.some((t) => !R.locked.includes(t.id));
    if (R.exhausted) stageExhausted();
    // TV ekrāns nav atvērts — nav, kas atskaņo; nekavējamies "skan…" stāvoklī
    if (!io.adapter.rooms.get('screen')?.size) { R.playing = false; R.playFailed = 'TV ekrāns nav atvērts'; io.to('host').emit('notice', 'TV ekrāns nav atvērts — fragments neskanēja. Atver TV ekrānu un spied „Atkārtot fragmentu”'); return; }
    playCmd('fragment', { seconds: lib.fragments[stage] });
  }

  // Fragmentā mēģinājumi beigušies → pēc brīža automātiski nākamais fragments (vai atklāšana)
  function stageExhausted() {
    const R = state.round;
    R.buzzOpen = false; R.exhausted = true;
    const stage = R.stage, songId = R.songId, last = stage >= lib.fragments.length - 1;
    clearAuto();
    autoNext = { at: Date.now() + 3500, h: setTimeout(() => {
      autoNext = null;
      const r = state.round;
      if (!r || r.songId !== songId || r.stage !== stage || state.phase !== 'round') return;
      if (last) reveal(); else playStage(stage + 1);
      broadcast();
    }, 3500) };
  }

  function reveal() {
    clearTimer(); clearAuto();
    if (!state.round) return;
    state.phase = 'reveal';
    if (!state.round.titleBy && !state.round.missedLogged) { const sg = song(); if (sg) state.missed.push({ title: sg.title, artist: sg.artist }); state.round.missedLogged = true; }
    state.round.buzzOpen = false;
    state.round.buzzed = null;
    state.round.playing = true;
    if (!state.round.revealPlayed) { state.round.revealPlayed = true; playCmd('reveal'); }
    fx('reveal');
    const sg = song();
    if (state.opts.yearBonus && sg && sg.year && !state.round.year) {
      state.round.year = { open: true, guesses: {}, result: null };
      startTimer(YEAR_SECONDS, closeYear);
    }
  }

  function submitAnswer() {
    const R = state.round;
    if (!R || !R.buzzed || R.answer) return;
    R.answer = R.draft || { title: '', artist: '' };
    clearTimer();
  }

  io.on('connection', (socket) => {
    socket.on('screen:join', () => { socket.join('public'); socket.join('screen'); socket.data.isScreen = true; socket.emit('state', snapshot(false)); });

    // ===== Spēlētājs =====
    const me = () => state.players[socket.data.playerId];
    socket.on('player:join', ({ name, token } = {}, cb = () => {}) => {
      name = str(name).slice(0, 20);
      let p = token && Object.values(state.players).find((x) => x.token === token);
      if (!p) {
        if (!name) return cb({ error: 'Ievadi vārdu' });
        const same = Object.values(state.players).find((x) => x.name.toLowerCase() === name.toLowerCase());
        // tas pats cilvēks no cita telefona / pēc pārlūka datu dzēšanas — atgriežas savā vietā ar saviem punktiem
        if (same && !same.connected) p = same;
        else if (same) return cb({ error: 'Šāds vārds jau ir aizņemts — pievieno, piemēram, uzvārda pirmo burtu' });
      }
      if (!p) {
        p = { id: crypto.randomBytes(4).toString('hex'), token: crypto.randomBytes(16).toString('hex'), name, teamId: null, connected: true };
        state.players[p.id] = p; state.order.push(p.id);
      }
      p.connected = true;
      socket.data.playerId = p.id;
      socket.join('public');
      syncSolo();
      cb({ id: p.id, token: p.token, name: p.name });
      // pārlādēja telefonu, kamēr komanda raksta atbildi — atdodam jau ierakstīto
      const R = state.round;
      if (R && p.teamId && R.buzzed === p.teamId && R.draft && !R.answer) socket.emit('draftRestore', { title: R.draft.title, artist: R.draft.artist });
      broadcast();
    });
    socket.on('player:team', (teamId) => {
      const p = me();
      if (!p || state.mode === 'solo' || !state.teams.some((t) => t.id === teamId)) return;
      if (p.teamId && state.round && state.round.buzzed === p.teamId) return; // nevar pārbēgt atbildes laikā (bez komandas esošais drīkst izvēlēties vienmēr)
      p.teamId = teamId;
      broadcast();
    });
    socket.on('player:buzz', () => {
      const p = me(), R = state.round;
      if (!p || !p.teamId || !R || state.phase !== 'round' || !R.buzzOpen || R.buzzed || R.exhausted || R.locked.includes(p.teamId)) return;
      buzzJudge.press(socket, p.id); // uzvarētāju nosaka pēc tīkla aiztures kompensācijas
    });
    socket.on('player:draft', ({ title, artist } = {}) => {
      const p = me(), R = state.round;
      if (!p || !R || R.buzzed !== p.teamId || R.answer) return;
      R.draft = { title: str(title).slice(0, 80), artist: str(artist).slice(0, 80), by: p.name };
      io.to('host').emit('state', snapshot(true));
      io.to('public').emit('draft', { teamId: p.teamId, typing: true });
    });
    socket.on('player:answer', ({ title, artist } = {}) => {
      const p = me(), R = state.round;
      if (!p || !R || R.buzzed !== p.teamId || R.answer) return;
      R.draft = { title: str(title).slice(0, 80), artist: str(artist).slice(0, 80), by: p.name };
      submitAnswer();
      broadcast();
    });
    socket.on('player:year', (y) => {
      const p = me(), R = state.round;
      y = Math.round(Number(y));
      if (!p || !p.teamId || !R || state.phase !== 'reveal' || !R.year || !R.year.open || !(y >= 1900 && y <= 2100)) return;
      R.year.guesses[p.teamId] = { y, by: p.name, pid: p.id };
      if (state.teams.every((t) => R.year.guesses[t.id] || !state.order.some((id) => state.players[id].teamId === t.id && state.players[id].connected))) closeYear();
      broadcast();
    });
    socket.on('disconnect', () => {
      const id = socket.data.playerId;
      if (id && state.players[id] && ![...io.sockets.values()].some((s) => s !== socket && s.data.playerId === id)) {
        state.players[id].connected = false; broadcast();
      }
      if (socket.data.isScreen && ![...io.sockets.values()].some((s) => s !== socket && s.data.isScreen)) {
        state.screen = { spotify: 'nav', device: '', error: 'TV ekrāns nav atvērts' }; broadcast();
      }
    });

    // ===== TV ekrāns ziņo =====
    socket.on('screen:status', (st = {}) => {
      if (!socket.data.isScreen) return;
      state.screen = { spotify: str(st.spotify).slice(0, 20), device: str(st.device).slice(0, 60), error: str(st.error).slice(0, 200) };
      io.to('host').emit('state', snapshot(true));
    });
    socket.on('screen:fragmentEnded', (seq) => {
      if (!socket.data.isScreen || seq !== state.playSeq || !state.round) return;
      state.round.playing = false;
      broadcast();
    });
    socket.on('screen:playFailed', ({ seq, error } = {}) => {
      if (!socket.data.isScreen || seq !== state.playSeq || !state.round) return;
      state.round.playing = false; state.round.playFailed = str(error).slice(0, 120) || 'nezināma kļūda';
      io.to('host').emit('notice', `Fragments neatskanēja (${str(error).slice(0, 120)}) — spied „↻ Atkārtot fragmentu”`);
      broadcast();
    });
    socket.on('screen:notFound', (id) => {
      if (!socket.data.isScreen || !state.round || state.round.songId !== id || state.phase !== 'round') return;
      const s = song();
      io.to('host').emit('notice', `Spotify neatrada „${s?.artist} — ${s?.title}” — dziesma izlaista`);
      state.roundNo--;
      nextSong(); broadcast();
    });
    // Ekrāns atrada dziesmu Spotify — saglabājam, lai nākamreiz nav jāmeklē
    socket.on('screen:resolved', ({ id, uri, cover, year } = {}) => {
      if (!socket.data.isScreen) return;
      const s = lib.songs.find((x) => x.id === id);
      if (!s) return;
      if (/^spotify:track:[A-Za-z0-9]+$/.test(str(uri))) s.uri = uri;
      if (/^https:\/\//.test(str(cover))) s.cover = cover;
      if (!s.year && Number(year) >= 1900 && Number(year) <= 2100) s.year = Number(year);
      save();
      if (state.phase === 'reveal') broadcast();
    });

    // ===== Vadītājs =====
    socket.on('host:auth', (pin, cb = () => {}) => {
      if (typeof cb !== 'function') return; const pinErr = require('./hostauth').checkSocket(socket, pin); if (pinErr) return cb({ error: pinErr });
      socket.data.isHost = true; socket.join('host');
      cb({ ok: true, updatedAt: lib.updatedAt });
      socket.emit('state', snapshot(true));
    });
    const hostOn = (ev, fn) => socket.on(ev, (...a) => { if (!socket.data.isHost) return; fn(...a); broadcast(); });

    hostOn('host:mode', (m) => {
      if (!['teams', 'solo'].includes(m) || m === state.mode || !['lobby', 'end'].includes(state.phase)) return;
      state.mode = m;
      if (m === 'solo') { state.teams = []; syncSolo(); }
      else {
        teamSeq = DEFAULT_TEAMS.length;
        state.teams = DEFAULT_TEAMS.map((name, i) => ({ id: 't' + i, name, color: COLORS[i], score: 0 }));
        for (const p of Object.values(state.players)) p.teamId = null;
      }
    });
    hostOn('host:teamAdd', () => {
      if (state.mode === 'solo') return;
      if (state.teams.length >= COLORS.length) return;
      const used = new Set(state.teams.map((t) => t.color));
      state.teams.push({ id: 't' + teamSeq++, name: `Komanda ${state.teams.length + 1}`, color: COLORS.find((c) => !used.has(c)), score: 0 });
    });
    hostOn('host:teamRename', ({ id, name }) => { const t = state.teams.find((x) => x.id === id); if (t && str(name)) t.name = str(name).slice(0, 24); });
    hostOn('host:teamRemove', (id) => {
      if (state.teams.length <= 1) return;
      state.teams = state.teams.filter((t) => t.id !== id);
      for (const p of Object.values(state.players)) if (p.teamId === id) p.teamId = null;
    });
    hostOn('host:teamScore', ({ id, delta }) => { const t = state.teams.find((x) => x.id === id); if (t) t.score += Number(delta) || 0; });
    hostOn('host:movePlayer', ({ id, teamId }) => { const p = state.players[id]; if (p) p.teamId = state.teams.some((t) => t.id === teamId) ? teamId : null; });
    hostOn('host:autoTeams', () => {
      // sadala spēlētājus pa komandām vienmērīgi
      const ids = shuffle([...state.order]);
      ids.forEach((id, i) => { state.players[id].teamId = state.teams[i % state.teams.length].id; });
    });
    hostOn('host:kick', (id) => {
      for (const s of io.sockets.values()) if (s.data.playerId === id) { s.emit('kicked'); s.data.playerId = null; }
      const tid = state.players[id]?.teamId;
      delete state.players[id]; state.order = state.order.filter((x) => x !== id);
      syncSolo();
      // izmestais (individuālajā režīmā) tieši atbildēja — atbrīvojam pogu citiem
      const R = state.round;
      if (R && R.buzzed && R.buzzed === tid && !state.teams.some((t) => t.id === tid)) { clearTimer(); R.buzzed = null; R.answer = null; R.draft = null; R.buzzOpen = state.phase === 'round' && R.stage >= 0 && !R.exhausted; }
    });

    hostOn('host:opts', (o = {}) => {
      if (typeof o.yearBonus === 'boolean') state.opts.yearBonus = o.yearBonus;
      if (Array.isArray(o.decades)) state.opts.decades = o.decades.map(Number).filter((d) => d >= 1900 && d <= 2100 && d % 10 === 0).slice(0, 20);
      if (Array.isArray(o.tags)) state.opts.tags = o.tags.map((t) => str(t).slice(0, 30)).filter(Boolean).slice(0, 30);
    });
    hostOn('host:yearClose', closeYear);
    hostOn('host:start', () => {
      if (!pool().length) return;
      syncSolo();
      for (const t of state.teams) t.score = 0;
      state.stats = {}; state.missed = []; state.tourKey = Date.now();
      state.deck = shuffle(pool().map((s) => s.id)).sort((a, b) => (played.get(a) || 0) - (played.get(b) || 0)).slice(0, lib.songsPerGame);
      state.roundNo = 0;
      nextSong();
    });
    hostOn('host:play', (stage) => playStage(Number.isInteger(stage) ? stage : (state.round?.stage ?? -1) + 1));
    hostOn('host:pause', () => { if (state.round) { state.round.playing = false; playCmd('pause'); } });
    hostOn('host:resume', () => { if (state.round) { state.round.playing = true; playCmd('resume'); } });
    hostOn('host:judge', ({ title, artist }) => {
      const R = state.round;
      if (!R || !R.buzzed) return;
      if (!R.answer) submitAnswer();
      const team = state.teams.find((t) => t.id === R.buzzed);
      const pts = stagePoints();
      // var minēt tikai to, kas vēl nav uzminēts
      const need = { title: !R.titleBy, artist: !R.artistBy };
      const gotT = !!title && need.title, gotA = !!artist && need.artist;
      let gained = 0;
      if (gotT) { gained += pts; R.titleBy = R.buzzed; }
      if (gotA) { gained += Math.round(pts / 2); R.artistBy = R.buzzed; }
      if (team) team.score += gained;
      { const t = stat(R.buzzerId); if (t) { if (gotT) t.titles++; if (gotA) t.artists++; if (!gained) t.wrong++; if (gained && R.stage === 0) t.first++; } }
      const done = R.titleBy && R.artistBy;
      R.judged = { title: gotT, artist: gotA, gained };
      R.log.push({ teamId: R.buzzed, answer: R.answer, title: gotT, artist: gotA, gained, stage: R.stage, need });
      fx(done ? 'correct' : gained ? 'partial' : 'wrong', { teamId: R.buzzed, delta: gained });
      if (done) return reveal();
      // vēl nav viss uzminēts — nākamais mēģinājums citai komandai/spēlētājam
      R.locked.push(R.buzzed);
      R.attempts++;
      R.buzzed = null; R.answer = null; R.draft = null;
      if (R.attempts >= lib.attemptsPerFragment || state.teams.every((t) => R.locked.includes(t.id))) return stageExhausted();
      R.buzzOpen = R.stage >= 0;
    });
    hostOn('host:help', (on) => { state.help = !!on; });
    hostOn('host:reveal', reveal);
    hostOn('host:next', nextSong);
    hostOn('host:end', () => { if (state.round?.year?.open) closeYear(); clearTimer(); clearAuto(); state.phase = 'end'; state.round = null; playCmd('stop'); fx('fanfare'); });
    hostOn('host:reset', () => {
      clearTimer(); clearAuto();
      for (const t of state.teams) t.score = 0;
      Object.assign(state, { phase: 'lobby', round: null, deck: [], roundNo: 0 });
      playCmd('stop');
    });

    socket.on('host:getLibrary', (cb = () => {}) => { if (socket.data.isHost) cb(clean(lib)); });
    socket.on('host:saveLibrary', (data, cb = () => {}) => {
      if (!socket.data.isHost || typeof cb !== 'function') return;
      cb(saveLibrary(data));
    });
  });

  function saveLibrary(data) {
    try {
      lib = validate(typeof data === 'string' ? JSON.parse(data) : data);
      // Sena kopija bez kategorijām (piem., atjaunota no pārlūka pēc atjauninājuma) → pieliekam iebūvētās kategorijas
      if (!lib.songs.some((x) => x.tag)) for (const x of lib.songs) if (BUILTIN_TAGS.has(x.id)) x.tag = BUILTIN_TAGS.get(x.id);
      save(8000);
      broadcast();
      return { ok: true, updatedAt: lib.updatedAt, count: lib.songs.length };
    } catch (e) { return { error: e.message }; }
  }

  // Pēc servera starta (arī pēc Render miega) ielādē saglabāto sarakstu; pirmajā reizē ieliek glabātuvē esošo
  (async () => {
    try {
      const d = await store.getDoc(STORE_DOC);
      if (d && Array.isArray(d.songs)) {
        const v = validate(d);
        if (!v.songs.some((x) => x.tag)) for (const x of v.songs) if (BUILTIN_TAGS.has(x.id)) x.tag = BUILTIN_TAGS.get(x.id);
        if (state.phase === 'lobby') { lib = v; broadcast(); console.log(`Dziesmu saraksts ielādēts: ${lib.songs.length} dziesmas (${store.status().mode})`); }
      } else { storeDirty = true; await flush(); }
    } catch (e) { console.error('Dziesmu glabātuve nav pieejama:', e.message, '— izmantoju songs.json'); }
  })();

  // Ekrānam vajag Client ID arī pirms vadītāja pieslēgšanās
  const status = () => ({ players: Object.values(state.players).filter((p) => p.connected).length, phase: state.phase });
  return { status, saveLibrary, flush, getClientId: () => lib.spotifyClientId, _test: { similar, artistMatch, norm } };
};
