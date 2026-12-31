// 1.0 附庸 / 朝贡 / 多条款和约 回归：
// tryVassalize 门槛与成交、overlord/vassals/停战、processVassalTribute 岁贡、tryGrandPeace 割城+赔款（+附庸）
process.env.NODE_NO_WARNINGS = '1';
const path = require('path');
const ROOT = path.join(__dirname, '..');
['rng.js', 'content.js', 'map.js', 'game.js', 'chronicle.js', 'ai.js'].forEach(f => require(path.join(ROOT, 'js', 'core', f)));
const { Game: G, C, Map: M } = globalThis.LC;
globalThis.window = globalThis;
let fails = 0;
function ok(cond, msg) { if (cond) { console.log('PASS:', msg); } else { fails++; console.log('FAIL:', msg); } }
function countLog(st, sub) { return (st.log || []).filter(l => (l.x || '').indexOf(sub) >= 0).length; }

function mkArmy(st, civId, tile, opts) {
  const a = G._internal.newArmy(st, civId, tile, opts || {});
  const civ = st.civs[civId];
  a.divisions = [{ tpl: st.templates[civ.templates[0]].id, strength: 100 }];
  return a;
}
function addDivs(st, civId, army, n) {
  const tpl = st.templates[st.civs[civId].templates[0]].id;
  for (let i = 0; i < n; i++) army.divisions.push({ tpl: tpl, strength: 100 });
}
function powerAdv(st, a, b) {
  return G.civMilitaryPower(st, st.civs[a]) / Math.max(1, G.civMilitaryPower(st, st.civs[b]));
}
// 给 target 加一座陪都（克隆原城，放到指定格），用于让 target 在割城后不灭国 / 城数 >1
function addExtraCity(st, targetId, tile, id, name) {
  const tgt = st.civs[targetId];
  const base = G.getCity(st, tgt.cities[0]);
  const c = Object.assign({}, base, { id: id, name: name, tile: tile, pop: 0.1, owner: targetId, provinceId: null, capital: false });
  st.cities.push(c); tgt.cities.push(c.id);
  return c;
}

// =========================================================================
// A. tryVassalize：门槛不足 → 拒绝；增兵后 → 成功；已附庸再调 → 拒绝
// =========================================================================
(function () {
  const st = G.newGame('vassal-1');
  ok(typeof G.tryVassalize === 'function' && typeof G.processVassalTribute === 'function' && typeof G.tryGrandPeace === 'function', 'tryVassalize / processVassalTribute / tryGrandPeace 已导出');
  ok(typeof G.isVassalOf === 'function' && typeof G.vassalOf === 'function', 'isVassalOf / vassalOf 已导出');
  const ov = st.civs[0], tgt = st.civs[1];
  // 先加陪都，让 target 城数 = 2，排除「仅余 ≤1 城」的豁免
  const farTile = st.tiles.findIndex(t => C.TERRAIN[t.terrain].pass === true && !t.cityId);
  ok(farTile >= 0, '找到可放陪都的可通行空格');
  addExtraCity(st, 1, farTile, 'syn_vassal_cap', '陪都');
  ok(tgt.cities.length === 2, 'target 现有 2 城（排除仅余 1 城豁免）');
  ok((tgt.stability || 0) >= 20, 'target 稳定 ≥20');
  const dw = G.declareWar(st, 0, 1);
  ok(dw.ok && G.isWar(st, 0, 1), 'declareWar(0,1) 成功');
  ok(powerAdv(st, 0, 1) < 1.8, '（确认）增兵前军力比 <1.8：' + powerAdv(st, 0, 1).toFixed(2));

  // 门槛不足：未交战 → 拒绝
  (function () {
    const s0 = G.newGame('vassal-0');
    const r0 = G.tryVassalize(s0, 0, 1);
    ok(!r0.ok && /并未交战/.test(r0.msg), '未交战 → 拒绝（' + r0.msg + '）');
  })();

  // 门槛不足：adv<1.8 且 城数>1 且 稳定≥20 → 拒绝并带原因
  const rej = G.tryVassalize(st, 0, 1);
  ok(!rej.ok, '军力不足 → tryVassalize 拒绝');
  ok(/不愿称臣/.test(rej.msg) && /1\.8/.test(rej.msg) && /倍/.test(rej.msg) && /当前/.test(rej.msg), '拒绝原因含门槛说明与当前军力比（' + rej.msg + '）');
  ok(tgt.overlord === undefined || tgt.overlord === null, '被拒后 target 无 overlord');
  ok((ov.vassals || []).indexOf(1) < 0, '被拒后 overlord.vassals 不含 target');
  ok(G.isWar(st, 0, 1), '被拒后仍在交战');

  // 增兵（给我方新增一支大军团）直到 adv ≥1.8
  const tile = st.tiles.findIndex(t => C.TERRAIN[t.terrain].pass === true);
  const big = mkArmy(st, 0, tile);
  let guard = 0;
  while (powerAdv(st, 0, 1) < 1.8 && guard < 200) { addDivs(st, 0, big, 4); guard++; }
  ok(powerAdv(st, 0, 1) >= 1.8, '增兵后我军军力 ≥ 对方 1.8 倍（' + powerAdv(st, 0, 1).toFixed(2) + ' 倍）');

  const ac = G.tryVassalize(st, 0, 1);
  ok(ac.ok, '满足门槛 → 招附庸成功（' + ac.msg + '）');
  ok(tgt.overlord === 0, 'target.overlord === 0（数字）');
  ok(Array.isArray(ov.vassals) && ov.vassals.indexOf(1) >= 0, 'overlord.vassals 含 1');
  ok(ov.vassals.filter(x => x === 1).length === 1, 'overlord.vassals 去重（只含一个 1）');
  ok(!G.isWar(st, 0, 1) && ov.wars.indexOf(1) < 0 && tgt.wars.indexOf(0) < 0, '双方 wars 去除，不再交战');
  ok(ov.truceUntil && ov.truceUntil[1] === st.turn + 5 && tgt.truceUntil && tgt.truceUntil[0] === st.turn + 5, 'truceUntil 生效（双方均为 turn+5 = ' + (st.turn + 5) + '）');
  ok((tgt.rel[0] || 0) >= 60 && (ov.rel[1] || 0) >= 40, '关系写足：target→overlord ≥60（' + tgt.rel[0] + '）、overlord→target ≥40（' + ov.rel[1] + '）');
  ok(countLog(st, '【附庸】') >= 1, '日志含【附庸】');
  ok(G.isVassalOf(st, 1, 0) === true && G.isVassalOf(st, 0, 1) === false, 'isVassalOf(st,1,0)=true 且 isVassalOf(st,0,1)=false');
  ok(G.vassalOf(st, 1) === ov && G.vassalOf(st, 0) === null, 'vassalOf(st,1) 返回宗主 civ；vassalOf(st,0)=null');

  // 已附庸再调 → 拒绝
  const re2 = G.tryVassalize(st, 0, 1);
  ok(!re2.ok, '已附庸再调 → 拒绝（' + re2.msg + '）');
  ok(ov.vassals.filter(x => x === 1).length === 1, '重复调用后 vassals 仍只有一个 1');

  // =========================================================================
  // B. processVassalTribute：岁贡 8%、日志【朝贡】
  // =========================================================================
  const g0 = ov.gold, g1 = tgt.gold;
  const tribute = Math.floor(g1 * 0.08);
  ok(tribute >= 1, '（确认）应有年贡：' + tribute + ' 金（vassal gold=' + g1 + '）');
  st._turnNotices = [];
  const tr = G.processVassalTribute(st);
  ok(tgt.gold === g1 - tribute, '附庸 gold 减 8%：' + g1 + ' → ' + tgt.gold + '（-' + tribute + '）');
  ok(ov.gold === g0 + tribute, '宗主 gold 增同额：' + g0 + ' → ' + ov.gold + '（+' + tribute + '）');
  ok((tgt.tributePaidTotal || 0) === tribute, 'vassal.tributePaidTotal 累加 = ' + tribute);
  ok(tr && tr.paid === 1 && tr.total === tribute, '返回 {paid:1, total:' + tribute + '}');
  ok(countLog(st, '【朝贡】') >= 1, '日志含【朝贡】');
  ok(st._turnNotices.some(x => /【朝贡】/.test(x)), '宗主为玩家 → notify 收到朝贡通报');

  // 第二次岁贡：gold 以现值为基
  const g1b = tgt.gold, g0b = ov.gold;
  const tribute2 = Math.floor(g1b * 0.08);
  G.processVassalTribute(st);
  ok(tgt.gold === g1b - tribute2 && ov.gold === g0b + tribute2, '第二次岁贡按现值 8%：-' + tribute2 + ' / +' + tribute2);
  ok((tgt.tributePaidTotal || 0) === tribute + tribute2, 'tributePaidTotal 累计 = ' + (tribute + tribute2));

  // 已灭附庸 → 从 vassals 移除并清 overlord
  tgt.alive = false;
  G.processVassalTribute(st);
  ok(ov.vassals.indexOf(1) < 0, '已灭附庸从 overlord.vassals 移除');
  ok(tgt.overlord === null, '已灭附庸的 overlord 清空');
})();

// =========================================================================
// C. tryGrandPeace：以战线为界割城 + 赔款；失败透传
// =========================================================================
function findSetup(st) {
  const civ = st.civs[0], tgt = st.civs[1];
  for (let r = 0; r < st.rows; r++) {
    for (let q = 0; q + 2 < st.cols; q++) {
      const t0 = st.tiles[r * st.cols + q], t1 = st.tiles[r * st.cols + q + 1], t2 = st.tiles[r * st.cols + q + 2];
      if (![t0, t1, t2].every(t => C.TERRAIN[t.terrain].pass === true)) continue;
      if ([t0, t1, t2].some(t => t.owner === 0)) continue;
      const lineSet = {}; lineSet[t0.i] = 1; lineSet[t1.i] = 1; lineSet[t2.i] = 1;
      const side = G.frontierOurSide(st, 0, lineSet);
      const cands = G.frontierCessionCandidates(st, 0, 1, lineSet, side.side);
      if (cands.length) return { t0, t1, t2 };
    }
  }
  return null;
}
function prepareGrandPeace(seed) {
  const st = G.newGame(seed);
  G.declareWar(st, 0, 1);
  const setup = findSetup(st);
  ok(!!setup, seed + ' 找到可成线且有可割城的 3 连格');
  const a0 = mkArmy(st, 0, setup.t0.i), a1 = mkArmy(st, 0, setup.t1.i), a2 = mkArmy(st, 0, setup.t2.i);
  const bl = G.frontierBuildLine(st, 0, [a0.id, a1.id, a2.id]);
  ok(bl.ok, seed + ' 3 支相邻军团成线（' + bl.msg + '）');
  const side = G.frontierOurSide(st, 0, bl.lineSet);
  const cands = G.frontierCessionCandidates(st, 0, 1, bl.lineSet, side.side);
  ok(cands.length >= 1 && cands.length <= 3, seed + ' 候选割城 1~3 座（实际 ' + cands.length + '）');
  // 陪都放在线外侧（不是候选），保证割城后 target 仍存活
  let spareTile = -1;
  for (let i = 0; i < st.tiles.length; i++) {
    const t = st.tiles[i];
    if (t && C.TERRAIN[t.terrain].pass === true && !side.side[i] && !t.cityId) { spareTile = i; break; }
  }
  ok(spareTile >= 0, seed + ' 找到线外侧空格放陪都');
  addExtraCity(st, 1, spareTile, 'syn_grand_cap', '陪都');
  const tgt = st.civs[1];
  tgt.warExhaustion = 0; tgt.stability = 55;
  let guard = 0;
  while (powerAdv(st, 0, 1) < 2.0 && guard < 300) { [a0, a1, a2].forEach(a => addDivs(st, 0, a, 2)); guard++; }
  ok(powerAdv(st, 0, 1) >= 2.0, seed + ' 增兵后我军军力 ≥ 对方 2.0 倍（' + powerAdv(st, 0, 1).toFixed(2) + ' 倍）');
  return { st: st, tgt: tgt, ids: [a0.id, a1.id, a2.id], cands: cands };
}

// C1. 仅赔款
(function () {
  const P = prepareGrandPeace('grand-peace-1');
  const st = P.st, tgt = P.tgt, ids = P.ids, cands = P.cands;
  const candIds = cands.map(c => c.id);
  const g0 = st.civs[0].gold, g1 = tgt.gold;
  const expAmount = Math.min(300, Math.max(5, Math.round((g1 * 0.25 + 10) / 5) * 5));
  ok(expAmount <= g1, '（确认）赔款 ' + expAmount + ' 不超过对方 gold ' + g1);
  ok(countLog(st, '赔款') === 0, '签约前无赔款日志');

  const res = G.tryGrandPeace(st, 0, 1, ids, { indemnity: true });
  ok(res.ok, 'tryGrandPeace({indemnity:true}) 成功（' + res.msg + '）');
  ok(Array.isArray(res.cities) && res.cities.length === candIds.length && res.cities.every(c => c.id && c.name), '返回割让城列表（' + (res.cities || []).map(c => c.name).join('、') + '）');
  ok(res.indemnity === expAmount, '返回 indemnity = ' + expAmount + '（实际 ' + res.indemnity + '）');
  candIds.forEach(id => {
    const c = G.getCity(st, id);
    ok(c.owner === 0 && st.civs[0].cities.indexOf(id) >= 0 && tgt.cities.indexOf(id) < 0, id + ' 城归我方（cities 列表同步）');
  });
  ok(tgt.alive === true && tgt.cities.length === 1 && tgt.cities[0] === 'syn_grand_cap', '对方仍存活（仅余陪都）');
  ok(tgt.gold === g1 - expAmount, '对方 gold 减少 ' + expAmount + '：' + g1 + ' → ' + tgt.gold);
  ok(st.civs[0].gold === g0 + expAmount, '我方 gold 增加 ' + expAmount + '：' + g0 + ' → ' + st.civs[0].gold);
  ok(countLog(st, '【和约】') >= 1 && countLog(st, '赔款') >= 1, '日志含【和约】与赔款');
  ok(countLog(st, '另向') >= 1 && countLog(st, '金。') >= 1, '赔款日志为「另向…赔款 N 金。」');
  ok(!G.isWar(st, 0, 1), '签约后停战');
  ok(st.civs[0].truceUntil && st.civs[0].truceUntil[1] === st.turn + 5, 'truceUntil 生效（turn+5）');
  ok((st.civs[0].vassals || []).indexOf(1) < 0 && (tgt.overlord === undefined || tgt.overlord === null), '未传 vassalize → 不附庸');
})();

// C2. 赔款 + 附庸
(function () {
  const P = prepareGrandPeace('grand-peace-2');
  const st = P.st, tgt = P.tgt, ids = P.ids;
  const g0 = st.civs[0].gold, g1 = tgt.gold;
  const expAmount = Math.min(300, Math.max(5, Math.round((g1 * 0.25 + 10) / 5) * 5));
  const res = G.tryGrandPeace(st, 0, 1, ids, { indemnity: true, vassalize: true });
  ok(res.ok, 'tryGrandPeace({indemnity,vassalize}) 成功（' + res.msg + '）');
  ok(tgt.overlord === 0 && st.civs[0].vassals.indexOf(1) >= 0, '追加条款：target.overlord=0 且 vassals 含 1');
  ok(res.indemnity === expAmount && tgt.gold === g1 - expAmount && st.civs[0].gold === g0 + expAmount, '赔款同时生效（' + expAmount + ' 金）');
  ok(countLog(st, '【附庸】') >= 1, '追加附庸日志【附庸】');
  ok(G.isVassalOf(st, 1, 0) && G.vassalOf(st, 1) === st.civs[0], 'isVassalOf / vassalOf 一致');
  ok((tgt.rel[0] || 0) >= 60 && (st.civs[0].rel[1] || 0) >= 40, '附庸关系置位：≥60 / ≥40');
})();

// C3. 失败透传（未交战）
(function () {
  const st = G.newGame('grand-peace-3');
  const cap = G.getCity(st, st.civs[0].capitalCityId);
  const a = mkArmy(st, 0, cap.tile);
  const res = G.tryGrandPeace(st, 0, 1, [a.id, a.id], { indemnity: true });
  ok(!res.ok && /并未交战/.test(res.msg), '未交战 → 失败并透传原因（' + res.msg + '）');
  ok(res.indemnity === 0 && Array.isArray(res.cities) && res.cities.length === 0, '失败时 cities=[]、indemnity=0');
})();

console.log(fails ? 'FAILED ' + fails : 'ALL PASS');
process.exit(fails ? 1 : 0);
