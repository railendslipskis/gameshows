// Godīga pogas spiešana: kompensē katra telefona tīkla aizturi.
// Serveris ik pēc 2 s mēra katra savienojuma RTT (turp-atpakaļ laiku). Kad kāds nospiež pogu,
// serveris īsu brīdi (parasti 40–100 ms) pagaida, vai nav vēl kāds, kurš patiesībā nospieda agrāk,
// bet kura signāls ceļoja ilgāk. Uzvar mazākais „spiediena laiks” = pienākšanas laiks − aizture.
const CAP = 250;       // vairāk par šo nekompensējam (lai lēns savienojums nekļūst par priekšrocību)
const MIN_WINDOW = 40; // ms

// Mēra RTT visiem namespace savienojumiem
function track(io) {
  io.on('connection', (socket) => {
    const samples = [];
    const tick = () => {
      if (!socket.connected) return;
      const t0 = Date.now();
      socket.timeout(3000).emit('vk:ping', (err) => {
        if (err) return;
        samples.push(Date.now() - t0);
        if (samples.length > 9) samples.shift();
        const s = [...samples].sort((a, b) => a - b);
        socket.data.rtt = s[Math.floor((s.length - 1) / 2)]; // mediāna — viens lēns mērījums netraucē
      });
    };
    tick();
    const iv = setInterval(tick, 2000);
    socket.on('disconnect', () => clearInterval(iv));
  });
}

// factor: cik RTT daļu kompensēt.
//   1   — signāls „spied!” nāk uz telefonu (Viktorīna: poga ieslēdzas telefonā) → kompensē ceļu turp un atpakaļ
//   0.5 — signāls nāk no TV skaļruņiem (Uzmini dziesmu) → kompensē tikai ceļu no telefona uz serveri
// award(playerId, pressedAt) — pārbauda, vai spēlētājs vēl drīkst, un piešķir; atgriež true, ja piešķīra
function judge(io, { factor = 1, award }) {
  let pending = null;
  const comp = (s) => Math.min(CAP, Math.max(0, (s && s.data.rtt) || 0) * factor);
  function resolve() {
    const list = pending.entries.sort((a, b) => a.est - b.est || a.at - b.at);
    pending = null;
    for (const e of list) if (award(e.id, e.est)) return;
  }
  return {
    press(socket, id) {
      const now = Date.now(), c = comp(socket);
      if (!pending) {
        const maxC = Math.max(0, ...[...io.sockets.values()].filter((s) => s.data.playerId).map(comp));
        const wait = Math.max(MIN_WINDOW, Math.min(CAP, maxC - c + 30));
        pending = { entries: [], timer: setTimeout(resolve, wait) };
      }
      if (!pending.entries.some((e) => e.id === id)) pending.entries.push({ id, est: now - c, at: now });
    },
    cancel() { if (pending) { clearTimeout(pending.timer); pending = null; } },
  };
}

module.exports = { track, judge };
