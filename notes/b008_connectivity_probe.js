// B-008 read-only: check whether original capitals share a walkable land component.
// Allows river tiles (navigation tech later); excludes coast/ocean/lake so naval access is required.
process.env.NODE_NO_WARNINGS = '1';
const path = require('path');
['rng.js', 'content.js', 'map.js', 'game.js', 'chronicle.js', 'ai.js'].forEach(f => require(path.join(__dirname, '..', 'js', 'core', f)));
const { Game: G, C, Map: M } = globalThis.LC;
const seeds = process.argv.slice(2).length ? process.argv.slice(2) : ['suite-08', 'suite-03'];
for (const seed of seeds) {
  const st = G.newGame(seed);
  const caps = st.originalCapitals.map(o => ({ ...o, city: G.getCity(st, o.cityId) }));
  const start = caps[0].city.tile;
  const seen = new Set([start]), q = [start];
  for (let h = 0; h < q.length; h++) {
    for (const v of M.neighborsOfTile(st, q[h])) {
      const t = st.tiles[v];
      const landOrRiver = C.TERRAIN[t.terrain].pass || t.terrain === 'river';
      if (!landOrRiver || seen.has(v)) continue;
      seen.add(v); q.push(v);
    }
  }
  console.log(JSON.stringify({
    seed, version: C.VERSION, size: st.cols + 'x' + st.rows, landComponent: seen.size,
    capitals: caps.map(o => ({ name: o.name, civ: st.civs[o.civId].name, tile: o.city.tile, landConnectedToPlayer: seen.has(o.city.tile) })),
  }));
}
