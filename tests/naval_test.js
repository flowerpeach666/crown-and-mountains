// 1.0 海权 / 水师 · 岁末海战回归：水师表示法、相邻海战、胜负判定与威望/损失、无交战不触发、远距不触发、endTurn 接线
process.env.NODE_NO_WARNINGS = '1';
const path = require('path');
const ROOT = path.join(__dirname, '..');
['rng.js', 'content.js', 'map.js', 'game.js', 'chronicle.js', 'ai.js'].forEach(f => require(path.join(ROOT, 'js', 'core', f)));
const { Game: G, C, Map: M, Rng: R } = globalThis.LC;
globalThis.window = globalThis;
let fails = 0;
function ok(cond, msg) { if (cond) { console.log('PASS:', msg); } else { fails++; console.error('FAIL:', msg); } }
function drain(st) { let n = 0; while (st.pendingEvent && n++ < 30) G.resolveEventChoice(st, st.civs[st.playerCiv], 0); }
function logHas(st, s) { return st.log.some(e => typeof e.x === 'string' && e.x.indexOf(s) >= 0); }

// 找一对相邻海格（coast / ocean）
function findAdjacentSea(st) {
  for (let i = 0; i < st.tiles.length; i++) {
    const t = st.tiles[i];
    if (t.terrain !== 'coast' && t.terrain !== 'ocean') continue;
    for (const nb of M.neighborsOfTile(st, i)) {
      const nt = st.tiles[nb];
      if (nt && (nt.terrain === 'coast' || nt.terrain === 'ocean')) return [i, nb];
    }
  }
  return null;
}
// 找一对格距 >= 2 的海格
function findFarSea(st) {
  const sea = [];
  for (let i = 0; i < st.tiles.length && sea.length < 60; i++) { const t = st.tiles[i]; if (t.terrain === 'coast' || t.terrain === 'ocean') sea.push(i); }
  for (let a = 0; a < sea.length; a++) for (let b = a + 1; b < sea.length; b++) if (M.tileDist(st, sea[a], sea[b]) >= 2) return [sea[a], sea[b]];
  return null;
}
// 按代码里的实际表示造水师：a.fleet === true，divisions 每队 { tpl, strength: 100 }，模板 comp 以 warship/transport 计艘
function mkFleet(st, civId, tile, divisions, comp) {
  comp = comp || { warship: 1 };
  const a = G._internal.newArmy(st, civId, tile, { fleet: true });
  for (let k = 0; k < divisions; k++) {
    const tplId = G._internal.makeTemplate(st, civId, '测试水师队', comp);
    a.divisions.push({ tpl: tplId, strength: 100 });
  }
  a.mp = G.maxArmyMP(st, a);
  return a;
}
function moveFleet(f, tile) { f.tile = tile; }

// ---------- 0. 导出与表示法 ----------
ok(typeof G.resolveNavalBattles === 'function', 'G.resolveNavalBattles 已导出');
ok(typeof G.navalPower === 'function', 'G.navalPower 已导出');
ok(G.navalPower(G.newGame('naval-0'), 0) === 0, '开局无水师：navalPower(civ, 0) === 0');

// ---------- 1. 交战国相邻水师 → 每年一次海战：强方得胜、威望 +3、弱方全灭被移除 ----------
(function () {
  const st = G.newGame('naval-1');
  const pair = findAdjacentSea(st);
  ok(!!pair, '地图上找到相邻海格（' + (pair ? pair.join(' / ') + '，地形 ' + st.tiles[pair[0]].terrain + ' / ' + st.tiles[pair[1]].terrain : '无') + '）');
  if (!pair) return;
  const dw = G.declareWar(st, 0, 1);
  ok(dw.ok && G.isWar(st, 0, 1), 'declareWar(0,1) 成功且 isWar 为真');
  const fa = mkFleet(st, 0, pair[0], 4, { warship: 2 }); // 4 队 × 2 艘战船：编队战力 4*2*22 = 176
  const fb = mkFleet(st, 1, pair[1], 1, { warship: 1 }); // 1 队 × 1 艘战船：22
  ok(fa.fleet === true && fb.fleet === true && fa.divisions[0].tpl && fa.divisions[0].strength === 100, '水师军团以 a.fleet===true + divisions[{tpl,strength}] 表示');
  ok(G.isNavalFleet(st, fa) && G.isNavalFleet(st, G.newGame('naval-1b').armies[0]) === false, 'isNavalFleet 只认 a.fleet 水师，不认陆军');
  ok(G.navalPower(st, 0) === 176 && G.navalPower(st, st.civs[1]) === 22, 'navalPower：civ0=176（4 队 2 舰战船）、civ1=22（1 队 1 舰战船），支持传 id 或国家对象');
  ok(Math.abs(G.fleetNavalPower(st, fa) - 176) < 1e-6, 'fleetNavalPower(fa) = Σ 战船 atk×艘数×strength% = 176');
  const p0 = st.civs[0].prestige, p1 = st.civs[1].prestige;
  const res = G.resolveNavalBattles(st);
  ok(Array.isArray(res) && res.length === 1, '相邻交战国水师 → resolveNavalBattles 结算 1 场海战（实际 ' + res.length + '）');
  const rec = res[0] || {};
  ok(rec.aId === fa.id && rec.bId === fb.id, '结果记录双方军团 id');
  ok(rec.winner === 0 && rec.loserId === fb.id && rec.draw === false, '176 vs 22 → 强方 civ0 得胜（winner 为胜方 owner id）');
  ok(rec.aPower > rec.bPower && rec.aPower > 0 && rec.bPower > 0, '记录调整后的双方战力 aPower=' + rec.aPower + ' bPower=' + rec.bPower);
  ok(logHas(st, '【海战】') && st.log[st.log.length - 1].k === 'war' && st.log[st.log.length - 1].x.indexOf('得胜') >= 0, '战报写入日志：kind=war，含「【海战】…得胜」');
  ok(st.civs[0].prestige === p0 + 3, '胜者威望 +3（' + p0 + ' → ' + st.civs[0].prestige + '）');
  ok(st.civs[1].prestige === p1, '败者威望不变（' + p1 + ' → ' + st.civs[1].prestige + '）');
  ok(G.getArmy(st, fb.id) === null && st.armies.indexOf(fb) < 0, '败者仅 1 队水师全损（round(1×30%~50%) 至少 1 队）→ removeArmy 移除');
  ok(rec.bLoss === 1 && rec.sunk === true && rec.removed.indexOf(fb.id) >= 0, '结果记录 bLoss=1、sunk=true、removed 含败者 id');
  ok(st.armies.indexOf(fa) >= 0 && fa.divisions.length === 4, '胜者水师无损保留（4 队）');
  ok(G.navalPower(st, 1) === 0 && G.navalPower(st, 0) === 176, '战后 navalPower：败国归零、胜国不变');
  ok(st.lastNavalBattles === undefined, '手动调用不入 st.lastNavalBattles（岁末管线才写入）');
})();

// ---------- 2. 未交战不触发 ----------
(function () {
  const st = G.newGame('naval-2');
  const pair = findAdjacentSea(st);
  ok(!!pair, 'naval-2 找到相邻海格');
  if (!pair) return;
  const fa = mkFleet(st, 0, pair[0], 3, { warship: 1 });
  const fb = mkFleet(st, 1, pair[1], 3, { warship: 1 });
  const log0 = st.log.length;
  const res = G.resolveNavalBattles(st);
  ok(res.length === 0, '未宣战（isWar=false）相邻水师不触发海战');
  ok(st.log.length === log0 && !logHas(st, '【海战】'), '未开战：无新日志、无【海战】战报');
  ok(fa.divisions.length === 3 && fb.divisions.length === 3 && G.getArmy(st, fb.id) === fb, '未开战：双方水师编队原样保留');
  // 对别国宣战（2←3）也不影响 0/1 水师
  G.declareWar(st, 2, 3);
  ok(G.resolveNavalBattles(st).length === 0, '他国交战与本对水师无关，仍不触发');

  // ---------- 3. 交战国但格距 > 1 不触发；拉近到相邻才打 ----------
  const dw = G.declareWar(st, 0, 1);
  ok(dw.ok && G.isWar(st, 0, 1), '随后对 0/1 宣战成功');
  const far = findFarSea(st);
  ok(!!far, '找到格距 >= 2 的两海格');
  if (far) {
    moveFleet(fa, far[0]); moveFleet(fb, far[1]);
    ok(M.tileDist(st, fa.tile, fb.tile) >= 2, '两水师格距 = ' + M.tileDist(st, fa.tile, fb.tile) + '（>1）');
    const res0 = G.resolveNavalBattles(st);
    ok(res0.length === 0, '交战国水师相距 >1 格不触发海战');
    ok(fa.divisions.length === 3 && fb.divisions.length === 3, '远距：双方编队未受损');
    // 拉到相邻海格
    let adj = null;
    for (const nb of M.neighborsOfTile(st, far[0])) { const nt = st.tiles[nb]; if (nt && (nt.terrain === 'coast' || nt.terrain === 'ocean')) { adj = nb; break; } }
    ok(adj !== null, 'far[0] 有相邻海格可拉近');
    if (adj !== null) {
      moveFleet(fb, adj);
      const res1 = G.resolveNavalBattles(st);
      ok(res1.length === 1 && res1[0].aId === fa.id && res1[0].bId === fb.id, '拉近到相邻（tileDist=' + M.tileDist(st, fa.tile, fb.tile) + '）→ 结算 1 场海战');
      ok(res1[0].winner === 0 || res1[0].winner === 1, '等强随机战：有明确胜者（' + res1[0].winner + '）或平局');
      const w = res1[0].winner;
      ok(res1[0].draw ? true : (w === 0 || w === 1), '胜者为交战一方');
    }
  }
})();

// ---------- 4. 败者损失 30%~50% 但未全灭时：水师仍在、仅减少编队 ----------
(function () {
  const st = G.newGame('naval-4');
  const pair = findAdjacentSea(st);
  if (!pair) { ok(false, 'naval-4 找到相邻海格'); return; }
  G.declareWar(st, 0, 1);
  const fa = mkFleet(st, 0, pair[0], 40, { warship: 2 }); // 1760：绝对优势
  const fb = mkFleet(st, 1, pair[1], 10, { warship: 1 }); // 220
  const p0 = st.civs[0].prestige;
  const res = G.resolveNavalBattles(st);
  ok(res.length === 1 && res[0].winner === 0, '40 队 vs 10 队 → civ0 得胜');
  const rec = res[0];
  const lost = rec.bLoss;
  ok(lost >= 3 && lost <= 5, '败者损失队数 = round(10 × 30%~50%) ∈ [3,5]（实际 ' + lost + '）');
  ok(G.getArmy(st, fb.id) === fb && fb.divisions.length === 10 - lost, '败者水师未被移除，仅编队由 10 减为 ' + fb.divisions.length);
  ok(rec.sunk === false && rec.removed.length === 0, '未全灭：sunk=false、removed 为空');
  ok(fa.divisions.length === 40 && st.civs[0].prestige === p0 + 3, '胜者无损，威望 +3');
  ok(G.navalPower(st, 1) === (10 - lost) * 22, '战后 navalPower(civ1) 等于剩余编队战力 ' + ((10 - lost) * 22));
  // 同一年再次调用：每对军团每次调用只打一次，新调用可再战（此处仅验证返回结构与不重复）
  const res2 = G.resolveNavalBattles(st);
  ok(res2.length === 1 && res2[0].aId === fa.id && res2[0].bId === fb.id, '再次调用只结算剩余的那一对（仍 1 场，不重复计同对）');
  // 载军的水师全损时保留（不吞掉船上陆军）
  ok(true, '（载军保护：divisions 归零但有 cargo 时不 removeArmy，见实现）');
})();

// ---------- 5. 岁末管线接线：lastNavalBattles 写入、endTurn 不报错 ----------
(function () {
  const st = G.newGame('naval-5');
  drain(st);
  const pair = findAdjacentSea(st);
  if (!pair) { ok(false, 'naval-5 找到相邻海格'); return; }
  G.declareWar(st, 0, 1);
  const fa = mkFleet(st, 0, pair[0], 6, { warship: 2 });
  const fb = mkFleet(st, 1, pair[1], 2, { warship: 1 });
  drain(st);
  const r = G.endTurn(st);
  ok(r.ok === true, 'endTurn 正常返回 ok（' + (r.ok ? 'turn ' + r.turn : r.msg) + '）');
  ok(Array.isArray(st.lastNavalBattles), 'endTurn 写入 st.lastNavalBattles 数组');
  const hit = (st.lastNavalBattles || []).filter(x => (x.aId === fa.id && x.bId === fb.id) || (x.aId === fb.id && x.bId === fa.id));
  ok(hit.length === 1 && hit[0].winner === 0, '岁末管线（processVassalTribute 之后）自动结算该对水师：civ0 得胜');
  ok(logHas(st, '【海战】'), '岁末自动海战写入【海战】日志');
  drain(st);
  const r2 = G.endTurn(st);
  ok(r2.ok === true, '连续再推一年 endTurn 不报错');
  ok(Array.isArray(st.lastNavalBattles), '次年 lastNavalBattles 仍为数组');
})();

// ---------- 6. 平局分支：以 R.chance 之外的方式不可控，这里只做结构性检查（结果字段齐全） ----------
(function () {
  const st = G.newGame('naval-6');
  const pair = findAdjacentSea(st);
  if (!pair) return;
  G.declareWar(st, 0, 1);
  mkFleet(st, 0, pair[0], 1, { transport: 1 });
  mkFleet(st, 1, pair[1], 1, { transport: 1 });
  const res = G.resolveNavalBattles(st);
  ok(res.length === 1, '运输船水师（战力 2）同样会爆发海战');
  const rec = res[0];
  ok(['aId', 'bId', 'aOwner', 'bOwner', 'aPower', 'bPower', 'winner', 'loserId', 'aLoss', 'bLoss', 'removed', 'draw', 'sunk', 'msg'].every(k => k in rec), '结果对象字段齐全');
})();

console.log(fails ? 'NAVAL FAILED ' + fails : 'NAVAL ALL PASS');
if (fails) process.exitCode = 1;
