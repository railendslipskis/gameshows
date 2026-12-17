// 🕵️ Kurmis — slēpto lomu spēle (5–10 spēlētāji).
// Mehānika iedvesmota no „Secret Hitler” (Mike Boxleiter, Tommy Maranges, Mac Schubert; CC BY-NC-SA 4.0),
// bet ar citu tēmu: spiegu aģentūra, kurā darbojas slepens Tīkls un tā vadonis — Kurmis.
const { createRoom, shuffle } = require('./party');

const ROLES = { // [aģenti, tīkls bez kurmja]
  5: [3, 1], 6: [4, 1], 7: [4, 2], 8: [5, 2], 9: [5, 3], 10: [6, 3],
};
// Spējas uz Noplūžu skalas (indekss = noplūde nr. - 1)
function powerTrack(n) {
  if (n <= 6) return [null, null, 'peek', 'arrest', 'arrest', null];
  if (n <= 8) return [null, 'investigate', 'special', 'arrest', 'arrest', null];
  return ['investigate', 'investigate', 'special', 'arrest', 'arrest', null];
}
// Slepenie uzdevumi (papildopcija): katrs saņem vienu personīgu izaicinājumu; izpildi pārbauda pēc žurnāla
const MISSIONS = {
  dep2: { text: 'Esi Vietnieks apstiprinātā valdībā vismaz 2 reizes.', check: (L, id) => L.filter((e) => e.type === 'vote' && e.passed && e.dep === id).length >= 2 },
  dir2: { text: 'Kā Direktors panāc, ka tava valdība tiek apstiprināta 2 reizes.', check: (L, id) => L.filter((e) => e.type === 'vote' && e.passed && e.dir === id).length >= 2 },
  no3: { text: 'Nobalso „Pret” vismaz 3 reizes.', check: (L, id) => L.filter((e) => e.type === 'vote' && e.votes[id] === false).length >= 3 },
  yesAll: { text: 'Ne reizi nenobalso „Pret” (jāpiedalās vismaz 4 balsojumos).', check: (L, id) => { const v = L.filter((e) => e.type === 'vote' && e.votes[id] !== undefined); return v.length >= 4 && v.every((e) => e.votes[id]); } },
  enactP: { text: 'Esi valdībā (Direktors vai Vietnieks), kas pieņem Protokolu.', check: (L, id) => L.some((e) => e.type === 'enact' && e.card === 'P' && (e.dir === id || e.dep === id)) },
  enactN: { text: 'Esi valdībā (Direktors vai Vietnieks), kas pieņem Noplūdi.', check: (L, id) => L.some((e) => e.type === 'enact' && e.card === 'N' && (e.dir === id || e.dep === id)) },
  sameDep: { text: 'Kā Direktors izvēlies vienu un to pašu Vietnieku divas reizes.', check: (L, id) => { const c = {}; for (const e of L) if (e.type === 'nominate' && e.dir === id) c[e.dep] = (c[e.dep] || 0) + 1; return Object.values(c).some((n) => n >= 2); } },
  rebel: { text: 'Nobalso pretēji vairākumam vismaz 2 reizes.', check: (L, id) => L.filter((e) => e.type === 'vote' && e.votes[id] !== undefined && e.votes[id] !== e.passed).length >= 2 },
  power: { text: 'Izmanto kādu Direktora pilnvaru.', check: (L, id) => L.some((e) => e.type === 'power' && e.dir === id) },
  claim: { text: 'Paziņo žurnālā, kādas kārtis saņēmi, vismaz 2 reizes.', check: (L, id) => L.filter((e) => e.type === 'claim' && e.id === id).length >= 2 },
};
const POWERS = {
  investigate: { name: 'Drošības pārbaude', desc: 'Direktors slepeni uzzina viena spēlētāja piederību (Aģentūra vai Tīkls).' },
  special: { name: 'Ārkārtas iecelšana', desc: 'Direktors izvēlas, kurš būs nākamais Direktora kandidāts.' },
  peek: { name: 'Pārtverti dati', desc: 'Direktors slepeni apskata 3 augšējās kārtis kavā.' },
  arrest: { name: 'Arests', desc: 'Direktors arestē vienu spēlētāju. Ja tas ir Kurmis — Aģenti uzvar.' },
};

module.exports = function setupKurmis({ ioServer, HOST_PIN, tour }) {
  const room = createRoom(ioServer, '/kurmis', { HOST_PIN, teams: [] });
  const settings = { help: true, log: true, discuss: 0, suspicion: true,
    double: false, missions: false, quick: false, lastWords: false }; // papildopcijas
  const fresh = () => ({
    phase: 'lobby', seats: [], roles: {}, alive: {}, ready: {},
    rot: -1, director: null, deputy: null, lastDir: null, lastDep: null,
    votes: {}, lastVotes: null, tracker: 0, deck: [], discard: [], P: 0, N: 0, track: [],
    hand: [], hand2: [], special: null, veto: null, vetoDenied: false, power: null, investigated: [], peek: null, inv: null,
    lastEnacted: null, chaos: false, log: [], winner: null, reason: '', round: 0, claims: {}, truth: [], sus: {},
    need: { P: 5, N: 6, mole: 3, veto: 5 }, missions: {}, lw: null, opts: {},
  });
  let G = fresh();
  const P = (id) => room.players[id];
  const name = (id) => P(id)?.name || '—';
  const alive = () => G.seats.filter((id) => G.alive[id]);
  const team = (id) => (G.roles[id] === 'agent' ? 'agent' : 'network');
  const log = (type, data) => { G.log.push({ t: Date.now(), type, round: G.round, ...data }); };

  function newDeck() { G.deck = shuffle([...Array(6).fill('P'), ...Array(11).fill('N')]); G.discard = []; }
  function ensureDeck() { if (G.deck.length < 3) { G.deck = shuffle([...G.deck, ...G.discard]); G.discard = []; room.fx('reshuffle'); } }

  function start() {
    const ids = room.order.filter((id) => P(id).connected);
    const cfg = ROLES[ids.length];
    if (!cfg) return 'Vajag 5–10 spēlētājus (šobrīd ' + ids.length + ').';
    G = fresh();
    G.seats = shuffle([...ids]); // sēdvietu secība = Direktora rotācija
    const roles = shuffle([...Array(cfg[0]).fill('agent'), ...Array(cfg[1]).fill('network'), 'mole']);
    // Dubultaģents: viens Tīkla aģents, kurš Drošības pārbaudē izskatās pēc Aģenta
    if (settings.double) roles[roles.indexOf('network')] = 'double';
    G.seats.forEach((id, i) => { G.roles[id] = roles[i]; G.alive[id] = true; });
    G.opts = { double: settings.double, missions: settings.missions, quick: settings.quick, lastWords: settings.lastWords };
    // Ātrā spēle: 4 Protokoli / 5 Noplūdes, Kurmja draudi jau pēc 2 Noplūdēm
    G.need = settings.quick ? { P: 4, N: 5, mole: 2, veto: 4 } : { P: 5, N: 6, mole: 3, veto: 5 };
    G.track = settings.quick ? powerTrack(ids.length).slice(1) : powerTrack(ids.length);
    if (settings.missions) {
      let pool = [];
      for (const id of G.seats) { if (!pool.length) pool = shuffle(Object.keys(MISSIONS)); G.missions[id] = pool.pop(); }
    }
    newDeck();
    G.rot = Math.floor(Math.random() * G.seats.length) - 1;
    G.phase = 'roles';
    room.locked = true;
    return null;
  }
  function nextDirector() {
    const n = G.seats.length;
    for (let k = 1; k <= n; k++) { const i = (G.rot + k) % n; if (G.alive[G.seats[i]]) { G.rot = i; return G.seats[i]; } }
    return null;
  }
  const discuss = () => { if (settings.discuss > 0) room.startTimer(settings.discuss, () => room.fx('timeup')); else room.clearTimer(); };
  const curTruth = () => G.truth[G.truth.length - 1];
  function beginElection(director) {
    discuss();
    G.round++;
    G.director = director; G.deputy = null; G.votes = {}; G.veto = null; G.vetoDenied = false; G.claims = {};
    G.phase = 'nominate';
  }
  function eligible(id) {
    if (!G.alive[id] || id === G.director) return false;
    if (id === G.lastDep) return false;
    if (id === G.lastDir && alive().length > 5) return false;
    return true;
  }
  function enact(card, byChaos) {
    G.chaos = !!byChaos;
    G.lastEnacted = card;
    if (card === 'P') G.P++; else G.N++;
    G.tracker = 0;
    log('enact', { card, chaos: !!byChaos, dir: byChaos ? null : G.director, dep: byChaos ? null : G.deputy });
    room.fx('enact', { card, chaos: !!byChaos });
    if (G.P >= G.need.P) return win('agent', `${G.need.P} Protokoli pieņemti — Aģentūra ir drošībā.`);
    if (G.N >= G.need.N) return win('network', `${G.need.N} Noplūdes — Tīkls pārņēmis Aģentūru.`);
    ensureDeck();
    const pw = card === 'N' && !byChaos ? G.track[G.N - 1] : null;
    if (pw) { G.power = pw; G.phase = 'power'; G.peek = pw === 'peek' ? G.deck.slice(0, 3) : null; G.inv = null; return; }
    G.phase = 'enacted';
    discuss();
  }
  function afterRound() { // pāriet uz nākamo Direktoru
    G.power = null; G.peek = null; G.inv = null; G.lw = null;
    if (G.special) { const s = G.special; G.special = null; return beginElection(s); }
    beginElection(nextDirector());
  }
  function failElection(reason) {
    G.tracker++;
    log('fail', { reason, dir: G.director, dep: G.deputy, tracker: G.tracker });
    if (G.tracker >= 3) {
      ensureDeck();
      const card = G.deck.shift();
      G.lastDir = null; G.lastDep = null; // termiņa ierobežojumi aizmirsti
      room.fx('chaos');
      enact(card, true);
      if (G.phase === 'end') return;
      G.phase = 'enacted';
      return;
    }
    G.phase = 'failed';
    discuss();
  }
  // Vairākums no nodotajām balsīm (parasti balso visi; ja vadītājs noslēdz balsojumu, neatbildējušie atturas).
  // Neizšķirts = valdība noraidīta.
  const votePassed = () => { const v = alive().filter((id) => G.votes[id] !== undefined); return v.filter((id) => G.votes[id]).length > v.length / 2; };
  function tallyVotes() {
    G.lastVotes = { ...G.votes, dir: G.director, dep: G.deputy, passed: votePassed() };
    log('vote', { dir: G.director, dep: G.deputy, votes: { ...G.votes }, passed: G.lastVotes.passed });
    if (!G.lastVotes.passed) { room.fx('voteFail'); return failElection('vote'); }
    room.fx('votePass');
    G.lastDir = G.director; G.lastDep = G.deputy;
    if (G.N >= G.need.mole && G.roles[G.deputy] === 'mole') return win('network', `Kurmis (${name(G.deputy)}) iecelts par Vietnieku pēc ${G.need.mole} Noplūdēm.`);
    if (G.N >= G.need.mole) log('notmole', { id: G.deputy, n: G.need.mole });
    ensureDeck();
    G.hand = G.deck.splice(0, 3);
    G.truth.push({ round: G.round, dir: G.director, dep: G.deputy, dirHand: [...G.hand], depHand: null, enacted: null, veto: false });
    G.phase = 'legislate1';
  }
  function closeVote() {
    G.phase = 'voted'; room.fx('reveal');
    const r = G.round;
    setTimeout(() => { if (G.phase === 'voted' && G.round === r) { tallyVotes(); room.broadcast(); } }, 4200);
  }
  function win(t, reason) { room.clearTimer(); G.winner = t; G.reason = reason; G.phase = 'end'; room.locked = false; log('end', { winner: t, reason }); room.fx('end', { winner: t }); }

  // ---------- Beigu apbalvojumi (no patiesās vēstures) ----------
  function awards() {
    const cnt = {}, add = (k, id, n = 1) => { if (!id) return; (cnt[k] = cnt[k] || {})[id] = (cnt[k][id] || 0) + n; };
    const nN = (h) => (h || []).filter((c) => c === 'N').length;
    for (const e of G.log) {
      if (e.type === 'claim') {
        const t = G.truth.find((x) => x.round === e.round);
        if (t) { const real = e.role === 'dir' ? nN(t.dirHand) : nN(t.depHand); if (real !== e.n) add('liar', e.id); }
      }
      if (e.type === 'vote') for (const [id, v] of Object.entries(e.votes)) {
        if (!v) add('skeptic', id);
        else if (e.passed) { const t = G.truth.find((x) => x.round === e.round); if (t && t.enacted === 'N') add('naive', id); }
      }
      if (e.type === 'power' && e.power === 'investigate' && team(e.target) === 'network') add('detective', e.dir);
      if (e.type === 'power' && e.power === 'arrest' && team(e.target) === 'network') add('sheriff', e.dir);
    }
    for (const t of G.truth) { if (t.enacted === 'N') { add('leaker', t.dir); add('leaker', t.dep); } if (t.enacted === 'P') { add('guard', t.dir); add('guard', t.dep); } }
    // [atslēga, nosaukums, ikona, vienskaitlis, daudzskaitlis] — 1/21/31… vienskaitlī, pārējie daudzskaitlī
    const DEF = [
      ['liar', 'Lielākais melis', 'veto', 'nepatiess apgalvojums par kārtīm', 'nepatiesi apgalvojumi par kārtīm'],
      ['leaker', 'Noplūžu kalējs', 'leak', 'valdībā, kas pieņēma Noplūdi', 'valdībās, kas pieņēma Noplūdi'],
      ['guard', 'Protokolu sargs', 'protocol', 'valdībā, kas pieņēma Protokolu', 'valdībās, kas pieņēma Protokolu'],
      ['naive', 'Lētticīgais', 'yes', 'reizi uzticējās valdībai, kas nopludināja', 'reizes uzticējās valdībai, kas nopludināja'],
      ['skeptic', 'Skeptiķis', 'no', 'balss „Pret”', 'balsis „Pret”'],
      ['detective', 'Detektīvs', 'magnifier', 'pārbaudē atklāja Tīklu', 'pārbaudēs atklāja Tīklu'],
      ['sheriff', 'Šerifs', 'cuffs', 'reizi arestēja Tīkla cilvēku', 'reizes arestēja Tīkla cilvēku'],
    ];
    const one = (n) => n % 10 === 1 && n % 100 !== 11;
    const list = DEF.map(([k, title, icon, u1, u2]) => {
      const c = cnt[k]; if (!c) return null;
      const best = Math.max(...Object.values(c)); const ids = Object.keys(c).filter((id) => c[id] === best);
      if (ids.length > 3) return null; // ja „uzvar” puse spēlētāju, apbalvojums neko neizsaka
      return { k, title, icon, unit: one(best) ? u1 : u2, n: best, ids };
    }).filter(Boolean);
    return list;
  }

  // Turnīra punkti: uzvarētāju puse — 1. vieta, zaudētāji skaitās kā 4. vieta; apbalvojumi dod bonusu
  function tourInfo() {
    if (!tour || !G.winner || !G.seats.length) return null;
    if (!G.tourKey) G.tourKey = Date.now();
    const win = G.seats.filter((id) => team(id) === G.winner), lose = G.seats.filter((id) => team(id) !== G.winner);
    const side = (t) => (t === 'agent' ? 'Aģentūra' : 'Tīkls');
    const groups = [{ names: win.map(name), place: 1, label: side(G.winner) }, { names: lose.map(name), place: 2, as: 4, label: side(G.winner === 'agent' ? 'network' : 'agent') }];
    // Izpildīts slepenais uzdevums turnīrā skaitās kā apbalvojums (bonusa punkti)
    const EMO = { veto: '🤥', leak: '💧', protocol: '🛡️', yes: '🙈', no: '🙅', magnifier: '🔍', cuffs: '🚔' };
    const aw = awards().map((a) => ({ icon: EMO[a.icon] || '🏅', title: a.title, value: `${a.n} ${a.unit}`, names: a.ids.map(name) })).concat(missionList().filter((m) => m.done).map((m) => ({ icon: '🎯', title: 'Slepenais uzdevums izpildīts', names: [name(m.id)] })));
    return tour.report('kurmis', G.tourKey, { groups, awards: aw, headline: G.reason });
  }

  const missionList = () => G.seats.filter((id) => G.missions[id]).map((id) => ({ id, text: MISSIONS[G.missions[id]].text, done: !!MISSIONS[G.missions[id]].check(G.log, id) }));

  // ---------- Stāvoklis ----------
  room.snapshot = (forHost) => {
    const pub = room.order.map((id) => ({ id, name: P(id).name, connected: P(id).connected }));
    const ended = G.phase === 'end';
    return {
      phase: G.phase, settings, powers: POWERS,
      players: pub,
      seats: G.seats.map((id) => ({
        id, name: name(id), alive: !!G.alive[id], connected: !!P(id)?.connected, ready: !!G.ready[id],
        voted: G.phase === 'vote' ? G.votes[id] !== undefined : undefined,
        role: ended || (forHost && settings.revealHost) ? G.roles[id] : undefined,
        sus: settings.suspicion || ended ? G.seats.filter((o) => G.alive[o] && (G.sus[o] || []).includes(id)).length : 0,
        termLimited: G.phase === 'nominate' && G.seats.includes(id) && G.alive[id] && id !== G.director && !eligible(id),
      })),
      director: G.director, deputy: G.deputy,
      lastDir: G.lastDir, lastDep: G.lastDep,
      lastVotes: G.phase === 'voted' ? { ...G.votes, dir: G.director, dep: G.deputy, passed: votePassed() } : ['legislate1', 'legislate2', 'veto', 'enacted', 'power', 'failed', 'end'].includes(G.phase) ? G.lastVotes : null,
      tracker: G.tracker, P: G.P, N: G.N, track: G.track, deckCount: G.deck.length, discardCount: G.discard.length,
      vetoUnlocked: G.N >= G.need.veto, veto: G.veto, vetoDenied: G.vetoDenied,
      power: G.power, investigated: G.investigated,
      lastEnacted: G.lastEnacted, chaos: G.chaos, round: G.round,
      roleCounts: G.seats.length ? { agents: ROLES[G.seats.length][0], network: ROLES[G.seats.length][1] } : null,
      log: settings.log || ended || forHost ? G.log : [],
      claims: G.claims,
      winner: G.winner, reason: G.reason,
      timer: room.timer(),
      truth: ended ? G.truth : undefined, awards: ended ? awards() : undefined, tour: ended ? tourInfo() : undefined,
      notice: forHost ? G.notice : undefined,
      need: G.need, opts: G.opts, lw: G.lw,
      missions: ended ? missionList() : undefined,
    };
  };
  room.private = (pid) => {
    const role = G.roles[pid];
    if (!role) return { inGame: false };
    const out = { inGame: true, role, team: team(pid), alive: !!G.alive[pid], ready: !!G.ready[pid] };
    // Kurš ko zina: Tīkls (arī Dubultaģents) zina visus savējos un Kurmi; Kurmis zina savējos tikai 5–6 spēlētāju spēlē
    if (role === 'network' || role === 'double' || (role === 'mole' && G.seats.length <= 6)) {
      out.allies = G.seats.filter((id) => id !== pid && G.roles[id] !== 'agent').map((id) => ({ id, name: name(id), role: G.roles[id] }));
    }
    if (G.phase === 'legislate1' && pid === G.director) out.hand = G.hand;
    if (G.phase === 'legislate2' && pid === G.deputy) out.hand = G.hand2;
    if (G.phase === 'veto' && (pid === G.director || pid === G.deputy)) out.hand = G.hand2;
    if (G.phase === 'power' && pid === G.director) { out.peek = G.peek; out.inv = G.inv; }
    if (G.phase === 'vote') out.myVote = G.votes[pid];
    out.mySus = G.sus[pid] || [];
    if (G.missions[pid]) out.mission = MISSIONS[G.missions[pid]].text;
    return out;
  };

  room.onConnection = (socket, { hostOn }) => {
    const me = () => socket.data.playerId;
    const act = (ev, fn) => socket.on(ev, (d, cb = () => {}) => { const r = fn(d) || {}; if (typeof cb === 'function') cb(r); room.broadcast(); });
    const isDir = () => me() === G.director && G.alive[me()];

    act('km:ready', () => {
      if (G.phase !== 'roles' || !G.roles[me()]) return;
      G.ready[me()] = true;
      if (G.seats.every((id) => G.ready[id] || !P(id)?.connected)) beginElection(nextDirector());
    });
    act('km:nominate', (id) => {
      if (G.phase !== 'nominate' || !isDir()) return { error: 'Tagad to nevar izdarīt.' };
      if (!eligible(id)) return { error: 'Šo spēlētāju nevar izvēlēties.' };
      G.deputy = id; G.votes = {}; G.phase = 'vote'; room.clearTimer();
      log('nominate', { dir: G.director, dep: id });
    });
    act('km:vote', (v) => {
      if (G.phase !== 'vote' || !G.alive[me()]) return;
      G.votes[me()] = !!v;
      if (alive().every((id) => G.votes[id] !== undefined)) closeVote();
    });
    act('km:discard1', (i) => {
      if (G.phase !== 'legislate1' || !isDir() || !(i >= 0 && i < 3)) return;
      G.discard.push(G.hand[i]);
      G.hand2 = G.hand.filter((_, k) => k !== i); G.hand = [];
      if (curTruth()) curTruth().depHand = [...G.hand2];
      G.phase = 'legislate2';
    });
    act('km:enact', (i) => {
      if (G.phase !== 'legislate2' || me() !== G.deputy || !(i >= 0 && i < 2)) return;
      G.discard.push(G.hand2[1 - i]);
      const card = G.hand2[i]; G.hand2 = [];
      if (curTruth()) curTruth().enacted = card;
      enact(card, false);
    });
    act('km:veto', () => {
      if (G.phase !== 'legislate2' || me() !== G.deputy || G.N < G.need.veto || G.vetoDenied) return;
      G.phase = 'veto'; log('vetoAsk', { dep: G.deputy });
    });
    act('km:vetoAnswer', (yes) => {
      if (G.phase !== 'veto' || !isDir()) return;
      if (yes) {
        G.discard.push(...G.hand2); G.hand2 = [];
        if (curTruth()) curTruth().veto = true;
        log('veto', { dir: G.director, dep: G.deputy });
        room.fx('veto');
        ensureDeck();
        failElection('veto');
      } else { G.vetoDenied = true; G.phase = 'legislate2'; log('vetoNo', { dir: G.director }); }
    });
    act('km:power', (target) => {
      if (G.phase !== 'power' || !isDir()) return;
      const pw = G.power;
      if (pw === 'peek') { log('power', { power: pw, dir: G.director }); room.fx('power', { power: pw, dir: G.director }); return afterRound(); }
      if (!G.alive[target] || target === G.director) return { error: 'Šo spēlētāju nevar izvēlēties.' };
      if (pw === 'investigate') {
        if (G.inv) return afterRound(); // jau apskatīts → turpinām
        if (G.investigated.includes(target)) return { error: 'Šis spēlētājs jau ir pārbaudīts.' };
        G.investigated.push(target); G.inv = { id: target, name: name(target), team: G.roles[target] === 'double' ? 'agent' : team(target) };
        room.fx('power', { power: pw, dir: G.director, target });
        log('power', { power: pw, dir: G.director, target });
        return;
      }
      if (pw === 'special') { room.fx('power', { power: pw, dir: G.director, target }); G.special = target; log('power', { power: pw, dir: G.director, target }); return afterRound(); }
      if (pw === 'arrest') {
        G.alive[target] = false;
        log('power', { power: pw, dir: G.director, target });
        room.fx('arrest', { id: target, mole: G.roles[target] === 'mole' });
        if (G.roles[target] === 'mole') return win('agent', `Kurmis (${name(target)}) arestēts!`);
        if (settings.lastWords) { // Arestētā pēdējie vārdi: 45 s, lai uzrakstītu vai pateiktu atvadas
          G.lw = { id: target, name: name(target), text: null }; G.phase = 'lastwords';
          room.startTimer(45, () => { if (G.phase === 'lastwords') afterRound(); });
          return;
        }
        return afterRound();
      }
    });
    act('km:sus', (id) => {
      const p = me(); if (!G.roles[p] || !G.alive[p] || !G.seats.includes(id) || id === p || G.phase === 'end') return;
      const a = G.sus[p] = G.sus[p] || [];
      if (a.includes(id)) a.splice(a.indexOf(id), 1); else { if (a.length >= 2) a.shift(); a.push(id); }
    });
    act('km:lastWords', (text) => {
      if (G.phase !== 'lastwords' || !G.lw || me() !== G.lw.id || G.lw.text) return;
      const t = String(text || '').trim().replace(/\s+/g, ' ').slice(0, 160);
      if (!t) return;
      G.lw.text = t; log('lastwords', { id: me(), text: t });
      room.startTimer(15, () => { if (G.phase === 'lastwords') afterRound(); }); // vēl 15 s, lai visi izlasa
    });
    act('km:lwDone', () => { if (G.phase === 'lastwords' && (isDir() || socket.data.isHost)) afterRound(); });
    act('km:invDone', () => { if (G.phase === 'power' && isDir() && G.power === 'investigate' && G.inv) afterRound(); });
    act('km:next', () => { if ((G.phase === 'enacted' || G.phase === 'failed') && (isDir() || socket.data.isHost)) afterRound(); });
    // Neobligāts apgalvojums žurnālam: cik Noplūžu saņēmi (var melot!)
    act('km:claim', (n) => {
      const id = me();
      if (!['enacted', 'power'].includes(G.phase) || G.chaos) return;
      if (id !== G.lastDir && id !== G.lastDep) return;
      const max = id === G.lastDir ? 3 : 2;
      if (!(n >= 0 && n <= max) || G.claims[id] !== undefined) return;
      G.claims[id] = n;
      log('claim', { id, role: id === G.lastDir ? 'dir' : 'dep', n, max });
    });

    hostOn('host:settings', (s = {}) => {
      if (s.help !== undefined) settings.help = !!s.help;
      for (const k of ['double', 'missions', 'quick', 'lastWords']) if (s[k] !== undefined) settings[k] = !!s[k];
      if (s.log !== undefined) settings.log = !!s.log;
      if (s.revealHost !== undefined) settings.revealHost = !!s.revealHost;
      if (s.suspicion !== undefined) settings.suspicion = !!s.suspicion;
      if (s.discuss !== undefined) settings.discuss = Math.max(0, Math.min(600, Math.round(+s.discuss || 0)));
    });
    hostOn('host:start', () => { G.notice = start(); });
    hostOn('host:next', () => { if (G.phase === 'enacted' || G.phase === 'failed' || G.phase === 'lastwords') afterRound(); });
    hostOn('host:skipDir', () => { if (['nominate', 'vote'].includes(G.phase)) { log('skip', { dir: G.director }); beginElection(nextDirector()); } });
    // Drošības vārsti, ja kāds telefons pazudis: noslēgt balsojumu, izvēlēties nejauši, izlaist pilnvaru
    hostOn('host:closeVote', () => {
      if (G.phase !== 'vote' || !alive().some((id) => G.votes[id] !== undefined)) return;
      log('closeVote', { missing: alive().filter((id) => G.votes[id] === undefined) });
      closeVote();
    });
    hostOn('host:auto', () => {
      const rnd = (k) => Math.floor(Math.random() * k);
      if (G.phase === 'legislate1') {
        const i = rnd(3); G.discard.push(G.hand[i]); G.hand2 = G.hand.filter((_, k) => k !== i); G.hand = [];
        if (curTruth()) curTruth().depHand = [...G.hand2];
        log('auto', { who: G.director }); G.phase = 'legislate2';
      } else if (G.phase === 'legislate2') {
        const i = rnd(2); G.discard.push(G.hand2[1 - i]); const card = G.hand2[i]; G.hand2 = [];
        if (curTruth()) curTruth().enacted = card;
        log('auto', { who: G.deputy }); enact(card, false);
      } else if (G.phase === 'veto') { G.vetoDenied = true; G.phase = 'legislate2'; log('vetoNo', { dir: G.director }); }
      else if (G.phase === 'power') { log('skipPower', { power: G.power, dir: G.director }); afterRound(); }
    });
    hostOn('host:skipReady', () => { if (G.phase === 'roles') beginElection(nextDirector()); });
    hostOn('host:end', () => { if (G.phase !== 'lobby') win(null, 'Vadītājs beidza spēli.'); });
    hostOn('host:reset', () => { room.clearTimer(); G = fresh(); room.locked = false; });
  };

  room.status = () => ({ players: Object.values(room.players).filter((p) => p.connected).length, phase: G.phase });
  return room;
};
