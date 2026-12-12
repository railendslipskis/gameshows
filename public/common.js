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
  function confetti(n = 120) {
    if (document.hidden) return;
    const colors = ['#ffd0a0', '#9d45ff', '#ff5ea8', '#5ee2ff', '#7dffb0', '#fff36b'];
    for (let i = 0; i < n; i++) {
      const d = document.createElement('div');
      d.className = 'confetti';
      d.style.left = Math.random() * 100 + 'vw';
      d.style.background = colors[i % colors.length];
      d.style.animationDuration = 2.5 + Math.random() * 2.5 + 's';
      d.style.animationDelay = Math.random() * 1.5 + 's';
      d.style.transform = `rotate(${Math.random() * 360}deg)`;
      document.body.appendChild(d);
      setTimeout(() => d.remove(), 6500);
    }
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
  function balloon() {
    const d = document.createElement('div');
    d.className = 'balloon';
    d.textContent = ['🎈', '🎈', '🎉', '🎁', '🎂', '✨'][Math.floor(Math.random() * 6)];
    d.style.left = Math.random() * 95 + 'vw';
    d.style.setProperty('--dx', (Math.random() * 20 - 10) + 'vw');
    d.style.setProperty('--rot', (Math.random() * 60 - 30) + 'deg');
    d.style.animationDuration = 8 + Math.random() * 6 + 's';
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 15000);
  }

  // ---------- Vakara apbalvojumi (beigu ekrāni) ----------
  function awardsHtml(list, { me, delay = 0, title = 'Vakara apbalvojumi' } = {}) {
    if (!list || !list.length) return '';
    return `<div class="vk-awards-wrap"><div class="vk-awards-h">${esc(title)}</div><div class="vk-awards">${list.map((a, i) => `<div class="vk-aw ${me && (a.ids || []).includes(me) ? 'mine' : ''}" style="animation-delay:${(delay + i * 0.18).toFixed(2)}s">
      <span class="ai">${esc(a.icon)}</span><small>${esc(a.title)}</small><b>${(a.names || []).map(esc).join(', ')}</b><span class="aw-v">${esc(a.value || '')}</span></div>`).join('')}</div></div>`;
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
  return { face, chip, guide, lobbyGuide, awardsHtml, help, tourStrip, countdown, audioCtx, countUp, flash, restart, balloon, esc, applyTheme, backupSave, backupLoad, syncBoard, postBoard, postJson, setTimer, timer, sorted, rankOf, unlockAudio, play, confetti };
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
      btn.hidden = !(formHidden && window.__vkFace && window.__vkFace.joined()) || !sheet.hidden;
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
    identT = setTimeout(() => ident.classList.remove('on'), 3300);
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
