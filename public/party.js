// Kopīgais klienta kods komandu spēlēm (Alias, Mēmais šovs)
window.Party = (() => {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => VK.esc(s);

  // ---------- Telefons: pievienošanās, komandas izvēle, rezultāti ----------
  // Lapai vajag elementus: #join (forma ar #name, #err), #pick ar #teamList, #game ar #tName, #who, #tScore, #lb, #changeTeam
  function phone({ ns, tokenKey, render }) {
    const socket = io(ns);
    const st = { me: null, S: null, P: null, picking: false };
    ['click', 'touchstart'].forEach((ev) => document.addEventListener(ev, () => VK.unlockAudio(), { passive: true }));
    const show = (id, on) => $(id).classList.toggle('hidden', !on);

    function tryJoin(name) {
      let token = null; try { token = localStorage.getItem(tokenKey); } catch (_) {}
      socket.emit('player:join', { name, token }, (res) => {
        if (res.error) { if (name) $('err').textContent = res.error; try { localStorage.removeItem(tokenKey); } catch (_) {} show('join', true); return; }
        st.me = res; try { localStorage.setItem(tokenKey, res.token); } catch (_) {}
        show('join', false); update();
      });
    }
    $('join').addEventListener('submit', (e) => { e.preventDefault(); $('err').textContent = ''; tryJoin($('name').value); });
    socket.on('connect', () => { let t; try { t = localStorage.getItem(tokenKey); } catch (_) {} if (t) tryJoin(''); });
    socket.on('kicked', () => { try { localStorage.removeItem(tokenKey); } catch (_) {} location.reload(); });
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
        $('teamList').innerHTML = S.teams.map((t) => `<button data-id="${t.id}" class="${team?.id === t.id ? 'sel' : ''}" style="--tc:${t.color}"><b>${esc(t.name)}</b><span>${t.members.length} ${t.members.length === 1 ? 'spēlētājs' : 'spēlētāji'}</span></button>`).join('');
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
        <div class="m">${t.members.map((m) => `<span>${VK.chip(m.id)}${esc(m.name)}</span>`).join('') || '<span class="empty">Vēl neviena…</span>'}</div></div>`).join('')
      + (S.unassigned.length ? `<div class="unassigned">Izvēlas komandu: ${S.unassigned.map((u) => esc(u.name)).join(', ')}</div>` : '');
  }
  function scoreboard(S, { activeId, extra } = {}) {
    const max = Math.max(...S.teams.map((t) => t.score));
    return S.teams.map((t) => `
      <div class="team ${t.id === activeId ? 'active' : ''} ${t.score > 0 && t.score === max ? 'lead' : ''}" data-id="${t.id}" style="--c:${t.color}">
        <div class="n">${esc(t.name)}</div><div class="sc">${extra ? extra(t) : t.score}</div></div>`).join('');
  }

  return { phone, host, lobbyTeams, scoreboard };
})();
