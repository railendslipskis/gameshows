// 🗣️ Alias — komandu spēle: skaidrotājs telefonā redz vārdus, komanda min, figūriņas virzās pa laukumu.
const { createRoom, shuffle, str } = require('./party');
const { ALIAS } = require('./words');
const { buildAwards } = require('./awards');
const pl = (n, one, many) => (Number.isInteger(n) && n % 10 === 1 && n % 100 !== 11 ? one : many); // 1/21 vārds, 2/11 vārdi

// Īpašie lauciņi
const SPECIALS = {
  fast: { name: 'Ātrā kārta', desc: 'Tikai 30 sekundes!', icon: '⚡' },
  gestures: { name: 'Tikai žesti', desc: 'Skaidrot drīkst tikai ar žestiem — bez vārdiem!', icon: '🤐' },
  draw: { name: 'Zīmē', desc: 'Skaidrot drīkst tikai zīmējot uz papīra.', icon: '✏️' },
  all: { name: 'Visi pret visiem', desc: 'Minēt drīkst visas komandas — punktu saņem tā, kura uzmin.', icon: '🔄' },
  double: { name: 'Dubulti punkti', desc: 'Katrs uzminētais vārds — +2.', icon: '✖2' },
};

module.exports = function setupAlias({ ioServer, HOST_PIN, tour }) {
  const room = createRoom(ioServer, '/alias', { HOST_PIN });
  const settings = { roundSeconds: 60, boardSize: 40, skipPenalty: 1, packs: ['viegli', 'videji', 'latvija', 'ballite'], lastWordAll: true, specials: true };
  const G = {
    phase: 'lobby',   // lobby | ready | round | last | review | move | end
    turn: 0,          // kuras komandas kārta (indekss)
    rot: {},          // teamId -> nākamā skaidrotāja indekss
    deck: [], used: new Set(),
    board: [],        // [{ special }]
    pos: {},          // teamId -> lauciņš
    round: null,      // { teamId, explainer, special, word, words: [{ w, ok, team }], seconds }
    moves: null,      // [{ teamId, from, to, delta }]
    winner: null,
    stats: {},        // skaidrotāju statistika apbalvojumiem
  };
  function statOf(id) { const p = room.players[id]; if (!p) return null; return (G.stats[id] = G.stats[id] || { name: p.name, words: 0, rounds: 0, best: 0, skips: 0, secs: 0 }); }
  function recordTurn(actorId, ok, skips, seconds) {
    const s = statOf(actorId); if (!s) return;
    s.words += ok; s.rounds++; s.best = Math.max(s.best, ok); s.skips += skips; s.secs += seconds;
  }
  const pct = (s) => (s.words + s.skips >= 5 ? Math.round((100 * s.words) / (s.words + s.skips)) : null);
  const AWARD_DEFS = [
    { icon: '🎤', title: 'Labākais skaidrotājs', get: (s) => s.words, fmt: (v) => v + pl(v, ' uzminēts vārds', ' uzminēti vārdi') },
    { icon: '⚡', title: 'Rekordkārta', get: (s) => s.best, min: 3, fmt: (v) => v + pl(v, ' vārds', ' vārdi') + ' vienā kārtā' },
    { icon: '🏎️', title: 'Ātrākā mēle', get: (s) => (s.secs ? Math.round((s.words * 60) / s.secs * 10) / 10 : null), min: 1, fmt: (v) => String(v).replace('.', ',') + pl(v, ' vārds', ' vārdi') + ' minūtē' },
    { icon: '🎯', title: 'Precizitāte', get: pct, min: 50, fmt: (v) => v + '% bez izlaišanas' },
    { icon: '🙈', title: 'Izlaišanas karalis', get: (s) => s.skips, min: 3, fmt: (v) => v + pl(v, ' izlaists vārds', ' izlaisti vārdi') },
  ];


  const active = () => room.teams[G.turn % room.teams.length];
  function pickExplainer(team) {
    const m = room.members(team.id).filter((id) => room.players[id].connected);
    const all = m.length ? m : room.members(team.id);
    if (!all.length) return null;
    const i = (G.rot[team.id] || 0) % all.length;
    G.rot[team.id] = i + 1;
    return all[i];
  }
  function buildDeck() {
    const words = ALIAS.filter((p) => settings.packs.includes(p.id)).flatMap((p) => p.words);
    G.deck = shuffle([...new Set(words)].filter((w) => !G.used.has(w)));
    if (!G.deck.length) { G.used.clear(); G.deck = shuffle([...new Set(words)]); }
  }
  function nextWord() {
    if (!G.deck.length) buildDeck();
    const w = G.deck.pop() || '—';
    G.used.add(w);
    return w;
  }
  function buildBoard() {
    // īpašie lauciņi ik pa ~5 lauciņiem, katrā spēlē citā secībā
    const types = shuffle(Object.keys(SPECIALS));
    let k = 0;
    G.board = Array.from({ length: settings.boardSize + 1 }, (_, i) => ({
      special: settings.specials && i > 2 && i < settings.boardSize - 1 && i % 5 === 3 ? types[k++ % types.length] : null,
    }));
  }

  function prepareTurn() {
    // komandas bez spēlētājiem izlaižam (ja vien kādai vispār ir spēlētāji)
    if (room.teams.some((t) => room.members(t.id).length)) for (let k = 0; k < room.teams.length && !room.members(active().id).length; k++) G.turn++;
    const team = active();
    const special = G.board[G.pos[team.id] || 0]?.special || null;
    G.round = { teamId: team.id, explainer: pickExplainer(team), special, word: null, words: [], seconds: special === 'fast' ? 30 : settings.roundSeconds };
    G.phase = 'ready';
  }
  function startRound() {
    if (G.phase !== 'ready' || !G.round) return;
    G.phase = 'round';
    G.round.word = nextWord();
    room.startTimer(G.round.seconds, timeUp);
    room.fx('start');
  }
  function timeUp() {
    room.fx('timeup');
    if (settings.lastWordAll && G.round.word) { G.phase = 'last'; return; }
    G.round.word = null;
    G.phase = 'review';
  }
  function points(entry, team) {
    if (entry.ok === true) return (G.round.special === 'double' ? 2 : 1) * ((entry.team || G.round.teamId) === team ? 1 : 0);
    if (entry.ok === false && team === G.round.teamId) return -settings.skipPenalty;
    return 0;
  }
  function applyReview() {
    const moves = room.teams.map((t) => {
      const delta = G.round.words.reduce((a, e) => a + points(e, t.id), 0);
      const from = G.pos[t.id] || 0;
      const to = Math.max(0, Math.min(settings.boardSize, from + delta));
      return { teamId: t.id, from, to, delta };
    }).filter((m) => m.delta !== 0 || m.teamId === G.round.teamId);
    for (const m of moves) { G.pos[m.teamId] = m.to; room.team(m.teamId).score = m.to; }
    recordTurn(G.round.explainer, G.round.words.filter((e) => e.ok === true && (e.team || G.round.teamId) === G.round.teamId).length, G.round.words.filter((e) => e.ok === false).length, G.round.seconds);
    G.moves = moves;
    G.phase = 'move';
    room.fx('dice');
  }
  function afterMove() {
    const done = room.teams.filter((t) => (G.pos[t.id] || 0) >= settings.boardSize);
    if (done.length) {
      G.winner = done.sort((a, b) => G.pos[b.id] - G.pos[a.id])[0].id;
      G.phase = 'end'; room.locked = false; room.fx('fanfare');
      return;
    }
    G.turn++;
    prepareTurn();
  }

  // Vadītāja +/− pogas: pārvieto komandas figūriņu pa laukumu
  room.adjustScore = (t, d) => {
    G.pos[t.id] = Math.max(0, Math.min(settings.boardSize, (G.pos[t.id] || 0) + d));
    t.score = G.pos[t.id];
  };
  room.onTeamsChanged = () => {
    if (G.phase !== 'ready' || !G.round) return;
    const R = G.round, p = room.players[R.explainer];
    if (!p || p.teamId !== R.teamId) R.explainer = pickExplainer(room.team(R.teamId) || active());
  };

  // Beigu apbalvojumi + turnīra punkti
  function endInfo() {
    if (G.phase !== 'end') return { awards: null, tour: null };
    const aw = buildAwards(G.stats, AWARD_DEFS);
    if (!G.tourKey) G.tourKey = Date.now();
    const groups = tour ? tour.placeByScore(room.teams.map((t) => ({ names: room.members(t.id).map((id) => room.players[id].name), label: t.name, pts: t.score, score: t.score + (t.id === G.winner ? 1e6 : 0) }))) : [];
    return { awards: aw, tour: tour ? tour.report('alias', G.tourKey, { groups, awards: aw }) : null };
  }

  room.snapshot = (forHost) => {
    const R = G.round;
    return {
      phase: G.phase,
      settings,
      packs: ALIAS.map((p) => ({ id: p.id, name: p.name, nsfw: p.nsfw, count: p.words.length })),
      specials: SPECIALS,
      teams: room.publicTeams(),
      unassigned: room.unassigned(),
      board: G.board,
      pos: G.pos,
      turnTeam: G.phase !== 'lobby' && G.phase !== 'end' ? active().id : null,
      round: R && {
        teamId: R.teamId, explainer: R.explainer, explainerName: room.players[R.explainer]?.name || null,
        explainerOn: !!room.players[R.explainer]?.connected,
        net: ['review', 'move'].includes(G.phase) ? R.words.reduce((a, e) => a + points(e, R.teamId), 0) : null,
        special: R.special, seconds: R.seconds,
        ok: R.words.filter((e) => e.ok === true).length, skip: R.words.filter((e) => e.ok === false).length,
        // vārdus TV redz tikai pārskatā; vadītājs — vienmēr
        words: forHost || ['review', 'move', 'last'].includes(G.phase) ? R.words : null,
        word: forHost ? R.word : null,
      },
      moves: G.moves,
      winner: G.winner,
      ...endInfo(),
      timer: room.timer(),
      usedCount: forHost ? G.used.size : undefined,
      poolSize: forHost ? new Set(ALIAS.filter((p) => settings.packs.includes(p.id)).flatMap((p) => p.words)).size : undefined,
      lastUsed: forHost ? [...G.used].slice(-60) : undefined,
    };
  };
  room.private = (pid) => {
    const R = G.round;
    const p = room.players[pid];
    if (!R || !p) return { role: null };
    if (R.explainer === pid && ['ready', 'round', 'last'].includes(G.phase)) return { role: 'explainer', word: G.phase === 'ready' ? null : R.word };
    return { role: p.teamId === R.teamId ? 'guesser' : (R.special === 'all' ? 'guesser' : 'watcher') };
  };

  room.onConnection = (socket, { hostOn, me }) => {
    const isExplainer = () => G.round && G.round.explainer === socket.data.playerId;
    const act = (ev, fn) => socket.on(ev, (...a) => { if (!socket.data.isHost && !isExplainer()) return; try { fn(...a); } catch (e) { console.error('alias', ev, e.message); } room.broadcast(); });

    act('alias:start', startRound);
    act('alias:ok', (teamId) => {
      if (G.phase !== 'round') return;
      const team = G.round.special === 'all' && room.team(teamId) ? teamId : G.round.teamId;
      G.round.words.push({ w: G.round.word, ok: true, team });
      G.round.word = nextWord();
      room.fx('ok', { teamId: team });
    });
    act('alias:skip', () => {
      if (G.phase !== 'round') return;
      G.round.words.push({ w: G.round.word, ok: false });
      G.round.word = nextWord();
      room.fx('skip');
    });
    // Pēdējais vārds: kura komanda uzminēja (vai neviena)
    act('alias:last', (teamId) => {
      if (G.phase !== 'last') return;
      G.round.words.push({ w: G.round.word, ok: room.team(teamId) ? true : null, team: room.team(teamId) ? teamId : undefined, last: true });
      G.round.word = null;
      G.phase = 'review';
      if (room.team(teamId)) room.fx('ok', { teamId });
    });

    hostOn('host:settings', (s = {}) => {
      if (G.phase !== 'lobby' && G.phase !== 'end') { if (Array.isArray(s.packs)) settings.packs = s.packs.filter((id) => ALIAS.some((p) => p.id === id)); return; }
      if (Number(s.roundSeconds) >= 10) settings.roundSeconds = Math.min(300, Number(s.roundSeconds));
      if (Number(s.boardSize) >= 10) settings.boardSize = Math.min(100, Number(s.boardSize));
      if (s.skipPenalty !== undefined) settings.skipPenalty = s.skipPenalty ? 1 : 0;
      if (s.lastWordAll !== undefined) settings.lastWordAll = !!s.lastWordAll;
      if (s.specials !== undefined) settings.specials = !!s.specials;
      if (Array.isArray(s.packs)) settings.packs = s.packs.filter((id) => ALIAS.some((p) => p.id === id));
    });
    hostOn('host:start', () => {
      if (!settings.packs.length) settings.packs = ['viegli'];
      buildDeck(); buildBoard(); // izspēlētos vārdus atceramies starp partijām
      G.pos = Object.fromEntries(room.teams.map((t) => [t.id, 0]));
      for (const t of room.teams) t.score = 0;
      G.turn = 0; G.rot = {}; G.winner = null; G.moves = null; G.stats = {}; G.tourKey = Date.now();
      room.locked = true;
      prepareTurn();
    });
    hostOn('host:startRound', startRound);
    // Vadītāja pārlūks atsūta izspēlēto vārdu vēsturi (ja serveris bija restartējies)
    socket.on('host:history', (words) => {
      if (!socket.data.isHost || !Array.isArray(words)) return;
      for (const w of words.slice(-8000)) if (typeof w === 'string') G.used.add(w);
      G.deck = G.deck.filter((w) => !G.used.has(w));
      room.broadcast();
    });
    hostOn('host:resetHistory', () => { G.used.clear(); buildDeck(); });
    hostOn('host:nextExplainer', () => { if (G.phase === 'ready') G.round.explainer = pickExplainer(active()); });
    hostOn('host:skipTurn', () => { if (G.phase === 'ready') { G.turn++; prepareTurn(); } });
    hostOn('host:endRound', () => { if (G.phase === 'round') { room.clearTimer(); timeUp(); } });
    // Pārskatā: ✓ aktīvā komanda → ✓ citas komandas → ✕ izlaists → neskaitās → …
    hostOn('host:toggleWord', (i) => {
      const e = G.round?.words[i];
      if (!e || G.phase !== 'review') return;
      const order = [G.round.teamId, ...room.teams.map((t) => t.id).filter((id) => id !== G.round.teamId)];
      const states = [...order.map((team) => ({ ok: true, team })), { ok: false, team: undefined }, { ok: null, team: undefined }];
      const cur = states.findIndex((st) => st.ok === e.ok && (st.ok !== true || st.team === (e.team || G.round.teamId)));
      Object.assign(e, states[(cur + 1) % states.length]);
    });
    hostOn('host:setWord', ({ i, ok, team } = {}) => {
      const e = G.round?.words[i];
      if (!e || G.phase !== 'review') return;
      if (ok === true && room.team(team)) Object.assign(e, { ok: true, team });
      else if (ok === false) Object.assign(e, { ok: false, team: undefined });
      else Object.assign(e, { ok: null, team: undefined });
    });
    hostOn('host:confirmReview', () => { if (G.phase === 'review') applyReview(); });
    hostOn('host:next', () => { if (G.phase === 'move') afterMove(); });
    hostOn('host:end', () => { room.clearTimer(); G.phase = 'end'; room.locked = false; const best = [...room.teams].sort((a, b) => (G.pos[b.id] || 0) - (G.pos[a.id] || 0))[0]; G.winner = best?.id; room.fx('fanfare'); });
    hostOn('host:reset', () => { room.clearTimer(); Object.assign(G, { phase: 'lobby', round: null, moves: null, winner: null, pos: {} }); room.locked = false; for (const t of room.teams) t.score = 0; });
    // komandu "pārvietošana" pēc vadītāja lēmuma (kļūdu labošanai)
    hostOn('host:setPos', ({ id, pos }) => { if (room.team(id) && Number.isFinite(Number(pos))) { G.pos[id] = Math.max(0, Math.min(settings.boardSize, Number(pos))); room.team(id).score = G.pos[id]; } });
  };

  room.status = () => ({ players: Object.values(room.players).filter((p) => p.connected).length, phase: G.phase });
  return room;
};
