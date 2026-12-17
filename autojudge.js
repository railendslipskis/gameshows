// Automātiskā atbilžu pārbaude režīmam "bez vadītāja".
// Salīdzina spēlētāja atbildi ar pareizo, piedodot garumzīmes, lielos burtus, drukas kļūdas,
// artikulus/pildvārdus un dažādus pierakstus ("1918. gads" = "1918", "K. Ulmanis" ~ "Kārlis Ulmanis").
// judge(answer, correct) → { ok: boolean, score: 0..1, sure: boolean }
//   sure=false nozīmē "robežgadījums" — spēle var ļaut pārējiem nobalsot.

const STOP = new Set(['un', 'vai', 'ir', 'the', 'a', 'an', 'of', 'gads', 'gadā', 'gadu', 'gada', 'g', 'gs', 'no', 'uz', 'par', 'ar', 'kas', 'tas', 'tā']);

function norm(s) {
  return String(s ?? '')
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '') // ā→a, š→s, ņ→n …
    .replace(/[„“”‘"'’`«»()[\]{}.,;:!?¿¡–—\-_/\\…€$%×*+=#@]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ').map((w) => (w in NUM ? NUM[w] : w)).join(' ');
}
// vārdiem rakstīti skaitļi → cipari ("divpadsmit" = "12")
const NUM = Object.fromEntries(['nulle', 'viens', 'divi', 'tris', 'cetri', 'pieci', 'seši', 'septini', 'astoni', 'devini', 'desmit',
  'vienpadsmit', 'divpadsmit', 'trispadsmit', 'cetrpadsmit', 'piecpadsmit', 'sespadsmit', 'septinpadsmit', 'astonpadsmit', 'devinpadsmit', 'divdesmit']
  .map((w, i) => [w.replace('š', 's'), String(i)]).concat([['viena', '1'], ['divas', '2'], ['cetras', '4'], ['piecas', '5'], ['sesas', '6'], ['simts', '100'], ['simt', '100']]));
const words = (s) => norm(s).split(' ').filter((w) => w && !STOP.has(w));

function lev(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length; if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
const sim = (a, b) => (!a && !b ? 1 : 1 - lev(a, b) / Math.max(a.length, b.length));
// Latviešu galotņu piedošana: "Ulmanis"/"Ulmani"/"Ulmanim" → kopīga sakne
const stem = (w) => (w.length > 4 ? w.replace(/(ajam|iem|ais|am|as|ai|is|us|es|im|um|ei|ij|u|a|s|e|i|o)$/, '') : w);

// Pareizās atbildes var saturēt alternatīvas: "Rīga / Riga", "Daugava (vai Väina)", "Ulmanis; K. Ulmanis"
function variants(correct) {
  const s = String(correct ?? '');
  const out = new Set(/\(/.test(s) ? [] : [s]); // pilno tekstu ar iekavām nesalīdzina (skaidrojums iekavās maldina)
  const noParen = s.replace(/\([^)]*\)/g, '').trim(); if (noParen) out.add(noParen);
  const parts = noParen.split(/\s*(?:\/|;|\bvai\b|\bor\b|\|)\s*/i).map((x) => x.trim()).filter(Boolean);
  if (parts.length > 1) parts.forEach((x) => out.add(x));
  // iekavās bieži ir sinonīms ("Daugava (Väina)"), bet ne skaidrojums ("Otrajā (nevis pirmajā)")
  for (const m of s.matchAll(/\(([^)]*)\)/g)) { const t = m[1].trim(); if (t && !/^(nevis|ne |piem|jo |t\.\s?i|kas |vai |aptuveni|\d+\s*[–-]\s*\d+)/i.test(t)) out.add(t); }
  // "Nevienā — izdzīvojušos neapglabā": galvenā atbilde ir pirms domuzīmes
  for (const v of [...out]) { const head = v.split(/\s[—–-]\s/)[0].trim(); if (head && head !== v) out.add(head); }
  return [...out];
}

function score1(answer, correct) {
  const A = norm(answer), C = norm(correct);
  if (!A || !C) return 0;
  if (A === C) return 1;
  // skaitļi (gadi, daudzumi) — jāsakrīt precīzi
  const na = A.match(/\d+/g), nc = C.match(/\d+/g);
  if (nc && nc.length) {
    if (!na) return Math.min(0.6, score1(A.replace(/\d+/g, ''), C.replace(/\d+/g, ''))); // bez skaitļa — lai izšķir balsojums
    if (nc.every((n) => na.includes(n))) return words(C).filter((w) => !/^\d+$/.test(w)).length ? 0.85 : 1;
    return 0;
  }
  const wa = words(A).map(stem), wc = words(C).map(stem);
  if (!wc.length) return sim(A, C);
  // katram pareizās atbildes atslēgvārdam meklē labāko atbilstību atbildē
  const hits = wc.map((w) => Math.max(0, ...wa.map((x) => (w.length <= 3 ? (x === w ? 1 : 0) : sim(x, w)))));
  const cover = hits.reduce((a, b) => a + b, 0) / wc.length;
  // uzvārds vienā vārdā pietiek ("Ulmanis" pret "Kārlis Ulmanis")
  const last = hits[hits.length - 1];
  const surname = wc.length >= 2 && wc.length <= 3 && last >= 0.85 ? 0.9 : 0;
  // pārāk gara atbilde, kas "uzmin visu pēc kārtas", saņem sodu
  const extra = Math.max(0, wa.length - wc.length - 2) * 0.08;
  // daļējs trāpījums (piem., tikai vārds "Leonardo") → robežgadījums, lai izšķir balsojums
  const partial = Math.max(...hits) >= 0.9 ? 0.6 : 0;
  return Math.max(sim(A, C), Math.min(1, Math.max(cover, surname, partial) - extra));
}

function judge(answer, correct) {
  const exact = norm(answer) && norm(answer) === norm(correct);
  const score = exact ? 1 : Math.max(0, ...variants(correct).map((v) => score1(answer, v)));
  return { ok: score >= 0.8, score: Math.round(score * 100) / 100, sure: score >= 0.92 || score < 0.55 };
}

module.exports = { judge, norm };
