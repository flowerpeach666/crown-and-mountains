  // ---------- 行军 ----------
  function tileAllowed(st, civId, t, fleet) {
    if (!t) return false;
    var ter = C.TERRAIN[t.terrain];
    if (fleet) {
      if (t.terrain === 'coast' || t.terrain === 'river' || t.terrain === 'lake') return true;
      if (t.terrain === 'ocean') {
        if (civId === -1) return true;
        var fc = getCiv(st, civId);
        return !!(fc && fc.techs.indexOf('seafaring') >= 0);
      }
      return false;
    }
    if (t.terrain === 'river') {
      if (t.feature === 'ford' || (t.bridge !== undefined && t.bridge === civId)) return true;
      var rcA = getCiv(st, civId);
      return !!(rcA && rcA.techs && rcA.techs.indexOf('navigation') >= 0);
    }
    if (!ter.pass) return false;
    if (civId === -1) return true;
    if (t.owner === null || t.owner === civId) return true;
    return isWar(st, civId, t.owner);
  }
  function occupantBlocks(st, t, to, civId) {
    if (t.i === to) return false;
    var c = cityCenterAt(st, t.i);
    if (c && c.owner !== civId) return true;
    for (var i = 0; i < st.armies.length; i++) if (st.armies[i].tile === t.i) return true;
    return false;
  }
  function heapPush(h, item) {
    h.push(item);
    var i = h.length - 1;
    while (i > 0) {
      var p = (i - 1) >> 1;
      if (h[p].d <= h[i].d) break;
      var tmp = h[p]; h[p] = h[i]; h[i] = tmp; i = p;
    }
  }
  function heapPop(h) {
    var top = h[0], last = h.pop();
    if (h.length) {
      h[0] = last;
      var i = 0, n = h.length;
      for (;;) {
        var l = i * 2 + 1, r = l + 1, m = i;
        if (l < n && h[l].d < h[m].d) m = l;
        if (r < n && h[r].d < h[m].d) m = r;
        if (m === i) break;
        var t = h[m]; h[m] = h[i]; h[i] = t; i = m;
      }
    }
    return top;
  }
  // Dijkstra：从 from 到 to；中间格不可有军队/敌方城；目标格允许敌对或己方军队（用于攻击/会合）
  function findPath(st, civId, from, to, opts) {
    opts = opts || {};
    if (from === to) return { path: [from], cost: 0 };
    var n = st.cols * st.rows;
    var dist = new Array(n), prev = new Array(n), done = new Array(n);
    for (var i = 0; i < n; i++) { dist[i] = Infinity; prev[i] = -1; done[i] = false; }
    dist[from] = 0;
    var heap = [{ i: from, d: 0 }];
    while (heap.length) {
      var top = heapPop(heap), u = top.i;
      if (done[u]) continue;
      done[u] = true;
      if (u === to) break;
      var ut = st.tiles[u];
      var dirs = (ut.r & 1) ? M.ODD_DIRS : M.EVEN_DIRS;
      for (var k = 0; k < 6; k++) {
        var nq = ut.q + dirs[k][0], nr = ut.r + dirs[k][1];
        if (!M.inBounds(st, nq, nr)) continue;
        var v = nr * st.cols + nq; if (done[v]) continue;
        var vt = st.tiles[v];
        var allowV = tileAllowed(st, civId, vt, opts.fleet);
        // 0.4.3：宣战前可达性评估可把目标国领土视为可通行（assumeWar）；
        // AI 绕行时可只保留单步消耗不超过当年行军力的边（maxStep），避免首步走不动就永久停步。
        if (!allowV && opts.assumeWar !== undefined && opts.assumeWar !== null && vt.owner === opts.assumeWar && C.TERRAIN[vt.terrain].pass) allowV = true;
        if (!allowV) continue;
        if (!opts.fleet && opts.settler && vt.owner !== null && vt.owner !== civId) continue;
        if (v !== to && occupantBlocks(st, vt, to, civId)) continue;
        var c = stepMoveCost(st, u, v, civId, opts.fleet);
        if (!isFinite(c)) continue;
        if (opts.maxStep && c > opts.maxStep) continue;
        var nd = dist[u] + c;
        if (nd < dist[v]) { dist[v] = nd; prev[v] = u; heapPush(heap, { i: v, d: nd }); }
      }
    }
    if (dist[to] === Infinity) return null;
    var path = [], cur = to;
    while (cur !== -1) { path.push(cur); cur = prev[cur]; }
    path.reverse();
    return { path: path, cost: dist[to] };
  }
  function moveArmy(st, civId, armyId, targetIdx, opts) {
    opts = opts || {};
    var army = getArmy(st, armyId);
    if (!army) return { ok: false, msg: '军队不存在' };
    if (army.owner !== civId) return { ok: false, msg: '这不是我国的军队' };
    if (targetIdx === army.tile) return { ok: false, msg: '' };
    if (army.mp <= 0) return { ok: false, msg: '本年行军力已用尽' };
    var tt = st.tiles[targetIdx];
    if (!tileAllowed(st, civId, tt, army.fleet)) return { ok: false, msg: army.fleet ? '水师只能在海岸与海洋航行（深海需「远洋术」）' : '山高水远，此路不通（渡海须靠水师运载陆军登船）' };
    var city = cityCenterAt(st, targetIdx);
    var cityHostile = city && city.owner !== civId && isWar(st, civId, city.owner);
    var targetArmy = null, targetSettler = null;
    for (var i = 0; i < st.armies.length; i++) {
      var a = st.armies[i];
      if (a.tile !== targetIdx || a.owner === civId) continue;
      if (a.owner === -1 || isWar(st, civId, a.owner)) { if (a.settler) targetSettler = a; else if (!targetArmy) targetArmy = a; }
      else return { ok: false, msg: '那里驻扎着' + civName(st, a.owner) + '的军队，须先宣战' };
    }
    if (city && city.owner !== civId && !cityHostile) return { ok: false, msg: '那是' + civName(st, city.owner) + '的城池，须先宣战' };
    if (army.settler && (cityHostile || targetArmy)) return { ok: false, msg: '拓荒队不能作战' };
    if (tt.owner !== null && tt.owner !== civId && !isWar(st, civId, tt.owner) && civId !== -1) return { ok: false, msg: '未获' + civName(st, tt.owner) + '通行许可，须先宣战' };
    var path = findPath(st, civId, army.tile, targetIdx, { settler: army.settler, fleet: !!army.fleet });
    if (!path) {
      var rvAdj = 0;
      if (M.neighborsOfTile(st, army.tile).indexOf(targetIdx) >= 0) rvAdj = riverBetween(st, army.tile, targetIdx);
      if (rvAdj === 2 && !isFord(st, army.tile) && !isFord(st, targetIdx)) return { ok: false, msg: '大河阻隔，须从渡口过河' };
      return { ok: false, msg: '道路不通（大河需走渡口，或前路被阻）' };
    }
    if (path.cost > army.mp) return { ok: false, msg: '行军力不足（需 ' + path.cost + '，余 ' + army.mp + '）' };
    // 攻城
    if (cityHostile) {
      army.mp = 0;
      var res = assaultCity(st, civId, army, city, opts.tactic || autoTactic(st, civId, army, targetIdx), opts.formation);
      res.msg = res.msg || '攻城结束';
      return res;
    }
    // 野战
    if (targetArmy) {
      if (targetSettler) {
        if (city && !cityHostile) { /* 不会到这里 */ }
        removeArmy(st, targetSettler);
        army.tile = targetIdx; army.mp = 0;
        var m = '【劫掠】' + civName(st, civId) + '击溃' + civName(st, targetSettler.owner) + '的拓荒队。';
        addLog(st, 'war', m, civId); notify(st, targetSettler.owner, m);
        return { ok: true, msg: m };
      }
      var fres = fieldBattle(st, civId, army, targetArmy, opts.tactic || autoTactic(st, civId, army, targetIdx));
      return fres;
    }
    // 合并己方军队
    var own = null;
    for (i = 0; i < st.armies.length; i++) {
      a = st.armies[i];
      if (a !== army && a.tile === targetIdx && a.owner === civId && !a.settler) own = a;
    }
    if (own && !army.settler) {
    if (!opts.merge) return { ok: false, msg: '该格已有己方军团，不能直接移入；两军相邻或同格时请在军团页点「与此军会合」' };
      army.mp -= path.cost;
      var rest = Math.max(0, army.mp);
      // 保留目的地军队作为合并后的主体
      own.divisions = own.divisions.concat(army.divisions);
      if (!own.leaderId && army.leaderId) {
        own.leaderId = army.leaderId;
        var lc = getChar(st, army.leaderId); if (lc) lc.armyId = own.id;
        army.leaderId = null;
      } else if (army.leaderId) {
        var lc2 = getChar(st, army.leaderId); if (lc2) lc2.armyId = null;
        army.leaderId = null;
      }
      own.mp = Math.max(own.mp, rest);
      removeArmy(st, army);
      return { ok: true, mergedInto: own.id, msg: '两军会合' };
    }
    if (city && !cityHostile && city.owner !== civId) return { ok: false, msg: '不可进入他国城池' };
    army.tile = targetIdx;
    army.mp -= path.cost;
    // 消灭同格无保护拓荒队（只有在宣战状态下才可能）
    if (!army.settler && targetSettler) { removeArmy(st, targetSettler); }
    return { ok: true, msg: '', moved: true };
  }
  // ---------- 0.4 预设行动位置：多年自动行军（每回合结算时用新一年的行军力前进） ----------
  function processMoveOrders(st, onlyId) {
    var ids = st.armies.filter(function (a) { return a.order && a.owner === st.playerCiv && (!onlyId || a.id === onlyId); }).map(function (a) { return a.id; });
    ids.forEach(function (aid) {
      var a = getArmy(st, aid); if (!a || !a.order) return;
      var target = a.order.tile;
      if (!st.tiles[target]) { a.order = null; return; }
      if (a.tile === target) { a.order = null; return; }
      if (a.mp <= 0) return;
      var path = findPath(st, a.owner, a.tile, target, { settler: a.settler, fleet: !!a.fleet });
      if (!path || path.path.length < 2) { notify(st, a.owner, '行军令取消：' + armyName(st, a) + ' 已无法前往目标。'); a.order = null; return; }
      var acc = 0, last = -1;
      for (var i = 1; i < path.path.length; i++) {
        var c = stepMoveCost(st, path.path[i - 1], path.path[i], a.owner, !!a.fleet);
        if (!isFinite(c) || acc + c > a.mp) break;
        acc += c; last = i;
      }
      if (last < 0) return;
      var dest = path.path[last];
      var res = moveArmy(st, a.owner, a.id, dest, {});
      var cur = getArmy(st, aid);
      if (!res.ok) {
        notify(st, a.owner, '行军令取消：' + armyName(st, a) + '（' + (res.msg || '前进受阻') + '）');
        if (cur) cur.order = null;
        return;
      }
      if (dest === target) {
        notify(st, a.owner, '行军令完成：' + armyName(st, a) + ' 已抵达预定目标。');
        if (cur) cur.order = null;
      } else if (cur) {
        notify(st, a.owner, '行军令：' + armyName(st, a) + ' 向预定目标前进，本年余 ' + cur.mp + ' 行军力。');
      }
    });
  }
  // 显式会合：相邻的两支己方战兵军团合为一军（消耗 1 行军力）；同格（如城内拆分出的军团）免费合并
  function mergeIntoHost(st, civId, hostId, otherId) {
    var host = getArmy(st, hostId), other = getArmy(st, otherId);
    if (!host || !other || host === other) return { ok: false, msg: '无可会合的友军' };
    if (host.owner !== civId || other.owner !== civId) return { ok: false, msg: '只能与本国的军团会合' };
    if (host.settler || other.settler) return { ok: false, msg: '拓荒队不能与战兵会合' };
    var sameTile = host.tile === other.tile;
    if (!sameTile && M.neighborsOfTile(st, host.tile).indexOf(other.tile) < 0) return { ok: false, msg: '两支军团需相邻或同格才能会合' };
    if (!sameTile && host.mp < 1) return { ok: false, msg: '行军力已用尽，无法会合' };
    host.divisions = host.divisions.concat(other.divisions);
    if (!host.leaderId && other.leaderId) {
      host.leaderId = other.leaderId;
      var lc = getChar(st, other.leaderId); if (lc) lc.armyId = host.id;
      other.leaderId = null;
    } else if (other.leaderId) {
      var lc2 = getChar(st, other.leaderId); if (lc2) lc2.armyId = null;
      other.leaderId = null;
    }
    other.mp = 0; if (!sameTile) host.mp -= 1;
    removeArmy(st, other);
    return { ok: true, mergedInto: host.id, msg: (sameTile ? '同格两军合并，编为一军（' : '两军会合，编为一军（') + host.divisions.length + ' 队）' };
  }
  function mergeArmies(st, civId, armyId, targetArmyId) {
    var a = getArmy(st, armyId), b = getArmy(st, targetArmyId);
    if (!a || !b || a === b) return { ok: false, msg: '无可会合的友军' };
    if (a.owner !== civId || b.owner !== civId) return { ok: false, msg: '只能与本国的军团会合' };
    if (a.settler || b.settler) return { ok: false, msg: '拓荒队不能与战兵会合' };
    var sameTile = a.tile === b.tile;
    if (!sameTile && M.neighborsOfTile(st, a.tile).indexOf(b.tile) < 0) return { ok: false, msg: '两支军团需相邻或同格才能会合' };
    if (!sameTile && a.mp < 1) return { ok: false, msg: '行军力已用尽，无法会合' };
    b.divisions = b.divisions.concat(a.divisions);
    if (!b.leaderId && a.leaderId) {
      b.leaderId = a.leaderId;
      var lc = getChar(st, a.leaderId); if (lc) lc.armyId = b.id;
      a.leaderId = null;
    } else if (a.leaderId) {
      var lc2 = getChar(st, a.leaderId); if (lc2) lc2.armyId = null;
      a.leaderId = null;
    }
    a.mp = 0;
    removeArmy(st, a);
    return { ok: true, mergedInto: b.id, msg: (sameTile ? '同格两军合并，编为一军（' : '两军会合，编为一军（') + b.divisions.length + ' 队）' };
  }
  function estimateWin(A, D) {
    if (A <= 0) return 0.02;
    if (D <= 0) return 0.98;
    var z = (A - D) / Math.max(6, (A + D) * 0.22);
    return R.clamp(1 / (1 + Math.exp(-z)), 0.02, 0.98);
  }
  function detailForUI(d, effective) {
    if (!d) return null;
    return {
      power: Math.round(effective), base: Math.round(d.base), baseRaw: d.baseRaw !== undefined ? Math.round(d.baseRaw) : Math.round(d.base),
      modPct: d.modPart, leaderPct: d.leaderPart || 0,
      leaderName: d.leaderName || '', leaderMartialPart: d.leaderMartialPart || 0, leaderProwessPart: d.leaderProwessPart || 0, leaderTraitPart: d.leaderTraitPart || 0,
      counterPct: d.counterAvg - 1, cavPct: d.cavMult - 1, riverPct: d.riverMult - 1, cavShare: d.cavShare, flankPct: (d.flankMult || 1) - 1, levelPct: d.levelPct || 0,
      supply: d.supply, supplyLabel: d.supplyLabel || '', supplyMult: d.supplyMult !== undefined ? d.supplyMult : 1,
      orgMult: d.orgMult !== undefined ? d.orgMult : 1, moraleMult: d.moraleMult !== undefined ? d.moraleMult : 1,
      org: d.org, morale: d.morale, frontMult: d.frontMult !== undefined ? d.frontMult : 1, fortMult: d.fortMult !== undefined ? d.fortMult : 1,
      navyMult: d.navyMult !== undefined ? d.navyMult : 1, weatherMult: d.weatherMult !== undefined ? d.weatherMult : 1,
      weatherId: d.weatherId || '', weatherName: d.weatherName || '', frontBonus: d.frontBonus || 0,
      terrainFitPct: d.terrainFitPct || 0, terrainFit: d.terrainFit || null
    };
  }
  // 战前评估（不改状态、不耗 MP）：返回战力拆解、预计胜率；tacticId 为即将采用的战术，formationId 为当前阵型（按野战主力阶段估算）
  // opts（可选，纯预估）：{ leaderId: 候选主将 / null, templateId: 候选编制 }，用于换将/换编制的差额模拟
  function previewAttack(st, civId, armyId, targetIdx, tacticId, formationId, opts) {
    var army = getArmy(st, armyId);
    if (!army || army.owner !== civId) return { ok: false, msg: '军团不存在' };
    if (army.settler) return { ok: false, msg: '拓荒队不能作战' };
    var simArmy = estimateArmyVariant(army, opts);
    var tactic = C.TACTIC_BY_ID[tacticId] || C.TACTIC_BY_ID.assault;
    var fm = (C.FORMATION_BY_ID && C.FORMATION_BY_ID[formationId]) || null;
    var cavShare = cavShareOf(st, simArmy);
    if (tactic.needCav && cavShare < tactic.needCav) return { ok: false, msg: '「' + tactic.name + '」需骑军占比≥' + Math.round(tactic.needCav * 100) + '%' };
    if (!tacticUnlocked(st, civId, tactic.id)) return { ok: false, msg: '「' + tactic.name + '」需先研究「骑术」' };
    var tt = st.tiles[targetIdx], ter = C.TERRAIN[tt.terrain];
    var city = cityCenterAt(st, targetIdx);
    var cityHostile = city && city.owner !== civId && isWar(st, civId, city.owner);
    var targetArmy = null, targetSettler = null, blockedByOwn = false;
    for (var i = 0; i < st.armies.length; i++) {
      var a = st.armies[i]; if (a.tile !== targetIdx) continue;
      if (a.owner === civId) { blockedByOwn = true; continue; }
      if (a.owner === -1 || isWar(st, civId, a.owner)) { if (a.settler) targetSettler = a; else if (!targetArmy) targetArmy = a; }
      else return { ok: false, msg: '那里驻扎着' + civName(st, a.owner) + '的军队，须先宣战' };
    }
    if (city && city.owner !== civId && !cityHostile) return { ok: false, msg: '那是' + civName(st, city.owner) + '的城池，须先宣战' };
    if (!cityHostile && !targetArmy && !targetSettler) return { ok: false, msg: blockedByOwn ? '那里是己方军团，请用「会合」' : '那里没有可进攻的目标' };
    var rv = riverBetween(st, army.tile, targetIdx);
    if (rv === 2 && !isFord(st, army.tile) && !isFord(st, targetIdx)) return { ok: false, msg: '大河阻隔，须从渡口过河' };
    if (cityHostile) {
      var defCiv = getCiv(st, city.owner);
      var defCompAll = {};
      st.armies.forEach(function (x) { if (x.tile === targetIdx && x.owner === city.owner && !x.settler) addComp(defCompAll, compOf(st, x)); });
      var cd = cityDefense(st, defCiv, city, compOf(st, simArmy));
      var attD = powerDetail(st, simArmy, 'atk', city.tile, defCompAll);
      var attMods = getMods(st, getCiv(st, civId));
      var docP = docOf(st, simArmy, getCiv(st, civId));
      var A = attD.total * (1 + (attMods.siegePct || 0) + (docP ? (docP.siege || 0) : 0)) * tactic.atkMul * (fm ? fm.atk[1] : 1);
      if (civId === -1) A *= 0.9;
      if (cityHasCoast(st, city)) A *= 1 + Math.min(0.2, ((getCiv(st, civId) && getCiv(st, civId).navy) || 0) * 0.04);
      var D = cd.total * (cd.stanceMult || 1);
      var ratio = A / Math.max(D, 1);
      return {
        ok: true, kind: 'city', tactic: tactic.id, terrain: tt.terrain, terrainDef: ter.def,
        targetName: city.name, winProb: estimateWin(A, D), dmgIfWin: Math.round((18 + 14 * Math.min(ratio, 2.5)) * (tactic.dmgMul || 1)),
        att: detailForUI(attD, A), def: null,
        city: { name: city.name, hp: Math.round(city.hp), maxHp: city.maxHp, intrinsic: Math.round(cd.intrinsic), armyDef: Math.round(cd.armyDef), total: Math.round(cd.total), defArmies: cd.defArmies.length, stanceName: cd.stanceName || '', formationName: cd.formationName || '', stanceMult: cd.stanceMult || 1 }
      };
    }
    if (targetSettler && !targetArmy) return { ok: true, kind: 'settler', tactic: tactic.id, winProb: 0.98, targetName: civName(st, targetSettler.owner) + '拓荒队', att: detailForUI(powerDetail(st, simArmy, 'atk', targetIdx, {}), armyPower(st, simArmy, 'atk', targetIdx, {})), def: null, dmgIfWin: 0 };
    var attComp = compOf(st, simArmy), defComp = compOf(st, targetArmy);
    var attD2 = powerDetail(st, simArmy, 'atk', targetIdx, defComp);
    var defD2 = powerDetail(st, targetArmy, 'def', targetIdx, attComp);
    var dStance = defStanceOf(st, targetArmy), dForm = defFormationOf(st, targetArmy);
    var A2 = attD2.total * tactic.atkMul * (fm ? fm.atk[1] : 1); if (civId === -1) A2 *= 0.9;
    var terrainMult = tactic.ignoreTerrain ? 1 : (1 + (ter.def || 0) / 100);
    var D2 = defD2.total * terrainMult * (fm ? fm.def[1] : 1) * dStance.defMul * (dForm ? dForm.def[1] : 1);
    return {
      ok: true, kind: 'field', tactic: tactic.id, terrain: tt.terrain, terrainDef: ter.def, terrainIgnored: !!tactic.ignoreTerrain,
      targetName: armyName(st, targetArmy), winProb: estimateWin(A2, D2), dmgIfWin: 0,
      att: detailForUI(attD2, A2), def: detailForUI(defD2, D2), defArmyName: armyName(st, targetArmy),
      defStance: dStance.name, defFormation: dForm ? dForm.name : '', defStanceMult: dStance.defMul * (dForm ? dForm.def[1] : 1)
    };
  }
  // AI（以及未指定战术时）自动挑战术
  function autoTactic(st, civId, army, targetIdx) {
    var cav = cavShareOf(st, army);
    var pv = previewAttack(st, civId, army.id, targetIdx, 'steady');
    if (!pv.ok) return 'steady';
    if (pv.winProb >= 0.62 && cav >= 0.25 && tacticUnlocked(st, civId, 'flank')) return 'flank';
    if (pv.winProb >= 0.56) return 'assault';
    return 'steady';
  }
  // 可达格（供 UI 高亮）：敌对军团/城邑＝红格；己方驻军格不显示（会合须显式操作）
  function reachableTiles(st, civId, army) {
    var out = {};
    if (!army || army.mp <= 0) return out;
    var n = st.cols * st.rows;
    var dist = new Array(n), done = new Array(n);
    for (var i = 0; i < n; i++) { dist[i] = Infinity; done[i] = false; }
    dist[army.tile] = 0;
    var heap = [{ i: army.tile, d: 0 }];
    while (heap.length) {
      var top = heapPop(heap), u = top.i;
      if (done[u]) continue;
      done[u] = true;
      if (dist[u] > army.mp) break;
      var ut = st.tiles[u];
      var dirs = (ut.r & 1) ? M.ODD_DIRS : M.EVEN_DIRS;
      for (var k = 0; k < 6; k++) {
        var nq = ut.q + dirs[k][0], nr = ut.r + dirs[k][1];
        if (!M.inBounds(st, nq, nr)) continue;
        var v = nr * st.cols + nq; if (v === army.tile) continue;
        var vt = st.tiles[v];
        if (!tileAllowed(st, civId, vt, army.fleet)) continue;
        if (!army.fleet && army.settler && vt.owner !== null && vt.owner !== civId) continue;
        var c = stepMoveCost(st, u, v, civId, army.fleet);
        if (!isFinite(c)) continue;
        var nd = dist[u] + c;
        if (nd > army.mp) continue;
        var terminal = false, isAttack = false;
        var cy = cityCenterAt(st, v);
        if (cy && cy.owner !== civId) {
          if (army.settler) continue;
          terminal = true; isAttack = true;
        }
        for (var j = 0; j < st.armies.length; j++) {
          var a = st.armies[j];
          if (a.tile !== v) continue;
          if (a.owner === civId) { terminal = true; break; }
          if (army.settler) { terminal = true; break; }
          if (a.owner === -1 || isWar(st, civId, a.owner)) { terminal = true; isAttack = true; }
          else terminal = true;
        }
        if (terminal) {
          if (isAttack) out[v] = { cost: nd, attack: true };
          continue;
        }
        if (nd < dist[v]) { dist[v] = nd; out[v] = { cost: nd, attack: false }; heapPush(heap, { i: v, d: nd }); }
      }
    }
    return out;
  }
  // ---------- 工程队：修路 / 架桥 / 地块改良；镇：建镇 / 专精 / 升格 ----------
  // 0.4.4：支持特殊资源改良（imp.feature）：传入 tile 对象时按其 feature 判定；也兼容旧的 terrain 字符串
  function improvementAllowed(tile, impId) {
    var imp = C.IMPROVEMENTS[impId];
    if (!imp) return false;
    if (imp.feature) {
      if (!(tile && typeof tile === 'object' && tile.feature === imp.feature)) return false;
      if (imp.feature === 'horse') return tile.terrain === 'grassland' || tile.terrain === 'plains';
      return true;
    }
    var terrainId = (typeof tile === 'string') ? tile : (tile && tile.terrain);
    return !!(imp.terrains && imp.terrains.indexOf(terrainId) >= 0);
  }
  function buildRoad(st, civ, army) {
    if (!army || !army.engineer || army.owner !== civ.id) return { ok: false, msg: '需选中本国工程队' };
    var t = st.tiles[army.tile];
    if (t.terrain === 'coast') return { ok: false, msg: '工程队不在陆地上' };
    if (t.wonder) return { ok: false, msg: '此地已有奇观' };
    if (wonderTileReserved(st, army.tile)) return { ok: false, msg: '此地正为奇观选址预留' };
    if (t.road) return { ok: false, msg: '此地已有驰道' };
    if (civ.gold < 8) return { ok: false, msg: '国库不足（需 8 金）' };
    civ.gold -= 8; t.road = true;
    return { ok: true, msg: '驰道修成：进入此格少耗 1 行军力' };
  }
  function buildBridge(st, civ, army) {
    if (!army || !army.engineer || army.owner !== civ.id) return { ok: false, msg: '需选中本国工程队' };
    if (army.mp <= 0) return { ok: false, msg: '工程队本年行动力已用尽' };
    if (!st.bridgeEdges) st.bridgeEdges = {};
    var cands = M.neighborsOfTile(st, army.tile).filter(function (nb) {
      var nt = st.tiles[nb];
      if (nt.terrain === 'river') return !(nt.bridge !== undefined && nt.bridge === civ.id);
      return riverBetween(st, army.tile, nb) > 0 && !hasBridge(st, army.tile, nb);
    });
    if (!cands.length) return { ok: false, msg: '本地无未架桥的河段' };
    var brLvl = function (nb) { return st.tiles[nb].terrain === 'river' ? 2 : riverBetween(st, army.tile, nb); };
    cands.sort(function (a, b) { return brLvl(b) - brLvl(a); });
    var nb = cands[0], lvl = brLvl(nb);
    // 0.5.0：小河桥 10 金；大河桥 25 金且需营造术；架桥消耗工程队全部行动力
    if (lvl === 2 && civ.techs.indexOf('masonry') < 0) return { ok: false, msg: '大河架桥需先研究「营造术」' };
    var cost = lvl === 2 ? 25 : 10;
    if (civ.gold < cost) return { ok: false, msg: '国库不足（需 ' + cost + ' 金）' };
    if (st.tiles[nb].terrain === 'river') st.tiles[nb].bridge = civ.id; else st.bridgeEdges[M.edgeKey(army.tile, nb)] = 1;
    civ.gold -= cost; army.mp = 0;
    return { ok: true, msg: (lvl === 2 ? '已架大河石桥（25 金，消耗本年行动力）' : '已架小桥（10 金，消耗本年行动力）') + '：此河段可通行，渡河进攻不再减益' };
  }
  function buildImprovement(st, civ, army, impId) {
    if (!army || !army.engineer || army.owner !== civ.id) return { ok: false, msg: '需选中本国工程队' };
    var imp = C.IMPROVEMENTS[impId]; if (!imp) return { ok: false, msg: '无此改良' };
    var t = st.tiles[army.tile];
    if (t.owner !== civ.id) return { ok: false, msg: '只能在本国领地上改良' };
    if (cityCenterAt(st, army.tile)) return { ok: false, msg: '城邑中心不可改良' };
    if (t.wonder) return { ok: false, msg: '此地已有奇观' };
    if (wonderTileReserved(st, army.tile)) return { ok: false, msg: '此地正为奇观选址预留' };
    if (!improvementAllowed(t, impId)) return { ok: false, msg: imp.feature ? ('只能在' + ((C.FEATURES[imp.feature] && C.FEATURES[imp.feature].name) || '特殊资源点') + '上修' + imp.name) : ('此地不宜修' + imp.name) };
    if (t.improvement) return { ok: false, msg: '此地已有' + C.IMPROVEMENTS[t.improvement].name };
    if (civ.gold < imp.cost) return { ok: false, msg: '国库不足（需 ' + imp.cost + ' 金）' };
    civ.gold -= imp.cost; t.improvement = impId;
    return { ok: true, msg: '建成' + imp.name + '：' + imp.desc };
  }
  function specializeTown(st, civ, cityId, specId) {
    var city = getCity(st, cityId);
    if (!city || city.owner !== civ.id || city.kind !== 'town') return { ok: false, msg: '只有镇可选专精' };
    if (city.spec) return { ok: false, msg: '已选定专精，不可更改' };
    if (!C.TOWN_SPEC_BY_ID[specId]) return { ok: false, msg: '无此专精' };
    city.spec = specId; city.specLevel = 1;
    return { ok: true, msg: city.name + '专精为「' + C.TOWN_SPEC_BY_ID[specId].name + '」' };
  }
  // 0.7.27 镇专精进阶：Lv.1 → Lv.2（人口 ≥4；60 + 人口×6 金）
  function upgradeTownSpec(st, civ, cityId) {
    var city = getCity(st, cityId);
    if (!city || city.owner !== civ.id || city.kind !== 'town') return { ok: false, msg: '只有镇可进阶专精' };
    if (!city.spec) return { ok: false, msg: '尚未择定专精' };
    if (townSpecLevel(city) >= 2) return { ok: false, msg: '专精已至 Lv.2' };
    if (city.pop < 4) return { ok: false, msg: '专精进阶需人口 ≥4' };
    var cost = 60 + city.pop * 6;
    if (civ.gold < cost) return { ok: false, msg: '专精进阶需 ' + cost + ' 金' };
    civ.gold -= cost; city.specLevel = 2;
    var d2 = townSpecDesc(city);
    addLog(st, 'city', civ.name + '的' + city.name + '专精进阶：' + d2 + '。', civ.id);
    notify(st, civ.id, city.name + '专精升至 Lv.2：' + d2);
    return { ok: true, msg: city.name + '专精升至 Lv.2（花费 ' + cost + ' 金）：' + d2 };
  }
  function upgradeTown(st, civ, cityId, opts) {
    opts = opts || {};
    var city = getCity(st, cityId);
    if (!city || city.owner !== civ.id) return { ok: false, msg: '无此城邑' };
    if (city.kind !== 'town') return { ok: false, msg: '这里已经是城' };
    var base = 100 + city.pop * 8;
    var keep = !!(opts.keepSpec && city.spec);
    var cost = base + (keep ? Math.round(base * 0.5) : 0);
    if (civ.gold < cost) return { ok: false, msg: (keep ? '升格为城并保留专精底色' : '升格为城') + '需 ' + cost + ' 金' };
    civ.gold -= cost; city.kind = 'city';
    var keptName = '';
    if (keep) { city.specLevel = 1; keptName = (C.TOWN_SPEC_BY_ID[city.spec] || {}).name || ''; }
    else { city.spec = null; city.specLevel = 0; }
    if (!civ.capitalCityId) { civ.capitalCityId = city.id; city.capital = true; }
    if (st.provinces && st.provinces.length) rebuildProvinces(st);
    addLog(st, 'city', civ.name + '将' + city.name + '由镇升格为城' + (keep ? '，并保留「' + keptName + '」传承为城的专精底色' : '') + '。', civ.id);
    return { ok: true, msg: city.name + '升格为城（花费 ' + cost + ' 金）' + (keep ? '，保留专精底色「' + keptName + '」' : '') + '，恢复营造与征募' };
  }
  function foundCity(st, civ, army, opts) {
    opts = opts || {};
    if (!army || !army.settler || army.owner !== civ.id) return { ok: false, msg: '不是本国拓荒队' };
    if (army.engineer) return { ok: false, msg: '工程队负责修路架桥与改良，不能建城' };
    var isTown = opts.kind === 'town';
    if (!canFoundCity(st, civ.id, army.tile, opts)) return { ok: false, msg: isTown ? '此地不可建镇（须为无主或本国可耕之地，且距任何城/镇至少二格）' : '此地不可建城（须为无主可耕之地，且距他城至少三格）' };
    if (isTown && (!civ.capitalCityId || !getCity(st, civ.capitalCityId))) return { ok: false, msg: '先立都城，再建镇' };
    var tileIdx = army.tile;
    removeArmy(st, army);
    var city = createCity(st, civ, tileIdx, 2, { kind: isTown ? 'town' : 'city', capital: !isTown && (!civ.capitalCityId || !getCity(st, civ.capitalCityId)) });
    addLog(st, 'city', civ.name + '在' + city.name + (isTown ? '筑镇' : '筑城立邑') + '。', civ.id);
    if (civ.id === st.playerCiv) notify(st, civ.id, (isTown ? '新镇「' + city.name + '」建立（无营造队列，可定专精、可升格为城）。' : '新邑「' + city.name + '」建成。'));
    return { ok: true, msg: (isTown ? '筑镇' : '筑城') + '「' + city.name + '」', city: city };
  }

  // 赎金 / 处决
  function ransomValue(st, ch) {
    var s = charStats(st, ch), sum = 0;
    C.STAT_KEYS.forEach(function (k) { sum += s[k]; });
    return 20 + sum * 3;
  }
  function releasePrisoner(st, civ, charId, opts) {
    opts = opts || {};
    var ch = getChar(st, charId);
    if (!ch || ch.prisonerOf !== civ.id) return { ok: false, msg: '不在牢中' };
    civ.prisoners = civ.prisoners.filter(function (x) { return x !== charId; });
    ch.prisonerOf = null;
    if (opts.pay) {
      var target = getCiv(st, ch.civId);
      if (!target || !target.alive) return { ok: false, msg: '其国已亡，无人来赎' };
      var v = ransomValue(st, ch);
      if (target.gold < v) return { ok: false, msg: target.name + '国库不足，付不起 ' + v + ' 金赎金' };
      target.gold -= v; civ.gold += v;
      addLog(st, 'diplo', ch.name + '被' + target.name + '以 ' + v + ' 金赎回。', civ.id);
      return { ok: true, msg: '收到赎金 ' + v + ' 金，' + ch.name + '获释' };
    }
    if (opts.execute) {
      ch.alive = false; ch.retired = true;
      civ.prestige = Math.max(0, civ.prestige + 3); civ.stability = R.clamp(civ.stability - 2, 0, 100);
      st.civs.forEach(function (o) { if (o.alive && o.id !== civ.id) civ.rel[o.id] = R.clamp((civ.rel[o.id] || 0) - 8, -100, 100); });
      addLog(st, 'war', civ.name + '处决了俘虏' + ch.name + '。', civ.id);
      return { ok: true, msg: ch.name + '已被处决（威望 +3，稳定 -2，列国关系 -8）' };
    }
    var home = getCiv(st, ch.civId);
    if (home && home.alive) { home.rel[civ.id] = R.clamp((home.rel[civ.id] || 0) + 5, -100, 100); }
    addLog(st, 'war', civ.name + '释放了俘虏' + ch.name + '。', civ.id);
    return { ok: true, msg: ch.name + '获释（对方好感 +5）' };
  }
