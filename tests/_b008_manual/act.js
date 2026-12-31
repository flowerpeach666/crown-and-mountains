// tests/_b008_manual/act.js — 手动局：我的每回合指令（内政常例 + 军事手令）
// 改这里就等于“我这回合怎么下”。由 tests/_b008_manual.js 每回合调用。
module.exports = function (ctx) {
  var st = ctx.st, civ = ctx.civ, G = ctx.G, C = ctx.C, M = ctx.M;
  var atWar = (civ.wars || []).some(function (id) { var o = G.getCiv(st, id); return o && o.alive; });
  function cities() { return civ.cities.map(function (id) { return G.getCity(st, id); }).filter(Boolean); }
  function field() { return st.armies.filter(function (a) { return !a.settler && !a.engineer && a.divisions.length > 0; }); }
  function mine() { return field().filter(function (a) { return a.owner === civ.id; }); }
  function divsAt(tile, owner) { return st.armies.filter(function (a) { return a.owner === owner && a.tile === tile && !a.settler && !a.engineer; }).reduce(function (n, a) { return n + a.divisions.length; }, 0); }

  // ============ 内政常例（与旧 bot 相同的 7 城 + 五建筑 + 爆兵路线）============
  // 国策
  if (!civ.focus) {
    var fb = G.flavorBranchesFor(st, civ), done = false;
    for (var i = 0; i < fb.length && !done; i++) for (var j = 0; j < fb[i].nodes.length && !done; j++) {
      var n = fb[i].nodes[j];
      if (G.focusState(st, civ, n) === 'available' && G.startFocus(st, civ, n.id).ok) done = true;
    }
    if (!done) {
      var order = ['military', 'expansion', 'governance', 'culture'];
      for (var bi = 0; bi < order.length && !done; bi++) {
        var b = C.FOCUS_BRANCHES.filter(function (x) { return x.id === order[bi]; })[0];
        if (!b) continue;
        var avail = b.nodes.filter(function (n2) { return G.focusState(st, civ, n2) === 'available'; });
        if (avail.length && G.startFocus(st, civ, avail[0].id).ok) done = true;
      }
    }
  }
  // 科技：先青铜/营造（五建筑前置），再按军事分数
  if (!civ.research) {
    var ts = C.TECHS.filter(function (t) { return G.techAvailable(civ, t); });
    var picked = null;
    var needT = ['bronze', 'masonry'];
    for (var ct = 0; ct < needT.length && !picked; ct++) {
      if ((civ.techs || []).indexOf(needT[ct]) < 0) { var pt = ts.filter(function (t) { return t.id === needT[ct]; })[0]; if (pt) picked = pt; }
    }
    if (!picked && ts.length) {
      function score(t) { var m = t.mods || {}, u = t.unlock || []; return -(t.cost * 0.5) + (m.armyAtkPct || 0) * 240 + (m.armyDefPct || 0) * 120 + (m.siegePct || 0) * 220 + ((u.indexOf('heavy') >= 0 || u.indexOf('cavalry') >= 0) ? 16 : 0) + (m.prodPct || 0) * 40; }
      ts.sort(function (a, b) { return score(b) - score(a); });
      picked = ts[0];
    }
    if (picked) G.startResearch(st, civ, picked.id);
  }
  // 朝臣任命
  (function () {
    var court = G.getCourtiers(st, civ).filter(function (c) { return c.age >= 16; });
    var used = {};
    C.OFFICE_IDS.forEach(function (oid) {
      var holder = court.filter(function (c) { return c.office === oid; })[0];
      if (holder) { used[holder.id] = 1; return; }
      var cands = court.filter(function (c) { return !used[c.id] && !c.armyId && !c.office && !c.governs; });
      if (!cands.length) return;
      var stat = C.OFFICES[oid].stat;
      cands.sort(function (a, b) { return G.charStats(st, b)[stat] - G.charStats(st, a)[stat]; });
      if (G.charStats(st, cands[0])[stat] >= 5) { G.assignChar(st, civ, cands[0].id, { type: 'office', id: oid }); used[cands[0].id] = 1; }
    });
    st.armies.filter(function (a) { return a.owner === civ.id && !a.settler; }).sort(function (a, b) { return b.divisions.length - a.divisions.length; }).forEach(function (a) {
      if (a.leaderId) { var lc = G.getChar(st, a.leaderId); if (lc) used[lc.id] = 1; return; }
      var cands = court.filter(function (c) { return !used[c.id] && c.age >= 16 && !c.office && !c.armyId && !c.governs; });
      if (!cands.length) return;
      cands.sort(function (x, y) { return G.charStats(st, y).martial - G.charStats(st, x).martial; });
      G.assignChar(st, civ, cands[0].id, { type: 'army', id: a.id }); used[cands[0].id] = 1;
    });
    cities().forEach(function (c) {
      if (c.governorId) return;
      var cands = court.filter(function (x) { return !used[x.id] && x.age >= 16 && !x.office && !x.armyId && !x.governs; });
      if (!cands.length) return;
      cands.sort(function (x, y) { var a = G.charStats(st, x), b = G.charStats(st, y); return (b.stewardship + b.charisma * 0.5) - (a.stewardship + a.charisma * 0.5); });
      G.assignChar(st, civ, cands[0].id, { type: 'post', id: c.id }); used[cands[0].id] = 1;
    });
  })();
  // 通商：能签的贸易协定都签（加收入）—— 从第 1 年就做
  st.civs.forEach(function (o) {
    if (!o.alive || o.id === civ.id) return;
    if (civ.wars.indexOf(o.id) >= 0) return;
    if (civ.tradeAgreements && civ.tradeAgreements[o.id]) return;
    if (civ.tradeEmbargo && civ.tradeEmbargo[o.id]) return;
    if (G.tradeWillingness && G.tradeWillingness(st, o, civ) >= 45) G.proposeTrade(st, civ.id, o.id);
  });
  // 外交：打一国、交好其余几家 —— 联姻 + 有余钱就送礼
  st.civs.forEach(function (o) {
    if (!o.alive || o.id === civ.id) return;
    if (civ.wars.indexOf(o.id) >= 0) return;
    var rel = civ.rel[o.id] || 0, rel2 = o.rel[civ.id] || 0;
    if (rel2 >= -10 && rel >= -10 && !(civ.marriageTies && civ.marriageTies[o.id]) && civ.gold >= 80) G.marriageTie(st, civ.id, o.id);
    if (civ.gold >= 200 && (rel < 55 || rel2 < 55)) G.sendGift(st, civ.id, o.id);
  });

  // 拓荒队就位建城
  st.armies.filter(function (a) { return a.owner === civ.id && a.settler && !a.engineer; }).forEach(function (a) {
    if (G.canFoundCity(st, civ.id, a.tile)) { G.foundCity(st, civ, a); return; }
    if (a.mp <= 0) return;
    var sites = [];
    for (var i2 = 0; i2 < st.tiles.length; i2++) if (G.canFoundCity(st, civ.id, i2) && !st.armies.some(function (x) { return x.tile === i2; })) sites.push(i2);
    if (!sites.length) return;
    sites.sort(function (x, y) { return M.tileDist(st, a.tile, x) - M.tileDist(st, a.tile, y); });
    for (var si = 0; si < Math.min(6, sites.length); si++) {
      var pth = G.findPath(st, civ.id, a.tile, sites[si], { settler: true }); if (!pth || pth.path.length < 2) continue;
      var acc = 0, last = -1;
      for (var k = 1; k < pth.path.length; k++) { var c2 = G.stepMoveCost(st, pth.path[k - 1], pth.path[k], civ.id); if (!isFinite(c2) || acc + c2 > a.mp) break; acc += c2; last = k; }
      if (last < 0) continue;
      var rr = G.moveArmy(st, civ.id, a.id, pth.path[last]); if (!rr || !rr.ok) continue;
      var na = G.getArmy(st, a.id); if (na && G.canFoundCity(st, civ.id, na.tile)) G.foundCity(st, civ, na);
      return;
    }
  });
  // 新编制「鹰扬队」＝ 4 弓 + 2 骑（强攻击 76、MP4、骑占 1/3 可包抄）；有骑术后自动添加
  (function () {
    if ((civ.techs || []).indexOf('riding') < 0) return;
    if ((civ.templates || []).some(function (id) { var t = st.templates[id]; return t && t.name === '鹰扬队'; })) return;
    G.addTemplate(st, civ, '鹰扬队', { archer: 4, cavalry: 2 });
  })();
  // 每城：拓荒→五建筑→招兵（选最划算的编制）
  cities().forEach(function (city) {
    if (!city || city.owner !== civ.id || city.kind === 'town') return;
    var setts = st.armies.filter(function (a) { return a.owner === civ.id && a.settler && !a.engineer; }).length;
    cities().forEach(function (c3) { c3.queue.forEach(function (q) { if (q.kind === 'settler') setts++; }); });
    if (setts + cities().length < 11 && city.pop >= 4 && civ.gold >= 48) { if (G.queueSettler(st, civ, city.id).ok) return; }
    var core = ['granary', 'workshop', 'market', 'barracks', 'walls'];
    for (var bi2 = 0; bi2 < core.length; bi2++) {
      if (city.buildings.indexOf(core[bi2]) >= 0) continue;
      if (G.queueBuilding(st, civ, city.id, core[bi2]).ok) return;
    }
    // 工程队：金/人紧时把用不掉的产能转成改良（军马场 +2 马/年、冶铁场 +2 铁/年、驰道）。首都排，最多 2 支在途+在建。
    var engN = st.armies.filter(function (a) { return a.owner === civ.id && a.engineer; }).length;
    var engQ = 0; cities().forEach(function (c5) { c5.queue.forEach(function (q) { if (q.kind === 'engineer') engQ++; }); });
    if (engN + engQ < 2 && civ.gold >= 30 && city.queue.length < 5 && city.id === civ.cities[0]) {
      if (G.queueEngineer(st, civ, city.id).ok) return;
    }
    // 金币太多（≥300）就补缺少的基建：收入/生产/粮产/增长/兵力（用户：钱多了补基建，为征服注入动力）
    if (civ.gold >= 300) {
      var infra = ['market', 'granary', 'workshop', 'aqueduct', 'courthouse', 'guildhall', 'bank', 'port', 'library', 'university', 'temple'];
      for (var k2 = 0; k2 < infra.length; k2++) {
        if (city.buildings.indexOf(infra[k2]) >= 0) continue;
        if (G.queueBuilding(st, civ, city.id, infra[k2]).ok) return;
      }
    }
    // 爆兵（用户明令）：每城生产队列排满（最多 6 项），有几多钱排几多兵；有骑术优先「骑战队」（骑兵 2/3 → 行军力 MP4）
    var tpls = civ.templates.map(function (id) { return st.templates[id]; }).filter(function (t) { return t && G.templateAvailable(st, civ, t); });
    var inc = G.civIncome(st, civ);
    var scored = tpls.map(function (t) {
      var d = LC.deriveTemplate(t.comp), cp = t.comp || {};
      var tot = (cp.infantry || 0) + (cp.archer || 0) + (cp.cavalry || 0) + (cp.heavy || 0);
      var cavShare = tot > 0 ? (cp.cavalry || 0) / tot : 0;
      var mv = (d.move || 3) + Math.round(cavShare * 2);
      var cost = Math.max(1, d.gold * 0.8 + d.manpower * 0.5);
      var sc = (d.atk * 1.15 + d.def) / cost * (mv >= 4 ? 1.55 : (mv >= 3 ? 1.10 : 0.55));
      if (t.name === '鹰扬队') sc += 200;
      else if (t.name === '骑战队') sc += 100;
      return { t: t, d: d, sc: sc };
    }).sort(function (a, b) { return b.sc - a.sc; });
    var reserve = atWar ? 0 : 12;
    for (var fill = 0; fill < 8 && city.queue.length < 6; fill++) {
      var queuedOne = false;
      for (var t2 = 0; t2 < scored.length; t2++) {
        var d2 = scored[t2].d;
        if (civ.gold < d2.gold + reserve || civ.manpower < d2.manpower) continue;
        if (!atWar && inc.gold - d2.upkeep < -2 && civ.gold < 90) continue;
        if (G.queueDivision(st, civ, city.id, scored[t2].t.id).ok) { queuedOne = true; break; }
      }
      if (!queuedOne) break;
    }
  });

  // ============ 军事手令 ============
  // 驻军 3 师/城：城内多出来的兵拆成预备队（去汇合主力）；不足则从同格部队抽。
  (function () {
    var GH = 3;
    // 僵尸守军恢复
    mine().forEach(function (a) { if (a.__gar && (!G.getCity(st, a.__gar) || G.getCity(st, a.__gar).owner !== civ.id || G.getCity(st, a.__gar).tile !== a.tile)) a.__gar = null; });
    cities().forEach(function (city) {
      var here = mine().filter(function (a) { return a.tile === city.tile; });
      var g = here.filter(function (a) { return a.__gar === city.id; })[0] || null;
      if (g) {
        if (g.divisions.length > GH) {
          var extra = g.divisions.splice(GH, g.divisions.length - GH);
          var na = G._internal.newArmy(st, civ.id, city.tile); na.divisions = extra; na.mp = G.maxArmyMP(st, na);
        }
        return;
      }
      var need = GH;
      for (var i3 = 0; i3 < here.length && need > 0; i3++) {
        var a2 = here[i3];
        var spare = a2.divisions.length > 10 ? a2.divisions.length - 8 : a2.divisions.length;
        if (spare <= 0) continue;
        var take = Math.min(spare, need);
        var picked = a2.divisions.splice(a2.divisions.length - take, take);
        if (!g) { g = G._internal.newArmy(st, civ.id, city.tile); g.divisions = picked; g.__gar = city.id; g.mp = 0; } else g.divisions = g.divisions.concat(picked);
        need -= take;
        if (!a2.divisions.length) G._internal.removeArmy(st, a2);
      }
    });
  })();
  function stepToward(army, destTile) {
    if (!army || army.mp <= 0 || army.tile === destTile) return false;
    var pth = G.findPath(st, civ.id, army.tile, destTile, {});
    if (!pth || pth.path.length < 2) return false;
    var acc = 0, last = 0;
    for (var i4 = 1; i4 < pth.path.length; i4++) { var c4 = G.stepMoveCost(st, pth.path[i4 - 1], pth.path[i4], civ.id); if (!isFinite(c4) || acc + c4 > army.mp) break; acc += c4; last = i4; }
    if (last === 0) return false;
    var rr = G.moveArmy(st, civ.id, army.id, pth.path[last], {});
    return !!(rr && rr.ok);
  }
  window.__h = window.__h || {};
  var H = window.__h;

  // ---- 军事手令：全部写在 orders.js（我每回合看报表后亲手改） ----
  require('./orders.js')(ctx, { cities: cities, mine: mine, stepToward: stepToward, divsAt: divsAt, H: H, atWar: atWar });

  // 军团学说：有攻城术就上「攻城要诀」（攻城攻击 +8%）；没有则按已研科技上能加数值的
  mine().forEach(function (a) {
    var want = null;
    if ((civ.techs || []).indexOf('engineering') >= 0) want = 'siege';
    else if ((civ.techs || []).indexOf('stirrups') >= 0 || (civ.techs || []).indexOf('riding') >= 0) want = 'horse';
    else if ((civ.techs || []).indexOf('iron') >= 0) want = 'iron';
    else if ((civ.techs || []).indexOf('bronze') >= 0) want = 'arms';
    if (want && a.doctrine !== want) G.setDoctrine(st, civ.id, a.id, want);
  });

  // 将领：主力/大股每回合都检查一遍，没主将就补（用户提醒：将领别忘了设；国君死后/合兵后常空）
  (function () {
    var aa = mine().filter(function (a) { return !a.settler && a.divisions.length > 0 && !a.leaderId; }).sort(function (a, b) { return b.divisions.length - a.divisions.length; });
    if (!aa.length) return;
    var court = G.getCourtiers(st, civ).filter(function (c) { return c.age >= 16 && c.alive && !c.office && !c.armyId && !c.governs && !c.prisonerOf; });
    court.sort(function (x, y) { return G.charStats(st, y).martial - G.charStats(st, x).martial; });
    for (var i5 = 0; i5 < aa.length && i5 < court.length; i5++) {
      G.assignChar(st, civ, court[i5].id, { type: 'army', id: aa[i5].id });
    }
  })();
};
