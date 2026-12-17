// Kopīgs "kodols" komandu spēlēm (Alias, Mēmais šovs):
// spēlētāju pievienošanās, komandas, vadītāja pieeja, taimeris un stāvokļa izsūtīšana.
const crypto = require('crypto');

const COLORS = ['#ff5e7e', '#4da3ff', '#ffd04d', '#5fe08a', '#c77dff', '#ff9f43', '#3ee0d0', '#ff7ad9'];
const str = (v) => (v == null ? '' : String(v).trim());
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function createRoom(ioServer, ns, { HOST_PIN, teams = ['Sarkanie', 'Zilie'] }) {
  const io = ioServer.of(ns);
  const room = {
    io,
    teams: teams.map((name, i) => ({ id: 't' + i, name, color: COLORS[i], score: 0 })),
    players: {},          // id -> { id, token, name, teamId, connected }
    order: [],
    teamSeq: teams.length,
    locked: false,        // spēles laikā komandas nevar dzēst
    help: true,           // palīdzības josla uz TV (vadītājs var izslēgt)
    snapshot: () => ({}), // spēle aizvieto
    private: () => null,  // personīga informācija konkrētam spēlētājam (piem., vārds skaidrotājam)
    onConnection: () => {},
    onTeamsChanged: () => {},
  };

  room.members = (teamId) => room.order.filter((id) => room.players[id].teamId === teamId);
  room.team = (id) => room.teams.find((t) => t.id === id);
  room.publicTeams = () => room.teams.map((t) => ({ ...t, members: room.members(t.id).map((id) => ({ id, name: room.players[id].name, connected: room.players[id].connected })) }));
  room.unassigned = () => room.order.filter((id) => !room.players[id].teamId).map((id) => ({ id, name: room.players[id].name }));

  // ---------- Taimeris ----------
  let timer = null;
  room.clearTimer = () => { if (timer) clearTimeout(timer.h); timer = null; };
  room.startTimer = (sec, onEnd) => {
    room.clearTimer();
    timer = { end: Date.now() + sec * 1000, total: sec * 1000, h: setTimeout(() => { timer = null; onEnd(); room.broadcast(); }, sec * 1000) };
  };
  room.timer = () => timer && { remaining: Math.max(0, timer.end - Date.now()), total: timer.total };

  room.screens = () => [...io.sockets.values()].filter((s) => s.data.isScreen).length;
  room.fx = (type, extra = {}) => io.to('public').to('host').emit('fx', { type, ...extra });
  room.broadcast = () => {
    io.to('public').emit('state', { ...room.snapshot(false), help: room.help });
    io.to('host').emit('state', { ...room.snapshot(true), help: room.help, screens: room.screens() });
    for (const s of io.sockets.values()) if (s.data.playerId) s.emit('private', room.private(s.data.playerId));
  };

  io.on('connection', (socket) => {
    socket.on('screen:join', () => { socket.join('public'); socket.data.isScreen = true; socket.emit('state', { ...room.snapshot(false), help: room.help }); room.broadcast(); });

    // ----- Spēlētājs -----
    socket.on('player:join', (d, cb) => {
      if (typeof cb !== 'function') cb = () => {};
      let { name, token } = d && typeof d === 'object' ? d : {};
      name = str(name).slice(0, 20); token = typeof token === 'string' ? token : null;
      let p = token && Object.values(room.players).find((x) => x.token === token);
      if (!p) {
        if (!name) return cb({ error: 'Ievadi vārdu' });
        const same = Object.values(room.players).find((x) => x.name.toLowerCase() === name.toLowerCase());
        // atvienots spēlētājs ar tādu pašu vārdu (piem., cits pārlūks/telefons) — atgriežas savā vietā un komandā
        if (same && !same.connected && ![...io.sockets.values()].some((s) => s.data.playerId === same.id)) p = same;
        else if (same) return cb({ error: 'Šāds vārds jau ir aizņemts — izvēlies citu' });
      }
      if (!p) {
        p = { id: crypto.randomBytes(4).toString('hex'), token: crypto.randomBytes(16).toString('hex'), name, teamId: null, connected: true };
        room.players[p.id] = p; room.order.push(p.id);
      }
      p.connected = true;
      socket.data.playerId = p.id;
      socket.join('public');
      cb({ id: p.id, token: p.token, name: p.name });
      room.onTeamsChanged();
      room.broadcast();
    });
    socket.on('player:team', (teamId) => {
      const p = room.players[socket.data.playerId];
      if (!p || !room.team(teamId)) return;
      if (room.locked && p.teamId && room.team(p.teamId)) return; // spēles laikā komandu maina tikai vadītājs
      p.teamId = teamId;
      room.onTeamsChanged();
      room.broadcast();
    });
    socket.on('disconnect', () => {
      if (socket.data.isScreen) setTimeout(room.broadcast, 50);
      const id = socket.data.playerId;
      if (id && room.players[id] && ![...io.sockets.values()].some((s) => s !== socket && s.data.playerId === id)) {
        room.players[id].connected = false; room.broadcast();
      }
    });

    // ----- Vadītājs -----
    socket.on('host:auth', (pin, cb = () => {}) => {
      if (typeof cb !== 'function') return; const pinErr = require('./hostauth').checkSocket(socket, pin); if (pinErr) return cb({ error: pinErr });
      socket.data.isHost = true; socket.join('host');
      cb({ ok: true });
      socket.emit('state', { ...room.snapshot(true), help: room.help, screens: room.screens() });
    });
    // kļūda vienā notikumā nedrīkst apturēt serveri (piem., bojāti dati no klienta)
    const hostOn = (ev, fn) => socket.on(ev, (...a) => { if (!socket.data.isHost) return; try { fn(...a); } catch (e) { console.error(ns, ev, e.message); } room.broadcast(); });

    hostOn('host:help', (on) => { room.help = !!on; });
    hostOn('host:teamAdd', () => {
      if (room.teams.length >= COLORS.length) return;
      const used = new Set(room.teams.map((t) => t.color));
      room.teams.push({ id: 't' + room.teamSeq++, name: `Komanda ${room.teams.length + 1}`, color: COLORS.find((c) => !used.has(c)), score: 0 });
      room.onTeamsChanged();
    });
    hostOn('host:teamRename', ({ id, name } = {}) => { const t = room.team(id); if (t && str(name)) t.name = str(name).slice(0, 24); });
    hostOn('host:teamRemove', (id) => {
      if (room.teams.length <= 2 || room.locked) return;
      room.teams = room.teams.filter((t) => t.id !== id);
      for (const p of Object.values(room.players)) if (p.teamId === id) p.teamId = null;
      room.onTeamsChanged();
    });
    hostOn('host:teamScore', ({ id, delta } = {}) => {
      const t = room.team(id), d = Number(delta) || 0;
      if (!t || !d) return;
      if (room.adjustScore) room.adjustScore(t, d); else t.score += d; // spēle var punktus glabāt citur (piem., Alias — laukuma pozīcija)
    });
    hostOn('host:movePlayer', ({ id, teamId } = {}) => { const p = room.players[id]; if (p) { p.teamId = room.team(teamId) ? teamId : null; room.onTeamsChanged(); } });
    hostOn('host:autoTeams', () => {
      shuffle([...room.order]).forEach((id, i) => { room.players[id].teamId = room.teams[i % room.teams.length].id; });
      room.onTeamsChanged();
    });
    hostOn('host:kick', (id) => {
      for (const s of io.sockets.values()) if (s.data.playerId === id) { s.emit('kicked'); s.data.playerId = null; }
      delete room.players[id]; room.order = room.order.filter((x) => x !== id);
      room.onTeamsChanged();
    });

    room.onConnection(socket, { hostOn, me: () => room.players[socket.data.playerId] });
  });

  require('./photos').attach(io, () => room.broadcast());
  return room;
}

module.exports = { createRoom, shuffle, str, COLORS };
