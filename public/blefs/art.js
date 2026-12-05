// Blefs — kāršu zīmējumi (oriģināli art deco SVG) un kopīgi teksti TV, telefonam un vadītājam
window.BF = (() => {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ROLE = {
    banker: { name: 'Baņķieris', c: '#e8c36a', bg: '#1d3b2f', act: 'Procenti: +3 Ls', blk: 'Bloķē Ziedojumu' },
    hitman: { name: 'Algotnis', c: '#e46a5e', bg: '#3a1418', act: 'Pasūtījums: maksā 3 Ls, mērķis zaudē ietekmi', blk: '' },
    smuggler: { name: 'Kontrabandists', c: '#5fb6d9', bg: '#11283a', act: 'Laupījums: paņem 2 Ls no cita', blk: 'Bloķē Laupījumu' },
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
  function actText(p, nm, { plain = false } = {}) {
    if (!p) return '';
    const a = ACT[p.action], who = nm(p.actor), t = p.target ? nm(p.target) : '';
    const b = (x) => (plain ? x : `<b>${x}</b>`);
    const claim = a.claim ? ` (apgalvo: ${b(ROLE[a.claim].name)})` : '';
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
      case 'challenge': return `❗ ${nm(e.id)} apšauba: ${nm(e.target)} — ${r(e.role)}? ${e.truth ? 'Patiesība' : 'Meli!'}`;
      case 'block': return `🛡️ ${nm(e.id)} bloķē kā ${r(e.role)}`;
      case 'blocked': return `⛔ Darbība apturēta (${nm(e.actor)})`;
      case 'lose': return `💔 ${nm(e.id)} zaudē ${r(e.role)}`;
      case 'out': return `☠️ ${nm(e.id)} izkrīt no spēles`;
      case 'stole': return `💸 ${nm(e.id)} paņem ${e.n} Ls (no: ${nm(e.target)})`;
      case 'search': return `🔍 ${nm(e.id)} apskatīja kārti (spēlētājs: ${nm(e.target)})${e.forced ? ' un lika to nomainīt' : ''}`;
      case 'swap': return `🎭 ${nm(e.id)} apmainīja kārtis`;
      case 'skip': return `⏭️ ${nm(e.id)} gājiens izlaists`;
      case 'win': return `🏆 Uzvar ${nm(e.id)}`;
      default: return '';
    }
  }
  return { ROLE, ACT, card, back, coin, emblem, actText, logLine, esc };
})();
