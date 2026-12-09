// 🏆 Vakara turnīrs: visu spēļu rezultāti vienā kopējā tabulā.
// Spēles, beidzoties, ziņo vietas (tour.report), un šeit tās pārvēršas turnīra punktos.
// Spēlētājus sasaista pēc vārda (bez reģistrācijas); vadītājs var apvienot vārdus un labot punktus.
const str = (v) => (v == null ? '' : String(v).trim());
const keyOf = (name) => str(name).toLowerCase().replace(/\s+/g, ' ');

const GAMES = {
  jeopardy: { name: 'Viktorīna', icon: '🧠' },
  dziesmas: { name: 'Uzmini dziesmu', icon: '🎵' },
  alias: { name: 'Alias', icon: '🗣️' },
  memais: { name: 'Mēmais šovs', icon: '🎭' },
  tonis: { name: 'Tonis', icon: '🎨' },
  kurmis: { name: 'Kurmis', icon: '🕵️' },
  blefs: { name: 'Blefs', icon: '🃏' },
  pilseta: { name: 'Pilsētas noslēpums', icon: '🌘' },
};

// Komandas/spēlētājus ar punktiem pārvērš vietās (vienādi punkti → viena vieta)
function placeByScore(list) {
  const sorted = list.filter((x) => x.names.length).sort((a, b) => b.score - a.score);
  let place = 0, prev = null;
  return sorted.map((x, i) => { if (x.score !== prev) { place = i + 1; prev = x.score; } return { names: x.names, place, label: x.label, pts: x.pts ?? x.score }; });
}

module.exports = function ({ ioServer, HOST_PIN }) {
  const io = ioServer.of('/turnirs');
  const fresh = () => ({ results: [], adjust: {}, alias: {}, removed: [], finale: false, startedAt: Date.now() });
  const T = {
    on: false, title: 'Vakara turnīrs', voice: false,
    places: [10, 7, 5, 3], rest: 1, awardPts: 2,
    ...fresh(),
  };

  const canon = (k) => { const seen = new Set(); while (T.alias[k] && !seen.has(k)) { seen.add(k); k = T.alias[k]; } return k; };

  function standings() {
    const by = {};
    const row = (name) => {
      const k = canon(keyOf(name));
      return (by[k] = by[k] || { key: k, name: str(name), total: 0, wins: 0, games: {}, awards: 0 });
    };
    for (const r of T.results) {
      for (const x of r.rows) {
        const p = row(x.name);
        p.total += x.pts; p.awards += x.aw;
        if (x.place === 1) p.wins++;
        p.games[r.id] = { pts: x.pts, place: x.place };
      }
    }
    for (const [k, d] of Object.entries(T.adjust)) { const p = by[canon(k)]; if (p) { p.total += d; p.adj = (p.adj || 0) + d; } }
    const list = Object.values(by).sort((a, b) => b.total - a.total || b.wins - a.wins || a.name.localeCompare(b.name, 'lv'));
    let place = 0, prev = null;
    list.forEach((p, i) => { if (p.total !== prev) { place = i + 1; prev = p.total; } p.place = place; });
    return list;
  }

  const snapshot = (forHost) => ({
    on: T.on, voice: T.voice, title: T.title, places: T.places, rest: T.rest, awardPts: T.awardPts, finale: T.finale,
    games: GAMES,
    results: T.results.map((r) => ({ id: r.id, game: r.game, at: r.at, rows: r.rows })),
    standings: standings(),
    adjust: forHost ? T.adjust : undefined,
    alias: forHost ? T.alias : undefined,
  });
  let lastSent = '';
  function broadcast(force) {
    const pub = snapshot(false), j = JSON.stringify(pub);
    if (!force && j === lastSent) return;
    lastSent = j;
    io.to('public').emit('state', pub);
    io.to('host').emit('state', snapshot(true));
  }

  // Spēle ziņo rezultātu. key — unikāls konkrētās partijas ID (atkārtots ziņojums aizvieto iepriekšējo).
  // groups: [{ names: [...], place, as? }], awards: [{ names: [...] }]
  // Atgriež šajā partijā iegūtos turnīra punktus (rādīšanai spēles beigu ekrānā) vai null.
  const tainted = new Set();

  // 📰 Vakara avīze: katras pabeigtās partijas kopsavilkums — pieraksta arī tad, ja turnīrs izslēgts
  const NIGHT_MS = 14 * 3600e3;
  let journal = [];
  function note(game, key, { groups = [], awards = [], headline = '' }) {
    if (!key || !GAMES[game] || (api.skip && api.skip(game)) || tainted.has(game + ':' + key)) return;
    const id = game + ':' + key, now = Date.now();
    const entry = {
      id, game, at: now, headline: str(headline).slice(0, 160),
      groups: groups.filter((g) => g.names && g.names.length).slice(0, 20).map((g) => ({ names: g.names.map(str).filter(Boolean).slice(0, 20), place: g.place, label: g.label ? str(g.label).slice(0, 40) : undefined, pts: Number.isFinite(g.pts) ? g.pts : undefined })),
      awards: (awards || []).filter((a) => a && a.title && a.names && a.names.length).slice(0, 8).map((a) => ({ icon: str(a.icon), title: str(a.title), names: a.names.map(str), value: a.value ? str(a.value) : '' })),
    };
    if (!entry.groups.length) return;
    const i = journal.findIndex((e) => e.id === id);
    if (i >= 0) { entry.at = journal[i].at; journal[i] = entry; } else journal.push(entry);
    journal = journal.filter((e) => now - e.at < NIGHT_MS).slice(-40);
  }
  const night = () => { const now = Date.now(); journal = journal.filter((e) => now - e.at < NIGHT_MS); return { games: GAMES, entries: journal, tour: T.on && T.results.length ? { title: T.title, standings: standings().slice(0, 8).map((p) => ({ name: p.name, total: p.total, place: p.place })) } : null }; };

  function report(game, key, { groups = [], awards = [], headline = '' } = {}) {
    note(game, key, { groups, awards, headline });
    if (!T.on || !key || !GAMES[game]) return null;
    const id = game + ':' + key;
    if (T.removed.includes(id)) return null;
    // Testa spēles ar botiem (admin panelis) turnīrā neieskaita — arī pēc tam, kad boti noņemti
    if (api.skip && api.skip(game)) tainted.add(id);
    if (tainted.has(id)) return null;
    const rows = new Map();
    for (const g of groups) for (const n of g.names) {
      const name = str(n); if (!name) continue;
      const as = g.as || g.place; // "as" — pēc kuras vietas skaitīt punktus (piem., Kurmja zaudētāji)
      const pts = T.places[as - 1] ?? T.rest;
      rows.set(keyOf(name), { name, place: g.place, as, base: pts, pts, aw: 0 });
    }
    if (!rows.size) return null;
    for (const a of awards || []) {
      const seen = new Set();
      for (const n of a.names || []) { const k = keyOf(n); const r = rows.get(k); if (r && !seen.has(k)) { seen.add(k); r.aw++; r.pts += T.awardPts; } }
    }
    const list = [...rows.values()].sort((a, b) => b.pts - a.pts || a.place - b.place);
    const res = { id, game, at: Date.now(), rows: list };
    const i = T.results.findIndex((r) => r.id === id);
    if (i >= 0) { res.at = T.results[i].at; T.results[i] = res; } else T.results.push(res);
    broadcast();
    return { title: T.title, rows: list.map((r) => ({ name: r.name, pts: r.pts })) };
  }

  io.on('connection', (socket) => {
    socket.on('screen:join', () => { socket.join('public'); socket.emit('state', snapshot(false)); });
    socket.on('host:auth', (pin, cb = () => {}) => {
      if (typeof cb !== 'function') return; const pinErr = require('./hostauth').checkSocket(socket, pin); if (pinErr) return cb({ error: pinErr });
      socket.data.isHost = true; socket.join('host');
      cb({ ok: true });
      socket.emit('state', snapshot(true));
    });
    const hostOn = (ev, fn) => socket.on(ev, (...a) => { if (!socket.data.isHost) return; fn(...a); broadcast(true); });

    hostOn('host:settings', (s = {}) => {
      if (typeof s.on === 'boolean') { if (s.on && !T.on && !T.results.length) Object.assign(T, fresh()); T.on = s.on; }
      if (typeof s.voice === 'boolean') T.voice = s.voice;
      if (s.title != null && str(s.title)) T.title = str(s.title).slice(0, 40);
      if (Array.isArray(s.places)) T.places = s.places.slice(0, 8).map((n) => Math.max(0, Math.min(100, Math.round(+n) || 0)));
      if (s.rest != null) T.rest = Math.max(0, Math.min(100, Math.round(+s.rest) || 0));
      if (s.awardPts != null) T.awardPts = Math.max(0, Math.min(20, Math.round(+s.awardPts) || 0));
      // Punktu sistēmas maiņa pārrēķina jau ievāktos rezultātus
      for (const r of T.results) for (const x of r.rows) {
        x.base = T.places[(x.as || x.place) - 1] ?? T.rest;
        x.pts = x.base + x.aw * T.awardPts;
      }
    });
    hostOn('host:remove', (id) => { T.results = T.results.filter((r) => r.id !== id); if (!T.removed.includes(id)) T.removed.push(id); });
    hostOn('host:adjust', ({ key, delta } = {}) => { const k = canon(keyOf(key)); const d = Math.round(+delta) || 0; if (k && d) T.adjust[k] = (T.adjust[k] || 0) + d; });
    hostOn('host:merge', ({ from, to } = {}) => {
      const f = canon(keyOf(from)), t = canon(keyOf(to));
      if (!f || !t || f === t) return;
      T.alias[f] = t;
      if (T.adjust[f]) { T.adjust[t] = (T.adjust[t] || 0) + T.adjust[f]; delete T.adjust[f]; }
    });
    hostOn('host:unmerge', (from) => { delete T.alias[keyOf(from)]; });
    hostOn('host:finale', (on) => { T.finale = !!on; });
    hostOn('host:reset', () => { Object.assign(T, fresh()); });
    // Rezerves kopija no vadītāja pārlūka (ja serveris pa vidu pārstartējās un rezultāti pazuda)
    hostOn('host:restore', (b = {}) => {
      if (T.results.length || !Array.isArray(b.results)) return;
      T.results = b.results.filter((r) => r && GAMES[r.game] && Array.isArray(r.rows)).slice(0, 100).map((r) => ({
        id: str(r.id).slice(0, 80), game: r.game, at: +r.at || Date.now(),
        rows: r.rows.slice(0, 60).map((x) => ({ name: str(x.name).slice(0, 24), place: +x.place || 1, as: +x.as || +x.place || 1, base: +x.base || 0, pts: +x.pts || 0, aw: +x.aw || 0 })),
      }));
      T.adjust = Object.fromEntries(Object.entries(b.adjust || {}).slice(0, 100).map(([k, v]) => [keyOf(k).slice(0, 24), Math.round(+v) || 0]));
      T.alias = Object.fromEntries(Object.entries(b.alias || {}).slice(0, 100).map(([k, v]) => [keyOf(k).slice(0, 24), keyOf(v).slice(0, 24)]));
      if (b.title) T.title = str(b.title).slice(0, 40);
      if (Array.isArray(b.places)) T.places = b.places.slice(0, 8).map((n) => Math.max(0, Math.min(100, Math.round(+n) || 0)));
      T.on = true;
    });
  });

  const status = () => {
    const s = standings();
    return { on: T.on, games: T.results.length, leader: T.on && s[0] ? s[0].name : null, phase: T.on ? 'live' : 'lobby', players: s.length };
  };
  const api = { report, placeByScore, status, GAMES, skip: null, night, clearNight: () => { journal = []; } };
  return api;
};
