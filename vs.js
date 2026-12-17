// ⚔️ Vīrieši pret sievietēm — virves vilkšana starp dzimumiem.
// Uz TV ir virve ar mezglu. Katrs mini-raunds pavelk virvi uz uzvarētāju pusi; kas pievelk līdz galam — uzvar.
// Raundu veidi (mainās pēc kārtas):
//   🗺️ Svešā teritorija — visi vienlaikus telefonā atbild uz jautājumu no OTRAS puses pasaules; velk tā puse, kuras lielāka daļa atbildēja pareizi.
//   ⚡ Duelis — pa vienam no katras puses; kurš pirmais telefonā nospiež pareizo atbildi.
//   🔮 Prāta lasītāji — viena puse balso par savu viedokli, otra min, ko izvēlējās vairākums.
//   🔨 Izsole — „Mēs varam nosaukt 7 Formula 1 komandas!” Puse sola, cik lietas no otras pasaules nosauks 40 sekundēs.
//   🎯 Viens par visiem — no katras puses viens atbild viens pats, komanda klusē.
//   ⏱️ Zibens — viens no katras puses, 30 s, jautājumi cits pēc cita; kurš vairāk pareizi.
//   🧮 Komandas padome — visa komanda kopā izlemj vienu skaitli; tuvākais velk.
//   🏓 Ping-pongs — puses pēc kārtas sauc lietas no kategorijas; kas aizķeras, zaudē.
//   🎲 Fināls „Viss vai nekas” — ja pēc visiem raundiem neviens nav uzvarējis: puses liek likmi (0–3) un atbild.
// Taktika: katrai pusei 3 vienreizēji jokeri (×2, vairogs, 50/50), karstā sērija (3 pēc kārtas → +1)
// un otrā elpa (kas pirmoreiz nonāk 3 soļu attālumā no zaudējuma, saņem papildu vairogu).
// t0 = Vīrieši (virves kreisais gals), t1 = Sievietes (labais gals). Virve > 0 → sievietes velk.
const fs = require('fs');
const path = require('path');
const { createRoom, shuffle } = require('./party');

const TYPES = {
  teritorija: { name: 'Svešā teritorija', icon: '🗺️', desc: 'Visi vienlaikus atbild telefonā uz jautājumu no otras puses pasaules. Velk tā puse, kurā pareizi atbildēja lielāka daļa.', items: 3 },
  duelis: { name: 'Duelis', icon: '⚡', desc: 'Viens pret vienu. Kurš pirmais telefonā nospiež pareizo atbildi, tas pavelk virvi. Nepareizi — vairs nedrīkst minēt.', items: 4 },
  prognoze: { name: 'Prāta lasītāji', icon: '🔮', desc: 'Viena puse anonīmi balso, ko tā patiesībā domā. Otra puse min, ko izvēlējās vairākums. Uzminēja — velk.', items: 4 },
  izsole: { name: 'Izsole', icon: '🔨', desc: 'Puse sola, cik lietu no otras pasaules tā nosauks noteiktajā laikā. Izdodas — velk 2. Neizdodas — pretinieki velk 2.', items: 2 },
  kapteinis: { name: 'Viens par visiem', icon: '🎯', desc: 'No katras puses atbild viens spēlētājs — viens pats, komanda klusē! Ja pareizi atbild tikai viena puse, tā velk 2.', items: 3 },
  zibens: { name: 'Zibens', icon: '⏱️', desc: 'Viens no katras puses; jautājumi no otras pasaules nāk cits pēc cita. Par kļūdu — 2 sekunžu sods. Kurš vairāk pareizi, velk 2.', items: 2 },
  padome: { name: 'Komandas padome', icon: '🧮', desc: 'Visa komanda kopā izlemj vienu skaitli un iesūta telefonā. Tuvākā atbilde velk. Ja tuvāk bija „svešinieki”, velk 2.', items: 3 },
  pingpongs: { name: 'Ping-pongs', icon: '🏓', desc: 'Puses pēc kārtas skaļi sauc pa vienai lietai no kategorijas. Aizķērās, atkārtojās vai laiks beidzās — zaudē, pretinieki velk 2.', items: 2 },
};
TYPES.finals = { name: 'Fināls: viss vai nekas', icon: '🎲', desc: 'Katra puse liek likmi 0–3 soļi un kopā atbild uz jautājumu no otras pasaules. Pareizi — pavelk likmi. Nepareizi — likmi pavelk pretinieki.', items: 1 };
const JOKERS = {
  x2: { name: 'Dubultā virve', icon: '×2', desc: 'Ja šajā jautājumā pavelkat, pavelkat divreiz vairāk.' },
  shield: { name: 'Vairogs', icon: '🛡️', desc: 'Ja šajā jautājumā pretinieki pavelk, virve nekustas.' },
  half: { name: '50/50', icon: '✂️', desc: 'Noņem divas nepareizās atbildes (svešajā teritorijā un raundā „Viens par visiem”).' },
};
const SEQ = ['teritorija', 'duelis', 'kapteinis', 'prognoze', 'zibens', 'padome', 'pingpongs', 'izsole'];
const ANS = { m: 't1', f: 't0' }; // kurš atbild uz šīs pasaules jautājumiem
const WORLD = { t1: 'm', t0: 'f' }; // no kuras pasaules jautājumus saņem komanda
const other = (t) => (t === 't0' ? 't1' : 't0');

module.exports = function setupVs({ ioServer, HOST_PIN, tour }) {
  const room = createRoom(ioServer, '/vs', { HOST_PIN, teams: ['Vīrieši', 'Sievietes'] });
  room.teams[0].color = '#4da3ff'; room.teams[1].color = '#ff5e7e';
  const settings = { ropeMax: 9, rounds: 8, finale: 1, jokers: 1, answer: 20, duel: 15, poll: 20, bid: 20, name: 40, zib: 30, team: 40, ping: 8 };
  const loadPools = () => {
    const d = JSON.parse(fs.readFileSync(path.join(__dirname, 'vs-jautajumi.json'), 'utf8'));
    // atbilžu secību sajaucam katrā spēlē, lai pareizā nebūtu vienmēr vienā vietā
    const mix = (q) => { const idx = shuffle(q.o.map((_, i) => i)); return { ...q, o: idx.map((i) => q.o[i]), a: idx.indexOf(q.a) }; };
    const pools = { teritorija: { m: shuffle(d.teritorija.m.map(mix)), f: shuffle(d.teritorija.f.map(mix)) }, duelis: shuffle(d.duelis.map(mix)), prognoze: { m: shuffle([...d.prognoze.m]), f: shuffle([...d.prognoze.f]) }, izsole: { m: shuffle([...d.izsole.m]), f: shuffle([...d.izsole.f]) },
      padome: { m: shuffle([...(d.padome?.m || [])]), f: shuffle([...(d.padome?.f || [])]) }, pingpongs: shuffle([...(d.pingpongs || [])]) };
    // jautājums no pasaules w; ja izsmelts — sajaucam no jauna (Zibens patērē daudz)
    pools.draw = (w) => { if (!pools.teritorija[w].length) pools.teritorija[w] = shuffle(d.teritorija[w].map(mix)); return pools.teritorija[w].shift(); };
    return pools;
  };
  const fresh = () => ({ id: Date.now() + Math.random(), phase: 'lobby', rope: 0, roundNo: -1, seq: [...SEQ], type: null, items: [], idx: -1, it: null, winner: null, duelAt: { t0: 0, t1: 0 }, pulls: { t0: 0, t1: 0 }, pools: null, tourKey: null, finaleDone: false,
    jokers: { t0: { x2: 1, shield: 1, half: 1 }, t1: { x2: 1, shield: 1, half: 1 } }, armed: { t0: {}, t1: {} }, streak: { team: null, n: 0 }, second: {}, jlog: [], stats: { t0: { terOk: 0, terN: 0, duels: 0, reads: 0, bids: 0, solo: 0, zib: 0, team: 0, ping: 0 }, t1: { terOk: 0, terN: 0, duels: 0, reads: 0, bids: 0, solo: 0, zib: 0, team: 0, ping: 0 } } });
  let G = fresh();
  const P = (id) => room.players[id];
  const teamOf = (pid) => P(pid)?.teamId;
  const live = (tid) => room.members(tid).filter((id) => P(id).connected);
  const later = (ms, fn) => { const id = G.id; setTimeout(() => { if (G.id === id) { fn(); room.broadcast(); } }, ms); };

  // attālums līdz zaudējumam: vīrieši zaudē pie +max, sievietes pie −max
  const away = (t) => settings.ropeMax + (t === 't1' ? G.rope : -G.rope);
  function pull(team, n, why) {
    if (!team || !n) return;
    const opp = other(team), info = { team, n, why };
    if (G.armed[opp].shield) { G.it.pull = { ...info, n: 0, blocked: true }; G.streak = { team: null, n: 0 }; room.fx('blocked', { team: opp }); return; }
    if (G.armed[team].x2) { n *= 2; info.x2 = true; }
    G.streak = G.streak.team === team ? { team, n: G.streak.n + 1 } : { team, n: 1 };
    if (G.streak.n >= 3) { n += 1; info.hot = true; G.streak = { team: null, n: 0 }; }
    G.rope = Math.max(-settings.ropeMax, Math.min(settings.ropeMax, G.rope + (team === 't1' ? n : -n)));
    G.pulls[team] += n;
    info.n = n;
    // otrā elpa: kas pirmoreiz nonāk ≤3 soļu attālumā no zaudējuma, saņem papildu vairogu
    if (settings.jokers && away(opp) > 0 && away(opp) <= 3 && !G.second[opp]) { G.second[opp] = true; G.jokers[opp].shield++; info.second = opp; }
    G.it.pull = info;
    room.fx('pull', { team, n, hot: info.hot, x2: info.x2 });
  }
  function useJoker(pid, k) {
    const t = teamOf(pid), I = G.it;
    if (!settings.jokers || !t || !JOKERS[k] || G.type === 'finals' || !['intro', 'play', 'reveal'].includes(G.phase) || !(G.jokers[t][k] > 0)) return;
    if (k === 'half') {
      if (G.phase !== 'play' || !['teritorija', 'kapteinis'].includes(G.type) || !I) return;
      if (G.type === 'kapteinis' && (!I.solo[t] || I.ans[I.solo[t]] !== undefined)) return;
      I.half = I.half || {}; if (I.half[t]) return;
      const q = I.q[t]; I.half[t] = shuffle(q.o.map((_, i) => i).filter((i) => i !== q.a)).slice(0, 2);
    } else { if (G.armed[t][k]) return; G.armed[t][k] = true; }
    G.jokers[t][k]--;
    G.jlog.push({ t, k, by: P(pid).name, round: G.roundNo });
    room.fx('joker', { team: t, k, by: P(pid).name });
  }

  // ---------- Raundi ----------
  function start() {
    if (!room.members('t0').length || !room.members('t1').length) return 'Abās pusēs vajag vismaz vienu spēlētāju.';
    G = fresh(); G.pools = loadPools();
    room.locked = true;
    room.fx('start');
    nextRound();
    return null;
  }
  function nextRound() {
    G.roundNo++;
    if (G.roundNo >= settings.rounds) {
      if (settings.finale && !G.finaleDone && Math.abs(G.rope) < settings.ropeMax) return startFinale();
      return finish();
    }
    if (G.toFinale) return startFinale();
    G.type = G.seq[G.roundNo % G.seq.length];
    const T = TYPES[G.type], pools = G.pools;
    const take = (arr) => (arr.length ? arr.shift() : null);
    G.items = [];
    for (let i = 0; i < T.items; i++) {
      if (G.type === 'teritorija' || G.type === 'kapteinis') G.items.push({ q: { t1: pools.draw('m'), t0: pools.draw('f') } });
      if (G.type === 'zibens') G.items.push({});
      if (G.type === 'padome') { const side = (i + G.roundNo) % 2 ? 'f' : 'm', q = take(pools.padome[side]); if (q) G.items.push({ q, side }); }
      if (G.type === 'pingpongs') { const q = take(pools.pingpongs); if (q) G.items.push({ q, first: (i + G.roundNo) % 2 ? 't1' : 't0' }); }
      if (G.type === 'duelis') { const q = take(pools.duelis); if (q) G.items.push({ q }); }
      if (G.type === 'prognoze') { const side = i % 2 ? 'm' : 'f', q = take(pools.prognoze[side]); if (q) G.items.push({ q, side }); }
      if (G.type === 'izsole') { const side = i % 2 ? 'f' : 'm', q = take(pools.izsole[side]); if (q) G.items.push({ q, side }); }
    }
    if (!G.items.length) { G.seq.splice(G.roundNo % G.seq.length, 1); G.roundNo--; if (!G.seq.length) return finish(); return nextRound(); }
    G.idx = -1; G.it = null; G.phase = 'intro';
    room.clearTimer();
    room.fx('round', { type: G.type });
  }
  function startFinale() {
    G.type = 'finals'; G.finaleDone = true;
    for (const t of ['t0', 't1']) for (const k of Object.keys(G.armed[t])) G.jokers[t][k]++; // finālā jokeri nedarbojas — atdodam
    G.armed = { t0: {}, t1: {} };
    G.items = [{ q: { t1: G.pools.draw('m'), t0: G.pools.draw('f') } }];
    G.idx = -1; G.it = null; G.phase = 'intro';
    room.clearTimer();
    room.fx('round', { type: 'finals' });
  }
  function finalAnswers() {
    const I = G.it; if (!I || G.type !== 'finals' || I.stage !== 'bet' || G.phase !== 'play') return;
    for (const t of ['t0', 't1']) if (!I.bets[t]) I.bets[t] = { v: 1, by: 'automātiski' };
    I.stage = 'answer';
    room.startTimer(settings.answer + 10, reveal);
    room.fx('go');
  }
  function nextItem() {
    G.idx++;
    if (G.idx >= G.items.length) return nextRound();
    const base = G.items[G.idx];
    G.it = { ...base, pull: null, ans: {}, t0: Date.now() };
    G.phase = 'play';
    const pick = (t) => { const m = live(t); if (!m.length) return null; const id = m[G.duelAt[t] % m.length]; G.duelAt[t]++; return id; };
    if (G.type === 'teritorija') room.startTimer(settings.answer, reveal);
    if (G.type === 'kapteinis') { G.it.solo = { t0: pick('t0'), t1: pick('t1') }; room.startTimer(settings.answer, reveal); }
    if (G.type === 'zibens') {
      const z = (t) => ({ pid: pick(t), ok: 0, n: 0, s: 0, q: G.pools.draw(WORLD[t]), lock: 0, last: null });
      G.it.z = { t0: z('t0'), t1: z('t1') }; G.it.stage = 'ready'; room.clearTimer();
      const I = G.it; later(3000, () => { if (G.it === I && G.phase === 'play' && I.stage === 'ready') { I.stage = 'go'; room.startTimer(settings.zib, reveal); room.fx('go'); } });
    }
    if (G.type === 'padome') { G.it.team = {}; room.startTimer(settings.team, reveal); }
    if (G.type === 'finals') { G.it.stage = 'bet'; G.it.bets = {}; G.it.team = {}; room.startTimer(settings.bid, finalAnswers); }
    if (G.type === 'pingpongs') { G.it.turn = G.it.first; G.it.said = []; G.it.loser = null; room.startTimer(settings.ping + 5, pingFail); }
    if (G.type === 'duelis') {
      G.it.duel = { t0: pick('t0'), t1: pick('t1') }; G.it.locked = []; G.it.winner = null;
      G.it.stage = 'ready'; room.clearTimer();
      const I = G.it; later(3000, () => { if (G.it === I && G.phase === 'play' && I.stage === 'ready') { I.stage = 'go'; I.t0 = Date.now(); room.startTimer(settings.duel, reveal); room.fx('go'); } });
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
    if (I.half?.[t]?.includes(idx)) return; // 50/50 noņemtās atbildes
    if (G.type === 'teritorija') {
      if (I.ans[pid] !== undefined || !I.q[t].o[idx]) return;
      I.ans[pid] = idx;
      if (['t0', 't1'].every((tt) => live(tt).every((id) => I.ans[id] !== undefined))) later(400, () => { if (G.it === I) reveal(); });
    }
    if (G.type === 'kapteinis') {
      if (I.solo[t] !== pid || I.ans[pid] !== undefined || !I.q[t].o[idx]) return;
      I.ans[pid] = idx;
      if (['t0', 't1'].every((tt) => !I.solo[tt] || I.ans[I.solo[tt]] !== undefined)) later(400, () => { if (G.it === I) reveal(); });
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
  function zib(pid, d = {}) {
    const I = G.it, t = teamOf(pid);
    if (G.phase !== 'play' || G.type !== 'zibens' || I.stage !== 'go' || !t) return;
    const Z = I.z[t]; if (Z.pid !== pid || +d.s !== Z.s || Date.now() < Z.lock) return;
    const a = +d.a; if (!Z.q.o[a]) return;
    Z.n++;
    if (a === Z.q.a) { Z.ok++; Z.last = 'ok'; } else { Z.last = 'bad'; Z.lock = Date.now() + 2000; }
    Z.s++; Z.q = G.pools.draw(WORLD[t]);
  }
  function teamAnswer(pid, v) {
    const I = G.it, t = teamOf(pid);
    if (G.phase !== 'play' || G.type !== 'padome' || !t) return;
    v = Number(String(v).replace(',', '.').replace(/\s/g, '')); if (!Number.isFinite(v) || Math.abs(v) > 1e9) return;
    I.team[t] = { v, by: P(pid).name };
  }
  function pingOk() {
    const I = G.it; if (G.phase !== 'play' || G.type !== 'pingpongs') return;
    I.said.push(I.turn); I.turn = other(I.turn);
    room.startTimer(settings.ping, pingFail); room.fx('tick');
  }
  function pingFail() {
    const I = G.it; if (G.phase !== 'play' || G.type !== 'pingpongs') return;
    I.loser = I.turn; reveal();
  }
  function finalBet(pid, n) {
    const I = G.it, t = teamOf(pid);
    if (G.phase !== 'play' || G.type !== 'finals' || I.stage !== 'bet' || !t) return;
    n = Math.round(+n); if (!(n >= 0 && n <= 3)) return;
    I.bets[t] = { v: n, by: P(pid).name };
  }
  function finalAnswer(pid, idx) {
    const I = G.it, t = teamOf(pid);
    if (G.phase !== 'play' || G.type !== 'finals' || I.stage !== 'answer' || !t || !I.q[t].o[idx]) return;
    I.team[t] = { v: idx, by: P(pid).name };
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
    if (G.type === 'kapteinis') {
      I.ok = {}; I.picks = {};
      for (const t of ['t0', 't1']) { const id = I.solo[t]; I.picks[t] = I.ans[id]; I.ok[t] = !!id && I.ans[id] === I.q[t].a; if (I.ok[t]) G.stats[t].solo++; }
      if (I.ok.t0 !== I.ok.t1) pull(I.ok.t0 ? 't0' : 't1', 2, 'kapteinis');
    }
    if (G.type === 'zibens') {
      for (const t of ['t0', 't1']) G.stats[t].zib += I.z[t].ok;
      const a = I.z.t0.ok, b = I.z.t1.ok;
      if (a !== b) pull(a > b ? 't0' : 't1', 2, 'zibens');
    }
    if (G.type === 'padome') {
      const A = I.q.a, guess = ANS[I.side];
      I.diff = {};
      for (const t of ['t0', 't1']) I.diff[t] = I.team[t] ? Math.abs(I.team[t].v - A) : Infinity;
      if (I.diff.t0 !== I.diff.t1) {
        const w = I.diff.t0 < I.diff.t1 ? 't0' : 't1';
        G.stats[w].team++;
        pull(w, (w === guess ? 2 : 1) + (I.diff[w] === 0 ? 1 : 0), 'padome');
      }
    }
    if (G.type === 'finals') {
      if (I.stage === 'bet') for (const t of ['t0', 't1']) if (!I.bets[t]) I.bets[t] = { v: 1, by: 'automātiski' };
      let d = 0; I.res = {};
      for (const t of ['t0', 't1']) {
        const ok = I.team[t]?.v === I.q[t].a, b = I.bets[t].v;
        I.res[t] = { ok, bet: b, pick: I.team[t]?.v, by: I.team[t]?.by };
        const to = ok ? t : other(t); d += to === 't1' ? b : -b;
        if (b) G.pulls[to] += b;
      }
      G.rope = Math.max(-settings.ropeMax, Math.min(settings.ropeMax, G.rope + d));
      if (d) { I.pull = { team: d > 0 ? 't1' : 't0', n: Math.abs(d), why: 'finals' }; room.fx('pull', { team: I.pull.team, n: I.pull.n }); }
    }
    if (G.type === 'pingpongs') {
      if (!I.loser) I.loser = I.turn;
      const w = other(I.loser); G.stats[w].ping++; pull(w, 2, 'pingpongs');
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
    G.armed = { t0: {}, t1: {} }; // jokeri derīgi vienam jautājumam
    room.fx(I.pull && !I.pull.blocked ? 'win' : 'none', { team: I.pull?.team });
  }
  function next() {
    if (G.phase === 'intro') return Math.abs(G.rope) >= settings.ropeMax ? finish() : nextItem();
    if (G.phase === 'reveal') { if (Math.abs(G.rope) >= settings.ropeMax || G.type === 'finals') return finish(); return nextItem(); }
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
    const base = { pull: I.pull, stage: I.stage, half: I.half };
    if (G.type === 'teritorija') return { ...base, q: { t0: { q: I.q.t0.q, o: I.q.t0.o, a: rv ? I.q.t0.a : undefined }, t1: { q: I.q.t1.q, o: I.q.t1.o, a: rv ? I.q.t1.a : undefined } }, answered: { t0: nAns('t0'), t1: nAns('t1') }, pct: I.pct, okN: I.okN, nN: I.nN };
    const nm = (id) => P(id)?.name;
    if (G.type === 'finals') {
      const qq = (t) => ({ q: I.q[t].q, o: I.stage === 'answer' || G.phase === 'reveal' || forHost ? I.q[t].o : null, a: rv ? I.q[t].a : undefined });
      const bet = (t) => I.bets[t] ? (rv || I.stage !== 'bet' ? I.bets[t] : { done: true }) : null;
      return { ...base, q: { t0: qq('t0'), t1: qq('t1') }, bets: { t0: bet('t0'), t1: bet('t1') }, done: { t0: !!I.team.t0, t1: !!I.team.t1 }, res: G.phase === 'reveal' ? I.res : undefined, hostTeam: forHost ? I.team : undefined };
    }
    if (G.type === 'kapteinis') return { ...base, q: { t0: { q: I.q.t0.q, o: I.q.t0.o, a: rv ? I.q.t0.a : undefined }, t1: { q: I.q.t1.q, o: I.q.t1.o, a: rv ? I.q.t1.a : undefined } }, solo: I.solo, names: { t0: nm(I.solo.t0), t1: nm(I.solo.t1) }, done: { t0: I.ans[I.solo.t0] !== undefined, t1: I.ans[I.solo.t1] !== undefined }, ok: I.ok, picks: G.phase === 'reveal' ? I.picks : forHost ? { t0: I.ans[I.solo.t0], t1: I.ans[I.solo.t1] } : undefined };
    if (G.type === 'zibens') {
      const z = (t) => { const Z = I.z[t]; return { pid: Z.pid, name: nm(Z.pid), ok: Z.ok, n: Z.n, q: G.phase === 'play' && I.stage === 'go' ? Z.q.q : null, last: Z.last, s: Z.s }; };
      return { ...base, z: { t0: z('t0'), t1: z('t1') } };
    }
    if (G.type === 'padome') {
      const showV = rv; const tm = (t) => I.team[t] ? { v: showV ? I.team[t].v : undefined, by: showV ? I.team[t].by : undefined, done: true } : { done: false };
      return { ...base, q: I.q.q, u: I.q.u, side: I.side, guess: ANS[I.side], a: rv ? I.q.a : undefined, team: { t0: tm('t0'), t1: tm('t1') }, diff: G.phase === 'reveal' ? I.diff : undefined };
    }
    if (G.type === 'pingpongs') return { ...base, cat: I.q, turn: I.turn, said: { t0: I.said.filter((x) => x === 't0').length, t1: I.said.filter((x) => x === 't1').length }, n: I.said.length, loser: I.loser };
    if (G.type === 'duelis') return { ...base, q: { q: I.q.q, o: I.stage === 'go' || G.phase === 'reveal' ? I.q.o : null, a: rv ? I.q.a : undefined }, duel: I.duel, names: { t0: P(I.duel.t0)?.name, t1: P(I.duel.t1)?.name }, locked: I.locked, winner: I.winner, ms: I.ms, picks: G.phase === 'reveal' ? I.ans : undefined };
    if (G.type === 'prognoze') {
      const polled = ANS[I.side] === 't1' ? 't0' : 't1';
      return { ...base, q: I.q, side: I.side, polled, guess: other(polled), answered: { [polled]: nAns(polled), [other(polled)]: nAns(other(polled), I.preds) }, split: rv ? I.split : undefined, predSplit: rv ? I.predSplit : undefined, majority: I.majority, pred: I.pred };
    }
    if (G.type === 'izsole') return { ...base, task: I.q.task, side: I.side, team: ANS[I.side], bid: I.bid, bidder: I.bidder, got: I.got.map((i) => I.q.answers[i]), gotIdx: I.got, extra: I.extra, count: count(), answers: rv ? I.q.answers : undefined, ok: I.ok };
    return base;
  }
  room.snapshot = (forHost) => ({
    phase: G.phase, settings, rope: G.rope, jokers: G.jokers, armed: G.armed, jdef: JOKERS, streak: G.streak, jlog: G.jlog.slice(-6), roundNo: G.roundNo, rounds: settings.rounds, type: G.type, types: TYPES, seq: G.seq,
    idx: G.idx, nItems: G.items.length, it: pubItem(forHost), winner: G.winner, pulls: G.pulls, stats: G.stats,
    teams: room.publicTeams(), unassigned: room.unassigned(), timer: room.timer(),
    tour: tourInfo(), notice: forHost ? G.notice : undefined, toFinale: !!G.toFinale,
  });
  room.private = (pid) => {
    const I = G.it; if (!I) return {};
    const out = { mine: I.ans?.[pid] ?? I.preds?.[pid] };
    const t = teamOf(pid);
    if (G.type === 'zibens' && t && I.z[t].pid === pid) { const Z = I.z[t]; out.zq = I.stage === 'go' && G.phase === 'play' ? { q: Z.q.q, o: Z.q.o, s: Z.s } : null; out.zlock = Math.max(0, Z.lock - Date.now()); out.zlast = Z.last; out.zok = Z.ok; }
    if (G.type === 'padome' && t) out.myTeam = I.team[t] || null;
    if (G.type === 'finals' && t) { out.myBet = I.bets[t] || null; out.myTeam = I.team[t] || null; }
    return out;
  };
  room.onTeamsChanged = () => {};

  room.onConnection = (socket, { hostOn }) => {
    const me = () => socket.data.playerId;
    const act = (ev, fn) => socket.on(ev, (d) => { fn(d); room.broadcast(); });
    act('vs:answer', (i) => answer(me(), +i));
    act('vs:bid', (n) => bid(me(), n));
    act('vs:zib', (d) => zib(me(), d));
    act('vs:team', (v) => teamAnswer(me(), v));
    act('vs:joker', (k) => useJoker(me(), String(k)));
    act('vs:fbet', (n) => finalBet(me(), n));
    act('vs:fans', (i) => finalAnswer(me(), +i));

    hostOn('host:settings', (s = {}) => {
      for (const [k, lo, hi] of [['ropeMax', 3, 15], ['rounds', 1, 20], ['answer', 5, 90], ['duel', 5, 60], ['poll', 5, 90], ['bid', 5, 60], ['name', 10, 180], ['zib', 10, 90], ['team', 10, 120], ['ping', 3, 30], ['finale', 0, 1], ['jokers', 0, 1]]) if (s[k] !== undefined) settings[k] = Math.max(lo, Math.min(hi, Math.round(+s[k]) || settings[k]));
    });
    hostOn('host:start', () => { G.notice = start(); });
    hostOn('host:next', () => next());
    hostOn('host:reveal', () => { if (G.type === 'izsole' && G.it?.stage === 'bid') startNaming(); else if (G.type === 'finals' && G.it?.stage === 'bet') finalAnswers(); else if (G.type === 'pingpongs') pingFail(); else reveal(); });
    hostOn('host:ping', (ok) => { if (ok) pingOk(); else pingFail(); });
    hostOn('host:nextType', (type) => { if (type === 'finals') { if (['intro', 'play', 'reveal'].includes(G.phase) && settings.finale) G.toFinale = true; } else if (TYPES[type]) { G.toFinale = false; G.seq[(G.roundNo + 1) % G.seq.length] = type; } });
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
