// 0.8 B · 战线和约回归：成线/补格/水平延伸、我方一侧 BFS、可割区过滤与 ≤3 上限、接受门槛、割城过户与停战
process.env.NODE_NO_WARNINGS = '1';
const path = require('path');
const ROOT = path.join(__dirname, '..');
['rng.js', 'content.js', 'map.js', 'game.js', 'chronicle.js', 'ai.js'].forEach(f => require(path.join(ROOT, 'js', 'core', f)));
const { Game: G, C, Map: M } = globalThis.LC;
globalThis.window = globalThis;
let fails = 0;
function ok(cond, msg) { if (cond) { console.log('PASS:', msg); } else { fails++; console.log('FAIL:', msg); } }

function mkArmy(st, civId, tile, opts) {
  const a = G._internal.newArmy(st, civId, tile, opts || {});
  const civ = st.civs[civId];
  a.divisions = [{ tpl: st.templates[civ.templates[0]].id, strength: 100 }];
  return a;
}
// 独立复算：从某军团格沿本行向 dir 方向走，直到出界/不可通行/踏入我方国土
function walkExpected(st, civId, startTile, dir) {
  const t0 = st.tiles[startTile];
  let q = t0.q + dir, r = t0.r, last = startTile, added = [];
  for (;;) {
    if (!M.inBounds(st, q, r)) break;
    const idx = r * st.cols + q, nt = st.tiles[idx];
    if (C.TERRAIN[nt.terrain].pass !== true) break;
    if (nt.owner === civId) break;
    added.push(idx); last = idx; q += dir;
  }
  return { last, added };
}
function findSetup(st, minLen) {
  const civ = st.civs[0], tgt = st.civs[1];
  for (let r = 0; r < st.rows; r++) {
    for (let q = 0; q + 2 < st.cols; q++) {
      const t0 = st.tiles[r * st.cols + q], t1 = st.tiles[r * st.cols + q + 1], t2 = st.tiles[r * st.cols + q + 2];
      if (![t0, t1, t2].every(t => C.TERRAIN[t.terrain].pass === true)) continue;
      if ([t0, t1, t2].some(t => t.owner === 0)) continue;
      const lineSet = {}; lineSet[t0.i] = 1; lineSet[t1.i] = 1; lineSet[t2.i] = 1;
      const left = walkExpected(st, 0, t0.i, -1), right = walkExpected(st, 0, t2.i, 1);
      const len = 3 + left.added.length + right.added.length;
      const side = G.frontierOurSide(st, 0, lineSet);
      const cands = G.frontierCessionCandidates(st, 0, 1, lineSet, side.side);
      if (cands.length && len >= (minLen || 1)) return { r, q, t0, t1, t2, lineSet, left, right, len, cap: G.getCity(st, civ.capitalCityId) };
    }
  }
  return null;
}

// ---------- 1. 3 支相邻军团成线 + 补格 + 水平延伸 ----------
let st = G.newGame('frontier-peace-1');
ok(!G.isWar(st, 0, 1), '开局 0/1 未交战');
const setup = findSetup(st, 6);
ok(!!setup, '找到可成线且两侧有延伸的 3 连格（' + (setup ? 'r=' + setup.r + ' q=' + setup.q + ' 线长=' + setup.len : '无') + '）');
const dw = G.declareWar(st, 0, 1);
ok(dw.ok && G.isWar(st, 0, 1), 'declareWar(0,1) 成功');
const a0 = mkArmy(st, 0, setup.t0.i), a1 = mkArmy(st, 0, setup.t1.i), a2 = mkArmy(st, 0, setup.t2.i);
const bl = G.frontierBuildLine(st, 0, [a0.id, a1.id, a2.id]);
ok(bl.ok, '3 支相邻军团成线（' + bl.msg + '）');
ok(bl.lineSet[setup.t0.i] && bl.lineSet[setup.t1.i] && bl.lineSet[setup.t2.i], '线含 3 个军团格');
ok(Array.isArray(bl.lineTiles) && bl.lineTiles.length === setup.len, '线格数 = 军团格 + 两端延伸（' + bl.lineTiles.length + ' vs ' + setup.len + '）');
ok(setup.left.added.every(i => bl.lineSet[i]) && setup.right.added.every(i => bl.lineSet[i]), '线含左右水平延伸格');
ok(bl.lineTiles.indexOf(setup.left.added[setup.left.added.length - 1]) >= 0 && bl.lineTiles.indexOf(setup.right.added[setup.right.added.length - 1]) >= 0, '两端延伸段末尾格在线内');
ok(bl.ends[0] === setup.left.last && bl.ends[1] === setup.right.last, 'ends=[左端, 右端] 与独立推算一致');
// 独立复算整条线
const expectSet = {}; expectSet[setup.t0.i] = 1; expectSet[setup.t1.i] = 1; expectSet[setup.t2.i] = 1;
setup.left.added.forEach(i => { expectSet[i] = 1; }); setup.right.added.forEach(i => { expectSet[i] = 1; });
ok(Object.keys(bl.lineSet).length === Object.keys(expectSet).length && Object.keys(expectSet).every(i => bl.lineSet[i]), 'lineSet 与独立复算逐格一致');
// 停点必须是 出界 / 不可通行 / 我方国土
(function () {
  const endT = st.tiles[setup.right.last], nq = endT.q + 1, nr = endT.r;
  let stopWhy = '出界';
  if (M.inBounds(st, nq, nr)) { const nt = st.tiles[nr * st.cols + nq]; stopWhy = C.TERRAIN[nt.terrain].pass !== true ? '不可通行' : (nt.owner === 0 ? '我国国界' : '未停!'); }
  ok(stopWhy !== '未停!', '右端停于 ' + stopWhy + ' 格（且该格未入线）');
  if (stopWhy === '我国国界') ok(!bl.lineSet[nr * st.cols + nq], '国界格本身不加入线');
})();
ok(Object.keys(bl.lineSet).every(i => st.tiles[i].owner !== 0 || i === setup.t0.i || i === setup.t1.i || i === setup.t2.i), '延伸段未踏入我国土');

// ---------- 2. 格距 2 补中间格 ----------
(function () {
  const s2 = G.newGame('frontier-peace-1');
  G.declareWar(s2, 0, 1);
  const b0 = mkArmy(s2, 0, setup.t0.i), b2 = mkArmy(s2, 0, setup.t2.i);
  const r2 = G.frontierBuildLine(s2, 0, [b2.id, b0.id]);
  ok(r2.ok && r2.lineSet[setup.t1.i], '格距 2 的两支军团：中间格补入线（' + setup.t1.i + '）');
  ok(r2.lineSet[setup.t0.i] && r2.lineSet[setup.t2.i], '格距 2：两端军团格仍在线上');
})();

// ---------- 3. 非法输入 / 相距太远 / 不足 2 支 / 非野战 ----------
(function () {
  const s3 = G.newGame('frontier-peace-3');
  G.declareWar(s3, 0, 1);
  const c0 = mkArmy(s3, 0, setup.t0.i);
  const r1 = G.frontierBuildLine(s3, 0, [c0.id]);
  ok(!r1.ok && /至少需要 2 支/.test(r1.msg), '不足 2 支 → 拒绝（' + r1.msg + '）');
  // 找离 t0 格距 ≥5 的可通行格
  let far = -1;
  for (let i = 0; i < s3.tiles.length; i++) {
    const t = s3.tiles[i];
    if (C.TERRAIN[t.terrain].pass === true && M.tileDist(s3, setup.t0.i, i) >= 5) { far = i; break; }
  }
  const cFar = mkArmy(s3, 0, far);
  const rFar = G.frontierBuildLine(s3, 0, [c0.id, cFar.id]);
  ok(!rFar.ok && /相距太远/.test(rFar.msg) && /≤2/.test(rFar.msg), '相邻军团格距 >2 → 拒绝并提示（' + rFar.msg + '）');
  const cSettler = mkArmy(s3, 0, setup.t1.i, { settler: true });
  const rSet = G.frontierBuildLine(s3, 0, [c0.id, cSettler.id]);
  ok(!rSet.ok && /野战军团/.test(rSet.msg), '拓荒队不计入野战军团 → 拒绝（' + rSet.msg + '）');
  const cEng = mkArmy(s3, 0, setup.t1.i, { engineer: true });
  const rEng = G.frontierBuildLine(s3, 0, [c0.id, cEng.id]);
  ok(!rEng.ok, '工程队不计入野战军团 → 拒绝');
  const cFleet = mkArmy(s3, 0, setup.t1.i, { fleet: true });
  const rFl = G.frontierBuildLine(s3, 0, [c0.id, cFleet.id]);
  ok(!rFl.ok, '水师不计入野战军团 → 拒绝');
  const rDup = G.frontierBuildLine(s3, 0, [c0.id, c0.id]);
  ok(!rDup.ok, '同一军团重复选择 → 拒绝');
  const rGhost = G.frontierBuildLine(s3, 0, [c0.id, 'no-such-army']);
  ok(!rGhost.ok, '不存在的军团 → 拒绝');
  const rTooMany = G.frontierBuildLine(s3, 0, [c0.id, cSettler.id, cEng.id, cFleet.id, cFar.id]);
  ok(!rTooMany.ok, '超过 4 支 → 拒绝');
  const other = mkArmy(s3, 1, setup.t1.i);
  const rOther = G.frontierBuildLine(s3, 0, [c0.id, other.id]);
  ok(!rOther.ok, '他国军团 → 拒绝');
})();

// ---------- 4. frontierOurSide：含起点、不含线格、从都城出发 ----------
const sideRes = G.frontierOurSide(st, 0, bl.lineSet);
ok(sideRes.start === setup.cap.tile && sideRes.side[setup.cap.tile] === 1, 'ourSide 从我国都出发并包含起点');
ok(Object.keys(bl.lineSet).every(i => !sideRes.side[i]), 'ourSide 不含任何线格');
ok(Object.keys(sideRes.side).length > 1, 'ourSide 含可达陆地（' + Object.keys(sideRes.side).length + ' 格）');
(function () {
  const s4 = G.newGame('frontier-peace-1');
  const rs = G.frontierOurSide(s4, 0, {});
  let bad = 0;
  Object.keys(rs.side).forEach(i => { if (C.TERRAIN[s4.tiles[i].terrain].pass !== true) bad++; });
  ok(bad === 0, 'ourSide 只含陆地可通行格');
})();

// ---------- 5. 可割区：在 side 内、距线 ≤5、按人口升序、≤3 座 ----------
const cands = G.frontierCessionCandidates(st, 0, 1, bl.lineSet, sideRes.side);
ok(cands.length >= 1 && cands.length <= 3, '候选城 1~3 座（实际 ' + cands.length + '）');
ok(cands.every(c => c.owner === 1 && sideRes.side[c.tile]), '候选城均在 target 名下且 tile ∈ ourSide');
ok(cands.every(c => bl.lineTiles.some(i => M.tileDist(st, c.tile, i) <= 5)), '候选城距线均 ≤5 格');
ok(cands.every((c, i) => i === 0 || (cands[i - 1].pop || 0) <= (c.pop || 0)), '候选按人口升序');
ok(cands.every(c => c.id && c.name), '候选带 id 与 name');
// ≤3 上限 + 排序：塞入 4 座人口更低的人造敌城
(function () {
  const tgt = st.civs[1];
  const tiles = [];
  bl.lineTiles.forEach(lt => M.neighborsOfTile(st, lt).forEach(n => {
    if (tiles.indexOf(n) < 0 && sideRes.side[n] && C.TERRAIN[st.tiles[n].terrain].pass === true && M.tileDist(st, n, lt) <= 5) tiles.push(n);
  }));
  // 再收集一些距线 ≤5 的 side 格
  for (let i = 0; i < st.tiles.length && tiles.length < 4; i++) {
    if (sideRes.side[i] && C.TERRAIN[st.tiles[i].terrain].pass === true && bl.lineTiles.some(lt => M.tileDist(st, i, lt) <= 5) && tiles.indexOf(i) < 0) tiles.push(i);
  }
  ok(tiles.length >= 4, '找到 ≥4 个距线 ≤5 的 side 格用于上限测试');
  const base = G.getCity(st, tgt.cities[0]);
  const syn = [0.2, 0.4, 0.6, 0.8].map((p, k) => {
    const c = Object.assign({}, base, { id: 'syn_fp_' + k, name: '测试城' + k, tile: tiles[k], pop: p, owner: 1, provinceId: null });
    st.cities.push(c); tgt.cities.push(c.id); return c;
  });
  const c3 = G.frontierCessionCandidates(st, 0, 1, bl.lineSet, sideRes.side);
  ok(c3.length === 3, '候选超过 3 座时截断为 3（实际 ' + c3.length + '）');
  ok(c3.length === 3 && c3[0].pop === 0.2 && c3[1].pop === 0.4 && c3[2].pop === 0.6, '截断取人口最少的 3 座');
  // 清理人造城
  st.cities = st.cities.filter(c => !/^syn_fp_/.test(c.id));
  tgt.cities = tgt.cities.filter(id => !/^syn_fp_/.test(id));
})();

// ---------- 6. 门槛：军力不足被拒并带原因 ----------
const big = G._internal.newArmy(st, 1, cands[0].tile);
for (let k = 0; k < 12; k++) big.divisions.push({ tpl: st.templates[st.civs[1].templates[0]].id, strength: 100 });
st.civs[1].warExhaustion = 0; st.civs[1].stability = 55;
const ids = [a0.id, a1.id, a2.id];
const rej = G.tryFrontierPeace(st, 0, 1, ids);
const myP0 = G.civMilitaryPower(st, st.civs[0]), theirP0 = G.civMilitaryPower(st, st.civs[1]);
ok(!rej.ok && /拒绝/.test(rej.msg) && /倍/.test(rej.msg), '军力不足 → 拒绝并写明军力比（' + rej.msg + '）');
ok(/军力/.test(rej.msg), '拒绝原因含「军力」字样');
ok(st.civs[0].cities.length === 1 && st.civs[1].cities.length >= 1 && G.isWar(st, 0, 1), '被拒后未割城、战争状态未变');
ok(myP0 < theirP0, '（确认）对方军力远大于我方：' + Math.round(myP0) + ' vs ' + Math.round(theirP0));
// 非交战时被拒
(function () {
  const s6 = G.newGame('frontier-peace-1');
  const a = mkArmy(s6, 0, setup.t0.i), b = mkArmy(s6, 0, setup.t1.i);
  const r6 = G.tryFrontierPeace(s6, 0, 1, [a.id, b.id]);
  ok(!r6.ok && /并未交战/.test(r6.msg), '未交战 → 拒绝（' + r6.msg + '）');
})();

// ---------- 7. 满足门槛（删去对方大军 + 给我方增兵）→ 割城、停战 ----------
G._internal.removeArmy(st, big);
for (let k = 0; k < 8; k++) {
  [a0, a1, a2].forEach(a => a.divisions.push({ tpl: st.templates[st.civs[0].templates[0]].id, strength: 100 }));
}
const myP1 = G.civMilitaryPower(st, st.civs[0]), theirP1 = G.civMilitaryPower(st, st.civs[1]);
ok(myP1 / Math.max(1, theirP1) >= 1.2, '增兵后我军军力 ≥ 对方 1.2 倍（' + (Math.round(myP1 / Math.max(1, theirP1) * 100) / 100) + ' 倍）');
const candIds = cands.map(c => c.id);
const beforeUnrest = {};
const ownProv = {};
candIds.forEach(id => {
  const c = G.getCity(st, id);
  const pv = c.provinceId ? G.getProvince(st, c.provinceId) : null;
  beforeUnrest[id] = pv ? (pv.unrest || 0) : null;
  ownProv[id] = !!(pv && pv.capitalCityId === id); // 独立成省（非镇并入他省）的城，民怨可直接对账
});
const res = G.tryFrontierPeace(st, 0, 1, ids);
ok(res.ok, '满足门槛 → 以战线为界签约成功（' + res.msg + '）');
ok(Array.isArray(res.cities) && res.cities.length === candIds.length && res.cities.every(c => c.id && c.name), '返回割让城列表（' + (res.cities || []).map(c => c.name).join('、') + '）');
candIds.forEach(id => {
  const c = G.getCity(st, id);
  ok(c.owner === 0 && st.civs[0].cities.indexOf(id) >= 0 && st.civs[1].cities.indexOf(id) < 0, id + ' 城归我方（cities 列表同步）');
  const ownedTiles = st.tiles.filter(t => t.cityId === id);
  ok(ownedTiles.length > 0 && ownedTiles.every(t => t.owner === 0), id + ' 名下 tile 全部归我方');
});
ok(st.civs[0].wars.indexOf(1) < 0 && st.civs[1].wars.indexOf(0) < 0 && !G.isWar(st, 0, 1), '两方 wars 互去，战争结束');
ok(st.civs[0].truceUntil && st.civs[0].truceUntil[1] === st.turn + 5, '我方 truceUntil[1] = turn+5（' + (st.civs[0].truceUntil && st.civs[0].truceUntil[1]) + '）');
ok(st.civs[1].truceUntil && st.civs[1].truceUntil[0] === st.turn + 5, '对方 truceUntil[0] = turn+5（' + (st.civs[1].truceUntil && st.civs[1].truceUntil[0]) + '）');
ok((st.civs[0].lastPeaceYear || {})[1] === st.year, 'lastPeaceYear 已记录');
// 民怨：原都城 +20，其余 +12（以省城为基准比较）
(function () {
  let okUnrest = 0, checked = 0;
  candIds.forEach(id => {
    const c = G.getCity(st, id), pv = c.provinceId ? G.getProvince(st, c.provinceId) : null;
    if (!ownProv[id] || beforeUnrest[id] === null || !pv) return;
    checked++;
    const isOrig = (st.originalCapitals || []).some(x => x.cityId === id);
    const want = Math.min(100, beforeUnrest[id] + (isOrig ? 20 : 12));
    if (Math.abs((pv.unrest || 0) - want) < 1e-6) okUnrest++;
    else console.log('  unrest', id, 'before', beforeUnrest[id], 'now', pv.unrest, 'want', want);
  });
  ok(checked > 0 && okUnrest === checked, '割入城所在省民怨按 +20（原都）/ +12 增加（' + okUnrest + '/' + checked + '）');
})();
// 灭国分支：对手仅 1 城被割 → destroyCiv
ok(st.civs[1].cities.length === 0 && st.civs[1].alive === false, '对方最后一城被割 → 正常灭国（alive=false）');
ok((st.log || []).some(l => /以战线为界/.test(l.x || '')), '纪事写入「以战线为界」和约日志');
ok((st.log || []).some(l => /以战线为界/.test(l.x || '') && /罢兵/.test(l.x || '')), '和约日志含「罢兵」');

// ---------- 8. 无候选分支 ----------
(function () {
  const s8 = G.newGame('frontier-peace-1');
  G.declareWar(s8, 0, 1);
  const cap = G.getCity(s8, s8.civs[0].capitalCityId);
  const tgt = s8.civs[1];
  // 找 3 个连续可通行格，距所有敌城 > 5（无候选）
  let pick = null;
  outer:
  for (let r = 0; r < s8.rows; r++) {
    for (let q = 0; q + 2 < s8.cols; q++) {
      const ts = [0, 1, 2].map(k => s8.tiles[r * s8.cols + q + k]);
      if (!ts.every(t => C.TERRAIN[t.terrain].pass === true)) continue;
      let far = true;
      for (const cid of tgt.cities) {
        const c = G.getCity(s8, cid);
        for (const t of ts) {
          if (M.tileDist(s8, t.i, c.tile) <= 5) { far = false; break; }
        }
        if (!far) break;
      }
      if (!far) continue;
      // 且该线不能挡住所有去路（其实只要没候选即可，这里只要求目标城不在候选）
      const lineSet = {}; ts.forEach(t => { lineSet[t.i] = 1; });
      const side = G.frontierOurSide(s8, 0, lineSet);
      const cs = G.frontierCessionCandidates(s8, 0, 1, lineSet, side.side);
      if (cs.length === 0) { pick = ts; break outer; }
    }
  }
  if (!pick) { ok(false, '找到距敌城 >5 的无候选成线点'); return; }
  const x0 = mkArmy(s8, 0, pick[0].i), x1 = mkArmy(s8, 0, pick[1].i), x2 = mkArmy(s8, 0, pick[2].i);
  const r8 = G.tryFrontierPeace(s8, 0, 1, [x0.id, x1.id, x2.id]);
  ok(!r8.ok && /没有可割的敌城/.test(r8.msg), '无候选城 → 拒绝并说明（' + r8.msg + '）');
  ok(s8.civs[1].cities.length === tgt.cities.length && G.isWar(s8, 0, 1), '无候选时未改变任何城市/战争状态');
})();

console.log(fails ? 'FAILED ' + fails : 'ALL PASS');
process.exit(fails ? 1 : 0);
