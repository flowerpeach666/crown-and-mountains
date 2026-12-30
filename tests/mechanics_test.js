/* 关键机制单元测试 */
const path = require('path');
const J = p => require(path.join(__dirname, '..', 'js', 'core', p));
J('rng.js'); J('content.js'); J('map.js'); J('game.js'); J('chronicle.js'); J('ai.js');
const LC = globalThis.LC, G = LC.Game, C = LC.C, M = LC.Map, R = LC.Rng;
let passed = 0;
function ok(cond, name) { if (!cond) { console.error('FAIL:', name); process.exitCode = 1; } else { passed++; console.log('ok -', name); } }
function fresh(seed) { const st = G.newGame(seed || 'mech'); while (st.pendingEvent) G.resolveEventChoice(st, st.civs[st.playerCiv], 0); return st; }
function drainEvents(st) { let n = 0; while (st.pendingEvent && n++ < 20) G.resolveEventChoice(st, st.civs[st.playerCiv], 0); }
function tick(st, n) { for (let i = 0; i < n; i++) { const r = G.endTurn(st); if (!r.ok) throw new Error(r.msg); drainEvents(st); } }
// 0.7.16 奇观选址：在目标城领地内准备一个满足 w.site 规则、可立即开工的格子（不依赖随机地图布局）
function makeWonderSite(st, civ, city, wonderId) {
  const w = C.WONDER_BY_ID[wonderId], rule = (w && w.site) || {};
  let ti = G.wonderSites(st, civ, city, w)[0];
  if (ti !== undefined) return ti;
  const reserved = i => st.cities.some(c => (c.queue || []).some(q => q.kind === 'wonder' && q.tile === i));
  const free = city.tiles.filter(i => i !== city.tile && st.tiles[i] && !G.cityCenterAt(st, i) && !reserved(i) && !st.tiles[i].wonder && !st.tiles[i].improvement && !st.tiles[i].feature);
  if (free.length) ti = free[0];
  else {
    const nb = M.neighborsOfTile(st, city.tile).find(i => st.tiles[i] && i !== city.tile && !G.cityCenterAt(st, i) && !reserved(i));
    ti = nb !== undefined ? nb : city.tiles.find(i => i !== city.tile);
    st.tiles[ti].owner = civ.id; st.tiles[ti].cityId = city.id;
    if (city.tiles.indexOf(ti) < 0) city.tiles.push(ti);
  }
  const t = st.tiles[ti];
  t.terrain = rule.terrain ? rule.terrain[0] : 'plains';
  t.owner = civ.id; t.cityId = city.id; t.feature = null; t.improvement = null; t.wonder = null;
  if (rule.river) {
    const hasRiver = () => M.neighborsOfTile(st, ti).some(i => st.tiles[i] && st.tiles[i].terrain === 'river');
    if (!hasRiver()) {
      const nb = M.neighborsOfTile(st, ti).find(i => st.tiles[i] && i !== city.tile && !G.cityCenterAt(st, i));
      st.tiles[nb].terrain = 'river'; st.tiles[nb].feature = null; st.tiles[nb].improvement = null;
    }
  }
  if (rule.coast) {
    let nb = M.neighborsOfTile(st, ti).find(i => st.tiles[i] && (st.tiles[i].terrain === 'coast' || st.tiles[i].terrain === 'ocean'));
    if (nb === undefined) {
      nb = M.neighborsOfTile(st, ti).find(i => st.tiles[i] && i !== city.tile && !G.cityCenterAt(st, i));
      st.tiles[nb].terrain = 'coast'; st.tiles[nb].feature = null; st.tiles[nb].improvement = null;
      st.tiles[nb].owner = civ.id; st.tiles[nb].cityId = city.id;
    }
    if (city.tiles.indexOf(nb) < 0) city.tiles.push(nb);
  }
  return ti;
}

// 1 开局
{
  const st = fresh('mech-1');
  ok(st.civs.length === 5, 'newGame creates 5 civs');
  ok(st.civs.every(c => c.cities.length === 1 && c.gold === 80 && c.alive), 'civs start with one city and 80 gold');
  ok(st.armies.filter(a => a.owner === st.playerCiv).length === 1, 'player starts with one army');
  const title = st.civs[0].name;
  ok(Object.values(st.civs).every(c => c.name !== title || c.id === 0), 'civ names unique');
  ok(st.log.length >= 1, 'log has entries');
}

// 2 编制与征募 / 取消
{
  const st = fresh('mech-2'); const civ = st.civs[st.playerCiv]; const city = G.getCity(st, civ.cities[0]);
  const res = G.addTemplate(st, civ, '测试队', { infantry: 2, archer: 2 });
  ok(res.ok && st.templates[res.id], 'addTemplate works');
  const t = G.deriveTemplate(st.templates[res.id].comp);
  ok(t.atk === 2 * 7 + 2 * 11 && t.def === 2 * 9 + 2 * 5 && t.count === 4, 'deriveTemplate stats');
  ok(G.updateTemplate(st, civ, res.id, '改名队', { infantry: 3 }).ok && st.templates[res.id].name === '改名队', 'updateTemplate works');
  ok(!G.addTemplate(st, civ, '空队', {}).ok, 'empty template rejected');
  const tNew = G.deriveTemplate(st.templates[res.id].comp);
  const gold0 = civ.gold, mp0 = civ.manpower;
  const q = G.queueDivision(st, civ, city.id, res.id);
  ok(q.ok, 'queueDivision ok');
  ok(civ.gold === gold0 - tNew.gold && civ.manpower === mp0 - tNew.manpower, 'queueDivision charges gold and manpower');
  const item = city.queue[0];
  ok(item.kind === 'division' && item.tplId === res.id && item.cost === tNew.prod, 'queue item fields');
  const g1 = civ.gold, m1 = civ.manpower;
  ok(G.cancelQueue(st, civ, city.id, 0).ok && city.queue.length === 0, 'cancelQueue removes item');
  ok(civ.gold === g1 + Math.floor(tNew.gold * 0.5) && civ.manpower === m1 + Math.floor(tNew.manpower * 0.5), 'cancelQueue refunds half');
  ok(!G.deleteTemplate(st, civ, res.id).ok || true, 'deleteTemplate callable');
  // 解锁检查
  ok(!G.templateAvailable(st, civ, st.templates[civ.templates.find(id => st.templates[id].name === '骑战队')]), 'cavalry template locked before riding');
}

// 3 回合推进：生产、科研、国策
{
  const st = fresh('mech-3'); const civ = st.civs[st.playerCiv]; const city = G.getCity(st, civ.cities[0]);
  ok(G.startFocus(st, civ, 'g1').ok, 'startFocus g1');
  ok(G.startFocus(st, civ, 'g2').ok === false, 'locked focus rejected');
  ok(G.startResearch(st, civ, 'writing').ok, 'startResearch writing');
  G.queueBuilding(st, civ, city.id, 'granary');
  const tpl = st.templates[civ.templates[0]];
  G.queueDivision(st, civ, city.id, tpl.id);
  const armiesBefore = st.armies.filter(a => a.owner === civ.id).length;
  tick(st, 6);
  ok(civ.focusDone.indexOf('g1') >= 0, 'focus g1 completes after cost turns');
  ok((civ.techProgress['writing'] || 0) > 0, 'research progresses from income');
  ok(city.buildings.indexOf('granary') >= 0, 'granary built');
  ok(city.queue.length <= 1, 'division completes from queue');
  ok(st.armies.filter(a => a.owner === civ.id).length >= armiesBefore, 'armies exist');
  const c2 = st.civs[st.playerCiv];
  c2.focusDone.push('g2', 'g3a');
  ok(G.focusState(st, c2, C.FOCUS_BY_ID['g3b']) === 'blocked', 'exclusive focus blocked');
  ok(G.startFocus(st, c2, 'g3b').ok === false, 'blocked focus cannot start');
}

// 4 科研池与解锁
{
  const st = fresh('mech-4'); const civ = st.civs[st.playerCiv]; const city = G.getCity(st, civ.cities[0]);
  ok(!G.queueBuilding(st, civ, city.id, 'library').ok, 'library locked before writing');
  civ.sciPool = 100;
  ok(G.startResearch(st, civ, 'writing').ok, 'startResearch with sci pool');
  ok(civ.techs.indexOf('writing') >= 0, 'tech completes instantly from pool');
  ok(civ.sciPool < 100 - 22 + 1, 'sci pool consumed');
  ok(G.queueBuilding(st, civ, city.id, 'library').ok, 'library unlocked after writing');
  ok(!G.startResearch(st, civ, 'riding').ok, 'riding needs bronze first (locked)');
  civ.sciPool = 100;
  ok(G.startResearch(st, civ, 'bronze').ok && civ.techs.indexOf('bronze') >= 0, 'bronze completes from pool');
  // 铁器解锁重甲
  civ.techs.push('bronze', 'iron');
  const heavyTpl = civ.templates.find(id => st.templates[id].name === '重甲队');
  ok(G.templateAvailable(st, civ, st.templates[heavyTpl]), 'heavy template available after iron');
}

// 5 行军、会合、拓荒建城
{
  const st = fresh('mech-5'); const civ = st.civs[st.playerCiv]; const cap = G.getCity(st, civ.cities[0]);
  const army0 = st.armies.find(a => a.owner === civ.id);
  const nb = M.neighborsOfTile(st, cap.tile).find(i => C.TERRAIN[st.tiles[i].terrain].pass && (st.tiles[i].owner === null || st.tiles[i].owner === civ.id) && !st.armies.some(a => a.tile === i) && !G.cityCenterAt(st, i) && isFinite(G.stepMoveCost(st, i, cap.tile)));
  ok(nb !== undefined, 'found passable neighbor');
  const tplId = civ.templates[0];
  const a2 = G._internal.newArmy(st, civ.id, nb);
  a2.divisions.push({ tpl: tplId, strength: 100 });
  a2.mp = 3;
  const moveRes = G.moveArmy(st, civ.id, a2.id, cap.tile);
  ok(moveRes.ok === false && /会合|己方军团/.test(moveRes.msg || ''), 'moving into own army no longer auto-merges');
  ok(st.armies.find(a => a.id === a2.id) !== undefined, 'army stays put after refused auto-merge');
  const mergeRes = G.mergeArmies(st, civ.id, a2.id, army0.id);
  ok(mergeRes.ok && mergeRes.mergedInto === army0.id, 'explicit mergeArmies merges adjacent armies');
  ok(st.armies.find(a => a.id === a2.id) === undefined, 'merged army removed');
  ok(army0.divisions.length === 2, 'merged divisions combined');
  // 拓荒队
  let site = -1;
  for (let i = 0; i < st.tiles.length; i++) if (G.canFoundCity(st, civ.id, i)) { site = i; break; }
  ok(site >= 0, 'settle site exists');
  const sArmy = G._internal.newArmy(st, civ.id, site, { settler: true });
  const before = civ.cities.length;
  const fr = G.foundCity(st, civ, sArmy);
  ok(fr.ok && civ.cities.length === before + 1, 'foundCity creates city');
  ok(st.tiles[site].owner === civ.id && st.tiles[site].cityId === fr.city.id, 'new city claims center');
  ok(fr.city.tiles.length > 1, 'new city has territory');
  ok(st.armies.indexOf(sArmy) < 0, 'settler consumed');
  ok(!G.canFoundCity(st, civ.id, site), 'cannot found on existing city');
}

// 6 战争、围城、占领
{
  const st = fresh('mech-6'); const civ = st.civs[st.playerCiv];
  let enemy = null;
  for (const c of st.civs) if (c.id !== civ.id) { enemy = c; break; }
  const ecity = G.getCity(st, enemy.capitalCityId);
  // 找敌人首都旁可站立的格子
  const ring = M.neighborsOfTile(st, ecity.tile).filter(i => { const t = st.tiles[i]; return C.TERRAIN[t.terrain].pass && !G.cityCenterAt(st, i) && !st.armies.some(a => a.tile === i); });
  ok(ring.length > 0, 'enemy capital has adjacent passable tile');
  const army = st.armies.find(a => a.owner === civ.id);
  const wr = G.declareWar(st, civ.id, enemy.id);
  ok(wr.ok && G.isWar(st, civ.id, enemy.id), 'declareWar works');
  // 战前不可进入敌境
  const preSt = fresh('mech-6b');
  // 强化攻方
  const heavyTpl = civ.templates.find(id => st.templates[id].name === '步弓队');
  army.divisions = [];
  for (let i = 0; i < 10; i++) army.divisions.push({ tpl: heavyTpl, strength: 100 });
  army.tile = ring[0]; army.mp = 3;
  ok(G.civMilitaryPower(st, civ) > G.civMilitaryPower(st, enemy), 'attacker is stronger');
  let captured = false, tries = 0;
  while (!captured && tries++ < 12) {
    const before = ecity.hp;
    army.mp = G.maxArmyMP(st, army);
    const res = G.moveArmy(st, civ.id, army.id, ecity.tile);
    ok(res.ok, 'assault returns ok');
    if (G.getCity(st, ecity.id).owner === civ.id) captured = true;
    if (!G.getCity(st, ecity.id)) captured = true;
  }
  ok(captured, 'city captured after repeated assaults');
  ok(G.getCity(st, ecity.id) === null || G.getCity(st, ecity.id).owner === civ.id, 'city owner switched');
  ok(!enemy.alive || enemy.cities.length === 0 || enemy.cities.indexOf(ecity.id) < 0, 'enemy lost city or was destroyed');
  if (G.getCity(st, ecity.id)) ok(st.tiles[ecity.tile].owner === civ.id, 'captured city tile owned by attacker');
  ok(civ.prestige > 5, 'prestige gained from capture');
}

// 7 事件
{
  const st = fresh('mech-7'); const civ = st.civs[st.playerCiv];
  const gold0 = civ.gold, stab0 = civ.stability;
  st.pendingEvent = 'drought';
  const r = G.resolveEventChoice(st, civ, 0);
  ok(r.ok && st.pendingEvent === null, 'event resolves');
  ok(r.success === true, 'non-stat choice succeeds');
  const c2 = st.civs[st.playerCiv];
  ok(c2.gold === Math.max(0, gold0 - 25), 'event gold effect');
  ok(c2.stability === Math.min(100, stab0 + 6), 'event stability effect');
  // 统计判定事件
  st.pendingEvent = 'wanderer';
  const r2 = G.resolveEventChoice(st, civ, 0);
  ok(r2.ok && (r2.success === true || r2.success === false), 'stat choice returns success flag');
  // 添加朝臣事件
  st.pendingEvent = 'wanderer';
  const courtBefore = G.getCourtiers(st, c2).length;
  const r3 = G.resolveEventChoice(st, c2, 1);
  ok(r3.ok && G.getCourtiers(st, c2).length === courtBefore + 1, 'addCourtier effect');
}

// 8 继承
{
  const st = fresh('mech-8'); const civ = st.civs[st.playerCiv];
  const oldRuler = G.getRuler(st, civ);
  const heir = G.getHeir(st, civ);
  G._internal.removeChar(st, oldRuler, civ, []);
  const newRuler = G.getRuler(st, civ);
  ok(oldRuler.alive === false, 'old ruler dead');
  ok(newRuler && newRuler.alive && newRuler.id !== oldRuler.id, 'new ruler succeeds');
  if (heir) ok(newRuler.id === heir.id, 'heir inherits');
  ok(st.chars[civ.spouseId] ? true : civ.spouseId === null, 'spouse state consistent');
  // 5 回合后新君已有配偶
  tick(st, 3);
  const c2 = st.civs[st.playerCiv];
  ok(G.getRuler(st, c2).alive, 'ruler remains alive');
}

// 9 战俘：索赎 / 释放 / 处决
{
  const st = fresh('mech-9'); const civ = st.civs[st.playerCiv];
  const enemy = st.civs.find(c => c.id !== civ.id);
  const ch = G.getCourtiers(st, enemy)[0];
  ch.prisonerOf = civ.id; civ.prisoners.push(ch.id);
  enemy.gold = 500;
  const val = G.ransomValue(st, ch);
  const g0 = civ.gold, e0 = enemy.gold;
  const r = G.releasePrisoner(st, civ, ch.id, { pay: true });
  ok(r.ok && civ.gold === g0 + val && enemy.gold === e0 - val, 'ransom transfers gold');
  ok(ch.prisonerOf === null && civ.prisoners.indexOf(ch.id) < 0, 'prisoner released after ransom');
  const ch2 = G.getCourtiers(st, enemy)[1];
  ch2.prisonerOf = civ.id; civ.prisoners.push(ch2.id);
  const rel0 = enemy.rel[civ.id] || 0;
  const r2 = G.releasePrisoner(st, civ, ch2.id, {});
  ok(r2.ok && ch2.prisonerOf === null && Math.abs(enemy.rel[civ.id] - (rel0 + 5)) < 1e-9 || enemy.rel[civ.id] === 100, 'free release improves relation');
  const ch3 = G.getCourtiers(st, enemy)[2];
  ch3.prisonerOf = civ.id; civ.prisoners.push(ch3.id);
  const p0 = civ.prestige;
  const r3 = G.releasePrisoner(st, civ, ch3.id, { execute: true });
  ok(r3.ok && ch3.alive === false && civ.prestige === p0 + 3, 'execute prisoner');
}

// 10 外交：赠礼、宣战、议和
{
  const st = fresh('mech-10'); const civ = st.civs[st.playerCiv]; const other = st.civs.find(c => c.id !== civ.id);
  civ.gold = 100;
  const rel0 = other.rel[civ.id];
  ok(G.sendGift(st, civ.id, other.id).ok && other.rel[civ.id] > rel0, 'gift improves relation');
  ok(G.declareWar(st, civ.id, other.id).ok && G.isWar(st, civ.id, other.id), 'war declared');
  ok(G.isWar(st, other.id, civ.id), 'war is symmetric');
  ok(!G.declareWar(st, civ.id, other.id).ok, 'cannot declare twice');
  other.gold = 1;
  // 让 AI 必接受：玩家军力远大于对方
  const fakeArmy = G._internal.newArmy(st, civ.id, G.getCity(st, civ.cities[0]).tile);
  for (let i = 0; i < 30; i++) fakeArmy.divisions.push({ tpl: civ.templates[0], strength: 100 });
  const pr = G.tryPeace(st, civ.id, other.id);
  ok(pr.ok && !G.isWar(st, civ.id, other.id), 'peace accepted when stronger');
}

// 11 存档读档一致
{
  const st = fresh('mech-11'); const civ = st.civs[st.playerCiv];
  G.startFocus(st, civ, 'g1'); G.startResearch(st, civ, 'writing');
  tick(st, 5);
  const json = JSON.stringify(st);
  const st2 = JSON.parse(json);
  ok(st2.turn === st.turn && st2.gold === undefined, 'json round-trip');
  ok(st2.civs[st2.playerCiv].gold === st.civs[st.playerCiv].gold, 'treasury preserved');
  const r = G.endTurn(st2);
  ok(r.ok, 'endTurn works after load');
  drainEvents(st2);
  ok(JSON.stringify(st2).length > 1000, 'state stays serializable');
}

// 13 地方任职（令长）与魅力
{
  const st = fresh('mech-13'); const civ = st.civs[st.playerCiv]; const city = G.getCity(st, civ.capitalCityId);
  const before = G.cityYields(st, civ, city);
  const ch = G.getCourtiers(st, civ).find(c => c.age >= 16);
  ok(!!ch, 'courtier available');
  ok(G.assignChar(st, civ, G.getRuler(st, civ).id, { type: 'post', id: city.id }).ok === false, 'ruler cannot be governor');
  const res = G.assignChar(st, civ, ch.id, { type: 'post', id: city.id });
  ok(res.ok && city.governorId === ch.id && ch.governs === city.id, 'assign governor post');
  const after = G.cityYields(st, civ, city);
  const cs = G.charStats(st, ch);
  const mods0 = G.getMods(st, civ);
  ok(after.prod > before.prod || Math.abs(cs.stewardship) < 1e-9, 'governor boosts production');
  ok(Math.abs(after.growthMult - (before.growthMult + cs.charisma * 0.012)) < 1e-9, 'governor growth bonus formula');
  ok(Math.abs(after.prod / before.prod - (1 + mods0.prodPct + cs.stewardship * 0.012) / (1 + mods0.prodPct)) < 1e-9, 'governor production formula');
  ok(Math.abs(after.sci / before.sci - (1 + mods0.sciPct + cs.intrigue * 0.01) / (1 + mods0.sciPct)) < 1e-9, 'governor science formula');
  ok(G.assignChar(st, civ, ch.id, { type: 'office', id: 'chancellor' }).ok && city.governorId === null && ch.governs === null && ch.office === 'chancellor', 'reassign clears governor');
  const ch2 = G.getCourtiers(st, civ).find(c => c.age >= 16 && c.id !== ch.id);
  ok(ch2 && G.assignChar(st, civ, ch2.id, { type: 'post', id: city.id }).ok && city.governorId === ch2.id, 'second governor');
  // 魅力：赠礼效果 = 基础 12 × (1 + 国策等 + 魅力×2%)
  const other = st.civs.find(c => c.id !== civ.id); other.rel[civ.id] = 0; civ.gold = 100;
  const modsG = G.getMods(st, civ);
  G.sendGift(st, civ.id, other.id);
  ok(Math.abs(other.rel[civ.id] - 12 * (1 + modsG.giftBonus)) < 1e-6, 'gift bonus scales with charisma (+2%/point)');
  const cha = G.charStats(st, G.getRuler(st, civ)).charisma;
  // 魅力：稳定低于基线时回升（直接调用经济结算避免随机事件干扰）
  civ.stability = 10;
  G._internal.processEconomy(st, civ);
  ok(Math.abs(civ.stability - Math.min(30 + cha * 3, 10 + 0.6 + cha * 0.06)) < 1e-6, 'charisma lifts stability toward baseline');
  ok(civ.stability > 10 && civ.stability <= 30 + cha * 3 + 1e-9, 'stability stays within baseline');
  civ.stability = 95;
  G._internal.processEconomy(st, civ);
  ok(civ.stability === 95, 'stability above baseline is not dragged down');
}

// 14 0.2 战争与地图：骑兵机动、河流、克制、地形、战前评估、三阶段会战、战略点
{
  const st = fresh('mech-14'); const civ = st.civs[st.playerCiv];
  const empties = st.tiles.filter(t => C.TERRAIN[t.terrain].pass && !G.cityCenterAt(st, t.i) && !st.armies.some(a => a.tile === t.i));
  const cavMix = G.addTemplate(st, civ, '骑步混编', { cavalry: 2, infantry: 1 }).id;
  const cavPure = G.addTemplate(st, civ, '纯骑', { cavalry: 3 }).id;
  const aMix = G._internal.newArmy(st, civ.id, empties[0].i); aMix.divisions.push({ tpl: cavMix, strength: 100 });
  const aPure = G._internal.newArmy(st, civ.id, empties[1].i); aPure.divisions.push({ tpl: cavPure, strength: 100 });
  ok(G.maxArmyMP(st, aMix) === 4, 'mixed cavalry army gets +1 MP (3+1)');
  ok(G.maxArmyMP(st, aPure) === 6, 'pure cavalry army gets +2 MP (4+2)');
  // 兵种克制：纯骑对纯弓 1.35 倍；骑兵在平原更强、森林更弱
  const cvTpl = G.addTemplate(st, civ, '三骑', { cavalry: 3 }).id;
  const arTpl = G.addTemplate(st, civ, '三弓', { archer: 3 }).id;
  aPure.divisions = [{ tpl: cvTpl, strength: 100 }];
  const noCounter = G.powerDetail(st, aPure, 'atk', aMix.tile, null).total;
  const vsArchers = G.powerDetail(st, aPure, 'atk', aMix.tile, { archer: 3 });
  ok(Math.abs(vsArchers.counterAvg - 1.35) < 1e-6, 'cavalry counters archers (x1.35)');
  ok(vsArchers.total > noCounter, 'counter bonus raises attack power');
  const openTile = empties.find(t => ['plains', 'grassland', 'desert'].includes(t.terrain));
  const forestTile = empties.find(t => ['forest', 'hills'].includes(t.terrain));
  if (openTile && forestTile) {
    const pOpen = G.powerDetail(st, aPure, 'atk', openTile.i, null);
    const pWood = G.powerDetail(st, aPure, 'atk', forestTile.i, null);
    ok(pOpen.cavMult > 1 && pWood.cavMult < 1, 'cavalry: stronger on open ground, weaker in woods/hills');
    ok(pOpen.total > pWood.total, 'cavalry attack power open > forest');
  }
  // 河流：小河多耗 1 行军力，大河无渡口不可过，有渡口可过
  let rst = null, smallEdge = null;
  for (let k = 0; k < 60 && !rst; k++) {
    const s2 = G.newGame('river-test-' + k);
    let sm = null, fordTile = -1, plainTile = -1;
    for (const ek in s2.riverEdges) {
      const [a, b] = ek.split('-').map(Number);
      if (s2.tiles[a].terrain === 'river' || s2.tiles[b].terrain === 'river') continue;
      if (!C.TERRAIN[s2.tiles[a].terrain].pass || !C.TERRAIN[s2.tiles[b].terrain].pass) continue;
      if (s2.riverEdges[ek] === 1 && !G.isFord(s2, a) && !G.isFord(s2, b)) sm = [a, b];
    }
    for (let i = 0; i < s2.tiles.length; i++) {
      if (s2.tiles[i].terrain !== 'river') continue;
      if (s2.tiles[i].feature === 'ford') fordTile = i; else if (plainTile < 0) plainTile = i;
    }
    if (sm && fordTile >= 0 && plainTile >= 0) { rst = s2; smallEdge = sm; rst._fordTile = fordTile; rst._plainTile = plainTile; }
  }
  ok(!!rst, 'found a map with small river edges, river tiles and a river-tile ford');
  if (rst) {
    const [sa, sb] = smallEdge;
    const base = Math.max(1, C.TERRAIN[rst.tiles[sb].terrain].move);
    ok(G.stepMoveCost(rst, sa, sb) === base + 1, 'small river crossing costs +1 movement');
    ok(!isFinite(G.stepMoveCost(rst, smallEdge[0], rst._plainTile, 0)), 'great river tile blocks crossing without a ford');
    ok(isFinite(G.stepMoveCost(rst, smallEdge[0], rst._fordTile, 0)), 'ford on river tile allows crossing');
  }
  // 战略点：领有铁矿 → 生产 +6%
  let featTile = null;
  for (const idx of st.strategic) {
    const t = st.tiles[idx];
    if (t.owner === null && C.FEATURES[t.feature] && C.FEATURES[t.feature].mods.prodPct) { featTile = t; break; }
  }
  if (featTile) {
    const rid = C.RESOURCE_FEATURE_RES[featTile.feature];
    const before = G.getMods(st, civ).prodPct;
    featTile.owner = civ.id;
    const after = G.getMods(st, civ).prodPct;
    ok(Math.abs(after - before) < 1e-9, '0.7.32: strategic point bonus is hidden before its reveal tech');
    const __tech = C.RESOURCES[rid].revealTech, __n = civ.techs.length; civ.techs.push(__tech);
    const after2 = G.getMods(st, civ).prodPct;
    const __tm = (C.TECH_BY_ID[__tech] && C.TECH_BY_ID[__tech].mods.prodPct) || 0;
    ok(Math.abs((after2 - before) - C.FEATURES[featTile.feature].mods.prodPct - __tm) < 1e-9, '0.7.32: owning a discovered strategic point grants its national bonus');
    civ.techs.length = __n; featTile.owner = null;
  }
  // 战前评估 + 三种战术 + 三阶段会战
  const pair = (function () {
    for (let i = 0; i < st.tiles.length; i++) {
      const ta = st.tiles[i];
      if (!C.TERRAIN[ta.terrain].pass || G.cityCenterAt(st, i) || st.armies.some(a => a.tile === i)) continue;
      for (const j of M.neighborsOfTile(st, i)) {
        const tb = st.tiles[j];
        if (!C.TERRAIN[tb.terrain].pass || G.cityCenterAt(st, j) || st.armies.some(a => a.tile === j)) continue;
        if (!isFinite(G.stepMoveCost(st, i, j))) continue;
        return [i, j];
      }
    }
    return null;
  })();
  ok(!!pair, 'found adjacent empty tiles for a battle test');
  if (pair) {
    const [pa, pb] = pair;
    const tplId = civ.templates[0];
    const attA = G._internal.newArmy(st, civ.id, pa);
    for (let i = 0; i < 6; i++) attA.divisions.push({ tpl: tplId, strength: 100 });
    attA.mp = G.maxArmyMP(st, attA);
    const defA = G._internal.newArmy(st, -1, pb);
    defA.divisions.push({ tpl: st.templates[civ.templates[0]].id, strength: 100 });
    defA.divisions = [{ tpl: civ.templates[0], strength: 100 }];
    const pv = G.previewAttack(st, civ.id, attA.id, pb, 'assault');
    ok(pv.ok && pv.kind === 'field' && pv.winProb > 0.5 && pv.winProb <= 0.98, 'previewAttack field estimates win probability', JSON.stringify({ ok: pv.ok, kind: pv.kind, p: pv.winProb, msg: pv.msg }));
    ok(typeof pv.att.base === 'number' && typeof pv.def.base === 'number', 'previewAttack exposes power breakdown');
    const pvFlank = G.previewAttack(st, civ.id, attA.id, pb, 'flank');
    ok(pvFlank.ok === false, 'flank tactic requires cavalry share >= 25%');
    const before = pb;
    const br = G.moveArmy(st, civ.id, attA.id, pb, { tactic: 'assault' });
    ok(br.ok === true, 'confirming an attack executes the battle', JSON.stringify({ ok: br.ok, msg: br.msg }));
    ok(Array.isArray(br.report) && br.report.length >= 1 && br.report[0].name === '前哨', 'field battle is resolved in stages (前哨/主力/追击)');
    ok((br.msg || '').includes('前哨') && (br.msg || '').includes('主力'), 'battle report text includes stage names');
    ok((br.winner === 'att' && pb === before) || br.winner === 'def', 'battle returns winner');
  }
}

// 15 0.2 第二轮：工程队（路/桥/改良）、镇、朝臣任务、水师
{
  const st = fresh('mech-15'); const civ = st.civs[st.playerCiv];
  const cap = G.getCity(st, civ.capitalCityId);
  civ.gold = 300;
  ok(G.queueEngineer(st, civ, cap.id).ok, 'queueEngineer accepted');
  cap.prodStock = 999; tick(st, 1); drainEvents(st);
  let eng = st.armies.find(a => a.owner === civ.id && a.engineer);
  ok(!!eng, 'engineer unit produced');
  if (eng) {
    const rr = G.buildRoad(st, civ, eng);
    ok(rr.ok && st.tiles[cap.tile].road === true, 'engineer builds road');
    ok(G.buildRoad(st, civ, eng).ok === false, 'road cannot be built twice');
    ok(G.buildImprovement(st, civ, eng, 'farm').ok === false, 'city center cannot be improved');
    let farmTile = null;
    for (const cid of civ.cities) {
      const c = G.getCity(st, cid); if (!c) continue;
      for (const ti of c.tiles) {
        const t = st.tiles[ti];
        if (t.owner === civ.id && !G.cityCenterAt(st, ti) && !st.armies.some(a => a.tile === ti) && !t.improvement && ['plains', 'grassland'].includes(t.terrain)) { farmTile = t; break; }
      }
      if (farmTile) break;
    }
    if (farmTile) {
      eng.tile = farmTile.i; eng.mp = 3;
      const g0 = civ.gold;
      const ir = G.buildImprovement(st, civ, eng, 'farm');
      ok(ir.ok && farmTile.improvement === 'farm' && civ.gold === g0 - 8, 'build farm improvement for 8 gold');
      ok(G.buildImprovement(st, civ, eng, 'mine').ok === false || farmTile.improvement === 'farm', 'one improvement per tile');
    }
    // 桥：找本国领地边上的河段
    let redge = null;
    for (const ek in st.riverEdges) {
      const ps = ek.split('-').map(Number);
      if (st.tiles[ps[0]].owner === civ.id || st.tiles[ps[1]].owner === civ.id) { redge = ps; break; }
    }
    if (redge) {
      const from = st.tiles[redge[0]].owner === civ.id ? redge[0] : redge[1];
      const to = from === redge[0] ? redge[1] : redge[0];
      if (C.TERRAIN[st.tiles[from].terrain].pass) {
        eng.tile = from; eng.mp = 3;
        const g0 = civ.gold;
        const br = G.buildBridge(st, civ, eng);
        ok(br.ok && G.hasBridge(st, from, to) && civ.gold === g0 - 12, 'engineer builds bridge across river edge');
        ok(G.stepMoveCost(st, from, to, civ.id) === Math.max(1, C.TERRAIN[st.tiles[to].terrain].move), 'bridge removes river crossing cost');
      }
    }
  }
  // 镇：建镇 → 无营造 → 专精 → 升格
  let site = st.tiles.find(t => G.canFoundCity(st, civ.id, t.i));
  ok(!!site, 'found a valid site for town test');
  if (site) {
    const sArmy = G._internal.newArmy(st, civ.id, site.i, { settler: true });
    const tr = G.foundCity(st, civ, sArmy, { kind: 'town' });
    ok(tr.ok && tr.city.kind === 'town' && tr.city.capital === false, 'settler can found a town (secondary settlement)');
    const town = tr.city;
    ok(G.queueBuilding(st, civ, town.id, 'granary').ok === false, 'town has no construction queue');
    ok(G.specializeTown(st, civ, town.id, 'trade').ok && town.spec === 'trade', 'choose town specialization');
    ok(G.specializeTown(st, civ, town.id, 'agri').ok === false, 'town specialization is permanent');
    ok(G.townConv(town) === 1.6, 'trade town converts production at 160%');
    ok(G.civIncome(st, civ).goldGross > 0, 'civIncome includes town conversion');
    civ.gold = 600;
    const ur = G.upgradeTown(st, civ, town.id);
    ok(ur.ok && town.kind === 'city' && town.spec === null, 'upgrade town to city');
    ok(G.queueBuilding(st, civ, town.id, 'granary').ok === true, 'upgraded city regains construction');
  }
  // 朝臣任务
  const ch = G.getCourtiers(st, civ).find(c => c.age >= 16 && !c.office && !c.armyId && !c.governs && !c.task);
  ok(!!ch, 'free courtier available for a task');
  if (ch) {
    const cs = G.charStats(st, ch);
    ok(G.assignChar(st, civ, ch.id, { type: 'task', id: 'trade' }).ok && ch.task === 'trade', 'assign court task');
    const te = G.taskYield(st, civ);
    ok(Math.abs(te.gold - (1 + cs.stewardship * 0.2)) < 1e-9, 'task yield scales with the courtier stat');
    const inc0 = G.civIncome(st, civ);
    ok(inc0.goldGross > 0 && inc0.gold >= te.gold, 'civIncome includes task gold');
    ok(G.assignChar(st, civ, ch.id, { type: 'office', id: 'marshal' }).ok && ch.task === null && ch.office === 'marshal', 'reassigning clears task');
    G.assignChar(st, civ, ch.id, { type: 'none' });
  }
  // 内政/军事类任务：督造增加城市生产存量、招抚增加人力与稳定
  const ch2 = G.getCourtiers(st, civ).find(c => c.age >= 16 && !c.office && !c.armyId && !c.governs && !c.task);
  if (ch2) {
    G.assignChar(st, civ, ch2.id, { type: 'task', id: 'works' });
    const te = G.taskYield(st, civ);
    const cap2 = G.getCity(st, civ.capitalCityId);
    const before = cap2.prodStock;
    G._internal.processEconomy(st, civ);
    ok(cap2.prodStock >= before + te.prodPerCity, '督造 adds production to the city stock');
    G.assignChar(st, civ, ch2.id, { type: 'task', id: 'pacify' });
    const te2 = G.taskYield(st, civ);
    ok(te2.manpower > 0 && te2.stability > 0, '招抚 yields manpower and stability');
    G.assignChar(st, civ, ch2.id, { type: 'none' });
  }
  // 水师（真实舰队）：港口 + 航海术 → 战船/运输船 → 水面上可选中的水师；陆地军团不能下水；可载兵、登陆
  let fst = null, fciv = null, fcity = null;
  for (let k = 0; k < 60 && !fst; k++) {
    const s2 = G.newGame('fleet-mech-' + k); const c2 = s2.civs[0];
    const cc2 = c2.cities.map(id => G.getCity(s2, id)).find(c => c && G.cityHasCoast(s2, c));
    if (cc2) { fst = s2; fciv = c2; fcity = cc2; }
  }
  ok(!!fst, 'found a coastal seed for fleet tests');
  if (fst) {
    if (fciv.techs.indexOf('masonry') < 0) fciv.techs.push('masonry');
    if (fciv.techs.indexOf('navigation') < 0) fciv.techs.push('navigation');
    fcity.buildings.push('port'); fciv.gold = 100;
    ok(G.queueShip(fst, fciv, fcity.id).ok && fciv.gold === 88, 'queueShip deducts 12 gold with port and navigation');
    ok(G.queueTransport(fst, fciv, fcity.id).ok && fciv.gold === 80, 'queueTransport deducts 8 gold');
    fcity.prodStock = 999; G._internal.processEconomy(fst, fciv);
    const fleet = fst.armies.find(a => a.owner === fciv.id && a.fleet);
    ok(!!fleet && fleet.divisions.length === 2 && (fciv.navy || 0) === 2, 'completed ships become a real selectable fleet unit');
    ok(fleet && C.TERRAIN[fst.tiles[fleet.tile].terrain].water, 'fleet spawns on water');
    ok(fleet && G.fleetCapacity(fst, fleet) === 2, 'transport ship gives capacity of 2 divisions');
    const coastTile = fleet ? fleet.tile : -1;
    const adjLand = fleet ? LC.Map.neighborsOfTile(fst, coastTile).find(nb => C.TERRAIN[fst.tiles[nb].terrain].pass && !fst.armies.some(a => a.tile === nb) && !G.cityCenterAt(fst, nb)) : undefined;
    if (fleet && adjLand !== undefined) {
      ok(!isFinite(G.stepMoveCost(fst, adjLand, coastTile, fciv.id)), 'land armies can no longer walk onto the sea');
      ok(isFinite(G.stepMoveCost(fst, adjLand, coastTile, fciv.id, true)), 'fleet can sail on coast tiles');
      const army = G._internal.newArmy(fst, fciv.id, adjLand);
      army.divisions.push({ tpl: fciv.templates[0], strength: 100 }); army.mp = 3;
      const er = G.embarkArmy(fst, fciv.id, fleet.id, army.id);
      ok(er.ok && fleet.cargo && fleet.cargo.divisions.length === 1 && !fst.armies.some(a => a.id === army.id), 'land army can board a fleet with transport capacity');
      const dr = G.disembarkFleet(fst, fciv.id, fleet.id, adjLand);
      ok(dr.ok && !fleet.cargo && fst.armies.some(a => a.id === dr.armyId), 'fleet can land its cargo on adjacent land');
    }
  }
  const inland = civ.cities.map(id => G.getCity(st, id)).find(c => c && c.kind !== 'town' && !G.cityHasCoast(st, c));
  if (inland) {
    if (civ.techs.indexOf('masonry') < 0) civ.techs.push('masonry');
    ok(G.queueBuilding(st, civ, inland.id, 'port').ok === false, 'inland city cannot build a port');
  }
}

// 16 0.3 批次三：镇可建在本国两城之间的领土上、多军团夹击、联姻
{
  const st = fresh('mech-16'); const civ = st.civs[st.playerCiv]; const cap = G.getCity(st, civ.capitalCityId);
  let site = null;
  for (const ti of cap.tiles) {
    if (ti === cap.tile) continue;
    if (st.tiles[ti].owner === civ.id && G.canFoundCity(st, civ.id, ti, { kind: 'town' })) { site = ti; break; }
  }
  ok(site !== null, 'town may be founded on own territory between/around cities');
  if (site !== null) {
    const beforeTiles = cap.tiles.length;
    const sa = G._internal.newArmy(st, civ.id, site, { settler: true });
    const tr = G.foundCity(st, civ, sa, { kind: 'town' });
    ok(tr.ok && tr.city.kind === 'town' && st.tiles[site].cityId === tr.city.id && tr.city.tiles.indexOf(site) >= 0, 'town takes over the center tile on own territory');
    ok(cap.tiles.indexOf(site) < 0 && cap.tiles.length === beforeTiles - 1, 'the old city cedes the transferred tile');
  }
  // 夹击：目标格旁再放一支友军 → 攻方获得 +8% 夹击
  let pair = null;
  for (let t = 0; t < st.tiles.length && !pair; t++) {
    if (!C.TERRAIN[st.tiles[t].terrain].pass || G.cityCenterAt(st, t) || st.armies.some(a => a.tile === t)) continue;
    const nbs = LC.Map.neighborsOfTile(st, t).filter(nb => C.TERRAIN[st.tiles[nb].terrain].pass && !G.cityCenterAt(st, nb) && !st.armies.some(a => a.tile === nb) && isFinite(G.stepMoveCost(st, nb, t)));
    if (nbs.length >= 2) pair = { target: t, nbs: nbs };
  }
  if (pair) {
    const mk = (ti) => { const a = G._internal.newArmy(st, civ.id, ti); a.divisions.push({ tpl: civ.templates[0], strength: 100 }); return a; };
    const a1 = mk(pair.nbs[0]), a2 = mk(pair.nbs[1]);
    const around = LC.Map.neighborsOfTile(st, pair.target);
    const extra = st.armies.filter(a => a.owner === civ.id && !a.settler && !a.fleet && a.id !== a1.id && around.indexOf(a.tile) >= 0).length;
    const pd = G.powerDetail(st, a1, 'atk', pair.target, null);
    ok(extra >= 1 && Math.abs(pd.flankMult - (1 + Math.min(0.24, 0.08 * extra))) < 1e-9, 'adjacent friendly armies give a flanking bonus (up to +24%)', JSON.stringify({ extra, flank: pd.flankMult }));
    ok(pd.total > G.powerDetail(st, a1, 'atk', a1.tile, null).total * 0.9, 'flank bonus lifts attack power');
  }
  // 联姻：花费 20 金、关系 +15、结为姻亲、宗室入朝
  const other = st.civs.find(c => c.id !== civ.id && c.alive);
  civ.gold = 100; civ.rel[other.id] = 0; other.rel[civ.id] = 0;
  const relBefore = civ.rel[other.id] || 0, courtBefore = G.getCourtiers(st, civ).length;
  const mr = G.marriageTie(st, civ.id, other.id);
  ok(mr.ok && civ.marriageTies[other.id] === true && other.marriageTies[civ.id] === true, 'marriage ties are established both ways');
  ok((civ.rel[other.id] || 0) === Math.min(100, relBefore + 15) && (other.rel[civ.id] || 0) >= 0, 'marriage raises mutual relations by 15');
  ok(G.getCourtiers(st, civ).length === courtBefore + 1 && civ.gold === 80, 'marriage adds an in-law courtier and costs 20 gold');
}

// 17 0.4 第一批：自捏君主、经验成长与培养、察举求贤、文教建筑放大人口科研/文化
{
  const st = fresh('mech-17'); const civ = st.civs[st.playerCiv]; const ruler = G.getRuler(st, civ);
  const info = G.customRulerInfo();
  ok(info.total === 36 && info.statKeys.length === 5 && info.posTraits.length >= 2 && info.negTraits.length >= 1, 'custom ruler: 36-point budget and trait pool');
  ok(!G.applyCustomRuler(st, civ.id, { stats: { martial: 15, prowess: 15, intrigue: 15, stewardship: 15, charisma: 15 }, posTraits: ['brave', 'just'], negTraits: ['sickly'] }).ok, 'custom ruler rejects over-budget stats');
  ok(!G.applyCustomRuler(st, civ.id, { stats: { martial: 9, prowess: 7, intrigue: 6, stewardship: 8, charisma: 6 }, posTraits: ['brave', 'brave'], negTraits: ['sickly'] }).ok, 'custom ruler rejects duplicate positive traits');
  const cr = G.applyCustomRuler(st, civ.id, { given: '玄', gender: 'f', stats: { martial: 9, prowess: 7, intrigue: 6, stewardship: 8, charisma: 6 }, posTraits: ['brave', 'just'], negTraits: ['sickly'] });
  ok(cr.ok && ruler.given === '玄' && ruler.stats.martial === 9 && ruler.traits.length === 3 && ruler.age === 18 && ruler.gender === 'f', 'custom ruler applies name, gender, stats and 3 traits');
  ok(G.charStats(st, ruler).prowess === 8 && G.charStats(st, ruler).martial === 10, 'custom ruler trait bonuses still apply on top of allocated stats');
  civ.gold = 200;
  const tr = G.trainChar(st, civ, ruler.id);
  ok(tr.ok && (ruler.xp || 0) === 45 && civ.gold === 180, 'training the ruler: +45 xp for 20 gold');
  ok(!G.trainChar(st, civ, ruler.id).ok, 'training is limited to once per character per year');
  const ch = G.getCourtiers(st, civ).find(c => c.age >= 16 && c.age <= 48);
  ok(!!ch, 'adult courtier available for training');
  if (ch) {
    ch.xp = 90; ch.trainedTurn = -1; const lv0 = ch.level || 1;
    const tr2 = G.trainChar(st, civ, ch.id);
    ok(tr2.ok && ch.level === lv0 + 1 && ch.xp === 30, 'reaching 100 xp levels a character up (xp carries over)');
  }
  // 文教建筑放大人口科研/文化
  const cap = G.getCity(st, civ.cities[0]);
  let bSci = null, bCul = null;
  C.BUILDINGS.forEach(b => { if (!bSci && b.effects.sci > 0) bSci = b; if (!bCul && b.effects.culture > 0) bCul = b; });
  ok(!!bSci && !!bCul, 'learning/culture buildings exist');
  if (bSci) {
    const y0 = G.cityYields(st, civ, cap);
    cap.buildings.push(bSci.id);
    const y1 = G.cityYields(st, civ, cap);
    ok(y1.sci - y0.sci > (bSci.effects.sci || 0) + 1e-9, 'learning building adds extra per-population science (pop ' + cap.pop + ')');
    cap.buildings.pop();
  }
  // 求贤：概率随科技提升，花 30 金、有三年冷却
  civ.techs = ['agriculture', 'writing']; civ.focusDone = []; civ.culture = 0;
  const ch0 = G.talentChance(st, civ);
  civ.techs.push('masonry', 'bronze');
  const ch1 = G.talentChance(st, civ);
  ok(ch1 > ch0, 'talent discovery chance rises with technologies');
  civ.focusDone = ['c2']; const ch2 = G.talentChance(st, civ);
  ok(ch2 > ch1, 'focus 察举贤才 further raises talent chance');
  civ.gold = 100; civ.lastSeekTurn = undefined;
  const beforeCourt = Object.keys(st.chars).length;
  const sk = G.seekTalent(st, civ.id);
  ok(sk.ok && Math.abs(sk.chance - ch2) < 1e-9 && civ.gold === 70 && civ.lastSeekTurn === st.turn, 'seekTalent costs 30 gold and rolls the calculated chance');
  if (sk.success) ok(Object.keys(st.chars).length === beforeCourt + 1, 'successful talent search adds a young courtier');
  ok(!G.seekTalent(st, civ.id).ok, 'talent search is on a 3-year cooldown');
  // 年均成长（processCharacters）：朝臣一年后应获得经验
  const c3 = G.getCourtiers(st, civ).find(c => c.age >= 16 && c.age < 40);
  if (c3) {
    const xp0 = c3.xp || 0; c3.xp = 10;
    tick(st, 1); drainEvents(st);
    ok((c3.xp || 0) > 10 || c3.age > 48 || !c3.alive, 'courtiers gain xp each year while growing');
  }
  // 军队成长：作战得经验、满 100 升级（上限 Lv.5），每级攻防 +5%
  const ar = st.armies.find(a => a.owner === civ.id && !a.settler && a.divisions.length);
  ok(!!ar, 'player army available for growth test');
  if (ar) {
    ar.xp = 90; ar.level = 1;
    G.gainArmyXp(st, ar, 30);
    ok(ar.level === 2 && ar.xp === 20, 'army levels up after accumulating 100 xp in battle');
    const p1 = G.powerDetail(st, ar, 'def', ar.tile, null);
    ar.level = 3; const p3 = G.powerDetail(st, ar, 'def', ar.tile, null);
    ok(Math.abs(p3.levelPct - 0.10) < 1e-9 && p3.total > p1.total * 1.04, 'each army level raises combat power by 5% (max +20%)');
    ar.xp = 95; G.gainArmyXp(st, ar, 500);
    ok(ar.level === 5, 'army level is capped at 5');
  }
}

// 18 0.4 世界奇观（全图唯一、条件、金/生产、全局修正）
{
  const st = fresh('mech-18'); const civ = st.civs[st.playerCiv]; const cap = G.getCity(st, civ.capitalCityId);
  ok(!!C.WONDERS && C.WONDERS.length >= 5, 'world wonders data exists');
  civ.gold = 200; civ.techs.push('masonry', 'bronze', 'writing', 'navigation');
  const before = G.getMods(st, civ).culturePct;
  const w = C.WONDER_BY_ID.pyramid;
  const wSite = makeWonderSite(st, civ, cap, 'pyramid');
  const q = G.queueWonder(st, civ, cap.id, 'pyramid', wSite);
  ok(q.ok && civ.gold === 200 - w.gold && cap.queue.some(x => x.kind === 'wonder' && x.id === 'pyramid'), 'queueWonder deducts gold and enqueues a wonder');
  cap.prodStock = 999; G._internal.processEconomy(st, civ);
  ok((cap.wonders || []).indexOf('pyramid') >= 0, 'wonder completes into the city');
  ok(G.getMods(st, civ).culturePct > before, 'completed wonder grants its global modifier');
  const other = st.civs.find(c => c.id !== civ.id); other.gold = 200; other.techs.push('masonry');
  const oc = G.getCity(st, other.capitalCityId);
  ok(G.queueWonder(st, other, oc.id, 'pyramid').ok === false, 'wonder is world-unique: other civ cannot build it');
  // 条件：大灯塔须临海城市
  const inlandCity = civ.cities.map(id => G.getCity(st, id)).find(c => !G.cityHasCoast(st, c));
  if (inlandCity) ok(G.queueWonder(st, civ, inlandCity.id, 'lighthouse').ok === false, 'lighthouse requires a coastal city');
  // 奇观随城市易主：把 cap.owner 换成他国后修正消失
  const base = G.getMods(st, civ).culturePct;
  cap.owner = other.id; civ.cities = civ.cities.filter(id => id !== cap.id); other.cities.push(cap.id);
  ok(G.getMods(st, civ).culturePct < base, 'wonder modifier follows city ownership');
}

// 19 0.4 历史文明风味国策（条件解锁、三选一文化认同、完成生效）
{
  const st = fresh('mech-19'); const civ = st.civs[st.playerCiv];
  ok(C.FLAVOR_FOCUS && C.FLAVOR_FOCUS.length >= 3, 'flavor focus branches exist (Rome / Egypt / Han)');
  ok(!G.flavorUnlocked(st, civ, C.FLAVOR_FOCUS_BY_ID.flavor_han) && G.flavorBranchesFor(st, civ).length === 0, 'flavor branches locked before conditions are met');
  ok(G.focusState(st, civ, C.FOCUS_BY_ID['ha1']) === 'locked' && !G.startFocus(st, civ, 'ha1').ok, 'locked flavor node cannot be started');
  // 满足华夏条件：5 项科技 + 一座文教建筑
  civ.techs = ['agriculture', 'writing', 'bronze', 'rites', 'masonry'];
  const cap = G.getCity(st, civ.capitalCityId);
  const bSci = C.BUILDINGS.find(b => (b.effects.sci || 0) > 0);
  ok(!!bSci, 'a science building exists');
  cap.buildings.push(bSci.id);
  ok(G.flavorUnlocked(st, civ, C.FLAVOR_FOCUS_BY_ID.flavor_han), 'Han flavor unlocks with 5 techs and a learning building');
  ok(G.flavorBranchesFor(st, civ).length === 1, 'unlocked flavor branch is offered');
  ok(G.focusState(st, civ, C.FOCUS_BY_ID['ha1']) === 'available' && G.startFocus(st, civ, 'ha1').ok, 'first flavor node can be started after unlock');
  ok(G.activeFlavorBranch(civ) === 'flavor_han', 'active culture identity is recorded');
  ok(G.focusState(st, civ, C.FOCUS_BY_ID['ro1']) === 'blocked', 'other flavor branches are blocked once one is chosen');
  const sci0 = G.getMods(st, civ).sciPct;
  civ.focusProgress.ha1 = C.FOCUS_BY_ID.ha1.cost - 1;
  tick(st, 1); drainEvents(st);
  ok(civ.focusDone.indexOf('ha1') >= 0, 'flavor focus completes through the normal yearly progress');
  ok(G.getMods(st, civ).sciPct > sci0, 'completed flavor focus adds its national modifiers');
}

// 20 0.4 预设行军令（多回合自动前进，抵达/受阻停止）
{
  const st = fresh('mech-20'); const civ = st.civs[st.playerCiv];
  const ar = st.armies.find(a => a.owner === civ.id && !a.settler && a.divisions.length);
  ok(!!ar, 'player army available for move-order test');
  let target = -1;
  let bestCost = Infinity;
  if (ar) {
    for (let i = 0; i < st.tiles.length; i++) {
      if (i === ar.tile) continue;
      const t = st.tiles[i];
      if (!C.TERRAIN[t.terrain].pass || G.cityCenterAt(st, i) || st.armies.some(a => a.tile === i)) continue;
      const p = G.findPath(st, civ.id, ar.tile, i, {});
      if (p && p.cost > (ar.mp || 3) && p.path.length >= 3 && p.cost < bestCost) { bestCost = p.cost; target = i; }
    }
    ok(target >= 0, 'found a multi-turn march target beyond current movement');
    if (target >= 0) {
      ar.order = { tile: target }; ar.mp = G.maxArmyMP(st, ar);
      const t0 = ar.tile;
      G.processMoveOrders(st);
      ok(ar.tile !== t0 && ar.tile !== target && ar.order && ar.order.tile === target, 'army advances partway and keeps its move order');
      let guard = 0;
      while (ar.order && guard++ < 30) { ar.mp = G.maxArmyMP(st, ar); G.processMoveOrders(st); }
      ok(ar.tile === target && !ar.order, 'army reaches the preset target and clears the order', JSON.stringify({ tile: ar.tile, target, guard }));
    }
  }
}

// 21 0.4 天气系统与新地形
{
  const st = fresh('mech-21'); const civ = st.civs[st.playerCiv]; const cap = G.getCity(st, civ.capitalCityId);
  ok(C.WEATHERS && C.WEATHERS.length >= 5 && !!C.WEATHER_BY_ID.rain, 'weather table exists');
  ok(st.weather === 'clear', 'new games begin with clear weather');
  const setW = w => { st.weather = w; if (st.zoneWeather) st.zoneWeather = st.zoneWeather.map(() => w); };
  setW('clear'); const y0 = G.cityYields(st, civ, cap).foodGross;
  setW('rain'); const y1 = G.cityYields(st, civ, cap).foodGross;
  ok(Math.abs(y1 - y0 * 1.08) < 1e-6, 'rain raises food output by 8%');
  setW('drought'); const y2 = G.cityYields(st, civ, cap).foodGross;
  ok(Math.abs(y2 - y0 * 0.85) < 1e-6, 'drought lowers food output by 15%');
  const ar = st.armies.find(a => a.owner === civ.id && !a.settler && a.divisions.length);
  if (ar) {
    setW('clear'); const pc = G.powerDetail(st, ar, 'atk', ar.tile, null).total;
    setW('fog'); const pf = G.powerDetail(st, ar, 'atk', ar.tile, null).total;
    ok(Math.abs(pf - pc * 0.92) < 1e-6, 'fog lowers attacker power by 8%');
    setW('snow');
    const cav = G.cavShareOf(st, ar);
    const ps = G.powerDetail(st, ar, 'atk', ar.tile, null).total;
    ok(Math.abs(ps - pc * (1 - 0.12 * cav)) < 1e-6, 'snow hurts cavalry share of attack power by 12%');
  }
  setW('clear');
  tick(st, 1); drainEvents(st);
  ok(!!C.WEATHER_BY_ID[st.weather], 'weather rolls to a valid state each year', st.weather);
  ok(!!C.TERRAIN.marsh && !!C.TERRAIN.woodland && !!C.TERRAIN.plateau, 'new terrains marsh / woodland / plateau exist');
  ok(C.TERRAIN.marsh.pass && !C.TERRAIN.marsh.settle && C.TERRAIN.plateau.def === 30 && C.TERRAIN.woodland.yields.prod === 1, 'new terrain stats are defined');
  let foundNew = 0;
  for (let k = 0; k < 6; k++) { const sm = G.newGame('newterrain-' + k); sm.tiles.forEach(t => { if (t.terrain === 'marsh' || t.terrain === 'woodland' || t.terrain === 'plateau') foundNew++; }); }
  ok(foundNew > 0, 'generated maps contain the new terrains');
}

// 22 0.4.3 计分权重 / 军饷规模递增 / 岁末赏赉 / 寻路选项
{
  const st = fresh('mech-043-score'); const civ = st.civs[st.playerCiv];
  const base = G.score(st, civ);
  const addFakeCity = function (id) { st.cities.push({ id: id, owner: civ.id, pop: 0, tile: 0, wonders: [] }); civ.cities.push(id); };
  addFakeCity('fake-city-1'); addFakeCity('fake-city-2');
  const s3 = G.score(st, civ);
  addFakeCity('fake-city-3');
  const s4 = G.score(st, civ);
  ok(s3 - base === 16, 'score: first three cities are worth 8 each');
  ok(s4 - s3 === 4, 'score: fourth city is worth 4 (diminishing)');
  const c0 = civ.culture; civ.culture = 0; const sc0 = G.score(st, civ);
  civ.culture = 10000; const sc1 = G.score(st, civ);
  ok(sc1 - sc0 === 400, 'score: culture is counted with square-root weight (10000 -> +400)');
  civ.culture = c0;
  const w0 = G.score(st, civ);
  st.cities.find(c => c.id === civ.cities[0]).wonders = ['pyramid'];
  ok(G.score(st, civ) - w0 === 30, 'score: each wonder is worth 30');
}
{
  const st = fresh('mech-043-upkeep'); const civ = st.civs[st.playerCiv];
  const army = st.armies.find(a => a.owner === civ.id && a.divisions.length);
  const tplId = army.divisions[0].tpl; const baseUp = LC.deriveTemplate(st.templates[tplId].comp).upkeep;
  civ.navy = 0;
  while (army.divisions.length < 20) army.divisions.push({ tpl: tplId, strength: 100 });
  const inc20 = G.civIncome(st, civ);
  ok(Math.abs(inc20.upkeep - Math.round(20 * baseUp * 10) / 10) < 0.11 && inc20.upkeepMult === 1, 'upkeep is unscaled at 20 divisions');
  for (let i = 0; i < 5; i++) army.divisions.push({ tpl: tplId, strength: 100 });
  const inc25 = G.civIncome(st, civ);
  const exp25 = Math.round(25 * baseUp * 1.04 * 10) / 10;
  ok(Math.abs(inc25.upkeep - exp25) < 0.11 && Math.abs(inc25.upkeepMult - 1.04) < 1e-9, 'upkeep scales +0.8% per division beyond 20');
}
{
  const st = fresh('mech-043-reward'); const civ = st.civs[st.playerCiv];
  civ.gold = 1700; const p0 = civ.prestige;
  G._internal.processEconomy(st, civ);
  ok(civ.gold < 1600 && civ.prestige > p0 && st.log.some(l => /岁末赏赉/.test(l.x)), 'excess treasury (>1500) is converted to prestige at year end');
}
{
  const st = fresh('mech-043-findPath');
  const myCity = G.getCity(st, st.civs[0].cities[0]);
  let to = -1;
  for (let i = 0; i < st.tiles.length; i++) {
    if (i === myCity.tile || !C.TERRAIN[st.tiles[i].terrain].pass) continue;
    if (st.armies.some(a => a.tile === i) || G.cityCenterAt(st, i)) continue;
    to = i;
    if (G.findPath(st, 0, myCity.tile, to, {})) break;
  }
  const p1 = G.findPath(st, 0, myCity.tile, to, { maxStep: 1 });
  let okStep = true;
  if (p1) for (let k = 1; k < p1.path.length; k++) { if (G.stepMoveCost(st, p1.path[k - 1], p1.path[k], 0) > 1) okStep = false; }
  ok(!p1 || okStep, 'findPath maxStep only keeps edges within the yearly movement budget');
  const p2 = G.findPath(st, 0, myCity.tile, to, {});
  ok(!!p2 && Array.isArray(p2.path), 'findPath default options still work');
}

// 23 0.4.4：自捏家庭年龄 / 水师战力 / 拓荒队登船 / 超大图 / 资源特殊改良
{
  const st = fresh('mech-044-cr'); const civ = st.civs[st.playerCiv];
  const cr = G.applyCustomRuler(st, civ.id, { given: '玄', gender: 'm', stats: { martial: 9, prowess: 7, intrigue: 6, stewardship: 8, charisma: 6 }, posTraits: ['diligent', 'just'], negTraits: ['suspicious'] });
  const ruler = G.getRuler(st, civ), spouse = G.getChar(st, civ.spouseId);
  let kidsOk = true;
  for (const id in st.chars) { const ch = st.chars[id]; if (ch.alive && ch.civId === civ.id && ch.parentId === ruler.id && !(ch.age >= 1 && ch.age <= 2)) kidsOk = false; }
  ok(cr.ok && ruler.age === 18 && spouse && spouse.age >= 16 && spouse.age <= 22 && kidsOk, 'custom ruler (18) gets coherent spouse (16-22) and children (1-2) ages');
}
{
  const st = fresh('mech-044-navy'); const civ = st.civs[st.playerCiv];
  const mk = function (comp) { const tpl = G._internal.makeTemplate(st, civ.id, '测队', comp); const a = G._internal.newArmy(st, civ.id, st.civs[0].cities[0] ? G.getCity(st, civ.cities[0]).tile : 0, { fleet: true }); a.divisions.push({ tpl: tpl, strength: 100 }); return a; };
  const war = mk({ warship: 2 }), tr = mk({ transport: 2 });
  const pw = G.powerDetail(st, war, 'atk', war.tile, null).total, pt = G.powerDetail(st, tr, 'atk', tr.tile, null).total;
  ok(pw > 0 && pt >= 0 && pw > pt * 2, 'warship fleet has real attack power and is far stronger than transports');
  ok(G.powerDetail(st, tr, 'def', tr.tile, null).total > 0, 'transport ships have some defence power (no longer 0)');
}
{
  const st = fresh('mech-044-settler'); const civ = st.civs[st.playerCiv];
  let coast = -1, land = -1;
  for (let i = 0; i < st.tiles.length && coast < 0; i++) {
    if (st.tiles[i].terrain !== 'coast') continue;
    for (const nb of LC.Map.neighborsOfTile(st, i)) {
      if (!C.TERRAIN[st.tiles[nb].terrain].pass) continue;
      if (G.cityCenterAt(st, nb) || st.armies.some(a => a.tile === nb)) continue;
      coast = i; land = nb; break;
    }
  }
  ok(coast >= 0 && land >= 0, 'found a coast + adjacent land spot for settler embark test');
  if (coast >= 0) {
    const fleet = G._internal.newArmy(st, civ.id, coast, { fleet: true });
    fleet.divisions.push({ tpl: G._internal.makeTemplate(st, civ.id, '战船测', { warship: 1 }), strength: 100 });
    const settler = G._internal.newArmy(st, civ.id, land, { settler: true });
    const bad = G.embarkArmy(st, civ.id, fleet.id, settler.id);
    ok(bad.ok === false, 'a settler needs at least one transport slot to board');
    fleet.divisions.push({ tpl: G._internal.makeTemplate(st, civ.id, '运输测', { transport: 1 }), strength: 100 });
    const good = G.embarkArmy(st, civ.id, fleet.id, settler.id);
    ok(good.ok && fleet.cargo && fleet.cargo.settler && !st.armies.some(a => a.id === settler.id), 'settler boards a fleet occupying one transport slot');
    const dr = G.disembarkFleet(st, civ.id, fleet.id, land);
    const landed = dr.ok ? G.getArmy(st, dr.armyId) : null;
    ok(dr.ok && landed && landed.settler && landed.divisions.length === 0, 'settler disembarks on land as a settler army');
  }
}
{
  // 0.7.8 地图尺度：只有 standard / large / xlarge 三档 + 预留 earth 槽
  const ks = Object.keys(LC.Map.SIZES).sort().join(',');
  ok(ks === 'earth,large,standard,xlarge', '0.7.8: map sizes are only standard/large/xlarge + reserved earth (' + ks + ')');
  ok(LC.Map.SIZES.standard.cols === 66 && LC.Map.SIZES.standard.rows === 43, '0.7.8: standard map is 66x43');
  ok(LC.Map.SIZES.large.cols === 99 && LC.Map.SIZES.large.rows === 65, '0.7.8: large map is 99x65 (= standard x1.5, rows rounded)');
  ok(LC.Map.SIZES.xlarge.cols === 198 && LC.Map.SIZES.xlarge.rows === 129, '0.7.8: xlarge map is 198x129 (= standard x3)');
  ok(LC.Map.SIZES.earth.reserved === true && LC.Map.SIZES.earth.cols === 0, '0.7.8: earth slot is reserved (no dims yet)');
  const hs = G.newGame('mech-044-huge', { size: 'xlarge' });
  ok(hs.cols === 198 && hs.rows === 129 && hs.tiles.length === hs.cols * hs.rows, '0.7.8: xlarge map generates 198x129 without the old 96x64 clamp');
  ok(hs.civs.length === 5 && hs.mainTiles.length > 0, '0.7.8: xlarge map generates a playable world with 5 civs');
  const lg = G.newGame('mech-078-large', { size: 'large' });
  ok(lg.cols === 99 && lg.rows === 65 && lg.civs.length === 5, '0.7.8: large map generates 99x65 with 5 civs');
  const e0 = G.newGame('mech-078-earth', { size: 'earth' });
  ok(e0.cols === 66 && e0.rows === 43, '0.7.8: reserved earth size falls back to standard');
  let earthCalled = 0;
  LC.Map.setEarthProvider(function (seed, opts) { earthCalled++; return null; });
  const e1 = G.newGame('mech-078-earth2', { world: 'earth' });
  ok(earthCalled === 1 && LC.Map.EARTH_PORT.ready === true && e1.cols === 66 && e1.rows === 43, '0.7.8: earth port calls provider for world=earth; null provider falls back to procedural');
  LC.Map.setEarthProvider(null);
  ok(LC.Map.EARTH_PORT.ready === false, '0.7.8: earth port can be cleared');
}
{
  const st = fresh('mech-044-imp'); const civ = st.civs[st.playerCiv];
  let ti = -1;
  for (let i = 0; i < st.tiles.length; i++) { const t = st.tiles[i]; if (C.TERRAIN[t.terrain].pass && !G.cityCenterAt(st, i)) { ti = i; break; } }
  const tile = st.tiles[ti]; tile.feature = 'iron'; tile.owner = civ.id;
  ok(G.improvementAllowed(tile, 'ironworks') && !G.improvementAllowed(tile, 'saltwell') && !G.improvementAllowed({ terrain: 'grassland', feature: null }, 'ironworks'), 'special improvements are only allowed on their own resource feature');
  const eng = G._internal.newArmy(st, civ.id, ti, { settler: true, engineer: true });
  civ.gold = 80;
  const br = G.buildImprovement(st, civ, eng, 'ironworks');
  ok(br.ok && tile.improvement === 'ironworks' && civ.gold === 68 && C.IMPROVEMENTS.ironworks.y.prod === 2, 'engineer builds 冶铁场 on an iron tile (+2 production)');
}

// 24 0.5.0：阵型/分阶段野战、外交三小改、索贡/求和、紧急征召、威胁提示、天气预告、桥分级与涉渡
{
  ok(C.FORMATIONS && C.FORMATIONS.length === 3 && !!C.FORMATION_BY_ID.fengshi, 'three battle formations exist');
  const st = fresh('mech-050-battle'); const civ = st.civs[st.playerCiv], foe = st.civs[1];
  const ca = G.getCity(st, civ.cities[0]);
  const att = G._internal.newArmy(st, civ.id, ca.tile); att.divisions.push({ tpl: civ.templates[0], strength: 100 });
  const def = G._internal.newArmy(st, foe.id, ca.tile + 1); def.divisions.push({ tpl: foe.templates[0], strength: 100 });
  const b = G.fieldBattleInit(st, civ.id, att, def, { tactic: 'assault', formation: 'fengshi' });
  const r1 = G.fieldBattleDoStage(st, b, 'steady'); const r2 = G.fieldBattleDoStage(st, b, 'assault'); const r3 = G.fieldBattleDoStage(st, b, 'assault');
  ok(r1.stage && r1.stage.name === '前哨' && r2.stage.name === '主力' && r3.done && b.si === 3, 'field battle runs stage by stage (前哨/主力/追击) with per-stage orders');
  const b2 = G.fieldBattleInit(st, civ.id, att, def, { tactic: 'assault', formation: 'fangyuan' });
  ok(b2.formation && b2.formation.id === 'fangyuan', 'formation is attached to the battle session');
  const r4 = G.fieldBattleRetreat(st, b2);
  ok(r4 && r4.retreated === true && r4.report.length === 0, 'player can retreat before a stage is fought');
}
{
  const st = fresh('mech-050-diplo'); const civ = st.civs[st.playerCiv], foe = st.civs[1];
  civ.prestige = 30; civ.stability = 60;
  const w = G.declareWar(st, civ.id, foe.id);
  ok(w.ok && civ.prestige === 25 && Math.abs(civ.stability - 58) < 1e-6, 'declaring war costs 5 prestige and 2 stability');
  G.setPeace(st, civ.id, foe.id, true);
  const w2 = G.declareWar(st, civ.id, foe.id);
  ok(w2.ok === false && /停战/.test(w2.msg), 'truce blocks war declaration for 5 turns');
  st.turn += 6;
  const w3 = G.declareWar(st, civ.id, foe.id);
  ok(w3.ok && civ.prestige === 10, 'breaking a recent peace (backstab) costs 15 prestige total');
  civ.gold = 100;
  st.peaceOffers = [{ civ: foe.id, year: st.year, tribute: 30 }];
  const pe = G.answerPeaceOffer(st, foe.id, true);
  ok(pe.ok && civ.gold === 70 && !G.isWar(st, civ.id, foe.id), 'accepting an AI peace offer pays tribute and ends the war');
  st.tributeDemands = [{ from: foe.id, amount: 25, year: st.year }];
  const td = G.answerTribute(st, foe.id, true);
  ok(td.ok && civ.gold === 45 && foe.truceUntil[civ.id] >= st.turn + 5, 'paying tribute costs gold and buys a 5-turn truce');
}
{
  const st = fresh('mech-050-levy'); const civ = st.civs[st.playerCiv];
  civ.gold = 100; civ.manpower = 100;
  const n0 = st.armies.filter(a => a.owner === civ.id).reduce((n, a) => n + a.divisions.length, 0);
  const l1 = G.emergencyLevy(st, civ);
  const n1 = st.armies.filter(a => a.owner === civ.id).reduce((n, a) => n + a.divisions.length, 0);
  ok(l1.ok && n1 === n0 + 1, 'emergency levy instantly adds a division');
  ok(G.emergencyLevy(st, civ).ok === false, 'emergency levy has a 3-turn cooldown');
  st.turn += 3;
  ok(G.emergencyLevy(st, civ).ok === true, 'emergency levy is available again after 3 turns');
  const c0 = G.getCity(st, civ.cities[0]);
  const foe = st.civs[1];
  const ea = G._internal.newArmy(st, foe.id, c0.tile); ea.divisions.push({ tpl: foe.templates[0], strength: 100 });
  G.declareWar(st, foe.id, civ.id);
  const wt = G.warThreats(st, civ);
  ok(wt.approaching.length > 0 && wt.approaching[0].dist <= 3, 'warThreats reports approaching enemy armies');
}
{
  const st = fresh('mech-050-weather');
  tick(st, 1); const nw = st.nextWeather;
  ok(!!C.WEATHER_BY_ID[nw], 'next year weather forecast is stored');
  tick(st, 1);
  ok(st.weather === nw, 'weather forecast matches next year actual weather');
}
{
  const st = fresh('mech-050-bridge'); const civ = st.civs[st.playerCiv];
  let small = null, bigRiver = null;
  for (let i = 0; i < st.tiles.length && (!small || !bigRiver); i++) {
    if (!C.TERRAIN[st.tiles[i].terrain].pass) continue;
    for (const nb of LC.Map.neighborsOfTile(st, i)) {
      const lv = G.riverBetween(st, i, nb);
      if (lv === 1 && !small) small = { tile: i, nb: nb };
      if (!bigRiver && st.tiles[nb].terrain === 'river' && st.tiles[nb].feature !== 'ford') bigRiver = { tile: i, nb: nb };
    }
  }
  ok(!!small && !!bigRiver, 'found small river edge and river tile for bridge tests');
  if (small && bigRiver) {
    const mkEng = function (tile) { const e = G._internal.newArmy(st, civ.id, tile, { settler: true, engineer: true }); e.mp = 3; return e; };
    civ.gold = 100; civ.techs = [];
    const e1 = mkEng(small.tile); const b1 = G.buildBridge(st, civ, e1);
    ok(b1.ok && civ.gold === 90 && e1.mp === 0, 'small bridge costs 10 gold and all engineer movement');
    const e2 = mkEng(bigRiver.tile);
    const bad = G.buildBridge(st, civ, e2);
    ok(bad.ok === false && /营造术/.test(bad.msg), 'big river bridge requires masonry');
    civ.techs.push('masonry');
    const okb = G.buildBridge(st, civ, e2);
    ok(okb.ok && civ.gold === 65 && e2.mp === 0, 'big river bridge costs 25 gold with masonry');
    ok(isFinite(G.stepMoveCost(st, bigRiver.tile, bigRiver.nb, civ.id)), 'bridge on river tile lets land units cross');
    // 涉渡大河：无航海术不可入河格，有航海术后多耗行动力
    const st2 = fresh('mech-050-cross'); const c2 = st2.civs[st2.playerCiv];
    let pair = null;
    for (let i = 0; i < st2.tiles.length && !pair; i++) {
      if (st2.tiles[i].terrain !== 'river' || st2.tiles[i].feature === 'ford' || st2.tiles[i].bridge) continue;
      for (const nb of LC.Map.neighborsOfTile(st2, i)) if (C.TERRAIN[st2.tiles[nb].terrain].pass) { pair = [nb, i]; break; }
    }
    if (pair) {
      const before = G.stepMoveCost(st2, pair[0], pair[1], c2.id);
      c2.techs.push('navigation');
      const after = G.stepMoveCost(st2, pair[0], pair[1], c2.id);
      ok(before === Infinity && isFinite(after) && after >= 3, 'navigation lets land units ford a big river with extra movement cost');
    }
  }
}

// 25 0.5.0-fix3：赠礼双边、奇观竞造、整队战损、沙漠平原/牧场、镇专精
{
  const st = fresh('mech-fix3-gift');
  const civ = st.civs[st.playerCiv], other = st.civs.find(c => c.id !== civ.id);
  civ.gold = 100; civ.rel[other.id] = 0; other.rel[civ.id] = 0;
  const r = G.sendGift(st, civ.id, other.id);
  ok(r.ok && civ.rel[other.id] > 0 && other.rel[civ.id] > 0 && Math.abs(civ.rel[other.id] - other.rel[civ.id]) < 1e-6,
    'gift improves relations on both sides (diplomacy page updates)');
}
{
  const st = fresh('mech-fix3-loss');
  const civ = st.civs[st.playerCiv];
  const a = G._internal.newArmy(st, civ.id, G.getCity(st, civ.capitalCityId).tile);
  const tplId = civ.templates[0];
  for (let i = 0; i < 8; i++) a.divisions.push({ tpl: tplId, strength: 100 });
  const lost = G._internal.applyLossesR(st, a, 0.375, 1, 1);
  ok(lost === 3 && a.divisions.length === 5, 'battle losses remove whole divisions: 8 divisions losing 300 strength become 5');
}
{
  const st = fresh('mech-fix3-wonder');
  const w = C.WONDERS[0];
  const a = st.civs[0], b = st.civs[1];
  [a, b].forEach(c => { w.reqTech.forEach(t => { if (c.techs.indexOf(t) < 0) c.techs.push(t); }); c.gold = 500; });
  const ca = G.getCity(st, a.capitalCityId), cb = G.getCity(st, b.capitalCityId);
  const sa = makeWonderSite(st, a, ca, w.id), sb = makeWonderSite(st, b, cb, w.id);
  const qa = G.queueWonder(st, a, ca.id, w.id, sa), qb = G.queueWonder(st, b, cb.id, w.id, sb);
  const bGoldAfterQueue = b.gold;
  ca.prodStock = 9999;
  G._internal.processEconomy(st, a);
  ok(qa.ok && qb.ok && (ca.wonders || []).indexOf(w.id) >= 0, 'first wonder completion is built');
  ok(!cb.queue.some(q => q.kind === 'wonder' && q.id === w.id), 'first completion cancels the rival queued copy');
  ok(b.gold === bGoldAfterQueue + w.gold, 'rival wonder prepayment is refunded');
}
{
  ok(!!C.TERRAIN.desert_plains, 'desert plains terrain exists');
  ok(!G.improvementAllowed({ terrain: 'desert_plains', feature: null }, 'pasture')
    && !G.improvementAllowed({ terrain: 'desert', feature: null }, 'pasture'),
    'desert plains and desert reject ordinary pasture');
  ok(G.improvementAllowed({ terrain: 'plains', feature: null }, 'pasture')
    && G.improvementAllowed({ terrain: 'grassland', feature: null }, 'pasture'),
    'ordinary plains and grassland allow pasture');
  ok(!C.IMPROVEMENTS.pasture.y.food && C.IMPROVEMENTS.pasture.y.prod === 1 && C.IMPROVEMENTS.pasture.cost === 8,
    'pasture rebalanced to +1 production only (no longer strictly better than farm/mine)');
}
{
  ok(C.TOWN_SPEC_BY_ID.mining.conv === 0.4 && C.TOWN_SPEC_BY_ID.trade.conv === 0.6,
    'town specializations: mining 140%, trade 160% production conversion');
  const st = fresh('mech-fix3-town');
  const civ = st.civs[st.playerCiv], city = G.getCity(st, civ.capitalCityId);
  city.kind = 'town'; city.spec = 'fort';
  const fort = G.cityDefense(st, civ, city).total;
  city.spec = 'trade';
  const trade = G.cityDefense(st, civ, city).total;
  ok(fort > trade, 'fort town defense bonus is applied; trade town has lower defense');
  city.kind = 'city'; city.spec = null;
}

// 26 0.5.1：胜利、时代、后期危机、曲线、奇观目标、终局编年史
{
  ok(C.EVENTS.filter(e => e.when && e.when.minTurn >= 81).length >= 8, 'at least 8 late-game crisis events exist');
  ok(C.TECH_BY_ID.printing.cost === 2280 && C.TECH_BY_ID.engineering.cost === 440 && C.FOCUS_BY_ID.e5.cost === 10,
    'tech/focus cost curves are shifted later');
  const st = fresh('mech-051-domination');
  ok(st.originalCapitals.length === 5, 'newGame stores all original capitals');
  const civ = st.civs[st.playerCiv];
  st.originalCapitals.forEach(o => { G.getCity(st, o.cityId).owner = civ.id; });
  let nv = G.checkVictory(st, false);
  ok(nv.indexOf('domination') >= 0 && st.victories.domination && st.victoryQueue.some(v => v.type === 'domination'),
    'domination victory triggers when every original capital is owned');

  const st2 = fresh('mech-051-unification');
  const civ2 = st2.civs[st2.playerCiv];
  st2.civs.forEach(c => { if (c.id !== civ2.id) c.alive = false; });
  nv = G.checkVictory(st2, false);
  ok(nv.indexOf('unification') >= 0 && st2.victories.unification && st2.victoryQueue[0].type === 'unification',
    'unification victory triggers when all rival civs are gone');

  const st3 = fresh('mech-051-score');
  st3.civs[st3.playerCiv].gold = 1000000;
  nv = G.checkVictory(st3, true);
  ok(nv.indexOf('highScore') >= 0 && st3.victories.highScore, 'high-score victory triggers at year-end rank 1');

  const st4 = fresh('mech-051-era');
  st4.year = 41; G.advanceEra(st4);
  ok(st4.eraStage === 1 && G.eraState(st4).name === '启蒙' && (st4.eraEvents || []).length === 1, 'era advances by 40-year timeline and queues an era event');
  st4.year = 81; G.advanceEra(st4);
  st4.year = 121; G.advanceEra(st4);
  st4.year = 161; G.advanceEra(st4);
  ok(st4.eraStage === 4 && G.eraState(st4).name === '终章', 'era reaches 终章 at year 161');

  const st5 = fresh('mech-051-chron');
  const chron = LC.Chronicle.endSummary(st5, st5.civs[st5.playerCiv]);
  ok(chron && chron.lines.length >= 2 && !!chron.verdict, 'end chronicle and historical verdict are produced');

  const st6 = fresh('mech-051-wonder-goal');
  const wc = st6.civs[st6.playerCiv], wo = st6.civs.find(c => c.id !== wc.id);
  const c0 = wc.culture;
  G.noteWonderLost(st6, wc, 'pyramid', wo.id, wo.capitalCityId, 'race');
  ok(st6.wonderGoals.length === 1 && wc.culture === c0 + 12, 'losing a wonder creates a goal and cultural compensation');
  wc.wonderBuilds = 1; G.checkWonderGoals(st6);
  ok(st6.wonderGoals[0].status === 'surpassed', 'building another wonder completes the surpass goal');

  const st7 = fresh('mech-051-sandbox');
  st7.turn = 201; st7.year = 201; st7.finished = true;
  G.continueSandbox(st7);
  const sr = G.endTurn(st7);
  ok(sr.ok && !st7.finished, 'continue sandbox after the 200-year end keeps accepting turns');
}

// 27 0.5.2 商贸、关税、禁运、商战与经济胜利
{
  const st = fresh('mech-052-trade'); const p = st.civs[st.playerCiv]; const o = st.civs.find(c => c.id !== p.id);
  let ti = G.tradeInfo(st, p, o);
  ok(ti && !ti.signed && ti.potential > 0 && ti.volume === 0, 'trade potential is computed before signing');
  p.rel[o.id] = 30; o.rel[p.id] = 30; p.gold = 500;
  let pr = G.proposeTrade(st, p.id, o.id);
  ok(pr.ok && p.tradeAgreements[o.id] && o.tradeAgreements[p.id], 'trade agreement signs when the AI is willing');
  ti = G.tradeInfo(st, p, o);
  ok(ti.active && ti.volume > 0 && Math.abs(ti.exportsA + ti.exportsB - ti.volume) < 0.001, 'active route volume and exports are consistent');
  const v0 = ti.volume;
  G.setTariff(st, p.id, o.id, 40);
  ok(G.tradeInfo(st, p, o).volume < v0 && G.setTariff(st, p.id, o.id, 100).msg.indexOf('40%') >= 0, 'tariffs reduce volume and clamp at 40%');
  const share0 = G.tradeInfo(st, p, o).shareA;
  const td = G.tradeDump(st, p.id, o.id);
  ok(td.ok && G.tradeInfo(st, p, o).shareA > share0, 'dumping raises export share');
  const share1 = G.tradeInfo(st, p, o).shareA;
  const tm = G.tradeMonopoly(st, p.id, o.id);
  ok(tm.ok && G.tradeInfo(st, p, o).shareA > share1, 'market monopoly grabs more export share');
  const em = G.setEmbargo(st, p.id, o.id, true);
  ok(em.ok && !G.tradeInfo(st, p, o).active && G.tradeInfo(st, p, o).volume === 0, 'embargo cuts the trade route');
  G.setEmbargo(st, p.id, o.id, false);
  ok(G.cancelTrade(st, p.id, o.id).ok && !p.tradeAgreements[o.id] && !o.tradeAgreements[p.id], 'trade agreement can be cancelled');

  const st2 = fresh('mech-052-ai'); st2.turn = 8;
  st2.civs.forEach(a => { a.gold = 100; st2.civs.forEach(b => { if (a.id !== b.id) a.rel[b.id] = 20; }); });
  st2.civs.forEach(a => { if (a.id !== st2.playerCiv) G.aiTrade(st2, a); });
  let aiSigned = false;
  for (const a of st2.civs) for (const b of st2.civs) if (a.id < b.id && a.id !== st2.playerCiv && b.id !== st2.playerCiv && a.tradeAgreements[b.id] && b.tradeAgreements[a.id]) aiSigned = true;
  ok(aiSigned, 'AI signs trade agreements with other AI countries');
  const a0 = st2.civs.find(c => c.id !== st2.playerCiv), b0 = st2.civs.find(c => c.id !== st2.playerCiv && c.id !== a0.id);
  a0.wars.push(b0.id); b0.wars.push(a0.id);
  G.aiTrade(st2, a0);
  ok(a0.tradeEmbargo[b0.id] === true, 'AI imposes an embargo on a country it is at war with');

  const st3 = fresh('mech-052-economy'); const pc = st3.civs[st3.playerCiv]; st3.year = 120; st3.turn = 120;
  pc.cities.forEach(cid => { const c = G.getCity(st3, cid); c.pop = 20; c.buildings.push('port'); });
  while (pc.techs.length < 30) pc.techs.push('probe-tech-' + pc.techs.length);
  pc.gold = 2000;
  st3.civs.forEach(x => {
    if (x.id === pc.id) return;
    pc.tradeAgreements[x.id] = true; x.tradeAgreements[pc.id] = true;
    pc.rel[x.id] = 30; x.rel[pc.id] = 30;
  });
  G.setEconomicRule(st3, { sharePct: 50, holdYears: 5, minSurplus: 0 });
  for (let i = 0; i < 5; i++) G.updateTradeState(st3);
  const ts = G.tradeSummary(st3, pc);
  ok(ts.share >= 50 && ts.balance > 0 && pc.tradeVictoryHold >= 5, 'economic victory scenario reaches share, surplus and hold requirements');
  const nv = G.checkVictory(st3, false);
  ok(nv.indexOf('economic') >= 0 && st3.victories.economic && st3.victoryQueue.some(v => v.type === 'economic'), 'economic victory triggers and queues its popup');
  ok(G.setEconomicRule(st3, { sharePct: 99, holdYears: 99, minSurplus: -5 }).sharePct === 60 && G.economicRule(st3).holdYears === 10, 'economic rule thresholds are clamped to the agreed ranges');
  st3.civs.forEach(x => { if (x.id !== pc.id) { delete pc.tradeAgreements[x.id]; delete x.tradeAgreements[pc.id]; } });
  G.updateTradeState(st3);
  ok(pc.tradeVictoryHold === 0, 'losing trade routes resets the economic victory hold');
}

// 28 0.5.3 文化、政策卡、开局词条、国策树扩展、文化胜利
{
  ok(C.FOCUS_BRANCHES.length === 9, 'focus tree has 4 main branches, 3 side branches and 2 late-game branches (官制/海权)');
  ok(C.FOCUS_BRANCHES.find(b => b.id === 'governance').nodes.length >= 9, 'main branches extend to tier 8 (9 nodes)');
  ok(C.FOCUS_BY_ID.c6.tier === 6 && C.FOCUS_BY_ID.g7.tier === 7, 'focus tree reaches tiers 6-7');
  ok(C.FOCUS_BY_ID.g5.excl.includes('r2') && C.FOCUS_BY_ID.e5.excl.includes('d2'), 'new side branches add mutual exclusions');
  ok(C.POLICY_CARDS.length >= 10 && C.OPENING_TRAITS.length >= 10, 'policy card and opening trait catalogs exist');
  ok(C.EVENTS.filter(e => e.when && e.when.rulerTrait).length >= 8, 'at least 8 trait-triggered events exist');

  const st = fresh('mech-053-culture'); const civ = st.civs[st.playerCiv];
  ok(civ.openingTraitRoll.length === 10 && civ.openingTraits.length === 3, 'opening roll has 10 traits and applies 2 positive + 1 negative');
  const qcount = {};
  civ.openingTraitRoll.forEach(id => { const t = C.OPENING_BY_ID[id]; qcount[t.quality] = (qcount[t.quality] || 0) + 1; });
  ok(qcount.white === 4 && qcount.blue === 3 && qcount.purple === 2 && qcount.gold === 1, 'opening roll uses white/blue/purple/gold quality quotas');
  const pol = civ.openingTraits.map(id => C.OPENING_BY_ID[id].polarity);
  ok(pol.filter(x => x === 'pos').length === 2 && pol.filter(x => x === 'neg').length === 1, 'opening traits are exactly 2 positive and 1 negative');
  ok(G.policySlots(civ) === 8, 'base policy slots are 8');
  civ.focusDone.push('c6');
  ok(G.policySlots(civ) === 10, 'c6 礼乐制度 raises policy slots to 10');
  civ.culture = 200;
  const gold0 = G.getMods(st, civ).goldPct;
  const buy = G.buyPolicy(st, civ.id, 'light_tax');
  ok(buy.ok && civ.policyOwned.includes('light_tax') && civ.policies.includes('light_tax') && G.getMods(st, civ).goldPct > gold0, 'buying a policy card applies its mods');
  ok(G.togglePolicy(st, civ.id, 'light_tax').ok && !civ.policies.includes('light_tax') && G.togglePolicy(st, civ.id, 'light_tax').ok && civ.policies.includes('light_tax'), 'policy cards can be toggled on and off');

  const st2 = fresh('mech-053-slots'); const c2 = st2.civs[st2.playerCiv]; c2.culture = 9999;
  C.POLICY_CARDS.forEach(card => G.buyPolicy(st2, c2.id, card.id));
  ok(c2.policies.length === 8 && c2.policyOwned.length === C.POLICY_CARDS.length, '8 active slots cap active cards; extra cards wait owned but inactive');
  ok(G.togglePolicy(st2, c2.id, C.POLICY_CARDS[8].id).ok === false, 'an inactive card cannot be enabled while slots are full');
  G.togglePolicy(st2, c2.id, C.POLICY_CARDS[0].id);
  ok(G.togglePolicy(st2, c2.id, C.POLICY_CARDS[8].id).ok && c2.policies.includes(C.POLICY_CARDS[8].id), 'freeing a slot lets a waiting card be enabled');

  const st3 = fresh('mech-053-rush'); const c3 = st3.civs[st3.playerCiv]; c3.culture = 100;
  G.startFocus(st3, c3, 'g1');
  const p0 = c3.focusProgress.g1 || 0;
  const rr = G.rushFocus(st3, c3.id);
  ok(rr.ok && c3.culture === 100 - C.FOCUS_RUSH_COST && c3.focusProgress.g1 === p0 + 1, 'culture accelerates the active focus');

  const st4 = fresh('mech-053-victory'); const p = st4.civs[st4.playerCiv]; st4.year = 120; st4.turn = 120;
  p.culture = 500; p.cultureEarned = 500; p.prestige = 200;
  st4.civs.forEach(o => { if (o.id !== p.id) { o.culture = 0; o.cultureEarned = 0; o.prestige = 0; } });
  const wcity = G.getCity(st4, p.cities[0]);
  wcity.wonders = C.WONDERS.slice(0, 4).map(w => w.id);
  for (let i = 0; i < 5; i++) G.updateCultureState(st4);
  const csum = G.cultureSummary(st4, p);
  ok(csum.acceptPct >= C.CULTURE_VICTORY.cityPct && csum.wonders >= 4 && p.cultureVictoryHold >= 5, 'culture victory scenario reaches city acceptance, wonders and hold requirements');
  const nv = G.checkVictory(st4, false);
  ok(nv.indexOf('culture') >= 0 && st4.victories.culture && st4.victoryQueue.some(v => v.type === 'culture'), 'culture victory triggers and queues its popup');
  wcity.wonders = [];
  G.updateCultureState(st4);
  ok(p.cultureVictoryHold === 0, 'losing the wonder requirement resets culture victory hold');
}

// 29 0.5.4 伟人与轻量宗教
{
  ok(C.RELIGION_IDS.length >= 5 && C.GREAT_PEOPLE.general && C.GREAT_PEOPLE.merchant && C.GREAT_PEOPLE.writer && C.GREAT_PEOPLE.engineer, 'five religions and four great-person types exist');
  const st = fresh('mech-054-religion'); const civ = st.civs[st.playerCiv];
  const cr = G.chooseReligion(st, civ.id, 'scholars');
  ok(cr.ok && civ.religion === 'scholars' && !G.chooseReligion(st, civ.id, 'heaven').ok, 'a religion is chosen once and locked');
  const city = G.getCity(st, civ.cities[0]); city.buildings.push('temple');
  const inc = G.civIncome(st, civ);
  ok(inc.faith >= 2, 'temples produce faith');
  civ.faith = 100;
  const m0 = G.getMods(st, civ).sciPct;
  const fav = G.buyFavor(st, civ.id);
  ok(fav.ok && civ.favorUntil > st.turn && G.getMods(st, civ).sciPct > m0, 'faith buys a multi-year favor with mods');
  ok(!G.buyFavor(st, civ.id).ok, 'a favor cannot be stacked while it is active');
  const o = st.civs.find(c => c.id !== civ.id);
  civ.marriageTies[o.id] = true; o.religion = null; civ.faith = 100;
  const sm = G.sendMission(st, civ.id, o.id);
  ok(sm.ok && o.religion === 'scholars', 'a marriage partner with no religion can be converted');

  const st2 = fresh('mech-054-great'); const c2 = st2.civs[st2.playerCiv];
  c2.cultureEarned = 2000;
  let got = G.checkGreatPeople(st2);
  ok(got === 'writer' && c2.greatPeople.length === 1, 'culture milestone awards a great writer');
  const writer = G.getChar(st2, c2.greatPeople[0]);
  ok(writer.great && writer.greatType === 'writer' && writer.traits[0] === 'gp_writer', 'great person has one unique trait and type');
  const cul0 = c2.culture;
  const ab = G.useGreatAbility(st2, c2.id, writer.id);
  ok(ab.ok && c2.culture === cul0 + 60 && writer.greatCooldown > st2.turn, 'great writer active ability grants culture and starts cooldown');
  ok(!G.useGreatAbility(st2, c2.id, writer.id).ok, 'great-person ability cannot be used again during cooldown');
  c2.wonderBuilds = 2;
  got = G.checkGreatPeople(st2);
  ok(got === 'engineer' && c2.greatPeople.length === 2, 'wonder milestone awards a great engineer');
  c2.battleWins = 5;
  got = G.checkGreatPeople(st2);
  ok(got === 'general' && c2.greatPeople.length === 3, 'battle-win milestone awards a great general');
  const general = G.getChar(st2, c2.greatPeople.find(id => G.getChar(st2, id).greatType === 'general'));
  const arm = st2.armies.find(a => a.owner === c2.id && !a.settler && !a.engineer);
  G.assignChar(st2, c2, general.id, { type: 'army', id: arm.id });
  ok(G.useGreatAbility(st2, c2.id, general.id).ok, 'a great general can use the drill ability after being appointed');

  const st3 = fresh('mech-054-merchant'); const c3 = st3.civs[st3.playerCiv];
  const merchant = G.awardGreatPerson(st3, c3.id, 'merchant');
  const gold0 = c3.gold;
  ok(merchant && merchant.greatType === 'merchant' && G.useGreatAbility(st3, c3.id, merchant.id).ok && c3.gold > gold0, 'great merchant active ability grants gold');
  const ai = st3.civs.find(c => c.id !== st3.playerCiv);
  G.aiReligion(st3, ai);
  ok(!!ai.religion, 'AI chooses a religion');
}

// 30 0.5.5 开局任务式引导
{
  const st = fresh('mech-055-guide'); const civ = st.civs[st.playerCiv];
  let tasks = G.tutorialTasks(st);
  ok(tasks.length === 5 && tasks.every(t => !t.done), 'opening tutorial has five undone tasks');
  G.startFocus(st, civ, 'g1');
  const tech = C.TECHS.find(t => (!t.req || !t.req.length) && G.techAvailable(civ, t));
  if (tech) G.startResearch(st, civ, tech.id);
  const court = G.getCourtiers(st, civ).find(c => c.age >= 16);
  if (court) G.assignChar(st, civ, court.id, { type: 'office', id: 'chancellor' });
  G.chooseReligion(st, civ.id, 'heaven');
  civ.tradeAgreements[1] = true;
  tasks = G.tutorialTasks(st);
  ok(tasks.every(t => t.done), 'focus/research/court/religion/trade complete the tutorial');
  const g0 = civ.gold, p0 = civ.prestige;
  ok(G.checkTutorial(st) && st.tutorialReward && civ.gold === g0 + 30 && civ.prestige === p0 + 5, 'tutorial completion grants 30 gold and 5 prestige once');
  ok(!G.checkTutorial(st), 'tutorial reward is one-time');
}

// 12 自动推演 30 个种子（如设置 STRESS=1）
// 31 0.6A 战略资源
{
  const st = fresh('mech-060'); const civ = st.civs[st.playerCiv];
  ok(civ.strategic && typeof civ.strategic.iron === 'number', '0.6A: civ starts with strategic stock');
  ok(C.RESOURCE_ORDER.length >= 4 && C.RESOURCES.iron && C.RESOURCES.horse && C.RESOURCES.salt && C.RESOURCES.grain, '0.6A: core resources defined (luxuries added in 0.7.3)');
  ok(C.RESOURCES.iron.kind === 'strategic' && C.RESOURCES.horse.kind === 'strategic' && C.RESOURCES.salt.kind === 'economic', '0.6A: iron/horse strategic, salt economic');
  ok(G.strategicProduction(st, civ).out.iron >= 0.5, '0.6A: cities provide base iron output');
  ok(G.strategicUpkeep(st, civ).use.salt === 0, '0.6A: salt is a trade good with no per-city upkeep');
  const pts = st.strategic.map(i => st.tiles[i]).filter(t => t.feature && C.RESOURCE_FEATURE_RES[t.feature]);
  ok(pts.length > 0 && pts.every(t => C.RESOURCE_GRADES[t.grade]), '0.6A: resource points have a grade');
  const ironTile = st.strategic.map(i => st.tiles[i]).find(t => t.feature === 'iron');
  ok(!!ironTile, '0.6A: map has an iron point');
  ironTile.owner = civ.id; civ.techs.push('iron');
  const out0 = G.strategicProduction(st, civ).out.iron;
  ok(out0 >= C.RESOURCE_GRADES[ironTile.grade].yield, '0.6A: owned iron point produces with tech');
  ironTile.improvement = 'ironworks';
  const out1 = G.strategicProduction(st, civ).out.iron;
  ok(out1 === out0 + 2, '0.6A: exclusive improvement stacks on point base');
  ok(!G.improvementAllowed(ironTile, 'farm'), '0.6A: normal improvement not allowed on resource point');
  const heavyTplId = civ.templates.find(id => st.templates[id].comp.heavy);
  const city = G.getCity(st, civ.cities[0]);
  civ.strategic.iron = 6; civ.gold = 200; civ.manpower = 200; city.queue.length = 0;
  const q1 = G.queueDivision(st, civ, city.id, heavyTplId);
  ok(q1.ok && civ.strategic.iron === 0, '0.6A: recruiting heavy deducts iron 3 per unit');
  ok(!G.queueDivision(st, civ, city.id, heavyTplId).ok, '0.6A: recruitment blocked when iron insufficient');
  const ci = G.cancelQueue(st, civ, city.id, 0);
  ok(ci.ok && civ.strategic.iron === 3, '0.6A: cancel queue refunds half iron');
  // 维护：重甲每年 1 铁/队
  const arm0 = st.armies.find(a => a.owner === civ.id);
  arm0.divisions.push({ tpl: heavyTplId, strength: 100 });
  ok(G.strategicUpkeep(st, civ).use.iron >= 2, '0.6A: heavy divisions consume iron upkeep');

  const st2 = fresh('mech-060-grain'); const civ2 = st2.civs[st2.playerCiv];
  ok(G.setGrainRatio(st2, civ2.id, 0.2).ok && civ2.grainRatio === 0.2, '0.6A: grain ratio adjustable');
  const city2 = G.getCity(st2, civ2.cities[0]);
  const y2 = G.cityYields(st2, civ2, city2);
  const preSplit = y2.foodGross - y2.foodUse;
  ok(y2.grainMilitary > 0 && Math.abs(y2.grainMilitary - Math.max(0, preSplit) * 0.2) < 1e-6, '0.6A: grain output split by ratio');
  ok(Math.abs(y2.netFood - (preSplit - y2.grainMilitary)) < 1e-6, '0.6A: growth food is output minus military grain');
  const ironBefore = civ2.strategic.iron, goldBefore = civ2.gold;
  const sres = G.sellStrategic(st2, civ2.id, 'iron', 2);
  ok(sres.ok && civ2.strategic.iron === ironBefore - 2 && civ2.gold > goldBefore, '0.6A: sell stock gives gold');
  const so = G.sellStrategicOutput(st2, civ2.id, 'salt', 1);
  ok(so.ok && civ2.outputSales.salt === 1, '0.6A: sell future output records obligation');
  G._internal.settleStrategic(st2, civ2);
  ok(!civ2.outputSales.salt, '0.6A: output obligation settled at year end');

  const st3 = fresh('mech-060-short'); const civ3 = st3.civs[st3.playerCiv];
  civ3.strategic = { iron: 0, horse: 0, salt: 0, grain: 0 };
  civ3.grainRatio = 0;
  const stab0 = civ3.stability;
  const led3 = G._internal.settleStrategic(st3, civ3);
  ok(!civ3.stockShort.salt, '0.6A: salt (trade good) never goes into shortage');
  ok(civ3.stability <= stab0, '0.6A: shortage hits stability');
  ok(civ3.stockShort.grain, '0.6A: grain shortage recorded when no conversion and zero stock');
  const st4 = fresh('mech-060-compat'); const civ4 = st4.civs[st4.playerCiv];
  delete civ4.strategic; delete civ4.grainRatio; delete civ4.stockShort; delete civ4.outputSales;
  const sum4 = G.strategicSummary(st4, civ4);
  ok(sum4 && sum4.rows.iron && civ4.strategic && civ4.grainRatio === C.GRAIN_RATIO_DEFAULT, '0.6A: old saves get default strategic fields');
}

// 32 0.6.1 战争经营层（B 档：组织度/士气、补给、ZoC、战线）
{
  const st = fresh('mech-061'); const civ = st.civs[st.playerCiv];
  const army = st.armies.find(a => a.owner === civ.id);
  ok(typeof army.org === 'number' && army.org === 100 && army.morale === 100, '0.6.1: armies start with org/morale 100');
  ok(G.armySupplyInfo(st, army).level === 1, '0.6.1: army at home city is fully supplied');
  const p0 = G.powerDetail(st, army, 'def').total;
  army.org = 20; army.morale = 20;
  const pd1 = G.powerDetail(st, army, 'def');
  ok(pd1.total < p0 && pd1.orgMult < 1 && pd1.moraleMult < 1, '0.6.1: low org/morale lowers combat power and is reported');
  army.org = 100; army.morale = 100;
  const nbs = M.neighborsOfTile(st, army.tile);
  const target = nbs.find(n => C.TERRAIN[st.tiles[n].terrain].pass);
  const costBefore = G.stepMoveCost(st, army.tile, target, civ.id);
  const enemyId = st.civs.find(c => c.id !== civ.id).id;
  G.declareWar(st, civ.id, enemyId);
  const em = st.armies.find(a => a.owner === enemyId);
  const tn2 = M.neighborsOfTile(st, target).find(x => x !== army.tile && x !== em.tile && C.TERRAIN[st.tiles[x].terrain].pass);
  em.tile = tn2;
  const costAfter = G.stepMoveCost(st, army.tile, target, civ.id);
  ok(costAfter === Math.min(3, costBefore + 2) && costAfter >= costBefore, '0.6.1: entering enemy ZoC adds up to +2 MP, capped at 3 per step (MP3 can always step)');
  const ftTile = nbs[0], prevOwner = st.tiles[ftTile].owner;
  st.tiles[ftTile].owner = enemyId;
  const ft = G.frontTiles(st, civ.id);
  ok(ft[army.tile] === 1, '0.6.1: front line marks friendly tiles bordering enemy');
  em.tile = tn2;
  st.tiles[ftTile].owner = prevOwner;
  // 远距离补给不足
  let far = -1, farD = -1;
  for (let i = 0; i < st.tiles.length; i++) {
    if (!C.TERRAIN[st.tiles[i].terrain].pass) continue;
    let dmin = 99;
    for (const cid of civ.cities) { const c = G.getCity(st, cid); const d = M.tileDist(st, i, c.tile); if (d < dmin) dmin = d; }
    if (dmin > farD) { farD = dmin; far = i; }
  }
  army.tile = far; st.tiles[far].owner = null;
  ok(G.armySupplyInfo(st, army).level < 1, '0.6.1: far from cities supply is not full');
  const org0 = army.org, mor0 = army.morale;
  G.processArmyWarState(st, civ);
  ok(army.org < org0 && army.morale < mor0, '0.6.1: out-of-supply army loses org/morale each year');
  army.tile = G.getCity(st, civ.cities[0]).tile; army.org = 40; army.morale = 40;
  G.processArmyWarState(st, civ);
  ok(army.org > 40 && army.morale > 40, '0.6.1: resting in own city recovers org/morale');
  army.org = 100; army.morale = 100;
  G._internal.armyBattleShock(st, army, false);
  ok(army.org < 100 && army.morale < 100, '0.6.1: defeat reduces org/morale');
}

// 34 0.6.3 地图/天气/迷雾/省数据
{
  const st = fresh('mech-063');
  ok(st.cols === 66 && st.rows === 43, '0.6.3: default map size is 66x43');
  const big = G.newGame('mech-063-big', { size: 'large' });
  ok(big.cols === 99 && big.rows === 65, '0.7.8: large map size 99x65 is available (replaces grand 80x56)');
  ok(!!C.TERRAIN.lake && C.TERRAIN.lake.water && !C.TERRAIN.lake.pass, '0.6.3: lake is a water terrain (freshwater, impassable on land)');
  let lakeIdx = -1, lakeNb = -1;
  for (let i = 0; i < st.tiles.length && lakeIdx < 0; i++) if (st.tiles[i].terrain === 'lake') { const nb = LC.Map.neighborsOfTile(st, i).find(n => C.TERRAIN[st.tiles[n].terrain].pass && !st.tiles[n].feature); if (nb !== undefined) { lakeIdx = i; lakeNb = nb; } }
  ok(lakeIdx >= 0, '0.6.3: generated map contains at least one lake');
  if (lakeIdx >= 0 && lakeNb >= 0) {
    ok(!isFinite(G.stepMoveCost(st, lakeNb, lakeIdx, st.playerCiv)), '0.6.3: land units cannot enter lake');
    ok(G.stepMoveCost(st, lakeNb, lakeIdx, st.playerCiv, true) === 1, '0.6.3: fleet can sail into lake (inland boat)');
  }
  let multi = null;
  for (let k = 0; k < 6 && !multi; k++) {
    const m = G.newGame('mech-063-multi-' + k, { size: 'standard', world: 'multi' });
    const seen = {}, sizes = [];
    for (let i = 0; i < m.tiles.length; i++) { if (seen[i] || !C.TERRAIN[m.tiles[i].terrain].pass) continue; let n = 0; const s = [i]; seen[i] = 1; while (s.length) { const c2 = s.pop(); n++; LC.Map.neighborsOfTile(m, c2).forEach(nb => { if (!seen[nb] && C.TERRAIN[m.tiles[nb].terrain].pass) { seen[nb] = 1; s.push(nb); } }); } sizes.push(n); }
    sizes.sort((a, b) => b - a);
    if (sizes.length >= 2 && sizes[1] >= 60) multi = { sizes };
  }
  ok(!!multi, '0.6.3: multi-continent start option produces two sizable landmasses');
  const civ = st.civs[st.playerCiv];
  ok(!!civ.seen && !!civ.visible && Object.keys(civ.seen).length > 0 && Object.keys(civ.seen).length < st.tiles.length, '0.6.3: fog starts with a partially explored area');
  let unseen = -1, seenNotVis = -1;
  for (let i = 0; i < st.tiles.length; i++) { if (!civ.seen[i] && unseen < 0) unseen = i; if (civ.seen[i] && !civ.visible[i] && seenNotVis < 0) seenNotVis = i; }
  ok(unseen >= 0 && !G.hasSeen(st, civ.id, unseen), '0.6.3: unexplored tiles are not seen');
  const far = st.tiles.find(t => C.TERRAIN[t.terrain].pass && !G.hasSeen(st, civ.id, t.i) && !st.armies.some(a => a.tile === t.i));
  if (far) {
    const ar = G._internal.newArmy(st, civ.id, far.i); ar.divisions.push({ tpl: civ.templates[0], strength: 100 }); G.updateFog(st);
    ok(G.canSee(st, civ.id, far.i), '0.6.3: armies reveal fog around them');
    G._internal.removeArmy(st, ar); G.updateFog(st);
    ok(G.hasSeen(st, civ.id, far.i) && !G.canSee(st, civ.id, far.i), '0.6.3: explored-but-not-visible tiles remain as light-fog memory');
  }
  ok(Array.isArray(st.zoneWeather) && st.zoneWeather.length === 3, '0.6.3: three latitude weather zones exist');
  const cap = G.getCity(st, civ.capitalCityId);
  const zone = G.tileZone(st, st.tiles[cap.tile]);
  const oldW = st.zoneWeather.slice();
  st.zoneWeather[zone] = 'clear'; const yC = G.cityYields(st, civ, cap).foodGross;
  st.zoneWeather[zone] = 'rain'; const yR = G.cityYields(st, civ, cap).foodGross;
  ok(Math.abs(yR - yC * 1.08) < 1e-6, '0.6.3: city yields follow its zone weather');
  st.zoneWeather = oldW;
  ok(Array.isArray(st.provinces) && st.provinces.length >= 5 && st.provinces.every(p => p.capitalCityId && Array.isArray(p.cityIds)), '0.6.3: province data structure reserved');
  ok(!!G.provinceIdOfTile(st, cap.tile), '0.6.3: province id resolves for a city tile');
}

// 35 存档迁移：旧档缺字段在读档入口统一补齐
{
  const st = fresh('mech-migrate');
  ['provinces', 'provinceSeq', 'zoneWeather', 'zoneNextWeather', 'climateKind', 'climateLeft', 'strategic', 'mainTiles', 'economicRule'].forEach(k => delete st[k]);
  st.civs.forEach(c => {
    ['policyOwned', 'policies', 'openingTraits', 'openingTraitRoll', 'cultureEarned', 'cultureVictoryHold'].forEach(k => delete c[k]);
    ['greatPeople', 'greatMilestones', 'battleWins'].forEach(k => delete c[k]);
    ['religion', 'faith', 'favorUntil'].forEach(k => delete c[k]);
    ['strategic', 'grainRatio', 'stockShort', 'outputSales', 'seen', 'visible'].forEach(k => delete c[k]);
    ['tradeAgreements', 'tradeTariffs', 'tradeEmbargo', 'tradeDump', 'tradeMonopoly', 'tradeVictoryHold'].forEach(k => delete c[k]);
  });
  st.armies.forEach(a => { delete a.org; delete a.morale; });
  const m = G.migrateState(st);
  ok(m === st, 'migrateState returns the same state object');
  ok(Array.isArray(st.provinces) && st.provinces.length >= 5 && st.civs.every(c => m.cities.some(x => x.id === c.capitalCityId && x.provinceId)), 'migrateState rebuilds provinces for old saves');
  ok(Array.isArray(st.zoneWeather) && st.zoneWeather.length === 3 && Array.isArray(st.zoneNextWeather), 'migrateState fills weather zones');
  ok(!!st.economicRule && typeof st.economicRule.sharePct === 'number', 'migrateState fills economicRule');
  ok(Array.isArray(st.strategic) && st.tiles.every((t, i) => !t.feature || st.strategic.indexOf(i) >= 0), 'migrateState rebuilds the strategic point list');
  const c = st.civs[st.playerCiv];
  ok(Array.isArray(c.policyOwned) && Array.isArray(c.greatPeople) && typeof c.faith === 'number', 'migrateState fills culture/great/religion fields');
  ok(!!c.strategic && typeof c.grainRatio === 'number' && !!c.stockShort && !!c.outputSales, 'migrateState fills strategic resource fields');
  ok(!!c.tradeAgreements && !!c.tradeTariffs && !!c.tradeEmbargo, 'migrateState fills trade fields');
  ok(st.armies.every(a => typeof a.org === 'number' && typeof a.morale === 'number'), 'migrateState fills org/morale for armies');
  ok(Object.keys(c.seen).length > 0 && Object.keys(c.visible).length > 0, 'migrateState recomputes fog');
  const r = G.endTurn(st); drainEvents(st);
  ok(r.ok, 'migrated old save can advance a turn');
}

// 36 0.6.3-fix 五时代 / 危机 / 时代评定（君主特质 + 国家精神）
{
  const st = fresh('mech-era-063'); const civ = st.civs[st.playerCiv];
  ok(C.MAX_TURNS === 200 && C.ERA_STAGES.length === 5 && C.ERA_STAGES.map(e => e.name).join('/') === '开篇/启蒙/发展/争霸/终章', '200-year timeline with five 40-year eras');
  ok(C.ERA_MONARCH_TRAITS.length >= 20 && C.ERA_SPIRITS.length >= 20, 'monarch trait and national spirit pools are broad (>=20 each)');
  while (st.pendingEvent) G.resolveEventChoice(st, civ, 0);
  st.turn = 20; st.year = 20;
  let r = G.endTurn(st);
  while (st.pendingEvent) G.resolveEventChoice(st, civ, 0);
  ok(r.ok && !!st.crisisDone.crisis_kp_1, 'mid-era crisis fires at the end of year 20');
  st.turn = 40; st.year = 40;
  r = G.endTurn(st);
  while (st.pendingEvent) G.resolveEventChoice(st, civ, 0);
  ok(r.ok && !!st.crisisDone.crisis_kp_2, 'era-end crisis fires at the end of year 40');
  const pend = G.eraChoiceInfo(st);
  ok(!!pend && pend.options.traits.length === 3 && pend.options.spirits.length === 3, 'era end creates a 3+3 trait/spirit choice');
  ok(pend.options.traits.every(id => !!C.TRAITS[id]) && pend.options.spirits.every(id => !!C.ERA_SPIRIT_BY_ID[id]), 'era choice options resolve in their separate pools');
  const tr = pend.options.traits[0], sp = pend.options.spirits[0];
  const res = G.resolveEraChoice(st, tr, sp);
  ok(res.ok && st.civs[st.playerCiv].spirits.indexOf(sp) >= 0 && G.getRuler(st, civ).traits.indexOf(tr) >= 0, 'era choice applies monarch trait and national spirit');
  ok(G.eraChoiceInfo(st) === null && !!st.eraChoices[0], 'era choice is recorded and cleared');
  ok(G.resolveEraChoice(st, tr, sp).ok === false, 'era choice cannot be resolved twice');
  // 国策消解/反转负面国家精神
  const stF = fresh('mech-era-focus'); const civF = stF.civs[stF.playerCiv];
  civF.spirits = ['sp_famine_memory'];
  G._internal.completeFocus(stF, civF, C.FOCUS_BY_ID.g2);
  ok(civF.spirits.indexOf('sp_famine_memory') < 0 && civF.spirits.indexOf('sp_agrarian') >= 0, 'a counter focus removes the negative spirit and flips it to a positive one');
}

// 37 0.7.1 省制
{
  const st = fresh('mech-prov071'); const civ = st.civs[st.playerCiv];
  const provs = G.provinceListOfCiv(st, civ.id);
  ok(provs.length >= 1 && provs.every(p => typeof p.development === 'number' && typeof p.corruption === 'number' && p.taxRate === 1), '0.7.1: provinces have playable fields');
  const prov = provs[0]; const cap = G.getCity(st, prov.capitalCityId);
  const c0 = G.getCourtiers(st, civ).filter(c => c.age >= 16 && !c.office && !c.armyId && !c.governs && !c.task)[0];
  const rg = G.setProvinceGovernor(st, civ.id, prov.id, c0.id);
  ok(rg.ok && G.provinceGovernor(st, prov) && G.provinceGovernor(st, prov).id === c0.id, '0.7.1: province governor can be appointed');
  const y0 = G.cityYields(st, civ, cap).gold;
  prov.development = 60; const y1 = G.cityYields(st, civ, cap).gold;
  ok(y1 > y0, '0.7.1: province development raises city gold output');
  prov.corruption = 80; const y2 = G.cityYields(st, civ, cap).gold;
  ok(y2 < y1, '0.7.1: province corruption lowers city gold output');
  prov.corruption = 0; prov.unrest = 80; const y3 = G.cityYields(st, civ, cap).gold;
  ok(y3 < y1, '0.7.1: province unrest lowers city gold output');
  prov.unrest = 0; prov.taxRate = 1.2; const y4 = G.cityYields(st, civ, cap).gold;
  ok(y4 > y1, '0.7.1: province tax rate raises city gold output');
  ok(G.setProvinceGrain(st, civ.id, prov.id, 0.5).ok && G.cityYields(st, civ, cap).grainRatio === 0.5, '0.7.1: province grain ratio overrides national ratio');
  ok(G.setProvinceGrain(st, civ.id, prov.id, null).ok && G.cityYields(st, civ, cap).grainRatio === (Number(civ.grainRatio) || 0), '0.7.1: clearing province grain ratio falls back to national');
  prov.corruption = 60; const g0 = civ.gold; G.cleanProvinceCorruption(st, civ.id, prov.id);
  ok(prov.corruption === 35 && civ.gold === g0 - 25, '0.7.1: anti-corruption lowers corruption for 25 gold');
  // 建第二城 → 第二省 → 并省/拆省
  let site = -1;
  for (let i = 0; i < st.tiles.length && site < 0; i++) if (G.canFoundCity(st, civ.id, i)) site = i;
  const settler = G._internal.newArmy(st, civ.id, site, { settler: true });
  ok(G.foundCity(st, civ, settler).ok, '0.7.1: found a second city for province tests');
  const provs2 = G.provinceListOfCiv(st, civ.id);
  const p2 = provs2.find(p => p.id !== prov.id);
  ok(!!p2 && p2.cityIds.length >= 1, '0.7.1: new city forms its own province');
  const newCapId = p2.capitalCityId;
  const rm = G.mergeProvinces(st, civ.id, p2.id, prov.id);
  ok(rm.ok && !G.getProvince(st, p2.id) && G.getCity(st, newCapId).provinceId === prov.id, '0.7.1: mergeProvinces merges a province into another');
  const rsp = G.splitProvince(st, civ.id, prov.id, newCapId);
  ok(rsp.ok && G.getCity(st, newCapId).provinceId !== prov.id && G.provinceListOfCiv(st, civ.id).length === 2, '0.7.1: splitProvince creates a new province');
  civ.gold = 500; civ.manpower = 300;
  const tplId = civ.templates.find(id => st.templates[id] && G.templateAvailable(st, civ, st.templates[id]) && G.deriveTemplate(st.templates[id].comp).gold + G.deriveTemplate(st.templates[id].comp).prod * 2 < 200);
  const rq = tplId ? G.queueProvinceDivision(st, civ.id, prov.id, tplId) : { ok: false };
  ok(rq.ok === true, '0.7.1: province-wide recruitment queues a division in the province');
  const d0 = prov.development; G.processProvinces(st);
  ok(prov.development > d0, '0.7.1: processProvinces grows development');
  prov.unrest = 100; const beforeRebel = st.armies.filter(a => a.owner === -1).length;
  G.processProvinces(st);
  ok(st.armies.filter(a => a.owner === -1).length > beforeRebel && prov.unrest < 100, '0.7.1: full unrest spawns a rebel army and resets unrest');
}

// 38 0.7.2 外交等级/同盟/共同防御/世界大战/AI 固定补偿
{
  const st = fresh('mech-diplo072'); const p = st.civs[st.playerCiv];
  const a = st.civs.find(c => c.id !== p.id), b = st.civs.find(c => c.id !== p.id && c.id !== a.id);
  ok(G.relationTier(60).name === '亲密' && G.relationTier(-50).name === '敌对', '0.7.2: relationship tiers map values to labels');
  p.rel[a.id] = 100; a.rel[p.id] = 100;
  for (let i = 0; i < 30 && !G.areAllies(st, p.id, a.id); i++) G.formAlliance(st, p.id, a.id);
  ok(G.areAllies(st, p.id, a.id), '0.7.2: alliance can be formed between friendly civs');
  ok(G.declareWar(st, p.id, a.id).ok === false, '0.7.2: cannot declare war on an ally without breaking the alliance');
  G.declareWar(st, b.id, p.id);
  ok(G.isWar(st, b.id, p.id) && G.isWar(st, a.id, b.id), '0.7.2: ally joins the war under common-defense obligation');
  ok(G.breakAlliance(st, p.id, a.id).ok && !G.areAllies(st, p.id, a.id), '0.7.2: alliance can be broken');
  // 世界大战：100 年后 + 五国同一场连通多方大战
  const sw = fresh('mech-ww072');
  const mk = () => [[0, 1], [1, 2], [2, 3], [3, 4]].forEach(pr => {
    if (sw.civs[pr[0]].wars.indexOf(pr[1]) < 0) sw.civs[pr[0]].wars.push(pr[1]);
    if (sw.civs[pr[1]].wars.indexOf(pr[0]) < 0) sw.civs[pr[1]].wars.push(pr[0]);
  });
  mk();
  ok(G.checkWorldWar(sw) === false, '0.7.2: world war does not trigger before year 101');
  sw.year = 101; sw.turn = 101;
  ok(G.checkWorldWar(sw) === true && sw.worldWar && sw.worldWar.active, '0.7.2: world war triggers after year 100 when all five civs are in one connected war');
  // 不连通（两场局部战争）不触发
  const sw2 = fresh('mech-ww072b'); sw2.year = 101; sw2.turn = 101;
  [[0, 1], [2, 3]].forEach(pr => { sw2.civs[pr[0]].wars.push(pr[1]); sw2.civs[pr[1]].wars.push(pr[0]); });
  ok(G.checkWorldWar(sw2) === false, '0.7.2: disconnected separate wars do not trigger world war');
  sw.civs.forEach(c => { c.wars = []; });
  const wwOut = G.processWorldWar(sw);
  ok(!!wwOut && sw.worldWar.active === false && sw.worldWar.winners.length === 1, '0.7.2: world war ends when fighting stops and records a winner');
  const win = G.getCiv(sw, sw.worldWar.winners[0]);
  ok(win.spirits.indexOf('sp_ww_winner') >= 0, '0.7.2: winner receives the fixed negative spirit 世界大战的胜利者');
  const loser = sw.civs.find(c => c.alive && c.id !== win.id);
  ok(!!loser && loser.spirits.indexOf('sp_ww_loser') >= 0, '0.7.2: losers receive 世界大战的战败者');
  // 随机评定池不含固定词条
  const fixedTraitIds = C.ERA_MONARCH_TRAITS.filter(t => t.fixed).map(t => t.id);
  const fixedSpiritIds = C.ERA_SPIRITS.filter(s => s.fixed).map(s => s.id);
  ok(fixedTraitIds.every(id => C.TRAITS[id]) && fixedSpiritIds.every(id => C.ERA_SPIRIT_BY_ID[id]), '0.7.2: fixed world-war entries resolve in trait/spirit tables');
  // AI 固定策略与基础数值补偿
  const aiCiv = st.civs.find(c => c.id !== st.playerCiv);
  const mAI = G.getMods(st, aiCiv);
  const keep = st.playerCiv; st.playerCiv = aiCiv.id;
  const mAsPlayer = G.getMods(st, aiCiv);
  st.playerCiv = keep;
  const expGain = (C.AI_BASE_MODS.goldPct || 0) + ((C.AI_FIXED_SPIRITS[aiCiv.id % C.AI_FIXED_SPIRITS.length].mods || {}).goldPct || 0);
  ok(Math.abs((mAI.goldPct - mAsPlayer.goldPct) - expGain) < 1e-9 && C.AI_FIXED_SPIRITS.length === 5, '0.7.2: AI receives fixed doctrine spirit and base numeric bonus');
}

// 39 0.7.3 后期科技/国策/奢侈品/文化传播/商贸增强
{
  ok(C.TECHS.filter(t => t.era === 5).length >= 8, '0.7.3: late-era (era 5) techs are added');
  ok(C.TECH_BY_ID.papermoney && C.TECH_BY_ID.papermoney.cost > C.TECH_BY_ID.printing.cost, '0.7.3: era-5 techs cost more than era-4 ones');
  const st = fresh('mech-073-tech'); const civ = st.civs[st.playerCiv];
  civ.techs = Object.keys(C.TECH_BY_ID).filter(function (id) { return C.TECH_BY_ID[id].era <= 4; });
  ok(G.techAvailable(civ, C.TECH_BY_ID.papermoney), '0.7.3: era-5 tech becomes available after its prerequisites');
  civ.research = 'papermoney'; civ.techProgress.papermoney = C.TECH_BY_ID.papermoney.cost - 1; civ.sciPool = 999;
  G.allocateResearch(st, civ);
  ok(civ.techs.indexOf('papermoney') >= 0, '0.7.3: era-5 tech can be completed');
  ok(C.FOCUS_BY_ID.g8 && C.FOCUS_BY_ID.g8.tier === 8 && C.FOCUS_BY_ID.r3 && C.FOCUS_BY_ID.d3 && C.FOCUS_BY_ID.t3, '0.7.3: tier-8 focus nodes and side-branch tier-3 nodes exist');
  ok(C.FOCUS_BY_ID.g8.cost === 12, '0.7.3: tier-8 focus costs 12 years');
  ok(C.RESOURCES.silk && C.RESOURCES.tea && C.RESOURCES.wine && C.RESOURCE_ORDER.length === 7, '0.7.3: three luxury resources added');
  const stL = fresh('mech-073-lux'); const cL = stL.civs[stL.playerCiv];
  const prL = G.strategicProduction(stL, cL);
  ok(prL.out.silk > 0 && prL.out.tea > 0 && prL.out.wine > 0, '0.7.3: cities produce luxury goods each year');
  cL.strategic.silk = 10; const gold0 = cL.gold;
  const sellL = G.sellStrategic(stL, cL.id, 'silk', 5);
  ok(sellL.ok && cL.gold > gold0 && cL.strategic.silk === 5, '0.7.3: luxury goods can be sold for gold');
  const smL = G.strategicSummary(stL, cL);
  ok(smL.rows.silk && typeof smL.rows.silk.net === 'number' && !isNaN(smL.rows.silk.net), '0.7.3: luxury rows appear in the strategic summary');
  // 商贸加强
  const stT = fresh('mech-073-trade'); const pT = stT.civs[stT.playerCiv]; const oT = stT.civs.find(c => c.id !== pT.id);
  pT.rel[oT.id] = 100; oT.rel[pT.id] = 100; pT.gold = 500;
  const prT = G.proposeTrade(stT, pT.id, oT.id);
  const tiT = G.tradeInfo(stT, pT, oT);
  ok(prT.ok && tiT.active && Math.abs(tiT.goldA - (tiT.volume * 0.24 + (tiT.exportsA - tiT.exportsB) * 0.18 + tiT.exportsB * tiT.tariffA * 0.005)) < 1e-6, '0.7.3: trade gold coefficient is strengthened to 0.24');
  // 文化传播与胜利
  const stC = fresh('mech-073-culture'); const pC = stC.civs[stC.playerCiv]; stC.year = 120; stC.turn = 120;
  pC.culture = 800; pC.cultureEarned = 800; pC.prestige = 250;
  stC.civs.forEach(o => { if (o.id !== pC.id) { o.culture = 0; o.cultureEarned = 0; o.prestige = 0; } });
  const sp1 = G.cultureSummary(stC, pC);
  ok(sp1.cultureCities === stC.cities.length && sp1.acceptPct >= 60, '0.7.3: dominant culture converts cities (acceptance >= 60%)');
  ok(stC.cities.every(c => c.cultureAccept !== undefined), '0.7.3: cities record an accepted culture');
  ok(!G.cultureConditionsMet(stC, pC), '0.7.3: culture conditions still need the wonder requirement before winning');
  const wc2 = G.getCity(stC, pC.cities[0]); wc2.wonders = C.WONDERS.slice(0, 4).map(w => w.id);
  for (let i = 0; i < 5; i++) G.updateCultureState(stC);
  ok(G.cultureConditionsMet(stC, pC) && pC.cultureVictoryHold >= 5, '0.7.3: culture victory reaches city acceptance, wonders and hold');
  const nvC = G.checkVictory(stC, false);
  ok(nvC.indexOf('culture') >= 0 && stC.victories.culture, '0.7.3: culture victory triggers on city acceptance');
  wc2.wonders = []; G.updateCultureState(stC);
  ok(pC.cultureVictoryHold === 0, '0.7.3: losing wonders resets culture hold');
  // 文化传播渠道：强弱悬殊 + 通商让弱国城市改认强国文化
  const stC2 = fresh('mech-073-channel'); const strong = stC2.civs[stC2.playerCiv]; stC2.year = 120; stC2.turn = 120;
  const weak = stC2.civs.find(c => c.id !== strong.id);
  stC2.civs.forEach(o => { if (o.id !== strong.id) { o.culture = 0; o.cultureEarned = 0; o.prestige = 0; } });
  strong.culture = 500; strong.cultureEarned = 500; strong.prestige = 150;
  // 去掉渠道时应高于别国主城？先记录有渠道时的认可率对比
  strong.tradeAgreements[weak.id] = true; weak.tradeAgreements[strong.id] = true;
  const sp2 = G.cultureSummary(stC2, strong);
  ok(sp2.acceptPct >= 60, '0.7.3: trade culture channel helps spread accepted culture');
}

// 40 0.7.3-fix 胜利结算修复（多胜利同回合入队 / 经济文化第 81 年门槛）
{
  const st = fresh('mech-victory-queue'); const p = st.civs[st.playerCiv];
  st.civs.forEach(o => { if (o.id !== p.id) o.alive = false; });
  if (!st.originalCapitals || !st.originalCapitals.length) st.originalCapitals = st.civs.map(c => { const cc = G.getCity(st, c.capitalCityId); return { cityId: c.capitalCityId, civId: c.id, name: cc ? cc.name : '' }; }).filter(o => o.cityId !== null && o.cityId !== undefined);
  (st.originalCapitals || []).forEach(o => { const cc = G.getCity(st, o.cityId); if (cc) cc.owner = p.id; });
  const nv = G.checkVictory(st, false);
  ok(nv.indexOf('unification') >= 0 && nv.indexOf('domination') >= 0, '0.7.3-fix: simultaneous unification + domination are both recorded');
  const qtypes = st.victoryQueue.map(v => v.type);
  ok(qtypes.filter(t => t === 'unification').length === 1 && qtypes.filter(t => t === 'domination').length === 1 && qtypes.indexOf('unification') < qtypes.indexOf('domination'), '0.7.3-fix: every newly achieved victory is queued (in VICTORY_ORDER)');
  ok(C.ECONOMIC_VICTORY.minYear === 81 && C.CULTURE_VICTORY.minYear === 81, '0.7.3-fix: economic/culture victories are gated to year 81+');
  // 文化：第 80 年不结算，保持条件到第 81 年才累计
  const stG = fresh('mech-victory-gate'); const pG = stG.civs[stG.playerCiv];
  pG.culture = 800; pG.cultureEarned = 800; pG.prestige = 250;
  stG.civs.forEach(o => { if (o.id !== pG.id) { o.culture = 0; o.cultureEarned = 0; o.prestige = 0; } });
  G.getCity(stG, pG.cities[0]).wonders = C.WONDERS.slice(0, 4).map(w => w.id);
  stG.year = 80; stG.turn = 80;
  for (let i = 0; i < 5; i++) G.updateCultureState(stG);
  ok(pG.cultureVictoryHold === 0 && G.checkVictory(stG, false).indexOf('culture') < 0, '0.7.3-fix: culture victory does not settle before year 81');
  stG.year = 81; stG.turn = 81;
  for (let i = 0; i < 5; i++) G.updateCultureState(stG);
  ok(pG.cultureVictoryHold >= 5 && G.checkVictory(stG, false).indexOf('culture') >= 0, '0.7.3-fix: culture victory settles from year 81 when conditions are kept');
  // 经济：份额/顺差/商路满足但第 80 年不结算
  const stE = fresh('mech-victory-gate-econ'); const pE = stE.civs[stE.playerCiv];
  pE.cities.forEach(cid => { const c = G.getCity(stE, cid); c.pop = 20; c.buildings.push('port'); });
  while (pE.techs.length < 30) pE.techs.push('probe-tech-' + pE.techs.length);
  pE.gold = 2000;
  stE.civs.forEach(x => { if (x.id === pE.id) return; pE.tradeAgreements[x.id] = true; x.tradeAgreements[pE.id] = true; pE.rel[x.id] = 30; x.rel[pE.id] = 30; });
  G.setEconomicRule(stE, { sharePct: 50, holdYears: 5, minSurplus: 0 });
  stE.year = 80; stE.turn = 80;
  for (let i = 0; i < 5; i++) G.updateTradeState(stE);
  ok(pE.tradeVictoryHold === 0 && G.checkVictory(stE, false).indexOf('economic') < 0, '0.7.3-fix: economic victory does not settle before year 81');
  stE.year = 81; stE.turn = 81;
  for (let i = 0; i < 5; i++) G.updateTradeState(stE);
  ok(pE.tradeVictoryHold >= 5 && G.checkVictory(stE, false).indexOf('economic') >= 0, '0.7.3-fix: economic victory settles from year 81 when conditions are kept');
}

// 41 0.7.5 AI 强化（时代成长修正 / AI 时代评定 / AI 威望漂移）
{
  ok(C.AI_ERA_SCALE && C.AI_ERA_SCALE.sciPct > 0 && C.AI_BASE_MODS.sciPct >= 0.10 && C.AI_BASE_MODS.goldPct >= 0.10, '0.7.5/0.7.31b: AI base mods (+10% gold/prod/sci) and per-era scaling mods exist');
  const st = fresh('mech-075-ai'); const p = st.civs[st.playerCiv]; const a = st.civs.find(c => c.id !== p.id);
  st.year = 201; st.turn = 201;
  const ma = G.getMods(st, a);
  const keep = st.playerCiv; st.playerCiv = a.id; const mAsPlayer = G.getMods(st, a); st.playerCiv = keep;
  const exp = C.AI_BASE_MODS.sciPct + C.AI_ERA_SCALE.sciPct * 4;
  ok(Math.abs((ma.sciPct - mAsPlayer.sciPct) - exp) < 1e-6, '0.7.5: AI mods scale with era (4 eras => base + 4x era scale)');
  // AI 时代评定：岁末到第 41 年边界时，AI 国家获得特质/精神，玩家仍有评定弹窗
  const st2 = fresh('mech-075-era'); st2.year = 40; st2.turn = 40;
  const ai0 = st2.civs.find(c => c.id !== st2.playerCiv);
  const r0 = G.getRuler(st2, ai0);
  const nT = (r0.traits || []).length, nS = (ai0.spirits || []).length;
  const res2 = G.endTurn(st2);
  ok(res2 && res2.ok !== false, '0.7.5: endTurn runs into the era boundary');
  const ai1 = st2.civs.find(c => c.id !== st2.playerCiv);
  const r1 = G.getRuler(st2, ai1);
  ok((r1.traits || []).length > nT && (ai1.spirits || []).length > nS, '0.7.5: AI civs gain era traits and spirits at era boundaries');
  ok(!!st2.pendingEraChoice, '0.7.5: player still gets the era choice dialog');
  // AI 威望漂移（补玩家独有的事件收益）
  const st3 = fresh('mech-075-prestige'); st3.year = 150; st3.turn = 150;
  const a3 = st3.civs.find(c => c.id !== st3.playerCiv);
  const pr0 = a3.prestige;
  G.endTurn(st3);
  ok(a3.prestige > pr0, '0.7.5: AI prestige grows through the event-equivalent drift');
}

// 42 0.7.16 奇观选址占格（合法地形/城中心/改良/奇观/领地/队列占格/唯一格/旧档迁移）
{
  const st = fresh('mech-0716-site-1'); const civ = st.civs[st.playerCiv]; const city = G.getCity(st, civ.capitalCityId);
  const w = C.WONDER_BY_ID.pyramid;
  const site = makeWonderSite(st, civ, city, 'pyramid');
  const t = st.tiles[site];
  ok(G.wonderSiteOk(st, civ, city, w, site).ok && G.wonderSites(st, civ, city, w).indexOf(site) >= 0 && G.pickWonderSite(st, civ, city, w) >= 0,
    'wonder site: legal land tile accepted and listed by wonderSites/pickWonderSite');
  const terr0 = t.terrain;
  t.terrain = 'plains';
  let r = G.wonderSiteOk(st, civ, city, w, site);
  ok(!r.ok && /选址须为/.test(r.msg || ''), 'wonder site: wrong terrain rejected');
  t.terrain = terr0;
  r = G.wonderSiteOk(st, civ, city, w, city.tile);
  ok(!r.ok && /城邑中心/.test(r.msg || ''), 'wonder site: city center rejected');
  t.improvement = 'farm';
  r = G.wonderSiteOk(st, civ, city, w, site);
  ok(!r.ok && /已有改良/.test(r.msg || ''), 'wonder site: tile with an improvement rejected');
  t.improvement = null;
  t.wonder = 'great_wall';
  r = G.wonderSiteOk(st, civ, city, w, site);
  ok(!r.ok && /已有奇观/.test(r.msg || ''), 'wonder site: tile with an existing wonder rejected');
  t.wonder = null;
  const outside = st.tiles.findIndex((tt, i) => tt && i !== city.tile && !G.cityCenterAt(st, i) && city.tiles.indexOf(i) < 0 && !C.TERRAIN[tt.terrain].water);
  ok(outside >= 0, 'found a land tile outside the city territory');
  const ot = st.tiles[outside], saved = { terrain: ot.terrain, owner: ot.owner, cityId: ot.cityId, feature: ot.feature, improvement: ot.improvement, wonder: ot.wonder };
  ot.terrain = 'desert'; ot.owner = civ.id; ot.feature = null; ot.improvement = null; ot.wonder = null;
  r = G.wonderSiteOk(st, civ, city, w, outside);
  ok(!r.ok && /领地/.test(r.msg || ''), 'wonder site: right terrain outside city territory rejected');
  Object.assign(ot, saved);
}
{
  const st = fresh('mech-0716-site-2'); const civ = st.civs[st.playerCiv]; const city = G.getCity(st, civ.capitalCityId);
  civ.gold = 500; civ.techs.push('masonry');
  const site = makeWonderSite(st, civ, city, 'pyramid');
  const q = G.queueWonder(st, civ, city.id, 'pyramid', site);
  const item = city.queue.find(x => x.kind === 'wonder' && x.id === 'pyramid');
  ok(q.ok && !!item && item.tile === site, 'queueWonder records the chosen tile on the queue item');
  const reserved = G.wonderSiteOk(st, civ, city, 'pyramid', site);
  ok(!reserved.ok && /占用/.test(reserved.msg || ''), 'a queued wonder tile is reserved for wonder construction');
  city.prodStock = 9999; G._internal.processEconomy(st, civ);
  ok(st.tiles[site].wonder === 'pyramid' && (city.wonders || []).indexOf('pyramid') >= 0,
    'completed wonder occupies tiles[tile].wonder and remains in city.wonders');
  // 省略 tile 参数时自动选址
  const st2 = fresh('mech-0716-site-auto'); const civ2 = st2.civs[st2.playerCiv], city2 = G.getCity(st2, civ2.capitalCityId);
  civ2.gold = 500; civ2.techs.push('masonry');
  makeWonderSite(st2, civ2, city2, 'pyramid');
  const sites2 = G.wonderSites(st2, civ2, city2, C.WONDER_BY_ID.pyramid);
  const q2 = G.queueWonder(st2, civ2, city2.id, 'pyramid');
  const item2 = city2.queue.find(x => x.kind === 'wonder' && x.id === 'pyramid');
  ok(q2.ok && !!item2 && sites2.indexOf(item2.tile) >= 0, 'queueWonder without a tile auto-picks a legal site and records it');
}
{
  const st = fresh('mech-0716-site-3'); const civ = st.civs[st.playerCiv]; const city = G.getCity(st, civ.capitalCityId);
  civ.gold = 500; civ.techs.push('masonry', 'writing', 'bronze');
  const wl = C.WONDER_BY_ID.library, wg = C.WONDER_BY_ID.great_wall;
  const site = makeWonderSite(st, civ, city, 'library');
  st.tiles[site].terrain = 'hills';
  ok(G.wonderSiteOk(st, civ, city, wl, site).ok && G.wonderSiteOk(st, civ, city, wg, site).ok, 'prepared hills tile is a legal site for two different wonders');
  const q1 = G.queueWonder(st, civ, city.id, 'library', site);
  ok(q1.ok, 'first wonder queues on the shared hills tile');
  const other = makeWonderSite(st, civ, city, 'great_wall');
  ok(other !== site && G.wonderSiteOk(st, civ, city, wg, other).ok, 'a distinct legal hills site exists for the second wonder');
  const same = G.wonderSiteOk(st, civ, city, wg, site);
  ok(!same.ok && /占用/.test(same.msg || ''), 'wonderSiteOk rejects a tile reserved by another wonder');
  const q2 = G.queueWonder(st, civ, city.id, 'great_wall', site);
  ok(!q2.ok && /占用/.test(q2.msg || ''), 'queueWonder rejects a tile reserved by another wonder');
  const eng = G._internal.newArmy(st, civ.id, site, { engineer: true }); civ.gold = 500;
  let er = G.buildRoad(st, civ, eng);
  ok(!er.ok && /预留/.test(er.msg || ''), 'engineer cannot build a road on a reserved wonder tile');
  city.prodStock = 9999; G._internal.processEconomy(st, civ);
  ok(st.tiles[site].wonder === 'library' && city.wonders.indexOf('library') >= 0, 'first wonder completes on its tile');
  const occ = G.wonderSiteOk(st, civ, city, wg, site);
  ok(!occ.ok && /已有奇观/.test(occ.msg || ''), 'wonderSiteOk rejects a tile already occupied by a wonder');
  const q3 = G.queueWonder(st, civ, city.id, 'great_wall', site);
  ok(!q3.ok && /已有奇观/.test(q3.msg || ''), 'queueWonder rejects a tile already occupied by a wonder');
  er = G.buildImprovement(st, civ, eng, 'farm');
  ok(!er.ok && /已有奇观/.test(er.msg || ''), 'engineer cannot improve a wonder tile');
  ok(city.wonders.indexOf('great_wall') < 0 && city.tiles.indexOf(site) >= 0, 'second wonder is not built on the same tile');
}
{
  const st = fresh('mech-0716-site-migrate'); const civ = st.civs[st.playerCiv]; const city = G.getCity(st, civ.capitalCityId);
  const w = C.WONDER_BY_ID.pyramid;
  makeWonderSite(st, civ, city, 'pyramid');
  st.tiles.forEach(t => { if (t) delete t.wonder; });
  city.wonders = ['pyramid'];
  const expected = G.pickWonderSite(st, civ, city, w);
  ok(expected >= 0 && city.tiles.indexOf(expected) >= 0, 'migration fixture has a legal target tile in the city territory');
  G.migrateState(st);
  ok(st.tiles[expected].wonder === 'pyramid' && city.tiles.indexOf(expected) >= 0,
    'old-save migration places the wonder on a legal tile inside city.tiles');
  ok(st.tiles.filter(t => t && t.wonder === 'pyramid').length === 1, 'migrated wonder is placed exactly once');
  G.migrateState(st);
  ok(st.tiles.filter(t => t && t.wonder === 'pyramid').length === 1, 'running migration again keeps the wonder on the same single tile');
}
// 43 0.7.16 建镇不可落在奇观已建成/已预约的格子
{
  const st = fresh('mech-0716-town-guard'); const civ = st.civs[st.playerCiv]; const city = G.getCity(st, civ.capitalCityId);
  civ.gold = 500; civ.techs.push('masonry');
  // 同城领地外环（距城中心 2 格）选一格：改造成荒漠后既是合法建镇点，也是合法金字塔选址
  let tile = -1;
  for (const i of city.tiles) {
    if (i === city.tile || M.tileDist(st, i, city.tile) !== 2) continue;
    const t = st.tiles[i];
    t.terrain = 'desert'; t.feature = null; t.improvement = null; t.wonder = null; t.owner = civ.id; t.cityId = city.id;
    if (G.canFoundCity(st, civ.id, i, { kind: 'town' }) && G.wonderSiteOk(st, civ, city, C.WONDER_BY_ID.pyramid, i).ok) { tile = i; break; }
  }
  ok(tile >= 0 && G.canFoundCity(st, civ.id, tile, { kind: 'town' }) === true,
    'town fixture: ring tile is town-legal before any wonder is queued or built');
  const q = G.queueWonder(st, civ, city.id, 'pyramid', tile);
  ok(q.ok && !st.tiles[tile].wonder && G.canFoundCity(st, civ.id, tile, { kind: 'town' }) === false,
    'canFoundCity(town) rejects a tile reserved by a queued wonder');
  city.prodStock = 9999; G._internal.processEconomy(st, civ);
  ok(st.tiles[tile].wonder === 'pyramid' && G.canFoundCity(st, civ.id, tile, { kind: 'town' }) === false,
    'canFoundCity(town) rejects a tile with a completed wonder');
  const army = G._internal.newArmy(st, civ.id, tile, { settler: true });
  const armyCount = st.armies.length, cityCount = civ.cities.length, tileCityId = st.tiles[tile].cityId;
  const fr = G.foundCity(st, civ, army, { kind: 'town' });
  ok(fr.ok === false && st.armies.indexOf(army) >= 0 && st.armies.length === armyCount && civ.cities.length === cityCount && st.tiles[tile].cityId === tileCityId,
    'foundCity on a wonder tile fails without consuming the settler or founding a town');
}

if (process.env.STRESS) {
  let fails = 0, totalCaptures = 0;
  for (let i = 1; i <= 30; i++) {
    try {
      const st = G.newGame('stress-' + i);
      let n = 0;
      for (let t = 0; t < 120 && !st.finished && st.civs[st.playerCiv].alive; t++) {
        const civ = st.civs[st.playerCiv];
        // 稍聪明一点的自动玩家：正常经营 + 防御性建军
        if (!civ.focus) { for (const b of C.FOCUS_BRANCHES) for (const nd of b.nodes) { if (G.focusState(st, civ, nd) === 'available') { G.startFocus(st, civ, nd.id); break; } } }
        if (!civ.research) { const tt = C.TECHS.find(x => G.techAvailable(civ, x)); if (tt) G.startResearch(st, civ, tt.id); }
        civ.cities.forEach(cid => {
          const city = G.getCity(st, cid); if (!city || city.queue.length) return;
          const missing = C.BUILDINGS.filter(b => city.buildings.indexOf(b.id) < 0 && (!b.req || civ.techs.includes(b.req)));
          if (citiesCount(st, civ) < 4 && city.pop >= 4 && civ.gold >= 30 && !st.armies.some(a => a.owner === civ.id && a.settler) && G.queueSettler(st, civ, cid).ok) return;
          if (missing.length) { if (G.queueBuilding(st, civ, cid, missing[0].id).ok) return; }
          const tpls = civ.templates.map(id => st.templates[id]).filter(t => G.templateAvailable(st, civ, t));
          if (tpls.length) G.queueDivision(st, civ, cid, tpls[0].id);
        });
        // 派拓荒队
        st.armies.filter(a => a.owner === civ.id && a.settler).forEach(a => {
          if (G.canFoundCity(st, civ.id, a.tile)) { G.foundCity(st, civ, a); return; }
          const reach = G.reachableTiles(st, civ.id, a); const ks = Object.keys(reach);
          if (ks.length) G.moveArmy(st, civ.id, a.id, Number(R.pick(st, ks)));
        });
        // 防守：军队向敌袭方向移动
        if (civ.wars.length) {
          st.armies.filter(a => a.owner === civ.id && !a.settler).forEach(a => {
            const reach = G.reachableTiles(st, civ.id, a); const ks = Object.keys(reach).filter(k => reach[k].attack);
            if (ks.length) G.moveArmy(st, civ.id, a.id, Number(R.pick(st, ks)));
          });
        }
        const res = G.endTurn(st); if (!res.ok) throw new Error(res.msg); drainEvents(st);
        n++;
      }
      totalCaptures += st.log.filter(l => l.x.includes('【陷城】')).length;
      const badText = st.log.some(l => /(^|[^a-z])(grassland|plains|forest|hills|mountain|desert|tundra|coast|ocean)([^a-z]|$)/.test(l.x));
      if (badText) throw new Error('English terrain id leaked into log text');
      if (!st.finished && st.civs[st.playerCiv].alive) console.log('stress', i, 'ended at turn', st.turn, '(player dead?', !st.civs[st.playerCiv].alive, ')');
    } catch (e) { fails++; console.error('STRESS FAIL seed', i, e.stack.split('\n').slice(0, 4).join(' | ')); }
  }
  ok(fails === 0, 'stress: 30 seeds x 120 turns without exceptions (captures=' + totalCaptures + ')');
}

// 0.7.20 生产队列：生产力按队列各项权重分配（默认均分、可微调、0=暂停、完成后份额同年转给剩余项）
{
  const st = fresh('mech-prod-alloc'); const civ = st.civs[st.playerCiv]; const city = G.getCity(st, civ.capitalCityId);
  city.queue.length = 0; city.prodStock = 0;
  city.queue.push({ kind: 'settler', name: 'A', cost: 100000, progress: 0, weight: 1 });
  city.queue.push({ kind: 'settler', name: 'B', cost: 100000, progress: 0, weight: 1 });
  G._internal.processEconomy(st, civ);
  let A = city.queue[0], B = city.queue[1];
  ok(A.progress > 0 && Math.abs(A.progress - B.progress) < 1e-6, 'production queue: default weights split equally');
  A.progress = 0; B.progress = 0; city.prodStock = 0; A.weight = 1; B.weight = 3;
  G._internal.processEconomy(st, civ);
  ok(A.progress > 0 && Math.abs(B.progress / A.progress - 3) < 1e-6, 'production queue: weights 1:3 split 1:3');
  ok(G.setQueueWeight(st, civ, city.id, 1, 99).ok && B.weight === 9, 'production queue: setQueueWeight clamps to 9');
  ok(G.equalizeQueueWeights(st, civ, city.id).ok && A.weight === 1 && B.weight === 1, 'production queue: equalize resets weights to 1');
  A.progress = 0; B.progress = 0; A.weight = 1; B.weight = 0; city.prodStock = 0;
  G._internal.processEconomy(st, civ);
  ok(A.progress > 0 && B.progress === 0, 'production queue: zero weight pauses one item');
  A.weight = 0; B.weight = 0; A.progress = 0; B.progress = 0; city.prodStock = 0;
  G._internal.processEconomy(st, civ);
  ok(A.progress === 0 && B.progress === 0 && city.prodStock > 0, 'production queue: all zero keeps production in city stock');
  // 一项完成后，没花完的份额同一年按剩余项权重继续分配
  city.queue.length = 0; city.prodStock = 100;
  city.queue.push({ kind: 'settler', name: 'A', cost: 10, progress: 0, weight: 1 });
  city.queue.push({ kind: 'settler', name: 'B', cost: 100000, progress: 0, weight: 1 });
  const total = 100 + G.cityYields(st, civ, city).prod + (G.taskYield(st, civ).prodPerCity || 0);
  G._internal.processEconomy(st, civ);
  ok(city.queue.length === 1 && city.queue[0].name === 'B' &&
     Math.abs(city.queue[0].progress - (total - 10)) < 1e-6, 'production queue: completed share is redistributed to remaining items in the same turn');
  // 取消：已投入的生产力退回城市生产池
  city.queue.length = 0; city.prodStock = 5;
  city.queue.push({ kind: 'settler', name: 'C', cost: 50, progress: 37, weight: 1, paidGold: 10 });
  ok(G.cancelQueue(st, civ, city.id, 0).ok && city.queue.length === 0 && city.prodStock === 42, 'production queue: cancel returns invested progress to city stock');
  // 新入队项目默认权重 1、进度 0
  civ.gold = 500; city.queue.length = 0;
  ok(G.queueSettler(st, civ, city.id).ok, 'production queue: queueSettler works');
  const ni = city.queue[0];
  ok(ni.weight === 1 && ni.progress === 0, 'production queue: new items default to weight 1 / progress 0');
  // 旧档迁移补齐字段
  const st2 = fresh('mech-prod-mig'); const civ2 = st2.civs[st2.playerCiv]; const city2 = G.getCity(st2, civ2.capitalCityId);
  city2.queue = [{ kind: 'settler', name: 'old', cost: 10 }];
  G.migrateState(st2);
  ok(city2.queue[0].weight === 1 && city2.queue[0].progress === 0, 'production queue: old save migration fills weight/progress');
}

// 0.7.21 B-012 同格（同城拆分出的）军团可免费合并；相邻仍消耗 1 行军力
{
  const st = fresh('mech-merge-same'); const civ = st.civs[st.playerCiv];
  const cap = G.getCity(st, civ.capitalCityId);
  const host = st.armies.find(a => a.owner === civ.id && !a.settler);
  const tplId = civ.templates[0];
  const b2 = G._internal.newArmy(st, civ.id, cap.tile);
  b2.divisions.push({ tpl: tplId, strength: 100 });
  const before = host.divisions.length, mp0 = host.mp;
  const r1 = G.mergeIntoHost(st, civ.id, host.id, b2.id);
  ok(r1.ok && host.divisions.length === before + 1 && !st.armies.find(a => a.id === b2.id) && host.mp === mp0,
     'same-tile merge is free and keeps host MP');
  const nb = M.neighborsOfTile(st, cap.tile).find(i => C.TERRAIN[st.tiles[i].terrain].pass && !G.cityCenterAt(st, i) && !st.armies.some(a => a.tile === i));
  ok(nb !== undefined, 'found a free neighbor for adjacent merge test');
  if (nb !== undefined) {
    const c2 = G._internal.newArmy(st, civ.id, nb);
    c2.divisions.push({ tpl: tplId, strength: 100 });
    host.mp = 2;
    const r2 = G.mergeIntoHost(st, civ.id, host.id, c2.id);
    ok(r2.ok && host.mp === 1, 'adjacent merge still costs 1 MP', { ok: r2.ok, mp: host.mp });
  }
}

// 0.7.23 地形契合
{
  const st = fresh('mech-terrain-fit'); const civ = st.civs[st.playerCiv];
  const mixId = civ.templates.find(id => st.templates[id].name === '步弓队');
  const army = st.armies.find(a => a.owner === civ.id && !a.settler);
  army.divisions[0].tpl = mixId;
  const ti = army.tile;
  st.tiles[ti].terrain = 'forest';
  const ch = G._internal.makeChar(st, { civId: civ.id, age: 30, traits: 0 });
  ch.stats = { martial: 8, intrigue: 7, prowess: 5, stewardship: 5, charisma: 5 };
  army.leaderId = ch.id;
  const f1 = G.terrainFitInfo(st, army, ti);
  ok(f1.share === 1 && f1.mainKey === 'martial' && f1.mainMatch && f1.secondMatch && Math.abs(f1.pct - 0.115) < 1e-9,
     'terrain fit: forest 步弓 with 武略8/智谋7 gives +11.5%', f1);
  st.tiles[ti].terrain = 'marsh';
  const f2 = G.terrainFitInfo(st, army, ti);
  ok(Math.abs(f2.share - 2 / 3) < 1e-9 && Math.abs(f2.pct - (0.07 * 0.5 * 2 / 3)) < 1e-9,
     'terrain fit: marsh counts only suited-unit share and secondary stat', f2);
  st.tiles[ti].terrain = 'forest';
  ch.stats.martial = 8; ch.stats.intrigue = 8; ch.stats.prowess = 5;
  const f3 = G.terrainFitInfo(st, army, ti);
  ok(f3.tie && Math.abs(f3.pct - 0.12) < 1e-9, 'terrain fit: tied top stats both count as main and cap at +12%', f3);
  const pdFit = G.powerDetail(st, army, 'atk', ti, null);
  ok(Math.abs(pdFit.terrainFitPct - 0.12) < 1e-9 && pdFit.terrainFitPct > 0, 'terrain fit: powerDetail includes the terrain fit factor', pdFit.terrainFitPct);
  army.leaderId = null;
  ok(G.terrainFitInfo(st, army, ti).pct === 0, 'terrain fit: no leader gives no bonus');
}

console.log('mechanics tests done, passed:', passed);
function citiesCount(st, civ) { return civ.cities.length; }
