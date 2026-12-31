/* 王冠与山河 · 侧栏与顶栏界面、玩家操作路由 */
(function () {
  'use strict';
  var LC = window.LC, G = LC.Game, C = LC.C, M = LC.Map;
  var U = LC.UI = LC.UI || {};
  U.tab = U.tab || 'city';
  U.selTile = null; U.selCity = null; U.selArmy = null; U.selArmies = []; U.hoverTile = -1; U.reach = {};
  U.tplEdit = null; U.preview = null; U.previewSeed = ''; U.afterEvent = null;
  U.previewSize = U.previewSize || 'standard'; U.pendingAttack = null; U.pendingFormation = null; U.battleSession = null;
  U.guideShown = false; U.flags = {}; U.summaryFinished = false; U.stateKey = '';
  U.TAB_LIST = [['city', '城市'], ['prov', '省份'], ['focus', '国策'], ['army', '军团'], ['court', '朝堂'], ['tech', '科技'], ['diplo', '外交'], ['annals', '国史'], ['log', '纪事'], ['tpl', '编制']];
  U.skipSummary = false; U._floatOnce = null; U._lastTurnDeltas = null; U._tabFadePending = false;
  try { U.skipSummary = localStorage.getItem('wgs_skip_summary') === '1'; } catch (e) { /* 忽略 */ }
  // 0.7.23：地图优先布局——右侧抽屉默认收起（地图全屏），概览常驻；点选/入口按需展开抽屉
  U.mapMode = U.mapMode || 'political';
  U._mapModesCollapsed = false;
  U.sideCollapsed = true;
  U.pagesOpen = false;
  U.followMove = true;
  (function () {
    try {
      var mm0 = localStorage.getItem('wgsh_map_mode');
      if (mm0 && LC.MapModes && LC.MapModes.MODE_BY_ID && LC.MapModes.MODE_BY_ID[mm0]) U.mapMode = mm0;
      var mc0 = localStorage.getItem('mock_mapmodes_collapsed');
      U._mapModesCollapsed = mc0 === '1' || (mc0 === null && window.innerWidth <= 860);
      var fm0 = localStorage.getItem('wgsh_follow_move');
      if (fm0 === '0') U.followMove = false;
    } catch (e0) { /* file:// 下 localStorage 可能不可用 */ }
    U.sideCollapsed = true;
  })();
  U.sfx = function (name) {
    try { var a = LC.Indie && LC.Indie.audio; if (a && a.sfx && typeof a.sfx[name] === 'function') a.sfx[name](); } catch (e) { /* 忽略 */ }
  };
  function floatSpan(key) {
    var f = U._floatOnce; if (!f || !f[key]) return '';
    var v = f[key];
    return '<span class="float-num ' + (v > 0 ? 'pos' : 'neg') + '">' + (v > 0 ? '+' : '') + fmt(v) + '</span>';
  }

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function fmt(v) {
    if (v === undefined || v === null || isNaN(v)) return '—';
    var n = Number(v);
    if (Math.abs(n) >= 100) return String(Math.round(n));
    var r = Math.round(n * 10) / 10;
    return (r % 1 === 0) ? String(r) : r.toFixed(1);
  }
  function sg(v) { var n = Math.round(v * 10) / 10; return (n > 0 ? '+' : '') + (n % 1 === 0 ? String(n) : n.toFixed(1)); }
  function pct(v) { return (v > 0 ? '+' : '') + Math.round(v * 100) + '%'; }
  function st() { return LC.state; }
  function player() { var s = st(); return s ? s.civs[s.playerCiv] : null; }
  function civColorOf(id) { var s = st(); if (!s) return '#888'; if (id === -1) return '#545963'; var c = s.civs[id]; return c ? c.color : '#888'; }
  function bar(frac, cls) {
    var p = Math.max(0, Math.min(100, frac * 100));
    return '<div class="bar ' + (cls || '') + '"><i style="width:' + p.toFixed(1) + '%"></i></div>';
  }
  function modsText(mods) {
    if (!mods) return '';
    var parts = [];
    C.MOD_LABELS && Object.keys(C.MOD_LABELS).forEach(function (k) { if (mods[k]) parts.push(C.MOD_LABELS[k] + ' ' + pct(mods[k])); });
    return parts.join('、');
  }
  function instantText(inst) {
    if (!inst) return '';
    var parts = [];
    Object.keys(inst).forEach(function (k) {
      if (C.EFFECT_LABELS[k]) parts.push(C.EFFECT_LABELS[k] + (inst[k] > 0 ? ' +' : ' ') + inst[k]);
      else parts.push(k + ' +' + inst[k]);
    });
    return parts.join('、');
  }
  function unlockText(list) {
    if (!list || !list.length) return '';
    return '解锁 ' + list.map(function (id) { return C.BUILDING_BY_ID[id] ? C.BUILDING_BY_ID[id].name : (C.UNIT_TYPES[id] ? C.UNIT_TYPES[id].name : id); }).join('、');
  }
  function techActionText(t) {
    var parts = [];
    var u = unlockText(t.unlock); if (u) parts.push(u);
    var rev = [];
    if (C.RESOURCES) Object.keys(C.RESOURCES).forEach(function (rid) { var rr = C.RESOURCES[rid]; if (rr && rr.revealTech === t.id) rev.push(rr.name); });
    if (rev.length) parts.push('显形 ' + rev.join('、'));
    return parts.join('；');
  }
  function techFx(t) {
    var parts = [];
    var m = modsText(t.mods); if (m) parts.push(m);
    var a = techActionText(t); if (a) parts.push(a);
    var i = instantText(t.instant); if (i) parts.push(i);
    return parts.join('；') || '—';
  }
  function focusFx(f) {
    var parts = [];
    var m = modsText(f.mods); if (m) parts.push(m);
    var i = instantText(f.instant); if (i) parts.push(i);
    return parts.join('；') || '—';
  }
  function compText(comp) {
    return C.UNIT_ORDER.filter(function (u) { return (comp[u] || 0) > 0; }).map(function (u) { return C.UNIT_TYPES[u].glyph + (comp[u] || 0); }).join(' ') || '—';
  }
  function counterHint(comp) {
    if (!comp || !C.COUNTER || !C.UNIT_TYPES) return '';
    var total = 0;
    C.UNIT_ORDER.forEach(function (u) { total += comp[u] || 0; });
    if (!total) return '';
    var rows = C.UNIT_ORDER.map(function (e) {
      var sum = 0;
      C.UNIT_ORDER.forEach(function (u) { sum += (comp[u] || 0) * ((C.COUNTER[u] && C.COUNTER[u][e]) || 1); });
      return { e: e, f: sum / total };
    });
    rows.sort(function (a, b) { return b.f - a.f; });
    var best = rows[0], worst = rows[rows.length - 1];
    return '克制：最善打' + C.UNIT_TYPES[best.e].name + '（×' + best.f.toFixed(2) + '）；最怕' + C.UNIT_TYPES[worst.e].name + '（×' + worst.f.toFixed(2) + '）';
  }
  function terrainHint(comp) {
    if (!G.terrainFitTemplate) return '';
    var list = G.terrainFitTemplate(comp);
    if (!list.length) return '';
    return '适性地形：' + list.slice(0, 3).map(function (x) { return x.name + Math.round(x.share * 100) + '%'; }).join(' / ');
  }
  function relLabel(v) { return v >= 60 ? '亲密' : (v >= 30 ? '友善' : (v >= 10 ? '温和' : (v > -10 ? '中立' : (v > -40 ? '冷淡' : '敌对')))); }
  function traitTags(ch) {
    if (!ch.traits.length) return '<span class="faint tiny">无</span>';
    return ch.traits.map(function (tid) {
      var t = C.TRAITS[tid]; if (!t) return '';
      var bad = /怯懦|体弱|暴虐|贪婪|多疑/.test(t.name);
      return '<span class="trait' + (bad ? ' bad' : '') + '" title="' + esc(t.name + '：' + t.desc + (t.mods ? '（' + modsText(t.mods) + '）' : '')) + '">' + esc(t.name) + '</span>';
    }).join('');
  }
  function charStatLine(ch, keys) {
    var s = G.charStats(st(), ch);
    return keys.map(function (k) { return C.STAT_NAMES[k] + ' ' + s[k]; }).join(' · ');
  }
  U.esc = esc; U.fmt = fmt; U.bar = bar; U.sg = sg;

  // ---------- 提示 ----------
  U.toast = function (text, kind) {
    if (!text) return;
    var box = $('toasts'); if (!box) return;
    var el = document.createElement('div');
    el.className = 'toast' + (kind === 'bad' ? ' bad' : (kind === 'good' ? ' good' : ''));
    el.textContent = text;
    box.appendChild(el);
    while (box.children.length > 4) box.removeChild(box.firstChild);
    setTimeout(function () { el.classList.add('out'); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 420); }, 3600);
  };

  // ---------- 选择状态 ----------
  U.validateSelection = function () {
    var s = st(); if (!s) return;
    var civ = player();
    if (U.selCity && !G.getCity(s, U.selCity)) U.selCity = null;
    if (U.selArmy) { var a = G.getArmy(s, U.selArmy); if (!a || !civ || a.owner !== civ.id) U.selArmy = null; }
    U.selArmies = (U.selArmies || []).filter(function (aid) { var aa = G.getArmy(s, aid); return !!(aa && civ && aa.owner === civ.id); });
    if (U.selArmy && U.selArmies.indexOf(U.selArmy) < 0) U.selArmies = [U.selArmy];
    if (U.selTile !== null && (U.selTile < 0 || U.selTile >= s.tiles.length)) U.selTile = null;
    if (U.tplEdit && U.tplEdit.id && !s.templates[U.tplEdit.id]) U.tplEdit = null;
  };
  U.refreshReach = function () {
    var s = st(); var civ = player();
    U.reach = {};
    if (!s || !civ || !civ.alive || !U.selArmy) return;
    var a = G.getArmy(s, U.selArmy);
    if (!a || a.owner !== civ.id) return;
    var rr = G.reachableTiles(s, civ.id, a) || {};
    // 0.7.17 未探明格 handleMapClick 会拦下，高亮就别画出来（2D/3D 共用 U.reach）
    if (G.hasSeen) for (var k in rr) if (!G.hasSeen(s, civ.id, Number(k))) delete rr[k];
    U.reach = rr;
  };
  U.deselectArmy = function () {
    if (!st()) return;
    if (U.selArmy || (U.selArmies && U.selArmies.length)) { U.selArmy = null; U.selArmies = []; U.reach = {}; U.render(); }
  };
  // 0.7.16 奇观选址：点「营造」进入选格模式，点地图上的金框格确认；Esc/右键取消
  U.startWonderPlacement = function (wonderId) {
    var s = st(); if (!s) return false;
    var civ = player(); if (!civ || !civ.alive) return false;
    var city = G.getCity(s, U.selCity), w = C.WONDER_BY_ID[wonderId];
    if (!city || city.owner !== civ.id) { U.toast('请先在城邑页选择一个本国城市', 'bad'); return false; }
    if (!w) return false;
    var chk = G.wonderBuildable(s, civ, city, w);
    if (!chk.ok) { U.toast(chk.msg, 'bad'); return false; }
    U.orderMode = null; U.selArmy = null; U.selArmies = []; U.reach = {};
    U.wonderMode = { cityId: city.id, wonderId: w.id };
    U.render();
    U.toast('为「' + w.name + '」选一格（金框）：' + ((w.site && w.site.text) || '领地内陆地') + '；右键或 Esc 取消', 'good');
    return true;
  };
  U.cancelWonderMode = function (silent) {
    if (!U.wonderMode) return false;
    U.wonderMode = null;
    if (!silent) U.toast('已取消奇观选址');
    U.render();
    return true;
  };
  // 0.6.1 框选：选中矩形内所有己方军团（主选中为第一支）
  U.setBoxSelection = function (ids) {
    var s = st(), civ = player(); if (!s || !civ) return;
    ids = (ids || []).filter(function (id) { var a = G.getArmy(s, id); return !!(a && a.owner === civ.id); });
    U.selArmies = ids.slice(); U.selCity = null;
    if (ids.length) {
      U.selArmy = ids[0]; U.tab = 'army';
      var a0 = G.getArmy(s, U.selArmy); if (a0) U.selTile = a0.tile;
    } else U.selArmy = null;
    U.refreshReach(); U.render();
    if (ids.length) U.toast('已框选 ' + ids.length + ' 支军团：点击目的地一起移动（按住 Shift 拖拽框选）', 'good');
  };
  U.handleMapClick = function (idx, opts) {
    var s = st(); if (!s) return;
    var civ = player(); if (!civ || !civ.alive) return;
    // 0.6.3 浅迷雾：未探明的格子不可选中
    if (G.hasSeen && !G.hasSeen(s, civ.id, idx)) { U.toast('那里尚未探明', 'bad'); return; }
    // 0.7.18 点守军圆牌：直接选中城内第一支己方军团（优先非拓荒），不走移动/进攻分支
    if (opts && opts.garrison) {
      var gArmy = G.armiesAt(s, idx).filter(function (a) { return a.owner === civ.id; })
        .sort(function (a, b) { return (a.settler ? 1 : 0) - (b.settler ? 1 : 0); })[0];
      if (gArmy) {
        U.wonderMode = null; U.orderMode = null; U.pendingAttack = null;
        U.selTile = idx; U.selCity = null; U.selArmy = gArmy.id; U.selArmies = [gArmy.id]; U.tab = 'army';
        U.refreshReach(); U.render();
        return;
      }
      // 不是己方守军（例如敌城圆牌）：继续按普通点格处理
    }
    // 0.7.16 奇观选址模式：这一次点击用于确认奇观占格，不进入军团/城市选择流程
    if (U.wonderMode) {
      var wm = U.wonderMode, wcity = G.getCity(s, wm.cityId), ww = C.WONDER_BY_ID[wm.wonderId];
      if (!wcity || wcity.owner !== civ.id || !ww) { U.wonderMode = null; U.toast('奇观选址已失效', 'bad'); U.render(); return; }
      var wsite = G.wonderSiteOk(s, civ, wcity, ww, idx);
      if (!wsite.ok) { U.toast(wsite.msg, 'bad'); return; }
      var wq = G.queueWonder(s, civ, wcity.id, ww.id, idx);
      U.wonderMode = null;
      if (wq.ok) {
        U.selCity = wcity.id; U.selTile = idx;
        U.toast('已开始营造「' + ww.name + '」：选址已锁定', 'good');
        if (LC.Main && LC.Main.autosave) LC.Main.autosave();
      } else U.toast(wq.msg, 'bad');
      U.render();
      return;
    }
    // 0.6.1 框选多军团：点击目的地让所选军团各自前往（多选只走动，进攻需单选）
    if (U.selArmies && U.selArmies.length > 1 && !G.armiesAt(s, idx).some(function (a) { return a.owner === civ.id; })) {
      var moved = 0, blocked = 0, movedId = null;
      U.selArmies.slice().forEach(function (aid) {
        var sa = G.getArmy(s, aid); if (!sa || sa.owner !== civ.id) return;
        var rr = G.reachableTiles(s, civ.id, sa);
        if (!rr[idx]) return;
        if (rr[idx].attack) { blocked++; return; }
        var mr = G.moveArmy(s, civ.id, aid, idx);
        if (mr && mr.ok) { moved++; if (!movedId) movedId = (mr.mergedInto || aid); }
      });
      if (moved) {
        if (G.updateFog) G.updateFog(s);
        U.toast('已指挥 ' + moved + ' 支军团移动' + (blocked ? '（' + blocked + ' 支无法进攻，请单选）' : ''), 'good');
        U.selTile = idx; U.refreshReach(); U.validateSelection(); LC.Main.autosave(); U.render();
        U._followAfterMove(movedId);
      } else if (blocked) U.toast('多选状态只支持移动；进攻请单选军团后再点红格', 'bad');
      else U.toast('目标格不在所选军团的移动范围内', 'bad');
      return;
    }
    if (U.orderMode) {
      var oa = G.getArmy(s, U.orderMode);
      U.orderMode = null;
      if (oa && oa.owner === civ.id) {
        if (idx === oa.tile) { U.toast('目标就是军团所在地，请另选一格', 'bad'); return; }
        var opath = G.findPath(s, civ.id, oa.tile, idx, { settler: oa.settler, fleet: !!oa.fleet });
        if (!opath) { U.toast('那里去不了：道路不通或目标不可达（大河需渡口、浅海/深海需水师等）', 'bad'); return; }
        oa.order = { tile: idx };
        var hadMp = oa.mp;
        if (oa.mp > 0) G.processMoveOrders(s, oa.id);
        var oaNow = G.getArmy(s, oa.id);
        LC.Main.autosave();
        if (!oaNow) U.toast('军团在行军途中发生战斗，行军令已结束', 'good');
        else if (oaNow.order) U.toast('已预设行军令：' + (hadMp > 0 ? '余下 ' + hadMp + ' 行动力已用于前进；' : '') + '下回合起每年自动前进，抵达或受阻后停止', 'good');
        else U.toast('行军令完成：已抵达目标。', 'good');
        U.render(); U._followAfterMove(oa.id); return;
      }
    }
    if (U.selArmy) {
      var army = G.getArmy(s, U.selArmy);
      if (army && army.owner === civ.id && idx !== army.tile) {
        var reach = G.reachableTiles(s, civ.id, army);
        if (reach[idx]) {
          // 进攻：先弹战前评估，确认战术后才开战（防误触）
          if (reach[idx].attack) {
            U.pendingAttack = { armyId: army.id, targetIdx: idx };
            if (U.showAttackPreview) U.showAttackPreview();
            return;
          }
          var res = G.moveArmy(s, civ.id, army.id, idx);
          if (res.ok) {
            if (G.updateFog) G.updateFog(s);
            if (res.mergedInto) U.selArmy = res.mergedInto;
            else if (!G.getArmy(s, U.selArmy)) U.selArmy = null;
            U.selTile = idx;
            U.refreshReach(); U.validateSelection();
            if (res.msg) U.toast(res.msg, res.ok === false ? 'bad' : 'good');
            U.sfx('move');
            LC.Main.autosave();
            U.render();
            U._followAfterMove(res.mergedInto || army.id);
            if (U.checkStates()) return;
            return;
          } else {
            U.toast(res.msg || '无法前往', 'bad'); U.sfx('error');
            U.refreshReach(); U.render(); return;
          }
        }
      }
      // 0.7.13 选中军团后点到不可达的已探明格：明确提示一句再改选（以前静默改选，3D 里看起来像“点了没反应/移不动”）
      if (army && army.owner === civ.id && idx !== army.tile && !(U.selArmies && U.selArmies.length > 1)
          && !G.armiesAt(s, idx).some(function (a) { return a.owner === civ.id; }) && !G.cityCenterAt(s, idx)) {
        U.toast('目标格超出该军团行军范围：金边格可移动，红格可进攻', 'bad');
      }
    }
    // 选择新格
    U.selTile = idx; U.selArmy = null; U.selArmies = []; U.selCity = null;
    var ownArmy = G.armiesAt(s, idx).filter(function (a) { return a.owner === civ.id; }).sort(function (a, b) { return (a.settler ? 1 : 0) - (b.settler ? 1 : 0); })[0];
    var center = G.cityCenterAt(s, idx);
    var openedByMap = false;
    if (ownArmy) { U.selArmy = ownArmy.id; U.selArmies = [ownArmy.id]; U.tab = 'army'; openedByMap = true; }
    else if (center) { U.selCity = center.id; U.tab = 'city'; openedByMap = true; }
    else {
      var tc = s.tiles[idx].cityId ? G.getCity(s, s.tiles[idx].cityId) : null;
      if (tc) { U.selCity = tc.id; }
      U.tab = 'city';
    }
    U.refreshReach();
    // 只有真的选中了城市中心/军团才展开抽屉；点普通地块只更新选中信息、不打断地图视野
    if (openedByMap) U.sideCollapsed = false;
    U.render();
  };

  // ---------- 0.7.22 新 UI 壳（EU4 骨架）：地图模式栏 / 图例 / 概览 / 侧栏 / 跟随 ----------
  U.legendPoliticalHTML = function () {
    var names = [['grassland', '草原'], ['plains', '平原'], ['desert_plains', '沙漠平原'], ['forest', '森林'], ['hills', '丘陵'], ['mountain', '山地'], ['pass', '关隘'], ['desert', '荒漠'], ['tundra', '冻土'], ['coast', '浅海'], ['ocean', '深海']];
    return names.map(function (n) {
      return '<span><i style="background:' + C.TERRAIN[n[0]].color + '"></i>' + n[1] + '</span>';
    }).join('') +
      '<span><i style="background:rgba(255,240,200,.25);outline:1px solid #f0d38c"></i>可移动</span>' +
      '<span><i style="background:rgba(214,72,54,.65)"></i>可进攻</span>' +
      '<span><i style="background:rgba(110,190,120,.55);outline:1px solid #aaebaa"></i>可建城</span>';
  };
  U.renderLegend = function () {
    var leg = $('mapLegend'); if (!leg) return;
    var mode = U.mapMode || 'political';
    var html = mode === 'political' ? U.legendPoliticalHTML() : (LC.MapModes ? LC.MapModes.legendHTML(mode) : '');
    if (html !== U._legendHtmlCache) { leg.innerHTML = html; U._legendHtmlCache = html; }
  };
  U.renderMapModes = function () {
    var el = $('mapModes'); if (!el) return;
    var defs = (LC.MapModes && LC.MapModes.MODES) || [];
    var mode = U.mapMode || 'political';
    var collapsed = !!U._mapModesCollapsed;
    var html = '<button type="button" class="mm-toggle" data-action="mapmodes-toggle" title="' + (collapsed ? '展开' : '折叠') + '地图模式栏">' +
      '<span class="mm-tlabel">地图模式</span><span class="mm-arrow">' + (collapsed ? '»' : '«') + '</span></button>';
    html += defs.map(function (m) {
      return '<button type="button" class="mm' + (m.id === mode ? ' on' : '') + '" data-action="map-mode" data-mode="' + m.id + '" title="' + esc(m.title) + '">' +
        '<svg class="ic" aria-hidden="true"><use href="#' + m.icon + '"></use></svg><span>' + esc(m.label) + '</span></button>';
    }).join('');
    if (html !== U._mapModesHtmlCache) { el.innerHTML = html; U._mapModesHtmlCache = html; }
    if (collapsed) el.classList.add('collapsed'); else el.classList.remove('collapsed');
  };
  U.renderModeTag = function () {
    var el = $('modeTag'); if (!el) return;
    var mode = U.mapMode || 'political';
    var def = LC.MapModes && LC.MapModes.mode ? LC.MapModes.mode(mode) : null;
    if (!def || mode === 'political') { el.classList.remove('show'); el.textContent = ''; return; }
    var txt = '当前模式 · ' + def.label;
    if (el.textContent !== txt) el.textContent = txt;
    el.classList.add('show');
  };
  U.setMapMode = function (mode, opts) {
    if (!LC.MapModes || !LC.MapModes.MODE_BY_ID || !LC.MapModes.MODE_BY_ID[mode]) mode = 'political';
    U.mapMode = mode;
    try { localStorage.setItem('wgsh_map_mode', mode); } catch (e) { /* 忽略 */ }
    var wrap = $('mapWrap'); if (wrap) wrap.setAttribute('data-mapmode', mode);
    try { document.body.setAttribute('data-mapmode', mode); } catch (e2) { /* 忽略 */ }
    U.renderMapModes(); U.renderLegend(); U.renderModeTag();
    if (LC.Render && LC.Render.schedule) LC.Render.schedule();
    // 3D 侧（lead 实现）：可选项保护；未实现时不报错
    if (LC.Map3D && LC.Map3D.active && LC.Map3D.setMapMode) { try { LC.Map3D.setMapMode(mode); } catch (e3) { /* 3D 侧自处理 */ } }
    if (opts && opts.toast && LC.MapModes && LC.MapModes.mode) U.toast('地图模式：' + LC.MapModes.mode(mode).label);
  };
  U.renderOutliner = function () {
    var el = $('outliner'); if (!el) return;
    var s = st(), civ = player(); var html = '';
    if (s && civ) {
      var cap = civ.capitalCityId ? G.getCity(s, civ.capitalCityId) : null;
      var h = '<div class="out-head"><span>概览</span><button type="button" data-action="toggle-side" title="展开右侧栏">»</button></div>';
      // 0.9.0 收起态速览：概览最上面 4 个小 chip（金/人力/稳定/军力），点开抽屉并跳到对应页
      (function () {
        var qd = U._sideCivStats ? U._sideCivStats(s, civ) : null; if (!qd) return;
        var defs = [
          ['金', qd.gold, 'prov', '国库 → 打开省份页（税率 / 军粮 / 省务）', 'mid'],
          ['人力', qd.manpower, 'city', '可征募的丁壮 → 打开城市页', 'mid'],
          ['稳定', qd.stability, 'court', '稳定度 → 打开朝堂页', qd.stability >= 55 ? 'ok' : (qd.stability >= 30 ? 'mid' : 'bad')],
          ['军力', qd.mil, 'army', '全军攻防均值 → 打开军团页', 'mid']
        ];
        var qh = '';
        for (var qi = 0; qi < defs.length; qi++) {
          var qv = defs[qi][1];
          if (qv === undefined || qv === null || qv === '' || !isFinite(qv)) continue;
          qh += '<button type="button" class="qa-chip ' + defs[qi][4] + '" data-action="goto-tab" data-tab="' + defs[qi][2] + '" title="' + esc(defs[qi][3]) + '"><span>' + defs[qi][0] + '</span><b>' + esc(qv) + '</b></button>';
        }
        if (qh) h += '<div class="ol-quick" aria-label="速览">' + qh + '</div>';
      })();
      var advList = U.yearAdvice ? U.yearAdvice() : [];
      h += '<div class="ol-sec ol-advice"><div class="ol-title">本年要点</div>';
      if (!advList.length) h += '<div class="ol-empty">暂无急事</div>';
      advList.forEach(function (it, i) {
        h += '<button type="button" class="ol-adv" data-action="advice-jump" data-idx="' + i + '" title="点击前往"><b>' + esc(it.short) + '</b><span>' + esc(it.text) + '</span></button>';
      });
      h += '</div>';
      h += '<div class="ol-sec"><div class="ol-title">城市</div><div class="ol-row">' + esc(civ.name) + (cap ? ' · 都城 ' + esc(cap.name) : '') + '<span>' + civ.cities.length + ' 座</span></div></div>';
      h += '<div class="ol-sec"><div class="ol-title">军团</div>';
      var arms = s.armies.filter(function (a) { return a.owner === civ.id; });
      if (!arms.length) h += '<div class="ol-empty">暂无军团</div>';
      else {
        arms.sort(function (a, b) { return (b.mp > 0 ? 1 : 0) - (a.mp > 0 ? 1 : 0); });
        arms.slice(0, 5).forEach(function (a) {
          h += '<div class="ol-row">' + esc(G.armyName(s, a)) + '<span>行军 ' + a.mp + '/' + G.maxArmyMP(s, a) + (a.divisions && a.divisions.length ? ' · ' + a.divisions.length + ' 队' : '') + '</span></div>';
        });
        if (arms.length > 5) h += '<div class="ol-empty">另有 ' + (arms.length - 5) + ' 支…</div>';
      }
      h += '</div>';
      h += '<div class="ol-sec"><div class="ol-title">进行中</div>';
      var qn = 0;
      civ.cities.forEach(function (cid) {
        var c = G.getCity(s, cid); if (!c || !c.queue || !c.queue.length) return;
        c.queue.forEach(function (it) {
          if (qn >= 6) return;
          qn++;
          var p = Number(it.progress || 0), cost = Number(it.cost || 0);
          var pct = cost > 0 ? Math.min(100, Math.round(p / cost * 100)) : 0;
          h += '<div class="ol-row">' + esc(it.name || '进行中') + '<span>' + pct + '% · ' + esc(c.name) + '</span></div>';
        });
      });
      if (!qn) h += '<div class="ol-empty">营造队列空闲</div>';
      h += '</div>';
      h += '<div class="ol-sec"><div class="ol-title">研究</div>';
      if (civ.research && C.TECH_BY_ID && C.TECH_BY_ID[civ.research]) {
        var tr = C.TECH_BY_ID[civ.research], tp = civ.techProgress[civ.research] || 0;
        h += '<div class="ol-row">' + esc(tr.name) + '<span>' + Math.floor(tp) + ' / ' + tr.cost + '</span></div>';
      } else h += '<div class="ol-empty">未选课题</div>';
      h += '</div>';
      h += '<div class="ol-sec"><div class="ol-title">国策</div>';
      if (civ.focus && C.FOCUS_BY_ID && C.FOCUS_BY_ID[civ.focus]) {
        var fo = C.FOCUS_BY_ID[civ.focus], fp = civ.focusProgress[civ.focus] || 0;
        h += '<div class="ol-row">' + esc(fo.name) + '<span>' + Math.min(fp, fo.cost) + ' / ' + fo.cost + ' 年</span></div>';
      } else h += '<div class="ol-empty">未定国策</div>';
      h += '</div>';
      html = h;
    }
    if (html !== U._outlinerHtmlCache) { el.innerHTML = html; U._outlinerHtmlCache = html; }
  };
  U.applySideState = function () {
    var side = $('side'), out = $('outliner');
    if (side) side.classList.toggle('collapsed', !!U.sideCollapsed);
    if (out) out.style.display = U.sideCollapsed ? 'block' : 'none';
  };
  U.applyFollowBtn = function () {
    var b = document.querySelector('[data-action="toggle-follow"]'); if (!b) return;
    b.classList.toggle('on', !!U.followMove);
    b.textContent = U.followMove ? '跟随✓' : '跟随';
    b.setAttribute('aria-pressed', U.followMove ? 'true' : 'false');
  };
  U.citySub = function (name) {
    var tc = $('tabContent'); if (!tc) return;
    var map = { overview: 'cpOverview', build: 'cpBuild', recruit: 'cpRecruit', prov: 'cpProv' };
    if (name === 'overview') {
      var btns0 = tc.querySelectorAll('[data-action="city-sub"]');
      for (var i0 = 0; i0 < btns0.length; i0++) btns0[i0].classList.toggle('on', btns0[i0].getAttribute('data-sub') === name);
      try { tc.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e0) { tc.scrollTop = 0; }
      return;
    }
    var el = document.getElementById(map[name] || 'cpOverview');
    var btns = tc.querySelectorAll('[data-action="city-sub"]');
    for (var i = 0; i < btns.length; i++) btns[i].classList.toggle('on', btns[i].getAttribute('data-sub') === name);
    if (!el) { try { tc.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { tc.scrollTop = 0; } return; }
    var r0 = tc.getBoundingClientRect(), r = el.getBoundingClientRect();
    var top = Math.max(0, tc.scrollTop + (r.top - r0.top) - 8);
    try { tc.scrollTo({ top: top, behavior: 'smooth' }); } catch (e2) { tc.scrollTop = top; }
  };
  // 3D 镜头跟随行军（3D 侧由 LC.Map3D.followTile 实现；UI 侧只负责在移动成功后调用）
  U._followAfterMove = function (armyId) {
    if (!U.followMove) return;
    if (!(LC.Map3D && LC.Map3D.followTile)) return;
    var s = st(); if (!s) return;
    var id = armyId || U.selArmy;
    var a = (id ? G.getArmy(s, id) : null) || (U.selArmy && G.getArmy(s, U.selArmy)) || null;
    if (!a) return;
    var fire = function () {
      if (!U.followMove || !(LC.Map3D && LC.Map3D.active && LC.Map3D.followTile)) return;
      var s2 = st(); if (!s2) return;
      var a2 = (id ? G.getArmy(s2, id) : null) || (U.selArmy && G.getArmy(s2, U.selArmy)) || null;
      if (!a2) return;
      try { LC.Map3D.followTile(a2.tile); } catch (e) { /* 3D 侧可选项 */ }
    };
    // 已在 3D 内：立即跟随（避免地图重绘占住主线程时 60ms 定时器被拖后）；否则等 3D 进入后再调用
    if (LC.Map3D.active) fire(); else setTimeout(fire, 60);
  };
  U._modeInfo = function () {
    var leg = $('mapLegend'), out = $('outliner');
    return {
      mode: U.mapMode, legendCount: leg ? leg.querySelectorAll('span').length : 0,
      collapsed: !!U._mapModesCollapsed, sideCollapsed: !!U.sideCollapsed,
      outlinerVisible: !!(out && out.style.display !== 'none' && out.children.length > 0),
      follow: !!U.followMove
    };
  };
  U._followInfo = function () {
    return { followMove: !!U.followMove, followReady: !!(LC.Map3D && LC.Map3D.followTile), active3D: !!(LC.Map3D && LC.Map3D.active) };
  };

  // ---------- 渲染入口 ----------
  U.render = function () {
    var s = st();
    // 0.9.0 抽屉 2.0：固定底栏（#sideFoot）只建一次，插在 #tabContent 之后（外层，不被 innerHTML 冲掉）
    var foot0 = U._ensureSideChrome ? U._ensureSideChrome() : null;
    if (foot0) foot0.style.display = s ? '' : 'none';
    if (!s) {
      $('topbar').innerHTML = ''; var sh0 = $('sideHead'); if (sh0) sh0.innerHTML = ''; $('tabContent').innerHTML = ''; $('selHint').textContent = '';
      U._topHtmlCache = ''; U._tabsHtmlCache = ''; U._tabHtmlCache = '';
      var gc0 = $('guideCard'); if (gc0) { gc0.innerHTML = ''; gc0.style.display = 'none'; }
      U.renderMapModes(); U.renderLegend(); U.renderOutliner(); U.applySideState(); U.renderModeTag();
      if (LC.Render) LC.Render.schedule();
      return;
    }
    U.validateSelection();
    U.renderTop();
    U.renderTabs();
    var tc = $('tabContent');
    var scroll = U._tabScroll || 0;
    // 局部刷新：HTML 串没变就不重写 DOM，避免每次点击都重建整块面板（保焦点/滚动）
    var tabHtml = U.renderTabBody() || '';
    // 0.9.0 抽屉 2.0：正文顶部加「结论卡 + 本页分段 pill」；写入 DOM 后剪掉找不到落点的分段药丸
    var chromeTop = U.sideTopHTML ? U.sideTopHTML() : '';
    if (chromeTop) tabHtml = chromeTop + tabHtml;
    if (tabHtml !== U._tabHtmlCache) {
      tc.innerHTML = tabHtml; tc.scrollTop = scroll; U._tabHtmlCache = tabHtml;
      if (U._sideSegPrune) U._sideSegPrune(tc);
      if (U._tabFadePending) { U._tabFadePending = false; tc.classList.remove('tab-fade'); void tc.offsetWidth; tc.classList.add('tab-fade'); }
    }
    U.renderHint();
    U.guideTick();
    U.renderMapModes();
    U.renderLegend();
    U.renderOutliner();
    U.applySideState();
    U.renderModeTag();
    if (LC.Render) { LC.Render.computeLayout(); LC.Render.schedule(); }
    // 0.6.3：3D 近景打开时，状态一变就原位重建（保留相机）
    if (LC.Map3D && LC.Map3D.active && LC.Map3D.refreshIfNeeded) LC.Map3D.refreshIfNeeded();
  };

    U.renderTop = function () {
    var s = st(); var civ = player(); var tb = $('topbar'); if (!civ) { tb.innerHTML = ''; U._topHtmlCache = ''; return; }
    var ruler = G.getRuler(s, civ);
    var inc = G.civIncome(s, civ);
    var score = G.score(s, civ);
    var mil = Math.round(G.civMilitaryPower(s, civ));
    var era = G.eraState(s);
    var adviceNow = U.yearAdvice ? U.yearAdvice() : [];
    var wonderGoals = G.activeWonderGoals ? G.activeWonderGoals(s) : [];
    var wonderGoalNames = wonderGoals.map(function (g) { return g.name; }).join('、');
    var resHtml = '';
    if (civ.research) {
      var t = C.TECH_BY_ID[civ.research]; var p = civ.techProgress[civ.research] || 0;
      resHtml = '<span class="chip research" title="当前研究：' + esc(t.name) + '"><span class="lab">研</span><b>' + esc(t.name) + '</b><span class="muted">' + Math.floor(p) + '/' + t.cost + '</span>' + bar(p / t.cost, 'blue') + '</span>';
    } else if (C.TECHS.some(function (t) { return G.techAvailable(civ, t); })) {
      resHtml = '<span class="chip"><span class="lab">研</span><span class="muted">未选课题</span></span>';
    } else {
      resHtml = '<span class="chip" title="全部科技已完成"><span class="lab">研</span><span class="muted">科技已尽</span></span>';
    }
    function delta(v) { return '<span class="delta ' + (v >= 0 ? 'pos' : 'neg') + '">' + (v >= 0 ? '+' : '') + fmt(v) + '</span>'; }
    var stabCls = civ.stability >= 55 ? 'green' : (civ.stability >= 30 ? 'gold' : 'red');
    var g1 = '<span class="chip gold" title="国库；括号为每回合净收入"><span class="lab">金</span><b>' + Math.round(civ.gold) + '</b>' + floatSpan('gold') + delta(inc.gold) + '</span>' +
      '<span class="chip" title="可征募的丁壮"><span class="lab">人力</span><b>' + Math.round(civ.manpower) + '</b>' + floatSpan('manpower') + delta(inc.manpower) + '</span>' + resHtml +
      '<span class="chip" title="科研点库存"><span class="lab">研点</span><b>' + Math.round(civ.sciPool || 0) + '</b>' + floatSpan('sciPool') + delta(inc.sci) + '</span>' +
      '<span class="chip" title="文化：可加速国策、研习政策卡，并计入文化胜利影响力"><span class="lab">文化</span><b>' + fmt(civ.culture) + '</b>' + floatSpan('culture') + delta(inc.culture) + '</span>' +
      '<span class="chip" title="每座神庙每年 +2 信仰；可用信仰换取 5 年神眷"><span class="lab">信仰</span><b>' + fmt(civ.faith || 0) + '</b>' + floatSpan('faith') + (inc.faith ? delta(inc.faith) : '') + '</span>';
    var g2 = '<span class="chip" title="稳定度越高，城市产出越高（0.75～1.25 倍）"><span class="lab">稳定</span><b class="' + stabCls + '">' + Math.round(civ.stability) + '</b>' + floatSpan('stability') + '</span>' +
      '<span class="chip" title="当前时代"><span class="lab">时代</span><b>' + esc(era.name) + '</b></span>' +
      '<span class="chip advice-chip" data-action="advice-open" title="当前时代目标：' + esc(era.goal) + '。点开看本年最该做的三件事"><span class="lab">本年</span><b>' + esc(adviceNow.length ? adviceNow[0].short : '暂无急事') + '</b></span>' +
      (wonderGoals.length ? '<span class="chip" title="被夺或被抢先建成的奇观：夺回，或再建成任意一座奇观以超越（' + esc(wonderGoalNames) + '）"><span class="lab">奇观目标</span><b>' + esc(wonderGoalNames) + '</b></span>' : '') +
      ((s.worldWar && s.worldWar.active) ? '<span class="chip" title="世界大战进行中：五国尽入同一场多方大战，胜负未分"><span class="lab">大战</span><b class="red">进行中</b></span>' : '');
    var moreChips = '<span class="chip"><span class="lab">威望</span><b>' + Math.round(civ.prestige) + '</b>' + floatSpan('prestige') + '</span>' +
      '<span class="chip" title="全军攻防均值，反映军事实力"><span class="lab">军力</span><b>' + mil + '</b></span>' +
      '<span class="chip" title="水师舰船总数（战船+运输船）：可渡浅海、近海作战与沿海攻城加成；每年维护 0.5 金/艘，战船主战、运输船载兵"><span class="lab">水师</span><b>' + (civ.navy || 0) + '</b></span>' +
      (function () {
        var ww = C.WEATHER_BY_ID[s.weather || 'clear'] || C.WEATHER_BY_ID.clear;
        var zoneTxt = '';
        if (s.zoneWeather && G.zoneName) {
          zoneTxt = '｜三带：' + s.zoneWeather.map(function (w, z) { var wd = C.WEATHER_BY_ID[w] || C.WEATHER_BY_ID.clear; return G.zoneName(z) + ' ' + wd.glyph + wd.name; }).join('、') + '｜气候周期：' + ({ normal: '平常', drought: '连年旱', wet: '连年雨', cold: '连年寒' }[s.climateKind || 'normal'] || '平常');
        }
        return '<span class="chip" title="天时（都城所在带）：' + esc(ww.desc) + zoneTxt + '"><span class="lab">天时</span><b style="color:' + ww.color + '">' + ww.glyph + ' ' + ww.name + '</b></span>';
      })() +
      (function () { var nw = C.WEATHER_BY_ID[s.nextWeather || ''] || C.WEATHER_BY_ID.clear; return '<span class="chip" title="明年天时预告（都城所在带，已在岁末预骰）"><span class="lab">明年</span><b style="color:' + nw.color + '">' + nw.glyph + ' ' + nw.name + '</b></span>'; })() +
      '<span class="chip" title="城市、人口、科技、国策、威望综合"><span class="lab">分数</span><b>' + score + '</b>' + floatSpan('score') + '</span>';
    var moreOpen = !!U.topMore;
    // 0.6A 战略物资行（库存＋年净；资源账弹窗里看明细、调军粮比例、卖库存/预售产出）
    var stratRow = '';
    if (G.strategicSummary) {
      var stSum = G.strategicSummary(s, civ);
      var stratChip = function (rr) {
        return '<span class="chip" title="' + esc(rr.name + '：库存 ' + rr.stock + '/' + rr.cap + ' · 年产 ' + rr.prod + ' · 年耗 ' + rr.use + ' · 净 ' + (rr.net >= 0 ? '+' : '') + rr.net + (rr.shortage ? ' · 有缺口' : '')) + '">' +
          '<span class="lab">' + esc(rr.seal) + '</span><b' + (rr.shortage ? ' class="red"' : '') + '>' + fmt(rr.stock) + '</b>' +
          '<span class="delta ' + (rr.net >= 0 ? 'pos' : 'neg') + '">' + (rr.net >= 0 ? '+' : '') + fmt(rr.net) + '</span></span>';
      };
      var stChips = stSum.order.map(function (rid) { return stratChip(stSum.rows[rid]); }).join('');
      var stCoreChips = ['iron', 'horse', 'salt', 'grain'].filter(function (rid) { return !!stSum.rows[rid]; }).map(function (rid) { return stratChip(stSum.rows[rid]); }).join('');
      var shortN = stSum.order.filter(function (rid) { return stSum.rows[rid] && stSum.rows[rid].shortage; }).length;
      stratRow = '<div class="tb-row-strat' + (U.resOpen ? ' is-open' : '') + '">' +
        '<span class="small muted">战略物资</span>' +
        '<span class="strat-sum" title="摘要：铁 / 马 / 盐 / 粮 库存与年净；点「展开明细」看全部物资">' + stCoreChips + '</span>' +
        '<span class="small muted strat-brief">' + (shortN ? '<b class="red">' + shortN + ' 项缺口</b>' : '无缺口') + ' · 粮产转军粮 ' + Math.round((stSum.ratio || 0) * 100) + '%</span>' +
        '<button class="btn ghost small" data-action="res-toggle" aria-expanded="' + (U.resOpen ? 'true' : 'false') + '">' + (U.resOpen ? '收起明细' : '展开明细') + '</button>' +
        '<button class="btn ghost small" data-action="res-ledger">资源账</button>' +
        '<span class="tb-strat-detail">' + stChips + '</span>' +
        '</div>';
    }
    var crest = '<svg class="brand-crest" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29.5" fill="#10202a" stroke="#d6b06a" stroke-width="1.5"/><circle cx="32" cy="32" r="25" fill="none" stroke="#d6b06a" stroke-width=".7" opacity=".55"/><path d="M19 42 L17 27 L25 33 L32 22 L39 33 L47 27 L45 42 Z" fill="#f0d492" stroke="#fbecc4" stroke-width="1"/><rect x="19" y="44" width="26" height="3" fill="#d6b06a"/></svg>';
    // 0.7.22 EU4 顶栏：7 个图标导航（6 个页签入口用 goto-tab，避免复制 [data-action="tab"]；资源账沿用 res-ledger）
    var navDefs = [
      ['court', '朝堂：国君、官职与朝廷任务', 'i-crown'],
      ['focus', '国策：四条政策支线', 'i-tree'],
      ['tech', '科技：五纪元科技', 'i-flask'],
      ['diplo', '外交：列国关系与行动', 'i-env'],
      ['army', '军团：征募与主将', 'i-sword'],
      ['tpl', '编制：军团编制工坊（新建 / 编辑 / 删除）', 'i-quill'],
      ['annals', '国史：历代国君、本朝编年与列国功业', 'i-scroll']
    ];
    var pageDefs = [['city', '城市', '本国城邑与驻军'], ['prov', '省份', '总督 / 税率 / 军粮'], ['log', '纪事', '列国功业榜与编年']];
    var pagesMenu = U.pagesOpen ? '<div id="pagesMenu" class="pages-menu"><div class="pages-title">更多</div>' +
      pageDefs.map(function (pd) {
        return '<button type="button" data-action="open-tab" data-tab="' + pd[0] + '" title="' + pd[2] + '">' + pd[1] + '<em>' + pd[2] + '</em></button>';
      }).join('') + '</div>' : '';
    var navHtml = '<div class="navgroup">' + navDefs.map(function (nd) {
      return '<button type="button" class="iconbtn' + (U.tab === nd[0] ? ' on' : '') + '" data-action="goto-tab" data-tab="' + nd[0] + '" title="' + nd[1] + '"><svg class="ic" aria-hidden="true"><use href="#' + nd[2] + '"></use></svg></button>';
    }).join('') +
      '<button type="button" class="iconbtn' + ((U.pagesOpen || ['city', 'prov', 'log'].indexOf(U.tab) >= 0) ? ' on' : '') + '" data-action="pages-menu" title="更多：城市、省份、纪事"><svg class="ic" aria-hidden="true"><use href="#i-menu"></use></svg></button>' +
      pagesMenu +
      '<button type="button" class="iconbtn" data-action="res-ledger" title="资源账：战略物资与军粮"><svg class="ic" aria-hidden="true"><use href="#i-gem"></use></svg></button>' +
      '<button type="button" class="iconbtn" id="sideToggle" data-action="toggle-side" title="概览：收起 / 展开右侧栏"><svg class="ic" aria-hidden="true"><use href="#i-terrain"></use></svg></button>' +
      '</div>';
    // 0.7.23：地图形主界面——顶栏压成「主行 + 细工具行」两行：主行=国名/资源/年份/入口/结束本年，工具行=菜单与战略物资
    var toolsRow =
      '<div class="tb-row tb-tools">' +
        '<div class="tb-menu">' +
          '<button class="btn ghost small" data-action="open-menu" title="暂停菜单与设置">菜单</button>' +
          '<button class="btn ghost small' + (LC.Indie && LC.Indie.settings && LC.Indie.settings.sfx > 0 ? ' sound-on' : '') + '" data-action="toggle-sfx" title="音效开关（设置里可调音量）">音效 ' + (LC.Indie && LC.Indie.settings && LC.Indie.settings.sfx > 0 ? '开' : '关') + '</button>' +
          '<button class="btn ghost small" data-action="tutorial-open" title="新手教程：每个系统是什么、有什么用">教程</button>' +
          '<button class="btn ghost small" data-action="show-guide">指引</button>' +
          '<button class="btn ghost small" data-action="help">帮助</button>' +
          '<button class="btn ghost small" data-action="save">存档</button>' +
          '<button class="btn ghost small" data-action="load">读档</button>' +
          '<button class="btn ghost small" data-action="export">导出</button>' +
          '<button class="btn ghost small" data-action="import">导入</button>' +
        '</div>' +
        stratRow +
      '</div>';
    var topHtml =
      '<div class="tb-row tb-main">' +
        '<div class="brand">' + crest + '<span class="logo">王冠与山河</span><span class="sub">第 ' + s.year + ' 年 · 第 ' + s.turn + ' 回合</span></div>' +
        '<div class="tb-civ"><span class="dot" style="background:' + civ.color + '"></span><span class="name">' + esc(civ.name) + '</span>' +
          '<span class="muted small">' + esc(civ.dynasty) + '氏 · ' + (ruler ? esc(ruler.name) + '（' + ruler.age + '岁）' : '—') + '</span></div>' +
        '<div class="tb-res">' +
          '<div class="res-group">' + g1 + '</div>' +
          '<div class="res-group">' + g2 + '</div>' +
          '<div class="res-group">' +
            '<button class="btn ghost small" data-action="top-more" title="展开/收起次要数值">' + (moreOpen ? '收起' : '更多') + '</button>' +
            '<span class="tb-more" style="display:' + (moreOpen ? 'inline-flex' : 'none') + '">' + moreChips + '</span>' +
          '</div>' +
        '</div>' +
        '<span class="tb-year">第 ' + s.year + ' 年 · 回合 ' + s.turn + ' / ' + C.MAX_TURNS + '</span>' +
        navHtml +
        '<button id="endTurn" class="feel-pulse" data-action="end-turn" title="结束本年（空格），结算生产、科研、朝政与列国行动">结束本年 ▸</button>' +
      '</div>' +
      toolsRow;
    if (topHtml !== U._topHtmlCache) { tb.innerHTML = topHtml; U._topHtmlCache = topHtml; }
    U._floatOnce = null;
  };

  // 0.7.23：抽屉里不再有 9 页签导航行；这里只渲染一个「当前页名 + 关闭」细条
  U.renderTabs = function () {
    var el = $('sideHead'); if (!el) return;
    var s = st();
    var label = '';
    for (var i = 0; i < U.TAB_LIST.length; i++) if (U.TAB_LIST[i][0] === U.tab) label = U.TAB_LIST[i][1];
    if (U.tab === 'city' && U.selCity && s) { var c1 = G.getCity(s, U.selCity); if (c1) label = c1.name; }
    if (U.tab === 'army' && U.selArmy && s) { var a1 = G.getArmy(s, U.selArmy); if (a1) label = G.armyName(s, a1); }
    // 0.9.0 上下文头：页名 + 关闭 一行；下面一行 3~5 个状态 chip（取不到数据的 chip 自动跳过）
    var chips = '';
    try { chips = U.sideChipsHTML ? U.sideChipsHTML() : ''; } catch (e0) { chips = ''; }
    var html = '<div class="side-head-row"><span class="side-title">' + esc(label) + '</span>' +
      '<button type="button" class="side-close" data-action="toggle-side" title="关闭抽屉（回到概览）">×</button></div>' +
      (chips ? '<div class="side-chips" aria-label="当前状态">' + chips + '</div>' : '');
    if (html !== U._tabsHtmlCache) { el.innerHTML = html; U._tabsHtmlCache = html; }
  };

  // ================= 0.9.0 抽屉 2.0：上下文头 chips / 本页分段 pill / 结论卡 / 固定底栏 / 折叠明细 / 收起态速览 =================
  U.foldState = U.foldState || {};
  // 当前国核心数值（只读；字段缺失就不产出，全部 try/catch 兜底）
  U._sideCivStats = function (s, civ) {
    if (!s || !civ) return null;
    var o = {};
    if (typeof civ.gold === 'number' && isFinite(civ.gold)) o.gold = Math.round(civ.gold);
    if (typeof civ.manpower === 'number' && isFinite(civ.manpower)) o.manpower = Math.round(civ.manpower);
    if (typeof civ.stability === 'number' && isFinite(civ.stability)) o.stability = Math.round(civ.stability);
    try { var p = G.civMilitaryPower(s, civ); if (typeof p === 'number' && isFinite(p)) o.mil = Math.round(p); } catch (e1) { /* 忽略 */ }
    try { var inc = G.civIncome ? G.civIncome(s, civ) : null; if (inc && typeof inc.gold === 'number' && isFinite(inc.gold)) o.incomeGold = Math.round(inc.gold); } catch (e2) { /* 忽略 */ }
    return o;
  };
  // 单个状态 chip：cls = ok(绿=好) / mid(金=中性) / bad(红=告急)
  U._sideChip = function (label, value, cls, title) {
    if (!label || value === undefined || value === null || value === '') return '';
    return '<span class="side-chip ' + esc(cls || 'mid') + '"' + (title ? ' title="' + esc(title) + '"' : '') + '>' +
      '<span class="side-chip-k">' + esc(label) + '</span><b>' + esc(value) + '</b></span>';
  };
  U._sideChipsJoin = function (list) {
    var h = '';
    for (var i = 0; list && i < list.length; i++) {
      var x = list[i]; if (!x) continue;
      h += U._sideChip(x.label, x.value, x.cls, x.title);
    }
    return h;
  };
  // 全局页：金 / 人力 / 稳定 / 军力 / 回合
  U._sideGlobalChips = function () {
    var s = st(), civ = player(); if (!s || !civ) return [];
    var d = U._sideCivStats(s, civ); if (!d) return [];
    var out = [];
    if (d.gold !== undefined) out.push({ label: '金', value: String(d.gold), cls: 'mid', title: '国库' + (d.incomeGold !== undefined ? '；每年净收入 ' + (d.incomeGold >= 0 ? '+' : '') + d.incomeGold + ' 金' : '') });
    if (d.manpower !== undefined) out.push({ label: '人力', value: String(d.manpower), cls: 'mid', title: '可征募的丁壮' });
    if (d.stability !== undefined) out.push({ label: '稳定', value: String(d.stability), cls: d.stability >= 55 ? 'ok' : (d.stability >= 30 ? 'mid' : 'bad'), title: '稳定度越高，城市产出越高（0.75～1.25 倍）' });
    if (d.mil !== undefined) out.push({ label: '军力', value: String(d.mil), cls: 'mid', title: '全军攻防均值，反映军事实力' });
    if (typeof s.turn === 'number') out.push({ label: '回合', value: s.turn + (C.MAX_TURNS ? '/' + C.MAX_TURNS : ''), cls: 'mid', title: '第 ' + s.year + ' 年 · 第 ' + s.turn + ' 回合' });
    return out;
  };
  // 城市页 chips：城防 hp/maxHp、人口、驻城师数、民怨（所属省 unrest）、兵营/城墙是否齐
  U._sideCityChips = function () {
    var s = st(), civ = player(); if (!s || !civ || !U.selCity) return [];
    var c = null; try { c = G.getCity(s, U.selCity); } catch (e0) { c = null; }
    if (!c) return [];
    var out = [];
    if (typeof c.hp === 'number' && typeof c.maxHp === 'number' && c.maxHp > 0) {
      var ratio = c.hp / c.maxHp;
      out.push({ label: '城防', value: Math.round(c.hp) + '/' + Math.round(c.maxHp), cls: ratio >= 0.6 ? 'ok' : (ratio >= 0.35 ? 'mid' : 'bad'), title: '城防耐久（低于 60% 注意补防）' });
    }
    if (typeof c.pop === 'number') out.push({ label: '人口', value: String(c.pop), cls: 'mid', title: '城市人口' });
    try {
      var n = 0, arr = G.armiesAt ? (G.armiesAt(s, c.tile) || []) : [];
      for (var i = 0; i < arr.length; i++) { var a = arr[i]; if (a && a.owner === c.owner && a.divisions) n += a.divisions.length; }
      out.push({ label: '驻城', value: n + ' 师', cls: n > 0 ? 'ok' : 'mid', title: (c.owner === civ.id ? '本国' : '他国') + '城格上的驻军师数' });
    } catch (e1) { /* 跳过 */ }
    try {
      if (c.provinceId && G.getProvince && G.provinceDetail) {
        var pv = G.getProvince(s, c.provinceId);
        var pd = pv ? G.provinceDetail(s, pv) : null;
        if (pd && typeof pd.unrest === 'number' && isFinite(pd.unrest)) {
          out.push({ label: '民怨', value: Math.round(pd.unrest) + '%', cls: pd.unrest < 40 ? 'ok' : (pd.unrest < 60 ? 'mid' : 'bad'), title: '所属省民怨（满 100 会激起叛军）' });
        }
      }
    } catch (e2) { /* 跳过 */ }
    if (c.buildings && c.kind !== 'town') {
      var hasB = c.buildings.indexOf('barracks') >= 0, hasW = c.buildings.indexOf('walls') >= 0;
      var btxt = (hasB && hasW) ? '兵营·城墙 齐' : ('缺' + (!hasB ? '兵营' : '') + (!hasW ? (hasB ? '' : '、') + '城墙' : ''));
      out.push({ label: '城备', value: btxt, cls: (hasB && hasW) ? 'ok' : 'mid', title: '兵营（城防 +5%、人力 +2）与城墙（城防 +30%）是否已建成' });
    }
    return out;
  };
  // 军团页 chips：兵力（师数）、行军力、组织度、士气、补给等级
  U._sideArmyChips = function () {
    var s = st(), civ = player(); if (!s || !civ || !U.selArmy) return [];
    var a = null; try { a = G.getArmy(s, U.selArmy); } catch (e0) { a = null; }
    if (!a || a.owner !== civ.id) return [];
    var out = [];
    var nd = a.divisions ? a.divisions.length : 0;
    out.push({ label: '兵力', value: nd + ' 师', cls: nd > 0 ? 'ok' : 'mid', title: '本军团所含师数' });
    var maxMp = 0; try { maxMp = G.maxArmyMP(s, a); } catch (e1) { maxMp = 0; }
    if (maxMp > 0) {
      var mp = typeof a.mp === 'number' ? a.mp : 0;
      out.push({ label: '行军', value: mp + '/' + maxMp, cls: mp <= 0 ? 'bad' : (mp / maxMp >= 0.5 ? 'ok' : 'mid'), title: '行军力（每年恢复）' });
    }
    var org = (a.org === undefined || a.org === null) ? 100 : a.org;
    if (typeof org === 'number' && isFinite(org)) out.push({ label: '组织', value: String(Math.round(org)), cls: org >= 60 ? 'ok' : (org >= 35 ? 'mid' : 'bad'), title: '组织度 0～100：越高战力越高' });
    var mor = (a.morale === undefined || a.morale === null) ? 100 : a.morale;
    if (typeof mor === 'number' && isFinite(mor)) out.push({ label: '士气', value: String(Math.round(mor)), cls: mor >= 60 ? 'ok' : (mor >= 35 ? 'mid' : 'bad'), title: '士气 0～100：越高战力越高' });
    try {
      var sup = G.armySupplyInfo ? G.armySupplyInfo(s, a) : null;
      if (sup && sup.label) out.push({ label: '补给', value: String(sup.label), cls: (sup.label === '充足' || sup.label === '本部') ? 'ok' : (sup.label === '紧张' ? 'mid' : 'bad'), title: '补给等级（沿补给线到最近本国城市的距离）' });
    } catch (e2) { /* 跳过 */ }
    return out;
  };
  U.sideChipsHTML = function () {
    var s = st(), civ = player(); if (!s || !civ) return '';
    var list = null;
    try {
      if (U.tab === 'city') list = U._sideCityChips();
      else if (U.tab === 'army') list = U._sideArmyChips();
    } catch (e0) { list = null; }
    if (!list || list.length < 3) list = U._sideGlobalChips();
    return U._sideChipsJoin(list);
  };

  // ---------- 结论卡：yearAdvice（同 tab 优先）→ yearItems 第一条 → 金/人力/稳定/军力 拼一句 ----------
  U._sideTipData = function () {
    var s = st(), civ = player(); if (!s || !civ) return null;
    var adv = [], all = [];
    try { adv = U.yearAdvice ? (U.yearAdvice(s) || []) : []; } catch (e0) { adv = []; }
    try { all = U.yearItems ? (U.yearItems(s) || []) : []; } catch (e1) { all = []; }
    var it = null;
    for (var i = 0; i < adv.length; i++) if (adv[i] && adv[i].tab === U.tab) { it = adv[i]; break; }
    if (!it && all.length) it = all[0];
    var tabLabel = function (t) {
      for (var k = 0; k < U.TAB_LIST.length; k++) if (U.TAB_LIST[k][0] === t) return U.TAB_LIST[k][1];
      return '';
    };
    if (it && (it.short || it.text)) {
      return { kind: it.kind || 'advice', short: String(it.short || ''), text: String(it.text || ''), tab: it.tab || '', tabLabel: it.tab ? tabLabel(it.tab) : '' };
    }
    var d = U._sideCivStats(s, civ); if (!d) return null;
    var bits = [];
    if (d.gold !== undefined) bits.push('金 ' + d.gold);
    if (d.manpower !== undefined) bits.push('人力 ' + d.manpower);
    if (d.stability !== undefined) bits.push('稳定 ' + d.stability);
    if (d.mil !== undefined) bits.push('军力 ' + d.mil);
    if (!bits.length) return null;
    return { kind: 'stats', short: '国情速览', text: bits.join(' · '), tab: '', tabLabel: '' };
  };
  U.sideTipHTML = function () {
    var s = st(), civ = player(); if (!s || !civ) return '';
    var d = null; try { d = U._sideTipData(); } catch (e) { d = null; }
    if (!d) return '';
    var h = '<div class="side-tip kind-' + esc(d.kind) + '">' +
      '<span class="side-tip-tag">结论</span>' +
      '<div class="side-tip-body">' +
      (d.short ? '<b>' + esc(d.short) + '</b>' : '') +
      (d.text ? '<span>' + (d.short ? '：' : '') + esc(d.text) + '</span>' : '') +
      '</div>' +
      (d.tab && d.tabLabel ? '<button type="button" class="side-tip-go" data-action="goto-tab" data-tab="' + esc(d.tab) + '" title="前往' + esc(d.tabLabel) + '页">' + esc(d.tab === U.tab ? '本页处理' : d.tabLabel) + ' →</button>' : '') +
      '</div>';
    return h;
  };

  // ---------- 本页分段 pill（轻量：只做锚点滚动，不做真正的页内切换） ----------
  // [药丸文字, 锚点关键词]：关键词须是页面里真实存在的 .sub-title / .card-title / .era-head 文本片段
  U._sideSegDefs = function (tab) {
    switch (tab) {
      case 'city': return [['队列', '营造队列'], ['征募', '征募军团'], ['建筑', '营造建筑'], ['奇观', '世界奇观'], ['城邑', '本国城邑']];
      case 'prov': return [['各省', '省份 · 地方大政']];
      case 'focus': return [['国策', '国策 · 国家航向'], ['文化', '文化 · 影响力'], ['政策卡', '政策卡 · 文化立国'], ['信仰', '信仰与教派']];
      case 'army': return [['军团', '本国军团'], ['会合', '可会合友军'], ['登船', '登船']];
      case 'court': return [['国君', '国君 ·'], ['要职', '朝堂要职'], ['朝臣', '朝臣与宗室'], ['战俘', '阶下战俘']];
      case 'tech': return [['科研', '科研'], ['第一纪元', '第一纪元'], ['第三纪元', '第三纪元'], ['第五纪元', '第五纪元']];
      case 'diplo': return [['列国', '列国形势'], ['商贸', '商贸面板'], ['战事', '当前战事']];
      case 'annals': return [['胜利', '胜利进度'], ['国君', '历代国君'], ['本朝编年', '本朝编年'], ['功业榜', '列国功业榜']];
      case 'log': return [['功业榜', '列国功业榜'], ['纪事', '编年纪事']];
      case 'tpl': return [['编制', '军团编制']];
    }
    return [];
  };
  U.sideSegHTML = function () {
    var defs = U._sideSegDefs ? U._sideSegDefs(U.tab) : [];
    if (!defs || !defs.length) return '';
    var h = '<nav class="side-seg" aria-label="本页分段">';
    for (var i = 0; i < defs.length; i++) {
      h += '<button type="button" class="side-seg-pill' + (i === 0 ? ' on' : '') + '" data-action="side-seg" data-seg="' + esc(defs[i][1]) + '" title="跳到：' + esc(defs[i][1]) + '">' + esc(defs[i][0]) + '</button>';
    }
    return h + '</nav>';
  };
  // 找分段落点：先 .sub-title 文本包含关键词，再 [data-seg] 精确匹配，最后 .card-title / .era-head（无 sub-title 的页面）
  U._findSegTarget = function (root, kw) {
    if (!root || !kw) return null;
    var passes = ['.sub-title', '[data-seg]', '.card-title, .era-head'];
    for (var p = 0; p < passes.length; p++) {
      var list = root.querySelectorAll(passes[p]);
      for (var i = 0; i < list.length; i++) {
        var el = list[i];
        if (el.closest && el.closest('.side-seg')) continue;
        if (p === 1) { if (el.getAttribute('data-seg') === kw) return el; continue; }
        var tx = el.textContent || '';
        if (tx.indexOf(kw) >= 0) return el;
      }
    }
    return null;
  };
  U.scrollToSeg = function (name) {
    var tc = $('tabContent'); if (!tc || !name) return false;
    var el = U._findSegTarget(tc, name);
    if (!el) return false;
    try { if (el.scrollIntoView) el.scrollIntoView({ block: 'start' }); } catch (e) { try { el.scrollIntoView(false); } catch (e2) { /* 忽略 */ } }
    var btns = tc.querySelectorAll('.side-seg [data-seg]');
    for (var i = 0; i < btns.length; i++) btns[i].classList.toggle('on', btns[i].getAttribute('data-seg') === name);
    return true;
  };
  // 写入 DOM 后处理：剪掉本页找不到落点的分段药丸；一个都不剩就把整条导航移除
  U._sideSegPrune = function (tc) {
    if (!tc || !tc.querySelector) return;
    var nav = tc.querySelector('.side-seg'); if (!nav) return;
    var btns = nav.querySelectorAll('[data-seg]');
    var left = 0, hasOn = false;
    for (var i = 0; i < btns.length; i++) {
      var kw = btns[i].getAttribute('data-seg');
      if (U._findSegTarget(tc, kw)) { left++; if (btns[i].classList.contains('on')) hasOn = true; }
      else if (btns[i].parentNode) btns[i].parentNode.removeChild(btns[i]);
    }
    if (!left) { if (nav.parentNode) nav.parentNode.removeChild(nav); return; }
    if (!hasOn) {
      var rest = nav.querySelectorAll('[data-seg]');
      if (rest.length) rest[0].classList.add('on');
    }
  };
  // [ / ]：滚到上/下一个分段（优先按本页分段药丸走；没有药丸就按 .sub-title 走）
  U._segTop = function (tc, el) {
    var r = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
    var tr = tc.getBoundingClientRect ? tc.getBoundingClientRect() : null;
    if (!r || !tr) return el.offsetTop || 0;
    return tc.scrollTop + (r.top - tr.top);
  };
  U.segStep = function (dir) {
    var tc = $('tabContent'); if (!tc) return false;
    var i;
    var pills = tc.querySelectorAll('.side-seg [data-seg]');
    if (pills.length) {
      var cur = -1;
      for (i = 0; i < pills.length; i++) if (pills[i].classList.contains('on')) cur = i;
      var nxt = cur < 0 ? (dir > 0 ? 0 : pills.length - 1) : Math.max(0, Math.min(pills.length - 1, cur + dir));
      if (nxt === cur) return false;
      return U.scrollToSeg(pills[nxt].getAttribute('data-seg'));
    }
    var nodes = tc.querySelectorAll('.sub-title'); if (!nodes.length) return false;
    var best = -1;
    if (dir > 0) {
      for (i = 0; i < nodes.length; i++) if (U._segTop(tc, nodes[i]) > tc.scrollTop + 8) { best = i; break; }
    } else {
      for (i = nodes.length - 1; i >= 0; i--) if (U._segTop(tc, nodes[i]) < tc.scrollTop - 8) { best = i; break; }
    }
    if (best < 0) return false;
    try { nodes[best].scrollIntoView({ block: 'start' }); } catch (e) { try { nodes[best].scrollIntoView(); } catch (e2) { /* 忽略 */ } }
    return true;
  };
  // 正文顶部：结论卡 + 分段药丸（U.render 写入 tabContent 时拼在 renderTabBody 之前）
  U.sideTopHTML = function () {
    var s = st(); if (!s) return '';
    var tip = '', seg = '';
    try { tip = U.sideTipHTML ? U.sideTipHTML() : ''; } catch (e1) { tip = ''; }
    try { seg = U.sideSegHTML ? U.sideSegHTML() : ''; } catch (e2) { seg = ''; }
    return tip + seg;
  };
  // 固定底栏：只建一次，插在 #tabContent 之后（#side 内、tabContent 外层，不会被 innerHTML 全量替换冲掉）
  U._ensureSideChrome = function () {
    // 1.1：撤销 0.9.0 的固定底栏（顶栏已有「结束本年」，底部再放一条是重复，且挤压抽屉内容高度）
    var old = $('sideFoot'); if (old && old.parentNode) old.parentNode.removeChild(old);
    return null;
  };

  U.renderHint = function () {
    var s = st(); var el = $('selHint'); if (!el) return;
    if (!s) { el.textContent = ''; return; }
    if (U.selArmy) {
      var a = G.getArmy(s, U.selArmy);
      if (a) {
        var head = '已选择 <b>' + esc(G.armyName(s, a)) + '</b>（行军力 ' + a.mp + '/' + G.maxArmyMP(s, a) + '） · ';
        var tail = ' · 滚轮缩放 / 拖拽地图 / 右键取消';
        if (a.engineer) {
          el.innerHTML = head + '工程队：金边格为本年可达；走到目标格后在军团页修驰道、架桥或改良（工程队没有绿色可建城格）' + tail;
        } else if (a.settler) {
          el.innerHTML = head + '金边格可达；<span style="color:#9fe0a0">绿色格</span>可建城/建镇' + tail;
        } else {
          el.innerHTML = head + '金边格移动 · 红格先看「战前评估」再开战' + tail;
        }
        return;
      }
    }
    el.textContent = '点击军队 → 金边格移动；红格弹出战前评估、确认后才开战。点击城市管理内政；滚轮缩放、拖拽地图、右键取消。';
  };

  // ---------- 0.7.23 玩法可读性：朝臣在岗 / 本年要点 ----------
  U.charRole = function (s, ch) {
    if (!ch) return '—';
    if (ch.office) return '任' + ((C.OFFICES[ch.office] || {}).name || '官');
    if (ch.armyId) return '领军中';
    if (ch.governs) { var cc = G.getCity(s, ch.governs); return '任' + (cc ? cc.name : '') + '市长'; }
    if (ch.governsProv) { var pv = G.getProvince ? G.getProvince(s, ch.governsProv) : null; return '任' + ((pv && pv.name) || '') + '总督'; }
    if (ch.task) { var tk = (C.TASKS || []).filter(function (t) { return t.id === ch.task; })[0]; return '差遣' + (tk ? tk.name : '中'); }
    return '闲居';
  };
  U._armyOpportunity = function (s, civ) {
    var mine = s.armies.filter(function (a) { return a.owner === civ.id && a.mp > 0 && a.divisions.length && !a.settler && !a.engineer && !a.fleet; });
    for (var i = 0; i < mine.length; i++) {
      var a = mine[i], ns = M.neighborsOfTile(s, a.tile);
      for (var j = 0; j < ns.length; j++) {
        var ti = ns[j];
        var city = G.cityCenterAt ? G.cityCenterAt(s, ti) : null;
        if (city && city.owner !== civ.id && G.isWar(s, civ.id, city.owner)) return { armyId: a.id, short: '军团可进攻', text: '「' + G.armyName(s, a) + '」邻接 ' + city.name + '——可先看战前评估，再决定是否出兵。' };
        var foe = null;
        for (var k = 0; k < s.armies.length; k++) { var x = s.armies[k]; if (x.tile === ti && x.divisions.length && (x.owner === -1 || (x.owner !== civ.id && G.isWar(s, civ.id, x.owner)))) { foe = x; break; } }
        if (foe) return { armyId: a.id, short: '军团可出击', text: '「' + G.armyName(s, a) + '」邻接' + (foe.owner === -1 ? '流寇' : G.civName(s, foe.owner) + '军') + '（' + foe.divisions.length + ' 队）——可先看战前评估。' };
      }
    }
    return null;
  };
  // 0.7.26 A3 现任贡献摘要：调任/跨岗前先看“离任会失去什么”（数值与结算同源，只读）
  U.postValueText = function (s, civ, ch) {
    var cs = G.charStats(s, ch);
    function p1(v) { return (Math.round(v * 10) / 10) + '%'; }
    if (ch.office === 'marshal') return '大司马 · 全军攻/防各 +' + p1(cs.martial) + '/' + p1(cs.martial);
    if (ch.office === 'chancellor') return '丞相 · 金收/生产各 +' + p1(cs.stewardship) + '/' + p1(cs.stewardship);
    if (ch.armyId) { var a = G.getArmy(s, ch.armyId); if (a) return '主将「' + G.armyName(s, a) + '」· 所部攻 +' + p1(cs.martial * 1.5) + ' / 防 +' + p1(cs.martial * 1.2) + '（另受勇武、特质、地形契合影响，离任即失）'; }
    if (ch.governsProv) { var pv = G.getProvince(s, ch.governsProv); if (pv) return '总督「' + pv.name + '」· 产出/金收按治国 +' + p1(cs.stewardship * 0.8) + '、科研/文化按智谋 +' + p1(cs.intrigue * 0.6) + '、增长按魅力 +' + p1(cs.charisma * 0.6) + '，并压本省腐败与民怨'; }
    if (ch.governs) { var c = G.getCity(s, ch.governs); if (c) return '市长「' + c.name + '」· 生产/金收 +' + p1(cs.stewardship * 1.2) + '、科研/文化 +' + p1(cs.intrigue * 1.0) + '、增长 +' + p1(cs.charisma * 1.2) + '、城防 +' + p1(cs.martial * 1.2); }
    if (ch.task) { var tk = C.TASK_BY_ID ? C.TASK_BY_ID[ch.task] : null; if (tk) return '差遣「' + tk.name + '」· 按' + (C.STAT_NAMES[tk.stat] || '') + ' ' + cs[tk.stat] + ' 逐年生效（' + tk.desc + '）'; }
    return '闲居 · 无收益';
  };
  U.yearItems = function () {
    var s = st(), civ = player(), out = [];
    if (!s || !civ || !civ.alive) return out;
    var wt = G.warThreats ? G.warThreats(s, civ) : { approaching: [], weak: [] };
    if (wt.approaching.length) {
      var ta = wt.approaching[0], tc = null;
      for (var ci = 0; ci < s.cities.length; ci++) if (s.cities[ci].owner === civ.id && s.cities[ci].name === ta.city) { tc = s.cities[ci]; break; }
      out.push({ kind: 'threat', tab: 'city', cityId: tc ? tc.id : null, short: '敌军逼近', text: wt.approaching.length + ' 支敌军团逼近：' + wt.approaching.slice(0, 3).map(function (x) { return x.name + '（' + x.divisions + ' 队，距' + x.city + ' ' + x.dist + ' 格）'; }).join('、') + '——先去守城或调兵；也可去外交页议和。' });
    }
    if (wt.weak.length) {
      var wc = null;
      for (var cj = 0; cj < s.cities.length; cj++) if (s.cities[cj].owner === civ.id && s.cities[cj].name === wt.weak[0]) { wc = s.cities[cj]; break; }
      out.push({ kind: 'weak', tab: 'city', cityId: wc ? wc.id : null, short: '城防过低', text: '城防薄弱：' + wt.weak.slice(0, 4).join('、') + '（耐久低于 60%，注意补防）。' });
    }
    // 0.7.25 A2 阶段化本年要点：按时代把该阶段最该管的事推到前面（威胁永远在最先）
    var stageIdx = Math.min(4, Math.max(0, Math.floor(((s.year || 1) - 1) / 40)));
    var stageTag = ['开篇', '启蒙', '发展', '争霸', '终章'][stageIdx] || '';
    if (stageIdx >= 1) {
      var ownedPol = civ.policyOwned || [];
      var canBuy = (C.POLICY_CARDS || []).filter(function (cd) { return ownedPol.indexOf(cd.id) < 0 && (civ.culture || 0) >= cd.cost; });
      if (canBuy.length) out.push({ kind: 'policy', tab: 'focus', short: '可研习政策卡', text: '【' + stageTag + '】文化足够研习政策卡：' + canBuy.slice(0, 3).map(function (cd) { return cd.name + '（' + cd.cost + '）'; }).join('、') + '——研习后占卡槽生效。' });
    }
    if (stageIdx >= 2) {
      var badProvs = G.provinceListOfCiv(s, civ.id).filter(function (p) { var pdv = G.provinceDetail(s, p); return !pdv.governor || pdv.corruption >= 50 || pdv.unrest >= 60; });
      if (badProvs.length) { var bp0 = badProvs[0], bpd = G.provinceDetail(s, bp0); out.push({ kind: 'prov', tab: 'prov', short: '省务待整', text: '【' + stageTag + '】' + bp0.name + (bpd.governor ? '' : '（总督空缺）') + '：腐败 ' + bpd.corruption + '% · 民怨 ' + bpd.unrest + '%——可任命总督、肃贪、减税或调军粮。' }); }
      var wnds = (C.WONDERS || []);
      var canWonder = G.wonderBuildable ? (function () { var idz = civ.cities.map(function (cid) { return G.getCity(s, cid); }).filter(Boolean)[0]; if (!idz) return null; for (var wi = 0; wi < wnds.length; wi++) { var wb = G.wonderBuildable(s, civ, idz, wnds[wi]); if (wb && wb.ok) return wnds[wi].name; } return null; })() : null;
      if (canWonder) out.push({ kind: 'wonder', tab: 'city', cityId: civ.cities[0] || null, short: '可抢奇观', text: '【' + stageTag + '】' + canWonder + ' 目前可在我国营造（全图唯一，AI 也在抢）——到城市页「奇观」处选址开工。' });
    }
    if (stageIdx >= 4 && G.victoryProgress) {
      var vpNow = G.victoryProgress(s).filter(function (v) { return !v.done; });
      if (vpNow.length) out.push({ kind: 'victory', tab: 'annals', short: '收束·胜利进度', text: '【终章】五条胜利都还差什么：' + vpNow.map(function (v) { return v.name + (v.ready ? '（已满足）' : '（' + (v.items.filter(function (it) { return !it.ok; }).length) + ' 项未达）'); }).join('、') + '——详情与分项见国史页「胜利进度」。' });
    }
    var focusAvail = C.FOCUS_BRANCHES.concat(G.flavorBranchesFor ? G.flavorBranchesFor(s, civ) : []).some(function (b) { return b.nodes.some(function (n) { return G.focusState(s, civ, n) === 'available'; }); });
    if (!civ.focus && focusAvail) out.push({ kind: 'focus', tab: 'focus', short: '尚未选定国策', text: '尚未选定国策——国策树里有点亮的节点可选，选定后每年自动推进。' });
    var techAvail = C.TECHS.some(function (t) { return G.techAvailable(civ, t); });
    if (!civ.research && techAvail) out.push({ kind: 'tech', tab: 'tech', short: '尚未选定科研课题', text: '尚未选定科研课题——科研点 ' + Math.round(civ.sciPool || 0) + ' 暂存库中；点科技页任一可研究课题，进度会逐年累积。' });
    var idleCities = civ.cities.map(function (id) { return G.getCity(s, id); }).filter(function (c) { return c && c.kind !== 'town' && (!c.queue || c.queue.length === 0); });
    if (idleCities.length) out.push({ kind: 'city', tab: 'city', cityId: idleCities[0].id, short: '有城市无营造计划', text: idleCities.length + ' 座城市尚无营造 / 征募计划：' + idleCities.slice(0, 4).map(function (c) { return c.name; }).join('、') + (idleCities.length > 4 ? ' 等' : '') + '。' });
    var vac = [];
    (C.OFFICE_IDS || []).forEach(function (oid) {
      var has = false;
      for (var id in s.chars) { var chh = s.chars[id]; if (chh.alive && chh.civId === civ.id && chh.office === oid && !chh.prisonerOf) { has = true; break; } }
      if (!has) vac.push((C.OFFICES[oid] || {}).name || oid);
    });
    if (vac.length) out.push({ kind: 'court', tab: 'court', short: '朝堂有要职空缺', text: '朝堂要职空缺：' + vac.join('、') + '——授官立即生效（大司马加全军攻防，丞相加金收与生产）。' });
    var opp = U._armyOpportunity(s, civ);
    if (opp) out.push({ kind: 'armyOpp', tab: 'army', armyId: opp.armyId, short: opp.short, text: opp.text });
    if (!civ.religion && C.RELIGIONS) out.push({ kind: 'religion', tab: 'focus', short: '尚未择教', text: '尚未择定教派：五选一，选定后不可更改；每座神庙每年 +2 信仰，40 信仰可祈请 5 年神眷。' });
    var tradable = [];
    if (G.tradeWillingness) s.civs.forEach(function (o) { if (o.id !== civ.id && o.alive && !(civ.tradeAgreements && civ.tradeAgreements[o.id]) && G.tradeWillingness(s, o, civ) >= 45) tradable.push(o.name); });
    if (tradable.length) out.push({ kind: 'trade', tab: 'diplo', short: '可缔结商路', text: '有利通商：' + tradable.slice(0, 3).join('、') + '（意愿 ≥45）——签商路可增金收，并增加文化传播渠道。' });
    var trainables = [];
    var rr = G.getRuler(s, civ); if (rr && rr.alive && rr.age >= 16 && rr.age <= 48 && rr.trainedTurn !== s.turn) trainables.push(rr.name + '（国君）');
    G.getCourtiers(s, civ).forEach(function (c) { if (c.age >= 16 && c.age <= 48 && c.trainedTurn !== s.turn) trainables.push(c.name); });
    if (trainables.length && civ.gold >= 20) out.push({ kind: 'court', tab: 'court', short: '有可培养的人才', text: '可培养 ' + trainables.length + ' 人（20 金/人，含皇室子女与国君，本年尚未培养）：' + trainables.slice(0, 5).join('、') + (trainables.length > 5 ? ' 等' : '') + '。', advice: false });
    var idleArmies = s.armies.filter(function (a) { return a.owner === civ.id && a.mp > 0; });
    if (idleArmies.length) out.push({ kind: 'army', tab: 'army', short: '有军团未用尽行军力', text: idleArmies.length + ' 支军团 / 队伍尚有余行动力：' + idleArmies.slice(0, 4).map(function (a) { return G.armyName(s, a) + ' 余 ' + a.mp; }).join('、') + (idleArmies.length > 4 ? ' 等' : '') + '。无战事时不必为走完行军力而移动。', advice: false });
    return out;
  };
  U.yearAdvice = function () { return U.yearItems().filter(function (x) { return x.advice !== false; }).slice(0, 3); };
  U.adviceButtonsHTML = function (items, cls) {
    var h = '<div class="advice-list ' + (cls || '') + '">';
    items.forEach(function (it, i) {
      h += '<button type="button" class="advice-btn" data-action="advice-jump" data-idx="' + i + '">' + esc(it.short) + '<span class="chk">' + esc(it.text) + '</span></button>';
    });
    h += '</div>';
    return h;
  };
  U.showYearAdvice = function () {
    var s = st(), civ = player(); if (!s || !civ) return;
    var items = U.yearAdvice();
    var body = '<div class="small muted" style="margin-bottom:8px">当前时代目标：' + esc(G.eraState(s).goal) + '。这里只列现在最该处理的事；所有系统入口仍照常可用。</div>';
    body += items.length ? U.adviceButtonsHTML(items) : '<div class="note">本年暂无紧要事，可安心经营。</div>';
    U.showModal({ title: '本年要点', sub: '第 ' + s.year + ' 年', body: body, closable: true, actions: '<button class="btn ghost" data-action="manual-tab" data-mtab="guide">第一次玩？看开局指引</button><button class="btn gold" data-action="modal-close">知道了</button>' });
  };

  // 1.1 美术统一：所有页签正文统一包在 .cp-art（深靛+旧金）作用域内；city 原先自带包裹，这里统一由本函数加
  U.renderTabBody = function () {
    var inner = '';
    switch (U.tab) {
      case 'city': inner = U.cityHTML(); break;
      case 'prov': inner = U.provHTML(); break;
      case 'focus': inner = U.focusHTML(); break;
      case 'army': inner = U.armyHTML(); break;
      case 'tpl': inner = U.tplHTML(); break;
      case 'court': inner = U.courtHTML(); break;
      case 'tech': inner = U.techHTML(); break;
      case 'diplo': inner = U.diploHTML(); break;
      case 'annals': inner = U.annalsHTML(); break;
      case 'log': inner = U.logHTML(); break;
      default: return '';
    }
    return '<div class="cp-art">' + (inner || '') + '</div>';
  };
  // 统一的页签跳转入口（顶栏图标 / 更多菜单 / 测试辅助调用）：打开抽屉并切页
  U.openTab = function (tab) {
    var ok = false;
    for (var i = 0; i < U.TAB_LIST.length; i++) if (U.TAB_LIST[i][0] === tab) { ok = true; break; }
    if (!ok) return false;
    U.tab = tab; U.sideCollapsed = false; U.pagesOpen = false;
    U._tabScroll = 0; U.tplEdit = null; U._tabFadePending = true;
    U.render();
    return true;
  };
  document.addEventListener('scroll', function (e) {
    if (e.target && e.target.id === 'tabContent') U._tabScroll = e.target.scrollTop;
  }, true);

  // ---------- 0.7.3 省份页签（省制显性化：一屏看全国各省 + 总督/税率/肃贪/拆并省） ----------
  U.provHTML = function () {
    var s = st(), civ = player();
    var h = '';
    var provs = G.provinceListOfCiv(s, civ.id);
    h += '<div class="card"><div class="card-title">省份 · 地方大政</div>' +
      '<div class="small muted">每省 = 1 座省城 + 若干城镇。发展度、行政等级、腐败、民怨岁末自动变化；总督由朝臣出任：治国→产出、智谋→压腐败、武略→平民怨、魅力→增长。省军粮比例可覆盖全国。<br>帝国治理成本：城数超过 4 后，每多一城每年行政开支 1.2 金，全国各省腐败增长再 +0.12/年（AI 同规则）。</div></div>';
    if (!provs.length) { h += '<div class="empty">国中无省。</div>'; return h; }
    var totalPop = 0, totalCities = 0, avgCorr = 0, avgUnrest = 0;
    provs.forEach(function (p) {
      var pd = G.provinceDetail(s, p);
      totalPop += pd.pop; totalCities += pd.cities.length; avgCorr += pd.corruption; avgUnrest += pd.unrest;
      var cap = G.getCity(s, pd.capitalCityId);
      h += '<div class="card"><div class="flex between"><span><b class="gold">' + esc(pd.name) + '</b> <span class="small muted">省城 ' + esc(cap ? cap.name : '—') + ' · ' + pd.cities.length + ' 城 · 人口 ' + pd.pop + '</span></span>' +
        '<button class="btn small ghost" data-action="pick-city" data-id="' + pd.capitalCityId + '">查看省城</button></div>';
      h += '<div class="small" style="margin-top:4px">发展 <b>' + pd.development + '</b>/100 · 行政 <b>' + pd.adminLevel + '</b> 级 · <span class="' + (pd.corruption >= 50 ? 'red' : '') + '">腐败 ' + pd.corruption + '%</span> · <span class="' + (pd.unrest >= 60 ? 'red' : '') + '">民怨 ' + pd.unrest + '%</span> · 税率 ' + Math.round(pd.taxRate * 100) + '% · ' +
        (pd.grainRatio !== null && pd.grainRatio !== undefined ? '军粮 ' + Math.round(pd.grainRatio * 100) + '%（省定）' : '军粮随全国') + ' · 产出修正 ×' + (pd.devMult * pd.corpMult * pd.unrestMult).toFixed(2) + '</div>';
      var pmi = G.provinceMilitaryInfo(s, p);
      h += '<div class="small muted">地方兵源：省内征募 金 -' + Math.round(pmi.goldOff * 100) + '%、人力 -' + Math.round(pmi.mpOff * 100) + '%；本地粮秣分担驻军口粮 ' + Math.round(pmi.grainRate * 100) + '%（粮仓/发展/行政/总督提高，腐败/民怨降低）</div>';
      var pvGov = '<option value="">— 总督空缺 —</option>';
      G.getCourtiers(s, civ).forEach(function (ch2) {
        if (ch2.age < 16) return;
        var role2 = U.charRole(s, ch2);
        pvGov += '<option value="' + ch2.id + '"' + (pd.governor && pd.governor.id === ch2.id ? ' selected' : '') + '>' + esc(ch2.name) + '（' + role2 + '）</option>';
      });
      h += '<div class="flex between small" style="margin-top:5px;gap:6px;flex-wrap:wrap"><span>总督：<select data-change="prov-governor" data-prov="' + pd.id + '">' + pvGov + '</select></span>' +
        '<span>税率：<select data-change="prov-tax" data-prov="' + pd.id + '">' +
          [[0.8, '轻税 80%'], [1, '常税 100%'], [1.2, '重税 120%']].map(function (t) { return '<option value="' + t[0] + '"' + (Math.abs(pd.taxRate - t[0]) < 0.01 ? ' selected' : '') + '>' + t[1] + '</option>'; }).join('') + '</select></span>' +
        '<button class="btn small ghost" data-action="prov-anti-corrupt" data-prov="' + pd.id + '">肃贪（25金）</button></div>';
      h += '<div class="small" style="margin-top:4px">省军粮比例：<select data-change="prov-grain" data-prov="' + pd.id + '">' + (function () {
        var o = '<option value="">随全国</option>';
        for (var g = 0; g <= (C.GRAIN_RATIO_MAX || 0.8) + 1e-9; g += 0.1) { var gv = Math.round(g * 10) / 10; o += '<option value="' + gv + '"' + (pd.grainRatio !== null && pd.grainRatio !== undefined && Math.abs(pd.grainRatio - gv) < 0.01 ? ' selected' : '') + '>' + Math.round(gv * 100) + '%</option>'; }
        return o;
      })() + '</select></div>';
      // 0.7.26 A8：并省 / 拆省属低频操作，收进折叠区（按钮/下拉全保留）
      var adminFold = '';
      var otherProv = provs.filter(function (p2) { return p2.id !== pd.id; });
      if (otherProv.length) {
        adminFold += '<div class="small" style="margin-top:4px">并省：<select data-change="prov-merge" data-prov="' + pd.id + '"><option value="">— 并入… —</option>' +
          otherProv.map(function (p2) { return '<option value="' + p2.id + '">并入 ' + esc(p2.name) + '</option>'; }).join('') + '</select></div>';
      }
      var splitCities = pd.cities.filter(function (c3) { return c3.id !== pd.capitalCityId; });
      if (splitCities.length) {
        adminFold += '<div class="small" style="margin-top:4px">拆省：' + splitCities.map(function (c3) {
          return '<button class="btn small ghost" data-action="prov-split" data-prov="' + pd.id + '" data-city="' + c3.id + '">拆出 ' + esc(c3.name) + '</button>';
        }).join(' ') + '</div>';
      }
      if (adminFold) h += '<details class="fold"><summary>并省 / 拆省（低频）</summary>' + adminFold + '</details>';
      var pj = p.projects || {};
      var pjHtml = '<div class="small" style="margin-top:4px">省工程：';
      Object.keys(G.PROVINCE_PROJECTS || {}).forEach(function (pid) {
        var pdef = G.PROVINCE_PROJECTS[pid];
        if (pj[pid]) pjHtml += '<span class="tag gold">' + esc(pdef.name) + '（已建）</span> ';
        else pjHtml += '<button class="btn tiny" data-action="prov-project" data-prov="' + pd.id + '" data-pid="' + pid + '" title="' + esc(pdef.desc) + '"' + (civ.gold >= pdef.cost ? '' : ' disabled') + '>' + esc(pdef.name) + '（' + pdef.cost + '金）</button> ';
      });
      pjHtml += '</div>';
      h += pjHtml;
      h += '</div>';
    });
    h += '<div class="note">全国 ' + provs.length + ' 省 · ' + totalCities + ' 城 · 人口 ' + totalPop + ' · 平均腐败 ' + Math.round(avgCorr / provs.length) + '% · 平均民怨 ' + Math.round(avgUnrest / provs.length) + '%。民怨满 100 会在省城郊激起叛军。</div>';
    return h;
  };

  // ---------- 新手开局步进引导（0.6.3-fix，数据在 content.js 的 C.ONBOARD） ----------
  U._guideStepId = null; U._guideBase = null; U._guideTarget = null; U._guideHtml = ''; U._guideSaved = false;
  U.guideState = function () { var s = st(); return (s && s.onboard) ? s.onboard : null; };
  U.guideInitBase = function () {
    var s = st(), civ = player(); U._guideBase = null; if (!s || !civ) return;
    function countQ(kind) { var n = 0; civ.cities.forEach(function (cid) { var c = G.getCity(s, cid); if (c) c.queue.forEach(function (it) { if (it.kind === kind) n++; }); }); return n; }
    var tiles = {}; s.armies.forEach(function (a) { if (a.owner === civ.id) tiles[a.id] = a.tile; });
    U._guideBase = { turn: s.turn, ratio: civ.grainRatio, research: civ.research, focus: civ.focus, qBuild: countQ('building'), qDiv: countQ('division'), armies: tiles };
    U._guideSaved = false;
  };
  U.guideStepDone = function (step) {
    var s = st(), civ = player(), b = U._guideBase; if (!s || !civ || !step || !b) return false;
    function countQ(kind) { var n = 0; civ.cities.forEach(function (cid) { var c = G.getCity(s, cid); if (c) c.queue.forEach(function (it) { if (it.kind === kind) n++; }); }); return n; }
    switch (step.id) {
      case 'build': return countQ('building') > b.qBuild;
      case 'research': return !!civ.research && (!b.research || civ.research !== b.research);
      case 'focus': return !!civ.focus && (!b.focus || civ.focus !== b.focus);
      case 'recruit': return countQ('division') > b.qDiv;
      case 'select_army': { if (!U.selArmy) return false; var a = G.getArmy(s, U.selArmy); return !!(a && a.owner === civ.id); }
      case 'move_army': { for (var id in b.armies) { var aa = G.getArmy(s, id); if (aa && aa.tile !== b.armies[id]) return true; } return false; }
      case 'grain': return civ.grainRatio !== b.ratio;
      case 'end_turn': return s.turn > b.turn;
      case 'diplo': return U.tab === 'diplo';
      case 'save': return !!U._guideSaved;
    }
    return false;
  };
  U.guideTick = function () {
    var g = U.guideState(), host = $('guideCard');
    if (!g || g.done || g.skipped) {
      if (host) { host.style.display = 'none'; host.innerHTML = ''; } U._guideHtml = '';
      if (U._guideTarget) { U._guideTarget.classList.remove('guide-hl'); U._guideTarget = null; }
      return;
    }
    var list = C.ONBOARD || [], step = list[g.step];
    if (!step) { g.done = true; U.guideTick(); return; }
    if (U._guideStepId !== step.id) { U._guideStepId = step.id; U.guideInitBase(); }
    if (!step.manual && U.guideStepDone(step)) {
      g.step++;
      var ns = list[g.step];
      if (!ns) { g.done = true; U._guideStepId = null; U.guideTick(); return; }
      U._guideStepId = ns.id; U.guideInitBase(); step = ns;
    }
    if (!host) return;
    var hTarget = null;
    // 0.7.23：新手引导要指向某个页签时，先把右侧抽屉打开（否则目标藏在收起的抽屉里）
    if (step.tab && U.sideCollapsed) { U.sideCollapsed = false; U.applySideState(); }
    if (step.tab && U.tab !== step.tab) hTarget = document.querySelector('[data-action="goto-tab"][data-tab="' + step.tab + '"]') || document.querySelector('[data-action="tab"][data-tab="' + step.tab + '"]');
    else if (step.target) hTarget = document.querySelector(step.target);
    if (hTarget !== U._guideTarget) {
      if (U._guideTarget) U._guideTarget.classList.remove('guide-hl');
      if (hTarget) hTarget.classList.add('guide-hl');
      U._guideTarget = hTarget;
    }
    var html = '<div class="guide-card">' +
      '<div class="guide-head"><span class="guide-step">引导 ' + (g.step + 1) + '/' + list.length + '</span>' +
      '<span class="guide-title">' + esc(step.title) + '</span>' +
      '<button class="guide-x" data-action="guide-skip">跳过引导</button></div>' +
      '<div class="guide-text">' + esc(step.text || '') + '</div>' +
      (step.hint ? '<div class="guide-hint">👉 ' + esc(step.hint) + '</div>' : '') +
      (step.manual ? '<div class="guide-actions"><button class="btn gold small" data-action="guide-next">' + esc(step.btn || '下一步') + '</button></div>' : '') +
      '</div>';
    if (html !== U._guideHtml) { host.innerHTML = html; U._guideHtml = html; }
    host.style.display = 'block';
  };

  // ---------- 城市 ----------
  function tileInfoCard(idx) {
    if (idx === null || idx === undefined) return '';
    var s = st(), t = s.tiles[idx], ter = C.TERRAIN[t.terrain];
    var owner = t.owner !== null ? (s.civs[t.owner] ? s.civs[t.owner].name : '?') : '无主之地';
    var armies = G.armiesAt(s, idx);
    var armyTxt = armies.length ? armies.map(function (a) {
      var nm = a.owner === -1 ? '流寇' : (s.civs[a.owner] ? s.civs[a.owner].name : '?');
      return esc(nm) + (a.settler ? '拓荒队' : '军 ' + a.divisions.length + '队');
    }).join('、') : '无';
    return '<div class="card"><div class="card-title">' + esc(ter.name) + ' · 地块</div>' +
      '<div class="small">归属：' + esc(owner) + '</div>' +
      '<div class="small">产出：粮 ' + ter.yields.food + ' · 产 ' + ter.yields.prod + ' · 金 ' + ter.yields.gold + '</div>' +
      (function () {
        if (!t.feature || !C.RESOURCE_FEATURE_RES || !C.RESOURCE_FEATURE_RES[t.feature]) return '';
        var rid = C.RESOURCE_FEATURE_RES[t.feature], def = C.RESOURCES[rid], gr = G.resourcePointGrade(t);
        var imp = t.improvement && C.IMPROVEMENTS[t.improvement];
        var bonus = (imp && imp.res && imp.res[rid]) ? imp.res[rid] : 0;
        return '<div class="small">资源点：' + esc(C.FEATURES[t.feature].name) + ' · 等级 ' + esc(gr.name) + ' · 底子 +' + gr.yield + ' ' + esc(def.name) + '/年' +
          (imp && bonus ? ' · 专属改良 ' + esc(imp.name) + ' +' + bonus + '/年' : ' · 专属改良未建') +
          '（需科技「' + esc(C.TECH_BY_ID[def.revealTech] ? C.TECH_BY_ID[def.revealTech].name : def.revealTech) + '」并领有该格）</div>';
      })() +
      '<div class="small">通行：' + (ter.pass ? '可通行（行军消耗 ' + ter.move + '）' : (ter.water ? '水域' : '不可通行')) + (ter.pass ? ' · 防御加成 ' + ter.def + '%' : '') + '</div>' +
      (C.TERRAIN_COMBAT_NOTE && C.TERRAIN_COMBAT_NOTE[t.terrain] ? '<div class="small muted">地形说明：' + esc(C.TERRAIN_COMBAT_NOTE[t.terrain]) + '</div>' : '') +
      '<div class="small">驻军：' + armyTxt + '</div>' +
      (ter.settle && t.owner === null && !G.cityCenterAt(s, idx) ? '<div class="small green">无主可耕——若为空白，可在距此 3 格内无城时建城。</div>' : '') +
      '</div>';
  }

  U.cityHTML = function () {
    var s = st(), civ = player();
    var h = '';
    var city = U.selCity ? G.getCity(s, U.selCity) : null;
    if (s.turn <= 15 && !s.tutorialReward) {
      var tasks = G.tutorialTasks(s);
      var doneN = tasks.filter(function (t) { return t.done; }).length;
      h += '<div class="card" style="border-color:#8c7a4e"><div class="card-title">开局引导 · 前 15 年（' + doneN + '/' + tasks.length + '）</div>' +
        '<div class="small muted">完成 5 项任务可得 30 金 + 5 威望；任务会自动记录，不占回合。</div>' +
        tasks.map(function (t, i) { return '<div class="small" style="padding:2px 0"><span class="' + (t.done ? 'green' : 'faint') + '">' + (t.done ? '✓' : '○') + '</span> ' + (i + 1) + '. ' + esc(t.text) + '</div>'; }).join('') +
        '</div>';
    }
    if (!city) {
      if (U.selTile !== null) h += tileInfoCard(U.selTile);
      h += '<div class="sub-title">本国城邑</div>';
      if (!civ.cities.length) h += '<div class="empty">社稷倾覆，一城无存。</div>';
      civ.cities.forEach(function (cid) {
        var c = G.getCity(s, cid); if (!c) return;
        var y = G.cityYields(s, civ, c);
    var q = c.queue[0] ? (c.queue[0].name + '（' + Math.round(Number(c.queue[0].progress || 0)) + '/' + c.queue[0].cost + '）' + (c.queue.length > 1 ? ' 等' + c.queue.length + '项' : '')) : '队列空闲';
        h += '<div class="card tight pointer" data-action="pick-city" data-id="' + c.id + '">' +
          '<div class="flex between"><span class="serif gold" style="font-size:15px">' + (c.capital ? '★ ' : '') + esc(c.name) + '</span><span class="small muted">人口 ' + c.pop + '</span></div>' +
          '<div class="small muted">粮净 ' + fmt(y.netFood) + ' · 产 ' + fmt(y.prod) + ' · 金 ' + fmt(y.gold) + ' · 研 ' + fmt(y.sci) + '</div>' +
          '<div class="small">营造：' + esc(q) + '</div>' + bar(c.hp / c.maxHp, c.hp / c.maxHp > 0.5 ? 'green' : 'red') +
        '</div>';
      });
      h += '<div class="note">小提示：城市列表可点开管理。想扩张时，在城中选择「拓荒队」，把它走到无主可耕之地（离任何城市至少 3 格），再点「在此建城」。</div>';
      return h;
    }
    var oc = s.civs[city.owner];
    var own = city.owner === civ.id;
    var def = G.cityDefense(s, oc, city);
    var kindTxt = city.kind === 'town' ? '镇' : (city.capital ? '都城' : '城邑');
    var cityCrest = '<svg class="cp-crest-svg" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="cpShield" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d3654"/><stop offset="1" stop-color="#0a1524"/></linearGradient></defs><path d="M32 3 L58 12 V32 C58 46 46 56 32 61 C18 56 6 46 6 32 V12 Z" fill="url(#cpShield)" stroke="#d6b06a" stroke-width="1.6"/><path d="M32 7.5 L54 15 V32 C54 44 44 52.5 32 57 C20 52.5 10 44 10 32 V15 Z" fill="none" stroke="#e0b56a" stroke-width=".8" opacity=".55"/><path d="M32 15 L36.6 25.4 L48 26.4 L39.4 33.8 L42 44.9 L32 38.8 L22 44.9 L24.6 33.8 L16 26.4 L27.4 25.4 Z" fill="#f0d492" stroke="#8a5a24" stroke-width=".7"/><circle cx="32" cy="31.5" r="3.2" fill="#1d3654"/></svg>';
    h += '<div class="cp-owner-toppad"><button class="btn ghost small" data-action="city-list">← 城市列表</button>' +
      '<span><span class="tag ' + (own ? 'gold' : 'red') + '">' + (own ? '本国城邑' : '他国城邑') + '</span>' +
      '<button type="button" class="cp-close-btn" data-action="city-list" title="关闭城市面板（回到城市列表）">×</button></span></div>';
    h += '<header class="cp-head"><div class="cp-crest">' + cityCrest + '</div>' +
      '<div class="cp-title"><div class="cp-name-row"><h2 class="cname">' + esc(city.name) + '</h2><span class="cp-seal">' + kindTxt + '</span></div>' +
      '<div class="cp-meta"><span class="dot" style="background:' + oc.color + ';vertical-align:middle"></span> ' + esc(oc.name) + ' · 建于第 ' + city.foundedTurn + ' 年</div></div></header>';
    // 0.7.22 城市子页签：锚点滚动，不隐藏任何区块（保旧测试与旧功能）
    h += '<nav class="cp-tabs" aria-label="城市分区">' +
      '<button type="button" class="cp-tab on" data-action="city-sub" data-sub="overview">概览</button>' +
      '<button type="button" class="cp-tab" data-action="city-sub" data-sub="build">建筑</button>' +
      '<button type="button" class="cp-tab" data-action="city-sub" data-sub="recruit">招募</button>' +
      '<button type="button" class="cp-tab" data-action="city-sub" data-sub="prov">省务</button>' +
      '</nav>';
    var stabRef = own ? civ.stability : (oc.stability || 0);
    var defPct = Math.min(100, Math.round(city.hp / city.maxHp * 100));
    var popPct = Math.min(100, Math.round(city.pop / 16 * 100));
    h += '<div class="cp-gauges cp-stats" id="cpOverview">' +
      '<div class="cp-gauge stat"><span class="cp-g-lab lab">城防</span><div class="cp-g-row"><span class="cp-g-num">' + Math.round(city.hp) + '</span><span class="cp-g-max">/' + city.maxHp + '</span></div><div class="cp-g-bar ' + (defPct > 50 ? '' : 'red') + '"><i style="width:' + defPct + '%"></i></div><span class="cp-g-sub">防守战力 ' + Math.round(def.total) + '</span></div>' +
      '<div class="cp-gauge stat"><span class="cp-g-lab lab">人口</span><div class="cp-g-row"><span class="cp-g-num">' + city.pop + '</span><span class="cp-g-max">/16</span></div><div class="cp-g-bar blue"><i style="width:' + popPct + '%"></i></div><span class="cp-g-sub">城防 ' + Math.round(def.intrinsic) + ' + 驻军 ' + Math.round(def.armyDef) + '</span></div>' +
      '<div class="cp-gauge stat"><span class="cp-g-lab lab">稳定系数</span><div class="cp-g-row"><span class="cp-g-num">' + Math.round((0.75 + stabRef * 0.005) * 100) + '</span><span class="cp-g-max">%</span></div><div class="cp-g-bar green"><i style="width:' + Math.min(100, Math.round(stabRef)) + '%"></i></div><span class="cp-g-sub">城市稳定 ' + Math.round(stabRef) + '</span></div>' +
    '</div>';
    if (!own) {
      var rel = civ.rel[city.owner] || 0; var war = G.isWar(s, civ.id, city.owner);
      h += '<div class="card">' +
        '<div class="small">人口 <b>' + city.pop + '</b> · 关系 <b>' + (Math.round(rel * 10) / 10) + '</b>（' + relLabel(rel) + '） · 状态 <b class="' + (war ? 'red' : 'green') + '">' + (war ? '交战' : '和平') + '</b></div>' +
        '<div class="small muted">驻军：' + def.defArmies.length + ' 支 · 建筑：' + city.buildings.length + ' 座</div>' +
        '<div class="flex" style="margin-top:6px;flex-wrap:wrap">' +
          '<button class="btn small" data-action="gift" data-civ="' + city.owner + '"' + (civ.gold < 25 ? ' disabled' : '') + '>赠礼（25金）</button>' +
          (war ? '<button class="btn small" data-action="peace" data-civ="' + city.owner + '">议和</button>' : '<button class="btn small danger" data-action="declare-war" data-civ="' + city.owner + '">宣战</button>') +
          '<button class="btn small ghost" data-action="tab" data-tab="diplo">前往外交</button>' +
        '</div>' +
        '<div class="note">攻城：把军队移动到相邻高亮格，再点击本城所在格（需先宣战）。攻方强度与城防+驻军比较；胜则削减城防，城防归零即破城。</div>' +
      '</div>';
      return h;
    }
    // 地方治理：朝臣可外放为市长/太守
    var gov = city.governorId ? G.getChar(s, city.governorId) : null;
    if (gov && (!gov.alive || gov.governs !== city.id)) gov = null;
    var govSt = gov ? G.charStats(s, gov) : null;
    var govOpts = '<option value="">— 空缺 —</option>';
    G.getCourtiers(s, civ).forEach(function (ch) {
      if (ch.age < 16) return;
      var role = U.charRole(s, ch);
      var gcs = G.charStats(s, ch);
      govOpts += '<option value="' + ch.id + '"' + (gov && gov.id === ch.id ? ' selected' : '') + '>' + esc(ch.name) + '（' + esc(role) + ' · 治' + gcs.stewardship + ' 魅' + gcs.charisma + ' 武' + gcs.martial + ' 智' + gcs.intrigue + '）</option>';
    });
    // 1.1：地方长官 —— 名册卡片（不再用下拉框）
    h += '<div class="card tight gov-box"><div class="gov-head"><span class="gov-cap">地方长官</span>' +
      (gov ? '<span class="gov-now"><b>' + esc(gov.name) + '</b><em>市长</em></span>' : '<span class="gov-now empty">空缺</span>') + '</div>';
    if (gov && govSt) {
      h += '<div class="gov-stats">' +
        '<span class="gov-stat"><i>治</i><b>' + govSt.stewardship + '</b></span>' +
        '<span class="gov-stat"><i>智</i><b>' + govSt.intrigue + '</b></span>' +
        '<span class="gov-stat"><i>武</i><b>' + govSt.martial + '</b></span>' +
        '<span class="gov-stat"><i>魅</i><b>' + govSt.charisma + '</b></span></div>';
    }
    h += '<div class="gov-roster">';
    h += '<button type="button" class="gov-cand' + (!gov ? ' on' : '') + '" data-action="gov-pick" data-city="' + city.id + '" data-id=""><b>空缺</b><small>不设市长</small></button>';
    G.getCourtiers(s, civ).forEach(function (ch) {
      if (ch.age < 16) return;
      var role = U.charRole(s, ch);
      var gcs = G.charStats(s, ch);
      var on = !!gov && gov.id === ch.id;
      h += '<button type="button" class="gov-cand' + (on ? ' on' : '') + '" data-action="gov-pick" data-city="' + city.id + '" data-id="' + ch.id + '">' +
        '<b>' + esc(ch.name) + '</b><small>' + esc(role) + '</small>' +
        '<span class="gov-mini"><i>治' + gcs.stewardship + '</i><i>智' + gcs.intrigue + '</i><i>武' + gcs.martial + '</i><i>魅' + gcs.charisma + '</i></span></button>';
    });
    h += '</div>';
    h += '<div class="gov-note">每点治国 +1.2% 生产与金收；智谋 +1% 科研与文化；武略 +1.2% 城防；魅力 +1.2% 人口增长。' + (gov ? '' : '点一位官员任命市长，立刻见效。') + '</div>';
    h += '<select data-change="assign-governor" data-city="' + city.id + '" class="gov-native" aria-hidden="true" tabindex="-1">' + govOpts + '</select>';
    h += '</div>';
    // ---------- 0.7.1 省面板（总督 / 税率 / 军粮比例 / 全省征募 / 肃贪 / 并省拆省） ----------
    var provList = G.provinceListOfCiv ? G.provinceListOfCiv(s, civ.id) : [];
    if (provList.length) {
      var curProvId = U.provView;
      if (!curProvId || !provList.some(function (p) { return p.id === curProvId; })) curProvId = city.provinceId || provList[0].id;
      var pvSel = G.getProvince(s, curProvId);
      var pd = pvSel ? G.provinceDetail(s, pvSel) : null;
      if (pd) {
        h += '<div class="card" id="cpProv"><div class="card-title">省 · 地方大政</div>';
        h += '<div class="flex between small" style="gap:6px;flex-wrap:wrap"><span>查看省：<select data-change="prov-view">' + provList.map(function (p) { return '<option value="' + p.id + '"' + (p.id === curProvId ? ' selected' : '') + '>' + esc(p.name) + '（' + p.cityIds.length + '城）</option>'; }).join('') + '</select></span>' +
          '<span class="muted">发展 ' + pd.development + '/100 · 行政 ' + pd.adminLevel + ' 级</span>' +
          '<button class="btn small ghost" data-action="goto-tab" data-tab="prov">省份页查看全部</button></div>';
        h += '<div class="small" style="margin-top:4px">城 ' + pd.cities.length + ' · 人口 ' + pd.pop + ' · <span class="' + (pd.corruption >= 50 ? 'red' : '') + '">腐败 ' + pd.corruption + '%</span> · <span class="' + (pd.unrest >= 60 ? 'red' : '') + '">民怨 ' + pd.unrest + '%</span> · 税率 ' + Math.round(pd.taxRate * 100) + '%' +
          (pd.grainRatio !== null && pd.grainRatio !== undefined ? ' · 军粮 ' + Math.round(pd.grainRatio * 100) + '%（省定）' : ' · 军粮随全国') + '</div>';
        h += '<div class="small muted">省产出修正 ×' + (pd.devMult * pd.corpMult * pd.unrestMult).toFixed(2) + '（发展↑、腐败↓、民怨↓）' + (pd.governor ? '；总督 ' + esc(pd.governor.name) + ' 给治国/智谋/魅力加成' : '；总督空缺') + '</div>';
        var pmi2 = G.provinceMilitaryInfo(s, pvSel);
        h += '<div class="small muted">地方兵源：省内征募 金 -' + Math.round(pmi2.goldOff * 100) + '%、人力 -' + Math.round(pmi2.mpOff * 100) + '%（发展/行政/总督越高、越清廉越便宜）；本地粮秣分担驻军口粮 ' + Math.round(pmi2.grainRate * 100) + '%</div>';
        var pvGov = '<option value="">— 空缺 —</option>';
        G.getCourtiers(s, civ).forEach(function (ch2) {
          if (ch2.age < 16) return;
          var role2 = U.charRole(s, ch2);
          pvGov += '<option value="' + ch2.id + '"' + (pd.governor && pd.governor.id === ch2.id ? ' selected' : '') + '>' + esc(ch2.name) + '（' + role2 + '）</option>';
        });
        h += '<div class="flex between small" style="margin-top:5px;gap:6px;flex-wrap:wrap"><span>总督：<select data-change="prov-governor" data-prov="' + pd.id + '">' + pvGov + '</select></span>' +
          '<span>税率：<select data-change="prov-tax" data-prov="' + pd.id + '">' +
            [[0.8, '轻税 80%'], [1, '常税 100%'], [1.2, '重税 120%']].map(function (t) { return '<option value="' + t[0] + '"' + (Math.abs(pd.taxRate - t[0]) < 0.01 ? ' selected' : '') + '>' + t[1] + '</option>'; }).join('') + '</select></span></div>';
        var ratioOpts2 = '<option value="">随全国</option>';
        for (var gr2 = 0; gr2 <= (C.GRAIN_RATIO_MAX || 0.8) + 1e-9; gr2 += 0.1) {
          var gr2v = Math.round(gr2 * 10) / 10;
          ratioOpts2 += '<option value="' + gr2v + '"' + (pd.grainRatio !== null && pd.grainRatio !== undefined && Math.abs(pd.grainRatio - gr2v) < 0.01 ? ' selected' : '') + '>' + Math.round(gr2v * 100) + '%</option>';
        }
        h += '<div class="flex between small" style="margin-top:4px;gap:6px;flex-wrap:wrap"><span>本省军粮比例：<select data-change="prov-grain" data-prov="' + pd.id + '">' + ratioOpts2 + '</select></span>' +
          '<button class="btn small ghost" data-action="prov-anti-corrupt" data-prov="' + pd.id + '">肃贪（25金）</button></div>';
        var pvTpl = '<option value="">— 选择编制 —</option>';
        civ.templates.forEach(function (tid2) { var tpl2 = s.templates[tid2]; if (tpl2) pvTpl += '<option value="' + tid2 + '">' + esc(tpl2.name) + '</option>'; });
        h += '<div class="small" style="margin-top:4px">全省征募（入本省队列最短的城）：<select data-change="prov-recruit" data-prov="' + pd.id + '">' + pvTpl + '</select></div>';
        var otherProv = provList.filter(function (p2) { return p2.id !== pd.id; });
        if (otherProv.length) {
          h += '<div class="small" style="margin-top:4px">并省：<select data-change="prov-merge" data-prov="' + pd.id + '"><option value="">— 并入… —</option>' +
            otherProv.map(function (p2) { return '<option value="' + p2.id + '">并入 ' + esc(p2.name) + '</option>'; }).join('') + '</select></div>';
        }
        var splitCities = pd.cities.filter(function (c3) { return c3.id !== pd.capitalCityId; });
        if (splitCities.length) {
          h += '<div class="small" style="margin-top:4px">拆省（把一城拆成新省）：' + splitCities.map(function (c3) {
            return '<button class="btn small ghost" data-action="prov-split" data-prov="' + pd.id + '" data-city="' + c3.id + '">拆出 ' + esc(c3.name) + '</button>';
          }).join(' ') + '</div>';
        }
        h += '<div class="small faint" style="margin-top:4px">发展度与行政等级岁末增长；腐败、民怨过高拖累产出；民怨满 100 会激起民变（叛军出现在省城郊）。省城不可拆出。</div></div>';
      }
    }
    var y = G.cityYields(s, civ, city);
    var stabNote = Math.round((0.75 + civ.stability * 0.005) * 100);
    h += '<div class="cp-yields">' +
      '<div class="cp-yield"><span class="cp-yseal">粮</span><b class="' + (y.netFood >= 0 ? 'green' : 'red') + '">' + sg(y.netFood) + '</b><span>粮（净）</span></div>' +
      '<div class="cp-yield"><span class="cp-yseal">产</span><b>' + sg(y.prod) + '</b><span>生产</span></div>' +
      '<div class="cp-yield"><span class="cp-yseal">金</span><b>' + sg(y.gold) + '</b><span>金收</span></div>' +
      '<div class="cp-yield"><span class="cp-yseal">研</span><b>' + sg(y.sci) + '</b><span>科研</span></div>' +
      '<div class="cp-yield"><span class="cp-yseal">文</span><b>' + sg(y.culture) + '</b><span>文化</span></div>' +
    '</div>';
    h += '<div class="cp-meta2"><span>工作地块 <b>' + y.worked + '</b> 块</span><span class="sep">·</span><span>稳定系数 <b>' + stabNote + '%</b></span><span class="sep">·</span><span>增长倍率 <b>' + Math.round(y.growthMult * 100) + '%</b></span><span class="sep">·</span><span>城防建筑加成 <b>' + Math.round(y.localDef * 100) + '%</b></span></div>';
    if (city.kind === 'city' && city.spec) {
      var rsName = (C.TOWN_SPEC_BY_ID[city.spec] || {}).name || city.spec;
      var rsDesc = ({ agri: '粮 +8%、增长 +6%', mining: '生产 +8%', trade: '金收 +8%、城防 −5%', fort: '城防 +12%、城人力 +15%' })[city.spec] || '';
      h += '<div class="small"><span class="tag gold">专精底色·' + esc(rsName) + '</span> 保留自镇时代的传承：' + esc(rsDesc) + '</div>';
    }
    if (y.roleName) h += '<div class="small"><span class="tag gold">' + esc(y.roleName) + '</span> ' + esc(y.roleDesc) + '</div>';
    else h += '<div class="small faint">城市定位：尚未成型（两座特定建筑同城即成型：粮仓+水渠=粮城、市集+钱庄=商城、工坊+行会公所=工城、学宫+太学=学城、兵营+城墙=兵城）</div>';
    if (y.bd) {
      var bd = y.bd;
      var f1 = function (n) { return Math.round(n * 10) / 10; };
      var foodBase = bd.tiles.food + bd.buildings.food, prodBase = bd.tiles.prod + bd.buildings.prod;
      var goldBase = bd.tiles.gold + bd.buildings.gold + bd.flat.gold;
      var sciBase = bd.tiles.sci + bd.buildings.sci + bd.flat.sci + bd.popBase.sci + bd.popBonus.sci;
      var culBase = bd.tiles.culture + bd.buildings.culture + bd.flat.culture + bd.popBase.culture + bd.popBonus.culture;
      h += '<details class="fold"><summary>产出来源（对账）</summary><div class="small muted" style="line-height:1.7">' +
        '粮：地块 ' + f1(bd.tiles.food) + ' + 建筑 ' + f1(bd.buildings.food) + ' = ' + f1(foodBase) + ' × 全局 ' + (1 + bd.mods.foodPct).toFixed(2) + ' × 稳定 ' + bd.stabMult.toFixed(2) + ' × 省 ' + bd.provinceMult.toFixed(2) + ' × 定位 ' + bd.roleMult.food.toFixed(2) + ' × 天气 ' + (1 + bd.weatherFood).toFixed(2) + ' ≈ ' + f1(y.foodGross) + '（扣人口口粮 ' + f1(y.foodUse) + ' 后毛粮余 ' + f1(y.foodGross - y.foodUse) + '，再按军粮比例转出）<br>' +
        '产：地块 ' + f1(bd.tiles.prod) + ' + 建筑 ' + f1(bd.buildings.prod) + ' = ' + f1(prodBase) + ' ×（1 + 全局 ' + bd.mods.prodPct.toFixed(2) + ' + 市长 ' + bd.gov.admin.toFixed(2) + '）× 稳定 ' + bd.stabMult.toFixed(2) + ' × 省 ' + bd.provinceMult.toFixed(2) + ' ×（1 + 省总督 ' + bd.provinceGovProd.toFixed(2) + '）× 定位 ' + bd.roleMult.prod.toFixed(2) + ' ≈ ' + f1(y.prod) + '<br>' +
        '金：地块 ' + f1(bd.tiles.gold) + ' + 建筑 ' + f1(bd.buildings.gold) + ' + 基础 ' + f1(bd.flat.gold) + ' = ' + f1(goldBase) + ' ×（1 + 全局 ' + bd.mods.goldPct.toFixed(2) + ' + 市长 ' + bd.gov.admin.toFixed(2) + '）× 稳定 ' + bd.stabMult.toFixed(2) + ' × 省 ' + bd.provinceMult.toFixed(2) + ' × 税率 ' + bd.provinceTax.toFixed(2) + ' ×（1 + 省总督 ' + bd.provinceGovProd.toFixed(2) + '）× 定位 ' + bd.roleMult.gold.toFixed(2) + ' ≈ ' + f1(y.gold) + '<br>' +
        '研：地块 ' + f1(bd.tiles.sci) + ' + 建筑 ' + f1(bd.buildings.sci) + ' + 基础 ' + f1(bd.flat.sci) + ' + 人口 ' + f1(bd.popBase.sci) + ' + 学宫/神庙放大 ' + f1(bd.popBonus.sci) + ' = ' + f1(sciBase) + ' ×（1 + 全局 ' + bd.mods.sciPct.toFixed(2) + ' + 市长 ' + bd.gov.learn.toFixed(2) + '）× 稳定 ' + bd.stabMult.toFixed(2) + ' × 省 ' + bd.provinceMult.toFixed(2) + ' ×（1 + 省总督 ' + bd.provinceGovSci.toFixed(2) + '）× 定位 ' + bd.roleMult.sci.toFixed(2) + ' ≈ ' + f1(y.sci) + '<br>' +
        '文：地块 ' + f1(bd.tiles.culture) + ' + 建筑 ' + f1(bd.buildings.culture) + ' + 基础 ' + f1(bd.flat.culture) + ' + 人口 ' + f1(bd.popBase.culture) + ' + 文教放大 ' + f1(bd.popBonus.culture) + ' = ' + f1(culBase) + ' ×（1 + 全局 ' + bd.mods.culturePct.toFixed(2) + ' + 市长 ' + bd.gov.learn.toFixed(2) + '）× 稳定 ' + bd.stabMult.toFixed(2) + ' × 省 ' + bd.provinceMult.toFixed(2) + ' ×（1 + 省总督 ' + bd.provinceGovSci.toFixed(2) + '）× 定位 ' + bd.roleMult.culture.toFixed(2) + ' ≈ ' + f1(y.culture) + '<br>' +
        '<span class="faint">以上因子与结算同源（cityYields 同一份中间量）。</span></div></details>';
    }
    h += '<div class="cp-g-row" style="margin-top:6px;justify-content:space-between;align-items:baseline"><span class="cp-g-lab">人口增长</span><span class="cp-g-max">' + fmt(city.foodStock) + ' / ' + y.threshold + '（人口 ' + city.pop + '/16）</span></div>' + bar(city.foodStock / y.threshold, 'green');
    // 镇：无营造队列，可定专精、可升格为城
    if (city.kind === 'town') {
      var townSpec = city.spec ? C.TOWN_SPEC_BY_ID[city.spec] : null;
      var upCost = 100 + city.pop * 8;
      var keepCost = upCost + Math.round(upCost * 0.5);
      var specLvl = G.townSpecLevel(city);
      var spUpCost = 60 + city.pop * 6;
      h += '<div class="card" style="margin-top:8px"><div class="card-title">镇 · 次级聚落</div>' +
        '<div class="small muted">镇没有营造队列：生产按 ×' + G.townConv(city).toFixed(1) + ' 折为金收（已计入上方金收与顶栏）。可择一专精，或花金升格为城。</div>';
      if (!townSpec) {
        h += '<div class="sub-title">选择专精（仅一次，不可更改）</div>';
        C.TOWN_SPECS.forEach(function (sp) {
          h += '<div class="flex between" style="padding:2px 0"><span class="small"><b>' + esc(sp.name) + '</b> · ' + esc(sp.desc) + '</span><button class="btn small gold" data-action="town-spec" data-spec="' + sp.id + '">择定</button></div>';
        });
      } else {
        h += '<div class="small" style="padding:4px 0">当前专精：<b class="gold">' + esc(G.townSpecDesc(city)) + '</b></div>';
        if (specLvl < 2) {
          var spWhy = city.pop < 4 ? '需人口 ≥4' : (civ.gold < spUpCost ? '金不足（需 ' + spUpCost + ' 金）' : '');
          h += '<div class="flex between" style="margin-top:4px"><span class="small muted">专精进阶 Lv.2：效果加强（不可逆，人口 ≥4，费用 ' + spUpCost + ' 金）</span>' +
            '<button class="btn small" data-action="town-spec-up"' + (spWhy ? ' disabled title="' + esc(spWhy) + '"' : '') + '>专精进阶（' + spUpCost + ' 金）</button></div>';
        } else {
          h += '<div class="small faint" style="margin-top:4px">专精已至 Lv.2（最高）。</div>';
        }
      }
      h += '<div class="flex between" style="margin-top:6px"><span class="small muted">升格为城：恢复营造与征募，清空专精（人口 ' + city.pop + '，费用 ' + upCost + ' 金）</span>' +
        '<button class="btn small" data-action="upgrade-town"' + (civ.gold >= upCost ? '' : ' disabled title="金不足"') + '>升格为城（' + upCost + ' 金）</button></div>';
      if (townSpec) {
        h += '<div class="flex between" style="margin-top:4px"><span class="small muted">升格为城并保留「' + esc(townSpec.name) + '」专精底色（弱化版；费用 ' + keepCost + ' 金）</span>' +
          '<button class="btn small gold" data-action="upgrade-town" data-keep="1"' + (civ.gold >= keepCost ? '' : ' disabled title="金不足"') + '>保留升格（' + keepCost + ' 金）</button></div>';
      }
      h += '</div>';
      return h;
    }

    // 0.7.20 队列：每项按权重分产能，各自记进度；默认均分，可 ＋/－ 微调（0=暂停）
    h += '<div class="sub-title" id="cpBuild">营造队列（未分配产能 ' + fmt(city.prodStock) + '）' +
      (city.queue.length ? ' <button class="btn small" data-action="queue-equalize" title="所有排队项目各占相同份额">均分</button>' : '') + '</div>';
    if (!city.queue.length) h += '<div class="empty">队列空闲——在下方选择要营造的项目。</div>';
    var qTotalW = 0;
    city.queue.forEach(function (item) { var w = item.weight === undefined ? 1 : Number(item.weight); if (w > 0) qTotalW += w; });
    city.queue.forEach(function (item, i) {
      var w = item.weight === undefined ? 1 : Number(item.weight);
      var share = (qTotalW > 0 && w > 0) ? Math.round(w / qTotalW * 100) : 0;
      var p = Number(item.progress || 0), pctDone = item.cost > 0 ? Math.min(100, Math.round(p / item.cost * 100)) : 0;
      var prog = bar(item.cost > 0 ? p / item.cost : 0) + '<div class="small faint">' +
        (w > 0 ? ('进度 ' + pctDone + '%（' + Math.round(p) + ' / ' + item.cost + '） · 分配 ' + share + '%') : '暂停（分配 0%）') + '</div>';
      h += '<div class="queue-row"><div class="grow"><div class="small">' + esc(item.name) + ' <span class="faint">· 需生产 ' + item.cost + '</span></div>' + prog + '</div>' +
        '<span class="flex" style="align-items:center;gap:2px;white-space:nowrap">' +
          '<button class="icon-btn" data-action="queue-weight-dec" data-i="' + i + '" title="减少该项分配（最低 0 = 暂停）">－</button>' +
          '<span class="small" style="min-width:2.6em;text-align:center">' + (w > 0 ? share + '%' : '暂停') + '</span>' +
          '<button class="icon-btn" data-action="queue-weight-inc" data-i="' + i + '" title="增加该项分配（最多 9 份）">＋</button>' +
        '</span>' +
        '<button class="icon-btn" data-action="cancel-queue" data-i="' + i + '" title="取消（投入生产力退回生产池；已付金/人力/资源退还一半）">✕</button></div>';
    });

    // 征募
    h += '<div class="sub-title" id="cpRecruit">征募军团（在本地城邑成军）</div>';
    var tplOpen = '', tplFold = '', tplFoldN = 0;
    civ.templates.forEach(function (tid) {
      var tpl = s.templates[tid]; if (!tpl) return;
      var t = G.deriveTemplate(tpl.comp);
      var avail = G.templateAvailable(s, civ, tpl);
      var rneed = G.recruitResourceNeed(tpl.comp);
      var resOk = Object.keys(rneed).every(function (rid) { return ((civ.strategic && civ.strategic[rid]) || 0) >= rneed[rid]; });
      var cm = G.recruitCostInfo(s, civ, city, t);
      var afford = civ.gold >= cm.gold && civ.manpower >= cm.manpower && resOk;
      var reason = !avail ? '尚未解锁所需兵种' : (!afford ? (resOk ? '资源不足' : '战略资源不足') : '');
      var rneedTxt = Object.keys(rneed).map(function (rid) {
        var okR = ((civ.strategic && civ.strategic[rid]) || 0) >= rneed[rid];
        return '<span class="' + (okR ? 'muted' : 'red') + '">' + esc(C.RESOURCES[rid].name) + ' ' + rneed[rid] + '</span>';
      }).join(' · ');
      var card = '<div class="tpl-card"><div class="flex between"><span class="small"><b>' + esc(tpl.name) + '</b> <span class="faint">[' + compText(tpl.comp) + ']</span></span>' +
        '<button class="btn small gold" data-action="queue-division" data-tpl="' + tid + '"' + (avail && afford ? '' : ' disabled') + ' title="' + esc(reason) + '">征募</button></div>' +
        '<div class="small muted">攻 ' + t.atk + ' · 防 ' + t.def + ' · 行军 ' + t.move + ' · 维护 ' + fmt(t.upkeep) + '/年' + (counterHint(tpl.comp) ? ' · ' + esc(counterHint(tpl.comp)) : '') + (terrainHint(tpl.comp) ? ' · ' + esc(terrainHint(tpl.comp)) : '') + '</div>' +
        '<div class="small"><span class="' + (civ.gold >= cm.gold ? 'muted' : 'red') + '">金 ' + cm.gold + '</span> · <span class="' + (civ.manpower >= cm.manpower ? 'muted' : 'red') + '">人力 ' + cm.manpower + '</span>' + ((cm.goldOff > 0.001 || cm.mpOff > 0.001) ? ' <span class="tag gold">省兵源折扣 -' + Math.round(cm.mpOff * 100) + '%人力/-' + Math.round(cm.goldOff * 100) + '%金</span>' : '') + (rneedTxt ? ' · ' + rneedTxt : '') + ' · 生产 ' + t.prod + '（立即扣除金、人力与战略资源，生产完成后在本地成军）</span></div>' +
        (avail ? '' : '<div class="small red">未解锁：' + esc(tpl.comp && Object.keys(tpl.comp).filter(function (u) { return C.UNIT_TYPES[u].req && civ.techs.indexOf(C.UNIT_TYPES[u].req) < 0; }).map(function (u) { return C.UNIT_TYPES[u].name + '（需' + C.TECH_BY_ID[C.UNIT_TYPES[u].req].name + '）'; }).join('、')) + '</div>') +
      '</div>';
      if (avail) tplOpen += card; else { tplFold += card; tplFoldN++; }
    });
    h += tplOpen;
    if (tplFoldN) h += '<details class="fold"><summary>未解锁编制（' + tplFoldN + ' 个）</summary>' + tplFold + '</details>';
    var canSettle = civ.gold >= 25;
    h += '<div class="tpl-card"><div class="flex between"><span class="small"><b>拓荒队</b> <span class="faint">[垦]</span></span>' +
      '<button class="btn small" data-action="queue-settler"' + (canSettle ? '' : ' disabled title="金不足"') + '>组建</button></div>' +
      '<div class="small muted">金 18 · 生产 26 · 行军 3 · 无战斗力。走到无主可耕之地（距任何城市至少 3 格）后可建城或建镇，新城/镇人口 2。</div></div>';
    var canEng = civ.gold >= 15;
    h += '<div class="tpl-card"><div class="flex between"><span class="small"><b>工程队</b> <span class="faint">[工]</span></span>' +
      '<button class="btn small" data-action="queue-engineer"' + (canEng ? '' : ' disabled title="金不足"') + '>组建</button></div>' +
      '<div class="small muted">金 15 · 生产 20 · 行军 3 · 无战斗力。可修驰道（8 金）、架桥（小河 10 金 / 大河 25 金，需营造术）、农田/牧场/矿场/林场/堡垒（8~12 金）；每格一种改良，在本国领地内修建。</div></div>';
    // 水师（只有临海城市显示）
    if (G.cityHasCoast(s, city)) {
      var hasPort = city.buildings.indexOf('port') >= 0, hasNav = civ.techs.indexOf('navigation') >= 0;
      h += '<div class="tpl-card"><div class="flex between"><span class="small"><b>水师</b> <span class="faint">[现有 ' + (civ.navy || 0) + ' 艘]</span></span>' +
        (hasPort && hasNav
          ? '<span><button class="btn small gold" data-action="queue-ship"' + (civ.gold >= 12 ? '' : ' disabled title="金不足"') + '>造战船</button> <button class="btn small" data-action="queue-transport"' + (civ.gold >= 8 ? '' : ' disabled title="金不足"') + '>造运输船</button></span>'
          : '<span class="tag">暂不可造</span>') + '</div>' +
        '<div class="small muted">' + (!hasPort ? '需先在本城建成「港口」（需营造术）' : (!hasNav ? '需先研究科技「航海术」' : '战船 12 金 + 22 生产（海战、不载兵）；运输船 8 金 + 16 生产（每艘载 2 队陆军）。造成后会在城外水面生成<strong>可选中的水师</strong>，可在军团页或地图上点选。')) + '</div></div>';
    }

    // 建筑
    h += '<div class="sub-title">营造建筑（本城每座限一次）</div>';
    C.BUILDINGS.forEach(function (b) {
      var built = city.buildings.indexOf(b.id) >= 0;
      var queued = city.queue.some(function (q) { return q.kind === 'building' && q.id === b.id; });
      var locked = b.req && civ.techs.indexOf(b.req) < 0;
      var noCoast = b.id === 'port' && !G.cityHasCoast(s, city);
      h += '<div class="bldg-row' + ((locked || noCoast) && !built ? ' locked' : '') + '">' +
        '<span class="bname">' + esc(b.name) + '</span>' +
        '<span class="bdesc">' + esc(b.desc) + (b.id === 'temple' ? ' <span class="faint">（每座神庙每年另 +2 信仰）</span>' : '') + (locked && !built ? ' <span class="red">需科技：' + esc(C.TECH_BY_ID[b.req].name) + '</span>' : '') + (noCoast && !built ? ' <span class="red">本城不临海</span>' : '') + '</span>' +
        (built ? '<span class="tag green">已建成</span>' :
          queued ? '<span class="tag">营造中</span>' :
          '<button class="btn small" data-action="queue-building" data-id="' + b.id + '"' + (locked || noCoast ? ' disabled' : '') + '>营造 ' + b.cost + '</button>') +
      '</div>';
    });
    // 0.4 世界奇观（全图唯一）
    h += '<div class="sub-title">世界奇观（全图唯一，先到先得；建成后全局生效，随城市归属）</div>';
    var activeWg = G.activeWonderGoals ? G.activeWonderGoals(s) : [];
    if (activeWg.length) h += '<div class="small muted" style="margin:-2px 0 4px">奇观目标：' + activeWg.map(function (g) { return '夺回/超越「' + esc(g.name) + '」'; }).join('；') + '（夺回原奇观，或再建成任意一座奇观即可完成超越）</div>';
    var wOpen = '', wFold = '', wFoldN = 0;
    C.WONDERS.forEach(function (w) {
      var builtCity = null;
      s.cities.forEach(function (c2) { if ((c2.wonders || []).indexOf(w.id) >= 0) builtCity = c2; });
      var row;
      if (builtCity) {
        row = '<div class="bldg-row"><span class="bname">' + esc(w.name) + '</span><span class="bdesc">' + esc(w.desc) + '</span><span class="tag gold">已由' + esc(s.civs[builtCity.owner] ? s.civs[builtCity.owner].name : '他国') + '建成</span></div>';
      } else {
        var wchk = G.wonderBuildable(s, civ, city, w);
        row = '<div class="bldg-row' + (wchk.ok ? '' : ' locked') + '"><span class="bname">' + esc(w.name) + '</span>' +
          '<span class="bdesc">' + esc(w.desc) + '（生产 ' + w.cost + ' · 金 ' + w.gold + ' · 选址：' + esc((w.site && w.site.text) || '任意陆地格') + '；计入文化胜利与工师伟人里程碑）' + (wchk.ok ? '' : ' <span class="red">' + esc(wchk.msg) + '</span>') + '</span>' +
          '<button class="btn small gold" data-action="queue-wonder" data-id="' + w.id + '"' + (wchk.ok ? '' : ' disabled') + '>营造</button></div>';
      }
      if (builtCity || (row.indexOf('queue-wonder') >= 0 && row.indexOf('disabled') < 0)) wOpen += row;
      else { wFold += row; wFoldN++; }
    });
    if (!wOpen) wOpen = '<div class="small faint">当前暂无可营造的奇观。</div>';
    h += wOpen;
    if (wFoldN) h += '<details class="fold"><summary>其余奇观（' + wFoldN + ' 座，条件未满足）</summary>' + wFold + '</details>';
    return h;
  };

  // ---------- 国策 ----------
  U.focusHTML = function () {
    var s = st(), civ = player();
    var h = '';
    var active = civ.focus ? C.FOCUS_BY_ID[civ.focus] : null;
    var csum = G.cultureSummary(s, civ);
    var cv = C.CULTURE_VICTORY || { cityPct: 60, holdYears: 5, minWonders: 2 };
    var rushCost = C.FOCUS_RUSH_COST || 25;
    h += '<div class="card"><div class="card-title">国策 · 国家航向</div>';
    if (active) {
      var p = civ.focusProgress[active.id] || 0;
      h += '<div class="flex between small"><span>正在进行：<b class="gold">' + esc(active.name) + '</b></span><span>' + Math.min(p, active.cost) + ' / ' + active.cost + ' 年</span></div>' + bar(p / active.cost) +
        '<div class="small" style="margin-top:4px"><button class="btn small gold" data-action="focus-rush">文化加速（' + rushCost + ' 文化）</button> 以文化推进当前国策 1 年。</div>';
    } else h += '<div class="small muted">尚未选定国策。点击亮起的节点开始推进，每年 +1 进度；同层互斥节点选定其一后另一项永远关闭。</div>';
    h += '<div class="small muted" style="margin-top:4px">已完成 ' + civ.focusDone.length + ' 项 · 主支线已扩至 8 层，另有 3 条支线与更多互斥路线</div></div>';
    h += '<div class="card"><div class="card-title">文化 · 影响力</div>' +
      '<div class="small">文化积累 <b>' + fmt(civ.culture || 0) + '</b> · 文化影响力 <b>' + fmt(csum.influence) + '</b>（列国份额 <b>' + fmt(csum.share) + '%</b>，奇观 ' + csum.wonders + ' 座）</div>' +
      '<div class="small">文化胜利：全图 <b>' + Math.round(csum.acceptPct || 0) + '%</b> 的城市认可我国文化（' + (csum.acceptCities || 0) + '/' + (csum.cultureCities || 0) + '，需 ≥ <b>' + cv.cityPct + '%</b>）、文化影响力份额 ≥ <b>' + (cv.sharePct || 0) + '%</b>、奇观 ≥ <b>' + cv.minWonders + '</b> 座、保持 <b>' + cv.holdYears + '</b> 年、须第 <b>' + (cv.minYear || 0) + '</b> 年起（发展时代）结算；当前已保持 <b>' + (civ.cultureVictoryHold || 0) + '</b> 年。</div>' +
      '<div class="small muted">文化传播：通商（+8）、同盟（+10）、姻亲（+6）、同教（+6）、邻近（+5）能让别国城市改认我国文化，交战则 −20；文化影响力份额、奇观与政策卡也计入。文化用途：① 推进国策；② 研习政策卡；③ 传播文化达成文化胜利。</div></div>';
    if (civ.openingTraits && civ.openingTraits.length) {
      var qn = C.QUALITY_NAMES || {};
      var applied = civ.openingTraits.map(function (id) { var t = C.OPENING_BY_ID[id]; return t ? '<span class="tag ' + (t.polarity === 'neg' ? 'red' : (t.quality === 'gold' ? 'gold' : '')) + '">' + esc(t.name) + '（' + esc(qn[t.quality] || t.quality) + '）</span>' : ''; }).join(' ');
      var pool = (civ.openingTraitRoll || []).map(function (id) { var t = C.OPENING_BY_ID[id]; return t ? esc(t.name) + '（' + esc(qn[t.quality] || t.quality) + '）' : ''; }).filter(Boolean).join('、');
      h += '<div class="card"><div class="card-title">本局天命词条（2 正 1 负）</div><div class="small">' + applied + '</div><div class="small faint" style="margin-top:4px">本局词条池（10）：' + pool + '</div></div>';
    }
  if (civ.spirits && civ.spirits.length) {
    var spHtml = civ.spirits.map(function (id) {
      var sp = C.ERA_SPIRIT_BY_ID[id]; if (!sp) return '';
      var tip = sp.desc || '';
      if (sp.neg && sp.counter && C.FOCUS_BY_ID[sp.counter]) {
        var fb = sp.flip && C.ERA_SPIRIT_BY_ID[sp.flip];
        tip += '｜以国策「' + C.FOCUS_BY_ID[sp.counter].name + '」消解' + (fb ? '，转为「' + fb.name + '」' : '');
      }
      return '<span class="tag ' + (sp.neg ? 'red' : '') + '" title="' + esc(tip) + '">' + esc(sp.name) + '</span>';
    }).join('');
    h += '<div class="card"><div class="card-title">国家精神（' + civ.spirits.length + '/4）</div><div class="small">' + spHtml + '</div>' +
      '<div class="small faint" style="margin-top:4px">时代评定中获得；负面精神可用对应国策消解或反转（悬停查看）。</div></div>';
  }
  var fBranches = C.FOCUS_BRANCHES.concat((G.flavorBranchesFor ? G.flavorBranchesFor(s, civ) : []));
    if (!U.focusBranch) U.focusBranch = 'governance';
    var cur = fBranches.filter(function (b) { return b.id === U.focusBranch; })[0] || fBranches[0];
    U.focusBranch = cur.id;
    h += '<div class="flex" style="gap:6px;margin-bottom:8px;flex-wrap:wrap">' + fBranches.map(function (b) {
      var dn = civ.focusDone.filter(function (id) { return C.FOCUS_BY_ID[id].branchId === b.id; }).length;
      return '<button class="btn small' + (b.id === cur.id ? ' gold' : '') + '" data-action="focus-branch" data-branch="' + b.id + '">' + esc(b.name) + '<span class="tiny" style="margin-left:4px;opacity:.75">' + dn + '/' + b.nodes.length + '</span></button>';
    }).join('') + '</div>';
    // 0.9.x 国策页卡片化：保留原 SVG 路线图（.focustree .fnode 不变），其下追加按层分列的节点卡片组
    h += '<div class="focus-board">' +
      '<div class="focus-board-tree">' + U.focusSvg(s, civ, cur) + '</div>' +
      U.focusCardsHTML(s, civ, cur) +
      '</div>';
    h += '<div class="small muted" style="margin-top:6px">将鼠标悬停在节点上查看完整效果、前置与互斥。常规四支可分别切换查看；风味国策满足条件后出现，三国风味只能择定一条文化认同。</div>';
    var lockedFl = C.FLAVOR_FOCUS.filter(function (b) { return fBranches.indexOf(b) < 0; });
    if (lockedFl.length) h += '<div class="small faint" style="margin-top:4px">尚未解锁的风味国策：' + lockedFl.map(function (b) { return esc(b.name) + '（' + esc(b.condDesc) + '）'; }).join('；') + '</div>';
    var slots = G.policySlots(civ), activePolicies = civ.policies || [], ownedPolicies = civ.policyOwned || [];
    h += '<div class="card" style="margin-top:10px"><div class="card-title">政策卡 · 文化立国</div>' +
      '<div class="small muted">用文化研习政策卡；启用后占用卡槽。基础 8 槽，国策「礼乐制度」完成后 +2 槽（最多 10）。当前 <b>' + activePolicies.length + ' / ' + slots + '</b> 槽。</div>';
    var polOpen = '', polFold = '', polFoldN = 0;
    C.POLICY_CARDS.forEach(function (card) {
      var owned = ownedPolicies.indexOf(card.id) >= 0, on = activePolicies.indexOf(card.id) >= 0;
      var btn = !owned ? '<button class="btn small" data-action="policy-buy" data-card="' + card.id + '"' + ((civ.culture || 0) < card.cost ? ' disabled' : '') + '>研习（' + card.cost + ' 文化）</button>' :
        '<button class="btn small ' + (on ? 'gold' : 'ghost') + '" data-action="policy-toggle" data-card="' + card.id + '">' + (on ? '停用' : '启用') + '</button>';
      var prow = '<div class="flex between small" style="padding:4px 0;border-bottom:1px solid rgba(255,255,255,.06);gap:8px"><span><b>' + esc(card.name) + '</b> <span class="faint">' + modsText(card.mods) + '</span><br><span class="faint tiny">' + esc(card.desc) + '</span></span>' + btn + '</div>';
      if (owned || (civ.culture || 0) >= card.cost) polOpen += prow; else { polFold += prow; polFoldN++; }
    });
    h += polOpen;
    if (polFoldN) h += '<details class="fold"><summary>未研习的政策卡（' + polFoldN + ' 张，文化足够时展开）</summary>' + polFold + '</details>';
    h += '</div>';
    var rel = civ.religion ? C.RELIGIONS[civ.religion] : null;
    var temples = 0;
    (civ.cities || []).forEach(function (cid) { var tc = G.getCity(s, cid); if (tc && tc.owner === civ.id && (tc.buildings || []).indexOf('temple') >= 0) temples++; });
    var favorRemain = Math.max(0, (civ.favorUntil || 0) - s.turn);
    h += '<div class="card" id="cpRelig" style="margin-top:10px"><div class="card-title">信仰与教派</div>';
    if (!rel) {
      h += '<div class="small muted">择定一个教派/学派，开局后不可更改。每座神庙每年 +2 信仰；信仰可换 5 年神眷。传教需要活跃商路、姻亲或文化优势。</div>';
      C.RELIGION_IDS.forEach(function (rid) {
        var r = C.RELIGIONS[rid];
        h += '<div class="flex between small" style="padding:4px 0;border-bottom:1px solid rgba(255,255,255,.06);gap:8px"><span><b>' + esc(r.name) + '</b> · ' + esc(r.desc) + ' <span class="faint">' + modsText(r.mods) + '</span><br><span class="faint tiny">神眷「' + esc(r.favor.name) + '」' + r.favor.cost + ' 信仰 / ' + r.favor.duration + ' 年：' + modsText(r.favor.mods) + '</span></span><button class="btn small" data-action="choose-religion" data-relig="' + rid + '">择定</button></div>';
      });
    } else {
      h += '<div class="small">国教 <b>' + esc(rel.name) + '</b> · ' + esc(rel.desc) + ' <span class="faint">常驻：' + modsText(rel.mods) + '</span></div>' +
        '<div class="small">信仰 <b>' + fmt(civ.faith || 0) + '</b> · 神庙 ' + temples + ' 座（每年 +' + (temples * 2) + '）</div>' +
        '<div class="small">神眷「' + esc(rel.favor.name) + '」：' + modsText(rel.favor.mods) + ' · ' + rel.favor.cost + ' 信仰 / ' + rel.favor.duration + ' 年；' + (favorRemain > 0 ? '生效剩余 ' + favorRemain + ' 年' : '未生效') + '</div>' +
        '<div class="small" style="margin-top:4px"><button class="btn small gold" data-action="buy-favor"' + ((civ.faith || 0) < rel.favor.cost || favorRemain > 0 ? ' disabled' : '') + '>祈请神眷（' + rel.favor.cost + ' 信仰）</button>' +
        (function () { var rite = G.RELIGION_RITES ? G.RELIGION_RITES[civ.religion] : null; if (!rite) return ''; var riteCd = Math.max(0, 5 - (s.turn - (civ.riteTurn === undefined ? -99 : civ.riteTurn))); return ' <button class="btn small" data-action="religion-rite"' + ((civ.faith || 0) < 20 || riteCd > 0 ? ' disabled' : '') + ' title="' + esc(rite.desc) + '">教派圣礼「' + esc(rite.name) + '」' + (riteCd > 0 ? '（冷却 ' + riteCd + ' 年）' : '（20 信仰）') + '</button>'; })() + '</div>';
      h += '<div class="small muted" style="margin-top:6px">传教：同教交流 10 信仰，改宗 20 信仰。需要活跃商路、姻亲或文化优势；对方已有他教时还须文化优势。</div>';
      s.civs.forEach(function (o) {
        if (o.id === civ.id || !o.alive) return;
        var orel = o.religion ? (C.RELIGIONS[o.religion] || {}).name || '他教' : '无教';
        h += '<div class="flex between small" style="padding:2px 0"><span>' + esc(o.name) + ' <span class="faint">· ' + esc(orel) + '</span></span><button class="btn small ghost" data-action="send-mission" data-civ="' + o.id + '"' + ((civ.faith || 0) < 10 ? ' disabled' : '') + '>传教</button></div>';
      });
    }
    h += '</div>';
    return h;
  };
  U.focusSvg = function (s, civ, branch) {
    var W = 360, pad = 10, innerW = W - pad * 2, tierH = 80, nodeH = 54, top = 6, gap = 10;
    var maxTier = 1; branch.nodes.forEach(function (n) { if (n.tier > maxTier) maxTier = n.tier; });
    var H = top + (Math.max(5, maxTier) - 1) * tierH + nodeH + 12;
    var svg = '<svg class="focustree" viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="国策树 · ' + esc(branch.name) + '">';
    var pos = {};
    var tierList = []; for (var ti = 1; ti <= Math.max(5, maxTier); ti++) tierList.push(ti);
    tierList.forEach(function (tier) {
      var nodes = branch.nodes.filter(function (n) { return n.tier === tier; });
      var n = nodes.length; if (!n) return;
      var y = top + (tier - 1) * tierH;
      if (n === 1) {
        var w1 = 236;
        pos[nodes[0].id] = { x: pad + (innerW - w1) / 2, y: y, w: w1, h: nodeH };
      } else {
        var w2 = (innerW - gap) / 2;
        nodes.forEach(function (nd, k) { pos[nd.id] = { x: pad + k * (w2 + gap), y: y, w: w2, h: nodeH }; });
      }
    });
    // 连线
    branch.nodes.forEach(function (nd) {
      var p = pos[nd.id]; var stt = G.focusState(s, civ, nd);
      var prereqs = (nd.req || []).slice();
      if (nd.reqAny) prereqs = prereqs.concat(nd.reqAny);
      prereqs.forEach(function (pid) {
        var pp = pos[pid]; if (!pp) return;
        var done = civ.focusDone.indexOf(pid) >= 0;
        var col = done ? (stt === 'done' ? '#cfa966' : '#a08045') : '#3d5260';
        var x1 = pp.x + pp.w / 2, y1 = pp.y + pp.h;
        var x2 = p.x + p.w / 2, y2 = p.y;
        var mid = (y1 + y2) / 2;
        svg += '<path d="M' + x1.toFixed(1) + ' ' + y1 + ' C' + x1.toFixed(1) + ' ' + mid + ',' + x2.toFixed(1) + ' ' + mid + ',' + x2.toFixed(1) + ' ' + y2 + '" fill="none" stroke="' + col + '" stroke-width="1.8"/>';
      });
    });
    // 节点
    branch.nodes.forEach(function (nd) {
      var p = pos[nd.id], stt = G.focusState(s, civ, nd);
      var fill = '#122430', stroke = '#3a5060', txtCol = '#a9b6b6', subCol = '#70858a';
      if (stt === 'done') { fill = '#2c2415'; stroke = '#d6b06a'; txtCol = '#fbecc4'; subCol = '#cfa966'; }
      else if (stt === 'active') { fill = '#1c3644'; stroke = '#f0d492'; txtCol = '#fff3cf'; subCol = '#f0d492'; }
      else if (stt === 'available') { fill = '#16303f'; stroke = '#77aedc'; txtCol = '#e9f2fb'; subCol = '#aecfee'; }
      else if (stt === 'blocked') { fill = '#201820'; stroke = '#5a4146'; txtCol = '#b3a0a4'; subCol = '#8a757a'; }
      var status = stt === 'done' ? '✓ 已完成' : (stt === 'active' ? '进行中 ' + Math.min(civ.focusProgress[nd.id] || 0, nd.cost) + '/' + nd.cost + ' 年' : (stt === 'available' ? nd.cost + ' 年 · 点击开始' : (stt === 'blocked' ? '与已选路线互斥' : '前置未完成')));
      var tip = nd.name + '（需 ' + nd.cost + ' 年）\n' + nd.desc + '\n效果：' + focusFx(nd);
      if (nd.req && nd.req.length) tip += '\n前置：' + nd.req.map(function (id) { return C.FOCUS_BY_ID[id].name; }).join('、');
      if (nd.reqAny && nd.reqAny.length) tip += '\n前置（任一）：' + nd.reqAny.map(function (id) { return C.FOCUS_BY_ID[id].name; }).join(' / ');
      if (nd.excl && nd.excl.length) tip += '\n互斥：' + nd.excl.map(function (id) { return C.FOCUS_BY_ID[id].name; }).join('、');
      svg += '<g class="fnode ' + stt + '" data-action="focus" data-id="' + nd.id + '">' +
        '<title>' + esc(tip) + '</title>' +
        '<rect class="box" x="' + p.x.toFixed(1) + '" y="' + p.y + '" width="' + p.w.toFixed(1) + '" height="' + p.h + '" rx="4" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + (stt === 'active' ? 2 : 1.2) + '"/>' +
        '<text x="' + (p.x + p.w / 2).toFixed(1) + '" y="' + (p.y + 21) + '" text-anchor="middle" font-size="14" font-weight="700" fill="' + txtCol + '">' + esc(nd.name) + '</text>' +
        '<text x="' + (p.x + p.w / 2).toFixed(1) + '" y="' + (p.y + 38) + '" text-anchor="middle" font-size="10.5" fill="' + subCol + '">' + status + '</text>';
      if (stt === 'active') {
        var frac = Math.min(1, (civ.focusProgress[nd.id] || 0) / nd.cost);
        svg += '<rect x="' + (p.x + 8).toFixed(1) + '" y="' + (p.y + p.h - 8) + '" width="' + (p.w - 16).toFixed(1) + '" height="4" rx="2" fill="rgba(0,0,0,0.5)"/>' +
          '<rect x="' + (p.x + 8).toFixed(1) + '" y="' + (p.y + p.h - 8) + '" width="' + ((p.w - 16) * frac).toFixed(1) + '" height="4" rx="2" fill="#f0d492"/>';
      }
      svg += '</g>';
    });
    svg += '</svg>';
    return svg;
  };
  // 0.9.x 国策页卡片组：当前分支按层分列（grid 多列 / 窄屏单列），每节点一张卡
  // 只读渲染：状态仍取 G.focusState，进度仍取 civ.focusProgress，点击仍走 data-action="focus" -> G.startFocus
  U.focusCardsHTML = function (s, civ, branch) {
    if (!branch || !branch.nodes) return '';
    var nodes = branch.nodes.slice().sort(function (a, b) { return (a.tier || 1) - (b.tier || 1); });
    var doneN = nodes.filter(function (n) { return civ.focusDone.indexOf(n.id) >= 0; }).length;
    var tiers = [];
    nodes.forEach(function (n) { var t = n.tier || 1; if (tiers.indexOf(t) < 0) tiers.push(t); });
    var stateTxt = {
      done: '已成', active: '进行中', available: '未启 · 可点选',
      blocked: '未启 · 路线互斥', locked: '未启 · 前置未完成'
    };
    var activeInBranch = civ.focus && C.FOCUS_BY_ID[civ.focus] && C.FOCUS_BY_ID[civ.focus].branchId === branch.id;
    var h = '<div class="fcards" data-branch="' + esc(branch.id) + '">' +
      '<div class="fcards-head">' +
        '<span class="fcards-title">' + esc(branch.name) + ' · 国策节点</span>' +
        '<span class="fcards-meta">已成 <b>' + doneN + '</b> / ' + nodes.length + (activeInBranch ? ' · 当前推进中' : '') + '</span>' +
      '</div>' +
      '<div class="fcards-grid">';
    tiers.forEach(function (tier) {
      h += '<div class="fcol"><div class="fcol-head"><span class="fcol-tier">第 ' + tier + ' 层</span></div>';
      nodes.filter(function (n) { return (n.tier || 1) === tier; }).forEach(function (nd) {
        var stt = G.focusState(s, civ, nd);
        var p = civ.focusProgress[nd.id] || 0;
        var prog = Math.min(p, nd.cost);
        var stLabel = stt === 'active' ? '进行中 ' + prog + '/' + nd.cost + ' 年' : (stateTxt[stt] || '未启');
        var tip = nd.name + '（需 ' + nd.cost + ' 年）\n' + nd.desc + '\n效果：' + focusFx(nd);
        if (nd.req && nd.req.length) tip += '\n前置：' + nd.req.map(function (id) { return C.FOCUS_BY_ID[id].name; }).join('、');
        if (nd.reqAny && nd.reqAny.length) tip += '\n前置（任一）：' + nd.reqAny.map(function (id) { return C.FOCUS_BY_ID[id].name; }).join(' / ');
        if (nd.excl && nd.excl.length) tip += '\n互斥：' + nd.excl.map(function (id) { return C.FOCUS_BY_ID[id].name; }).join('、');
        h += '<button type="button" class="fcard ' + stt + ' st-' + stt + '" data-action="focus" data-id="' + esc(nd.id) + '" title="' + esc(tip) + '">' +
          '<span class="fcard-top"><span class="fcard-tier-no">第 ' + (nd.tier || 1) + ' 层</span><span class="fcard-state">' + esc(stLabel) + '</span></span>' +
          '<span class="fcard-name">' + esc(nd.name) + '</span>' +
          '<span class="fcard-desc">' + esc(nd.desc || '') + '</span>' +
          (stt === 'active' ? '<span class="fcard-prog">' + bar(p / nd.cost) + '</span>' : '') +
          '<span class="fcard-foot"><span class="fcard-cost">需 ' + nd.cost + ' 年</span><span class="fcard-fx">' + esc(focusFx(nd)) + '</span></span>' +
        '</button>';
      });
      h += '</div>';
    });
    h += '</div>' +
      '<div class="fcards-legend">' +
        '<span class="fleg fleg-available">未启可点</span><span class="fleg fleg-active">进行中</span><span class="fleg fleg-done">已成</span>' +
        '<span class="fleg fleg-locked">前置未完成</span><span class="fleg fleg-blocked">互斥</span>' +
      '</div>' +
    '</div>';
    return h;
  };

  // ---------- 军团 ----------
  U.armyHTML = function () {
    var s = st(), civ = player();
    var h = '';
    if (U.tplEdit) h += U.tplEditorHTML(s, civ);
    // 本国军团快速切换列表（可行动优先，其次按 id）
    var ownList = s.armies.filter(function (a) { return a.owner === civ.id; });
    if (ownList.length) {
      ownList.sort(function (a, b) {
        var ma = a.mp > 0 ? 0 : 1, mb = b.mp > 0 ? 0 : 1;
        if (ma !== mb) return ma - mb;
        var ia = parseInt(String(a.id).replace(/\D/g, ''), 10) || 0, ib = parseInt(String(b.id).replace(/\D/g, ''), 10) || 0;
        return ia - ib;
      });
      h += '<div class="card tight"><div class="card-title">本国军团</div>';
      ownList.forEach(function (a) {
        var at = s.tiles[a.tile];
        var kindTag = a.fleet ? '水师' : (a.engineer ? '工程队' : (a.settler ? '拓荒队' : '军团'));
        h += '<div class="flex between" style="padding:2px 0"><span class="small"><b>' + esc(G.armyName(s, a)) + '</b> <span class="tag' + (a.fleet ? ' gold' : '') + '">' + kindTag + '</span>' +
          (a.mp > 0 ? ' <span class="tag green">可行动</span>' : '') +
          ' <span class="faint">' + esc(C.TERRAIN[at.terrain].name) + '（格 ' + at.q + ',' + at.r + '）· 行军力 ' + a.mp + '/' + G.maxArmyMP(s, a) + ' · ' + a.divisions.length + ' 队</span></span>' +
          '<button class="btn small' + (U.selArmy === a.id ? ' gold' : '') + '" data-action="select-army" data-id="' + esc(a.id) + '">' + (U.selArmy === a.id ? '已选' : '选中') + '</button></div>';
      });
      h += '</div>';
    }
    var army = U.selArmy ? G.getArmy(s, U.selArmy) : null;
    if (army && army.owner === civ.id) {
      var leader = army.leaderId ? G.getChar(s, army.leaderId) : null;
      var tile = s.tiles[army.tile], center = G.cityCenterAt(s, army.tile);
      var t = tile.terrain;
      h += '<div class="card unit-panel"><div class="flex between"><div class="card-title" style="margin-bottom:0">' + esc(G.armyName(s, army)) + '</div>' +
        '<span class="tag gold">' + (army.fleet ? '水师' : (army.engineer ? '工程队' : (army.settler ? '拓荒队' : '军团'))) + '</span></div>';
      // 0.7.22 军团抽屉头：兵力 / 行军 / 士气（样稿 .cp-stats；真实数据）
      var _mpMaxU = G.maxArmyMP(s, army), _morU = army.morale === undefined ? 100 : army.morale;
      h += '<div class="cp-stats unit-stats">' +
        '<div class="stat"><span class="lab">兵力</span><div class="val">' + (army.divisions ? army.divisions.length : 0) + '<small> 队</small></div><div class="cp-g-bar"><i style="width:' + Math.min(100, (army.divisions ? army.divisions.length : 0) * 10) + '%"></i></div></div>' +
        '<div class="stat"><span class="lab">行军</span><div class="val">' + (army.mp || 0) + '<small> / ' + _mpMaxU + '</small></div><div class="cp-g-bar"><i style="width:' + Math.min(100, Math.round((army.mp || 0) / Math.max(1, _mpMaxU) * 100)) + '%"></i></div></div>' +
        '<div class="stat"><span class="lab">士气</span><div class="val">' + Math.round(_morU) + '<small>%</small></div><div class="cp-g-bar"><i style="width:' + Math.min(100, Math.round(_morU)) + '%"></i></div></div>' +
        '</div>';
      var baseMp = 99;
      army.divisions.forEach(function (dd) { var tt = s.templates[dd.tpl]; if (tt) { var mv = G.deriveTemplate(tt.comp).move; if (mv < baseMp) baseMp = mv; } });
      if (baseMp === 99) baseMp = 3;
      var maxMp = G.maxArmyMP(s, army);
      h += '<div class="small muted">位于 ' + esc(C.TERRAIN[t].name) + (center ? ' · ' + esc(center.name) + '城下' : '') + '（格 ' + tile.q + ',' + tile.r + '） · 行军力 ' + army.mp + '/' + maxMp + '（基础 ' + baseMp + ' + 骑军加成 ' + (maxMp - baseMp) + '，骑兵占比 ' + Math.round(G.cavShareOf(s, army) * 100) + '%）</div>';
      h += '<div class="small muted">军团成长：Lv.' + (army.level || 1) + ' · 经验 ' + Math.round(army.xp || 0) + '/100（作战得经验，满 100 升级；每级攻防 +5%，上限 Lv.5）</div>';
      if (!army.settler && !army.engineer) {
        var supW = G.armySupplyInfo(s, army);
        var frontW = G.tileOnFrontline(s, army.owner, army.tile);
        var orgW = army.org === undefined ? 100 : army.org, morW = army.morale === undefined ? 100 : army.morale;
        var supDistTxt = supW.dist === 99 ? '无路可达' : (supW.dist + ' 格，满补上限 ' + supW.range + ' 格');
        h += '<div class="small" style="margin-top:4px">战争经营：组织度 <b class="' + (orgW >= 60 ? 'green' : 'red') + '">' + Math.round(orgW) + '</b>/100 · 士气 <b class="' + (morW >= 60 ? 'green' : 'red') + '">' + Math.round(morW) + '</b>/100 · 补给 <b>' + esc(supW.label) + '</b>（补给线 ' + supDistTxt + '）' + (frontW ? ' · <b class="red">位于战线</b>（防守 +10%）' : '') + '</div>' +
          '<div class="small muted">组织度/士气越高战力越高；驻城休整恢复快；远离本国城市补给紧张或断绝会掉组织度、士气并减员；进入敌军相邻格（ZoC）多耗 2 行军力；按住 Shift 在地图上拖拽可框选多支军团。</div>' +
          '<div class="small faint">补给线路：驰道、渡口、已架桥每格按半格计；粮仓城满补半径 +1；按实际通路计算，不是直线距离。</div>';
        // 0.7.24 防守方略（常设，被进攻时生效）
        var curDT = G.defStanceOf(s, army), curDF = G.defFormationOf(s, army);
        var defHtml = '<div class="card tight" style="margin-top:6px"><div class="card-title" style="font-size:12.5px">防守方略（被进攻时生效：野战与守城通用）</div><div class="flex" style="gap:4px;flex-wrap:wrap">';
        G.DEF_STANCE_ORDER.forEach(function (sid) { var stn = G.DEF_STANCES[sid]; defHtml += '<button class="btn small' + (curDT.id === sid ? ' gold' : ' ghost') + '" data-action="def-tactic" data-army="' + army.id + '" data-tactic="' + sid + '" title="' + esc(stn.desc) + '">' + esc(stn.name) + '</button>'; });
        defHtml += '<span class="small muted" style="margin-left:6px">防守阵型</span><button class="btn small' + (!curDF ? ' gold' : ' ghost') + '" data-action="def-form" data-army="' + army.id + '" data-form="">不设</button>';
        C.FORMATIONS.forEach(function (f3) { defHtml += '<button class="btn small' + (curDF && curDF.id === f3.id ? ' gold' : ' ghost') + '" data-action="def-form" data-army="' + army.id + '" data-form="' + f3.id + '" title="' + esc(f3.desc) + '">' + esc(f3.name) + '</button>'; });
        defHtml += '</div><div class="small muted">当前：<b>' + esc(curDT.name) + '</b>（' + esc(curDT.desc) + '）' + (curDF ? ' · 防守阵型 ' + esc(curDF.name) : ' · 不设阵型') + '</div><div class="small faint">稳守：耐打但予敌杀伤偏低；反击：防御降低、予敌杀伤更高；伏击：需骑军占比≥25%（不足会自动按稳守）。AI 军团按同一套方略结算。</div></div>';
        h += defHtml;
        // 0.7.26 B3 军团学说（科技解锁，常设攻/防或攻城加成）
        var curDoc = army.doctrine || 'none';
        var docHtml = '<div class="card tight" style="margin-top:6px"><div class="card-title" style="font-size:12.5px">军团学说（常设，需科技解锁）</div><div class="flex" style="gap:4px;flex-wrap:wrap">';
        G.DOCTRINE_ORDER.forEach(function (did) {
          var dd = G.DOCTRINES[did];
          var locked = !!(dd.tech && civ.techs.indexOf(dd.tech) < 0);
          docHtml += '<button class="btn small' + (curDoc === did ? ' gold' : ' ghost') + '" data-action="army-doctrine" data-army="' + army.id + '" data-doc="' + did + '"' + (locked ? ' disabled' : '') + ' title="' + esc(dd.desc) + '">' + esc(dd.name) + (locked ? '（未解锁）' : '') + '</button>';
        });
        docHtml += '</div><div class="small muted">当前：<b>' + esc(G.DOCTRINES[curDoc] ? G.DOCTRINES[curDoc].name : '无学说') + '</b> — ' + esc(G.DOCTRINES[curDoc] ? G.DOCTRINES[curDoc].desc : '') + '。</div><div class="small faint">学说由科技解锁（青铜铸造/骑术/铁器/攻城术），与玩家同一套；包抄战术也需先研究「骑术」。</div></div>';
        h += docHtml;
        // 0.7.23 组合收益：朝堂将才 × 军团编制 × 地形（三处同源：军团页 / 战前评估 / 城市征募）
        var pdNow = G.powerDetail(s, army, 'atk', army.tile, null);
        var compNow = G.compOf(s, army);
        var tfNow = pdNow.terrainFit || {};
        var tfNowSrc = '';
        if (tfNow.mainKey) {
          tfNowSrc = '主 ' + C.STAT_NAMES[tfNow.mainKey] + ' ' + tfNow.mainVal + (tfNow.mainMatch ? '✓' : '×') +
            ' / 次 ' + C.STAT_NAMES[tfNow.secondKey] + ' ' + tfNow.secondVal + (tfNow.secondMatch ? (tfNow.tie ? '✓并列' : '✓次') : '×') +
            ' · 编制适性 ' + Math.round((tfNow.share || 0) * 100) + '%' + (tfNow.trait ? ' · 特质 +2%' : '');
        } else tfNowSrc = '无主将 · 编制适性 ' + Math.round((tfNow.share || 0) * 100) + '%';
        var terrNote = (C.TERRAIN_COMBAT_NOTE && C.TERRAIN_COMBAT_NOTE[t]) || '';
        h += '<div class="card tight" style="margin-top:6px"><div class="card-title" style="font-size:12.5px">组合收益 · 朝堂将才 × 军团编制 × 地形</div>' +
          '<div class="small">将才：' + (leader ? esc(leader.name) + '（武略 ' + G.charStats(s, leader).martial + ' → 攻防 ' + pct(pdNow.leaderMartialPart || 0) + '；勇武 → ' + pct(pdNow.leaderProwessPart || 0) + (pdNow.leaderTraitPart ? '；特质 → ' + pct(pdNow.leaderTraitPart) : '') + '）' : '无主将（不享主将加成）') + '</div>' +
          '<div class="small">编制：' + esc(compText(compNow)) + ' · 行军力 ' + maxMp + '（骑兵占比 ' + Math.round(G.cavShareOf(s, army) * 100) + '%）' + (counterHint(compNow) ? ' · ' + esc(counterHint(compNow)) : '') + '</div>' +
          '<div class="small">地形：' + esc(C.TERRAIN[t].name) + ' —— ' + esc(terrNote || ('守方防御 +' + (C.TERRAIN[t].def || 0) + '%')) + '</div>' +
          '<div class="small">地形契合：<b class="' + ((pdNow.terrainFitPct || 0) > 0 ? 'green' : '') + '">' + pct(pdNow.terrainFitPct || 0) + '</b>（' + esc(tfNowSrc) + '）</div>' +
          '<div class="small muted">当前战力估算：攻 ' + Math.round(pdNow.total) + ' / 防 ' + Math.round(G.armyPower(s, army, 'def', army.tile, null)) + '（本格、无目标时仅作参考）。换主将或改编制后本页即时更新；具体胜率点目标格看战前评估，换阵型或战术的差额也在那里。</div></div>';
        // 0.7.23 组合收益差额：换主将 / 换编制（按当前格攻击估算，仅作参考；对目标的胜率差额见战前评估）
        var simBaseAtk = pdNow.total;
        var simLeadPool = [];
        var simRuler = G.getRuler(s, civ);
        if (simRuler && simRuler.alive) simLeadPool.push(simRuler);
        G.getCourtiers(s, civ).forEach(function (ch) { if (ch.alive && ch.age >= 16) simLeadPool.push(ch); });
        var simLeadRows = [];
        simLeadPool.forEach(function (ch) {
          if (army.leaderId === ch.id) return;
          var altL = G.powerDetail(s, army, 'atk', army.tile, null, { leaderId: ch.id });
          if (altL && altL.total > 0) simLeadRows.push({ ch: ch, d: altL });
        });
        simLeadRows.sort(function (a, b) { return b.d.total - a.d.total; });
        if (simLeadRows.length) {
          h += '<div class="small" data-combo="leader-delta">换将候选（本格攻击估算）：' + simLeadRows.slice(0, 3).map(function (r) {
            var dL = Math.round(r.d.total - simBaseAtk);
            return esc(r.ch.name) + '（攻 ' + Math.round(r.d.total) + '，' + (dL >= 0 ? '+' : '') + dL + '）';
          }).join(' · ') + '</div>';
        }
        var simTplRows = [];
        var curTplIds = {}; army.divisions.forEach(function (dd) { curTplIds[dd.tpl] = 1; });
        (civ.templates || []).forEach(function (tid) {
          if (curTplIds[tid]) return;
          var tplX = s.templates[tid];
          if (!tplX || !G.templateAvailable(s, civ, tplX)) return;
          var altT = G.powerDetail(s, army, 'atk', army.tile, null, { templateId: tid });
          if (altT && altT.total > 0) simTplRows.push({ t: tplX, d: altT });
        });
        simTplRows.sort(function (a, b) { return b.d.total - a.d.total; });
        if (simTplRows.length) {
          h += '<div class="small" data-combo="template-delta">换编制候选（全军各队改用该编制配比估算）：' + simTplRows.slice(0, 3).map(function (r) {
            var dT = Math.round(r.d.total - simBaseAtk);
            return esc(r.t.name) + '（攻 ' + Math.round(r.d.total) + '，' + (dT >= 0 ? '+' : '') + dT + '）';
          }).join(' · ') + '</div>';
        }
        h += '<div class="small faint" data-combo="delta-note">差额以当前本格攻击估算为基准；换阵型与对当前目标的胜率差额见战前评估（只做预估，不改部队与结算）。</div>';
        // 0.7.26 A6 本年可做 / 敌军情报 / 防守预估（只读，不改规则）
        var todoHtml = '';
        if (army.mp > 0) {
          var nb6 = M.neighborsOfTile(s, army.tile);
          var adjFoeArmies = [], adjFoeCities = [];
          s.armies.forEach(function (o2) {
            if (o2 === army || nb6.indexOf(o2.tile) < 0) return;
            if (!o2.divisions.length && !o2.settler) return;
            if (o2.owner === -1 || (o2.owner !== civ.id && G.isWar(s, civ.id, o2.owner))) adjFoeArmies.push(o2);
          });
          nb6.forEach(function (ti2) { var cc6 = G.cityCenterAt(s, ti2); if (cc6 && cc6.owner !== civ.id && G.isWar(s, civ.id, cc6.owner)) adjFoeCities.push(cc6); });
          if (adjFoeCities.length || adjFoeArmies.length) {
            var todoBits = [];
            adjFoeCities.forEach(function (c6) { todoBits.push('攻城：' + c6.name + '（耐久 ' + Math.round(c6.hp) + '/' + c6.maxHp + '）'); });
            adjFoeArmies.forEach(function (o2) {
              var comp2 = G.compOf(s, o2);
              todoBits.push('野战：' + (o2.owner === -1 ? '流寇' : G.civName(s, o2.owner)) + (o2.settler ? '拓荒队' : '军 ' + o2.divisions.length + ' 队（步' + Math.round(comp2.infantry || 0) + ' 弓' + Math.round(comp2.archer || 0) + ' 骑' + Math.round(comp2.cavalry || 0) + ' 重' + Math.round(comp2.heavy || 0) + '）'));
            });
            todoHtml += '<div class="small" style="margin-top:4px"><b>本年可做：</b>' + todoBits.join('；') + '。点地图上该格先看战前评估。</div>';
          } else if ((army.divisions || []).length) {
            todoHtml += '<div class="small faint" style="margin-top:4px">本年可做：邻近暂无可见的敌城/敌军；可移动接敌或驻守休整。</div>';
          }
        }
        var threatBits = [];
        if ((army.divisions || []).length) {
          M.neighborsOfTile(s, army.tile).forEach(function (ti3) {
            s.armies.forEach(function (o3) {
              if (threatBits.length >= 2) return;
              if (o3.owner < 0 || o3.owner === civ.id || o3.tile !== ti3 || !o3.divisions.length) return;
              if (!G.isWar(s, civ.id, o3.owner)) return;
              var pvD = null; try { pvD = G.previewAttack(s, o3.owner, o3.id, army.tile, 'assault', null); } catch (e) { pvD = null; }
              var keep = (pvD && pvD.ok) ? ('；若其来攻，我方守住概率约 ' + Math.round((1 - pvD.winProb) * 100) + '%') : '';
              var comp3 = G.compOf(s, o3);
              threatBits.push('邻接 ' + G.civName(s, o3.owner) + ' ' + G.armyName(s, o3) + '（' + o3.divisions.length + ' 队：步' + Math.round(comp3.infantry || 0) + ' 弓' + Math.round(comp3.archer || 0) + ' 骑' + Math.round(comp3.cavalry || 0) + ' 重' + Math.round(comp3.heavy || 0) + '）' + keep);
            });
          });
        }
        if (threatBits.length) todoHtml += '<div class="small" style="margin-top:2px"><b>敌军情报：</b>' + threatBits.join('；') + '。守方按当前防守方略与阵型估算。</div>';
        if (todoHtml) h += '<div class="card tight" style="margin-top:6px">' + todoHtml + '</div>';
      }
      if (army.order) {
        var ot = s.tiles[army.order.tile];
        h += '<div class="flex between" style="margin-top:4px"><span class="small" style="color:#f6e3ae">预设行军令：目标 ' + esc(C.TERRAIN[ot.terrain].name) + '（' + ot.q + ',' + ot.r + '）——下回合起自动前进，抵达或受阻后停止</span>' +
          '<button class="btn small" data-action="army-order-cancel" data-army="' + army.id + '">取消行军令</button></div>';
      } else if (U.orderMode === army.id) {
        h += '<div class="small" style="margin-top:4px;color:#f6e3ae">请点击地图选择目标格（右键取消）</div>';
      } else {
        h += '<div style="margin-top:4px"><button class="btn small" data-action="army-order" data-army="' + army.id + '">预设自动行军（下回合起前往目标）</button></div>';
      }
      if (army.fleet) {
        var fcap = G.fleetCapacity(s, army), fw = 0, ft = 0;
        army.divisions.forEach(function (dd) { var tp = s.templates[dd.tpl]; if (tp && tp.comp) { fw += tp.comp.warship || 0; ft += tp.comp.transport || 0; } });
        var cargoOk = !!(army.cargo && (army.cargo.settler || (army.cargo.divisions && army.cargo.divisions.length)));
        var cargoText = cargoOk ? (army.cargo.settler ? '拓荒队（1 个运输位）' : (army.cargo.divisions.length + ' 队')) : '0 队';
        var wu = C.UNIT_TYPES.warship, tu = C.UNIT_TYPES.transport;
        h += '<div class="small" style="margin-top:4px">水师：战船是海战主力，运输船专职运兵；只能在海岸航行（研「远洋术」后可入深海）。点红格中的敌方水师可先看战前评估再开战。</div>' +
          '<div class="statline" style="margin:6px 0"><span>战船 <b>' + fw + '</b></span><span>运输船 <b>' + ft + '</b></span><span>可载陆军 <b>' + fcap + '</b> 队</span><span>当前载兵 <b>' + cargoText + '</b></span></div>' +
          '<div class="card tight" style="margin:4px 0"><div class="small"><b>战船 ×' + fw + '</b>：海战主力，攻 ' + wu.atk + ' / 防 ' + wu.def + '，机动 ' + wu.move + '，维护 ' + wu.upkeep + ' 金/年。' + (fw ? '' : ' 当前没有战船。') + '</div>' +
          '<div class="small"><b>运输船 ×' + ft + '</b>：每艘载 2 队陆军，攻 ' + tu.atk + ' / 防 ' + tu.def + '，机动 ' + tu.move + '，维护 ' + tu.upkeep + ' 金/年；海战薄弱，需战船护航。' + (ft ? '' : ' 当前没有运输船。') + '</div></div>';
        var blk = G.fleetBlockadeInfo ? G.fleetBlockadeInfo(s, army) : { ports: [] };
        if (blk.ports.length) {
          h += '<div class="small" style="color:#f6e3ae">海上封锁：正在封锁 ' + blk.ports.map(function (p) { return esc(p.civName) + '·' + esc(p.cityName); }).join('、') + ' —— 每港令其全国贸易额 -8%，单国最多 -24%。</div>';
        } else if (fw > 0) {
          h += '<div class="small faint">海上封锁：把水师停在敌国港口城相邻水域，即可封锁该港（每港 -8% 贸易额，最多 -24%）。</div>';
        } else {
          h += '<div class="small faint">没有战船，无法执行海上封锁。</div>';
        }
        if (cargoOk) {
          var landSpots = M.neighborsOfTile(s, army.tile).filter(function (ti) {
            var tt = s.tiles[ti], ccd = G.cityCenterAt(s, ti);
            return C.TERRAIN[tt.terrain].pass && !s.armies.some(function (a) { return a.tile === ti; }) && !(ccd && ccd.owner !== civ.id && !G.isWar(s, civ.id, ccd.owner)) && (tt.owner === null || tt.owner === civ.id || G.isWar(s, civ.id, tt.owner));
          });
          h += '<div class="sub-title">' + (army.cargo.settler ? '船上：拓荒队（1 个运输位）' : ('船上陆军（' + army.cargo.divisions.length + ' 队）')) + ' · 选择登陆点</div>';
          if (!landSpots.length) h += '<div class="small faint">附近暂无可以登陆的空陆地格，先把水师移到别处。</div>';
          landSpots.forEach(function (ti) {
            h += '<button class="btn small" data-action="fleet-disembark" data-tile="' + ti + '">登陆 · ' + esc(C.TERRAIN[s.tiles[ti].terrain].name) + '（' + s.tiles[ti].q + ',' + s.tiles[ti].r + '）</button> ';
          });
        } else {
          h += '<div class="small faint">船上没有陆军或拓荒队。选中与水师相邻的己方陆军/拓荒队，在军团面板点「登船」（需运输船运力足够；拓荒队占 1 个运输位）。</div>';
        }
      } else if (army.engineer) {
        h += '<div class="small" style="margin-top:4px">工程队：可修驰道、架桥、修地块改良；不参与战斗，也不能建城。</div>';
        h += '<div class="card tight" style="margin-top:6px"><div class="small"><b>本地工程</b>（本格：' + esc(C.TERRAIN[t].name) + '）</div>';
        h += '<div class="flex between" style="margin-top:4px"><span class="small">驰道（8 金）：进入此格少耗 1 行军力' + (tile.road ? ' <span class="tag green">已修</span>' : '') + '</span><button class="btn small" data-action="build-road"' + (tile.road || tile.terrain === 'coast' ? ' disabled' : '') + '>修筑驰道</button></div>';
        var riverNbs = M.neighborsOfTile(s, army.tile).filter(function (nb) { return G.riverBetween(s, army.tile, nb) > 0; });
        if (riverNbs.length) {
          var segs = riverNbs.map(function (nb) { var lvl = G.riverBetween(s, army.tile, nb); return (lvl === 2 ? '大河' : '小河') + (G.hasBridge(s, army.tile, nb) ? '（已架桥）' : '（未架桥）'); }).join('、');
          var unbridgedNbs = riverNbs.filter(function (nb) { return !G.hasBridge(s, army.tile, nb); });
          var needBig = unbridgedNbs.some(function (nb) { return G.riverBetween(s, army.tile, nb) === 2; });
          var hasMasonry = civ.techs.indexOf('masonry') >= 0;
          var bridgeBlocked = !unbridgedNbs.length || army.mp <= 0 || (needBig && !hasMasonry);
          var bridgeTitle = !unbridgedNbs.length ? '所有临河段已架桥' : (army.mp <= 0 ? '本年行动力已用尽' : (needBig && !hasMasonry ? '大河架桥需先研究营造术' : ''));
          var bridgeCost = needBig ? 25 : 10;
          var bridgeLabel = bridgeBlocked && needBig && !hasMasonry ? '架桥（需营造术）' : '架桥（' + bridgeCost + ' 金）';
          h += '<div class="small" style="margin-top:4px">河段：' + segs + '</div>' +
            '<div class="flex between" style="margin-top:2px"><span class="small">架桥：小河 10 金 / 大河 25 金（需营造术）· 耗本年全部行动力 · 渡河进攻免减益</span><button class="btn small" data-action="build-bridge"' + (bridgeBlocked ? ' disabled' : '') + (bridgeTitle ? ' title="' + esc(bridgeTitle) + '"' : '') + '>' + bridgeLabel + '</button></div>';
        } else h += '<div class="small faint" style="margin-top:4px">本地不临河，无需架桥。</div>';
        h += '<div class="small" style="margin-top:6px">地块改良（须在本国领地，每格一种；奖励在该格被城市工作时计入）：</div>';
        Object.keys(C.IMPROVEMENTS).forEach(function (impId) {
          var imp = C.IMPROVEMENTS[impId];
          var allowed = tile.owner === civ.id && !G.cityCenterAt(s, army.tile) && !tile.improvement && G.improvementAllowed(tile, impId);
          var note;
          if (tile.improvement) note = tile.improvement === impId ? ' <span class="tag green">已修</span>' : '';
          else if (imp.feature && tile.feature !== imp.feature) {
            var feat = C.FEATURES && C.FEATURES[imp.feature];
            note = ' <span class="faint">（仅可在' + esc(feat ? feat.name : '特殊地貌') + '修建）</span>';
          } else note = (!G.improvementAllowed(tile, impId) ? ' <span class="faint">此地不宜</span>' : '');
          h += '<div class="flex between" style="padding:2px 0"><span class="small">' + esc(imp.name) + '（' + imp.cost + ' 金）· ' + esc(imp.desc) + note + '</span>' +
            '<button class="btn small" data-action="build-improvement" data-imp="' + impId + '"' + (allowed ? '' : ' disabled') + '>修建</button></div>';
        });
        h += (tile.owner !== civ.id ? '<div class="small faint">此格尚非本国领地。</div>' : '');
        h += '</div>';
      } else if (army.settler) {
        var canFound = G.canFoundCity(s, civ.id, army.tile);
        var canFoundTown = G.canFoundCity(s, civ.id, army.tile, { kind: 'town' });
        var hasCapital = !!(civ.capitalCityId && G.getCity(s, civ.capitalCityId));
        h += '<div class="small" style="margin-top:4px">无战斗力；在无主可耕之地（离任何城市至少 3 格）可建城或建镇。城有完整营造队列；镇无营造、生产折金，可定专精并花金升格为城。</div>' +
          '<div style="margin-top:6px"><button class="btn gold small" data-action="found-city"' + (canFound ? '' : ' disabled') + '>在此建城</button> ' +
          '<button class="btn small" data-action="found-town"' + (canFoundTown && hasCapital ? '' : ' disabled') + ' title="镇离城/镇 ≥2 格即可；可建在本国两城之间的领土上">在此建镇</button>' +
          (canFound ? '' : ' <span class="small faint">此格不可建城；建镇只须无主或本国领土、离城/镇 ≥2 格且非城中心</span>') + '</div>';
      } else {
        // 主将
        var options = '<option value="">— 无主将 —</option>';
        if (leader || true) {
          var ruler = G.getRuler(s, civ);
          options += '<option value="' + ruler.id + '"' + (army.leaderId === ruler.id ? ' selected' : '') + '>国君亲征 · ' + esc(ruler.name) + '（武略 ' + G.charStats(s, ruler).martial + '）</option>';
          G.getCourtiers(s, civ).forEach(function (ch) {
            if (ch.age < 16) return;
            options += '<option value="' + ch.id + '"' + (army.leaderId === ch.id ? ' selected' : '') + '>' + esc(ch.name) + '（武略 ' + G.charStats(s, ch).martial + '）</option>';
          });
        }
        h += '<div class="flex" style="margin:6px 0"><span class="small muted">主将</span><select data-change="army-leader" data-army="' + army.id + '">' + options + '</select></div>';
        h += '<div class="small muted">主将武略提升攻防（+1.5%/+1.2% 每点）；国君亲征破城另有威望。' + (leader && leader.id === civ.rulerId ? ' <span class="gold">当前由国君亲征。</span>' : '') + '</div>';
        var atkP = Math.round(G.armyPower(s, army, 'atk')), defP = Math.round(G.armyPower(s, army, 'def'));
        var upkeep = 0;
        h += '<div class="statline" style="margin:6px 0"><span>攻击 <b>' + atkP + '</b></span><span>防御 <b>' + defP + '</b></span><span>部队 <b>' + army.divisions.length + '</b> 队</span></div>';
        // 部队列表
        var byTpl = {};
        army.divisions.forEach(function (d) { byTpl[d.tpl] = byTpl[d.tpl] || []; byTpl[d.tpl].push(d); });
        Object.keys(byTpl).forEach(function (tid) {
          var tpl = s.templates[tid] || { name: '未知', comp: {} };
          var ts = G.deriveTemplate(tpl.comp); upkeep += ts.upkeep * byTpl[tid].length;
          var avg = byTpl[tid].reduce(function (a, d) { return a + d.strength; }, 0) / byTpl[tid].length;
          h += '<div class="queue-row"><div class="grow"><div class="small">' + esc(tpl.name) + ' × ' + byTpl[tid].length + ' <span class="faint">[' + compText(tpl.comp) + '] 攻' + ts.atk + ' 防' + ts.def + '</span></div>' + bar(avg / 100, avg > 60 ? 'green' : (avg > 30 ? '' : 'red')) + '</div><span class="small muted">' + Math.round(avg) + '%</span></div>';
        });
        var _allDivs = 0; s.armies.forEach(function (aa) { if (aa.owner === civ.id) _allDivs += aa.divisions.length; });
        var _upMult = 1 + Math.min(1, Math.max(0, _allDivs - 20) * 0.008);
        h += '<div class="small faint">军饷合计 ' + fmt(upkeep) + ' 金/年（基础）' + (_upMult > 1 ? ' · 全国 ' + _allDivs + ' 队，超编后全军 ×' + _upMult.toFixed(2) : '') + '</div>';
        if (army.divisions.length >= 2) h += '<div style="margin-top:6px"><button class="btn small" data-action="army-split">拆分部队（各半）</button></div>';
        // 0.7.21 B-012 同格（城内拆分出来的军团）或相邻友军可显式会合：同格免费，相邻消耗 1 行军力
        var mergeable = [];
        s.armies.forEach(function (o) {
          if (o.owner !== civ.id || o.settler || o.id === army.id) return;
          if (o.tile === army.tile) mergeable.push({ a: o, same: true });
          else if (M.neighborsOfTile(s, army.tile).indexOf(o.tile) >= 0) mergeable.push({ a: o, same: false });
        });
        mergeable.sort(function (x, y) { return (y.same ? 1 : 0) - (x.same ? 1 : 0); });
        if (mergeable.length) {
          h += '<div class="sub-title" style="margin-top:8px">可会合友军（同格免费；相邻消耗 1 行军力）</div>';
          mergeable.forEach(function (m) {
            var o = m.a;
            h += '<div class="flex between" style="padding:2px 0"><span class="small">' + esc(G.armyName(s, o)) + ' · ' + o.divisions.length + ' 队 · ' + (m.same ? '同格' : '相邻') + ' · 行军 ' + o.mp + '/' + G.maxArmyMP(s, o) + '</span>' +
              '<button class="btn small gold" data-action="army-merge" data-target="' + o.id + '">与此军会合</button></div>';
          });
        }
      }
      // 登船：与己方水师相邻时（普通军团与拓荒队均可；拓荒队占 1 个运输位，工程队除外）
      if (!army.fleet && !army.engineer) {
        var isSettlerArmy = !!(army.settler && !army.engineer);
        var needSlots = isSettlerArmy ? 1 : army.divisions.length;
        var adjFleets = s.armies.filter(function (fa) { return fa !== army && fa.owner === civ.id && fa.fleet && M.neighborsOfTile(s, army.tile).indexOf(fa.tile) >= 0; });
        if (adjFleets.length) {
          h += '<div class="sub-title" style="margin-top:8px">登船（水师）</div>';
          adjFleets.forEach(function (fa) {
            var cap = G.fleetCapacity(s, fa);
            var can = !fa.cargo && cap >= needSlots;
            var why = fa.cargo ? '船上已有陆军' : ('运力不足：需 ' + needSlots + (isSettlerArmy ? ' 个运输位' : ' 队'));
            h += '<div class="flex between" style="padding:2px 0"><span class="small">' + esc(G.armyName(s, fa)) + ' · 可载 ' + cap + ' 队' + (fa.cargo ? '（已载陆军）' : '') + '</span>' +
              '<button class="btn small" data-action="fleet-embark" data-fleet="' + fa.id + '"' + (can ? '' : ' disabled title="' + esc(why) + '"') + '>登船</button></div>';
          });
        }
      }
      h += '</div>';
    } else {
      h += '<div class="sub-title">本国军团</div>';
      var own = s.armies.filter(function (a) { return a.owner === civ.id; });
      if (!own.length) h += '<div class="empty">麾下无一兵一卒。</div>';
      own.forEach(function (a) {
        var center = G.cityCenterAt(s, a.tile);
        h += '<div class="card tight pointer" data-action="army-select" data-id="' + a.id + '"><div class="flex between"><span class="small"><b>' + esc(G.armyName(s, a)) + '</b></span>' +
          '<span class="tag ' + (a.settler ? '' : 'gold') + '">' + (a.settler ? '拓荒队' : a.divisions.length + ' 队') + '</span></div>' +
          '<div class="small muted">' + esc(C.TERRAIN[s.tiles[a.tile].terrain].name) + (center ? ' · ' + esc(center.name) : '') + ' · 行军力 ' + a.mp + '/' + G.maxArmyMP(s, a) + (a.leaderId ? ' · 主将 ' + esc(G.getChar(s, a.leaderId).name) : '') + '</div></div>';
      });
        h += '<div class="note">选中军团后：金边格可移动，红格会先弹出「战前评估」（逐项列出攻防来源、胜率、可选战术），确认后才开战。需先宣战；攻打城池要走到城旁再点城池格。军团不会自动合并——相邻或同格友军会在选中的军团页给出「与此军会合」（同格免费，城内拆分出的军团可直接合回；相邻消耗 1 行军力）。新征募的部队会并入城里的驻军。</div>';
    }
    // 0.7.32 军团编制已从军团页拆出，独立成「编制」页（编制工坊）
    h += '<div class="card tight"><div class="flex between"><span class="small muted">军团编制（新建 / 编辑 / 删除）已移到独立的「编制」页</span><button class="btn small gold" data-action="goto-tab" data-tab="tpl">打开编制工坊 →</button></div></div>';
    return h;
  };
  // 0.7.32 编制工坊：独立的编制入口（原军团页最下面的「军团编制」整块搬到这里）
  U.tplHTML = function () {
    var s = st(), civ = player();
    var h = '';
    if (U.tplEdit) h += U.tplEditorHTML(s, civ);
    h += '<div class="card"><div class="card-title">编制工坊</div>' +
      '<div class="small muted">在这里新建 / 编辑 / 删除军团编制；编好的编制到「城市」页的「征募」里按编制成军。骑兵需科技「骑术」，重甲步卒需科技「铁器」。</div></div>';
    h += '<div class="sub-title">军团编制（可自建兵种配比）</div>';
    if (!civ.templates.length) h += '<div class="empty">还没有编制——点下面的「＋ 新建编制」。</div>';
    civ.templates.forEach(function (tid) {
      var tpl = s.templates[tid]; if (!tpl) return;
      var t = G.deriveTemplate(tpl.comp);
      var avail = G.templateAvailable(s, civ, tpl);
      h += '<div class="tpl-card"><div class="flex between"><span class="small"><b>' + esc(tpl.name) + '</b> <span class="faint">[' + compText(tpl.comp) + ']</span></span>' +
        '<span>' + (avail ? '' : '<span class="tag red">兵种未解锁</span> ') + '<button class="btn tiny" data-action="tpl-edit" data-id="' + tid + '">编辑</button> <button class="btn tiny ghost" data-action="tpl-del" data-id="' + tid + '">删</button></span></div>' +
        '<div class="small muted">攻 ' + t.atk + ' · 防 ' + t.def + ' · 行军 ' + t.move + ' · 金 ' + t.gold + ' · 人力 ' + t.manpower + ' · 生产 ' + t.prod + ' · 维护 ' + fmt(t.upkeep) + '</div></div>';
    });
    h += '<div style="margin-top:6px"><button class="btn small gold" data-action="tpl-new">＋ 新建编制</button> <span class="small faint">保存后到「城市」页「征募」按编制成军</span></div>';
    return h;
  };
  U.tplEditorHTML = function (s, civ) {
    var ed = U.tplEdit;
    var h = '<div class="card" style="border-color:#8c7a4e"><div class="card-title">' + (ed.id ? '编辑编制' : '新建编制') + '</div>';
    h += '<div class="flex" style="margin-bottom:6px"><span class="small muted" style="flex:0 0 40px">名称</span><input id="tplName" type="text" data-input="tpl-name" maxlength="8" value="' + esc(ed.name) + '" style="flex:1 1 auto"></div>';
    C.UNIT_ORDER.forEach(function (u) {
      var def = C.UNIT_TYPES[u]; var cnt = ed.comp[u] || 0;
      var locked = def.req && civ.techs.indexOf(def.req) < 0;
      h += '<div class="tpl-row" title="' + esc(def.desc) + '"><span class="tname">' + esc(def.name) + (u === 'archer' ? '' : '') + '</span>' +
        '<span class="tstat">攻' + def.atk + ' 防' + def.def + ' 速' + def.move + ' · 金' + def.gold + ' 人' + def.manpower + ' 产' + def.prod + (locked ? ' · <span class="red">需' + esc(C.TECH_BY_ID[def.req].name) + '</span>' : '') + '</span>' +
        '<span class="stepper"><button class="btn tiny" data-action="tpl-dec" data-unit="' + u + '"' + (cnt <= 0 ? ' disabled' : '') + '>−</button><span class="cnt">' + cnt + '</span>' +
        '<button class="btn tiny" data-action="tpl-inc" data-unit="' + u + '"' + (cnt >= 6 || locked ? ' disabled' : '') + '>＋</button></span></div>';
    });
    var t = G.deriveTemplate(ed.comp);
    h += '<div class="hr"></div><div class="small">共 <b>' + t.count + '</b> 队 · 攻 <b>' + t.atk + '</b> · 防 <b>' + t.def + '</b> · 行军 <b>' + t.move + '</b></div>' +
      '<div class="small muted">造价：金 ' + t.gold + ' · 人力 ' + t.manpower + ' · 生产 ' + t.prod + ' · 维护 ' + fmt(t.upkeep) + '/年（最多 12 队，单项最多 6 队）</div>' +
      '<div class="small muted">骑兵需科技「骑术」，重甲步卒需科技「铁器」；未解锁时不能征募。</div>' +
      '<div class="flex" style="margin-top:8px"><button class="btn gold small" data-action="tpl-save">保存编制</button><button class="btn small ghost" data-action="tpl-cancel">取消</button>' +
      (ed.id ? '<button class="btn small danger" data-action="tpl-del" data-id="' + ed.id + '" style="margin-left:auto">删除此编制</button>' : '') + '</div></div>';
    return h;
  };

  // ---------- 朝堂 ----------
  U.courtHTML = function () {
    var s = st(), civ = player();
    var ruler = G.getRuler(s, civ);
    var heir = G.getHeir(s, civ);
    var spouse = G.getChar(s, civ.spouseId);
    var rs = G.charStats(s, ruler);
    var h = '';
    h += '<div class="flex between" style="margin-bottom:6px"><span class="small muted">朝堂：两职（大司马/丞相）、主将、市长、朝臣任务</span><button class="btn small" data-action="auto-assign" title="按属性自动补齐：官职→主将→市长→朝臣任务">一键委任</button></div>';
    // 0.7.25 A7 岗位一览 + 成长指引（谁在岗 / 谁空缺一眼可见）
    var postBits = [];
    C.OFFICE_IDS.forEach(function (oid) {
      var holder = null;
      for (var hid in s.chars) { var hc = s.chars[hid]; if (hc.alive && hc.civId === civ.id && hc.office === oid && !hc.prisonerOf) { holder = hc; break; } }
      postBits.push('<span class="' + (holder ? '' : 'red') + '">' + C.OFFICES[oid].name + '：' + (holder ? esc(holder.name) : '空缺') + '</span>');
    });
    var armN = 0, armLed = 0, govN = 0, govHas = 0, taskN = 0;
    s.armies.forEach(function (a) { if (a.owner === civ.id && !a.settler && !a.engineer) { armN++; if (a.leaderId) armLed++; } });
    civ.cities.forEach(function (cid2) { var cc2 = G.getCity(s, cid2); if (cc2) { govN++; if (cc2.governorId) govHas++; } });
    var provsC = G.provinceListOfCiv(s, civ.id), provGovN = 0;
    provsC.forEach(function (pv2) { if (pv2.governorId) provGovN++; });
    G.getCourtiers(s, civ).forEach(function (c2) { if (c2.task) taskN++; });
    postBits.push('主将 ' + armLed + '/' + armN + ' 军'); postBits.push('市长 ' + govHas + '/' + govN + ' 城'); postBits.push('总督 ' + provGovN + '/' + provsC.length + ' 省'); postBits.push('朝臣任务 ' + taskN + ' 人');
    h += '<div class="card tight"><div class="card-title">岗位一览</div><div class="small">' + postBits.join(' · ') + '</div>' +
      '<div class="small faint">一人一岗；红色为要职空缺。在任者跨岗需交印绶费，新职首年按 60% 效能计（朝臣卡会显示“交接期 60%”）。</div>' +
      '<div class="small faint">成长：16–48 岁每年 +6 经验（在任一职再 +3，国君 +2）；满 100 升一级、最高属性 +1（上限 20，Lv.10）。「培养」20 金/人/年：国君 +45、朝臣 +40。</div></div>';
    // 0.7.29 Phase 3 朝堂派系与大臣主张
    var fsList = G.factions ? G.factions(s, civ) : [];
    var fsDom = null; fsList.forEach(function (f) { if (f.share >= 0.5) fsDom = f; });
    if (fsList.length) {
      var fh = '<div class="card tight"><div class="card-title">朝堂派系</div><div class="small">';
      fsList.forEach(function (f) { fh += '<span class="tag' + (fsDom && fsDom.id === f.id ? ' gold' : '') + '">' + esc(f.name) + ' ' + Math.round(f.share * 100) + '% · ' + f.count + '人</span> '; });
      fh += '</div><div class="small muted" style="margin-top:3px">' + fsList.map(function (f) { return esc(f.name) + '：' + esc(f.desc); }).join(' ') + ' 按最高属性归类：武略→军功、治国→世家、其余→寒门；要职权重更高。</div>';
      if (fsDom) fh += '<div class="small" style="margin-top:3px">当前 <b class="gold">' + esc(fsDom.name) + '</b> 占上风（≥50%）：' + (fsDom.id === 'military' ? '全军攻 +3%、防 +2%' : (fsDom.id === 'gentry' ? '金收 +3%、生产 +2%' : '科研 +3%、文化 +2%')) + '；同派好感 +0.25/年，另两派 −0.35/年。</div>';
      else fh += '<div class="small faint" style="margin-top:3px">暂无派系过半：朝堂尚能相安。某派权重合计 ≥50% 即占上风。</div>';
      fh += '<div class="small muted" style="margin-top:3px">大臣主张：军功派主「军事」，世家派主「内政」，寒门派主「文教」。国君年过五十仍无储君，会触发「储位未定」。</div></div>';
      h += fh;
    }
    h += '<div class="card"><div class="flex between"><div class="card-title" style="margin-bottom:0">国君 · ' + esc(ruler.name) + '</div><span class="tag gold">' + esc(civ.dynasty) + '氏 · ' + esc(civ.name) + '</span></div>';
    h += '<div class="flex between small muted" style="margin:4px 0 6px"><span>' + (ruler.gender === 'm' ? '男' : '女') + ' · ' + ruler.age + ' 岁</span><span>君后：' + (spouse ? esc(spouse.name) + '（' + spouse.age + '岁）' : '—') + '</span><span>储君：' + (heir ? esc(heir.name) + '（' + heir.age + '岁）' : '无嗣') + '</span></div>';
    h += '<div class="statgrid">' + C.STAT_KEYS.map(function (k) { return '<div class="stat" title="' + esc(C.STAT_NAMES[k]) + '：影响事件判定与国政加成"><div class="v">' + rs[k] + '</div><div class="k">' + C.STAT_NAMES[k] + '</div></div>'; }).join('') + '</div>';
    h += '<div class="small muted" style="margin-top:5px">武略：攻防加成、领军与城防 · 治国：金收生产（及市长加成）· 智谋：科研文化与密谋判定 · 魅力：赠礼每点 +2%，并使稳定逐年回升至「30+魅力×3」 · 勇武：国君/主将领军时每点攻 +0.6%、防 +0.4%，并用于个人武艺判定</div>';
    h += '<div style="margin-top:5px">' + traitTags(ruler) + '</div>';
    var rulerTrainWhy = ruler.age < 16 ? '未成年' : (ruler.age > 48 ? '年过四十八，学养已定' : (ruler.trainedTurn === s.turn ? '本年已培养' : (civ.gold < 20 ? '金不足（需 20 金）' : '')));
    h += '<div class="flex between" style="margin-top:6px"><span class="small muted">国君成长：Lv.' + (ruler.level || 1) + ' · 经验 ' + Math.round(ruler.xp || 0) + '/100' + (ruler.age > 48 ? '（年过四十八，学养已定）' : ' · 每年历练 +8，培养 +45') + '</span>' +
      '<span class="small muted"><button class="btn small" data-action="train-char" data-char="' + ruler.id + '"' + (rulerTrainWhy ? ' disabled title="' + rulerTrainWhy + '"' : '') + '>培养（20金）</button>' + (rulerTrainWhy ? ' <span class="faint">' + rulerTrainWhy + '</span>' : '') + '</span></div>';
    var kids = G.getChildren(s, civ);
    h += '<div class="small faint" style="margin-top:4px">子嗣：' + (kids.length ? kids.map(function (k) { return esc(k.name) + '（' + k.age + '岁）'; }).join('、') : '暂无') + '</div></div>';

    // 官职
    h += '<div class="card"><div class="card-title">朝堂要职</div>';
    C.OFFICE_IDS.forEach(function (oid) {
      var off = C.OFFICES[oid], holder = null;
      for (var id in s.chars) { var ch = s.chars[id]; if (ch.alive && ch.civId === civ.id && ch.office === oid && !ch.prisonerOf) holder = ch; }
      var bonus = holder ? Math.round(G.charStats(s, holder)[off.stat]) : 0;
      h += '<div class="flex between small" style="padding:2px 0"><span><b>' + off.name + '</b>：' + (holder ? esc(holder.name) + '（' + C.STAT_NAMES[off.stat] + ' ' + bonus + '）' : '<span class="faint">空缺</span>') + '</span><span class="faint">' + off.desc + '</span></div>';
    });
    h += '<div class="small faint" style="margin-top:4px">每位朝臣只能任一职：朝堂要职、军团主将、外放市长/省总督，或朝臣任务（督造/通商/兴学/招抚/出使）。闲居无收益。跨岗调任需交印绶交割费（要职 20 金 / 市长、总督 12 金 / 主将、差遣 8 金），且新职首年按 60% 效能计（交接期）；新授空缺岗位不收。</div>';
    h += '</div>';
    // 0.5.4 伟人
    var greats = (civ.greatPeople || []).map(function (id) { return G.getChar(s, id); }).filter(function (ch) { return ch && ch.alive && ch.civId === civ.id && !ch.prisonerOf; });
    h += '<div class="card"><div class="card-title">伟人</div>';
    if (!greats.length) h += '<div class="small muted">尚未有伟人。文化/奇观/商贸/战功里程碑会招来文豪、工师、大商、名将；他们可按朝臣授官、拜将或外放，并会老死或被俘。</div>';
    var gTrade = G.tradeSummary ? G.tradeSummary(s, civ) : null;
    h += '<div class="small faint" style="margin-top:4px;line-height:1.6">里程碑：文豪 文化累计 ' + Math.round(civ.cultureEarned || 0) + '/2000 · 工师 已建奇观 ' + (civ.wonderBuilds || 0) + '/2 · 大商 ' + ((civ.techs || []).indexOf('banking') >= 0 ? '银行已研' : '需银行') + '、商路 ' + (gTrade ? gTrade.activeRoutes : 0) + '/3、份额 ' + Math.round(gTrade ? gTrade.share : 0) + '%/40% · 名将 野战胜 ' + (civ.battleWins || 0) + '/5</div>';
    greats.forEach(function (ch) {
      var def = C.GREAT_PEOPLE[ch.greatType]; if (!def) return;
      var role = ch.armyId ? '主将' : U.charRole(s, ch);
      var cd = Math.max(0, (ch.greatCooldown || 0) - s.turn);
      var why = cd > 0 ? '主动能力冷却中，还需 ' + cd + ' 年' : (ch.greatType === 'general' && !ch.armyId ? '须先拜为军团主将' : '');
      h += '<div class="flex between small" style="padding:4px 0;border-bottom:1px solid rgba(255,255,255,.06);gap:8px"><span><b>' + esc(ch.name) + '</b> <span class="tag gold">' + esc(def.name) + '</span> · ' + esc(C.TRAITS[def.trait] ? C.TRAITS[def.trait].name : '') + ' · ' + role + ' · ' + ch.age + ' 岁<br><span class="faint tiny">' + esc(def.ability.name) + '：' + esc(def.ability.desc) + '</span></span>' +
        '<button class="btn small ' + (why ? '' : 'gold') + '" data-action="gp-ability" data-char="' + ch.id + '"' + (why ? ' disabled title="' + esc(why) + '"' : '') + '>' + esc(def.ability.name) + (cd > 0 ? '（' + cd + '年）' : '') + '</button></div>';
    });
    h += '<div class="small faint" style="margin-top:4px">伟人的主动能力每 5 年一次；名将须先拜将，其余在朝即可使用。</div></div>';

    // 朝臣任务汇总
    var te = G.taskYield(s, civ);
    h += '<div class="card"><div class="card-title">朝臣任务</div><div class="small muted">闲居朝臣可派一项差遣，逐年生效；任事期间不能兼任官职、领军或市长。</div>';
    C.TASKS.forEach(function (t) {
      var holders = [];
      for (var id in s.chars) { var cha = s.chars[id]; if (cha.alive && cha.civId === civ.id && cha.task === t.id && !cha.prisonerOf) holders.push(cha.name); }
      h += '<div class="flex between small" style="padding:2px 0"><span><b>' + esc(t.name) + '</b>：' + (holders.length ? esc(holders.join('、')) : '<span class="faint">空缺</span>') + '</span><span class="faint">' + esc(t.desc) + '</span></div>';
    });
    var teParts = [];
    if (te.prodPerCity) teParts.push('各城生产 ' + sg(te.prodPerCity));
    if (te.gold) teParts.push('金 ' + sg(te.gold));
    if (te.sci) teParts.push('科研点 ' + sg(te.sci));
    if (te.culture) teParts.push('文化 ' + sg(te.culture));
    if (te.manpower) teParts.push('人力 ' + sg(te.manpower));
    if (te.stability) teParts.push('稳定 ' + sg(te.stability));
    if (te.prestige) teParts.push('威望 ' + sg(te.prestige));
    if (te.relationDrift) teParts.push('列国关系 ' + sg(te.relationDrift));
    h += '<div class="small" style="margin-top:4px">当前合计：' + (teParts.length ? esc(teParts.join(' · ')) : '<span class="faint">无</span>') + '</div></div>';

    // 0.4：察举求贤
    var tchance = G.talentChance(s, civ);
    var tcool = Math.max(0, 3 - (s.turn - (civ.lastSeekTurn === undefined ? -99 : civ.lastSeekTurn)));
    h += '<div class="card"><div class="card-title">察举求贤</div><div class="small muted">下诏求贤（30 金），在野贤才应诏概率 <b>' + Math.round(tchance * 100) + '%</b>：受科技（每项 +2.5%，至多 +25%）、文化、国策「察举贤才」「百家争鸣」影响。成功得 16～26 岁青年才俊，小概率才具卓异；每三年可下诏一次。</div>' +
      '<div class="flex between" style="margin-top:6px"><span class="small">' + (tcool > 0 ? '求贤令冷却中，还需 ' + tcool + ' 年' : '求贤令可下') + '（当前成功率 ' + Math.round(tchance * 100) + '%）</span>' +
      '<button class="btn small gold" data-action="seek-talent"' + (tcool > 0 || civ.gold < 30 ? ' disabled title="' + (tcool > 0 ? '冷却中' : '金不足') + '"' : '') + '>下诏求贤（30金）</button></div></div>';

    // 朝臣
    h += '<div class="sub-title">朝臣与宗室（可授官、领军或外放地方）</div>';
    var court = G.getCourtiers(s, civ);
    if (!court.length) h += '<div class="empty">朝中无人。</div>';
    court.forEach(function (ch) {
      var cs = G.charStats(s, ch);
      var tiny = ch.age < 16;
      var isHeir = heir && heir.id === ch.id;
      var sel = '';
      if (!tiny) {
        var armOpts = s.armies.filter(function (a) { return a.owner === civ.id && !a.settler; }).map(function (a) {
          return '<option value="army:' + a.id + '"' + (ch.armyId === a.id ? ' selected' : '') + '>领军 · ' + esc(G.armyName(s, a)) + '</option>';
        }).join('');
        var postOpts = civ.cities.map(function (cid) {
          var c = G.getCity(s, cid); if (!c) return '';
          return '<option value="post:' + c.id + '"' + (ch.governs === c.id ? ' selected' : '') + '>外放 · ' + esc(c.name) + '市长</option>';
        }).join('');
        var taskOpts = C.TASKS.map(function (t) {
          return '<option value="task:' + t.id + '"' + (ch.task === t.id ? ' selected' : '') + '>差遣 · ' + esc(t.name) + '</option>';
        }).join('');
        var govOpt = '';
        if (ch.governsProv) {
          var gpv = G.getProvince ? G.getProvince(s, ch.governsProv) : null;
          govOpt = '<option value="__provgovernor" disabled selected>现任' + esc((gpv && gpv.name) || '') + '总督（请到省份页调整）</option>';
        }
        sel = '<select data-change="assign-char" data-char="' + ch.id + '">' +
          govOpt +
          '<option value="none"' + (!ch.office && !ch.armyId && !ch.governs && !ch.governsProv && !ch.task ? ' selected' : '') + '>闲居</option>' +
          '<option value="office:marshal"' + (ch.office === 'marshal' ? ' selected' : '') + '>大司马</option>' +
          '<option value="office:chancellor"' + (ch.office === 'chancellor' ? ' selected' : '') + '>丞相</option>' + postOpts + taskOpts + armOpts + '</select>';
      }
      var trWhy = '';
      if (ch.age > 48) trWhy = '年过四十八，学养已定';
      else if (ch.trainedTurn === s.turn) trWhy = '本年已培养';
      else if (civ.gold < 20) trWhy = '金不足（需 20 金）';
      h += '<div class="char-row char-block">' +
        '<div class="char-top"><span class="cname">' + esc(ch.name) + (isHeir ? ' <span class="tag gold">储君</span>' : '') + (ch.great ? ' <span class="tag gold">伟人</span>' : '') + '</span>' +
          '<span class="cage">' + (ch.gender === 'm' ? '男' : '女') + ' · ' + ch.age + ' 岁</span>' +
          '<span class="opinion ' + (ch.opinion >= 30 ? 'green' : (ch.opinion < 0 ? 'red' : 'muted')) + '" title="对国君的好感">好感 ' + Math.round(ch.opinion) + '</span>' + (ch.handoverTurn === s.turn ? ' <span class="tag gold" title="跨岗交接当年，新岗位效能按 60% 计">交接期 60%</span>' : '') + '</div>' +
        '<div class="cstats">武略 ' + cs.martial + ' · 智谋 ' + cs.intrigue + ' · 治国 ' + cs.stewardship + ' · 魅力 ' + cs.charisma + ' · 勇武 ' + cs.prowess + '</div>' +
        '<div class="char-mid"><span>' + traitTags(ch) + '</span>' +
        (tiny ? '' : '<span class="growline">Lv.' + (ch.level || 1) + ' · 经验 ' + Math.round(ch.xp || 0) + '/100 ' +
          '<button class="btn tiny" data-action="train-char" data-char="' + ch.id + '"' + (trWhy ? ' disabled title="' + trWhy + '"' : '') + '>培养 20金</button>' +
          (trWhy ? ' <span class="small faint">' + trWhy + '</span>' : '') + '</span>') + '</div>' +
        '<div class="small faint">现任：' + esc(U.postValueText(s, civ, ch)) + '</div>' +
        '<div class="char-bottom">' + (tiny ? '<span class="tiny faint">尚幼（16 岁后可授官、领军、外放）</span>' : sel) + '</div>' +
        '</div>';
    });

    // 战俘
    if (civ.prisoners.length) {
      h += '<div class="sub-title">阶下战俘</div>';
      h += '<div class="small muted">赎金 = 20 + 此人五维之和 × 3。索取赎金：对方付得起才付；释放：对方好感 +5；处决：威望 +3、稳定 −2、列国关系 −8。</div>';
      civ.prisoners.forEach(function (pid) {
        var p = G.getChar(s, pid); if (!p || !p.alive) return;
        var home = G.getCiv(s, p.civId);
        var val = G.ransomValue(s, p);
        h += '<div class="card tight"><div class="flex between"><span class="small"><b>' + esc(p.name) + '</b> <span class="faint">' + (home ? esc(home.name) : '亡国') + ' · ' + p.age + '岁 · ' + charStatLine(p, ['martial', 'intrigue', 'stewardship']) + '</span></span></div>' +
          '<div class="flex" style="margin-top:4px"><span class="small muted">赎金 ' + val + ' 金</span>' +
          '<button class="btn tiny gold" data-action="prison-ransom" data-id="' + p.id + '">索取赎金</button>' +
          '<button class="btn tiny" data-action="prison-release" data-id="' + p.id + '">释放</button>' +
          '<button class="btn tiny danger" data-action="prison-execute" data-id="' + p.id + '">处决</button></div></div>';
      });
    }
    var ours = [];
    for (var id in s.chars) { var c = s.chars[id]; if (c.alive && c.civId === civ.id && c.prisonerOf !== null && c.prisonerOf !== undefined) ours.push(c); }
    if (ours.length) {
      h += '<div class="sub-title">被扣留的本国臣属</div>';
      ours.forEach(function (c) {
        h += '<div class="small" style="padding:2px 0">' + esc(c.name) + ' 被 <b>' + esc(G.civName(s, c.prisonerOf)) + '</b> 扣留（对方会索赎或释放）</div>';
      });
    }
    return h;
  };

  // ---------- 科技 ----------
  U.techHTML = function () {
    var s = st(), civ = player();
    var h = '';
    h += '<div class="card"><div class="card-title">科研</div>';
    if (civ.research) {
      var at = C.TECH_BY_ID[civ.research]; var p = civ.techProgress[civ.research] || 0;
      h += '<div class="flex between small"><span><b class="gold">' + esc(at.name) + '</b> <span class="muted">' + techFx(at) + '</span></span><span>' + Math.floor(p) + ' / ' + at.cost + '</span></div>' + bar(p / at.cost, 'blue');
    } else if (C.TECHS.some(function (t) { return G.techAvailable(civ, t); })) h += '<div class="small muted">尚未选定研究课题。科研点每回合入账，点击下方可用科技开始研究（进度保留，可随时切换）。</div>';
    else h += '<div class="small muted">已研成全部科技。</div>';
    h += '<div class="small muted" style="margin-top:4px">科研点库存 ' + Math.round(civ.sciPool || 0) + ' · 已完成 ' + civ.techs.length + ' / ' + C.TECHS.length + '</div></div>';
    // 0.9.x 科技页时间线：5 个纪元分列（每纪元一列卡片）；保留 .tech-row 与 available/active/done/locked、data-action="research" data-id、title=techFx
    h += '<div class="tl-eras" role="list" aria-label="五纪元科技时间线">';
    for (var era = 1; era <= 5; era++) {
      var list = C.TECHS.filter(function (t) { return t.era === era; });
      var eraDoneN = list.filter(function (t) { return civ.techs.indexOf(t.id) >= 0; }).length;
      var eraMine = civ.research && C.TECH_BY_ID[civ.research] && C.TECH_BY_ID[civ.research].era === era;
      h += '<section class="tl-era' + (eraMine ? ' is-current' : '') + '" data-era="' + era + '" role="listitem">' +
        '<div class="era-head tl-era-head"><span class="tl-era-name">' + esc(C.ERA_NAMES[era] || ('第 ' + era + ' 纪元')) + '</span><span class="tl-era-count">' + eraDoneN + '/' + list.length + '</span></div>' +
        '<div class="tl-col">';
      if (!list.length) h += '<div class="tl-empty">此纪元暂无科技。</div>';
      list.forEach(function (t) {
        var done = civ.techs.indexOf(t.id) >= 0;
        var active = civ.research === t.id;
        var avail = !done && !active && G.techAvailable(civ, t);
        var cls = done ? 'done' : (active ? 'active' : (avail ? 'available' : 'locked'));
        var prog = civ.techProgress[t.id] || 0;
        var frac = t.cost > 0 ? Math.max(0, Math.min(1, prog / t.cost)) : 0;
        var reqTxt = '';
        if (!done && !avail && !active) {
          var missing = t.req.filter(function (r) { return civ.techs.indexOf(r) < 0; });
          if (missing.length) reqTxt = '需：' + missing.map(function (r) { return C.TECH_BY_ID[r].name; }).join('、');
        }
        var actTxt = techActionText(t);
        var stateTxt = done ? '已成' : (active ? '研究中' : (avail ? '可研究' : '未解锁'));
        h += '<div class="tech-row tl-card ' + cls + '"' + (avail ? ' data-action="research" data-id="' + esc(t.id) + '"' : '') + ' title="' + esc(techFx(t)) + '">' +
          '<div class="tl-top"><span class="tname">' + esc(t.name) + '</span>' +
            (done ? '<span class="tl-mark" aria-hidden="true">✓</span>' : '<span class="tl-state">' + esc(stateTxt) + '</span>') +
          '</div>' +
          '<div class="tdesc">' + esc(t.desc) + (actTxt ? ' <span class="gold">' + esc(actTxt) + '</span>' : '') + (reqTxt ? ' <span class="red">' + esc(reqTxt) + '</span>' : '') + '</div>' +
          (active ? '<div class="tl-prog">' + bar(frac, 'blue') + '<span class="tl-prog-txt">' + Math.round(frac * 100) + '%</span></div>' : '') +
          '<div class="tl-foot"><span class="tcost">' + (done ? '<span class="green">已完成</span>' : (active ? Math.floor(prog) + '/' + t.cost : t.cost + ' 点')) + '</span>' +
            '<span class="tl-cost-note">' + (done ? '已研成' : '研究点') + '</span></div>' +
          '</div>';
      });
      h += '</div></section>';
    }
    h += '</div>';
    return h;
  };

  // ---------- 外交 ----------
  // 1.0 AI 议价卡（纯展示）：逐条列出对方接受各和约条款的门槛与现状，阈值与 core 同源，不改任何判定
  U._bargainCard = function (pdo, o, civ, s) {
    var adv = Number(pdo.advantage) || 0;
    var ex = Number(pdo.enemyExhaustion) || 0;
    var stab = (typeof o.stability === 'number') ? o.stability : 55;
    var stab0 = o.stability || 0;
    var since = (civ.warSince && civ.warSince[o.id]) || s.turn;
    var dur = Math.max(0, s.turn - since);
    var cities = (o.cities || []).length;
    var advTxt = (Math.round(adv * 100) / 100).toFixed(2);
    var mk = function (ok) { return ok ? '<span class="bg-ok">✓</span>' : '<span class="bg-no">✗</span>'; };
    var rows = '';

    // 白和：对齐 tryPeace('white')（a.warSince[target]，theirP < myP*0.7 必收）
    var myP = G.civMilitaryPower(s, civ), theirP = G.civMilitaryPower(s, o);
    var w1 = theirP < myP * 0.7;
    var w2 = dur >= 8, w3 = stab < 25, w4 = ex >= 50;
    var wOk = w1 || w2 || w3 || w4;
    var wParts = [];
    if (w1) wParts.push('对方军力 < 我方×0.7 → 必收');
    if (w2) wParts.push('已战满 8 年 → 35%/年');
    if (w3) wParts.push('对方稳定 <25 → 50%');
    if (w4) wParts.push('对方厌战 ≥50 → ' + Math.round(Math.min(0.9, 0.15 + (ex - 50) * 0.01) * 100) + '%/年');
    var wWhy = wOk ? wParts.join('；') : ('未达门槛：对方军力 < 我方×0.7（现 ' + advTxt + ' 倍）／战满 8 年（现 ' + dur + ' 年）／稳定 <25（现 ' + Math.round(stab) + '）／厌战 ≥50（现 ' + Math.round(ex) + '）');
    rows += '<div class="bg-row">' + mk(wOk) + '<span class="bg-k">白和</span><span class="bg-v">' + esc(wWhy) + '</span></div>';

    // 索赔款 / 索割城：直接取 peaceDemandOptions 的结论与说明
    rows += '<div class="bg-row">' + mk(!!pdo.indemnity.ok) + '<span class="bg-k">索赔款</span><span class="bg-v">' + (pdo.indemnity.ok ? '<b>' + esc(pdo.indemnity.amount) + ' 金</b> · ' : '') + esc(pdo.indemnity.note) + '</span></div>';
    rows += '<div class="bg-row">' + mk(!!pdo.cession.ok) + '<span class="bg-k">索割城</span><span class="bg-v">' + (pdo.cession.ok && pdo.cession.cityName ? '<b>' + esc(pdo.cession.cityName) + '</b> · ' : '') + esc(pdo.cession.note) + '</span></div>';

    // 招为附庸：对齐 tryVassalize（adv≥1.8，或 ≤1 城且 adv≥1.3，或 稳定<20 且 adv≥1.3；已称臣不可再招）
    var vOwned = (o.overlord !== null && o.overlord !== undefined);
    var v1 = adv >= 1.8, v2 = cities <= 1 && adv >= 1.3, v3 = stab0 < 20 && adv >= 1.3;
    var vOk = !vOwned && (v1 || v2 || v3);
    var vParts = [];
    if (v1) vParts.push('军力 ≥1.8 倍');
    if (v2) vParts.push('仅余 ' + cities + ' 城且 ≥1.3 倍');
    if (v3) vParts.push('稳定 <20 且 ≥1.3 倍');
    var vWhy = vOwned ? '对方已称臣，不可再招' : (vOk ? vParts.join(' 或 ') : ('未达门槛：军力 ≥1.8 倍（现 ' + advTxt + ' 倍）／仅余 1 城且 ≥1.3 倍（现 ' + cities + ' 城）／稳定 <20 且 ≥1.3 倍（现 ' + Math.round(stab0) + '）'));
    rows += '<div class="bg-row">' + mk(vOk) + '<span class="bg-k">招为附庸</span><span class="bg-v">' + esc(vWhy) + '</span></div>';

    // 以战线为界：对齐 tryFrontierPeace（adv≥1.2 或 厌战≥60 或 稳定<25）
    var f1 = adv >= 1.2, f2 = ex >= 60, f3 = stab < 25;
    var fOk = f1 || f2 || f3;
    var fParts = [];
    if (f1) fParts.push('军力 ≥1.2 倍');
    if (f2) fParts.push('对方厌战 ≥60');
    if (f3) fParts.push('对方稳定 <25');
    var fWhy = fOk ? ('达门槛：' + fParts.join(' 或 ')) : ('未达门槛：军力 ≥1.2 倍（现 ' + advTxt + ' 倍）／厌战 ≥60（现 ' + Math.round(ex) + '）／稳定 <25（现 ' + Math.round(stab) + '）');
    rows += '<div class="bg-row">' + mk(fOk) + '<span class="bg-k">以战线为界</span><span class="bg-v">' + esc(fWhy) + '</span></div>';

    return '<details class="bargain-card"><summary>议价卡 · 对方会不会答应</summary>' +
      '<div class="bg-head">我方军力 / 对方 = <b>' + advTxt + '</b> 倍 · 对方厌战 <b>' + Math.round(ex) + '</b>/100 · 对方稳定 <b>' + Math.round(stab) + '</b> · 已战 <b>' + dur + '</b> 年 · 对方城 <b>' + cities + '</b> 座</div>' +
      rows + '</details>';
  };

  U.diploHTML = function () {
    var s = st(), civ = player();
    var tsum = G.tradeSummary(s, civ), rule = G.economicRule(s), wtr = G.worldTrade(s);
    var h = '<div class="card"><div class="card-title">列国形势</div><div class="small muted">赠礼每次 25 金，可改善关系；关系与力量对比影响宣战与议和。军队开进他国领土前须先宣战。</div></div>';
    var any = false, groups = '';
    s.civs.forEach(function (o) {
      if (o.id === civ.id || !o.alive) return;
      any = true;
      var rel = civ.rel[o.id] || 0; var war = G.isWar(s, civ.id, o.id);
      var ally = G.areAllies ? G.areAllies(s, civ.id, o.id) : false;
      var dActs;
      var dipBargain = '';
      if (war) {
        dActs = '<span class="tag red">交战中</span><button class="btn small" data-action="peace" data-civ="' + o.id + '">议和</button>';
        var pdo = G.peaceDemandOptions ? G.peaceDemandOptions(s, civ.id, o.id) : null;
        if (pdo) {
          dActs += '<button class="btn small ghost" data-action="peace-terms" data-terms="indemnity" data-civ="' + o.id + '"' + (pdo.indemnity.ok ? '' : ' disabled') + ' title="' + esc(pdo.indemnity.note) + '">索赔款' + (pdo.indemnity.ok ? '（' + pdo.indemnity.amount + '金）' : '') + '</button>';
          dActs += '<button class="btn small ghost" data-action="peace-terms" data-terms="cession" data-civ="' + o.id + '"' + (pdo.cession.ok ? '' : ' disabled') + ' title="' + esc(pdo.cession.note) + '">索割城' + (pdo.cession.ok ? '（' + esc(pdo.cession.cityName) + '）' : '') + '</button>';
          dActs += '<button class="btn small ghost" data-action="frontier-peace" data-civ="' + o.id + '">以战线为界</button>';
          dActs += '<button class="btn small ghost" data-action="vassalize" data-civ="' + o.id + '">招为附庸</button>';
          dipBargain = U._bargainCard(pdo, o, civ, s);
        }
      } else {
        dActs = '<span class="tag green">和平</span>';
        if (!ally && !(civ.marriageTies && civ.marriageTies[o.id])) dActs += '<button class="btn small" data-action="marriage" data-civ="' + o.id + '"' + (civ.gold < 20 ? ' disabled' : '') + '>联姻（20金）</button>';
        dActs += '<button class="btn small" data-action="gift" data-civ="' + o.id + '"' + (civ.gold < 25 ? ' disabled' : '') + '>赠礼</button>';
        if (ally) dActs += '<button class="btn small ghost" data-action="break-alliance" data-civ="' + o.id + '">解除同盟</button>';
        else dActs += '<button class="btn small" data-action="form-alliance" data-civ="' + o.id + '"' + (rel < (G.ALLIANCE_REL_MIN || 50) ? ' disabled title="需平均关系 ≥ 50"' : '') + '>结盟</button>';
        dActs += '<button class="btn small danger" data-action="declare-war" data-civ="' + o.id + '"' + (ally ? ' disabled title="须先解除同盟"' : '') + '>宣战</button>';
        dActs += '<button class="btn tiny ghost" data-action="declare-war" data-goal="capital" data-civ="' + o.id + '"' + (ally ? ' disabled' : '') + ' title="夺都：以攻陷其都城为目标（宣战威望 -7、稳定 -2；破都：威望 +10、稳定 +5）">夺都</button>' +
          '<button class="btn tiny ghost" data-action="declare-war" data-goal="tribute" data-civ="' + o.id + '"' + (ally ? ' disabled' : '') + ' title="索贡：以索取赔款为目标（宣战威望 -2、稳定 -1；不割城；索赔成功：威望 +3）">索贡</button>';
      }
      var ruler = G.getRuler(s, o);
      var power = Math.round(G.civMilitaryPower(s, o));
      // 0.7.25 A5 签约意愿分解：把“为什么愿/不愿”写清（与 tradeWillingness 同源：关系、同教、战争、对方国库、预计收益）
      var relO = (((civ.rel && civ.rel[o.id]) || 0) + ((o.rel && o.rel[civ.id]) || 0)) / 2;
      var willO = G.tradeWillingness ? G.tradeWillingness(s, o, civ) : 0;
      var willWhy = '对方签约意愿 ' + willO + '/100：关系 ' + (Math.round(relO * 10) / 10) + '（' + relLabel(relO) + '）' + (civ.religion && o.religion && civ.religion === o.religion ? ' · 同教 +' : '') + ((civ.wars || []).length ? ' · 我方在打仗 −8' : '') + ((o.gold || 0) < 30 ? ' · 对方国库不足 −8' : '') + ' · 对方预计收益已计入；≥45 可签约。';
      var dipRow = '<div class="civ-row"><span class="dot" style="background:' + o.color + '"></span>' +
        '<div><div class="cname">' + esc(o.name) + ' <span class="small muted" style="font-family:inherit;font-weight:400">' + esc(o.dynasty) + '氏 · ' + (ruler ? esc(ruler.name) : '—') + '</span>' + ((civ.marriageTies && civ.marriageTies[o.id]) ? ' <span class="tag gold">姻亲</span>' : '') + (ally ? ' <span class="tag gold">同盟</span>' : '') + ((o.overlord === civ.id || (G.isVassalOf && G.isVassalOf(s, o.id, civ.id))) ? ' <span class="tag gold">附庸</span>' : '') + '</div>' +
        '<div class="cmeta">城 ' + o.cities.length + ' · 军力 ' + power + ' · 关系 <b class="' + (rel >= 10 ? 'green' : (rel <= -30 ? 'red' : '')) + '">' + (Math.round(rel * 10) / 10) + '</b>（' + relLabel(rel) + '）' +
        (function () { var bp = G.blockadedPorts ? G.blockadedPorts(s, o) : []; return bp.length ? ' · <span class="red">被海上封锁 ' + bp.length + ' 港（贸易 -' + Math.round((G.blockadeShare(s, o) || 0) * 100) + '%）</span>' : ''; })() + '</div><div class="small faint">' + esc(willWhy) + '</div>' + dipBargain + '</div>' +
        '<div class="cacts">' + dActs +
        '</div></div>';
      // 0.7.23 按国合并：商贸行折叠进同一个国家分组（details 默认展开，按钮与可点击性不变）
      var tBlock = '';
      var ti = G.tradeInfo(s, civ, o);
      if (ti) {
        var will = G.tradeWillingness(s, o, civ);
        var tPlain = ti.atWar ? '交战·商路断' : (ti.embargo ? '禁运·商路断' :
          (ti.signed ? (ti.active ? '已通商' : '协定暂停') : '未签约'));
        var tStatus = ti.atWar ? '<span class="tag red">交战·商路断</span>' : (ti.embargo ? '<span class="tag red">禁运·商路断</span>' :
          (ti.signed ? (ti.active ? '<span class="tag green">已通商</span>' : '<span class="tag gold">协定暂停</span>') : '<span class="tag">未签约</span>'));
        var tMeta = '<div class="cmeta">' + (ti.active ? '贸易额 ' + fmt(ti.volume) + ' · 出口 ' + fmt(ti.exportsA) + ' / 进口 ' + fmt(ti.exportsB) + ' · 顺差 ' + fmt(ti.balanceA) + ' · 年贸易金 ' + fmt(ti.goldA) :
          (ti.signed ? '商路当前中断（战争/禁运）' : '潜在贸易额 ' + fmt(ti.potential) + ' · 对方签约意愿 ' + will + '/100')) + ' · 我征关税 ' + ti.tariffA + '% / 对方 ' + ti.tariffB + '%';
        if (ti.dumpA) tMeta += ' <span class="tag red">我方倾销</span>';
        if (ti.monoA) tMeta += ' <span class="tag red">我方垄断</span>';
        if (ti.dumpB) tMeta += ' <span class="tag gold">对方倾销</span>';
        if (ti.monoB) tMeta += ' <span class="tag gold">对方垄断</span>';
        tMeta += '</div>';
        var tButtons = '';
        if (ti.signed) tButtons += '<button class="btn small" data-action="trade-cancel" data-civ="' + o.id + '">毁约</button>';
        else tButtons += '<button class="btn small" data-action="trade-sign" data-civ="' + o.id + '"' + ((ti.atWar || ti.embargo) ? ' disabled' : '') + '>通商（意愿 ' + will + '）</button>';
        tButtons += '<button class="btn small ghost" data-action="trade-tariff" data-civ="' + o.id + '" data-delta="-10">关税-</button>' +
          '<button class="btn small ghost" data-action="trade-tariff" data-civ="' + o.id + '" data-delta="10">关税+</button>';
        var myEmb = !!(civ.tradeEmbargo && civ.tradeEmbargo[o.id]);
        tButtons += '<button class="btn small ' + (myEmb ? '' : 'ghost') + '" data-action="trade-embargo" data-civ="' + o.id + '" data-on="' + (myEmb ? '0' : '1') + '">' + (myEmb ? '解禁' : '禁运') + '</button>';
        if (ti.active) tButtons += '<button class="btn small ghost" data-action="trade-dump" data-civ="' + o.id + '">倾销</button>' +
          '<button class="btn small ghost" data-action="trade-monopoly" data-civ="' + o.id + '">垄断</button>';
        tBlock = '<details class="civ-trade" open><summary>商贸 · ' + esc(tPlain) + '</summary>' +
          '<div class="trade-row"><span class="dot" style="background:' + o.color + '"></span><div><div class="cname">' + esc(o.name) + ' ' + tStatus + '</div>' + tMeta + '</div><div class="cacts">' + tButtons + '</div></div></details>';
      }
      groups += '<div class="civ-group" id="dip-civ-' + o.id + '">' + dipRow + tBlock + '</div>';
    });
    if (!any) h += '<div class="empty">四海之内，更无他国。</div>';
    if (civ.wars.length) {
      h += '<div class="sub-title">当前战事</div>';
      civ.wars.forEach(function (wid) {
        var w = G.getCiv(s, wid); if (!w) return;
        var since = (civ.warSince && civ.warSince[wid]) || s.turn;
        var wg = civ.warGoals && civ.warGoals[wid];
        var gtxt = wg ? ((G.WAR_GOALS[wg.goal] || G.WAR_GOALS.conquest).name + (wg.achieved ? '（已达成）' : '')) : '拓土';
        h += '<div class="small" style="padding:2px 0">对 <b>' + esc(w.name) + '</b> 用兵 · 已战 ' + Math.max(0, s.turn - since) + ' 年 · 我方厌战 <b class="' + ((civ.warExhaustion || 0) >= 60 ? 'red' : '') + '">' + Math.round(civ.warExhaustion || 0) + '</b>/100 · 敌方厌战 ' + Math.round(w.warExhaustion || 0) + '/100 · 目标：' + gtxt + ' · 其城 ' + w.cities.length + ' 座 · 其军力 ' + Math.round(G.civMilitaryPower(s, w)) + '</div>';
      });
    }
    var trade = '<div class="card" style="margin-top:10px"><div class="card-title">商贸面板</div>' +
      '<div class="small muted">商路按人口、城市、关系、港口与首都距离折算；战争/禁运立即断掉相关商路。倾销和垄断可抢份额，但会恶化关系。</div>' +
      '<div class="small" style="margin-top:4px">世界出口额 <b>' + fmt(tsum.worldExports) + '</b> · 我国出口 ' + fmt(tsum.exports) + ' / 进口 ' + fmt(tsum.imports) + ' · 顺差 <b>' + fmt(tsum.balance) + '</b> · 年贸易金 ' + fmt(tsum.gold) + ' · 份额 <b>' + fmt(tsum.share) + '%</b>（活跃商路 ' + tsum.activeRoutes + ' 条）</div>' +
      '<div class="small muted">列国出口份额：' + (function () { var arr = []; s.civs.forEach(function (c) { if (c.alive) arr.push(esc(c.name) + ' ' + fmt(wtr.rows[c.id].share) + '%'); }); return arr.join(' · '); })() + '</div>' +
      '<div class="small" style="margin-top:4px">经济胜利：份额 ≥ <b>' + rule.sharePct + '%</b>、顺差 > <b>' + rule.minSurplus + '</b>、活跃商路 ≥ <b>' + ((C.ECONOMIC_VICTORY && C.ECONOMIC_VICTORY.minRoutes) || 0) + '</b> 条、保持 <b>' + rule.holdYears + '</b> 年、须第 <b>' + ((C.ECONOMIC_VICTORY && C.ECONOMIC_VICTORY.minYear) || 0) + '</b> 年起结算；当前已保持 <b>' + (civ.tradeVictoryHold || 0) + '</b> 年。 ' +
        '<button class="btn small ghost" data-action="trade-rule" data-kind="share">改份额</button>' +
        '<button class="btn small ghost" data-action="trade-rule" data-kind="hold">改年限</button>' +
        '<button class="btn small ghost" data-action="trade-rule" data-kind="balance">改顺差</button>' +
      '</div>';
    h += trade;
    h += groups;
    return h;
  };

  // ---------- 纪事 ----------
  U.annalsHTML = function () {
    var s = st(), civ = player();
    var h = '';
    var ruler = G.getRuler(s, civ);
    var cap = G.getCity(s, civ.capitalCityId);
    var hist = civ.rulerHistory || [];
    var cur = (LC.Chronicle && LC.Chronicle.currentReview) ? LC.Chronicle.currentReview(s, civ) : '';
    h += '<div class="card"><div class="card-title">' + esc(civ.name) + '国史</div>' +
      '<div class="small muted">' + esc(civ.dynasty) + '氏 · 都 ' + esc(cap ? cap.name : '—') + ' · 今上 ' + (ruler ? esc(ruler.name) : '—') + '（' + (ruler ? ruler.age : '—') + '岁） · 纪元第 ' + s.year + ' 年</div>' +
      '<div class="result-text small" style="margin-top:6px;white-space:pre-wrap">' + esc(cur) + '</div></div>';
    var vp = G.victoryProgress ? G.victoryProgress(s) : [];
    if (vp.length) {
      h += '<div class="card"><div class="card-title">胜利进度 · 五条路还差什么</div>';
      vp.forEach(function (v) {
        h += '<div style="padding:4px 0;border-bottom:1px dashed rgba(255,255,255,.06)"><div class="flex between"><b class="small">' + esc(v.name) + '</b>' + (v.done ? '<span class="tag gold">已达成' + (v.year ? '（第 ' + v.year + ' 年）' : '') + '</span>' : (v.ready ? '<span class="tag green">条件已满足</span>' : '<span class="tag">进行中</span>')) + '</div>';
        if (!v.done) {
          h += '<div class="small muted">' + v.items.map(function (it) { return esc(it.label) + ' <b class="' + (it.ok ? 'green' : '') + '">' + it.cur + (it.unit || '') + '</b>/' + it.need + (it.unit || '') + (it.ok ? ' ✓' : ''); }).join(' · ') + '</div>';
          if (v.hint) h += '<div class="small faint">' + esc(v.hint) + '</div>';
        }
      });
      h += '<div class="small faint" style="margin-top:4px">只读状态，阈值与结算同源；不改判定。</div></div>';
    }
    h += '<div class="card"><div class="card-title">历代国君</div>';
    if (!hist.length) h += '<div class="empty">国史未修。</div>';
    for (var i = hist.length - 1; i >= 0; i--) {
      var r = hist[i];
      h += '<div style="padding:4px 0;border-bottom:1px dashed rgba(255,255,255,.06)"><div class="flex between"><span><b>' + esc(r.name) + '</b>' + (r.endYear === null ? ' <span class="tag gold">在位</span>' : '') + '</span><span class="small muted">' + r.startYear + ' 年 — ' + (r.endYear === null ? '今' : r.endYear + ' 年') + '</span></div>' +
        (r.eulogy ? '<div class="small muted">' + esc(r.eulogy) + '</div>' : '') + '</div>';
    }
    h += '</div>';
    var epi = (s.epitaphs || []).slice().reverse();
    h += '<div class="card"><div class="card-title">亡国者列传</div>';
    if (!epi.length) h += '<div class="empty">列国尚在，列传未成。</div>';
    epi.forEach(function (e) { h += '<div style="padding:4px 0;border-bottom:1px dashed rgba(255,255,255,.06)"><div class="small"><b>' + esc(e.name) + '</b> <span class="faint">· 第 ' + e.turn + ' 年</span></div><div class="small muted">' + esc(e.text) + '</div></div>'; });
    h += '</div>';
    h += '<div class="sub-title">本朝编年（新→旧）</div>';
    var own = s.log.filter(function (l) { return l.c === civ.id || l.k === 'system'; }).slice(-70).reverse();
    if (!own.length) h += '<div class="empty">尚无纪事。</div>';
    own.forEach(function (l) { h += '<div class="log-entry k-' + l.k + '"><span class="lt">' + l.t + '</span><span class="lx">' + esc(l.x) + '</span></div>'; });
    // 0.7.23：纪事并入国史（列国功业榜 + 编年纪事）
    h += '<div class="hr"></div>' + U.logHTML();
    return h;
  };

  U.logHTML = function () {
    var s = st(), civ = player();
    var h = '';
    var ev = G.evaluate(s);
    h += '<div class="card"><div class="flex between"><div class="card-title" style="margin-bottom:0">列国功业榜</div>' +
      (s.finished ? '' : '<button class="btn small gold" data-action="finalize">结束推演 · 评定功业</button>') + '</div>';
    ev.rows.forEach(function (r, i) {
      h += '<div class="rank-row ' + (r.alive ? '' : 'dead ') + 'me' + (r.civId === s.playerCiv ? ' me' : '') + '">' +
        '<span class="rk">' + (i + 1) + '</span>' +
        '<span class="rn"><span class="dot" style="background:' + r.color + ';margin-right:4px"></span>' + esc(r.name) + (r.alive ? '' : '（已亡）') + '</span>' +
        '<span class="muted">城 ' + r.cities + ' · 民 ' + r.pop + ' · 技 ' + r.techs + ' · 策 ' + r.focuses + ' · 威 ' + r.prestige + '</span>' +
        '<span class="gold" style="font-weight:700">' + r.score + '</span></div>';
    });
    h += '<div class="small faint" style="margin-top:4px">' + esc(C.SCORE_FORMULA_TEXT) + '</div></div>';
    h += '<div class="sub-title">编年纪事（新→旧）</div>';
    var logs = s.log.slice(-260).reverse();
    logs.forEach(function (l) {
      var dot = (l.c !== null && l.c !== undefined) ? '<span class="dot" style="background:' + civColorOf(l.c) + ';margin-top:5px;flex:0 0 auto"></span>' : '';
      h += '<div class="log-entry k-' + l.k + '"><span class="lt">' + l.t + '</span>' + dot + '<span class="lx">' + esc(l.x) + '</span></div>';
    });
    return h;
  };

  // ---------- 操作 ----------
  U.after = function (res, opts) {
    opts = opts || {};
    if (res && res.msg) U.toast(res.msg, (res.ok === false) ? 'bad' : (opts.good ? 'good' : 'info'));
    else if (res && res.ok === false) U.toast('操作失败', 'bad');
    if (res && res.ok !== false) LC.Main.autosave();
    if (LC.state && LC.Game.checkTutorial) LC.Game.checkTutorial(LC.state);
    U.validateSelection(); U.refreshReach(); U.render();
  };

  // 0.9.x 资源账 2.0：供需条（只用现有数值 civIncome / strategicSummary，不新增接口、不改规则）
  // o: { kind, seal, name, stockTxt, supply, demand, net, shortage, deficit, unit, note }
  U._ledgerBarRow = function (o) {
    o = o || {};
    var sup = Math.max(0, Number(o.supply) || 0), use = Math.max(0, Number(o.demand) || 0);
    var max = Math.max(sup, use, 0.0001);
    var supPct = Math.max(0, Math.min(100, sup / max * 100));
    var usePct = Math.max(0, Math.min(100, use / max * 100));
    var net = (o.net === undefined || o.net === null || isNaN(Number(o.net))) ? (sup - use) : Number(o.net);
    var short = !!o.shortage, deficit = !short && (!!o.deficit || net < 0);
    return '<div class="lg-row lg-k-' + esc(o.kind || 'res') + (short ? ' is-short' : '') + (net < 0 ? ' is-neg' : ' is-pos') + '">' +
      '<div class="lg-head"><span class="lg-seal">' + esc(o.seal || '') + '</span><span class="lg-name">' + esc(o.name || '') + '</span>' +
        '<span class="lg-stock">' + esc(o.stockTxt || '') + '</span>' +
        '<span class="lg-net ' + (net >= 0 ? 'pos' : 'neg') + '">净 ' + (net >= 0 ? '+' : '') + esc(fmt(net)) + esc(o.unit || '') + '</span></div>' +
      '<div class="lg-bars">' +
        '<div class="lg-barline"><span class="lg-barlab">产</span><span class="lg-track"><i class="lg-fill sup" style="width:' + supPct.toFixed(1) + '%"></i></span><span class="lg-barval">+' + esc(fmt(sup)) + '</span></div>' +
        '<div class="lg-barline"><span class="lg-barlab">耗</span><span class="lg-track"><i class="lg-fill use" style="width:' + usePct.toFixed(1) + '%"></i></span><span class="lg-barval">−' + esc(fmt(use)) + '</span></div>' +
      '</div>' +
      (short ? '<div class="lg-short">⚠ 缺口：库存见底，产量不足以支付消耗</div>' : '') +
      (deficit ? '<div class="lg-deficit">产不抵耗：每回合净耗库存</div>' : '') +
      (o.note ? '<div class="lg-note">' + esc(o.note) + '</div>' : '') +
      '</div>';
  };

  // 0.6A：资源账弹窗（产/耗/净、价格、军粮比例、卖库存与预售产出）；0.9.x 增供需条
  U.showResourceLedger = function () {
    var s = st(), civ = player(); if (!s || !civ) return;
    var sum = G.strategicSummary(s, civ);
    // —— 供需条：金（civIncome） + 战略物资（strategicSummary 原值），取不到就降级跳过金条 ——
    var bars = '';
    try {
      var inc = G.civIncome ? G.civIncome(s, civ) : null;
      if (inc) {
        bars += U._ledgerBarRow({
          kind: 'gold', seal: '金', name: '国库',
          stockTxt: '库存 ' + fmt(civ.gold) + ' 金',
          supply: inc.goldGross, demand: inc.upkeep, net: inc.gold,
          shortage: false, deficit: (inc.gold < 0),
          note: '岁入 ' + fmt(inc.goldGross) + '（含贸易 ' + fmt(inc.tradeIncome || 0) + '） · 军饷与维护 ' + fmt(inc.upkeep)
        });
      }
    } catch (eLg0) { /* 金收取不到时降级：只显示战略物资供需与原有表格 */ }
    sum.order.forEach(function (rid) {
      var r = sum.rows[rid]; if (!r) return;
      bars += U._ledgerBarRow({
        kind: (C.RESOURCES[rid] && C.RESOURCES[rid].kind) || 'res',
        seal: r.seal, name: r.name,
        stockTxt: '库存 ' + fmt(r.stock) + ' / ' + r.cap,
        supply: r.prod, demand: r.use, net: r.net,
        shortage: !!r.shortage, deficit: r.net < 0
      });
    });
    var rows = '';
    sum.order.forEach(function (rid) {
      var r = sum.rows[rid], def = C.RESOURCES[rid];
      rows += '<tr>' +
        '<td><b>' + esc(r.seal) + '</b> ' + esc(r.name) + '<div class="small muted">' + esc(def ? def.desc : '') + '</div></td>' +
        '<td>' + fmt(r.stock) + ' / ' + r.cap + '</td>' +
        '<td>' + fmt(r.prod) + '</td><td>' + fmt(r.use) + '</td>' +
        '<td class="' + (r.net >= 0 ? 'green' : 'red') + '">' + (r.net >= 0 ? '+' : '') + fmt(r.net) + '</td>' +
        '<td>' + fmt(r.price) + ' 金</td>' +
        '<td class="' + (r.shortage ? 'red' : '') + '">' + (r.shortage ? '有缺口' : '—') + '</td>' +
        '<td><button class="btn small" data-action="res-sell" data-res="' + rid + '" data-qty="10"' + (r.stock < 10 ? ' disabled' : '') + '>卖10库存</button> ' +
        '<button class="btn small" data-action="res-sell-output" data-res="' + rid + '" data-qty="5">预售5产出</button></td>' +
      '</tr>';
    });
    var ratioOpts = '', stepPct = Math.round((C.GRAIN_RATIO_STEP || 0.1) * 100), maxPct = Math.round((C.GRAIN_RATIO_MAX || 0.8) * 100);
    for (var pct = 0; pct <= maxPct; pct += stepPct) {
      ratioOpts += '<option value="' + (pct / 100) + '"' + (Math.abs((sum.ratio || 0) * 100 - pct) < 1 ? ' selected' : '') + '>' + pct + '%</option>';
    }
    var body =
      (bars ? '<div class="lg-wrap"><div class="lg-top"><div class="lg-title">供需条 · 每回合</div><div class="small muted">产＝每回合入账，耗＝军饷 / 维护 / 军粮折耗；净值为正绿条、为负红条，缺口亮红。</div></div><div class="lg-list">' + bars + '</div></div>' : '') +
      '<div class="small muted" style="margin-bottom:6px">库存/上限 · 年产 · 年耗 · 净额 · 参考售价（库存见底时涨价、盈余时压价，战时压价）。铁/马用于重甲与骑兵的征募、维护；盐为经济资源（更值钱），每城每年配给 1；粮按比例转军粮，余粮可贸易。</div>' +
      '<table class="tbl small"><thead><tr><th>物资</th><th>库存/上限</th><th>年产</th><th>年耗</th><th>净</th><th>售价</th><th>缺口</th><th>交易</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="flex" style="gap:8px;align-items:center;margin-top:10px;flex-wrap:wrap">' +
        '<label class="small">每年粮产转军粮比例</label><select data-change="grain-ratio">' + ratioOpts + '</select>' +
        '<span class="small muted">军粮来自每年粮产结余的一部分；比例越高，军粮库存越多，留给人口增长的口粮越少。</span>' +
      '</div>' +
      '<div class="small muted" style="margin-top:8px">全年驻军 ' + sum.divisions + ' 队；盐每年每城 1；粮每队 0.4；重甲每年铁 1/队、骑兵每年马 1/队；重甲征募铁 3/队、骑兵征募马 2/队。</div>';
    U.showModal({ title: '资源账', sub: '供需 · 战略资源', body: body, closable: true });
  };

  U.setArmyLeader = function (armyId, charId) {
    var s = st(), civ = player(), army = G.getArmy(s, armyId); if (!army) return;
    var old = army.leaderId;
    if (old && old !== charId) G.assignChar(s, civ, old, { type: 'none' });
    if (charId) {
      var res = G.assignChar(s, civ, charId, { type: 'army', id: armyId });
      if (res && res.ok === false) U.toast(res.msg, 'bad');
    }
    LC.Main.autosave(); U.render();
  };

  U.handleChange = function (kind, el) {
    var s = st(), civ = player(); if (!s || !civ) return;
    if (kind === 'assign-char') {
      var chId = el.dataset.char, val = el.value;
      var assignment = { type: 'none' };
      if (val.indexOf('office:') === 0) assignment = { type: 'office', id: val.slice(7) };
      else if (val.indexOf('army:') === 0) assignment = { type: 'army', id: val.slice(5) };
      else if (val.indexOf('post:') === 0) assignment = { type: 'post', id: val.slice(5) };
      else if (val.indexOf('task:') === 0) assignment = { type: 'task', id: val.slice(5) };
      var res = G.assignChar(s, civ, chId, assignment);
      if (res.ok === false) U.toast(res.msg, 'bad');
      LC.Main.autosave(); U.render();
    } else if (kind === 'army-leader') {
      U.setArmyLeader(el.dataset.army, el.value || null);
    } else if (kind === 'assign-governor') {
      var city = G.getCity(s, el.dataset.city);
      if (!city || city.owner !== civ.id) return;
      var charId = el.value || null;
      var fail = null;
      if (city.governorId && city.governorId !== charId) {
        var oldGov = G.getChar(s, city.governorId);
        if (oldGov) { var r0 = G.assignChar(s, civ, oldGov.id, { type: 'none' }); if (r0 && r0.ok === false) fail = r0.msg; }
      }
      if (charId) {
        var r1 = G.assignChar(s, civ, charId, { type: 'post', id: city.id });
        if (r1 && r1.ok === false) fail = r1.msg;
      }
      if (fail) U.toast(fail, 'bad');
      LC.Main.autosave(); U.render();
    } else if (kind === 'grain-ratio') {
      var gr = G.setGrainRatio(s, civ.id, el.value);
      if (gr.ok === false) U.toast(gr.msg, 'bad'); else { U.toast(gr.msg); LC.Main.autosave(); U.render(); U.showResourceLedger(); }
    } else if (kind === 'prov-view') {
      U.provView = el.value; U.render();
    } else if (kind === 'prov-governor') {
      var rg = G.setProvinceGovernor(s, civ.id, el.dataset.prov, el.value || null);
      if (rg && rg.msg) U.toast(rg.msg, rg.ok === false ? 'bad' : 'good');
      LC.Main.autosave(); U.render();
    } else if (kind === 'prov-tax') {
      var rt = G.setProvinceTax(s, civ.id, el.dataset.prov, el.value);
      if (rt && rt.msg) U.toast(rt.msg, rt.ok === false ? 'bad' : 'good');
      LC.Main.autosave(); U.render();
    } else if (kind === 'prov-grain') {
      var rg2 = G.setProvinceGrain(s, civ.id, el.dataset.prov, el.value === '' ? null : el.value);
      if (rg2 && rg2.msg) U.toast(rg2.msg, rg2.ok === false ? 'bad' : 'good');
      LC.Main.autosave(); U.render();
    } else if (kind === 'prov-recruit') {
      if (!el.value) return;
      var rr2 = G.queueProvinceDivision(s, civ.id, el.dataset.prov, el.value);
      if (rr2 && rr2.msg) U.toast(rr2.msg, rr2.ok === false ? 'bad' : 'good');
      LC.Main.autosave(); U.render();
    } else if (kind === 'prov-merge') {
      if (!el.value) return;
      var rm = G.mergeProvinces(s, civ.id, el.dataset.prov, el.value);
      if (rm && rm.msg) U.toast(rm.msg, rm.ok === false ? 'bad' : 'good');
      if (rm && rm.ok) U.provView = el.value;
      LC.Main.autosave(); U.render();
    }
  };

  U.splitArmy = function (armyId) {
    var s = st(), civ = player(), army = G.getArmy(s, armyId);
    if (!army || army.owner !== civ.id || army.settler || army.divisions.length < 2) return;
    var half = Math.ceil(army.divisions.length / 2);
    var moved = army.divisions.splice(half);
    var na = G._internal.newArmy(s, civ.id, army.tile);
    na.divisions = moved;
    na.mp = G.maxArmyMP(s, na);
    U.after({ ok: true, msg: '已拆分出 ' + moved.length + ' 队新军' });
  };

  // 0.8 B 战线和约：选 2~4 支有兵野战军团 → 预览战线/可割城/对方是否接受 → 签约
  U.showFrontierPeace = function (targetId) {
    var s = st(), civ = player(); if (!s || !civ) return;
    var target = G.getCiv(s, targetId); if (!target) return;
    U._fp = { civ: civ.id, target: targetId, ids: [] };
    var armies = s.armies.filter(function (a) { return a.owner === civ.id && !a.settler && !a.engineer && !a.fleet && a.divisions.length > 0; });
    var rows = '';
    armies.forEach(function (a) {
      var t = s.tiles[a.tile];
      rows += '<label style="display:block;padding:2px 0"><input type="checkbox" class="fp-army" value="' + esc(a.id) + '"> ' + esc(G.armyName(s, a)) + '（' + a.divisions.length + '师）@' + t.q + ',' + t.r + '</label>';
    });
    if (!rows) rows = '<div class="small muted">暂无有兵野战军团。</div>';
    var body = '<div class="small muted" style="margin-bottom:6px">选 2~4 支相邻（格距≤2）的军团连成战线；和约以战线为界，割取线我方一侧、距线 ≤5 格的敌城（最多 3 座，按人口从少到多，都城亦可划）。</div>' +
      '<div class="fp-list">' + rows + '</div>' +
      '<label class="small fp-ind"><input type="checkbox" id="fpIndemnity"> 同时索赔款（按对方国库 25%+10，封顶 300）</label>' +
      '<div id="fpPreview" class="small" style="margin-top:8px"></div>';
    U.showModal({
      title: '以战线为界 · ' + esc(target.name), sub: '战线和约', body: body, closable: true,
      actions: '<button class="btn ghost" data-action="modal-close">取消</button><button class="btn" data-action="frontier-preview" data-civ="' + targetId + '">预览</button>'
    });
  };
  U.frontierPreview = function (ids) {
    var s = st(), civ = player(), fp = U._fp; if (!s || !civ || !fp) return;
    var targetId = Number(fp.target), target = G.getCiv(s, targetId);
    var box = $('fpPreview'); if (!box) return;
    fp.ids = ids || [];
    var bl = G.frontierBuildLine(s, civ.id, fp.ids);
    if (!bl.ok) { box.innerHTML = '<div class="red">' + esc(bl.msg || '战线不成') + '</div>'; return; }
    var sideRes = G.frontierOurSide(s, civ.id, bl.lineSet);
    var cands = G.frontierCessionCandidates(s, civ.id, targetId, bl.lineSet, sideRes.side);
    var h = '<div>战线格数：<b>' + bl.lineTiles.length + '</b>（含军团格与两端延伸）</div>';
    h += '<div>将划入的城：' + (cands.length ? '<b>' + cands.map(function (c) { return esc(c.name); }).join('、') + '</b>' : '<span class="muted">无（线我方一侧、距线 5 格内没有可割的敌城）</span>') + '</div>';
    if (!cands.length) { box.innerHTML = h; return; }
    var myP = G.civMilitaryPower(s, civ), theirP = G.civMilitaryPower(s, target);
    var adv = myP / Math.max(1, theirP);
    var ex = target.warExhaustion || 0, stab = (target.stability === undefined) ? 55 : target.stability;
    var accept = (adv >= 1.2 || ex >= 60 || stab < 25);
    h += '<div>对方会接受吗：' + (accept ? '<b class="green">会接受</b>' : '<b class="red">不会接受</b>') + '（我军军力 / 对方军力 = ' + (Math.round(adv * 100) / 100) + ' 倍；须 ≥1.2 倍，或对方厌战 ≥60，或对方稳定 <25；对方厌战 ' + Math.round(ex) + '、稳定 ' + Math.round(stab) + '）</div>';
    h += '<div style="margin-top:8px"><button class="btn gold small" data-action="frontier-confirm" data-civ="' + targetId + '">以战线为界 签和约</button></div>';
    box.innerHTML = h;
  };

  U.handleAction = function (act, el) {
    var s = st(); var civ = s ? player() : null;
    switch (act) {
      case 'top-more': U.topMore = !U.topMore; U.render(); break;
      case 'goto-tab': U.openTab(el.dataset.tab); break;
      case 'side-seg': if (U.scrollToSeg) U.scrollToSeg(el.dataset.seg); break;
      case 'pages-menu': U.pagesOpen = !U.pagesOpen; U.renderTop(); break;
      case 'open-tab': U.openTab(el.dataset.tab); break;
      case 'map-mode': U.setMapMode(el.dataset.mode, { toast: true }); break;
      case 'mapmodes-toggle': U._mapModesCollapsed = !U._mapModesCollapsed;
        try { localStorage.setItem('mock_mapmodes_collapsed', U._mapModesCollapsed ? '1' : '0'); } catch (eMt) { /* 忽略 */ }
        U.renderMapModes(); break;
      case 'toggle-side': U.sideCollapsed = !U.sideCollapsed; U.applySideState();
        if (LC.Render) LC.Render.resize();
        setTimeout(function () { if (LC.Render) LC.Render.resize(); }, 0);
        break;
      case 'toggle-follow': U.followMove = !U.followMove;
        try { localStorage.setItem('wgsh_follow_move', U.followMove ? '1' : '0'); } catch (eFw) { /* 忽略 */ }
        U.applyFollowBtn();
        U.toast(U.followMove ? '3D 镜头跟随行军：开' : '3D 镜头跟随行军：关');
        break;
      case 'city-sub': U.citySub(el.dataset.sub); break;
      case 'gov-pick': {
        var gsel = document.querySelector('select.gov-native[data-city="' + el.dataset.city + '"]');
        if (gsel) { gsel.value = el.dataset.id || ''; gsel.dispatchEvent(new Event('change', { bubbles: true })); }
        break;
      }
      case 'toggle-3d': if (LC.Map3D) {
        if (!LC.Map3D.active && !LC.Map3D._keepCam) {
          // 0.7.23：按钮进 3D 时，若 2D 视野中心不在己方/已探明区域，就退到自己都城（进场先看自家山河）
          try {
            var Rv3 = LC.Render, stv3 = LC.state, ft3 = -1;
            if (Rv3 && Rv3.tileFromPixel) ft3 = Rv3.tileFromPixel(Rv3.W / 2, Rv3.H / 2);
            if (ft3 >= 0 && stv3) {
              var tv3 = stv3.tiles[ft3], pv3 = stv3.civs[stv3.playerCiv];
              var seen3 = !!(pv3 && pv3.seen && pv3.seen[ft3]);
              if (!(tv3 && tv3.owner === stv3.playerCiv) && !seen3) ft3 = -1;
            }
            if ((ft3 === undefined || ft3 === null || ft3 < 0) && stv3) {
              var pv3b = stv3.civs[stv3.playerCiv], cv3 = pv3b && pv3b.capitalCityId !== undefined ? LC.Game.getCity(stv3, pv3b.capitalCityId) : null;
              if (cv3) ft3 = cv3.tile;
            }
            if (ft3 !== undefined && ft3 !== null && ft3 >= 0) {
              LC.Map3D._focusTile = ft3; LC.Map3D._focusZoom = (Rv3 && Rv3.zoom) || 2.6;
            }
          } catch (e) { }
        }
        LC.Map3D.toggle(); var b3d = document.querySelector('[data-action="toggle-3d"]'); if (b3d) b3d.textContent = LC.Map3D.active ? '2D' : '3D';
      } break;
      case 'toggle-garrison': if (LC.Map3D && LC.Map3D.toggleGarrisonCards) LC.Map3D.toggleGarrisonCards(); break;
      case 'res-toggle': U.resOpen = !U.resOpen; U.render(); break;
      case 'res-ledger': U.showResourceLedger(); break;
      case 'res-sell': U.after(G.sellStrategic(s, civ.id, el.dataset.res, Number(el.dataset.qty)), { good: true }); U.showResourceLedger(); break;
      case 'res-sell-output': U.after(G.sellStrategicOutput(s, civ.id, el.dataset.res, Number(el.dataset.qty)), { good: true }); U.showResourceLedger(); break;
      case 'tab': U.openTab(el.dataset.tab); break;
      case 'toggle-sfx': {
        var ia = LC.Indie && LC.Indie.audio;
        if (ia) { var on0 = ia.settings.sfx > 0; ia.settings.sfx = on0 ? 0 : 70; ia.applyGains(); ia.save(); U.toast('音效：' + (on0 ? '关' : '开')); U.render(); }
        break;
      }
      case 'advice-open': if (U.showYearAdvice) U.showYearAdvice(); break;
      case 'advice-jump': {
        var advIdx = Number(el.dataset.idx || 0);
        var advList0 = U.yearAdvice ? U.yearAdvice() : [];
        var advChk = advList0[advIdx];
        if (U.closeOverlay) U.closeOverlay();
        if (advChk) U.jumpToCheck(advChk);
        break;
      }
      case 'end-turn': {
        var etcks = U.endTurnChecks ? U.endTurnChecks() : [];
        if (etcks.length) U.showEndTurnConfirm(etcks); else U.endTurn();
        break;
      }
      case 'end-turn-confirm': U.closeOverlay(); U.endTurn(); break;
      case 'end-turn-fix': {
        var cks = U.endTurnChecks ? U.endTurnChecks() : [];
        U.closeOverlay();
        if (cks.length) U.jumpToCheck(cks[0]); else U.render();
        break;
      }
      case 'zoom-in': if (LC.Render) { if (LC.Render.zoomBySmooth) LC.Render.zoomBySmooth(1.18); else LC.Render.zoomBy(1.18); } break;
      case 'zoom-out': if (LC.Render) { if (LC.Render.zoomBySmooth) LC.Render.zoomBySmooth(1 / 1.18); else LC.Render.zoomBy(1 / 1.18); } break;
      case 'zoom-reset': if (LC.Render) { if (LC.Render.resetViewSmooth) LC.Render.resetViewSmooth(); else LC.Render.resetView(); } break;
      case 'toggle-res': if (LC.Render) { LC.Render.showRes = (LC.Render.showRes === false); U.toast(LC.Render.showRes ? '资源与地貌标记：显示' : '资源与地貌标记：隐藏'); if (LC.Render.schedule) LC.Render.schedule(); } break;
      case 'attack-confirm': if (U.onAttackConfirm) U.onAttackConfirm(el.dataset.tactic); break;
      case 'attack-form': U.pendingFormation = el.dataset.form || ''; if (U.showAttackPreview) U.showAttackPreview(); break;
      case 'battle-order': if (U.onBattleOrder) U.onBattleOrder(el.dataset.tactic); break;
      case 'war-levy': { var lv0 = G.emergencyLevy(s, civ); U.after(lv0, { good: true }); U.closeOverlay(); U.render(); if (U.checkStates) U.checkStates(); break; }
      case 'war-diplo': U.closeOverlay(); U.tab = 'diplo'; U.sideCollapsed = false; U.render(); if (U.checkStates) U.checkStates(); break;
      case 'peace-accept': { var pr0 = G.answerPeaceOffer(s, Number(el.dataset.civ), true); U.after(pr0, { good: true }); U.closeOverlay(); U.render(); if (U.checkStates) U.checkStates(); break; }
      case 'peace-reject': { G.answerPeaceOffer(s, Number(el.dataset.civ), false); U.closeOverlay(); U.render(); if (U.checkStates) U.checkStates(); break; }
      case 'tribute-accept': { var tr0 = G.answerTribute(s, Number(el.dataset.civ), true); U.after(tr0, { good: true }); U.closeOverlay(); U.render(); if (U.checkStates) U.checkStates(); break; }
      case 'tribute-reject': { G.answerTribute(s, Number(el.dataset.civ), false); U.closeOverlay(); U.render(); if (U.checkStates) U.checkStates(); break; }
      case 'auto-assign': { if (LC.AI && LC.AI.courtFor) { LC.AI.courtFor(s, civ); U.toast('已一键委任朝臣（官职/主将/市长/任务）'); U.render(); } break; }
      case 'def-tactic': {
        if (!U.selArmy) break;
        var dtr = G.setDefenseOrders(s, civ.id, U.selArmy, el.dataset.tactic, undefined);
        U.after(dtr, { good: true }); break;
      }
      case 'army-doctrine': { if (U.selArmy) { var dres = G.setDoctrine(s, civ.id, U.selArmy, el.dataset.doc || 'none'); U.after(dres, { good: true }); } break; }
      case 'def-form': {
        if (!U.selArmy) break;
        var dfr = G.setDefenseOrders(s, civ.id, U.selArmy, undefined, el.dataset.form || '');
        U.after(dfr, { good: true }); break;
      }
      case 'attack-cancel': U.pendingAttack = null; U.closeOverlay(); break;
      case 'ceremony-close': U.ceremonyShowing = false; if (s) s.ceremony = null; U.closeOverlay(); U.render(); if (U.checkStates) U.checkStates(); break;
      case 'save': LC.Main.saveManual(); U._guideSaved = true; U.guideTick(); break;
      case 'era-pick': {
        if (!U.eraPick) U.eraPick = {};
        if (el.dataset.kind === 'trait') U.eraPick.trait = el.dataset.id; else U.eraPick.spirit = el.dataset.id;
        if (LC.state && LC.state.pendingEraChoice) U.showEraChoice();
        break;
      }
      case 'era-confirm': {
        var ec = G.resolveEraChoice(s, U.eraPick && U.eraPick.trait, U.eraPick && U.eraPick.spirit);
        if (ec && ec.ok) { U.eraPick = null; U.closeOverlay(); U.render(); if (U.checkStates) U.checkStates(); }
        else if (ec) U.toast(ec.msg, 'bad');
        break;
      }
      case 'guide-next': {
        var gd = U.guideState(), gl = C.ONBOARD || [];
        if (gd) {
          var gs = gl[gd.step];
          if (gs && gs.manual) { if (gs.id === 'finish') gd.done = true; else gd.step++; }
        }
        U._guideStepId = null; U.guideTick();
        break;
      }
      case 'guide-skip': { var gk = U.guideState(); if (gk) gk.skipped = true; U._guideStepId = null; U.guideTick(); break; }
      case 'guide-replay': {
        var gr = st();
        if (gr) { gr.onboard = { step: 0, done: false, skipped: false }; U._guideSaved = false; U._guideStepId = null; U.closeOverlay(); U.render(); }
        break;
      }
      case 'load': LC.Main.loadManual(); break;
      case 'export': LC.Main.exportSave(); break;
      case 'import': var fi = $('fileImport'); if (fi) fi.click(); break;
      case 'help': U.showHelp(); break;
      case 'manual-tab': if (U.showManual) U.showManual(el.dataset.mtab || 'guide'); break;
      case 'tutorial-open': U.showTutorial(el.dataset.id || 'intro'); break;
      case 'tutorial-prev': U.tutorialIndex = Math.max(0, (U.tutorialIndex || 0) - 1); U.renderTutorial(); break;
      case 'tutorial-next': U.tutorialIndex = Math.min((C.TUTORIAL || []).length - 1, (U.tutorialIndex || 0) + 1); U.renderTutorial(); break;
      case 'show-guide': U.showGuide(); break;
      case 'modal-close': if (U._manualFromStart && U.closeManual) U.closeManual(); else { U.closeOverlay(); if (LC.state) { U.render(); if (U.checkStates) U.checkStates(); } } break;
      case 'help-close': U.closeHelp(); break;
      case 'gen-world': {
        var seed = ($('seedInput') && $('seedInput').value || '').trim() || U.randomSeed();
        U.preview = G.newGame(seed, { size: U.previewSize || 'standard' }); U.previewSeed = seed; U.renderStart();
        break;
      }
      case 'custom-ruler': if (U.preview) { U.crPick = null; U._crForm = null; delete U.preview.customRulerRoll; U.showCustomRuler(); } break;
      case 'custom-cancel': U.closeOverlay(); U.showStart(); break;
      case 'custom-reroll': {
        if (!U.preview) break;
        U._crForm = { civ: Number(($('crCiv') || {}).value), given: ($('crGiven') || {}).value || '', gender: ($('crGender') || {}).value || 'm', stats: {} };
        document.querySelectorAll('.cr-stat').forEach(function (inp) { U._crForm.stats[inp.dataset.stat] = Number(inp.value); });
        var rr = G.rerollCustomRulerTraits(U.preview);
        if (!rr.ok) { U.toast(rr.msg, 'bad'); break; }
        U.crPick = { pos: [], neg: [] };
        U.showCustomRuler();
        U.toast(rr.msg, 'good');
        break;
      }
      case 'cr-pick': {
        if (!U.preview || !U.crPick) break;
        var infoP = G.customRulerInfo(U.preview); if (!infoP.roll) break;
        U._crForm = { civ: Number(($('crCiv') || {}).value), given: ($('crGiven') || {}).value || '', gender: ($('crGender') || {}).value || 'm', stats: {} };
        document.querySelectorAll('.cr-stat').forEach(function (inp) { U._crForm.stats[inp.dataset.stat] = Number(inp.value); });
        var side = el.dataset.side || 'pos', tid = el.dataset.id;
        var arr = U.crPick[side] || (U.crPick[side] = []);
        var at = arr.indexOf(tid);
        if (at >= 0) arr.splice(at, 1);
        else if (side === 'pos') { if (arr.length >= 2) arr.shift(); arr.push(tid); }
        else U.crPick.neg = [tid];
        U.showCustomRuler();
        break;
      }
      case 'custom-start': {
        if (!U.preview) break;
        var crCiv = Number(($('crCiv') || {}).value);
        var crStats = {};
        document.querySelectorAll('.cr-stat').forEach(function (inp) { crStats[inp.dataset.stat] = Number(inp.value); });
        var crCfg = {
          given: ($('crGiven') || {}).value || '', gender: ($('crGender') || {}).value || 'm',
          stats: crStats,
          posTraits: (U.crPick && U.crPick.pos) ? U.crPick.pos.slice() : [],
          negTraits: (U.crPick && U.crPick.neg) ? U.crPick.neg.slice() : []
        };
        var crRes = G.applyCustomRuler(U.preview, crCiv, crCfg);
        if (!crRes.ok) { U.toast(crRes.msg, 'bad'); break; }
        LC.state = U.preview; G.beginGame(LC.state, crCiv);
        U.afterNewGame(false);
        break;
      }
      case 'set-size': {
        if (!el.dataset.size) break;
        var szDef = LC.Map.SIZES[el.dataset.size];
        if (!szDef || szDef.reserved) { U.toast((szDef && szDef.note) || '该地图尺度暂未开放'); break; }
        U.previewSize = el.dataset.size;
        U.preview = G.newGame(U.previewSeed, { size: U.previewSize });
        U.renderStart();
        break;
      }
      case 'start-nation': {
        var idx = Number(el.dataset.civ);
        if (!U.preview) break;
        LC.state = U.preview; G.beginGame(LC.state, idx);
        U.afterNewGame(false);
        break;
      }
      case 'continue-autosave': LC.Main.loadAuto(); break;
      case 'guide-close': if (U._manualFromStart && U.closeManual) U.closeManual(); else { U.closeOverlay(); U.render(); U.checkStates && U.checkStates(); } break;
      case 'focus': {
        var res = G.startFocus(s, civ, el.dataset.id);
        if (res.ok === false) U.toast(res.msg, 'bad'); else { U.toast('开始国策「' + C.FOCUS_BY_ID[el.dataset.id].name + '」'); LC.Main.autosave(); }
        U.render(); break;
      }
      case 'focus-branch': U.focusBranch = el.dataset.branch; U.render(); break;
      case 'focus-rush': U.after(G.rushFocus(s, civ.id), { good: true }); break;
      case 'policy-buy': U.after(G.buyPolicy(s, civ.id, el.dataset.card), { good: true }); break;
      case 'policy-toggle': U.after(G.togglePolicy(s, civ.id, el.dataset.card), { good: true }); break;
      case 'gp-ability': U.after(G.useGreatAbility(s, civ.id, el.dataset.char), { good: true }); break;
      case 'choose-religion': U.after(G.chooseReligion(s, civ.id, el.dataset.relig), { good: true }); break;
      case 'buy-favor': U.after(G.buyFavor(s, civ.id), { good: true }); break;
      case 'religion-rite': U.after(G.religionRite(s, civ.id), { good: true }); break;
      case 'send-mission': U.after(G.sendMission(s, civ.id, Number(el.dataset.civ)), { good: true }); break;
      case 'research': {
        var r2 = G.startResearch(s, civ, el.dataset.id);
        if (r2.ok === false) U.toast(r2.msg, 'bad');
        else {
          var tname = C.TECH_BY_ID[el.dataset.id].name;
          if (civ.techs.indexOf(el.dataset.id) >= 0) U.toast('科研完成「' + tname + '」', 'good');
          else U.toast('开始研究「' + tname + '」');
          LC.Main.autosave();
        }
        U.render(); break;
      }
      case 'pick-city': U.selCity = el.dataset.id; var pc = G.getCity(s, U.selCity); if (pc) { U.selTile = pc.tile; if (LC.Render && LC.Render.centerOnTileSmooth) LC.Render.centerOnTileSmooth(pc.tile); } U.selArmy = null; U.tab = 'city'; U.sideCollapsed = false; U.refreshReach(); U.render(); break;
      case 'city-list': U.selCity = null; U.render(); break;
      case 'queue-building': U.after(G.queueBuilding(s, civ, U.selCity, el.dataset.id), { good: true }); break;
      case 'queue-division': U.after(G.queueDivision(s, civ, U.selCity, el.dataset.tpl), { good: true }); break;
      case 'queue-settler': U.after(G.queueSettler(s, civ, U.selCity), { good: true }); break;
      case 'queue-engineer': U.after(G.queueEngineer(s, civ, U.selCity), { good: true }); break;
      case 'queue-ship': U.after(G.queueShip(s, civ, U.selCity), { good: true }); break;
      case 'queue-transport': U.after(G.queueTransport(s, civ, U.selCity), { good: true }); break;
    case 'queue-wonder': U.startWonderPlacement(el.dataset.id); break;
      case 'fleet-embark': { var em = G.embarkArmy(s, civ.id, el.dataset.fleet, U.selArmy); if (em.ok) U.selArmy = el.dataset.fleet; U.after(em, { good: true }); break; }
      case 'fleet-disembark': { var dm = G.disembarkFleet(s, civ.id, U.selArmy, Number(el.dataset.tile)); if (dm.ok) U.selArmy = dm.armyId; U.after(dm, { good: true }); break; }
    case 'cancel-queue': U.after(G.cancelQueue(s, civ, U.selCity, Number(el.dataset.i))); break;
    case 'queue-weight-dec': {
      var cwd = G.getCity(s, U.selCity), qid = Number(el.dataset.i);
      if (cwd && cwd.queue[qid]) { var wd = cwd.queue[qid].weight === undefined ? 1 : Number(cwd.queue[qid].weight); U.after(G.setQueueWeight(s, civ, cwd.id, qid, Math.max(0, wd - 1))); }
      break;
    }
    case 'queue-weight-inc': {
      var cwi = G.getCity(s, U.selCity), qii = Number(el.dataset.i);
      if (cwi && cwi.queue[qii]) { var wi = cwi.queue[qii].weight === undefined ? 1 : Number(cwi.queue[qii].weight); U.after(G.setQueueWeight(s, civ, cwi.id, qii, Math.min(9, wi + 1))); }
      break;
    }
    case 'queue-equalize': U.after(G.equalizeQueueWeights(s, civ, U.selCity)); break;
      case 'build-road': { var eng = U.selArmy ? G.getArmy(s, U.selArmy) : null; U.after(G.buildRoad(s, civ, eng), { good: true }); break; }
      case 'build-bridge': { var eng2 = U.selArmy ? G.getArmy(s, U.selArmy) : null; U.after(G.buildBridge(s, civ, eng2), { good: true }); break; }
      case 'build-improvement': { var eng3 = U.selArmy ? G.getArmy(s, U.selArmy) : null; U.after(G.buildImprovement(s, civ, eng3, el.dataset.imp), { good: true }); break; }
      case 'town-spec': U.after(G.specializeTown(s, civ, U.selCity, el.dataset.spec), { good: true }); break;
      case 'town-spec-up': U.after(G.upgradeTownSpec(s, civ, U.selCity), { good: true }); break;
      case 'upgrade-town': U.after(G.upgradeTown(s, civ, U.selCity, { keepSpec: el.dataset.keep === '1' }), { good: true }); break;
      case 'army-select': var as = G.getArmy(s, el.dataset.id); if (as) { U.selArmy = as.id; U.selTile = as.tile; U.selCity = null; if (LC.Render && LC.Render.centerOnTileSmooth) LC.Render.centerOnTileSmooth(as.tile); } U.tab = 'army'; U.sideCollapsed = false; U.refreshReach(); U.render(); break;
      case 'select-army': {
        var sas = G.getArmy(s, el.dataset.id);
        if (sas && sas.owner === civ.id) { U.selArmy = sas.id; U.selTile = sas.tile; U.selCity = null; U.tab = 'army'; U.sideCollapsed = false; U.refreshReach(); U.render(); }
        break;
      }
      case 'army-order': if (U.selArmy === el.dataset.army) { U.orderMode = el.dataset.army; U.toast('请点击地图选择目标格（右键取消）', 'good'); U.render(); } break;
      case 'army-order-cancel': { var oarm = G.getArmy(s, el.dataset.army); if (oarm) oarm.order = null; U.orderMode = null; U.render(); break; }
      case 'army-split': U.splitArmy(U.selArmy); break;
      case 'army-merge': {
        if (!U.selArmy) break;
        var mres = G.mergeIntoHost(s, civ.id, U.selArmy, el.dataset.target);
        if (mres.ok && mres.mergedInto) { U.selArmy = mres.mergedInto; U.selCity = null; }
        U.after(mres, { good: true });
        break;
      }
      case 'found-city': {
        var fa = U.selArmy ? G.getArmy(s, U.selArmy) : null;
        if (!fa) break;
        var fr = G.foundCity(s, civ, fa);
        if (fr.ok) { U.selArmy = null; U.selCity = fr.city.id; U.selTile = fr.city.tile; U.tab = 'city'; U.after({ ok: true, msg: fr.msg }, { good: true }); }
        else U.after(fr);
        break;
      }
      case 'found-town': {
        var ft = U.selArmy ? G.getArmy(s, U.selArmy) : null;
        if (!ft) break;
        var ftr = G.foundCity(s, civ, ft, { kind: 'town' });
        if (ftr.ok) { U.selArmy = null; U.selCity = ftr.city.id; U.selTile = ftr.city.tile; U.tab = 'city'; U.after({ ok: true, msg: ftr.msg }, { good: true }); }
        else U.after(ftr);
        break;
      }
      case 'tpl-new': U.tplEdit = { id: null, name: '新编制', comp: { infantry: 2, archer: 1 } }; U.tab = 'tpl'; U.render(); break;
      case 'tpl-edit': { var tpl = s.templates[el.dataset.id]; if (tpl) { U.tplEdit = { id: tpl.id, name: tpl.name, comp: JSON.parse(JSON.stringify(tpl.comp)) }; U.tab = 'tpl'; U.render(); } break; }
      case 'tpl-cancel': U.tplEdit = null; U.render(); break;
      case 'tpl-inc': case 'tpl-dec': {
        if (!U.tplEdit) break;
        var u = el.dataset.unit, cur = U.tplEdit.comp[u] || 0;
        var total = G.deriveTemplate(U.tplEdit.comp).count;
        if (act === 'tpl-inc') {
          if (cur >= 6) break;
          if (total >= 12) { U.toast('编制最多 12 队', 'bad'); break; }
          U.tplEdit.comp[u] = cur + 1;
        } else {
          if (cur <= 0) break;
          if (cur - 1 <= 0) delete U.tplEdit.comp[u]; else U.tplEdit.comp[u] = cur - 1;
        }
        U.render(); break;
      }
      case 'tpl-save': {
        if (!U.tplEdit) break;
        var nm = ($('tplName') && $('tplName').value) || U.tplEdit.name;
        U.tplEdit.name = nm;
        var tr = U.tplEdit.id ? G.updateTemplate(s, civ, U.tplEdit.id, nm, U.tplEdit.comp) : G.addTemplate(s, civ, nm, U.tplEdit.comp);
        if (tr.ok) U.tplEdit = null;
        U.after(tr, { good: true });
        break;
      }
      case 'tpl-del': {
        var tid = el.dataset.id;
        var dr = G.deleteTemplate(s, civ, tid);
        if (dr.ok && U.tplEdit && U.tplEdit.id === tid) U.tplEdit = null;
        U.after(dr, { good: true }); break;
      }
      case 'prison-ransom': U.after(G.releasePrisoner(s, civ, el.dataset.id, { pay: true }), { good: true }); break;
      case 'prison-release': U.after(G.releasePrisoner(s, civ, el.dataset.id, {}), { good: true }); break;
      case 'prison-execute': U.after(G.releasePrisoner(s, civ, el.dataset.id, { execute: true }), { good: true }); break;
      case 'declare-war': if (el.dataset.civ !== undefined) U.after(G.declareWar(s, civ.id, Number(el.dataset.civ), el.dataset.goal || undefined), { good: true }); break;
      case 'form-alliance': U.after(G.formAlliance(s, civ.id, Number(el.dataset.civ)), { good: true }); break;
      case 'break-alliance': U.after(G.breakAlliance(s, civ.id, Number(el.dataset.civ)), { good: true }); break;
      case 'prov-anti-corrupt': U.after(G.cleanProvinceCorruption(s, civ.id, el.dataset.prov), { good: true }); break;
      case 'prov-split': U.after(G.splitProvince(s, civ.id, el.dataset.prov, el.dataset.city), { good: true }); break;
      case 'prov-project': U.after(G.buildProvinceProject(s, civ.id, el.dataset.prov, el.dataset.pid), { good: true }); break;
      case 'gift': U.after(G.sendGift(s, civ.id, Number(el.dataset.civ)), { good: true }); break;
      case 'marriage': U.after(G.marriageTie(s, civ.id, Number(el.dataset.civ)), { good: true }); break;
      case 'train-char': { var trc = G.trainChar(s, civ, el.dataset.char); U.after(trc, { good: true }); break; }
      case 'seek-talent': { var skt = G.seekTalent(s, civ.id); U.after({ ok: skt.ok, msg: skt.msg }, { good: skt.ok && skt.success !== false }); break; }
      case 'peace': U.after(G.tryPeace(s, civ.id, Number(el.dataset.civ)), { good: true }); break;
      case 'peace-terms': U.after(G.tryPeace(s, civ.id, Number(el.dataset.civ), el.dataset.terms || 'white'), { good: true }); break;
      case 'frontier-peace': U.showFrontierPeace(Number(el.dataset.civ)); break;
      case 'vassalize': { var vr = G.tryVassalize(s, civ.id, Number(el.dataset.civ)); U.after(vr, { good: true }); U.render(); if (U.checkStates) U.checkStates(); break; }
      case 'frontier-preview': {
        var fpIds = [];
        document.querySelectorAll('.fp-army:checked').forEach(function (x) { fpIds.push(x.value); });
        U.frontierPreview(fpIds);
        break;
      }
      case 'frontier-confirm': {
        var fp = U._fp;
        var tciv = fp ? Number(fp.target) : Number(el.dataset.civ);
        var ids0 = fp ? fp.ids : [];
        var indBox = $('fpIndemnity');
        var wantInd = !!(indBox && indBox.checked);
        var fres;
        if (wantInd && G.tryGrandPeace) fres = G.tryGrandPeace(s, civ.id, tciv, ids0, { indemnity: true });
        else fres = G.tryFrontierPeace(s, civ.id, tciv, ids0);
        U.after(fres, { good: true });
        if (fres.ok) { U.closeOverlay(); U.render(); }
        break;
      }
      case 'trade-sign': U.after(G.proposeTrade(s, civ.id, Number(el.dataset.civ)), { good: true }); break;
      case 'trade-cancel': U.after(G.cancelTrade(s, civ.id, Number(el.dataset.civ)), { good: true }); break;
      case 'trade-tariff': {
        var tt = Number(el.dataset.civ);
        var curTariff = (civ.tradeTariffs && civ.tradeTariffs[tt] !== undefined) ? civ.tradeTariffs[tt] : 10;
        U.after(G.setTariff(s, civ.id, tt, curTariff + Number(el.dataset.delta)), { good: true }); break;
      }
      case 'trade-embargo': U.after(G.setEmbargo(s, civ.id, Number(el.dataset.civ), el.dataset.on === '1'), { good: true }); break;
      case 'trade-dump': U.after(G.tradeDump(s, civ.id, Number(el.dataset.civ)), { good: true }); break;
      case 'trade-monopoly': U.after(G.tradeMonopoly(s, civ.id, Number(el.dataset.civ)), { good: true }); break;
      case 'trade-rule': {
        var kind = el.dataset.kind, rr = G.economicRule(s), pp = {};
        if (kind === 'share') pp.sharePct = rr.sharePct >= 60 ? 40 : rr.sharePct + 5;
        else if (kind === 'hold') pp.holdYears = rr.holdYears >= 10 ? 5 : rr.holdYears + 1;
        else { var vals = [0, 2, 5, 8, 10, 20]; var idx = vals.indexOf(rr.minSurplus); pp.minSurplus = vals[(idx + 1) % vals.length]; }
        G.setEconomicRule(s, pp);
        U.after({ ok: true, msg: '经济胜利阈值已调整。' }, { good: true });
        break;
      }
      case 'event-choice': U.onEventChoice(Number(el.dataset.i)); break;
      case 'event-continue': U.onEventContinue(); break;
      case 'summary-continue': U.onSummaryContinue(); break;
      case 'rival-ack': {
        if (s && s.rivalVictory) { s.rivalVictory.acked = true; s.finished = true; }
        U.closeOverlay(); U.render();
        if (U.checkStates) U.checkStates();
        break;
      }
      case 'finalize': { if (!s) break; G.finishNow(s); U.showFinal('功业评定'); break; }
      case 'continue-sandbox': { if (s) G.continueSandbox(s); U.closeOverlay(); LC.Main.autosave(); U.render(); if (U.checkStates) U.checkStates(); break; }
      case 'restart': { LC.Main.clearAuto(); LC.state = null; U.resetForNewGame(); U.showStart(undefined, true); break; }
      case 'defeat-continue-auto': break;
    }
  };

  // ---------- 回合结束 ----------
  // 0.8：自捏君主词条抽卡（稀有度 + 抽 6 选 2 / 抽 4 选 1 + 重抽 2 次）
  U._crCardHtml = function (info, ids, side) {
    return ids.map(function (tid) {
      var t = C.TRAITS[tid] || {};
      var r = info.rarity[tid] || 'white';
      var on = (U.crPick[side] || []).indexOf(tid) >= 0;
      return '<button type="button" class="cr-card rar-' + r + (on ? ' on' : '') + '" data-action="cr-pick" data-side="' + side + '" data-id="' + tid + '">' +
        '<span class="cr-rar">' + esc((info.rarityNames || {})[r] || r) + '</span><b>' + esc(t.name || tid) + '</b><small>' + esc(t.desc || '') + '</small></button>';
    }).join('');
  };
  U.showCustomRuler = function () {
    var ps = U.preview; if (!ps) return;
    var info = G.customRulerInfo(ps);
    if (!info.roll) { G.rollCustomRulerTraits(ps); info = G.customRulerInfo(ps); }
    if (!U.crPick) U.crPick = { pos: [], neg: [] };
    U.crPick.pos = (U.crPick.pos || []).filter(function (x) { return info.roll.pos.indexOf(x) >= 0; });
    U.crPick.neg = (U.crPick.neg || []).filter(function (x) { return info.roll.neg.indexOf(x) >= 0; });
    var form = U._crForm || {};
    var def = [7, 7, 7, 8, 7];
    var stats = form.stats || {};
    var statRows = info.statKeys.map(function (k, i) {
      var v = (stats[k] !== undefined) ? stats[k] : def[i];
      return '<label class="flex between" style="padding:3px 0"><span>' + esc(info.statNames[k]) + '</span><input type="number" class="cr-stat" data-stat="' + k + '" min="' + info.min + '" max="' + info.max + '" step="1" value="' + v + '" style="width:70px"></label>';
    }).join('');
    var civOpts = ps.civs.map(function (c) { return '<option value="' + c.id + '"' + (form.civ !== undefined && Number(form.civ) === c.id ? ' selected' : '') + '>' + esc(c.name) + ' · ' + esc(c.dynasty) + '氏</option>'; }).join('');
    var left = info.roll.rerollsLeft;
    var body = '<div class="result-text small" style="line-height:1.8">自己捏一位开国之君：五维共 <b>' + info.total + '</b> 点，每项 ' + info.min + '～' + info.max + '；从抽到的 <b>' + info.roll.pos.length + '</b> 个正面词条里选 <b>2</b> 个、从 <b>' + info.roll.neg.length + '</b> 个负面词条里选 <b>1</b> 个。</div>' +
      '<div class="grid2" style="margin-top:8px"><div><label class="small muted">执掌国家</label><select id="crCiv">' + civOpts + '</select>' +
      '<label class="small muted" style="margin-top:6px;display:block">名（姓随国号）</label><input id="crGiven" type="text" maxlength="6" placeholder="留空则用原名" value="' + esc(form.given || '') + '" style="width:100%">' +
      '<label class="small muted" style="margin-top:6px;display:block">性别</label><select id="crGender"><option value="m"' + (form.gender !== 'f' ? ' selected' : '') + '>男</option><option value="f"' + (form.gender === 'f' ? ' selected' : '') + '>女</option></select></div>' +
      '<div>' + statRows + '<div class="small" id="crSum" style="margin-top:4px"></div></div></div>' +
      '<div class="cr-head"><span class="small muted">正面词条（已选 <b>' + U.crPick.pos.length + '</b>/2）</span><span class="small faint">白/蓝/紫/橙 · 越稀有越强</span></div><div class="cr-grid">' + U._crCardHtml(info, info.roll.pos, 'pos') + '</div>' +
      '<div class="cr-head"><span class="small muted">负面词条（已选 <b>' + U.crPick.neg.length + '</b>/1）</span><button type="button" class="btn small ghost" data-action="custom-reroll"' + (left > 0 ? '' : ' disabled') + '>重抽（剩 ' + left + ' 次）</button></div><div class="cr-grid">' + U._crCardHtml(info, info.roll.neg, 'neg') + '</div>' +
      '<div class="small faint" style="margin-top:6px">词条会叠加到五维或提供全局修正；点数与词条开局后不可更改。初代君主会随年龄与培养成长（与朝臣相同）。</div>';
    U.showModal({ title: '自捏君主', sub: '共 ' + info.total + ' 点 · 2 正面 + 1 负面 · 抽卡制', body: body, closable: true, closeAction: 'custom-cancel',
      actions: '<button class="btn ghost" data-action="custom-cancel">取消</button><button class="btn gold" data-action="custom-start">以此开局</button>' });
    U.updateCustomSum();
  };
  U.updateCustomSum = function () {
    var inputs = document.querySelectorAll('.cr-stat'); if (!inputs.length) return;
    var sum = 0; inputs.forEach(function (el) { sum += Math.floor(Number(el.value) || 0); });
    var info = G.customRulerInfo(U.preview), el = document.getElementById('crSum');
    if (el) { el.textContent = '已分配 ' + sum + ' / ' + info.total + (sum === info.total ? '（正好）' : (sum < info.total ? '（还剩 ' + (info.total - sum) + ' 点）' : '（超出 ' + (sum - info.total) + ' 点）')); el.className = 'small ' + (sum === info.total ? 'green' : 'red'); }
  };
  U.endTurnChecks = function () { return U.yearItems ? U.yearItems() : []; };
  U.showEndTurnConfirm = function (checks) {
    checks = checks || (U.endTurnChecks ? U.endTurnChecks() : []);
    var adv = U.yearAdvice ? U.yearAdvice() : [];
    var advKey = {};
    adv.forEach(function (a) { advKey[a.kind + '|' + a.short] = 1; });
    var rest = checks.filter(function (c) { return !advKey[c.kind + '|' + c.short]; });
    var body = '<div class="result-text small" style="line-height:1.8">本回合还没行动完，是否确定进入下一年？</div>';
    if (adv.length) body += '<div class="sub-title" style="margin-top:6px">建议先做</div>' + U.adviceButtonsHTML(adv);
    if (rest.length) body += '<div class="sub-title" style="margin-top:6px">其余提醒</div><ul class="notice-list">' + rest.map(function (c) { return '<li>' + esc(c.text) + '</li>'; }).join('') + '</ul>';
    else body += '<div class="note" style="margin-top:6px">其余事项已处理完。</div>';
    body += '<div class="note" style="margin-top:8px">点「回去处理」会带你到第一个未完成项所在的页签。</div>';
    U.showModal({
      title: '还没行动完', sub: '第 ' + st().year + ' 年', body: body, closable: true, closeAction: 'end-turn-fix',
      actions: '<button class="btn" data-action="end-turn-fix">回去处理</button><button class="btn gold" data-action="end-turn-confirm">确定进入下一年</button>'
    });
  };
  U.jumpToCheck = function (chk) {
    var s = st(), civ = player(); if (!s || !civ || !chk) return;
    U.tab = chk.tab || U.tab;
    U.sideCollapsed = false;
    if (chk.kind === 'focus') {
      var fbList = C.FOCUS_BRANCHES.concat(G.flavorBranchesFor ? G.flavorBranchesFor(s, civ) : []);
      for (var b = 0; b < fbList.length; b++) {
        if (fbList[b].nodes.some(function (n) { return G.focusState(s, civ, n) === 'available'; })) { U.focusBranch = fbList[b].id; break; }
      }
    } else if (chk.kind === 'army' || chk.kind === 'armyOpp') {
      var a = chk.armyId ? G.getArmy(s, chk.armyId) : s.armies.filter(function (x) { return x.owner === civ.id && x.mp > 0; })[0];
      if (a) { U.selArmy = a.id; U.selTile = a.tile; U.selCity = null; }
    } else if (chk.kind === 'city' || chk.kind === 'weak' || chk.kind === 'threat') {
      var c = null;
      if (chk.cityId) c = G.getCity(s, chk.cityId);
      if (!c && chk.kind === 'city') c = civ.cities.map(function (id) { return G.getCity(s, id); }).filter(function (x) { return x && x.kind !== 'town' && (!x.queue || x.queue.length === 0); })[0];
      if (c) { U.selCity = c.id; U.selTile = c.tile; U.selArmy = null; }
    } else if (chk.kind === 'religion') {
      U.tab = 'focus';
      setTimeout(function () { var re = document.getElementById('cpRelig'); if (re && re.scrollIntoView) re.scrollIntoView({ block: 'center' }); }, 30);
    }
    if (U.refreshReach) U.refreshReach();
    U.render();
    U.toast((chk.kind === 'threat' || chk.kind === 'weak' ? '已定位：' : '已前往：') + chk.short);
  };
  U.endTurn = function () {
    var s = st(); if (!s) return;
    var civ = player(); if (!civ) return;
    if (s.pendingEvent) { U.showEvent(s.pendingEvent, null); return; }
    if (s.finished) { U.toast('推演已终结——可重开新局或继续沙盒', 'bad'); return; }
    if (!civ.alive) { U.showDefeat(); return; }
    var pcB = s.civs[s.playerCiv];
    var snap0 = pcB ? { gold: pcB.gold, manpower: pcB.manpower, sciPool: pcB.sciPool || 0, culture: pcB.culture || 0, faith: pcB.faith || 0, prestige: pcB.prestige || 0, stability: pcB.stability || 0, score: G.score(s, pcB) } : null;
    var turn0 = s.turn;
    // 3D 镜头跟随：岁末自动行军后，如果当前选中军团换了格，就把它重新带回镜头中心
    var followId0 = U.selArmy, followTile0 = null;
    if (followId0) { var fa0 = G.getArmy(s, followId0); if (fa0) followTile0 = fa0.tile; }
    var res = G.endTurn(s);
    if (!res.ok) { U.toast(res.msg || '无法结束本年', 'bad'); U.sfx('error'); return; }
    var pcA = s.civs[s.playerCiv];
    if (snap0 && pcA) {
      var rd1 = function (v) { return Math.round(v * 10) / 10; };
      U._lastTurnDeltas = {
        gold: rd1(pcA.gold - snap0.gold), manpower: rd1(pcA.manpower - snap0.manpower),
        sciPool: rd1((pcA.sciPool || 0) - snap0.sciPool), culture: rd1((pcA.culture || 0) - snap0.culture),
        faith: rd1((pcA.faith || 0) - snap0.faith), prestige: rd1((pcA.prestige || 0) - snap0.prestige),
        stability: rd1((pcA.stability || 0) - snap0.stability), score: Math.round(G.score(s, pcA) - snap0.score)
      };
    }
    U.sfxForLog(turn0);
    U.validateSelection(); U.refreshReach(); LC.Main.autosave();
    var pc0 = s.civs[s.playerCiv];
    if (pc0 && pc0.alive && !pc0.research && C.TECHS.some(function (t) { return G.techAvailable(pc0, t); })) {
      U.toast('本年度未再选研究课题：科研点 ' + Math.round(pc0.sciPool || 0) + ' 暂存库中，记得去科技页选择下一项', 'bad');
    }
    U.render();
    if (followId0 && followTile0 !== null) {
      var fa1 = G.getArmy(s, followId0);
      if (fa1 && fa1.tile !== followTile0) U._followAfterMove(followId0);
    }
    if (res.event) U.showEvent(res.event.id, function () { U.afterYearSummary(res); });
    else U.afterYearSummary(res);
  };
  // 0.7.6 岁末结算可跳过（勾选后只写入纪事）；浮字在摘要关闭时飘出
  U.afterYearSummary = function (res) {
    var finished = res && res.finished;
    if (U.skipSummary && !finished) {
      U.closeOverlay();
      U._floatOnce = U._lastTurnDeltas || null;
      U.render();
      if (U.checkStates) U.checkStates();
      return;
    }
    U.showSummary(res);
  };
  U.sfxForLog = function (fromTurn) {
    var s = st(); if (!s || !s.log) return;
    var seg = s.log.filter(function (l) { return l.t >= fromTurn; });
    if (!seg.length) return;
    var joined = seg.map(function (l) { return l.x || ''; }).join('|');
    if (/陷城|破城|攻陷|占领/.test(joined)) U.sfx('capture');
    else if (/攻城|野战|开战|战败|击退|交战/.test(joined)) U.sfx('battle');
    else if (/宣战|议和|求和|割让|灭亡/.test(joined)) U.sfx('war');
    else if (/奇观|科技完成|国策/.test(joined)) U.sfx('coin');
  };

  // ---------- 生命周期 ----------
  U.resetForNewGame = function () {
    U.tab = 'city'; U.selTile = null; U.selCity = null; U.selArmy = null; U.selArmies = []; U.hoverTile = -1; U.reach = {};
    U.tplEdit = null; U.afterEvent = null; U.flags = {}; U.summaryFinished = false; U._tabScroll = 0;
    U._topHtmlCache = ''; U._tabsHtmlCache = ''; U._tabHtmlCache = '';
    U._guideStepId = null; U._guideBase = null; U._guideHtml = ''; U._guideSaved = false;
    if (U._guideTarget) { U._guideTarget.classList.remove('guide-hl'); U._guideTarget = null; }
    U.provView = null;
    U.pendingAttack = null; U.ceremonyShowing = false; U.orderMode = null; U.wonderMode = null;
    U.sideCollapsed = true; U._outlinerHtmlCache = ''; U._legendHtmlCache = ''; U._mapModesHtmlCache = '';
    if (LC.Render) { LC.Render.hover = -1; LC.Render.zoom = 1; LC.Render.panX = 0; LC.Render.panY = 0; }
    var sc = $('tabContent'); if (sc) sc.scrollTop = 0;
    var tip = $('hoverTip'); if (tip) tip.classList.add('hidden');
    var toasts = $('toasts'); if (toasts) toasts.innerHTML = '';
  };
  U.afterNewGame = function (skipGuide) {
    var s = st(); if (!s) return;
    U.resetForNewGame();
    var civ = player();
    if (civ && civ.capitalCityId) { U.selCity = civ.capitalCityId; var c = G.getCity(s, U.selCity); if (c) U.selTile = c.tile; }
    U.tab = 'city';
    LC.Main.autosave();
    U.render();
    if (LC.Render) { LC.Render.resize(); }
    if (!skipGuide && !U.guideShown) { U.guideShown = true; U.showGuide(); }
    else U.closeOverlay();
  };

  U.init = function () {
    document.addEventListener('click', function (e) {
      var el = e.target.closest ? e.target.closest('[data-action]') : null;
      if (!el) return;
      e.preventDefault();
      try { U.handleAction(el.dataset.action, el); } catch (err) { console.error(err); U.toast('操作出错：' + err.message, 'bad'); }
    });
    document.addEventListener('click', function (e) {
      if (!U.pagesOpen) return;
      var t = e.target;
      if (t && t.closest && (t.closest('#pagesMenu') || t.closest('[data-action="pages-menu"]'))) return;
      U.pagesOpen = false; U.renderTop();
    }, true);
    document.addEventListener('change', function (e) {
      var el = e.target.closest ? e.target.closest('[data-change]') : null;
      if (!el) return;
      try { U.handleChange(el.dataset.change, el); } catch (err) { console.error(err); U.toast('操作出错：' + err.message, 'bad'); }
    });
    document.addEventListener('input', function (e) {
      if (e.target && e.target.classList && e.target.classList.contains('cr-stat')) U.updateCustomSum();
      if (e.target && e.target.dataset && e.target.dataset.change === 'skip-summary') {
        U.skipSummary = !!e.target.checked;
        try { localStorage.setItem('wgs_skip_summary', U.skipSummary ? '1' : '0'); } catch (err) { /* 忽略 */ }
        U.toast(U.skipSummary ? '已开启：岁末结算不再弹出摘要（要事仍见纪事页）' : '已关闭：恢复岁末结算摘要');
      }
      if (e.target && e.target.dataset && e.target.dataset.input === 'tpl-name' && U.tplEdit) U.tplEdit.name = e.target.value;
    });
    document.addEventListener('keydown', function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var tg = e.target || {};
      var inField = tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.tagName === 'SELECT' || tg.isContentEditable;
      var ov0 = $('overlay');
      var modalOpen = !!(ov0 && !ov0.classList.contains('hidden') && ov0.querySelector('.modal'));
      if (e.key === 'Escape') {
        if (U.closeTopModal && U.closeTopModal()) return;
        if (U.wonderMode) { U.cancelWonderMode(); return; }
        if (U.orderMode) { U.orderMode = null; U.render(); return; }
        // 0.9.0：没有可取消的选中项时，Esc 收起抽屉（等同 toggle-side；弹窗/选址/框选优先，不抢）
        var hadArmySel = !!(U.selArmy || (U.selArmies && U.selArmies.length));
        U.deselectArmy();
        if (!hadArmySel && U.sideCollapsed === false) {
          U.sideCollapsed = true;
          if (U.applySideState) U.applySideState();
          if (LC.Render && LC.Render.resize) LC.Render.resize();
        }
        return;
      }
      if (inField) return;
      // 回车：确认当前弹窗的主操作（继续 / 进入下一年 / 评定功业）
      if (e.key === 'Enter' && modalOpen && ov0) {
        var primary = ov0.querySelector('.modal-actions .btn.gold') || ov0.querySelector('.modal-actions .btn:not([disabled])');
        if (primary) { e.preventDefault(); primary.click(); }
        return;
      }
      if (modalOpen) return;
      var cr0 = document.getElementById('crownLayer');
      if (cr0) {
        var ts0 = document.getElementById('titleScreen'), is0 = document.getElementById('introScreen');
        if (cr0.querySelector('.modal') || (ts0 && !ts0.classList.contains('hidden')) || (is0 && !is0.classList.contains('hidden'))) return;
      }
      var s0 = st(); if (!s0) return;
      // 空格：结束本年（与点“结束本年”按钮一致）
      if (e.key === ' ' || e.key === 'Spacebar' || e.code === 'Space') {
        e.preventDefault();
        var etcks = U.endTurnChecks ? U.endTurnChecks() : [];
        if (etcks.length) U.showEndTurnConfirm(etcks); else U.endTurn();
        return;
      }
      // 1~9,0：切换页签（1..9 = 第 1..9 个；0 = 第 10 个）
      if (/^[0-9]$/.test(e.key) && U.TAB_LIST) {
        var tIdx = e.key === '0' ? 9 : (Number(e.key) - 1);
        var tt = U.TAB_LIST[tIdx];
        if (tt) { e.preventDefault(); U.openTab(tt[0]); U.sfx('page'); }
        return;
      }
      // [ / ]：滚到上一个 / 下一个页内分段
      if (e.key === '[' || e.key === ']') {
        if (U.segStep && U.segStep(e.key === ']' ? 1 : -1)) e.preventDefault();
        return;
      }
    });
    var fi = $('fileImport');
    if (fi) fi.addEventListener('change', function () {
      if (fi.files && fi.files[0]) LC.Main.importFile(fi.files[0]);
      fi.value = '';
    });
    var ov = $('overlay');
    if (ov) ov.addEventListener('click', function (e) {
      if (e.target !== ov) return;
      var m = ov.querySelector('.modal.closable');
      if (m) { e.preventDefault(); U.handleAction(m.dataset.closeaction || 'modal-close', m); }
    });
    // 图例 / 地图模式栏 / 概览 / 跟随按钮（0.7.22；图例内容与旧版逐字节一致）
    U.applyFollowBtn();
    U.renderMapModes();
    U.renderLegend();
    U.renderOutliner();
    U.applySideState();
    U.renderModeTag();
    if (U._ensureSideChrome) U._ensureSideChrome();
    var wrap0 = $('mapWrap'); if (wrap0) wrap0.setAttribute('data-mapmode', U.mapMode || 'political');
    try { document.body.setAttribute('data-mapmode', U.mapMode || 'political'); } catch (eUh0) { /* 忽略 */ }
  };

  // =====================================================================
  // 0.9.x 时代评定三选一卡片
  // 渲染入口 U.showEraChoice 定义在 overlays.js（本文件之后加载）。这里用访问器在
  // overlays.js 赋值时自动包一层：不改事件弹窗管线（U.checkStates -> U.showEraChoice），
  // 不改选择/提交逻辑（data-action="era-pick" 仍写 U.eraPick，data-action="era-confirm"
  // 仍调 G.resolveEraChoice(s, U.eraPick.trait, U.eraPick.spirit)），只换卡片化 HTML。
  // =====================================================================
  U._eraCardMeta = function (it) {
    if (!it) return { rar: 'white', label: '白 · 寻常', neg: false };
    var neg = !!it.neg, w = 0;
    if (it.mods) Object.keys(it.mods).forEach(function (k) { w += Math.abs(it.mods[k] || 0) * 100; });
    if (it.stats) Object.keys(it.stats).forEach(function (k) { w += Math.abs(it.stats[k] || 0) * 3; });
    var rar;
    if (neg) rar = 'neg';
    else if (w >= 24) rar = 'gold';
    else if (w >= 15) rar = 'purple';
    else if (w >= 9) rar = 'blue';
    else rar = 'white';
    var lab = { gold: '金 · 稀有', purple: '紫 · 珍稀', blue: '蓝 · 精良', white: '白 · 寻常', neg: '负面' };
    return { rar: rar, label: lab[rar] || rar, neg: neg };
  };
  U._eraCardHTML = function (it, kind, selected) {
    if (!it) return '';
    var m = U._eraCardMeta(it);
    return '<button type="button" class="choice-btn era-card rar-' + m.rar + (m.neg ? ' is-neg' : ' is-pos') + (selected ? ' on sel' : '') + '" data-action="era-pick" data-kind="' + kind + '" data-id="' + esc(it.id) + '" aria-pressed="' + (selected ? 'true' : 'false') + '">' +
      '<span class="era-card-top"><span class="era-card-name">' + esc(it.name) + '</span><span class="era-card-rar">' + esc(m.label) + '</span></span>' +
      '<span class="chk era-card-desc">' + esc(it.desc || '') + '</span>' +
      (selected ? '<span class="era-card-tick">✓ 已选</span>' : '') +
      '</button>';
  };
  U._eraChoiceCardsBody = function (pc, opts) {
    opts = opts || {};
    var pick = U.eraPick || {};
    var traitIds = opts.traits || [], spiritIds = opts.spirits || [];
    var tCards = traitIds.map(function (id) { return U._eraCardHTML(C.TRAITS ? C.TRAITS[id] : null, 'trait', pick.trait === id); }).join('');
    var sCards = spiritIds.map(function (id) { return U._eraCardHTML(C.ERA_SPIRIT_BY_ID ? C.ERA_SPIRIT_BY_ID[id] : null, 'spirit', pick.spirit === id); }).join('');
    var tSel = pick.trait && C.TRAITS && C.TRAITS[pick.trait] ? C.TRAITS[pick.trait].name : '';
    var sSel = pick.spirit && C.ERA_SPIRIT_BY_ID && C.ERA_SPIRIT_BY_ID[pick.spirit] ? C.ERA_SPIRIT_BY_ID[pick.spirit].name : '';
    var ready = !!(pick.trait && pick.spirit);
    function group(kind, title, sub, cards) {
      return '<section class="era-group" data-era-kind="' + kind + '">' +
        '<div class="era-group-head"><span class="era-group-title">' + title + '</span><span class="era-group-sub">' + sub + '</span></div>' +
        '<div class="era-grid">' + (cards || '<div class="small faint">本次没有可选项。</div>') + '</div>' +
        '</section>';
    }
    return '<div class="era-ceremony">' +
      '<div class="era-lead"><span class="era-lead-seal" aria-hidden="true">册</span><div>「<b>' + esc(opts.eraName || '') + '</b>」时代落幕。请为这一时代作结：选择一项<b>君主特质</b>（随当前君主）与一项<b>国家精神</b>（国家永久，上限 4 个，满了替换最旧）。</div></div>' +
      '<div class="era-columns">' +
        group('trait', '君主特质（三选一）', '随当前君主', tCards) +
        group('spirit', '国家精神（三选一）', '国家永久', sCards) +
      '</div>' +
      '<div class="era-foot' + (ready ? ' ready' : '') + '">' +
        '<span class="era-foot-pick' + (tSel ? '' : ' none') + '">君主特质：' + (tSel ? '<b>' + esc(tSel) + '</b>' : '未选') + '</span>' +
        '<span class="era-foot-pick' + (sSel ? '' : ' none') + '">国家精神：' + (sSel ? '<b>' + esc(sSel) + '</b>' : '未选') + '</span>' +
        '<span class="era-foot-hint">' + (ready ? '两项已定，点「受命于天」确认评定。' : '各点选一项后，方可受命于天。') + '</span>' +
      '</div>' +
      '</div>';
  };
  (function () {
    function wrap(fn) {
      if (typeof fn !== 'function') return fn;
      return function () {
        var s = LC.state;
        if (!s || !s.pendingEraChoice) return fn.apply(U, arguments);
        var pc = s.pendingEraChoice;
        if (U.sfx) U.sfx('event');
        if (!U.eraPick || U.eraPick.era !== pc.era) U.eraPick = { era: pc.era, trait: null, spirit: null };
        var opts = pc.options || {};
        var body = U._eraChoiceCardsBody(pc, opts);
        var ready = !!(U.eraPick.trait && U.eraPick.spirit);
        U.showModal({
          title: '时代评定 · ' + (opts.eraName || '') + '时代',
          sub: '第 ' + (s.year - 1) + ' 年',
          body: body, cls: 'wide era-modal', closable: false,
          actions: '<button class="btn gold" data-action="era-confirm"' + (ready ? '' : ' disabled style="opacity:.45;cursor:not-allowed"') + '>受命于天 · 确认评定</button>'
        });
      };
    }
    var eraImpl = null;
    try {
      if (typeof U.showEraChoice === 'function') eraImpl = wrap(U.showEraChoice);
      Object.defineProperty(U, 'showEraChoice', {
        configurable: true, enumerable: true,
        get: function () { return eraImpl; },
        set: function (fn) { eraImpl = wrap(fn); }
      });
    } catch (eEra0) { /* 不支持访问器时保持 overlays.js 原实现 */ }
  })();
})();
