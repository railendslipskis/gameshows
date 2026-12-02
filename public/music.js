// Fona mūzika — oriģinālas melodijas, kas tiek ģenerētas pārlūkā ar WebAudio (bez failiem, bez autortiesībām).
// Ja redaktorā katram brīdim ir ielikts savs mp3, tiek atskaņots tas.
window.Music = (() => {
  let ctx = null, master = null, bus = null, noiseBuf = null;
  let mood = null, moodName = null, step = 0, nextTime = 0, timerId = null;
  let fileAudio = null, fileUrl = null;
  let on = true, volume = 0.5, duck = 1;
  const MAX = 0.22; // maksimālais skaļums — mūzikai jāskan klusām fonā

  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const triad = ([root, q]) => [root, root + (q === 'm' ? 3 : 4), root + 7];

  // ---------- Instrumenti ----------
  function env(t, a, d, vol) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    g.connect(bus);
    return g;
  }
  function osc(type, freq, t, dur, g) {
    const o = ctx.createOscillator();
    o.type = type; o.frequency.value = freq;
    o.connect(g); o.start(t); o.stop(t + dur + 0.05);
    return o;
  }
  const pluck = (m, t, vol = 0.3, dur = 0.35, type = 'triangle') => osc(type, mtof(m), t, dur, env(t, 0.005, dur, vol));
  const bell = (m, t, vol = 0.25, dur = 1.2) => { const g = env(t, 0.005, dur, vol); osc('sine', mtof(m), t, dur, g); osc('sine', mtof(m) * 2.01, t, dur * 0.5, env(t, 0.005, dur * 0.5, vol * 0.25)); };
  const bass = (m, t, dur = 0.3, vol = 0.45) => { osc('sine', mtof(m), t, dur, env(t, 0.01, dur, vol)); osc('triangle', mtof(m), t, dur, env(t, 0.01, dur * 0.6, vol * 0.3)); };
  function pad(notes, t, dur, vol = 0.07) {
    for (const m of notes) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + dur * 0.3);
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
      f.connect(bus); g.connect(f);
      osc('sawtooth', mtof(m) * 0.998, t, dur, g);
      osc('triangle', mtof(m) * 1.003, t, dur, g);
    }
  }
  function noise(t, vol, dur, hp) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
    s.connect(f); f.connect(env(t, 0.002, dur, vol));
    s.start(t); s.stop(t + dur + 0.05);
  }
  const hat = (t, vol = 0.12) => noise(t, vol, 0.05, 7000);
  const shaker = (t, vol = 0.07) => noise(t, vol, 0.09, 5000);
  function kick(t, vol = 0.5) {
    const g = env(t, 0.002, 0.3, vol);
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.25);
    o.connect(g); o.start(t); o.stop(t + 0.35);
  }
  const tick = (t, hi, vol = 0.09) => osc('square', hi ? 2200 : 1600, t, 0.02, env(t, 0.001, 0.02, vol));

  // ---------- Melodijas (8 soļi taktī) ----------
  const MOODS = {
    // Pievienošanās: jautra, ballītes noskaņa
    lobby: {
      bpm: 112,
      chords: [[60, 'M'], [55, 'M'], [57, 'm'], [53, 'M']],
      mel: [[12, null, 7, null, 9, 7, 4, null], [11, null, 7, null, 2, 4, 7, null], [12, null, 9, 7, 4, null, 0, null], [5, 7, 9, null, 12, null, 9, 7]],
      play(s, ch, t, spb, bar) {
        const n = triad(ch);
        if (s === 0) pad(n, t, spb * 8, 0.05);
        if ([0, 3, 4, 6].includes(s)) bass(ch[0] - 24, t, spb * 0.9);
        if (s === 0 || s === 4) kick(t, 0.35);
        if (s % 2 === 1) hat(t);
        if (s === 2 || s === 6) shaker(t, 0.1);
        const d = this.mel[bar % 4][s];
        if (d != null && bar % 8 >= 4) pluck(60 + d, t, 0.18, spb * 1.5, 'square');
        pluck(n[[0, 1, 2, 1, 0, 2, 1, 2][s]] + 12, t, 0.12, spb * 0.9);
      },
    },
    // Laukums: viegls, mierīgs grūvs
    board: {
      bpm: 96,
      chords: [[53, 'M'], [50, 'm'], [58, 'M'], [60, 'M']],
      mel: [[0, null, 4, 7, null, 9, 7, null], [9, null, 7, 4, null, 2, null, null], [0, 2, 4, null, 7, null, 4, 2], [4, null, null, 2, 0, null, null, null]],
      play(s, ch, t, spb, bar) {
        const n = triad(ch);
        if (s === 0) pad(n, t, spb * 8, 0.04);
        if (s === 0 || s === 5) bass(ch[0] - 24, t, spb * 1.6, 0.4);
        if (s === 2 || s === 6) hat(t, 0.08);
        if (s === 4) shaker(t, 0.09);
        const d = this.mel[bar % 4][s];
        if (d != null) pluck(ch[0] + 12 + d, t, 0.14, spb * 2, 'sine');
      },
    },
    // Jautājums: saspringts "domāšanas" pulkstenis
    question: {
      bpm: 120,
      chords: [[57, 'm'], [53, 'M'], [50, 'm'], [52, 'M']],
      play(s, ch, t, spb, bar) {
        tick(t, s % 2 === 0);
        if (s === 0) { pad(triad(ch).map((m) => m - 12), t, spb * 8, 0.05); bass(ch[0] - 24, t, spb * 3, 0.35); }
        if (s === 4) bass(ch[0] - 24, t, spb * 2, 0.25);
        if (s === 0 && bar % 2 === 0) bell(ch[0] + 12, t, 0.08, 1.5);
        if (s === 6 && bar % 4 === 3) bell(ch[0] + 11, t, 0.06, 0.8);
      },
    },
    // Fināls: lēns, dramatisks
    final: {
      bpm: 76,
      chords: [[50, 'm'], [46, 'M'], [55, 'm'], [57, 'M']],
      play(s, ch, t, spb) {
        const n = triad(ch);
        if (s === 0) { pad(n, t, spb * 8, 0.07); bass(ch[0] - 24, t, spb * 6, 0.45); kick(t, 0.45); }
        if (s === 4) kick(t, 0.25);
        pluck(n[[0, 1, 2, 1, 2, 1, 0, 1][s]] + 12, t, 0.08, spb * 1.2, 'sine');
        if (s === 7) tick(t, true, 0.05);
      },
    },
    // Apbalvošana: svinīga, priecīga
    end: {
      bpm: 128,
      chords: [[60, 'M'], [53, 'M'], [55, 'M'], [60, 'M']],
      mel: [[12, null, 12, 14, 16, null, 12, null], [17, null, 16, 14, 12, null, 9, null], [14, null, 14, 16, 17, null, 19, null], [24, null, 19, null, 16, null, 12, null]],
      play(s, ch, t, spb, bar) {
        const n = triad(ch);
        if (s === 0) pad(n, t, spb * 8, 0.05);
        if (s % 2 === 0) bass(ch[0] - 24 + (s === 4 ? 7 : 0), t, spb * 0.9);
        if (s === 0 || s === 4) kick(t, 0.4);
        if (s === 2 || s === 6) noise(t, 0.08, 0.15, 3000);
        hat(t, 0.06);
        const d = this.mel[bar % 4][s];
        if (d != null) bell(60 + d, t, 0.12, 0.6);
      },
    },
  };

  // ---------- Atskaņošana ----------
  function ensure() {
    ctx = VK.audioCtx();
    if (!ctx || master) return !!ctx;
    master = ctx.createGain(); master.gain.value = 0;
    master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }
  function level() { return on ? volume * duck : 0; }
  function applyLevel() {
    if (master) master.gain.setTargetAtTime(level() * MAX, ctx.currentTime, 0.4);
    if (fileAudio) fileAudio.volume = Math.min(1, level() * 0.6);
  }

  function schedule() {
    if (!mood || !ctx) return;
    const spb = 60 / mood.bpm / 2;
    while (nextTime < ctx.currentTime + 0.2) {
      const bar = Math.floor(step / 8);
      try { mood.play(step % 8, mood.chords[bar % mood.chords.length], nextTime, spb, bar); } catch (_) {}
      nextTime += spb; step++;
    }
  }

  function stopSynth() {
    if (bus) {
      const old = bus;
      old.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.4);
      setTimeout(() => old.disconnect(), 2500);
      bus = null;
    }
    mood = null;
  }
  function stopFile() {
    if (!fileAudio) return;
    const a = fileAudio; fileAudio = null; fileUrl = null;
    let v = a.volume;
    const iv = setInterval(() => { v -= 0.05; if (v <= 0) { a.pause(); clearInterval(iv); } else a.volume = v; }, 60);
  }

  // name — 'lobby' | 'board' | 'question' | 'final' | 'end'; url — savs fails (nav obligāts)
  function setMood(name, url) {
    if (!ensure()) return;
    if (name === moodName && (url || null) === fileUrl) return;
    moodName = name;
    stopSynth(); stopFile();
    if (!name) return;
    if (url) {
      fileUrl = url;
      fileAudio = new Audio(url);
      fileAudio.loop = true; fileAudio.volume = 0;
      fileAudio.play().catch(() => {});
      applyLevel();
      return;
    }
    mood = MOODS[name];
    bus = ctx.createGain(); bus.gain.value = 0.0001; bus.connect(master);
    bus.gain.setTargetAtTime(1, ctx.currentTime, 0.5);
    step = 0; nextTime = ctx.currentTime + 0.1;
    if (!timerId) timerId = setInterval(schedule, 50);
  }

  function settings(o) {
    if (o.on !== undefined) on = o.on;
    if (o.volume !== undefined) volume = o.volume;
    if (o.duck !== undefined) duck = o.duck;
    if (ensure()) applyLevel();
  }

  // Pēc skaņas atbloķēšanas (klikšķis) jāatsāk
  function resume() { const n = moodName, u = fileUrl; moodName = null; fileUrl = null; setMood(n, u); applyLevel(); }

  return { setMood, settings, resume, moods: Object.keys(MOODS) };
})();
