const path = require('path');
const J = p => require(path.join(__dirname, '..', 'js', 'core', p));
J('rng.js'); J('content.js'); J('map.js'); J('game.js'); J('ai.js');
const LC = globalThis.LC, G = LC.Game, C = LC.C, R = LC.Rng;
const st = G.newGame(process.argv[2] || 'alpha');
for (let t = 0; t < 40; t++) {
  const res = G.endTurn(st);
  while (st.pendingEvent) G.resolveEventChoice(st, st.civs[st.playerCiv], 0);
  if (t < 14) {
    console.log('turn', st.turn);
    for (const c of st.civs) {
      const cities = c.cities.map(id => G.getCity(st, id));
      const settlers = st.armies.filter(a => a.owner === c.id && a.settler).map(a => a.tile + '@' + G.canFoundCity(st, c.id, a.tile));
      console.log(' ', c.name, 'gold', Math.round(c.gold), 'pop', cities.map(x => x.pop).join(','), 'wars', c.wars.join(','), 'queues', cities.map(x => x.queue.map(q => q.name).join('+')).join('|'), 'settlers', settlers.join(','), 'armies', st.armies.filter(a => a.owner === c.id).length);
    }
  }
}
console.log('logs with 拓荒/建城:', st.log.filter(l => l.x.includes('拓荒') || l.x.includes('筑城')).map(l => l.t + ' ' + l.x));
console.log('settler armies now', st.armies.filter(a => a.settler).length);
