// 🕵️ Kurmis — kopīgā grafika un teksti (TV, telefons, vadītājs, noteikumi).
(function () {
  const I = {
    // Kurmis ar platmali un tumšajām brillēm (gradienti — #kmDefs zemāk)
    mole: `<svg viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="32" cy="60" rx="17" ry="2.6" fill="#000" opacity=".25"/>
      <ellipse cx="32" cy="43" rx="19" ry="17" fill="url(#kmFur)"/><ellipse cx="32" cy="47.5" rx="11" ry="10" fill="url(#kmBelly)"/>
      <path d="M15 40c1-7 6-12 12-13" stroke="#fff" stroke-width="1.6" fill="none" opacity=".18" stroke-linecap="round"/>
      <ellipse cx="32" cy="40" rx="5.5" ry="4" fill="url(#kmNose)"/><ellipse cx="30.6" cy="38.7" rx="2.2" ry="1.2" fill="#fff" opacity=".6"/>
      <rect x="15" y="29" width="13" height="7" rx="3.5" fill="url(#kmLens)"/><rect x="36" y="29" width="13" height="7" rx="3.5" fill="url(#kmLens)"/><rect x="27" y="31" width="10" height="2" fill="#15121c"/>
      <path d="M17.5 30.4l4 0-2.2 3.6z" fill="#fff" opacity=".5"/><path d="M38.5 30.4l4 0-2.2 3.6z" fill="#fff" opacity=".5"/>
      <path d="M6 25c5-3 16-4 26-4s21 1 26 4c-4 2.5-15 3.6-26 3.6S10 27.5 6 25z" fill="url(#kmBrim)"/>
      <path d="M17 24c0-9 5-15 15-15s15 6 15 15c-4 1.2-9 1.8-15 1.8s-11-.6-15-1.8z" fill="url(#kmHat)"/><path d="M22 14c2.5-2.6 6-3.6 10-3.6" stroke="#fff" stroke-width="1.4" opacity=".22" fill="none" stroke-linecap="round"/>
      <path d="M17.5 21.5c4 1.4 9 2 14.5 2s10.5-.6 14.5-2l.4 2.6c-4 1.3-9 2-14.9 2s-10.9-.7-14.9-2z" fill="url(#kmBand)"/>
      <path d="M25 51l-3 6M32 52v6M39 51l3 6" stroke="#f29aa6" stroke-width="2.4" stroke-linecap="round"/></svg>`,
    // Aģents: vairogs ar zvaigzni
    agent: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 7l22 8v16c0 14-9 24-22 30C19 55 10 45 10 31V15z" fill="#000" opacity=".22"/>
      <path d="M32 5l22 8v16c0 14-9 24-22 30C19 53 10 43 10 29V13z" fill="url(#kmShieldO)"/><path d="M32 10l17 6v13c0 11-7 19-17 24-10-5-17-13-17-24V16z" fill="url(#kmShieldI)"/>
      <path d="M32 10l17 6v6C38 20 26 22 15 30V16z" fill="#fff" opacity=".14"/>
      <path d="M32 19.5l3.8 8.1 8.8 1-6.5 6 1.8 8.7L32 38.9l-7.9 4.4 1.8-8.7-6.5-6 8.8-1z" fill="#0d3557" opacity=".35"/>
      <path d="M32 18l3.8 8.1 8.8 1-6.5 6 1.8 8.7L32 37.4l-7.9 4.4 1.8-8.7-6.5-6 8.8-1z" fill="url(#kmStar)"/></svg>`,
    // Tīkls: mezglu tīkls
    network: `<svg viewBox="0 0 64 64" aria-hidden="true"><g stroke="#c8323c" stroke-width="5" fill="none" opacity=".22"><path d="M14 16L32 30 50 14M32 30l-14 20M32 30l18 18M14 16l4 34M50 14l0 34"/></g>
      <g stroke="url(#kmWire)" stroke-width="2.6" fill="none" stroke-linecap="round"><path d="M14 16L32 30 50 14M32 30l-14 20M32 30l18 18M14 16l4 34M50 14l0 34"/></g>
      <g fill="url(#kmNode)"><circle cx="32" cy="30" r="7.5"/><circle cx="14" cy="16" r="5"/><circle cx="50" cy="14" r="5"/><circle cx="18" cy="50" r="5"/><circle cx="50" cy="48" r="5"/></g>
      <g fill="#fff" opacity=".55"><circle cx="29.6" cy="27.4" r="2"/><circle cx="12.6" cy="14.4" r="1.3"/><circle cx="48.6" cy="12.4" r="1.3"/><circle cx="16.6" cy="48.4" r="1.3"/><circle cx="48.6" cy="46.4" r="1.3"/></g>
      <circle cx="32" cy="30" r="2.6" fill="#f4ecd8"/></svg>`,
    // Protokols: vairogs ar slēdzeni
    protocol: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 4l23 8v17c0 15-10 26-23 31C19 55 9 44 9 29V12z" fill="currentColor" opacity=".18"/>
      <path d="M32 4l23 8v17c0 15-10 26-23 31C19 55 9 44 9 29V12z" fill="none" stroke="currentColor" stroke-width="3.2"/>
      <path d="M24 30v-5a8 8 0 0116 0v5" fill="none" stroke="currentColor" stroke-width="3.6"/><rect x="20" y="29" width="24" height="17" rx="3" fill="currentColor"/>
      <circle cx="32" cy="36" r="2.8" fill="#f4ecd8"/><rect x="30.8" y="37" width="2.4" height="5" fill="#f4ecd8"/></svg>`,
    // Noplūde: dokuments, no kura pil
    leak: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M14 4h26l11 11v30H14z" fill="currentColor" opacity=".18" stroke="currentColor" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M40 4v11h11" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linejoin="round"/><path d="M20 20h16M20 27h24M20 34h18" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
      <path d="M25 45c0 0-5 6-5 9.5a5 5 0 0010 0C30 51 25 45 25 45z" fill="currentColor"/><path d="M39 45c0 0-3.5 4.2-3.5 6.6a3.5 3.5 0 007 0C42.5 49.2 39 45 39 45z" fill="currentColor"/></svg>`,
    magnifier: `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="27" cy="27" r="16" fill="currentColor" opacity=".15" stroke="currentColor" stroke-width="5"/><path d="M39 39l15 15" stroke="currentColor" stroke-width="7" stroke-linecap="round"/><path d="M19 24a9 9 0 019-8" stroke="currentColor" stroke-width="3" fill="none" stroke-linecap="round" opacity=".6"/></svg>`,
    seal: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 4l5 5 7-1 2 7 7 3-2 7 4 6-6 4v7l-7 2-3 6-7-2-6 4-5-5-7 1-2-7-7-3 2-7-4-6 6-4v-7l7-2 3-6 7 2z" fill="currentColor" opacity=".2" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M32 18l3.6 7.6 8.4 1-6.2 5.6 1.7 8.3L32 36.4l-7.5 4.1 1.7-8.3-6.2-5.6 8.4-1z" fill="currentColor"/><path d="M22 50l-4 10 7-3 4 6 3-11M42 50l4 10-7-3-4 6-3-11" fill="currentColor"/></svg>`,
    eye: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M4 32s10-17 28-17 28 17 28 17-10 17-28 17S4 32 4 32z" fill="currentColor" opacity=".15" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/><circle cx="32" cy="32" r="10" fill="currentColor"/><circle cx="35" cy="29" r="3" fill="#f4ecd8"/></svg>`,
    cuffs: `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="19" cy="38" r="12" fill="none" stroke="currentColor" stroke-width="5.5"/><circle cx="45" cy="38" r="12" fill="none" stroke="currentColor" stroke-width="5.5"/>
      <rect x="13" y="20" width="12" height="7" rx="2" fill="currentColor"/><rect x="39" y="20" width="12" height="7" rx="2" fill="currentColor"/><path d="M25 22c3-6 11-6 14 0" fill="none" stroke="currentColor" stroke-width="3.5" stroke-dasharray="3 2.5"/></svg>`,
    veto: `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="25" fill="none" stroke="currentColor" stroke-width="5"/><path d="M14 14l36 36" stroke="currentColor" stroke-width="5"/></svg>`,
    dossier: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M5 14h20l5 5h29v37H5z" fill="currentColor" opacity=".25"/><path d="M5 22h54v34H5z" fill="currentColor" opacity=".5"/><rect x="18" y="32" width="28" height="6" fill="currentColor"/></svg>`,
    yes: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M14 33l12 12 24-26" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    no: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M17 17l30 30M47 17L17 47" stroke="currentColor" stroke-width="8" stroke-linecap="round"/></svg>`,
    crisis: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 6l28 50H4z" fill="currentColor" opacity=".18" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/><path d="M32 24v15" stroke="currentColor" stroke-width="5.5" stroke-linecap="round"/><circle cx="32" cy="47" r="3.4" fill="currentColor"/></svg>`,
  };
  // Kopīgie gradienti SVG ikonām — vienreiz lapā (ne display:none konteinerī, citādi Chrome tos neatrod)
  const DEFS = `<svg id="kmDefs" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true" focusable="false"><defs>
    <radialGradient id="kmFur" cx="40%" cy="30%" r="75%"><stop offset="0" stop-color="#8b6a52"/><stop offset=".6" stop-color="#5a4334"/><stop offset="1" stop-color="#3a2a20"/></radialGradient>
    <radialGradient id="kmBelly" cx="50%" cy="35%" r="70%"><stop offset="0" stop-color="#a7846a"/><stop offset="1" stop-color="#6d523f"/></radialGradient>
    <radialGradient id="kmNose" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#ffc1c9"/><stop offset="1" stop-color="#d9727f"/></radialGradient>
    <linearGradient id="kmLens" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3350"/><stop offset="1" stop-color="#0b0912"/></linearGradient>
    <linearGradient id="kmHat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4c405a"/><stop offset="1" stop-color="#2a2232"/></linearGradient>
    <linearGradient id="kmBrim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3044"/><stop offset="1" stop-color="#18131e"/></linearGradient>
    <linearGradient id="kmBand" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9e1f2a"/><stop offset=".5" stop-color="#e2454f"/><stop offset="1" stop-color="#9e1f2a"/></linearGradient>
    <linearGradient id="kmShieldO" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f93cf"/><stop offset="1" stop-color="#174d78"/></linearGradient>
    <linearGradient id="kmShieldI" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#7cc0ef"/><stop offset="1" stop-color="#2f7fb8"/></linearGradient>
    <linearGradient id="kmStar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#e3d3ae"/></linearGradient>
    <linearGradient id="kmWire" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff6a73"/><stop offset="1" stop-color="#a4202a"/></linearGradient>
    <radialGradient id="kmNode" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#ff9aa1"/><stop offset=".5" stop-color="#e2454f"/><stop offset="1" stop-color="#8e1a23"/></radialGradient>
  </defs></svg>`;
  const addDefs = () => { if (!document.getElementById('kmDefs') && document.body) document.body.insertAdjacentHTML('afterbegin', DEFS); };
  if (document.body) addDefs(); else document.addEventListener('DOMContentLoaded', addDefs);
  const POWER_ICON = { investigate: 'magnifier', special: 'seal', peek: 'eye', arrest: 'cuffs' };
  const ROLE = {
    agent: { name: 'Aģents', team: 'Aģentūra', icon: 'agent', goal: 'Pieņem 5 Protokolus vai arestē Kurmi.',
      tip: 'Tu nezini, kam uzticēties. Vēro, kā balso citi, un salīdzini, ko Direktors un Vietnieks stāsta par saņemtajām kārtīm. Katra Noplūde ir pierādījums — bet ne vienmēr pret to, ko visi domā: kava ir pilna ar Noplūdēm (11 pret 6).' },
    network: { name: 'Tīkla aģents', team: 'Tīkls', icon: 'network', goal: 'Pieņem 6 Noplūdes vai panāc, ka Kurmis kļūst par Vietnieku pēc 3 Noplūdēm.',
      tip: 'Tu zini, kas ir Kurmis. Izliecies par lojālu aģentu: dažreiz pieņem Protokolu, lai iegūtu uzticību, un sēj šaubas pret godīgajiem. Sargā Kurmi — bet ne pārāk acīmredzami.' },
    double: { name: 'Dubultaģents', team: 'Tīkls', icon: 'network', goal: 'Pieņem 6 Noplūdes vai panāc, ka Kurmis kļūst par Vietnieku pēc 3 Noplūdēm.',
      tip: 'Tu esi Tīkla cilvēks, bet Drošības pārbaudē izskatīsies pēc Aģenta. Izmanto to: piedāvā, lai tevi pārbauda, un kļūsti par „pārbaudīto” uzticības personu. Tad vari vest Aģentus maldu ceļos.' },
    mole: { name: 'Kurmis', team: 'Tīkls', icon: 'mole', goal: 'Pieņem 6 Noplūdes vai tiec iecelts par Vietnieku pēc 3 Noplūdēm.',
      tip: 'Uzvedies kā priekšzīmīgs aģents. Pieņem Protokolus, kad vari, un neaizstāvi savus sabiedrotos pārāk dedzīgi. Kad uz skalas ir 3 Noplūdes, tavs ievēlēšanas mirklis var nest uzvaru.' },
  };
  const POWER_TEXT = {
    investigate: ['Drošības pārbaude', 'Direktors slepeni uzzina viena spēlētāja piederību.'],
    special: ['Ārkārtas iecelšana', 'Direktors izvēlas nākamo Direktora kandidātu.'],
    peek: ['Pārtverti dati', 'Direktors slepeni apskata 3 augšējās kārtis.'],
    arrest: ['Arests', 'Direktors arestē spēlētāju. Ja tas ir Kurmis — Aģenti uzvar.'],
  };

  // Politikas kārts: type 'P' | 'N' | null (aizmugure)
  function card(type, extra = '') {
    if (!type) return `<div class="kcard back ${extra}"><div class="kc-in"><div class="kc-ico">${I.dossier}</div><b>SLEPENI</b></div></div>`;
    const P = type === 'P';
    return `<div class="kcard ${P ? 'p' : 'n'} ${extra}"><div class="kc-in"><div class="kc-top">${P ? 'AĢENTŪRA' : 'TĪKLS'}</div>
      <div class="kc-ico">${P ? I.protocol : I.leak}</div><b>${P ? 'Protokols' : 'Noplūde'}</b><div class="kc-no">${P ? 'Forma P-5' : 'Forma N-6'}</div></div></div>`;
  }
  // Mērķa teksts atbilstoši spēles garumam (ātrajā spēlē 4/5/2)
  const goal = (role, need) => {
    const n = need || { P: 5, N: 6, mole: 3 };
    return role === 'agent' ? `Pieņem ${n.P} Protokolus vai arestē Kurmi.`
      : role === 'mole' ? `Pieņem ${n.N} Noplūdes vai tiec iecelts par Vietnieku pēc ${n.mole} Noplūdēm.`
        : `Pieņem ${n.N} Noplūdes vai panāc, ka Kurmis kļūst par Vietnieku pēc ${n.mole} Noplūdēm.`;
  };
  function roleCard(role, allies, need, mission) {
    const R = ROLE[role];
    return `<div class="rcard ${role}"><div class="rc-head"><span>PERSONAS LIETA</span><span>${role === 'mole' ? 'Nr. 000' : role === 'agent' ? 'Nr. 117' : 'Nr. 404'}</span></div>
      <div class="rc-ico">${I[R.icon]}</div><div class="rc-team">${R.team}</div><h2>${R.name}</h2><p>${goal(role, need)}</p>
      ${allies ? `<div class="rc-allies">${allies}</div>` : ''}${mission ? `<div class="rc-allies rc-mission"><b>Slepenais uzdevums:</b> ${mission}</div>` : ''}<div class="stamp">${role === 'agent' ? 'LOJĀLS' : 'SLEPENI'}</div></div>`;
  }
  // Skalas: P (5 lauciņi) un N (6 lauciņi ar spējām)
  function tracks(s) {
    const n = s.need || { P: 5, N: 6, mole: 3, veto: 5 };
    const pSlots = Array.from({ length: n.P }, (_, i) => `<div class="slot ${i < s.P ? 'on' : ''}">${i < s.P ? card('P', 'mini') : `<span class="sn">${i + 1}</span>`}${i === n.P - 1 ? '<em>UZVARA</em>' : ''}</div>`).join('');
    const nSlots = Array.from({ length: n.N }, (_, i) => {
      const pw = s.track[i];
      const inner = i < s.N ? card('N', 'mini') : pw ? `<span class="pw">${I[POWER_ICON[pw]]}<small>${POWER_TEXT[pw][0]}</small></span>` : `<span class="sn">${i + 1}</span>`;
      return `<div class="slot ${i < s.N ? 'on' : ''} ${i >= n.mole - 1 ? 'danger' : ''}">${inner}${i === n.N - 1 ? '<em>UZVARA</em>' : ''}${i === n.veto - 1 ? '<i class="vt">VETO</i>' : ''}</div>`;
    }).join('');
    return `<div class="track ptrack"><div class="tlab"><span class="ti">${I.protocol}</span>Protokoli</div><div class="slots" style="--n:${n.P}">${pSlots}</div></div>
      <div class="track ntrack"><div class="tlab"><span class="ti">${I.leak}</span>Noplūdes</div><div class="slots" style="--n:${n.N}">${nSlots}</div>
      <div class="tnote">Pēc ${n.mole}. Noplūdes: ja Kurmi ievēl par Vietnieku — Tīkls uzvar.</div></div>`;
  }
  function crisis(n) {
    return `<div class="crisis"><span class="ci">${I.crisis}</span><span>Krīzes skala</span>${[1, 2, 3].map((i) => `<i class="${i <= n ? 'on' : ''}">${i}</i>`).join('')}<small>3 → augšējā kārts tiek pieņemta automātiski</small></div>`;
  }

  // Fāžu skaidrojumi (palīdzības režīms)
  function phaseHelp(s, nm) {
    const d = nm(s.director), v = nm(s.deputy);
    switch (s.phase) {
      case 'roles': return ['Slepenās lomas', 'Katrs telefonā apskata savu lomu — slepeni! Aģenti nezina neko. Tīkls zina savus biedrus un Kurmi.'];
      case 'nominate': return [`${d} ir Direktors`, `Direktors izvēlas Vietnieku. Pelēkie spēlētāji nevar būt Vietnieki (iepriekšējā valdība). Apspriediet — runāt var visi!`];
      case 'vote': return ['Balsojums', `Vai uzticaties valdībai ${d} + ${v}? Ja vairāk nekā puse saka „Uzticos”, valdība sāk darbu.`];
      case 'voted': return ['Balsis atklātas', 'Atcerieties, kurš kā balsoja — tas vēlāk būs svarīgi!'];
      case 'legislate1': return ['Slepenā sēde', `${d} paņem 3 kārtis, vienu slepeni iznīcina un 2 nodod Vietniekam. Runāt šajā laikā nedrīkst!`];
      case 'legislate2': return ['Slepenā sēde', `${v} no 2 kārtīm vienu pieņem, otru iznīcina.${s.vetoUnlocked && !s.vetoDenied ? ' Vietnieks var pieprasīt veto.' : ''}`];
      case 'veto': return ['Veto pieprasījums', `${v} vēlas noraidīt abas kārtis. Ja ${d} piekrīt — kārtis iznīcina, un Krīzes skala pieaug.`];
      case 'enacted': return s.chaos ? ['Krīze!', 'Trīs neveiksmīgas valdības pēc kārtas — augšējā kārts pieņemta automātiski. Termiņu ierobežojumi atcelti.']
        : ['Lēmums pieņemts', 'Direktors un Vietnieks var paziņot, ko saņēma. Bet viņi var melot! Apspriediet, tad Direktors turpina.'];
      case 'failed': return ['Valdība neizveidojās', 'Krīzes skala pieaug. Ja tā sasniegs 3, augšējā kārts tiks pieņemta automātiski. Direktora loma pāriet nākamajam.'];
      case 'power': return [POWER_TEXT[s.power][0], POWER_TEXT[s.power][1] + ' Direktors drīkst melot par redzēto.'];
      case 'lastwords': return [`${s.lw ? s.lw.name : ''} — pēdējie vārdi`, s.lw && s.lw.text ? `„${s.lw.text}”` : 'Arestētajam ir 45 sekundes atvadām — telefonā vai skaļi. Lomu atklāt nedrīkst!'];
      default: return null;
    }
  }

  // Notikumu žurnāls
  const cardsTxt = (n, max) => { const p = max - n; return [n ? `${n} Noplūd${n === 1 ? 'i' : 'es'}` : '', p ? `${p} Protokol${p === 1 ? 'u' : 'us'}` : ''].filter(Boolean).join(' un '); };
  function fmtLog(e, nm) {
    const b = (id) => `<b>${nm(id)}</b>`;
    switch (e.type) {
      case 'vote': {
        const ids = Object.keys(e.votes), no = ids.filter((id) => !e.votes[id]), yes = ids.filter((id) => e.votes[id]);
        return { k: e.passed ? 'ok' : 'bad', ico: e.passed ? 'yes' : 'no', t: `${b(e.dir)} + ${b(e.dep)}: ${e.passed ? 'apstiprināta' : 'noraidīta'} ${yes.length}:${no.length}`,
          sub: no.length && yes.length ? `Pret: ${no.map(nm).join(', ')}` : no.length ? 'Visi pret' : 'Visi par' };
      }
      case 'enact': return e.chaos ? { k: e.card, ico: 'crisis', t: `Krīze! Automātiski ${e.card === 'P' ? 'pieņemts Protokols' : 'pieņemta Noplūde'}` }
        : { k: e.card, ico: e.card === 'P' ? 'protocol' : 'leak', t: `${b(e.dir)} → ${b(e.dep)} pieņēma <u>${e.card === 'P' ? 'Protokolu' : 'Noplūdi'}</u>` };
      case 'claim': return { k: 'claim', ico: 'dossier', t: `${b(e.id)} (${e.role === 'dir' ? 'Direktors' : 'Vietnieks'}) apgalvo: saņēma ${cardsTxt(e.n, e.max)}` };
      case 'notmole': return { k: 'ok', ico: 'agent', t: `${b(e.id)} nav Kurmis — ievēlēts pēc ${e.n || 3} Noplūdēm` };
      case 'lastwords': return { k: 'claim', ico: 'cuffs', t: `${b(e.id)} pēdējie vārdi: „${String(e.text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))}”` };
      case 'power': return { k: 'pw', ico: POWER_ICON[e.power], t: e.power === 'peek' ? `${b(e.dir)} apskatīja 3 augšējās kārtis` : e.power === 'investigate' ? `${b(e.dir)} pārbaudīja ${b(e.target)}`
        : e.power === 'special' ? `${b(e.dir)} iecēla ${b(e.target)} par nākamo Direktoru` : `${b(e.dir)} arestēja ${b(e.target)}` };
      case 'vetoAsk': return { k: 'pw', ico: 'veto', t: `${b(e.dep)} pieprasa veto` };
      case 'veto': return { k: 'bad', ico: 'veto', t: `Veto pieņemts — abas kārtis iznīcinātas` };
      case 'vetoNo': return { k: 'pw', ico: 'veto', t: `${b(e.dir)} noraidīja veto` };
      case 'skip': return { k: 'bad', ico: 'no', t: `Vadītājs izlaida Direktoru ${b(e.dir)}` };
      case 'closeVote': return { k: 'pw', ico: 'dossier', t: 'Vadītājs noslēdza balsojumu', sub: e.missing && e.missing.length ? `Atturējās: ${e.missing.map(nm).join(', ')}` : '' };
      case 'auto': return { k: 'pw', ico: 'dossier', t: `Vadītājs izvēlējās nejauši ${b(e.who)} vietā` };
      case 'skipPower': return { k: 'pw', ico: 'no', t: `Pilnvara „${POWER_TEXT[e.power] ? POWER_TEXT[e.power][0] : ''}” izlaista` };
      default: return null;
    }
  }
  function logHtml(log, nm, limit) {
    const items = log.map((e) => [e, fmtLog(e, nm)]).filter(([, f]) => f);
    return items.slice(limit ? -limit : 0).reverse().map(([e, f]) => `<li class="lg ${f.k}"><span class="li">${I[f.ico]}</span><span><span class="lt">${f.t}</span>${f.sub ? `<small>${f.sub}</small>` : ''}</span><em>${e.round}</em></li>`).join('');
  }

  // Avīžu virsraksti pēc katra lēmuma
  const HEAD = {
    P: ['Aģentūra pastiprina drošību', 'Jauns protokols: paroles mainīs katru stundu', 'Arhīvs aizslēgts uz trim atslēgām', 'Kafijas automātam uzstādīta biometrija',
      'Darbinieki nosūtīti uz konspirācijas kursiem', 'Seifs iegūst otru seifu', 'Gaiteņos ieviesti slepeni rokasspiedieni', 'Direktors: „Situācija ir kontrolē”'],
    N: ['Slepeni dati parādās internetā', 'Noplūde! Kurš atstāja printeri ieslēgtu?', 'Operācijas plāni atrasti tramvajā', 'Aģentu vārdi nonākuši preses rokās',
      'Seifa kods uzrakstīts uz līmlapiņas', 'Tīkls svin: vēl viens dokuments rokā', 'Ārvalstu radio nolasa iekšējo apkārtrakstu', 'Aizdomas pieaug: kāds runā par daudz'],
    chaos: ['Haoss Aģentūrā: lēmums pieņemts bez valdības', 'Valdības krīze! Birokrātija rīkojas pati'],
  };
  const headline = (card, chaos, n) => { const a = chaos ? HEAD.chaos : HEAD[card]; return a[(n * 7 + (card === 'P' ? 3 : 0)) % a.length]; };

  // Beigu dosjē: patiesā vēsture (ko valdības tiešām saņēma) un apgalvojumi
  const mini = (h) => (h || []).map((c) => `<i class="mc ${c}"></i>`).join('');
  function truthHtml(s, nm) {
    const claims = {};
    for (const e of s.log) if (e.type === 'claim') claims[e.round + e.role] = e.n;
    const nN = (h) => (h || []).filter((c) => c === 'N').length;
    return s.truth.map((t) => {
      const cl = (role, hand) => { const c = claims[t.round + role]; if (c === undefined) return ''; const lie = c !== nN(hand); return `<span class="cl ${lie ? 'lie' : 'ok'}">teica ${c}N ${lie ? '· MELI' : '✓'}</span>`; };
      return `<div class="tr ${t.enacted || 'v'}"><em>${t.round}</em>
        <span class="tw"><b>${nm(t.dir)}</b><span class="mh">${mini(t.dirHand)}</span>${cl('dir', t.dirHand)}</span><span class="ar">→</span>
        <span class="tw"><b>${nm(t.dep)}</b><span class="mh">${mini(t.depHand)}</span>${cl('dep', t.depHand)}</span><span class="ar">→</span>
        <span class="res">${t.veto ? 'VETO' : t.enacted === 'P' ? 'Protokols' : t.enacted === 'N' ? 'Noplūde' : '—'}</span></div>`;
    }).join('') || '<p class="none">Neviena valdība netika līdz slepenajai sēdei.</p>';
  }
  function awardsHtml(s, nm) {
    return (s.awards || []).map((a) => `<div class="aw"><span class="ai">${I[a.icon]}</span><small>${a.title}</small><b>${a.ids.map(nm).join(', ')}</b><span>${a.n} ${a.unit}</span></div>`).join('');
  }

  // Slepenie uzdevumi beigās
  function missionsHtml(s, nm) {
    if (!s.missions || !s.missions.length) return '';
    return `<ul class="klog missions">${s.missions.map((m) => `<li class="lg ${m.done ? 'ok' : 'bad'}"><span class="li">${m.done ? I.yes : I.no}</span><span><span class="lt"><b>${nm(m.id)}</b> ${m.done ? 'izpildīja' : 'neizpildīja'}</span><small>${m.text}</small></span><em></em></li>`).join('')}</ul>`;
  }
  const OPTS = { quick: '⚡ Ātrā spēle', double: '🎭 Dubultaģents', missions: '🎯 Slepenie uzdevumi', lastWords: '💬 Pēdējie vārdi' };
  const optsTxt = (o) => Object.keys(OPTS).filter((k) => o && o[k]).map((k) => OPTS[k]);

  window.KM = { goal, missionsHtml, OPTS, optsTxt, headline, truthHtml, awardsHtml, fmtLog, logHtml, cardsTxt, I, ROLE, POWER_ICON, POWER_TEXT, card, roleCard, tracks, crisis, phaseHelp };
})();
