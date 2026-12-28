  // ---------- 军队 ----------
  function newArmy(st, owner, tileIdx, opts) {
    opts = opts || {};
    var a = { id: nid(st, 'army'), owner: owner, tile: tileIdx, divisions: [], settler: !!opts.settler, engineer: !!opts.engineer, fleet: !!opts.fleet, cargo: null, mp: 0, leaderId: null, xp: 0, level: 1, lifespan: opts.lifespan || null, org: 100, morale: 100, defTactic: 'steady', defFormation: null };
    st.armies.push(a);
    a.mp = maxArmyMP(st, a);
    return a;
  }
  function removeArmy(st, army) {
    var idx = st.armies.indexOf(army);
    if (idx >= 0) st.armies.splice(idx, 1);
    if (army.leaderId) {
      var ch = getChar(st, army.leaderId);
      if (ch && ch.armyId === army.id) ch.armyId = null;
      army.leaderId = null;
    }
  }
  // ---------- 军力计算（地形/兵种克制/主将/骑军机动/渡河）----------
  function compOf(st, army) {
    var c = {};
    if (!army) return c;
    army.divisions.forEach(function (d) {
      var tpl = getTemplate(st, d.tpl); if (!tpl) return;
      var f = Math.max(0, d.strength) / 100;
      ALL_UNIT_ORDER.forEach(function (u) { if (tpl.comp[u]) c[u] = (c[u] || 0) + tpl.comp[u] * f; });
    });
    return c;
  }
  // 0.7.23 预估用：按候选主将/编制生成临时军团副本（纯计算，不改实际部队与存档）
  // opts 可含 leaderId（含 null＝无主将）与 templateId（全军各队按该编制配比估算）
  function estimateArmyVariant(army, opts) {
    if (!army || !opts) return army;
    var a = {};
    Object.keys(army).forEach(function (k) { a[k] = army[k]; });
    if (Object.prototype.hasOwnProperty.call(opts, 'leaderId')) a.leaderId = opts.leaderId;
    if (opts.templateId !== undefined && opts.templateId !== null) {
      a.divisions = (army.divisions || []).map(function (d) {
        var nd = {};
        Object.keys(d).forEach(function (k) { nd[k] = d[k]; });
        nd.tpl = opts.templateId;
        return nd;
      });
    }
    return a;
  }
  function addComp(target, source) { ALL_UNIT_ORDER.forEach(function (u) { if (source[u]) target[u] = (target[u] || 0) + source[u]; }); return target; }
  function counterFactor(u, enemyComp) {
    if (!enemyComp) return 1;
    var tot = 0, sum = 0;
    C.UNIT_ORDER.forEach(function (v) {
      var w = enemyComp[v] || 0; if (!w) return;
      tot += w; sum += w * ((C.COUNTER[u] && C.COUNTER[u][v]) || 1);
    });
    return tot > 0 ? sum / tot : 1;
  }
  function cavShareOf(st, army) {
    var comp = compOf(st, army), tot = 0, cav = 0;
    C.UNIT_ORDER.forEach(function (u) { var w = comp[u] || 0; tot += w; if (u === 'cavalry') cav += w; });
    return tot > 0 ? cav / tot : 0;
  }
  function maxArmyMP(st, army) {
    if (army.settler) return 3;
    var slowest = 99;
    army.divisions.forEach(function (d) {
      var tpl = getTemplate(st, d.tpl); if (!tpl) return;
      var stt = LC.deriveTemplate(tpl.comp); if (stt.move < slowest) slowest = stt.move;
    });
    if (slowest === 99) slowest = 3;
    if (army.fleet) return slowest;
    // 骑兵占比提供额外行军力：纯骑 +2，混编按比例 +1/+2
    return slowest + Math.round(cavShareOf(st, army) * 2);
  }
  function riverBetween(st, a, b) {
    if (!st.riverEdges) return 0;
    return st.riverEdges[M.edgeKey(a, b)] || 0;
  }
  // ---------- 0.6.1 战争经营层（B 档）：组织度/士气、补给、ZoC、战线 ----------
  function ensureWarState(army) {
    if (!army) return army;
    if (typeof army.org !== 'number' || !isFinite(army.org)) army.org = 100;
    if (typeof army.morale !== 'number' || !isFinite(army.morale)) army.morale = 100;
    return army;
  }
  // 0.7.24 补给线路：沿补给线（不是直线距离）走到最近本国城市的「有效距离」。
  // 每格基础 1；驰道 0.5；渡口、已架桥的河边 0.5；粮仓城补给半径 +1；临海港口给水师 +1。
  // 本国领土满补半径 7、境外 5；超出后 5 格内「紧张」，再远「断绝」。无路可达按断绝。
  function armySupplyInfo(st, army) {
    ensureWarState(army);
    if (army.settler || army.engineer) return { level: 1, dist: 0, own: true, label: '本部', range: 0 };
    var civ = getCiv(st, army.owner);
    if (!civ) return { level: 1, dist: 0, own: false, label: '充足', range: 0 };
    var startTile = st.tiles[army.tile];
    var own = !!(startTile && startTile.owner === civ.id);
    var baseFull = own ? 7 : 5;
    var cityByTile = {};
    (civ.cities || []).forEach(function (cid) { var c = getCity(st, cid); if (c) cityByTile[c.tile] = c; });
    var maxCost = baseFull + 2 + 5 + 1e-9; // 满补（含粮仓/港口最多 +2）+ 紧张区 5 格
    // 边权只有 0.5 / 1 / 2 → 用「半格」为单位的桶队列（Dijkstra），避免每次调用排序
    var dist = {};
    var NMAX = Math.round(maxCost * 2);
    var buckets = [];
    for (var bi = 0; bi <= NMAX; bi++) buckets.push([]);
    buckets[0].push(army.tile);
    dist[army.tile] = 0;
    var bestLevel = 0, bestDist = 99, bestRange = baseFull;
    for (var bc = 0; bc <= NMAX; bc++) {
      var bucket = buckets[bc];
      while (bucket.length) {
        var u = bucket.pop();
        var du = bc / 2;
        if (du > (dist[u] === undefined ? 1e9 : dist[u]) + 1e-9) continue;
        if (army.fleet) {
          // 水师：停靠己方港口城邻格即可补给；港口 +1、粮仓再 +1
          var fnbs = M.neighborsOfTile(st, u);
          for (var fj = 0; fj < fnbs.length; fj++) {
            var fcity = cityByTile[fnbs[fj]];
            if (!fcity || (fcity.buildings || []).indexOf('port') < 0) continue;
            var ffull = baseFull + ((fcity.buildings || []).indexOf('granary') >= 0 ? 1 : 0) + 1;
            var fdist = du + 0.5;
            var flvl = fdist <= ffull + 1e-9 ? 1 : (fdist <= ffull + 5 + 1e-9 ? 0.5 : 0);
            if (flvl > bestLevel || (flvl === bestLevel && fdist < bestDist)) { bestLevel = flvl; bestDist = fdist; bestRange = ffull; }
          }
        }
        var cobj = cityByTile[u];
        if (cobj) {
          var full = baseFull + ((cobj.buildings || []).indexOf('granary') >= 0 ? 1 : 0) + (army.fleet && (cobj.buildings || []).indexOf('port') >= 0 ? 1 : 0);
          var lvl = du <= full + 1e-9 ? 1 : (du <= full + 5 + 1e-9 ? 0.5 : 0);
          if (lvl > bestLevel || (lvl === bestLevel && du < bestDist)) { bestLevel = lvl; bestDist = du; bestRange = full; }
        }
        var nbs = M.neighborsOfTile(st, u);
        for (var i = 0; i < nbs.length; i++) {
          var v = nbs[i], vt = st.tiles[v];
          if (!vt) continue;
          var step;
          if (army.fleet) {
            if (vt.terrain !== 'coast' && vt.terrain !== 'ocean' && vt.terrain !== 'river') continue;
            step = vt.terrain === 'ocean' ? 2 : 1;
          } else {
            var terV = C.TERRAIN[vt.terrain];
            var riverOk = vt.terrain === 'river' && (vt.feature === 'ford' || (vt.bridge !== undefined && vt.bridge === civ.id));
            if (!terV || (!terV.pass && !riverOk)) continue;
            step = vt.road ? 0.5 : 1;
            if (isFord(st, v) || hasBridge(st, u, v)) step = Math.min(step, 0.5);
          }
          var nd = du + step;
          if (nd > maxCost + 1e-9) continue;
          if (dist[v] === undefined || nd < dist[v] - 1e-9) { dist[v] = nd; buckets[bc + Math.round(step * 2)].push(v); }
        }
      }
    }
    var level = bestLevel, distOut = bestDist === 99 ? 99 : Math.round(bestDist * 10) / 10;
    if (bestLevel === 0 && bestDist === 99) distOut = 99;
    return { level: level, dist: distOut, own: own, label: level === 1 ? '充足' : (level === 0.5 ? '紧张' : '断绝'), range: bestRange };
  }
  // ---------- 0.7.24 防守方略（常设，被进攻时生效） ----------
  var DEF_STANCES = {
    steady:  { id: 'steady',  name: '稳守', defMul: 1.04, ownLoss: 0.94, foeLoss: 0.96, desc: '防御 +4%，自损 -6%，予敌杀伤 -4%' },
    assault: { id: 'assault', name: '反击', defMul: 0.94, ownLoss: 1.00, foeLoss: 1.10, desc: '防御 -6%，予敌杀伤 +10%' },
    flank:   { id: 'flank',   name: '伏击', defMul: 1.00, ownLoss: 0.96, foeLoss: 1.08, needCav: 0.25, desc: '需骑军占比≥25%；防御不变，自损 -4%，予敌杀伤 +8%' }
  };
  var DEF_STANCE_ORDER = ['steady', 'assault', 'flank'];
  // 0.7.26 B3 战术/学说由科技解锁：包抄需「骑术」；军团常设学说按科技解锁
  function tacticUnlocked(st, civId, tacticId) {
    if (tacticId !== 'flank') return true;
    var c = getCiv(st, civId);
    return !c || (c.techs || []).indexOf('riding') >= 0;
  }
  var DOCTRINES = {
    none:  { id: 'none',  name: '无学说', desc: '不设常设学说', atk: 0, def: 0, siege: 0 },
    arms:  { id: 'arms',  name: '步战操典', tech: 'bronze', desc: '需「青铜铸造」：全军攻 +4%', atk: 0.04, def: 0, siege: 0 },
    horse: { id: 'horse', name: '骑战长策', tech: 'riding', desc: '需「骑术」：全军攻 +5%', atk: 0.05, def: 0, siege: 0 },
    iron:  { id: 'iron',  name: '重甲壁垒', tech: 'iron', desc: '需「铁器」：全军防 +5%', atk: 0, def: 0.05, siege: 0 },
    siege: { id: 'siege', name: '攻城要诀', tech: 'engineering', desc: '需「攻城术」：攻城时攻击 +8%', atk: 0, def: 0, siege: 0.08 }
  };
  var DOCTRINE_ORDER = ['none', 'arms', 'horse', 'iron', 'siege'];
  function docOf(st, army, civ) {
    if (!army || !army.doctrine || army.doctrine === 'none') return null;
    var d = DOCTRINES[army.doctrine]; if (!d) return null;
    if (d.tech && (!civ || (civ.techs || []).indexOf(d.tech) < 0)) return null;
    return d;
  }
  function setDoctrine(st, civId, armyId, docId) {
    var army = getArmy(st, armyId), civ = getCiv(st, civId);
    if (!army || !civ || army.owner !== civId) return { ok: false, msg: '军团不存在' };
    if (army.settler || army.engineer) return { ok: false, msg: '此部队不作战' };
    var d = DOCTRINES[docId]; if (!d) return { ok: false, msg: '无此学说' };
    if (d.tech && (civ.techs || []).indexOf(d.tech) < 0) return { ok: false, msg: '「' + d.name + '」需先研究「' + (C.TECH_BY_ID[d.tech] ? C.TECH_BY_ID[d.tech].name : d.tech) + '」' };
    army.doctrine = docId;
    return { ok: true, msg: '军团学说：' + d.name };
  }
  function defStanceOf(st, army) {
    if (!army) return DEF_STANCES.steady;
    var s = DEF_STANCES[army.defTactic] || DEF_STANCES.steady;
    if (s.needCav && cavShareOf(st, army) < s.needCav) s = DEF_STANCES.steady;
    return s;
  }
  function defFormationOf(st, army) {
    if (!army || !army.defFormation) return null;
    return (C.FORMATION_BY_ID && C.FORMATION_BY_ID[army.defFormation]) || null;
  }
  function setDefenseOrders(st, civId, armyId, tacticId, formationId) {
    var army = getArmy(st, armyId);
    if (!army || army.owner !== civId) return { ok: false, msg: '军团不存在' };
    if (army.settler || army.engineer) return { ok: false, msg: '此部队不作战' };
    if (tacticId !== undefined && tacticId !== null && tacticId !== '') {
      var s = DEF_STANCES[tacticId];
      if (!s) return { ok: false, msg: '无此防守方略' };
      if (s.needCav && cavShareOf(st, army) < s.needCav) return { ok: false, msg: '「' + s.name + '」需骑军占比≥' + Math.round(s.needCav * 100) + '%（现 ' + Math.round(cavShareOf(st, army) * 100) + '%）' };
      army.defTactic = tacticId;
    }
    if (formationId !== undefined) {
      if (formationId === '' || formationId === null) army.defFormation = null;
      else if (!C.FORMATION_BY_ID || !C.FORMATION_BY_ID[formationId]) return { ok: false, msg: '无此阵型' };
      else army.defFormation = formationId;
    }
    var curS = defStanceOf(st, army), curF = defFormationOf(st, army);
    return { ok: true, msg: '防守方略：' + curS.name + ' · 阵型 ' + (curF ? curF.name : '无') };
  }
  // ---------- 0.7.24 水师封锁 / 破交 ----------
  function fleetWarshipCount(st, fleet) {
    if (!fleet || !fleet.fleet || !fleet.divisions) return 0;
    var n = 0;
    fleet.divisions.forEach(function (d) { var tpl = getTemplate(st, d.tpl); if (tpl && tpl.comp && tpl.comp.warship) n += tpl.comp.warship; });
    return n;
  }
  function fleetAdjacentToCity(st, city, tileIdx) {
    var tt = st.tiles[tileIdx];
    if (!tt || (tt.terrain !== 'coast' && tt.terrain !== 'ocean')) return false;
    if (M.neighborsOfTile(st, city.tile).indexOf(tileIdx) >= 0) return true;
    return (city.tiles || []).indexOf(tileIdx) >= 0;
  }
  function cityBlockadedBy(st, city) {
    if (!city || (city.buildings || []).indexOf('port') < 0) return null;
    if (!cityHasCoast(st, city)) return null;
    for (var i = 0; i < st.armies.length; i++) {
      var a = st.armies[i];
      if (!a.fleet || a.owner < 0 || a.owner === city.owner) continue;
      if (fleetWarshipCount(st, a) <= 0) continue;
      if (!isWar(st, a.owner, city.owner)) continue;
      if (fleetAdjacentToCity(st, city, a.tile)) return a;
    }
    return null;
  }
  function blockadedPorts(st, civ) {
    var out = [];
    if (!civ || !civ.alive) return out;
    (civ.cities || []).forEach(function (cid) {
      var c = getCity(st, cid); if (!c) return;
      var a = cityBlockadedBy(st, c);
      if (a) out.push({ cityId: c.id, cityName: c.name, byCiv: a.owner, fleetId: a.id });
    });
    return out;
  }
  function blockadeShare(st, civ) {
    var n = blockadedPorts(st, civ).length;
    return Math.min(0.24, n * 0.08);
  }
  function fleetBlockadeInfo(st, fleet) {
    var ports = [];
    if (fleet && fleet.fleet && fleet.owner >= 0 && fleetWarshipCount(st, fleet) > 0) {
      (st.cities || []).forEach(function (c) {
        if (!c || c.owner === fleet.owner || !isWar(st, fleet.owner, c.owner)) return;
        if ((c.buildings || []).indexOf('port') < 0 || !cityHasCoast(st, c)) return;
        if (!fleetAdjacentToCity(st, c, fleet.tile)) return;
        ports.push({ cityId: c.id, cityName: c.name, civId: c.owner, civName: civName(st, c.owner) });
      });
    }
    return { ports: ports, sharePerPort: 0.08, maxShare: 0.24, atWar: fleet ? ((getCiv(st, fleet.owner) || {}).wars || []).length > 0 : false };
  }
  function tileOnFrontline(st, civId, tileIdx) {
    var civ = getCiv(st, civId); if (!civ) return false;
    var wars = civ.wars || []; if (!wars.length) return false;
    var ti = (tileIdx === undefined || tileIdx === null) ? -1 : tileIdx; if (ti < 0) return false;
    var nbs = M.neighborsOfTile(st, ti);
    for (var k = 0; k < nbs.length; k++) {
      var nt = st.tiles[nbs[k]];
      if (nt && nt.owner !== null && nt.owner !== undefined && wars.indexOf(nt.owner) >= 0) return true;
    }
    for (var i = 0; i < st.armies.length; i++) {
      var a = st.armies[i];
      if (a.owner >= 0 && wars.indexOf(a.owner) >= 0 && a.divisions.length && M.tileDist(st, a.tile, ti) === 1) return true;
    }
    return false;
  }
  function frontTiles(st, civId) {
    var out = {};
    var civ = getCiv(st, civId); if (!civ) return out;
    var wars = civ.wars || []; if (!wars.length) return out;
    for (var i = 0; i < st.tiles.length; i++) {
      var t = st.tiles[i]; if (!t || t.owner !== civId) continue;
      if (tileOnFrontline(st, civId, i)) out[i] = 1;
    }
    return out;
  }
  function armyBattleShock(st, army, won) {
    if (!army || !getArmy(st, army.id)) return;
    ensureWarState(army);
    if (won) { army.morale = Math.min(100, army.morale + 8); army.org = Math.max(0, army.org - 10); }
    else { army.morale = Math.max(0, army.morale - 18); army.org = Math.max(0, army.org - 22); }
  }
  // 每年：补给恢复/损耗、组织度与士气增减、驻城休整
  function processArmyWarState(st, civ) {
    if (!civ || !civ.alive) return;
    st.armies.forEach(function (a) {
      if (a.owner !== civ.id) return;
      ensureWarState(a);
      if (a.settler || a.engineer) return;
      var sup = armySupplyInfo(st, a);
      var cc = cityCenterAt(st, a.tile);
      var inCity = !!(cc && cc.owner === civ.id);
      var orgD = sup.level === 1 ? 6 : (sup.level === 0.5 ? 1 : -8);
      var morD = sup.level === 1 ? 3 : (sup.level === 0.5 ? -1 : -8);
      if (inCity) { orgD += 8; morD += 5; }
      else if (sup.own) { orgD += 2; morD += 1; }
      if (civ.stockShort && civ.stockShort.grain) morD -= 6;
      a.org = Math.max(0, Math.min(100, a.org + orgD));
      a.morale = Math.max(0, Math.min(100, a.morale + morD));
      if (sup.level === 0) a.divisions.forEach(function (d) { d.strength = Math.max(5, d.strength - 4); });
      else if (sup.level === 0.5) a.divisions.forEach(function (d) { d.strength = Math.max(5, d.strength - 1); });
    });
  }
  function isFord(st, idx) { return !!(st.tiles[idx] && st.tiles[idx].feature === 'ford'); }
  function hasBridge(st, a, b) { return !!(st.bridgeEdges && st.bridgeEdges[M.edgeKey(a, b)]); }
