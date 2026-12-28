/* 0.7.29 Phase 4 后期国策扩充：数量/分支、开放年份门槛、免费授予政策卡 */
const path = require('path');
const J = p => require(path.join(__dirname, '..', 'js', 'core', p));
J('rng.js'); J('content.js'); J('map.js'); J('game.js'); J('chronicle.js'); J('ai.js');
const LC = globalThis.LC, G = LC.Game, C = LC.C;
let passed = 0;
function ok(cond, name) { if (!cond) { console.error('FAIL:', name); process.exitCode = 1; } else { passed++; console.log('ok -', name); } }
function fresh(seed) { const st = G.newGame(seed || 'rp29'); while (st.pendingEvent) G.resolveEventChoice(st, st.civs[st.playerCiv], 0); return st; }

{
  const ids = Object.keys(C.FOCUS_BY_ID);
  ok(C.FOCUS_BRANCHES.length === 9, 'branches: 4 main + 3 side + 2 late-game branches (官制/海权)');
  ok(ids.length === 79, 'nodes: focus tree expanded from 54 to 79 nodes (got ' + ids.length + ')');
  const by = {}; C.FOCUS_BRANCHES.forEach(b => { by[b.id] = b; });
  ok(by.governance.nodes.length === 11 && by.military.nodes.length === 11 && by.culture.nodes.length === 11 && by.expansion.nodes.length === 11, 'nodes: four main branches extended to 11 nodes (tier 9-10)');
  ok(by.reform.nodes.length === 6 && by.diplomacy.nodes.length === 6 && by.commerce.nodes.length === 6, 'nodes: reform/diplomacy/commerce side branches extended to 6 tiers');
  ok(by.official && by.official.nodes.length === 4 && by.maritime && by.maritime.nodes.length === 4, 'branches: 官制·铨选 and 海权·远洋 each have 4 nodes');
  ok(by.governance.nodes.some(n => n.tier === 9 && n.id === 'g9') && by.military.nodes.some(n => n.tier === 10 && n.id === 'm10'), 'nodes: late tiers exist on main branches');
  // 每个新节点字段完整
  const newIds = ['g9','g10','m9','m10','c9','c10','e9','e10','r4','r5','r6','d4','d5','d6','t4','t5','t6','og1','og2','og3','og4','ma1','ma2','ma3','ma4'];
  ok(newIds.every(id => C.FOCUS_BY_ID[id] && C.FOCUS_BY_ID[id].name && C.FOCUS_BY_ID[id].desc && C.FOCUS_BY_ID[id].branchId && typeof C.FOCUS_BY_ID[id].cost === 'number'), 'nodes: all 25 new nodes have name/desc/branch/cost');
  ok(['g9','m9','c9','e9'].every(id => C.FOCUS_BY_ID[id].minYear === 101) && ['og1','ma1'].every(id => C.FOCUS_BY_ID[id].minYear === 81), 'nodes: late nodes carry minYear gates (101 for tier 9-10, 81 for new branches)');
  ok(C.FOCUS_BY_ID.g10.policySlots === 1 && C.FOCUS_BY_ID.c10.policySlots === 1 && C.FOCUS_BY_ID.og3.policySlots === 1, 'nodes: three new nodes grant +1 policy slot');
  ok(['e10', 'r6', 'd6', 't6', 'og4', 'ma4'].every(id => C.FOCUS_BY_ID[id].grantPolicy), 'nodes: six new nodes grant a free policy card');
}

// 开放年份门槛
{
  const st = fresh('rp29-gate'); const civ = st.civs[st.playerCiv];
  ok(G.focusState(st, civ, C.FOCUS_BY_ID.og1) === 'locked', 'gate: 官制 branch is locked before year 81');
  st.year = 81;
  ok(G.focusState(st, civ, C.FOCUS_BY_ID.og1) === 'available' && G.startFocus(st, civ, 'og1').ok, 'gate: 官制 opens at year 81 and can be started');
  st.year = 100; civ.focus = null; civ.focusDone = ['g8'];
  ok(G.focusState(st, civ, C.FOCUS_BY_ID.g9) === 'locked' && G.startFocus(st, civ, 'g9').ok === false, 'gate: tier-9 考成法 is locked before year 101 even with g8 done');
  st.year = 101;
  ok(G.focusState(st, civ, C.FOCUS_BY_ID.g9) === 'available' && G.startFocus(st, civ, 'g9').ok, 'gate: tier-9 考成法 opens at year 101');
}

// 免费授予并启用政策卡
{
  const st = fresh('rp29-grant'); const civ = st.civs[st.playerCiv];
  st.year = 105; civ.focus = null; civ.focusDone = ['e8', 'e9']; civ.policyOwned = []; civ.policies = [];
  const f = C.FOCUS_BY_ID.e10;
  ok(f.grantPolicy === 'reform_policy' && !civ.policyOwned.includes('reform_policy'), 'grant: 混一宇内 grants 军制改革 policy card');
  G._internal.completeFocus(st, civ, f);
  ok(civ.policyOwned.includes('reform_policy') && civ.policies.includes('reform_policy'), 'grant: completing the focus adds the card to owned and activates it');
}

console.log('rule pack 0.7.29 tests done, passed: ' + passed);
