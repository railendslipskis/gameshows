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
  const sounds = {
    buzz() { tone(880, 0, 0.35); },
    correct() { tone(660, 0, 0.15, 'sine', .25); tone(880, 0.13, 0.15, 'sine', .25); tone(1320, 0.26, 0.4, 'sine', .25); },
    wrong() { tone(160, 0, 0.6, 'sawtooth', .2); },
    dd() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.25, 'triangle', .25)); },
    open() { tone(1046, 0, 0.12, 'sine', .2); tone(1568, 0.08, 0.25, 'sine', .2); },
    timeup() { tone(300, 0, 0.25); tone(200, 0.28, 0.5); },
    // atpakaļskaitīšanas tikšķis: jo mazāk laika, jo augstāks un skaļāks; pēdējās 3 sekundes — divkāršs
    tick(n = 10) { const f = 700 + (10 - n) * 45, v = .12 + (10 - n) * .012; tone(f, 0, .07, 'square', v); if (n <= 3) tone(f * 1.25, .12, .07, 'square', v); },
    fanfare() { [[523, 0], [523, .15], [523, .3], [659, .45], [784, .75], [659, .95], [784, 1.1], [1047, 1.3]].forEach(([f, s]) => tone(f, s, .35, 'triangle', .25)); },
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
