// Pilsētas noslēpums — kopīgā grafika: lomu medaļas, vecpilsētas siluets, teksti
window.PN = (() => {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const TYPE = {
    town: { name: 'Pilsētnieks', many: 'Pilsētnieki', c: '#8fb8ff', team: 'good' },
    out: { name: 'Savādnieks', many: 'Savādnieki', c: '#6fd6c5', team: 'good' },
    minion: { name: 'Ļaundaris', many: 'Ļaundari', c: '#ff8a5c', team: 'evil' },
    demon: { name: 'Dēmons', many: 'Dēmons', c: '#ff3b55', team: 'evil' },
  };
  // Lomas (tie paši dati kā serverī — lai noteikumu lapa strādā arī bez savienojuma)
  const ROLE = {
    seer: { name: 'Zīlniece', type: 'town', icon: '🔮', text: 'Katru nakti izvēlies 2 spēlētājus — uzzini, cik no viņiem ir ļauni (0, 1 vai 2).' },
    postman: { name: 'Pastnieks', type: 'town', icon: '✉️', text: 'Pirmajā naktī uzzini divus spēlētājus un pilsētnieka lomu — viens no viņiem ir tieši šī loma.' },
    archivist: { name: 'Arhivāre', type: 'town', icon: '📜', text: 'Pirmajā naktī uzzini 3 labās lomas, kuru spēlē nav.' },
    neighbour: { name: 'Kaimiņiene', type: 'town', icon: '🏡', text: 'Katru nakti uzzini, cik no taviem 2 tuvākajiem dzīvajiem kaimiņiem ir ļauni.' },
    gravedigger: { name: 'Kapracis', type: 'town', icon: '⚰️', text: 'Katru nakti (no otrās) uzzini, vai dienā sodītais bija labs vai ļauns.' },
    doctor: { name: 'Ārsts', type: 'town', icon: '🩺', text: 'Katru nakti (no otrās) izvēlies kādu citu spēlētāju — Vilkacis viņu šonakt nevar nogalināt.' },
    widow: { name: 'Atraitne', type: 'town', icon: '🕯️', text: 'Katru nakti izvēlies spēlētāju. Ja tu šonakt mirsti — uzzini viņa lomu.' },
    hunter: { name: 'Mednieks', type: 'town', icon: '🏹', text: 'Vienreiz spēlē dienas laikā vari publiski šaut uz kādu spēlētāju. Ja tas ir Vilkacis — viņš mirst.' },
    judge: { name: 'Tiesnese', type: 'town', icon: '⚖️', text: 'Vienreiz spēlē dienas laikā vari apžēlot to, kurš ir uz ešafota.' },
    dreamer: { name: 'Sapņotājs', type: 'out', icon: '💤', text: 'Tu domā, ka esi pilsētnieks — bet tava informācija ir sapnis un var būt nepatiesa. Tu to nezini!' },
    oddball: { name: 'Dīvainis', type: 'out', icon: '🌀', text: 'Tu esi labs, bet citiem var izskatīties ļauns.' },
    darling: { name: 'Pilsētas mīlulis', type: 'out', icon: '💐', text: 'Ja pilsēta tevi soda, nākamajā naktī Vilkacis nogalina divus.' },
    witch: { name: 'Ragana', type: 'minion', icon: '🧪', text: 'Katru nakti saindē spēlētāju — līdz nākamajai naktij viņa spēja nedarbojas (un ziņas var būt melīgas).' },
    spy: { name: 'Spiegs', type: 'minion', icon: '🕶️', text: 'Katru nakti uzzini izvēlēta spēlētāja lomu. Citiem tu parasti izskaties labs.' },
    follower: { name: 'Sekotāja', type: 'minion', icon: '🌒', text: 'Ja Vilkacis mirst, kamēr dzīvi vismaz 5, tu kļūsti par jauno Vilkaci.' },
    werewolf: { name: 'Vilkacis', type: 'demon', icon: '🐺', text: 'Katru nakti (no otrās) nogalini spēlētāju. Tu zini savus palīgus un 3 lomas, kuras droši vari “spēlēt”.' },
  };
  const color = (r) => TYPE[ROLE[r]?.type]?.c || '#ccc';

  // ---------- Ilustrācijas (inline SVG, 64×64) ----------
  const G = (id, stops, rad) => `<${rad ? 'radialGradient cx=".38" cy=".32" r=".75"' : 'linearGradient x1="0" y1="0" x2=".35" y2="1"'} id="${id}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')}</${rad ? 'radialGradient' : 'linearGradient'}>`;
  const DEFS = [
    G('pnGold', [[0, '#fff6d8'], [.45, '#f2c76e'], [1, '#9a6418']]),
    G('pnSil', [[0, '#ffffff'], [.5, '#c9cde0'], [1, '#6f748f']]),
    G('pnPaper', [[0, '#fffaf0'], [.6, '#efd9a8'], [1, '#c79d5a']]),
    G('pnDark', [[0, '#4a4466'], [1, '#100d1e']]),
    G('pnWood', [[0, '#c98a4a'], [1, '#5c3416']]),
    G('pnLeather', [[0, '#b4583a'], [1, '#4e1c10']]),
    G('pnFur', [[0, '#8c8ca6'], [.55, '#4a4860'], [1, '#1c1a2a']]),
    G('pnOrb', [[0, '#ffffff'], [.25, '#d9ccff'], [.65, '#7b5cff'], [1, '#23145e']], 1),
    G('pnFlame', [[0, '#fffbd0'], [.35, '#ffd36a'], [.75, '#ff7a24'], [1, '#d7263d']], 1),
    G('pnHeart', [[0, '#ffd0dc'], [.45, '#ff5d84'], [1, '#7a1232']], 1),
    G('pnPotion', [[0, '#e8ff9a'], [.5, '#3fd36a'], [1, '#0b4a26']], 1),
    G('pnMoon', [[0, '#fffdf0'], [.6, '#ece4ff'], [1, '#a99ce0']], 1),
    G('pnSun', [[0, '#fffbe0'], [.5, '#ffd36a'], [1, '#ff8a2a']], 1),
    G('pnGhost', [[0, '#ffffff'], [.7, '#dcd8ff', .95], [1, '#9f98d8', .7]]),
    G('pnGlass', [[0, '#e8f6ff', .55], [1, '#9fd2ff', .18]]),
    '<radialGradient id="pnGlow"><stop offset="0" stop-color="#ffd36a" stop-opacity=".75"/><stop offset="1" stop-color="#ffb547" stop-opacity="0"/></radialGradient>',
    G('pnEclipse', [[0, '#ffe0b0'], [.5, '#ff8a5c'], [1, '#7a1a10']], 1),
  ].join('');
  const O = 'stroke="#2a1806" stroke-width="1.2" stroke-linejoin="round"';
  const ICON = {
    seer: `<path d="M18 50h28l-4 8H22z" fill="url(#pnGold)" ${O}/><path d="M22 50c2-3 18-3 20 0" fill="none" stroke="#7a4e12" stroke-width="1.4"/><circle cx="32" cy="29" r="18" fill="url(#pnOrb)" stroke="#f2c76e" stroke-width="1.6"/><path d="M21 34c5-8 17-8 22-1M25 39c4-3 10-3 14 0" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1.6" stroke-linecap="round"/><ellipse cx="25" cy="21" rx="6" ry="3.6" fill="#fff" opacity=".75" transform="rotate(-25 25 21)"/><path d="M39 17l1 2.4 2.4 1-2.4 1-1 2.4-1-2.4-2.4-1 2.4-1z" fill="#fff"/>`,
    postman: `<rect x="8" y="17" width="48" height="32" rx="3" fill="url(#pnPaper)" ${O}/><path d="M8 49l18-15M56 49L38 34" stroke="#9a7440" stroke-width="1.4" fill="none"/><path d="M9 19l23 18 23-18" fill="#f6e4bc" stroke="#7a5424" stroke-width="1.6" stroke-linejoin="round"/><circle cx="32" cy="36" r="7" fill="#c0283a" stroke="#6e0f1d" stroke-width="1.2"/><circle cx="32" cy="36" r="4.2" fill="none" stroke="#ff8a96" stroke-width="1"/><path d="M28 42l-2 7 4-2 2 3 1-7z" fill="#a51c2e"/>`,
    archivist: `<rect x="15" y="14" width="34" height="36" fill="url(#pnPaper)" ${O}/><rect x="11" y="9" width="42" height="9" rx="4.5" fill="url(#pnWood)" ${O}/><rect x="11" y="46" width="42" height="9" rx="4.5" fill="url(#pnWood)" ${O}/><circle cx="11.5" cy="13.5" r="2.4" fill="url(#pnGold)"/><circle cx="52.5" cy="13.5" r="2.4" fill="url(#pnGold)"/><circle cx="11.5" cy="50.5" r="2.4" fill="url(#pnGold)"/><circle cx="52.5" cy="50.5" r="2.4" fill="url(#pnGold)"/><path d="M20 24h24M20 29h20M20 34h24M20 39h14" stroke="#8a6a3a" stroke-width="1.8" stroke-linecap="round"/><circle cx="41" cy="40" r="3.2" fill="#c0283a"/>`,
    neighbour: `<rect x="41" y="12" width="6" height="12" fill="url(#pnLeather)" ${O}/><path d="M14 31v23h36V31L32 15z" fill="url(#pnPaper)" ${O}/><path d="M8 33L32 12l24 21" fill="none" stroke="#8b2f22" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="23" cy="38" r="7" fill="#ffc766" opacity=".35"/><rect x="19" y="34" width="9" height="9" rx="1" fill="#ffd36a" stroke="#5c3416" stroke-width="1.4"/><path d="M23.5 34v9M19 38.5h9" stroke="#5c3416" stroke-width="1.2"/><path d="M36 54V42a4 4 0 0 1 8 0v12z" fill="url(#pnWood)" ${O}/>`,
    gravedigger: `<ellipse cx="30" cy="56" rx="26" ry="4.5" fill="#3b2a1e"/><path d="M12 56V30a11 11 0 0 1 22 0v26z" fill="url(#pnSil)" ${O}/><path d="M23 30v14M18 35h10" stroke="#5a5f78" stroke-width="2.4" stroke-linecap="round"/><path d="M55 6L39 42" stroke="url(#pnWood)" stroke-width="4" stroke-linecap="round"/><path d="M52 6h7" stroke="#5c3416" stroke-width="4" stroke-linecap="round"/><path d="M33 38l11 5-3 11c-4 3-10 1-11-4z" fill="url(#pnSil)" ${O}/>`,
    doctor: `<path d="M23 24v-5a9 9 0 0 1 18 0v5" fill="none" stroke="url(#pnGold)" stroke-width="3.4"/><rect x="9" y="23" width="46" height="31" rx="6" fill="url(#pnLeather)" ${O}/><path d="M9 31h46" stroke="#2e0e06" stroke-width="1.2" opacity=".6"/><circle cx="32" cy="40" r="10" fill="url(#pnPaper)" stroke="#2e0e06" stroke-width="1"/><path d="M29.5 33.5h5v4h4v5h-4v4h-5v-4h-4v-5h4z" fill="#c0283a"/><rect x="14" y="26" width="5" height="3" rx="1" fill="url(#pnGold)"/><rect x="45" y="26" width="5" height="3" rx="1" fill="url(#pnGold)"/>`,
    widow: `<circle cx="32" cy="15" r="15" fill="url(#pnGlow)"/><path d="M32 4c6 7 8 12 0 20-8-8-6-13 0-20z" fill="url(#pnFlame)"/><path d="M32 12c2 3 3 6 0 9-3-3-2-6 0-9z" fill="#fffbe0"/><rect x="25" y="25" width="14" height="25" rx="2" fill="#f6ecd6" stroke="#6f5a3a" stroke-width="1.2"/><path d="M25 29c3 2 4 6 3 9M37 27v6" stroke="#d6c4a0" stroke-width="2.2" stroke-linecap="round"/><path d="M32 24v2.5" stroke="#2a1806" stroke-width="1.4"/><ellipse cx="32" cy="52" rx="17" ry="5" fill="url(#pnGold)" ${O}/><path d="M48 52c6 0 7 6 1 6" fill="none" stroke="url(#pnGold)" stroke-width="3"/>`,
    hunter: `<g transform="rotate(-38 32 32)"><path d="M20 6Q50 32 20 58" fill="none" stroke="url(#pnWood)" stroke-width="5" stroke-linecap="round"/><path d="M20 6v52" stroke="#efe6d2" stroke-width="1.2"/><circle cx="20" cy="6" r="2.4" fill="url(#pnGold)"/><circle cx="20" cy="58" r="2.4" fill="url(#pnGold)"/><path d="M9 32h42" stroke="#d8c8a8" stroke-width="2.6" stroke-linecap="round"/><path d="M50 26l11 6-11 6 2.5-6z" fill="url(#pnSil)" ${O}/><path d="M6 32l-3-6h7l3 6-3 6H3zM11 32l-3-5h4" fill="#c0283a" stroke="#6e0f1d" stroke-width="1"/></g>`,
    judge: `<path d="M20 57h24l-5-7H25z" fill="url(#pnGold)" ${O}/><rect x="30.3" y="13" width="3.4" height="38" fill="url(#pnGold)" ${O}/><circle cx="32" cy="11" r="3.4" fill="url(#pnGold)" ${O}/><rect x="10" y="15.5" width="44" height="3.6" rx="1.8" fill="url(#pnGold)" ${O}/><path d="M13 19L6 37M13 19l7 18M51 19l-7 18M51 19l7 18" stroke="#c9a14a" stroke-width="1.1"/><path d="M4 37h18a9 6 0 0 1-18 0zM42 37h18a9 6 0 0 1-18 0z" fill="url(#pnGold)" ${O}/>`,
    dreamer: `<path d="M38 10a22 22 0 1 0 14 38A17 17 0 1 1 38 10z" fill="url(#pnMoon)" stroke="#8a7fd0" stroke-width="1.2"/><path d="M22 34q4 3 8 0" fill="none" stroke="#5a4fa0" stroke-width="1.8" stroke-linecap="round"/><path d="M21 36l-1 2M25 37v2.4M29 36l1 2" stroke="#5a4fa0" stroke-width="1.3" stroke-linecap="round"/><path d="M42 8h8l-8 9h8M50 22h6l-6 7h6" fill="none" stroke="#b9e8ff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`,
    oddball: `<path d="M13 46C15 30 13 22 5 15c10 1 19 4 27-7 8 11 17 8 27 7-8 7-10 15-8 31z" fill="#6fd6c5" stroke="#1d4a44" stroke-width="1.2" stroke-linejoin="round"/><path d="M32 8c8 11 17 8 27 7-8 7-10 15-8 31H32z" fill="#8a5cff" stroke="#2a1a5a" stroke-width="1.2" stroke-linejoin="round"/><rect x="11" y="44" width="42" height="9" rx="3" fill="url(#pnGold)" ${O}/><path d="M17 48.5h30" stroke="#9a6418" stroke-width="1" stroke-dasharray="2 3"/><circle cx="5" cy="15" r="3.6" fill="url(#pnGold)" ${O}/><circle cx="32" cy="7" r="3.6" fill="url(#pnGold)" ${O}/><circle cx="59" cy="15" r="3.6" fill="url(#pnGold)" ${O}/>`,
    darling: `<path d="M32 55C9 41 7 22 19 18c6-2 11 1 13 6 2-5 7-8 13-6 12 4 10 23-13 37z" fill="url(#pnHeart)" stroke="#5a0a22" stroke-width="1.2"/><path d="M32 33c-3-3 1-7 4-5s1 8-5 8-7-8 0-11" fill="none" stroke="#ffd0dc" stroke-width="1.5" stroke-linecap="round"/><ellipse cx="21" cy="25" rx="4" ry="2.4" fill="#fff" opacity=".6" transform="rotate(-35 21 25)"/><path d="M32 55v6M28 58l4-2 4 2" stroke="#3fa35a" stroke-width="2" stroke-linecap="round" fill="none"/>`,
    witch: `<rect x="25" y="4" width="14" height="7" rx="2" fill="url(#pnWood)" ${O}/><path d="M27 11h10v12l13 22a8 8 0 0 1-7 12H21a8 8 0 0 1-7-12l13-22z" fill="url(#pnGlass)" stroke="#bfe8ff" stroke-width="1.6"/><path d="M19 37h26l5 8a8 8 0 0 1-7 12H21a8 8 0 0 1-7-12z" fill="url(#pnPotion)"/><circle cx="26" cy="47" r="2.6" fill="#e8ff9a" opacity=".85"/><circle cx="35" cy="43" r="1.8" fill="#e8ff9a" opacity=".8"/><circle cx="33" cy="30" r="1.6" fill="#b6ff6a" opacity=".7"/><circle cx="30" cy="22" r="1.1" fill="#b6ff6a" opacity=".6"/><path d="M29 14v10l-6 11" stroke="#fff" stroke-opacity=".6" stroke-width="1.6" fill="none" stroke-linecap="round"/>`,
    spy: `<ellipse cx="32" cy="18" rx="25" ry="5" fill="url(#pnDark)" stroke="#c9b98a" stroke-width="1"/><path d="M17 17c0-9 6-13 15-13s15 4 15 13z" fill="url(#pnDark)" stroke="#c9b98a" stroke-width="1"/><path d="M17 14h30" stroke="#a51c2e" stroke-width="2.4"/><path d="M7 33c2-7 9-9 17-7 4 1 6 3 8 3s4-2 8-3c8-2 15 0 17 7 1 8-6 12-14 11-5-1-8-5-11-5s-6 4-11 5C13 45 6 41 7 33z" fill="url(#pnDark)" stroke="#c9b98a" stroke-width="1.2"/><ellipse cx="21" cy="35" rx="5.5" ry="3.4" fill="#ffe3a0"/><ellipse cx="43" cy="35" rx="5.5" ry="3.4" fill="#ffe3a0"/><circle cx="22" cy="35" r="2" fill="#120c1c"/><circle cx="44" cy="35" r="2" fill="#120c1c"/>`,
    follower: `<circle cx="32" cy="32" r="25" fill="url(#pnEclipse)" opacity=".35"/><circle cx="32" cy="32" r="20" fill="url(#pnEclipse)"/><circle cx="37" cy="29" r="19" fill="#140812"/><path d="M14 40a20 20 0 0 0 30 9" fill="none" stroke="#ffd0a0" stroke-width="1.4" opacity=".8"/><circle cx="31" cy="30" r="1.6" fill="#ff8a5c"/><circle cx="41" cy="30" r="1.6" fill="#ff8a5c"/>`,
    werewolf: `<path d="M12 6l11 15h18L52 6l2 24c0 13-9 22-17 27l-5 3-5-3c-8-5-17-14-17-27z" fill="url(#pnFur)" stroke="#0b0a12" stroke-width="1.4" stroke-linejoin="round"/><path d="M15 11l7 10-5 2zM49 11l-7 10 5 2z" fill="#9a3a4e"/><path d="M22 40c5-5 15-5 20 0l-3 12-7 5-7-5z" fill="#a9a9c2" opacity=".55"/><path d="M18 31l10 3-7 4zM46 31l-10 3 7 4z" fill="#ff3b55"/><path d="M18 31l10 3-7 4zM46 31l-10 3 7 4z" fill="none" stroke="#ffb3be" stroke-width=".8"/><path d="M28.5 45h7l-3.5 4z" fill="#0b0a12"/><path d="M27 52l1.5 4 1.5-3.4M37 52l-1.5 4-1.5-3.4" fill="#fff" stroke="#fff" stroke-width=".8"/><path d="M26 22l6 6 6-6" fill="none" stroke="#2a283a" stroke-width="1.4"/>`,
    // Papildu ilustrācijas TV mirkļiem
    dove: `<path d="M6 40l-4-9 10 5zM6 40l-3 8 10-6z" fill="#cfcaf2" stroke="#8c86c8" stroke-width="1"/><path d="M8 40c6-7 16-9 24-6 2-7 8-11 15-11 4 0 8 2 10 5l6 1-6 3c-1 9-9 17-22 17-12 0-21-3-27-9z" fill="url(#pnGhost)" stroke="#8c86c8" stroke-width="1.2" stroke-linejoin="round"/><path d="M20 36c-3-12 3-25 16-31-2 9 0 17 5 22-7 5-14 8-21 9z" fill="url(#pnGhost)" stroke="#8c86c8" stroke-width="1.2" stroke-linejoin="round"/><path d="M24 33c0-8 3-16 9-22M29 31c1-6 3-11 7-15" fill="none" stroke="#a9a3dc" stroke-width="1.1"/><circle cx="51" cy="27" r="1.5" fill="#2a2440"/><path d="M56 31c3 5 1 11-4 14" fill="none" stroke="#5fae4a" stroke-width="1.8" stroke-linecap="round"/><ellipse cx="57" cy="38" rx="3" ry="1.5" fill="#7fd06a" transform="rotate(70 57 38)"/><ellipse cx="53" cy="44" rx="3" ry="1.5" fill="#7fd06a" transform="rotate(-20 53 44)"/>`,
    bell: `<path d="M32 6a3 3 0 0 1 3 3v2c10 2 14 10 14 21l3 12H12l3-12c0-11 4-19 14-21V9a3 3 0 0 1 3-3z" fill="url(#pnGold)" ${O}/><path d="M22 18c-3 4-3 10-3 14" stroke="#fff6d8" stroke-width="2" stroke-linecap="round" fill="none" opacity=".8"/><rect x="9" y="43" width="46" height="6" rx="3" fill="url(#pnGold)" ${O}/><circle cx="32" cy="54" r="4.5" fill="url(#pnGold)" ${O}/>`,
    sun: `<g fill="url(#pnSun)">${Array.from({ length: 12 }, (_, i) => `<path d="M32 2l3.4 11h-6.8z" transform="rotate(${i * 30} 32 32)"/>`).join('')}</g><circle cx="32" cy="32" r="15" fill="url(#pnSun)" stroke="#c9671a" stroke-width="1.2"/><circle cx="32" cy="32" r="10.5" fill="none" stroke="#fff6d0" stroke-width="1" opacity=".7"/><ellipse cx="27" cy="26" rx="4" ry="2.4" fill="#fff" opacity=".6" transform="rotate(-30 27 26)"/>`,
    moon: `<circle cx="32" cy="32" r="22" fill="url(#pnMoon)"/><circle cx="24" cy="38" r="4" fill="#b9b3e6" opacity=".55"/><circle cx="39" cy="24" r="3" fill="#b9b3e6" opacity=".5"/><circle cx="40" cy="41" r="5" fill="#b9b3e6" opacity=".4"/>`,
    ghost: `<path d="M14 58V28a18 18 0 0 1 36 0v30l-6-5-6 5-6-5-6 5-6-5z" fill="url(#pnGhost)"/><ellipse cx="25" cy="29" rx="3.4" ry="5" fill="#241e3c"/><ellipse cx="39" cy="29" rx="3.4" ry="5" fill="#241e3c"/><ellipse cx="32" cy="41" rx="3" ry="4" fill="#241e3c" opacity=".8"/>`,
    torch: `<circle cx="32" cy="15" r="15" fill="url(#pnGlow)"/><path d="M32 2c8 8 10 14 2 22h-4c-8-8-6-14 2-22z" fill="url(#pnFlame)"/><path d="M32 11c3 4 3 8 0 12-3-4-3-8 0-12z" fill="#fffbe0"/><path d="M24 24h16l-4 6h-8z" fill="url(#pnGold)" ${O}/><path d="M28 30h8l-2 28h-4z" fill="url(#pnWood)" ${O}/>`,
    card: `<rect x="10" y="4" width="44" height="56" rx="5" fill="url(#pnDark)" stroke="#c9b98a" stroke-width="1.6"/><rect x="14" y="8" width="36" height="48" rx="3" fill="none" stroke="#c9b98a" stroke-width=".8" stroke-dasharray="2 2"/><path d="M36 22a10 10 0 1 0 6 16 8 8 0 1 1-6-16z" fill="url(#pnMoon)"/><path d="M20 50l4-4 4 4M36 50l4-4 4 4" fill="none" stroke="#c9b98a" stroke-width="1"/>`,
    scaffold: `<path d="M10 58h44" stroke="url(#pnWood)" stroke-width="4" stroke-linecap="round"/><path d="M18 58V8h30" fill="none" stroke="url(#pnWood)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M18 20l10-12" stroke="url(#pnWood)" stroke-width="3.4"/><path d="M42 8v10" stroke="#c9b98a" stroke-width="1.8"/><ellipse cx="42" cy="24" rx="5" ry="6" fill="none" stroke="#c9b98a" stroke-width="1.8"/>`,
  };
  for (const r of Object.keys(ROLE)) ROLE[r].svg = ICON[r];
  // Kopīgie gradienti vienreiz uz lapu (nevis display:none — citādi Chrome tos nezīmē)
  function ensureDefs() {
    if (typeof document === 'undefined' || document.getElementById('pnDefs') || !document.body) return;
    document.body.insertAdjacentHTML('afterbegin', `<svg id="pnDefs" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true"><defs>${DEFS}</defs></svg>`);
  }
  ensureDefs();
  const icon = (name, cls = '') => { ensureDefs(); return `<svg class="pni ${cls}" viewBox="0 0 64 64" aria-hidden="true">${ICON[name] || ''}</svg>`; };
  // Lomas medaļa: apaļa, ar krāsainu loku un ilustrāciju
  const medal = (r, cls = '') => `<span class="medal ${cls}" style="--c:${color(r)}">${ICON[r] ? icon(r) : '<i>?</i>'}</span>`;
  const roman = (n) => ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV'][n] || String(n);

  // Vecpilsētas siluets (Rīgas pakāpienu frontoni, torņi, gailis) — deterministisks
  function skyline({ w = 1600, h = 360, seed = 7 } = {}) {
    let x0 = seed; const r = () => ((x0 = (x0 * 9301 + 49297) % 233280) / 233280);
    let x = -10, out = '', win = '';
    const windows = (bx, by, bw, bh) => {
      const cols = Math.max(1, Math.floor(bw / 22)), rows = Math.max(1, Math.floor((bh - 20) / 34));
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        if (r() < .35) continue;
        const wx = bx + 8 + i * ((bw - 16) / cols), wy = by + 14 + j * 34;
        win += `<rect class="win" style="--d:${(r() * 6).toFixed(2)}s" x="${wx.toFixed(1)}" y="${wy.toFixed(1)}" width="9" height="14" rx="1.5"/>`;
      }
    };
    while (x < w) {
      const t = r();
      if (t < .08 && x > 300 && x < w - 300 && !out.includes('spire')) {
        // Baznīcas tornis ar smaili un gaili
        const bw = 70, base = h - 250, sx = x + bw / 2;
        out += `<path class="spire" d="M${x} ${h} V${base} h${bw} V${h}Z M${x - 6} ${base} h${bw + 12} l-10 -18 h-${bw - 8}Z M${x + 8} ${base - 18} h${bw - 16} l-${(bw - 16) / 2 - 2} -150 h-4Z"/>`;
        out += `<path d="M${sx} ${base - 168} v-26 M${sx - 9} ${base - 200} q9 -12 18 0 q-4 6 -9 4z" stroke="currentColor" stroke-width="3" fill="currentColor"/>`;
        out += `<circle class="clock" cx="${sx}" cy="${base + 30}" r="15"/>`;
        win += `<rect class="win" style="--d:1s" x="${sx - 5}" y="${base + 70}" width="10" height="26" rx="5"/>`;
        x += bw + 6; continue;
      }
      if (t < .2) {
        // Apaļš tornis ar konusu
        const bw = 46 + r() * 20, top = h - 170 - r() * 50;
        out += `<path d="M${x} ${h} V${top} h${bw} V${h}Z M${x - 5} ${top} L${x + bw / 2} ${top - 70 - r() * 30} L${x + bw + 5} ${top}Z"/>`;
        windows(x, top, bw, h - top); x += bw + 4; continue;
      }
      // Māja ar pakāpienu frontonu
      const bw = 60 + r() * 70, top = h - 90 - r() * 110, steps = 2 + Math.floor(r() * 3), sh = 16, sw = bw / (steps * 2 + 1);
      let d = `M${x} ${h} V${top}`;
      for (let i = 0; i < steps; i++) d += ` h${sw.toFixed(1)} v-${sh}`;
      d += ` h${sw.toFixed(1)}`;
      for (let i = 0; i < steps; i++) d += ` v${sh} h${sw.toFixed(1)}`;
      d += ` V${h}Z`;
      out += `<path d="${d}"/>`;
      windows(x, top, bw, h - top);
      x += bw + (r() < .3 ? 0 : 3 + r() * 8);
    }
    return `<svg class="skyline" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMax slice"><g class="bld" fill="currentColor">${out}</g><g class="wins">${win}</g></svg>`;
  }

  // Žurnāla rinda
  function logLine(e, nm) {
    switch (e.type) {
      case 'start': return `🌘 Spēle sākas — ${e.n} ${e.n % 10 === 1 && e.n % 100 !== 11 ? 'iedzīvotājs' : 'iedzīvotāji'}`;
      case 'night': return `🌙 ${roman(e.n)}. nakts`;
      case 'dawn': return e.deaths && e.deaths.length ? `🪦 Naktī mira: ${e.deaths.map(nm).join(', ')}` : '🌅 Nakts pagāja mierīgi';
      case 'nominate': return `☝️ Nominēts: ${nm(e.target)} (nominēja: ${nm(e.id)})`;
      case 'vote': return `🗳️ ${nm(e.target)}: ${e.n} ${e.n % 10 === 1 && e.n % 100 !== 11 ? 'balss' : 'balsis'} (vajag ${e.need})${e.res === 'block' ? ' — uz ešafota' : e.res === 'tie' ? ' — neizšķirts' : ''}`;
      case 'death': return e.cause === 'exec' ? `⚖️ Pilsēta soda: ${nm(e.id)}` : e.cause === 'shot' ? `🏹 Nošauts: ${nm(e.id)}` : '';
      case 'shot': return `🏹 ${nm(e.id)} šauj (mērķis: ${nm(e.target)}) — ${e.hit ? 'trāpīts!' : 'garām'}`;
      case 'judge': return `⚖️ ${nm(e.id)} lūdz apžēlot: ${nm(e.target)}`;
      case 'pardon': return `🕊️ Apžēlots: ${nm(e.id)}`;
      case 'noexec': return '🔔 Šodien neviens netika sodīts';
      case 'win': return e.team === 'good' ? '🌞 Uzvar labie' : '🐺 Uzvar ļaunie';
      default: return '';
    }
  }
  return { ROLE, TYPE, color, medal, icon, roman, skyline, logLine, esc };
})();
