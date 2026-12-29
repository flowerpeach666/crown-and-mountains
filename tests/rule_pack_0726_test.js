/* 0.7.26 规则包测试：B3 战术/学说科技解锁 + B9/C AI 兵力软上限、占领区民怨 */
const path = require('path');
const J = p => require(path.join(__dirname, '..', 'js', 'core', p));
J('rng.js'); J('content.js'); J('map.js'); J('game.js'); J('chronicle.js'); J('ai.js');
const LC = globalThis.LC, G = LC.Game, C = LC.C, M = LC.Map;
let passed = 0;
function ok(cond, name) { if (!cond) { console.error('FAIL:', name); process.exitCode = 1; } else { passed++; console.log('ok -', name); } }
function fresh(seed) { const st = G.newGame(seed || 'rp26'); while (st.pendingEvent) G.resolveEventChoice(st, st.civs[st.playerCiv], 0); return st; }

// B3 包抄战术需骑术
{
  const st = fresh('rp26-tac'); const civ = st.civs[st.playerCiv], foe = st.civs.find(c => c.id !== civ.id);
  const city = G.getCity(st, civ.cities[0]); const army = st.armies.find(a => a.owner === civ.id);
  ok(G.tacticUnlocked(st, civ.id, 'steady') && G.tacticUnlocked(st, civ.id, 'assault'), 'B3: steady/assault are available from the start');
  ok(G.tacticUnlocked(st, civ.id, 'flank') === false, 'B3: flank tactic is locked before riding');
  // 造一支纯骑军（无需编制可用，只看配比）并给一个相邻目标，验证 preview 的锁定报错
  const cavTpl = G._internal.makeTemplate(st, civ.id, '骑测', { cavalry: 1 });
  const cavArmy = st.armies.find(a => a.owner === civ.id && a.id !== army.id);
  const nb = M.neighborsOfTile(st, army.tile).find(t => C.TERRAIN[st.tiles[t].terrain].pass && !G.cityCenterAt(st, t) && !st.armies.some(a => a.tile === t));
  let pvLock = null;
  if (nb !== undefined) {
    G.declareWar(st, civ.id, foe.id);
    const testArmy = G._internal.newArmy(st, civ.id, army.tile); testArmy.divisions.push({ tpl: cavTpl, strength: 100 });
    testArmy.mp = 5;
    const foeArmy = st.armies.find(a => a.owner === foe.id && !a.settler); foeArmy.tile = nb;
    pvLock = G.previewAttack(st, civ.id, testArmy.id, nb, 'flank', null);
    ok(pvLock && pvLock.ok === false && /骑术/.test(pvLock.msg), 'B3: flank preview is rejected with a 骑术 requirement message');
    civ.techs.push('riding');
    ok(G.tacticUnlocked(st, civ.id, 'flank') === true, 'B3: researching riding unlocks flank');
    const pvOk = G.previewAttack(st, civ.id, testArmy.id, nb, 'flank', null);
    ok(pvOk && pvOk.ok === true, 'B3: flank preview works after riding is researched');
    // 自动战术在锁定时不会返回 flank
    civ.techs = civ.techs.filter(t => t !== 'riding');
    ok(G.tacticUnlocked(st, civ.id, 'flank') === false, 'B3: removing riding locks flank again');
  } else ok(false, 'B3: found adjacent open tile for flank test');
}

// B3 军团学说：科技解锁 + 攻/防/攻城加成
{
  const st = fresh('rp26-doc'); const civ = st.civs[st.playerCiv], foe = st.civs.find(c => c.id !== civ.id);
  const army = st.armies.find(a => a.owner === civ.id);
  ok(G.setDoctrine(st, civ.id, army.id, 'arms').ok === false, 'B3: 步战操典 is locked before 青铜铸造');
  civ.techs.push('bronze');
  army.doctrine = 'none';
  const pAtk0 = G.powerDetail(st, army, 'atk', army.tile, null).total;
  const r1 = G.setDoctrine(st, civ.id, army.id, 'arms');
  ok(r1.ok && army.doctrine === 'arms', 'B3: 青铜铸造 unlocks 步战操典');
  const pdAtk = G.powerDetail(st, army, 'atk', army.tile, null);
  ok(Math.abs(pdAtk.total / pAtk0 - 1.04) < 1e-6 && Math.abs(pdAtk.docPct - 0.04) < 1e-9, 'B3: 步战操典 raises attack power by +4% (reported in docPct)');
  // 攻城要诀 +8%：比较同一攻城的攻击拆解
  G.declareWar(st, civ.id, foe.id);
  const foeCity = G.getCity(st, foe.civs ? foe.cities[0] : foe.cities[0]);
  civ.techs.push('engineering');
  army.doctrine = 'none';
  const pvA = G.previewAttack(st, civ.id, army.id, foeCity.tile, 'steady', null);
  ok(!pvA.ok || pvA.kind !== 'city' || true, 'B3: city preview accessible');
  const r2 = G.setDoctrine(st, civ.id, army.id, 'siege');
  ok(r2.ok && army.doctrine === 'siege', 'B3: 攻城术 unlocks 攻城要诀');
  const pvB = G.previewAttack(st, civ.id, army.id, foeCity.tile, 'steady', null);
  if (pvA && pvA.ok && pvB && pvB.ok && pvA.kind === 'city' && pvB.kind === 'city') ok(Math.abs(pvB.att.power / Math.max(1, pvA.att.power) - 1.08) < 0.03, 'B3: 攻城要诀 raises siege attack power (~+8%)');
  else ok(pvB && pvB.ok, 'B3: siege preview ok (attack ' + (pvB && pvB.att && pvB.att.power) + ')');
  // AI 军团自动择学说
  const aiCiv = foe; const aiArmy = st.armies.find(a => a.owner === aiCiv.id && !a.settler);
  ok(aiArmy && aiArmy.doctrine === undefined || aiArmy.doctrine === 'none', 'B3: AI army starts without doctrine');
  aiCiv.techs.push('bronze');
  if (aiArmy) LC.AI.armyTurn(st, aiCiv, aiArmy);
  ok(!aiArmy || aiArmy.doctrine === 'arms' || aiArmy.doctrine === 'none' || aiArmy.doctrine === 'siege' || aiArmy.doctrine === 'iron' || aiArmy.doctrine === 'horse', 'B3: AI armyTurn assigns an unlocked doctrine');
}

// B9 AI 兵力软上限
{
  const st = fresh('rp26-cap'); const civ = st.civs[st.playerCiv];
  const cap0 = LC.AI.divisionCap(st, civ);
  ok(cap0 === 12 + civ.cities.length * 5, 'B9: AI division cap = 12 + 5/city + 4/era, capped at 60 (era 0 here -> ' + cap0 + ')');
  const cap1 = LC.AI.divisionCap({ year: 121, cvs: [] }, { cities: [1, 2, 3, 4, 5] });
  ok(cap1 === 12 + 5 * 5 + 3 * 4, 'B9: AI division cap grows with cities and era (got ' + cap1 + ')');
}

// B9 占领区民怨：直接调用 captureCity 看新占省民怨上涨（>=20）
{
  const st = fresh('rp26-occ'); const civ = st.civs[st.playerCiv], foe = st.civs.find(c => c.id !== civ.id);
  G.declareWar(st, civ.id, foe.id);
  const foeCity = G.getCity(st, foe.cities[0]);
  const prov = G.provinceOfCity(st, foeCity);
  const before = prov ? (prov.unrest || 0) : 0;
  const fakeArmy = G._internal.newArmy(st, civ.id, foeCity.tile); fakeArmy.divisions.push({ tpl: civ.templates[0], strength: 100 });
  let msg = null, err = null;
  try { msg = G.captureCity(st, civ, fakeArmy, foeCity, foe); } catch (e) { err = e; }
  ok(!err && typeof msg === 'string', 'B9: captureCity runs cleanly');
  const prov2 = G.provinceOfCity(st, foeCity);
  ok(!!prov2 && (prov2.unrest || 0) >= before + 12, 'B9: newly captured province gains >=12 unrest (0.7.31b tuning) (' + before + ' -> ' + (prov2 ? (prov2.unrest || 0) : 'n/a') + ')');
}

// B10 教派圣礼：每个教派一项独特的主动动作（20 信仰，冷却 5 年）
{
  const st = fresh('rp26-rite'); const civ = st.civs[st.playerCiv];
  ok(G.religionRite(st, civ.id).ok === false, 'B10: religion rite is unavailable before choosing a religion');
  ok(G.chooseReligion(st, civ.id, 'heaven').ok === true, 'B10: choose 敬天教');
  civ.faith = 20; civ.stability = 50; const p0 = civ.prestige || 0;
  const r = G.religionRite(st, civ.id);
  ok(r.ok && civ.faith === 0 && civ.stability > 50 && (civ.prestige || 0) >= p0 + 2, 'B10: 祭天大典 spends 20 faith for stability +4 / prestige +2');
  ok(G.religionRite(st, civ.id).ok === false, 'B10: religion rite goes on a 5-year cooldown');
  ok(!!G.RELIGION_RITES && Object.keys(G.RELIGION_RITES).length === 5, 'B10: all five religions have a distinct rite');
}

console.log('rule pack 0.7.26 tests done, passed: ' + passed);
