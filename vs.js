// ⚔️ Vīrieši pret sievietēm — komandu viktorīna „svešajā teritorijā”.
// Tāfelei ir divas puses: vīriešu pasaule (atbild sievietes) un sieviešu pasaule (atbild vīrieši).
// Tvists: kad jautājums parādās, pretinieki („eksperti”) var derēt „Viņi to nezinās!”.
//   Ja pretinieki atbild pareizi → ×2. Ja nē → eksperti paši tūlīt jāpierāda: zina +vērtība, nezina −vērtība (kauns).
const fs = require('fs');
const path = require('path');
const { createRoom } = require('./party');

const SIDES = { m: { expert: 't0', answerer: 't1' }, f: { expert: 't1', answerer: 't0' } };
const other = (t) => (t === 't0' ? 't1' : 't0');

function loadBoard() {
  const b = JSON.parse(fs.readFileSync(path.join(__dirname, 'vs-jautajumi.json'), 'utf8'));
  for (const s of ['m', 'f']) for (const c of b.sides[s].categories) for (const q of c.questions) q.used = false;
  return b;
}

module.exports = function setupVs({ ioServer, HOST_PIN, tour }) {
  const room = createRoom(ioServer, '/vs', { HOST_PIN, teams: ['Vīrieši', 'Sievietes'] });
  room.teams[0].color = '#4da3ff'; room.teams[1].color = '#ff5e7e';
  const settings = { bets: true, betSeconds: 10, answerSeconds: 20, proveSeconds: 10 };
  const freshStats = () => ({ asked: 0, ok: 0, bets: 0, betsWon: 0, proveOk: 0, proveFail: 0 });
  const fresh = () => ({ id: Date.now() + Math.random(), phase: 'lobby', board: loadBoard(), turn: 't1', cur: null, winner: null, stats: { t0: freshStats(), t1: freshStats() }, tourKey: null });
  let G = fresh();
  const team = (id) => room.team(id);
  const teamOf = (pid) => room.players[pid]?.teamId;
  const tile = (side, ci, qi) => G.board.sides[side]?.categories[ci]?.questions[qi];
  const left = (answerer) => { const s = answerer === 't1' ? 'm' : 'f'; return G.board.sides[s].categories.reduce((a, c) => a + c.questions.filter((q) => !q.used).length, 0); };
  const online = (tid) => room.members(tid).some((id) => room.players[id].connected);

  function start() {
    if (!room.members('t0').length || !room.members('t1').length) return 'Abās komandās vajag vismaz vienu spēlētāju.';
    const keep = G.board;
    G = fresh(); G.board = keep; for (const s of ['m', 'f']) for (const c of G.board.sides[s].categories) for (const q of c.questions) q.used = false;
    room.teams.forEach((t) => (t.score = 0));
    G.phase = 'pick'; G.turn = 't1'; // dāmas pirmās
    room.locked = true;
    room.fx('start');
    return null;
  }

  function pick(side, ci, qi) {
    const q = tile(side, ci, qi);
    if (G.phase !== 'pick' || !q || q.used || SIDES[side].answerer !== G.turn) return 'Šo nevar izvēlēties';
    q.used = true;
    const { expert, answerer } = SIDES[side];
    G.cur = { side, ci, qi, value: q.value, cat: G.board.sides[side].categories[ci].name, q: q.q, a: q.a, answerer, expert, bet: false, betBy: null, result: null, prove: null, delta: { t0: 0, t1: 0 } };
    G.stats[answerer].asked++;
    room.fx('open');
    if (settings.bets && online(expert)) { G.phase = 'bet'; room.startTimer(settings.betSeconds, toAnswer); }
    else toAnswer();
    return null;
  }
  function toAnswer() {
    if (!G.cur || !['bet', 'pick'].includes(G.phase)) return;
    G.phase = 'answer';
    room.startTimer(settings.answerSeconds, () => room.fx('timeup'));
  }
  function bet(pid) {
    const C = G.cur;
    if (G.phase !== 'bet' || !C || C.bet || teamOf(pid) !== C.expert) return;
    C.bet = true; C.betBy = room.players[pid].name;
    G.stats[C.expert].bets++;
    room.fx('bet', { team: C.expert, name: C.betBy });
    toAnswer();
  }
  function judge(ok) {
    const C = G.cur; if (!C) return;
    if (G.phase === 'answer') {
      room.clearTimer();
      C.result = ok ? 'ok' : 'no';
      if (ok) { C.delta[C.answerer] = C.value * (C.bet ? 2 : 1); G.stats[C.answerer].ok++; return reveal(); }
      if (C.bet) { G.stats[C.expert].betsWon++; G.phase = 'prove'; room.fx('prove', { team: C.expert }); room.startTimer(settings.proveSeconds, () => room.fx('timeup')); return; }
      return reveal();
    }
    if (G.phase === 'prove') {
      room.clearTimer();
      C.prove = ok ? 'ok' : 'no';
      C.delta[C.expert] = ok ? C.value : -C.value;
      G.stats[C.expert][ok ? 'proveOk' : 'proveFail']++;
      reveal();
    }
  }
  function reveal() {
    const C = G.cur;
    for (const t of ['t0', 't1']) team(t).score += C.delta[t];
    G.phase = 'reveal';
    const good = C.result === 'ok' || C.prove === 'ok';
    room.fx(C.prove === 'no' ? 'shame' : good ? 'ok' : 'no', { delta: C.delta });
  }
  function next() {
    if (G.phase !== 'reveal') return;
    G.cur = null;
    const nt = other(G.turn);
    if (left(nt)) G.turn = nt; else if (!left(G.turn)) return finish();
    G.phase = 'pick';
  }
  function finish() {
    room.clearTimer();
    G.phase = 'end'; room.locked = false;
    const [a, b] = room.teams;
    G.winner = a.score === b.score ? null : a.score > b.score ? a.id : b.id;
    G.tourKey = G.tourKey || Date.now();
    room.fx('fanfare');
  }
  function tourInfo() {
    if (G.phase !== 'end' || !tour) return null;
    const groups = tour.placeByScore(room.teams.map((t) => ({ names: room.members(t.id).map((id) => room.players[id].name), label: t.name, pts: t.score, score: t.score })));
    return tour.report('vs', G.tourKey, { groups, awards: [] });
  }

  room.snapshot = (forHost) => {
    const C = G.cur, showQ = C && G.phase !== 'pick', showA = C && (forHost || G.phase === 'reveal');
    return {
      phase: G.phase, settings, title: G.board.title, turn: G.turn, winner: G.winner, stats: G.stats,
      teams: room.publicTeams(), unassigned: room.unassigned(), timer: room.timer(),
      board: Object.fromEntries(['m', 'f'].map((s) => [s, { label: G.board.sides[s].label, categories: G.board.sides[s].categories.map((c) => ({ name: c.name, tiles: c.questions.map((q) => ({ value: q.value, used: q.used })) })) }])),
      cur: C && { side: C.side, ci: C.ci, qi: C.qi, value: C.value, cat: C.cat, answerer: C.answerer, expert: C.expert, bet: C.bet, betBy: C.betBy, result: C.result, prove: C.prove, delta: C.delta, q: showQ ? C.q : null, a: showA ? C.a : null },
      awards: G.phase === 'end' ? [] : undefined, tour: tourInfo(), notice: forHost ? G.notice : undefined,
    };
  };
  room.private = () => ({});
  room.onTeamsChanged = () => {};

  room.onConnection = (socket, { hostOn }) => {
    const me = () => socket.data.playerId;
    const act = (ev, fn) => socket.on(ev, (d, cb) => { const r = fn(d || {}); if (typeof cb === 'function') cb(r ? { error: r } : {}); room.broadcast(); });
    act('vs:pick', ({ side, ci, qi }) => (teamOf(me()) === G.turn ? pick(side, +ci, +qi) : 'Ne jūsu gājiens'));
    act('vs:bet', () => bet(me()));

    hostOn('host:settings', (s = {}) => {
      if (s.bets !== undefined) settings.bets = !!s.bets;
      for (const [k, lo, hi] of [['betSeconds', 3, 30], ['answerSeconds', 5, 120], ['proveSeconds', 3, 60]]) if (s[k] !== undefined) settings[k] = Math.max(lo, Math.min(hi, Math.round(+s[k]) || settings[k]));
    });
    hostOn('host:start', () => { G.notice = start(); });
    hostOn('host:pick', ({ side, ci, qi } = {}) => pick(side, +ci, +qi));
    hostOn('host:noBet', () => toAnswer());
    hostOn('host:judge', (ok) => judge(!!ok));
    hostOn('host:next', () => next());
    hostOn('host:turn', () => { if (G.phase === 'pick' && left(other(G.turn))) G.turn = other(G.turn); });
    hostOn('host:end', () => { if (G.phase !== 'lobby' && G.phase !== 'end') finish(); });
    hostOn('host:reset', () => { room.clearTimer(); G = fresh(); room.teams.forEach((t) => (t.score = 0)); room.locked = false; });
  };
  room.status = () => ({ players: Object.values(room.players).filter((p) => p.connected).length, phase: G.phase });
  return room;
};
