// 🛠️ Admin panelis: testa režīms ar botiem.
// Boti ir parasti Socket.IO klienti, kas pieslēdzas šim pašam serverim (127.0.0.1) kā spēlētāji —
// tātad spēles kods tos neatšķir no cilvēkiem. Vadītāja autopilots ir klients ar vadītāja PIN,
// kas pats spiež "Tālāk", sāk raundus, vērtē atbildes u.tml.
// Piekļuve: tikai ar sākuma lapas paroles sīkfailu (tāpat kā hub lapai).
const { io: connect } = require('socket.io-client');

const NAMES = ['Anna', 'Jānis', 'Ilze', 'Pēteris', 'Laura', 'Mārtiņš', 'Elīna', 'Kārlis', 'Zane', 'Edgars', 'Līga', 'Raivis', 'Dace', 'Ojārs', 'Sanita', 'Toms', 'Inese', 'Valdis', 'Marta', 'Gints'];
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const rint = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const chance = (p) => Math.random() < p;
const SPEEDS = { fast: 0.25, normal: 1, slow: 2 };

let Pal = null;
try { Pal = require('./public/tonis/palette.js'); } catch { /* nav kritiski */ }

// ---------- Katras spēles boti un autopilots ----------
// bot(b, S, P, H): b.when(atslēga, ms) → true vienreiz, kad situācija ilgusi ms; b.emit(...) — darbība.
// S — publiskais stāvoklis, P — bota personīgais, H — vadītāja (pilnais) stāvoklis, ja pieejams.
// host(h, S): tas pats vadītāja autopilotam.
const lobbyTeams = (b, S) => {
  // komandu spēlēs bots pats izvēlas mazāko komandu
  if (!S || !Array.isArray(S.teams) || !Array.isArray(S.unassigned) || !S.unassigned.some((u) => u.id === b.id)) return;
  const t = [...S.teams].sort((x, y) => (x.members?.length || 0) - (y.members?.length || 0))[0];
  if (t && b.when('team', rint(400, 2500))) b.emit('player:team', t.id);
};
const teamLobby = (h, S, min = 2) => {
  const n = (S.teams || []).reduce((a, t) => a + (t.members || []).filter((m) => m.connected).length, 0);
  const empty = (S.teams || []).some((t) => !(t.members || []).length);
  if ((S.unassigned || []).length || (empty && n >= 2)) { if (h.when('auto' + (S.unassigned || []).length + n, 1500)) h.emit('host:autoTeams'); return; }
  if (n >= min && (S.teams || []).filter((t) => (t.members || []).length).length >= 2 && h.when('start' + n, 2500)) h.emit('host:start');
};

const GAMES = {
  jeopardy: {
    name: 'Viktorīna', icon: '❓', min: 1, max: 12, autopilot: true,
    quick: null,
    bot(b, S) {
      const me = b.id, c = S.current;
      if (S.phase === 'question' && S.buzzOpen && !S.buzzed && !(S.lockedOut || []).includes(me)) {
        if (b.when(`buzz${c?.c}.${c?.q}.${(S.lockedOut || []).length}`, rint(500, 2600)) && chance(0.6)) b.emit('player:buzz');
      }
      if (S.phase === 'dd_wager' && S.dd?.playerId === me && b.when('dd' + c?.c + c?.q, 1500)) {
        const my = S.players.find((p) => p.id === me);
        b.emit('player:ddWager', rint(0, Math.max(my?.score || 0, S.maxBoardValue || 500)));
      }
      if (S.phase === 'final_wager' && b.when('fw', rint(800, 3000))) {
        const my = S.players.find((p) => p.id === me);
        b.emit('player:finalWager', rint(0, Math.max(0, my?.score || 0)));
      }
      if (S.phase === 'final_q' && b.when('fa', rint(1500, 5000))) b.emit('player:finalAnswer', rnd(['Rīga', 'Nezinu', 'Daugava', 'Kārlis Ulmanis', '1918', 'Gaujas tilts']));
    },
    host(h, S) {
      const c = S.current, k = c ? `${S.boardRound}.${c.c}.${c.q}` : '';
      const players = (S.players || []).filter((p) => p.connected);
      if (S.phase === 'lobby') { if (players.length && h.when('start' + players.length, 2500)) h.emit('host:start'); return; }
      if (S.phase === 'board') {
        const free = [];
        (S.categories || []).forEach((cat, ci) => cat.questions.forEach((q, qi) => { if (!q.used) free.push({ c: ci, q: qi }); }));
        if (!free.length) {
          if (h.when('boardDone' + S.boardRound, 2500)) h.emit(S.hasRound2 && S.boardRound !== 2 ? 'host:round2' : S.hasFinal ? 'host:finalStart' : 'host:end');
          return;
        }
        if (h.when('pick' + S.boardRound + free.length, 2200)) h.emit('host:select', rnd(free));
        return;
      }
      if (S.phase === 'question') {
        if (S.buzzed) { if (h.when(`judge${k}.${S.buzzSeq}.${S.buzzed}`, 2600)) h.emit(chance(0.5) ? 'host:correct' : 'host:wrong'); return; }
        if (!S.buzzOpen) { if (h.when(`open${k}.${(S.lockedOut || []).length}`, 2500)) h.emit('host:openBuzz'); return; }
        if (h.when(`nobody${k}.${(S.lockedOut || []).length}`, 9000)) h.emit('host:reveal');
        return;
      }
      if (S.phase === 'reveal') { if (h.when('rev' + k, 3500)) h.emit('host:toBoard'); return; }
      const F = S.final;
      if (S.phase === 'final_wager' && h.when('fq', 5000)) h.emit('host:finalQuestion');
      if (S.phase === 'final_q' && h.when('fstop', 8000)) h.emit('host:finalStopTime');
      if (S.phase === 'final_judge' && F) {
        const todo = (F.results || []).find((r) => r.judged == null)?.id;
        if (todo) { if (h.when('fj' + todo, 2000)) h.emit('host:finalMark', { id: todo, correct: chance(0.5) }); }
        else if (!F.answerShown) { if (h.when('fans', 2000)) h.emit('host:finalShowAnswer'); }
        else if (h.when('fend', 4000)) h.emit('host:end');
      }
    },
  },

  dziesmas: {
    name: 'Uzmini dziesmu', icon: '🎵', min: 1, max: 20, autopilot: false,
    note: 'Mūziku atskaņo TV ar Spotify, tāpēc vadītāja autopilota nav — vadi spēli pats, boti spiedīs pogu un minēs.',
    bot(b, S) {
      if (S.phase === 'lobby') lobbyTeams(b, S);
      const R = S.round;
      if (!R) return;
      const myTeam = (S.teams || []).find((t) => (t.members || []).some((m) => m.id === b.id))?.id;
      const k = `${S.roundNo}.${R.stage}.${(R.locked || []).length}`;
      if (S.phase === 'round' && R.buzzOpen && !R.buzzed && myTeam && !(R.locked || []).includes(myTeam) && b.when('buzz' + k, rint(1500, 6000)) && chance(0.35)) { b.myBuzz = S.roundNo; b.emit('player:buzz'); }
      if (S.phase === 'round' && R.buzzed && R.buzzed === myTeam && b.myBuzz === S.roundNo && !R.answer && b.when('ans' + k, rint(2500, 5000))) {
        b.emit('player:answer', { title: rnd(['Saule, Pērkons, Daugava', 'Nezinu', 'Bohemian Rhapsody', 'Dziesma']), artist: rnd(['Prāta Vētra', 'Queen', 'Nezinu', 'Raimonds Pauls']) });
      }
      if (S.phase === 'reveal' && R.year?.open && myTeam && !R.year.guesses?.[myTeam] && b.when('year' + S.roundNo, rint(1500, 5000))) b.emit('player:year', rint(1965, 2024));
    },
  },

  alias: {
    name: 'Alias', icon: '💬', min: 2, max: 20, autopilot: true,
    quick: { roundSeconds: 20, boardSize: 12 },
    bot(b, S, P) {
      if (S.phase === 'lobby') return lobbyTeams(b, S);
      if (P?.role !== 'explainer') return;
      const R = S.round;
      if (S.phase === 'ready' && b.when('ready' + S.turnTeam + R?.explainer, 1800)) b.emit('alias:start');
      if (S.phase === 'round' && P.word && b.when('w' + P.word, rint(1400, 4200))) {
        if (chance(0.75)) b.emit('alias:ok', R?.special === 'all' ? rnd(S.teams).id : R?.teamId); else b.emit('alias:skip');
      }
      if (S.phase === 'last' && b.when('last', 2000)) b.emit('alias:last', chance(0.6) ? rnd(S.teams).id : null);
    },
    host(h, S) {
      if (S.phase === 'lobby') return teamLobby(h, S);
      if (S.phase === 'ready' && S.round && !S.round.explainer && h.when('noexp', 1500)) h.emit('host:nextExplainer');
      if (S.phase === 'review' && h.when('rev' + S.round?.teamId + (S.round?.words || []).length, 3500)) h.emit('host:confirmReview');
      if (S.phase === 'move' && h.when('move' + JSON.stringify(S.pos), 3500)) h.emit('host:next');
    },
  },

  memais: {
    name: 'Mēmais šovs', icon: '🤫', min: 2, max: 20, autopilot: true,
    quick: { roundSeconds: 20, roundsPerTeam: 1, threeWords: 8 },
    bot(b, S, P) {
      if (S.phase === 'lobby') return lobbyTeams(b, S);
      if (P?.role !== 'actor') return;
      if (S.phase === 'ready' && b.when('ready' + S.turn, 1800)) b.emit('mem:start');
      if (S.phase === 'round' && P.word && b.when('w' + (P.word.w || P.word), rint(2000, 5000))) {
        if (chance(0.7)) b.emit('mem:ok', P.side); else b.emit('mem:skip');
      }
    },
    host(h, S) {
      if (S.phase === 'lobby') return teamLobby(h, S);
      if (S.phase === 'review' && h.when('rev' + S.turn, 3500)) h.emit('host:confirmReview');
      if (S.phase === 'stage' && h.when('stage' + S.stage, 4000)) h.emit('host:nextStage');
    },
  },

  tonis: {
    name: 'Tonis', icon: '🎨', min: 2, max: 20, autopilot: true,
    quick: { guessSeconds: 20, pickSeconds: 15, memoryRounds: 3 },
    bot(b, S, P, H) {
      const R = S.round; if (!R || !P) return;
      const CLUE = ['jūra', 'saule', 'meža', 'ogas', 'smiltis', 'debesis', 'vīns', 'ugunskurs', 'pūpols', 'ledus', 'šokolāde', 'lavanda', 'citrons', 'rūsa', 'migla'];
      if (P.role === 'giver') {
        if (S.phase === 'pick' && P.options?.length && b.when('pick' + R.n + (b.tries || 0), 2500)) {
          b.emit('tonis:clue1', { cell: P.options[0], text: rnd(CLUE) }, (r) => { if (r?.error) b.tries = (b.tries || 0) + 1; });
        }
        if (S.phase === 'clue2' && b.when('clue2' + R.n + (b.tries || 0), 2500)) {
          b.emit('tonis:clue2', { text: rnd(CLUE) + ' ' + rnd(CLUE) }, (r) => { if (r?.error) b.tries = (b.tries || 0) + 1; });
        }
        return;
      }
      if (['guess1', 'guess2'].includes(S.phase) && (R.guessers || []).includes(b.id) && !P.locked && b.when('g' + S.phase + R.n, rint(2000, 7000))) {
        // bots "redz" mērķi caur vadītāja stāvokli, bet trāpa ar nejaušu kļūdu
        const total = Pal ? Pal.cells.length : 480;
        let cell = rint(0, total - 1);
        const t = H?.round?.target?.cell;
        if (Pal && t != null && chance(0.8)) {
          const r = rint(0, 7), near = Pal.cells.map((_, i) => i).filter((i) => Pal.dist(i, t) <= r);
          if (near.length) cell = rnd(near);
        }
        b.emit('tonis:aim', cell); b.emit('tonis:lock', cell);
      }
      if (S.phase === 'mpick' && (R.guessers || []).includes(b.id) && !P.locked && b.when('m' + R.n, rint(2000, 6000))) {
        b.emit('tonis:mlock', { L: 0.42 + Math.random() * 0.46, k: 0.5 + Math.random() * 0.5, h: Math.random() * 360 });
      }
    },
    host(h, S) {
      const n = (S.players || []).filter((p) => p.connected).length;
      if (S.phase === 'lobby' && n >= 2 && h.when('start' + n, 2500)) h.emit('host:start');
      if (['reveal', 'mreveal'].includes(S.phase) && h.when('next' + S.round?.n + S.phase, 5000)) h.emit('host:next');
    },
  },

  kurmis: {
    name: 'Kurmis', icon: '🕵️', min: 5, max: 10, autopilot: true,
    quick: { discuss: 0, lastWords: false },
    bot(b, S, P) {
      if (!P?.inGame) return;
      const me = b.id, alive = (S.seats || []).filter((x) => x.alive), evil = P.team === 'network' || P.role === 'double';
      if (S.phase === 'roles' && !P.ready && b.when('ready', rint(1000, 3000))) b.emit('km:ready');
      if (!P.alive) return;
      const r = S.round;
      if (S.phase === 'nominate' && S.director === me) {
        const ok = alive.filter((x) => x.id !== me && !x.termLimited);
        if (ok.length && b.when('nom' + r + (b.tries || 0), rint(1500, 4000))) b.emit('km:nominate', rnd(ok).id, (res) => { if (res?.error) b.tries = (b.tries || 0) + 1; });
      }
      if (S.phase === 'vote' && P.myVote === undefined && b.when('vote' + r + S.deputy, rint(800, 3000))) b.emit('km:vote', chance(0.65));
      const want = evil ? 'N' : 'P';
      if (S.phase === 'legislate1' && P.hand?.length === 3 && b.when('d1' + r, rint(1500, 3500))) {
        // atmet kārti, kuru negrib (ar nelielu nejaušību)
        let i = P.hand.findIndex((c) => c !== want); if (i < 0 || chance(0.2)) i = rint(0, 2);
        b.emit('km:discard1', i);
      }
      if (S.phase === 'legislate2' && S.deputy === me && P.hand?.length === 2 && b.when('en' + r, rint(1500, 3500))) {
        let i = P.hand.indexOf(want); if (i < 0 || chance(0.15)) i = rint(0, 1);
        b.emit('km:enact', i);
      }
      if (S.phase === 'veto' && S.director === me && b.when('veto' + r, 2000)) b.emit('km:vetoAnswer', chance(0.5));
      if (S.phase === 'power' && S.director === me) {
        if (S.power === 'investigate' && P.inv) { if (b.when('inv' + r, 3000)) b.emit('km:invDone'); return; }
        const ok = alive.filter((x) => x.id !== me && !(S.investigated || []).includes(x.id));
        if (ok.length && b.when('pw' + r + (b.tries || 0), rint(2000, 4000))) b.emit('km:power', rnd(ok).id, (res) => { if (res?.error) b.tries = (b.tries || 0) + 1; });
      }
      if (S.phase === 'lastwords' && S.lw?.id === me && !S.lw.text && b.when('lw', 2500)) b.emit('km:lastWords', rnd(['Es biju nevainīgs!', 'Jūs to nožēlosiet…', 'Meklējiet tālāk!']));
      if ((S.phase === 'enacted' || S.phase === 'failed') && S.director === me && b.when('next' + r + S.phase, rint(3500, 5500))) b.emit('km:next');
    },
    host(h, S) {
      const n = (S.players || []).filter((p) => p.connected).length;
      if (S.phase === 'lobby' && n >= 5 && h.when('start' + n, 2500)) h.emit('host:start');
      if (S.phase === 'roles' && h.when('roles', 25000)) h.emit('host:skipReady');
      if (['enacted', 'failed', 'lastwords'].includes(S.phase) && h.when('next' + S.round + S.phase, 8000)) h.emit('host:next');
    },
  },

  blefs: {
    name: 'Blefs', icon: '🃏', min: 2, max: 12, autopilot: true,
    quick: { react: 5 },
    bot(b, S, P) {
      if (!P) return;
      const me = b.id, key = `${S.turnNo}.${S.phase}`;
      if (S.phase === 'turn' && S.turn === me && b.when('act' + key + (b.tries || 0), rint(1500, 4000))) {
        const my = S.seats.find((x) => x.id === me), others = S.seats.filter((x) => !x.out && x.id !== me);
        let opts = ['income', 'aid', 'tax', 'fee', 'swap', 'search', 'steal'];
        if (my.coins >= 3) opts.push('hit', 'hit');
        if (my.coins >= 7) opts.push('coup', 'coup');
        if (my.coins >= 10) opts = ['coup'];
        let action = rnd(opts), target = rnd(others)?.id;
        if (action === 'steal') { const t = others.filter((x) => x.coins > 0); if (!t.length) action = 'income'; else target = rnd(t).id; }
        b.emit('bf:act', { action, target }, (r) => { if (r?.error) b.emit('bf:act', { action: 'income' }); });
      }
      if (S.phase === 'react' && P.canReact && b.when('re' + key + JSON.stringify(S.p || ''), rint(1200, 3500))) {
        const x = Math.random();
        if (P.canChallenge && x < 0.25) b.emit('bf:challenge');
        else if (P.blockWith?.length && x < 0.5) b.emit('bf:block', rnd(P.blockWith));
        else b.emit('bf:pass');
      }
      if (S.phase === 'lose' && S.lose?.pid === me && b.when('lose' + key, 1800)) { const i = (P.cards || []).findIndex((c) => !c.lost); b.emit('bf:lose', i); }
      if (S.phase === 'exchange' && P.ex && b.when('ex' + key, 2000)) b.emit('bf:swap', P.ex.options.map((_, i) => i).sort(() => Math.random() - 0.5).slice(0, P.ex.keep));
      if (S.phase === 'search' && P.srch && b.when('sr' + key, 2000)) b.emit('bf:search', chance(0.5));
    },
    host(h, S) {
      const n = (S.players || []).filter((p) => p.connected).length;
      if (S.phase === 'lobby' && n >= 2 && h.when('start' + n, 2500)) h.emit('host:start');
    },
  },

  vs: {
    name: 'Vīrieši pret sievietēm', icon: '⚔️', min: 2, max: 30, autopilot: true,
    quick: { answer: 6, duel: 6, poll: 6, bid: 5, name: 10, zib: 10, team: 8, ping: 4, rounds: 4 },
    bot(b, S, P) {
      if (S.phase === 'lobby') return lobbyTeams(b, S);
      const I = S.it; if (S.phase !== 'play' || !I) return;
      const k = S.roundNo + '-' + S.idx + (I.stage || '');
      if (S.type === 'izsole') { if (I.stage === 'bid' && b.when('bid' + k, rint(1000, 3000)) && chance(0.5)) b.emit('vs:bid', rint(2, 7)); return; }
      if (S.type === 'finals') {
        if (I.stage === 'bet' && b.when('fb' + k, rint(1000, 4000))) b.emit('vs:fbet', rint(0, 3));
        if (I.stage === 'answer' && b.when('fa' + k, rint(1500, 5000))) b.emit('vs:fans', rint(0, 3));
        return;
      }
      if (S.settings?.jokers && b.when('jk' + k, rint(1000, 3000)) && chance(0.06)) b.emit('vs:joker', rnd(['x2', 'shield', 'half']));
      if (S.type === 'zibens') { if (P?.zq && b.when('z' + k + P.zq.s, rint(2100, 3500))) b.emit('vs:zib', { a: rint(0, 3), s: P.zq.s }); return; }
      if (S.type === 'padome') { if (b.when('pd' + k, rint(1000, 5000)) && chance(0.6)) b.emit('vs:team', rint(5, 2000)); return; }
      if (S.type === 'pingpongs') return;
      if (S.type === 'duelis' && I.stage !== 'go') return;
      if (P?.mine === undefined && b.when('a' + k, rint(800, 4000))) b.emit('vs:answer', S.type === 'prognoze' ? rint(0, 1) : rint(0, 3));
    },
    host(h, S) {
      if (S.phase === 'lobby') return teamLobby(h, S);
      const I = S.it, k = S.roundNo + '-' + S.idx + (I?.stage || '');
      if (S.phase === 'intro' && h.when('intro' + S.roundNo, 2500)) h.emit('host:next');
      if (S.phase === 'play' && S.type === 'izsole' && I.stage === 'name' && h.when('tick' + k + I.count, 1500)) { if (I.count < I.bid + 1 && chance(0.7)) h.emit('host:extra', 1); else h.emit('host:reveal'); }
      if (S.phase === 'play' && S.type === 'pingpongs' && h.when('ping' + k + I.n, 1800)) h.emit('host:ping', chance(0.8) ? 1 : 0);
      if (S.phase === 'play' && h.when('rv' + k, 12000)) h.emit('host:reveal');
      if (S.phase === 'reveal' && h.when('next' + k, 3000)) h.emit('host:next');
    },
  },
  pilseta: {
    name: 'Pilsētas noslēpums', icon: '🌘', min: 5, max: 15, autopilot: true,
    quick: { night: 20, vote: 6 },
    bot(b, S, P) {
      if (!P) return;
      const me = b.id;
      if (S.phase === 'night' && P.prompt && !P.prompt.done && b.when('night' + S.nightNo, rint(1500, 6000))) {
        b.emit('pn:choose', [...P.prompt.options].sort(() => Math.random() - 0.5).slice(0, P.prompt.n), () => {});
      }
      if (S.phase === 'day') {
        const targets = (S.seats || []).filter((x) => x.alive && !x.nominated && x.id !== me);
        if (P.canNominate && targets.length && b.when('nom' + S.dayNo + (S.seats || []).filter((x) => x.nominated).length, rint(3000, 12000)) && chance(0.35)) b.emit('pn:nominate', rnd(targets).id, () => {});
        if (P.hunter?.can && b.when('hunt' + S.dayNo, rint(4000, 15000)) && chance(0.3)) b.emit('pn:shoot', rnd(targets.length ? targets : [{ id: me }]).id, () => {});
      }
      if (S.phase === 'vote' && S.nom?.stage === 'voting' && P.vote && P.vote.mine === undefined && b.when('vote' + S.dayNo + S.nom.target, rint(800, 3500))) b.emit('pn:vote', chance(0.55), () => {});
    },
    host(h, S) {
      const n = (S.players || []).filter((p) => p.connected).length;
      if (S.phase === 'lobby' && n >= 5 && h.when('start' + n, 2500)) h.emit('host:start');
      if (S.phase === 'dawn' && h.when('dawn' + S.nightNo, 5000)) h.emit('host:dawnEnd');
      if (S.phase === 'day' && h.when('day' + S.dayNo + (S.seats || []).filter((x) => x.nominated).length, 20000)) h.emit('host:dayEnd');
    },
  },
};

// ---------- Pārvaldnieks ----------
module.exports = function setupAdmin({ ioServer, PORT, HOST_PIN, hubOkHeaders, tour }) {
  const base = `http://127.0.0.1:${PORT}`;
  const nsp = ioServer.of('/admin');
  const M = {}; // game -> { bots: [], host, H (vadītāja stāvoklis), auto, speed, log: [] }
  let lastAdmin = Date.now();

  const g = (id) => (M[id] = M[id] || { bots: [], host: null, H: null, auto: false, speed: 'normal', log: [], tick: null });
  const log = (game, text) => { const G = g(game); G.log.push({ t: Date.now(), text }); if (G.log.length > 80) G.log.shift(); };
  if (tour) tour.skip = (game) => g(game).bots.length > 0; // testa spēles neieskaita turnīrā

  // "when" — darbība notiek vienreiz, kad situācija (atslēga) ir nemainīga ms laikā; ja nekas nemainās vēl 10 s — mēģina vēlreiz
  function makeWhen(speedOf) {
    const seen = new Map(); // atslēga -> { since, fired, last }
    return (key, ms) => {
      const now = Date.now();
      for (const [k, v] of seen) if (now - v.last > 3000) seen.delete(k); // situācija beigusies
      let e = seen.get(key);
      if (!e) seen.set(key, (e = { since: now, fired: 0, last: now }));
      e.last = now;
      const wait = ms * SPEEDS[speedOf()];
      if (e.fired) { if (now - e.fired < 10000 + wait) return false; }
      else if (now - e.since < wait) return false;
      e.fired = now;
      return true;
    };
  }

  function ensureHost(game) {
    const G = g(game);
    if (G.host) return G.host;
    const s = connect(`${base}/${game}`, { transports: ['websocket'], forceNew: true });
    const h = { s };
    h.when = makeWhen(() => G.speed);
    h.emit = (...a) => { log(game, '🎙️ ' + a[0].replace('host:', 'vadītājs: ') + (a[1] !== undefined && typeof a[1] !== 'function' ? ' ' + JSON.stringify(a[1]).slice(0, 40) : '')); s.emit(...a); };
    s.on('connect', () => s.emit('host:auth', HOST_PIN, () => {}));
    s.on('state', (st) => { G.H = st; });
    G.host = h;
    ensureTick(game);
    return h;
  }

  function ensureTick(game) {
    const G = g(game);
    if (G.tick) return;
    G.tick = setInterval(() => {
      const def = GAMES[game];
      for (const b of G.bots) {
        if (!b.S || !b.id) continue;
        try { def.bot(b, b.S, b.P, G.H); } catch (e) { log(game, '⚠️ ' + b.name + ': ' + e.message); }
      }
      if (G.auto && def.host && G.H && G.host) { try { def.host(G.host, G.H); } catch (e) { log(game, '⚠️ autopilots: ' + e.message); } }
    }, 250);
  }

  function takenNames(game) {
    const H = g(game).H;
    const list = H ? (H.players || []).map((p) => p.name).concat((H.teams || []).flatMap((t) => (t.members || []).map((m) => m.name)), (H.unassigned || []).map((u) => u.name), (H.seats || []).map((x) => x.name)) : [];
    return new Set(list.filter(Boolean).map((n) => n.toLowerCase()));
  }

  function addBot(game) {
    const G = g(game), def = GAMES[game];
    ensureHost(game);
    const taken = takenNames(game);
    for (const b of G.bots) taken.add(b.name.toLowerCase());
    let name = NAMES.map((n) => 'Bots ' + n).find((n) => !taken.has(n.toLowerCase()));
    for (let i = 2; !name; i++) { const n = 'Bots ' + i; if (!taken.has(n.toLowerCase())) name = n; }
    const s = connect(`${base}/${game}`, { transports: ['websocket'], forceNew: true });
    const b = { s, name, id: null, token: null, S: null, P: null };
    b.when = makeWhen(() => G.speed);
    b.emit = (...a) => {
      if (!/aim|team/.test(a[0])) log(game, `🤖 ${name}: ${a[0].split(':').pop()}${a[1] !== undefined && typeof a[1] !== 'function' ? ' ' + JSON.stringify(a[1]).slice(0, 40) : ''}`);
      s.emit(...a);
    };
    s.on('connect', () => s.emit('player:join', { name, token: b.token }, (r) => {
      if (r?.error) { log(game, `⚠️ ${name}: ${r.error}`); return; }
      b.id = r.id; b.token = r.token;
    }));
    s.on('state', (st) => { b.S = st; });
    s.on('private', (p) => { b.P = p; });
    s.on('kicked', () => removeBot(game, b, true));
    G.bots.push(b);
    log(game, `➕ ${name} pievienojas`);
    if (G.bots.length > def.max) log(game, `ℹ️ Šajā spēlē parasti ir ne vairāk kā ${def.max} spēlētāji`);
  }

  function removeBot(game, b, kicked = false) {
    const G = g(game);
    if (!G.bots.includes(b)) return;
    G.bots = G.bots.filter((x) => x !== b);
    if (!kicked && b.id && G.host) G.host.s.emit('host:kick', b.id);
    setTimeout(() => b.s.close(), 300);
    log(game, `➖ ${b.name} ${kicked ? 'izmests' : 'noņemts'}`);
  }

  function removeAll(game) { for (const b of [...g(game).bots]) removeBot(game, b); g(game).auto = false; } // bez botiem autopilots nedrīkst vadīt īstu cilvēku spēli

  function quick(game) {
    const q = GAMES[game].quick;
    if (!q) return;
    ensureHost(game).emit('host:settings', q);
  }

  function summary() {
    const out = {};
    for (const [id, def] of Object.entries(GAMES)) {
      const G = g(id), H = G.H;
      const botIds = new Set(G.bots.map((b) => b.id));
      let people = [];
      if (H) {
        if (Array.isArray(H.players)) people = H.players;
        else if (Array.isArray(H.teams)) people = [...H.teams.flatMap((t) => t.members || []), ...(H.unassigned || []).map((u) => ({ ...u, connected: true }))];
      }
      out[id] = {
        name: def.name, icon: def.icon, min: def.min, max: def.max, canAuto: !!def.host, note: def.note || null, hasQuick: !!def.quick,
        phase: H ? H.phase : null, auto: G.auto, speed: G.speed, notice: H?.notice || null,
        bots: G.bots.map((b) => ({ key: b.name, name: b.name, id: b.id, ready: !!b.id })),
        humans: people.filter((p) => !botIds.has(p.id) && p.connected !== false).map((p) => ({ id: p.id, name: p.name })),
        log: G.log.slice(-40),
      };
    }
    return { games: out, tour: tour ? tour.status().on : false };
  }

  nsp.use((socket, next) => (hubOkHeaders(socket.handshake.headers) ? next() : next(new Error('locked'))));
  nsp.on('connection', (socket) => {
    lastAdmin = Date.now();
    // lai pārskatā uzreiz redzams spēļu stāvoklis, pieslēdzamies visām spēlēm kā vadītājs (tikai skatāmies)
    for (const id of Object.keys(GAMES)) ensureHost(id);
    const send = () => socket.emit('admin:state', summary());
    send();
    const iv = setInterval(send, 1000);
    socket.on('disconnect', () => clearInterval(iv));
    const on = (ev, fn) => socket.on(ev, (d) => {
      lastAdmin = Date.now();
      if (!d || typeof d !== 'object') d = {};
      const game = d.game;
      if (game !== undefined && !GAMES[game]) return;
      try { fn(d); } catch (e) { console.error('admin', ev, e); }
      setTimeout(send, 150);
    });

    on('admin:addBots', ({ game, n = 1 }) => { const k = Math.max(1, Math.min(15, Math.round(+n) || 1)); for (let i = 0; i < k; i++) addBot(game); });
    on('admin:removeBot', ({ game, name }) => { const b = g(game).bots.find((x) => x.name === name); if (b) removeBot(game, b); });
    on('admin:removeBots', ({ game }) => removeAll(game));
    on('admin:kick', ({ game, id }) => { if (typeof id === 'string') { ensureHost(game).emit('host:kick', id); } });
    on('admin:auto', ({ game, on: v }) => { if (GAMES[game].host) { g(game).auto = !!v; log(game, v ? '▶️ Autopilots ieslēgts' : '⏸️ Autopilots izslēgts'); } });
    on('admin:speed', ({ game, speed }) => { if (SPEEDS[speed]) g(game).speed = speed; });
    on('admin:quick', ({ game }) => { quick(game); log(game, '⚡ Ātrie iestatījumi'); });
    on('admin:start', ({ game }) => ensureHost(game).emit('host:start'));
    on('admin:end', ({ game }) => ensureHost(game).emit('host:end'));
    on('admin:reset', ({ game }) => ensureHost(game).emit(game === 'jeopardy' ? 'host:resetGame' : 'host:reset'));
    // Viss vienā pogā: atiestata, uzliek ātros iestatījumus, papildina ar botiem līdz n un ieslēdz autopilotu
    on('admin:test', ({ game, n }) => {
      const G = g(game), def = GAMES[game];
      const target = Math.max(def.min, Math.min(def.max, Math.round(+n) || def.min));
      ensureHost(game).emit(game === 'jeopardy' ? 'host:resetGame' : 'host:reset');
      if (def.quick) quick(game);
      const have = G.bots.length + summary().games[game].humans.length;
      for (let i = have; i < target; i++) addBot(game);
      if (def.host) G.auto = true;
      log(game, `🧪 Testa spēle: ${target} spēlētāji${def.host ? ', autopilots ieslēgts' : ''}`);
    });
    on('admin:stopAll', () => { for (const id of Object.keys(GAMES)) { removeAll(id); g(id).auto = false; } });
  });

  // Aizmirsti boti nedzīvo mūžīgi: 3 h bez admin darbībām → visi boti atvienojas
  setInterval(() => {
    if (Date.now() - lastAdmin < 3 * 3600 * 1000) return;
    for (const id of Object.keys(GAMES)) { if (g(id).bots.length) removeAll(id); g(id).auto = false; }
  }, 5 * 60 * 1000).unref();

  return { GAMES };
};
