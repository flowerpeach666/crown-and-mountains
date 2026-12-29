/* 王冠与山河 · 电脑对手与流寇（core） */
(function (root) {
  'use strict';
  var LC = root.LC = root.LC || {};
  var C = LC.C, R = LC.Rng, M = LC.Map, G = LC.Game;

  function aliveCivs(st) { return st.civs.filter(function (c) { return c.alive; }); }
  function civCities(st, civ) {
    var out = [];
    civ.cities.forEach(function (cid) { var c = G.getCity(st, cid); if (c) out.push(c); });
    return out;
  }
  function minCityDist(st, a, b) {
    var ca = civCities(st, a), cb = civCities(st, b), best = 999;
    ca.forEach(function (x) { cb.forEach(function (y) { var d = M.tileDist(st, x.tile, y.tile); if (d < best) best = d; }); });
    return best;
  }
  function weightedPick(st, items, weightFn) {
    var total = 0;
    items.forEach(function (it) { total += weightFn(it); });
    if (total <= 0) return items.length ? items[0] : null;
    var r = R.rand(st) * total;
    for (var i = 0; i < items.length; i++) { r -= weightFn(items[i]); if (r <= 0) return items[i]; }
    return items[items.length - 1];
  }

  // ---------- 国策 / 科技 ----------
  function aiChooseFocus(st, civ) {
    if (civ.focus) return;
    var avail = [];
    C.FOCUS_BRANCHES.forEach(function (b) {
      b.nodes.forEach(function (n) { if (G.focusState(st, civ, n) === 'available') avail.push(n); });
    });
    if (!avail.length) return;
    var ag = civ.ai.aggression, ex = civ.ai.expansion;
    var f = weightedPick(st, avail, function (n) {
      var w = 1;
      if (n.branchId === 'military') w *= 0.6 + ag * 1.3;
      else if (n.branchId === 'governance') w *= 1.0 + (1 - ag) * 0.4;
      else if (n.branchId === 'culture') w *= 0.8 + (1 - ex) * 0.3;
      else if (n.branchId === 'expansion') w *= 0.5 + ex;
      return w / (1 + n.cost * 0.05);
    });
    if (f) G.startFocus(st, civ, f.id);
  }
  function aiChooseTech(st, civ) {
    if (civ.research) return;
    var avail = C.TECHS.filter(function (t) { return G.techAvailable(civ, t); });
    if (!avail.length) return;
    var atWar = civ.wars.length > 0;
    var t = weightedPick(st, avail, function (t) {
      var w = 40 / (t.cost + 20);
      if (atWar) {
        var m = t.mods || {};
        if (m.armyAtkPct || m.armyDefPct || m.siegePct) w *= 1.7;
        if (t.unlock && (t.unlock.indexOf('heavy') >= 0 || t.unlock.indexOf('cavalry') >= 0)) w *= 1.3;
      }
      if (civ.ai.aggression > 0.5 && t.unlock && (t.unlock.indexOf('heavy') >= 0 || t.unlock.indexOf('cavalry') >= 0)) w *= 1.2;
      return w;
    });
    if (t) G.startResearch(st, civ, t.id);
  }

  // ---------- 生产 ----------
  // 0.7.26 B9 AI 兵力软上限：按城数与时代（AI 同规则不再无限滚兵；玩家无此上限，仍受军饷递增约束）
  // 0.7.31b 温和档：12+5城+4时代/上限60（1城17 / 7城终章60）——从过削的 20 回调，保留 AI 对等的下限
  function aiDivisionCap(st, civ) {
    var era = Math.min(4, Math.floor(((st.year || 1) - 1) / 40));
    return Math.min(60, 12 + (civ.cities || []).length * 5 + era * 4);
  }
  function aiChooseQueue(st, civ, city) {
    var atWar = civ.wars.length > 0;
    var inc = G.civIncome(st, civ);
    var settlers = 0, queuedSettlers = 0;
    st.armies.forEach(function (a) { if (a.owner === civ.id && a.settler) settlers++; });
    civ.cities.forEach(function (cid) {
      var c = G.getCity(st, cid); if (!c) return;
      c.queue.forEach(function (q) { if (q.kind === 'settler') queuedSettlers++; });
    });
    var tpls = civ.templates.map(function (id) { return st.templates[id]; }).filter(function (t) { return t && G.templateAvailable(st, civ, t); });
    function tryRecruit(buffer) {
      var curDivs = 0;
      st.armies.forEach(function (a) { if (a.owner === civ.id) curDivs += a.divisions.length; });
      civ.cities.forEach(function (cid) { var cc = G.getCity(st, cid); if (cc) cc.queue.forEach(function (q) { if (q.kind === 'division') curDivs++; }); });
      if (curDivs >= aiDivisionCap(st, civ)) return false;
      var opts = [];
      tpls.forEach(function (t) {
        var s = G.deriveTemplate(t.comp);
        if (civ.gold < s.gold + buffer || civ.manpower < s.manpower) return;
        // 财政纪律：和平时期不养会让自己破产的军队；战时才允许有限赤字
        if (inc.gold < 0 && !(atWar && civ.gold > 70)) return;
        if (inc.gold - s.upkeep < -2 && !(atWar && civ.gold > 100)) return;
        opts.push({ tpl: t, s: s, val: (s.atk + s.def) / (s.gold * 0.8 + s.manpower * 0.8 + s.prod * 0.5 + 1) });
      });
      if (!opts.length) return false;
      opts.sort(function (a, b) { return b.val - a.val; });
      var pick = opts[R.randInt(st, Math.min(opts.length, 2))];
      return G.queueDivision(st, civ, city.id, pick.tpl.id).ok;
    }
    // 拓荒：和平时期的首要事务
    if (!atWar && city.pop >= 3 && civ.gold >= 30 && queuedSettlers + settlers < 2 &&
        civ.cities.length + queuedSettlers + settlers < 6 && R.chance(st, 0.40 + civ.ai.expansion * 0.3)) {
      if (G.queueSettler(st, civ, city.id).ok) return;
    }
    // 0.6.3-fix 工程队：有未开发的资源点时，偶尔征募一队去修专属改良（冶铁场/军马场/盐井/官仓/书院）
    if (!atWar && city.pop >= 3 && city.kind !== 'town' && civ.gold >= 45 && R.chance(st, 0.18)) {
      var hasEng = false, queuedEng = false;
      st.armies.forEach(function (a) { if (a.owner === civ.id && a.engineer) hasEng = true; });
      civ.cities.forEach(function (cid) { var c2 = G.getCity(st, cid); if (c2) c2.queue.forEach(function (q) { if (q.kind === 'engineer') queuedEng = true; }); });
      var hasResTarget = false;
      for (var ti = 0; ti < st.tiles.length && !hasResTarget; ti++) {
        var tt = st.tiles[ti];
        if (tt.owner === civ.id && tt.feature && !tt.improvement && aiEngineerImpFor(tt.feature) && !G.cityCenterAt(st, ti)) hasResTarget = true;
      }
      if (!hasEng && !queuedEng && hasResTarget) { if (G.queueEngineer(st, civ, city.id).ok) return; }
    }
    // 0.7.27 Phase2 AI 海权：有港口与航海术时造 1~2 艘战船（不挤占主力征募；战时可低门槛补船）
    if (city.buildings.indexOf('port') >= 0 && (civ.techs || []).indexOf('navigation') >= 0 && city.queue.length < 4) {
      var navyQ = 0;
      civ.cities.forEach(function (cid) { var c2 = G.getCity(st, cid); if (c2) c2.queue.forEach(function (q) { if (q.kind === 'warship') navyQ++; }); });
      if ((civ.navy || 0) + navyQ < 2 && civ.gold >= (atWar ? 12 : 45) && R.chance(st, 0.32)) { if (G.queueShip(st, civ, city.id).ok) return; }
    }
    // 奇观争夺：和平、有闲钱时偶尔抢一座世界奇观（0.7.31b 温和档：取消每国 ≤2 的硬上限，只保留概率 0.24→0.12、门槛 60→120）
    if (!atWar && city.pop >= 4 && civ.gold >= 120 && R.chance(st, 0.12)) {
      var aw = C.WONDERS.filter(function (w) { return G.wonderBuildable(st, civ, city, w).ok; });
      if (aw.length) {
        var ww = R.pick(st, aw), wsites = G.wonderSites(st, civ, city, ww);
        if (wsites.length) { var wti = R.pick(st, wsites); if (G.queueWonder(st, civ, city.id, ww.id, wti).ok) return; }
      }
    }
    var missing = C.BUILDINGS.filter(function (b) {
      if (city.buildings.indexOf(b.id) >= 0) return false;
      if (b.req && civ.techs.indexOf(b.req) < 0) return false;
      for (var i = 0; i < city.queue.length; i++) if (city.queue[i].kind === 'building' && city.queue[i].id === b.id) return false;
      return true;
    });
    if (atWar) {
      if (tryRecruit(4)) {
        if (civ.gold > 110 && civ.manpower > 20 && city.queue.length < 4) tryRecruit(60);
        return;
      }
      if (missing.length) {
        var mb = weightedPick(st, missing, function (b) { return 1 / (10 + b.cost); });
        if (mb && G.queueBuilding(st, civ, city.id, mb.id).ok) return;
      }
      tryRecruit(0);
      return;
    }
    if (missing.length) {
      // 富裕时和平年代也要扩军，避免国库只进不出
      if (inc.gold > 5 && civ.gold > 70 && R.chance(st, 0.45) && tryRecruit(30)) return;
      missing.sort(function (a, b) { return a.cost - b.cost; });
      var top = missing.slice(0, Math.min(4, missing.length));
      var b = R.pick(st, top);
      if (G.queueBuilding(st, civ, city.id, b.id).ok) return;
    }
    if (!tryRecruit(24)) {
      // 钱不够招兵：若还有别的建筑可建则建，否则空置攒钱
    }
  }

  // ---------- 外交 ----------
  // 0.4.3：宣战前先确认至少有一支战兵军团能走到目标国家的城市（目标国领土按「已交战」放行）
  function warReachable(st, civ, other) {
    var armies = st.armies.filter(function (a) { return a.owner === civ.id && !a.settler && !a.engineer && a.divisions.length; });
    var cities = civCities(st, other);
    for (var i = 0; i < armies.length; i++) {
      for (var j = 0; j < cities.length; j++) {
        if (G.findPath(st, civ.id, armies[i].tile, cities[j].tile, { assumeWar: other.id })) return true;
      }
    }
    return false;
  }
  function aiDiplomacy(st, civ) {
    if (st.turn < 5) return;
    var myP = G.civMilitaryPower(st, civ);
    // 0.5.0：已排定的宣战计划（先下边报，1~2 年后才真正宣战）
    civ.warPlan = civ.warPlan || {};
    Object.keys(civ.warPlan).forEach(function (tid) {
      var target = Number(tid), tgt = G.getCiv(st, target);
      if (!tgt || !tgt.alive || civ.wars.indexOf(target) >= 0) { delete civ.warPlan[tid]; return; }
      if (st.turn >= civ.warPlan[tid]) {
        delete civ.warPlan[tid];
        if (civ.truceUntil && civ.truceUntil[target] && st.turn < civ.truceUntil[target]) return;
        // 0.7.27 Phase2：AI 按局势选战争目标（失地被占→夺都；实力不足→索贡；否则拓土）
        var goal = 'conquest';
        var mpNow = G.civMilitaryPower(st, civ), tpNow = G.civMilitaryPower(st, tgt);
        if (st.originalCapitals && st.originalCapitals.some(function (o) { var cc = G.getCity(st, o.cityId); return o.civId === civ.id && cc && cc.owner === target; })) goal = 'capital';
        else if (mpNow < tpNow * 1.25) goal = 'tribute';
        G.declareWar(st, civ.id, target, goal);
      }
    });
    // 宣战机会（0.5.0：年份分层；宣战前 1~2 年下边报，不立即开战；军力悬殊时改为索贡）
    if (civ.wars.length === 0 && Object.keys(civ.warPlan).length === 0) {
      // 0.7.3 提高 AI 开战倾向：年代权重上调、距离放宽、军力门槛降低、宣战概率基数上调
      var era = st.year <= 50 ? 0.85 : (st.year <= 120 ? 1.4 : 2.0);
      var targets = [];
      aliveCivs(st).forEach(function (o) {
        if (o.id === civ.id) return;
        if (civ.allies && civ.allies.indexOf(o.id) >= 0) return; // 0.7.2 不向盟友宣战
        if (o.id === st.playerCiv && st.turn < 10) return; // 新手保护期：十年内不主动向玩家宣战
        if (civ.truceUntil && civ.truceUntil[o.id] && st.turn < civ.truceUntil[o.id]) return; // 停战冷却
        if (!civCities(st, o).some(function (c) { return G.hasSeen(st, civ.id, c.tile); })) return;
        var d = minCityDist(st, civ, o);
        if (d > 10) return;
        var rel = (civ.rel[o.id] || 0);
        if (rel > 12) return;
        var theirs = G.civMilitaryPower(st, o);
        if (myP > theirs * 0.92 + 2 && warReachable(st, civ, o)) targets.push({ o: o, rel: rel, theirs: theirs });
      });
      if (targets.length) {
        var pick = targets[Math.min(targets.length - 1, R.randInt(st, targets.length))];
        if (pick.o.id === st.playerCiv && myP > pick.theirs * 2 + 10) {
          // 大国对弱国：不直接开战，隔几年索贡一次（玩家可选择纳贡换 5 年停战，或拒绝）
          if (!civ.lastTributeTurn || st.turn - civ.lastTributeTurn >= 6) {
            if (R.chance(st, 0.35)) { civ.lastTributeTurn = st.turn; G.demandTribute(st, civ.id, pick.o.id); }
          }
        } else {
          var p = 0.11 * (0.4 + civ.ai.aggression) * (1 + Math.max(0, -pick.rel) / 60) * era;
          if (R.chance(st, p)) {
            civ.warPlan[pick.o.id] = st.turn + 1 + (st.turn % 2);
            if (pick.o.id === st.playerCiv) {
              var eta = civ.warPlan[pick.o.id] - st.turn;
              G.addLog(st, 'diplo', '【边报】' + civ.name + '在边境集结兵马，似有向我国用兵之意（约 ' + eta + ' 年后）。', st.playerCiv);
              G.notify(st, st.playerCiv, '【边报】' + civ.name + '在边境集结兵马，约 ' + eta + ' 年后可能对我国宣战，宜早作准备。');
            }
          }
        }
      }
    }
    // 0.7.2 AI 之间主动结盟（不与玩家自动结盟；玩家可在外交页提出）
    if (G.formAlliance && st.turn > 12 && (civ.allies || []).length < 2) {
      aliveCivs(st).forEach(function (o) {
        if (o.id === civ.id || o.id === st.playerCiv) return;
        if (civ.allies && civ.allies.indexOf(o.id) >= 0) return;
        if (civ.wars.indexOf(o.id) >= 0) return;
        if (o.allies && o.allies.length >= 2) return;
        var rel = ((civ.rel[o.id] || 0) + (o.rel[civ.id] || 0)) / 2;
        if (rel < 50) return;
        if (R.chance(st, 0.03)) G.formAlliance(st, civ.id, o.id);
      });
    }
    // 停战 / 求和（0.5.0：AI 对玩家的求和改为「求和提案」，由玩家决定；对 AI 仍直接议和）
    civ.wars.slice().forEach(function (enemyId) {
      var enemy = G.getCiv(st, enemyId);
      if (!enemy || !enemy.alive) return;
      var since = (civ.warSince && civ.warSince[enemyId]) || st.turn;
      var dur = st.turn - since;
      if (dur < 5) return;
      var myNow = G.civMilitaryPower(st, civ), theirNow = G.civMilitaryPower(st, enemy);
      // 0.7.24 战争疲劳：久战厌战同样会促成求和（厌战 ≥60 起）
      var weary = (typeof civ.warExhaustion === 'number') ? civ.warExhaustion : 0;
      var losing = myNow < theirNow * 0.7 || civ.stability < 25 || weary >= 60;
      var p = losing ? 0.22 : 0.035;
      if (weary >= 60) p = Math.max(p, 0.10 + (weary - 60) * 0.004);
      if (R.chance(st, p)) {
        if (enemyId === st.playerCiv) {
          st.peaceOffers = st.peaceOffers || [];
          if (!st.peaceOffers.some(function (o) { return o.civ === civ.id; })) {
            var tribute = (myNow > theirNow * 1.4) ? Math.min(150, Math.max(20, Math.round(enemy.gold * 0.2))) : 0;
            // 0.7.27 Phase2：AI 战败求和时愿割一城（须玩家军力压近其非都城），走玩家同一套割城规则
            var cedeId = null, cedeName = '';
            if (myNow < theirNow * 0.55 && G.cessionCandidates && R.chance(st, 0.45)) {
              var cnc = G.cessionCandidates(st, enemy, civ)[0];
              if (cnc) { cedeId = cnc.id; cedeName = cnc.name; }
            }
            st.peaceOffers.push({ civ: civ.id, year: st.year, tribute: tribute, cedeCityId: cedeId, cedeCityName: cedeName });
            G.notify(st, st.playerCiv, civ.name + '遣使求和' + (tribute > 0 ? '，要求赔款 ' + tribute + ' 金' : '') + (cedeId ? '，并愿割让 ' + cedeName : '') + '——请在弹窗或外交页回应。');
            G.addLog(st, 'diplo', civ.name + '遣使向我国求和' + (tribute > 0 ? '（索赔款 ' + tribute + ' 金）' : '') + (cedeId ? '（愿割 ' + cedeName + '）' : '') + '，待决。', st.playerCiv);
          }
        } else G.setPeace(st, civ.id, enemyId, false);
      }
    });
  }

  // ---------- 行军辅助 ----------
  // 0.4.3：「今年迈得过去」的路线——正常寻路的首步（或分段）消耗超过当年行军力时，
  // 改用只保留单步消耗 ≤ 当年行军力的边的路线，避免主力被一道 3 点消耗的格子永久卡死。
  function armyPath(st, civId, army, targetTile) {
    var path = G.findPath(st, civId, army.tile, targetTile, { fleet: !!army.fleet });
    if (path && path.cost > army.mp) {
      var slow = G.findPath(st, civId, army.tile, targetTile, { fleet: !!army.fleet, maxStep: army.mp });
      if (slow) path = slow;
    }
    return path;
  }
  function pathStep(st, civId, army, path, opts) {
    // 在本年行军力内尽量沿 path 前进；走到被占据的格（需战斗/合并）就停下
    var acc = 0, dest = army.tile, target = path[path.length - 1], prevIdx = army.tile;
    for (var i = 1; i < path.length; i++) {
      var idx = path[i];
      var c = G.stepMoveCost(st, prevIdx, idx, civId, !!army.fleet);
      if (!isFinite(c)) break;
      if (acc + c > army.mp) break;
      var occupied = false;
      for (var j = 0; j < st.armies.length; j++) if (st.armies[j].tile === idx && st.armies[j].id !== army.id) occupied = true;
      // 0.4.3：只有他国城中心算占位（与 findPath 的 occupantBlocks 一致）；己方城中心可以通行，不再卡在自己城门口
      var cc = G.cityCenterAt(st, idx);
      if (cc && cc.owner !== civId) occupied = true;
      if (occupied) {
        // 被占据格只有在它本身就是路径终点时才值得走（攻击/合并）
        if (idx === target) { dest = idx; acc += c; }
        break;
      }
      acc += c; dest = idx; prevIdx = idx;
    }
    if (dest === army.tile) return false;
    var res = G.moveArmy(st, civId, army.id, dest, opts);
    return !!(res && res.ok);
  }

  // 0.7.27 Phase2：AI 按邻接敌情自动切换防守方略/阵型（与玩家同一套方略与阵型）
  function aiStances(st, civ) {
    st.armies.forEach(function (army) {
      if (army.owner !== civ.id || army.settler || army.engineer || army.fleet || !army.divisions.length) return;
      var nbs = M.neighborsOfTile(st, army.tile);
      var enemyAtk = 0, enemyCityAdj = 0;
      st.armies.forEach(function (e) {
        if (!e.divisions.length || nbs.indexOf(e.tile) < 0) return;
        if (e.owner === -1 || (e.owner !== civ.id && civ.wars.indexOf(e.owner) >= 0)) enemyAtk += G.armyPower(st, e, 'atk', army.tile, G.compOf(st, army));
      });
      nbs.forEach(function (t) { var cc = G.cityCenterAt(st, t); if (cc && cc.owner !== civ.id && civ.wars.indexOf(cc.owner) >= 0) enemyCityAdj++; });
      var myDef = G.armyPower(st, army, 'def', army.tile, null);
      var cav = G.cavShareOf(st, army);
      var stance = 'steady', form = army.defFormation || '';
      if (enemyAtk > 0) {
        if (enemyAtk > myDef * 1.2) { stance = 'steady'; form = 'fangyuan'; }
        else if (myDef > enemyAtk * 1.35) { stance = cav >= 0.25 ? 'flank' : 'assault'; form = cav >= 0.25 ? 'heyi' : 'fengshi'; }
        else if (cav >= 0.25) { stance = 'flank'; form = ''; }
        else { stance = 'steady'; form = 'fangyuan'; }
      } else if (enemyCityAdj > 0) { stance = 'assault'; form = 'fengshi'; }
      G.setDefenseOrders(st, civ.id, army.id, stance, form);
    });
  }
  // 0.7.27 Phase2：AI 水师出海，驶到敌国港口旁执行封锁（复用玩家同一套封锁规则）
  function aiFleetTurn(st, civ, army) {
    if (!army.divisions.length) return;
    var cur = G.fleetBlockadeInfo ? G.fleetBlockadeInfo(st, army) : null;
    if (cur && cur.ports && cur.ports.length) return; // 已在封锁，原地驻守
    if (!civ.wars || !civ.wars.length) return;
    var targets = [];
    st.cities.forEach(function (c) {
      if (!c || civ.wars.indexOf(c.owner) < 0) return;
      if ((c.buildings || []).indexOf('port') < 0 || !G.cityHasCoast(st, c)) return;
      var cand = M.neighborsOfTile(st, c.tile).concat(c.tiles || []);
      cand.forEach(function (ti) {
        if (targets.indexOf(ti) >= 0) return;
        var tt = st.tiles[ti]; if (!tt) return;
        if (tt.terrain !== 'coast' && tt.terrain !== 'ocean') return;
        if (tt.owner !== null && tt.owner !== undefined && tt.owner !== civ.id && civ.wars.indexOf(tt.owner) < 0) return;
        if (st.armies.some(function (a) { return a.tile === ti && a.id !== army.id; })) return;
        targets.push(ti);
      });
    });
    if (!targets.length) return;
    var bestPath = null;
    for (var i = 0; i < targets.length; i++) {
      var p = G.findPath(st, civ.id, army.tile, targets[i], { fleet: true });
      if (p && (!bestPath || p.cost < bestPath.cost)) bestPath = p;
    }
    if (!bestPath) return;
    if (bestPath.cost <= army.mp) G.moveArmy(st, civ.id, army.id, bestPath.path[bestPath.path.length - 1]);
    else pathStep(st, civ.id, army, bestPath.path, {});
  }
  function aiArmyTurn(st, civ, army) {
    if (army.mp <= 0 || !army.divisions.length) return;
    // 0.7.26 B3：AI 军团按已研科技自动择定常设学说（与玩家同一套学说）
    if (!army.doctrine || army.doctrine === 'none') {
      var techs = civ.techs || [];
      if (techs.indexOf('engineering') >= 0) army.doctrine = 'siege';
      else if (techs.indexOf('iron') >= 0) army.doctrine = 'iron';
      else if (techs.indexOf('riding') >= 0) army.doctrine = 'horse';
      else if (techs.indexOf('bronze') >= 0) army.doctrine = 'arms';
    }
    if (civ.wars.length > 0) {
      // 先集中兵力：小股部队向主力靠拢会合
      var main = army;
      st.armies.forEach(function (a) {
        if (a.owner === civ.id && !a.settler && a.divisions.length > main.divisions.length) main = a;
      });
      if (main !== army && M.tileDist(st, army.tile, main.tile) <= 8) {
        var mp = G.findPath(st, civ.id, army.tile, main.tile, {});
        if (mp) {
          if (mp.cost <= army.mp) G.moveArmy(st, civ.id, army.id, main.tile, { merge: true });
          else pathStep(st, civ.id, army, mp.path, { merge: true });
          return;
        }
      }
      // 目标：距离最近的敌国城市（0.4.3：寻路改用 armyPath，可绕开一步走不动的格子）
      var enemyCities = [];
      civ.wars.forEach(function (eid) {
        var e = G.getCiv(st, eid); if (!e || !e.alive) return;
        civCities(st, e).forEach(function (c) { if (G.hasSeen(st, civ.id, c.tile)) enemyCities.push(c); });
      });
      if (!enemyCities.length) return;
      enemyCities.sort(function (a, b) { return M.tileDist(st, army.tile, a.tile) - M.tileDist(st, army.tile, b.tile); });
      for (var k = 0; k < Math.min(enemyCities.length, 6); k++) {
        var city = enemyCities[k];
        if (city.owner === civ.id) continue;
        var enemyCiv = G.getCiv(st, city.owner);
        if (!enemyCiv || !enemyCiv.alive) continue;
        var path = armyPath(st, civ.id, army, city.tile);
        if (!path) continue;
        if (path.cost <= army.mp) G.moveArmy(st, civ.id, army.id, city.tile);
        else pathStep(st, civ.id, army, path.path);
        return;
      }
      return;
    } else {
      // 和平时期：清剿近处流寇
      var target = null, bestD = 4;
      st.armies.forEach(function (a) {
        if (a.owner !== -1 || !G.canSee(st, civ.id, a.tile)) return;
        var d = M.tileDist(st, army.tile, a.tile);
        if (d <= bestD) { bestD = d; target = a; }
      });
      if (target) {
        var bp = G.findPath(st, civ.id, army.tile, target.tile, {});
        if (bp) {
          if (bp.cost <= army.mp) G.moveArmy(st, civ.id, army.id, target.tile);
          else pathStep(st, civ.id, army, bp.path);
        }
      }
    }
  }

  // 拓荒队：BFS 找最近的可建城无主地
  function aiSettlerTurn(st, civ, army) {
    if (G.canFoundCity(st, civ.id, army.tile)) { G.foundCity(st, civ, army); return; }
    if (army.mp <= 0) return;
    var n = st.cols * st.rows, prev = new Array(n), seen = new Array(n), q = [army.tile];
    for (var i = 0; i < n; i++) { prev[i] = -1; seen[i] = false; }
    seen[army.tile] = true;
    var goal = -1, head = 0;
    while (head < q.length && q.length < 160) {
      var u = q[head++];
      if (G.canFoundCity(st, civ.id, u) && G.hasSeen(st, civ.id, u)) { goal = u; break; }
      var ut = st.tiles[u];
      var dirs = (ut.r & 1) ? M.ODD_DIRS : M.EVEN_DIRS;
      for (var k = 0; k < 6; k++) {
        var nq = ut.q + dirs[k][0], nr = ut.r + dirs[k][1];
        if (!M.inBounds(st, nq, nr)) continue;
        var v = nr * st.cols + nq;
        if (seen[v]) continue;
        var vt = st.tiles[v];
        var ter = C.TERRAIN[vt.terrain];
        if (!ter.pass) continue;
        if (vt.owner !== null && vt.owner !== civ.id) continue;
        if (G.cityCenterAt(st, v)) continue;
        if (!isFinite(G.stepMoveCost(st, u, v, civ.id))) continue;
        var blocked = false;
        for (var j = 0; j < st.armies.length; j++) { var a = st.armies[j]; if (a.tile === v && a.id !== army.id) { blocked = true; break; } }
        if (blocked) continue;
        // 距离已有城市太近的格子不能建城，但可以穿过
        seen[v] = true; prev[v] = u; q.push(v);
      }
    }
    if (goal < 0) return;
    var path = [];
    for (var cur = goal; cur !== -1; cur = prev[cur]) path.push(cur);
    path.reverse();
    var acc = 0, dest = army.tile, prevIdx = army.tile;
    for (i = 1; i < path.length; i++) {
      var idx = path[i];
      var c = G.stepMoveCost(st, prevIdx, idx, civ.id);
      if (!isFinite(c)) break;
      if (acc + c > army.mp) break;
      acc += c; dest = idx; prevIdx = idx;
      if (G.canFoundCity(st, civ.id, idx) && i === path.length - 1) break;
    }
    if (dest !== army.tile) {
      G.moveArmy(st, civ.id, army.id, dest);
    }
    var a2 = G.getArmy(st, army.id);
    if (a2 && a2.tile === goal && G.canFoundCity(st, civ.id, a2.tile)) G.foundCity(st, civ, a2);
  }

  // ---------- 战俘 ----------
  function aiPrisoners(st) {
    st.civs.forEach(function (civ) {
      if (!civ.alive) return;
      if (civ.id === st.playerCiv) return;
      civ.prisoners.slice().forEach(function (pid) {
        var ch = st.chars[pid];
        if (!ch || !ch.alive || ch.prisonerOf !== civ.id) {
          civ.prisoners = civ.prisoners.filter(function (x) { return x !== pid; });
          return;
        }
        var home = G.getCiv(st, ch.civId);
        var val = G.ransomValue(st, ch);
        if (home && home.alive && home.gold >= val) {
          var res = G.releasePrisoner(st, civ, pid, { pay: true });
          if (res.ok && ch.civId === st.playerCiv) G.notify(st, st.playerCiv, ch.name + '被' + civ.name + '以 ' + val + ' 金赎回。');
        } else if (R.chance(st, 0.12)) {
          var res2 = G.releasePrisoner(st, civ, pid, {});
          if (res2.ok && ch.civId === st.playerCiv) G.notify(st, st.playerCiv, ch.name + '被' + civ.name + '释放。');
        }
      });
    });
  }

  // ---------- AI 主循环 ----------
  // 电脑也会授官、拜将：让文官治政、武将统兵（也让玩家有机会阵前俘将）
  function aiCourt(st, civ) {
    var court = G.getCourtiers(st, civ).filter(function (c) { return c.age >= 16; });
    var used = {};
    C.OFFICE_IDS.forEach(function (oid) {
      var holder = court.filter(function (c) { return c.office === oid; })[0];
      if (holder) { used[holder.id] = 1; return; }
      var cands = court.filter(function (c) { return !used[c.id] && !c.armyId && !c.office && !c.governs && !c.governsProv; });
      if (!cands.length) return;
      var stat = C.OFFICES[oid].stat;
      cands.sort(function (a, b) { return G.charStats(st, b)[stat] - G.charStats(st, a)[stat]; });
      if (G.charStats(st, cands[0])[stat] >= 5) {
        G.assignChar(st, civ, cands[0].id, { type: 'office', id: oid });
        used[cands[0].id] = 1;
      }
    });
    var armies = st.armies.filter(function (a) { return a.owner === civ.id && !a.settler; });
    armies.sort(function (a, b) { return b.divisions.length - a.divisions.length; });
    armies.forEach(function (a) {
      if (a.leaderId) return;
      var cands = court.filter(function (c) { return !used[c.id] && c.age >= 16 && !c.office && !c.armyId && !c.governs && !c.governsProv; });
      if (!cands.length) return;
      cands.sort(function (x, y) { return G.charStats(st, y).martial - G.charStats(st, x).martial; });
      G.assignChar(st, civ, cands[0].id, { type: 'army', id: a.id });
      used[cands[0].id] = 1;
    });
    // 余下的闲置朝臣外放为县令/太守
    var freeCities = st.cities.filter(function (c) { return c.owner === civ.id && !c.governorId; });
    freeCities.sort(function (a, b) { return b.pop - a.pop; });
    freeCities.forEach(function (c) {
      var cands = court.filter(function (x) { return !used[x.id] && x.age >= 16 && !x.office && !x.armyId && !x.governs && !x.governsProv; });
      if (!cands.length) return;
      cands.sort(function (x, y) {
        var a = G.charStats(st, x), b = G.charStats(st, y);
        return (b.stewardship + b.charisma * 0.5) - (a.stewardship + a.charisma * 0.5);
      });
      G.assignChar(st, civ, cands[0].id, { type: 'post', id: c.id });
      used[cands[0].id] = 1;
    });
    // 0.7.1 省总督：余下闲臣外放无总督的省
    if (G.ensureProvinceState && G.setProvinceGovernor) {
      G.ensureProvinceState(st);
      st.provinces.forEach(function (p) {
        if (p.owner !== civ.id || p.governorId) return;
        var pc = court.filter(function (x) { return !used[x.id] && x.age >= 16 && !x.office && !x.armyId && !x.governs && !x.governsProv && !x.task; });
        if (!pc.length) return;
        pc.sort(function (x, y) { return G.charStats(st, y).stewardship - G.charStats(st, x).stewardship; });
        var pr = G.setProvinceGovernor(st, civ.id, p.id, pc[0].id);
        if (pr && pr.ok) used[pc[0].id] = 1;
      });
    }
    // 仍闲置的朝臣派朝臣任务（督造/通商/兴学/招抚）
    court.forEach(function (c) {
      if (used[c.id] || c.office || c.armyId || c.governs || c.governsProv || c.task) return;
      var s = G.charStats(st, c);
      var task;
      if (s.stewardship >= s.intrigue && s.stewardship >= s.charisma) task = s.stewardship >= 7 ? 'works' : 'trade';
      else if (s.intrigue >= s.charisma) task = 'study';
      else task = 'pacify';
      if (G.assignChar(st, civ, c.id, { type: 'task', id: task }).ok) used[c.id] = 1;
    });
  }
  // ---------- 0.6.3-fix 资源经营 ----------
  // 资源点对应的专属改良（imp.feature === 资源地貌）
  function aiEngineerImpFor(feature) {
    for (var id in C.IMPROVEMENTS) { var imp = C.IMPROVEMENTS[id]; if (imp && imp.feature === feature) return id; }
    return null;
  }
  // 工程队：去本国资源点修专属改良
  function aiEngineerTurn(st, civ, army) {
    if (!army.engineer || army.owner !== civ.id) return;
    var t = st.tiles[army.tile];
    var here = (t && t.owner === civ.id && !G.cityCenterAt(st, army.tile) && t.feature && !t.improvement) ? aiEngineerImpFor(t.feature) : null;
    if (here && G.improvementAllowed(t, here) && civ.gold >= (C.IMPROVEMENTS[here].cost || 0)) {
      if (G.buildImprovement(st, civ, army, here).ok) return;
    }
    if (army.mp <= 0) return;
    var best = null, bd = 999;
    for (var i = 0; i < st.tiles.length; i++) {
      var tt = st.tiles[i];
      if (!tt || tt.owner !== civ.id || tt.improvement || !tt.feature) continue;
      var imp = aiEngineerImpFor(tt.feature); if (!imp || !G.improvementAllowed(tt, imp)) continue;
      if (G.cityCenterAt(st, i)) continue;
      var d = M.tileDist(st, army.tile, i);
      if (d < bd) { bd = d; best = i; }
    }
    if (best === null) return;
    var path = G.findPath(st, civ.id, army.tile, best, { settler: true });
    if (!path) return;
    if (path.cost <= army.mp) {
      G.moveArmy(st, civ.id, army.id, best);
      var a2 = G.getArmy(st, army.id);
      if (a2 && a2.tile === best) {
        var t2 = st.tiles[best], imp2 = t2 && t2.feature ? aiEngineerImpFor(t2.feature) : null;
        if (imp2 && !t2.improvement && civ.gold >= (C.IMPROVEMENTS[imp2].cost || 0)) G.buildImprovement(st, civ, a2, imp2);
      }
    } else pathStep(st, civ.id, army, path.path);
  }
  // 军粮比例与资源贸易：库存偏高时卖出余量换金；军粮比例随余粮与军需微调
  function aiManageStrategic(st, civ) {
    if (!G.strategicSummary || !G.sellStrategic) return;
    var sm = G.strategicSummary(st, civ);
    var grain = sm.rows.grain;
    if (grain) {
      var r = civ.grainRatio === undefined ? 0.3 : civ.grainRatio;
      var cap = grain.cap || 60;
      if (grain.stock > cap * 0.72) r -= 0.1;
      else if (grain.stock < cap * 0.28 || grain.prod < grain.use) r += 0.1;
      r = Math.max(0.1, Math.min(C.GRAIN_RATIO_MAX || 0.8, Math.round(r * 10) / 10));
      if (r !== civ.grainRatio) G.setGrainRatio(st, civ.id, r);
    }
    C.RESOURCE_ORDER.forEach(function (rid) {
      var row = sm.rows[rid]; if (!row) return;
      var cap = row.cap || 60;
      if (row.stock > cap * 0.75) {
        var qty = Math.floor(row.stock - cap * 0.6);
        if (qty > 0) G.sellStrategic(st, civ.id, rid, qty);
      }
    });
  }
  // 0.7.25 B12①：AI 也参与非战争半边（政策卡 / 赠礼 / 联姻 / 传教）——全部走玩家同款规则与花费
  function aiDomesticActions(st, civ) {
    if (!civ || !civ.alive || civ.id === st.playerCiv) return;
    if ((st.turn || 1) < 6) return;
    var rivals = aliveCivs(st).filter(function (o) { return o.id !== civ.id; });
    // 1) 政策卡：文化够就研习（按侵略性偏好排序，留 8 文化余量，不把文化花光）
    if (G.buyPolicy && C.POLICY_BY_ID) {
      var aggressive = civ.ai && civ.ai.aggression > 0.55;
      var prefs = aggressive ? ['army_policy', 'law_policy', 'craft_policy', 'light_tax', 'reform_policy', 'farm_policy', 'scholar_policy', 'rites_policy', 'envoy_policy', 'charity_policy', 'maritime_policy', 'academy_policy']
        : ['light_tax', 'farm_policy', 'scholar_policy', 'craft_policy', 'charity_policy', 'rites_policy', 'envoy_policy', 'maritime_policy', 'academy_policy', 'law_policy', 'army_policy', 'reform_policy'];
      var owned = civ.policyOwned || [];
      for (var pi = 0; pi < prefs.length; pi++) {
        var cardId = prefs[pi], card = C.POLICY_BY_ID[cardId];
        if (!card || owned.indexOf(cardId) >= 0) continue;
        if ((civ.culture || 0) >= card.cost + 15 && R.chance(st, 0.25)) { G.buyPolicy(st, civ.id, cardId); break; }
      }
    }
    var atWar = (civ.wars || []).length > 0;
    // 2) 赠礼：与关系偏冷的邻国缓和（25 金，同玩家价）
    if (!atWar && (civ.gold || 0) > 55 && R.chance(st, 0.03) && G.sendGift) {
      var cold = rivals.filter(function (o) { var r = civ.rel[o.id] || 0; return r >= -15 && r < 20; });
      if (cold.length) G.sendGift(st, civ.id, cold[R.randInt(st, cold.length)].id);
    }
    // 3) 联姻：关系够、无战、钱够时偶尔结姻亲（20 金，同玩家价）
    if (!atWar && (civ.gold || 0) > 55 && R.chance(st, 0.02) && G.marriageTie) {
      var mc = rivals.filter(function (o) { return !(civ.marriageTies && civ.marriageTies[o.id]) && (civ.rel[o.id] || 0) > 20 && (o.rel[civ.id] || 0) > 20; });
      if (mc.length) G.marriageTie(st, civ.id, mc[R.randInt(st, mc.length)].id);
    }
    // 4) 传教：有国教、信仰够（20），在和平对象里随机试一个（规则本身会校验商路/姻亲/文化优势）
    if (civ.religion && (civ.faith || 0) >= 20 && R.chance(st, 0.025) && G.sendMission) {
      var mt = rivals.filter(function (o) { return !G.isWar(st, civ.id, o.id); });
      if (mt.length) G.sendMission(st, civ.id, mt[R.randInt(st, mt.length)].id);
    }
  }
  function run(st) {
    st._powerCache = null;
    aliveCivs(st).forEach(function (civ) {
      if (civ.id === st.playerCiv) return;
      aiChooseFocus(st, civ);
      aiChooseTech(st, civ);
      // 每座城在队列空时决定下一个项目
      civCities(st, civ).forEach(function (city) {
        if (city.queue.length === 0) aiChooseQueue(st, civ, city);
      });
      aiDiplomacy(st, civ);
      if (G.aiTrade) G.aiTrade(st, civ);
      if (G.aiReligion) G.aiReligion(st, civ);
      aiDomesticActions(st, civ);
      aiManageStrategic(st, civ);
      // 0.7.1 AI 省务：贪腐过高就肃贪、民怨过重就减税
      if (G.ensureProvinceState && G.cleanProvinceCorruption) {
        G.ensureProvinceState(st);
        st.provinces.forEach(function (p) {
          if (p.owner !== civ.id) return;
          if ((p.corruption || 0) > 50 && civ.gold > 80) G.cleanProvinceCorruption(st, civ.id, p.id);
          if ((p.unrest || 0) > 70 && (p.taxRate || 1) > 1) G.setProvinceTax(st, civ.id, p.id, 1);
        });
      }
    });
    // 行动：逐国
    aliveCivs(st).forEach(function (civ) {
      if (civ.id === st.playerCiv) return;
      aiCourt(st, civ);
      aiStances(st, civ);
      st.armies.slice().forEach(function (army) {
        if (army.owner !== civ.id) return;
        if (!civ.alive) return;
        if (!st.armies.some(function (a) { return a.id === army.id; })) return;
        if (army.engineer) aiEngineerTurn(st, civ, army);
        else if (army.settler) aiSettlerTurn(st, civ, army);
        else if (army.fleet) aiFleetTurn(st, civ, army);
        else aiArmyTurn(st, civ, army);
      });
    });
    aiPrisoners(st);
  }

  // ---------- 流寇 ----------
  function banditTemplates(st) {
    var found = {};
    for (var id in st.templates) if (st.templates[id].ownerId === -1) found[st.templates[id].name] = id;
    return found;
  }
  // 从所有城市出发、按陆军可走规则可到达的陆地格（流寇/海寇选点共用；不跨大河无渡口、不越海）
  function reachFromCities(st) {
    var reach = {}, q = [];
    st.cities.forEach(function (c) { if (!reach[c.tile]) { reach[c.tile] = 1; q.push(c.tile); } });
    for (var h = 0; h < q.length; h++) {
      var u = q[h];
      M.neighborsOfTile(st, u).forEach(function (v) {
        if (reach[v]) return;
        if (!C.TERRAIN[st.tiles[v].terrain].pass) return;
        if (!isFinite(G.stepMoveCost(st, u, v))) return;
        reach[v] = 1; q.push(v);
      });
    }
    return reach;
  }
  function spawnBandit(st) {
    var bt = banditTemplates(st);
    C.EVENTS; // 占位：无
    var defs = [['流寇', { infantry: 2 }], ['悍匪', { infantry: 2, archer: 1 }], ['马匪', { cavalry: 2, infantry: 1 }]];
    defs.forEach(function (d) { if (!bt[d[0]]) bt[d[0]] = G._internal.makeTemplate(st, -1, d[0], d[1]); });
    // 只在从城市出发能走到的陆块上落草，海外孤岛不再刷流寇
    var reach = reachFromCities(st);
    var cands = [];
    for (var i = 0; i < st.tiles.length; i++) {
      var t = st.tiles[i], ter = C.TERRAIN[t.terrain];
      if (!ter.pass || t.owner !== null) continue;
      if (!reach[i]) continue;
      var ok = true;
      for (var j = 0; j < st.cities.length; j++) if (M.tileDist(st, i, st.cities[j].tile) <= 4) { ok = false; break; }
      if (!ok) continue;
      for (j = 0; j < st.armies.length; j++) if (st.armies[j].tile === i) { ok = false; break; }
      if (!ok) continue;
      cands.push(i);
    }
    if (!cands.length) return;
    var tile = R.pick(st, cands);
    var templateNames = ['流寇', '悍匪', '马匪'];
    var army = G._internal.newArmy(st, -1, tile, {});
    var count = 1 + R.randInt(st, 3);
    for (var k = 0; k < count; k++) {
      var nm = templateNames[R.randInt(st, 3)];
      army.divisions.push({ tpl: bt[nm], strength: 70 + R.randInt(st, 31) });
    }
    army.lifespan = 10 + R.randInt(st, 8);
    army.mp = G.maxArmyMP(st, army);
    G.addLog(st, 'war', '【寇警】一股流寇啸聚山林，号为' + R.pick(st, ['赤眉', '黄巾', '黑山', '白波', '飞燕']) + '。', null);
    var nearest = null, nd = 999;
    st.cities.forEach(function (c) { var d = M.tileDist(st, tile, c.tile); if (d < nd) { nd = d; nearest = c; } });
    if (nearest) G.notify(st, nearest.owner, '流寇出现在' + C.TERRAIN[st.tiles[tile].terrain].name + '一带，距' + nearest.name + '约 ' + nd + ' 格。');
  }
  // 海寇：在无陆路可通的海外孤岛上啸聚，须有水师渡海清剿
  function spawnPirate(st) {
    var reach = reachFromCities(st);
    var cands = [];
    for (var i = 0; i < st.tiles.length; i++) {
      var t = st.tiles[i];
      if (t.terrain !== 'coast') continue;
      if (st.armies.some(function (a) { return a.tile === i; })) continue;
      // 须邻近一块无陆路可通的海外孤岛陆地
      var ok = false;
      M.neighborsOfTile(st, i).forEach(function (nb) {
        var lt = st.tiles[nb];
        if (C.TERRAIN[lt.terrain].pass && lt.owner === null && !reach[nb]) ok = true;
      });
      if (!ok) continue;
      cands.push(i);
    }
    if (!cands.length) return;
    var tile = R.pick(st, cands);
    var wTpl = G._internal.makeTemplate(st, -1, '海盗战船', { warship: 1 });
    var tTpl = G._internal.makeTemplate(st, -1, '海盗运输船', { transport: 1 });
    var army = G._internal.newArmy(st, -1, tile, { fleet: true });
    var war = 1 + R.randInt(st, 2), tr = 1;
    for (var k = 0; k < war; k++) army.divisions.push({ tpl: wTpl, strength: 70 + R.randInt(st, 31) });
    for (k = 0; k < tr; k++) army.divisions.push({ tpl: tTpl, strength: 70 + R.randInt(st, 31) });
    army.lifespan = 16 + R.randInt(st, 12);
    army.pirate = true;
    army.mp = G.maxArmyMP(st, army);
    G.addLog(st, 'war', '【海寇】海外孤岛水面有海寇船队啸聚，号为' + R.pick(st, ['黑水帮', '鲸波众', '海沙帮', '珊瑚盗']) + '，须遣水师清剿。', null);
    G.notify(st, st.playerCiv, '海外出现海寇船队。建港口、研航海术、造战船并组建水师，可与其海战清剿。');
  }
  function bandits(st) {
    var count = st.armies.filter(function (a) { return a.owner === -1; }).length;
    if (st.turn >= 6 && count < 3 && R.chance(st, 0.28)) spawnBandit(st);
    if (st.turn >= 8 && count < 4 && R.chance(st, 0.25)) spawnPirate(st);
    st.armies.slice().forEach(function (army) {
      if (army.owner !== -1) return;
      if (army.lifespan !== null && army.lifespan !== undefined) {
        army.lifespan -= 1;
        if (army.lifespan <= 0) { G._internal.removeArmy(st, army); return; }
      }
      if (army.mp <= 0 || !army.divisions.length) return;
      var target = null, bestD = 999;
      st.cities.forEach(function (c) {
        var civ = G.getCiv(st, c.owner); if (!civ || !civ.alive) return;
        var d = M.tileDist(st, army.tile, c.tile);
        if (d < bestD) { bestD = d; target = c; }
      });
      if (!target) return;
      var path = G.findPath(st, -1, army.tile, target.tile, {});
      if (!path) return;
      if (path.cost <= army.mp) G.moveArmy(st, -1, army.id, target.tile);
      else pathStep(st, -1, army, path.path);
    });
  }

  LC.AI = { run: run, bandits: bandits, courtFor: aiCourt, armyTurn: aiArmyTurn, domestic: aiDomesticActions, divisionCap: aiDivisionCap, stances: aiStances, fleetTurn: aiFleetTurn };
})(typeof window !== 'undefined' ? window : globalThis);
