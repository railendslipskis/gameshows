// Kopīgais klienta kods komandu spēlēm (Alias, Mēmais šovs)
window.Party = (() => {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => VK.esc(s);
  const pl = (n, one, many, zero = many) => (n === 0 ? zero : n % 10 === 1 && n % 100 !== 11 ? one : many); // 0 → ģenitīvs („0 spēlētāju”)

  // ---------- Telefons: pievienošanās, komandas izvēle, rezultāti ----------
  // Lapai vajag elementus: #join (forma ar #name, #err), #pick ar #teamList, #game ar #tName, #who, #tScore, #lb, #changeTeam
  function phone({ ns, tokenKey, render }) {
    const socket = io(ns);
    const st = { me: null, S: null, P: null, picking: false };
    ['click', 'touchstart'].forEach((ev) => document.addEventListener(ev, () => VK.unlockAudio(), { passive: true }));
    const show = (id, on) => $(id).classList.toggle('hidden', !on);

    const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (_) {} return null; };
    // auto: atkārtota pievienošanās ar saglabāto vārdu (piem., pēc servera restarta) — kļūdu nerāda, tikai formu
    function tryJoin(name, auto) {
      const btn = $('join').querySelector('button');
      socket.emit('player:join', { name, token: ls(tokenKey) }, (res) => {
        if (btn) btn.disabled = false;
        if (!res || res.error) {
          ls(tokenKey, null);
          if (!auto) $('err').textContent = (res && res.error) || 'Neizdevās pievienoties — mēģini vēlreiz';
          else if (name) $('name').value = name;
          show('join', true); return;
        }
        st.me = res; ls(tokenKey, res.token); ls(tokenKey + '_name', res.name);
        show('join', false); update();
      });
    }
    $('join').addEventListener('submit', (e) => {
      e.preventDefault(); $('err').textContent = '';
      const name = $('name').value.trim();
      if (!name) { $('err').textContent = 'Ievadi savu vārdu'; $('name').focus(); return; }
      if (!socket.connected) { $('err').textContent = 'Nav savienojuma ar serveri — pagaidi mirkli…'; return; }
      const btn = $('join').querySelector('button'); if (btn) btn.disabled = true;
      tryJoin(name);
    });
    // kamēr nav savienojuma ar serveri, spēlētājs to redz (nevis "sastingušu" ekrānu)
    let offT = 0;
    const offline = (on) => { let el = document.getElementById('pOffline'); if (!el) { el = document.createElement('div'); el.id = 'pOffline'; el.className = 'p-offline'; el.textContent = 'Savienojums pārtrūcis — atjaunojam…'; document.body.appendChild(el); } el.classList.toggle('on', on); };
    socket.on('disconnect', () => { clearTimeout(offT); offT = setTimeout(() => offline(true), 1500); });
    socket.on('connect', () => {
      clearTimeout(offT); offline(false);
      const t = ls(tokenKey), n = ls(tokenKey + '_name');
      if (t || n) tryJoin(n || '', true);
    });
    socket.on('kicked', () => { ls(tokenKey, null); ls(tokenKey + '_name', null); location.reload(); });
    socket.on('state', (s) => { st.S = s; VK.setTimer(s.timer); update(); });
    socket.on('private', (p) => { st.P = p; update(); });
    $('teamList').onclick = (e) => { const b = e.target.closest('button'); if (b) { socket.emit('player:team', b.dataset.id); st.picking = false; } };
    $('changeTeam').onclick = () => { st.picking = true; update(); };

    const myTeam = () => st.S && st.me && st.S.teams.find((t) => t.members.some((m) => m.id === st.me.id));
    function update() {
      const { S, me } = st;
      if (!S || !me) return;
      const team = myTeam();
      const inPick = st.picking || !team;
      show('pick', inPick); show('game', !inPick);
      if (inPick) {
        $('teamList').innerHTML = S.teams.map((t) => `<button data-id="${t.id}" class="${team?.id === t.id ? 'sel' : ''}" style="--tc:${t.color}"><b>${esc(t.name)}</b><span>${t.members.length} ${pl(t.members.length, 'spēlētājs', 'spēlētāji', 'spēlētāju')}</span></button>`).join('');
        return;
      }
      document.body.style.setProperty('--c', team.color);
      $('tName').textContent = team.name;
      $('who').textContent = `${me.name} · ${team.members.map((m) => m.name).filter((n) => n !== me.name).join(', ') || 'viens pats'}`;
      $('tScore').textContent = team.score;
      show('changeTeam', S.phase === 'lobby' || S.phase === 'end');
      const sorted = [...S.teams].sort((a, b) => b.score - a.score);
      const lb = sorted.map((t, i) => `<div class="r" style="color:${t.color}"><span>${i + 1}. ${esc(t.name)}</span><b>${t.score}</b></div>`).join('');
      if ($('lb').dataset.h !== lb) { $('lb').innerHTML = lb; $('lb').dataset.h = lb; }
      render(S, st.P || {}, team, me);
    }
    return { socket, st, update };
  }

  // ---------- Vadītājs: pieteikšanās un komandas ----------
  // Lapai vajag: #login (#pin, #loginErr), #app, #teams, #unassigned, #teamAdd, #autoTeams
  function host({ ns, pinKey = 'party_pin', onState }) {
    const socket = io(ns);
    const emit = (e, d) => socket.emit(e, d);
    // Izspēlēto vārdu vēsture šajā pārlūkā — lai vārdi neatkārtotos arī pēc servera restarta
    const histKey = 'hist:' + ns;
    const loadHist = () => { try { return JSON.parse(localStorage.getItem(histKey)) || []; } catch (_) { return []; } };
    const saveHist = (h) => { try { localStorage.setItem(histKey, JSON.stringify(h.slice(-8000))); } catch (_) {} };
    function mergeHist(words) {
      if (!words || !words.length) return;
      const h = loadHist(), set = new Set(h);
      let changed = false;
      for (const w of words) if (!set.has(w)) { set.add(w); h.push(w); changed = true; }
      if (changed) saveHist(h);
    }
    function auth(pin, silent) {
      socket.emit('host:auth', pin, (r) => {
        if (r.error) { sessionStorage.removeItem(pinKey); if (!silent) $('loginErr').textContent = r.error; return; }
        sessionStorage.setItem(pinKey, pin);
        $('login').classList.add('hidden'); $('app').classList.remove('hidden');
        emit('host:history', loadHist());
      });
    }
    $('login').addEventListener('submit', (e) => { e.preventDefault(); auth($('pin').value); });
    socket.on('connect', () => { const p = sessionStorage.getItem(pinKey) || sessionStorage.getItem('vk_pin') || sessionStorage.getItem('dz_pin'); auth(p || '', true); });
    $('teamAdd').onclick = () => emit('host:teamAdd');
    $('autoTeams').onclick = () => confirm('Sadalīt visus spēlētājus pa komandām nejauši?') && emit('host:autoTeams');
    $('teams').addEventListener('change', (e) => {
      const t = e.target;
      if (t.matches('input.nm')) emit('host:teamRename', { id: t.dataset.id, name: t.value });
      if (t.matches('select')) emit('host:movePlayer', { id: t.dataset.pid, teamId: t.value });
    });
    $('unassigned').addEventListener('change', (e) => { if (e.target.matches('select')) emit('host:movePlayer', { id: e.target.dataset.pid, teamId: e.target.value }); });
    $('teams').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.act === 'rm' && confirm('Dzēst komandu?')) emit('host:teamRemove', b.dataset.id);
      if (b.dataset.act === 'score') emit('host:teamScore', { id: b.dataset.id, delta: +b.dataset.d });
      if (b.dataset.act === 'kick' && confirm('Izmest spēlētāju?')) emit('host:kick', b.dataset.pid);
    });
    socket.on('fx', (f) => { if (f.type === 'timeup') VK.play('timeup'); });
    socket.on('state', (S) => {
      VK.setTimer(S.timer);
      mergeHist(S.lastUsed);
      renderHist(S);
      renderTeams(S);
      onState(S);
    });
    function renderHist(S) {
      const box = document.getElementById('histBox');
      if (!box || S.usedCount === undefined) return;
      const html = `Izspēlēti vārdi: <b>${S.usedCount}</b>${S.poolSize ? ` no ${S.poolSize} izvēlētajās paketēs` : ''} — tie neatkārtosies, kamēr nebūs izspēlēti visi. <button id="histReset" style="margin-left:8px;padding:.35em .7em;font-size:.82rem">Atiestatīt vēsturi</button>`;
      if (box.dataset.h !== html) {
        box.innerHTML = html; box.dataset.h = html;
        document.getElementById('histReset').onclick = () => { if (confirm('Aizmirst, kuri vārdi jau bijuši? Tie var atkal parādīties.')) { saveHist([]); emit('host:resetHistory'); } };
      }
    }
    function renderTeams(S) {
      const ae = document.activeElement;
      if (ae && ae.closest && ae.closest('#teams') && (ae.tagName === 'INPUT' || ae.tagName === 'SELECT')) return;
      const opts = (sel) => S.teams.map((t) => `<option value="${t.id}" ${t.id === sel ? 'selected' : ''}>${esc(t.name)}</option>`).join('') + `<option value="" ${!sel ? 'selected' : ''}>— bez komandas</option>`;
      const html = S.teams.map((t) => `
        <div class="team" style="--c:${t.color}">
          <div class="row"><input class="nm" data-id="${t.id}" value="${esc(t.name)}" style="flex:1"><button data-act="rm" data-id="${t.id}" title="Dzēst">✕</button></div>
          <div class="row"><span class="sc">${t.score}</span><button data-act="score" data-id="${t.id}" data-d="1">+1</button><button data-act="score" data-id="${t.id}" data-d="-1">−1</button></div>
          <div>${t.members.map((m) => `<span class="chip ${m.connected ? '' : 'off'}">${esc(m.name)}<select data-pid="${m.id}">${opts(t.id)}</select><button data-act="kick" data-pid="${m.id}">✕</button></span>`).join('') || '<span class="muted">Nav spēlētāju</span>'}</div>
        </div>`).join('');
      if ($('teams').dataset.h !== html) { $('teams').innerHTML = html; $('teams').dataset.h = html; }
      $('unassigned').innerHTML = S.unassigned.length ? 'Bez komandas: ' + S.unassigned.map((u) => `<span class="chip">${esc(u.name)}<select data-pid="${u.id}">${opts(null)}</select></span>`).join('') : '';
    }
    return { socket, emit };
  }

  // ---------- TV: gaidīšanas ekrāns ar komandām ----------
  function lobbyTeams(S) {
    return S.teams.map((t) => `
      <div class="tl" style="--c:${t.color}"><h3>${esc(t.name)}</h3>
        <div class="m">${t.members.map((m) => `<span>${VK.chip(m.id)}${esc(m.name)}</span>`).join('') || '<span class="empty">Vēl neviena spēlētāja…</span>'}</div></div>`).join('')
      + (S.unassigned.length ? `<div class="unassigned">Izvēlas komandu: ${S.unassigned.map((u) => esc(u.name)).join(', ')}</div>` : '');
  }
  function scoreboard(S, { activeId, extra } = {}) {
    const max = Math.max(...S.teams.map((t) => t.score));
    return S.teams.map((t) => `
      <div class="team ${t.id === activeId ? 'active' : ''} ${t.score > 0 && t.score === max ? 'lead' : ''}" data-id="${t.id}" style="--c:${t.color}">
        <div class="n">${esc(t.name)}</div><div class="sc">${extra ? extra(t) : t.score}</div></div>`).join('');
  }

  // ---------- Ilustrācijas (inline SVG, vienots stils: papīrs / zelts / sarkans uz tumša) ----------
  // Kopīgie gradienti un ēna — vienreiz dokumentā; ikonas uz tiem atsaucas ar url(#…)
  function defs() {
    if (document.getElementById('pDefs')) return;
    const d = document.createElement('div');
    d.innerHTML = `<svg id="pDefs" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true"><defs>
      <linearGradient id="pgPaper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#e2cfae"/></linearGradient>
      <linearGradient id="pgRed" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8a6c"/><stop offset="1" stop-color="#d92a14"/></linearGradient>
      <linearGradient id="pgGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1b8"/><stop offset=".45" stop-color="#ffd04d"/><stop offset="1" stop-color="#c98a0c"/></linearGradient>
      <linearGradient id="pgInk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2d55"/><stop offset="1" stop-color="#140e22"/></linearGradient>
      <linearGradient id="pgSteel" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8e8aa0"/><stop offset=".5" stop-color="#e8e4f2"/><stop offset="1" stop-color="#7d7890"/></linearGradient>
      <radialGradient id="pgShine" cx="35%" cy="28%" r="60%"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".5" stop-color="#fff" stop-opacity=".15"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <radialGradient id="pgShade" cx="50%" cy="45%" r="60%"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></radialGradient>
      <filter id="pfSh" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="2.2" stdDeviation="2" flood-color="#05020c" flood-opacity=".55"/></filter>
    </defs></svg>`;
    document.body.appendChild(d.firstChild);
  }
  const K = 'stroke="#120c1c" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"';
  const G = {
    // Ātrā kārta — hronometrs ar sarkanu 30 s sektoru
    fast: `<rect x="27" y="4" width="10" height="7" rx="2" fill="url(#pgSteel)" ${K}/><path d="M46 13l5 5" ${K} fill="none"/>
      <circle cx="32" cy="37" r="22" fill="url(#pgPaper)" ${K}/><path d="M32 37V18a19 19 0 0 1 0 38z" fill="url(#pgRed)" opacity=".9"/>
      <circle cx="32" cy="37" r="19" fill="none" stroke="#120c1c" stroke-opacity=".25" stroke-width="1" stroke-dasharray="1.5 4.4"/>
      <path d="M32 37l9-11" ${K} fill="none"/><circle cx="32" cy="37" r="3" fill="#120c1c"/><circle cx="32" cy="37" r="22" fill="url(#pgShine)"/>`,
    // Tikai žesti — seja ar aizvilktu rāvējslēdzēju
    gestures: `<circle cx="32" cy="32" r="25" fill="url(#pgGold)" ${K}/><circle cx="32" cy="32" r="25" fill="url(#pgShade)"/>
      <path d="M20 25q3-4 6 0M38 25q3-4 6 0" ${K} fill="none"/>
      <path d="M18 41h28" stroke="#120c1c" stroke-width="5" stroke-linecap="round"/><path d="M21 41h22" stroke="url(#pgSteel)" stroke-width="2.4" stroke-dasharray="2 2"/>
      <rect x="42" y="37" width="7" height="11" rx="2" fill="url(#pgSteel)" ${K}/><circle cx="32" cy="32" r="25" fill="url(#pgShine)"/>`,
    // Zīmē — zīmulis ar švīku
    draw: `<path d="M8 54c8-6 14 2 22-3s9-8 16-5" fill="none" stroke="url(#pgRed)" stroke-width="3.2" stroke-linecap="round"/>
      <g transform="rotate(45 32 30)"><rect x="25" y="2" width="14" height="10" rx="2.5" fill="url(#pgRed)" ${K}/><rect x="25" y="11" width="14" height="6" fill="url(#pgSteel)" ${K}/>
      <rect x="25" y="17" width="14" height="25" fill="url(#pgGold)" ${K}/><path d="M29.7 17v25M34.3 17v25" stroke="#120c1c" stroke-opacity=".25" stroke-width="1.2"/>
      <path d="M25 42l7 13 7-13z" fill="url(#pgPaper)" ${K}/><path d="M29.6 50.5l2.4 4.5 2.4-4.5z" fill="#120c1c"/></g>`,
    // Visi pret visiem — divas bultas aplī
    all: `<circle cx="32" cy="32" r="26" fill="url(#pgInk)" stroke="url(#pgGold)" stroke-width="2"/>
      <path d="M16 30a16 16 0 0 1 28-9" fill="none" stroke="url(#pgPaper)" stroke-width="5.5" stroke-linecap="round"/><path d="M47 13l-1 11-10-3z" fill="#fffaf0" ${K}/>
      <path d="M48 34a16 16 0 0 1-28 9" fill="none" stroke="url(#pgRed)" stroke-width="5.5" stroke-linecap="round"/><path d="M17 51l1-11 10 3z" fill="#ff6a4c" ${K}/>`,
    // Dubulti punkti — zelta monēta ar ×2
    double: `<circle cx="32" cy="33" r="25" fill="#9a6a08" ${K}/><circle cx="32" cy="31" r="25" fill="url(#pgGold)" ${K}/><circle cx="32" cy="31" r="19.5" fill="none" stroke="#8a5a00" stroke-opacity=".55" stroke-width="1.4"/>
      <text x="32" y="40" text-anchor="middle" font-family="Gloock, Georgia, serif" font-size="24" fill="#120c1c">×2</text><circle cx="32" cy="31" r="25" fill="url(#pgShine)"/>`,
    // Kronis līderim
    crown: `<path d="M8 46L5 18l15 12L32 9l12 21 15-12-3 28z" fill="url(#pgGold)" ${K}/><rect x="8" y="45" width="48" height="9" rx="2.5" fill="url(#pgGold)" ${K}/>
      <circle cx="32" cy="35" r="4.5" fill="url(#pgRed)" ${K}/><circle cx="19" cy="38" r="3" fill="#4da3ff" ${K}/><circle cx="45" cy="38" r="3" fill="#5fe08a" ${K}/>
      <circle cx="5" cy="18" r="3" fill="url(#pgGold)" ${K}/><circle cx="32" cy="9" r="3" fill="url(#pgGold)" ${K}/><circle cx="59" cy="18" r="3" fill="url(#pgGold)" ${K}/>
      <path d="M12 23l5 18" stroke="#fff" stroke-opacity=".6" stroke-width="2" stroke-linecap="round"/>`,
    // Finiša karogs
    flag: `<path d="M14 6v52" stroke="url(#pgSteel)" stroke-width="4" stroke-linecap="round"/><path d="M14 6v52" stroke="#120c1c" stroke-width="1" stroke-opacity=".4"/>
      <path d="M16 9c10-5 18 5 28 0s12 0 14 0v24c-4 0-6-4-14 0s-18-5-28 0z" fill="url(#pgPaper)" ${K}/>
      <path d="M16 9v12c5-2 9-1 14 1V10c-5-2-9-3-14-1zM30 22v12c5 2 9 1 14-1V21c-5 2-9 3-14 1zM44 9v12c5-2 9-2 14-1V9c-5 0-9-2-14 0z" fill="#120c1c"/>
      <circle cx="14" cy="6" r="3.5" fill="url(#pgGold)" ${K}/>`,
    // Alias: divi runas burbuļi
    talk: `<path d="M6 12a8 8 0 0 1 8-8h22a8 8 0 0 1 8 8v12a8 8 0 0 1-8 8H22l-9 8v-8h1a8 8 0 0 1-8-8z" fill="url(#pgPaper)" ${K}/>
      <circle cx="16" cy="18" r="2.6" fill="#120c1c"/><circle cx="25" cy="18" r="2.6" fill="#120c1c"/><circle cx="34" cy="18" r="2.6" fill="#120c1c"/>
      <path d="M58 32a8 8 0 0 0-8-8H30a8 8 0 0 0-8 8v10a8 8 0 0 0 8 8h14l9 8v-8a8 8 0 0 0 5-7z" fill="url(#pgRed)" ${K}/>
      <path d="M30 34h20M30 41h13" stroke="#fffaf0" stroke-width="3" stroke-linecap="round"/><path d="M10 9q4-3 10-3" stroke="#fff" stroke-width="2" stroke-linecap="round" fill="none"/>`,
    // Mēmais šovs: komēdijas un traģēdijas maskas
    masks: `<g transform="rotate(14 44 30)"><path d="M28 10q16-6 32 0q2 22-16 36Q26 32 28 10z" fill="url(#pgRed)" ${K}/>
      <path d="M35 21q3 3 7 0M48 21q3 3 7 0" ${K} fill="none"/><path d="M37 35q7-6 14 0" ${K} fill="none"/></g>
      <g transform="rotate(-12 22 34)"><path d="M4 16q16-7 32 0q2 23-16 37Q2 39 4 16z" fill="url(#pgPaper)" ${K}/>
      <path d="M11 27q3-4 7 0M24 27q3-4 7 0" ${K} fill="none"/><path d="M11 36q9 10 18 0z" fill="#120c1c"/><path d="M8 18q8-3 16-2" stroke="#fff" stroke-width="2" stroke-linecap="round" fill="none"/></g>`,
    // Mēmā šova kategorijas
    paw: `<ellipse cx="32" cy="42" rx="13" ry="11" fill="url(#pgPaper)" ${K}/><ellipse cx="15" cy="28" rx="5.5" ry="7" fill="url(#pgPaper)" ${K}/><ellipse cx="25" cy="17" rx="5.5" ry="7.5" fill="url(#pgPaper)" ${K}/>
      <ellipse cx="39" cy="17" rx="5.5" ry="7.5" fill="url(#pgPaper)" ${K}/><ellipse cx="49" cy="28" rx="5.5" ry="7" fill="url(#pgPaper)" ${K}/>`,
    run: `<circle cx="38" cy="10" r="6" fill="url(#pgGold)" ${K}/><path d="M34 18l-6 16 10 7-4 15M28 34l-9 12M33 21l12 7 6-6M32 22l-12 2-4 8" fill="none" stroke="#120c1c" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M34 18l-6 16 10 7-4 15M28 34l-9 12M33 21l12 7 6-6M32 22l-12 2-4 8" fill="none" stroke="url(#pgPaper)" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M4 30h8M2 38h7M6 46h6" stroke="url(#pgRed)" stroke-width="2.6" stroke-linecap="round"/>`,
    ball: `<circle cx="32" cy="32" r="25" fill="url(#pgPaper)" ${K}/><path d="M32 22l9 6.5-3.5 10.5h-11L23 28.5z" fill="#120c1c"/>
      <path d="M32 22V9M41 28.5l12-4M37.5 39l7 11M26.5 39l-7 11M23 28.5l-12-4" stroke="#120c1c" stroke-width="2"/>
      <path d="M26 8l6 1 6-1-6 5zM56 28l-3-3v8zM50 52l-5-2 3 7zM14 52l5-2-3 7zM8 28l3-3v8z" fill="#120c1c"/><circle cx="32" cy="32" r="25" fill="url(#pgShine)"/>`,
    hat: `<path d="M8 44q24 10 48 0l-5 8q-19 6-38 0z" fill="url(#pgInk)" ${K}/><path d="M16 44V22q16-8 32 0v22q-16 6-32 0z" fill="url(#pgInk)" ${K}/>
      <path d="M16 36q16 6 32 0v6q-16 6-32 0z" fill="url(#pgRed)" ${K}/><path d="M21 24v12" stroke="#fff" stroke-opacity=".35" stroke-width="2.5" stroke-linecap="round"/>`,
    film: `<path d="M8 22l44-12 3 9-44 12z" fill="url(#pgInk)" ${K}/><path d="M14 20l6 8M24 17l6 8M34 14l6 8M44 12l6 8" stroke="#fffaf0" stroke-width="3"/>
      <rect x="8" y="30" width="48" height="26" rx="3" fill="url(#pgInk)" ${K}/><path d="M8 37h48" stroke="#fffaf0" stroke-width="1.6" stroke-opacity=".5"/>
      <path d="M14 44h20M14 50h14" stroke="url(#pgPaper)" stroke-width="2.6" stroke-linecap="round"/><circle cx="47" cy="47" r="4" fill="url(#pgRed)"/>`,
    star: `<path d="M32 5l8 17 18.5 2.3-13.6 12.8 3.6 18.4L32 46.4 15.5 55.5l3.6-18.4L5.5 24.3 24 22z" fill="url(#pgGold)" ${K}/>
      <path d="M32 14l4.5 10" stroke="#fff" stroke-opacity=".75" stroke-width="2.4" stroke-linecap="round"/>`,
    quote: `<path d="M6 14a9 9 0 0 1 9-9h34a9 9 0 0 1 9 9v22a9 9 0 0 1-9 9H28l-13 12V45a9 9 0 0 1-9-9z" fill="url(#pgPaper)" ${K}/>
      <text x="32" y="44" text-anchor="middle" font-family="Gloock, Georgia, serif" font-size="40" fill="#d92a14">„”</text>`,
  };
  // Mēmā šova kategoriju ikonas pēc kategorijas nosaukuma
  const CAT = { 'Dzīvnieki': 'paw', 'Darbības': 'run', 'Sports': 'ball', 'Profesijas': 'hat', 'Filmas un tēli': 'film', 'Slaveni cilvēki': 'star', 'Izteicieni': 'quote' };
  function icon(name, cls = 'p-ico') { defs(); const g = G[name] || G[CAT[name]]; return g ? `<svg class="${cls}" viewBox="0 0 64 64" aria-hidden="true" filter="url(#pfSh)">${g}</svg>` : ''; }
  // Spēles figūriņa (bandinieks) komandas krāsā — krāsa no currentColor
  function pawn(color) {
    defs();
    return `<svg class="p-pawn" viewBox="0 0 40 52" aria-hidden="true" style="color:${color}"><ellipse cx="20" cy="49" rx="15" ry="3" fill="#000" opacity=".35"/>
      <path d="M6 46q0-6 6-8l3-12h10l3 12q6 2 6 8z" fill="currentColor" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M12 26h16" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><circle cx="20" cy="15" r="10" fill="currentColor" stroke="#fff" stroke-width="2.2"/>
      <path d="M6 46q0-6 6-8l3-12h10l3 12q6 2 6 8z" fill="url(#pgShade)"/><circle cx="20" cy="15" r="10" fill="url(#pgShine)"/><path d="M11 43q1-3 4-4" stroke="#fff" stroke-opacity=".6" stroke-width="2" stroke-linecap="round" fill="none"/></svg>`;
  }
  // TV: pielāgo <main> augšu, lai palīdzības/turnīra josla augšējā kreisajā stūrī nepārklātu saturu
  function tvFit() {
    const main = document.querySelector('main'); if (!main) return;
    let need = 0;
    for (const el of document.querySelectorAll('.vk-help.on, .vk-tour.on')) {
      const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
      const tr = cs.transform && cs.transform !== 'none' ? new DOMMatrix(cs.transform).m42 : 0; // animācijas nobīdi neskaitām
      need = Math.max(need, r.bottom - tr);
    }
    const cur = parseFloat(main.style.marginTop) || 0;
    const top = main.getBoundingClientRect().top - cur;
    const m = Math.max(0, Math.ceil(need + innerHeight * 0.012 - top));
    if (Math.abs(m - cur) > 1) { main.style.marginTop = m + 'px'; dispatchEvent(new Event('p:fit')); }
  }
  if (document.body && document.body.classList.contains('tv')) {
    addEventListener('resize', tvFit);
    const mo = new MutationObserver(() => requestAnimationFrame(tvFit));
    const watch = () => document.querySelectorAll('.vk-help, .vk-tour').forEach((el) => { if (!el._pw) { el._pw = 1; mo.observe(el, { attributes: true, childList: true, subtree: true, characterData: true }); } });
    new MutationObserver(watch).observe(document.body, { childList: true });
    setInterval(tvFit, 1000);
  }

  // TV lobijs: ja komandu saraksts neietilpst ekrānā, to pakāpeniski samazina (nevis nogriež)
  function fitLobby(el) {
    const main = document.querySelector('main'); if (!el || !main) return;
    let z = 1; el.style.setProperty('--lz', z);
    const over = () => { const box = el.closest('.l-main') || el; return box.getBoundingClientRect().bottom - main.getBoundingClientRect().bottom; };
    while (over() > 0 && z > 0.5) { z -= 0.06; el.style.setProperty('--lz', z.toFixed(2)); }
    // komandu kartītes var būt arī vairāk kolonnās
    if (over() > 0) el.style.gridTemplateColumns = 'repeat(auto-fit, minmax(14vw, 1fr))';
  }
  // TV: skata maiņa ar kinematogrāfisku ieeju (tikai transform/opacity; elementi redzami ≤ 0,7 s)
  function enter(el) { if (!el) return; el.classList.remove('p-enter'); void el.offsetWidth; el.classList.add('p-enter'); }
  // Skaitļa "uzlēciens", kad tas mainās
  function bump(el, v) { if (!el) return; const s = String(v); if (el.textContent !== s) { el.textContent = s; el.classList.remove('p-bump'); void el.offsetWidth; el.classList.add('p-bump'); } }

  return { phone, host, lobbyTeams, scoreboard, icon, pawn, tvFit, enter, bump, pl, fitLobby };
})();
