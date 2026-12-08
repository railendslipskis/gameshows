/* Autoatlass: procedurāli būvēts BMW 5. sērijas Touring (F11) modelis.
   Koordinātes: x = garums (priekša +x), y = augstums, z = platums (+z = labā puse). Mērvienība: metri. */
window.CarLab = (function () {
  'use strict';
  const T = THREE;
  const HALF = 2.4535, XF = 1.5735, XR = -1.3945, RW = 0.34;
  const TF = 0.800, TR = 0.8135;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mix = (a, b, t) => a + (b - a) * t;

  /* ---------- profila līknes (monotona kubiskā interpolācija) ---------- */
  function mono(pts) {
    const n = pts.length, xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), d = [], m = [];
    for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
    for (let i = 0; i < n - 1; i++) {
      if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; }
      const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
      if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
    }
    return x => {
      if (x <= xs[0]) return ys[0];
      if (x >= xs[n - 1]) return ys[n - 1];
      let i = 0; while (x > xs[i + 1]) i++;
      const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
    };
  }
  const topF = mono([[-HALF, 0.60], [-2.44, 0.80], [-2.40, 0.985], [-2.30, 1.13], [-2.17, 1.345], [-1.95, 1.405], [-1.2, 1.428], [-0.6, 1.432], [-0.15, 1.405], [0.10, 1.325], [0.40, 1.14], [0.80, 0.948], [1.3, 0.902], [1.9, 0.842], [2.25, 0.782], [2.38, 0.722], [2.43, 0.645], [HALF, 0.52]]);
  const beltF = mono([[-HALF, 0.58], [-2.43, 0.78], [-2.38, 0.93], [-2.2, 0.985], [-1.5, 0.975], [-0.5, 0.957], [0.80, 0.925], [1.4, 0.866], [2.0, 0.80], [2.3, 0.742], [2.42, 0.66], [HALF, 0.515]]);
  const botF = mono([[-HALF, 0.42], [-2.42, 0.28], [-2.3, 0.20], [-1.9, 0.172], [-1.0, 0.145], [1.2, 0.145], [2.0, 0.17], [2.35, 0.22], [2.43, 0.30], [HALF, 0.40]]);
  function halfW(x) {
    const W = 0.93; let f = 1;
    if (x > 1.95) { const u = Math.min((x - 1.95) / (HALF - 1.95), 1); f = Math.pow(1 - Math.pow(u, 2.4), 1 / 2.4); }
    else if (x < -1.95) { const u = Math.min((-1.95 - x) / (HALF - 1.95), 1); f = Math.pow(1 - Math.pow(u, 3.2), 1 / 3.2); }
    return Math.max(W * f, 0.015);
  }

  /* ---------- šķērsgriezums ---------- */
  const NF = 8, NS = 34, NG = 16, NR = 22;
  const NH = NF + NS + NG + NR + 1;
  function resample(poly, n) {
    const d = [0];
    for (let i = 1; i < poly.length; i++) d.push(d[i - 1] + Math.hypot(poly[i][0] - poly[i - 1][0], poly[i][1] - poly[i - 1][1]));
    const tot = d[d.length - 1] || 1e-6, out = []; let k = 0;
    for (let i = 0; i <= n; i++) {
      const t = tot * i / n;
      while (k < poly.length - 2 && d[k + 1] < t) k++;
      const seg = (d[k + 1] - d[k]) || 1e-9, u = clamp((t - d[k]) / seg, 0, 1);
      out.push([mix(poly[k][0], poly[k + 1][0], u), mix(poly[k][1], poly[k + 1][1], u)]);
    }
    return out;
  }
  function quad(a, c, b, n, out) {
    for (let i = 1; i <= n; i++) { const t = i / n, s = 1 - t; out.push([s * s * a[0] + 2 * s * t * c[0] + t * t * b[0], s * s * a[1] + 2 * s * t * c[1] + t * t * b[1]]); }
  }
  const WHEELS = [[XF, TF], [XR, TR]], RA = 0.40, LINER = 0.70;
  function sectionAt(x) {
    const w = halfW(x), top = topF(x), belt = Math.min(beltF(x), top - 0.002), bot = Math.min(botF(x), belt - 0.01);
    const ws = w * 0.955, rb = Math.min(0.09, (belt - bot) * 0.35, ws * 0.5);
    const floor = [[0, bot], [Math.max(ws - rb, 0.001), bot]];
    for (let a = 1; a <= 8; a++) { const t = a / 8 * Math.PI / 2; floor.push([ws - rb + Math.sin(t) * rb, bot + rb - Math.cos(t) * rb]); }
    const side = [], z0 = bot + rb, H = belt - z0;
    for (let i = 0; i <= 30; i++) {
      const s = i / 30;
      let y = w * (0.955 + 0.045 * Math.sin(Math.min(s / 0.76, 1) * Math.PI / 2));
      if (s > 0.76) y -= w * 0.02 * Math.pow((s - 0.76) / 0.24, 1.5);
      side.push([y, z0 + H * s]);
    }
    const yb = side[side.length - 1][0];
    const g = clamp((top - belt - 0.06) / 0.28, 0, 1);
    const wr = yb * mix(0.965, 0.75, g);
    const rr = Math.min(mix(0.012, 0.10, g), Math.max(0.003, (top - belt) * 0.5));
    const k = mix(Math.max(top - belt - rr, 0), 0.028, g);
    const hE = clamp(top - k, belt + rr, top);
    const B = [wr, hE - rr * 0.5];
    const glass = [[yb, belt]];
    quad([yb, belt], [mix(yb, wr, 0.25), mix(belt, B[1], 0.55)], B, 10, glass);
    const roof = [B];
    const ye = Math.max(wr - rr, 0.001);
    quad(B, [wr - rr * 0.08, hE], [ye, hE], 8, roof);
    for (let i = 1; i <= 16; i++) { const y = ye * (1 - i / 16); roof.push([y, hE + k * (1 - Math.pow(y / ye, 2))]); }
    const pts = [].concat(resample(floor, NF).slice(0, -1), resample(side, NS).slice(0, -1), resample(glass, NG).slice(0, -1), resample(roof, NR));
    const flags = new Uint8Array(pts.length);
    for (const [xw] of WHEELS) {
      const dx = x - xw; if (Math.abs(dx) > RA + 0.1) continue;
      for (let j = 0; j < NF + NS + 1; j++) {
        const p = pts[j], d = Math.hypot(dx, p[1] - RW);
        if (d < RA && p[0] > LINER) { p[0] = LINER; flags[j] = 1; }
        else if (d < RA + 0.07 && p[0] > LINER && p[1] > RW - 0.1) p[0] += 0.012 * Math.sin((d - RA) / 0.07 * Math.PI);
      }
    }
    return { x, w, top, belt, bot, wr, rr, g, pts, flags };
  }

  function stations() {
    const xs = [], M = 250;
    for (let i = 0; i <= M; i++) { const u = i / M; xs.push(-HALF + 2 * HALF * (u - 0.035 * Math.sin(2 * Math.PI * u))); }
    [2.32, 2.30, 2.15, 2.10, 0.82, 0.80, 0.66, -0.13, -0.30, -0.455, -0.555, -1.33, -1.40, -1.55, -1.98, -2.12, -2.17, -2.30].forEach(k => xs.push(k));
    xs.sort((a, b) => a - b);
    return xs.filter((x, i) => i === 0 || x - xs[i - 1] > 0.0025);
  }

  /* ---------- materiāli ---------- */
  const MAT = {};
  function std(color, metal, rough, extra) { return new T.MeshStandardMaterial(Object.assign({ color, metalness: metal, roughness: rough }, extra || {})); }
  function initMats() {
    if (MAT.ready) return;
    MAT.paint = new T.MeshPhysicalMaterial({ color: 0x0d1626, metalness: 0.55, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.6 });
    MAT.glass = new T.MeshPhysicalMaterial({ color: 0x070a0d, metalness: 0.2, roughness: 0.03, transparent: true, opacity: 0.84, envMapIntensity: 2.2, clearcoat: 1, clearcoatRoughness: 0.02 });
    MAT.trim = std(0x09090a, 0.2, 0.22);
    MAT.liner = std(0x0d0d0e, 0, 0.92);
    MAT.under = std(0x141516, 0.1, 0.85);
    MAT.chrome = std(0xe6e8ea, 1, 0.07);
    MAT.satin = std(0xb5b9bd, 0.9, 0.3);
    MAT.lamp = new T.MeshPhysicalMaterial({ color: 0x1c2026, metalness: 0.92, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.02 });
    MAT.tail = new T.MeshPhysicalMaterial({ color: 0x3a0207, metalness: 0.3, roughness: 0.12, emissive: 0x9a0a14, emissiveIntensity: 0.55, clearcoat: 1 });
    MAT.grille = std(0x0b0b0c, 0.3, 0.45);
    MAT.seam = std(0x050505, 0, 0.9);
    MAT.led = new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdfeaff, emissiveIntensity: 1.1 });
    MAT.ledRed = new T.MeshStandardMaterial({ color: 0xff2030, emissive: 0xff1424, emissiveIntensity: 2.2 });
    MAT.plate = std(0xf4f4f2, 0, 0.5);
    MAT.alu = std(0xb7bbc0, 0.85, 0.36);
    MAT.cast = std(0x8f9398, 0.75, 0.55);
    MAT.iron = std(0x505357, 0.7, 0.55);
    MAT.steel = std(0x8a8f95, 0.9, 0.3);
    MAT.black = std(0x161718, 0.15, 0.55);
    MAT.rubber = std(0x111112, 0, 0.88);
    MAT.heat = std(0x6f6862, 0.8, 0.45);
    MAT.copper = std(0xb0702f, 0.9, 0.35);
    MAT.red = std(0xb3261e, 0.1, 0.5);
    MAT.blue = std(0x2a5bd7, 0.2, 0.45);
    MAT.disc = std(0x7d8186, 0.9, 0.42);
    MAT.caliper = std(0x5b5f64, 0.6, 0.45);
    MAT.boron = std(0xd9622b, 0.4, 0.5);
    MAT.hss = std(0x3f86c9, 0.4, 0.5);
    MAT.leather = std(0x1b1b1d, 0, 0.62);
    MAT.screen = std(0x05070a, 0.2, 0.1, { emissive: 0x0d2340, emissiveIntensity: 0.6 });
    MAT.carpet = std(0x18191b, 0, 1);
    MAT.rim = std(0xc9ccd0, 0.85, 0.25);
    MAT.tire = std(0x121213, 0, 0.86);
    MAT.coolant = std(0xe9e3d0, 0.05, 0.4, { transparent: true, opacity: 0.9 });
    MAT.ready = true;
  }

  /* ---------- palīgfunkcijas ---------- */
  function M(geo, mat, x, y, z) { const m = new T.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); m.castShadow = true; m.receiveShadow = true; return m; }
  function rbox(w, h, d, r, mat) {
    r = Math.max(0.001, Math.min(r, w / 2 - 0.0005, h / 2 - 0.0005, d / 2 - 0.0005));
    const iw = Math.max(w - 2 * r, 0.0005), ih = Math.max(h - 2 * r, 0.0005), s = new T.Shape(), c = Math.min(r * 0.6, iw / 2, ih / 2);
    s.moveTo(-iw / 2 + c, -ih / 2); s.lineTo(iw / 2 - c, -ih / 2); s.quadraticCurveTo(iw / 2, -ih / 2, iw / 2, -ih / 2 + c);
    s.lineTo(iw / 2, ih / 2 - c); s.quadraticCurveTo(iw / 2, ih / 2, iw / 2 - c, ih / 2); s.lineTo(-iw / 2 + c, ih / 2);
    s.quadraticCurveTo(-iw / 2, ih / 2, -iw / 2, ih / 2 - c); s.lineTo(-iw / 2, -ih / 2 + c); s.quadraticCurveTo(-iw / 2, -ih / 2, -iw / 2 + c, -ih / 2);
    const g = new T.ExtrudeGeometry(s, { depth: Math.max(d - 2 * r, 0.0005), bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 3, curveSegments: 4 });
    g.translate(0, 0, -Math.max(d - 2 * r, 0.0005) / 2);
    return M(g, mat);
  }
  function cyl(r1, r2, len, mat, axis, seg) {
    const g = new T.CylinderGeometry(r1, r2, len, seg || 28);
    if (axis === 'x') g.rotateZ(-Math.PI / 2); else if (axis === 'z') g.rotateX(Math.PI / 2);
    return M(g, mat);
  }
  const Y = new T.Vector3(0, 1, 0);
  function between(a, b, r, mat, seg) {
    a = new T.Vector3(...a); b = new T.Vector3(...b);
    const d = b.clone().sub(a), m = M(new T.CylinderGeometry(r, r, d.length(), seg || 14), mat);
    m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(Y, d.normalize());
    return m;
  }
  function tube(pts, r, mat, closed, seg) {
    const c = new T.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : new T.Vector3(...p)), !!closed, 'catmullrom', 0.3);
    return M(new T.TubeGeometry(c, seg || Math.max(16, pts.length * 10), r, 10, !!closed), mat);
  }
  function coil(r, h, turns, wire, mat) {
    const pts = []; for (let i = 0; i <= turns * 24; i++) { const a = i / 24 * Math.PI * 2; pts.push([Math.cos(a) * r, -h / 2 + h * i / (turns * 24), Math.sin(a) * r]); }
    return tube(pts, wire, mat, false, turns * 48);
  }
  function lathe(profile, mat, seg, axis) {
    const g = new T.LatheGeometry(profile.map(p => new T.Vector2(p[0], p[1])), seg || 48);
    if (axis === 'x') g.rotateZ(-Math.PI / 2); else if (axis === 'z') g.rotateX(Math.PI / 2);
    return M(g, mat);
  }
  function grp(x, y, z) { const g = new T.Group(); g.position.set(x || 0, y || 0, z || 0); return g; }
  function add(parent, ...objs) { objs.forEach(o => parent.add(o)); return objs[0]; }

  /* ---------- sistēmas un detaļas ---------- */
  function makeSys(id, name, desc) { const g = new T.Group(); g.name = id; return { id, name, desc, group: g, parts: [] }; }
  function part(sys, name, desc, qty, objs, ex, parent) {
    objs = [].concat(objs).filter(Boolean);
    const p = { n: sys.parts.length + 1, name, desc, qty, objs, ex: new T.Vector3(...(ex || [0, 0, 0])), sys };
    objs.forEach(o => {
      if (!o.parent) (parent || sys.group).add(o);
      o.userData.base = o.position.clone();
      o.traverse(m => { if (m.isMesh) { m.userData.part = p; m.userData.sys = sys; m.userData.mat = m.material; } });
    });
    sys.parts.push(p); return p;
  }
  const exs = (o, x, y, z) => { o.userData.ex = new T.Vector3(x, y, z); return o; };

  /* ---------- virsbūve ---------- */
  const CLASS = ['paint', 'glass', 'trim', 'liner', 'under', 'chrome', 'lamp', 'tail', 'grille'];
  const PANELS = {
    hood: 'Motora pārsegs', fenderR: 'Priekšējais spārns, labais', fenderL: 'Priekšējais spārns, kreisais', doorFR: 'Priekšējās durvis, labās', doorFL: 'Priekšējās durvis, kreisās',
    doorRR: 'Aizmugurējās durvis, labās', doorRL: 'Aizmugurējās durvis, kreisās', quarterR: 'Aizmugurējais sāns, labais', quarterL: 'Aizmugurējais sāns, kreisais',
    roof: 'Jumts un statņi', tailgate: 'Bagāžnieka durvis', bumperF: 'Priekšējais bamperis', bumperR: 'Aizmugurējais bamperis', sillR: 'Slieksnis, labais', sillL: 'Slieksnis, kreisais'
  };
  function classify(c, e, frac, s, opts) {
    const { x, h, ya } = c, w = s.w, seg = e < NF ? 0 : e < NF + NS ? 1 : e < NF + NS + NG ? 2 : 3;
    if (seg === 0 && ya < s.w * 0.955 - 0.05) return 'under';
    if (x > 2.3 && ya < 0.265 && h > 0.5 && h < 0.69) return 'grille';
    if (x > 2.10 && h > 0.60 && h < 0.75 && ya > 0.34) return 'lamp';
    if (x > 2.3 && h > 0.235 && h < 0.43 && ya < 0.62) return 'trim';
    if (x > 2.27 && h > 0.25 && h < 0.40 && ya >= 0.62 && ya < 0.84) return 'trim';
    if (x < -2.12 && h > 0.835 && h < 0.975 && ya > 0.40) return 'tail';
    if (x < -2.3 && h < 0.33) return 'trim';
    if (seg === 2) {
      if (s.g < 0.15 || x > 0.66 || x < -1.98) return 'paint';
      if ((x < -0.455 && x > -0.555) || (x < -1.33 && x > -1.40)) return 'trim';
      if (frac < 0.07 || frac > 0.94) return 'chrome';
      return 'glass';
    }
    if (seg === 3) {
      const flat = (s.wr - s.rr);
      if (x > -0.13 && x < 0.80 && ya < flat * 0.93 && h > s.belt + 0.015) return 'glass';
      if (x < -2.17 && ya < flat * 0.88 && h > s.belt + 0.05) return 'glass';
      if (opts.pano && x > -1.55 && x < -0.30 && ya < flat * 0.78) return 'glass';
      return 'paint';
    }
    return 'paint';
  }
  function panelOf(c, e, sd) {
    const { x, h, ya } = c, seg = e < NF ? 0 : e < NF + NS ? 1 : e < NF + NS + NG ? 2 : 3;
    const S = sd > 0 ? 'R' : 'L';
    if (seg === 0) return null;
    if (x > 2.16) return (seg === 3 && h > 0.70) ? 'hood' : 'bumperF';
    if (x > 0.80) { if (seg === 3 && ya < halfW(x) * 0.86) return 'hood'; return h < 0.27 ? 'bumperF' : 'fender' + S; }
    if (x < -2.17) return h > 0.44 ? 'tailgate' : 'bumperR';
    if (seg === 3) return 'roof';
    if (h < 0.255 && x > -1.0 && x < 1.15 && seg === 1) return 'sill' + S;
    if (x > -0.50) return 'doorF' + S;
    if (x > -1.30) return 'doorR' + S;
    return 'quarter' + S;
  }

  function buildBody(opts) {
    initMats();
    const xs = stations(), secs = xs.map(sectionAt), R = 2 * (NH - 1), nS = xs.length;
    const pos = new Float32Array(nS * R * 3);
    for (let i = 0; i < nS; i++) for (let j = 0; j < R; j++) {
      const jh = j < NH ? j : R - j, p = secs[i].pts[jh], o = (i * R + j) * 3;
      pos[o] = xs[i]; pos[o + 1] = p[1]; pos[o + 2] = j < NH ? p[0] : -p[0];
    }
    const buckets = {}; CLASS.forEach(k => buckets[k] = []);
    const pbuck = {};
    for (let i = 0; i < nS - 1; i++) for (let j = 0; j < R; j++) {
      const j2 = (j + 1) % R, a = i * R + j, b = i * R + j2, c = (i + 1) * R + j, d = (i + 1) * R + j2;
      const jh = j < NH ? j : R - j, jh2 = j2 < NH ? j2 : R - j2, e = Math.min(jh, jh2), sd = j < NH - 1 ? 1 : -1;
      const s = secs[i], s2 = secs[i + 1];
      const cen = { x: (xs[i] + xs[i + 1]) / 2, h: (s.pts[jh][1] + s.pts[jh2][1] + s2.pts[jh][1] + s2.pts[jh2][1]) / 4, ya: (s.pts[jh][0] + s.pts[jh2][0] + s2.pts[jh][0] + s2.pts[jh2][0]) / 4 };
      const segStart = e < NF ? 0 : e < NF + NS ? NF : e < NF + NS + NG ? NF + NS : NF + NS + NG;
      const segN = e < NF ? NF : e < NF + NS ? NS : e < NF + NS + NG ? NG : NR;
      let cls = classify(cen, e, (e - segStart + 0.5) / segN, s, opts);
      const arch = s.flags[jh] + s.flags[jh2] + s2.flags[jh] + s2.flags[jh2];
      if (arch >= 2) cls = 'liner';
      buckets[cls].push(a, c, b, b, c, d);
      if (cls === 'paint') { const pid = panelOf(cen, e, sd); if (pid) (pbuck[pid] = pbuck[pid] || []).push(a, c, b, b, c, d); }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    // gali (priekšas un aizmugures vāciņi)
    const capV = [];
    [0, nS - 1].forEach((i, k) => {
      const base = i * R; let cx = 0, cy = 0, cz = 0;
      for (let j = 0; j < R; j++) { cx += pos[(base + j) * 3]; cy += pos[(base + j) * 3 + 1]; cz += pos[(base + j) * 3 + 2]; }
      capV.push([cx / R, cy / R, cz / R, base, k]);
    });
    const extra = new Float32Array(pos.length + 6); extra.set(pos);
    capV.forEach((cv, k) => { extra[pos.length + k * 3] = cv[0]; extra[pos.length + k * 3 + 1] = cv[1]; extra[pos.length + k * 3 + 2] = cv[2]; });
    geo.setAttribute('position', new T.BufferAttribute(extra, 3));
    capV.forEach((cv, k) => {
      const ci = nS * R + k, base = cv[3];
      for (let j = 0; j < R; j++) { const a = base + j, b = base + (j + 1) % R; if (k === 0) buckets.trim.push(ci, b, a); else buckets.trim.push(ci, a, b); }
    });
    let idx = []; const mats = [];
    CLASS.forEach(k => { if (!buckets[k].length) return; geo.addGroup(idx.length, buckets[k].length, mats.length); mats.push(MAT[k]); idx = idx.concat(buckets[k]); });
    geo.setIndex(new T.BufferAttribute(new Uint32Array(idx), 1));
    geo.computeVertexNormals();
    const mesh = new T.Mesh(geo, mats); mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = 'body';
    mesh.userData.mats = mats.slice();
    mesh.updateMatrixWorld(true);
    // paneļu atsevišķie tīkli (izjauktajam skatam)
    const panels = [];
    Object.keys(PANELS).forEach(id => {
      const list = pbuck[id]; if (!list) return;
      const g = new T.BufferGeometry(); g.setAttribute('position', geo.attributes.position); g.setAttribute('normal', geo.attributes.normal); g.setIndex(list);
      const nrm = new T.Vector3(), tmp = new T.Vector3(), nA = geo.attributes.normal;
      for (let i = 0; i < list.length; i += 9) { tmp.fromBufferAttribute(nA, list[i]); nrm.add(tmp); }
      nrm.normalize(); if (id === 'hood' || id === 'roof') nrm.set(0, 1, 0);
      const pm = new T.Mesh(g, MAT.paint); pm.castShadow = true; pm.visible = false;
      const ex = nrm.multiplyScalar(id === 'roof' ? 0.55 : 0.42); if (id === 'hood') ex.set(0.15, 0.5, 0); if (id === 'tailgate') ex.set(-0.45, 0.2, 0);
      panels.push({ id, name: PANELS[id], mesh: pm, ex });
    });
    return { mesh, panels, secs, xs };
  }

  /* ---------- virsbūves detaļas: lukturi, reste, spoguļi, šuves ---------- */
  function hitter(mesh) {
    const rc = new T.Raycaster();
    return (o, d) => { rc.set(new T.Vector3(...o), new T.Vector3(...d).normalize()); const h = rc.intersectObject(mesh, false)[0]; return h ? { p: h.point, n: h.face.normal.clone() } : null; };
  }
  function place(obj, hit, off) { obj.position.copy(hit.p).addScaledVector(hit.n, off || 0.002); obj.lookAt(hit.p.clone().add(hit.n)); return obj; }
  function plateTex(text) {
    const c = document.createElement('canvas'); c.width = 520; c.height = 112; const x = c.getContext('2d');
    x.fillStyle = '#f5f5f2'; x.fillRect(0, 0, 520, 112); x.fillStyle = '#1d3f9a'; x.fillRect(0, 0, 54, 112);
    x.fillStyle = '#fff'; x.font = 'bold 26px Arial'; x.textAlign = 'center'; x.fillText('LV', 27, 92);
    x.fillStyle = '#111'; x.font = 'bold 74px Arial'; x.fillText(text, 290, 84);
    x.strokeStyle = '#111'; x.lineWidth = 6; x.strokeRect(3, 3, 514, 106);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t;
  }
  function kidney(mat) {
    const g = new T.Group(), w = 0.19, h = 0.165, s = new T.Shape(), r = 0.045;
    s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - r * 0.6, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    s.lineTo(w / 2 - 0.012, h / 2 - r); s.quadraticCurveTo(w / 2 - 0.012, h / 2, w / 2 - r, h / 2); s.lineTo(-w / 2 + r, h / 2);
    s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    const hole = new T.Path(s.getPoints(12).map(p => new T.Vector2(p.x * 0.86, p.y * 0.84)).reverse());
    const frame = s.clone(); frame.holes.push(hole);
    add(g, M(new T.ExtrudeGeometry(frame, { depth: 0.012, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 }), MAT.chrome));
    const back = M(new T.ShapeGeometry(s), MAT.grille); back.position.z = -0.006; g.add(back);
    for (let i = -4; i <= 4; i++) { const sl = rbox(0.009, h * 0.82, 0.02, 0.003, i % 2 ? MAT.trim : MAT.chrome); sl.position.set(i * 0.019, 0, 0.002); g.add(sl); }
    return g;
  }
  function buildDetails(body, opts) {
    const D = new T.Group(), hit = hitter(body.mesh);
    // nieru reste
    [-1, 1].forEach(s => { const hh = hit([4, 0.592, s * 0.125], [-1, 0, 0]); if (hh) { const k = kidney(); place(k, hh, 0.006); if (s < 0) k.scale.x = -1; D.add(k); } });
    // gaismas gredzeni (angel eyes) un LED virsuzacs
    [-1, 1].forEach(s => {
      [0.505, 0.67].forEach(z => { const hh = hit([4, 0.675, s * z], [-1, 0, 0]); if (hh) { const r = M(new T.TorusGeometry(0.044, 0.0035, 10, 48), MAT.led); place(r, hh, 0.004); D.add(r); const rf = M(new T.CircleGeometry(0.043, 32), MAT.chrome); place(rf, hh, 0.001); D.add(rf); } });
      const brow = []; for (let z = 0.40; z <= 0.83; z += 0.04) { const hh = hit([4, 0.738, s * z], [-1, 0, 0]); if (hh) brow.push(hh.p.clone().addScaledVector(hh.n, 0.004)); }
      if (brow.length > 2) D.add(tube(brow, 0.0045, MAT.led));
      const fog = hit([4, 0.33, s * 0.71], [-1, 0, 0]); if (fog) { const f = M(new T.CircleGeometry(0.038, 28), MAT.lamp); place(f, fog, 0.004); D.add(f); const fr = M(new T.TorusGeometry(0.04, 0.004, 8, 32), MAT.chrome); place(fr, fog, 0.004); D.add(fr); }
      // aizmugures L formas gaismas vadi
      const tl = []; for (let z = 0.44; z <= 0.86; z += 0.035) { const hh = hit([-4, 0.948, s * z], [1, 0, 0]); if (hh) tl.push(hh.p.clone().addScaledVector(hh.n, 0.003)); }
      for (let y = 0.94; y >= 0.86; y -= 0.02) { const hh = hit([-4, y, s * 0.86], [1, 0, 0]); if (hh) tl.push(hh.p.clone().addScaledVector(hh.n, 0.003)); }
      if (tl.length > 2) D.add(tube(tl, 0.006, MAT.ledRed));
      const tl2 = []; for (let z = 0.47; z <= 0.84; z += 0.04) { const hh = hit([-4, 0.875, s * z], [1, 0, 0]); if (hh) tl2.push(hh.p.clone().addScaledVector(hh.n, 0.003)); }
      if (tl2.length > 2) D.add(tube(tl2, 0.0045, MAT.ledRed));
    });
    // numurzīmes
    const pt = plateTex('F11 2012'), pm = new T.MeshStandardMaterial({ map: pt, roughness: 0.45 });
    const pf = hit([4, 0.36, 0], [-1, 0, 0]); if (pf) { const p = M(new T.PlaneGeometry(0.52, 0.112), pm); place(p, pf, 0.012); D.add(p); }
    const pr = hit([-4, 0.66, 0], [1, 0, 0]); if (pr) { const p = M(new T.PlaneGeometry(0.52, 0.112), pm); place(p, pr, 0.01); D.add(p); }
    // spoguļi
    [-1, 1].forEach(s => {
      const g = grp(0.6, 1.0, s * 1.02);
      const hs = rbox(0.11, 0.115, 0.22, 0.05, MAT.paint); hs.rotation.y = s * 0.12; g.add(hs);
      const gl = rbox(0.008, 0.095, 0.19, 0.004, MAT.chrome); gl.position.set(-0.056, 0, 0); gl.rotation.y = s * 0.12; g.add(gl);
      const ind = rbox(0.02, 0.012, 0.12, 0.005, MAT.ledRed.clone()); ind.material = new T.MeshStandardMaterial({ color: 0xffa030, emissive: 0x803000, emissiveIntensity: 0.4 }); ind.position.set(0.05, -0.04, s * 0.03); g.add(ind);
      g.add(between([0.0, -0.035, -s * 0.07], [0.02, -0.05, -s * 0.13], 0.018, MAT.trim));
      D.add(g);
      // durvju rokturi
      [[0.10, 0.873], [-0.88, 0.884]].forEach(([x, y]) => { const hh = hit([x, y, s * 3], [0, 0, -s]); if (hh) { const hd = rbox(0.15, 0.026, 0.028, 0.012, MAT.chrome); hd.position.copy(hh.p).addScaledVector(hh.n, 0.012); D.add(hd); } });
      // spārna ventilācijas atvere ar pagrieziena rādītāju
      const gh = hit([1.86, 0.80, s * 3], [0, 0, -s]); if (gh) { const gg = rbox(0.13, 0.03, 0.012, 0.005, MAT.chrome); place(gg, gh, 0.004); gg.rotation.z += 0.05; D.add(gg); }
      // sānu stikla rāmja apdare (šadow line)
    });
    // degvielas lūka (labā puse)
    const fd = hit([-1.88, 0.80, 3], [0, 0, -1]); if (fd) { const t = M(new T.TorusGeometry(0.075, 0.0018, 6, 40), MAT.seam); place(t, fd, 0.001); D.add(t); }
    // jumta reliņi
    [-1, 1].forEach(s => {
      const pts = []; for (let x = -0.12; x >= -2.08; x -= 0.12) { const sc = sectionAt(x), j = NF + NS + NG + 4; pts.push(new T.Vector3(x, sc.pts[j][1] + 0.045, s * sc.pts[j][0] * 0.98)); }
      D.add(tube(pts, 0.012, MAT.satin));
      [0, Math.floor(pts.length / 2), pts.length - 1].forEach(i => { const p = pts[i]; const ft = rbox(0.09, 0.05, 0.03, 0.01, MAT.trim); ft.position.set(p.x, p.y - 0.025, p.z); D.add(ft); });
    });
    // antena
    const an = rbox(0.16, 0.05, 0.05, 0.022, MAT.paint); an.position.set(-1.98, topF(-1.98) + 0.02, 0); an.scale.set(1, 1, 0.8); D.add(an);
    // šuves (spraugas starp paneļiem)
    const seams = [];
    function vSeam(x, h1, h2, s) { const p = []; for (let h = h1; h >= h2; h -= 0.03) { const hh = hit([x, h, s * 3], [0, 0, -s]); if (hh) p.push(hh.p.clone().addScaledVector(hh.n, 0.0012)); } if (p.length > 2) seams.push(tube(p, 0.0017, MAT.seam)); }
    [-1, 1].forEach(s => {
      vSeam(0.80, 0.915, 0.21, s); vSeam(-0.50, 0.95, 0.21, s); vSeam(-1.27, 0.955, 0.77, s);
      const sill = []; for (let x = 0.79; x >= -1.26; x -= 0.05) { const hh = hit([x, 0.255, s * 3], [0, 0, -s]); if (hh) sill.push(hh.p.clone().addScaledVector(hh.n, 0.0012)); }
      if (sill.length > 2) seams.push(tube(sill, 0.0017, MAT.seam));
      const hood = []; for (let x = 0.84; x <= 2.28; x += 0.05) { const sc = sectionAt(x), j = NF + NS + NG + 6; hood.push(new T.Vector3(x, sc.pts[j][1] + 0.0015, s * sc.pts[j][0] * 0.88)); }
      seams.push(tube(hood, 0.0017, MAT.seam));
      const tg = []; for (let h = 1.0; h >= 0.45; h -= 0.03) { const hh = hit([-4, h, s * 0.58], [1, 0, 0]); if (hh) tg.push(hh.p.clone().addScaledVector(hh.n, 0.0012)); }
      if (tg.length > 2) seams.push(tube(tg, 0.0017, MAT.seam));
    });
    const hf = []; for (let z = -0.62; z <= 0.62; z += 0.05) { const hh = hit([4, 0.745, z], [-1, -0.25, 0]); if (hh) hf.push(hh.p.clone().addScaledVector(hh.n, 0.0012)); }
    if (hf.length > 2) seams.push(tube(hf, 0.0017, MAT.seam));
    const tb = []; for (let z = -0.58; z <= 0.58; z += 0.05) { const hh = hit([-4, 0.45, z], [1, 0, 0]); if (hh) tb.push(hh.p.clone().addScaledVector(hh.n, 0.0012)); }
    if (tb.length > 2) seams.push(tube(tb, 0.0017, MAT.seam));
    seams.forEach(m => { m.castShadow = false; D.add(m); });
    D.traverse(m => { if (m.isMesh) m.userData.mat = m.material; });
    return D;
  }

  /* ---------- riteņi ---------- */
  function bumpTex() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 64; const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, 1024, 64); x.fillStyle = '#000';
    for (let i = 0; i < 96; i++) { const px = i * 1024 / 96; x.beginPath(); x.moveTo(px, 20); x.lineTo(px + 4, 20); x.lineTo(px + 10, 32); x.lineTo(px + 4, 44); x.lineTo(px, 44); x.lineTo(px + 6, 32); x.fill(); }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t;
  }
  let BUMP = null;
  function buildWheel(style, inch, front) {
    initMats(); if (!BUMP) BUMP = bumpTex();
    const g = new T.Group(), spin = new T.Group(); g.add(spin);
    const rr = inch * 0.0127 + 0.012, tw = front ? 0.118 : (inch >= 19 ? 0.135 : 0.118);
    const prof = [[rr, -tw + 0.012], [rr + 0.012, -tw - 0.004], [mix(rr, RW, 0.55), -tw - 0.014], [RW - 0.022, -tw + 0.002], [RW - 0.005, -tw + 0.018], [RW, -tw + 0.034]];
    [-0.07, -0.025, 0.025, 0.07].forEach(c => prof.push([RW, c - 0.008], [RW - 0.009, c - 0.006], [RW - 0.009, c + 0.006], [RW, c + 0.008]));
    prof.push([RW, tw - 0.034], [RW - 0.005, tw - 0.018], [RW - 0.022, tw - 0.002], [mix(rr, RW, 0.55), tw + 0.014], [rr + 0.012, tw + 0.004], [rr, tw - 0.012]);
    prof.sort((a, b) => 0); // ordered already
    const tm = MAT.tire.clone(); tm.bumpMap = BUMP; tm.bumpScale = 0.004;
    const tire = lathe(prof.map(p => [p[0], p[1]]), tm, 96, 'z'); spin.add(tire);
    const barrel = lathe([[rr - 0.012, -tw + 0.008], [rr - 0.018, -tw + 0.03], [rr - 0.03, -0.02], [rr - 0.03, 0.03], [rr - 0.012, tw - 0.03], [rr + 0.008, tw - 0.012], [rr + 0.006, tw - 0.002], [rr - 0.014, tw + 0.002]], MAT.rim, 72, 'z');
    spin.add(barrel);
    const face = tw - 0.022, r0 = 0.075, r1 = rr - 0.018;
    const arm = (t0, t1, w0, w1, dish) => {
      const a = new T.Vector2(Math.cos(t0) * r0, Math.sin(t0) * r0), b = new T.Vector2(Math.cos(t1) * r1, Math.sin(t1) * r1);
      const d = b.clone().sub(a).normalize(), n = new T.Vector2(-d.y, d.x), s = new T.Shape();
      s.moveTo(a.x + n.x * w0 / 2, a.y + n.y * w0 / 2); s.lineTo(b.x + n.x * w1 / 2, b.y + n.y * w1 / 2); s.lineTo(b.x - n.x * w1 / 2, b.y - n.y * w1 / 2); s.lineTo(a.x - n.x * w0 / 2, a.y - n.y * w0 / 2);
      const geo = new T.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.006, bevelSegments: 2 });
      const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getY(i)); p.setZ(i, p.getZ(i) - dish * Math.pow(clamp(1 - (r - r0) / (r1 - r0), 0, 1), 1.2)); }
      geo.computeVertexNormals(); const m = M(geo, MAT.rim); m.position.z = face - 0.03; return m;
    };
    const TAU = Math.PI * 2;
    if (style === 'multi') for (let k = 0; k < 10; k++) { const t = k / 10 * TAU; spin.add(arm(t, t + 0.05, 0.024, 0.02, 0.022)); }
    else if (style === 'double') for (let k = 0; k < 5; k++) { const t = k / 5 * TAU; spin.add(arm(t - 0.16, t - 0.07, 0.03, 0.026, 0.03), arm(t + 0.16, t + 0.07, 0.03, 0.026, 0.03)); }
    else for (let k = 0; k < 5; k++) { const t = k / 5 * TAU; spin.add(arm(t, t - 0.17, 0.034, 0.03, 0.026), arm(t, t + 0.17, 0.034, 0.03, 0.026)); }
    const hub = cyl(0.078, 0.082, 0.03, MAT.rim, 'z', 36); hub.position.z = face - 0.01; spin.add(hub);
    const cap = cyl(0.03, 0.03, 0.008, MAT.trim, 'z', 32); cap.position.z = face + 0.008; spin.add(cap);
    for (let k = 0; k < 5; k++) { const t = k / 5 * TAU + 0.6, b = cyl(0.009, 0.009, 0.012, MAT.chrome, 'z', 10); b.position.set(Math.cos(t) * 0.0605, Math.sin(t) * 0.0605, face + 0.006); spin.add(b); }
    const disc = cyl(front ? 0.174 : 0.165, front ? 0.174 : 0.165, front ? 0.032 : 0.022, MAT.disc, 'z', 64); disc.position.z = -0.03;
    const hat = cyl(0.09, 0.09, 0.05, MAT.iron, 'z', 36); hat.position.z = -0.005; spin.add(hat);
    spin.add(disc);
    const cal = M(new T.TorusGeometry(front ? 0.15 : 0.143, 0.032, 10, 24, front ? 1.0 : 0.8), MAT.caliper); cal.scale.z = front ? 1.6 : 1.2; cal.position.z = -0.03; cal.rotation.z = Math.PI * 0.62; g.add(cal);
    g.userData = { spin, tire, rim: [barrel, hub, cap], disc, cal, hat };
    return g;
  }

  /* ---------- salons ---------- */
  function buildInterior(sys, beige) {
    const L = beige ? std(0xc9b393, 0, 0.6) : MAT.leather, out = {};
    const seat = (x, z) => {
      const g = grp(x, 0, z);
      const base = rbox(0.5, 0.11, 0.5, 0.045, L); base.position.set(0, 0.47, 0); g.add(base);
      const bol = rbox(0.48, 0.05, 0.06, 0.02, L); bol.position.set(0, 0.53, 0.22); g.add(bol); const bol2 = bol.clone(); bol2.position.z = -0.22; g.add(bol2);
      const back = rbox(0.11, 0.6, 0.5, 0.045, L); back.position.set(-0.27, 0.8, 0); back.rotation.z = 0.24; g.add(back);
      const hr = rbox(0.09, 0.15, 0.26, 0.04, L); hr.position.set(-0.35, 1.18, 0); hr.rotation.z = 0.2; g.add(hr);
      const rail = rbox(0.45, 0.06, 0.36, 0.01, MAT.black); rail.position.set(0, 0.38, 0); g.add(rail);
      return g;
    };
    const sF = [seat(-0.02, -0.37), seat(-0.02, 0.37)];
    const rear = grp(-0.98, 0, 0);
    const rb = rbox(0.48, 0.12, 1.34, 0.05, L); rb.position.set(0, 0.47, 0); rear.add(rb);
    [-0.45, -0.0, 0.45].forEach((z, i) => { const b = rbox(0.11, 0.55, i === 1 ? 0.28 : 0.52, 0.045, L); b.position.set(-0.3, 0.8, z * 1.02 + (i === 1 ? 0 : (z > 0 ? 0.05 : -0.05))); b.rotation.z = 0.25; rear.add(b); });
    const dash = new T.Group();
    const d1 = rbox(0.42, 0.2, 1.5, 0.06, MAT.leather); d1.position.set(0.62, 0.86, 0); dash.add(d1);
    const d2 = rbox(0.3, 0.08, 1.48, 0.035, MAT.leather); d2.position.set(0.56, 0.99, 0); d2.rotation.z = -0.15; dash.add(d2);
    const trim = rbox(0.02, 0.035, 1.4, 0.008, MAT.satin); trim.position.set(0.41, 0.88, 0); dash.add(trim);
    const scr = rbox(0.02, 0.13, 0.27, 0.008, MAT.screen); scr.position.set(0.47, 1.06, 0.01); scr.rotation.z = 0.25; dash.add(scr);
    const clu = rbox(0.06, 0.11, 0.3, 0.02, MAT.screen); clu.position.set(0.47, 0.98, -0.37); dash.add(clu);
    const con = new T.Group();
    const c1 = rbox(0.95, 0.2, 0.22, 0.04, MAT.leather); c1.position.set(0.05, 0.52, 0); con.add(c1);
    const c2 = rbox(0.3, 0.32, 0.22, 0.04, MAT.leather); c2.position.set(0.45, 0.66, 0); con.add(c2);
    const knob = cyl(0.03, 0.033, 0.02, MAT.satin, 'y', 32); knob.position.set(-0.04, 0.635, 0.0); con.add(knob);
    const sel = rbox(0.09, 0.07, 0.05, 0.02, MAT.black); sel.position.set(0.08, 0.65, 0); con.add(sel);
    const floor = rbox(2.6, 0.02, 1.5, 0.005, MAT.carpet); floor.position.set(-0.35, 0.3, 0);
    const boot = rbox(0.95, 0.02, 1.2, 0.005, MAT.carpet); boot.position.set(-1.82, 0.62, 0);
    const blind = rbox(0.12, 0.05, 1.1, 0.02, MAT.black); blind.position.set(-1.38, 0.98, 0);
    part(sys, 'Priekšējie sēdekļi', 'Elektriski regulējami komforta sēdekļi ar sānu atbalstu un galvas balstiem.', 2, sF, [0, 0.35, 0]);
    sF.forEach((s, i) => exs(s, 0, 0.4, i ? 0.35 : -0.35));
    part(sys, 'Aizmugurējais sēdeklis', 'Dalāma atzveltne (40:20:40 vai 60:40), nolokot bagāžnieks pieaug līdz 1670 l.', 1, rear, [-0.15, 0.45, 0]);
    part(sys, 'Instrumentu panelis', 'Panelis ar 10,2" iDrive displeju un mēraparātu bloku.', 1, dash, [0.35, 0.35, 0]);
    part(sys, 'Centrālā konsole un iDrive kontrolieris', 'Pārnesumu selektors, iDrive rotējošais kontrolieris un roku balsts.', 1, con, [0, 0.55, 0]);
    part(sys, 'Grīdas paklājs un skaņas izolācija', 'Salona grīda ar izolācijas paklājiem.', 1, floor, [0, -0.2, 0]);
    part(sys, 'Bagāžnieka grīda un aizkars', 'Pacelams bagāžnieka grīdas panelis un ritināms nodalījuma aizkars.', 1, [boot, blind], [-0.35, 0.35, 0]);
  }

  /* ---------- dzinējs ---------- */
  const ENG_X0 = 1.06;
  function buildEngine(sys, v) {
    const n = v.cyl, V8 = n === 8, pitch = V8 ? 0.098 : 0.091, rows = V8 ? 4 : n, Lc = rows * pitch + 0.11;
    const E = grp(ENG_X0 + Lc / 2 + 0.035, 0.42, 0); E.rotation.x = V8 ? 0 : 0.32; sys.group.add(E);
    sys.focus = { c: [ENG_X0 + Lc / 2, 0.62, 0], d: 2.6 };
    const block = rbox(Lc, 0.33, V8 ? 0.44 : 0.25, 0.03, MAT.cast); block.position.y = 0.13;
    for (let i = 0; i < rows; i++) { const rib = rbox(0.012, 0.22, V8 ? 0.46 : 0.27, 0.005, MAT.cast); rib.position.set(-Lc / 2 + 0.07 + i * pitch + pitch / 2, 0.1, 0); block.add(rib.translateY(-0.13)); }
    const pan = rbox(Lc * 0.92, 0.11, V8 ? 0.36 : 0.27, 0.025, MAT.alu); pan.position.y = -0.1;
    const fins = []; for (let i = 0; i < 7; i++) { const f = rbox(Lc * 0.8, 0.008, 0.008, 0.003, MAT.alu); f.position.set(0, -0.04 + i * 0.005 - 0.03, (i - 3) * 0.035); fins.push(f); }
    fins.forEach(f => pan.add(f));
    part(sys, 'Motora bloks', `${v.code}: ${V8 ? 'V8, 90° leņķis' : (n === 4 ? 'rindas 4 cilindri' : 'rindas 6 cilindri')}, alumīnija bloks ar čuguna čaulām. Darba tilpums ${v.cc} cm³.`, 1, block, [0, 0, 0], E);
    part(sys, 'Eļļas vācele', 'Alumīnija vācele ar eļļas līmeņa sensoru; eļļas maiņa ik ~15 000–25 000 km (Longlife-04 / Longlife-01).', 1, pan, [0, -0.32, 0], E);
    // kloķvārpsta, virzuļi
    const crank = new T.Group();
    crank.add(cyl(0.028, 0.028, Lc + 0.04, MAT.steel, 'x', 20));
    const pistons = [], rods = [];
    const banks = V8 ? [-0.785, 0.785] : [0];
    for (let i = 0; i < rows; i++) {
      const x = -Lc / 2 + 0.065 + i * pitch + pitch / 2, ph = (V8 ? [0, 1, 1, 0][i] : (n === 4 ? [0, 1, 1, 0][i] : [0, 2, 1, 1, 2, 0][i])) * 2.094;
      const cw = rbox(0.022, 0.11, 0.12, 0.02, MAT.steel); cw.position.set(x - 0.02, -0.03 * Math.cos(ph), 0); cw.rotation.x = ph; crank.add(cw);
      const pinY = 0.045 * Math.cos(ph), pinZ = 0.045 * Math.sin(ph);
      const pin = cyl(0.022, 0.022, 0.04, MAT.steel, 'x', 16); pin.position.set(x + 0.01, pinY, pinZ); crank.add(pin);
      banks.forEach((b, bi) => {
        const py = 0.19 + 0.04 * Math.cos(ph + bi), dir = new T.Vector3(0, Math.cos(b), Math.sin(b));
        const p = cyl(V8 ? 0.044 : 0.042, V8 ? 0.044 : 0.042, 0.065, MAT.alu, 'y', 28);
        p.position.copy(dir.clone().multiplyScalar(py)).setX(x + (V8 ? (bi ? 0.022 : -0.022) : 0)); p.rotation.x = b;
        const ring = cyl(0.0425, 0.0425, 0.004, MAT.iron, 'y', 28); ring.position.y = 0.02; p.add(ring);
        pistons.push(exs(p, 0, 0.3 * Math.cos(b) + (V8 ? 0.2 : 0), 0.3 * Math.sin(b) * 1.6));
        const r = between([x + (V8 ? (bi ? 0.022 : -0.022) : 0), pinY, pinZ], [p.position.x, p.position.y, p.position.z], 0.011, MAT.steel, 8);
        rods.push(exs(r, 0, 0.18 * Math.cos(b) + (V8 ? 0.1 : 0), 0.18 * Math.sin(b) * 1.6));
      });
    }
    part(sys, 'Kloķvārpsta', `Kalta tērauda kloķvārpsta ar ${V8 ? 5 : n + 1} pamatgultņiem un pretsvariem.`, 1, crank, [0, -0.2, 0], E);
    part(sys, 'Virzuļi ar virzuļu gredzeniem', `Kalti alumīnija virzuļi, ${v.fuel === 'd' ? 'ar dzesēšanas kanālu un sadegšanas iedobi' : 'ar plakanu galvu tiešajai iesmidzināšanai'}.`, n, pistons, [0, 0.3, 0], E);
    part(sys, 'Klaņi', 'Lūzumdalīti kalti klaņi ar gultņu ieliktņiem.', n, rods, [0, 0.18, 0], E);
    // galva(s)
    const heads = [], covers = [], cams = [], injectors = [];
    banks.forEach((b, bi) => {
      const hg = grp(0, 0, 0); hg.rotation.x = b;
      const off = V8 ? 0.36 : 0.37;
      const head = rbox(Lc, 0.11, V8 ? 0.2 : 0.25, 0.02, MAT.alu); head.position.y = off; hg.add(head);
      const cov = rbox(Lc * 0.96, 0.07, V8 ? 0.18 : 0.21, 0.03, MAT.black); cov.position.y = off + 0.085;
      const cam1 = cyl(0.016, 0.016, Lc * 0.95, MAT.steel, 'x', 12), cam2 = cam1.clone();
      cam1.position.set(0, off + 0.04, -0.05); cam2.position.set(0, off + 0.04, 0.05);
      for (let i = 0; i < rows * 2; i++) { const lobe = M(new T.CylinderGeometry(0.022, 0.022, 0.012, 3), MAT.steel); lobe.rotation.z = Math.PI / 2; lobe.position.x = -Lc / 2 + 0.07 + i * pitch / 2; cam1.add(lobe.clone()); cam2.add(lobe); }
      hg.add(cov, cam1, cam2);
      for (let i = 0; i < rows; i++) { const inj = cyl(0.011, 0.008, 0.11, v.fuel === 'd' ? MAT.steel : MAT.black, 'y', 10); inj.position.set(-Lc / 2 + 0.065 + i * pitch + pitch / 2, off + 0.11, 0); hg.add(inj); injectors.push(exs(inj, 0, 0.78, 0)); }
      E.add(hg);
      heads.push(exs(head, 0, 0.4, 0)); covers.push(exs(cov, 0, 0.92, 0)); cams.push(exs(cam1, 0, 0.6, -0.05), exs(cam2, 0, 0.6, 0.05));
      head.userData.ex = new T.Vector3(0, 0.4, 0);
    });
    part(sys, V8 ? 'Cilindru galvas' : 'Cilindru galva', `Alumīnija galva ar 4 vārstiem uz cilindru${v.fuel === 'p' ? ' un Valvetronic mainīgo vārstu gājienu' : ''}.`, banks.length, heads, [0, 0.4, 0]);
    part(sys, 'Sadales vārpstas', `Divas virsējās sadales vārpstas katrai galvai (DOHC)${v.fuel === 'p' ? ', Double-VANOS fāzu regulēšana' : ''}.`, cams.length, cams, [0, 0.6, 0]);
    part(sys, v.fuel === 'd' ? 'Common-rail sprauslas' : 'Tiešās iesmidzināšanas sprauslas', v.fuel === 'd' ? 'Pjezo vai solenoīda sprauslas ar spiedienu līdz 1800–2000 bar.' : 'Pjezo sprauslas ar iesmidzināšanu tieši cilindrā (līdz 200 bar).', n, injectors, [0, 0.78, 0]);
    part(sys, 'Vārstu vāks', 'Plastmasas vāks ar integrētu kartera ventilācijas separatoru.', banks.length, covers, [0, 0.92, 0]);
    // ieplūde
    const inT = new T.Group();
    const plen = rbox(Lc * 0.85, 0.09, 0.09, 0.035, MAT.black); plen.position.set(0, 0.33, V8 ? -0.33 : -0.24); inT.add(plen);
    for (let i = 0; i < rows; i++) { const x = -Lc / 2 + 0.065 + i * pitch + pitch / 2; inT.add(tube([[x, 0.36, V8 ? -0.3 : -0.2], [x, 0.4, V8 ? -0.22 : -0.15], [x, 0.38, V8 ? -0.12 : -0.12]], 0.022, MAT.black)); }
    if (V8) { const i2 = inT.clone(); i2.scale.z = -1; inT.add(i2); }
    part(sys, 'Ieplūdes kolektors', v.fuel === 'd' ? 'Plastmasas kolektors ar virpuļvārstiem un EGR ievadu.' : 'Plastmasas ieplūdes kolektors ar droseļvārstu.', 1, inT, [0, 0.1, -0.35], E);
    // izplūde un turbo
    const exT = new T.Group(), tz = V8 ? 0 : 0.22, ty = V8 ? 0.5 : 0.18;
    for (let i = 0; i < rows; i++) { const x = -Lc / 2 + 0.065 + i * pitch + pitch / 2; if (!V8) exT.add(tube([[x, 0.33, 0.13], [x, 0.3, 0.19], [mix(x, 0, 0.5), 0.24, 0.22]], 0.018, MAT.heat)); }
    if (!V8) exT.add(tube([[-Lc / 2 + 0.06, 0.24, 0.22], [Lc / 2 - 0.06, 0.24, 0.22]], 0.026, MAT.heat));
    const turbos = [];
    const turbo = (x, y, z) => { const t = new T.Group(); t.position.set(x, y, z); const vol = M(new T.TorusGeometry(0.055, 0.03, 12, 28, 5.4), MAT.heat); t.add(vol); const comp = M(new T.TorusGeometry(0.06, 0.03, 12, 28, 5.4), MAT.alu); comp.position.z = 0.0; comp.position.x = 0.09; comp.rotation.y = Math.PI / 2; vol.rotation.y = Math.PI / 2; t.add(comp); const sh = cyl(0.03, 0.03, 0.09, MAT.cast, 'x', 16); sh.position.x = 0.045; t.add(sh); return t; };
    if (V8) { turbos.push(turbo(-0.12, 0.42, -0.06), turbo(0.08, 0.42, 0.06)); }
    else { turbos.push(turbo(-0.12, ty, tz + 0.06)); if (v.twin) turbos.push(turbo(0.1, ty - 0.02, tz + 0.08)); }
    part(sys, 'Izplūdes kolektors', 'Čuguna / tērauda izplūdes kolektors ar siltumizolāciju.', banks.length, exT, [0, 0.05, 0.35], E);
    part(sys, turbos.length > 1 ? 'Turbokompresori' : 'Turbokompresors', v.turbo, turbos.length, turbos, [0, 0.25, 0.45], E);
    // priekšējā piedziņa
    const fx = Lc / 2 + 0.03, acc = new T.Group();
    const pul = (y, z, r) => { const p = cyl(r, r, 0.03, MAT.iron, 'x', 32); p.position.set(fx, y, z); acc.add(p); return [y, z, r]; };
    const P = [pul(0, 0, 0.09), pul(0.18, -0.16, 0.035), pul(-0.02, 0.18, 0.06), pul(0.25, 0.02, 0.04), pul(0.12, 0.13, 0.03)];
    const bp = []; [[0, 0, 0.09], [0.18, -0.16, 0.035], [0.25, 0.02, 0.04], [0.12, 0.13, 0.03], [-0.02, 0.18, 0.06]].forEach(([y, z, r]) => { const a = Math.atan2(y, z); bp.push([fx, y + Math.sin(a) * r, z + Math.cos(a) * r]); });
    const belt = tube([[fx, -0.09, 0], [fx, 0.17, -0.2], [fx, 0.29, 0.02], [fx, 0.15, 0.16], [fx, 0.0, 0.245], [fx, -0.08, 0.1]], 0.008, MAT.rubber, true);
    const alt = cyl(0.068, 0.068, 0.15, MAT.alu, 'x', 28); alt.position.set(fx - 0.09, 0.18, -0.16);
    const ac = cyl(0.06, 0.06, 0.16, MAT.alu, 'x', 28); ac.position.set(fx - 0.09, -0.02, 0.18);
    part(sys, 'Piedziņas siksna un skriemeļi', 'Daudzķīļu siksna ar automātisko spriegotāju, vērpes svārstību slāpētājs uz kloķvārpstas.', 1, [acc, belt], [0.3, 0, 0], E);
    part(sys, 'Ģenerators', 'Ar šķidrumu vai gaisu dzesēts ģenerators, 150–180 A.', 1, alt, [0.25, 0.1, -0.25], E);
    part(sys, 'Kondicioniera kompresors', 'Mainīga darba tilpuma kompresors ar elektromagnētisku sajūgu.', 1, ac, [0.25, -0.05, 0.25], E);
    // ķēde un spararats
    const rearChain = v.chainRear;
    const chain = rbox(0.03, 0.42, V8 ? 0.42 : 0.26, 0.02, MAT.alu); chain.position.set(rearChain ? -Lc / 2 - 0.005 : Lc / 2 + 0.005, 0.15, 0);
    const chainLoop = tube([[0, -0.0, 0], [0, 0.35, -0.05], [0, 0.35, 0.05]], 0.006, MAT.steel, true); chainLoop.position.x = rearChain ? -Lc / 2 - 0.025 : Lc / 2 + 0.025;
    part(sys, 'Sadales ķēde un vāks', rearChain ? 'Sadales ķēde atrodas motora aizmugurē pie pārnesumkārbas; nomaiņai parasti jāizņem motors. N47 motoriem ķēdes stiepšanās ir zināma problēma.' : 'Sadales ķēde ar hidraulisko spriegotāju motora priekšpusē.', 1, [chain, chainLoop], [rearChain ? -0.3 : 0.4, 0.1, 0], E);
    const fly = cyl(0.15, 0.15, 0.035, MAT.steel, 'x', 48); fly.position.set(-Lc / 2 - 0.035, 0, 0);
    const ringG = M(new T.TorusGeometry(0.15, 0.008, 6, 64), MAT.iron); ringG.rotation.y = Math.PI / 2; fly.add(ringG);
    part(sys, 'Divmasu spararats', 'Slāpē kloķvārpstas vērpes svārstības; dīzeļmotoriem ar lielu nobraukumu bieži nolietojas.', 1, fly, [-0.12, -0.25, 0], E);
    const filt = cyl(0.04, 0.04, 0.12, MAT.black, 'y', 20); filt.position.set(Lc / 2 - 0.12, 0.35, V8 ? -0.25 : -0.16);
    part(sys, 'Eļļas filtra korpuss', 'Augšpusē novietots filtra korpuss ar maināmu papīra elementu.', 1, filt, [0, 0.5, -0.2], E);
    const ecov = rbox(Lc * 0.92, 0.035, V8 ? 0.5 : 0.34, 0.016, MAT.black); ecov.position.set(0, V8 ? 0.6 : 0.5, 0);
    for (let i = -3; i <= 3; i++) { const r = rbox(Lc * 0.8, 0.012, 0.01, 0.004, MAT.trim); r.position.set(0, 0.018, i * 0.04); ecov.add(r); }
    part(sys, 'Dekoratīvais motora pārsegs', 'Skaņu slāpējošs plastmasas pārsegs.', 1, ecov, [0, 1.15, 0], E);
    // gaisa filtrs
    const box = rbox(0.34, 0.14, 0.28, 0.04, MAT.black); box.position.set(ENG_X0 + Lc + 0.02, 0.73, -0.48);
    const duct = tube([[ENG_X0 + Lc - 0.1, 0.72, -0.4], [ENG_X0 + Lc * 0.5, 0.72, -0.32], [ENG_X0 + Lc * 0.4, 0.68, -0.2]], 0.04, MAT.black);
    part(sys, 'Gaisa filtra korpuss un ieplūdes caurule', 'Sausais gaisa filtrs ar masas gaisa plūsmas mērītāju (HFM).', 1, [box, duct], [0.1, 0.35, -0.3]);
    return Lc;
  }

  /* ---------- pārnesumkārba ---------- */
  function buildGearbox(sys, v) {
    const G = grp(0, 0.40, 0); sys.group.add(G); const AT = v.gear !== 'MT';
    sys.focus = { c: [0.6, 0.45, 0], d: 2.2 };
    const caseM = lathe([[0.001, 1.05], [0.205, 1.05], [0.2, 0.98], [0.17, 0.9], [0.145, 0.8], [0.138, 0.6], [0.13, 0.45], [0.105, 0.38], [0.07, 0.33], [0.06, 0.2], [0.05, 0.16], [0.001, 0.16]].map(p => [p[0], p[1]]), MAT.cast, 48);
    caseM.rotation.z = -Math.PI / 2; caseM.position.x = 0;
    const ribs = []; for (let i = 0; i < 8; i++) { const r = M(new T.TorusGeometry(0.14 - i * 0.002, 0.006, 6, 40), MAT.cast); r.rotation.y = Math.PI / 2; r.position.x = 0.82 - i * 0.055; ribs.push(r); }
    const housing = new T.Group(); housing.add(caseM, ...ribs);
    part(sys, AT ? 'Pārnesumkārbas korpuss (ZF 8HP)' : 'Pārnesumkārbas korpuss (6 pak. manuālā)', AT ? '8 pakāpju hidromehāniskais automāts ar 4 planetārajiem pārvadiem un 5 pārslēgšanas elementiem.' : '6 pakāpju manuālā pārnesumkārba ar sinhronizatoriem visos pārnesumos.', 1, housing, [0, 0, 0], G);
    const tc = M(new T.TorusGeometry(0.12, 0.045, 16, 40), AT ? MAT.steel : MAT.iron); tc.rotation.y = Math.PI / 2; tc.position.x = 0.98;
    if (!AT) { tc.geometry = new T.CylinderGeometry(0.12, 0.12, 0.03, 40); tc.geometry.rotateZ(-Math.PI / 2); tc.rotation.y = 0; }
    part(sys, AT ? 'Hidrotransformators' : 'Sajūga komplekts', AT ? 'Hidrotransformators ar bloķēšanas sajūgu un vērpes slāpētāju.' : 'Sajūga disks, spiedējdisks un izspiedējgultnis.', 1, tc, [0.0, -0.45, 0.0], G);
    const sets = []; for (let i = 0; i < 4; i++) { const s = new T.Group(); const ring = M(new T.TorusGeometry(0.095, 0.014, 10, 40), MAT.steel); ring.rotation.y = Math.PI / 2; s.add(ring); for (let k = 0; k < 4; k++) { const pl = cyl(0.025, 0.025, 0.03, MAT.alu, 'x', 16); const a = k / 4 * Math.PI * 2; pl.position.set(0, Math.cos(a) * 0.055, Math.sin(a) * 0.055); s.add(pl); } s.add(cyl(0.025, 0.025, 0.035, MAT.steel, 'x', 16)); s.position.x = 0.82 - i * 0.11; sets.push(exs(s, 0, -0.35, 0.3 + i * 0.12)); }
    part(sys, AT ? 'Planetāro pārvadu komplekts' : 'Pārnesumu vārpstas ar zobratiem', AT ? '4 planetārie pārvadi; 8 pārnesumi ar tikai 2 atvērtiem pārslēgšanas elementiem katrā pakāpē.' : 'Primārā, sekundārā un starpvārpsta ar 6+R zobratu pāriem.', 4, sets, [0, -0.35, 0.3], G);
    const mech = rbox(0.38, 0.06, 0.2, 0.02, MAT.alu); mech.position.set(0.62, -0.15, 0);
    part(sys, AT ? 'Mehatronikas bloks' : 'Pārslēgšanas mehānisms', AT ? 'Elektrohidrauliskā vadība ar integrētu vadības bloku (EGS).' : 'Pārslēgšanas mehānisms ar troses piedziņu.', 1, mech, [0, -0.55, 0], G);
    const pan = rbox(0.42, 0.04, 0.24, 0.015, MAT.black); pan.position.set(0.62, -0.19, 0);
    part(sys, AT ? 'Eļļas vācele ar filtru' : 'Kārbas eļļas noliešanas aizgrieznis', AT ? 'Plastmasas vācele ar integrētu filtru; ieteicama ATF maiņa ik 60–80 tūkst. km.' : 'Pārbaudes un noliešanas aizgriežņi.', 1, pan, [0, -0.75, 0], G);
    const fl = cyl(0.06, 0.06, 0.02, MAT.steel, 'x', 24); fl.position.set(0.15, 0, 0);
    part(sys, 'Izejas vārpstas atloks', 'Atloks kardānvārpstas elastīgajam savienojumam.', 1, fl, [-0.2, 0, 0], G);
  }

  /* ---------- kardāns un tilti ---------- */
  function buildDriveline(sys, v) {
    sys.focus = { c: [-0.5, 0.35, 0], d: 3.4 };
    const y0 = 0.40, y1 = 0.33;
    const flex = M(new T.TorusGeometry(0.055, 0.02, 10, 24), MAT.rubber); flex.rotation.y = Math.PI / 2; flex.position.set(0.12, y0, 0);
    const t1 = between([0.11, y0, 0], [-0.55, mix(y0, y1, 0.5), 0], 0.036, MAT.steel, 20);
    const cb = rbox(0.06, 0.08, 0.2, 0.02, MAT.rubber); cb.position.set(-0.56, mix(y0, y1, 0.5), 0);
    const t2 = between([-0.57, mix(y0, y1, 0.5), 0], [XR + 0.17, y1, 0], 0.04, MAT.steel, 20);
    const uj = M(new T.SphereGeometry(0.045, 16, 12), MAT.iron); uj.position.set(XR + 0.17, y1, 0);
    part(sys, 'Elastīgais savienojums (Hardy disks)', 'Gumijas disks starp kārbu un kardānu slāpē triecienus.', 1, flex, [0.15, -0.15, 0]);
    part(sys, 'Kardānvārpsta, priekšējā daļa', 'Divdaļīga tērauda kardānvārpsta.', 1, t1, [0, -0.28, 0]);
    part(sys, 'Kardāna centrālais balsts', 'Starpgultnis ar gumijas balstu; nolietojoties rada vibrāciju.', 1, cb, [0, -0.4, 0]);
    part(sys, 'Kardānvārpsta, aizmugurējā daļa', 'Ar šarnīru savienojumu pie diferenciāļa.', 1, [t2, uj], [0, -0.28, 0]);
    const diff = new T.Group(); diff.position.set(XR + 0.03, y1, 0);
    diff.add(M(new T.SphereGeometry(0.13, 28, 20), MAT.cast));
    const cover = cyl(0.12, 0.12, 0.05, MAT.cast, 'x', 32); cover.position.x = -0.1; diff.add(cover);
    for (let i = 0; i < 6; i++) { const f = rbox(0.06, 0.008, 0.2, 0.003, MAT.cast); f.position.set(-0.14, -0.06 + i * 0.025, 0); diff.add(f); }
    [-1, 1].forEach(s => { const a = cyl(0.06, 0.07, 0.08, MAT.cast, 'z', 24); a.position.z = s * 0.13; diff.add(a); });
    part(sys, 'Pakaļējā tilta diferenciālis', `Galvenais pārvads ar pārnesuma skaitli ~${v.axle}. Alumīnija korpuss ar dzesēšanas ribām.`, 1, diff, [0, -0.25, 0]);
    const hs = [];
    [-1, 1].forEach(s => {
      const g = new T.Group();
      g.add(between([XR + 0.03, y1 - 0.01, s * 0.2], [XR, RW, s * (TR - 0.13)], 0.022, MAT.steel, 12));
      const b1 = cyl(0.04, 0.055, 0.1, MAT.rubber, 'z', 16); b1.position.set(XR + 0.025, y1, s * 0.25); if (s < 0) b1.rotation.x = Math.PI; g.add(b1);
      const b2 = cyl(0.055, 0.04, 0.1, MAT.rubber, 'z', 16); b2.position.set(XR, RW, s * (TR - 0.17)); if (s < 0) b2.rotation.x = Math.PI; g.add(b2);
      hs.push(exs(g, 0, -0.1, s * 0.3));
    });
    part(sys, 'Pusasis ar homokinētiskajiem šarnīriem', 'Pusasis ar CV šarnīriem un aizsargputekļsargiem.', 2, hs, [0, -0.1, 0.3]);
    if (v.xdrive) {
      const tcase = rbox(0.24, 0.24, 0.2, 0.04, MAT.cast); tcase.position.set(0.24, 0.40, -0.12);
      const fps = between([0.30, 0.33, -0.16], [XF - 0.05, 0.31, -0.16], 0.03, MAT.steel, 16);
      const fdiff = M(new T.SphereGeometry(0.09, 20, 16), MAT.cast); fdiff.position.set(XF - 0.02, 0.32, -0.12);
      const fhs = [-1, 1].map(s => exs(between([XF - 0.02, 0.32, -0.12 + s * 0.08], [XF, RW, s * (TF - 0.13)], 0.02, MAT.steel, 12), 0, -0.1, s * 0.3));
      part(sys, 'Sadales kārba (xDrive)', 'Elektroniski vadīts daudzdisku sajūgs sadala griezes momentu starp asīm (pamatā 40:60).', 1, tcase, [0, -0.3, -0.3]);
      part(sys, 'Priekšējā kardānvārpsta un diferenciālis', 'Priekšējās ass piedziņa xDrive versijām.', 1, [fps, fdiff], [0, -0.35, 0]);
      part(sys, 'Priekšējās pusasis', 'Iet caur motora eļļas vāceli / blakus tai.', 2, fhs, [0, -0.1, 0.3]);
    }
  }

  /* ---------- piekare ---------- */
  function buildFrontAxle(sys) {
    sys.focus = { c: [XF, 0.42, 0], d: 2.6 };
    const sub = new T.Group();
    sub.add(between([XF + 0.05, 0.2, -0.42], [XF + 0.05, 0.2, 0.42], 0.035, MAT.alu, 16), between([XF + 0.38, 0.22, -0.34], [XF + 0.38, 0.22, 0.34], 0.03, MAT.alu, 16));
    [-1, 1].forEach(s => sub.add(between([XF + 0.05, 0.2, s * 0.42], [XF + 0.38, 0.22, s * 0.34], 0.03, MAT.alu, 12)));
    part(sys, 'Priekšējās ass nesējs', 'Alumīnija apakšrāmis, pie kura stiprināta piekare un stūres mehānisms.', 1, sub, [0, -0.35, 0]);
    const lo = [], ts = [], up = [], kn = [], st = [], hb = [];
    [-1, 1].forEach(s => {
      lo.push(exs(between([XF + 0.02, 0.18, s * 0.69], [XF + 0.05, 0.2, s * 0.38], 0.018, MAT.alu, 12), 0, -0.15, s * 0.25));
      ts.push(exs(between([XF + 0.0, 0.19, s * 0.66], [XF + 0.38, 0.22, s * 0.36], 0.016, MAT.alu, 12), 0.1, -0.15, s * 0.25));
      const u = new T.Group(); u.add(between([XF, 0.6, s * 0.64], [XF + 0.14, 0.64, s * 0.44], 0.014, MAT.alu, 10), between([XF, 0.6, s * 0.64], [XF - 0.16, 0.64, s * 0.46], 0.014, MAT.alu, 10));
      up.push(exs(u, 0, 0.28, s * 0.25));
      const k = new T.Group(); k.add(between([XF + 0.01, 0.18, s * 0.69], [XF, 0.6, s * 0.65], 0.03, MAT.alu, 12)); const kb = rbox(0.12, 0.14, 0.06, 0.02, MAT.alu); kb.position.set(XF, RW, s * 0.69); k.add(kb);
      kn.push(exs(k, 0, 0, s * 0.4));
      const sg = new T.Group(); sg.position.set(XF - 0.03, 0.52, s * 0.55); sg.rotation.x = s * 0.12;
      sg.add(cyl(0.025, 0.025, 0.5, MAT.black, 'y', 16)); const sp = coil(0.07, 0.24, 6, 0.011, MAT.red); sp.position.y = 0.06; sg.add(sp);
      const top = cyl(0.08, 0.08, 0.025, MAT.alu, 'y', 24); top.position.y = 0.22; sg.add(top);
      st.push(exs(sg, 0, 0.45, s * 0.15));
      const h = cyl(0.065, 0.065, 0.06, MAT.steel, 'z', 24); h.position.set(XF, RW, s * 0.73); hb.push(exs(h, 0, 0, s * 0.55));
    });
    part(sys, 'Apakšējās šķērssviras', 'Alumīnija sviras; dubulto šķērssviru ass ar augstu novietotu augšējo sviru.', 2, lo, [0, -0.15, 0.25]);
    part(sys, 'Stiepes statņi', 'Hidrauliski slāpēti bukses; nolietojoties rada klaudzienu bremzējot.', 2, ts, [0.1, -0.15, 0.25]);
    part(sys, 'Augšējās šķērssviras', 'Kaltas alumīnija A veida sviras.', 2, up, [0, 0.28, 0.25]);
    part(sys, 'Grozāmie šarnīri (riteņu nesēji)', 'Alumīnija lējums ar rumbas gultni un ABS sensoru.', 2, kn, [0, 0, 0.4]);
    part(sys, 'Amortizatoru statņi ar atsperēm', 'Gāzes amortizatori ar spirālveida atsperēm; opcija: adaptīvie (VDC).', 2, st, [0, 0.45, 0.15]);
    part(sys, 'Rumbas gultņi', 'Hermētiski gultņu mezgli ar integrētu ABS impulsu gredzenu.', 2, hb, [0, 0, 0.55]);
    const bar = tube([[XF + 0.2, 0.3, -0.6], [XF + 0.28, 0.26, -0.4], [XF + 0.28, 0.26, 0.4], [XF + 0.2, 0.3, 0.6]], 0.014, MAT.black);
    part(sys, 'Stabilizators ar stiepņiem', 'Šķērsstabilitātes stienis; Dynamic Drive versijām aktīvs.', 1, bar, [0.3, -0.1, 0]);
  }
  function buildRearAxle(sys) {
    sys.focus = { c: [XR, 0.4, 0], d: 2.6 };
    const sub = new T.Group();
    sub.add(between([XR + 0.22, 0.26, -0.45], [XR + 0.22, 0.26, 0.45], 0.035, MAT.steel, 16), between([XR - 0.2, 0.26, -0.45], [XR - 0.2, 0.26, 0.45], 0.035, MAT.steel, 16));
    [-1, 1].forEach(s => sub.add(between([XR + 0.22, 0.26, s * 0.45], [XR - 0.2, 0.26, s * 0.45], 0.035, MAT.steel, 12)));
    part(sys, 'Aizmugurējās ass nesējs', 'Tērauda apakšrāmis ar elastīgiem stiprinājumiem pie virsbūves.', 1, sub, [0, -0.35, 0]);
    const up = [], lo = [], il = [], tl = [], as = [], dm = [], wc = [];
    [-1, 1].forEach(s => {
      const u = new T.Group(); u.add(between([XR, 0.55, s * 0.67], [XR + 0.13, 0.5, s * 0.38], 0.014, MAT.alu, 10), between([XR, 0.55, s * 0.67], [XR - 0.1, 0.5, s * 0.4], 0.014, MAT.alu, 10)); up.push(exs(u, 0, 0.3, s * 0.2));
      const l = new T.Group(); l.add(between([XR - 0.02, 0.17, s * 0.7], [XR + 0.16, 0.24, s * 0.32], 0.022, MAT.alu, 12), between([XR - 0.02, 0.17, s * 0.7], [XR - 0.14, 0.24, s * 0.34], 0.022, MAT.alu, 12)); const pad = cyl(0.08, 0.08, 0.02, MAT.alu, 'y', 24); pad.position.set(XR - 0.06, 0.22, s * 0.52); l.add(pad); lo.push(exs(l, 0, -0.25, s * 0.2));
      il.push(exs(between([XR - 0.13, 0.16, s * 0.66], [XR - 0.13, 0.32, s * 0.68], 0.012, MAT.steel, 10), -0.1, -0.1, s * 0.35));
      tl.push(exs(between([XR + 0.16, 0.26, s * 0.66], [XR + 0.18, 0.27, s * 0.32], 0.011, MAT.steel, 10), 0.15, -0.05, s * 0.2));
      const a = new T.Group(); a.position.set(XR - 0.06, 0.36, s * 0.52); const bel = lathe([[0.001, -0.12], [0.06, -0.12], [0.075, -0.07], [0.08, 0], [0.075, 0.07], [0.06, 0.12], [0.001, 0.12]], MAT.rubber, 32); a.add(bel); const cp = cyl(0.065, 0.065, 0.02, MAT.alu, 'y', 24); cp.position.y = 0.13; a.add(cp); as.push(exs(a, 0, 0.4, s * 0.1));
      const d = new T.Group(); d.add(between([XR + 0.07, 0.2, s * 0.62], [XR + 0.04, 0.68, s * 0.56], 0.022, MAT.black, 14)); const bb = cyl(0.03, 0.03, 0.18, MAT.steel, 'y', 14); bb.position.set(XR + 0.045, 0.6, s * 0.57); d.add(bb); dm.push(exs(d, 0.1, 0.35, s * 0.15));
      const c = new T.Group(); c.add(between([XR, 0.15, s * 0.7], [XR, 0.56, s * 0.67], 0.03, MAT.alu, 12)); const hub = cyl(0.07, 0.07, 0.07, MAT.steel, 'z', 24); hub.position.set(XR, RW, s * 0.72); c.add(hub); wc.push(exs(c, 0, 0, s * 0.45));
    });
    part(sys, 'Augšējās šķērssviras', 'Integral-V piecu sviru ass augšējās vadsviras.', 2, up, [0, 0.3, 0.2]);
    part(sys, 'Apakšējās šķērssviras', 'Alumīnija vadsviras ar pneimoatsperes balstu.', 2, lo, [0, -0.25, 0.2]);
    part(sys, 'Integrālie posmi', 'Īsas vertikālas sviras, kas savieno riteņa nesēju ar apakšējo sviru (Integral-V princips).', 2, il, [-0.1, -0.1, 0.35]);
    part(sys, 'Sašķiebuma stieņi', 'Regulē riteņu sakritību (toe).', 2, tl, [0.15, -0.05, 0.2]);
    part(sys, 'Pneimoatsperes (līmeņa regulēšana)', 'F11 standarta aprīkojums: pašregulējoša aizmugures pneimopiekare uztur vienādu klīrensu ar jebkuru noslodzi. Biežākā kļūme: plīstoši gumijas maisi.', 2, as, [0, 0.4, 0.1]);
    part(sys, 'Amortizatori', 'Atsevišķi no atsperēm novietoti gāzes amortizatori.', 2, dm, [0.1, 0.35, 0.15]);
    part(sys, 'Riteņu nesēji ar rumbām', 'Ar rumbas gultni un ABS sensoru.', 2, wc, [0, 0, 0.45]);
    const bar = tube([[XR + 0.22, 0.3, -0.62], [XR + 0.3, 0.28, -0.4], [XR + 0.3, 0.28, 0.4], [XR + 0.22, 0.3, 0.62]], 0.012, MAT.black);
    const comp = rbox(0.18, 0.08, 0.12, 0.02, MAT.black); comp.position.set(-2.05, 0.3, -0.45);
    part(sys, 'Stabilizators', 'Aizmugurējais šķērsstabilitātes stienis.', 1, bar, [0.3, -0.1, 0]);
    part(sys, 'Pneimosistēmas kompresors', 'Elektriskais kompresors ar vārstu bloku un gaisa sausinātāju.', 1, comp, [-0.2, 0.2, -0.2]);
  }

  /* ---------- bremzes, stūre, izplūde, degviela, dzesēšana, elektrība ---------- */
  function buildBrakes(sys, wheels) {
    sys.focus = { c: [0.2, 0.5, 0], d: 4.6 };
    const fd = [], fc = [], rd = [], rc = [];
    wheels.forEach(w => { const u = w.userData, s = Math.sign(w.position.z), f = w.position.x > 0; (f ? fd : rd).push(exs(u.disc, 0, 0, -0.25)); (f ? fc : rc).push(exs(u.cal, 0, 0.12, -0.12)); u.hat.userData.skip = true; });
    part(sys, 'Priekšējie bremžu diski', 'Vēdināmi diski; biezums un diametrs atkarīgs no motora versijas.', 2, fd, [0, 0, -0.25], null);
    part(sys, 'Priekšējie suporti', 'Peldošie viena virzuļa suporti; 550i un 535d versijām lielāki.', 2, fc, [0, 0.12, -0.12], null);
    part(sys, 'Aizmugurējie bremžu diski', 'Vēdināmi diski ar integrētu stāvbremzes funkciju suportā.', 2, rd, [0, 0, -0.25], null);
    part(sys, 'Aizmugurējie suporti ar EPB motoru', 'Elektriskā stāvbremze: motors uz suporta.', 2, rc, [0, 0.12, -0.12], null);
    const mc = new T.Group(); mc.add(between([0.95, 0.78, -0.45], [1.15, 0.78, -0.45], 0.03, MAT.alu, 16)); const bst = cyl(0.13, 0.13, 0.14, MAT.black, 'x', 32); bst.position.set(0.9, 0.78, -0.45); mc.add(bst); const res = rbox(0.08, 0.06, 0.1, 0.02, MAT.coolant); res.position.set(1.06, 0.84, -0.45); mc.add(res);
    part(sys, 'Bremžu galvenais cilindrs un vakuuma pastiprinātājs', 'Divkontūru galvenais cilindrs ar bremžu šķidruma tvertni (DOT 4, maiņa ik 2 gadus).', 1, mc, [0.3, 0.3, 0]);
    const dsc = rbox(0.14, 0.12, 0.12, 0.02, MAT.alu); dsc.position.set(1.15, 0.62, 0.55);
    part(sys, 'DSC hidrauliskais bloks', 'ABS/DSC modulators ar vadības bloku.', 1, dsc, [0.2, 0.3, 0.2]);
    const lines = new T.Group();
    lines.add(tube([[1.15, 0.62, 0.55], [XF, 0.55, 0.66]], 0.004, MAT.copper), tube([[1.15, 0.62, 0.55], [1.2, 0.5, 0], [XF, 0.55, -0.66]], 0.004, MAT.copper));
    lines.add(tube([[1.15, 0.62, 0.55], [0.9, 0.2, 0.25], [-0.6, 0.18, 0.25], [XR + 0.3, 0.3, 0.2], [XR, 0.5, 0.66]], 0.004, MAT.copper));
    lines.add(tube([[XR + 0.3, 0.3, 0.2], [XR + 0.2, 0.32, -0.3], [XR, 0.5, -0.66]], 0.004, MAT.copper));
    part(sys, 'Bremžu caurules un šļūtenes', 'Tērauda caurules gar grīdu un elastīgās šļūtenes pie riteņiem.', 1, lines, [0, -0.15, 0]);
  }
  function buildSteering(sys) {
    sys.focus = { c: [1.0, 0.65, -0.2], d: 2.6 };
    const rack = new T.Group(); rack.add(between([XF + 0.13, 0.3, -0.38], [XF + 0.13, 0.3, 0.38], 0.03, MAT.alu, 16));
    const mot = cyl(0.05, 0.05, 0.16, MAT.black, 'z', 20); mot.position.set(XF + 0.18, 0.3, 0.18); rack.add(mot);
    [-1, 1].forEach(s => { const b = cyl(0.035, 0.025, 0.08, MAT.rubber, 'z', 16); b.position.set(XF + 0.13, 0.3, s * 0.4); rack.add(b); });
    part(sys, 'Elektromehāniskais stūres mehānisms (EPS)', 'Zobstieņa mehānisms ar elektromotoru; pastiprinājums mainās atkarībā no ātruma (Servotronic).', 1, rack, [0.3, -0.2, 0]);
    const tr = [-1, 1].map(s => exs(between([XF + 0.13, 0.3, s * 0.42], [XF + 0.1, 0.31, s * 0.7], 0.012, MAT.steel, 10), 0.2, -0.1, s * 0.3));
    part(sys, 'Stūres stieņi ar uzgaļiem', 'Regulējami stieņi riteņu sakritības iestatīšanai.', 2, tr, [0.2, -0.1, 0.3]);
    const col = new T.Group(); col.add(tube([[XF + 0.13, 0.32, -0.3], [1.2, 0.5, -0.34], [0.85, 0.75, -0.37], [0.42, 0.93, -0.37]], 0.018, MAT.steel));
    part(sys, 'Stūres statnis un starpvārpsta', 'Regulējams statnis (augstums/attālums), opcionāli elektriski.', 1, col, [0, 0.25, -0.3]);
    const sw = new T.Group(); sw.position.set(0.32, 0.97, -0.37); sw.rotation.z = -1.2;
    const ring = M(new T.TorusGeometry(0.185, 0.019, 16, 64), MAT.leather); ring.rotation.x = Math.PI / 2; sw.add(ring);
    const hub = cyl(0.075, 0.08, 0.06, MAT.leather, 'y', 32); sw.add(hub);
    [[0, 1], [0.92, -0.4], [-0.92, -0.4]].forEach(([a, b]) => { const sp = rbox(0.17, 0.018, 0.05, 0.008, MAT.satin); sp.position.set(a * 0.09, 0, -b * 0.09); sp.rotation.y = Math.atan2(b, a); sw.add(sp); });
    part(sys, 'Stūre ar drošības spilvenu', 'Ādas sporta vai daudzfunkciju stūre ar vadītāja drošības spilvenu.', 1, sw, [-0.35, 0.3, 0]);
  }
  function buildExhaust(sys, v) {
    sys.focus = { c: [-0.4, 0.3, 0.1], d: 4.0 };
    const y = 0.21;
    const cat = cyl(0.075, 0.075, 0.48, MAT.heat, 'x', 28); cat.position.set(0.55, 0.3, 0.17);
    const dp = tube([[1.25, 0.47, 0.26], [1.0, 0.35, 0.2], [0.8, 0.3, 0.17]], 0.032, MAT.heat);
    part(sys, v.fuel === 'd' ? 'Daļiņu filtrs (DPF) un oksidācijas katalizators' : 'Katalizatori', v.fuel === 'd' ? 'Kopēja vienība tuvu motoram; DPF reģenerējas automātiski, braucot pa šoseju.' : 'Trīsceļu katalizators tuvu motoram ātrai sasilšanai.', 1, [cat, dp], [0, -0.35, 0.2]);
    const dual = v.tips === 2, pipes = new T.Group();
    pipes.add(tube([[0.31, 0.27, 0.17], [-0.2, y, 0.12], [-0.4, y, 0.12]], 0.03, MAT.heat));
    if (dual) pipes.add(tube([[0.31, 0.27, 0.13], [-0.2, y, -0.12], [-0.4, y, -0.12]], 0.03, MAT.heat));
    part(sys, 'Priekšējās caurules', 'Nerūsējošā tērauda caurules ar elastīgu savienojumu.', dual ? 2 : 1, pipes, [0, -0.25, 0]);
    const mid = rbox(0.5, 0.11, dual ? 0.34 : 0.17, 0.05, MAT.heat); mid.position.set(-0.66, y, 0);
    part(sys, 'Vidējais trokšņa slāpētājs', 'Rezonators tuneļa zonā.', 1, mid, [0, -0.3, 0]);
    const over = new T.Group(); [-1, 1].forEach(s => { if (!dual && s < 0) return; over.add(tube([[-0.92, y, s * 0.1], [-1.15, 0.3, s * 0.2], [XR, 0.42, s * 0.26], [-1.7, 0.33, s * 0.32], [-1.9, 0.3, s * 0.3]], 0.028, MAT.heat)); });
    part(sys, 'Caurules virs aizmugurējās ass', 'Caurule apiet diferenciāli un degvielas tvertni.', dual ? 2 : 1, over, [0, 0.2, 0]);
    const rm = rbox(0.28, 0.2, 1.05, 0.08, MAT.heat); rm.position.set(-2.02, 0.29, 0);
    part(sys, 'Aizmugurējais trokšņa slāpētājs', 'Šķērsvirziena slāpētājs aiz aizmugurējās ass.', 1, rm, [-0.3, -0.25, 0]);
    const tips = [];
    (dual ? [-0.55, 0.55] : [-0.55]).forEach(z => { const t = cyl(0.042, 0.045, 0.16, MAT.chrome, 'x', 28); t.position.set(-2.3, 0.25, z); tips.push(t); if (v.tips2) { const t2 = t.clone(); t2.position.z = z + Math.sign(z) * -0.1; tips.push(t2); } });
    part(sys, 'Izplūdes uzgaļi', dual ? 'Divi uzgaļi abās pusēs (6 cilindru jaudīgākās un V8 versijas).' : 'Viens divkāršs uzgalis kreisajā pusē.', tips.length, tips, [-0.35, 0, 0]);
  }
  function buildFuel(sys, v) {
    sys.focus = { c: [-1.2, 0.45, 0.3], d: 3.0 };
    const tank = new T.Group();
    const a = rbox(0.5, 0.22, 0.55, 0.08, MAT.black); a.position.set(-0.98, 0.3, -0.36); const b = a.clone(); b.position.z = 0.36; const br = rbox(0.4, 0.1, 0.3, 0.04, MAT.black); br.position.set(-0.98, 0.38, 0);
    tank.add(a, b, br);
    part(sys, 'Degvielas tvertne', 'Plastmasas "segliem līdzīga" tvertne zem aizmugures sēdekļa, 70 l (opcionāli 80 l).', 1, tank, [0, -0.35, 0]);
    const neck = tube([[-1.1, 0.4, 0.5], [-1.5, 0.55, 0.72], [-1.86, 0.78, 0.86]], 0.025, MAT.black);
    part(sys, 'Uzpildes caurule', 'Degvielas lūka atrodas labajā pusē.', 1, neck, [-0.15, 0.2, 0.25]);
    const pump = cyl(0.05, 0.05, 0.16, MAT.alu, 'y', 20); pump.position.set(-0.98, 0.44, 0.36);
    part(sys, 'Degvielas sūknis un līmeņa sensori', v.fuel === 'd' ? 'Zemspiediena sūknis tvertnē; augstspiediena CP4 sūknis uz motora.' : 'Elektriskais sūknis tvertnē; augstspiediena sūknis uz motora.', 1, pump, [0, 0.45, 0]);
    const line = tube([[-0.9, 0.3, 0.1], [-0.3, 0.17, 0.32], [0.6, 0.17, 0.33], [1.15, 0.4, -0.25]], 0.006, MAT.steel);
    part(sys, 'Degvielas vadi', 'Padeves un atgaitas vadi gar grīdu.', 1, line, [0, -0.2, 0.2]);
    if (v.fuel === 'd') { const f = cyl(0.045, 0.045, 0.2, MAT.alu, 'y', 20); f.position.set(1.0, 0.7, 0.55); part(sys, 'Degvielas filtrs', 'Dīzeļa filtrs ar ūdens separatoru motortelpā.', 1, f, [0.1, 0.4, 0.2]); }
  }
  function buildCooling(sys, v) {
    sys.focus = { c: [2.0, 0.5, 0], d: 2.4 };
    const rad = new T.Group(); rad.add(rbox(0.045, 0.4, 0.74, 0.01, MAT.alu)); for (let i = 0; i < 28; i++) { const f = rbox(0.05, 0.37, 0.004, 0.001, MAT.cast); f.position.z = -0.35 + i * 0.026; rad.add(f); } rad.position.set(2.13, 0.5, 0); rad.rotation.z = -0.12;
    part(sys, 'Radiators', 'Alumīnija dzeses šķidruma radiators.', 1, rad, [0.3, 0, 0]);
    const cond = rbox(0.02, 0.36, 0.72, 0.008, MAT.iron); cond.position.set(2.19, 0.52, 0); cond.rotation.z = -0.12;
    part(sys, 'Kondicioniera kondensators', 'Priekšā radiatoram, ar integrētu sausinātāju.', 1, cond, [0.55, 0, 0]);
    const ic = rbox(0.05, 0.14, 0.72, 0.012, MAT.alu); ic.position.set(2.2, 0.24, 0);
    part(sys, 'Starpdzesētājs (intercooler)', 'Atdzesē turbokompresora saspiesto gaisu.', 1, ic, [0.45, -0.25, 0]);
    const fan = new T.Group(); fan.position.set(2.04, 0.5, 0); fan.add(rbox(0.06, 0.42, 0.7, 0.03, MAT.black)); const hubf = cyl(0.06, 0.06, 0.08, MAT.black, 'x', 24); hubf.position.x = -0.04; fan.add(hubf);
    for (let k = 0; k < 7; k++) { const bl = rbox(0.01, 0.16, 0.05, 0.004, MAT.black); bl.position.set(-0.05, Math.cos(k / 7 * 6.28) * 0.1, Math.sin(k / 7 * 6.28) * 0.1); bl.rotation.x = -k / 7 * 6.28; bl.rotation.y = 0.4; fan.add(bl); }
    part(sys, 'Elektriskais ventilators ar apvalku', '400–850 W ventilators atkarībā no motora.', 1, fan, [-0.15, 0.4, 0]);
    const exp = rbox(0.14, 0.12, 0.16, 0.03, MAT.coolant); exp.position.set(1.95, 0.76, 0.55);
    part(sys, 'Izplešanās tvertne', 'Dzeses šķidruma tvertne ar līmeņa sensoru.', 1, exp, [0, 0.35, 0.2]);
    const hoses = new T.Group(); hoses.add(tube([[2.1, 0.66, 0.25], [1.95, 0.7, 0.2], [1.75, 0.66, 0.1]], 0.022, MAT.rubber), tube([[2.1, 0.34, -0.25], [1.9, 0.3, -0.2], [1.7, 0.35, -0.1]], 0.022, MAT.rubber));
    const pump = cyl(0.05, 0.05, 0.06, MAT.alu, 'x', 20); pump.position.set(1.72, 0.45, 0.08); hoses.add(pump);
    part(sys, 'Šļūtenes un ūdens sūknis', v.fuel === 'p' ? 'Elektriskais ūdens sūknis (benzīna versijām).' : 'Mehānisks ūdens sūknis ar siksnas piedziņu.', 1, hoses, [0, 0.25, 0]);
  }
  function buildElectrics(sys) {
    sys.focus = { c: [-0.6, 0.5, 0.3], d: 4.2 };
    const bat = new T.Group(); bat.position.set(-2.0, 0.4, 0.5); bat.add(rbox(0.35, 0.19, 0.18, 0.012, MAT.black)); [-0.1, 0.1].forEach(x => { const t = cyl(0.012, 0.012, 0.025, x < 0 ? MAT.red : MAT.steel, 'y', 12); t.position.set(x, 0.105, 0.03); bat.add(t); });
    part(sys, 'Akumulators (AGM)', 'Novietots bagāžnieka labajā pusē zem grīdas; pēc maiņas jāreģistrē vadības blokā.', 1, bat, [0, 0.4, 0.2]);
    const ibs = rbox(0.05, 0.03, 0.04, 0.008, MAT.black); ibs.position.set(-1.84, 0.52, 0.5);
    part(sys, 'IBS sensors', 'Inteliģentais akumulatora sensors uzrauga uzlādi un nolietojumu.', 1, ibs, [0, 0.4, 0.05]);
    const cab = tube([[-1.85, 0.42, 0.5], [-1.4, 0.25, 0.4], [-0.5, 0.17, 0.35], [0.6, 0.18, 0.35], [1.1, 0.5, 0.55], [1.3, 0.75, 0.6]], 0.009, MAT.red);
    part(sys, 'B+ strāvas kabelis', 'Alumīnija kabelis gar grīdu uz motortelpu ar pirotehnisko atvienotāju (SBK).', 1, cab, [0, -0.2, 0]);
    const jp = cyl(0.015, 0.015, 0.06, MAT.red, 'y', 12); jp.position.set(1.3, 0.78, 0.6);
    part(sys, 'Ārējais starta punkts', 'Motortelpā labajā pusē, palaišanai no citas mašīnas.', 1, jp, [0, 0.25, 0]);
    const ecu = rbox(0.2, 0.05, 0.16, 0.01, MAT.alu); ecu.position.set(1.0, 0.72, 0.6);
    part(sys, 'Motora vadības bloks (DDE/DME)', 'Motora vadības bloks E-kārbā motortelpā.', 1, ecu, [0, 0.3, 0.1]);
    const fb = rbox(0.12, 0.2, 0.06, 0.01, MAT.black); fb.position.set(0.55, 0.7, 0.6);
    part(sys, 'Drošinātāju bloks', 'Galvenais drošinātāju bloks aiz cimdu nodalījuma.', 1, fb, [0, 0.3, 0.2]);
  }
  /* ---------- drošības karkass ---------- */
  function buildStructure(sys, panels) {
    sys.focus = { c: [0, 0.7, 0], d: 6.4 };
    const surf = (x, j, inset) => { const s = sectionAt(x), p = s.pts[Math.min(j, s.pts.length - 1)]; return [x, p[1], Math.max(p[0] - inset, 0)]; };
    const sideTube = (fn, s, r, mat) => tube(fn().map(p => [p[0], p[1], s * p[2]]), r, mat);
    const groups = { sill: [], a: [], b: [], cd: [], roof: [], front: [], beam: [] };
    [-1, 1].forEach(s => {
      groups.sill.push(exs(sideTube(() => { const a = []; for (let x = 1.15; x >= -1.0; x -= 0.15) a.push([x, 0.24, halfW(x) * 0.9]); return a; }, s, 0.035, MAT.boron), 0, -0.2, s * 0.3));
      const jg = NF + NS;
      groups.a.push(exs(sideTube(() => [[1.0, 0.5, 0.86], [0.8, 0.92, 0.86], surf(0.5, jg + 8, 0.03), surf(0.15, jg + NG, 0.03), surf(-0.1, jg + NG + 3, 0.03)], s, 0.028, MAT.boron), 0.15, 0.15, s * 0.3));
      groups.b.push(exs(sideTube(() => [[-0.5, 0.25, 0.88], [-0.5, 0.6, 0.89], surf(-0.5, jg, 0.03), surf(-0.5, jg + NG, 0.03), surf(-0.5, jg + NG + 3, 0.03)], s, 0.032, MAT.boron), 0, 0.1, s * 0.4));
      groups.cd.push(exs(sideTube(() => [[-1.0, 0.25, 0.88], [-1.36, 0.7, 0.88], surf(-1.36, jg, 0.03), surf(-1.36, jg + NG, 0.03)], s, 0.024, MAT.hss), 0, 0.1, s * 0.35));
      groups.cd.push(exs(sideTube(() => [[-2.0, 0.45, 0.8], surf(-2.05, jg, 0.03), surf(-2.05, jg + NG, 0.03), surf(-1.9, jg + NG + 3, 0.03)], s, 0.024, MAT.hss), -0.2, 0.1, s * 0.35));
      groups.roof.push(exs(sideTube(() => { const a = []; for (let x = -0.1; x >= -2.1; x -= 0.25) a.push(surf(x, jg + NG + 3, 0.03)); return a; }, s, 0.022, MAT.hss), 0, 0.35, s * 0.2));
      groups.front.push(exs(tube([[0.9, 0.35, s * 0.42], [1.3, 0.42, s * 0.45], [2.25, 0.45, s * 0.46]], 0.038, MAT.hss), 0.15, 0, s * 0.25));
      groups.front.push(exs(tube([[0.9, 0.82, s * 0.66], [1.6, 0.78, s * 0.7], [2.1, 0.68, s * 0.66]], 0.022, MAT.alu), 0.15, 0.15, s * 0.3));
    });
    [-0.1, -0.5, -1.36, -2.05].forEach(x => { const s = sectionAt(x), j = NF + NS + NG + 3, p = s.pts[j]; groups.roof.push(exs(tube([[x, p[1] - 0.01, -p[0] + 0.03], [x, s.top - 0.012, 0], [x, p[1] - 0.01, p[0] - 0.03]], 0.018, MAT.hss), 0, 0.35, 0)); });
    groups.beam.push(exs(tube([[2.33, 0.45, -0.6], [2.37, 0.45, 0], [2.33, 0.45, 0.6]], 0.035, MAT.alu), 0.35, 0, 0));
    groups.beam.push(exs(tube([[-2.36, 0.45, -0.6], [-2.4, 0.45, 0], [-2.36, 0.45, 0.6]], 0.035, MAT.alu), -0.35, 0, 0));
    groups.beam.push(exs(tube([[0.88, 0.32, -0.7], [0.92, 0.6, 0], [0.88, 0.32, 0.7]], 0.03, MAT.hss), 0, 0.1, 0));
    part(sys, 'Sliekšņi', 'Karstformēts borā leģēts tērauds; galvenais sānu trieciena slodzes ceļš.', 2, groups.sill, [0, -0.2, 0.3]);
    part(sys, 'A statņi', 'Karstformēts tērauds ar papildu pastiprinājumu jumta sadursmes gadījumam.', 2, groups.a, [0.15, 0.15, 0.3]);
    part(sys, 'B statņi', 'Karstformēts ultraaugstas stiprības tērauds (>1500 MPa).', 2, groups.b, [0, 0.1, 0.4]);
    part(sys, 'C un D statņi', 'Augstas stiprības tērauds; D statnis veido Touring virsbūves aizmugurējo rāmi.', 4, groups.cd, [0, 0.1, 0.35]);
    part(sys, 'Jumta rāmis un šķērssijas', 'Garensijas un 4 šķērssijas; jumta reliņi stiprināti pie rāmja.', 1, groups.roof, [0, 0.35, 0]);
    part(sys, 'Priekšējās garensijas un amortizatoru balsti', 'Tērauda deformācijas zona; amortizatoru balsti — alumīnija lējums.', 4, groups.front, [0.15, 0, 0.25]);
    part(sys, 'Bamperu sijas un motora vairogs', 'Alumīnija triecienu sijas ar deformācijas kārbām.', 3, groups.beam, [0.35, 0, 0]);
    panels.forEach(p => { sys.group.add(p.mesh); });
    const pdesc = { hood: 'Alumīnija motora pārsegs.', fender: 'Alumīnija spārni samazina priekšas masu.', door: 'Alumīnija durvju ārējie paneļi un rāmji.', quarter: 'Tērauda sānu panelis ar degvielas lūku (labajā pusē).', roof: 'Tērauda jumts ar reliņiem; opcionāli panorāmas stikla jumts.', tailgate: 'Bagāžnieka durvis ar atsevišķi atveramu stiklu un elektrisku piedziņu.', bumper: 'Plastmasas bamperis ar PDC sensoriem.', sill: 'Plastmasas sliekšņa apdare.' };
    const pgroups = {};
    panels.forEach(p => { const key = p.id.replace(/[LR]$/, '').replace(/^door[FR]/, m => m); (pgroups[key] = pgroups[key] || []).push(p); });
    Object.keys(pgroups).forEach(key => {
      const list = pgroups[key], first = list[0], base = key.replace(/(door)[FR]/, '$1').replace(/bumper[FR]/, 'bumper');
      const nm = list.length > 1 ? first.name.replace(/, (labais|labās|kreisais|kreisās)$/, '') : first.name;
      list.forEach(p => { p.mesh.userData.ex = p.ex; });
      const pp = part(sys, nm, pdesc[base] || '', list.length, list.map(p => p.mesh), [0, 0, 0]);
      pp.panel = true;
    });
  }

  /* ---------- kopējā montāža ---------- */
  function build(cfg) {
    initMats();
    const root = new T.Group();
    const body = buildBody({ pano: cfg.pano });
    root.add(body.mesh);
    const details = buildDetails(body, cfg); root.add(details);
    const wheels = [];
    [[XF, TF, 1, true], [XF, TF, -1, true], [XR, TR, 1, false], [XR, TR, -1, false]].forEach(([x, t, s, f]) => {
      const w = buildWheel(cfg.wheel, cfg.inch, f); w.position.set(x, RW, s * t); if (s < 0) w.rotation.y = Math.PI; wheels.push(w);
    });
    const S = {}; const order = [];
    const mk = (id, name, desc) => { const s = makeSys(id, name, desc); S[id] = s; order.push(s); root.add(s.group); return s; };
    const v = cfg.v;
    buildEngine(mk('engine', 'Dzinējs', `${v.code} · ${v.disp}`), v);
    buildGearbox(mk('gearbox', 'Pārnesumkārba', v.gear === 'MT' ? '6 pakāpju manuālā' : 'ZF 8HP automātiskā'), v);
    buildDriveline(mk('driveline', 'Kardāns un diferenciālis', v.xdrive ? 'xDrive pilnpiedziņa' : 'Aizmugurējo riteņu piedziņa'), v);
    buildFrontAxle(mk('front', 'Priekšējā piekare', 'Dubulto šķērssviru ass'));
    buildRearAxle(mk('rear', 'Aizmugurējā piekare', 'Integral-V ar pneimoatsperēm'));
    const wsys = mk('wheels', 'Riteņi un riepas', `${cfg.inch}" diski`);
    wsys.focus = { c: [XF, 0.4, 0.8], d: 1.9 };
    wheels.forEach(w => wsys.group.add(w));
    const rimObjs = wheels.map(w => { const g = new T.Group(); return w.userData.rim.concat(w.userData.spin.children.filter(c => c.geometry && c.geometry.type === 'ExtrudeGeometry')); });
    const pr = { n: 1, name: 'Vieglmetāla diski', desc: `${cfg.inch}" ${cfg.wheelName}; skrūvju aploce 5×120, centra atvere 72,6 mm.`, qty: 4, objs: [], ex: new T.Vector3(0, 0, 0.3), sys: wsys };
    const pt = { n: 2, name: 'Riepas', desc: cfg.tyre, qty: 4, objs: [], ex: new T.Vector3(0, 0, 0.55), sys: wsys };
    wheels.forEach((w, i) => {
      rimObjs[i].forEach(o => { o.userData.base = o.position.clone(); o.userData.ex = new T.Vector3(0, 0, 0.3); o.userData.part = pr; o.userData.sys = wsys; o.userData.mat = o.material; pr.objs.push(o); });
      const t = w.userData.tire; t.userData.base = t.position.clone(); t.userData.ex = new T.Vector3(0, 0, 0.55); t.userData.part = pt; t.userData.sys = wsys; t.userData.mat = t.material; pt.objs.push(t);
      [w.userData.hat].forEach(o => { o.userData.base = o.position.clone(); o.userData.ex = new T.Vector3(0, 0, -0.1); o.userData.mat = o.material; o.userData.part = pr; o.userData.sys = wsys; pr.objs.push(o); });
    });
    wsys.parts.push(pr, pt);
    wsys.parts.push({ n: 3, name: 'Riepu spiediena sensori (RDC)', desc: 'Sensori ventiļos ziņo spiedienu iDrive sistēmai.', qty: 4, objs: [], ex: new T.Vector3(), sys: wsys });
    buildBrakes(mk('brakes', 'Bremzes', 'Disku bremzes, DSC, EPB'), wheels);
    buildSteering(mk('steering', 'Stūres iekārta', 'Elektromehāniskā (EPS)'));
    buildExhaust(mk('exhaust', 'Izplūdes sistēma', v.fuel === 'd' ? 'Ar daļiņu filtru' : 'Ar katalizatoriem'), v);
    buildFuel(mk('fuel', 'Degvielas sistēma', '70 l tvertne'), v);
    buildCooling(mk('cooling', 'Dzesēšana', 'Radiators, ventilators'), v);
    buildElectrics(mk('electric', 'Elektrosistēma', 'Akumulators bagāžniekā'));
    buildInterior(mk('interior', 'Salons', '5 vietas, 560–1670 l'), cfg.beige);
    S.interior.focus = { c: [-0.3, 0.8, 0], d: 3.4 };
    buildStructure(mk('body', 'Virsbūve un karkass', 'Tērauds + alumīnijs'), body.panels);
    // izplūdes uzgaļi ārējā skatā ir daļa no izplūdes sistēmas, bet tos rāda vienmēr
    order.forEach(s => s.group.traverse(m => { if (m.isMesh) { m.castShadow = true; if (!m.userData.mat) m.userData.mat = m.material; } }));
    return { root, body, details, wheels, systems: order, S };
  }

  return { build, initMats, MAT, dims: { HALF, XF, XR, RW, TF, TR }, sectionAt, topF };
})();
