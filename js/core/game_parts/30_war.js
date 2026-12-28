  // ---------- 军队 ----------
  function newArmy(st, owner, tileIdx, opts) {
    opts = opts || {};
    var a = { id: nid(st, 'army'), owner: owner, tile: tileIdx, divisions: [], settler: !!opts.settler, engineer: !!opts.engineer, fleet: !!opts.fleet, cargo: null, mp: 0, leaderId: null, xp: 0, level: 1, lifespan: opts.lifespan || null, org: 100, morale: 100 };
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
  // 补给：按到最近本国城市的距离；在本国领土上补给半径更大
  function armySupplyInfo(st, army) {
    ensureWarState(army);
    if (army.settler || army.engineer) return { level: 1, dist: 0, own: true, label: '本部' };
    var civ = getCiv(st, army.owner);
    if (!civ) return { level: 1, dist: 0, own: false, label: '充足' };
    var best = 99;
    // 直接扫一遍 st.cities 并按归属过滤：省掉「逐城 getCity 线性查找」的 O(城²)
    (st.cities || []).forEach(function (c) {
      if (c.owner !== civ.id) return;
      var d = M.tileDist(st, army.tile, c.tile);
      if (d < best) best = d;
    });
    var own = !!(st.tiles[army.tile] && st.tiles[army.tile].owner === civ.id);
    var fullRange = own ? 7 : 5;
    var level = best <= fullRange ? 1 : (best <= fullRange + 5 ? 0.5 : 0);
    return { level: level, dist: best, own: own, label: level === 1 ? '充足' : (level === 0.5 ? '紧张' : '断绝') };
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
