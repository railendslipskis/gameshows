// Kopīgas palīgfunkcijas visām lapām

// ---------- „Signāls pazudis” — kad savienojums ar serveri pārtrūkst ----------
// Ietin io(), lai katrs lapas savienojums automātiski rāda TV trokšņa ekrānu, kamēr pieslēdzas no jauna.
(() => {
  if (typeof window.io !== 'function' || window.io.__vkWrapped) return;
  const orig = window.io;
  const socks = new Set();
  let el = null, cv = null, raf = 0, showT = 0, shown = false, okT = 0, tries = 0;
  const css = `
#vkSignal{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;background:#0b0810;color:#f2e9d8;opacity:0;pointer-events:none;transition:opacity .35s}
#vkSignal.on{opacity:1;pointer-events:auto}
#vkSignal canvas{position:absolute;inset:0;width:100%;height:100%;opacity:.22;image-rendering:pixelated}
#vkSignal::after{content:'';position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(0,0,0,.35) 0 2px,transparent 2px 4px),radial-gradient(ellipse at center,transparent 40%,rgba(0,0,0,.7));pointer-events:none}
#vkSignal .box{position:relative;z-index:1;text-align:center;padding:4vmin 6vmin;border-radius:2vmin;background:rgba(18,12,28,.82);border:1px solid rgba(242,233,216,.2);backdrop-filter:blur(4px);max-width:86vw}
#vkSignal .tag{display:inline-flex;align-items:center;gap:1.2vmin;font:700 max(11px,1.7vmin)/1 'JetBrains Mono',ui-monospace,monospace;letter-spacing:.28em;text-transform:uppercase;color:#a4544f;background:#3a1619;border:1px solid #5e2427;border-radius:.8vmin;padding:1.1vmin 1.6vmin}
#vkSignal .tag i{width:1vmin;height:1vmin;min-width:7px;min-height:7px;border-radius:50%;background:#ff4a32;animation:vkBlink 1s steps(2) infinite}
#vkSignal h2{margin:2.4vmin 0 1.2vmin;font:400 max(34px,8vmin)/1 'Gloock',Georgia,serif;letter-spacing:-.02em;color:#f2e9d8}
#vkSignal p{margin:0;font:400 max(15px,2.4vmin)/1.45 'Source Serif 4',Georgia,serif;color:#b9ad99}
#vkSignal small{display:block;margin-top:2vmin;font:500 max(11px,1.5vmin)/1 'JetBrains Mono',ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase;color:#7d7290}
#vkSignal.ok .tag{color:#8fe3b9;background:rgba(63,182,127,.14);border-color:rgba(63,182,127,.4)}
#vkSignal.ok .tag i{background:#3fb67f;animation:none}
@keyframes vkBlink{50%{opacity:.2}}`;
  function build() {
    if (el) return;
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    el = document.createElement('div'); el.id = 'vkSignal'; el.setAttribute('role', 'status');
    el.innerHTML = '<canvas width="160" height="90"></canvas><div class="box"><span class="tag"><i></i><b>Bez signāla</b></span><h2>Signāls pazudis</h2><p>Atjaunojam savienojumu ar studiju — nekas nav jādara.</p><small></small></div>';
    document.body.appendChild(el);
    cv = el.querySelector('canvas');
  }
  function noise() {
    const c = cv.getContext('2d'), img = c.createImageData(160, 90), d = img.data;
    for (let i = 0; i < d.length; i += 4) { const v = Math.random() * 255 | 0; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
    c.putImageData(img, 0, 0);
    raf = setTimeout(() => requestAnimationFrame(noise), 70);
  }
  function show(first) {
    build();
    clearTimeout(okT); el.classList.remove('ok');
    el.querySelector('h2').textContent = first ? 'Meklējam signālu…' : 'Signāls pazudis';
    el.querySelector('.tag b').textContent = 'Bez signāla';
    el.querySelector('p').textContent = first ? 'Studija mostas — tas var aizņemt līdz minūtei.' : 'Atjaunojam savienojumu ar studiju — nekas nav jādara.';
    el.querySelector('small').textContent = tries > 1 ? `Mēģinājums ${tries}` : '';
    if (!shown) { shown = true; el.classList.add('on'); noise(); }
  }
  function hide() {
    clearTimeout(showT); showT = 0;
    if (!shown) return;
    el.classList.add('ok');
    el.querySelector('.tag b').textContent = 'Ēterā';
    el.querySelector('h2').textContent = 'Signāls atjaunots';
    el.querySelector('p').textContent = 'Turpinām.';
    el.querySelector('small').textContent = '';
    okT = setTimeout(() => { el.classList.remove('on'); shown = false; clearTimeout(raf); }, 900);
  }
  const anyDown = () => [...socks].some((s) => !s.connected && !s.__vkClosed);
  function check(first) {
    if (!anyDown()) return hide();
    if (shown) return show(first);
    if (!showT) showT = setTimeout(() => { showT = 0; if (anyDown()) show(first); }, first ? 2500 : 1500);
  }
  // Ātrāka atjaunošanās: telefonam atbloķējoties nav jāgaida socket.io pakāpeniskā pauze (līdz 5 s)
  const FAST = { reconnectionDelay: 500, reconnectionDelayMax: 2500 };
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); return; }
    const away = hiddenAt ? Date.now() - hiddenAt : 0; hiddenAt = 0;
    for (const s of socks) {
      if (s.__vkClosed) continue;
      if (!s.connected) { try { s.connect(); } catch (_) {} }
      // Pēc ilgāka miega savienojums mēdz būt „pusdzīvs” — atveram no jauna, lai uzreiz saņemtu svaigu stāvokli
      else if (away > 20000 && s.io && s.io.engine) { try { s.io.engine.close(); } catch (_) {} }
    }
  });
  const NAME_KEY = 'vk_name', FACE_KEY = 'vk_face';
  const ls = (k) => { try { return localStorage.getItem(k) || ''; } catch (_) { return ''; } };
  window.__vkPhotos = { ns: '', v: {} };
  function sendFace(s) { const f = ls(FACE_KEY); if (f) s.emit('player:photo', f, () => {}); }
  // Selfija maiņa jau spēles laikā: nosūta jauno (vai null — noņemt) visiem savienojumiem, kur esam pievienojušies
  window.__vkFace = {
    joined: () => [...socks].some((s) => s.__vkPlayer && s.connected),
    send: (data) => new Promise((done) => {
      const list = [...socks].filter((s) => s.__vkPlayer && s.connected);
      if (!list.length) return done({ error: 'Vispirms pievienojies spēlei' });
      let left = list.length, err = null;
      for (const s of list) s.emit('player:photo', data, (r) => { if (r && r.error) err = r.error; if (!--left) done(err ? { error: err } : { ok: true }); });
    }),
  };
  const wrapped = function (...args) {
    if (typeof args[0] === 'string' || args.length === 0) {
      if (args.length < 2 || typeof args[1] !== 'object' || !args[1]) args[1] = { ...FAST };
      else args[1] = { ...FAST, ...args[1] };
      if (args.length === 0) args[0] = undefined;
    }
    const s = orig.apply(this, args);
    if (s && !socks.has(s) && typeof s.on === 'function') {
      socks.add(s);
      s.on('vk:ping', (cb) => { if (typeof cb === 'function') cb(); }); // aiztures mērījums godīgai pogas spiešanai
      s.on('photos', (v) => { if (v && typeof v === 'object') { window.__vkPhotos = { ns: (s.nsp || '').replace(/^\//, ''), v }; dispatchEvent(new CustomEvent('vk:photos')); } });
      // Spēlētāja pievienošanās: ja serveris pēc restarta žetonu vairs nepazīst, pievienojamies ar to pašu vārdu automātiski;
      // pēc veiksmīgas pievienošanās nosūtām selfiju (ja tāds ir).
      const emit = s.emit.bind(s);
      s.emit = function (ev, ...args) {
        // Pārsūtām argumentus tieši tādus, kādi tie ir: emit('x', cb) bez datiem — cb jāpaliek atbildes funkcijai
        const [data, cb, ...rest] = args;
        if (ev !== 'player:join' || typeof cb !== 'function' || !data || typeof data !== 'object') return emit(ev, ...args);
        const ok = (res) => { if (res && !res.error) { s.__vkPlayer = res.id; sendFace(s); } };
        return emit(ev, data, (res) => {
          const saved = ls(NAME_KEY);
          if (res && res.error && data.token && !data.name && saved) {
            return emit(ev, { ...data, name: saved, token: null }, (r2) => { ok(r2); cb(r2); });
          }
          ok(res); cb(res);
        }, ...rest);
      };
      build(); // sagatavo jau tagad, lai fonti ir ielādēti, pirms serveris pazūd
      let everConnected = s.connected;
      s.on('connect', () => { everConnected = true; tries = 0; check(); });
      s.on('disconnect', (reason) => { if (reason === 'io client disconnect') s.__vkClosed = true; check(); });
      s.on('connect_error', (e) => { if (e && e.message === 'locked') { s.__vkClosed = true; return; } tries++; check(!everConnected); });
      if (s.io && s.io.on) s.io.on('reconnect_attempt', (n) => { tries = n; if (shown) show(!everConnected); });
      if (!s.connected) check(true);
      if (typeof s.onAny === 'function') s.onAny((ev, d) => { if (ev === 'state' && d) dispatchEvent(new CustomEvent('vk:state', { detail: d })); });
    }
    return s;
  };
  Object.assign(wrapped, orig);
  wrapped.__vkWrapped = true;
  window.io = wrapped;
})();

window.VK = (() => {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // --- Krāsas no questions.json "theme" ---
  function applyTheme(t = {}) {
    const r = document.documentElement.style;
    if (t.accent) r.setProperty('--gold', t.accent);
    if (t.tile) {
      r.setProperty('--tile', t.tile);
      r.setProperty('--tile-hi', `color-mix(in srgb, ${t.tile}, white 15%)`);
    }
    if (t.bg) {
      r.setProperty('--bg', t.bg);
      r.setProperty('--bg-2', `color-mix(in srgb, ${t.bg}, white 14%)`);
    }
  }

  // --- Taimeris (serveris sūta atlikušās ms, lai nav atkarības no pulksteņiem) ---
  let tEnd = 0, tTotal = 0;
  function setTimer(t) {
    if (t) { tEnd = Date.now() + t.remaining; tTotal = t.total; } else { tEnd = 0; tTotal = 0; }
  }
  const timer = () => (tEnd ? { left: Math.max(0, tEnd - Date.now()), total: tTotal } : null);

  // --- Rangs ---
  const sorted = (players) => [...players].sort((a, b) => b.score - a.score);
  const rankOf = (players, id) => {
    const me = players.find((p) => p.id === id);
    return me ? 1 + players.filter((p) => p.score > me.score).length : null;
  };

  // --- Skaņas (WebAudio, bez failiem) ---
  let ctx;
  function audioCtx() {
    try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); } catch (_) {}
    return ctx;
  }
  function unlockAudio() {
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
    } catch (_) {}
  }
  function tone(freq, start, dur, type = 'square', vol = 0.15) {
    if (!ctx) return;
    const t0 = ctx.currentTime + start;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t0); o.stop(t0 + dur);
  }
  // Vienota skaņas identitāte: „zvana” balss + kanāla motīvs G–C–E–G („Spē-ļu va-kars”)
  function bell(freq, start, dur, vol = .2) {
    tone(freq, start, dur, 'sine', vol);
    tone(freq * 2, start, dur * .45, 'triangle', vol * .22);
    tone(freq * 3.01, start, dur * .2, 'sine', vol * .08);
  }
  const MOTIF = [392, 523, 659, 784];
  const sounds = {
    buzz() { bell(880, 0, .3, .26); tone(880, 0, .12, 'square', .06); },
    correct() { bell(523, 0, .25); bell(659, .1, .25); bell(784, .2, .55, .24); },
    wrong() { bell(330, 0, .3, .18); bell(247, .16, .6, .18); tone(110, .16, .5, 'sawtooth', .05); },
    dd() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => bell(f, i * .11, .3, .22)); },
    open() { bell(1047, 0, .14, .16); bell(1568, .08, .3, .16); },
    timeup() { bell(392, 0, .25, .2); bell(262, .28, .6, .2); },
    tick(n = 10) { const f = 700 + (10 - n) * 45, v = .12 + (10 - n) * .012; tone(f, 0, .07, 'square', v); if (n <= 3) tone(f * 1.25, .12, .07, 'square', v); },
    // spēles sākums (TV identa zīme)
    ident() { MOTIF.forEach((f, i) => bell(f, i * .16, i === 3 ? 1.2 : .4, .22)); tone(196, 0, 1.4, 'sine', .08); },
    // spēles beigas: motīvs + oktāva
    fanfare() { [...MOTIF, 659, 784, 1047].forEach((f, i) => bell(f, i < 4 ? i * .15 : .6 + (i - 4) * .14, i === 6 ? 1.3 : .35, .23)); tone(131, .6, 1.4, 'triangle', .07); },
  };
  const play = (name, ...a) => { try { sounds[name] && sounds[name](...a); } catch (_) {} };

  // Pēdējo sekunžu signāls: izsauc taimera ciklā ar VK.timer() (vai null, ja taimeris nav aktīvs)
  let lastBeep = null;
  function countdown(t, from = 10, { vibrate = false } = {}) {
    if (!t || !t.total) { lastBeep = null; return; }
    const s = Math.ceil(t.left / 1000);
    if (s > from || s < 1) { if (s > from) lastBeep = null; return; }
    if (s === lastBeep) return;
    lastBeep = s;
    window.VK.play('tick', s);
    if (vibrate && navigator.vibrate) navigator.vibrate(s <= 3 ? [60, 60, 60] : 40);
  }

  // --- Konfeti ---
  // Konfeti: viens canvas ar fiziku (gravitācija, gaisa pretestība, 3D griešanās, plīvošana).
  // Šāvieni no apakšējiem stūriem + lietus no augšas. Lēti arī vājā TV pārlūkā.
  let cf = null;
  function confetti(n = 120) {
    if (document.hidden) return;
    const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    n = Math.min(reduce ? 30 : 260, Math.round(n * 1.2));
    if (!cf) {
      const c = document.createElement('canvas');
      c.className = 'vk-confetti';
      document.body.appendChild(c);
      cf = { c, x: c.getContext('2d'), p: [], raf: 0 };
      const fit = () => { const d = Math.min(window.devicePixelRatio || 1, innerWidth > 1600 ? 1 : 2); cf.d = d; c.width = innerWidth * d; c.height = innerHeight * d; };
      fit(); addEventListener('resize', fit);
    }
    const W = innerWidth, H = innerHeight, u = Math.max(H, 500) / 900;
    const colors = ['#ffd04d', '#ff4a32', '#ff5ea8', '#5ee2ff', '#7dffb0', '#f2e9d8', '#9d6bff', '#ffb347'];
    const shoot = (x, dir, k) => {
      for (let i = 0; i < k; i++) {
        const a = (-90 + dir * (12 + Math.random() * 38)) * Math.PI / 180, v = (14 + Math.random() * 13) * u;
        add(x, H + 10, Math.cos(a) * v, Math.sin(a) * v, Math.random() * 0.25);
      }
    };
    const add = (x, y, vx, vy, delay) => cf.p.push({
      x, y, vx, vy, t: -delay * 60, life: 0,
      w: (7 + Math.random() * 7) * u, h: (11 + Math.random() * 9) * u,
      rot: Math.random() * 6.28, vr: (Math.random() - .5) * .3, tilt: Math.random() * 6.28, vt: .08 + Math.random() * .14,
      wob: Math.random() * 6.28, col: colors[(Math.random() * colors.length) | 0], shape: Math.random() < .25 ? 1 : Math.random() < .15 ? 2 : 0,
    });
    const side = Math.round(n * 0.35);
    shoot(-10, 1, side); shoot(W + 10, -1, side);
    for (let i = 0; i < n - 2 * side; i++) add(Math.random() * W, -20 - Math.random() * H * .4, (Math.random() - .5) * 3 * u, (2 + Math.random() * 3) * u, Math.random() * 1.2);
    if (cf.raf) return;
    let last = performance.now();
    const step = (now) => {
      const dt = Math.min(2.5, (now - last) / 16.67); last = now;
      const { x: g, d } = cf, Wd = innerWidth, Hd = innerHeight;
      g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, Wd, Hd);
      cf.p = cf.p.filter((q) => {
        q.t += dt; if (q.t < 0) return true;
        q.life += dt;
        q.vy += 0.32 * u * dt; q.vx *= Math.pow(0.985, dt); q.vy *= Math.pow(0.985, dt);
        if (q.vy > 4.5 * u) q.vy = 4.5 * u; // plīvojoša krišana, nevis akmens
        q.wob += 0.07 * dt; q.x += (q.vx + Math.sin(q.wob) * 1.2 * u) * dt; q.y += q.vy * dt;
        q.rot += q.vr * dt; q.tilt += q.vt * dt;
        if (q.y > Hd + 40) return false;
        const sy = Math.cos(q.tilt), fade = Math.min(1, (Hd + 40 - q.y) / 120);
        g.save(); g.translate(q.x, q.y); g.rotate(q.rot); g.scale(1, sy);
        g.globalAlpha = fade; g.fillStyle = q.col;
        if (q.shape === 1) { g.beginPath(); g.arc(0, 0, q.w * .45, 0, 6.28); g.fill(); }
        else if (q.shape === 2) { g.fillRect(-q.w * .15, -q.h, q.w * .3, q.h * 2); } // serpentīna strēmele
        else { g.fillRect(-q.w / 2, -q.h / 2, q.w, q.h); g.fillStyle = 'rgba(255,255,255,' + (0.35 * Math.max(0, sy)) + ')'; g.fillRect(-q.w / 2, -q.h / 2, q.w, q.h * .3); }
        g.restore();
        return true;
      });
      if (cf.p.length) cf.raf = requestAnimationFrame(step);
      else { cf.raf = 0; g.clearRect(0, 0, Wd, Hd); }
    };
    cf.raf = requestAnimationFrame(step);
  }

  // --- Jautājumu rezerves kopija vadītāja pārlūkā (IndexedDB — der arī lieliem failiem) ---
  function idb() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('viktorina', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  async function backupSave(board, key = 'board') {
    try {
      const db = await idb();
      await new Promise((res, rej) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(board, key); t.oncomplete = res; t.onerror = () => rej(t.error); });
    } catch (_) {}
  }
  async function backupLoad(key = 'board') {
    try {
      const db = await idb();
      return await new Promise((res) => { const r = db.transaction('kv').objectStore('kv').get(key); r.onsuccess = () => res(r.result || null); r.onerror = () => res(null); });
    } catch (_) { return null; }
  }
  // Ja serveris ir restartējies (bezmaksas hostingā izmaiņas pazūd), augšupielādē jaunāko versiju no šīs ierīces.
  async function syncBoard(socket, serverUpdatedAt, key = 'board', event = 'host:saveBoard') {
    const b = await backupLoad(key);
    if (!b || !(b.updatedAt > (serverUpdatedAt || 0))) return false;
    if (event === 'host:saveBoard') return !!(await postBoard(b)).ok;
    if (event === 'host:saveLibrary') return !!(await postJson('/api/dziesmas/library', b)).ok;
    return new Promise((res) => socket.emit(event, b, (r) => res(!!r.ok)));
  }
  // Viktorīnas laukums ar bildēm/audio var būt liels — to sūta pa HTTP (PIN galvenē vai sākumlapas sīkdatne)
  const postBoard = (board) => postJson('/api/jeopardy/board', board);
  // Lieli dati vadītājam pa HTTP: PIN no šīs cilnes (vai sākumlapas sīkdatne)
  async function postJson(url, body) {
    let pin = ''; try { pin = sessionStorage.getItem('vk_pin') || sessionStorage.getItem('dz_pin') || sessionStorage.getItem('party_pin') || ''; } catch (_) {}
    if (url.includes('dziesmas')) try { pin = sessionStorage.getItem('dz_pin') || pin; } catch (_) {}
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Host-Pin': pin }, body: JSON.stringify(body) });
      if (r.status === 413) return { error: 'Faili kopā ir par lielu' };
      return await r.json();
    } catch (_) { return { error: 'Neizdevās sazināties ar serveri' }; }
  }

  // --- Animāciju palīgi ---
  // Skaitļa "skrējiens" no vecās uz jauno vērtību
  function countUp(el, from, to, ms = 900) {
    if (el._target === to && el._running) return; // jau skrien uz šo vērtību
    el._target = to;
    if (from === to) { el.textContent = to; return; }
    const t0 = performance.now();
    el._running = true;
    const step = (t) => {
      if (el._target !== to) return;
      const k = Math.min(1, (t - t0) / ms);
      if (k >= 1) el._running = false;
      const e = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(from + (to - from) * e);
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  function flash(kind) {
    const d = document.createElement('div');
    d.className = 'screen-flash ' + kind;
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 1000);
  }
  function restart(el, cls) { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  // Gaidīšanas ekrāna baloni — zīmēti SVG ar gaismu, mezgliņu un viļņotu auklu
  let balloonN = 0;
  function balloon() {
    const cols = [['#ff6b5a', '#c4271a'], ['#ffd04d', '#d18b00'], ['#9d6bff', '#5a2bc4'], ['#5ee2ff', '#1689b8'], ['#ff7ad9', '#b8238f'], ['#7dffb0', '#1f9e5c']];
    const [a, b] = cols[Math.floor(Math.random() * cols.length)], id = 'vkb' + (balloonN++);
    const d = document.createElement('div');
    d.className = 'balloon';
    d.innerHTML = `<svg viewBox="0 0 60 130" aria-hidden="true"><defs><radialGradient id="${id}" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".18" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient></defs>
      <path d="M30 70 q-6 12 2 22 q8 10 -2 22 q-8 10 2 16" fill="none" stroke="rgba(242,233,216,.55)" stroke-width="1.2"/>
      <path d="M30 2C13 2 3 17 3 32c0 20 15 34 27 38 12-4 27-18 27-38C57 17 47 2 30 2z" fill="url(#${id})"/>
      <path d="M26 69l4 5 4-5z" fill="${b}"/><ellipse cx="19" cy="20" rx="5" ry="9" fill="#fff" opacity=".35" transform="rotate(-25 19 20)"/></svg>`;
    d.style.left = Math.random() * 95 + 'vw';
    d.style.setProperty('--dx', (Math.random() * 20 - 10) + 'vw');
    d.style.setProperty('--rot', (Math.random() * 30 - 15) + 'deg');
    d.style.setProperty('--s', (0.7 + Math.random() * 0.6).toFixed(2));
    d.style.animationDuration = 10 + Math.random() * 7 + 's';
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 18000);
  }

  // ---------- Vakara apbalvojumi (beigu ekrāni) ----------
  // Apbalvojumu medaļas: metāla disks ar lentēm; biežākajām ikonām — pašu zīmēts iegravēts simbols,
  // pārējām — emoji, kas ar filtru "iekalts" metālā (vienots stils, nevis krāsaina uzlīme).
  const AW_ICON = {
    '🎯': '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M12 12l8-8m0 0h-3.5M20 4v3.5"/>',
    '⚡': '<path d="M13.5 2L5 13.5h6L9.5 22 19 10h-6.2z" fill="currentColor" stroke="none"/>',
    '🧠': '<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 3 3 2.5 2.5 0 0 0 3-1V5a2.5 2.5 0 0 0-3-1zM15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-3 3 2.5 2.5 0 0 1-3-1"/><path d="M8 9.5c1 .5 2 .5 2.5 0M8.5 14.5c1-.6 2-.4 2.5.3M16 9.5c-1 .5-2 .5-2.5 0M15.5 14.5c-1-.6-2-.4-2.5.3"/>',
    '🎭': '<path d="M3 4c3 1.5 7 1.5 10 0v6c0 4-2.5 6.5-5 6.5S3 14 3 10z"/><path d="M5.5 8.5h1.5M9 8.5h1.5M6 12c1.2 1 2.8 1 4 0"/><path d="M13.5 9.5c2.5 1 5 1 7.5-.5v5.5c0 3.5-2.2 5.8-4.4 5.8-1.6 0-3-1.2-3.7-3"/><path d="M15.5 13h1.2M18.5 13h1.2M16 17c1-.8 2.3-.8 3.3 0"/>',
    '🏎️': '<path d="M4 17a8 8 0 1 1 16 0"/><path d="M12 17l4.5-5.5"/><circle cx="12" cy="17" r="1.6" fill="currentColor"/><path d="M6.5 12.5l1 .8M12 9v1.3M17.5 12.5l-1 .8"/>',
    '🔥': '<path d="M12 22c4 0 7-2.7 7-6.8C19 10 14 8 14 3c-3 2-6 5.5-5 9-1.2-.6-2-1.8-2-3.3C5.5 10.5 5 13 5 15.2 5 19.3 8 22 12 22z" fill="currentColor" stroke="none"/><path d="M12 22c-1.8 0-3-1.3-3-3.1 0-2.2 2-3.3 3-5.4 1 2.1 3 3.2 3 5.4 0 1.8-1.2 3.1-3 3.1z" fill="var(--aw-disc,#b07a10)" stroke="none"/>',
    '💥': '<path d="M12 2l2 6 5.5-3-2.5 5.8L23 12l-6 1.8 2.6 5.7-5.6-2.7L12 23l-2-6.2-5.6 2.7L7 13.8 1 12l6-1.2L4.5 5 10 8z" fill="currentColor" stroke="none"/>',
    '🚀': '<path d="M14 4c3-1.5 5.5-1.5 6-1 .5.5.5 3-1 6l-6.5 6.5-4-4z"/><path d="M8.5 11.5l-3.5.5-2 2.5 4 .8M12.5 15.5l-.5 3.5-2.5 2-.8-4"/><circle cx="15.5" cy="8.5" r="1.4"/><path d="M6 18c-1 1-1.5 2.5-1.5 2.5S6 20 7 19"/>',
    '🎵': '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.6" fill="currentColor"/><circle cx="17.5" cy="16" r="2.6" fill="currentColor"/>',
    '🎧': '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="2.5" y="14" width="4.5" height="7" rx="1.5" fill="currentColor"/><rect x="17" y="14" width="4.5" height="7" rx="1.5" fill="currentColor"/>',
    '🎤': '<rect x="9" y="2.5" width="6" height="11" rx="3" fill="currentColor"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21m-3.5 0h7"/>',
    '🎨': '<path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2s-1-1.6-1-2.6c0-1.2 1-2 2.3-2H18c2 0 3-1.3 3-3.4C21 6.6 17 3 12 3z"/><circle cx="7.5" cy="11" r="1.4" fill="currentColor"/><circle cx="10" cy="7" r="1.4" fill="currentColor"/><circle cx="15" cy="7" r="1.4" fill="currentColor"/>',
    '🕵️': '<path d="M3 11h18M6 11l1.5-6h9L18 11"/><circle cx="8" cy="16" r="3"/><circle cx="16" cy="16" r="3"/><path d="M11 16h2"/>',
    '🔍': '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
    '🔎': '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
    '⚖️': '<path d="M12 3v18M7 21h10M4 7h16"/><path d="M6 7l-3 7a3 3 0 0 0 6 0zM18 7l-3 7a3 3 0 0 0 6 0z"/>',
    '🛡️': '<path d="M12 2.5l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10v-6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
    '🔮': '<circle cx="12" cy="10" r="7"/><path d="M6 20h12l-2-3H8z" fill="currentColor"/><path d="M9 7.5a3.5 3.5 0 0 1 3-2"/>',
    '⚔️': '<path d="M4 4l11 11M20 4L9 15"/><path d="M13 17l4 4M11 17l-4 4M17 13l3 3-1 1-3-3M7 13l-3 3 1 1 3-3"/>',
    '🗡️': '<path d="M19 3l-9 9M20 4l-1-1-3 0 0 3"/><path d="M7 11l6 6M9 15l-4.5 4.5M4 18l2 2"/>',
    '🏹': '<path d="M4 20L20 4M15 4h5v5"/><path d="M6 13a9 9 0 0 0 5 5M4 20l3-.5M4 20l.5-3"/>',
    '🃏': '<rect x="5" y="3" width="12" height="17" rx="2" transform="rotate(-8 11 11)"/><path d="M11 8.5l1.2 2.5 2.6.3-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.3z" fill="currentColor" stroke="none"/>',
    '💰': '<path d="M9 3h6l-1.5 3h-3z"/><path d="M10.5 6C6 8 4 12 4 15.5 4 19 7 21 12 21s8-2 8-5.5C20 12 18 8 13.5 6z"/><path d="M14 11.5c-.5-.8-1.3-1-2-1-1.2 0-2 .6-2 1.5 0 2 4 1 4 3 0 .9-.9 1.5-2 1.5-.8 0-1.6-.3-2-1M12 9v1.5M12 16.5V18"/>',
    '🙈': '<circle cx="12" cy="12" r="8.5"/><path d="M5 10.5c2-1 4.5-1 7 0 2.5-1 5-1 7 0v2.5c-2 1-4.5 1-7 0-2.5 1-5 1-7 0z" fill="currentColor"/><path d="M9 17c2 1.2 4 1.2 6 0"/>',
    '⏱️': '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V9.5M10 2.5h4M12 2.5V6M18.5 6.5l1.5-1.5"/>',
    '🎲': '<rect x="4" y="4" width="16" height="16" rx="3.5"/><circle cx="8.5" cy="8.5" r="1.3" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="15.5" cy="8.5" r="1.3" fill="currentColor"/><circle cx="8.5" cy="15.5" r="1.3" fill="currentColor"/>',
    '🌘': '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5z" fill="currentColor"/>',
    '🌒': '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5z" fill="currentColor"/>',
    '🗣️': '<circle cx="9" cy="8" r="4"/><path d="M2.5 21c0-4 3-6.5 6.5-6.5s6.5 2.5 6.5 6.5M17 6c1.2 1 1.8 2.3 1.8 3.8S18.2 12.6 17 13.6M19.5 3.5c2 1.7 3 3.8 3 6.3s-1 4.6-3 6.3"/>',
    '🐺': '<path d="M4 3l3.5 5h9L20 3l1 8-3 4-2 6h-8l-2-6-3-4z"/><path d="M9 12h1.5M13.5 12H15M10.5 17h3l-1.5 1.5z"/>',
    '🗓️': '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M8 14h2M11.5 14h2M15 14h1.5M8 17h2M11.5 17h2" stroke-width="2"/>',
    '🤡': '<circle cx="12" cy="13" r="7.5"/><circle cx="12" cy="13.5" r="1.8" fill="currentColor"/><path d="M8.5 11h1.5M14 11h1.5M9 16.5c1.8 1.4 4.2 1.4 6 0"/><circle cx="4.5" cy="7" r="2.4"/><circle cx="19.5" cy="7" r="2.4"/><path d="M9 3.5l3 2 3-2"/>',
    '🧱': '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M3 9.7h18M3 14.3h18M9 5v4.7M15 5v4.7M6 9.7v4.6M12 9.7v4.6M18 9.7v4.6M9 14.3V19M15 14.3V19"/>',
    '🤥': '<circle cx="10" cy="12" r="7.5"/><path d="M7 10h1.5M11 10h1.5M7.5 15.5h4"/><path d="M13 12.5h8.5" stroke-width="2.4"/>',
    '🧮': '<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M3.5 9h17M3.5 15h17"/><circle cx="8" cy="9" r="1.6" fill="currentColor"/><circle cx="14" cy="9" r="1.6" fill="currentColor"/><circle cx="11" cy="15" r="1.6" fill="currentColor"/><circle cx="16.5" cy="15" r="1.6" fill="currentColor"/>',
  };
  const AW_RIB = [['#ff4a32', '#a3200f'], ['#4da3ff', '#1d5fae'], ['#9d6bff', '#5a2bc4'], ['#3ee0d0', '#14857b'], ['#ff7ad9', '#a8247f'], ['#ffd04d', '#b07a10']];
  let awN = 0;
  function medal(icon, i = 0) {
    const id = 'vkm' + (awN++), [r1, r2] = AW_RIB[i % AW_RIB.length];
    const key = String(icon || '').trim(), svg = AW_ICON[key] || AW_ICON[key.replace(/\uFE0F/g, '')] || AW_ICON[key + '\uFE0F'];
    const inner = svg
      ? `<svg class="mi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${svg}</svg>`
      : `<span class="me">${esc(icon)}</span>`;
    return `<span class="vk-medal"><svg class="mf" viewBox="0 0 100 124" aria-hidden="true"><defs>
      <linearGradient id="${id}r" x1="0" x2="1"><stop offset="0" stop-color="${r2}"/><stop offset=".5" stop-color="${r1}"/><stop offset="1" stop-color="${r2}"/></linearGradient>
      <radialGradient id="${id}d" cx="38%" cy="30%" r="80%"><stop offset="0" stop-color="#fff6c8"/><stop offset=".35" stop-color="#ffd45a"/><stop offset=".75" stop-color="#d79a12"/><stop offset="1" stop-color="#8a5a00"/></radialGradient>
      <linearGradient id="${id}e" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a5a00"/><stop offset="1" stop-color="#ffe08a"/></linearGradient></defs>
      <path d="M22 0h22l14 44H36z" fill="url(#${id}r)"/><path d="M78 0H56L42 44h22z" fill="url(#${id}r)" opacity=".92"/>
      <path d="M22 0h22l-2 6H24zM56 0h22l-2 6H58z" fill="rgba(0,0,0,.25)"/>
      <circle cx="50" cy="80" r="40" fill="url(#${id}e)"/><circle cx="50" cy="80" r="35.5" fill="url(#${id}d)"/>
      <circle cx="50" cy="80" r="29" fill="none" stroke="rgba(110,70,0,.45)" stroke-width="1.2" stroke-dasharray="2.5 2.5"/>
      <path d="M22 66a32 32 0 0 1 40-20" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="3" stroke-linecap="round"/></svg>${inner}</span>`;
  }
  function awardsHtml(list, { me, delay = 0, title = 'Vakara apbalvojumi' } = {}) {
    if (!list || !list.length) return '';
    return `<div class="vk-awards-wrap"><div class="vk-awards-h">${esc(title)}</div><div class="vk-awards">${list.map((a, i) => `<div class="vk-aw ${me && (a.ids || []).includes(me) ? 'mine' : ''}" style="--d:${(delay + i * 0.22).toFixed(2)}s">
      <span class="ai">${medal(a.icon, i)}</span><small>${esc(a.title)}</small><b>${(a.names || []).map(esc).join(', ')}</b><span class="aw-v">${esc(a.value || '')}</span></div>`).join('')}</div></div>`;
  }
  // ---------- Palīdzības josla uz TV ----------
  let helpEl = null;
  function help(text, on = true) {
    if (!helpEl) { helpEl = document.createElement('div'); helpEl.className = 'vk-help'; document.body.appendChild(helpEl); }
    const vis = !!(on && text);
    helpEl.classList.toggle('on', vis);
    if (vis && helpEl.dataset.t !== text) { helpEl.dataset.t = text; helpEl.innerHTML = `<b>?</b><span>${text}</span>`; VK.restart(helpEl, 'pulse1'); }
  }

  // Turnīra punkti spēles beigās (augšējā kreisajā stūrī uz TV)
  let tourEl = null;
  function tourStrip(t) {
    if (!tourEl) { tourEl = document.createElement('a'); tourEl.className = 'vk-tour'; tourEl.href = '/turnirs/screen.html'; document.body.appendChild(tourEl); }
    const rows = (t && t.rows) || [];
    tourEl.classList.toggle('on', rows.length > 0);
    const h = rows.length ? `<b>🏆 ${esc(t.title || 'Turnīrs')}</b><span>${rows.slice(0, 10).map((r) => `<i>${esc(r.name)} <em>+${r.pts}</em></i>`).join('')}</span>` : '';
    if (tourEl.dataset.h !== h) { tourEl.dataset.h = h; tourEl.innerHTML = h; }
  }


  // --- Vadītāja josla „Ko darīt tagad” (visiem vadītāja paneļiem) ---
  // g: { step, text, checks: [{ ok, text }], actions: [{ label, ev, arg, gold, red, confirm, off }] } vai null
  let guideEmit = null;
  function guide(g, emit) {
    guideEmit = emit || guideEmit;
    let el = document.getElementById('vkGuide');
    if (!g) { if (el) el.remove(); document.body.classList.remove('has-guide'); return; }
    if (!el) {
      el = document.createElement('div'); el.id = 'vkGuide'; el.className = 'vk-guide';
      el.addEventListener('click', (e) => {
        const b = e.target.closest('button[data-i]'); if (!b || !el._acts) return;
        const a = el._acts[+b.dataset.i]; if (!a || a.off) return;
        if (a.confirm && !confirm(a.confirm)) return;
        if (a.fn) a.fn(); else if (guideEmit) guideEmit(a.ev, a.arg);
      });
      document.body.appendChild(el);
      // Lapas apakšējā atkāpe seko joslas īstajam augstumam — pēdējās pogas nekad nepaliek zem tās
      const fit = () => document.body.style.setProperty('--guide-h', el.offsetHeight + 'px');
      if (window.ResizeObserver) new ResizeObserver(fit).observe(el); else setInterval(fit, 1000);
    }
    document.body.classList.add('has-guide');
    el._acts = g.actions || [];
    const checks = (g.checks || []).map((c) => `<li class="${c.ok ? 'ok' : 'todo'}"><i>${c.ok ? '✓' : '!'}</i><span>${c.text}</span></li>`).join('');
    const acts = el._acts.map((a, i) => `<button data-i="${i}" class="${a.gold ? 'gold' : ''} ${a.red ? 'red' : ''}" ${a.off ? 'disabled' : ''}>${esc(a.label)}</button>`).join('');
    const html = `<div class="vg-in"><div class="vg-txt"><span class="vg-step">${esc(g.step || 'Tagad')}</span><b>${g.text || ''}</b>${checks ? `<ul>${checks}</ul>` : ''}</div>${acts ? `<div class="vg-acts">${acts}</div>` : ''}</div>`;
    if (el._html !== html) { el._html = html; el.innerHTML = html; }
  }
  // Kopīgs „sagatavošanās” kontrolsaraksts: TV ekrāns + spēlētāju skaits
  function lobbyGuide({ screens, n, min, max, game, extra = [], start = 'host:start', startLabel = 'Sākt spēli ▶' }) {
    const enough = n >= min;
    return {
      step: 'Sagatavošanās',
      text: !enough ? `Gaidām spēlētājus — vajag vismaz ${min}.` : screens === 0 ? 'Gandrīz gatavs — atver TV ekrānu un sāc spēli.' : 'Viss gatavs — spied „Sākt spēli”.',
      checks: [
        screens == null ? null : { ok: screens > 0, text: screens > 0 ? 'TV ekrāns atvērts' : 'Atver <b>TV ekrānu</b> (saite augšā) uz televizora vai projektora' },
        { ok: enough && n <= (max || 99), text: `Spēlētāji: <b>${n}</b> (${min}–${max}) — lai telefonā atver <b>${location.host}/${game}</b> vai skenē QR kodu uz TV` },
        ...extra,
      ].filter(Boolean),
      actions: [{ label: startLabel, ev: start, gold: true, off: !enough }],
    };
  }
  // Spēlētāja selfijs (ja ir) vai rezerves saturs (iniciālis, emoji…)
  function face(id, fallback = '', cls = 'vk-face') {
    const P = window.__vkPhotos, v = id && P.v[id];
    return v ? `<img class="${cls}" src="/foto/${P.ns}/${encodeURIComponent(id)}.jpg?v=${v}" alt="" draggable="false">` : fallback;
  }
  // Mazs apaļš selfijs pirms vārda (tikai ja foto ir)
  const chip = (id) => face(id, '', 'vk-face vk-chip');
  return { medal, face, chip, guide, lobbyGuide, awardsHtml, help, tourStrip, countdown, audioCtx, countUp, flash, restart, balloon, esc, applyTheme, backupSave, backupLoad, syncBoard, postBoard, postJson, setTimer, timer, sorted, rankOf, unlockAudio, play, confetti };
})();

// Telefons kā pults: ekrāns neaizmieg spēles laikā, vārds tiek atcerēts starp spēlēm
(() => {
  let lock = null;
  async function keepAwake() {
    if (!('wakeLock' in navigator) || document.visibilityState !== 'visible' || lock) return;
    try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch (_) {}
  }
  document.addEventListener('visibilitychange', keepAwake);
  ['pointerdown', 'keydown'].forEach((ev) => addEventListener(ev, keepAwake, { passive: true }));
  keepAwake();

  const KEY = 'vk_name';
  function remember() {
    const form = document.getElementById('join'), inp = document.getElementById('name');
    if (!form || !inp) return;
    let saved = ''; try { saved = localStorage.getItem(KEY) || ''; } catch (_) {}
    if (saved && !inp.value) { inp.value = saved; }
    form.addEventListener('submit', () => { const v = inp.value.trim(); if (v) try { localStorage.setItem(KEY, v); } catch (_) {} }, true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', remember); else remember();
})();

// ---------- Selfijs pievienojoties (pēc izvēles) + pilnekrāna poga ----------
(() => {
  const FACE_KEY = 'vk_face';
  const isScreen = /\/screen\.html$/.test(location.pathname);
  const css = `
.vk-face{display:block;width:100%;height:100%;object-fit:cover;border-radius:50%}
.vk-pod{width:13vh;height:13vh;margin:0 auto .6vh;box-shadow:0 0 0 .5vh #f2e9d8,0 1.4vh 3vh rgba(0,0,0,.45);animation:vkPop .5s 2s both}
@keyframes vkPop{from{opacity:0;transform:scale(.4)}}
.dead .vk-face,.off .vk-face{filter:grayscale(1) brightness(.6)}
.vk-chip{display:inline-block;width:1.45em;height:1.45em;margin:-.3em .4em -.3em 0;vertical-align:middle;box-shadow:0 0 0 2px rgba(242,233,216,.55)}
.vk-selfie{display:flex;align-items:center;gap:12px;margin:12px 0 4px;text-align:left}
.vk-selfie .ph{flex:none;width:56px;height:56px;border-radius:50%;display:grid;place-items:center;font-size:24px;background:rgba(242,233,216,.08);border:1.5px dashed rgba(242,233,216,.35);overflow:hidden}
.vk-selfie.has .ph{border:2px solid #ff4a32}
.vk-selfie .tx{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.vk-selfie .tx b{font:600 15px/1.2 'Space Grotesk',system-ui,sans-serif;color:inherit}
.vk-selfie .tx small{font:400 12px/1.3 'Space Grotesk',system-ui,sans-serif;opacity:.65}
.vk-selfie button{all:unset;cursor:pointer;-webkit-tap-highlight-color:transparent}
.vk-selfie .pick{display:flex;align-items:center;gap:12px;flex:1;min-width:0}
.vk-selfie .del{font:500 12px/1 'Space Grotesk',system-ui,sans-serif;padding:8px 10px;border-radius:8px;opacity:.7;display:none}
.vk-selfie.has .del{display:block}
.vk-selfie .err{color:#ff6b55}
#vkMe{position:fixed;z-index:8999;left:12px;bottom:calc(12px + env(safe-area-inset-bottom));width:46px;height:46px;border-radius:50%;padding:0;border:2px solid rgba(242,233,216,.45);background:rgba(18,12,28,.75);color:#f2e9d8;font-size:20px;display:grid;place-items:center;overflow:hidden;cursor:pointer;backdrop-filter:blur(6px);box-shadow:0 4px 14px rgba(0,0,0,.4)}
#vkMe.has{border-color:#ff4a32}
body.vk-has-me{padding-bottom:calc(70px + env(safe-area-inset-bottom))}
#vkMe[hidden]{display:none}
#vkMeSheet{position:fixed;z-index:9001;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center}
#vkMeSheet[hidden]{display:none}
#vkMeSheet .in{width:100%;max-width:460px;box-sizing:border-box;background:#1c1428;color:#f2e9d8;border-radius:20px 20px 0 0;padding:20px 18px calc(20px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:10px;font-family:'Space Grotesk',system-ui,sans-serif;animation:vkUp .25s both}
@keyframes vkUp{from{transform:translateY(40%);opacity:0}}
#vkMeSheet .top{display:flex;align-items:center;gap:14px;margin-bottom:6px}
#vkMeSheet .top .ph{width:64px;height:64px;border-radius:50%;overflow:hidden;display:grid;place-items:center;font-size:28px;background:rgba(242,233,216,.08);flex:none}
#vkMeSheet .top b{display:block;font-size:17px}
#vkMeSheet .top small{opacity:.65;font-size:13px}
#vkMeSheet button{font:600 16px/1 'Space Grotesk',system-ui,sans-serif;padding:16px;border-radius:14px;border:1px solid rgba(242,233,216,.2);background:rgba(242,233,216,.06);color:inherit;cursor:pointer}
#vkMeSheet button.go{background:#f2e9d8;color:#120c1c;border-color:#f2e9d8}
#vkMeSheet .msg{min-height:18px;font-size:13px;text-align:center;opacity:.8}
#vkMeSheet .msg.err{color:#ff6b55;opacity:1}
#vkFs{position:fixed;z-index:9000;bottom:2.2vh;right:2.2vh;width:5vh;height:5vh;border-radius:1.2vh;border:1px solid rgba(242,233,216,.22);background:rgba(18,12,28,.55);color:#f2e9d8;display:grid;place-items:center;cursor:pointer;backdrop-filter:blur(6px);transition:opacity .4s;opacity:0;pointer-events:none}
#vkFs.tv.show{opacity:.85;pointer-events:auto}
#vkFs svg{width:2.6vh;height:2.6vh}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  // Foto → kvadrāts 240×240 JPEG (~15–30 KB), lai to var droši sūtīt caur savienojumu
  async function shrink(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
      const S = 240, side = Math.min(img.naturalWidth, img.naturalHeight);
      if (!side) throw new Error('empty');
      const c = document.createElement('canvas'); c.width = c.height = S;
      const g = c.getContext('2d');
      g.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, S, S);
      let q = 0.82, out = c.toDataURL('image/jpeg', q);
      while (out.length > 110000 && q > 0.4) { q -= 0.12; out = c.toDataURL('image/jpeg', q); }
      return out;
    } finally { URL.revokeObjectURL(url); }
  }
  const getFace = () => { try { return localStorage.getItem(FACE_KEY) || ''; } catch (_) { return ''; } };
  function selfie() {
    const form = document.getElementById('join'), inp = document.getElementById('name');
    if (!form || !inp || form.querySelector('.vk-selfie')) return;
    const box = document.createElement('div'); box.className = 'vk-selfie';
    box.innerHTML = '<button type="button" class="pick"><span class="ph">📷</span><span class="tx"><b>Pievieno selfiju</b><small>Pēc izvēles · tava seja uz TV</small></span></button><button type="button" class="del">Noņemt</button><input type="file" accept="image/*" capture="user" hidden>';
    inp.insertAdjacentElement('afterend', box);
    const ph = box.querySelector('.ph'), b = box.querySelector('.tx b'), sm = box.querySelector('.tx small'), file = box.querySelector('input');
    function paint() {
      const f = getFace();
      box.classList.toggle('has', !!f);
      ph.innerHTML = f ? `<img class="vk-face" src="${f}" alt="">` : '📷';
      b.textContent = f ? 'Selfijs gatavs' : 'Pievieno selfiju';
      sm.textContent = f ? 'Pieskaries, lai nomainītu' : 'Pēc izvēles · tava seja uz TV';
      sm.classList.remove('err');
    }
    box.addEventListener('vk:repaint', paint);
    box.querySelector('.pick').onclick = () => file.click();
    box.querySelector('.del').onclick = () => { try { localStorage.removeItem(FACE_KEY); } catch (_) {} paint(); };
    file.onchange = async () => {
      const f = file.files && file.files[0]; file.value = '';
      if (!f) return;
      b.textContent = 'Apstrādā…';
      try { const d = await shrink(f); try { localStorage.setItem(FACE_KEY, d); } catch (_) {} paint(); }
      catch (_) { paint(); sm.textContent = 'Šo attēlu neizdevās nolasīt — pamēģini vēlreiz'; sm.classList.add('err'); }
    };
    paint();
  }

  // Selfija maiņa jau spēlē esot: maza apaļa poga apakšējā kreisajā stūrī (redzama, kad pievienošanās forma ir paslēpta)
  function selfieChanger() {
    const form = document.getElementById('join');
    if (!form || isScreen) return;
    const btn = document.createElement('button');
    btn.id = 'vkMe'; btn.type = 'button'; btn.hidden = true; btn.title = 'Mainīt selfiju'; btn.setAttribute('aria-label', 'Mainīt selfiju');
    const sheet = document.createElement('div'); sheet.id = 'vkMeSheet'; sheet.hidden = true;
    sheet.innerHTML = '<div class="in"><div class="top"><span class="ph"></span><span><b>Tavs selfijs</b><small>Redzams uz TV pie tava vārda</small></span></div><button type="button" class="go">📷 Uzņemt jaunu / izvēlēties bildi</button><button type="button" class="rm">Noņemt selfiju</button><button type="button" class="x">Aizvērt</button><div class="msg"></div><input type="file" accept="image/*" capture="user" hidden></div>';
    document.body.append(btn, sheet);
    const ph = sheet.querySelector('.ph'), msg = sheet.querySelector('.msg'), file = sheet.querySelector('input'), rm = sheet.querySelector('.rm');
    const say = (t, err) => { msg.textContent = t || ''; msg.classList.toggle('err', !!err); };
    function paint() {
      const f = getFace();
      btn.classList.toggle('has', !!f);
      btn.innerHTML = f ? `<img class="vk-face" src="${f}" alt="">` : '📷';
      ph.innerHTML = f ? `<img class="vk-face" src="${f}" alt="">` : '📷';
      rm.hidden = !f;
      const fp = form.querySelector('.vk-selfie'); if (fp) fp.dispatchEvent(new Event('vk:repaint'));
    }
    const sync = () => {
      const formHidden = form.classList.contains('hidden') || form.offsetParent === null;
      const on = !!(formHidden && window.__vkFace && window.__vkFace.joined());
      btn.hidden = !on || !sheet.hidden;
      document.body.classList.toggle('vk-has-me', on); // vieta lapas apakšā, lai poga neko neaizsedz
    };
    btn.onclick = () => { paint(); say(''); sheet.hidden = false; sync(); };
    const close = () => { sheet.hidden = true; sync(); };
    sheet.querySelector('.x').onclick = close;
    sheet.addEventListener('click', (e) => { if (e.target === sheet) close(); });
    sheet.querySelector('.go').onclick = () => file.click();
    rm.onclick = async () => {
      try { localStorage.removeItem(FACE_KEY); } catch (_) {}
      paint(); say('Noņem…');
      const r = await window.__vkFace.send(null);
      say(r.error ? r.error : 'Selfijs noņemts ✔', !!r.error);
    };
    file.onchange = async () => {
      const f = file.files && file.files[0]; file.value = '';
      if (!f) return;
      say('Apstrādā…');
      let d;
      try { d = await shrink(f); } catch (_) { return say('Šo attēlu neizdevās nolasīt — pamēģini vēlreiz', true); }
      try { localStorage.setItem(FACE_KEY, d); } catch (_) {}
      paint(); say('Sūta uz TV…');
      const r = await window.__vkFace.send(d);
      if (r.error && /Pārāk bieži/.test(r.error)) { await new Promise((ok) => setTimeout(ok, 1600)); Object.assign(r, await window.__vkFace.send(d)); }
      say(r.error ? r.error : 'Selfijs nomainīts — redzams uz TV ✔', !!r.error);
      if (!r.error) setTimeout(close, 1200);
    };
    paint();
    setInterval(sync, 700);
  }

  // Pilnekrāns: telefonā (kur pārlūks atļauj) un uz TV ekrāna (poga parādās, pakustinot peli; arī taustiņš F)
  function fullscreen() {
    const d = document, root = d.documentElement;
    const can = d.fullscreenEnabled || d.webkitFullscreenEnabled;
    const standalone = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone;
    const player = /^\/[a-z]+\/(index\.html)?$/.test(location.pathname) && !/^\/turnirs\//.test(location.pathname);
    if (!can || standalone || !(player || isScreen)) return;
    const isFs = () => !!(d.fullscreenElement || d.webkitFullscreenElement);
    const toggle = () => {
      if (isFs()) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
      else { const r = (root.requestFullscreen || root.webkitRequestFullscreen).call(root, { navigationUI: 'hide' }); if (r && r.catch) r.catch(() => {}); }
    };
    if (player) {
      // Telefonā: pilnekrāns ieslēdzas, nospiežot „Pievienoties”; pēc lapas pārlādes — ar pirmo pieskārienu.
      // Ja spēlētājs pats iziet no pilnekrāna, vairs neuzbāžamies.
      const coarse = matchMedia('(pointer: coarse)').matches;
      if (!coarse) return;
      const KEY = 'vk_fs';
      const want = () => { try { return sessionStorage.getItem(KEY) === '1'; } catch (_) { return false; } };
      const setWant = (v) => { try { if (v) sessionStorage.setItem(KEY, '1'); else sessionStorage.removeItem(KEY); } catch (_) {} };
      const go = () => { if (!isFs()) { const r = (root.requestFullscreen || root.webkitRequestFullscreen).call(root, { navigationUI: 'hide' }); if (r && r.catch) r.catch(() => {}); } };
      const form = document.getElementById('join');
      if (form) form.addEventListener('submit', () => { setWant(true); go(); }, true);
      addEventListener('pointerup', () => { if (want()) go(); }, { passive: true });
      let was = false;
      const onChange = () => { const now = isFs(); if (was && !now) setWant(false); was = now; };
      d.addEventListener('fullscreenchange', onChange); d.addEventListener('webkitfullscreenchange', onChange);
      return;
    }
    if (isScreen) addEventListener('keydown', (e) => { if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !/INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || '')) toggle(); });
    if (isScreen && document.getElementById('fs')) return; // TV lapai jau ir sava pilnekrāna poga
    const btn = document.createElement('button');
    btn.id = 'vkFs'; btn.type = 'button'; btn.title = 'Pilnekrāns'; btn.setAttribute('aria-label', 'Pilnekrāns');
    if (isScreen) btn.className = 'tv';
    const ico = () => { btn.innerHTML = isFs()
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>'; };
    ico();
    btn.onclick = (e) => { e.stopPropagation(); toggle(); };
    d.addEventListener('fullscreenchange', ico); d.addEventListener('webkitfullscreenchange', ico);
    document.body.appendChild(btn);
    if (isScreen) {
      let t = 0;
      const wake = () => { btn.classList.add('show'); clearTimeout(t); t = setTimeout(() => btn.classList.remove('show'), 2500); };
      addEventListener('mousemove', wake, { passive: true });
    }
  }
  const init = () => { selfie(); selfieChanger(); fullscreen(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

// ---------- TV: identa ievads, kanāla pārslēgšana, mērķa tabula gaidot ----------
(() => {
  if (!/\/screen\.html$/.test(location.pathname) || /\/turnirs\//.test(location.pathname)) return;
  const game = (document.title.split(' — ')[0] || 'Spēle').trim();
  const css = `
#vkIdent,#vkCard{position:fixed;inset:0;z-index:9600;display:grid;place-items:center;pointer-events:none;opacity:0;visibility:hidden;transition:opacity .5s,visibility 0s .5s}
#vkIdent.on,#vkCard.on{opacity:1;visibility:visible;transition:opacity .4s}
#vkIdent{background:radial-gradient(ellipse at 50% 40%,#2a1a3a,#120c1c 70%);color:#f2e9d8;text-align:center}
#vkIdent .k{font:500 2.2vh/1 'JetBrains Mono',monospace;letter-spacing:.32em;text-transform:uppercase;color:#b9ad99;display:inline-flex;gap:1.4vh;align-items:center}
#vkIdent .k i{width:1.3vh;height:1.3vh;border-radius:50%;background:#ff4a32;box-shadow:0 0 2vh #ff4a32}
#vkIdent h1{margin:3vh 0 0;font:400 15vh/1 'Gloock',Georgia,serif;letter-spacing:-.03em;font-synthesis:none}
#vkIdent .r{width:0;height:2px;background:#ff4a32;margin:4vh auto 0}
#vkIdent.on .k{animation:vkUp .7s .1s both}
#vkIdent.on h1{animation:vkUp .8s .35s both}
#vkIdent.on .r{animation:vkRule 1.6s .6s cubic-bezier(.2,.7,.2,1) forwards}
#vkIdent .s{margin-top:2.4vh;font:italic 400 2.6vh/1.3 'Source Serif 4',Georgia,serif;color:#b9ad99}
#vkIdent.on .s{animation:vkUp .8s .9s both}
@keyframes vkUp{from{opacity:0;transform:translateY(3vh)}}
@keyframes vkRule{to{width:40vh}}
#vkCh{position:fixed;inset:0;z-index:9590;pointer-events:none;opacity:0;background:repeating-linear-gradient(0deg,rgba(242,233,216,.13) 0 2px,transparent 2px 5px),#120c1c}
#vkCh.go{animation:vkCh .42s ease-out}
@keyframes vkCh{0%{opacity:0;transform:scaleY(1)}25%{opacity:.85;transform:scaleY(1.02) translateY(-.6vh)}55%{opacity:.6;transform:scaleY(.04)}100%{opacity:0;transform:scaleY(.01)}}
#vkCard{background:#120c1c;color:#f2e9d8}
#vkCard .bars{position:absolute;inset:0 0 34vh;display:flex}
#vkCard .bars b{flex:1}
#vkCard .low{position:absolute;left:0;right:0;bottom:22vh;height:12vh;display:flex}
#vkCard .low b{flex:1}
#vkCard .foot{position:absolute;left:0;right:0;bottom:0;height:22vh;display:flex;align-items:center;justify-content:space-between;padding:0 6vw;background:#0b0810;border-top:2px solid #2a2236}
#vkCard .foot span{font:500 2.2vh/1.4 'JetBrains Mono',monospace;letter-spacing:.2em;text-transform:uppercase;color:#b9ad99}
#vkCard .foot em{font:italic 400 3vh/1.3 'Source Serif 4',Georgia,serif;color:#f2e9d8;letter-spacing:0;text-transform:none}
#vkCard .disc{position:relative;z-index:1;width:46vh;height:46vh;border-radius:50%;background:#120c1c;border:.6vh solid #f2e9d8;display:grid;place-items:center;text-align:center;margin-bottom:22vh;box-shadow:0 0 0 1.2vh #120c1c,0 0 0 1.5vh rgba(242,233,216,.4)}
#vkCard .disc h2{margin:0;font:400 7.5vh/.95 'Gloock',Georgia,serif;font-synthesis:none}
#vkCard .disc h2 em{display:block;font-style:normal;color:#ff4a32;margin-top:.16em}
#vkCard .disc small{display:block;margin-top:2vh;font:500 1.8vh/1 'JetBrains Mono',monospace;letter-spacing:.24em;text-transform:uppercase;color:#b9ad99}
#vkCard .disc .clk{display:block;margin-top:1.6vh;font:500 3.4vh/1 'JetBrains Mono',monospace;color:#f2e9d8;letter-spacing:.08em}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const mk = (id, html) => { const d = document.createElement('div'); d.id = id; d.innerHTML = html; document.body.appendChild(d); return d; };
  const esc = (x) => String(x).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const ident = mk('vkIdent', `<div><div class="k"><i></i>Spēļu vakars piedāvā</div><h1>${esc(game)}</h1><div class="r"></div><div class="s">Gaismas nost. Telefoni rokās.</div></div>`);
  const ch = mk('vkCh', '');
  const bars = ['#f2e9d8', '#e8c547', '#5fb7c9', '#3fb67f', '#c45ab3', '#ff4a32', '#3b5bdb'];
  const card = mk('vkCard', `<div class="bars">${bars.map((c) => `<b style="background:${c}"></b>`).join('')}</div>
<div class="low">${['#3b5bdb', '#120c1c', '#c45ab3', '#120c1c', '#5fb7c9', '#120c1c', '#f2e9d8'].map((c) => `<b style="background:${c}"></b>`).join('')}</div>
<div class="disc"><div><h2>Spēļu<em>vakars</em></h2><small>${esc(game)}</small><span class="clk"></span></div></div>
<div class="foot"><span>Pārraide drīz sāksies</span><em>Skenē QR kodu un pievienojies</em></div>`);
  ident.setAttribute('aria-hidden', 'true'); ch.setAttribute('aria-hidden', 'true'); card.setAttribute('aria-hidden', 'true');

  let identT = 0;
  function playIdent() {
    clearTimeout(identT); hideCard();
    ident.classList.remove('on'); void ident.offsetWidth; ident.classList.add('on');
    window.VK && VK.play('ident');
    identT = setTimeout(() => ident.classList.remove('on'), 2200);
  }
  let lastCh = 0;
  function channel() {
    if (ident.classList.contains('on') || Date.now() - lastCh < 1500) return;
    lastCh = Date.now();
    ch.classList.remove('go'); void ch.offsetWidth; ch.classList.add('go');
  }

  // Mērķa tabula: kamēr lobijā nav neviena spēlētāja — ik pa 45 s uz 15 s (QR paliek redzams pārējā laikā)
  let idleT = 0, cardT = 0, clkT = 0;
  function hideCard() { clearTimeout(cardT); clearInterval(clkT); card.classList.remove('on'); }
  function showCard() {
    card.classList.add('on');
    const tick = () => { const d = new Date(); card.querySelector('.clk').textContent = d.toLocaleTimeString('lv-LV', { hour: '2-digit', minute: '2-digit', second: '2-digit' }); };
    tick(); clkT = setInterval(tick, 1000);
    cardT = setTimeout(() => { hideCard(); idleLoop(); }, 15000);
  }
  function idleLoop() { clearTimeout(idleT); idleT = setTimeout(showCard, 45000); }
  function stopIdle() { clearTimeout(idleT); idleT = 0; hideCard(); }
  const count = (s) => Array.isArray(s.players) ? s.players.length
    : Array.isArray(s.teams) ? s.teams.reduce((a, t) => a + ((t.members && t.members.length) || 0), 0) : 0;

  let phase = null, idle = false;
  addEventListener('vk:state', (e) => {
    const s = e.detail; if (!s || typeof s.phase !== 'string') return;
    if (phase === 'lobby' && s.phase !== 'lobby') playIdent();
    else if (phase && phase !== s.phase) channel();
    phase = s.phase;
    const nowIdle = s.phase === 'lobby' && count(s) === 0;
    if (nowIdle && !idle) idleLoop(); else if (!nowIdle && idle) stopIdle();
    idle = nowIdle;
  });
  window.VKtv = { ident: playIdent, channel, card: showCard, hideCard };
})();
