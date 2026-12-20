/* 0.6.3 map probe: default size / grand / multi-continent; lakes, islands, rivers, timing */
const path = require('path');
const J = p => require(path.join(__dirname, '..', 'js', 'core', p));
J('rng.js'); J('content.js'); J('map.js'); J('game.js');
const LC = globalThis.LC, M = LC.Map, C = LC.C;
function probe(label, opts, seed) {
  const t0 = Date.now();
  const st = LC.Game.newGame(seed || 'probe-063', opts);
  const ms = Date.now() - t0;
  let lake = 0, riverT = 0, coast = 0, ocean = 0, land = 0;
  st.tiles.forEach(t => { if (t.terrain === 'lake') lake++; else if (t.terrain === 'river') riverT++; else if (t.terrain === 'coast') coast++; else if (t.terrain === 'ocean') ocean++; else if (C.TERRAIN[t.terrain].pass) land++; });
  const comps = (function () { const seen = {}; const out = []; for (let i = 0; i < st.tiles.length; i++) { if (seen[i] || !C.TERRAIN[st.tiles[i].terrain].pass) continue; let n = 0; const stk = [i]; seen[i] = 1; while (stk.length) { const k = stk.pop(); n++; M.neighborsOfTile(st, k).forEach(nb => { if (!seen[nb] && C.TERRAIN[st.tiles[nb].terrain].pass) { seen[nb] = 1; stk.push(nb); } }); } out.push(n); } return out.sort((a, b) => b - a); })();
  console.log(label, st.cols + 'x' + st.rows, 'ms=' + ms, 'land=' + land, 'lake=' + lake, 'riverTile=' + riverT, 'coast=' + coast, 'ocean=' + ocean, 'comps=' + comps.length, 'top3=' + comps.slice(0, 3).join('/'), 'rivers=' + (st.riverCount || (st.riverEdges ? Object.keys(st.riverEdges).length : 0)), 'features=' + (st.strategic || []).length);
}
probe('default', undefined, 'probe-default');
probe('standard', { size: 'standard' }, 'probe-std');
probe('large', { size: 'large' }, 'probe-large');
probe('xlarge', { size: 'xlarge' }, 'probe-xlarge');
probe('multi', { size: 'standard', world: 'multi' }, 'probe-multi');
probe('multi-std', { size: 'standard', world: 'multi' }, 'probe-multi2');
probe('earth-reserved', { size: 'earth' }, 'probe-earth');
console.log('terrain lake exists:', !!C.TERRAIN.lake);
