// 💾 Viktorīnu glabātuve, kas pārdzīvo servera miegu un jaunu versiju izvietošanu.
// Ja iestatīti GITHUB_TOKEN un DATA_REPO (piem. "vards/gameshows-data"), katra viktorīna ir fails
// tavā PRIVĀTAJĀ GitHub repozitorijā: viktorinas/<id>.json + viktorinas/index.json (saraksts un aktīvā).
// Bez tiem — vietējā mape data/ (der testēšanai; Render bezmaksas serverī pēc miega pazūd).
const fs = require('fs');
const path = require('path');

const TOKEN = process.env.GITHUB_TOKEN || '';
const REPO = (process.env.DATA_REPO || '').trim().replace(/^https:\/\/github\.com\//, '').replace(/\.git$/, '');
const BRANCH = process.env.DATA_BRANCH || '';
const API = (process.env.GITHUB_API || 'https://api.github.com').replace(/\/$/, '');
const LOCAL_DIR = path.join(__dirname, 'data');
const mode = TOKEN && /^[\w.-]+\/[\w.-]+$/.test(REPO) ? 'github' : 'local';

const status = { mode, repo: mode === 'github' ? REPO : null, ok: true, error: '' };
const fail = (e) => { status.ok = false; status.error = String((e && e.message) || e).slice(0, 200); throw e; };

// ---------- GitHub ----------
const shas = new Map(); // ceļš → pēdējais zināmais faila sha (vajadzīgs atjaunināšanai)
const ghUrl = (p) => `${API}/repos/${REPO}/contents/${p.split('/').map(encodeURIComponent).join('/')}`;
const ghHeaders = (accept = 'application/vnd.github+json') => ({ Authorization: `Bearer ${TOKEN}`, Accept: accept, 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'gameshows' });
const ref = BRANCH ? `?ref=${encodeURIComponent(BRANCH)}` : '';

async function ghGet(p) {
  const r = await fetch(ghUrl(p) + ref, { headers: ghHeaders(), signal: AbortSignal.timeout(20000) });
  if (r.status === 404) { shas.delete(p); return null; }
  if (!r.ok) throw new Error(`GitHub ${r.status}: ${(await r.text()).slice(0, 120)}`);
  const j = await r.json();
  shas.set(p, j.sha);
  if (j.content && j.encoding === 'base64') return Buffer.from(j.content, 'base64').toString('utf8');
  // faili virs 1 MB — saturs jāņem atsevišķi
  const raw = await fetch(ghUrl(p) + ref, { headers: ghHeaders('application/vnd.github.raw'), signal: AbortSignal.timeout(60000) });
  if (!raw.ok) throw new Error(`GitHub ${raw.status}`);
  return await raw.text();
}
async function ghPut(p, text, message, retry = true) {
  if (!shas.has(p)) { try { await ghGet(p); } catch (_) {} }
  const body = { message, content: Buffer.from(text, 'utf8').toString('base64') };
  if (shas.get(p)) body.sha = shas.get(p);
  if (BRANCH) body.branch = BRANCH;
  const r = await fetch(ghUrl(p), { method: 'PUT', headers: { ...ghHeaders(), 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(120000) });
  if ((r.status === 409 || r.status === 422) && retry) { shas.delete(p); await ghGet(p).catch(() => {}); return ghPut(p, text, message, false); }
  if (!r.ok) throw new Error(`GitHub ${r.status}: ${(await r.text()).slice(0, 120)}`);
  const j = await r.json();
  shas.set(p, j.content && j.content.sha);
}
async function ghDel(p, message) {
  if (!shas.has(p)) await ghGet(p);
  if (!shas.get(p)) return;
  const body = { message, sha: shas.get(p) };
  if (BRANCH) body.branch = BRANCH;
  const r = await fetch(ghUrl(p), { method: 'DELETE', headers: { ...ghHeaders(), 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });
  if (!r.ok && r.status !== 404) throw new Error(`GitHub ${r.status}`);
  shas.delete(p);
}

// ---------- Vietējā mape ----------
const lp = (p) => path.join(LOCAL_DIR, ...p.split('/'));
const local = {
  get: async (p) => { try { return fs.readFileSync(lp(p), 'utf8'); } catch (_) { return null; } },
  put: async (p, text) => { fs.mkdirSync(path.dirname(lp(p)), { recursive: true }); fs.writeFileSync(lp(p), text); },
  del: async (p) => { try { fs.unlinkSync(lp(p)); } catch (_) {} },
};

const io = mode === 'github' ? { get: ghGet, put: ghPut, del: ghDel } : local;

// Rakstīšana pa vienai, lai GitHub nesaņem divas izmaiņas vienlaikus
let chain = Promise.resolve();
const queue = (fn) => { const r = chain.then(fn, fn); chain = r.catch(() => {}); return r; };

// ---------- Viktorīnas ----------
const ID = /^[a-z0-9][a-z0-9-]{0,47}$/;
const fileOf = (id) => `viktorinas/${id}.json`;
let index = null; // { active, items: { id: { title, updatedAt, count } } }

async function loadIndex() {
  if (index) return index;
  try {
    const t = await io.get('viktorinas/index.json');
    const j = t ? JSON.parse(t) : {};
    index = { active: ID.test(j.active || '') ? j.active : null, items: j.items && typeof j.items === 'object' ? j.items : {} };
    status.ok = true; status.error = '';
  } catch (e) { fail(e); }
  return index;
}
const saveIndex = (msg) => io.put('viktorinas/index.json', JSON.stringify(index, null, 1), msg);

const countQ = (b) => [...(b.categories || []), ...(b.round2 || [])].reduce((n, c) => n + ((c.questions || []).filter((q) => q.q).length), 0);

module.exports = {
  status: () => ({ ...status }),
  // Brīvi dokumenti (piem. dziesmu saraksts)
  async getDoc(p) { try { const t = await io.get(p); status.ok = true; status.error = ''; return t ? JSON.parse(t) : null; } catch (e) { fail(e); } },
  putDoc(p, obj, msg) { return queue(async () => { try { await io.put(p, JSON.stringify(obj, null, 1), msg); status.ok = true; status.error = ''; } catch (e) { fail(e); } }); },
  validId: (id) => ID.test(String(id || '')),
  async list() { const ix = await loadIndex(); return { active: ix.active, items: Object.entries(ix.items).map(([id, m]) => ({ id, ...m })).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)) }; },
  async get(id) {
    if (!ID.test(id)) return null;
    try { const t = await io.get(fileOf(id)); status.ok = true; status.error = ''; return t ? JSON.parse(t) : null; } catch (e) { fail(e); }
  },
  put(id, board) {
    if (!ID.test(id)) return Promise.reject(new Error('Nederīgs viktorīnas ID'));
    return queue(async () => {
      try {
        await loadIndex();
        const title = String(board.title || 'Viktorīna').slice(0, 80);
        await io.put(fileOf(id), JSON.stringify(board, null, 1), `Viktorīna: ${title}`);
        index.items[id] = { title, updatedAt: board.updatedAt || Date.now(), count: countQ(board) };
        if (!index.active) index.active = id;
        await saveIndex(`Saraksts: ${title}`);
        status.ok = true; status.error = '';
      } catch (e) { fail(e); }
    });
  },
  setActive(id) {
    return queue(async () => {
      try { await loadIndex(); if (!index.items[id]) throw new Error('Tādas viktorīnas nav'); index.active = id; await saveIndex('Aktīvā viktorīna'); }
      catch (e) { fail(e); }
    });
  },
  del(id) {
    return queue(async () => {
      try {
        await loadIndex();
        if (index.active === id) throw new Error('Aktīvo viktorīnu nevar dzēst — vispirms izvēlies citu');
        await io.del(fileOf(id), 'Dzēsta viktorīna');
        delete index.items[id];
        await saveIndex('Saraksts');
      } catch (e) { fail(e); }
    });
  },
};
