const path = require('path');
const J = p => require(path.join(__dirname, '..', 'js', 'core', p));
J('rng.js'); J('content.js'); J('map.js');
const LC = globalThis.LC, M = LC.Map;
const size = process.argv[2] || 'standard';
const dim = M.SIZES[size] || M.SIZES.standard;
const N = dim.cols * dim.rows;
const stat = { land: [], rivers: [], passes: [], fords: [], feats: [], attempts: [], mountain: 0, pass: 0, hills: 0, forest: 0, plains: 0, desert_plains: 0, grassland: 0, desert: 0, tundra: 0, coast: 0, ocean: 0, terTotal: 0 };
let worst = null;
for (let i = 1; i <= 40; i++) {
  const m = M.generate('probe-' + i, size);
  stat.land.push(m.landRatio); stat.rivers.push(m.riverCount); stat.passes.push(m.passCount); stat.fords.push(m.fordCount);
  stat.feats.push(m.strategic.length); stat.attempts.push(m.attempt);
  for (const t of m.tiles) { stat.terTotal++; if (stat[t.terrain] !== undefined) stat[t.terrain]++; }
  if (!worst || m.landRatio < worst.landRatio) worst = m;
}
const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
console.log(size, dim.cols + 'x' + dim.rows, 'N=' + N);
console.log('landRatio avg/min/max', avg(stat.land).toFixed(3), Math.min(...stat.land).toFixed(3), Math.max(...stat.land).toFixed(3));
console.log('attempts avg/max', avg(stat.attempts).toFixed(2), Math.max(...stat.attempts));
console.log('rivers avg/min/max', avg(stat.rivers).toFixed(2), Math.min(...stat.rivers), Math.max(...stat.rivers));
console.log('passes avg', avg(stat.passes).toFixed(2), 'fords avg', avg(stat.fords).toFixed(2), 'strategic avg', avg(stat.feats).toFixed(2));
const pct = k => (100 * stat[k] / stat.terTotal).toFixed(1) + '%';
console.log('terrain %: mountain', pct('mountain'), 'hills', pct('hills'), 'forest', pct('forest'), 'plains', pct('plains'), 'desert_plains', pct('desert_plains'), 'grassland', pct('grassland'), 'desert', pct('desert'), 'tundra', pct('tundra'), 'coast', pct('coast'), 'ocean', pct('ocean'));
const show = M.generate('probe-1', size);
const mapc = { ocean: '~', coast: '-', river: '≈', grassland: '.', plains: ',', desert_plains: 'D', forest: 'f', hills: 'h', mountain: '^', desert: 'd', tundra: 't', pass: 'P', marsh: 'm', woodland: 'w', plateau: 'p' };
let rows = [];
for (let r = 0; r < show.rows; r++) {
  let row = (r % 2) ? ' ' : '';
  for (let q = 0; q < show.cols; q++) row += mapc[show.tiles[r * show.cols + q].terrain] + ' ';
  rows.push(row);
}
console.log(rows.join('\n'));
console.log('riverEdges', Object.keys(show.riverEdges).length, 'great', Object.values(show.riverEdges).filter(v => v === 2).length);
console.log('features', show.strategic.map(i => show.tiles[i].feature + '@' + i).join(' '));
