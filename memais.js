// 🎭 Mēmais šovs — aktieris telefonā redz vārdu un rāda to bez vārdiem.
// Režīmi: classic (klasiskais), three (trīs raundi ar vienu vārdu kaudzi), duel (divi aktieri vienlaikus).
const { buildAwards } = require('./awards');
const pl = (n, one, many) => (Number.isInteger(n) && n % 10 === 1 && n % 100 !== 11 ? one : many); // 1/21 vārds, 2/11 vārdi
const { createRoom, shuffle } = require('./party');
const { MEM } = require('./words');

const MODES = {
  classic: { name: 'Klasiskais', desc: 'Aktieris rāda, viņa komanda min. Grūtāki vārdi — vairāk punktu.' },
  three: { name: 'Trīs raundi', desc: 'Viena vārdu kaudze trīs reizes: 1) skaidro ar vārdiem, 2) tikai viens vārds, 3) tikai rāda.' },
  duel: { name: 'Duelis', desc: 'Divu komandu aktieri rāda vienu vārdu vienlaikus. Punktu saņem ātrākā komanda.' },
};
const STAGES = [
  { name: '1. raunds — skaidro', rule: 'Skaidro ar vārdiem, bet nesaki pašu vārdu.' },
  { name: '2. raunds — viens vārds', rule: 'Drīkst pateikt tikai VIENU vārdu.' },
  { name: '3. raunds — tikai rāda', rule: 'Bez vārdiem — tikai žesti un mīmika.' },
];

module.exports = function setupMemais({ ioServer, HOST_PIN, tour }) {
  const room = createRoom(ioServer, '/memais', { HOST_PIN });
  const settings = { mode: 'classic', roundSeconds: 60, roundsPerTeam: 3, threeWords: 30, packs: MEM.map((p) => p.id) };
  const G = { phase: 'lobby', turn: 0, rot: {}, pool: [], deck: [], pile: [], stage: 0, round: null, winner: null, used: new Set(), stats: {} };
  function statOf(id) { const p = room.players[id]; if (!p) return null; return (G.stats[id] = G.stats[id] || { name: p.name, words: 0, rounds: 0, best: 0, skips: 0, secs: 0 }); }
  function recordTurn(actorId, ok, skips, seconds) {
    const s = statOf(actorId); if (!s) return;
    s.words += ok; s.rounds++; s.best = Math.max(s.best, ok); s.skips += skips; s.secs += seconds;
  }
  const pct = (s) => (s.words + s.skips >= 5 ? Math.round((100 * s.words) / (s.words + s.skips)) : null);
  const AWARD_DEFS = [
    { icon: '🎭', title: 'Mīmikas meistars', get: (s) => s.words, fmt: (v) => v + pl(v, ' parādīts vārds', ' parādīti vārdi') },
    { icon: '⚡', title: 'Rekordkārta', get: (s) => s.best, min: 3, fmt: (v) => v + pl(v, ' vārds', ' vārdi') + ' vienā kārtā' },
    { icon: '🏎️', title: 'Zibens žesti', get: (s) => (s.secs ? Math.round((s.words * 60) / s.secs * 10) / 10 : null), min: 1, fmt: (v) => String(v).replace('.', ',') + pl(v, ' vārds', ' vārdi') + ' minūtē' },
    { icon: '🎯', title: 'Bez kļūdām', get: pct, min: 50, fmt: (v) => v + '% bez izlaišanas' },
    { icon: '🙈', title: 'Kautrīgākais aktieris', get: (s) => s.skips, min: 3, fmt: (v) => v + pl(v, ' izlaists vārds', ' izlaisti vārdi') },
  ];

  // phase: lobby | ready | round | review | stage (trīs raundu starpbrīdis) | end

  const teamAt = (i) => room.teams[((i % room.teams.length) + room.teams.length) % room.teams.length];
  function pickActor(team) {
    const all = room.members(team.id).filter((id) => room.players[id].connected);
    const m = all.length ? all : room.members(team.id);
    if (!m.length) return null;
    const i = (G.rot[team.id] || 0) % m.length;
    G.rot[team.id] = i + 1;
    return m[i];
  }
  function buildPool() {
    const all = MEM.filter((p) => settings.packs.includes(p.id)).flatMap((p) => p.words.map((w) => ({ w, level: p.level, cat: p.name })));
    let fresh = all.filter((x) => !G.used.has(x.w));
    if (fresh.length < 10) { G.used.clear(); fresh = all; } // visi izspēlēti — sākam no jauna
    G.pool = shuffle(fresh);
  }
  function draw() {
    if (settings.mode === 'three') return G.pile.pop() || null;
    if (!G.pool.length) buildPool();
    const w = G.pool.pop() || null;
    if (w) G.used.add(w.w);
    return w;
  }
  const totalTurns = () => settings.roundsPerTeam * room.teams.length;

  const filled = (t) => room.members(t.id).length > 0;
  function prepareTurn() {
    // komandas bez spēlētājiem izlaižam (to kārtas skaitās kā izspēlētas)
    if (room.teams.some(filled)) for (let k = 0; k < room.teams.length && !filled(teamAt(G.turn)); k++) G.turn++;
    if (settings.mode !== 'three' && G.turn >= totalTurns()) return finish();
    const team = teamAt(G.turn);
    const R = { teamId: team.id, actor: pickActor(team), word: null, words: [], seconds: settings.mode === 'three' ? Math.min(settings.roundSeconds, 45) : settings.roundSeconds };
    if (settings.mode === 'duel') {
      let vs = teamAt(G.turn + 1);
      for (let k = 2; k <= room.teams.length && (!filled(vs) || vs === team); k++) vs = teamAt(G.turn + k);
      if (vs === team) vs = teamAt(G.turn + 1);
      Object.assign(R, { vsTeamId: vs.id, vsActor: pickActor(vs) });
    }
    G.round = R;
    G.phase = 'ready';
  }
  function startRound() {
    if (G.phase !== 'ready') return;
    G.round.word = draw();
    if (!G.round.word) return;
    G.phase = 'round'; G.round.t0 = Date.now();
    room.startTimer(G.round.seconds, timeUp);
    room.fx('start');
  }
  function timeUp() {
    G.round.t1 = Date.now();
    room.fx('timeup');
    // trīs raundos neizmantotais vārds atgriežas kaudzē
    if (settings.mode === 'three' && G.round.word) G.pile.unshift(G.round.word);
    G.round.word = null;
    G.phase = 'review';
  }
  function pts(e) { return e.ok ? (settings.mode === 'three' ? 1 : e.level) : 0; }
  function confirmReview() {
    if (settings.mode === 'three') {
      // vadītājs var pārskatā mainīt "uzminēts/neuzminēts" — kaudzē jāpaliek tieši neuzminētajiem vārdiem
      const okW = new Set(G.round.words.filter((e) => e.ok).map((e) => e.w));
      G.pile = G.pile.filter((x) => !okW.has(x.w));
      for (const e of G.round.words) if (!e.ok && !okW.has(e.w) && !G.pile.some((x) => x.w === e.w)) { const x = G.deck.find((d) => d.w === e.w); if (x) G.pile.unshift(x); }
    }
    for (const e of G.round.words) if (e.ok) { const t = room.team(e.team); if (t) t.score += pts(e); }
    { const R = G.round, used = Math.min(R.seconds, Math.round(((R.t1 || Date.now()) - (R.t0 || Date.now())) / 1000));
      recordTurn(R.actor, R.words.filter((e) => e.ok && e.team === R.teamId).length, R.words.filter((e) => !e.ok).length, Math.max(5, used));
      if (R.vsActor) recordTurn(R.vsActor, R.words.filter((e) => e.ok && e.team === R.vsTeamId).length, 0, Math.max(5, used)); }
    G.round.applied = true;
    G.turn++;
    if (settings.mode === 'three') {
      if (!G.pile.length) { G.phase = G.stage >= 2 ? 'end' : 'stage'; if (G.phase === 'end') finish(); return; }
      return prepareTurn();
    }
    if (G.turn >= totalTurns()) return finish();
    prepareTurn();
  }
  function finish() {
    room.clearTimer();
    G.phase = 'end'; room.locked = false;
    G.winner = [...room.teams].sort((a, b) => b.score - a.score)[0]?.id;
    room.fx('fanfare');
  }

  // Beigu apbalvojumi + turnīra punkti
  function endInfo() {
    if (G.phase !== 'end') return { awards: null, tour: null };
    const aw = buildAwards(G.stats, AWARD_DEFS);
    if (!G.tourKey) G.tourKey = Date.now();
    const groups = tour ? tour.placeByScore(room.teams.map((t) => ({ names: room.members(t.id).map((id) => room.players[id].name), label: t.name, pts: t.score, score: t.score + (t.id === G.winner ? 1e6 : 0) }))) : [];
    return { awards: aw, tour: tour ? tour.report('memais', G.tourKey, { groups, awards: aw }) : null };
  }

  room.snapshot = (forHost) => {
    const R = G.round;
    return {
      phase: G.phase,
      settings,
      modes: MODES,
      stages: STAGES,
      stage: G.stage,
      packs: MEM.map((p) => ({ id: p.id, name: p.name, level: p.level, count: p.words.length })),
      teams: room.publicTeams(),
      unassigned: room.unassigned(),
      turn: G.turn, totalTurns: totalTurns(),
      pileLeft: G.pile.length, deckSize: G.deck.length,
      round: R && {
        teamId: R.teamId, actor: R.actor, actorName: room.players[R.actor]?.name || null,
        actorOn: !!room.players[R.actor]?.connected, vsActorOn: !!room.players[R.vsActor]?.connected,
        vsTeamId: R.vsTeamId, vsActor: R.vsActor, vsActorName: room.players[R.vsActor]?.name || null,
        seconds: R.seconds,
        // kategoriju un grūtību TV drīkst rādīt (palīdz minētājiem), pašu vārdu — tikai vadītājs
        cat: R.word?.cat || null, level: R.word?.level || null,
        word: forHost ? R.word?.w : null,
        count: R.words.filter((e) => e.ok).length,
        words: forHost || G.phase === 'review' ? R.words : null,
      },
      winner: G.winner,
      ...endInfo(),
      timer: room.timer(),
      usedCount: forHost ? G.used.size : undefined,
      lastUsed: forHost ? [...G.used].slice(-60) : undefined,
    };
  };
  room.private = (pid) => {
    const R = G.round;
    if (!R) return { role: null };
    const isActor = R.actor === pid || R.vsActor === pid;
    if (isActor && ['ready', 'round'].includes(G.phase)) {
      return { role: 'actor', side: R.actor === pid ? R.teamId : R.vsTeamId, word: G.phase === 'round' ? R.word : null };
    }
    const p = room.players[pid];
    return { role: p && (p.teamId === R.teamId || p.teamId === R.vsTeamId) ? 'guesser' : 'watcher' };
  };

  room.onConnection = (socket, { hostOn }) => {
    const actorSide = () => { const R = G.round; const id = socket.data.playerId; return R && id ? (R.actor === id ? R.teamId : R.vsActor === id ? R.vsTeamId : null) : null; };
    const act = (ev, fn) => socket.on(ev, (...a) => { const side = socket.data.isHost ? 'host' : actorSide(); if (!side) return; try { fn(side, ...a); } catch (e) { console.error('memais', ev, e.message); } room.broadcast(); });

    act('mem:start', () => startRound());
    // Uzminēts: klasiskajā/trīs raundos — aktiera komanda; duelī — tā komanda, kuras aktieris (vai vadītājs) nospieda
    act('mem:ok', (side, teamId) => {
      if (G.phase !== 'round' || !G.round.word) return;
      const team = settings.mode === 'duel' ? (side === 'host' ? (room.team(teamId) ? teamId : null) : side) : G.round.teamId;
      if (!team) return;
      G.round.words.push({ ...G.round.word, ok: true, team });
      room.fx('ok', { teamId: team });
      G.round.word = draw();
      if (!G.round.word) { // trīs raundos kaudze iztukšota
        room.clearTimer(); G.phase = 'review'; G.round.t1 = Date.now();
      }
    });
    act('mem:skip', () => {
      if (G.phase !== 'round' || !G.round.word) return;
      G.round.words.push({ ...G.round.word, ok: false });
      if (settings.mode === 'three') G.pile.unshift(G.round.word);
      G.round.word = draw();
      room.fx('skip');
    });

    hostOn('host:settings', (s = {}) => {
      if (G.phase !== 'lobby' && G.phase !== 'end') return;
      if (MODES[s.mode]) settings.mode = s.mode;
      if (Number(s.roundSeconds) >= 10) settings.roundSeconds = Math.min(300, Number(s.roundSeconds));
      if (Number(s.roundsPerTeam) >= 1) settings.roundsPerTeam = Math.min(20, Number(s.roundsPerTeam));
      if (Number(s.threeWords) >= 6) settings.threeWords = Math.min(120, Number(s.threeWords));
      if (Array.isArray(s.packs)) settings.packs = s.packs.filter((id) => MEM.some((p) => p.id === id));
    });
    hostOn('host:start', () => {
      G.stats = {}; G.tourKey = Date.now();
      if (!settings.packs.length) settings.packs = MEM.map((p) => p.id);
      buildPool();
      for (const t of room.teams) t.score = 0;
      Object.assign(G, { turn: 0, rot: {}, stage: 0, winner: null });
      if (settings.mode === 'three') { G.deck = G.pool.splice(0, settings.threeWords); G.pile = shuffle([...G.deck]); for (const x of G.deck) G.used.add(x.w); }
      room.locked = true;
      prepareTurn();
    });
    hostOn('host:startRound', startRound);
    socket.on('host:history', (words) => {
      if (!socket.data.isHost || !Array.isArray(words)) return;
      for (const w of words.slice(-8000)) if (typeof w === 'string') G.used.add(w);
      room.broadcast();
    });
    hostOn('host:resetHistory', () => { G.used.clear(); });
    hostOn('host:nextActor', () => {
      if (G.phase !== 'ready') return;
      G.round.actor = pickActor(room.team(G.round.teamId));
      if (G.round.vsTeamId && room.team(G.round.vsTeamId)) G.round.vsActor = pickActor(room.team(G.round.vsTeamId));
    });
    hostOn('host:endRound', () => { if (G.phase === 'round') { room.clearTimer(); timeUp(); } });
    // Pārskatā: klasiskajā/trīs raundos — uzminēts ↔ neuzminēts; duelī — ✓ komanda A → ✓ komanda B → neuzminēts
    hostOn('host:toggleWord', (i) => {
      const e = G.round?.words[i];
      if (!e || G.phase !== 'review') return;
      const teams = settings.mode === 'duel' ? [G.round.teamId, G.round.vsTeamId] : [G.round.teamId];
      const states = [...teams.map((team) => ({ ok: true, team })), { ok: false, team: undefined }];
      const cur = states.findIndex((st) => st.ok === !!e.ok && (!st.ok || st.team === e.team));
      Object.assign(e, states[(cur + 1) % states.length]);
    });
    hostOn('host:setWord', ({ i, ok, team } = {}) => {
      const e = G.round?.words[i];
      if (!e || G.phase !== 'review') return;
      if (ok && room.team(team)) Object.assign(e, { ok: true, team }); else Object.assign(e, { ok: false, team: undefined });
    });
    hostOn('host:confirmReview', () => { if (G.phase === 'review') confirmReview(); });
    hostOn('host:nextStage', () => { if (G.phase === 'stage') { G.stage++; G.pile = shuffle([...G.deck]); prepareTurn(); } });
    hostOn('host:end', finish);
    hostOn('host:reset', () => { room.clearTimer(); Object.assign(G, { phase: 'lobby', round: null, winner: null, pile: [], deck: [], stage: 0 }); room.locked = false; for (const t of room.teams) t.score = 0; });
  };

  // aktieris aizgāja no komandas / tika izmests, kamēr gaidām sākumu — izvēlamies citu
  room.onTeamsChanged = () => {
    const R = G.round; if (G.phase !== 'ready' || !R) return;
    if (room.players[R.actor]?.teamId !== R.teamId) R.actor = pickActor(room.team(R.teamId) || teamAt(G.turn));
    if (R.vsTeamId && room.players[R.vsActor]?.teamId !== R.vsTeamId && room.team(R.vsTeamId)) R.vsActor = pickActor(room.team(R.vsTeamId));
  };
  room.status = () => ({ players: Object.values(room.players).filter((p) => p.connected).length, phase: G.phase });
  return room;
};
