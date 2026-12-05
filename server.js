const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const QRCode = require('qrcode');
const { Server } = require('socket.io');

const PORT = process.env.PORT || 3000;
const HOST_PIN = process.env.HOST_PIN || '1234';
const QUESTIONS_FILE = path.join(__dirname, 'questions.json');

const app = express();
app.set('trust proxy', true);
const server = http.createServer(app);
const ioServer = new Server(server, { maxHttpBufferSize: 100e6 }); // lieli faili (bildes/audio) no redaktora
// Katrai spēlei savs Socket.IO kanāls, lai vairākas spēles netraucētu viena otrai
const io = ioServer.of('/jeopardy');

// Vecās adreses (pirms spēļu izvēles lapas) → jaunās
for (const f of ['screen.html', 'host.html', 'editor.html']) app.get('/' + f, (req, res) => res.redirect('/jeopardy/' + f));

app.use(express.static(path.join(__dirname, 'public')));

// QR kods uz spēlētāja lapu (rāda TV ekrānā)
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
function mediaUrl(v) {
  if (!v || !v.startsWith('data:')) return v;
  const m = /^data:([^;,]+)(;base64)?,(.*)$/s.exec(v);
  if (!m) return '';
  const hash = crypto.createHash('sha1').update(v).digest('hex').slice(0, 16);
  if (!media.has(hash)) media.set(hash, { type: m[1], buf: Buffer.from(m[3], m[2] ? 'base64' : 'utf8') });
  return '/m/' + hash;
}
app.get('/m/:hash', (req, res) => {
  const f = media.get(req.params.hash);
  if (!f) return res.sendStatus(404);
  res.set('Cache-Control', 'public, max-age=86400');
  // Range atbalsts, lai audio/video var pārtīt
  const range = req.headers.range;
  if (range) {
    const [a, b] = range.replace('bytes=', '').split('-');
    const start = Number(a) || 0, end = b ? Number(b) : f.buf.length - 1;
    res.status(206).set({ 'Content-Range': `bytes ${start}-${end}/${f.buf.length}`, 'Accept-Ranges': 'bytes', 'Content-Type': f.type });
    return res.end(f.buf.subarray(start, end + 1));
  }
  res.type(f.type).set('Accept-Ranges', 'bytes').send(f.buf);
});

// ---------- Jautājumu ielāde ----------
const MOODS = ['lobby', 'board', 'question', 'final', 'end']; // fona mūzikas brīži
const str = (v) => (v == null ? '' : String(v).trim());
const HEX = /^#[0-9a-f]{3,8}$/i;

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
    categories: b.categories.map((c, ci) => {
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
    }),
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
  out.categories = b.categories.map((c) => ({
    name: c.name,
    questions: c.questions.map((q) => {
      const o = { value: q.value, q: q.q, a: q.a };
      if (q.dd) o.dd = true;
      for (const k of ['img', 'audio', 'video']) if (q[k]) o[k] = q[k];
      return o;
    }),
  }));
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
};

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
  state.current ? state.board.categories[state.current.c]?.questions[state.current.q] || null : null;

function currentValue() {
  const cq = currentQuestion();
  if (!cq) return 0;
  return state.dd && state.dd.wager != null ? state.dd.wager : cq.value;
}

const maxBoardValue = () => Math.max(0, ...state.board.categories.flatMap((c) => c.questions.map((q) => q.value)));

function markUsed() {
  const cq = currentQuestion();
  if (cq) cq.used = true;
}

function resetRound() {
  clearTimer();
  cancelAutoOpen();
  Object.assign(state, { current: null, buzzOpen: false, buzzed: null, lockedOut: [], dd: null });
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
    hasFinal: !!B.final,
    maxBoardValue: maxBoardValue(),
    categories: B.categories.map((c) => ({
      name: c.name,
      questions: c.questions.map((q) => ({ value: q.value, used: q.used, dd: forHost ? q.dd : undefined })),
    })),
    players: state.order.map((id) => {
      const p = state.players[id];
      return { id: p.id, name: p.name, score: p.score, connected: p.connected };
    }),
    controller: state.controller,
    current: cq && {
      c: state.current.c,
      q: state.current.q,
      category: B.categories[state.current.c].name,
      value: currentValue(),
      baseValue: cq.value,
      dd: cq.dd,
      // Daily Double jautājums nav redzams, kamēr nav veikta likme
      text: state.phase === 'dd_wager' && !forHost ? null : cq.q,
      img: cq.imgUrl, audio: cq.audioUrl, video: cq.videoUrl,
      answer: forHost || state.phase === 'reveal' ? cq.a : null,
    },
    dd: state.dd,
    buzzOpen: state.buzzOpen,
    buzzed: state.buzzed,
    lockedOut: state.lockedOut,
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
  io.to('public').emit('state', snapshot(false));
  io.to('host').emit('state', snapshot(true));
}

// ---------- Socket.IO ----------
io.on('connection', (socket) => {
  socket.on('screen:join', () => {
    socket.join('public');
    socket.emit('state', snapshot(false));
  });

  // ===== Spēlētājs =====
  const myPlayer = () => state.players[socket.data.playerId];

  socket.on('player:join', ({ name, token } = {}, cb = () => {}) => {
    name = str(name).slice(0, 20);
    let player = token && Object.values(state.players).find((p) => p.token === token);
    if (!player) {
      if (!name) return cb({ error: 'Ievadi vārdu' });
      if (Object.values(state.players).some((p) => p.name.toLowerCase() === name.toLowerCase()))
        return cb({ error: 'Šāds vārds jau ir aizņemts' });
      const id = crypto.randomBytes(4).toString('hex');
      player = { id, token: crypto.randomBytes(16).toString('hex'), name, score: 0, connected: true };
      state.players[id] = player;
      state.order.push(id);
      if (!state.controller) state.controller = id;
    }
    player.connected = true;
    socket.data.playerId = player.id;
    socket.join('public');
    const F = state.final;
    cb({
      id: player.id, token: player.token, name: player.name,
      finalWager: F ? F.wagers[player.id] ?? null : null,
      finalAnswer: F ? F.answers[player.id] ?? null : null,
    });
    broadcast();
  });

  socket.on('player:buzz', () => {
    const p = myPlayer();
    if (!p || state.phase !== 'question' || !state.buzzOpen || state.buzzed) return;
    if (state.lockedOut.includes(p.id)) return;
    state.buzzed = p.id;
    state.buzzOpen = false;
    state.buzzSeq++;
    startTimer(state.board.answerSeconds);
    fx('buzz', { id: p.id });
    broadcast();
  });

  socket.on('player:ddWager', (n, cb = () => {}) => {
    const p = myPlayer();
    if (!p || state.phase !== 'dd_wager' || state.dd?.playerId !== p.id) return cb({ error: 'Nevar' });
    applyDDWager(n);
    cb({ ok: true });
    broadcast();
  });

  socket.on('player:finalWager', (n, cb = () => {}) => {
    const p = myPlayer();
    const F = state.final;
    if (!p || state.phase !== 'final_wager' || !F.eligible.includes(p.id)) return cb({ error: 'Likmi vairs nevar mainīt' });
    const w = Math.round(Math.min(Math.max(0, Number(n) || 0), Math.max(0, p.score)));
    F.wagers[p.id] = w;
    cb({ ok: true, wager: w });
    broadcast();
  });

  socket.on('player:finalAnswer', (text, cb = () => {}) => {
    const p = myPlayer();
    const F = state.final;
    if (!p || state.phase !== 'final_q' || !F.eligible.includes(p.id)) return cb({ error: 'Laiks beidzies' });
    F.answers[p.id] = str(text).slice(0, 120);
    cb({ ok: true });
    broadcast();
  });

  socket.on('disconnect', () => {
    const id = socket.data.playerId;
    if (id && state.players[id]) {
      const stillOnline = [...io.sockets.sockets.values()].some((s) => s !== socket && s.data.playerId === id);
      if (!stillOnline) {
        state.players[id].connected = false;
        broadcast();
      }
    }
  });

  // ===== Vadītājs =====
  socket.on('host:auth', (pin, cb = () => {}) => {
    if (String(pin) !== HOST_PIN) return cb({ error: 'Nepareizs PIN' });
    socket.data.isHost = true;
    socket.join('host');
    cb({ ok: true, updatedAt: state.board.updatedAt });
    socket.emit('state', snapshot(true));
  });

  const hostOn = (event, fn) =>
    socket.on(event, (...args) => {
      if (!socket.data.isHost) return;
      fn(...args);
      broadcast();
    });

  hostOn('host:start', () => {
    if (state.phase === 'lobby') state.phase = 'board';
  });

  hostOn('host:select', ({ c, q }) => {
    const cq = state.board.categories[c]?.questions[q];
    if (!cq) return;
    resetRound();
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

  hostOn('host:ddWager', (n) => {
    if (state.phase === 'dd_wager') applyDDWager(n);
  });

  hostOn('host:openBuzz', () => {
    if (state.phase !== 'question' || state.dd) return;
    clearTimer();
    cancelAutoOpen();
    state.buzzed = null;
    state.buzzOpen = true;
  });

  hostOn('host:closeBuzz', () => {
    cancelAutoOpen();
    state.buzzOpen = false;
  });

  hostOn('host:correct', () => {
    const p = state.players[state.buzzed];
    if (state.phase !== 'question' || !p) return;
    p.score += currentValue();
    state.controller = p.id;
    state.buzzOpen = false;
    state.phase = 'reveal';
    clearTimer();
    markUsed();
    fx('correct', { id: p.id, delta: currentValue() });
  });

  hostOn('host:wrong', () => {
    const p = state.players[state.buzzed];
    if (state.phase !== 'question' || !p) return;
    const v = currentValue();
    p.score -= v;
    clearTimer();
    fx('wrong', { id: p.id, delta: -v });
    if (state.dd) {
      // Daily Double: atbild tikai viens — uzreiz rāda atbildi
      state.phase = 'reveal';
      markUsed();
      return;
    }
    state.lockedOut.push(p.id);
    state.buzzed = null;
    const remaining = state.order.filter((id) => state.players[id].connected && !state.lockedOut.includes(id));
    state.buzzOpen = remaining.length > 0;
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
    const cq = state.board.categories[c]?.questions[q];
    if (cq) cq.used = !cq.used;
  });

  hostOn('host:adjust', ({ id, delta }) => {
    const p = state.players[id];
    if (p) p.score += Number(delta) || 0;
  });

  hostOn('host:setController', (id) => {
    if (state.players[id]) state.controller = id;
  });

  hostOn('host:kick', (id) => {
    if (!state.players[id]) return;
    for (const s of io.sockets.sockets.values()) {
      if (s.data.playerId === id) {
        s.emit('kicked');
        s.data.playerId = null;
      }
    }
    delete state.players[id];
    state.order = state.order.filter((x) => x !== id);
    if (state.controller === id) state.controller = state.order[0] || null;
    if (state.buzzed === id) state.buzzed = null;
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
    let eligible = state.order.filter((id) => state.players[id].score > 0);
    if (!eligible.length) eligible = [...state.order];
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
    const p = state.players[id];
    if (!F || !p || !F.eligible.includes(id) || F.judged[id] != null) return;
    const w = F.wagers[id] ?? 0;
    p.score += correct ? w : -w;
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
    for (const p of Object.values(state.players)) p.score = 0;
    for (const c of state.board.categories) for (const q of c.questions) q.used = false;
    resetRound();
    state.final = null;
    state.phase = 'lobby';
    state.controller = state.order[0] || null;
  });

  socket.on('host:saveBoard', (json, cb = () => {}) => {
    if (!socket.data.isHost) return;
    try {
      const board = validateBoard(typeof json === 'string' ? JSON.parse(json) : json);
      // saglabā "izmantots" atzīmes tiem jautājumiem, kas nav mainījušies
      const old = state.board;
      board.categories.forEach((c, ci) => c.questions.forEach((q, qi) => {
        const o = old.categories[ci]?.questions[qi];
        if (o && o.used && o.q === q.q) q.used = true;
      }));
      state.board = board;
      if (['dd_wager', 'question', 'reveal'].includes(state.phase)) { resetRound(); state.phase = 'board'; }
      if (state.phase.startsWith('final_') && !board.final) { resetRound(); state.final = null; state.phase = 'board'; }
      try {
        fs.writeFileSync(QUESTIONS_FILE, JSON.stringify(cleanBoard(board), null, 2));
      } catch (_) { /* hostingā disks var būt tikai lasāms — tad paliek atmiņā */ }
      cb({ ok: true, updatedAt: board.updatedAt });
      broadcast();
    } catch (e) {
      cb({ error: e.message });
    }
  });
});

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
      fx('open');
      broadcast();
    }
  }, delay * 1000);
}

function applyDDWager(n) {
  const p = state.players[state.dd.playerId];
  if (!p) return;
  const max = Math.max(p.score, maxBoardValue());
  state.dd.wager = Math.round(Math.min(Math.max(0, Number(n) || 0), max));
  state.phase = 'question';
  state.buzzOpen = false;
  state.buzzed = p.id;
  startTimer(state.board.answerSeconds ? state.board.answerSeconds + 5 : 0);
}

// 🎵 Uzmini dziesmu
const dziesmas = require('./dziesmas')({ ioServer, HOST_PIN, mediaUrl });
// 🗣️ Alias un 🎭 Mēmais šovs
const alias = require('./alias')({ ioServer, HOST_PIN });
const memais = require('./memais')({ ioServer, HOST_PIN });
const tonis = require('./tonis')({ ioServer, HOST_PIN });

// Sākuma lapai: kura spēle notiek un cik tajā spēlētāju (bez personīgas informācijas)
app.get('/api/status', (req, res) => {
  res.set('Cache-Control', 'no-store').json({
    jeopardy: { players: Object.values(state.players).filter((p) => p.connected).length, phase: state.phase },
    dziesmas: dziesmas.status(),
    alias: alias.status(),
    memais: memais.status(),
    tonis: tonis.status(),
  });
});
app.get('/vaditajs', (req, res) => res.redirect('/'));
app.get('/vaditajs/', (req, res) => res.redirect('/'));

server.listen(PORT, () => {
  console.log(`Viktorīna darbojas: http://localhost:${PORT}`);
  console.log(`  Spēles: /jeopardy/, /dziesmas/, /alias/, /memais/, /tonis/ (vadītāja PIN: ${HOST_PIN === '1234' ? '1234 — nomaini ar HOST_PIN' : 'iestatīts'})`);
});
