/* 0.7.25 规则包测试：A1 胜利进度 / A4 产出对账 / B11 朝堂好感反作用 / B12① AI 非战争动作 / B13 事件链 / B14 城市角色 */
const path = require('path');
const J = p => require(path.join(__dirname, '..', 'js', 'core', p));
J('rng.js'); J('content.js'); J('map.js'); J('game.js'); J('chronicle.js'); J('ai.js');
const LC = globalThis.LC, G = LC.Game, C = LC.C, M = LC.Map;
let passed = 0;
function ok(cond, name) { if (!cond) { console.error('FAIL:', name); process.exitCode = 1; } else { passed++; console.log('ok -', name); } }
function fresh(seed) { const st = G.newGame(seed || 'rp25'); while (st.pendingEvent) G.resolveEventChoice(st, st.civs[st.playerCiv], 0); return st; }
function near(a, b, eps) { return Math.abs(a - b) < (eps || 1e-6); }

// A1 胜利进度
{
  const st = fresh('rp25-vp'); const civ = st.civs[st.playerCiv];
  const vp = G.victoryProgress(st);
  ok(Array.isArray(vp) && vp.length === 5, 'A1: victoryProgress returns five victory tracks');
  ok(vp.map(v => v.id).join(',') === C.VICTORY_ORDER.join(','), 'A1: tracks follow VICTORY_ORDER');
  const by = {}; vp.forEach(v => { by[v.id] = v; });
  ok(by.unification.items[0].cur === 4 && by.unification.ready === false, 'A1: unification shows four remaining rivals');
  ok(by.domination.items[0].cur === 1 && by.domination.items[0].need === 5 && by.domination.ready === false, 'A1: domination shows 1/5 original capitals');
  ok(by.domination.hint.indexOf('尚缺') >= 0, 'A1: domination hint lists missing capitals');
  ok(by.economic.items.some(i => i.label === '世界贸易份额') && by.economic.items.some(i => i.label === '门槛年份'), 'A1: economic track lists share / gate year');
  ok(by.culture.items.some(i => i.label === '认可我国文化的城市') && by.culture.items.some(i => i.label === '世界奇观'), 'A1: culture track lists acceptance / wonders');
  ok(by.highScore.items.some(i => i.label === '当前名次') && by.highScore.items.some(i => i.label === '距第一名分差'), 'A1: high-score track lists rank and gap');
  // 同口径：经济门槛年份前不 ready
  ok(by.economic.ready === false && st.year < 81, 'A1: economic victory is not ready before gate year');
}

// A4 产出对账 + B14 城市角色
{
  const st = fresh('rp25-role'); const civ = st.civs[st.playerCiv]; const city = G.getCity(st, civ.cities[0]);
  ok(G.cityRoleInfo(st, city) === null, 'B14: fresh city has no role yet');
  // 先加一座粮仓（仍未成型）
  city.buildings.push('granary');
  ok(G.cityRoleInfo(st, city) === null, 'B14: one building alone does not form a role');
  city.buildings.push('aqueduct');
  const role = G.cityRoleInfo(st, city);
  ok(role && role.id === 'breadbasket' && role.name === '粮城', 'B14: granary + aqueduct forms the 粮城 role');
  // 加一座学宫、太学以外的两座 → 学城
  const city2 = G.getCity(st, civ.cities[0]);
  // 另测其它组合（直接建一个临时城市对象测试纯函数）
  ok(G.cityRoleInfo(st, { buildings: ['market', 'bank'] }).id === 'merchant', 'B14: market + bank forms 商城');
  ok(G.cityRoleInfo(st, { buildings: ['workshop', 'guildhall'] }).id === 'artisan', 'B14: workshop + guildhall forms 工城');
  ok(G.cityRoleInfo(st, { buildings: ['library', 'university'] }).id === 'academy', 'B14: library + university forms 学城');
  ok(G.cityRoleInfo(st, { buildings: ['barracks', 'walls'] }).id === 'garrison', 'B14: barracks + walls forms 兵城');
  // 派一位令长，验证 A4 对账（含总督项）
  const ch = G.getCourtiers(st, civ).find(c => c.age >= 16 && !c.office && !c.armyId && !c.governs && !c.governsProv && !c.task);
  if (ch) G.assignChar(st, civ, ch.id, { type: 'post', id: city.id });
  const y = G.cityYields(st, civ, city);
  ok(!!y.bd && !!y.bd.tiles && !!y.bd.buildings, 'A4: cityYields exposes a breakdown snapshot');
  ok(near(y.bd.roleMult.food, 1.08) && y.role === 'breadbasket', 'B14/A4: role multiplier is applied and reported (food x1.08)');
  const bd = y.bd;
  const foodBase = bd.tiles.food + bd.buildings.food;
  const expFood = foodBase * (1 + bd.mods.foodPct) * bd.stabMult * bd.provinceMult * bd.roleMult.food * (1 + bd.weatherFood);
  ok(near(y.foodGross, expFood, 1e-4), 'A4: food breakdown reconciles to foodGross (got ' + y.foodGross + ' vs ' + expFood + ')');
  const prodBase = bd.tiles.prod + bd.buildings.prod;
  const expProd = prodBase * (1 + bd.mods.prodPct + bd.gov.admin) * bd.stabMult * bd.provinceMult * (1 + bd.provinceGovProd) * bd.roleMult.prod;
  ok(near(y.prod, expProd, 1e-4), 'A4: production breakdown reconciles to y.prod');
  const goldBase = bd.tiles.gold + bd.buildings.gold + bd.flat.gold;
  const expGold = goldBase * (1 + bd.mods.goldPct + bd.gov.admin) * bd.stabMult * bd.provinceMult * bd.provinceTax * (1 + bd.provinceGovProd) * bd.roleMult.gold;
  ok(near(y.gold, expGold, 1e-4), 'A4: gold breakdown reconciles to y.gold');
  const sciBase = bd.tiles.sci + bd.buildings.sci + bd.flat.sci + bd.popBase.sci + bd.popBonus.sci;
  const expSci = sciBase * (1 + bd.mods.sciPct + bd.gov.learn) * bd.stabMult * bd.provinceMult * (1 + bd.provinceGovSci) * bd.roleMult.sci;
  ok(near(y.sci, expSci, 1e-4), 'A4: science breakdown reconciles to y.sci');
  const culBase = bd.tiles.culture + bd.buildings.culture + bd.flat.culture + bd.popBase.culture + bd.popBonus.culture;
  const expCul = culBase * (1 + bd.mods.culturePct + bd.gov.learn) * bd.stabMult * bd.provinceMult * (1 + bd.provinceGovSci) * bd.roleMult.culture;
  ok(near(y.culture, expCul, 1e-4), 'A4: culture breakdown reconciles to y.culture');
}

// B11 朝堂好感反作用：在任缓慢涨、闲居缓慢跌
{
  const st = fresh('rp25-court'); const civ = st.civs[st.playerCiv]; const city = G.getCity(st, civ.cities[0]);
  const court = G.getCourtiers(st, civ).filter(c => c.age >= 16 && !c.office && !c.armyId && !c.governs && !c.governsProv && !c.task);
  const a = court[0], b = court[1];
  ok(!!a && !!b, 'B11: two free courtiers available');
  if (a && b) {
    // 0.7.30 派系：让所有朝臣同为军功派（军功派占上风），同派每年 +0.25 好感；这样 +/- 预期可精确断言
    G.getCourtiers(st, civ).forEach(c => { if (c.age >= 16) c.stats = { martial: 12, prowess: 3, intrigue: 2, stewardship: 2, charisma: 2 }; });
    a.opinion = 50; b.opinion = 50;
    G.assignChar(st, civ, a.id, { type: 'task', id: 'trade' }); // 在任
    // b 保持闲居
    G.processCourtOpinion(st, civ, []);
    ok(a.opinion > 50 && near(a.opinion, 51.05), 'B11: serving courtier gains +0.8 opinion per year (+0.25 same-faction bonus)');
    ok(b.opinion < 50 && near(b.opinion, 49.05), 'B11: idle courtier loses -1.2 opinion per year (+0.25 same-faction bonus)');
  }
}

// B12① AI 非战争动作：AI 会研习政策卡（同规则同花费）
{
  const st = fresh('rp25-ai'); st.turn = 10;
  st.civs.forEach(c => { if (c.id !== st.playerCiv) { c.culture = 400; c.gold = 300; c.faith = 100; } });
  let anyBefore = 0; st.civs.forEach(c => { if (c.id !== st.playerCiv) anyBefore += (c.policyOwned || []).length; });
  for (let k = 0; k < 25 && anyBefore === 0; k++) {
    st.civs.forEach(c => { if (c.id !== st.playerCiv) { c.culture = Math.max(c.culture, 400); c.gold = Math.max(c.gold, 300); c.faith = Math.max(c.faith, 100); } });
    st.civs.forEach(c => { if (c.id !== st.playerCiv) LC.AI.domestic(st, c); });
    anyBefore = 0; st.civs.forEach(c => { if (c.id !== st.playerCiv) anyBefore += (c.policyOwned || []).length; });
  }
  ok(anyBefore > 0, 'B12: AI studies and activates policy cards using its own culture');
  let spent = false; st.civs.forEach(c => { if (c.id !== st.playerCiv && (c.policyOwned || []).length > 0) { if (c.culture < 400) spent = true; } });
  ok(spent, 'B12: AI pays the same culture cost as the player for policy cards');
}

// B13 事件链：选择前序事件 → 若干年后自动接续 → 再选 → 再接续
{
  const st = fresh('rp25-chain'); const civ = st.civs[st.playerCiv];
  ok(!!C.EVENT_BY_ID['chain_drought_2'] && !!C.EVENT_BY_ID['chain_drought_3'] && !!C.EVENT_BY_ID['chain_border_2'] && !!C.EVENT_BY_ID['chain_trade_2'], 'B13: chain events are registered');
  ok(C.EVENTS.every(e => e.id !== 'chain_drought_2' || e.chain === true), 'B13: chain events are flagged so the random pool skips them');
  st.pendingEvent = 'drought';
  const r = G.resolveEventChoice(st, civ, 0);
  ok(r.ok && Array.isArray(st.pendingChains) && st.pendingChains.some(x => x.id === 'chain_drought_2'), 'B13: choosing the drought event schedules its follow-up');
  const due = st.pendingChains.find(x => x.id === 'chain_drought_2').dueTurn;
  ok(due === st.turn + 2, 'B13: follow-up is due two years later');
  st.turn = due;
  const ev = G.maybeEvent(st);
  ok(ev && ev.id === 'chain_drought_2', 'B13: maybeEvent returns the due chain event before any random event');
  st.pendingEvent = ev.id;
  const r2 = G.resolveEventChoice(st, civ, 1);
  ok(r2.ok && st.pendingChains.some(x => x.id === 'chain_drought_3'), 'B13: second link schedules the third link');
  const ev3st = fresh('rp25-chain2'); ev3st.turn = 10;
  ev3st.pendingChains = [{ id: 'chain_trade_2', dueTurn: 10 }];
  const evt = G.maybeEvent(ev3st);
  ok(evt && evt.id === 'chain_trade_2', 'B13: a due trade-chain event also fires through maybeEvent');
}

// B8 帝国治理成本：第 5 城起每年行政开支 1.2 金/城（同规则同扣）
{
  const st = fresh('rp25-admin'); const civ = st.civs[st.playerCiv];
  // 用拓荒队给玩家铺到 5 城
  for (let guard = 0; guard < 400 && civ.cities.length < 5; guard++) {
    let ti = -1;
    for (let i = 0; i < st.tiles.length; i++) { if (G.canFoundCity(st, civ.id, i)) { ti = i; break; } }
    if (ti < 0) break;
    const sa = G._internal.newArmy(st, civ.id, ti, { settler: true });
    const fr = G.foundCity(st, civ, sa);
    if (!fr || !fr.ok) { G._internal.removeArmy(st, sa); break; }
  }
  ok(civ.cities.length === 5, 'B8: setup player with 5 cities (got ' + civ.cities.length + ')');
  if (civ.cities.length === 5) {
    civ.gold = 500; civ.stability = 70;
    const inc = G.civIncome(st, civ);
    G._internal.processEconomy(st, civ);
    const expect = 500 + inc.gold - 1.2;
    ok(Math.abs(civ.gold - expect) < 1e-6, 'B8: 5th city adds 1.2 gold/year governance cost (gold ' + civ.gold + ' vs ' + expect + ')');
  }
}

// B12② 列国也冲经济/文化胜利：同条件同保持年数；提前 2 年预警；保持满即结束
{
  const st = fresh('rp25-rival'); st.year = 121;
  const pc = st.civs[st.playerCiv];
  const rival = st.civs.find(c => c.alive && c.id !== pc.id);
  const rcity = G.getCity(st, rival.cities[0]);
  rival.culture = 200000; rival.cultureEarned = 200000; rival.prestige = 500; rival.policies = ['light_tax', 'farm_policy', 'craft_policy'];
  rcity.wonders = ['pyramid', 'gardens', 'great_wall', 'library'];
  const cs = G.cultureSummary(st, rival);
  ok(G.cultureConditionsMet(st, rival) === true, 'B12②: rigged rival meets culture victory conditions (accept ' + Math.round(cs.acceptPct) + '%, share ' + Math.round(cs.share) + '%, wonders ' + cs.wonders + ')');
  let warned = false, won = null;
  for (let k = 0; k < 5 && !won; k++) {
    G.updateCultureState(st);
    won = G.checkRivalVictory(st);
    if (st.rivalWarned && st.rivalWarned[rival.id + ':culture']) warned = true;
  }
  ok(warned, 'B12②: rival victory warning fires 2 holding years before the win');
  ok(!!won && won.type === 'culture' && won.civId === rival.id && st.finished === true, 'B12②: rival completing the hold ends the game with a rivalVictory record');
  ok(st.rivalVictory && st.rivalVictory.hold >= st.rivalVictory.need, 'B12②: rivalVictory records hold/need years (same rule as player)');
  // 玩家先达成胜利的同一回合，不应被 AI 胜利覆盖（checkVictory 先走）
  const st2 = fresh('rp25-rival2'); st2.year = 121;
  const r2 = st2.civs.find(c => c.alive && c.id !== st2.playerCiv);
  const rc2 = G.getCity(st2, r2.cities[0]);
  r2.culture = 200000; r2.cultureEarned = 200000; r2.prestige = 500; rc2.wonders = ['pyramid', 'gardens', 'great_wall', 'library'];
  r2.cultureVictoryHold = 4; // 还差一年，checkRivalVictory 本轮不触发
  ok(G.checkRivalVictory(st2) === null && !st2.finished, 'B12②: rival not yet at required holding years does not trigger victory');
}

console.log('rule pack 0.7.25 tests done, passed: ' + passed);
