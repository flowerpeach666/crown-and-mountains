/* 王冠与山河 · 地图模式数据层（B-007，2D/3D/图例/小地图共用）
 * 只读 LC.state + LC.C / LC.Game，不改规则、不碰 DOM、不依赖 LC.UI。
 * 挂载：LC.MapModes
 *   MODES / MODE_BY_ID          模式注册表（政治/资源/关系/省份/军团/后勤/威胁）
 *   REL_COLORS / REL_BANDS      关系六档（阈值与规则 relationTier 一致：-40 起为敌对）
 *   UNREST_BANDS / CORRUPTION_HATCH / hatchLevel / unrestBand
 *   RES_COLORS / resourceOfTile 资源点（只认地图上真实存在的 feature：铁/马/盐/粮/文脉）
 *   ARMY_COLORS / ARMY_LABELS / armyState / armyPowerOf
 *   provinceCache / provinceOfTile / provinceFill
 *   tileFill(st, idx, mode)     2D/3D 填色（关系=关系色或我国淡金；省份=民怨档色/他国灰；
 *                               后勤=我军补给档色+补给半径底色；威胁=前线/敌军/腹地；资源/军团 null）
 *   modeData(st, mode)          后勤/威胁的缓存数据（供渲染层画标记）；invalidateModeCache() 清缓存
 *   legendHTML(mode)            非政治模式的 #mapLegend 内容（<span><i></i>标签</span>）
 *   _selftest()                 纯函数自检（阈值/色表/分类）
 */
(function () {
  'use strict';
  var LC = (typeof window !== 'undefined' ? window : globalThis).LC =
    (typeof window !== 'undefined' ? window : globalThis).LC || {};
  var MM = LC.MapModes = LC.MapModes || {};

  // ---------- 模式注册表（顺序与样稿左栏一致） ----------
  MM.MODES = [
    { id: 'political', label: '政治', icon: 'i-flag', title: '政治：国界与归属' },
    { id: 'resources', label: '资源', icon: 'i-gem',  title: '资源：产出与分布' },
    { id: 'relations', label: '关系', icon: 'i-env',  title: '关系：按对列国的亲疏着色' },
    { id: 'provinces', label: '省份', icon: 'i-map',  title: '省份：发展与民怨热图' },
    { id: 'armies',    label: '军团', icon: 'i-sword', title: '军团：高亮尚有行动力的部队' },
    { id: 'supply',    label: '后勤', icon: 'i-scroll', title: '后勤：我军补给状况与补给半径覆盖' },
    { id: 'threat',    label: '威胁', icon: 'i-cross',  title: '威胁：我国前线与交战国野战军团' }
  ];
  MM.MODE_BY_ID = {};
  MM.MODES.forEach(function (m) { MM.MODE_BY_ID[m.id] = m; });
  MM.DEFAULT_MODE = 'political';
  MM.mode = function (id) { return MM.MODE_BY_ID[id] || MM.MODE_BY_ID.political; };

  // ---------- 关系（对我国的亲疏） ----------
  // 阈值与 js/core/game_parts/40_characters_diplomacy.js 的 REL_TIERS 一致：
  // close>=60, friendly>=30, warm>=10, neutral>=-10, cold>=-40, hostile<-40
  MM.REL_COLORS = {
    close: '#3f7f6e', friendly: '#5f8f5a', warm: '#8a9a4e',
    neutral: '#8a8578', cold: '#b07a3f', hostile: '#a8453a'
  };
  MM.REL_BANDS = [
    { id: 'close',    min: 60,   name: '亲密', label: '≥ 60',          color: MM.REL_COLORS.close },
    { id: 'friendly', min: 30,   name: '友善', label: '30 – 59',       color: MM.REL_COLORS.friendly },
    { id: 'warm',     min: 10,   name: '温和', label: '10 – 29',       color: MM.REL_COLORS.warm },
    { id: 'neutral',  min: -10,  name: '中立', label: '−10 – 9',       color: MM.REL_COLORS.neutral },
    { id: 'cold',     min: -40,  name: '冷淡', label: '−40 – −10',     color: MM.REL_COLORS.cold },
    { id: 'hostile',  min: -1e9, name: '敌对', label: '< −40',         color: MM.REL_COLORS.hostile }
  ];
  MM.OWN_COLOR = '#e0b96a';
  MM.relationBand = function (rel) {
    rel = Number(rel) || 0;
    for (var i = 0; i < MM.REL_BANDS.length; i++) if (rel >= MM.REL_BANDS[i].min) return MM.REL_BANDS[i];
    return MM.REL_BANDS[MM.REL_BANDS.length - 1];
  };
  MM.relationOf = function (st, ownerId) {
    var civ = st && st.civs ? st.civs[st.playerCiv] : null;
    if (!civ || ownerId === null || ownerId === undefined) return null;
    if (ownerId === st.playerCiv) return { rel: 100, band: MM.REL_BANDS[0], own: true };
    var rel = (civ.rel && civ.rel[ownerId] !== undefined) ? Number(civ.rel[ownerId]) : 0;
    var band = null;
    try {
      var tier = LC.Game && LC.Game.relationTier ? LC.Game.relationTier(rel) : null;
      if (tier && MM.REL_COLORS[tier.id]) band = { id: tier.id, name: tier.name, color: MM.REL_COLORS[tier.id] };
    } catch (e) { band = null; }
    if (!band) band = MM.relationBand(rel);
    return { rel: rel, band: band, own: false };
  };

  // ---------- 省份（民怨五档 + 腐败斜纹） ----------
  MM.UNREST_BANDS = [
    { max: 19,  color: '#3f6b52', label: '民怨 0 – 19' },
    { max: 39,  color: '#5f7f4a', label: '民怨 20 – 39' },
    { max: 59,  color: '#9a9a4a', label: '民怨 40 – 59' },
    { max: 79,  color: '#b07a3a', label: '民怨 60 – 79' },
    { max: 100, color: '#a8453a', label: '民怨 80 – 100' }
  ];
  // 腐败 ≥20% 起画斜纹；档位 1/2/3（20–39 / 40–69 / ≥70）；spacing 供 2D 屏幕像素参考
  MM.CORRUPTION_HATCH = [
    { min: 20, level: 1, spacing: 18, alpha: 0.35 },
    { min: 40, level: 2, spacing: 12, alpha: 0.50 },
    { min: 70, level: 3, spacing: 8,  alpha: 0.65 }
  ];
  MM.GRAY = '#2f3a3c';
  MM.unrestBand = function (unrest) {
    var u = Number(unrest) || 0; if (u < 0) u = 0;
    for (var i = 0; i < MM.UNREST_BANDS.length; i++) if (u <= MM.UNREST_BANDS[i].max) return MM.UNREST_BANDS[i];
    return MM.UNREST_BANDS[MM.UNREST_BANDS.length - 1];
  };
  MM.hatchLevel = function (corruption) {
    var c = Number(corruption) || 0;
    if (c >= 70) return 3;
    if (c >= 40) return 2;
    if (c >= 20) return 1;
    return 0;
  };
  MM.hatchSpec = function (level) {
    for (var i = 0; i < MM.CORRUPTION_HATCH.length; i++) if (MM.CORRUPTION_HATCH[i].level === level) return MM.CORRUPTION_HATCH[i];
    return null;
  };

  // 省详情缓存（provinceDetail 会汇总城市人口；按省数组签名失效，避免每帧重复计算）
  var _provSt = null, _provSig = '', _provMap = {};
  MM.provinceCache = function (st) {
    if (!st || !st.provinces || !LC.Game) return {};
    try {
      var sig = (st.cities ? st.cities.length : 0) + '|' + st.provinces.length + '|';
      for (var i = 0; i < st.provinces.length; i++) {
        var p = st.provinces[i];
        sig += p.id + ':' + p.owner + ':' + (p.unrest || 0) + ':' + (p.corruption || 0) + ':' +
          (p.development || 0) + ':' + (p.adminLevel || 0) + ':' + ((p.cityIds || []).length) + ':' +
          (p.capitalCityId || '') + ';';
      }
      if (st === _provSt && sig === _provSig) return _provMap;
      var map = {};
      for (var j = 0; j < st.provinces.length; j++) {
        var pp = st.provinces[j];
        try { map[pp.id] = LC.Game.provinceDetail(st, pp); } catch (e) { map[pp.id] = null; }
      }
      _provSt = st; _provSig = sig; _provMap = map;
      return map;
    } catch (e2) { return {}; }
  };
  MM.provinceOfTile = function (st, t) {
    if (!st || !t || t.cityId === null || t.cityId === undefined) return null;
    var pid = null;
    try {
      if (LC.Game && LC.Game.provinceIdOfTile && t.i !== undefined) pid = LC.Game.provinceIdOfTile(st, t.i);
    } catch (e) { pid = null; }
    if (!pid) return null;
    var map = MM.provinceCache(st);
    return map[pid] || null;
  };
  // 省份模式填色：本国民怨档色（腐败档位另外返回）；他国/已占但未编省=灰；水面/无主=null
  MM.provinceFill = function (st, t) {
    if (!st || !t) return null;
    var C = LC.C || {};
    var ter = (C.TERRAIN && C.TERRAIN[t.terrain]) || null;
    if (ter && ter.water) return null;
    if (t.owner === null || t.owner === undefined) return null;
    var pd = MM.provinceOfTile(st, t);
    if (!pd) {
      return { hex: MM.GRAY, alpha: 0.45, hatch: 0, kind: 'unprovinced', own: false, provId: null };
    }
    if (pd.owner === st.playerCiv) {
      var band = MM.unrestBand(pd.unrest);
      return {
        hex: band.color, alpha: 0.60, hatch: MM.hatchLevel(pd.corruption), kind: 'own', own: true,
        unrest: pd.unrest, corruption: pd.corruption, provId: pd.id, capitalCityId: pd.capitalCityId
      };
    }
    return { hex: MM.GRAY, alpha: 0.45, hatch: 0, kind: 'foreign', own: false, provId: pd.id };
  };

  // ---------- 资源点（地图上真实存在的 feature） ----------
  // 铁/马/盐/粮 = RESOURCE_FEATURE_RES；文脉 = scholar；丝/茶/酒 只是城市产出（不占格）
  MM.RES_COLORS = {
    iron: '#9aa7b0', horse: '#b07f64', salt: '#d8d8cf', grain: '#c9b25a',
    scholar: '#8bb7de', silk: '#d9a0b8', tea: '#8fb56e', wine: '#b8657a'
  };
  MM.RES_ORDER = ['iron', 'horse', 'salt', 'grain', 'scholar'];
  MM.CITY_LUX = [
    { id: 'silk', label: '丝绸', color: MM.RES_COLORS.silk },
    { id: 'tea',  label: '茶叶', color: MM.RES_COLORS.tea },
    { id: 'wine', label: '美酒', color: MM.RES_COLORS.wine }
  ];
  MM.resourceOfTile = function (st, t) {
    if (!t || !t.feature) return null;
    var C = LC.C || {}, G = LC.Game || {};
    var f = C.FEATURES && C.FEATURES[t.feature];
    if (!f) return null;
    var fr = C.RESOURCE_FEATURE_RES || {};
    var rid = fr[t.feature] || null;
    var isScholar = t.feature === 'scholar';
    if (!rid && !isScholar) return null;   // 关隘/渡口等不是资源
    var revealed = true;
    if (rid) {
      var def = C.RESOURCES && C.RESOURCES[rid];
      if (def && def.revealTech) {
        var civ = st && st.civs ? st.civs[st.playerCiv] : null;
        if (civ) revealed = (civ.techs || []).indexOf(def.revealTech) >= 0;
      }
    }
    var grade = { name: '平庸', yield: 2 };
    try { if (G.resourcePointGrade) grade = G.resourcePointGrade(t); } catch (e) { /* 保持默认 */ }
    var imp = (t.improvement && C.IMPROVEMENTS) ? C.IMPROVEMENTS[t.improvement] : null;
    var improved = !!(imp && imp.feature === t.feature);
    var bonus = (rid && imp && imp.res && imp.res[rid]) || 0;
    var color = MM.RES_COLORS[rid || t.feature] || f.color || '#c9b25a';
    return {
      feature: t.feature, rid: rid, name: f.name, glyph: f.glyph || '?', color: color,
      base: grade.yield, bonus: bonus, yield: (grade.yield || 0) + bonus, grade: grade.name,
      improved: improved, revealed: revealed, owner: (t.owner === undefined ? -1 : t.owner)
    };
  };

  // ---------- 军团（行动状态/归属 + 战力附注） ----------
  MM.ARMY_COLORS = {
    ready: '#e0b96a', spent: '#8b948f', enemy: '#c0563f', foreign: '#c98a45', rebel: '#8f3a33'
  };
  MM.ARMY_LABELS = {
    ready: '可行动', spent: '已行动', enemy: '敌军', foreign: '他国', rebel: '叛军 / 流寇'
  };
  MM.armyState = function (st, a) {
    if (!a) return 'spent';
    if (a.owner === -1) return 'rebel';
    if (!st) return 'foreign';
    if (a.owner === st.playerCiv) return (a.mp > 0 ? 'ready' : 'spent');
    try {
      if (LC.Game && LC.Game.isWar && LC.Game.isWar(st, st.playerCiv, a.owner)) return 'enemy';
    } catch (e) { /* 按他国处理 */ }
    return 'foreign';
  };
  MM.armyPowerOf = function (st, a) {
    if (!st || !a || !LC.Game || !LC.Game.armyPower) return 0;
    try {
      return Math.round(LC.Game.armyPower(st, a, 'atk') + LC.Game.armyPower(st, a, 'def'));
    } catch (e) { return 0; }
  };

  // ---------- 0.9 lens：后勤（supply）/ 威胁（threat） ----------
  // 后勤数据：LC.Game.armySupplyInfo(st, army) → { level: 1 | 0.5 | 0, dist, own, label, range }
  // 威胁数据：LC.Game.tileOnFrontline(st, playerCiv, tileIdx)（我国接敌格）+ 与我国交战的野战军团所在格
  // 两者都由 _modeData 按「状态 + 军团/城市签名」缓存；渲染层每帧可调 invalidateModeCache()。
  MM.SUPPLY_COLORS = { full: '#4fb37a', tight: '#e0a33a', none: '#c65a4a' };
  MM.SUPPLY_LABELS = { full: '充足', tight: '紧张', none: '断绝' };
  MM.SUPPLY_ALPHA = { army: { full: 0.78, tight: 0.74, none: 0.78 }, wave: 0.34, zoneFull: 0.16, zoneTight: 0.14 };
  MM.supplyKey = function (level) {
    var lv = Number(level);
    if (!isFinite(lv)) lv = 0;
    if (lv >= 0.75) return 'full';
    if (lv >= 0.25) return 'tight';
    return 'none';
  };
  MM.THREAT_COLORS = { front: '#e08a3a', enemy: '#b8322a', calm: '#46585f' };
  MM.THREAT_ALPHA = { front: 0.62, enemy: 0.78, calm: 0.12 };
  MM.supplyInfo = function (st, a) {
    var info = null;
    try { if (LC.Game && LC.Game.armySupplyInfo) info = LC.Game.armySupplyInfo(st, a); } catch (e) { info = null; }
    if (!info) info = { level: 1, dist: 0, own: true, label: '充足', range: 0 };
    return info;
  };
  function _supRank(k) { return k === 'full' ? 2 : (k === 'tight' ? 1 : 0); }
  function _supNbs(st, i) {
    try { if (LC.Map && LC.Map.neighborsOfTile) return LC.Map.neighborsOfTile(st, i) || []; } catch (e) { /* 无地图模块 */ }
    return [];
  }
  // 我方军团：owner===playerCiv、有编制、非拓荒队（按任务口径，不排除工程队）
  function _supOwnField(st, a) {
    return !!(a && st && a.owner === st.playerCiv && !a.settler && a.divisions && a.divisions.length > 0);
  }
  // 敌国野战军团：与我交战的他国、有编制
  function _supEnemyField(st, a, wars) {
    return !!(a && a.owner >= 0 && a.owner !== st.playerCiv && wars.indexOf(a.owner) >= 0 && a.divisions && a.divisions.length > 0);
  }
  // 自本国城起的补给半径覆盖：与 armySupplyInfo 同口径（本国满补 7、境外 5，粮仓 +1；超出后 5 格为紧张）
  function _supplyZone(st, map) {
    var civ = st.civs ? st.civs[st.playerCiv] : null;
    if (!civ || !civ.cities || !civ.cities.length || !st.tiles || !st.tiles.length) return;
    var TER = (LC.C && LC.C.TERRAIN) || null; if (!TER) return;
    var byId = {}, ci;
    for (ci = 0; ci < (st.cities || []).length; ci++) byId[st.cities[ci].id] = st.cities[ci];
    var G = LC.Game || {};
    var MAXC = 13, NMAX = Math.round(MAXC * 2);
    for (var cj = 0; cj < civ.cities.length; cj++) {
      var city = byId[civ.cities[cj]]; if (!city || city.tile === undefined || city.tile === null) continue;
      var gran = (city.buildings || []).indexOf('granary') >= 0 ? 1 : 0;
      var fullOwn = 7 + gran, fullFor = 5 + gran;
      var dist = {}; dist[city.tile] = 0;
      var buckets = []; for (var b = 0; b <= NMAX; b++) buckets.push([]);
      buckets[0].push(city.tile);
      for (var bc = 0; bc <= NMAX; bc++) {
        var bucket = buckets[bc];
        while (bucket.length) {
          var u = bucket.pop();
          var du = bc / 2;
          if (dist[u] === undefined || du > dist[u] + 1e-9) continue;
          var tu = st.tiles[u]; if (!tu) continue;
          var full = (tu.owner === st.playerCiv) ? fullOwn : fullFor;
          var lvl = du <= full + 1e-9 ? 'full' : (du <= full + 5 + 1e-9 ? 'tight' : null);
          if (lvl) {
            var ce = map[u];
            if (!ce || ce.kind === 'zone') {
              if (!ce || (ce.kind === 'zone' && ce.key === 'tight' && lvl === 'full')) {
                map[u] = { kind: 'zone', key: lvl, level: lvl === 'full' ? 1 : 0.5 };
              }
            }
          }
          var nbs = _supNbs(st, u);
          for (var n = 0; n < nbs.length; n++) {
            var v = nbs[n], vt = st.tiles[v]; if (!vt) continue;
            var ter = TER[vt.terrain]; if (!ter) continue;
            var riverOk = vt.terrain === 'river' && (vt.feature === 'ford' || (vt.bridge !== undefined && vt.bridge === st.playerCiv));
            if (!ter.pass && !riverOk) continue;
            var step = vt.road ? 0.5 : 1;
            try {
              if (G.isFord && G.isFord(st, v)) step = Math.min(step, 0.5);
              if (G.hasBridge && G.hasBridge(st, u, v)) step = Math.min(step, 0.5);
            } catch (e2) { /* 保持道路/基础步长 */ }
            var nd = du + step;
            if (nd > MAXC + 1e-9) continue;
            if (dist[v] === undefined || nd < dist[v] - 1e-9) { dist[v] = nd; buckets[bc + Math.round(step * 2)].push(v); }
          }
        }
      }
    }
  }
  function _buildSupplyMap(st) {
    var out = { tiles: {}, armies: [] }, map = out.tiles;
    var i, k;
    _supplyZone(st, map);
    var ar = st.armies || [];
    for (i = 0; i < ar.length; i++) {
      var a = ar[i];
      if (!_supOwnField(st, a)) continue;
      var info = MM.supplyInfo(st, a);
      var key = MM.supplyKey(info.level);
      var e = map[a.tile];
      if (!e || e.kind !== 'army' || _supRank(key) < _supRank(e.key)) {
        map[a.tile] = { kind: 'army', key: key, level: info.level, label: info.label || MM.SUPPLY_LABELS[key],
          dist: info.dist, range: info.range, own: !!info.own };
      }
      out.armies.push({ id: a.id, tile: a.tile, level: info.level, key: key, label: info.label || MM.SUPPLY_LABELS[key],
        dist: info.dist, range: info.range, own: !!info.own });
    }
    // 军团周围 1 格：同色淡一档（补给覆盖的直观外扩）
    for (i = 0; i < out.armies.length; i++) {
      var ae = out.armies[i];
      var nb = _supNbs(st, ae.tile);
      for (k = 0; k < nb.length; k++) {
        var ni = nb[k], nt = st.tiles[ni]; if (!nt) continue;
        var nter = (LC.C && LC.C.TERRAIN) ? LC.C.TERRAIN[nt.terrain] : null;
        if (nter && nter.water) continue;
        var cur = map[ni];
        if (cur && cur.kind === 'army') continue;
        if (cur && cur.kind === 'wave' && _supRank(cur.key) >= _supRank(ae.key)) continue;
        map[ni] = { kind: 'wave', key: ae.key, level: ae.level, label: ae.label, own: ae.own, from: ae.tile };
      }
    }
    return out;
  }
  function _buildThreatMap(st) {
    var out = { tiles: {}, enemies: [] }, map = out.tiles;
    var civ = st.civs ? st.civs[st.playerCiv] : null;
    var wars = (civ && civ.wars) ? civ.wars : [];
    var i;
    if (wars.length) {
      for (i = 0; i < (st.armies || []).length; i++) {
        var a = st.armies[i];
        if (!_supEnemyField(st, a, wars)) continue;
        var cur = map[a.tile];
        if (!cur || cur.kind !== 'enemy') map[a.tile] = { kind: 'enemy', owner: a.owner, armyId: a.id };
        out.enemies.push({ tile: a.tile, owner: a.owner, armyId: a.id });
      }
    }
    var G = LC.Game || {};
    for (i = 0; i < (st.tiles || []).length; i++) {
      var t = st.tiles[i]; if (!t) continue;
      if (t.owner === null || t.owner === undefined) continue;
      var cur2 = map[i];
      if (cur2 && cur2.kind === 'enemy') continue;
      if (t.owner === st.playerCiv) {
        var fl = false;
        try { if (G.tileOnFrontline) fl = !!G.tileOnFrontline(st, st.playerCiv, i); } catch (e) { fl = false; }
        map[i] = fl ? { kind: 'front' } : { kind: 'calm', own: true };
      }
    }
    return out;
  }
  function _modeSig(st, mode) {
    var s = mode + '|' + st.playerCiv + '|' + (st.tiles ? st.tiles.length : 0);
    var civ = st.civs ? st.civs[st.playerCiv] : null;
    var wars = (civ && civ.wars) ? civ.wars.slice().sort() : [];
    s += '|w:' + wars.join(',');
    var ar = st.armies || [];
    for (var i = 0; i < ar.length; i++) {
      var a = ar[i];
      s += '|a' + a.id + ':' + a.owner + ':' + a.tile + ':' + (a.divisions ? a.divisions.length : 0) + (a.settler ? 's' : '');
    }
    if (mode === 'supply' && civ && civ.cities && st.cities) {
      var byId = {};
      for (var ci = 0; ci < st.cities.length; ci++) byId[st.cities[ci].id] = st.cities[ci];
      for (var j = 0; j < civ.cities.length; j++) {
        var c = byId[civ.cities[j]]; if (!c) continue;
        s += '|c' + c.id + ':' + c.tile + ':' + c.owner + ':' + ((c.buildings || []).indexOf('granary') >= 0 ? 'g' : '-');
      }
    }
    return s;
  }
  var _modeCache = { supply: { st: null, sig: '', data: null }, threat: { st: null, sig: '', data: null } };
  MM.invalidateModeCache = function () {
    for (var k in _modeCache) { _modeCache[k].st = null; _modeCache[k].sig = ''; _modeCache[k].data = null; }
  };
  function _modeData(st, mode) {
    if (!st || !st.tiles) return null;
    var slot = _modeCache[mode]; if (!slot) return null;
    var sig = _modeSig(st, mode);
    if (slot.st === st && slot.sig === sig && slot.data) return slot.data;
    var data = (mode === 'supply') ? _buildSupplyMap(st) : _buildThreatMap(st);
    slot.st = st; slot.sig = sig; slot.data = data;
    return data;
  }
  MM.modeData = function (st, mode) { return _modeData(st, mode); };

  function _tileIdxOf(st, t, idx) {
    if (typeof idx === 'object' && idx !== null) {
      if (t && t.i !== undefined && t.i !== null) return t.i;
      return (st.tiles && st.tiles.indexOf) ? st.tiles.indexOf(t) : -1;
    }
    return idx;
  }

  // ---------- 颜色工具 ----------
  MM.hexToRgb = function (hex) {
    hex = String(hex || '#888888').replace('#', '');
    if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    var n = parseInt(hex, 16) || 0;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  MM.rgba = function (hex, a) {
    var c = MM.hexToRgb(hex);
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
  };
  MM.mixRgb = function (hexA, hexB, t) {
    var a = MM.hexToRgb(hexA), b = MM.hexToRgb(hexB);
    t = Math.max(0, Math.min(1, t));
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  };

  // ---------- 统一填色（关系 / 省份；资源/军团由渲染层做“压灰”，这里返回 null） ----------
  // 返回 { hex, alpha, own?, kind, hatch?, ... } 或 null
  MM.tileFill = function (st, idx, mode) {
    if (!st || !st.tiles) return null;
    var t = typeof idx === 'object' ? idx : st.tiles[idx];
    if (!t) return null;
    var C = LC.C || {};
    var ter = (C.TERRAIN && C.TERRAIN[t.terrain]) || null;
    if (ter && ter.water) return null;
    if (mode === 'relations') {
      if (t.owner === null || t.owner === undefined) return null;
      var r = MM.relationOf(st, t.owner);
      if (!r) return null;
      if (r.own) return { hex: MM.OWN_COLOR, alpha: 0.22, own: true, kind: 'own' };
      return { hex: r.band.color, alpha: 0.52, own: false, kind: 'rel', rel: r.rel, tierId: r.band.id };
    }
    if (mode === 'provinces') return MM.provinceFill(st, t);
    if (mode === 'supply') {
      var dS = _modeData(st, 'supply');
      var eS = dS ? dS.tiles[_tileIdxOf(st, t, idx)] : null;
      if (!eS) return null;
      if (eS.kind === 'army') {
        return { hex: MM.SUPPLY_COLORS[eS.key], alpha: MM.SUPPLY_ALPHA.army[eS.key], kind: 'army', key: eS.key,
          level: eS.level, label: eS.label, dist: eS.dist, range: eS.range, own: eS.own };
      }
      if (eS.kind === 'wave') {
        return { hex: MM.SUPPLY_COLORS[eS.key], alpha: MM.SUPPLY_ALPHA.wave, kind: 'wave', key: eS.key,
          level: eS.level, label: eS.label, own: eS.own, from: eS.from };
      }
      return { hex: MM.SUPPLY_COLORS[eS.key], alpha: eS.key === 'full' ? MM.SUPPLY_ALPHA.zoneFull : MM.SUPPLY_ALPHA.zoneTight,
        kind: 'zone', key: eS.key, level: eS.level };
    }
    if (mode === 'threat') {
      var dT = _modeData(st, 'threat');
      var eT = dT ? dT.tiles[_tileIdxOf(st, t, idx)] : null;
      if (!eT) return null;
      if (eT.kind === 'enemy') {
        return { hex: MM.THREAT_COLORS.enemy, alpha: MM.THREAT_ALPHA.enemy, kind: 'enemy', tier: 'enemy', owner: eT.owner, armyId: eT.armyId };
      }
      if (eT.kind === 'front') {
        return { hex: MM.THREAT_COLORS.front, alpha: MM.THREAT_ALPHA.front, kind: 'front', tier: 'front' };
      }
      return { hex: MM.THREAT_COLORS.calm, alpha: MM.THREAT_ALPHA.calm, kind: 'calm', tier: 'calm', own: true };
    }
    return null;
  };
  MM.isWashMode = function (mode) { return mode === 'resources' || mode === 'armies'; };
  // 与实施方案 API 表对齐的别名（3D/外部调用方可能用这两个名字）
  MM.washColor = MM.GRAY;
  MM.relationTierOf = MM.relationOf;

  // ---------- 图例（非政治模式；政治模式由 ui.js 复用原图例） ----------
  function sw(hex, label, extra) {
    return '<span><i style="background:' + hex + (extra || '') + '"></i>' + label + '</span>';
  }
  function ring(color, label) {
    return '<span><i style="background:transparent;border:2px solid ' + color + ';border-radius:50%"></i>' + label + '</span>';
  }
  MM.legendHTML = function (mode) {
    var h = '';
    if (mode === 'relations') {
      for (var i = 0; i < MM.REL_BANDS.length; i++) {
        var b = MM.REL_BANDS[i];
        h += sw(b.color, b.name + ' ' + b.label);
      }
      h += ring(MM.OWN_COLOR, '我国（描金）');
      return h;
    }
    if (mode === 'provinces') {
      for (var u = 0; u < MM.UNREST_BANDS.length; u++) {
        h += sw(MM.UNREST_BANDS[u].color, MM.UNREST_BANDS[u].label);
      }
      h += '<span><i style="background:repeating-linear-gradient(45deg,rgba(6,8,8,.85) 0 2px,#a8453a 2px 5px)"></i>腐败 ≥ 20% 斜纹</span>';
      h += ring('#e2c88a', '省城 / 省界金线');
      h += sw(MM.GRAY, '他国 / 未编省（灰）');
      return h;
    }
    if (mode === 'resources') {
      var C = LC.C || {};
      for (var k = 0; k < MM.RES_ORDER.length; k++) {
        var id = MM.RES_ORDER[k];
        var nm = (C.FEATURES && C.FEATURES[id] && C.FEATURES[id].name) || ({ iron: '铁矿', horse: '牧马地', salt: '盐场', grain: '粮仓之地', scholar: '文脉之地' })[id];
        h += sw(MM.RES_COLORS[id], nm);
      }
      h += ring('#e9e2d0', '外圈亮边=已改良');
      h += ring('#8b948f', '空心 ? = 科技未揭示');
      h += '<span>城市物产 丝/茶/酒：见资源账（不占格）</span>';
      return h;
    }
    if (mode === 'armies') {
      var ids = ['ready', 'spent', 'enemy', 'foreign', 'rebel'];
      for (var a = 0; a < ids.length; a++) h += ring(MM.ARMY_COLORS[ids[a]], MM.ARMY_LABELS[ids[a]]);
      h += '<span><i style="background:transparent;border:2px solid #9aa39d;border-radius:2px"></i>方=工程队</span>';
      h += '<span><i style="background:transparent;border:2px solid #9aa39d;transform:rotate(45deg);border-radius:1px"></i>菱=拓荒队</span>';
      return h;
    }
    if (mode === 'supply') {
      var sids = ['full', 'tight', 'none'];
      for (var s = 0; s < sids.length; s++) h += sw(MM.SUPPLY_COLORS[sids[s]], MM.SUPPLY_LABELS[sids[s]] + (s === 0 ? '（补给半径内）' : (s === 1 ? '（超出半径 5 格内）' : '（无补给线可达）')));
      h += ring('#f0d492', '圈=我方野战军团所在格');
      h += '<span>底色=自本国城起的补给半径覆盖</span>';
      return h;
    }
    if (mode === 'threat') {
      h += sw(MM.THREAT_COLORS.front, '前线（我国接敌格）');
      h += sw(MM.THREAT_COLORS.enemy, '敌军（交战国野战军团）');
      h += sw(MM.THREAT_COLORS.calm, '我国腹地（非前线）');
      return h;
    }
    return '';
  };

  // ---------- 自检（纯函数；E2E/Node 都可调用） ----------
  MM._selftest = function () {
    var out = { ok: true, checks: [], modeCount: MM.MODES.length };
    function ck(name, cond) { out.checks.push({ name: name, ok: !!cond }); if (!cond) out.ok = false; }
    ck('7 modes', MM.MODES.length === 7);
    ck('mode order', MM.MODES.map(function (m) { return m.id; }).join(',') === 'political,resources,relations,provinces,armies,supply,threat');
    ck('supply mode registered', !!MM.MODE_BY_ID.supply && MM.MODE_BY_ID.supply.label === '后勤' && !!MM.MODE_BY_ID.supply.icon);
    ck('threat mode registered', !!MM.MODE_BY_ID.threat && MM.MODE_BY_ID.threat.label === '威胁' && !!MM.MODE_BY_ID.threat.icon);
    ck('supplyKey 1 -> full', MM.supplyKey(1) === 'full');
    ck('supplyKey 0.5 -> tight', MM.supplyKey(0.5) === 'tight');
    ck('supplyKey 0 -> none', MM.supplyKey(0) === 'none');
    ck('legend supply', MM.legendHTML('supply').indexOf('充足') >= 0 && MM.legendHTML('supply').indexOf('紧张') >= 0 && MM.legendHTML('supply').indexOf('断绝') >= 0);
    ck('legend threat', MM.legendHTML('threat').indexOf('前线') >= 0 && MM.legendHTML('threat').indexOf('敌军') >= 0);
    ck('rel 60 close', MM.relationBand(60).id === 'close');
    ck('rel 30 friendly', MM.relationBand(30).id === 'friendly');
    ck('rel 10 warm', MM.relationBand(10).id === 'warm');
    ck('rel -10 neutral', MM.relationBand(-10).id === 'neutral');
    ck('rel -40 cold', MM.relationBand(-40).id === 'cold');
    ck('rel -40.1 hostile', MM.relationBand(-40.1).id === 'hostile');
    ck('unrest 19', MM.unrestBand(19).color === '#3f6b52');
    ck('unrest 20', MM.unrestBand(20).color === '#5f7f4a');
    ck('unrest 100', MM.unrestBand(100).color === '#a8453a');
    ck('unrest 140 clamps high', MM.unrestBand(140).color === '#a8453a');
    ck('hatch 20 -> 1', MM.hatchLevel(20) === 1);
    ck('hatch 40 -> 2', MM.hatchLevel(40) === 2);
    ck('hatch 70 -> 3', MM.hatchLevel(70) === 3);
    ck('hatch 19 -> 0', MM.hatchLevel(19) === 0);
    var s0 = { playerCiv: 0 };
    ck('army ready', MM.armyState(s0, { owner: 0, mp: 2 }) === 'ready');
    ck('army spent', MM.armyState(s0, { owner: 0, mp: 0 }) === 'spent');
    ck('army rebel', MM.armyState(s0, { owner: -1, mp: 3 }) === 'rebel');
    ck('army foreign', MM.armyState(s0, { owner: 2, mp: 1 }) === 'foreign');
    if (LC.C && LC.C.FEATURES) {
      var info = MM.resourceOfTile({ playerCiv: 0, civs: [{ techs: ['iron'] }] }, { feature: 'iron', i: 0, owner: 0 });
      ck('resource iron revealed', !!info && info.rid === 'iron' && info.revealed === true && info.yield >= 1);
      var info2 = MM.resourceOfTile({ playerCiv: 0, civs: [{ techs: [] }] }, { feature: 'iron', i: 0, owner: 0 });
      ck('resource iron hidden', !!info2 && info2.revealed === false);
      var info3 = MM.resourceOfTile({ playerCiv: 0, civs: [{ techs: [] }] }, { feature: 'pass', i: 0, owner: 0 });
      ck('pass is not resource', info3 === null);
      ck('legend relations', MM.legendHTML('relations').indexOf('亲密') >= 0);
      ck('legend provinces', MM.legendHTML('provinces').indexOf('民怨') >= 0);
      ck('legend resources', MM.legendHTML('resources').indexOf('铁') >= 0 && MM.legendHTML('resources').indexOf('文脉') >= 0);
      ck('legend armies', MM.legendHTML('armies').indexOf('可行动') >= 0);
    }
    // 后勤 / 威胁：用一张 4 格小地图 + 两支军团（我方 0 格、敌国 2 格）走通 tileFill 全链路
    if (LC.C && LC.C.TERRAIN && LC.C.TERRAIN.plains && LC.C.TERRAIN.ocean && LC.Map && LC.Map.neighborsOfTile && LC.Game && LC.Game.armySupplyInfo) {
      var ft = [], tdefs = [['plains', 0], ['plains', 0], ['plains', 1], ['ocean', null]];
      for (var fi = 0; fi < tdefs.length; fi++) ft.push({ i: fi, q: fi, r: 0, terrain: tdefs[fi][0], owner: tdefs[fi][1] });
      var fs = {
        playerCiv: 0, cols: 4, rows: 1, tiles: ft, turn: 1,
        civs: [{ id: 0, cities: ['c0'], wars: [1], techs: [] }, { id: 1, cities: [], wars: [0], techs: [] }],
        cities: [{ id: 'c0', tile: 1, owner: 0, buildings: [] }],
        armies: [
          { id: 'a1', owner: 0, tile: 0, divisions: [{}], settler: false },
          { id: 'a2', owner: 1, tile: 2, divisions: [{}], settler: false }
        ]
      };
      var sf0 = MM.tileFill(fs, 0, 'supply');
      ck('supply army tile kind/hex', !!sf0 && sf0.kind === 'army' && sf0.hex === MM.SUPPLY_COLORS.full && sf0.alpha > 0.5);
      var sf1 = MM.tileFill(fs, 1, 'supply');
      ck('supply fills (wave/zone) on neighbor', !!sf1 && (sf1.kind === 'wave' || sf1.kind === 'zone') && !!sf1.hex);
      ck('supply water -> null', MM.tileFill(fs, 3, 'supply') === null);
      var tf2 = MM.tileFill(fs, 2, 'threat');
      ck('threat enemy army tile', !!tf2 && tf2.kind === 'enemy' && tf2.hex === MM.THREAT_COLORS.enemy);
      var tf1 = MM.tileFill(fs, 1, 'threat');
      ck('threat own frontline tile', !!tf1 && tf1.kind === 'front' && tf1.hex === MM.THREAT_COLORS.front);
      var tf0 = MM.tileFill(fs, 0, 'threat');
      ck('threat own calm tile', !!tf0 && tf0.kind === 'calm' && tf0.hex === MM.THREAT_COLORS.calm);
      ck('threat water -> null', MM.tileFill(fs, 3, 'threat') === null);
      var mdS = MM.modeData(fs, 'supply');
      ck('supply modeData armies', !!mdS && mdS.armies.length === 1 && mdS.armies[0].tile === 0);
      var mdT = MM.modeData(fs, 'threat');
      ck('threat modeData enemies', !!mdT && mdT.enemies.length === 1 && mdT.enemies[0].tile === 2);
      MM.invalidateModeCache();
    }
    return out;
  };
})();
