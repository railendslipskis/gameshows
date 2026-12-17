// ⚔️ Vīrieši pret sievietēm — pašu zīmētas SVG ilustrācijas (raundu medaljoni, mezgls, jokeri, kauss).
// Gradienti definēti vienreiz (slēpts <svg> ar <defs>), ikonas uz tiem atsaucas ar url(#vsg-…).
window.VSArt = (() => {
  const G = (id, stops, x2 = 0, y2 = 1) => `<linearGradient id="vsg-${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;
  const RG = (id, stops, cx = .38, cy = .32) => `<radialGradient id="vsg-${id}" cx="${cx}" cy="${cy}" r=".75">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</radialGradient>`;
  const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    ${RG('disc', [[0, '#2f2246'], [.7, '#1a1228'], [1, '#0d0816']], .5, .35)}
    ${G('ring', [[0, '#fff6e2'], [.45, '#e7c487'], [.55, '#a8763d'], [1, '#f2d9a6']], 1, 1)}
    ${G('gold', [[0, '#fff4d8'], [.5, '#f0c56e'], [1, '#a8702c']])}
    ${G('red', [[0, '#ffa08a'], [.5, '#ff4a32'], [1, '#a51d12']])}
    ${G('blue', [[0, '#b8dcff'], [.5, '#4da3ff'], [1, '#1d55a8']])}
    ${G('pink', [[0, '#ffc2d0'], [.5, '#ff5e7e'], [1, '#a8213f']])}
    ${G('violet', [[0, '#e6d6ff'], [.5, '#9b6bff'], [1, '#4a2399']])}
    ${G('teal', [[0, '#c8fff6'], [.5, '#3ee0d0'], [1, '#137a72']])}
    ${G('steel', [[0, '#ffffff'], [.5, '#cfd6e2'], [1, '#6f7a8e']])}
    ${G('wood', [[0, '#f0c993'], [.5, '#b98049'], [1, '#6b411c']])}
    ${G('paper', [[0, '#fffaf0'], [1, '#e3d4b8']])}
    ${G('paper2', [[0, '#e8dcc4'], [1, '#c4b08e']])}
    ${RG('ball', [[0, '#f4eaff'], [.35, '#b48cff'], [.8, '#4b2a8c'], [1, '#2a1650']], .35, .3)}
    ${RG('knot', [[0, '#fff6e4'], [.45, '#e6c48d'], [1, '#8a6333']], .35, .3)}
    ${G('gloss', [[0, 'rgba(255,255,255,.55)'], [1, 'rgba(255,255,255,0)']])}
    <filter id="vsg-sh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="2.5" stdDeviation="2.2" flood-color="#05020a" flood-opacity=".55"/></filter>
    <filter id="vsg-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs></svg>`;
  const ensure = () => { if (!document.getElementById('vsg-defs')) { const d = document.createElement('div'); d.id = 'vsg-defs'; d.innerHTML = DEFS; document.body.prepend(d); } };
  if (document.body) ensure(); else document.addEventListener('DOMContentLoaded', ensure);
  const O = 'stroke="#120c1c" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"';

  // ---- raundu simboli (120×120, centrs 60) ----
  const glyph = {
    teritorija: `<g filter="url(#vsg-sh)"><path d="M26 38 L47 30 L73 38 L94 30 L94 86 L73 94 L47 86 L26 94Z" fill="url(#vsg-paper)" ${O}/>
      <path d="M47 30 L47 86 L73 94 L73 38Z" fill="url(#vsg-paper2)" ${O}/>
      <path d="M33 80 C42 70 44 60 55 62 S66 74 76 62" fill="none" stroke="#ff4a32" stroke-width="2.6" stroke-dasharray="4 4" stroke-linecap="round"/>
      <path d="M76 40 c-8 0 -12 6 -12 11 c0 8 12 19 12 19 s12 -11 12 -19 c0 -5 -4 -11 -12 -11Z" fill="url(#vsg-red)" ${O}/><circle cx="76" cy="51" r="4.2" fill="#fff4e8"/>
      <path d="M31 46 l7 -2 M31 52 l9 -3" stroke="#a8916a" stroke-width="1.6" stroke-linecap="round"/></g>`,
    duelis: `<g filter="url(#vsg-glow)"><path d="M68 14 L34 66 L55 66 L46 106 L88 48 L65 48 L78 14Z" fill="url(#vsg-gold)" ${O}/>
      <path d="M68 14 L58 32 L70 28Z" fill="#fffbe9" opacity=".7"/></g>
      <circle cx="30" cy="34" r="2.2" fill="#fff4d8"/><circle cx="92" cy="84" r="1.8" fill="#fff4d8"/><path d="M94 26 l4 -4 M22 84 l-5 3" stroke="#f0c56e" stroke-width="2" stroke-linecap="round"/>`,
    kapteinis: `<g transform="translate(62 60) scale(.86) translate(-60 -60)"><g filter="url(#vsg-sh)"><circle cx="56" cy="64" r="34" fill="url(#vsg-paper)" ${O}/><circle cx="56" cy="64" r="26" fill="url(#vsg-red)"/><circle cx="56" cy="64" r="18" fill="url(#vsg-paper)"/><circle cx="56" cy="64" r="10" fill="url(#vsg-red)"/><circle cx="56" cy="64" r="3.5" fill="#fff4e8"/></g>
      <g filter="url(#vsg-sh)"><path d="M57 63 L96 24" stroke="#120c1c" stroke-width="5" stroke-linecap="round"/><path d="M57 63 L96 24" stroke="url(#vsg-wood)" stroke-width="3" stroke-linecap="round"/>
      <path d="M92 28 L90 14 L98 20Z M92 28 L106 30 L100 22Z" fill="url(#vsg-blue)" ${O}/><path d="M57 63 l9 -2 l-7 -7Z" fill="url(#vsg-steel)" ${O}/></g></g>`,
    prognoze: `<g filter="url(#vsg-sh)"><path d="M38 86 L82 86 L90 102 L30 102Z" fill="url(#vsg-wood)" ${O}/><path d="M44 80 L76 80 L80 88 L40 88Z" fill="url(#vsg-gold)" ${O}/>
      <circle cx="60" cy="52" r="32" fill="url(#vsg-ball)" ${O}/></g>
      <path d="M44 58 C50 42 70 44 72 54 C74 64 58 66 56 58" fill="none" stroke="#f0e2ff" stroke-width="2.4" stroke-linecap="round" opacity=".75"/>
      <ellipse cx="48" cy="36" rx="11" ry="6" fill="url(#vsg-gloss)" transform="rotate(-28 48 36)"/>
      <path d="M78 34 l2 -5 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2Z" fill="#fff"/><circle cx="68" cy="68" r="1.8" fill="#fff" opacity=".8"/>`,
    zibens: `<g filter="url(#vsg-sh)"><rect x="52" y="14" width="16" height="10" rx="3" fill="url(#vsg-steel)" ${O}/><rect x="56" y="22" width="8" height="8" fill="url(#vsg-steel)" ${O}/>
      <path d="M84 30 l8 -8 l6 6 l-8 8Z" fill="url(#vsg-steel)" ${O}/>
      <circle cx="60" cy="66" r="36" fill="url(#vsg-steel)" ${O}/><circle cx="60" cy="66" r="29" fill="url(#vsg-paper)" ${O}/></g>
      <path d="M60 66 L60 37 A29 29 0 0 1 87.6 57Z" fill="url(#vsg-red)" opacity=".85"/>
      ${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => { const a = i * Math.PI / 6, r1 = i % 3 ? 25 : 22; return `<line x1="${(60 + Math.sin(a) * r1).toFixed(1)}" y1="${(66 - Math.cos(a) * r1).toFixed(1)}" x2="${(60 + Math.sin(a) * 27.5).toFixed(1)}" y2="${(66 - Math.cos(a) * 27.5).toFixed(1)}" stroke="#120c1c" stroke-width="${i % 3 ? 1.4 : 2.4}"/>`; }).join('')}
      <path d="M60 66 L80 50" stroke="#120c1c" stroke-width="3.2" stroke-linecap="round"/><circle cx="60" cy="66" r="4" fill="url(#vsg-red)" ${O}/>`,
    padome: `<g filter="url(#vsg-sh)"><rect x="22" y="28" width="76" height="66" rx="6" fill="url(#vsg-wood)" ${O}/><rect x="30" y="36" width="60" height="50" rx="3" fill="#2a1d38"/></g>
      ${[46, 61, 76].map((y, r) => `<line x1="30" y1="${y}" x2="90" y2="${y}" stroke="url(#vsg-steel)" stroke-width="2"/>` + [0, 1, 2, 3, 4].map((i) => { const on = i < [3, 1, 4][r], x = on ? 37 + i * 9.5 : 52 + i * 8.6; return `<ellipse cx="${x.toFixed(1)}" cy="${y}" rx="4.6" ry="5.6" fill="url(#vsg-${['red', 'gold', 'blue'][r]})" stroke="#120c1c" stroke-width="1.4"/>`; }).join('')).join('')}`,
    pingpongs: `<g transform="translate(60 64) scale(.8) translate(-60 -60)"><g filter="url(#vsg-sh)"><g transform="rotate(-32 40 58)"><rect x="35" y="72" width="10" height="28" rx="4" fill="url(#vsg-wood)" ${O}/><ellipse cx="40" cy="50" rx="20" ry="24" fill="url(#vsg-red)" ${O}/><ellipse cx="34" cy="40" rx="7" ry="9" fill="url(#vsg-gloss)"/></g>
      <g transform="rotate(32 80 58)"><rect x="75" y="72" width="10" height="28" rx="4" fill="url(#vsg-wood)" ${O}/><ellipse cx="80" cy="50" rx="20" ry="24" fill="url(#vsg-blue)" ${O}/><ellipse cx="74" cy="40" rx="7" ry="9" fill="url(#vsg-gloss)"/></g>
      <circle cx="60" cy="22" r="8" fill="url(#vsg-paper)" ${O}/></g><path d="M48 28 q-6 4 -8 10 M72 28 q6 4 8 10" stroke="#f2e9d8" stroke-width="1.8" fill="none" stroke-dasharray="2 4" stroke-linecap="round"/></g>`,
    izsole: `<g filter="url(#vsg-sh)"><rect x="30" y="88" width="60" height="12" rx="4" fill="url(#vsg-wood)" ${O}/><rect x="38" y="80" width="44" height="10" rx="3" fill="url(#vsg-gold)" ${O}/>
      <g transform="rotate(-38 60 50)"><rect x="56" y="44" width="8" height="52" rx="3.5" fill="url(#vsg-wood)" ${O}/><rect x="38" y="24" width="44" height="22" rx="6" fill="url(#vsg-wood)" ${O}/><rect x="34" y="22" width="8" height="26" rx="2.5" fill="url(#vsg-gold)" ${O}/><rect x="78" y="22" width="8" height="26" rx="2.5" fill="url(#vsg-gold)" ${O}/><rect x="44" y="27" width="30" height="5" rx="2.5" fill="#fff" opacity=".28"/></g></g>
      <path d="M88 74 l8 -4 M90 82 l9 0 M24 74 l-7 -4" stroke="#f0c56e" stroke-width="2.4" stroke-linecap="round"/>`,
    finals: `<g filter="url(#vsg-sh)"><g transform="rotate(-14 42 66)"><rect x="18" y="42" width="48" height="48" rx="10" fill="url(#vsg-paper)" ${O}/>${[[30, 54], [54, 78], [42, 66], [30, 78], [54, 54]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.4" fill="#120c1c"/>`).join('')}</g>
      <g transform="rotate(16 80 50)"><rect x="56" y="26" width="46" height="46" rx="10" fill="url(#vsg-red)" ${O}/>${[[68, 38], [90, 60], [79, 49]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.2" fill="#fff4e8"/>`).join('')}<rect x="62" y="30" width="30" height="6" rx="3" fill="#fff" opacity=".25"/></g></g>`,
  };
  const ROUND_ACCENT = { teritorija: '#ff4a32', duelis: '#f0c56e', kapteinis: '#ff4a32', prognoze: '#9b6bff', zibens: '#cfd6e2', padome: '#f0c993', pingpongs: '#4da3ff', izsole: '#f0c56e', finals: '#ff4a32' };
  function round(type, cls = '') {
    ensure();
    return `<svg class="vs-art ${cls}" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="57" fill="url(#vsg-disc)"/><circle cx="60" cy="60" r="55" fill="none" stroke="url(#vsg-ring)" stroke-width="3.5"/>
      <circle cx="60" cy="60" r="49" fill="none" stroke="rgba(242,233,216,.13)" stroke-width="1" stroke-dasharray="1.5 4.5"/>${glyph[type] || ''}</svg>`;
  }
  // ---- jokeri ----
  const jglyph = {
    x2: `<g filter="url(#vsg-sh)"><circle cx="60" cy="60" r="40" fill="url(#vsg-gold)" ${O}/><circle cx="60" cy="60" r="32" fill="none" stroke="#8a5a20" stroke-width="2" stroke-dasharray="3 3"/></g>
      <text x="60" y="76" text-anchor="middle" font-family="Gloock, Georgia, serif" font-size="44" fill="#3a230c">×2</text><ellipse cx="46" cy="36" rx="16" ry="8" fill="url(#vsg-gloss)" transform="rotate(-25 46 36)"/>`,
    shield: `<g filter="url(#vsg-sh)"><path d="M60 14 L96 26 C96 64 84 88 60 104 C36 88 24 64 24 26Z" fill="url(#vsg-gold)" ${O}/><path d="M60 22 L88 32 C88 62 78 81 60 94 C42 81 32 62 32 32Z" fill="url(#vsg-blue)" stroke="#120c1c" stroke-width="1.6"/>
      <path d="M60 22 L60 94 C42 81 32 62 32 32Z" fill="#fff" opacity=".12"/><path d="M60 38 l5 10 l11 1.5 l-8 7.5 l2 11 l-10 -5.5 l-10 5.5 l2 -11 l-8 -7.5 l11 -1.5Z" fill="url(#vsg-paper)" stroke="#120c1c" stroke-width="1.4"/></g>`,
    half: `<g filter="url(#vsg-sh)"><path d="M58 58 L98 22 L102 28 L64 64Z" fill="url(#vsg-steel)" ${O}/><path d="M58 62 L98 98 L102 92 L64 56Z" fill="url(#vsg-steel)" ${O}/>
      <circle cx="36" cy="40" r="15" fill="none" stroke="#120c1c" stroke-width="10"/><circle cx="36" cy="40" r="15" fill="none" stroke="url(#vsg-red)" stroke-width="7"/>
      <circle cx="36" cy="80" r="15" fill="none" stroke="#120c1c" stroke-width="10"/><circle cx="36" cy="80" r="15" fill="none" stroke="url(#vsg-red)" stroke-width="7"/>
      <path d="M48 50 L62 58 M48 70 L62 62" stroke="#120c1c" stroke-width="7" stroke-linecap="round"/><path d="M48 50 L62 58 M48 70 L62 62" stroke="url(#vsg-red)" stroke-width="4" stroke-linecap="round"/><circle cx="60" cy="60" r="4" fill="url(#vsg-gold)" ${O}/></g>`,
  };
  const joker = (k, cls = '') => { ensure(); return `<svg class="vs-art ${cls}" viewBox="0 0 120 120" aria-hidden="true">${jglyph[k] || ''}</svg>`; };
  // ---- virves mezgls ----
  const knot = () => { ensure(); return `<svg class="vs-art" viewBox="0 0 120 120" aria-hidden="true"><g filter="url(#vsg-sh)"><circle cx="60" cy="60" r="44" fill="url(#vsg-knot)" ${O}/>
    <path d="M24 46 C44 30 76 30 96 46 M22 64 C44 50 76 50 98 64 M26 80 C46 68 74 68 94 80" fill="none" stroke="#8a6333" stroke-width="5" stroke-linecap="round" opacity=".75"/>
    <path d="M40 22 C34 44 34 76 40 98 M80 22 C86 44 86 76 80 98" fill="none" stroke="#6b4620" stroke-width="4" stroke-linecap="round" opacity=".6"/>
    <path d="M24 46 C44 30 76 30 96 46" fill="none" stroke="#fff2d6" stroke-width="2" stroke-linecap="round" opacity=".55"/><ellipse cx="46" cy="38" rx="16" ry="8" fill="url(#vsg-gloss)" transform="rotate(-22 46 38)"/>
    <circle cx="60" cy="60" r="9" fill="url(#vsg-red)" stroke="#120c1c" stroke-width="2"/></g></svg>`; };
  // ---- uzvaras kauss ----
  const trophy = (c1 = '#f0c56e') => { ensure(); return `<svg class="vs-art" viewBox="0 0 120 120" aria-hidden="true"><g filter="url(#vsg-sh)">
    <path d="M34 26 C18 26 16 50 38 56 M86 26 C102 26 104 50 82 56" fill="none" stroke="#120c1c" stroke-width="8" stroke-linecap="round"/><path d="M34 26 C18 26 16 50 38 56 M86 26 C102 26 104 50 82 56" fill="none" stroke="url(#vsg-gold)" stroke-width="5" stroke-linecap="round"/>
    <path d="M32 18 L88 18 L86 40 C84 60 72 70 60 70 C48 70 36 60 34 40Z" fill="url(#vsg-gold)" ${O}/><rect x="54" y="68" width="12" height="14" fill="url(#vsg-gold)" ${O}/>
    <rect x="40" y="82" width="40" height="10" rx="3" fill="url(#vsg-wood)" ${O}/><rect x="34" y="92" width="52" height="12" rx="3" fill="url(#vsg-wood)" ${O}/><rect x="48" y="95" width="24" height="6" rx="1.5" fill="url(#vsg-gold)"/>
    <path d="M40 24 C40 44 46 56 54 62" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".35"/>
    <path d="M60 30 l4 8 l9 1 l-7 6 l2 9 l-8 -4.5 l-8 4.5 l2 -9 l-7 -6 l9 -1Z" fill="${c1}" stroke="#120c1c" stroke-width="1.5"/></g></svg>`; };
  return { round, joker, knot, trophy, accent: ROUND_ACCENT };
})();
