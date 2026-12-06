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
    postman: { name: 'Pastnieks', type: 'town', icon: '✉️', text: 'Pirmajā naktī uzzini 2 spēlētājus — viens no viņiem ir noteikts pilsētnieks.' },
    archivist: { name: 'Arhivāre', type: 'town', icon: '📜', text: 'Pirmajā naktī uzzini 3 labās lomas, kuru spēlē nav.' },
    neighbour: { name: 'Kaimiņiene', type: 'town', icon: '🏡', text: 'Katru nakti uzzini, cik no taviem 2 tuvākajiem dzīvajiem kaimiņiem ir ļauni.' },
    gravedigger: { name: 'Kapracis', type: 'town', icon: '⚰️', text: 'Katru nakti (no otrās) uzzini, vai dienā sodītais bija labs vai ļauns.' },
    doctor: { name: 'Ārsts', type: 'town', icon: '🩺', text: 'Katru nakti (no otrās) izvēlies citu spēlētāju — Vilkacis viņu šonakt nevar nogalināt.' },
    widow: { name: 'Atraitne', type: 'town', icon: '🕯️', text: 'Katru nakti izvēlies spēlētāju. Ja tu šonakt mirsti — uzzini viņa lomu.' },
    hunter: { name: 'Mednieks', type: 'town', icon: '🏹', text: 'Vienreiz spēlē, dienā, publiski šauj uz spēlētāju. Ja tas ir Vilkacis — viņš mirst.' },
    judge: { name: 'Tiesnese', type: 'town', icon: '⚖️', text: 'Vienreiz spēlē, dienā, vari apžēlot to, kuram draud nāvessods.' },
    dreamer: { name: 'Sapņotājs', type: 'out', icon: '💤', text: 'Tu domā, ka esi pilsētnieks — bet tava informācija ir sapnis un var būt nepatiesa. Tu to nezini!' },
    oddball: { name: 'Dīvainis', type: 'out', icon: '🌀', text: 'Tu esi labs, bet citiem var izskatīties ļauns.' },
    darling: { name: 'Pilsētas mīlulis', type: 'out', icon: '💐', text: 'Ja pilsēta tevi soda, nākamajā naktī Vilkacis nogalina divus.' },
    witch: { name: 'Ragana', type: 'minion', icon: '🧪', text: 'Katru nakti saindē spēlētāju — līdz nākamajai naktij viņa spēja nedarbojas (un ziņas var būt melīgas).' },
    spy: { name: 'Spiegs', type: 'minion', icon: '🕶️', text: 'Katru nakti uzzini izvēlēta spēlētāja lomu. Citiem tu parasti izskaties labs.' },
    follower: { name: 'Sekotāja', type: 'minion', icon: '🌒', text: 'Ja Vilkacis mirst, kamēr dzīvi vismaz 5, tu kļūsti par jauno Vilkaci.' },
    werewolf: { name: 'Vilkacis', type: 'demon', icon: '🐺', text: 'Katru nakti (no otrās) nogalini spēlētāju. Tu zini savus palīgus un 3 lomas, kuras droši vari “spēlēt”.' },
  };
  const color = (r) => TYPE[ROLE[r]?.type]?.c || '#ccc';
  // Lomas medaļa: apaļa, ar krāsainu loku un ikonu
  const medal = (r, cls = '') => `<span class="medal ${cls}" style="--c:${color(r)}"><i>${ROLE[r]?.icon || '?'}</i></span>`;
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
      case 'start': return `🌘 Spēle sākas — ${e.n} iedzīvotāji`;
      case 'night': return `🌙 ${roman(e.n)}. nakts`;
      case 'dawn': return e.deaths && e.deaths.length ? `🪦 Naktī mira: ${e.deaths.map(nm).join(', ')}` : '🌅 Nakts pagāja mierīgi';
      case 'nominate': return `☝️ Nominēts: ${nm(e.target)} (nominēja: ${nm(e.id)})`;
      case 'vote': return `🗳️ ${nm(e.target)}: ${e.n} balsis (vajag ${e.need})${e.res === 'block' ? ' — uz ešafota' : e.res === 'tie' ? ' — neizšķirts' : ''}`;
      case 'death': return e.cause === 'exec' ? `⚖️ Pilsēta soda: ${nm(e.id)}` : e.cause === 'shot' ? `🏹 Nošauts: ${nm(e.id)}` : '';
      case 'shot': return `🏹 ${nm(e.id)} šauj (mērķis: ${nm(e.target)}) — ${e.hit ? 'trāpīts!' : 'garām'}`;
      case 'judge': return `⚖️ ${nm(e.id)} lūdz apžēlot: ${nm(e.target)}`;
      case 'pardon': return `🕊️ Apžēlots: ${nm(e.id)}`;
      case 'noexec': return '🔔 Šodien neviens netika sodīts';
      case 'win': return e.team === 'good' ? '🌞 Uzvar labie' : '🐺 Uzvar ļaunie';
      default: return '';
    }
  }
  return { ROLE, TYPE, color, medal, roman, skyline, logLine, esc };
})();
