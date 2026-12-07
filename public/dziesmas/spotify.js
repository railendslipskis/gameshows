// Spotify savienojums: pieslēgšanās (PKCE — bez slepenām atslēgām), atskaņošana un meklēšana.
// Pieslēgšanās dati glabājas tikai šī pārlūka localStorage.
window.SP = (() => {
  const API = 'https://api.spotify.com/v1';
  const SCOPES = 'streaming user-read-email user-read-private user-read-playback-state user-modify-playback-state playlist-read-private playlist-read-collaborative';
  const redirectUri = () => location.origin + '/dziesmas/callback.html';
  let clientId = '';
  let player = null, sdkDeviceId = null, deviceId = null, sdkError = '';

  const ls = {
    get: (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (_) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} },
    del: (k) => { try { localStorage.removeItem(k); } catch (_) {} },
  };

  // ---------- Pieslēgšanās ----------
  const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  async function login(returnTo = location.pathname) {
    if (!clientId) throw new Error('Nav ievadīts Spotify Client ID (redaktorā → Iestatījumi)');
    const verifier = b64url(crypto.getRandomValues(new Uint8Array(64)));
    const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
    ls.set('sp_pkce', { verifier, returnTo, clientId });
    const q = new URLSearchParams({ client_id: clientId, response_type: 'code', redirect_uri: redirectUri(), code_challenge_method: 'S256', code_challenge: challenge, scope: SCOPES });
    location.href = 'https://accounts.spotify.com/authorize?' + q;
  }
  // Izsauc callback.html
  async function finishLogin(code) {
    const p = ls.get('sp_pkce');
    if (!p) throw new Error('Pieslēgšanās sesija nav atrasta — mēģini vēlreiz');
    const r = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: p.clientId, grant_type: 'authorization_code', code, redirect_uri: redirectUri(), code_verifier: p.verifier }),
    });
    const t = await r.json();
    if (!r.ok) throw new Error(t.error_description || t.error || 'Neizdevās pieslēgties');
    ls.set('sp_tokens', { access: t.access_token, refresh: t.refresh_token, expires: Date.now() + t.expires_in * 1000 - 60000, clientId: p.clientId });
    ls.del('sp_pkce');
    return p.returnTo;
  }
  async function token() {
    const t = ls.get('sp_tokens');
    if (!t) return null;
    if (Date.now() < t.expires) return t.access;
    const r = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: t.clientId, grant_type: 'refresh_token', refresh_token: t.refresh }),
    });
    const n = await r.json();
    if (!r.ok) { ls.del('sp_tokens'); return null; }
    ls.set('sp_tokens', { ...t, access: n.access_token, refresh: n.refresh_token || t.refresh, expires: Date.now() + n.expires_in * 1000 - 60000 });
    return n.access_token;
  }
  const loggedIn = () => !!ls.get('sp_tokens');
  function logout() { ls.del('sp_tokens'); if (player) player.disconnect(); player = null; sdkDeviceId = deviceId = null; }

  async function api(path, opts = {}) {
    const tk = await token();
    if (!tk) throw new Error('Nav pieslēgts Spotify');
    let r;
    for (let i = 0; ; i++) {
      r = await fetch(path.startsWith('http') ? path : API + path, {
        ...opts, headers: { Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json', ...(opts.headers || {}) },
      });
      // Spotify: "par daudz pieprasījumu" — pagaidām norādīto laiku un mēģinām vēlreiz
      if (r.status !== 429 || i >= 3) break;
      const wait = Math.min(Number(r.headers.get('Retry-After')) || 2, 15);
      await new Promise((res) => setTimeout(res, wait * 1000 + 200));
    }
    if (r.status === 429) { const e = new Error('Spotify īslaicīgi ierobežo pieprasījumus — pagaidi minūti un mēģini vēlreiz'); e.status = 429; throw e; }
    if (r.status === 204) return null;
    const text = await r.text();
    const data = text ? JSON.parse(text) : null;
    if (!r.ok) {
      const msg = data?.error?.message || r.statusText;
      const e = new Error(r.status === 403 && /premium/i.test(msg) ? 'Vajag Spotify Premium kontu' : `Spotify: ${msg} (${r.status})`);
      e.status = r.status;
      throw e;
    }
    return data;
  }

  // ---------- Atskaņotājs pārlūkā (Web Playback SDK) ----------
  function loadSdk() {
    if (window.Spotify) return Promise.resolve();
    return new Promise((res, rej) => {
      window.onSpotifyWebPlaybackSDKReady = res;
      const s = document.createElement('script');
      s.src = 'https://sdk.scdn.co/spotify-player.js';
      s.onerror = () => rej(new Error('Neizdevās ielādēt Spotify atskaņotāju'));
      document.head.appendChild(s);
    });
  }
  async function initPlayer(name) {
    if (player && sdkDeviceId) return sdkDeviceId;
    await loadSdk();
    return new Promise((res, rej) => {
      player = new Spotify.Player({ name, volume: 0.9, getOAuthToken: (cb) => token().then(cb) });
      const fail = (m) => (e) => { sdkError = m + (e?.message ? ': ' + e.message : ''); rej(new Error(sdkError)); };
      player.addListener('ready', ({ device_id }) => {
        const wasSdk = !deviceId || deviceId === sdkDeviceId;
        sdkDeviceId = device_id; if (wasSdk) deviceId = device_id; sdkError = ''; activated = false; res(device_id);
      });
      player.addListener('not_ready', () => { sdkDeviceId = null; });
      player.addListener('initialization_error', fail('Šis pārlūks neatbalsta Spotify atskaņošanu — izvēlies citu ierīci'));
      player.addListener('authentication_error', fail('Spotify pieslēgšanās kļūda — pieslēdzies vēlreiz'));
      player.addListener('account_error', fail('Vajag Spotify Premium kontu'));
      player.connect();
      setTimeout(() => rej(new Error(sdkError || 'Spotify atskaņotājs neatbild')), 15000);
    });
  }
  const activate = () => { try { player && player.activateElement(); } catch (_) {} };

  async function devices() { return (await api('/me/player/devices'))?.devices || []; }
  const setDevice = (id) => { deviceId = id; activated = false; };
  const usingSdk = () => deviceId && deviceId === sdkDeviceId;

  async function play(uri, positionMs = 0) {
    if (!deviceId) throw new Error('Nav izvēlēta Spotify ierīce');
    await api('/me/player/play?device_id=' + encodeURIComponent(deviceId), { method: 'PUT', body: JSON.stringify({ uris: [uri], position_ms: Math.round(positionMs) }) });
  }
  async function pause() {
    if (usingSdk() && player) return player.pause();
    try { await api('/me/player/pause?device_id=' + encodeURIComponent(deviceId), { method: 'PUT' }); } catch (e) { if (e.status !== 403) throw e; }
  }
  async function resume() {
    if (usingSdk() && player) return player.resume();
    await api('/me/player/play?device_id=' + encodeURIComponent(deviceId), { method: 'PUT' });
  }
  // Gaida, līdz dziesma tiešām sāk skanēt (lai fragmenta laiks skaitās no īstā sākuma)
  // Pārslēdz atskaņošanu uz izvēlēto ierīci (Spotify bieži ignorē pirmo "play", ja ierīce nav aktīva)
  let activated = false;
  async function transfer() {
    if (!deviceId) return;
    try { await api('/me/player', { method: 'PUT', body: JSON.stringify({ device_ids: [deviceId], play: false }) }); activated = true; } catch (_) {}
    await sleep(400);
  }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function sdkState() { try { return usingSdk() && player ? await player.getCurrentState() : null; } catch (_) { return null; } }

  // Droša atskaņošana: pārslēdz ierīci, mēģina līdz 3 reizēm un pārbauda, vai tiešām skan.
  // Ja tā pati dziesma jau ielādēta šajā pārlūkā — tikai pārtin un turpina (ātrāk un drošāk).
  async function playReliable(uri, positionMs = 0) {
    if (!deviceId) throw new Error('Nav izvēlēta Spotify ierīce');
    if (!activated) await transfer();
    let lastErr = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const st = await sdkState();
        if (st && st.track_window?.current_track?.uri === uri) {
          await player.seek(Math.round(positionMs));
          await player.resume();
        } else {
          await play(uri, positionMs);
        }
        if (await waitPlaying(uri, attempt === 0 ? 4000 : 5000)) return true;
        lastErr = new Error('Spotify neatskaņoja dziesmu');
      } catch (e) {
        lastErr = e;
        if (e.status && ![404, 429, 500, 502, 503].includes(e.status)) throw e;
        if (e.status === 429) await sleep(1500);
      }
      activated = false;
      await transfer();
    }
    throw lastErr || new Error('Spotify neatskaņoja dziesmu');
  }
  // Iepriekš klusi ielādē dziesmu (tikai pārlūka atskaņotājā), lai pirmais fragments sāktos uzreiz
  async function prewarm(uri, positionMs = 0) {
    if (!usingSdk() || !player) return;
    try {
      await player.setVolume(0);
      try { await playReliable(uri, positionMs); } catch (_) { /* pat ja neizdevās — zemāk noteikti apturam */ }
    } finally {
      // VIENMĒR apturam, pirms atjaunojam skaļumu: Spotify mēdz sākt skanēt novēloti,
      // un tad nākamā dziesma skanētu uzreiz un pilnā garumā
      for (let i = 0; i < 4; i++) {
        await player.pause().catch(() => {});
        await sleep(200);
        const st = await sdkState();
        if (!st || st.paused) break;
      }
      await player.seek(Math.round(positionMs)).catch(() => {});
      await player.setVolume(0.9).catch(() => {});
    }
  }
  // Vai pārlūka atskaņotājs šobrīd skan (citām ierīcēm — null, lai nepārsniegtu API limitu)
  async function playingNow() { const st = await sdkState(); return st ? !st.paused : null; }

  async function waitPlaying(uri, maxMs = 6000) {
    const t0 = Date.now();
    while (Date.now() - t0 < maxMs) {
      if (usingSdk() && player) {
        const st = await player.getCurrentState();
        if (st && !st.paused && st.track_window?.current_track?.uri === uri) return true;
      } else {
        try { const st = await api('/me/player'); if (st?.is_playing && st.item?.uri === uri) return true; } catch (_) {}
        await new Promise((r) => setTimeout(r, 700)); // retāk, lai nepārsniegtu Spotify limitu
      }
      await new Promise((r) => setTimeout(r, 80));
    }
    return false;
  }

  // ---------- Meklēšana ----------
  const trackInfo = (t) => t && t.uri && {
    uri: t.uri, title: t.name, artist: (t.artists || []).map((a) => a.name).join(', '),
    year: Number(String(t.album?.release_date || '').slice(0, 4)) || null,
    cover: (t.album?.images || []).slice(-2)[0]?.url || t.album?.images?.[0]?.url || '',
    coverBig: t.album?.images?.[0]?.url || '', url: t.external_urls?.spotify || '',
  };
  async function search(q, limit = 10) {
    const d = await api(`/search?type=track&limit=${limit}&q=${encodeURIComponent(q)}`);
    return (d?.tracks?.items || []).map(trackInfo).filter(Boolean);
  }
  // Atrod konkrētu dziesmu pēc nosaukuma un izpildītāja
  async function resolve(title, artist) {
    const clean = (s) => String(s).replace(/[()[\]"]/g, ' ').trim();
    let r = await search(`track:${clean(title)} artist:${clean(artist).split(/,|&/)[0]}`, 5);
    if (!r.length) r = await search(`${clean(title)} ${clean(artist)}`, 5);
    return r[0] || null;
  }
  const playlistId = (s) => (String(s).match(/playlist[/:]([A-Za-z0-9]+)/) || [null, /^[A-Za-z0-9]{10,}$/.test(s) ? s : null])[1];
  async function publicPlaylist(id, onProgress, status) {
    let d = null;
    try { const r = await fetch('/api/spotify-playlist/' + encodeURIComponent(id)); d = await r.json(); } catch (_) {}
    if (d && Array.isArray(d.tracks) && d.tracks.length) {
      if (onProgress) onProgress(d.tracks.length, d.tracks.length);
      d.tracks.viaPublic = true; // publiskā lapa rāda tikai ~100 pirmās dziesmas
      return d.tracks;
    }
    throw new Error(status === 404
      ? 'Plašsaraksts nav atrasts vai nav publisks.'
      : 'Spotify neļauj nolasīt svešus plašsarakstus. Risinājums: Spotify lietotnē atver plašsarakstu → „…” → „Pievienot citam plašsarakstam” → „Jauns plašsaraksts” (tā tas kļūst par TAVU), un importē jaunā plašsaraksta saiti.');
  }
  async function playlist(idOrUrl, onProgress) {
    const id = playlistId(idOrUrl);
    if (!id) throw new Error('Neatpazīstama plašsaraksta saite');
    const out = [];
    let url = `/playlists/${id}/items?limit=50`;
    let triedOld = false;
    while (url) {
      let d;
      try { d = await api(url); } catch (e) {
        if (!triedOld && (e.status === 404 || e.status === 400)) { triedOld = true; url = `/playlists/${id}/tracks?limit=50`; continue; }
        // Kopš 2026. gada Spotify izstrādes režīma lietotnēm dziesmas atdod tikai TAVIEM plašsarakstiem (citiem — 403).
        // Tad mēģinām caur serveri nolasīt publisko plašsaraksta "embed" lapu.
        if (e.status === 403 || e.status === 404) return publicPlaylist(id, onProgress, e.status);
        throw e;
      }
      for (const it of d.items || []) { const t = trackInfo(it.track || it.item); if (t) out.push(t); }
      if (onProgress) onProgress(out.length, d.total);
      url = d.next;
    }
    return out;
  }

  return {
    setClientId: (id) => { clientId = id || ''; }, clientId: () => clientId, redirectUri,
    login, finishLogin, logout, loggedIn, token, api,
    initPlayer, activate, devices, setDevice, device: () => deviceId, sdkDevice: () => sdkDeviceId, usingSdk, sdkError: () => sdkError,
    play, pause, resume, waitPlaying, playReliable, prewarm, playingNow, transfer, search, resolve, playlist, playlistId,
  };
})();
