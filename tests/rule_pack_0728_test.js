/* 0.7.28 Phase2 AI 对等参与：海权封锁 / 自动防守方略 / 战争目标 / 战败割城求和 */
const path = require('path');
const J = p => require(path.join(__dirname, '..', 'js', 'core', p));
J('rng.js'); J('content.js'); J('map.js'); J('game.js'); J('chronicle.js'); J('ai.js');
const LC = globalThis.LC, G = LC.Game, C = LC.C, M = LC.Map;
let passed = 0;
function ok(cond, name) { if (!cond) { console.error('FAIL:', name); process.exitCode = 1; } else { passed++; console.log('ok -', name); } }
function fresh(seed) { const st = G.newGame(seed || 'rp28'); while (st.pendingEvent) G.resolveEventChoice(st, st.civs[st.playerCiv], 0); return st; }

// 1) AI 水师出海封锁玩家的港口
{
  let found = null;
  for (let k = 0; k < 60 && !found; k++) {
    const st = fresh('rp28-fleet-' + k); const civ = st.civs[st.playerCiv];
    for (const cid of civ.cities) {
      const c = G.getCity(st, cid); if (!G.cityHasCoast(st, c)) continue;
      const adjSea = M.neighborsOfTile(st, c.tile).concat(c.tiles || []).filter(ti => { const tt = st.tiles[ti]; return tt && (tt.terrain === 'coast' || tt.terrain === 'ocean'); });
      if (!adjSea.length) continue;
      const target = adjSea[0];
      // 找一个离目标海格 1~2 步、且不与城市相邻的水格给 AI 水师起步
      let start = -1;
      for (const nb of M.neighborsOfTile(st, target)) {
        const nt = st.tiles[nb]; if (!nt || (nt.terrain !== 'coast' && nt.terrain !== 'ocean')) continue;
        if (adjSea.indexOf(nb) >= 0) continue;
        if (st.armies.some(a => a.tile === nb)) continue;
        start = nb; break;
      }
      if (start >= 0) { found = { st, civ, c, target, start }; break; }
    }
  }
  ok(!!found, 'navy: found a coastal player port city with an AI fleet start tile nearby');
  if (found) {
    const { st, civ, c, start } = found;
    c.buildings.push('port');
    const ai = st.civs.find(x => x.alive && x.id !== civ.id);
    G.declareWar(st, ai.id, civ.id);
    const fleet = G._internal.newArmy(st, ai.id, start, { fleet: true });
    fleet.divisions.push({ tpl: ai.navalTpl.war, strength: 100 }); fleet.mp = G.maxArmyMP(st, fleet);
    ok(G.blockadedPorts(st, civ).length === 0, 'navy: port is not blockaded before the fleet arrives');
    LC.AI.fleetTurn(st, ai, fleet);
    const bp = G.blockadedPorts(st, civ);
    ok(bp.some(x => x.cityId === c.id), 'navy: AI fleetTurn sails next to the enemy port and establishes a blockade');
    ok(G.blockadeShare(st, civ) >= 0.08, 'navy: AI blockade applies the same trade-share penalty as the player');
  }
}

// 2) AI 按邻接敌情自动切换防守方略与阵型
{
  const st = fresh('rp28-stance'); const civ = st.civs[st.playerCiv]; const ai = st.civs.find(x => x.id !== civ.id);
  G.declareWar(st, ai.id, civ.id);
  const mine = st.armies.find(a => a.owner === civ.id);
  const aiArmy = st.armies.find(a => a.owner === ai.id && !a.settler);
  const nb = M.neighborsOfTile(st, mine.tile).find(t => t !== aiArmy.tile && C.TERRAIN[st.tiles[t].terrain].pass && !G.cityCenterAt(st, t) && !st.armies.some(a => a.tile === t));
  ok(nb !== undefined && !!aiArmy, 'stance: found a neighbour tile for AI army adjacency');
  if (nb !== undefined && aiArmy) {
    aiArmy.tile = nb; aiArmy.defTactic = 'steady'; aiArmy.defFormation = null;
    for (let i = 0; i < 30; i++) mine.divisions.push({ tpl: civ.templates[0], strength: 100 }); // 玩家远强
    LC.AI.stances(st, ai);
    ok(aiArmy.defTactic === 'steady' && aiArmy.defFormation === 'fangyuan', 'stance: weaker AI switches to steady + 方圆阵');
    // 现在让 AI 远强于玩家
    aiArmy.divisions = []; for (let i = 0; i < 60; i++) aiArmy.divisions.push({ tpl: ai.templates[0], strength: 100 });
    LC.AI.stances(st, ai);
    ok(aiArmy.defTactic === 'assault' || aiArmy.defTactic === 'flank', 'stance: stronger AI switches to assault/flank with an offensive formation (' + aiArmy.defTactic + '/' + aiArmy.defFormation + ')');
  }
}

// 3) 玩家接受 AI 战败求和中的割城条款
{
  const st = fresh('rp28-cede'); const civ = st.civs[st.playerCiv], ai = st.civs.find(c => c.id !== civ.id);
  // 给 AI 造一座非都城城市
  let newCity = null;
  for (let i = 0; i < st.tiles.length && !newCity; i++) {
    if (!G.canFoundCity(st, ai.id, i)) continue;
    const sa = G._internal.newArmy(st, ai.id, i, { settler: true });
    const fr = G.foundCity(st, ai, sa);
    if (fr && fr.ok && fr.city) newCity = fr.city; else G._internal.removeArmy(st, sa);
  }
  ok(!!newCity && ai.cities.length >= 2, 'cede-offer: setup AI with an extra non-capital city');
  if (newCity) {
    G.declareWar(st, ai.id, civ.id);
    // 玩家大军压到城边，构造 AI 求和提案（含割城）
    const big = G._internal.newArmy(st, civ.id, newCity.tile);
    for (let i = 0; i < 40; i++) big.divisions.push({ tpl: civ.templates[0], strength: 100 });
    st.peaceOffers = [{ civ: ai.id, year: st.year, tribute: 0, cedeCityId: newCity.id, cedeCityName: newCity.name }];
    const r = G.answerPeaceOffer(st, ai.id, true);
    ok(r.ok && !G.isWar(st, ai.id, civ.id) && G.getCity(st, newCity.id).owner === civ.id && civ.cities.indexOf(newCity.id) >= 0, 'cede-offer: accepting AI peace offer transfers the offered city and ends the war');
  }
}

// 4) AI 宣战按局势选战争目标：失地（原始首都被占）→ 夺都
{
  const st = fresh('rp28-goal'); const civ = st.civs[st.playerCiv]; const ai = st.civs.find(c => c.id !== civ.id);
  const pcap = G.getCity(st, civ.cities[0]);
  // 把玩家的城设为“AI 的原始首都”（被玩家占着）
  st.originalCapitals = [{ cityId: pcap.id, civId: ai.id, name: pcap.name }];
  st.turn = 10;
  ai.warPlan = {}; ai.warPlan[civ.id] = st.turn; ai.truceUntil = {};
  try { LC.AI.run(st, []); } catch (e) { console.error('AI.run threw', e); }
  const wg = ai.warGoals && ai.warGoals[civ.id];
  ok(G.isWar(st, ai.id, civ.id) && wg && wg.goal === 'capital', 'goal: AI declares with 夺都 goal when one of its original capitals is held by the target');
}

console.log('rule pack 0.7.28 tests done, passed: ' + passed);
