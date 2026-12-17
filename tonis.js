// 🎨 Tonis — krāsu minēšanas spēle.
// Klasiskais: skaidrotājs izvēlas vienu no 4 krāsām un dod 1 vārda mājienu, pārējie liek žetonu paletē;
// tad 2 vārdu mājiens un otrs žetons. Punkti: precīzi 3, blakus 2, divu lauciņu attālumā 1; skaidrotājs +1 par katru žetonu rāmī.
// Krāsu atmiņa: krāsa uz mirkli parādās uz TV, katrs to atjauno telefonā — punkti pēc sakritības %.
const { createRoom, shuffle, str } = require('./party');
const Pal = require('./public/tonis/palette.js');
const { buildAwards } = require('./awards');

const EMOJI = require('./public/tonis/art.js').KEYS; // žetonu atslēgas (klients tās zīmē kā SVG žetonus)
const MODES = {
  classic: { name: 'Klasiskais', desc: 'Skaidrotājs izvēlas krāsu un dod mājienu — pārējie meklē to paletē.' },
  memory: { name: 'Krāsu atmiņa', desc: 'Krāsa uz mirkli parādās uz TV — atjauno to savā telefonā pēc atmiņas.' },
  mix: { name: 'Jauktais', desc: 'Klasiskās kārtas mijas ar krāsu atmiņas kārtām.' },
};

// Krāsu nosaukumi mājienos nav atļauti (ar biežākajām galotnēm)
const COLOR_BASES = ['sarkan', 'zil', 'zaļ', 'dzelten', 'oranž', 'oranz', 'violet', 'brūn', 'brun', 'pelēk', 'pelek', 'balt', 'meln', 'tirkīz', 'tirkiz', 'purpur', 'gaišzil', 'tumšzil', 'zilgan', 'zaļgan', 'sarkanīg'];
const ENDINGS = ['s', 'a', 'ā', 'ais', 'ie', 'ās', 'ajam', 'ajai', 'ajā', 'u', 'o', 'i', 'ām', 'iem', 'ganīgs', 'ganīga', 'gans', 'gana', 'īgs', 'īga', 'ums'];
const BANNED = new Set(['rozā', 'rozīgs', 'rozīga', 'lillā', 'lilla', 'roza', 'bēšs', 'bēša', 'bēš', 'indigo', 'fuksija', 'tirkīzs', 'oranžs', 'oranžā', 'zaļš', 'zaļā', 'zaļie', 'zaļo', 'brūns', 'pelēks', 'krāsa', 'krāsā', 'krāsas']);
for (const b of COLOR_BASES) for (const e of ENDINGS) BANNED.add(b + e);
function checkClue(text, maxWords, ban) {
  const t = str(text).replace(/\s+/g, ' ').slice(0, 40);
  if (!t) return { error: 'Ieraksti mājienu' };
  if (!/\p{L}/u.test(t)) return { error: 'Mājienā jābūt vārdam' };
  const words = t.split(' ');
  if (words.length > maxWords) return { error: maxWords === 1 ? 'Tikai viens vārds!' : 'Ne vairāk kā divi vārdi!' };
  if (/\d/.test(t)) return { error: 'Cipari nav atļauti' };
  if (ban) {
    const bad = words.find((w) => BANNED.has(w.toLowerCase().replace(/[^\p{L}]/gu, '')));
    if (bad) return { error: `„${bad}” ir krāsas nosaukums — izdomā ko citu!` };
  }
  return { text: t };
}

module.exports = function setupTonis({ ioServer, HOST_PIN, tour }) {
  const room = createRoom(ioServer, '/tonis', { HOST_PIN, teams: [] });
  const settings = { mode: 'classic', cluesEach: 1, memoryRounds: 6, guessSeconds: 45, showSeconds: 4, pickSeconds: 30, banColors: true, ideas: true };
  const G = { phase: 'lobby', plan: [], idx: 0, round: null, history: [], winner: null, notice: '', stats: {} };
  const stat = (id) => (P(id) ? (G.stats[id] = G.stats[id] || { name: P(id).name, exact: 0, near: 0, pins: 0, given: 0, giverRounds: 0, mem: null }) : null);
  const AWARD_DEFS = [
    { icon: '🎯', title: 'Snaipers', get: (s) => s.exact, fmt: (v) => v + '× tieši mērķī' },
    { icon: '🗣️', title: 'Mājienu meistars', get: (s) => (s.giverRounds ? s.given : null), fmt: (v) => v + ' ' + (v % 10 === 1 && v % 100 !== 11 ? 'žetons' : 'žetoni') + ' rāmī pēc viņa mājieniem' },
    { icon: '🧠', title: 'Fotogrāfiskā atmiņa', get: (s) => s.mem, min: 60, fmt: (v) => v + '% sakritība' },
    { icon: '🧲', title: 'Vienmēr tuvumā', get: (s) => (s.pins >= 4 ? Math.round((100 * s.near) / s.pins) : null), min: 40, fmt: (v) => v + '% žetonu blakus mērķim' },
  ];
  // phase: lobby | pick | guess1 | clue2 | guess2 | reveal | mshow | mpick | mreveal | end

  const P = (id) => room.players[id];
  const connected = () => room.order.filter((id) => P(id).connected);
  // Ja kāds atvienojas vai tiek izmests, pārējie jau var būt gatavi — turpinām paši
  function autoAdvance() {
    if (!G.round) return;
    if (G.round.kind === 'classic' && !P(G.round.giver) && ['pick', 'clue2'].includes(G.phase)) { next(); return; } // skaidrotājs izmests
    if (['guess1', 'guess2', 'mpick'].includes(G.phase) && allLocked()) setTimeout(() => {
      if (!['guess1', 'guess2', 'mpick'].includes(G.phase) || !allLocked()) return;
      if (G.phase === 'mpick') endMemory(); else endGuess();
      room.broadcast();
    }, 900);
  }
  room.onTeamsChanged = () => { // jaunajiem spēlētājiem — brīvs žetons
    const used = new Set(room.order.map((id) => P(id).emoji).filter(Boolean));
    for (const id of room.order) {
      const p = P(id);
      if (p.score == null) p.score = 0;
      if (!p.emoji) { p.emoji = EMOJI.find((e) => !used.has(e)) || EMOJI[room.order.indexOf(id) % EMOJI.length]; used.add(p.emoji); }
    }
    autoAdvance();
  };

  function buildPlan() {
    const ids = connected();
    const classic = [];
    for (let k = 0; k < settings.cluesEach; k++) for (const id of ids) classic.push({ kind: 'classic', giver: id });
    if (settings.mode === 'classic') return classic;
    if (settings.mode === 'memory') return Array.from({ length: settings.memoryRounds }, () => ({ kind: 'memory' }));
    const out = [];
    classic.forEach((r, i) => { out.push(r); if (i % 2 === 1) out.push({ kind: 'memory' }); });
    if (classic.length < 2) out.push({ kind: 'memory' });
    return out;
  }
  function pickOptions() { // 4 krāsas, kas ir tālu viena no otras
    const out = [];
    for (let tries = 0; out.length < 4 && tries < 500; tries++) {
      const i = Math.floor(Math.random() * Pal.cells.length);
      if (out.every((o) => Pal.dist(o, i) >= 5)) out.push(i);
    }
    return out;
  }
  const guessers = () => (G.round?.kind === 'classic' ? connected().filter((id) => id !== G.round.giver) : connected());

  function startRound() {
    room.clearTimer();
    const plan = G.plan[G.idx];
    if (!plan) return finish();
    if (plan.kind === 'classic' && !P(plan.giver)) { G.idx++; return startRound(); } // skaidrotājs izmests
    const R = { n: G.idx + 1, kind: plan.kind, giver: plan.giver || null, clues: [], aim: {}, picks: {}, locked: {}, rerolls: 0, results: null };
    G.round = R;
    if (R.kind === 'classic') {
      R.options = pickOptions();
      G.phase = 'pick';
    } else {
      R.mtarget = Pal.freeColor({ L: 0.42 + Math.random() * 0.46, k: 0.5 + Math.random() * 0.5, h: Math.random() * 360 });
      G.phase = 'mshow';
      room.fx('mshow');
      room.startTimer(settings.showSeconds, () => {
        G.phase = 'mpick';
        room.startTimer(settings.pickSeconds, endMemory);
      });
    }
  }
  function stage() { return G.phase === 'guess2' || G.phase === 'clue2' ? 2 : 1; }
  function allLocked() {
    const g = guessers();
    return g.length > 0 && g.every((id) => G.round.locked[id]);
  }
  function startGuess(n) {
    G.phase = 'guess' + n;
    for (const id of Object.keys(G.round.locked)) G.round.locked[id] = false;
    G.round.aim = {};
    room.fx('clue', { n });
    room.startTimer(settings.guessSeconds, endGuess);
  }
  function endGuess() {
    room.clearTimer();
    const R = G.round, n = G.phase === 'guess2' ? 2 : 1;
    for (const id of guessers()) {
      const picks = R.picks[id] || (R.picks[id] = []);
      if (!R.locked[id] && R.aim[id] != null) picks[n - 1] = R.aim[id]; // nepaspēja apstiprināt — ņemam to, kur pirksts bija
    }
    if (n === 1) { G.phase = 'clue2'; room.fx('pins', { n: 1 }); } else reveal();
  }
  function reveal() {
    const R = G.round, t = R.target;
    const results = [];
    let giverPts = 0;
    for (const [id, picks] of Object.entries(R.picks)) {
      if (!P(id)) continue;
      const pins = picks.map((cell, k) => (cell == null ? null : { cell, round: k + 1, pts: [3, 2, 1][Pal.dist(cell, t)] || 0 })).filter(Boolean);
      const pts = pins.reduce((s, x) => s + x.pts, 0);
      giverPts += pins.filter((x) => Pal.dist(x.cell, t) <= 1).length;
      P(id).score += pts;
      { const st = stat(id); if (st) for (const x of pins) { st.pins++; if (x.pts === 3) st.exact++; if (x.pts >= 2) st.near++; } }
      results.push({ pid: id, pts, pins });
    }
    if (P(R.giver)) { P(R.giver).score += giverPts; const st = stat(R.giver); st.given += giverPts; st.giverRounds++; }
    R.results = { list: results.sort((a, b) => b.pts - a.pts), giverPts };
    G.history.push({ kind: 'classic', hex: Pal.cells[t].hex, name: Pal.cellName(t), label: Pal.label(t), clues: R.clues, by: P(R.giver)?.name || '' });
    G.phase = 'reveal';
    room.fx('reveal');
  }
  function endMemory() {
    room.clearTimer();
    const R = G.round, results = [];
    for (const id of guessers()) {
      const pick = R.picks[id]?.[0] || R.aim[id];
      if (!pick) continue;
      const c = Pal.freeColor(pick);
      const pct = Pal.match(c.lab, R.mtarget.lab), pts = Pal.matchPoints(pct);
      P(id).score += pts;
      { const st = stat(id); if (st) st.mem = Math.max(st.mem ?? 0, pct); }
      results.push({ pid: id, hex: c.hex, pct, pts });
    }
    R.results = { list: results.sort((a, b) => b.pct - a.pct) };
    const t = R.mtarget;
    G.history.push({ kind: 'memory', hex: t.hex, name: Pal.name(t.L, t.C, t.h), clues: [], by: '' });
    G.phase = 'mreveal';
    room.fx('reveal');
  }
  function next() {
    G.idx++;
    if (G.idx >= G.plan.length) return finish();
    startRound();
  }
  function finish() {
    room.clearTimer();
    G.phase = 'end'; room.locked = false;
    const best = [...room.order].sort((a, b) => P(b).score - P(a).score)[0];
    G.winner = best || null;
    room.fx('fanfare');
  }

  const pub = (id) => ({ id, name: P(id).name, emoji: P(id).emoji, score: P(id).score || 0, connected: P(id).connected });
  // Beigu apbalvojumi + turnīra punkti
  function endInfo() {
    if (G.phase !== 'end') return { awards: null, tour: null };
    const aw = buildAwards(G.stats, AWARD_DEFS);
    if (!G.tourKey) G.tourKey = Date.now();
    const groups = tour ? tour.placeByScore(room.order.map((id) => ({ names: [P(id).name], score: P(id).score }))) : [];
    return { awards: aw, tour: tour ? tour.report('tonis', G.tourKey, { groups, awards: aw }) : null };
  }

  room.snapshot = (forHost) => {
    const R = G.round, ph = G.phase;
    let round = null;
    if (R) {
      const showPins1 = ['clue2', 'guess2', 'reveal'].includes(ph);
      const pins = [];
      if (R.kind === 'classic' && showPins1) {
        for (const [id, picks] of Object.entries(R.picks)) {
          if (!P(id)) continue;
          picks.forEach((cell, k) => { if (cell != null && (k === 0 || ph === 'reveal')) pins.push({ pid: id, cell, round: k + 1 }); });
        }
      }
      const revealed = ph === 'reveal' || ph === 'mreveal';
      round = {
        n: R.n, total: G.plan.length, kind: R.kind,
        giver: R.giver, giverName: P(R.giver)?.name || null,
        clues: R.clues, pins,
        locked: Object.keys(R.locked).filter((id) => R.locked[id]),
        guessers: guessers(),
        target: R.kind === 'classic'
          ? (revealed || forHost) && R.target != null ? { cell: R.target, hex: Pal.cells[R.target].hex, name: Pal.cellName(R.target), label: Pal.label(R.target) } : null
          : (revealed || forHost || ph === 'mshow') ? { hex: R.mtarget.hex, name: Pal.name(R.mtarget.L, R.mtarget.C, R.mtarget.h) } : null,
        options: forHost && ph === 'pick' ? R.options : undefined,
        results: revealed ? R.results : null,
      };
    }
    return {
      phase: ph, settings, modes: MODES, notice: forHost ? G.notice : undefined,
      players: room.order.map(pub),
      round, history: G.history, winner: G.winner, ...endInfo(),
      timer: room.timer(),
    };
  };
  room.private = (pid) => {
    const R = G.round, p = P(pid);
    if (!p) return {};
    const base = { emoji: p.emoji, score: p.score || 0, emojis: EMOJI, takenEmoji: room.order.map((id) => P(id).emoji) };
    if (!R) return base;
    if (R.kind === 'classic' && R.giver === pid) {
      const live = [];
      for (const [id, picks] of Object.entries(R.picks)) picks.forEach((cell, k) => { if (cell != null && P(id)) live.push({ pid: id, cell, round: k + 1 }); });
      return { ...base, role: 'giver', options: G.phase === 'pick' ? R.options : null, target: R.target ?? null, rerolls: R.rerolls, live };
    }
    return {
      ...base, role: 'guesser',
      picks: R.picks[pid] || [], aim: R.aim[pid] ?? null, locked: !!R.locked[pid],
      result: R.results ? R.results.list.find((x) => x.pid === pid) || null : null,
    };
  };

  room.onConnection = (socket, { hostOn }) => {
    const me = () => socket.data.playerId;
    socket.on('disconnect', () => setTimeout(() => { autoAdvance(); room.broadcast(); }, 100));
    const isGiver = () => socket.data.isHost || (G.round && G.round.giver === me());
    const on = (ev, fn) => socket.on(ev, (d, cb = () => {}) => { const r = fn(d) || {}; cb(r); room.broadcast(); });

    on('tonis:emoji', (e) => {
      const p = P(me());
      if (!p || !EMOJI.includes(e) || room.order.some((id) => id !== p.id && P(id).emoji === e)) return { error: 'Šo žetonu jau izvēlējies cits' };
      p.emoji = e;
    });
    on('tonis:reroll', () => {
      if (!isGiver() || G.phase !== 'pick' || G.round.rerolls >= 2) return;
      G.round.rerolls++; G.round.options = pickOptions();
    });
    on('tonis:clue1', ({ cell, text } = {}) => {
      if (!isGiver() || G.phase !== 'pick') return { error: 'Šobrīd tas nav iespējams' };
      if (!G.round.options.includes(cell)) return { error: 'Izvēlies krāsu' };
      const c = checkClue(text, 1, settings.banColors);
      if (c.error) return c;
      G.round.target = cell; G.round.clues = [c.text];
      startGuess(1);
    });
    on('tonis:clue2', ({ text } = {}) => {
      if (!isGiver() || G.phase !== 'clue2') return { error: 'Šobrīd tas nav iespējams' };
      const c = checkClue(text, 2, settings.banColors);
      if (c.error) return c;
      G.round.clues = [G.round.clues[0], c.text];
      startGuess(2);
    });
    // Minētāji: aim — kur šobrīd pirksts, lock — apstiprināts
    const canGuess = () => G.round && guessers().includes(me()) && !G.round.locked[me()];
    socket.on('tonis:aim', (cell) => {
      if (!canGuess() || !['guess1', 'guess2'].includes(G.phase)) return;
      if (Number.isInteger(cell) && cell >= 0 && cell < Pal.cells.length) G.round.aim[me()] = cell;
    });
    on('tonis:lock', (cell) => {
      if (!canGuess() || !['guess1', 'guess2'].includes(G.phase)) return;
      if (!(Number.isInteger(cell) && cell >= 0 && cell < Pal.cells.length)) return;
      const R = G.round, picks = R.picks[me()] || (R.picks[me()] = []);
      picks[stage() - 1] = cell; R.locked[me()] = true;
      room.fx('lock', { pid: me() });
      if (allLocked()) setTimeout(() => { if (['guess1', 'guess2'].includes(G.phase) && allLocked()) { endGuess(); room.broadcast(); } }, 900);
    });
    socket.on('tonis:maim', (c) => {
      if (!canGuess() || G.phase !== 'mpick' || !c) return;
      G.round.aim[me()] = { L: +c.L, k: +c.k, h: +c.h };
    });
    on('tonis:mlock', (c) => {
      if (!canGuess() || G.phase !== 'mpick' || !c) return;
      G.round.picks[me()] = [{ L: +c.L, k: +c.k, h: +c.h }]; G.round.locked[me()] = true;
      room.fx('lock', { pid: me() });
      if (allLocked()) setTimeout(() => { if (G.phase === 'mpick' && allLocked()) { endMemory(); room.broadcast(); } }, 900);
    });

    hostOn('host:settings', (s = {}) => {
      if (G.phase !== 'lobby' && G.phase !== 'end') return;
      if (MODES[s.mode]) settings.mode = s.mode;
      const num = (k, lo, hi) => { if (s[k] !== undefined && Number(s[k]) >= lo) settings[k] = Math.min(hi, Math.round(Number(s[k]))); };
      num('cluesEach', 1, 5); num('memoryRounds', 1, 30); num('guessSeconds', 10, 180); num('showSeconds', 1, 15); num('pickSeconds', 10, 120);
      if (s.banColors !== undefined) settings.banColors = !!s.banColors;
      if (s.ideas !== undefined) settings.ideas = !!s.ideas;
    });
    hostOn('host:start', () => {
      G.notice = '';
      if (settings.mode !== 'memory' && connected().length < 2) { G.notice = 'Klasiskajam režīmam vajag vismaz 2 spēlētājus.'; return; }
      if (!connected().length) { G.notice = 'Vēl neviens nav pievienojies.'; return; }
      for (const id of room.order) P(id).score = 0;
      Object.assign(G, { plan: buildPlan(), idx: 0, history: [], winner: null, stats: {}, tourKey: Date.now() });
      room.locked = true;
      startRound();
    });
    hostOn('host:score', ({ id, delta } = {}) => { const p = P(id); if (p) p.score = (p.score || 0) + (Number(delta) || 0); });
    hostOn('host:endGuess', () => {
      if (['guess1', 'guess2'].includes(G.phase)) endGuess();
      else if (G.phase === 'mpick') endMemory();
      else if (G.phase === 'mshow') { G.phase = 'mpick'; room.startTimer(settings.pickSeconds, endMemory); }
    });
    hostOn('host:skip', () => { if (G.round && G.phase !== 'end' && G.phase !== 'lobby') next(); });
    hostOn('host:next', () => { if (['reveal', 'mreveal'].includes(G.phase)) next(); });
    hostOn('host:end', () => { if (G.phase !== 'lobby') finish(); });
    hostOn('host:reset', () => {
      room.clearTimer(); room.locked = false;
      Object.assign(G, { phase: 'lobby', plan: [], idx: 0, round: null, history: [], winner: null, notice: '' });
      for (const id of room.order) P(id).score = 0;
    });
  };

  room.status = () => ({ players: connected().length, phase: G.phase });
  return room;
};
module.exports.checkClue = checkClue;
