// 🔐 Vadītāja PIN pārbaude visām spēlēm ar minēšanas ierobežojumu.
// 5 kļūdas no vienas adreses vai 30 kļūdas kopā 15 minūtēs → PIN pieņemšana uz laiku apstājas.
// Kopējais limits strādā arī tad, ja uzbrucējs viltotu savu IP. Kas ielogojies sākumlapā ar paroli (hub sīkdatne),
// tiek ielaists bez PIN — tāpēc īstais vadītājs netiek izslēgts pat uzbrukuma laikā.
const crypto = require('crypto');

const LOCK_MS = 15 * 60e3, PER_IP = 5, GLOBAL = 30;
const cfg = { pin: '1234', hubOk: () => false };
const fails = new Map();
let all = [];
const digest = (s) => crypto.createHash('sha256').update(String(s)).digest();
const ipOf = (headers, addr) => String(headers['x-forwarded-for'] || '').split(',')[0].trim() || String(addr || '?');
// Testa boti admin panelī pieslēdzas no paša servera (127.0.0.1, bez starpnieka galvenes)
const isLocal = (headers, addr) => !headers['x-forwarded-for'] && /^(::1|127\.|::ffff:127\.)/.test(String(addr || ''));

function check(headers = {}, address = '', pin) {
  if (cfg.hubOk(headers)) return null;
  const p = String(pin ?? '').slice(0, 64);
  if (!p) return 'Ievadi PIN';
  const ok = crypto.timingSafeEqual(digest(p), digest(cfg.pin));
  if (isLocal(headers, address)) return ok ? null : 'Nepareizs PIN';
  const now = Date.now();
  all = all.filter((t) => now - t < LOCK_MS);
  const ip = ipOf(headers, address);
  const f = (fails.get(ip) || []).filter((t) => now - t < LOCK_MS);
  if (f.length >= PER_IP || all.length >= GLOBAL) {
    const first = f.length >= PER_IP ? f[0] : all[0];
    return `Pārāk daudz nepareizu PIN. Mēģini pēc ${Math.ceil((first + LOCK_MS - now) / 60000)} min vai ieej caur sākumlapu ar paroli.`;
  }
  if (ok) { fails.delete(ip); return null; }
  f.push(now); fails.set(ip, f); all.push(now);
  if (fails.size > 5000) fails.clear();
  return 'Nepareizs PIN';
}

module.exports = {
  configure(c) { Object.assign(cfg, c); },
  checkSocket: (socket, pin) => check(socket.handshake.headers, socket.handshake.address, pin),
  checkReq: (req, pin) => check(req.headers, req.socket && req.socket.remoteAddress, pin),
};
