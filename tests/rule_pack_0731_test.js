/* 0.7.31 Phase 5：省级工程（省水利/省仓）+ 文脉事件链 */
const path = require('path');
const J = p => require(path.join(__dirname, '..', 'js', 'core', p));
J('rng.js'); J('content.js'); J('map.js'); J('game.js'); J('chronicle.js'); J('ai.js');
const LC = globalThis.LC, G = LC.Game, C = LC.C;
let passed = 0;
function ok(cond, name) { if (!cond) { console.error('FAIL:', name); process.exitCode = 1; } else { passed++; console.log('ok -', name); } }
function fresh(seed) { const st = G.newGame(seed || 'rp31'); while (st.pendingEvent) G.resolveEventChoice(st, st.civs[st.playerCiv], 0); return st; }

// 省级工程
{
  const st = fresh('rp31-prov'); const civ = st.civs[st.playerCiv];
  const city = G.getCity(st, civ.cities[0]); const prov = G.provinceOfCity(st, city);
  ok(!!prov && G.PROVINCE_PROJECTS && G.PROVINCE_PROJECTS.water && G.PROVINCE_PROJECTS.silo, 'projects: two province projects exist');
  civ.gold = 200; prov.projects = {};
  const rate0 = G.provinceMilitaryInfo(st, prov).grainRate;
  let r = G.buildProvinceProject(st, civ.id, prov.id, 'silo');
  ok(r.ok && civ.gold === 140 && prov.projects.silo === true, 'projects: 省仓 costs 60 gold and is recorded');
  ok(Math.abs(G.provinceMilitaryInfo(st, prov).grainRate - Math.min(0.45, rate0 + 0.08)) < 1e-9, 'projects: 省仓 raises local grain share by +8%');
  ok(G.buildProvinceProject(st, civ.id, prov.id, 'silo').ok === false, 'projects: cannot build the same project twice');
  const y0 = G.cityYields(st, civ, city);
  r = G.buildProvinceProject(st, civ.id, prov.id, 'water');
  ok(r.ok && civ.gold === 70 && prov.projects.water === true, 'projects: 省水利 costs 70 gold and is recorded');
  const y1 = G.cityYields(st, civ, city);
  ok(Math.abs(y1.foodGross / y0.foodGross - 1.06) < 1e-6, 'projects: 省水利 raises the province food output by +6%');
  ok(Math.abs((y1.growthMult - y0.growthMult) - 0.04) < 1e-9, 'projects: 省水利 adds +4% growth');
  // 省仓压低腐败增速：扫一年省务，对比有无省仓
  const stA = fresh('rp31-corr'); const cA = stA.civs[stA.playerCiv]; const pA = G.provinceOfCity(stA, G.getCity(stA, cA.cities[0]));
  const stB = fresh('rp31-corr'); const cB = stB.civs[stB.playerCiv]; const pB = G.provinceOfCity(stB, G.getCity(stB, cB.cities[0]));
  pA.projects = {}; pB.projects = { silo: true }; pA.corruption = 0; pB.corruption = 0;
  G._internal.processEconomy(stA, cA); G._internal.processEconomy(stB, cB);
  G.processProvinces(stA); G.processProvinces(stB);
  ok(pB.corruption < pA.corruption, 'projects: 省仓 slows province corruption growth (' + pA.corruption.toFixed(2) + ' -> ' + pB.corruption.toFixed(2) + ')');
}

// 文脉事件链：scholar_book → 文脉之争 → 学统既立
{
  const st = fresh('rp31-chain'); const civ = st.civs[st.playerCiv];
  ok(!!C.EVENT_BY_ID['scholar_book'] && !!C.EVENT_BY_ID['chain_scholar_2'] && !!C.EVENT_BY_ID['chain_scholar_3'], 'chain: scholar chain events registered');
  st.pendingEvent = 'scholar_book';
  const r = G.resolveEventChoice(st, civ, 0);
  ok(r.ok && (st.pendingChains || []).some(x => x.id === 'chain_scholar_2'), 'chain: 贤士献书 schedules 文脉之争');
  const due = st.pendingChains.find(x => x.id === 'chain_scholar_2').dueTurn;
  st.turn = due;
  const ev = G.maybeEvent(st);
  ok(ev && ev.id === 'chain_scholar_2', 'chain: 文脉之争 fires two years later');
  st.pendingEvent = ev.id;
  const r2 = G.resolveEventChoice(st, civ, 1);
  ok(r2.ok && (st.pendingChains || []).some(x => x.id === 'chain_scholar_3'), 'chain: 文脉之争 schedules 学统既立');
}

console.log('rule pack 0.7.31 tests done, passed: ' + passed);
