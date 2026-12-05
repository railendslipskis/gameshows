// Fona mūzika — ģeneratīvs komponists, kas katru reizi sacer jaunas, oriģinālas dziesmas (WebAudio, bez failiem).
// Katram spēles brīdim ir savs stils, bet tonalitāte, temps, akordi, melodija, instrumenti un ritms katrai dziesmai ir citi.
// Ja redaktorā ir ielikti savi mp3, tie tiek atskaņoti pēc kārtas.
window.Music = (() => {
  let ctx = null, master = null, bus = null, noiseBuf = null;
  let song = null, moodName = null, bar = 0, stepInBar = 0, nextTime = 0, timerId = null, songCount = 0;
  let files = null, filesKey = null, fileIdx = 0, fileAudio = null;
  let on = true, volume = 0.5, duck = 1;
  const MAX = 0.22; // mūzikai jāskan klusām fonā
  const STEPS = 16; // sešpadsmitdaļas taktī

  // ---------- Palīgi ----------
  function rng(seed) { // mulberry32
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const pick = (r, a) => a[Math.floor(r() * a.length)];
  const between = (r, a, b) => a + r() * (b - a);
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const pat = (p) => (p ? [...p].map((c) => c !== '.') : null);

  const SCALES = {
    major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10],
    dorian: [0, 2, 3, 5, 7, 9, 10], mixolydian: [0, 2, 4, 5, 7, 9, 10],
  };
  const MAJOR_PROGS = [[0, 4, 5, 3], [0, 5, 3, 4], [5, 3, 0, 4], [0, 3, 5, 4], [0, 2, 3, 4], [3, 4, 2, 5], [0, 4, 3, 4], [1, 4, 0, 5], [0, 3, 0, 4], [3, 0, 4, 5], [0, 5, 1, 4]];
  const MINOR_PROGS = [[0, 5, 2, 6], [0, 3, 6, 2], [0, 6, 5, '4M'], [0, 3, 4, 0], [0, 5, 3, '4M'], [5, 6, 0, 0], [0, 2, 3, 5], [0, 6, 3, '4M'], [0, 3, 5, 6]];

  function degNote(song, deg) {
    const sc = SCALES[song.scale];
    const o = Math.floor(deg / 7), i = ((deg % 7) + 7) % 7;
    return song.key + sc[i] + 12 * o;
  }
  function chordOf(song, c) {
    const d = typeof c === 'string' ? parseInt(c, 10) : c;
    const n = [degNote(song, d), degNote(song, d + 2), degNote(song, d + 4)];
    if (typeof c === 'string' && c.endsWith('M')) n[1] = n[0] + 4; // harmoniskais minors (mažora V)
    return { deg: d, notes: n };
  }

  // ---------- Instrumenti ----------
  function out(t, a, d, vol, sustain) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(vol, 0.0002), t + a);
    if (sustain) g.gain.setTargetAtTime(vol * 0.6, t + a, d * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    g.connect(bus);
    return g;
  }
  function osc(type, freq, t, dur, dest, detune = 0) {
    const o = ctx.createOscillator();
    o.type = type; o.frequency.value = freq; o.detune.value = detune;
    o.connect(dest); o.start(t); o.stop(t + dur + 0.1);
    return o;
  }
  function lp(freq, dest, q = 0.7) {
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq; f.Q.value = q; f.connect(dest); return f;
  }
  const INST = {
    pluck: (m, t, d, v) => osc('triangle', mtof(m), t, d, out(t, 0.005, Math.max(d, 0.25), v)),
    square: (m, t, d, v) => osc('square', mtof(m), t, d, lp(2600, out(t, 0.01, d, v * 0.55, true))),
    bell: (m, t, d, v) => { osc('sine', mtof(m), t, 1.2, out(t, 0.004, 1.2, v)); osc('sine', mtof(m) * 3.01, t, 0.4, out(t, 0.004, 0.4, v * 0.15)); },
    marimba: (m, t, d, v) => { osc('sine', mtof(m), t, 0.5, out(t, 0.003, 0.5, v)); osc('sine', mtof(m) * 4, t, 0.08, out(t, 0.002, 0.08, v * 0.3)); },
    epiano: (m, t, d, v) => {
      const g = out(t, 0.005, Math.max(d, 0.6), v);
      const car = osc('sine', mtof(m), t, Math.max(d, 0.6), g);
      const mod = ctx.createOscillator(), mg = ctx.createGain();
      mod.frequency.value = mtof(m); mg.gain.setValueAtTime(mtof(m) * 1.2, t); mg.gain.exponentialRampToValueAtTime(1, t + 0.5);
      mod.connect(mg); mg.connect(car.frequency); mod.start(t); mod.stop(t + Math.max(d, 0.6) + 0.1);
    },
    pizz: (m, t, d, v) => osc('triangle', mtof(m), t, 0.2, lp(1500, out(t, 0.003, 0.18, v * 1.2))),
    brass: (m, t, d, v) => {
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 2;
      f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(2400, t + 0.06); f.frequency.setTargetAtTime(1200, t + 0.08, 0.2);
      f.connect(out(t, 0.03, Math.max(d, 0.2), v * 0.5, true));
      osc('sawtooth', mtof(m), t, d, f); osc('sawtooth', mtof(m), t, d, f, 8);
    },
    organ: (m, t, d, v) => { const g = out(t, 0.03, d, v * 0.5, true); osc('sine', mtof(m), t, d, g); osc('sine', mtof(m) * 2, t, d, g); osc('sine', mtof(m) * 3, t, d, out(t, 0.03, d, v * 0.12, true)); },
    softlead: (m, t, d, v) => {
      const o = osc('sawtooth', mtof(m), t, d, lp(1800, out(t, 0.04, Math.max(d, 0.3), v * 0.45, true)));
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 5.5; lg.gain.value = 6;
      lfo.connect(lg); lg.connect(o.detune); lfo.start(t + 0.15); lfo.stop(t + d + 0.1);
    },
  };
  const BASS = {
    sub: (m, t, d, v) => { osc('sine', mtof(m), t, d, out(t, 0.01, d, v)); osc('triangle', mtof(m), t, d, out(t, 0.01, d * 0.6, v * 0.25)); },
    pluck: (m, t, d, v) => osc('sawtooth', mtof(m), t, d, lp(700, out(t, 0.005, Math.min(d, 0.35), v * 0.7))),
    synth: (m, t, d, v) => osc('square', mtof(m), t, d, lp(500, out(t, 0.01, d, v * 0.5, true), 3)),
  };
  function pad(notes, t, dur, vol, bright) {
    for (const m of notes) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + Math.min(0.6, dur * 0.3));
      g.gain.setValueAtTime(vol, t + dur * 0.8);
      g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.2);
      g.connect(lp(bright ? 2200 : 1200, bus));
      osc('sawtooth', mtof(m), t, dur + 0.2, g, -6);
      osc('triangle', mtof(m), t, dur + 0.2, g, 5);
    }
  }
  function noise(t, vol, dur, type, freq, q = 0.7) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    s.connect(f); f.connect(out(t, 0.002, dur, vol));
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }
  const DRUM = {
    k: (t, v) => { const o = ctx.createOscillator(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.22); o.connect(out(t, 0.002, 0.3, 0.5 * v)); o.start(t); o.stop(t + 0.35); },
    s: (t, v) => { noise(t, 0.16 * v, 0.14, 'bandpass', 1900, 0.8); osc('triangle', 190, t, 0.08, out(t, 0.002, 0.08, 0.15 * v)); },
    c: (t, v) => { for (let i = 0; i < 3; i++) noise(t + i * 0.012, 0.13 * v, i === 2 ? 0.12 : 0.02, 'bandpass', 1300, 1.2); },
    h: (t, v) => noise(t, 0.07 * v, 0.04, 'highpass', 7500),
    oh: (t, v) => noise(t, 0.06 * v, 0.22, 'highpass', 6500),
    sh: (t, v) => noise(t, 0.05 * v, 0.07, 'bandpass', 5500, 1.5),
    rim: (t, v) => osc('triangle', 820, t, 0.03, out(t, 0.001, 0.03, 0.14 * v)),
    tick: (t, v, i) => osc('square', i % 8 === 0 ? 2200 : 1650, t, 0.015, lp(5000, out(t, 0.001, 0.02, 0.07 * v))),
    timp: (t, v) => { const o = ctx.createOscillator(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.5); o.connect(out(t, 0.005, 1.2, 0.4 * v)); o.start(t); o.stop(t + 1.3); noise(t, 0.05 * v, 0.3, 'lowpass', 300); },
  };

  // ---------- Stili ----------
  const ARPS = ['0121012101210121', '0.1.2.1.0.1.2.1.', '0.2.1.2.0.2.1.2.', '0..1..2..1..0..2', '0123210.0123210.', '0.1.2.3.2.1.2.1.'];
  const STYLES = {
    lobby: {
      bpm: [104, 124], scales: ['major', 'major', 'mixolydian'], progs: MAJOR_PROGS, swing: [0, 0.1],
      drums: [
        { k: 'x...x...x...x...', s: '....x.......x...', h: '..x...x...x...x.', sh: 'x.x.x.x.x.x.x.x.' },
        { k: 'x.....x...x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' },
        { k: 'x...x...x...x...', c: '....x.......x...', oh: '..x...x...x...x.', h: 'x.x.x.x.x.x.x.x.' },
        { k: 'x..x..x...x.....', s: '....x.......x..x', h: 'xxxxxxxxxxxxxxxx' },
      ],
      bass: ['r..r..r.r..r.r..', 'r.r.r.r.r.r.r.r.', 'r.ro.r.ro.r.ro.r', 'r...f...r...f...'],
      bassInst: ['sub', 'pluck', 'synth'], leads: ['square', 'bell', 'marimba', 'brass', 'pluck'], arps: ['pluck', 'epiano', 'marimba'],
      density: [0.35, 0.55], form: 'pop',
    },
    board: {
      bpm: [82, 98], scales: ['major', 'dorian', 'mixolydian'], progs: MAJOR_PROGS, swing: [0.12, 0.25],
      drums: [
        { k: 'x.......x.x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' },
        { k: 'x.........x.....', rim: '....x.......x...', sh: '..x...x...x...x.' },
        { k: 'x......x..x.....', s: '....x.......x...', h: 'x...x...x...x...', sh: '..x...x...x...x.' },
      ],
      bass: ['r.......r..f....', 'r.....r...r.....', 'r...........f...', 'r..r......r.....'],
      bassInst: ['sub', 'pluck'], leads: ['epiano', 'marimba', 'bell', 'softlead', 'organ'], arps: ['epiano', 'pizz', 'marimba'],
      density: [0.25, 0.4], form: 'pop',
    },
    question: {
      bpm: [108, 124], scales: ['minor', 'dorian'], progs: MINOR_PROGS, swing: [0, 0],
      drums: [
        { tick: 'x...x...x...x...', k: 'x.......x.......' },
        { tick: 'x.x.x.x.x.x.x.x.', rim: '.......x.......x' },
        { tick: 'x...x...x...x...', sh: '..x...x...x...x.', k: 'x...........x...' },
        { tick: 'x...x...x...x...', timp: 'x...............' },
      ],
      bass: ['r.......r.......', 'r...r...r...r...', 'r...............', 'r..r....r..r....'],
      bassInst: ['sub', 'synth'], leads: ['bell', 'pizz', 'epiano', 'marimba'], arps: ['pizz', 'marimba'],
      density: [0.15, 0.25], form: 'sparse',
    },
    final: {
      bpm: [68, 82], scales: ['minor'], progs: MINOR_PROGS, swing: [0, 0],
      drums: [
        { timp: 'x...............', k: 'x.........x.....', sh: '..x...x...x...x.' },
        { timp: 'x.......x.......', h: 'x.x.x.x.x.x.x.x.' },
        { k: 'x.....x.x.......', s: '....x.......x...', timp: 'x...............' },
      ],
      bass: ['r...............', 'r.......f.......', 'r.....r.r.......'],
      bassInst: ['sub', 'synth'], leads: ['brass', 'softlead', 'bell', 'organ'], arps: ['epiano', 'pluck', 'pizz'],
      density: [0.2, 0.35], form: 'pop', slow: true,
    },
    end: {
      bpm: [120, 136], scales: ['major'], progs: MAJOR_PROGS, swing: [0, 0.05],
      drums: [
        { k: 'x...x...x...x...', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', c: '....x.......x...' },
        { k: 'x...x...x...x...', c: '....x.......x...', oh: '..x...x...x...x.' },
        { k: 'x.x...x.x.x...x.', s: '....x.......x...', h: 'xxxxxxxxxxxxxxxx' },
      ],
      bass: ['r.r.r.r.r.r.r.r.', 'r..r..r.r..r.r..', 'r.ro.r.ro.r.ro.r'],
      bassInst: ['sub', 'pluck', 'synth'], leads: ['brass', 'bell', 'square', 'organ'], arps: ['pluck', 'marimba', 'epiano'],
      density: [0.4, 0.6], form: 'pop',
    },
  };

  const FORMS = {
    // ievads → pants → piedziedājums → klusā daļa → piedziedājums → nobeigums (~40 takti)
    pop: [
      { bars: 4, L: ['pad', 'bass', 'arpLight'], sec: 'A' },
      { bars: 8, L: ['pad', 'bass', 'drums', 'arp'], sec: 'A' },
      { bars: 8, L: ['pad', 'bass', 'drums', 'lead'], sec: 'A', motif: 'A' },
      { bars: 8, L: ['pad', 'bass', 'drums', 'lead', 'arp'], sec: 'B', motif: 'B' },
      { bars: 4, L: ['pad', 'lead', 'arpLight'], sec: 'A', motif: 'A' },
      { bars: 8, L: ['pad', 'bass', 'drums', 'lead', 'arp', 'counter'], sec: 'B', motif: 'B' },
      { bars: 4, L: ['pad', 'bass', 'drums', 'arp'], sec: 'A' },
    ],
    sparse: [
      { bars: 4, L: ['drums', 'pad'], sec: 'A' },
      { bars: 8, L: ['drums', 'pad', 'bass'], sec: 'A' },
      { bars: 8, L: ['drums', 'pad', 'bass', 'lead'], sec: 'A', motif: 'A' },
      { bars: 8, L: ['drums', 'pad', 'bass', 'arpLight'], sec: 'B' },
      { bars: 8, L: ['drums', 'pad', 'bass', 'lead', 'arpLight'], sec: 'B', motif: 'B' },
    ],
  };

  // ---------- Komponists ----------
  function makeMotif(r, density, slow) {
    const notes = [];
    const durs = slow ? [4, 4, 6, 8, 2] : [2, 2, 4, 2, 3, 4, 6, 1];
    let s = 0;
    while (s < 32) {
      if (s === 0 || r() < density) {
        const d = Math.min(pick(r, durs), 32 - s);
        notes.push({ s, d, delta: pick(r, [1, 1, -1, -1, 2, -2, 0, 3, -3, 4, -1, 1]) });
        s += d;
      } else s += pick(r, [1, 2, 2, 4]);
    }
    return notes;
  }
  const mutate = (r, motif) => motif.map((n, i) => (i > motif.length / 2 && r() < 0.5 ? { ...n, delta: pick(r, [1, -1, 2, -2, 0]) } : n));

  function nearestChordDeg(chord, deg) {
    let best = deg, bd = 99;
    for (const c of [chord.deg, chord.deg + 2, chord.deg + 4]) {
      for (let o = -3; o <= 3; o++) {
        const cand = c + 7 * o;
        if (Math.abs(cand - deg) < bd) { bd = Math.abs(cand - deg); best = cand; }
      }
    }
    return best;
  }

  function buildSong(name) {
    const st = STYLES[name];
    const r = rng(Math.floor(Math.random() * 4294967296) ^ (++songCount * 0x9e3779b9));
    const song = {
      name, bpm: Math.round(between(r, ...st.bpm)), key: 48 + Math.floor(r() * 8), scale: pick(r, st.scales),
      swing: between(r, ...st.swing), drums: pick(r, st.drums), bassPat: pick(r, st.bass), bassInst: pick(r, st.bassInst),
      arp: pick(r, ARPS), arpInst: pick(r, st.arps), lead: pick(r, st.leads), counter: pick(r, ['organ', 'softlead', 'bell']),
      padBright: r() < 0.5, bars: [],
    };
    song.drumsP = Object.fromEntries(Object.entries(song.drums).map(([k, v]) => [k, pat(v)]));
    const progA = pick(r, st.progs);
    let progB = pick(r, st.progs);
    if (progB === progA) progB = st.progs[(st.progs.indexOf(progA) + 3) % st.progs.length];
    const density = between(r, ...st.density);
    const motifs = { A: makeMotif(r, density, st.slow), B: makeMotif(r, density * 1.15, st.slow) };
    const variants = { A: mutate(r, motifs.A), B: mutate(r, motifs.B) };
    const leadOct = song.lead === 'brass' || song.lead === 'organ' ? 7 : 14;

    for (const sec of FORMS[st.form]) {
      const prog = sec.sec === 'B' ? progB : progA;
      let leadDeg = leadOct + 2;
      for (let b = 0; b < sec.bars; b++) {
        const chord = chordOf(song, prog[b % prog.length]);
        const barObj = { chord, L: new Set(sec.L), fill: b === sec.bars - 1 && sec.L.includes('drums'), lead: [] };
        if (sec.motif) {
          const phraseBar = b % 4;
          const m = phraseBar < 2 ? motifs[sec.motif] : variants[sec.motif];
          const half = phraseBar % 2;
          for (const n of m) {
            if (Math.floor(n.s / 16) !== half) continue;
            leadDeg += n.delta;
            if (n.s % 8 === 0) leadDeg = nearestChordDeg(chord, leadDeg);
            if (b === sec.bars - 1 && n === m[m.length - 1]) leadDeg = chord.deg + 7 * Math.round((leadDeg - chord.deg) / 7); // frāze beidzas uz pamattoņa
            leadDeg = Math.max(leadOct - 3, Math.min(leadOct + 8, leadDeg));
            barObj.lead.push({ s: n.s % 16, d: n.d, m: degNote(song, leadDeg) + 12 });
          }
        }
        song.bars.push(barObj);
      }
    }
    return song;
  }

  // ---------- Viena sešpadsmitdaļa ----------
  function playStep(t, spb) {
    const B = song.bars[bar];
    const s = stepInBar, ch = B.chord, L = B.L;
    const hv = () => 0.85 + Math.random() * 0.3; // "cilvēcisks" spēks
    if (s % 2 === 1) t += song.swing * spb; // svings

    if (L.has('pad') && s === 0) pad(ch.notes, t, spb * 16, song.name === 'final' ? 0.06 : 0.04, song.padBright);
    if (L.has('bass')) {
      const c = song.bassPat[s];
      if (c !== '.') {
        const m = ch.notes[0] - 12 + (c === 'f' ? 7 : c === 'o' ? 12 : 0);
        let len = 1; while (s + len < 16 && song.bassPat[s + len] === '.') len++;
        BASS[song.bassInst](m < 36 ? m + 12 : m, t, Math.min(len, 6) * spb * 0.95, 0.4 * hv());
      }
    }
    if (L.has('drums')) {
      for (const [k, p] of Object.entries(song.drumsP)) if (p[s]) DRUM[k](t, hv() * (k === 'h' && song.drums.h === 'xxxxxxxxxxxxxxxx' && s % 2 ? 0.5 : 1), s);
      if (B.fill && s >= 12 && song.drumsP.s) DRUM.s(t, 0.5 + (s - 12) * 0.15);
      if (B.fill && s >= 12 && !song.drumsP.s && song.drumsP.tick) DRUM.tick(t, 0.8, 0);
    }
    if (L.has('arp') || L.has('arpLight')) {
      const c = song.arp[s];
      if (c !== '.' && (L.has('arp') || s % 4 === 0)) {
        const i = Number(c);
        const m = (i === 3 ? ch.notes[0] + 12 : ch.notes[i]) + 12;
        INST[song.arpInst](m, t, spb * 1.5, (L.has('arp') ? 0.1 : 0.07) * hv());
      }
    }
    if (L.has('lead')) for (const n of B.lead) if (n.s === s) INST[song.lead](n.m, t, n.d * spb * 0.95, 0.16 * hv());
    if (L.has('counter') && s === 0) INST[song.counter](ch.notes[1] + 12, t, spb * 14, 0.05);
  }

  function schedule() {
    if (!ctx || (!song && !files)) return;
    if (!song) return;
    const spb = 60 / song.bpm / 4;
    while (nextTime < ctx.currentTime + 0.25) {
      try { playStep(nextTime, spb); } catch (_) {}
      nextTime += spb;
      if (++stepInBar >= STEPS) {
        stepInBar = 0;
        if (++bar >= song.bars.length) { song = buildSong(moodName); bar = 0; } // nākamā dziesma
      }
    }
  }

  // ---------- Vadība ----------
  function ensure() {
    ctx = VK.audioCtx();
    if (!ctx || master) return !!ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 4;
    master = ctx.createGain(); master.gain.value = 0;
    master.connect(comp); comp.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }
  let vduck = 1; // diktora runas laikā mūzika klusāka
  const level = () => (on ? volume * duck * vduck : 0);
  function applyLevel() {
    if (master) master.gain.setTargetAtTime(level() * MAX, ctx.currentTime, 0.4);
    if (fileAudio) fileAudio.volume = Math.min(1, level() * 0.6);
  }

  function fadeOutBus() {
    if (!bus) return;
    const old = bus;
    old.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.5);
    setTimeout(() => old.disconnect(), 3000);
    bus = null;
  }
  function stopFiles() {
    files = null; filesKey = null;
    if (!fileAudio) return;
    const a = fileAudio; fileAudio = null;
    let v = a.volume;
    const iv = setInterval(() => { v -= 0.05; if (v <= 0) { a.pause(); clearInterval(iv); } else a.volume = v; }, 60);
  }
  function playFile() {
    if (!files) return;
    const a = new Audio(files[fileIdx % files.length]);
    a.volume = 0;
    a.onended = () => { if (fileAudio === a) { fileIdx++; playFile(); } };
    a.onerror = a.onended;
    fileAudio = a;
    a.play().catch(() => {});
    applyLevel();
  }
  function startSynth() {
    song = buildSong(moodName);
    bar = 0; stepInBar = 0;
    bus = ctx.createGain(); bus.gain.value = 0.0001; bus.connect(master);
    bus.gain.setTargetAtTime(1, ctx.currentTime, 0.6);
    nextTime = ctx.currentTime + 0.1;
    if (!timerId) timerId = setInterval(schedule, 50);
  }

  // name — 'lobby' | 'board' | 'question' | 'final' | 'end' | null; urls — savu mp3 saraksts (nav obligāts)
  function setMood(name, urls) {
    if (!ensure()) return;
    const list = (Array.isArray(urls) ? urls : urls ? [urls] : []).filter(Boolean);
    const key = list.join('|') || null;
    if (name === moodName && key === filesKey) return;
    moodName = name;
    fadeOutBus(); song = null; stopFiles();
    if (!name) return;
    if (list.length) { files = list; filesKey = key; fileIdx = Math.floor(Math.random() * list.length); playFile(); return; }
    startSynth();
  }

  // Pārslēgt uz nākamo dziesmu
  function next() {
    if (!moodName || !ensure()) return;
    if (files) { const a = fileAudio; fileAudio = null; if (a) a.pause(); fileIdx++; playFile(); return; }
    fadeOutBus(); startSynth();
  }

  function settings(o) {
    if (o.on !== undefined) on = o.on;
    if (o.volume !== undefined) volume = o.volume;
    if (o.duck !== undefined) duck = o.duck;
    if (ensure()) applyLevel();
  }

  // Pēc skaņas atbloķēšanas (klikšķis) jāatsāk
  function resume() {
    if (fileAudio) { fileAudio.play().catch(() => {}); applyLevel(); return; }
    if (song) nextTime = Math.max(nextTime, ctx.currentTime + 0.05);
    applyLevel();
  }

  const info = () => (song ? { bpm: song.bpm, key: song.key, scale: song.scale, lead: song.lead, bars: song.bars.length } : null);
  function voiceDuck(v) { vduck = v ? 0.3 : 1; if (ctx || fileAudio) applyLevel(); }
  return { setMood, settings, resume, next, info, voiceDuck, moods: Object.keys(STYLES) };
})();
