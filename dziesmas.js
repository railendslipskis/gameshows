// 🎵 Uzmini dziesmu — komandu spēle ar pieaugošiem dziesmu fragmentiem.
// Socket.IO kanāls: /dziesmas. Dziesmas skan TV ekrānā (Spotify vai savs mp3).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SONGS_FILE = path.join(__dirname, 'songs.json');
const COLORS = ['#ff5e7e', '#4da3ff', '#ffd04d', '#5fe08a', '#c77dff', '#ff9f43', '#3ee0d0', '#ff7ad9'];
const DEFAULT_TEAMS = ['Sarkanie', 'Zilie'];

const str = (v) => (v == null ? '' : String(v).trim());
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
    songs: b.songs.filter((s) => str(s.title)).map((s, i) => ({
      id: str(s.id) || 'u' + crypto.randomBytes(4).toString('hex') + i,
      title: str(s.title), artist: str(s.artist),
      year: Number(s.year) || null,
      uri: /^spotify:track:[A-Za-z0-9]+$/.test(str(s.uri)) ? str(s.uri) : '',
      cover: /^https:\/\//.test(str(s.cover)) ? str(s.cover) : '',
      audio: str(s.audio),
      start: num(s.start, 0, 0, 3600),
    })),
  };
}
function clean(b) {
  return {
    title: b.title, updatedAt: b.updatedAt, spotifyClientId: b.spotifyClientId,
    fragments: b.fragments, points: b.points, songsPerGame: b.songsPerGame, answerSeconds: b.answerSeconds,
    songs: b.songs.map((s) => {
      const o = { id: s.id, title: s.title, artist: s.artist };
      for (const k of ['year', 'uri', 'cover', 'audio']) if (s[k]) o[k] = s[k];
      if (s.start) o.start = s.start;
      return o;
    }),
  };
}

module.exports = function setupDziesmas({ ioServer, HOST_PIN, mediaUrl }) {
  const io = ioServer.of('/dziesmas');
  let lib;
  try { lib = validate(JSON.parse(fs.readFileSync(SONGS_FILE, 'utf8'))); } catch (e) { console.error('songs.json:', e.message); lib = validate({ songs: [] }); }
  const save = () => { try { fs.writeFileSync(SONGS_FILE, JSON.stringify(clean(lib), null, 1)); } catch (_) {} };

  const state = {
    phase: 'lobby',   // lobby | round | reveal | end
    teams: DEFAULT_TEAMS.map((name, i) => ({ id: 't' + i, name, color: COLORS[i], score: 0 })),
    players: {},      // id -> { id, token, name, teamId, connected }
    order: [],
    deck: [],         // dziesmu id šai spēlei
    roundNo: 0,
    round: null,      // { songId, stage, playing, buzzOpen, buzzed, locked[], answer, draft, titleBy, artistBy, log[] }
    screen: { spotify: 'nav', device: '', error: '' }, // TV ekrāna atskaņotāja statuss
    playSeq: 0,
  };
  let teamSeq = DEFAULT_TEAMS.length;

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
      phase: state.phase,
      fragments: lib.fragments,
      points: lib.points,
      spotifyClientId: lib.spotifyClientId,
      answerSeconds: lib.answerSeconds,
      roundNo: state.roundNo,
      totalRounds: state.deck.length + state.roundNo,
      teams: state.teams.map((t) => ({ ...t, members: state.order.filter((id) => state.players[id].teamId === t.id).map((id) => ({ id, name: state.players[id].name, connected: state.players[id].connected })) })),
      unassigned: state.order.filter((id) => !state.players[id].teamId).map((id) => ({ id, name: state.players[id].name })),
      screen: state.screen,
      librarySize: lib.songs.length,
      round: R && {
        stage: R.stage, playing: R.playing, buzzOpen: R.buzzOpen, buzzed: R.buzzed, locked: R.locked,
        answer: R.answer, draft: forHost ? R.draft : undefined, judged: R.judged,
        titleBy: R.titleBy, artistBy: R.artistBy, log: R.log,
        points: stagePoints(),
        suggest: forHost && R.answer ? { title: similar(R.answer.title, s?.title), artist: artistMatch(R.answer.artist, s?.artist) } : undefined,
        song: s && showSong ? { title: s.title, artist: s.artist, year: s.year, cover: s.cover } : null,
      },
      timer: timer && { remaining: Math.max(0, timer.end - Date.now()), total: timer.total },
    };
  }
  function broadcast() {
    io.to('public').emit('state', snapshot(false));
    io.to('host').emit('state', snapshot(true));
  }

  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  function nextSong() {
    clearTimer();
    const id = state.deck.shift();
    if (!id) { state.phase = 'end'; state.round = null; playCmd('stop'); fx('fanfare'); return; }
    state.roundNo++;
    state.phase = 'round';
    state.round = { songId: id, stage: -1, playing: false, buzzOpen: false, buzzed: null, locked: [], answer: null, draft: null, judged: null, titleBy: null, artistBy: null, log: [] };
    playCmd('load');
  }

  function playStage(stage) {
    const R = state.round;
    if (!R || state.phase !== 'round' || stage < 0 || stage >= lib.fragments.length) return;
    clearTimer();
    R.stage = stage;
    R.playing = true;
    R.buzzed = null; R.answer = null; R.draft = null; R.judged = null;
    R.buzzOpen = state.teams.some((t) => !R.locked.includes(t.id));
    playCmd('fragment', { seconds: lib.fragments[stage] });
  }

  function reveal() {
    clearTimer();
    if (!state.round) return;
    state.phase = 'reveal';
    state.round.buzzOpen = false;
    state.round.buzzed = null;
    state.round.playing = true;
    playCmd('reveal');
    fx('reveal');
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
        if (Object.values(state.players).some((x) => x.name.toLowerCase() === name.toLowerCase())) return cb({ error: 'Šāds vārds jau ir aizņemts' });
        p = { id: crypto.randomBytes(4).toString('hex'), token: crypto.randomBytes(16).toString('hex'), name, teamId: null, connected: true };
        state.players[p.id] = p; state.order.push(p.id);
      }
      p.connected = true;
      socket.data.playerId = p.id;
      socket.join('public');
      cb({ id: p.id, token: p.token, name: p.name });
      broadcast();
    });
    socket.on('player:team', (teamId) => {
      const p = me();
      if (!p || !state.teams.some((t) => t.id === teamId)) return;
      if (state.round && state.round.buzzed === p.teamId) return; // nevar pārbēgt atbildes laikā
      p.teamId = teamId;
      broadcast();
    });
    socket.on('player:buzz', () => {
      const p = me(), R = state.round;
      if (!p || !p.teamId || !R || state.phase !== 'round' || !R.buzzOpen || R.buzzed || R.locked.includes(p.teamId)) return;
      R.buzzed = p.teamId; R.buzzOpen = false; R.playing = false;
      R.draft = { title: '', artist: '', by: p.name };
      playCmd('pause');
      startTimer(lib.answerSeconds, submitAnswer);
      fx('buzz', { teamId: p.teamId, by: p.name });
      broadcast();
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
    // Ekrāns atrada dziesmu Spotify — saglabājam, lai nākamreiz nav jāmeklē
    socket.on('screen:resolved', ({ id, uri, cover } = {}) => {
      if (!socket.data.isScreen) return;
      const s = lib.songs.find((x) => x.id === id);
      if (!s) return;
      if (/^spotify:track:[A-Za-z0-9]+$/.test(str(uri))) s.uri = uri;
      if (/^https:\/\//.test(str(cover))) s.cover = cover;
      save();
      if (state.phase === 'reveal') broadcast();
    });

    // ===== Vadītājs =====
    socket.on('host:auth', (pin, cb = () => {}) => {
      if (String(pin) !== HOST_PIN) return cb({ error: 'Nepareizs PIN' });
      socket.data.isHost = true; socket.join('host');
      cb({ ok: true, updatedAt: lib.updatedAt });
      socket.emit('state', snapshot(true));
    });
    const hostOn = (ev, fn) => socket.on(ev, (...a) => { if (!socket.data.isHost) return; fn(...a); broadcast(); });

    hostOn('host:teamAdd', () => {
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
      delete state.players[id]; state.order = state.order.filter((x) => x !== id);
    });

    hostOn('host:start', () => {
      if (!lib.songs.length) return;
      for (const t of state.teams) t.score = 0;
      state.deck = shuffle(lib.songs.map((s) => s.id)).slice(0, lib.songsPerGame);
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
      let gained = 0;
      if (title && !R.titleBy) { gained += pts; R.titleBy = R.buzzed; }
      if (artist && !R.artistBy) { gained += Math.round(pts / 2); R.artistBy = R.buzzed; }
      if (team) team.score += gained;
      R.judged = { title: !!title, artist: !!artist, gained };
      R.log.push({ teamId: R.buzzed, answer: R.answer, title: !!title, artist: !!artist, gained });
      fx(title ? 'correct' : gained ? 'partial' : 'wrong', { teamId: R.buzzed, delta: gained });
      if (title) return reveal();
      // nepareizi — komanda bloķēta, pārējie var minēt tālāk
      R.locked.push(R.buzzed);
      R.buzzed = null; R.answer = null; R.draft = null;
      if (state.teams.every((t) => R.locked.includes(t.id))) return reveal();
      R.buzzOpen = R.stage >= 0;
    });
    hostOn('host:reveal', reveal);
    hostOn('host:next', nextSong);
    hostOn('host:end', () => { clearTimer(); state.phase = 'end'; state.round = null; playCmd('stop'); fx('fanfare'); });
    hostOn('host:reset', () => {
      clearTimer();
      for (const t of state.teams) t.score = 0;
      Object.assign(state, { phase: 'lobby', round: null, deck: [], roundNo: 0 });
      playCmd('stop');
    });

    socket.on('host:getLibrary', (cb = () => {}) => { if (socket.data.isHost) cb(clean(lib)); });
    socket.on('host:saveLibrary', (data, cb = () => {}) => {
      if (!socket.data.isHost) return;
      try {
        lib = validate(typeof data === 'string' ? JSON.parse(data) : data);
        save();
        cb({ ok: true, updatedAt: lib.updatedAt });
        broadcast();
      } catch (e) { cb({ error: e.message }); }
    });
  });

  // Ekrānam vajag Client ID arī pirms vadītāja pieslēgšanās
  return { getClientId: () => lib.spotifyClientId, _test: { similar, artistMatch, norm } };
};
