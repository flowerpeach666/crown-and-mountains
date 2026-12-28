/* 0.7.24 规则包测试：补给线路 / 防守方略 / 地方兵源粮秣 / 战争目标与和约 / 水师封锁 / 朝堂跨岗代价 */
const path = require('path');
const J = p => require(path.join(__dirname, '..', 'js', 'core', p));
J('rng.js'); J('content.js'); J('map.js'); J('game.js'); J('chronicle.js'); J('ai.js');
const LC = globalThis.LC, G = LC.Game, C = LC.C, M = LC.Map;
let passed = 0;
function ok(cond, name) { if (!cond) { console.error('FAIL:', name); process.exitCode = 1; } else { passed++; console.log('ok -', name); } }
function fresh(seed) { const st = G.newGame(seed || 'rp'); while (st.pendingEvent) G.resolveEventChoice(st, st.civs[st.playerCiv], 0); return st; }
function freeCourtier(st, civ, except) {
  return G.getCourtiers(st, civ).find(c => c.age >= 16 && c.id !== (except && except.id) && !c.office && !c.armyId && !c.governs && !c.governsProv && !c.task);
}

// 1 补给线路：补给线按通路计；驰道减半；粮仓 +1 半径
{
  const st = fresh('rp-supply'); const civ = st.civs[st.playerCiv];
  const city = G.getCity(st, civ.cities[0]); const army = st.armies.find(a => a.owner === civ.id);
  let sup = G.armySupplyInfo(st, army);
  ok(sup.level === 1 && sup.dist === 0, 'supply: army at home city is fully supplied');
  ok(sup.range === 7, 'supply: base full range on own territory is 7');
  // 沿可通行陆地 BFS 找一条离城 8~10 格的路径，把终点作为军队位置并改成本国领土
  const prev = {}; const q = [city.tile]; prev[city.tile] = -1; let target = -1, pathTiles = null;
  for (let h = 0; h < q.length && target < 0; h++) {
    const u = q[h];
    const d = M.tileDist(st, city.tile, u);
    if (d >= 8) {
      const pth = []; for (let cur = u; cur !== -1; cur = prev[cur]) pth.push(cur); pth.reverse();
      // 要求路径长度≈六角距离（没有绕远）且终点不是城中心
      if (pth.length - 1 === d && !G.cityCenterAt(st, u)) { target = u; pathTiles = pth; break; }
    }
    const nbs = M.neighborsOfTile(st, u);
    for (const v of nbs) {
      if (prev[v] !== undefined) continue;
      if (G.cityCenterAt(st, v)) continue;
      if (st.armies.some(a => a.tile === v && a !== army)) continue;
      if (!C.TERRAIN[st.tiles[v].terrain].pass) continue;
      prev[v] = u; q.push(v);
    }
  }
  ok(target >= 0 && pathTiles, 'supply: found a land path 8+ tiles from capital for the road test');
  if (target >= 0) {
    army.tile = target; st.tiles[target].owner = civ.id;
    const before = G.armySupplyInfo(st, army);
    ok(before.level === 0.5, 'supply: 8 tiles away with no road is tight (0.5)');
    for (let i = 1; i < pathTiles.length; i++) st.tiles[pathTiles[i]].road = true;
    const after = G.armySupplyInfo(st, army);
    ok(after.level === 1 && after.dist < before.dist, 'supply: a road along the path halves effective distance and restores full supply');
  }
  army.tile = city.tile; city.buildings.push('granary');
  sup = G.armySupplyInfo(st, army);
  ok(sup.range === 8, 'supply: granary city extends full-supply range by 1');
}

// 2 防守方略：设置、骑兵门槛、预览与城防生效
{
  const st = fresh('rp-defend'); const civ = st.civs[st.playerCiv], foe = st.civs.find(c => c.id !== civ.id);
  const army = st.armies.find(a => a.owner === civ.id);
  ok(G.setDefenseOrders(st, civ.id, army.id, 'assault', 'fangyuan').ok, 'defense: set tactic+formation on army');
  ok(army.defTactic === 'assault' && army.defFormation === 'fangyuan', 'defense: fields stored on army');
  ok(G.defStanceOf(st, army).id === 'assault' && G.defFormationOf(st, army).id === 'fangyuan', 'defense: getters return chosen stance/formation');
  ok(G.setDefenseOrders(st, civ.id, army.id, 'flank', undefined).ok === false, 'defense: flank requires >=25% cavalry');
  // 城防：守军主力的方略与阵型进入 stanceMult
  let cd = G.cityDefense(st, civ, G.getCity(st, civ.cities[0]));
  ok(cd.stanceMult > 1, 'defense: city garrison stance raises city defense multiplier');
  // 玩家进攻野外的敌军：守方 steady 的 def 高于 assault
  G.declareWar(st, civ.id, foe.id);
  const foeArmy = st.armies.find(a => a.owner === foe.id && !a.settler);
  const nb = M.neighborsOfTile(st, army.tile).find(t => t !== foeArmy.tile && C.TERRAIN[st.tiles[t].terrain].pass && !G.cityCenterAt(st, t) && !st.armies.some(a => a.tile === t));
  ok(nb !== undefined, 'defense: found open tile for field-battle preview');
  if (nb !== undefined) {
    foeArmy.tile = nb;
    foeArmy.defTactic = 'steady'; foeArmy.defFormation = null;
    const pvS = G.previewAttack(st, civ.id, army.id, nb, 'steady', null);
    foeArmy.defTactic = 'assault';
    const pvA = G.previewAttack(st, civ.id, army.id, nb, 'steady', null);
    ok(pvS.ok && pvA.ok && pvS.kind === 'field' && pvS.def.power > pvA.def.power, 'defense: preview reflects defender stance (steady defends better than assault)');
    const b = G.fieldBattleInit(st, civ.id, army, foeArmy, { tactic: 'steady' });
    ok(b.defTactic && b.defTactic.id === 'assault', 'defense: field battle init picks up defender stance');
  }
}

// 3 地方兵源与粮秣：开局无折扣；发达省打折；粮仓省分担口粮
{
  const st = fresh('rp-local'); const civ = st.civs[st.playerCiv];
  const city = G.getCity(st, civ.cities[0]); const prov = G.provinceOfCity(st, city);
  const tpl = st.templates[civ.templates[0]]; const base = G.deriveTemplate(tpl.comp);
  const cm0 = G.recruitCostInfo(st, civ, city, tpl);
  ok(cm0.gold === base.gold && cm0.manpower === base.manpower, 'local: no discount at start (province dev 0, admin 1)');
  prov.development = 80; prov.adminLevel = 5; prov.corruption = 0; prov.unrest = 0;
  const ch = freeCourtier(st, civ, null);
  if (ch) G.assignChar(st, civ, ch.id, { type: 'province', id: prov.id });
  const cm1 = G.recruitCostInfo(st, civ, city, tpl);
  ok(cm1.gold < base.gold && cm1.manpower < base.manpower && cm1.goldOff > 0 && cm1.mpOff > 0, 'local: developed province discounts recruitment');
  const g0 = civ.gold, m0 = civ.manpower;
  const q = G.queueDivision(st, civ, city.id, civ.templates[0]);
  ok(q.ok && Math.abs(civ.gold - (g0 - cm1.gold)) < 1e-6 && civ.manpower === m0 - cm1.manpower, 'local: queueDivision charges the discounted cost');

  const st2 = fresh('rp-grain'); const civ2 = st2.civs[st2.playerCiv]; const c2 = G.getCity(st2, civ2.cities[0]);
  const up0 = G.strategicUpkeep(st2, civ2).use.grain;
  c2.buildings.push('granary');
  const rate = G.provinceMilitaryInfo(st2, G.provinceOfCity(st2, c2)).grainRate;
  const up1 = G.strategicUpkeep(st2, civ2).use.grain;
  ok(rate > 0 && up1 < up0, 'local: granary province offsets part of stationed army grain upkeep');
}

// 4 战争目标 / 战争疲劳 / 和约条款
{
  const st = fresh('rp-war'); const civ = st.civs[st.playerCiv], foe = st.civs.find(c => c.id !== civ.id);
  civ.prestige = 30; civ.stability = 60;
  let w = G.declareWar(st, civ.id, foe.id, 'capital');
  ok(w.ok && civ.prestige === 23 && Math.abs(civ.stability - 58) < 1e-6 && civ.warGoals[foe.id].goal === 'capital', 'war: capital goal costs 7 prestige / 2 stability and is recorded');
  G.setPeace(st, civ.id, foe.id, true);
  ok(!civ.warGoals[foe.id], 'war: peace clears war goal');
  st.turn += 6; st.year += 10; civ.prestige = 30; civ.stability = 60;
  w = G.declareWar(st, civ.id, foe.id, 'tribute');
  ok(w.ok && civ.prestige === 28 && Math.abs(civ.stability - 59) < 1e-6 && civ.warGoals[foe.id].goal === 'tribute', 'war: tribute goal costs 2 prestige / 1 stability');
  civ.warExhaustion = 0; civ.stability = 60;
  for (let i = 0; i < 40; i++) G.processWarWeariness(st);
  ok(civ.warExhaustion === 60 && civ.stability < 60, 'war: weariness accrues yearly and starts hurting stability at 60');
  G.setPeace(st, civ.id, foe.id, true);
  G.processWarWeariness(st);
  ok(civ.warExhaustion === 54, 'war: weariness decays by 6 per peaceful year');

  // 赔款和约
  const st2 = fresh('rp-terms'); const a = st2.civs[st2.playerCiv], b = st2.civs.find(c => c.id !== a.id);
  a.gold = 100; b.gold = 100; a.prestige = 50; a.stability = 60;
  G.declareWar(st2, a.id, b.id);
  const fake = G._internal.newArmy(st2, a.id, G.getCity(st2, a.cities[0]).tile);
  for (let i = 0; i < 30; i++) fake.divisions.push({ tpl: a.templates[0], strength: 100 });
  const op = G.peaceDemandOptions(st2, a.id, b.id);
  ok(op && op.indemnity.ok && op.indemnity.amount > 0, 'peace: indemnity becomes available when clearly stronger');
  const amount = op.indemnity.amount, pg = a.gold, fg = b.gold;
  const pr = G.tryPeace(st2, a.id, b.id, 'indemnity');
  ok(pr.ok && !G.isWar(st2, a.id, b.id) && a.gold === pg + amount && b.gold === fg - amount, 'peace: indemnity transfers gold and ends the war');

  // 割城和约：先给对手造一座非都城城市，再把玩家大军压到城边
  const st3 = fresh('rp-cede'); const p = st3.civs[st3.playerCiv], e = st3.civs.find(c => c.id !== p.id);
  p.prestige = 60; p.stability = 60; p.gold = 100; e.gold = 100;
  let newCity = null;
  for (let i = 0; i < st3.tiles.length && !newCity; i++) {
    if (!G.canFoundCity(st3, e.id, i)) continue;
    const sa = G._internal.newArmy(st3, e.id, i, { settler: true });
    const fr = G.foundCity(st3, e, sa);
    if (fr && fr.ok && fr.city) newCity = fr.city; else G._internal.removeArmy(st3, sa);
  }
  ok(!!newCity && e.cities.length >= 2, 'peace: setup an extra non-capital enemy city');
  if (newCity) {
    G.declareWar(st3, p.id, e.id);
    const big = G._internal.newArmy(st3, p.id, newCity.tile);
    for (let i = 0; i < 30; i++) big.divisions.push({ tpl: p.templates[0], strength: 100 });
    const op3 = G.peaceDemandOptions(st3, p.id, e.id);
    ok(op3 && op3.cession.ok && op3.cession.cityId === newCity.id, 'peace: cession demand becomes available when army presses a non-capital city');
    const pc = G.tryPeace(st3, p.id, e.id, 'cession');
    ok(pc.ok && !G.isWar(st3, p.id, e.id) && G.getCity(st3, newCity.id).owner === p.id && p.cities.indexOf(newCity.id) >= 0, 'peace: cession transfers the pressed city and ends the war');
  }
}

// 5 水师封锁：临海港城被敌方战船封锁后，该国贸易额下降
{
  let found = null;
  for (let k = 0; k < 80 && !found; k++) {
    const st = fresh('rp-block-' + k); const civ = st.civs[st.playerCiv];
    for (const cid of civ.cities) {
      const c = G.getCity(st, cid); if (!G.cityHasCoast(st, c)) continue;
      let sea = M.neighborsOfTile(st, c.tile).find(ti => st.tiles[ti] && (st.tiles[ti].terrain === 'coast' || st.tiles[ti].terrain === 'ocean') && !st.armies.some(a => a.tile === ti));
      if (sea === undefined) sea = (c.tiles || []).find(ti => ti !== c.tile && st.tiles[ti] && (st.tiles[ti].terrain === 'coast' || st.tiles[ti].terrain === 'ocean') && !st.armies.some(a => a.tile === ti));
      if (sea !== undefined) { found = { st, civ, c, sea }; break; }
    }
  }
  ok(!!found, 'blockade: found a coastal city with an adjacent sea tile');
  if (found) {
    const { st, civ, c, sea } = found;
    c.buildings.push('port');
    const enemy = st.civs.find(x => x.alive && x.id !== civ.id);
    const third = st.civs.find(x => x.alive && x.id !== civ.id && x.id !== enemy.id);
    civ.tradeAgreements[third.id] = true; third.tradeAgreements[civ.id] = true;
    const before = G.tradeInfo(st, civ, third);
    ok(before && before.active && before.volume > 0, 'blockade: active trade route baseline volume > 0');
    G.declareWar(st, civ.id, enemy.id);
    const fleet = G._internal.newArmy(st, enemy.id, sea, { fleet: true });
    fleet.divisions.push({ tpl: enemy.navalTpl.war, strength: 100 });
    const bp = G.blockadedPorts(st, civ);
    ok(bp.some(x => x.cityId === c.id), 'blockade: enemy warship fleet adjacent to the port blockades it');
    ok(Math.abs(G.blockadeShare(st, civ) - 0.08) < 1e-9, 'blockade: one blockaded port = 8% trade share penalty');
    const after = G.tradeInfo(st, civ, third);
    ok(Math.abs(after.volume - before.volume * 0.92) < 1e-6, 'blockade: blockaded country loses 8% of trade volume');
    const info = G.fleetBlockadeInfo(st, fleet);
    ok(info.ports.length === 1 && info.ports[0].cityId === c.id, 'blockade: blockading fleet reports the port it is blockading');
  }
}

// 6 朝堂跨岗代价：新授空缺不收费；跨岗收费并进入一年交接期（60% 效能）；国库不足则拒绝且原职保留
{
  const st = fresh('rp-court'); const civ = st.civs[st.playerCiv]; const city = G.getCity(st, civ.cities[0]);
  const ch = freeCourtier(st, civ, null);
  ok(!!ch, 'court: a free courtier is available');
  const g0 = civ.gold;
  const r1 = G.assignChar(st, civ, ch.id, { type: 'post', id: city.id });
  ok(r1.ok && civ.gold === g0 && ch.handoverTurn !== st.turn, 'court: fresh appointment costs nothing and has no handover');
  const g1 = civ.gold;
  const r2 = G.assignChar(st, civ, ch.id, { type: 'office', id: 'chancellor' });
  ok(r2.ok && civ.gold === g1 - 20 && ch.handoverTurn === st.turn && ch.office === 'chancellor' && city.governorId === null, 'court: cross-post charges 20 gold, clears old post, starts handover');
  const full = G.charStats(st, ch), work = G.charWorkStats(st, ch);
  let reduced = true;
  C.STAT_KEYS.forEach(k => { if (Math.abs(work[k] - Math.max(1, full[k] * 0.6)) > 1e-9) reduced = false; });
  ok(reduced, 'court: handover-year work stats are 60% of normal');
  st.turn += 1;
  ok(G.charWorkStats(st, ch).stewardship === full.stewardship, 'court: handover lasts one year only');
  const ch2 = freeCourtier(st, civ, ch);
  ok(!!ch2, 'court: a second free courtier is available');
  const r3 = G.assignChar(st, civ, ch2.id, { type: 'task', id: 'trade' });
  ok(r3.ok, 'court: second courtier takes a task (fresh appointment)');
  civ.gold = 0;
  const r4 = G.assignChar(st, civ, ch2.id, { type: 'office', id: 'marshal' });
  ok(!r4.ok && /国库不足/.test(r4.msg) && ch2.task === 'trade' && ch2.office === null, 'court: cross-post refused when treasury cannot pay; old post kept');
}

console.log('rule pack 0.7.24 tests done, passed: ' + passed);
