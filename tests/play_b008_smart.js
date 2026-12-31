// tests/play_b008_smart.js — B-008 新 bot（独立实现；不改 play_074_victory.py，也不改游戏规则/AI）。
// 设计依据（读 0.7.32 js/core/game_parts 后）：
//  1) 攻城(assaultCity)：A=攻方战力×攻击加成，D=城防(固有+驻军)。A>D 才掉城防；单支军团单次伤害 = (18+14*min(A/D,2.5))×dmgMul，
//     比值≥2.5 封顶（稳守 53 / 突击 64）；城防每年自然 +10（processCity）。同一回合多支军团可各攻一次——每支有行军力就行。
//  2) 攻城折损 = 0.07~0.2 × ownLoss × min(1, 4/sqrt(师数))，与守军大小无关（A>D 时）→ 6~14 师的小军团单次折损最省，多路并发=拿城速度×军团数。
//  3) 野战：胜方每师也按 3%~8% 摊损，师越多死得越多；用 40 师去打 1 师残兵会亏 3~6 师、对方只掉一层皮 → 只让主力打值得打的大军团。
//  4) AI(ai.js)：战时所有军团向最大军团集结、再径直去攻我方最近的城；上限 60 师。只要 AI 主力还在，单点主力就会被“你打你的城、它夺你的城”拖住。
//  5) 旧 bot 的 7 轮全在开关层微调；blitzMaxStacks=1 / blitzSplitAbove=999 从未真正分兵；vdom 同时 4 场战争，vuni 只打玄鸟一家还常年被回夺。
// 新策略（一个 bot 同时打 vdom / vuni，顺序灭国对两种胜利都成立）：
//  A 发育期：7 城 + 五建筑，全部兵向一支主力集结。
//  B 只打一家：挑最弱邻国宣战，灭国再换下一家。
//  C 主力 fist：专猎 AI 野战军团（previewAttack winProb≥fieldWin 才打）；没野战目标就去啃守军最厚的城。
//  D 攻城军团 corps（6~10 师）：各自锁定一座“算得下来”的城（winProb≥cityWin），各自行军、各自每回合攻城；打下来后从军团里留 garrison 师驻守，其余重选下一城。
//  E 卡住 4 回合自动换目标，不在一棵树上吊死。
(function () {
  var G = LC.Game, C = LC.C, M = LC.Map;

  function val(eff) {
    if (!eff) return 0;
    return (eff.gold || 0) * 0.4 + (eff.manpower || 0) * 0.3 + (eff.prestige || 0) * 0.8 + (eff.stability || 0) * 1.2 +
      (eff.sci || 0) * 0.5 + (eff.culture || 0) * 0.8 + (eff.courtOpinion || 0) * 0.4 + (eff.relationsAll || 0) * 0.3 + (eff.addCourtier ? 15 : 0);
  }

  window.__playSetup = function (prof) {
    var p = prof || {};
    var CFG = {
      maxCities: p.maxCities || 7,
      coreBuildings: ['granary', 'workshop', 'market', 'barracks', 'walls'],
      reserve: 0,
      peaceReserve: (p.peaceReserve !== undefined) ? p.peaceReserve : 12,
      corpsSize: p.corpsSize || 8,
      minCorps: p.minCorps || 5,
      fistSize: p.fistSize || 40,
      maxCorps: p.maxCorps || 6,
      garrison: (p.garrison !== undefined) ? p.garrison : 3,
      warDiv: p.warDiv || 72,
      warYear: p.warYear || 55,
      fieldWin: p.fieldWin || 0.72,
      cityWin: p.cityWin || 0.86,
      huntDiv: p.huntDiv || 5
    };
    var S = { targetCiv: null, black: {} };

    // ---------- 基础 ----------
    function citiesOf(st, civ) { return civ.cities.map(function (id) { return G.getCity(st, id); }).filter(Boolean); }
    function fieldArmies(st, civ) {
      return st.armies.filter(function (a) { return a.owner === civ.id && !a.settler && !a.engineer && !a.fleet && a.divisions.length > 0; });
    }
    function totalDiv(st, civ) { return fieldArmies(st, civ).reduce(function (n, a) { return n + a.divisions.length; }, 0); }
    // 注意：deriveTemplate().count 是“师内的兵员单位数”，不是师数。宣战门槛必须只数真正的师。
    function queuedDiv(st, civ) {
      var n = 0;
      citiesOf(st, civ).forEach(function (c) { c.queue.forEach(function (q) { if (q.kind === 'division') n++; }); });
      return n;
    }
    function queuedSettlers(st, civ) { var n = 0; citiesOf(st, civ).forEach(function (c) { c.queue.forEach(function (q) { if (q.kind === 'settler') n++; }); }); return n; }
    function minCityDist(st, a, b) {
      var best = 999;
      citiesOf(st, a).forEach(function (x) { citiesOf(st, b).forEach(function (y) { var d = M.tileDist(st, x.tile, y.tile); if (d < best) best = d; }); });
      return best;
    }

    // ---------- 内政（沿用 0.7.32 验证过的 7 城+五建筑路线）----------
    function chooseFocus(st, civ) {
      if (civ.focus) return;
      var fb = G.flavorBranchesFor(st, civ);
      for (var i = 0; i < fb.length; i++) {
        for (var j = 0; j < fb[i].nodes.length; j++) {
          var n = fb[i].nodes[j];
          if (G.focusState(st, civ, n) === 'available') { if (G.startFocus(st, civ, n.id).ok) return; break; }
        }
      }
      var order = ['military', 'expansion', 'governance', 'culture'];
      for (var bi = 0; bi < order.length; bi++) {
        var b = C.FOCUS_BRANCHES.filter(function (x) { return x.id === order[bi]; })[0];
        if (!b) continue;
        var avail = b.nodes.filter(function (n2) { return G.focusState(st, civ, n2) === 'available'; });
        if (!avail.length) continue;
        if (G.startFocus(st, civ, avail[0].id).ok) return;
      }
    }
    function scoreTech(t) {
      var m = t.mods || {}, u = t.unlock || [];
      return -(t.cost * 0.5) + (m.armyAtkPct || 0) * 240 + (m.armyDefPct || 0) * 120 + (m.siegePct || 0) * 220 +
        ((u.indexOf('heavy') >= 0 || u.indexOf('cavalry') >= 0) ? 16 : 0) + (m.prodPct || 0) * 40;
    }
    function chooseResearch(st, civ) {
      if (civ.research) return;
      var ts = C.TECHS.filter(function (t) { return G.techAvailable(civ, t); });
      if (!ts.length) return;
      var needTech = ['bronze', 'masonry'];
      for (var ct = 0; ct < needTech.length; ct++) {
        if ((civ.techs || []).indexOf(needTech[ct]) < 0) {
          var pickT = ts.filter(function (t) { return t.id === needTech[ct]; })[0];
          if (pickT) { G.startResearch(st, civ, pickT.id); return; }
        }
      }
      ts.sort(function (a, b) { return scoreTech(b) - scoreTech(a); });
      G.startResearch(st, civ, ts[0].id);
    }
    function assignCourt(st, civ) {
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
      var armies = st.armies.filter(function (a) { return a.owner === civ.id && !a.settler; }).sort(function (a, b) { return b.divisions.length - a.divisions.length; });
      armies.forEach(function (a) {
        if (a.leaderId) { var lc = G.getChar(st, a.leaderId); if (lc) used[lc.id] = 1; return; }
        var cands = court.filter(function (c) { return !used[c.id] && c.age >= 16 && !c.office && !c.armyId && !c.governs; });
        if (!cands.length) return;
        cands.sort(function (x, y) { return G.charStats(st, y).martial - G.charStats(st, x).martial; });
        G.assignChar(st, civ, cands[0].id, { type: 'army', id: a.id }); used[cands[0].id] = 1;
      });
      citiesOf(st, civ).filter(function (c) { return !c.governorId; }).forEach(function (c) {
        var cands = court.filter(function (x) { return !used[x.id] && x.age >= 16 && !x.office && !x.armyId && !x.governs; });
        if (!cands.length) return;
        cands.sort(function (x, y) { var a = G.charStats(st, x), b = G.charStats(st, y); return (b.stewardship + b.charisma * 0.5) - (a.stewardship + a.charisma * 0.5); });
        G.assignChar(st, civ, cands[0].id, { type: 'post', id: c.id }); used[cands[0].id] = 1;
      });
      court.forEach(function (c) {
        if (used[c.id] || c.office || c.armyId || c.governs || c.task) return;
        var cs = G.charStats(st, c); var task;
        if (cs.stewardship >= cs.intrigue && cs.stewardship >= cs.charisma) task = cs.stewardship >= 7 ? 'works' : 'trade';
        else if (cs.intrigue >= cs.charisma) task = 'study'; else task = 'pacify';
        if (G.assignChar(st, civ, c.id, { type: 'task', id: task }).ok) used[c.id] = 1;
      });
    }
    function moveSettlers(st, civ) {
      var settlers = st.armies.filter(function (a) { return a.owner === civ.id && a.settler && !a.engineer; });
      settlers.forEach(function (a) {
        if (!G.getArmy(st, a.id)) return;
        if (G.canFoundCity(st, civ.id, a.tile)) { G.foundCity(st, civ, a); return; }
        if (a.mp <= 0) return;
        var sites = [];
        for (var i = 0; i < st.tiles.length; i++) {
          if (G.canFoundCity(st, civ.id, i) && !st.armies.some(function (x) { return x.tile === i; })) sites.push(i);
        }
        if (!sites.length) return;
        sites.sort(function (x, y) { return M.tileDist(st, a.tile, x) - M.tileDist(st, a.tile, y); });
        for (var si = 0; si < Math.min(6, sites.length); si++) {
          var pth = G.findPath(st, civ.id, a.tile, sites[si], { settler: true }); if (!pth || pth.path.length < 2) continue;
          var acc = 0, last = -1;
          for (var k = 1; k < pth.path.length; k++) { var c = G.stepMoveCost(st, pth.path[k - 1], pth.path[k], civ.id); if (!isFinite(c) || acc + c > a.mp) break; acc += c; last = k; }
          if (last < 0) continue;
          var rr = G.moveArmy(st, civ.id, a.id, pth.path[last]); if (!rr || !rr.ok) continue;
          var na = G.getArmy(st, a.id); if (na && G.canFoundCity(st, civ.id, na.tile)) G.foundCity(st, civ, na);
          return;
        }
      });
    }
    function recruit(st, civ, city, atWar) {
      var tpls = civ.templates.map(function (id) { return st.templates[id]; }).filter(function (t) { return t && G.templateAvailable(st, civ, t); });
      if (!tpls.length) return false;
      var inc = G.civIncome(st, civ);
      var scored = tpls.map(function (t) {
        var d = LC.deriveTemplate(t.comp);
        var cp = t.comp || {};
        var tot = (cp.infantry || 0) + (cp.archer || 0) + (cp.cavalry || 0) + (cp.heavy || 0);
        var cavShare = tot > 0 ? (cp.cavalry || 0) / tot : 0;
        var mv = (d.move || 3) + Math.round(cavShare * 2);
        var cost = Math.max(1, d.gold * 0.8 + d.manpower * 0.5);
        var sc = (d.atk * 1.15 + d.def) / cost * (mv >= 4 ? 1.55 : (mv >= 3 ? 1.10 : 0.55));
        return { t: t, d: d, sc: sc };
      }).sort(function (a, b) { return b.sc - a.sc; });
      var reserve = atWar ? CFG.reserve : CFG.peaceReserve;
      for (var i = 0; i < scored.length; i++) {
        var t2 = scored[i].t, d2 = scored[i].d;
        if (civ.gold < d2.gold + reserve || civ.manpower < d2.manpower) continue;
        // 第 4 轮改法：战时只要付得起就招（原来“入不敷出且现金<90”会把招兵卡死），和平期仍保留财政纪律。
        if (!atWar && inc.gold - d2.upkeep < -2 && civ.gold < 90) continue;
        if (G.queueDivision(st, civ, city.id, t2.id).ok) return true;
      }
      return false;
    }
    function cityTurn(st, civ, city) {
      if (!city || city.owner !== civ.id || city.kind === 'town') return;
      var myCities = citiesOf(st, civ);
      var setts = st.armies.filter(function (a) { return a.owner === civ.id && a.settler && !a.engineer; }).length + queuedSettlers(st, civ);
      var atWar = (civ.wars || []).some(function (id) { var o = G.getCiv(st, id); return o && o.alive; });
      // 第 5 轮回滚：战时跳过建筑/拓荒会让队列空转（第 4 轮实测金币堆到 1500+ 兵却没多），恢复第 3 轮的内政顺序。
      if (setts + myCities.length < CFG.maxCities && city.pop >= 4 && civ.gold >= 48) {
        if (G.queueSettler(st, civ, city.id).ok) return;
      }
      for (var i = 0; i < CFG.coreBuildings.length; i++) {
        var bid = CFG.coreBuildings[i];
        if (city.buildings.indexOf(bid) >= 0) continue;
        if (G.queueBuilding(st, civ, city.id, bid).ok) return;
      }
      recruit(st, civ, city, atWar);
    }

    // ---------- 外交：一次只打一家 ----------
    function diplomacy(st, civ) {
      if (S.targetCiv !== null && S.targetCiv !== undefined) {
        var t = G.getCiv(st, S.targetCiv);
        if (!t || !t.alive) S.targetCiv = null;
      }
      if (S.targetCiv === null || S.targetCiv === undefined) {
        var alive = st.civs.filter(function (o) { return o.alive && o.id !== civ.id; });
        if (!alive.length) return;
        // 第 4 轮改法：目标国＝城最多的那一家（滚雪球/文化胜利的源头，如 vdom 里 10~11 城的成周），同城数再看首都路近；
        // 上次按“首都最近”挑，结果一直陪玄梁/汝阴耗，放任成周一路吞到 11 城、125 年文化胜利。
        var myCap = G.getCity(st, civ.capitalCityId) || citiesOf(st, civ)[0];
        var capCost = function (o) {
          var oc = null;
          (st.originalCapitals || []).forEach(function (x) { if (x.civId === o.id) oc = G.getCity(st, x.cityId); });
          if (!oc) { var cs = citiesOf(st, o); oc = cs[0]; }
          if (!oc || !myCap) return 900;
          var pp = G.findPath(st, civ.id, myCap.tile, oc.tile, { assumeWar: o.id });
          return pp ? pp.cost : 500 + minCityDist(st, civ, o);
        };
        alive.sort(function (a, b) {
          var d = b.cities.length - a.cities.length;
          if (d !== 0) return d;
          return capCost(a) - capCost(b);
        });
        S.targetCiv = alive[0].id;
      }
      var myDiv = totalDiv(st, civ) + queuedDiv(st, civ);
      var ready = st.turn >= CFG.warYear && myDiv >= CFG.warDiv;
      // 对手胜利在望（文化/经济保持年数已攒到 2+）：不论目标国是谁，先宣战掐断它的保持年数。
      if (myDiv >= 40) {
        st.civs.forEach(function (o) {
          if (!o.alive || o.id === civ.id) return;
          if (civ.wars.indexOf(o.id) >= 0) return;
          if ((o.cultureVictoryHold || 0) >= 2 || (o.tradeVictoryHold || 0) >= 2) G.declareWar(st, civ.id, o.id, 'conquest');
        });
      }
      if (!ready) return;
      if (civ.wars.indexOf(S.targetCiv) >= 0) return;
      G.declareWar(st, civ.id, S.targetCiv, 'conquest');
    }

    // ---------- 军事 ----------
    function stepToward(st, civ, army, destTile, merge) {
      if (!army || army.mp <= 0 || army.tile === destTile) return false;
      var pth = G.findPath(st, civ.id, army.tile, destTile, {});
      if (!pth || pth.path.length < 2) return false;
      var acc = 0, last = 0;
      for (var i = 1; i < pth.path.length; i++) {
        var c = G.stepMoveCost(st, pth.path[i - 1], pth.path[i], civ.id);
        if (!isFinite(c) || acc + c > army.mp) break;
        acc += c; last = i;
      }
      if (last === 0) return false;
      var dest = pth.path[last];
      var rr = G.moveArmy(st, civ.id, army.id, dest, merge ? { merge: true } : {});
      return !!(rr && rr.ok);
    }
    function gather(st, civ) {
      var all = fieldArmies(st, civ).filter(function (a) { return a.__sRole !== 'garrison'; });
      if (all.length <= 1) return;
      all.sort(function (a, b) { return b.divisions.length - a.divisions.length; });
      var main = all[0];
      for (var i = 1; i < all.length; i++) {
        var a = all[i]; if (!G.getArmy(st, a.id) || a.mp <= 0) continue;
        if (a.tile === main.tile || M.tileDist(st, a.tile, main.tile) === 1) { G.mergeArmies(st, civ.id, a.id, main.id); continue; }
        var pp = G.findPath(st, civ.id, a.tile, main.tile, {});
        if (pp && pp.cost <= a.mp) { G.moveArmy(st, civ.id, a.id, main.tile, { merge: true }); continue; }
        stepToward(st, civ, a, main.tile, false);
      }
    }
    // 驻军：每座城留 garrison 师（新兵会并入驻军 → 超过的部分拆成预备队去汇合主力）
    function splitExcess(st, civ, g) {
      if (!g || g.divisions.length <= CFG.garrison) return null;
      var extra = g.divisions.splice(CFG.garrison, g.divisions.length - CFG.garrison);
      var na = G._internal.newArmy(st, civ.id, g.tile);
      na.divisions = extra; na.__sRole = 'reserve'; na.mp = G.maxArmyMP(st, na);
      return na;
    }
    function ensureGarrisons(st, civ) {
      if (CFG.garrison <= 0) return;
      // 城丢了以后，原驻军会被 relocateArmy 并到别的城：把这种“名不副实”的守军恢复为预备队，否则它永远不参战。
      fieldArmies(st, civ).forEach(function (a) {
        if (a.__sRole !== 'garrison') return;
        var gc = a.__sCity ? G.getCity(st, a.__sCity) : null;
        if (!gc || gc.owner !== civ.id || gc.tile !== a.tile) a.__sRole = 'reserve';
      });
      var atWar = (civ.wars || []).some(function (id) { var o = G.getCiv(st, id); return o && o.alive; });
      citiesOf(st, civ).forEach(function (city) {
        var here = fieldArmies(st, civ).filter(function (a) { return a.tile === city.tile; });
        var garr = here.filter(function (a) { return a.__sRole === 'garrison' && a.__sCity === city.id; })[0] || null;
        // 第 5 轮回滚：第 4 轮把战时超编驻军攒成 8 师“波次军团”的改法失败——兵力被切成一堆 8 师小股，被 AI 50~60 师主力逐个吃掉。
        // 恢复第 3 轮做法：超编就拆出预备队去汇合主力，把拳头攒大。
        if (garr) { if (garr.divisions.length > CFG.garrison) splitExcess(st, civ, garr); return; }
        var need = CFG.garrison;
        for (var i = 0; i < here.length && need > 0; i++) {
          var a = here[i];
          if (a.__sRole === 'fist') continue;
          var spare = (a.__sRole === 'corps') ? a.divisions.length - (CFG.minCorps + 1) : a.divisions.length;
          if (spare <= 0) continue;
          var take = Math.min(spare, need);
          var picked = a.divisions.splice(a.divisions.length - take, take);
          if (!garr) {
            garr = G._internal.newArmy(st, civ.id, city.tile);
            garr.divisions = picked; garr.__sRole = 'garrison'; garr.__sCity = city.id; garr.mp = 0;
          } else { garr.divisions = garr.divisions.concat(picked); }
          need -= take;
          if (!a.divisions.length) G._internal.removeArmy(st, a);
        }
      });
    }
    function ensureStructure(st, civ) {
      var combat = fieldArmies(st, civ).filter(function (a) { return a.__sRole !== 'garrison'; });
      if (!combat.length) return null;
      combat.forEach(function (a) { if (a.__sRole !== 'fist' && a.__sRole !== 'corps') a.__sRole = 'reserve'; });
      var fist = combat.filter(function (a) { return a.__sRole === 'fist'; })[0] || null;
      var largest = combat.slice().sort(function (a, b) { return b.divisions.length - a.divisions.length; })[0];
      if (!fist || fist.divisions.length < largest.divisions.length) {
        combat.forEach(function (a) { if (a.__sRole === 'fist' && a !== largest) a.__sRole = 'corps'; });
        largest.__sRole = 'fist';
        fist = largest;
      }
      combat.forEach(function (a) { if (a !== fist && a.__sRole === 'corps' && a.divisions.length < 3) a.__sRole = 'reserve'; });
      var atWar = (civ.wars || []).some(function (id) { var o = G.getCiv(st, id); return o && o.alive; });
      if (atWar) {
        var guard = 0;
        while (guard++ < 20) {
          var nCorps = combat.filter(function (a) { return a.__sRole === 'corps' && G.getArmy(st, a.id); }).length;
          if (nCorps >= CFG.maxCorps) break;
          fist = G.getArmy(st, fist.id); if (!fist) break;
          if (fist.divisions.length < CFG.fistSize + CFG.corpsSize) break;
          var picked = fist.divisions.splice(fist.divisions.length - CFG.corpsSize, CFG.corpsSize);
          var na = G._internal.newArmy(st, civ.id, fist.tile);
          na.divisions = picked; na.__sRole = 'corps';
          na.mp = G.maxArmyMP(st, na);
          combat.push(na);
        }
      }
      return fist;
    }
    function reserveTurn(st, civ, a, fist) {
      if (!fist || fist.id === a.id || !G.getArmy(st, fist.id) || a.mp <= 0) return;
      if (a.tile === fist.tile || M.tileDist(st, a.tile, fist.tile) === 1) { G.mergeArmies(st, civ.id, a.id, fist.id); return; }
      stepToward(st, civ, a, fist.tile, false);
    }
    function chooseTactic(st, civ, army, city) {
      var pvS = G.previewAttack(st, civ.id, army.id, city.tile, 'steady', 'heyi');
      if (pvS.ok && pvS.kind === 'city' && pvS.winProb >= 0.86) return 'steady';
      var pvA = G.previewAttack(st, civ.id, army.id, city.tile, 'assault', 'heyi');
      if (pvA.ok && pvA.kind === 'city' && pvA.winProb >= 0.62) return 'assault';
      var pvF = G.previewAttack(st, civ.id, army.id, city.tile, 'flank', 'heyi');
      if (pvF.ok && pvF.kind === 'city' && pvF.winProb >= 0.62) return 'flank';
      return null;
    }
    function pickGoal(st, civ, army, used, warSet) {
      var best = null;
      var pass, ci;
      for (pass = 0; pass < 2; pass++) {
        for (ci = 0; ci < st.cities.length; ci++) {
          var c = st.cities[ci];
          if (!c || c.owner === null || c.owner === undefined || c.owner === civ.id) continue;
          if (!warSet[c.owner]) continue;
          if (used[c.id]) continue;
          if (S.black[c.id] && st.turn < S.black[c.id]) continue;
          if (pass === 0 && !G.hasSeen(st, civ.id, c.tile)) continue;
          var pth = G.findPath(st, civ.id, army.tile, c.tile, {});
          if (!pth) continue;
          var tac = chooseTactic(st, civ, army, c);
          if (!tac) continue;
          if (!best || pth.cost < best.d) best = { c: c, d: pth.cost };
        }
        if (best) break;
      }
      return best ? best.c : null;
    }
    function corpsTurn(st, civ, a, fist, used, warSet) {
      if (!G.getArmy(st, a.id) || a.mp <= 0) return;
      if (a.divisions.length < 3) {
        if (fist && G.getArmy(st, fist.id) && fist.id !== a.id) {
          if (a.tile === fist.tile || M.tileDist(st, a.tile, fist.tile) === 1) G.mergeArmies(st, civ.id, a.id, fist.id);
          else stepToward(st, civ, a, fist.tile, false);
        }
        return;
      }
      var g = a.__sGoal ? G.getCity(st, a.__sGoal) : null;
      if (g && (g.owner === civ.id || g.owner === null || g.owner === undefined || !warSet[g.owner] || used[g.id])) { g = null; a.__sGoal = null; }
      if (!g) {
        g = pickGoal(st, civ, a, used, warSet);
        if (g) { a.__sGoal = g.id; a.__sStuck = 0; }
      }
      if (!g) {
        if (fist && G.getArmy(st, fist.id) && fist.id !== a.id) {
          if (a.tile === fist.tile || M.tileDist(st, a.tile, fist.tile) === 1) G.mergeArmies(st, civ.id, a.id, fist.id);
          else stepToward(st, civ, a, fist.tile, false);
        }
        return;
      }
      used[g.id] = 1;
      var pth = G.findPath(st, civ.id, a.tile, g.tile, {});
      if (pth && pth.cost <= a.mp) {
        var tac = chooseTactic(st, civ, a, g);
        if (tac) {
          var res = G.moveArmy(st, civ.id, a.id, g.tile, { tactic: tac, formation: 'heyi' });
          window.__sLast = { kind: 'siege', ok: !!(res && res.ok), msg: res && res.msg, dest: g.tile, tac: tac, target: g.name };
          a.__sStuck = 0;
          return;
        }
      }
      var moved = stepToward(st, civ, a, g.tile, false);
      if (moved) {
        window.__sLast = { kind: 'march', ok: true, dest: g.tile, target: g.name };
        a.__sStuck = 0;
      } else {
        a.__sStuck = (a.__sStuck || 0) + 1;
        if (a.__sStuck >= 4) { S.black[g.id] = st.turn + 10; a.__sGoal = null; a.__sStuck = 0; }
      }
    }
    function fistTurn(st, civ, fist, warSet) {
      var f = G.getArmy(st, fist.id); if (!f || f.mp <= 0) return;
      var i, e, pth, pv;
      // 1) 能一口吃掉的敌军野战军团：优先大股
      var best = null;
      for (i = 0; i < st.armies.length; i++) {
        e = st.armies[i];
        if (e.owner < 0 || e.owner === civ.id || !warSet[e.owner]) continue;
        if (e.settler || e.engineer || e.fleet || !e.divisions.length) continue;
        if (G.cityCenterAt(st, e.tile)) continue;
        pth = G.findPath(st, civ.id, f.tile, e.tile, {});
        if (!pth || pth.cost > f.mp) continue;
        pv = G.previewAttack(st, civ.id, f.id, e.tile, 'assault', 'heyi');
        if (!pv.ok || pv.kind !== 'field' || pv.winProb < CFG.fieldWin) continue;
        var sc = e.divisions.length + pv.winProb * 20;
        if (!best || sc > best.sc) best = { e: e, sc: sc };
      }
      if (best) {
        var r = G.moveArmy(st, civ.id, f.id, best.e.tile, { tactic: 'assault', formation: 'heyi' });
        window.__sLast = { kind: 'field', ok: !!(r && r.ok), msg: r && r.msg, dest: best.e.tile };
        return;
      }
      // 2) 追猎：战场上的敌军军团（≥ huntDiv 师）
      var prey = null;
      for (i = 0; i < st.armies.length; i++) {
        e = st.armies[i];
        if (e.owner < 0 || e.owner === civ.id || !warSet[e.owner]) continue;
        if (e.settler || e.engineer || e.fleet || e.divisions.length < CFG.huntDiv) continue;
        if (G.cityCenterAt(st, e.tile)) continue;
        pth = G.findPath(st, civ.id, f.tile, e.tile, {});
        if (!pth) continue;
        if (!prey || pth.cost < prey.cost) prey = { e: e, cost: pth.cost };
      }
      if (prey) {
        if (prey.cost <= f.mp) {
          var r2 = G.moveArmy(st, civ.id, f.id, prey.e.tile, { tactic: 'assault', formation: 'heyi' });
          window.__sLast = { kind: 'field-force', ok: !!(r2 && r2.ok), msg: r2 && r2.msg, dest: prey.e.tile };
        } else {
          if (stepToward(st, civ, f, prey.e.tile, false)) window.__sLast = { kind: 'hunt', ok: true, dest: prey.e.tile };
        }
        return;
      }
      // 3) 没有野战目标：找一座城去啃（能打的里守军最厚的优先；都打不过就扑向胜率最高的硬骨头等军团削守军）
      var tgt = null, fallback = null;
      for (i = 0; i < st.cities.length; i++) {
        var c = st.cities[i];
        if (!c || c.owner === null || c.owner === undefined || c.owner === civ.id || !warSet[c.owner]) continue;
        pth = G.findPath(st, civ.id, f.tile, c.tile, {});
        if (!pth) continue;
        var tac = chooseTactic(st, civ, f, c);
        var pv2 = G.previewAttack(st, civ.id, f.id, c.tile, 'steady', 'heyi');
        var win = (pv2.ok && pv2.winProb) ? pv2.winProb : 0;
        var def = (pv2.ok && pv2.city) ? (pv2.city.armyDef || 0) : 0;
        if (tac) {
          var sco = (def >= 250 ? 500 : 0) + win * 50 - pth.cost;
          if (!tgt || sco > tgt.sc) tgt = { c: c, sc: sco, cost: pth.cost, tac: tac };
        } else if (win >= 0.40) {
          var scf = win * 100 - pth.cost;
          if (!fallback || scf > fallback.sc) fallback = { c: c, sc: scf, cost: pth.cost, tac: null };
        }
      }
      if (!tgt) tgt = fallback;
      S.lastFistDbg = 'tgt=' + (tgt ? tgt.c.name + '/cost' + Math.round(tgt.cost * 10) / 10 + '/tac' + tgt.tac : 'none') + ' mp' + f.mp;
      if (!tgt) return;
      if (tgt.tac && tgt.cost <= f.mp) {
        var r3 = G.moveArmy(st, civ.id, f.id, tgt.c.tile, { tactic: tgt.tac, formation: 'heyi' });
        window.__sLast = { kind: 'siege', ok: !!(r3 && r3.ok), msg: r3 && r3.msg, dest: tgt.c.tile, tac: tgt.tac, target: tgt.c.name };
      } else {
        if (stepToward(st, civ, f, tgt.c.tile, false)) window.__sLast = { kind: 'fist-march', ok: true, dest: tgt.c.tile, target: tgt.c.name };
      }
      f.__sGoal = tgt.c.id;
    }
    // 主力是否贴着脸有仗可打（相邻的敌军军团或敌城）
    function adjacentFoe(st, civ, fist, warSet) {
      var nb = M.neighborsOfTile(st, fist.tile);
      for (var i = 0; i < st.armies.length; i++) {
        var e = st.armies[i];
        if (e.owner < 0 || e.owner === civ.id || !warSet[e.owner] || !e.divisions.length || e.settler) continue;
        if (nb.indexOf(e.tile) >= 0 || e.tile === fist.tile) return true;
      }
      for (var j = 0; j < st.cities.length; j++) {
        var c = st.cities[j];
        if (!c || c.owner === null || c.owner === undefined || c.owner === civ.id || !warSet[c.owner]) continue;
        if (nb.indexOf(c.tile) >= 0 || c.tile === fist.tile) return true;
      }
      return false;
    }
    function military(st, civ) {
      var bots = (window.__bot = window.__bot || {});
      window.__sLast = null;
      var warSet = {};
      var atWar = false;
      (civ.wars || []).forEach(function (id) { var o = G.getCiv(st, id); if (o && o.alive) { warSet[id] = 1; atWar = true; } });
      var hasEng = (civ.techs || []).indexOf('engineering') >= 0;
      fieldArmies(st, civ).forEach(function (a) { if (hasEng && a.doctrine !== 'siege') G.setDoctrine(st, civ.id, a.id, 'siege'); });
      ensureGarrisons(st, civ);
      var fist = ensureStructure(st, civ);
      if (!atWar) {
        gather(st, civ);
        bots.mode = 'build'; bots.targetId = null; bots.corps = 0;
        window.__botLast = window.__sLast;
        return;
      }
      var used = {};
      var combat = fieldArmies(st, civ).filter(function (a) { return a.__sRole !== 'garrison'; });
      var reserves = combat.filter(function (a) { return a.__sRole === 'reserve'; });
      reserves.forEach(function (a) { reserveTurn(st, civ, a, fist); });
      var corps = combat.filter(function (a) { return a.__sRole === 'corps'; });
      corps.sort(function (a, b) { return b.divisions.length - a.divisions.length; });
      corps.forEach(function (a) { corpsTurn(st, civ, a, fist, used, warSet); });
      // 预备队已跟到 8 格内：主力原地等 1~3 年让他们并进来（否则主力一直走、预备队永远追不上，兵越打越散）。
      var hold = false;
      if (fist && G.getArmy(st, fist.id)) {
        var rd = 0, rmin = 999;
        reserves.forEach(function (a) { var ar = G.getArmy(st, a.id); if (!ar) return; rd += ar.divisions.length; var dd = M.tileDist(st, ar.tile, fist.tile); if (dd < rmin) rmin = dd; });
        var cand = rd >= 3 && rmin <= 8 && !adjacentFoe(st, civ, G.getArmy(st, fist.id), warSet);
        // 最多原地等 5 年；等不到就照打，避免“永远等预备队”的死锁。
        if (cand) { bots.holdFor = (bots.holdFor || 0) + 1; hold = bots.holdFor <= 5; if (!hold) bots.holdFor = 0; }
        else { bots.holdFor = 0; hold = false; }
        if (hold) bots.wait = (bots.wait || 0) + 1;
      }
      if (fist && !hold) fistTurn(st, civ, fist, warSet);
      var tid = null;
      combat.forEach(function (a) { if (!tid && a.__sGoal && G.getCity(st, a.__sGoal)) tid = a.__sGoal; });
      if (!tid && fist && G.getArmy(st, fist.id) && fist.__sGoal) tid = fist.__sGoal;
      bots.mode = 'war';
      bots.corps = corps.length;
      bots.fistDiv = fist ? fist.divisions.length : 0;
      bots.targetId = tid;
      bots.roles = fieldArmies(st, civ).map(function (a) {
        var gg = a.__sGoal ? G.getCity(st, a.__sGoal) : null;
        return a.__sRole + ':' + a.divisions.length + ':mp' + a.mp + (gg ? '>' + gg.name + (gg.owner === civ.id ? '(own)' : '') : '') + (hold && fist && a.id === fist.id ? '[HOLD]' : '');
      }).join(' | ');
      if (fist && G.getArmy(st, fist.id)) {
        bots.dbg = reserves.map(function (a) {
          var ar = G.getArmy(st, a.id); if (!ar) return a.id + ':gone';
          var pth = G.findPath(st, civ.id, ar.tile, fist.tile, {});
          return a.id + ':d' + ar.divisions.length + ':tile' + ar.tile + ':fist' + fist.tile + ':dist' + M.tileDist(st, ar.tile, fist.tile) + ':' + (pth ? 'cost' + Math.round(pth.cost * 10) / 10 + ':mp' + ar.mp : 'nopath');
        }).join(' || ');
      }
      window.__botLast = window.__sLast;
      bots.fistDbg = S.lastFistDbg || '';
    }

    // ---------- 事件选择 ----------
    window.__bestEventChoice = function () {
      var st = LC.state; if (!st || !st.pendingEvent) return 0;
      var ev = C.EVENT_BY_ID[st.pendingEvent]; if (!ev) return 0;
      var civ = st.civs[st.playerCiv], r = G.getRuler(st, civ), rs = G.charStats(st, r);
      var best = 0, bv = -1e9;
      ev.choices.forEach(function (c, i) {
        var v;
        if (c.stat) { var pr = Math.max(0.08, Math.min(0.92, 0.40 + (rs[c.stat] - c.dc) * 0.055)); v = pr * val(c.success && c.success.effects) + (1 - pr) * val(c.failure && c.failure.effects); }
        else v = val(c.effects);
        if (v > bv) { bv = v; best = i; }
      });
      return best;
    };

    window.__playTurn = function () {
      var st = LC.state; if (!st) return;
      var civ = st.civs[st.playerCiv]; if (!civ || !civ.alive) return;
      chooseFocus(st, civ);
      chooseResearch(st, civ);
      assignCourt(st, civ);
      citiesOf(st, civ).forEach(function (city) { cityTurn(st, civ, city); });
      moveSettlers(st, civ);
      diplomacy(st, civ);
      military(st, civ);
    };
  };
})();
