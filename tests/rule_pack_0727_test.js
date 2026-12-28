/* 0.7.27 镇做深：专精 Lv.2 + 升格保留专精底色 */
const path = require('path');
const J = p => require(path.join(__dirname, '..', 'js', 'core', p));
J('rng.js'); J('content.js'); J('map.js'); J('game.js'); J('chronicle.js'); J('ai.js');
const LC = globalThis.LC, G = LC.Game, C = LC.C;
let passed = 0;
function ok(cond, name) { if (!cond) { console.error('FAIL:', name); process.exitCode = 1; } else { passed++; console.log('ok -', name); } }
function fresh(seed) { const st = G.newGame(seed || 'rp27'); while (st.pendingEvent) G.resolveEventChoice(st, st.civs[st.playerCiv], 0); return st; }
function makeTown(st, civ, spec) {
  for (let i = 0; i < st.tiles.length; i++) {
    if (!G.canFoundCity(st, civ.id, i, { kind: 'town' })) continue;
    const sa = G._internal.newArmy(st, civ.id, i, { settler: true });
    const fr = G.foundCity(st, civ, sa, { kind: 'town' });
    if (fr && fr.ok && fr.city) { if (spec) G.specializeTown(st, civ, fr.city.id, spec); return fr.city; }
    G._internal.removeArmy(st, sa);
  }
  return null;
}

// 专精 Lv.1 数值保持不变
{
  const st = fresh('rp27-l1'); const civ = st.civs[st.playerCiv];
  ok(G.townSpecLevel({ spec: 'trade' }) === 1, 'Lv1: old saves without specLevel default to Lv.1');
  const tAgri = { kind: 'town', spec: 'agri' }, tMin = { kind: 'town', spec: 'mining' }, tTrade = { kind: 'town', spec: 'trade' }, tFort = { kind: 'town', spec: 'fort' };
  ok(G.townSpecEffect(tAgri).food === 3 && Math.abs(G.townSpecEffect(tAgri).growth - 0.30) < 1e-9, 'Lv1: agri +3 food / +30% growth unchanged');
  ok(G.townConv(tMin) === 1.4 && G.townConv(tTrade) === 1.6, 'Lv1: mining 140% / trade 160% conversion unchanged');
  ok(Math.abs(G.townSpecEffect(tTrade).def + 0.15) < 1e-9 && Math.abs(G.townSpecEffect(tFort).def - 0.35) < 1e-9 && G.townSpecEffect(tFort).manpower === 2, 'Lv1: trade -15% def / fort +35% def +2 manpower unchanged');
}

// 专精进阶 Lv.2
{
  const st = fresh('rp27-l2'); const civ = st.civs[st.playerCiv]; civ.gold = 300;
  const town = makeTown(st, civ, 'trade');
  ok(!!town && town.kind === 'town' && town.spec === 'trade' && town.specLevel === 1, 'Lv2: founded a trade town at Lv.1');
  if (town) {
    ok(G.upgradeTownSpec(st, civ, town.id).ok === false && /人口/.test(G.upgradeTownSpec(st, civ, town.id).msg), 'Lv2: specialization upgrade needs population >= 4');
    town.pop = 4;
    const g0 = civ.gold;
    const r = G.upgradeTownSpec(st, civ, town.id);
    ok(r.ok && town.specLevel === 2 && civ.gold === g0 - (60 + 4 * 6), 'Lv2: upgrade costs 60 + pop*6 gold and sets specLevel=2');
    ok(G.townConv(town) === 1.9 && Math.abs(G.townSpecEffect(town).growth + 0.20) < 1e-9 && Math.abs(G.townSpecEffect(town).def + 0.20) < 1e-9, 'Lv2: trade town becomes 190% conversion, growth -20%, def -20%');
    ok(G.upgradeTownSpec(st, civ, town.id).ok === false, 'Lv2: cannot upgrade specialization twice');
    const st2 = fresh('rp27-l2b'); const c2 = st2.civs[st2.playerCiv]; c2.gold = 300; const town2 = makeTown(st2, c2, 'agri');
    if (town2) { town2.pop = 4; G.upgradeTownSpec(st2, c2, town2.id); ok(G.townSpecEffect(town2).food === 6 && Math.abs(G.townSpecEffect(town2).growth - 0.45) < 1e-9, 'Lv2: agri town becomes +6 food / +45% growth'); }
    else ok(false, 'Lv2: could not found second town');
    const st3 = fresh('rp27-l2c'); const c3 = st3.civs[st3.playerCiv]; c3.gold = 300; const town3 = makeTown(st3, c3, 'fort');
    if (town3) { town3.pop = 4; G.upgradeTownSpec(st3, c3, town3.id); ok(Math.abs(G.townSpecEffect(town3).def - 0.55) < 1e-9 && G.townSpecEffect(town3).manpower === 4, 'Lv2: fort town becomes +55% def / +4 manpower'); }
    const st4 = fresh('rp27-l2d'); const c4 = st4.civs[st4.playerCiv]; c4.gold = 300; const town4 = makeTown(st4, c4, 'mining');
    if (town4) { town4.pop = 4; G.upgradeTownSpec(st4, c4, town4.id); ok(G.townConv(town4) === 1.75, 'Lv2: mining town becomes 175% conversion'); }
  }
}

// 升格保留专精底色
{
  const st = fresh('rp27-keep'); const civ = st.civs[st.playerCiv]; civ.gold = 500;
  const town = makeTown(st, civ, 'agri');
  ok(!!town, 'keep: founded an agri town');
  if (town) {
    town.pop = 4;
    const base = 100 + 4 * 8, keepCost = base + Math.round(base * 0.5);
    const g0 = civ.gold;
    const r = G.upgradeTown(st, civ, town.id, { keepSpec: true });
    ok(r.ok && town.kind === 'city' && town.spec === 'agri' && town.specLevel === 1 && civ.gold === g0 - keepCost, 'keep: 1.5x upgrade keeps the specialization as a retained city trait');
    const rse = G.cityRetainedSpecEffect(town);
    ok(rse && Math.abs(rse.foodPct - 0.08) < 1e-9 && Math.abs(rse.growthPct - 0.06) < 1e-9, 'keep: agri retained trait = food +8% / growth +6%');
    const yKeep = G.cityYields(st, civ, town);
    ok(Math.abs(yKeep.bd.roleMult.food - 1.08) < 1e-9, 'keep: retained trait is folded into food multiplier (x1.08)');
    const bd = yKeep.bd;
    const expFood = (bd.tiles.food + bd.buildings.food) * (1 + bd.mods.foodPct) * bd.stabMult * bd.provinceMult * bd.roleMult.food * (1 + bd.weatherFood);
    ok(Math.abs(yKeep.foodGross - expFood) < 1e-4, 'keep: yield breakdown still reconciles with retained trait');
    town.spec = null; const yPlain = G.cityYields(st, civ, town);
    ok(Math.abs(yKeep.foodGross / Math.max(1e-9, yPlain.foodGross) - 1.08) < 1e-6, 'keep: clearing the retained trait removes the +8% food');
    // 普通升格仍清空专精
    const st2 = fresh('rp27-nokeep'); const c2 = st2.civs[st2.playerCiv]; c2.gold = 500; const t2 = makeTown(st2, c2, 'trade');
    if (t2) { t2.pop = 4; const r2 = G.upgradeTown(st2, c2, t2.id); ok(r2.ok && t2.kind === 'city' && t2.spec === null && G.cityRetainedSpecEffect(t2) === null, 'keep: normal upgrade still clears specialization'); }
    // 城防底色：fort 保留 +12% 城防
    const st3 = fresh('rp27-fort'); const c3 = st3.civs[st3.playerCiv]; c3.gold = 500; const t3 = makeTown(st3, c3, 'fort');
    if (t3) {
      t3.pop = 4; G.upgradeTown(st3, c3, t3.id, { keepSpec: true });
      const withTrait = G.cityDefense(st3, c3, t3).localPct;
      t3.spec = null;
      const without = G.cityDefense(st3, c3, t3).localPct;
      ok(withTrait - without > 0.119 && withTrait - without < 0.121, 'keep: fort retained trait adds +12% city defense');
    }
  }
}

console.log('rule pack 0.7.27 tests done, passed: ' + passed);
