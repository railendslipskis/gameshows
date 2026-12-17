// 🌘 Pilsētas noslēpums — dziļa sociālās dedukcijas spēle ar automātisku stāstnieku.
// Pilsētā slēpjas Vilkacis un viņa palīgi. Naktīs visi telefoni “mostas” vienlaikus (lai neviens nenojaustu, kam ir darbs),
// labie saņem informāciju (kas var būt saindēta vai sapņota), dienā pilsēta nominē un balso par nāvessodu.
// Labie uzvar, ja Vilkacis mirst. Ļaunie uzvar, ja dzīvi paliek tikai 2 spēlētāji.
const { createRoom, shuffle } = require('./party');
const { buildAwards } = require('./awards');

const ROLES = {
  // Pilsētnieki
  seer: { name: 'Zīlniece', type: 'town', icon: '🔮', text: 'Katru nakti izvēlies 2 spēlētājus — uzzini, cik no viņiem ir ļauni (0, 1 vai 2).' },
  postman: { name: 'Pastnieks', type: 'town', icon: '✉️', text: 'Pirmajā naktī uzzini divus spēlētājus un pilsētnieka lomu — viens no viņiem ir tieši šī loma.' },
  archivist: { name: 'Arhivāre', type: 'town', icon: '📜', text: 'Pirmajā naktī uzzini 3 labās lomas, kuru spēlē nav.' },
  neighbour: { name: 'Kaimiņiene', type: 'town', icon: '🏡', text: 'Katru nakti uzzini, cik no taviem 2 tuvākajiem dzīvajiem kaimiņiem ir ļauni.' },
  gravedigger: { name: 'Kapracis', type: 'town', icon: '⚰️', text: 'Katru nakti (no otrās) uzzini, vai dienā sodītais bija labs vai ļauns.' },
  doctor: { name: 'Ārsts', type: 'town', icon: '🩺', text: 'Katru nakti (no otrās) izvēlies kādu citu spēlētāju — Vilkacis viņu šonakt nevar nogalināt.' },
  widow: { name: 'Atraitne', type: 'town', icon: '🕯️', text: 'Katru nakti izvēlies spēlētāju. Ja tu šonakt mirsti — uzzini viņa lomu.' },
  hunter: { name: 'Mednieks', type: 'town', icon: '🏹', text: 'Vienreiz spēlē dienas laikā vari publiski šaut uz kādu spēlētāju. Ja tas ir Vilkacis — viņš mirst.' },
  judge: { name: 'Tiesnese', type: 'town', icon: '⚖️', text: 'Vienreiz spēlē dienas laikā vari apžēlot to, kurš ir uz ešafota.' },
  // Savādnieki (labie, bet traucē)
  dreamer: { name: 'Sapņotājs', type: 'out', icon: '💤', text: 'Tu domā, ka esi pilsētnieks — bet tava informācija ir sapnis un var būt nepatiesa. Tu to nezini!' },
  oddball: { name: 'Dīvainis', type: 'out', icon: '🌀', text: 'Tu esi labs, bet citiem var izskatīties ļauns.' },
  darling: { name: 'Pilsētas mīlulis', type: 'out', icon: '💐', text: 'Ja pilsēta tevi soda, nākamajā naktī Vilkacis nogalina divus.' },
  // Ļaundari
  witch: { name: 'Ragana', type: 'minion', icon: '🧪', text: 'Katru nakti saindē spēlētāju — līdz nākamajai naktij viņa spēja nedarbojas (un ziņas var būt melīgas).' },
  spy: { name: 'Spiegs', type: 'minion', icon: '🕶️', text: 'Katru nakti uzzini izvēlēta spēlētāja lomu. Citiem tu parasti izskaties labs.' },
  follower: { name: 'Sekotāja', type: 'minion', icon: '🌒', text: 'Ja Vilkacis mirst, kamēr dzīvi vismaz 5, tu kļūsti par jauno Vilkaci.' },
  // Dēmons
  werewolf: { name: 'Vilkacis', type: 'demon', icon: '🐺', text: 'Katru nakti (no otrās) nogalini spēlētāju. Tu zini savus palīgus un 3 lomas, kuras droši vari “spēlēt”.' },
};
const TYPES = { town: 'Pilsētnieki', out: 'Savādnieki', minion: 'Ļaundari', demon: 'Dēmons' };
const evilType = (t) => t === 'minion' || t === 'demon';
const byType = (t) => Object.keys(ROLES).filter((r) => ROLES[r].type === t);
// Lomu sadalījums: [pilsētnieki, savādnieki, ļaundari, dēmons]
const DIST = { 5: [3, 0, 1, 1], 6: [3, 1, 1, 1], 7: [5, 0, 1, 1], 8: [5, 1, 1, 1], 9: [5, 2, 1, 1], 10: [7, 0, 2, 1], 11: [7, 1, 2, 1], 12: [7, 2, 2, 1], 13: [9, 0, 3, 1], 14: [9, 1, 3, 1], 15: [9, 2, 3, 1] };
const SECRET_LOG = new Set(['saved', 'promote']);
const pl = (n, one, many) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? one : many}`;
const rnd = (a) => a[Math.floor(Math.random() * a.length)];

module.exports = function setupPilseta({ ioServer, HOST_PIN, tour }) {
  const room = createRoom(ioServer, '/pilseta', { HOST_PIN, teams: [] });
  const settings = { help: true, night: 60, vote: 12, day: 0, grim: true };
  const fresh = () => ({
    id: Date.now() + Math.random(), phase: 'lobby', seats: [], role: {}, fake: {}, alive: {}, ghost: {},
    nightNo: 0, dayNo: 0, choice: {}, done: {}, prompts: {}, poison: null, protect: null, bluffs: [],
    info: {}, evil: {}, rage: false, rageNow: false, nominated: [], nominators: [], nom: null, block: null, pardon: false,
    hunterUsed: {}, judgeUsed: {}, lastExec: null, deaths: [], execd: null, log: [], winner: null, winReason: '', stats: {}, promoted: null,
  });
  let G = fresh();
  const P = (id) => room.players[id];
  const name = (id) => P(id)?.name || '—';
  const living = () => G.seats.filter((id) => G.alive[id]);
  const eff = (id) => (G.role[id] === 'dreamer' ? G.fake[id] : G.role[id]); // ko spēlētājs domā, ka viņš ir
  const isEvil = (id) => evilType(ROLES[G.role[id]].type);
  const demonId = () => G.seats.find((id) => G.alive[id] && G.role[id] === 'werewolf');
  const poisoned = (id) => G.poison === id;
  const reliable = (id) => !poisoned(id) && G.role[id] !== 'dreamer';
  // Kā spēlētājs “izskatās” informācijas lomām
  const looksEvil = (id) => (G.role[id] === 'spy' ? Math.random() < 0.25 : G.role[id] === 'oddball' ? Math.random() < 0.5 : isEvil(id));
  const log = (type, d = {}) => G.log.push({ t: Date.now(), type, day: G.dayNo, night: G.nightNo, ...d });
  const st = (id) => (G.stats[id] = G.stats[id] || { name: name(id), kills: 0, saves: 0, goodNoms: 0, badNoms: 0, goodVotes: 0, badVotes: 0, nominated: 0, shot: 0, survived: 0 });
  const tell = (id, text, kind = 'info') => { (G.info[id] = G.info[id] || []).push({ night: G.nightNo, day: G.dayNo, text, kind }); };
  const later = (ms, fn) => { const gid = G.id; setTimeout(() => { if (G.id === gid) { fn(); room.broadcast(); } }, ms); };

  // ---------- Sākums ----------
  function start() {
    if (G.phase !== 'lobby' && G.phase !== 'end') return null; // dubultklikšķis nedrīkst pārstartēt spēli
    const ids = room.order.filter((id) => P(id).connected);
    if (ids.length < 5) return 'Vajag vismaz 5 spēlētājus.';
    if (ids.length > 15) return 'Ne vairāk kā 15 spēlētāji.';
    G = fresh();
    let [t, o, m] = DIST[ids.length];
    const minions = shuffle(byType('minion')).slice(0, m);
    const outs = shuffle(byType('out').filter((r) => r !== 'dreamer' || t < byType('town').length)).slice(0, o); // Sapņotājam vajag brīvu pilsētnieka lomu
    const towns = shuffle(byType('town')).slice(0, t);
    const roles = shuffle([...towns, ...outs, ...minions, 'werewolf']);
    G.seats = shuffle(ids);
    G.seats.forEach((id, i) => { G.role[id] = roles[i]; G.alive[id] = true; G.ghost[id] = true; st(id); });
    const inPlay = new Set(roles);
    // Sapņotājs redz pilsētnieka lomu, kuras spēlē nav
    const freeTowns = shuffle(byType('town').filter((r) => !inPlay.has(r)));
    for (const id of G.seats) if (G.role[id] === 'dreamer') G.fake[id] = freeTowns.shift() || 'seer';
    // Vilkača blefi: labās lomas, kuru spēlē nav (un nav sapņotāja iedomātā)
    const fakes = new Set(Object.values(G.fake));
    G.bluffs = shuffle([...byType('town'), ...byType('out')].filter((r) => !inPlay.has(r) && !fakes.has(r))).slice(0, 3);
    G.dist = [t, o, m, 1];
    room.locked = true;
    log('start', { n: ids.length });
    startNight();
  }

  // ---------- Nakts ----------
  function promptFor(id) {
    const r = eff(id), first = G.nightNo === 1, others = living().filter((x) => x !== id);
    const pick = (n, label, opts = {}) => ({ n, label, options: opts.options || others, real: true, ...opts });
    const dummy = { n: 1, label: 'Šonakt tev nav darba. Pieskaries jebkuram vārdam — lai blakussēdētāji nenojaustu, kam ir darbs.', options: G.seats.filter((x) => x !== id), real: false };
    if (r === 'witch') return pick(1, 'Kuru saindēt šonakt?', { options: living() });
    if (r === 'spy') return pick(1, 'Kura spēlētāja lomu gribi uzzināt?');
    if (r === 'seer') return pick(2, 'Izvēlies 2 spēlētājus — uzzināsi, cik no viņiem ir ļauni.', { options: living() });
    if (r === 'widow') return pick(1, 'Izvēlies spēlētāju. Ja šonakt mirsi — uzzināsi viņa lomu.');
    if (!first && r === 'doctor') return pick(1, 'Kuru šonakt sargāt no Vilkača?');
    if (!first && r === 'werewolf') { const n = Math.min(G.rageNow ? 2 : 1, others.length); return pick(n, n === 2 ? 'Pilsēta sodīja savu mīluli — šonakt vari nogalināt DIVUS!' : 'Kuru šonakt nogalināt?'); }
    return dummy;
  }
  function startNight() {
    G.nightNo++; G.phase = 'night'; G.choice = {}; G.done = {}; G.prompts = {}; G.poison = null; G.protect = null; G.deaths = [];
    G.rageNow = G.rage; G.rage = false; G.nom = null; G.block = null; G.pardon = null;
    for (const id of living()) G.prompts[id] = promptFor(id);
    log('night', { n: G.nightNo });
    room.startTimer(settings.night, resolveNight);
  }
  function choose(id, picks) {
    if (G.phase !== 'night' || !G.prompts[id] || G.done[id]) return;
    const pr = G.prompts[id];
    picks = [...new Set((Array.isArray(picks) ? picks : [picks]).map(String))].filter((x) => pr.options.includes(x));
    if (picks.length !== pr.n) return pr.n === 1 ? 'Izvēlies vienu spēlētāju' : `Izvēlies ${pr.n} spēlētājus`;
    G.choice[id] = picks; G.done[id] = true;
    if (living().every((x) => G.done[x])) { room.clearTimer(); later(1500, resolveNight); G.phase = 'resolving'; }
  }
  const holder = (r) => G.seats.filter((id) => G.alive[id] && eff(id) === r);
  function neighbours(id) {
    const n = G.seats.length, i = G.seats.indexOf(id), out = [];
    for (const dir of [-1, 1]) for (let k = 1; k < n; k++) { const x = G.seats[(i + dir * k + n * 2) % n]; if (x !== id && G.alive[x]) { if (!out.includes(x)) out.push(x); break; } }
    return out;
  }
  const wrongNum = (truth, max) => rnd([...Array(max + 1).keys()].filter((x) => x !== truth));
  const roleName = (r) => ROLES[r]?.name || r;

  function resolveNight() {
    if (G.phase !== 'night' && G.phase !== 'resolving') return;
    room.clearTimer();
    const first = G.nightNo === 1, ch = (id) => G.choice[id] || [];
    // 1) Ragana
    for (const w of holder('witch')) if (G.role[w] === 'witch' && ch(w)[0]) G.poison = ch(w)[0];
    // 2) Ārsts
    if (!first) for (const d of holder('doctor')) if (ch(d)[0] && reliable(d)) { G.protect = ch(d)[0]; }
    // 3) Vilkacis
    const killed = [];
    if (!first) {
      for (const w of holder('werewolf')) {
        if (G.role[w] !== 'werewolf') continue;
        for (const t of ch(w)) {
          if (!G.alive[t]) continue;
          if (poisoned(w)) continue; // saindēts vilkacis šonakt nenogalina
          if (t === G.protect) { log('saved', { id: t }); const doc = holder('doctor')[0]; if (doc) st(doc).saves++; continue; }
          killed.push(t); st(w).kills++;
        }
      }
    }
    // 4) Atraitne (ja mirst šonakt)
    for (const w of holder('widow')) if (killed.includes(w) && ch(w)[0]) {
      const t = ch(w)[0];
      tell(w, `🕯️ Mirstot tu ieraugi: ${name(t)} ir ${roleName(reliable(w) ? G.role[t] : rnd(Object.keys(ROLES)))}.`);
    }
    for (const t of killed) die(t, 'night');
    // 5) Informācija dzīvajiem
    for (const id of living()) {
      const r = eff(id), ok = reliable(id);
      if (r === 'spy' && ch(id)[0]) { const t = ch(id)[0]; tell(id, `🕶️ ${name(t)} ir ${roleName(ok ? G.role[t] : rnd(Object.keys(ROLES)))}.`); }
      if (r === 'seer' && ch(id).length === 2) {
        const [a, b] = ch(id), truth = [a, b].filter(looksEvil).length;
        tell(id, `🔮 ${name(a)} un ${name(b)}: ļauno skaits — ${ok ? truth : wrongNum(truth, 2)}.`);
      }
      if (r === 'neighbour') {
        const nb = neighbours(id), truth = nb.filter(looksEvil).length;
        tell(id, `🏡 Tavi kaimiņi (${nb.map(name).join(', ')}): ļauno skaits — ${ok ? truth : wrongNum(truth, nb.length)}.`);
      }
      if (r === 'gravedigger' && !first) {
        if (!G.lastExec) tell(id, '⚰️ Vakar neviens netika sodīts.');
        else { const e = looksEvil(G.lastExec); tell(id, `⚰️ ${name(G.lastExec)} bija ${(ok ? e : !e) ? 'ĻAUNS' : 'LABS'}.`); }
      }
      if (r === 'archivist' && first) {
        const inPlay = new Set(Object.values(G.role)), fakes = new Set(Object.values(G.fake));
        let list = shuffle([...byType('town'), ...byType('out')].filter((x) => !inPlay.has(x) && !fakes.has(x) && x !== 'archivist'));
        if (!ok) list = shuffle([...byType('town'), ...byType('out')].filter((x) => x !== 'archivist'));
        tell(id, list.length ? `📜 ${list.length > 1 ? 'Šīs lomas' : 'Šī loma'} spēlē nav: ${list.slice(0, 3).map(roleName).join(', ')}.` : '📜 Šonakt arhīvs klusē — visas labās lomas ir spēlē.');
      }
      if (r === 'postman' && first) {
        const towns = G.seats.filter((x) => x !== id && ROLES[G.role[x]].type === 'town');
        let who, role, other;
        if (ok && towns.length) { who = rnd(towns); role = G.role[who]; other = rnd(G.seats.filter((x) => x !== id && x !== who)); }
        else { who = rnd(G.seats.filter((x) => x !== id)); other = rnd(G.seats.filter((x) => x !== id && x !== who)); role = rnd(byType('town').filter((x) => x !== 'postman')); }
        const pair = shuffle([who, other]);
        tell(id, `✉️ ${name(pair[0])} vai ${name(pair[1])} ir ${roleName(role)}.`);
      }
    }
    // 6) Ļauno iepazīšanās (1. nakts) un jaunais vilkacis
    if (first) {
      const dem = G.seats.find((x) => G.role[x] === 'werewolf'), mins = G.seats.filter((x) => G.role[x] !== 'werewolf' && isEvil(x));
      for (const mm of mins) { G.evil[mm] = { demon: dem, minions: mins }; tell(mm, `🐺 Tavs Vilkacis: ${name(dem)}.${mins.length > 1 ? ` Citi ļaundari: ${mins.filter((x) => x !== mm).map(name).join(', ')}.` : ''}`, 'evil'); }
      G.evil[dem] = { demon: dem, minions: mins, bluffs: G.bluffs };
      tell(dem, `🐺 Tavi palīgi: ${mins.map(name).join(', ') || '—'}. ${G.bluffs.length ? `Droši vari uzdoties par: ${G.bluffs.map(roleName).join(', ')}.` : 'Visas labās lomas ir spēlē — blefo uzmanīgi!'}`, 'evil');
    }
    log('dawn', { deaths: [...G.deaths] });
    for (const id of living()) st(id).survived++;
    if (checkWin()) return;
    G.phase = 'dawn';
    room.fx('dawn', { deaths: G.deaths });
    later(G.deaths.length ? 9000 : 6000, startDay);
  }

  function die(id, cause) {
    if (!G.alive[id]) return;
    const aliveBefore = living().length;
    G.alive[id] = false;
    if (cause === 'night') G.deaths.push(id);
    log('death', { id, cause });
    if (G.role[id] === 'werewolf') {
      const f = G.seats.find((x) => G.alive[x] && G.role[x] === 'follower');
      if (f && aliveBefore >= 5) {
        G.role[f] = 'werewolf'; G.promoted = f; log('promote', {});
        tell(f, '🌒 Vilkacis ir kritis — tagad TU esi Vilkacis! No nākamās nakts tu izvēlies upuri.', 'evil');
        G.evil[f] = { ...(G.evil[f] || {}), demon: f };
      }
    }
  }
  function checkWin() {
    if (G.phase === 'end') return true;
    let w = null;
    if (!demonId()) { w = 'good'; G.winReason = 'Vilkacis ir miris. Pilsēta ir glābta!'; }
    else if (living().length <= 2) { w = 'evil'; G.winReason = 'Dzīvi palikuši tikai divi. Vilkacis pārņem pilsētu.'; }
    if (!w) return false;
    G.winner = w; G.phase = 'end'; room.clearTimer(); room.locked = false;
    log('win', { team: w });
    room.fx('win', { team: w });
    return true;
  }

  // ---------- Diena ----------
  function startDay() {
    if (G.phase === 'end') return;
    G.dayNo = G.nightNo; G.phase = 'day'; G.nominated = []; G.nominators = []; G.nom = null; G.block = null; G.pardon = null; G.execd = null;
    if (settings.day > 0) room.startTimer(settings.day * 60, endDay); else room.clearTimer();
  }
  const voters = () => G.seats.filter((id) => G.alive[id] || G.ghost[id]);
  const needed = () => Math.ceil(living().length / 2);
  function nominate(by, target) {
    if (G.phase !== 'day') return 'Tagad nevar nominēt';
    if (!G.alive[by]) return 'Mirušie nevar nominēt';
    if (G.nominators.includes(by)) return 'Šodien tu jau nominēji';
    if (!G.alive[target]) return 'Var nominēt tikai dzīvos';
    if (G.nominated.includes(target)) return 'Šis spēlētājs šodien jau ir nominēts';
    G.nominators.push(by); G.nominated.push(target); st(target).nominated++;
    if (!isEvil(by)) st(by)[isEvil(target) ? 'goodNoms' : 'badNoms']++;
    G.nom = { by, target, votes: {}, stage: 'voting' };
    G.phase = 'vote'; G.dayTimer = room.timer();
    log('nominate', { id: by, target });
    room.fx('nominate', { by, target });
    room.startTimer(settings.vote, closeVote);
  }
  function vote(id, yes) {
    if (G.phase !== 'vote' || !G.nom || G.nom.stage !== 'voting' || !voters().includes(id)) return;
    if (!G.alive[id] && yes && !G.ghost[id]) return;
    G.nom.votes[id] = !!yes;
    if (voters().every((x) => x in G.nom.votes)) { room.clearTimer(); closeVote(); }
  }
  function closeVote() {
    if (G.phase !== 'vote' || !G.nom || G.nom.stage !== 'voting') return;
    const yes = voters().filter((x) => G.nom.votes[x]);
    for (const x of yes) { if (!G.alive[x]) G.ghost[x] = false; if (!isEvil(x)) st(x)[isEvil(G.nom.target) ? 'goodVotes' : 'badVotes']++; }
    const n = yes.length, need = needed();
    let res = 'fail';
    if (n >= need) {
      if (!G.block || n > G.block.votes) { G.block = { pid: G.nom.target, votes: n }; res = 'block'; }
      else if (n === G.block.votes) { G.block = { pid: null, votes: n, tie: true }; res = 'tie'; }
    }
    G.nom.stage = 'tally'; G.nom.yes = yes; G.nom.count = n; G.nom.need = need; G.nom.res = res;
    log('vote', { target: G.nom.target, n, need, res });
    room.fx('tally', { yes, res });
    later(2500 + voters().length * 350, () => { if (G.phase !== 'vote') return; G.phase = 'day'; G.nom.stage = 'done'; if (settings.day > 0 && G.dayTimer) room.startTimer(Math.max(5, Math.round(G.dayTimer.remaining / 1000)), endDay); });
  }
  function endDay() {
    if (G.phase !== 'day') return;
    room.clearTimer();
    const b = G.block;
    G.phase = 'execution';
    if (b && b.pid && G.alive[b.pid]) {
      if (G.pardon === b.pid) { G.execd = { pid: b.pid, pardoned: true }; log('pardon', { id: b.pid }); G.lastExec = null; }
      else {
        G.execd = { pid: b.pid }; die(b.pid, 'exec'); G.lastExec = b.pid;
        if (G.role[b.pid] === 'darling' && !poisoned(b.pid)) G.rage = true;
      }
    } else { G.execd = { pid: null, tie: !!(b && b.tie) }; G.lastExec = null; log('noexec', {}); }
    room.fx('execution', { ...G.execd });
    later(G.execd.pid ? 9000 : 5000, () => { if (!checkWin()) startNight(); });
  }
  function shoot(id, target) {
    if (G.phase !== 'day' || !G.alive[id] || eff(id) !== 'hunter' || G.hunterUsed[id] || !G.alive[target] || target === id) return;
    G.hunterUsed[id] = true;
    const hit = reliable(id) && G.role[target] === 'werewolf';
    log('shot', { id, target, hit });
    room.fx('shot', { id, target, hit });
    if (hit) { st(id).shot++; die(target, 'shot'); later(5500, () => checkWin()); }
  }
  function pardon(id) {
    if (G.phase !== 'day' || !G.alive[id] || eff(id) !== 'judge' || G.judgeUsed[id] || !G.block || !G.block.pid) return;
    G.judgeUsed[id] = true;
    if (reliable(id)) G.pardon = G.block.pid;
    log('judge', { id, target: G.block.pid });
    room.fx('judge', { id, target: G.block.pid });
  }

  // ---------- Beigas ----------
  const AWARD_DEFS = [
    { icon: '🐺', title: 'Nakts plēsoņa', get: (s) => s.kills, fmt: (v) => pl(v, 'upuris', 'upuri') },
    { icon: '🏹', title: 'Trāpīgā roka', get: (s) => s.shot, fmt: () => 'nošāva Vilkaci' },
    { icon: '🩺', title: 'Eņģeļa spārni', get: (s) => s.saves, fmt: (v) => v + '× izglāba dzīvību' },
    { icon: '🎯', title: 'Asā mēle', get: (s) => s.goodNoms, fmt: (v) => pl(v, 'ļaundaris nominēts', 'ļaundari nominēti') },
    { icon: '🗳️', title: 'Taisnīgā tiesa', get: (s) => s.goodVotes, min: 2, fmt: (v) => pl(v, 'balss', 'balsis') + ' pret ļaunajiem' },
    { icon: '🙈', title: 'Nevainīgo bende', get: (s) => s.badVotes, min: 3, fmt: (v) => pl(v, 'balss', 'balsis') + ' pret labajiem' },
    { icon: '👀', title: 'Visu aizdomās', get: (s) => s.nominated, min: 2, fmt: (v) => v + '× nominēts' },
  ];
  const awards = () => buildAwards(G.stats, AWARD_DEFS, { max: 6 });
  function tourInfo() {
    if (!tour || G.phase !== 'end' || !G.winner) return null;
    if (!G.tourKey) G.tourKey = G.id;
    const win = G.seats.filter((id) => (G.winner === 'evil') === isEvil(id)), lose = G.seats.filter((id) => !win.includes(id));
    return tour.report('pilseta', G.tourKey, { groups: [{ names: win.map(name), place: 1, label: G.winner === 'evil' ? 'Vilkacis un ļaunie' : 'Pilsēta' }, { names: lose.map(name), place: 2, as: 4, label: G.winner === 'evil' ? 'Pilsēta' : 'Vilkacis un ļaunie' }], awards: awards(), headline: G.winReason });
  }

  // ---------- Stāvoklis ----------
  room.snapshot = (forHost) => {
    const ended = G.phase === 'end', nom = G.nom;
    return {
      phase: G.phase, settings, roles: ROLES, types: TYPES, dist: G.dist, nightNo: G.nightNo, dayNo: G.dayNo,
      players: room.order.map((id) => ({ id, name: P(id).name, connected: P(id).connected })),
      seats: G.seats.map((id) => ({
        id, name: name(id), connected: !!P(id)?.connected, alive: !!G.alive[id], ghost: !!G.ghost[id],
        nominated: G.nominated.includes(id), nominator: G.nominators.includes(id),
        role: ended ? G.role[id] : undefined, evil: ended ? isEvil(id) : undefined, fake: ended ? G.fake[id] : undefined,
      })),
      nightDone: G.phase === 'night' || G.phase === 'resolving' ? { done: living().filter((x) => G.done[x]).length, total: living().length } : null,
      deaths: G.phase === 'dawn' || G.phase === 'day' || G.phase === 'vote' ? G.deaths : [],
      nom: nom && { by: nom.by, target: nom.target, stage: nom.stage, voted: Object.keys(nom.votes), yes: nom.stage !== 'voting' ? nom.yes : undefined, count: nom.count, need: nom.need ?? needed(), res: nom.res },
      need: needed(), block: G.block, execd: G.execd, pardon: G.phase === 'execution' ? !!G.pardon : undefined,
      log: (ended || forHost ? G.log : G.log.filter((e) => !SECRET_LOG.has(e.type))).slice(-60), winner: G.winner, winReason: G.winReason, promoted: ended ? G.promoted : undefined,
      bluffs: ended ? G.bluffs : undefined,
      awards: ended ? awards() : undefined, tour: ended ? tourInfo() : undefined,
      timer: room.timer(), notice: forHost ? G.notice : undefined,
      grim: forHost && settings.grim && G.phase !== 'lobby' ? {
        bluffs: G.bluffs, poison: G.poison, protect: G.protect, rage: G.rage || G.rageNow,
        seats: Object.fromEntries(G.seats.map((id) => [id, { role: G.role[id], fake: G.fake[id], done: !!G.done[id], choice: (G.choice[id] || []).map(name), real: G.prompts[id]?.real }])),
      } : undefined,
    };
  };
  room.private = (pid) => {
    if (!G.role[pid]) return { inGame: false };
    const r = eff(pid), believedEvil = evilType(ROLES[G.role[pid]].type);
    const out = {
      inGame: true, role: r, evil: believedEvil, alive: !!G.alive[pid], ghost: !!G.ghost[pid],
      info: G.info[pid] || [], mates: G.evil[pid] ? { demon: G.evil[pid].demon, minions: G.evil[pid].minions, bluffs: G.evil[pid].bluffs } : null,
    };
    if (G.phase === 'night' && G.alive[pid] && G.prompts[pid]) out.prompt = { ...G.prompts[pid], done: !!G.done[pid], mine: G.choice[pid] || [] };
    if (G.phase === 'day' && G.alive[pid]) out.canNominate = !G.nominators.includes(pid);
    if (G.phase === 'vote' && G.nom && G.nom.stage === 'voting' && voters().includes(pid)) out.vote = { mine: G.nom.votes[pid], ghostOnly: !G.alive[pid] };
    if (r === 'hunter' && G.alive[pid]) out.hunter = { used: !!G.hunterUsed[pid], can: G.phase === 'day' && !G.hunterUsed[pid] };
    if (r === 'judge' && G.alive[pid]) out.judge = { used: !!G.judgeUsed[pid], can: G.phase === 'day' && !G.judgeUsed[pid] && !!(G.block && G.block.pid) };
    return out;
  };

  room.onConnection = (socket, { hostOn }) => {
    const me = () => socket.data.playerId;
    const act = (ev, fn) => socket.on(ev, (d, cb = () => {}) => { const r = fn(d); if (typeof cb === 'function') cb(r ? { error: r } : {}); room.broadcast(); });
    act('pn:choose', (picks) => choose(me(), picks));
    act('pn:nominate', (target) => nominate(me(), String(target)));
    act('pn:vote', (yes) => vote(me(), yes));
    act('pn:shoot', (target) => shoot(me(), String(target)));
    act('pn:pardon', () => pardon(me()));

    hostOn('host:settings', (s = {}) => {
      for (const k of ['help', 'grim']) if (s[k] !== undefined) settings[k] = !!s[k];
      room.help = settings.help;
      if (s.night !== undefined) settings.night = Math.max(20, Math.min(180, Math.round(+s.night) || 60));
      if (s.vote !== undefined) settings.vote = Math.max(5, Math.min(40, Math.round(+s.vote) || 12));
      if (s.day !== undefined) settings.day = Math.max(0, Math.min(20, Math.round(+s.day) || 0));
    });
    hostOn('host:start', () => { G.notice = start(); });
    hostOn('host:nightEnd', () => { if (G.phase === 'night') resolveNight(); });
    hostOn('host:dawnEnd', () => { if (G.phase === 'dawn') startDay(); });
    hostOn('host:closeVote', () => { if (G.phase === 'vote') { room.clearTimer(); closeVote(); } });
    hostOn('host:dayEnd', () => endDay());
    hostOn('host:end', () => { if (G.phase !== 'lobby') { G.winner = null; G.phase = 'end'; room.clearTimer(); room.locked = false; } });
    hostOn('host:reset', () => { room.clearTimer(); G = fresh(); room.locked = false; });
  };
  room.status = () => ({ players: Object.values(room.players).filter((p) => p.connected).length, phase: G.phase });
  return room;
};
