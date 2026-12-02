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
const io = new Server(server);

app.use(express.static(path.join(__dirname, 'public')));

// QR kods uz spēlētāja lapu (rāda TV ekrānā)
app.get('/qr.svg', async (req, res) => {
  const url = `${req.protocol}://${req.get('host')}/`;
  const svg = await QRCode.toString(url, { type: 'svg', margin: 1, color: { dark: '#0a1a5c', light: '#ffffff' } });
  res.type('image/svg+xml').send(svg);
});

// ---------- Spēles stāvoklis ----------
function loadBoard() {
  try {
    return validateBoard(JSON.parse(fs.readFileSync(QUESTIONS_FILE, 'utf8')));
  } catch (e) {
    console.error('Neizdevās ielādēt questions.json:', e.message);
    return { title: 'Viktorīna', categories: [] };
  }
}

function validateBoard(b) {
  if (!b || !Array.isArray(b.categories)) throw new Error('Trūkst "categories" saraksta');
  return {
    title: String(b.title || 'Viktorīna'),
    categories: b.categories.map((c, ci) => {
      if (!Array.isArray(c.questions)) throw new Error(`Kategorijai #${ci + 1} trūkst "questions"`);
      return {
        name: String(c.name || `Kategorija ${ci + 1}`),
        questions: c.questions.map((q) => ({
          value: Number(q.value) || 0,
          q: String(q.q || ''),
          a: String(q.a || ''),
          used: false,
        })),
      };
    }),
  };
}

const state = {
  board: loadBoard(),
  phase: 'lobby',      // lobby | board | question | reveal
  players: {},         // id -> { id, token, name, score, connected }
  order: [],           // spēlētāju secība
  controller: null,    // spēlētāja id, kurš izvēlas nākamo jautājumu
  current: null,       // { c, q }
  buzzOpen: false,
  buzzed: null,        // spēlētāja id, kurš nospieda pirmais
  lockedOut: [],       // spēlētāji, kas šajā jautājumā jau atbildēja nepareizi
  buzzSeq: 0,
};

function currentQuestion() {
  if (!state.current) return null;
  return state.board.categories[state.current.c]?.questions[state.current.q] || null;
}

function snapshot(forHost) {
  const cq = currentQuestion();
  const showAnswer = forHost || state.phase === 'reveal';
  return {
    title: state.board.title,
    phase: state.phase,
    categories: state.board.categories.map((c) => ({
      name: c.name,
      questions: c.questions.map((q) => ({ value: q.value, used: q.used })),
    })),
    players: state.order.map((id) => {
      const p = state.players[id];
      return { id: p.id, name: p.name, score: p.score, connected: p.connected };
    }),
    controller: state.controller,
    current: cq && {
      c: state.current.c,
      q: state.current.q,
      category: state.board.categories[state.current.c].name,
      value: cq.value,
      text: cq.q,
      answer: showAnswer ? cq.a : null,
    },
    buzzOpen: state.buzzOpen,
    buzzed: state.buzzed,
    lockedOut: state.lockedOut,
    buzzSeq: state.buzzSeq,
  };
}

function broadcast() {
  io.to('public').emit('state', snapshot(false));
  io.to('host').emit('state', snapshot(true));
}

function markUsed() {
  const cq = currentQuestion();
  if (cq) cq.used = true;
}

// ---------- Socket.IO ----------
io.on('connection', (socket) => {
  socket.on('screen:join', () => {
    socket.join('public');
    socket.emit('state', snapshot(false));
  });

  // --- Spēlētājs ---
  socket.on('player:join', ({ name, token } = {}, cb = () => {}) => {
    name = String(name || '').trim().slice(0, 20);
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
    cb({ id: player.id, token: player.token, name: player.name });
    broadcast();
  });

  socket.on('player:buzz', () => {
    const id = socket.data.playerId;
    if (!id || !state.players[id]) return;
    if (state.phase !== 'question' || !state.buzzOpen || state.buzzed) return;
    if (state.lockedOut.includes(id)) return;
    state.buzzed = id;
    state.buzzOpen = false;
    state.buzzSeq++;
    broadcast();
  });

  socket.on('disconnect', () => {
    const id = socket.data.playerId;
    if (id && state.players[id]) {
      const stillOnline = [...io.sockets.sockets.values()].some((s) => s.data.playerId === id);
      if (!stillOnline) {
        state.players[id].connected = false;
        broadcast();
      }
    }
  });

  // --- Vadītājs ---
  socket.on('host:auth', (pin, cb = () => {}) => {
    if (String(pin) !== HOST_PIN) return cb({ error: 'Nepareizs PIN' });
    socket.data.isHost = true;
    socket.join('host');
    cb({ ok: true, board: state.board });
    socket.emit('state', snapshot(true));
  });

  const hostOn = (event, fn) =>
    socket.on(event, (...args) => {
      if (!socket.data.isHost) return;
      fn(...args);
      broadcast();
    });

  hostOn('host:start', () => {
    state.phase = 'board';
  });

  hostOn('host:select', ({ c, q }) => {
    const cq = state.board.categories[c]?.questions[q];
    if (!cq) return;
    state.current = { c, q };
    state.phase = 'question';
    state.buzzOpen = false;
    state.buzzed = null;
    state.lockedOut = [];
  });

  hostOn('host:openBuzz', () => {
    if (state.phase !== 'question') return;
    state.buzzed = null;
    state.buzzOpen = true;
  });

  hostOn('host:closeBuzz', () => {
    state.buzzOpen = false;
  });

  hostOn('host:correct', () => {
    const cq = currentQuestion();
    const p = state.players[state.buzzed];
    if (!cq || !p) return;
    p.score += cq.value;
    state.controller = p.id;
    state.buzzOpen = false;
    state.phase = 'reveal';
    markUsed();
  });

  hostOn('host:wrong', () => {
    const cq = currentQuestion();
    const p = state.players[state.buzzed];
    if (!cq || !p) return;
    p.score -= cq.value;
    state.lockedOut.push(p.id);
    state.buzzed = null;
    // automātiski atver pogas pārējiem, ja vēl kāds var minēt
    const remaining = state.order.filter((id) => state.players[id].connected && !state.lockedOut.includes(id));
    state.buzzOpen = remaining.length > 0;
  });

  hostOn('host:reveal', () => {
    if (!currentQuestion()) return;
    state.buzzOpen = false;
    state.phase = 'reveal';
    markUsed();
  });

  hostOn('host:toBoard', () => {
    if (state.phase === 'question') markUsed();
    state.phase = 'board';
    state.current = null;
    state.buzzOpen = false;
    state.buzzed = null;
    state.lockedOut = [];
  });

  hostOn('host:toggleUsed', ({ c, q }) => {
    const cq = state.board.categories[c]?.questions[q];
    if (cq) cq.used = !cq.used;
  });

  hostOn('host:adjust', ({ id, delta }) => {
    const p = state.players[id];
    if (p) p.score += Number(delta) || 0;
  });

  hostOn('host:setScore', ({ id, score }) => {
    const p = state.players[id];
    if (p && Number.isFinite(Number(score))) p.score = Number(score);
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

  hostOn('host:resetGame', () => {
    for (const p of Object.values(state.players)) p.score = 0;
    for (const c of state.board.categories) for (const q of c.questions) q.used = false;
    Object.assign(state, { phase: 'lobby', current: null, buzzOpen: false, buzzed: null, lockedOut: [] });
    state.controller = state.order[0] || null;
  });

  socket.on('host:saveBoard', (json, cb = () => {}) => {
    if (!socket.data.isHost) return;
    try {
      const board = validateBoard(typeof json === 'string' ? JSON.parse(json) : json);
      state.board = board;
      Object.assign(state, { current: null, buzzOpen: false, buzzed: null, lockedOut: [] });
      if (state.phase !== 'lobby') state.phase = 'board';
      try {
        const clean = { title: board.title, categories: board.categories.map((c) => ({ name: c.name, questions: c.questions.map(({ value, q, a }) => ({ value, q, a })) })) };
        fs.writeFileSync(QUESTIONS_FILE, JSON.stringify(clean, null, 2));
      } catch (_) { /* hostingā disks var būt tikai lasāms — tad paliek atmiņā */ }
      cb({ ok: true });
      broadcast();
    } catch (e) {
      cb({ error: e.message });
    }
  });
});

server.listen(PORT, () => {
  console.log(`Viktorīna darbojas: http://localhost:${PORT}`);
  console.log(`  Spēlētāji: /   Ekrāns: /screen.html   Vadītājs: /host.html (PIN: ${HOST_PIN === '1234' ? '1234 — nomaini ar HOST_PIN' : 'iestatīts'})`);
});
