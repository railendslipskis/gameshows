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
  const wrapped = function (...args) {
    const s = orig.apply(this, args);
    if (s && !socks.has(s) && typeof s.on === 'function') {
      socks.add(s);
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
    return new Promise((res) => socket.emit(event, b, (r) => res(!!r.ok)));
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

  // ---------- Balss diktors (pārlūka runas sintēze latviski) ----------
  // Latviešu balsis: Microsoft Edge (Everita/Nils Online), daļa Android/Windows ierīču. Chrome datorā parasti nav.
  let lvVoice = null;
  const synth = window.speechSynthesis;
  function pickVoice() {
    const vs = synth ? synth.getVoices() : [];
    lvVoice = vs.find((v) => /^lv/i.test(v.lang) && /natural|online|neural/i.test(v.name)) || vs.find((v) => /^lv/i.test(v.lang)) || null;
    return lvVoice;
  }
  if (synth) { pickVoice(); synth.addEventListener?.('voiceschanged', pickVoice); }
  let warnEl = null;
  function voiceWarn() {
    if (warnEl) return;
    warnEl = document.createElement('div'); warnEl.className = 'vk-voicewarn';
    warnEl.innerHTML = '🔇 <b>Balss diktors:</b> šajā pārlūkā nav latviešu balss. Atver TV ekrānu <b>Microsoft Edge</b> pārlūkā.';
    document.body.appendChild(warnEl);
    setTimeout(() => warnEl.classList.add('off'), 14000);
  }
  let speaking = 0;
  function say(text, { interrupt = false } = {}) {
    if (!synth || !text) return false;
    if (!lvVoice && !pickVoice()) { if (synth.getVoices().length) voiceWarn(); else setTimeout(() => { if (pickVoice()) say(text); else voiceWarn(); }, 1200); return false; }
    if (interrupt) synth.cancel();
    const u = new SpeechSynthesisUtterance(String(text).replace(/<[^>]+>/g, ''));
    u.voice = lvVoice; u.lang = lvVoice.lang; u.rate = 1.03;
    const done = () => { speaking = Math.max(0, speaking - 1); if (!speaking) window.Music?.voiceDuck?.(false); };
    u.onstart = () => { speaking++; window.Music?.voiceDuck?.(true); };
    u.onend = done; u.onerror = done;
    synth.speak(u);
    return true;
  }
  // Paziņo vienu reizi katram notikumam (key). Pirmajās sekundēs pēc lapas ielādes tikai atceras, nerunā.
  const said = new Set(), loadedAt = Date.now();
  function announce(key, text, on, opts) {
    if (!key || said.has(key)) return;
    said.add(key); if (said.size > 400) said.clear();
    if (!on || Date.now() - loadedAt < 2500) return;
    say(text, opts);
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
  return { guide, lobbyGuide, say, announce, awardsHtml, help, tourStrip, countdown, audioCtx, countUp, flash, restart, balloon, esc, applyTheme, backupSave, backupLoad, syncBoard, setTimer, timer, sorted, rankOf, unlockAudio, play, confetti };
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

// ---------- 🎉 „Kamēr gaidām”: emoji spams uz TV + īsumā par spēli (tikai lobijā) ----------
(() => {
  const m = location.pathname.match(/^\/(jeopardy|dziesmas|alias|memais|tonis|kurmis|blefs|pilseta)\/(index\.html|screen\.html)?$/);
  if (!m || typeof window.io !== 'function') return;
  const game = m[1], tv = m[2] === 'screen.html';
  const EMOJI = ['😂', '🔥', '👏', '😱', '😍', '🎉', '🤡', '👀', '💀', '🍕'];
  const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const css = `
#vkWarm{position:fixed;left:0;right:0;bottom:0;z-index:800;padding:12px 14px calc(12px + env(safe-area-inset-bottom));background:rgba(18,12,28,.96);border-top:1px solid rgba(242,233,216,.18);border-radius:18px 18px 0 0;box-shadow:0 -14px 40px rgba(0,0,0,.4);backdrop-filter:blur(8px);color:#f2e9d8;font-family:'Space Grotesk',system-ui,sans-serif;transform:translateY(110%);transition:transform .45s cubic-bezier(.2,.8,.2,1)}
#vkWarm.on{transform:none}
#vkWarm .eb{display:flex;justify-content:space-between;align-items:center;gap:8px;font:500 11px/1 'JetBrains Mono',monospace;letter-spacing:.18em;text-transform:uppercase;color:#b9ad99}
#vkWarm .eb i{display:inline-block;width:7px;height:7px;border-radius:50%;background:#ff4a32;margin-right:8px;vertical-align:1px}
#vkWarm .x{appearance:none;background:none;border:0;color:#b9ad99;font:600 12px/1 'Space Grotesk',sans-serif;cursor:pointer;padding:4px 0 4px 8px;letter-spacing:0;text-transform:none}
#vkWarm .em{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin-top:10px}
#vkWarm .em button{appearance:none;border:1px solid rgba(242,233,216,.16);background:rgba(242,233,216,.06);border-radius:14px;font-size:28px;line-height:1;padding:9px 0;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;user-select:none;transition:transform .08s}
#vkWarm .em button:active,#vkWarm .em button.hit{transform:scale(.86);background:rgba(255,74,50,.22)}
#vkWarm.min .body{display:none}
#vkWarm details{margin:10px 0 0;border:0;border-top:1px solid rgba(242,233,216,.14);border-radius:0;background:none;box-shadow:none;padding:8px 0 0;font:400 14px/1.45 'Source Serif 4',Georgia,serif;color:#d9cfbd}
#vkWarm summary{cursor:pointer;padding:0;background:none;font:600 13px/1.4 'Space Grotesk',system-ui,sans-serif;color:#f2e9d8;list-style:none}
#vkWarm summary::after{content:' ▾';color:#b9ad99}
#vkWarm details[open] summary::after{content:' ▴'}
#vkWarm details p{margin:6px 0}
#vkWarm details a{color:#ff8a78}
body.vk-warm-phone{padding-bottom:var(--vkWarmH,0px)!important}
#vkFly{position:fixed;inset:0;z-index:850;pointer-events:none;overflow:hidden}
#vkFly .e{position:absolute;bottom:-12vh;display:flex;flex-direction:column;align-items:center;animation:vkFly var(--d,3.2s) cubic-bezier(.3,.6,.4,1) forwards;will-change:transform,opacity}
#vkFly .e b{font-size:var(--s,7vh);line-height:1;filter:drop-shadow(0 .6vh 1.2vh rgba(0,0,0,.45));animation:vkWob 1.1s ease-in-out infinite alternate}
#vkFly .e span{margin-top:.4vh;padding:.3vh 1vh;border-radius:99px;background:rgba(18,12,28,.75);color:#f2e9d8;font:600 1.5vh/1.2 'Space Grotesk',sans-serif;white-space:nowrap}
@keyframes vkFly{0%{transform:translate(0,0) scale(.6);opacity:0}10%{opacity:1;transform:translate(calc(var(--dx)*.1),-12vh) scale(1.05)}80%{opacity:1}100%{transform:translate(var(--dx),-92vh) scale(1);opacity:0}}
@keyframes vkWob{from{transform:rotate(-10deg)}to{transform:rotate(10deg)}}
#vkCombo{position:fixed;right:3vw;top:12vh;z-index:851;pointer-events:none;font:400 6vh/1 'Gloock',Georgia,serif;color:#ff4a32;text-shadow:0 .4vh 2vh rgba(0,0,0,.5);opacity:0;transform:scale(.6);transition:opacity .25s,transform .25s}
#vkCombo.on{opacity:1;transform:scale(1)}
#vkCombo small{display:block;text-align:right;font:500 1.6vh/1.4 'JetBrains Mono',monospace;letter-spacing:.2em;text-transform:uppercase;color:#f2e9d8}`;
  let sock = null, el = null, fly = null, combo = null, inLobby = false, closed = false, detOpen = false, rules = null;
  try { closed = sessionStorage.getItem('vk_warm_min') === '1'; } catch (_) {}
  const myName = () => { try { return localStorage.getItem('vk_name') || ''; } catch (_) { return ''; } };
  const pad = () => { if (!tv && el) document.body.style.setProperty('--vkWarmH', (el.classList.contains('on') ? el.offsetHeight : 0) + 'px'); };

  function build() {
    if (el || fly) return;
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    if (tv) {
      fly = document.createElement('div'); fly.id = 'vkFly'; document.body.appendChild(fly);
      combo = document.createElement('div'); combo.id = 'vkCombo'; document.body.appendChild(combo);
      return;
    }
    el = document.createElement('div'); el.id = 'vkWarm'; if (closed) el.classList.add('min');
    document.body.appendChild(el);
    el.addEventListener('toggle', (e) => { if (e.target.tagName === 'DETAILS') { detOpen = e.target.open; pad(); } }, true);
    // pointerdown — lai straujš spams strādā bez klikšķa aizkaves
    el.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('button[data-i]'); if (!b || !sock) return;
      e.preventDefault();
      sock.emit('emoji', { i: +b.dataset.i, name: myName() });
      b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 90);
      navigator.vibrate && navigator.vibrate(12);
    });
    el.addEventListener('click', (e) => {
      if (!e.target.closest('.x')) return;
      closed = !closed; el.classList.toggle('min', closed); render();
      try { sessionStorage.setItem('vk_warm_min', closed ? '1' : '0'); } catch (_) {}
    });
    if (!window.RULES) { const s = document.createElement('script'); s.src = '/rules.js'; s.onload = () => { rules = window.RULES && window.RULES[game]; render(); }; document.head.appendChild(s); }
    else rules = window.RULES[game];
    render();
  }
  function render() {
    if (!el) return;
    const intro = rules ? `<details ${detOpen ? 'open' : ''}><summary>Īsumā par spēli „${esc(rules.name)}”</summary><p>${rules.intro}</p>${rules.tips && rules.tips[0] ? `<p><i>Padoms:</i> ${rules.tips[0]}</p>` : ''}<p><a href="/noteikumi.html?spele=${game}" target="_blank">Visi noteikumi →</a></p></details>` : '';
    el.innerHTML = `<div class="eb"><span><i></i>Kamēr gaidām — spamo uz TV!</span><button class="x">${closed ? 'Atvērt ▴' : 'Sakļaut ▾'}</button></div>
<div class="body"><div class="em">${EMOJI.map((e, i) => `<button data-i="${i}" aria-label="${e}">${e}</button>`).join('')}</div>${intro}</div>`;
    pad();
  }

  // TV: emoji uzlido no apakšas ar sūtītāja vārdu; daudz pēc kārtas → kombo skaitītājs
  let live = 0, hits = 0, comboT = 0, lastName = {};
  function launch({ i, name }) {
    if (!fly || !EMOJI[i]) return;
    hits++; clearTimeout(comboT);
    if (hits >= 15) { combo.innerHTML = `×${hits}<small>Kombo</small>`; combo.classList.add('on'); }
    comboT = setTimeout(() => { hits = 0; combo.classList.remove('on'); }, 1400);
    if (live > 70) return;
    const d = document.createElement('div'); d.className = 'e';
    const showName = name && Date.now() - (lastName[name] || 0) > 1200; // vārds ne pie katra emoji, lai nav haoss
    if (showName) lastName[name] = Date.now();
    d.innerHTML = `<b>${EMOJI[i]}</b>${showName ? `<span>${esc(name)}</span>` : ''}`;
    d.style.left = (6 + Math.random() * 84) + 'vw';
    d.style.setProperty('--dx', ((Math.random() - .5) * 16) + 'vw');
    d.style.setProperty('--d', (2.6 + Math.random() * 1.4) + 's');
    d.style.setProperty('--s', (5.5 + Math.random() * 3.5) + 'vh');
    fly.appendChild(d); live++;
    d.addEventListener('animationend', (ev) => { if (ev.target === d) { d.remove(); live--; } });
  }

  function start() {
    if (sock) return;
    build();
    sock = window.io('/sildisana');
    sock.on('connect', () => sock.emit('join', { game }));
    if (tv) sock.on('emoji', launch);
    if (el) { el.classList.add('on'); requestAnimationFrame(pad); }
  }
  function stop() {
    if (!sock) return;
    sock.disconnect(); sock = null;
    if (el) { el.classList.remove('on'); pad(); }
  }
  const vis = (id) => { const x = document.getElementById(id); return !!(x && !x.classList.contains('hidden') && getComputedStyle(x).display !== 'none'); };
  let phase = null;
  function check() {
    const joined = tv || (!vis('join') && !vis('pick'));
    inLobby = phase === 'lobby' && joined;
    if (inLobby) start(); else stop();
  }
  addEventListener('vk:state', (e) => { const s = e.detail; if (!s || typeof s.phase !== 'string') return; phase = s.phase; check(); });
  // pievienošanās forma pazūd pēc servera atbildes — pārbauda vēlreiz
  setInterval(() => { if (phase) check(); }, 1000);
  if (!tv) document.body.classList.add('vk-warm-phone');
})();
