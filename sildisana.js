// 🎉 Lobija izklaide: kamēr gaida pārējos, telefoni spamo emoji, un tie uzlido uz TV ekrāna.
// Katrai spēlei sava istaba; serveris tikai pārsūta (ar ātruma limitu), neko neglabā.
const EMOJI = ['😂', '🔥', '👏', '😱', '😍', '🎉', '🤡', '👀', '💀', '🍕'];
const GAMES = ['jeopardy', 'dziesmas', 'alias', 'memais', 'tonis', 'kurmis', 'blefs', 'pilseta'];
const str = (v) => (v == null ? '' : String(v).trim());

module.exports = function ({ ioServer }) {
  const io = ioServer.of('/sildisana');
  io.on('connection', (socket) => {
    let bucket = 10, last = Date.now();
    socket.on('join', ({ game } = {}) => {
      if (!GAMES.includes(game) || socket.data.game) return;
      socket.data.game = game; socket.join(game);
    });
    socket.on('emoji', ({ i, name } = {}) => {
      const game = socket.data.game; if (!game || !EMOJI[i]) return;
      // līdz ~6 emoji sekundē no viena telefona (ar nelielu rezervi straujiem piesitieniem)
      const now = Date.now(); bucket = Math.min(10, bucket + (now - last) / 1000 * 6); last = now;
      if (bucket < 1) return; bucket--;
      io.to(game).emit('emoji', { i, name: str(name).slice(0, 20) });
    });
  });
  return { EMOJI };
};
