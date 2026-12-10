// ⚔️ Vīrieši pret sievietēm — virves vilkšana starp dzimumiem.
// Uz TV ir virve ar mezglu. Katrs mini-raunds pavelk virvi uz uzvarētāju pusi; kas pievelk līdz galam — uzvar.
// Raundu veidi (mainās pēc kārtas):
//   🗺️ Svešā teritorija — visi vienlaikus telefonā atbild uz jautājumu no OTRAS puses pasaules; velk tā puse, kuras lielāka daļa atbildēja pareizi.
//   ⚡ Duelis — pa vienam no katras puses; kurš pirmais telefonā nospiež pareizo atbildi.
//   🔮 Prāta lasītāji — viena puse balso par savu viedokli, otra min, ko izvēlējās vairākums.
//   🔨 Izsole — „Mēs varam nosaukt 7 Formula 1 komandas!” Puse sola, cik lietas no otras pasaules nosauks 40 sekundēs.
// t0 = Vīrieši (virves kreisais gals), t1 = Sievietes (labais gals). Virve > 0 → sievietes velk.
const fs = require('fs');
const path = require('path');
const { createRoom, shuffle } = require('./party');

const TYPES = {
  teritorija: { name: 'Svešā teritorija', icon: '🗺️', desc: 'Visi vienlaikus atbild telefonā uz jautājumu no otras puses pasaules. Velk tā puse, kurā pareizi atbildēja lielāka daļa.', items: 3 },
  duelis: { name: 'Duelis', icon: '⚡', desc: 'Viens pret vienu. Kurš pirmais telefonā nospiež pareizo atbildi, tas pavelk virvi. Nepareizi — vairs nedrīkst minēt.', items: 4 },
  prognoze: { name: 'Prāta lasītāji', icon: '🔮', desc: 'Viena puse anonīmi balso, ko tā patiesībā domā. Otra puse min, ko izvēlējās vairākums. Uzminēja — velk.', items: 4 },
  izsole: { name: 'Izsole', icon: '🔨', desc: 'Puse sola, cik lietas no otras pasaules tā nosauks 40 sekundēs. Izdodas — velk 2. Neizdodas — 2 velk pretinieki.', items: 2 },
};
const SEQ = ['teritorija', 'duelis', 'prognoze', 'izsole', 'teritorija', 'duelis', 'prognoze', 'izsole'];
const ANS = { m: 't1', f: 't0' }; // kurš atbild uz šīs pasaules jautājumiem
const WORLD = { t1: 'm', t0: 'f' }; // no kuras pasaules jautājumus saņem komanda
const other = (t) => (t === 't0' ? 't1' : 't0');

module.exports = function setupVs({ ioServer, HOST_PIN, tour }) {
  const room = createRoom(ioServer, '/vs', { HOST_PIN, teams: ['Vīrieši', 'Sievietes'] });
  room.teams[0].color = '#4da3ff'; room.teams[1].color = '#ff5e7e';
  const settings = { ropeMax: 7, rounds: 8, answer: 20, duel: 15, poll: 20, bid: 20, name: 40 };
  const loadPools = () => {
    const d = JSON.parse(fs.readFileSync(path.join(__dirname, 'vs-jautajumi.json'), 'utf8'));
    // atbilžu secību sajaucam katrā spēlē, lai pareizā nebūtu vienmēr vienā vietā
    const mix = (q) => { const idx = shuffle(q.o.map((_, i) => i)); return { ...q, o: idx.map((i) => q.o[i]), a: idx.indexOf(q.a) }; };
    return { teritorija: { m: shuffle(d.teritorija.m.map(mix)), f: shuffle(d.teritorija.f.map(mix)) }, duelis: shuffle(d.duelis.map(mix)), prognoze: { m: shuffle([...d.prognoze.m]), f: shuffle([...d.prognoze.f]) }, izsole: { m: shuffle([...d.izsole.m]), f: shuffle([...d.izsole.f]) } };
  };
  const fresh = () => ({ id: Date.now() + Math.random(), phase: 'lobby', rope: 0, roundNo: -1, seq: [...SEQ], type: null, items: [], idx: -1, it: null, winner: null, duelAt: { t0: 0, t1: 0 }, pulls: { t0: 0, t1: 0 }, pools: null, tourKey: null, stats: { t0: { terOk: 0, terN: 0, duels: 0, reads: 0, bids: 0 }, t1: { terOk: 0, terN: 0, duels: 0, reads: 0, bids: 0 } } });
  let G = fresh();
  const P = (id) => room.players[id];
  const teamOf = (pid) => P(pid)?.teamId;
  const live = (tid) => room.members(tid).filter((id) => P(id).connected);
  const later = (ms, fn) => { const id = G.id; setTimeout(() => { if (G.id === id) { fn(); room.broadcast(); } }, ms); };

  function pull(team, n, why) {
    if (!team || !n) return;
    G.rope = Math.max(-settings.ropeMax, Math.min(settings.ropeMax, G.rope + (team === 't1' ? n : -n)));
    G.pulls[team] += n;
    G.it.pull = { team, n, why };
    room.fx('pull', { team, n });
  }

  // ---------- Raundi ----------
  function start() {
    if (!room.members('t0').length || !room.members('t1').length) return 'Abās pusēs vajag vismaz vienu spēlētāju.';
    const seq = G.seq;
    G = fresh(); G.seq = seq; G.pools = loadPools();
    room.locked = true;
    room.fx('start');
    nextRound();
    return null;
  }
  function nextRound() {
    G.roundNo++;
    if (G.roundNo >= settings.rounds) return finish();
    G.type = G.seq[G.roundNo % G.seq.length];
    const T = TYPES[G.type], pools = G.pools;
    const take = (arr) => (arr.length ? arr.shift() : null);
    G.items = [];
    for (let i = 0; i < T.items; i++) {
      if (G.type === 'teritorija') { const a = take(pools.teritorija.m), b = take(pools.teritorija.f); if (a && b) G.items.push({ q: { t1: a, t0: b } }); }
      if (G.type === 'duelis') { const q = take(pools.duelis); if (q) G.items.push({ q }); }
      if (G.type === 'prognoze') { const side = i % 2 ? 'm' : 'f', q = take(pools.prognoze[side]); if (q) G.items.push({ q, side }); }
      if (G.type === 'izsole') { const side = i % 2 ? 'f' : 'm', q = take(pools.izsole[side]); if (q) G.items.push({ q, side }); }
    }
    if (!G.items.length) { G.seq.splice(G.roundNo % G.seq.length, 1); G.roundNo--; if (!G.seq.length) return finish(); return nextRound(); }
    G.idx = -1; G.it = null; G.phase = 'intro';
    room.clearTimer();
    room.fx('round', { type: G.type });
  }
  function nextItem() {
    G.idx++;
    if (G.idx >= G.items.length) return nextRound();
    const base = G.items[G.idx];
    G.it = { ...base, pull: null, ans: {}, t0: Date.now() };
    G.phase = 'play';
    if (G.type === 'teritorija') room.startTimer(settings.answer, reveal);
    if (G.type === 'duelis') {
      const pick = (t) => { const m = live(t); if (!m.length) return null; const id = m[G.duelAt[t] % m.length]; G.duelAt[t]++; return id; };
      G.it.duel = { t0: pick('t0'), t1: pick('t1') }; G.it.locked = []; G.it.winner = null;
      G.it.stage = 'ready'; room.clearTimer();
      later(3000, () => { if (G.it && G.it.stage === 'ready') { G.it.stage = 'go'; G.it.t0 = Date.now(); room.startTimer(settings.duel, reveal); room.fx('go'); } });
    }
    if (G.type === 'prognoze') { G.it.preds = {}; room.startTimer(settings.poll, reveal); }
    if (G.type === 'izsole') { G.it.stage = 'bid'; G.it.bid = null; G.it.bidder = null; G.it.got = []; G.it.extra = 0; room.startTimer(settings.bid, startNaming); }
    room.fx('open');
  }
  function startNaming() {
    const I = G.it; if (!I || G.type !== 'izsole' || I.stage !== 'bid') return;
    if (!I.bid) { I.bid = 3; I.bidder = 'automātiski'; }
    I.stage = 'name';
    room.startTimer(settings.name, reveal);
    room.fx('go');
  }
  const count = () => G.it.got.length + G.it.extra;

  function answer(pid, idx) {
    const I = G.it, t = teamOf(pid);
    if (G.phase !== 'play' || !I || !t || !Number.isInteger(idx)) return;
    if (G.type === 'teritorija') {
      if (I.ans[pid] !== undefined || !I.q[t].o[idx]) return;
      I.ans[pid] = idx;
      if (['t0', 't1'].every((tt) => live(tt).every((id) => I.ans[id] !== undefined))) later(400, () => { if (G.it === I) reveal(); });
    }
    if (G.type === 'duelis') {
      if (I.stage !== 'go' || I.duel[t] !== pid || I.locked.includes(pid) || I.winner) return;
      if (idx === I.q.a) { I.winner = pid; I.ans[pid] = idx; reveal(); }
      else { I.locked.push(pid); I.ans[pid] = idx; room.fx('miss', { id: pid }); if (['t0', 't1'].every((tt) => !I.duel[tt] || I.locked.includes(I.duel[tt]))) reveal(); }
    }
    if (G.type === 'prognoze') {
      if (idx < 0 || idx > 1) return;
      const polled = ANS[I.side] === 't1' ? 't0' : 't1'; // f → aptaujā sievietes (t1), m → vīriešus (t0)
      const book = t === polled ? I.ans : I.preds;
      if (book[pid] !== undefined) return;
      book[pid] = idx;
      const all = ['t0', 't1'].every((tt) => live(tt).every((id) => (tt === polled ? I.ans : I.preds)[id] !== undefined));
      if (all) later(400, () => { if (G.it === I) reveal(); });
    }
  }
  function bid(pid, n) {
    const I = G.it;
    if (G.phase !== 'play' || G.type !== 'izsole' || I.stage !== 'bid' || teamOf(pid) !== ANS[I.side]) return;
    n = Math.round(+n); if (!(n >= 1 && n <= 30)) return;
    I.bid = n; I.bidder = P(pid).name;
    room.fx('bid', { n });
  }

  function reveal() {
    const I = G.it; if (G.phase !== 'play' || !I) return;
    room.clearTimer();
    G.phase = 'reveal';
    if (G.type === 'teritorija') {
      I.pct = {};
      for (const t of ['t0', 't1']) {
        const ids = room.members(t).filter((id) => I.ans[id] !== undefined || P(id).connected);
        const ok = ids.filter((id) => I.ans[id] === I.q[t].a).length;
        I.pct[t] = ids.length ? Math.round((ok / ids.length) * 100) : 0;
        I.okN = I.okN || {}; I.okN[t] = ok; I.nN = I.nN || {}; I.nN[t] = ids.length;
        G.stats[t].terOk += ok; G.stats[t].terN += ids.length;
      }
      const d = I.pct.t1 - I.pct.t0;
      if (d) pull(d > 0 ? 't1' : 't0', Math.abs(d) >= 75 ? 2 : 1, 'teritorija');
    }
    if (G.type === 'duelis') {
      if (I.winner) { const t = teamOf(I.winner); I.ms = Date.now() - I.t0; G.stats[t].duels++; pull(t, 1, 'duelis'); }
    }
    if (G.type === 'prognoze') {
      const polled = ANS[I.side] === 't1' ? 't0' : 't1', guess = other(polled);
      const v = Object.values(I.ans); I.split = [v.filter((x) => x === 0).length, v.filter((x) => x === 1).length];
      const p = Object.values(I.preds); I.predSplit = [p.filter((x) => x === 0).length, p.filter((x) => x === 1).length];
      I.majority = I.split[0] === I.split[1] ? null : I.split[0] > I.split[1] ? 0 : 1;
      I.pred = I.predSplit[0] === I.predSplit[1] ? null : I.predSplit[0] > I.predSplit[1] ? 0 : 1;
      I.polled = polled; I.guess = guess;
      if (I.majority !== null && I.pred === I.majority) { G.stats[guess].reads++; pull(guess, 1, 'prognoze'); }
    }
    if (G.type === 'izsole') {
      const t = ANS[I.side]; I.count = count(); I.ok = I.count >= I.bid;
      if (I.ok) { G.stats[t].bids++; pull(t, I.bid >= 8 ? 3 : 2, 'izsole'); } else pull(other(t), 2, 'izsole');
    }
    room.fx(I.pull ? 'win' : 'none', { team: I.pull?.team });
  }
  function next() {
    if (G.phase === 'intro') return nextItem();
    if (G.phase === 'reveal') { if (Math.abs(G.rope) >= settings.ropeMax) return finish(); return nextItem(); }
  }
  function finish() {
    room.clearTimer();
    G.phase = 'end'; room.locked = false; G.it = null;
    G.winner = G.rope > 0 ? 't1' : G.rope < 0 ? 't0' : null;
    G.tourKey = G.tourKey || Date.now();
    room.fx('fanfare');
  }
  function tourInfo() {
    if (G.phase !== 'end' || !tour) return null;
    const groups = tour.placeByScore(room.teams.map((t) => ({ names: room.members(t.id).map((id) => P(id).name), label: t.name, pts: G.pulls[t.id], score: t.id === G.winner ? 1 : 0 })));
    return tour.report('vs', G.tourKey, { groups, awards: [] });
  }

  // ---------- Stāvoklis ----------
  function pubItem(forHost) {
    const I = G.it; if (!I) return null;
    const rv = G.phase === 'reveal' || forHost;
    const nAns = (t, book = I.ans) => room.members(t).filter((id) => book[id] !== undefined).length;
    const base = { pull: I.pull, stage: I.stage };
    if (G.type === 'teritorija') return { ...base, q: { t0: { q: I.q.t0.q, o: I.q.t0.o, a: rv ? I.q.t0.a : undefined }, t1: { q: I.q.t1.q, o: I.q.t1.o, a: rv ? I.q.t1.a : undefined } }, answered: { t0: nAns('t0'), t1: nAns('t1') }, pct: I.pct, okN: I.okN, nN: I.nN };
    if (G.type === 'duelis') return { ...base, q: { q: I.q.q, o: I.stage === 'go' || G.phase === 'reveal' ? I.q.o : null, a: rv ? I.q.a : undefined }, duel: I.duel, names: { t0: P(I.duel.t0)?.name, t1: P(I.duel.t1)?.name }, locked: I.locked, winner: I.winner, ms: I.ms, picks: G.phase === 'reveal' ? I.ans : undefined };
    if (G.type === 'prognoze') {
      const polled = ANS[I.side] === 't1' ? 't0' : 't1';
      return { ...base, q: I.q, side: I.side, polled, guess: other(polled), answered: { [polled]: nAns(polled), [other(polled)]: nAns(other(polled), I.preds) }, split: rv ? I.split : undefined, predSplit: rv ? I.predSplit : undefined, majority: I.majority, pred: I.pred };
    }
    if (G.type === 'izsole') return { ...base, task: I.q.task, side: I.side, team: ANS[I.side], bid: I.bid, bidder: I.bidder, got: I.got.map((i) => I.q.answers[i]), gotIdx: I.got, extra: I.extra, count: count(), answers: rv ? I.q.answers : undefined, ok: I.ok };
    return base;
  }
  room.snapshot = (forHost) => ({
    phase: G.phase, settings, rope: G.rope, roundNo: G.roundNo, rounds: settings.rounds, type: G.type, types: TYPES, seq: G.seq,
    idx: G.idx, nItems: G.items.length, it: pubItem(forHost), winner: G.winner, pulls: G.pulls, stats: G.stats,
    teams: room.publicTeams(), unassigned: room.unassigned(), timer: room.timer(),
    tour: tourInfo(), notice: forHost ? G.notice : undefined,
  });
  room.private = (pid) => {
    const I = G.it; if (!I) return {};
    return { mine: I.ans?.[pid] ?? I.preds?.[pid] };
  };
  room.onTeamsChanged = () => {};

  room.onConnection = (socket, { hostOn }) => {
    const me = () => socket.data.playerId;
    const act = (ev, fn) => socket.on(ev, (d) => { fn(d); room.broadcast(); });
    act('vs:answer', (i) => answer(me(), +i));
    act('vs:bid', (n) => bid(me(), n));

    hostOn('host:settings', (s = {}) => {
      for (const [k, lo, hi] of [['ropeMax', 3, 15], ['rounds', 1, 20], ['answer', 5, 90], ['duel', 5, 60], ['poll', 5, 90], ['bid', 5, 60], ['name', 10, 180]]) if (s[k] !== undefined) settings[k] = Math.max(lo, Math.min(hi, Math.round(+s[k]) || settings[k]));
    });
    hostOn('host:start', () => { G.notice = start(); });
    hostOn('host:next', () => next());
    hostOn('host:reveal', () => { if (G.type === 'izsole' && G.it?.stage === 'bid') startNaming(); else reveal(); });
    hostOn('host:nextType', (type) => { if (TYPES[type]) G.seq[(G.roundNo + 1) % G.seq.length] = type; });
    hostOn('host:skipRound', () => { if (['intro', 'play', 'reveal'].includes(G.phase)) { room.clearTimer(); nextRound(); } });
    hostOn('host:tick', (i) => { const I = G.it; if (G.type !== 'izsole' || I?.stage !== 'name' || G.phase !== 'play') return; i = +i; if (!I.q.answers[i]) return; I.got = I.got.includes(i) ? I.got.filter((x) => x !== i) : [...I.got, i]; room.fx('tick'); });
    hostOn('host:extra', (d) => { const I = G.it; if (G.type !== 'izsole' || I?.stage !== 'name') return; I.extra = Math.max(0, I.extra + (d > 0 ? 1 : -1)); if (d > 0) room.fx('tick'); });
    hostOn('host:bid', (n) => { const I = G.it; if (G.type === 'izsole' && I?.stage === 'bid') { n = Math.round(+n); if (n >= 1 && n <= 30) { I.bid = n; I.bidder = 'vadītājs'; } } });
    hostOn('host:rope', (d) => { if (G.phase !== 'lobby' && G.phase !== 'end') G.rope = Math.max(-settings.ropeMax, Math.min(settings.ropeMax, G.rope + (d > 0 ? 1 : -1))); });
    hostOn('host:end', () => { if (G.phase !== 'lobby' && G.phase !== 'end') finish(); });
    hostOn('host:reset', () => { room.clearTimer(); G = fresh(); room.locked = false; });
  };
  room.status = () => ({ players: Object.values(room.players).filter((p) => p.connected).length, phase: G.phase });
  return room;
};
