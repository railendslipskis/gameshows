// 🎨 Tonis — zīmētie žetoni un ilustrācijas (inline SVG, bez ārējiem failiem).
// Serveris spēlētāju žetonu glabā kā atslēgu (KEYS), klients to zīmē kā glancētu krāsu žetonu ar simbolu.
(function (root) {
  const KEYS = ['🦊', '🐸', '🐼', '🐙', '🦄', '🐝', '🐧', '🦁', '🐳', '🍄', '🌵', '🍕', '🐢', '🦉', '🐞', '🦩', '🐯', '🍉', '🚀', '👾', '🐨', '🦔', '🌻', '🍒'];
  // [nosaukums, krāsa, simbols (viewBox -12..12, balts)]
  const star = (r1, r2, n = 5) => { let d = ''; for (let i = 0; i < n * 2; i++) { const r = i % 2 ? r2 : r1, a = (Math.PI * i) / n - Math.PI / 2; d += (i ? 'L' : 'M') + (r * Math.cos(a)).toFixed(2) + ' ' + (r * Math.sin(a)).toFixed(2); } return `<path d="${d}Z"/>`; };
  const rays = (n, r1, r2, w) => Array.from({ length: n }, (_, i) => { const a = (2 * Math.PI * i) / n; return `<line x1="${(r1 * Math.cos(a)).toFixed(2)}" y1="${(r1 * Math.sin(a)).toFixed(2)}" x2="${(r2 * Math.cos(a)).toFixed(2)}" y2="${(r2 * Math.sin(a)).toFixed(2)}" stroke-width="${w}" stroke-linecap="round"/>`; }).join('');
  const petals = (n, r, pr) => Array.from({ length: n }, (_, i) => { const a = (2 * Math.PI * i) / n - Math.PI / 2; return `<circle cx="${(r * Math.cos(a)).toFixed(2)}" cy="${(r * Math.sin(a)).toFixed(2)}" r="${pr}"/>`; }).join('');
  const T = [
    ['Zvaigzne', '#ff8a1f', star(8.6, 3.7)],
    ['Sirds', '#ff3b6b', '<path d="M0 8.4C-5.5 4.6-8.6 1.6-8.6-2.4c0-2.9 2.2-5 4.8-5 1.7 0 3 .9 3.8 2.3C.8-6.5 2.1-7.4 3.8-7.4c2.6 0 4.8 2.1 4.8 5 0 4-3.1 7-8.6 10.8z"/>'],
    ['Mēness', '#5b5bf0', '<path d="M2.6-8.4A8.6 8.6 0 1 0 8.4 4.2 7 7 0 0 1 2.6-8.4z"/>'],
    ['Zibens', '#f2b400', '<path d="M2-9.5-6.2 1.4h5.2L-2.4 9.5 6.2-1.6H1z"/>'],
    ['Lāse', '#1e9bff', '<path d="M0-9.4C3.2-4.8 6.6-1 6.6 3a6.6 6.6 0 0 1-13.2 0C-6.6-1-3.2-4.8 0-9.4z"/>'],
    ['Lapa', '#22b35e', '<path d="M-7.6 7.6C-8.6-2.6-1.6-8.6 8.6-8.6 8.6 1.6 2.6 8.6-7.6 7.6z"/><path d="M-7.6 7.6 3.2-3.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none" opacity=".55"/>'],
    ['Zieds', '#e2459b', petals(5, 4.6, 3.9) + '<circle r="2.9" fill="currentColor" opacity=".55"/>'],
    ['Saule', '#ff6a2b', '<circle r="4.6"/><g stroke="#fff">' + rays(8, 6.8, 9.4, 2) + '</g>'],
    ['Kronis', '#c58a00', '<path d="M-8.6 5.2-9.4-5.4-4.2-1 0-7.8 4.2-1 9.4-5.4 8.6 5.2z"/><rect x="-8.6" y="6.4" width="17.2" height="2.6" rx="1.3"/>'],
    ['Dimants', '#00a6b8', '<path d="M-5.2-7.4h10.4L9.4-2.4 0 9.2-9.4-2.4z"/><path d="M-9.4-2.4H9.4M-3-7.4-4-2.4 0 9.2 4-2.4 3-7.4" stroke="currentColor" stroke-width="1.1" fill="none" opacity=".45" stroke-linejoin="round"/>'],
    ['Āboliņš', '#3c9d2c', '<circle cx="0" cy="-4.4" r="4.2"/><circle cx="-4.2" cy="1.8" r="4.2"/><circle cx="4.2" cy="1.8" r="4.2"/><path d="M0 1.4 1.6 9.4" stroke="#fff" stroke-width="2" stroke-linecap="round"/>'],
    ['Nots', '#8f4bff', '<path d="M-1.4 4.6V-8.6l8.4-1.6v12.2" fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/><ellipse cx="-4.6" cy="5" rx="3.6" ry="2.8" transform="rotate(-20 -4.6 5)"/><ellipse cx="3.8" cy="2.8" rx="3.6" ry="2.8" transform="rotate(-20 3.8 2.8)"/>'],
    ['Piramīda', '#d4553b', '<path d="M0-8.6 9.4 7.6H-9.4z"/><path d="M0-8.6 2.6 7.6" stroke="currentColor" stroke-width="1.3" opacity=".45"/>'],
    ['Liesma', '#ff4d1a', '<path d="M0 9.4c-4.8 0-7.4-3.2-7.4-6.8 0-4.6 4-6.4 4.4-11.6 3 2 4.6 4.8 4.4 7.6 1.2-1 1.8-2.6 1.8-4.2 2.6 2.2 4.2 5.4 4.2 8.2 0 3.6-2.6 6.8-7.4 6.8z"/><path d="M0 9.4c-2 0-3.2-1.4-3.2-3.2 0-2 1.6-3 2.2-5.4C.8 2.2 3.2 3.8 3.2 6.2c0 1.8-1.2 3.2-3.2 3.2z" fill="currentColor" opacity=".45"/>'],
    ['Pārsla', '#3fa9e8', '<g stroke="#fff" fill="none" stroke-width="1.9" stroke-linecap="round">' + rays(6, 0, 9, 1.9) + '<path d="M-2.4-7.2 0-5l2.4-2.2M-2.4 7.2 0 5l2.4 2.2M-7.4-1.4-5.2-2.8l-.6-3M7.4 1.4 5.2 2.8l.6 3M7.4-1.4 5.2-2.8l.6-3M-7.4 1.4-5.2 2.8l-.6 3"/></g>'],
    ['Mākonis', '#7d8cff', '<path d="M-6.4 6.4a4.2 4.2 0 0 1-.6-8.4 5.8 5.8 0 0 1 11.2-1.6A4.8 4.8 0 0 1 6 6.4z"/>'],
    ['Krusts', '#ef3f5c', '<path d="M-2.8-9h5.6v6.2H9v5.6H2.8V9h-5.6V2.8H-9v-5.6h6.2z" rx="1"/>'],
    ['Gredzens', '#d1407a', '<circle r="6.4" fill="none" stroke="#fff" stroke-width="3.6"/><path d="M-3-9.4h6l-3 3.4z"/>'],
    ['Šūna', '#e08a00', '<path d="M0-9 7.8-4.5v9L0 9l-7.8-4.5v-9z"/><path d="M0-4.6 4 -2.3v4.6L0 4.6-4 2.3v-4.6z" fill="currentColor" opacity=".4"/>'],
    ['Vilnis', '#0fb5a5', '<path d="M-9.4 0c2.4-3.4 4.6-3.4 6.4 0s4.2 3.4 6.4 0 4.2-3.4 6 0M-9.4 6c2.4-3.4 4.6-3.4 6.4 0s4.2 3.4 6.4 0 4.2-3.4 6 0M-9.4-6c2.4-3.4 4.6-3.4 6.4 0s4.2 3.4 6.4 0 4.2-3.4 6 0" fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round"/>'],
    ['Planēta', '#6c4cf0', '<circle r="5.4"/><ellipse rx="10" ry="3.2" transform="rotate(-24)" fill="none" stroke="#fff" stroke-width="1.7"/><path d="M-5.2-1.4a5.4 5.4 0 0 1 10.4 0" fill="currentColor" opacity=".35"/>'],
    ['Bulta', '#2a7cf6', '<path d="M0-9.4 8 -1.4H3V9H-3V-1.4h-5z"/>'],
    ['Zivs', '#ff7a3d', '<path d="M-6.6 0C-3.6-5 3.6-6 7.6 0 3.6 6-3.6 5-6.6 0z"/><path d="M-5.4 0-9.6-4.6v9.2z"/><circle cx="3.6" cy="-1" r="1.2" fill="currentColor"/>'],
    ['Ķirši', '#d1123f', '<circle cx="-4" cy="4.6" r="4"/><circle cx="4.6" cy="3.4" r="4"/><path d="M-4 1C-3-4 0-7 3.8-8.6M4.6-.4C4.6-4 4.2-6.6 3.8-8.6" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/><path d="M3.8-8.6c2-1.4 4.4-1 5.4.6-2 1.2-4 1-5.4-.6z"/>'],
  ];
  let uid = 0, defsOn = false;
  // Kopīgie gradienti — vienreiz dokumentā (lai HTML ir stabils un nav jāpārzīmē)
  function defs() {
    if (defsOn || typeof document === 'undefined' || !document.body) return;
    defsOn = true;
    const d = document.createElement('div');
    d.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    d.innerHTML = `<svg width="0" height="0" aria-hidden="true"><defs>
      <radialGradient id="tn-gloss" cx="35%" cy="28%" r="80%"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></radialGradient>
      <linearGradient id="tn-pin1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#e6e1f0"/></linearGradient>
      <linearGradient id="tn-pin2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6e0"/><stop offset="1" stop-color="#ffc66b"/></linearGradient></defs></svg>`;
    document.body.prepend(d);
  }
  const idx = (k) => { const i = KEYS.indexOf(k); return i < 0 ? 0 : i; };
  const info = (k) => { const t = T[idx(k)]; return { name: t[0], color: t[1] }; };

  // Glancēts žetons: krāsains disks + balts simbols + atspīdums
  function token(k, { cls = 'tn-tok', title } = {}) {
    const [name, col, glyph] = T[idx(k)];
    defs();
    return `<svg class="${cls}" viewBox="-14 -14 28 28" role="img" aria-label="${title || name}">
      <circle r="13.4" fill="#fff"/><circle r="12" fill="${col}"/><circle r="12" fill="url(#tn-gloss)"/>
      <g transform="translate(.5 .8) scale(.92)" fill="#000" stroke="#000" opacity=".22" style="color:#000">${glyph}</g>
      <g transform="scale(.92)" fill="#fff" stroke="none" style="color:${col}">${glyph}</g>
      <ellipse cx="-4" cy="-7.6" rx="5.4" ry="2.2" fill="#fff" opacity=".35" transform="rotate(-24 -4 -7.6)"/>
    </svg>`;
  }

  // Žetona adata uz TV paletes (pilienveida, ar ēnu)
  function pin(k, round = 1) {
    const [, col, glyph] = T[idx(k)], g = round === 2 ? 'tn-pin2' : 'tn-pin1';
    defs();
    return `<svg class="tn-pin" viewBox="-16 -40 32 42" aria-hidden="true">
      <ellipse cx="0" cy="0" rx="5" ry="1.6" fill="#000" opacity=".45"/>
      <path d="M0 0C-3-6-14-12-14-24a14 14 0 0 1 28 0C14-12 3-6 0 0z" fill="url(#${g})" stroke="rgba(0,0,0,.35)" stroke-width="1"/>
      <g transform="translate(0 -24)"><circle r="11" fill="${col}"/><circle r="11" fill="#000" opacity=".12" transform="translate(0 1.2) scale(.98)"/><circle r="10.2" fill="${col}"/>
      <g transform="scale(.8)" fill="#fff" style="color:${col}">${glyph}</g>
      <ellipse cx="-3.6" cy="-6.6" rx="4.6" ry="1.8" fill="#fff" opacity=".35" transform="rotate(-24 -3.6 -6.6)"/></g>
      ${round === 2 ? '<g transform="translate(9 -35)"><circle r="5" fill="#120c1c"/><text y="2.6" text-anchor="middle" font-size="7.5" font-weight="800" fill="#ffd29a" font-family="system-ui,sans-serif">2</text></g>' : ''}
    </svg>`;
  }

  // Lielās ilustrācijas (telefons / TV)
  const ILL = {
    // acs — "skaties uz TV"
    eye: () => { const g = 'ie' + (++uid); return `<svg class="tn-ill" viewBox="0 0 120 80" aria-hidden="true"><defs><radialGradient id="${g}" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#1b1036"/><stop offset=".55" stop-color="#5b5bf0"/><stop offset=".8" stop-color="#2fd6a6"/><stop offset="1" stop-color="#1e9bff"/></radialGradient></defs>
      <path d="M6 40C22 14 42 4 60 4s38 10 54 36C98 66 78 76 60 76S22 66 6 40z" fill="#f2e9d8"/><path d="M6 40C22 14 42 4 60 4s38 10 54 36" fill="none" stroke="#120c1c" stroke-width="3" opacity=".15"/>
      <g class="tn-iris"><circle cx="60" cy="40" r="24" fill="url(#${g})"/><circle cx="60" cy="40" r="10" fill="#120c1c"/><circle cx="52" cy="31" r="5" fill="#fff" opacity=".9"/><circle cx="67" cy="48" r="2.2" fill="#fff" opacity=".6"/></g>
      <path class="tn-lid" d="M2 40C20 12 40 0 60 0s40 12 58 40C100 18 80 8 60 8S20 18 2 40z" fill="#120c1c" opacity=".55"/></svg>`; },
    // domu burbulis ar krāsu punktiem — "gaidām mājienu"
    think: () => `<svg class="tn-ill" viewBox="0 0 120 96" aria-hidden="true"><g fill="#f2e9d8"><circle cx="20" cy="86" r="5"/><circle cx="32" cy="72" r="8"/><path d="M38 52a16 16 0 0 1 8-26 20 20 0 0 1 34-8 18 18 0 0 1 30 12 15 15 0 0 1-2 29H48a14 14 0 0 1-10-7z"/></g>
      <g class="tn-dots"><circle cx="58" cy="42" r="6" fill="#ff4a32"/><circle cx="76" cy="42" r="6" fill="#ffd23f"/><circle cx="94" cy="42" r="6" fill="#2fd6a6"/></g></svg>`,
    // kauss — uzvara
    trophy: () => { const g = 'it' + (++uid); return `<svg class="tn-ill" viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3c4"/><stop offset=".45" stop-color="#ffc94d"/><stop offset="1" stop-color="#b9780a"/></linearGradient></defs>
      <path d="M30 18h60v20a30 30 0 0 1-60 0z" fill="url(#${g})"/><path d="M30 26H16a14 14 0 0 0 16 22M90 26h14a14 14 0 0 1-16 22" fill="none" stroke="url(#${g})" stroke-width="7"/>
      <rect x="54" y="66" width="12" height="18" fill="url(#${g})"/><path d="M38 98a22 10 0 0 1 44 0v8H38z" fill="url(#${g})"/><rect x="34" y="104" width="52" height="8" rx="3" fill="#8a5a06"/>
      <path d="M40 24v14a20 20 0 0 0 10 17" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".6"/>
      <path d="M60 30l3.5 7 7.7 1.1-5.6 5.4 1.3 7.7L60 47.6l-6.9 3.6 1.3-7.7-5.6-5.4 7.7-1.1z" fill="#fff" opacity=".85"/></svg>`; },
    // kronis — labākais atmiņā
    crown: () => { const g = 'ic' + (++uid); return `<svg class="tn-ill" viewBox="0 0 64 44" aria-hidden="true"><defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1b8"/><stop offset="1" stop-color="#e0a10f"/></linearGradient></defs>
      <path d="M6 36 2 8l16 12L32 2l14 18L62 8l-4 28z" fill="url(#${g})" stroke="#8a5a06" stroke-width="2" stroke-linejoin="round"/><rect x="6" y="36" width="52" height="6" rx="2" fill="#c58a00"/>
      <circle cx="32" cy="24" r="4" fill="#ff3b6b"/><circle cx="17" cy="28" r="3" fill="#1e9bff"/><circle cx="47" cy="28" r="3" fill="#22b35e"/></svg>`; },
    // palete ar otu — skaidrotāja kārta
    palette: () => `<svg class="tn-ill" viewBox="0 0 120 100" aria-hidden="true"><path d="M60 6C28 6 6 26 6 50c0 20 14 34 30 34 10 0 12-8 10-14-2-7 3-12 10-12h18c22 0 40-10 40-26C114 18 90 6 60 6z" fill="#f2e9d8"/>
      <circle cx="34" cy="40" r="8" fill="#ff4a32"/><circle cx="52" cy="22" r="8" fill="#ffd23f"/><circle cx="76" cy="22" r="8" fill="#2fd6a6"/><circle cx="94" cy="36" r="8" fill="#5b5bf0"/><circle cx="28" cy="62" r="7" fill="#e2459b"/>
      <g transform="rotate(38 88 70)"><rect x="84" y="40" width="8" height="40" rx="4" fill="#7a4a1c"/><rect x="83" y="34" width="10" height="9" rx="2" fill="#c9cdd6"/><path d="M83 34c0-8 2-14 5-18 3 4 5 10 5 18z" fill="#ff4a32"/></g></svg>`,
    // mikrofons — skaidrotājs (sīkā ikona)
    mic: () => `<svg class="tn-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="2" width="8" height="13" rx="4" fill="currentColor"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
    check: () => `<svg class="tn-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  };
  const api = { KEYS, T, info, token, pin, ill: (n) => ILL[n](), names: T.map((t) => t[0]) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Art = api;
})(typeof window !== 'undefined' ? window : globalThis);
