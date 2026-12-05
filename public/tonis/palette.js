// 🎨 Tonis — kopīga krāsu matemātika (strādā gan pārlūkā, gan serverī).
// Palete veidota OKLCH telpā: kolonnas = tonis (hue), rindas = gaišums. Tāpēc pārejas ir vienmērīgas acij.
(function (root) {
  const COLS = 30, ROWS = 16;
  const ROW_LABELS = 'ABCDEFGHIJKLMNOP';

  // ---------- OKLab / OKLCH → sRGB ----------
  function oklabToLinear(L, a, b) {
    const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = L - 0.0894841775 * a - 1.2914855480 * b;
    const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3;
    return [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
    ];
  }
  const lchToLab = (L, C, h) => [L, C * Math.cos((h * Math.PI) / 180), C * Math.sin((h * Math.PI) / 180)];
  const inGamut = (rgb) => rgb.every((v) => v >= -0.0005 && v <= 1.0005);
  const gamma = (x) => (x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055);
  function maxChroma(L, h) {
    let lo = 0, hi = 0.4;
    for (let i = 0; i < 22; i++) {
      const mid = (lo + hi) / 2;
      if (inGamut(oklabToLinear(...lchToLab(L, mid, h)))) lo = mid; else hi = mid;
    }
    return lo;
  }
  function lchToRgb(L, C, h) {
    return oklabToLinear(...lchToLab(L, C, h)).map((v) => Math.round(Math.min(1, Math.max(0, gamma(v))) * 255));
  }
  const hex = (rgb) => '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('');

  // ---------- Palete ----------
  const rowL = (r) => 0.93 - (r * (0.93 - 0.31)) / (ROWS - 1);
  const colH = (c) => (15 + (c * 360) / COLS) % 360;
  const cells = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const L = rowL(r), h = colH(c);
      const C = Math.min(0.3, maxChroma(L, h) * 0.96);
      cells.push({ i: r * COLS + c, r, c, L, C, h, hex: hex(lchToRgb(L, C, h)) });
    }
  }
  const label = (i) => ROW_LABELS[Math.floor(i / COLS)] + ((i % COLS) + 1);
  const dist = (a, b) => Math.max(Math.abs((a % COLS) - (b % COLS)), Math.abs(Math.floor(a / COLS) - Math.floor(b / COLS)));

  // ---------- Brīvā krāsa (Krāsu atmiņa): {L, k, h}, kur k = piesātinājums 0..1 no maksimālā ----------
  function freeColor({ L, k, h }) {
    L = Math.min(0.97, Math.max(0.2, +L || 0.5)); k = Math.min(1, Math.max(0, +k || 0)); h = ((+h || 0) % 360 + 360) % 360;
    const C = maxChroma(L, h) * k;
    return { L, k, h, C, hex: hex(lchToRgb(L, C, h)), lab: lchToLab(L, C, h) };
  }
  function match(a, b) { // a, b — OKLab; atgriež % sakritību
    const d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    return Math.max(0, Math.round(100 * (1 - d / 0.3)));
  }
  const matchPoints = (pct) => (pct >= 92 ? 5 : pct >= 84 ? 4 : pct >= 75 ? 3 : pct >= 65 ? 2 : pct >= 50 ? 1 : 0);

  // ---------- Krāsas nosaukums latviski ----------
  const HUES = [[8, 'aveņsarkans'], [38, 'sarkans'], [52, 'koraļļsarkans'], [68, 'oranžs'], [85, 'dzintarkrāsas'], [102, 'dzeltens'], [118, 'citrondzeltens'],
    [135, 'laimzaļš'], [158, 'zāļu zaļš'], [178, 'smaragdzaļš'], [200, 'tirkīzs'], [222, 'jūras zils'], [245, 'debeszils'], [268, 'zils'],
    [288, 'indigo'], [308, 'violets'], [328, 'plūmjkrāsas'], [350, 'fuksīna rozā'], [361, 'aveņsarkans']];
  function name(L, C, h) {
    const base = HUES.find(([lim]) => h < lim)[1];
    const rel = C / (maxChroma(L, h) || 1);
    let pre = L > 0.86 ? 'Bāli' : L > 0.74 ? 'Gaiši' : L < 0.42 ? 'Dziļi' : L < 0.55 ? 'Tumši' : '';
    if (rel < 0.35) pre = (pre ? pre + ' ' : '') + 'pelēcīgi';
    const s = (pre ? pre + ' ' : '') + base;
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  const cellName = (i) => { const x = cells[i]; return name(x.L, x.C, x.h); };

  // hex → OKLab (ideju salīdzināšanai)
  function hexLab(h) {
    const n = parseInt(h.slice(1), 16), lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const r = lin(n >> 16), g = lin((n >> 8) & 255), b = lin(n & 255);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
  }
  const labDist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  for (const c of cells) c.lab = lchToLab(c.L, c.C, c.h);

  const api = { hexLab, labDist, COLS, ROWS, ROW_LABELS, cells, label, dist, freeColor, match, matchPoints, name, cellName, maxChroma, lchToRgb, hex };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Pal = api;
})(typeof window !== 'undefined' ? window : globalThis);
