// Blefs — kāršu zīmējumi (oriģināli art deco SVG) un kopīgi teksti TV, telefonam un vadītājam
window.BF = (() => {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ROLE = {
    banker: { name: 'Baņķieris', c: '#e8c36a', bg: '#1d3b2f', act: 'Procenti: +3 Ls', blk: 'Bloķē Ziedojumu' },
    hitman: { name: 'Algotnis', c: '#e46a5e', bg: '#3a1418', act: 'Pasūtījums: maksā 3 Ls, mērķis zaudē ietekmi', blk: '' },
    smuggler: { name: 'Kontrabandists', c: '#5fb6d9', bg: '#11283a', act: 'Laupījums: paņem 2 Ls no cita spēlētāja', blk: 'Bloķē Laupījumu' },
    lawyer: { name: 'Advokāts', c: '#c9a7ff', bg: '#26183f', act: 'Honorārs: +2 Ls (nevar bloķēt)', blk: 'Bloķē Pasūtījumu' },
    inspector: { name: 'Inspektors', c: '#9be07a', bg: '#1a3018', act: 'Kratīšana: apskati mērķa kārti, vari likt nomainīt', blk: 'Bloķē Laupījumu' },
    impostor: { name: 'Viltvārdis', c: '#ff9fc8', bg: '#3a1830', act: 'Maskarāde: paņem 2 kārtis, izvēlies labākās', blk: '' },
  };
  // Emblēmas (24×24 koordinātēs, līnijas)
  const EMB = {
    banker: '<path d="M3 9 12 4l9 5M4 9h16M6 10v7M10 10v7M14 10v7M18 10v7M3 19h18M2 21h20"/><circle cx="12" cy="7" r=".8" fill="currentColor"/>',
    hitman: '<path d="M12 2 14 13H10z"/><path d="M8 13h8M12 13v4"/><circle cx="12" cy="19" r="2"/><path d="M12 5v6" opacity=".5"/>',
    smuggler: '<circle cx="12" cy="4.5" r="2"/><path d="M12 6.5V21M7 10h10M4 14c0 4 4 7 8 7s8-3 8-7M4 14l-1.5 1.5M4 14l1.8 1M20 14l1.5 1.5M20 14l-1.8 1"/>',
    lawyer: '<path d="M12 3v17M7 20h10M4 7h16M12 3l-1 1M6 7 3 14h6zM18 7l-3 7h6z"/><path d="M3 14c0 1.5 1.3 2.5 3 2.5S9 15.5 9 14M15 14c0 1.5 1.3 2.5 3 2.5s3-1 3-2.5"/>',
    inspector: '<circle cx="10" cy="10" r="6"/><path d="m14.5 14.5 6 6M7 9a3 3 0 0 1 3-3"/>',
    impostor: '<path d="M4 5c3 1.5 13 1.5 16 0 0 7-2 13-8 15C6 18 4 12 4 5z"/><path d="M7.5 10.5c1-1 2.5-1 3.5 0M13 10.5c1-1 2.5-1 3.5 0M9 15c2 1.5 4 1.5 6 0"/>',
  };
  const emblem = (role, cls = '') => `<svg class="emb ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">${EMB[role] || ''}</svg>`;
  // Art deco saules stari aiz emblēmas
  const rays = () => `<svg class="rays" viewBox="0 0 100 100" preserveAspectRatio="none">${Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * Math.PI * 2; return `<line x1="50" y1="50" x2="${50 + Math.cos(a) * 75}" y2="${50 + Math.sin(a) * 75}"/>`; }).join('')}</svg>`;
  function card(role, { lost = false, small = false, cls = '' } = {}) {
    const r = ROLE[role];
    if (!r) return back({ small, cls });
    return `<div class="bfc face ${small ? 'sm' : ''} ${lost ? 'lost' : ''} ${cls}" style="--c:${r.c};--bg:${r.bg}">
      <div class="fr"><i class="cn tl"></i><i class="cn tr"></i><i class="cn bl"></i><i class="cn br"></i>
      ${rays()}<div class="medal">${emblem(role)}</div>
      <div class="nm"${r.name.length > 11 ? ' style="font-size:.8em;letter-spacing:.02em"' : ''}>${esc(r.name)}</div>${small ? '' : `<div class="ab">${esc(r.act)}${r.blk ? `<br><em>${esc(r.blk)}</em>` : ''}</div>`}</div>
      ${lost ? '<div class="x"></div>' : ''}</div>`;
  }
  function back({ small = false, cls = '' } = {}) {
    return `<div class="bfc back ${small ? 'sm' : ''} ${cls}"><div class="fr"><i class="cn tl"></i><i class="cn tr"></i><i class="cn bl"></i><i class="cn br"></i>${rays()}<div class="medal"><span class="mono">B</span></div></div></div>`;
  }
  const coin = (n, cls = '') => `<span class="coin ${cls}"><i>Ls</i><b>${n}</b></span>`;

  // Papildu līniju ikonas (tādā pašā stilā kā lomu emblēmas) — darbībām un apbalvojumiem
  const LINE = {
    income: '<path d="M4 20 13 11"/><path d="M11 6.5 15.5 2l6.5 6.5-4.5 4.5z"/><path d="M13.5 9.5l1 1"/>',
    aid: '<circle cx="12" cy="6" r="3.2"/><path d="M12 4.6v2.8"/><path d="M2 15h4l3 1.5h4.5a1.5 1.5 0 0 1 0 3H9M13.5 18.5 20 15.5a1.6 1.6 0 0 1 1.6 2.6L15 22H7l-5-2"/>',
    coup: '<path d="M3 8h13v4H9l-1.5 7H4l1-7H3z"/><path d="M16 9h3M9 12l1 2h3"/><path d="M20.5 7l2-1.5M21 10h2M20.5 13l2 1.5" opacity=".8"/>',
    shield: '<path d="M12 2 20 5v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z"/><path d="M12 6v12M7 9.5h10" opacity=".7"/>',
    bag: '<path d="M9 3h6l-1.5 3h-3z"/><path d="M10.5 6C5 9 3 13.5 4.5 17.5 5.5 20 8 21 12 21s6.5-1 7.5-3.5C21 13.5 19 9 13.5 6"/><path d="M12 10v8M14.2 11.5c-.6-.8-3.8-1-3.8.8s3.8 1 3.8 2.9-3.2 1.7-3.9.8"/>',
    jester: '<path d="M4 15 2 6l6 4 4-7 4 7 6-4-2 9z"/><circle cx="2" cy="5.5" r="1.3"/><circle cx="12" cy="2.5" r="1.3"/><circle cx="22" cy="5.5" r="1.3"/><path d="M4 15h16v3H4z"/><path d="M9 21c1 .8 5 .8 6 0" opacity=".7"/>',
    cuffs: '<circle cx="7" cy="15" r="4.5"/><circle cx="17" cy="15" r="4.5"/><path d="M7 10.5V8a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v2.5M10 6h4"/>',
  };
  const icon = (k, cls = '') => `<svg class="emb ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${LINE[k] || EMB[k] || ''}</svg>`;
  // Darbības ikona: lomu darbībām — lomas emblēma, pārējām — sava
  const ACT_ICON = { income: 'income', aid: 'aid', coup: 'coup', tax: 'banker', fee: 'lawyer', hit: 'hitman', steal: 'smuggler', search: 'inspector', swap: 'impostor' };
  const actIcon = (a, cls = '') => icon(ACT_ICON[a] || a, cls);
  const medal = (k, c = '#e9c46a', cls = '') => `<span class="bf-medal ${cls}" style="--c:${c}">${icon(k)}</span>`;

  // ---------- Lielās ilustrācijas (TV pārklājumi, beigas, telefons) ----------
  let uid = 0;
  const GOLD = (id) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff4cc"/><stop offset=".42" stop-color="#e9c46a"/><stop offset="1" stop-color="#7d5a1e"/></linearGradient>`;
  const RUBY = (id) => `<radialGradient id="${id}" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#ffd0cb"/><stop offset=".45" stop-color="#e0524a"/><stop offset="1" stop-color="#5e1410"/></radialGradient>`;
  const ART = {
    // Art deco kronis ar rubīniem
    crown: (k) => `<svg viewBox="0 0 120 100"><defs>${GOLD(k + 'g')}${RUBY(k + 'r')}<linearGradient id="${k}s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><clipPath id="${k}c"><path d="M16 80 9 30l25 21L60 12l26 39 25-21-7 50z"/><rect x="14" y="76" width="92" height="16" rx="3"/></clipPath></defs>
      <ellipse cx="60" cy="94" rx="46" ry="4" fill="#000" opacity=".35"/>
      <path d="M16 80 9 30l25 21L60 12l26 39 25-21-7 50z" fill="url(#${k}g)" stroke="#5a3d0a" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M22 74 18 44l18 14M98 74l4-30-18 14M60 22 44 54M60 22l16 32" fill="none" stroke="#fff7d6" stroke-width="1" opacity=".55"/>
      <path d="M30 72 60 40l30 32" fill="none" stroke="#8a6a2a" stroke-width="1.4" opacity=".7"/>
      <rect x="14" y="76" width="92" height="16" rx="3" fill="url(#${k}g)" stroke="#5a3d0a" stroke-width="1.6"/>
      <path d="M18 80h84" stroke="#fff7d6" stroke-width="1" opacity=".5"/>
      <g clip-path="url(#${k}c)"><rect class="bf-shine" x="-40" y="0" width="30" height="100" fill="url(#${k}s)" transform="skewX(-20)"/></g>
      <circle cx="9" cy="30" r="5.5" fill="url(#${k}r)" stroke="#5a3d0a"/><circle cx="111" cy="30" r="5.5" fill="url(#${k}r)" stroke="#5a3d0a"/>
      <circle cx="60" cy="12" r="6.5" fill="url(#${k}r)" stroke="#5a3d0a"/>
      <path d="M60 78l6 6-6 6-6-6z" fill="url(#${k}r)" stroke="#5a3d0a"/><circle cx="36" cy="84" r="3.6" fill="#5fb6d9" stroke="#123"/><circle cx="84" cy="84" r="3.6" fill="#5fb6d9" stroke="#123"/>
    </svg>`,
    // Galvaskauss ar fetru — izkritušajam
    skull: (k) => `<svg viewBox="0 0 120 120"><defs><radialGradient id="${k}b" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#fffaf0"/><stop offset=".6" stop-color="#e6dcc4"/><stop offset="1" stop-color="#9c8f72"/></radialGradient><linearGradient id="${k}h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b3a36"/><stop offset="1" stop-color="#111"/></linearGradient>${RUBY(k + 'r')}</defs>
      <ellipse cx="60" cy="114" rx="34" ry="4" fill="#000" opacity=".4"/>
      <path d="M30 60c0-20 13-31 30-31s30 11 30 31c0 10-4 16-9 19v11c0 4-3 6-6 6H45c-3 0-6-2-6-6V79c-5-3-9-9-9-19z" fill="url(#${k}b)" stroke="#5c5442" stroke-width="1.5"/>
      <path d="M41 58c4-5 13-5 15 2 1 6-5 10-10 9-5-1-8-6-5-11zM79 58c-4-5-13-5-15 2-1 6 5 10 10 9 5-1 8-6 5-11z" fill="#1a1410"/>
      <circle cx="48" cy="62" r="2" fill="#e0524a" opacity=".85"/><circle cx="72" cy="62" r="2" fill="#e0524a" opacity=".85"/>
      <path d="M60 70l-4 8h8z" fill="#2a2018"/>
      <path d="M47 86v9M53 87v9M60 87v9M67 87v9M73 86v9" stroke="#5c5442" stroke-width="1.6"/><path d="M42 85h36" stroke="#5c5442" stroke-width="1.6"/>
      <path d="M14 42c10 3 82 3 92 0-2 6-10 9-18 9H32c-8 0-16-3-18-9z" fill="url(#${k}h)" stroke="#000"/>
      <path d="M34 42c0-16 6-30 26-30s26 14 26 30z" fill="url(#${k}h)" stroke="#000"/>
      <path d="M48 16c4 3 20 3 24 0" stroke="#555" stroke-width="1.4" fill="none"/>
      <path d="M34 36h52v6H34z" fill="url(#${k}r)"/><path d="M36 37h48" stroke="#ffb3ab" stroke-width=".8" opacity=".6"/>
    </svg>`,
    // Zibens (apšaubījums)
    bolt: (k) => `<svg viewBox="0 0 100 120"><defs><linearGradient id="${k}z" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6d0"/><stop offset=".35" stop-color="#ffcf5a"/><stop offset=".75" stop-color="#e0524a"/><stop offset="1" stop-color="#7a1d18"/></linearGradient><filter id="${k}f" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4"/></filter></defs>
      <path d="M60 4 18 70h28l-10 46 48-72H56z" fill="#ff6a4a" filter="url(#${k}f)" opacity=".8"/>
      <path d="M60 4 18 70h28l-10 46 48-72H56z" fill="url(#${k}z)" stroke="#fff3c4" stroke-width="2" stroke-linejoin="round"/>
      <path d="M55 14 30 62h20" fill="none" stroke="#fff" stroke-width="2" opacity=".7" stroke-linecap="round"/>
    </svg>`,
    // Revolveris ar uguns zibsni (Izrēķināšanās)
    gun: (k) => `<svg viewBox="0 0 160 100"><defs>${GOLD(k + 'g')}<linearGradient id="${k}m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9aa3a8"/><stop offset=".5" stop-color="#4a5257"/><stop offset="1" stop-color="#1c2124"/></linearGradient><radialGradient id="${k}f"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#ffe39a"/><stop offset=".65" stop-color="#ff7a3a"/><stop offset="1" stop-color="#e0524a" stop-opacity="0"/></radialGradient></defs>
      <g class="bf-flash"><circle cx="138" cy="30" r="24" fill="url(#${k}f)"/><path d="M138 8l4 16 16-6-12 12 14 8-16-2 2 16-8-14-8 14 2-16-16 2 14-8-12-12 16 6z" fill="#ffe39a" opacity=".9"/></g>
      <path d="M38 22h80v14H38z" fill="url(#${k}m)" stroke="#0d1011" stroke-width="1.5"/><path d="M40 25h76" stroke="#d7dde0" stroke-width="1.2" opacity=".6"/>
      <rect x="112" y="18" width="6" height="6" fill="#4a5257" stroke="#0d1011"/>
      <path d="M30 18h22v28H30z" fill="url(#${k}m)" stroke="#0d1011" stroke-width="1.5"/>
      <rect x="40" y="26" width="26" height="16" rx="7" fill="url(#${k}g)" stroke="#5a3d0a" stroke-width="1.5"/><path d="M47 28v12M53 28v12M59 28v12" stroke="#8a6a2a" stroke-width="1.2"/>
      <path d="M30 40c-6 10-12 26-14 40-1 6 3 10 9 10h10c5 0 6-4 7-8l6-30z" fill="url(#${k}g)" stroke="#5a3d0a" stroke-width="1.5"/>
      <path d="M24 58l10 2M22 66l10 2M20 74l10 2" stroke="#8a6a2a" stroke-width="1.4"/>
      <path d="M48 46c0 8 4 12 12 12h4" fill="none" stroke="#1c2124" stroke-width="3"/><path d="M52 44l2 8" stroke="#1c2124" stroke-width="2.4"/>
      <path d="M30 18l-6-6h10z" fill="#4a5257" stroke="#0d1011"/>
    </svg>`,
    // Vairogs (bloks)
    shield: (k) => `<svg viewBox="0 0 100 120"><defs><linearGradient id="${k}s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c8ecfa"/><stop offset=".45" stop-color="#5fb6d9"/><stop offset="1" stop-color="#123a4d"/></linearGradient>${GOLD(k + 'g')}</defs>
      <path d="M50 4 92 18v32c0 30-18 54-42 66C26 104 8 80 8 50V18z" fill="url(#${k}g)" stroke="#5a3d0a" stroke-width="2"/>
      <path d="M50 13 84 24v26c0 25-14 45-34 56C30 95 16 75 16 50V24z" fill="url(#${k}s)" stroke="#0b2633" stroke-width="1.5"/>
      <path d="M50 13v93M16 46h68" stroke="#e9c46a" stroke-width="3" opacity=".85"/>
      <path d="M24 28 50 19l26 9" fill="none" stroke="#fff" stroke-width="1.5" opacity=".6"/>
    </svg>`,
    // Banka — monētu stabiņi
    bank: (k) => {
      const stack = (x, n, y0 = 88) => Array.from({ length: n }, (_, i) => `<g transform="translate(${x} ${y0 - i * 7})"><ellipse rx="15" ry="5" cy="3" fill="#7a5514"/><rect x="-15" y="-1" width="30" height="4" fill="url(#${k}e)"/><ellipse rx="15" ry="5" fill="url(#${k}t)" stroke="#7a5514" stroke-width=".8"/>${i === n - 1 ? `<ellipse rx="9" ry="2.8" fill="none" stroke="#a8761f" stroke-width=".8"/><text y="1.6" text-anchor="middle" font-size="5" font-weight="800" fill="#7a5514" font-family="sans-serif">Ls</text>` : ''}</g>`).join('');
      return `<svg viewBox="0 0 110 100"><defs><linearGradient id="${k}e" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a5f17"/><stop offset=".35" stop-color="#f3d27a"/><stop offset="1" stop-color="#7a5514"/></linearGradient><radialGradient id="${k}t" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#fff3c4"/><stop offset=".6" stop-color="#e9c46a"/><stop offset="1" stop-color="#b98a2a"/></radialGradient></defs>
        <ellipse cx="55" cy="94" rx="50" ry="6" fill="#000" opacity=".35"/>${stack(28, 7)}${stack(82, 5)}${stack(55, 9, 94)}</svg>`;
    },
    // Cilindrs (zaudētājam telefonā)
    hat: (k) => `<svg viewBox="0 0 120 100"><defs><linearGradient id="${k}h" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#111"/><stop offset=".35" stop-color="#4a4844"/><stop offset=".6" stop-color="#222"/><stop offset="1" stop-color="#080808"/></linearGradient>${RUBY(k + 'r')}</defs>
      <ellipse cx="60" cy="92" rx="44" ry="5" fill="#000" opacity=".35"/>
      <path d="M36 12h48l-4 64H40z" fill="url(#${k}h)" stroke="#000" stroke-width="1.5"/><ellipse cx="60" cy="12" rx="24" ry="5" fill="#2c2b28" stroke="#000"/>
      <path d="M39 58h42l-1 12H40z" fill="url(#${k}r)"/><path d="M40 60h40" stroke="#ffb3ab" stroke-width="1" opacity=".6"/>
      <path d="M10 80c8-8 92-8 100 0-6 8-94 8-100 0z" fill="url(#${k}h)" stroke="#000" stroke-width="1.5"/>
      <path d="M46 16l-2 38" stroke="#fff" stroke-width="2" opacity=".18"/>
    </svg>`,
  };
  const art = (name, cls = '') => `<span class="bf-art ${cls}">${(ART[name] || (() => ''))('bfa' + (++uid))}</span>`;

  const ACT = {
    income: { name: 'Darbs', icon: '🔨', desc: '+1 Ls', claim: null },
    aid: { name: 'Ziedojums', icon: '🤲', desc: '+2 Ls · Baņķieris var bloķēt', claim: null },
    coup: { name: 'Izrēķināšanās', icon: '💥', desc: '7 Ls · mērķis zaudē ietekmi, apturēt nevar', claim: null, target: true, cost: 7 },
    tax: { name: 'Procenti', icon: '🏦', desc: '+3 Ls', claim: 'banker' },
    fee: { name: 'Honorārs', icon: '⚖️', desc: '+2 Ls, nevar bloķēt', claim: 'lawyer' },
    hit: { name: 'Pasūtījums', icon: '🗡️', desc: '3 Ls · mērķis zaudē ietekmi', claim: 'hitman', target: true, cost: 3 },
    steal: { name: 'Laupījums', icon: '⚓', desc: 'Paņem 2 Ls no mērķa', claim: 'smuggler', target: true },
    search: { name: 'Kratīšana', icon: '🔍', desc: 'Apskati mērķa kārti', claim: 'inspector', target: true },
    swap: { name: 'Maskarāde', icon: '🎭', desc: 'Apmaini kārtis ar kavu', claim: 'impostor' },
  };
  // Teikums par darbību (TV, žurnāls, diktors)
  function actText(p, nm, { plain = false, claim: withClaim = true } = {}) {
    if (!p) return '';
    const a = ACT[p.action], who = nm(p.actor), t = p.target ? nm(p.target) : '';
    const b = (x) => (plain ? x : `<b>${x}</b>`);
    const claim = a.claim && withClaim ? ` (apgalvo: ${b(ROLE[a.claim].name)})` : '';
    const txt = {
      income: `${b(who)} strādā: +1 Ls`, aid: `${b(who)} lūdz Ziedojumu: +2 Ls`, coup: `${b(who)} rīko Izrēķināšanos — mērķis: ${b(t)}`,
      tax: `${b(who)} iekasē Procentus: +3 Ls`, fee: `${b(who)} saņem Honorāru: +2 Ls`, hit: `${b(who)} izsaka Pasūtījumu — mērķis: ${b(t)}`,
      steal: `${b(who)} rīko Laupījumu — mērķis: ${b(t)}`, search: `${b(who)} rīko Kratīšanu — mērķis: ${b(t)}`, swap: `${b(who)} rīko Maskarādi`,
    }[p.action];
    return txt + claim;
  }
  function logLine(e, nm) {
    const r = (x) => ROLE[x]?.name || x;
    switch (e.type) {
      case 'start': return `🃏 Spēle sākas — ${e.n} spēlētāji`;
      case 'act': return `${ACT[e.action].icon} ${actText({ actor: e.id, action: e.action, target: e.target }, nm, { plain: true })}`;
      case 'challenge': return `❗ ${nm(e.id)} apšauba, ka ${nm(e.target)} ir ${r(e.role)}: ${e.truth ? 'patiesība' : 'meli!'}`;
      case 'block': return `🛡️ ${nm(e.id)} bloķē kā ${r(e.role)}`;
      case 'blocked': return `⛔ Spēlētāja ${nm(e.actor)} darbība apturēta`;
      case 'lose': return `💔 ${nm(e.id)} zaudē kārti „${r(e.role)}”`;
      case 'out': return `☠️ ${nm(e.id)} izkrīt no spēles`;
      case 'stole': return `💸 ${nm(e.id)} paņem ${e.n} Ls no spēlētāja ${nm(e.target)}`;
      case 'search': return `🔍 ${nm(e.id)} apskatīja spēlētāja ${nm(e.target)} kārti${e.forced ? ' un lika to nomainīt' : ''}`;
      case 'swap': return `🎭 ${nm(e.id)} apmainīja kārtis`;
      case 'skip': return `⏭️ ${nm(e.id)} gājiens izlaists${e.auto ? ' (nav pievienojies)' : ''}`;
      case 'stop': return '⏹️ Vadītājs beidza spēli';
      case 'win': return `🏆 Uzvar ${nm(e.id)}`;
      default: return '';
    }
  }
  return { ROLE, ACT, card, back, coin, emblem, icon, actIcon, medal, art, actText, logLine, esc };
})();
