// 🎭 Blefs — blefošanas spēle 1920. gadu Rīgas pagrīdē.
// Katram 2 slepenas lomas (ietekme). Gājienā vari apgalvot JEBKURU lomu un izmantot tās spēju.
// Citi var apšaubīt (ja meli — melis zaudē ietekmi; ja patiesība — apšaubītājs zaudē) vai bloķēt.
// Kas zaudē abas ietekmes — izkrīt. Uzvar pēdējais, kuram vēl ir ietekme.
const { createRoom, shuffle } = require('./party');
const { buildAwards } = require('./awards');

const ROLES = {
  banker: { name: 'Baņķieris', icon: '🏦' },
  hitman: { name: 'Algotnis', icon: '🗡️' },
  smuggler: { name: 'Kontrabandists', icon: '⚓' },
  lawyer: { name: 'Advokāts', icon: '⚖️' },
  inspector: { name: 'Inspektors', icon: '🔍' },
  impostor: { name: 'Viltvārdis', icon: '🎭' },
};
// Darbības. claim — kura loma jāapgalvo; blockBy — kuras lomas var bloķēt; who — kurš drīkst bloķēt
const ACTIONS = {
  income: { name: 'Darbs', desc: '+1 Ls', gain: 1 },
  aid: { name: 'Ziedojums', desc: '+2 Ls', gain: 2, blockBy: ['banker'], who: 'any' },
  coup: { name: 'Izrēķināšanās', desc: 'Maksā 7 Ls — mērķis zaudē ietekmi (nevar apturēt)', cost: 7, target: true },
  tax: { name: 'Procenti', desc: '+3 Ls', gain: 3, claim: 'banker' },
  fee: { name: 'Honorārs', desc: '+2 Ls (nevar bloķēt)', gain: 2, claim: 'lawyer' },
  hit: { name: 'Pasūtījums', desc: 'Maksā 3 Ls — mērķis zaudē ietekmi', cost: 3, target: true, claim: 'hitman', blockBy: ['lawyer'], who: 'target' },
  steal: { name: 'Laupījums', desc: 'Paņem līdz 2 Ls no mērķa', target: true, claim: 'smuggler', blockBy: ['smuggler', 'inspector'], who: 'target' },
  search: { name: 'Kratīšana', desc: 'Apskati mērķa kārti; vari likt to nomainīt', target: true, claim: 'inspector' },
  swap: { name: 'Maskarāde', desc: 'Paņem 2 kārtis no kavas un izvēlies, kuras paturēt', claim: 'impostor' },
};

module.exports = function setupBlefs({ ioServer, HOST_PIN, tour }) {
  const room = createRoom(ioServer, '/blefs', { HOST_PIN, teams: [] });
  const settings = { help: true, react: 15, coins: 2, reward: true };
  const MAX = 12;
  const fresh = () => ({
    id: Date.now() + Math.random(), phase: 'lobby', seats: [], cards: {}, coins: {}, out: [], turn: null, turnNo: 0, deck: [],
    p: null,        // gaidošā darbība: { actor, action, target, claim, stage, blocker, blockRole, passed[], ch }
    reveal: null,   // { pid, role, truth, challenger, kind:'action'|'block' }
    lose: null,     // { pid, reason }
    loseQ: [],
    ex: null,       // Maskarāde: { pid, options:[roles], keep }
    srch: null,     // Kratīšana: { pid, target, idx, role }
    log: [], winner: null, stats: {}, place: [],
  });
  let G = fresh();
  const P = (id) => room.players[id];
  const name = (id) => P(id)?.name || '—';
  const alive = () => G.seats.filter((id) => !G.out.includes(id));
  const liveCards = (id) => (G.cards[id] || []).filter((c) => !c.lost);
  const has = (id, role) => liveCards(id).some((c) => c.role === role);
  const log = (type, d = {}) => G.log.push({ t: Date.now(), type, ...d });
  const st = (id) => (G.stats[id] = G.stats[id] || { name: name(id), bluffs: 0, caught: 0, goodCh: 0, badCh: 0, earned: 0, kills: 0, truth: 0, blocks: 0 });
  // Taimeri ar spēles ID — ja spēle pa to laiku restartēta, vecais taimeris neko nedara
  const later = (ms, fn) => { const id = G.id; setTimeout(() => { if (G.id === id) { fn(); room.broadcast(); } }, ms); };
  const draw = () => G.deck.shift();

  function start() {
    const ids = room.order.filter((id) => P(id).connected);
    if (ids.length < 2) return 'Vajag vismaz 2 spēlētājus.';
    if (ids.length > MAX) return `Pārāk daudz spēlētāju (${ids.length}). Spēlē var piedalīties ne vairāk kā ${MAX} — pārējie lai skatās un pievienojas nākamajā spēlē (izmet liekos vadītāja panelī).`;
    G = fresh();
    const copies = ids.length <= 5 ? 3 : ids.length <= 8 ? 4 : 5; // 9–12 spēlētājiem — 5 katras lomas kārtis
    G.deck = shuffle(Object.keys(ROLES).flatMap((r) => Array(copies).fill(r)));
    G.seats = shuffle([...ids]);
    for (const id of G.seats) { G.cards[id] = [{ role: draw(), lost: false }, { role: draw(), lost: false }]; G.coins[id] = settings.coins; st(id); }
    G.phase = 'turn'; G.turn = G.seats[0]; G.turnNo = 1;
    room.locked = true;
    log('start', { n: ids.length });
    return null;
  }

  function nextTurn() {
    G.p = null; G.reveal = null; G.ex = null; G.srch = null; room.clearTimer();
    if (checkWin()) return;
    const n = G.seats.length; let i = G.seats.indexOf(G.turn);
    for (let k = 0; k < n; k++) { i = (i + 1) % n; if (!G.out.includes(G.seats[i])) break; }
    G.turn = G.seats[i]; G.turnNo++;
    G.phase = 'turn';
  }
  function checkWin() {
    const a = alive();
    if (a.length > 1) return false;
    G.winner = a[0] || null; G.phase = 'end'; room.locked = false; room.clearTimer();
    if (G.winner) G.place.unshift(G.winner);
    log('win', { id: G.winner }); room.fx('win', { id: G.winner });
    return true;
  }

  // ---------- Ietekmes zaudēšana (rindā; pēc tam turpina ar "then") ----------
  function loseInfluence(pid, reason, then) {
    G.loseQ.push({ pid, reason, then });
    if (!G.lose) nextLose();
  }
  function nextLose() {
    const q = G.loseQ.shift();
    if (!q) { G.lose = null; return; }
    const lv = liveCards(q.pid);
    if (!lv.length) { q.then && q.then(); return nextLose(); }
    G.lose = { pid: q.pid, reason: q.reason, then: q.then, prev: G.phase };
    G.phase = 'lose';
    if (lv.length === 1) return later(1200, () => { if (G.lose && G.lose.pid === q.pid) doLose(G.cards[q.pid].indexOf(lv[0])); });
    room.startTimer(25, () => { if (G.lose && G.lose.pid === q.pid) doLose(G.cards[q.pid].findIndex((c) => !c.lost)); });
  }
  function doLose(idx) {
    const L = G.lose; if (!L) return;
    const c = G.cards[L.pid][idx];
    if (!c || c.lost) return;
    room.clearTimer();
    c.lost = true;
    log('lose', { id: L.pid, role: c.role, reason: L.reason });
    room.fx('lose', { id: L.pid, role: c.role });
    if (!liveCards(L.pid).length) { G.out.push(L.pid); G.place.unshift(L.pid); log('out', { id: L.pid }); room.fx('out', { id: L.pid }); if (G.coins[L.pid]) G.coins[L.pid] = 0; }
    G.lose = null;
    if (alive().length <= 1) { G.loseQ = []; return checkWin(); }
    const then = L.then;
    if (G.loseQ.length) { if (then) G.loseQ.push({ pid: null, reason: '', then }); return nextLose(); }
    then && then();
  }

  // ---------- Darbības ----------
  function declare(actor, action, target) {
    const A = ACTIONS[action];
    if (!A || G.phase !== 'turn' || G.turn !== actor) return 'Tagad nav tavs gājiens';
    if (G.coins[actor] >= 10 && action !== 'coup') return 'Ar 10+ latiem obligāti jāveic Izrēķināšanās';
    if (A.cost && G.coins[actor] < A.cost) return `Nepietiek naudas — vajag ${A.cost} Ls`;
    if (A.target && (!G.seats.includes(target) || target === actor || G.out.includes(target))) return 'Izvēlies mērķi';
    if (action === 'steal' && !G.coins[target]) return 'Mērķim nav naudas';
    if (A.cost) G.coins[actor] -= A.cost;
    G.p = { actor, action, target: A.target ? target : null, claim: A.claim || null, stage: 'action', passed: [], blocker: null, blockRole: null, paid: A.cost || 0 };
    log('act', { id: actor, action, target: G.p.target, claim: A.claim || null });
    room.fx('act', { id: actor, action, target: G.p.target });
    if (action === 'income') return resolve();
    if (action === 'coup') { G.phase = 'resolving'; room.fx('coup', { id: actor, target }); return later(1600, () => loseInfluence(target, 'coup', () => { st(actor).kills++; nextTurn(); })); }
    if (!A.claim && !A.blockBy) return resolve();
    openReact();
    return null;
  }
  // Kurš šobrīd var reaģēt
  function responders() {
    const p = G.p; if (!p) return [];
    const A = ACTIONS[p.action];
    if (p.stage === 'action') return alive().filter((id) => id !== p.actor && (p.claim || canBlock(id)));
    if (p.stage === 'block') return alive().filter((id) => id !== p.blocker);
    return [];
  }
  function canBlock(id) {
    const p = G.p, A = ACTIONS[p.action];
    if (!A.blockBy || p.stage !== 'action' || p.noBlock) return false;
    return A.who === 'any' ? id !== p.actor : id === p.target;
  }
  function openReact() {
    G.phase = 'react'; G.p.passed = [];
    if (!responders().length) return afterNoResponse();
    room.startTimer(settings.react, () => { if (G.phase === 'react') afterNoResponse(); });
  }
  function afterNoResponse() {
    room.clearTimer(); G.phase = 'resolving';
    const p = G.p;
    if (p.stage === 'block') { // bloks netika apšaubīts → darbība apturēta
      log('blocked', { id: p.blocker, role: p.blockRole, actor: p.actor });
      bluffCheck(p.blocker, p.blockRole);
      st(p.blocker).blocks++;
      room.fx('blocked', { id: p.blocker, role: p.blockRole });
      return later(1500, nextTurn);
    }
    if (p.claim) bluffCheck(p.actor, p.claim);
    resolve();
  }
  // Neapšaubīts apgalvojums: ja tiešām nebija lomas — veiksmīgs blefs
  function bluffCheck(id, role) { if (has(id, role)) st(id).truth++; else st(id).bluffs++; }

  function resolve() {
    const p = G.p, A = ACTIONS[p.action], a = p.actor;
    room.clearTimer(); G.phase = 'resolving';
    if (A.gain) { G.coins[a] += A.gain; st(a).earned += A.gain; log('gain', { id: a, n: A.gain, action: p.action }); room.fx('coins', { id: a, n: A.gain }); return later(1300, nextTurn); }
    if (p.action === 'steal') {
      const n = Math.min(2, G.coins[p.target]);
      G.coins[p.target] -= n; G.coins[a] += n; st(a).earned += n;
      log('stole', { id: a, target: p.target, n }); room.fx('coins', { id: a, n, from: p.target });
      return later(1300, nextTurn);
    }
    if (p.action === 'hit') {
      if (G.out.includes(p.target)) return nextTurn();
      room.fx('hit', { id: a, target: p.target });
      return later(1400, () => loseInfluence(p.target, 'hit', () => { st(a).kills++; nextTurn(); }));
    }
    if (p.action === 'search') {
      const lv = liveCards(p.target); if (!lv.length) return nextTurn();
      const c = lv[Math.floor(Math.random() * lv.length)];
      G.srch = { pid: a, target: p.target, idx: G.cards[p.target].indexOf(c), role: c.role };
      G.phase = 'search';
      room.startTimer(30, () => { if (G.phase === 'search') { log('search', { id: a, target: p.target, forced: false }); nextTurn(); } });
      return;
    }
    if (p.action === 'swap') {
      const opts = liveCards(a).map((c) => c.role).concat([draw(), draw()].filter(Boolean));
      G.ex = { pid: a, options: opts, keep: liveCards(a).length };
      G.phase = 'exchange';
      room.startTimer(40, () => { if (G.phase === 'exchange') finishSwap(opts.slice(0, G.ex.keep).map((_, i) => i)); });
      return;
    }
    nextTurn();
  }
  function finishSwap(idxs) {
    const E = G.ex; if (!E) return;
    const set = [...new Set(idxs)].filter((i) => i >= 0 && i < E.options.length);
    if (set.length !== E.keep) return E.keep === 1 ? 'Izvēlies 1 kārti' : `Izvēlies ${E.keep} kārtis`;
    room.clearTimer();
    const keep = set.map((i) => E.options[i]);
    const back = E.options.filter((_, i) => !set.includes(i));
    let k = 0; for (const c of G.cards[E.pid]) if (!c.lost) c.role = keep[k++];
    G.deck = shuffle(G.deck.concat(back));
    log('swap', { id: E.pid }); room.fx('swap', { id: E.pid });
    G.ex = null; G.phase = 'resolving';
    later(900, nextTurn);
    return null;
  }

  // ---------- Apšaubīšana ----------
  function challenge(challenger) {
    const p = G.p; if (!p || G.phase !== 'react') return;
    const block = p.stage === 'block';
    const claimant = block ? p.blocker : p.actor, role = block ? p.blockRole : p.claim;
    if (!role || challenger === claimant || !responders().includes(challenger)) return;
    room.clearTimer();
    G.phase = 'challenge';
    const truth = has(claimant, role);
    G.reveal = { pid: claimant, role, truth, challenger, kind: block ? 'block' : 'action' };
    log('challenge', { id: challenger, target: claimant, role, truth });
    room.fx('challenge', { id: challenger, target: claimant, role });
    later(2600, () => {
      G.reveal.shown = true;
      room.fx('reveal', { pid: claimant, role, truth });
      if (truth) {
        st(claimant).truth++; st(challenger).badCh++;
        // Patiesība: kārti parāda, ieliek kavā un paņem jaunu; apšaubītājs zaudē ietekmi
        const c = liveCards(claimant).find((x) => x.role === role);
        G.deck.push(c.role); G.deck = shuffle(G.deck); c.role = draw();
        later(2400, () => loseInfluence(challenger, 'challenge', () => {
          G.reveal = null;
          if (block) { log('blocked', { id: p.blocker, role: p.blockRole, actor: p.actor }); st(p.blocker).blocks++; return later(600, nextTurn); }
          // Darbība patiesa → vēl var bloķēt (ja mērķis dzīvs), citādi izpildās
          const A = ACTIONS[p.action];
          if (A.blockBy && !G.out.includes(p.actor) && (A.who === 'any' || !G.out.includes(p.target))) { p.claim = null; p.noBlock = false; p.afterCh = true; return openReact(); }
          resolve();
        }));
      } else {
        st(claimant).caught++; st(challenger).goodCh++;
        if (settings.reward) { G.coins[challenger]++; room.fx('coins', { id: challenger, n: 1 }); }
        later(2400, () => loseInfluence(claimant, 'caught', () => {
          G.reveal = null;
          if (block) { G.p.blocker = null; return resolveIfAlive(); } // bloks bija meli → darbība izpildās
          if (p.paid && p.action === 'hit') { G.coins[p.actor] += p.paid; } // Algotņa nauda atgriežas
          nextTurn();
        }));
      }
    });
  }
  function resolveIfAlive() { if (G.out.includes(G.p.actor)) return nextTurn(); resolve(); }

  function block(blocker, role) {
    const p = G.p; if (!p || G.phase !== 'react' || p.stage !== 'action') return;
    const A = ACTIONS[p.action];
    if (!A.blockBy || !A.blockBy.includes(role) || !canBlock(blocker)) return;
    room.clearTimer();
    if (p.claim && !p.afterCh) bluffCheck(p.actor, p.claim); // darbības apgalvojums netika apšaubīts
    p.stage = 'block'; p.blocker = blocker; p.blockRole = role; G.phase = 'resolving';
    log('block', { id: blocker, role, actor: p.actor });
    room.fx('block', { id: blocker, role });
    later(800, openReact);
  }

  // ---------- Beigas ----------
  const AWARD_DEFS = [
    { icon: '🎭', title: 'Lielākais blefotājs', get: (s) => s.bluffs, fmt: (v) => v + pl(v, ' neatklāts blefs', ' neatklāti blefi') },
    { icon: '🔎', title: 'Melu detektors', get: (s) => s.goodCh, fmt: (v) => v + pl(v, ' atmaskots melis', ' atmaskoti meļi') },
    { icon: '🙈', title: 'Pārāk aizdomīgs', get: (s) => s.badCh, fmt: (v) => v + pl(v, ' kļūdains apšaubījums', ' kļūdaini apšaubījumi') },
    { icon: '💰', title: 'Turīgākais', get: (s) => s.earned, min: 5, fmt: (v) => '+' + v + pl(v, ' Ls nopelnīts', ' Ls nopelnīti') },
    { icon: '🗡️', title: 'Bīstamākais', get: (s) => s.kills, fmt: (v) => v + pl(v, ' likvidēta ietekme', ' likvidētas ietekmes') },
    { icon: '🛡️', title: 'Mūris', get: (s) => s.blocks, min: 2, fmt: (v) => v + pl(v, ' bloķēta darbība', ' bloķētas darbības') },
    { icon: '⚖️', title: 'Pieķerts', get: (s) => s.caught, min: 2, fmt: (v) => v + '× pieķerts melos' },
  ];
  // Latviešu skaitlis: 1, 21, 31… — vienskaitlis (bet ne 11)
  function pl(n, one, many) { return n % 10 === 1 && n % 100 !== 11 ? one : many; }
  const awards = () => buildAwards(G.stats, AWARD_DEFS, { max: 6 });
  function tourInfo() {
    if (!tour || G.phase !== 'end' || !G.winner) return null;
    if (!G.tourKey) G.tourKey = G.id;
    const groups = G.place.map((id, i) => ({ names: [name(id)], place: i + 1 }));
    return tour.report('blefs', G.tourKey, { groups, awards: awards() });
  }

  // ---------- Stāvoklis ----------
  room.snapshot = (forHost) => {
    const ended = G.phase === 'end', p = G.p;
    return {
      phase: G.phase, settings, max: MAX, roles: ROLES, actions: ACTIONS,
      players: room.order.map((id) => ({ id, name: P(id).name, connected: P(id).connected })),
      seats: G.seats.map((id) => ({
        id, name: name(id), connected: !!P(id)?.connected, coins: G.coins[id], out: G.out.includes(id),
        cards: (G.cards[id] || []).map((c) => (c.lost || ended ? { role: c.role, lost: c.lost } : { lost: false })),
      })),
      turn: G.turn, turnNo: G.turnNo, deckCount: G.deck.length,
      p: p && { actor: p.actor, action: p.action, target: p.target, claim: p.claim, stage: p.stage, blocker: p.blocker, blockRole: p.blockRole, passed: p.passed, responders: G.phase === 'react' ? responders() : [] },
      reveal: G.reveal && (G.reveal.shown ? G.reveal : { ...G.reveal, truth: undefined }),
      lose: G.lose && { pid: G.lose.pid, reason: G.lose.reason },
      ex: G.ex && { pid: G.ex.pid }, srch: G.srch && { pid: G.srch.pid, target: G.srch.target },
      log: G.log.slice(-40), winner: G.winner,
      place: ended ? G.place : undefined,
      awards: ended ? awards() : undefined, tour: ended ? tourInfo() : undefined,
      timer: room.timer(), notice: forHost ? G.notice : undefined,
      grim: forHost && settings.revealHost ? Object.fromEntries(G.seats.map((id) => [id, liveCards(id).map((c) => c.role)])) : undefined,
    };
  };
  room.private = (pid) => {
    if (!G.cards[pid]) return { inGame: false };
    const out = { inGame: true, cards: G.cards[pid].map((c) => ({ role: c.role, lost: c.lost })) };
    if (G.ex && G.ex.pid === pid) out.ex = { options: G.ex.options, keep: G.ex.keep };
    if (G.srch && G.srch.pid === pid) out.srch = { target: G.srch.target, role: G.srch.role };
    if (G.phase === 'react' && G.p) {
      const r = responders();
      out.canReact = r.includes(pid) && !G.p.passed.includes(pid);
      out.canChallenge = out.canReact && !!(G.p.stage === 'block' ? G.p.blockRole : G.p.claim);
      out.blockWith = out.canReact && G.p.stage === 'action' && canBlock(pid) ? ACTIONS[G.p.action].blockBy : [];
    }
    return out;
  };

  room.onConnection = (socket, { hostOn }) => {
    const me = () => socket.data.playerId;
    const act = (ev, fn) => socket.on(ev, (d, cb = () => {}) => { const r = fn(d); if (typeof cb === 'function') cb(r ? { error: r } : {}); room.broadcast(); });
    act('bf:act', ({ action, target } = {}) => declare(me(), action, target));
    // Bez vadītāja: jebkurš pievienojies spēlētājs var sākt (vai sākt no jauna pēc beigām)
    act('bf:start', () => { if (!me() || !P(me())) return; if (G.phase !== 'lobby' && G.phase !== 'end') return 'Spēle jau notiek'; const e = start(); G.notice = e; return e; });
    act('bf:pass', () => {
      if (G.phase !== 'react' || !G.p || !responders().includes(me()) || G.p.passed.includes(me())) return;
      G.p.passed.push(me());
      if (responders().every((id) => G.p.passed.includes(id))) afterNoResponse();
    });
    act('bf:challenge', () => challenge(me()));
    act('bf:block', (role) => block(me(), role));
    act('bf:lose', (idx) => { if (G.phase === 'lose' && G.lose && G.lose.pid === me()) doLose(+idx); });
    act('bf:swap', (idxs) => { if (G.phase === 'exchange' && G.ex && G.ex.pid === me() && Array.isArray(idxs)) return finishSwap(idxs.map(Number)); });
    act('bf:search', (force) => {
      if (G.phase !== 'search' || !G.srch || G.srch.pid !== me()) return;
      const S = G.srch, c = G.cards[S.target][S.idx];
      if (force && c && !c.lost) { G.deck.push(c.role); G.deck = shuffle(G.deck); c.role = draw(); }
      log('search', { id: me(), target: S.target, forced: !!force });
      room.fx('search', { id: me(), target: S.target, forced: !!force });
      G.srch = null; room.clearTimer(); G.phase = 'resolving';
      later(800, nextTurn);
    });

    hostOn('host:settings', (s = {}) => {
      for (const k of ['help', 'reward', 'revealHost']) if (s[k] !== undefined) settings[k] = !!s[k];
      if (s.react !== undefined) settings.react = Math.max(5, Math.min(60, Math.round(+s.react) || 15));
      if (s.coins !== undefined) settings.coins = Math.max(0, Math.min(6, Math.round(+s.coins) || 0));
    });
    hostOn('host:start', () => { if (G.phase === 'lobby' || G.phase === 'end') G.notice = start(); });
    hostOn('host:skip', () => { // ja spēlētājs nav pie telefona — gājiens pāriet tālāk (vai nejauša izvēle zaudējumam)
      if (G.phase === 'turn') { log('skip', { id: G.turn }); nextTurn(); }
      else if (G.phase === 'react') afterNoResponse();
      else if (G.phase === 'lose' && G.lose) doLose(G.cards[G.lose.pid].findIndex((c) => !c.lost));
      else if (G.phase === 'exchange' && G.ex) finishSwap(G.ex.options.slice(0, G.ex.keep).map((_, i) => i));
      else if (G.phase === 'search') { G.srch = null; nextTurn(); }
    });
    hostOn('host:end', () => {
      if (G.phase === 'lobby' || G.phase === 'end') return;
      // Priekšlaicīgas beigas: dzīvos sakārto pēc ietekmes un naudas, lai ir vietas un apbalvojumi
      const live = alive().sort((a, b) => liveCards(b).length - liveCards(a).length || G.coins[b] - G.coins[a]);
      G.place = [...live, ...G.place]; G.winner = null; G.p = null; G.lose = null; G.loseQ = []; G.ex = null; G.srch = null; G.reveal = null;
      G.phase = 'end'; G.id = Date.now() + Math.random(); room.clearTimer(); room.locked = false; log('stop');
    });
    hostOn('host:reset', () => { room.clearTimer(); G = fresh(); room.locked = false; });
  };
  // Ja gājiena spēlētājs atvienojies (telefons aizmidzis) — pēc 25 s gājiens pāriet tālāk pats
  setInterval(() => {
    if (G.phase !== 'turn' || !G.turn) return;
    const off = !P(G.turn)?.connected, t = room.timer();
    if (off && !t) {
      const turnNo = G.turnNo;
      room.startTimer(25, () => { if (G.phase === 'turn' && G.turnNo === turnNo && !P(G.turn)?.connected) { log('skip', { id: G.turn, auto: true }); nextTurn(); } });
      room.broadcast();
    } else if (!off && t) { room.clearTimer(); room.broadcast(); }
  }, 1500);
  room.status = () => ({ players: Object.values(room.players).filter((p) => p.connected).length, phase: G.phase });
  return room;
};
