// Spēlētāju selfiji (pēc izvēles). Glabājas tikai servera atmiņā — netiek rakstīti diskā vai GitHub,
// pazūd pēc servera restarta. Telefons foto samazina līdz ~240×240 JPEG pirms sūtīšanas.
const NS = new Map(); // ns -> Map(playerId -> { buf, v })
const MAX_PER_NS = 60;
const MAX_BYTES = 120 * 1024;
const ID_RE = /^[a-f0-9]{4,32}$/;

function bucket(ns) { if (!NS.has(ns)) NS.set(ns, new Map()); return NS.get(ns); }
function versions(ns) { const o = {}; for (const [id, x] of bucket(ns)) o[id] = x.v; return o; }

function parse(data) {
  if (typeof data !== 'string' || data.length > MAX_BYTES * 1.4) return null;
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(data);
  if (!m) return null;
  const buf = Buffer.from(m[1], 'base64');
  if (buf.length < 200 || buf.length > MAX_BYTES || buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) return null;
  return buf;
}

// io — Socket.IO namespace; broadcast — spēles stāvokļa izsūtīšana, lai TV uzreiz pārzīmē
function attach(io, broadcast) {
  const ns = io.name.replace(/^\//, '');
  const b = bucket(ns);
  io.on('connection', (socket) => {
    socket.emit('photos', versions(ns));
    let last = 0;
    socket.on('player:photo', (data, cb) => {
      const done = typeof cb === 'function' ? cb : () => {};
      const id = socket.data.playerId;
      if (!id || !ID_RE.test(id)) return done({ error: 'Vispirms pievienojies spēlei' });
      if (Date.now() - last < 1500) return done({ error: 'Pārāk bieži' });
      last = Date.now();
      if (data === null) { if (b.delete(id)) { io.emit('photos', versions(ns)); broadcast(); } return done({ ok: true }); }
      const buf = parse(data);
      if (!buf) return done({ error: 'Foto neizdevās nolasīt' });
      const prev = b.get(id);
      if (prev && prev.buf.equals(buf)) return done({ ok: true });
      b.delete(id); b.set(id, { buf, v: Date.now().toString(36) });
      while (b.size > MAX_PER_NS) b.delete(b.keys().next().value);
      io.emit('photos', versions(ns));
      broadcast();
      done({ ok: true });
    });
  });
}

function route(app) {
  app.get('/foto/:ns/:id.jpg', (req, res) => {
    const b = NS.get(req.params.ns), x = b && ID_RE.test(req.params.id) && b.get(req.params.id);
    if (!x) return res.status(404).end();
    res.set({
      'Content-Type': 'image/jpeg',
      'Cache-Control': 'private, max-age=86400',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
    });
    res.end(x.buf);
  });
}

module.exports = { attach, route };
