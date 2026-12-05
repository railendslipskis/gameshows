// Kopīgs "vakara apbalvojumu" aprēķins visām spēlēm.
// stats: { id: { name, ...skaitļi } }, defs: [{ icon, title, get(s) → skaitlis|null, low?, min?, fmt? }]
function buildAwards(stats, defs, { max = 6 } = {}) {
  const out = [];
  for (const d of defs) {
    const vals = Object.entries(stats).map(([id, s]) => [id, d.get(s)]).filter(([, v]) => v != null && Number.isFinite(v) && (d.low ? true : v >= (d.min ?? 1)));
    if (!vals.length) continue;
    const best = d.low ? Math.min(...vals.map((x) => x[1])) : Math.max(...vals.map((x) => x[1]));
    const ids = vals.filter(([, v]) => v === best).map(([id]) => id);
    if (ids.length > 3) continue; // pārāk daudz vienādu — balva nav interesanta
    out.push({ icon: d.icon, title: d.title, ids, names: ids.map((id) => stats[id].name), value: d.fmt ? d.fmt(best) : String(best) });
    if (out.length >= max) break;
  }
  return out;
}
const secs = (ms) => (ms / 1000).toFixed(2).replace('.', ',') + ' s';
module.exports = { buildAwards, secs };
