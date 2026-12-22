/* 王冠与山河 · 地图模式数据层（B-007，2D/3D/图例/小地图共用）
 * 只读 LC.state + LC.C / LC.Game，不改规则、不碰 DOM、不依赖 LC.UI。
 * 挂载：LC.MapModes
 *   MODES / MODE_BY_ID          模式注册表（政治/资源/关系/省份/军团）
 *   REL_COLORS / REL_BANDS      关系六档（阈值与规则 relationTier 一致：-40 起为敌对）
 *   UNREST_BANDS / CORRUPTION_HATCH / hatchLevel / unrestBand
 *   RES_COLORS / resourceOfTile 资源点（只认地图上真实存在的 feature：铁/马/盐/粮/文脉）
 *   ARMY_COLORS / ARMY_LABELS / armyState / armyPowerOf
 *   provinceCache / provinceOfTile / provinceFill
 *   tileFill(st, idx, mode)     2D/3D 填色（关系=关系色或我国淡金；省份=民怨档色/他国灰；其余 null）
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
    { id: 'armies',    label: '军团', icon: 'i-sword', title: '军团：高亮尚有行动力的部队' }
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
    return '';
  };

  // ---------- 自检（纯函数；E2E/Node 都可调用） ----------
  MM._selftest = function () {
    var out = { ok: true, checks: [], modeCount: MM.MODES.length };
    function ck(name, cond) { out.checks.push({ name: name, ok: !!cond }); if (!cond) out.ok = false; }
    ck('5 modes', MM.MODES.length === 5);
    ck('mode order', MM.MODES.map(function (m) { return m.id; }).join(',') === 'political,resources,relations,provinces,armies');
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
    return out;
  };
})();
