/* 推演日志统计与中途快照（调试用） */
const path = require('path');
const J = p => require(path.join(__dirname, '..', 'js', 'core', p));
J('rng.js'); J('content.js'); J('map.js'); J('game.js'); J('ai.js');
const LC = globalThis.LC, G = LC.Game, C = LC.C, R = LC.Rng;
const fs = require('fs');
const testPath = path.join(__dirname, 'core_test.js');
// 复用 core_test 的 playerAct：把它抽出来代价大，这里直接内联一份简单版
function playerAct(st) {
  const civ = st.civs[st.playerCiv];
  if (!civ || !civ.alive) return;
  if (!civ.focus) { for (const b of C.FOCUS_BRANCHES) for (const n of b.nodes) if (G.focusState(st, civ, n) === 'available') { G.startFocus(st, civ, n.id); break; } }
  if (!civ.research) { const t = C.TECHS.find(t => G.techAvailable(civ, t)); if (t) G.startResearch(st, civ, t.id); }
  if (st.turn === 6 || st.turn === 14 || st.turn === 24) {
    if (civ.wars.length < 2) { const ts = st.civs.filter(c => c.alive && c.id !== civ.id && civ.wars.indexOf(c.id) < 0); if (ts.length) G.declareWar(st, civ.id, R.pick(st, ts).id); }
  }
  civ.cities.forEach(cid => {
    const city = G.getCity(st, cid); if (!city || city.queue.length > 0) return;
    const missing = C.BUILDINGS.filter(b => city.buildings.indexOf(b.id) < 0 && (!b.req || civ.techs.includes(b.req)));
    if (missing.length && R.chance(st, 0.7)) { G.queueBuilding(st, civ, cid, R.pick(st, missing).id); return; }
    const tpls = civ.templates.map(id => st.templates[id]).filter(t => t && G.templateAvailable(st, civ, t));
    if (tpls.length) G.queueDivision(st, civ, cid, R.pick(st, tpls).id);
  });
  st.armies.filter(a => a.owner === civ.id).forEach(a => {
    if (a.mp <= 0) return;
    const reach = G.reachableTiles(st, civ.id, a); const keys = Object.keys(reach); if (!keys.length) return;
    const attackKeys = keys.filter(k => reach[k].attack);
    const target = attackKeys.length && R.chance(st, 0.8) ? R.pick(st, attackKeys) : R.pick(st, keys);
    G.moveArmy(st, civ.id, a.id, Number(target));
  });
  st.armies.filter(a => a.owner === civ.id && a.settler).forEach(a => { if (G.canFoundCity(st, civ.id, a.tile)) G.foundCity(st, civ, a); });
}
const seed = process.argv[2] || 'alpha';
const st = G.newGame(seed);
for (let t = 0; t < C.MAX_TURNS; t++) {
  if (!st.civs[st.playerCiv].alive) break;
  playerAct(st);
  const res = G.endTurn(st);
  while (st.pendingEvent) G.resolveEventChoice(st, st.civs[st.playerCiv], R.randInt(st, C.EVENT_BY_ID[st.pendingEvent].choices.length));
  if (st.turn % 30 === 0) {
    console.log('--- turn', st.turn, 'year', st.year);
    for (const c of st.civs) if (c.alive) {
      const cities = c.cities.map(id => G.getCity(st, id));
      const inc = G.civIncome(st, c);
      console.log(' ', c.name, 'gold', Math.round(c.gold), '(+' + Math.round(inc.gold) + ')', 'mp', Math.round(c.manpower), 'stab', Math.round(c.stability), 'cities', cities.map(x => x.name + ':' + x.pop).join(','), 'armies', st.armies.filter(a => a.owner === c.id).length, 'divs', st.armies.filter(a => a.owner === c.id).reduce((s, a) => s + a.divisions.length, 0), 'wars', c.wars.join(','), 'tpl', c.templates.length, 'bldg', cities.map(x => x.buildings.length).join(','));
    }
    console.log('  bandits', st.armies.filter(a => a.owner === -1).length, 'pending event', st.pendingEvent);
  }
}
const kinds = {};
for (const l of st.log) { if (l.k.indexOf(' ') >= 0) kinds[l.k] = (kinds[l.k] || 0) + 1; }
const counts = { field: 0, assault: 0, capture: 0, found: 0, recruitTpl: 0, fieldWinAtt: 0, peace: 0, war: 0 };
for (const l of st.log) {
  if (l.x.includes('【野战】')) counts.field++;
  if (l.x.includes('【攻城】')) counts.assault++;
  if (l.x.includes('【陷城】')) counts.capture++;
  if (l.x.includes('筑城立邑')) counts.found++;
  if (l.x.includes('编成「')) counts.recruitTpl++;
  if (l.x.includes('【宣战】')) counts.war++;
  if (l.x.includes('【议和】')) counts.peace++;
}
console.log('counts', counts);
console.log('log kinds', Object.entries(st.log.reduce((m, l) => { m[l.k] = (m[l.k] || 0) + 1; return m; }, {})));
const sample = st.log.filter(l => l.x.includes('【野战】') || l.x.includes('【攻城】') || l.x.includes('【陷城】')).slice(0, 12);
console.log('battle samples:'); sample.forEach(l => console.log(' ', l.t, l.x));
const lastWar = st.log.filter(l => l.k === 'war').slice(-15);
console.log('last war logs:'); lastWar.forEach(l => console.log(' ', l.t, l.x));
