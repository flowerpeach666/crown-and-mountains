// tests/_b008_manual/orders.js — 军事手令（我每次看报表后手改这里）
// 手令状态（跨回合）挂在 civ.__o 上，随 state.json 一起持久化。
module.exports = function (ctx, h) {
  var st = ctx.st, civ = ctx.civ, G = ctx.G, C = ctx.C, M = ctx.M;
  var O = civ.__o = civ.__o || {};
  var atWar = h.atWar;

  function armies() { return h.mine(); }                                   // 全部非拓荒军团（含驻军）
  function combat() { return h.mine().filter(function (a) { return !a.__gar; }); }
  function main() { return combat().sort(function (a, b) { return b.divisions.length - a.divisions.length; })[0] || null; }
  // 贪心一步：findPath 被己方部队堵死时的兜底（挑一个距离更近、无人占的邻格走）
  function greedyStep(ar, destTile) {
    if (!ar || ar.mp <= 0) return false;
    var nbs = M.neighborsOfTile(st, ar.tile);
    var cur = M.tileDist(st, ar.tile, destTile);
    var best = null;
    for (var i = 0; i < nbs.length; i++) {
      var ti = nbs[i], t = st.tiles[ti]; if (!t) continue;
      var cc = G.cityCenterAt(st, ti); if (cc && cc.owner !== civ.id) continue;
      var occ = st.armies.some(function (x) { return x.id !== ar.id && x.tile === ti && x.divisions.length > 0; });
      if (occ) continue;
      var dd = M.tileDist(st, ti, destTile); if (dd >= cur) continue;
      var c = G.stepMoveCost(st, ar.tile, ti, civ.id); if (!isFinite(c) || c > ar.mp) continue;
      if (!best || dd < best.d) best = { t: ti, d: dd };
    }
    if (!best) return false;
    var rr = G.moveArmy(st, civ.id, ar.id, best.t, {});
    return !!(rr && rr.ok);
  }
  function gatherTo(host) {
    if (!host) return;
    // 先同格合并：同一格的多支非驻军部队并成一支（省得互相堵路）
    var groups = {};
    combat().forEach(function (a) { (groups[a.tile] = groups[a.tile] || []).push(a); });
    Object.keys(groups).forEach(function (tk) {
      var g = groups[tk]; if (g.length < 2) return;
      g.sort(function (x, y) { return y.divisions.length - x.divisions.length; });
      var hostG = G.getArmy(st, host.id);
      var target = (g[0].id === host.id) ? g[0] : ((hostG && hostG.tile === g[0].tile) ? hostG : g[0]);
      for (var i = 0; i < g.length; i++) {
        var it = G.getArmy(st, g[i].id); if (!it || it.id === target.id) continue;
        if (G.getArmy(st, target.id)) G.mergeArmies(st, civ.id, it.id, target.id);
      }
    });
    var hst = G.getArmy(st, host.id); if (!hst) return;
    combat().forEach(function (a) {
      if (a.id === hst.id) return;
      var ar = G.getArmy(st, a.id); if (!ar || ar.mp <= 0) return;
      if (ar.tile === hst.tile || M.tileDist(st, ar.tile, hst.tile) === 1) { G.mergeArmies(st, civ.id, ar.id, hst.id); return; }
      var pp = G.findPath(st, civ.id, ar.tile, hst.tile, {});
      if (pp && pp.cost <= ar.mp) { G.moveArmy(st, civ.id, ar.id, hst.tile, { merge: true }); return; }
      if (h.stepToward(ar, hst.tile)) return;
      greedyStep(ar, hst.tile);
    });
  }
  function tileRC(t) { return '(' + st.tiles[t].q + ',' + st.tiles[t].r + ')'; }

  // 手动宣战（对某国；已交战则跳过）
  (O.declareNow || []).forEach(function (nm) {
    var t0 = st.civs.filter(function (o) { return o.name === nm && o.alive; })[0];
    if (t0 && civ.wars.indexOf(t0.id) < 0) G.declareWar(st, civ.id, t0.id, 'conquest');
  });

  // ===== 工程队：军马场 / 冶铁场 / 驰道（用户第 2 条指点）=====
  st.armies.filter(function (a) { return a.owner === civ.id && a.engineer; }).forEach(function (e) {
    var t = st.tiles[e.tile];
    // 1) 站在本国资源点上且未改良 → 立刻修（军马场 +2 马/年；冶铁场 +2 铁/年）
    if (t && t.owner === civ.id && t.feature && !t.improvement) {
      var imp = t.feature === 'horse' ? 'horsefarm' : (t.feature === 'iron' ? 'ironworks' : (t.feature === 'salt' ? 'saltwell' : (t.feature === 'grain' ? 'stategranary' : null)));
      if (imp && e.tile !== undefined && (t.feature !== 'horse' || t.terrain === 'grassland' || t.terrain === 'plains')) {
        if (civ.gold >= 12) { var br = G.buildImprovement(st, civ, e, imp); if (br && br.ok) return; }
      }
    }
    // 2) 找下一个目标：本国还没改良的 牧马地 / 铁矿
    var targets = [];
    for (var i = 0; i < st.tiles.length; i++) {
      var tt = st.tiles[i];
      if (!tt || tt.owner !== civ.id) continue;
      if (tt.feature === 'horse' && (tt.terrain === 'grassland' || tt.terrain === 'plains') && !tt.improvement) targets.push(i);
      if (tt.feature === 'iron' && !tt.improvement) targets.push(i);
    }
    if (targets.length) {
      targets.sort(function (x, y) { return M.tileDist(st, e.tile, x) - M.tileDist(st, e.tile, y); });
      if (e.mp > 0) { if (!h.stepToward(e, targets[0])) greedyStep(e, targets[0]); }
      return;
    }
    // 3) 资源点都改完了：在脚下修驰道（8 金，路费 1→0.5），修不了就朝主力走
    if (t && t.owner === civ.id && !t.road && t.terrain !== 'coast' && t.terrain !== 'river' && !G.cityCenterAt(st, e.tile) && civ.gold >= 60) {
      var rr = G.buildRoad(st, civ, e); if (rr && rr.ok) return;
    }
    var host = main();
    if (host && e.mp > 0) { if (!h.stepToward(e, host.tile)) greedyStep(e, host.tile); }
  });

  if (!atWar) {
    gatherTo(main());
    // 宣战时机：主力够大就开第一战（这里手填目标国 id；-1 = 不打）
    // 宣战时机（手填）：O.warTargetName='颍川'、O.warDiv=52、O.warTurn=60
    var t = null;
    if (O.warTargetName) t = st.civs.filter(function (o) { return o.name === O.warTargetName && o.alive; })[0] || null;
    if (t) {
      var m0 = main();
      if (m0 && m0.divisions.length >= (O.warDiv || 30) && st.turn >= (O.warTurn || 45)) G.declareWar(st, civ.id, t.id, 'conquest');
    }
    return;
  }

  // ================= 战时 =================
  // 战时手令（手写决策，每回合按当前局面执行；阶段标记 O.phase）
  function avgStr(a) { var s = 0; a.divisions.forEach(function (d) { s += d.strength; }); return a.divisions.length ? s / a.divisions.length : 0; }
  function nearestOwnCity(fromTile) { var best = null, bd = 9999; st.cities.forEach(function (c) { if (c.owner !== civ.id) return; var d = M.tileDist(st, fromTile, c.tile); if (d < bd) { bd = d; best = c; } }); return best; }
  var REST_AT = (O.restAt !== undefined) ? O.restAt : 70;   // 平均强度 < 此值 → 回城休整（本国城 +6/年）
  var READY_AT = (O.readyAt !== undefined) ? O.readyAt : 85; // 休整到 ≥ 此值再出动
  // ===== 用户策略：拿下敌原始首都 → 立刻谈和。先「按占领区索割一城」(cession)，不行索赔款，再白和；每回合试到成功 =====
  (civ.wars || []).slice().forEach(function (eid) {
    var e = G.getCiv(st, eid); if (!e || !e.alive) return;
    var oc = null; (st.originalCapitals || []).forEach(function (x) { if (x.civId === eid) oc = G.getCity(st, x.cityId); });
    if (!oc || oc.owner !== civ.id) return;            // 还没拿下它的原始首都
    if (O.peaceBusy && O.peaceBusy[eid] === st.turn) return;
    O.peaceBusy = O.peaceBusy || {}; O.peaceBusy[eid] = st.turn;
    var r = G.tryPeace(st, civ.id, eid, { kind: 'cession' });
    if (!r.ok) r = G.tryPeace(st, civ.id, eid, { kind: 'indemnity' });
    if (!r.ok) r = G.tryPeace(st, civ.id, eid, { kind: 'white' });
    window.__mlog = (window.__mlog || []).concat(['Y' + st.year + ' 和谈 ' + e.name + ': ' + ((r && r.msg) || '').slice(0, 80)]);
  });
  var m = main(); if (!m) return;
  function foes() {
    return st.armies.filter(function (e) {
      return e.owner >= 0 && e.owner !== civ.id && civ.wars.indexOf(e.owner) >= 0 && !e.settler && !e.engineer && !e.fleet && e.divisions.length > 0;
    });
  }
  // 1) 野战截杀：只打值得打的大股（≥8 师）且胜率够的；主力强度不足不出战
  if (O.noField !== true && avgStr(m) >= READY_AT) {
    var best = null;
    foes().forEach(function (e) {
      if (e.divisions.length < 8) return;
      if (G.cityCenterAt(st, e.tile)) return;
      var p = G.findPath(st, civ.id, m.tile, e.tile, {});
      if (!p || p.cost > m.mp) return;
      var pv = G.previewAttack(st, civ.id, m.id, e.tile, 'assault', 'heyi');
      if (!pv.ok || pv.kind !== 'field' || pv.winProb < 0.75) return;
      var sc = e.divisions.length + pv.winProb * 10;
      if (!best || sc > best.sc) best = { e: e, sc: sc };
    });
    if (best) {
      var rf = G.moveArmy(st, civ.id, m.id, best.e.tile, { tactic: 'assault', formation: 'heyi' });
      window.__mlog = (window.__mlog || []).concat(['Y' + st.year + ' 主力野战 ' + best.e.divisions.length + '师@' + st.tiles[best.e.tile].q + ',' + st.tiles[best.e.tile].r + ': ' + ((rf && rf.msg) || '').slice(0, 100)]);
      return;
    }
  }
  // 2) 卡位/行军：O.rally=城名 → 主力到该城待机（敌军来攻就靠城防+我军驻城一起耗它）
  if (O.rally) {
    var tc = byName2(O.rally);
    if (tc && m.tile !== tc.tile) { h.stepToward(m, tc.tile); return; }
  }
  // 3) 攻城/行军手令
  var ORDERS = O.orders || [];
  function byName2(name) {
    var c = st.cities.filter(function (x) { return x && x.name === name; })[0];
    return c || null;
  }
  function armyOf(a) {
    if (a === 'main') return main();
    return G.getArmy(st, a) || G.getArmy(st, 'army' + a) || null;
  }
  ORDERS.forEach(function (o) {
    if (o.split) {
      if (o.done) return;
      var host = armyOf(o.a || 'main'); if (!host) return;
      var give = Math.min(o.give || 6, host.divisions.length - 2);
      if (give <= 0) return;
      var picked = host.divisions.splice(host.divisions.length - give, give);
      var na = G._internal.newArmy(st, civ.id, host.tile);
      na.divisions = picked; na.mp = G.maxArmyMP(st, na);
      o.done = true; o.newArmy = na.id;
      return;
    }
    var ar = armyOf(o.a || 'main'); if (!ar) return;
    if (ar.mp <= 0) return;
    if (o.hit) {
      var c = byName2(o.hit); if (!c) return;
      var pth = G.findPath(st, civ.id, ar.tile, c.tile, {});
      if (!pth || pth.cost > ar.mp) return;
      var r = G.moveArmy(st, civ.id, ar.id, c.tile, { tactic: o.tac || 'steady', formation: 'heyi' });
      window.__mlog = (window.__mlog || []).concat(['Y' + st.year + ' ' + ar.id + ' 攻 ' + c.name + '(' + (o.tac || 'steady') + '): ' + ((r && r.msg) || '').slice(0, 100)]);
      return;
    }
    if (o.siege) {
      var cs = byName2(o.siege); if (!cs) return;
      // 休整闸门：平均强度 < REST_AT → 不管手令，先回最近的本国城歇着；已在城里就原地不动，等 ≥ READY_AT 再打
      var as0 = avgStr(ar);
      if (as0 < READY_AT) {
        var hc0 = G.cityCenterAt(st, ar.tile);
        if (!(hc0 && hc0.owner === civ.id)) {
          var rc = nearestOwnCity(ar.tile);
          if (rc && ar.mp > 0 && ar.tile !== rc.tile) { if (!h.stepToward(ar, rc.tile)) greedyStep(ar, rc.tile); }
        }
        return;   // 已在己方城 → 原地休整（+6 强度/年）；不在 → 回最近的己方城
      }
      var ps = G.findPath(st, civ.id, ar.tile, cs.tile, {});
      if (!ps) { greedyStep(ar, cs.tile); return; }   // 寻路被己方堵死：退而求其次，贪心挪一步
      if (ps.cost <= ar.mp) {
        var rs = G.moveArmy(st, civ.id, ar.id, cs.tile, { tactic: o.tac || 'steady', formation: 'heyi' });
        window.__mlog = (window.__mlog || []).concat(['Y' + st.year + ' ' + ar.id + ' 攻 ' + cs.name + '(' + (o.tac || 'steady') + '): ' + ((rs && rs.msg) || '').slice(0, 110)]);
      } else {
        h.stepToward(ar, cs.tile);
      }
      return;
    }
    if (o.to) {
      var tc2 = byName2(o.to); if (!tc2) return;
      if (ar.tile === tc2.tile) return;
      h.stepToward(ar, tc2.tile);
    }
  });
  if (O.gather !== false) gatherTo(main());
};
