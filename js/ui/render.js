/* 王冠与山河 · Canvas 地图渲染与交互（表现层）
 * 支持缩放/拖拽/小地图；显示河流（沿格边）、关隘、战略点、地形细节。 */
(function () {
  'use strict';
  var LC = window.LC;
  var C = LC.C, M = LC.Map, G = LC.Game;
  var R = LC.Render = {
    canvas: null, ctx: null, W: 0, H: 0, raf: 0, S: 30, ox: 0, oy: 0, hover: -1,
    zoom: 1, panX: 0, panY: 0, dragging: null, justDragged: false, box: null, mini: null, miniCtx: null, miniScale: 1
  };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function hexToRgb(hex) {
    hex = String(hex || '#888888').replace('#', '');
    if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    var n = parseInt(hex, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgba(hex, a) { var c = hexToRgb(hex); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function shade(hex, amt) {
    var c = hexToRgb(hex);
    var f = function (v) { return Math.max(0, Math.min(255, Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt)))); };
    return 'rgb(' + f(c[0]) + ',' + f(c[1]) + ',' + f(c[2]) + ')';
  }
  function civColor(st, ownerId) { if (ownerId === -1) return '#545963'; var c = st.civs[ownerId]; return c ? c.color : '#888888'; }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  R.init = function () {
    R.canvas = $('mapCanvas'); R.ctx = R.canvas.getContext('2d');
    R.mini = $('miniMap'); if (R.mini) { R.miniCtx = R.mini.getContext('2d'); R.resizeMini(); }
    var wrap = $('mapWrap');
    if (window.ResizeObserver) new ResizeObserver(function () { R.resize(); }).observe(wrap);
    window.addEventListener('resize', function () { R.resize(); });

    R.canvas.addEventListener('click', function (ev) {
      if (R.justDragged) { R.justDragged = false; return; }
      var st = LC.state; if (!st) return;
      var rect = R.canvas.getBoundingClientRect();
      var idx = R.pickTile(ev.clientX - rect.left, ev.clientY - rect.top);
      if (idx >= 0) LC.UI.handleMapClick(idx);
    });
    R.canvas.addEventListener('mousedown', function (ev) {
      if (ev.button !== 0) return;
      if (ev.shiftKey) { ev.preventDefault(); R.box = { sx: ev.clientX, sy: ev.clientY, x: ev.clientX, y: ev.clientY }; return; }
      if (R._camRaf) { cancelAnimationFrame(R._camRaf); R._camRaf = 0; }
      if (R._inertiaRaf) { cancelAnimationFrame(R._inertiaRaf); R._inertiaRaf = 0; }
      R.dragging = { sx: ev.clientX, sy: ev.clientY, px: R.panX, py: R.panY, moved: false, lx: ev.clientX, ly: ev.clientY, lt: nowMs(), vx: 0, vy: 0 };
    });
    window.addEventListener('mousemove', function (ev) {
      if (R.box) { R.box.x = ev.clientX; R.box.y = ev.clientY; R.schedule(); return; }
      if (R.dragging) {
        var dx = ev.clientX - R.dragging.sx, dy = ev.clientY - R.dragging.sy;
        if (!R.dragging.moved && Math.abs(dx) + Math.abs(dy) > 4) R.dragging.moved = true;
        if (R.dragging.moved) {
          var mvNow = nowMs(), mvDt = Math.max(4, mvNow - (R.dragging.lt || mvNow));
          R.dragging.vx = (ev.clientX - R.dragging.lx) / mvDt; R.dragging.vy = (ev.clientY - R.dragging.ly) / mvDt;
          R.dragging.lx = ev.clientX; R.dragging.ly = ev.clientY; R.dragging.lt = mvNow;
          R.panX = R.dragging.px + dx; R.panY = R.dragging.py + dy; R.clampView(); R.schedule();
          var tip = $('hoverTip'); if (tip) tip.classList.add('hidden');
        }
        return;
      }
      if (!R.canvas) return;
      var rect = R.canvas.getBoundingClientRect();
      if (ev.clientX < rect.left || ev.clientX > rect.right || ev.clientY < rect.top || ev.clientY > rect.bottom) return;
      R.onHover(ev, rect);
    });
    window.addEventListener('mouseup', function () {
      if (R.box) {
        var bx = R.box; R.box = null; R.justDragged = true;
        var bst = LC.state, BUI = LC.UI;
        if (bst && BUI && Math.abs(bx.x - bx.sx) + Math.abs(bx.y - bx.sy) > 6 && R.canvas) {
          var brect = R.canvas.getBoundingClientRect();
          var rx0 = Math.min(bx.sx, bx.x) - brect.left, rx1 = Math.max(bx.sx, bx.x) - brect.left;
          var ry0 = Math.min(bx.sy, bx.y) - brect.top, ry1 = Math.max(bx.sy, bx.y) - brect.top;
          var ids = [];
          bst.armies.forEach(function (a) {
            if (a.owner !== bst.playerCiv) return;
            var fp = R.tileScreenPos(a.tile);
            if (fp && fp.x >= rx0 && fp.x <= rx1 && fp.y >= ry0 && fp.y <= ry1) ids.push(a.id);
          });
          if (BUI.setBoxSelection) BUI.setBoxSelection(ids);
        }
        R.schedule();
        return;
      }
      if (R.dragging && R.dragging.moved) { R.justDragged = true; startInertia(R.dragging.vx || 0, R.dragging.vy || 0); }
      R.dragging = null;
    });
    R.canvas.addEventListener('mouseleave', function () {
      R.hover = -1; if (LC.UI) LC.UI.hoverTile = -1; clearHoverPreview(); var tip = $('hoverTip'); if (tip) tip.classList.add('hidden');
      if (R.canvas) R.canvas.classList.remove('pointer'); R.schedule();
    });
    R.canvas.addEventListener('wheel', function (ev) {
      ev.preventDefault();
      var rect = R.canvas.getBoundingClientRect();
      R.zoomAtSmooth(ev.clientX - rect.left, ev.clientY - rect.top, ev.deltaY < 0 ? 1.12 : 1 / 1.12);
    }, { passive: false });
    R.canvas.addEventListener('contextmenu', function (ev) { ev.preventDefault(); if (LC.UI && LC.UI.orderMode) { LC.UI.orderMode = null; LC.UI.render(); } else if (LC.UI && LC.UI.deselectArmy) LC.UI.deselectArmy(); });
    if (R.mini) R.mini.addEventListener('click', function (ev) {
      var st = LC.state; if (!st) return;
      var rect = R.mini.getBoundingClientRect();
      var mx = (ev.clientX - rect.left) / rect.width * R.mini.width, my = (ev.clientY - rect.top) / rect.height * R.mini.height;
      // 用与绘制小地图相同的线性映射反推基地图坐标
      var bounds = R.mapBounds(st);
      var bx = bounds.minX + (mx / R.mini.width) * (bounds.maxX - bounds.minX);
      var by = bounds.minY + (my / R.mini.height) * (bounds.maxY - bounds.minY);
      R.centerOnBaseSmooth(bx, by);
    });
  };

  R.onHover = function (ev, rect) {
    var st = LC.state; if (!st) return;
    var px = ev.clientX - rect.left, py = ev.clientY - rect.top;
    var idx = R.tileFromPixel(px, py);
    if (R.hover !== idx) { R.hover = idx; if (LC.UI) LC.UI.hoverTile = idx; computeHoverPreview(st, idx); R.schedule(); }
    var tip = $('hoverTip');
    if (idx < 0 || !st.tiles[idx]) { tip.classList.add('hidden'); R.canvas.classList.remove('pointer'); return; }
    var clickable = false;
    if (LC.UI.reach && LC.UI.reach[idx]) clickable = true;
    if (G.armiesAt(st, idx).some(function (a) { return a.owner === st.playerCiv; })) clickable = true;
    if (G.cityCenterAt(st, idx)) clickable = true;
    R.canvas.classList.toggle('pointer', clickable);
    tip.innerHTML = R.tileTip(st, idx) + (R._hovExtra || '');
    tip.classList.remove('hidden');
    var wrapRect = $('mapWrap').getBoundingClientRect();
    var tx = ev.clientX - wrapRect.left + 16, ty = ev.clientY - wrapRect.top + 16;
    var tw = tip.offsetWidth || 230, th = tip.offsetHeight || 80;
    if (tx + tw > R.W - 6) tx = ev.clientX - wrapRect.left - tw - 12;
    if (ty + th > R.H - 6) ty = Math.max(4, ev.clientY - wrapRect.top - th - 10);
    tip.style.left = Math.max(4, Math.min(tx, Math.max(4, R.W - tw - 4))) + 'px';
    tip.style.top = Math.max(4, ty) + 'px';
  };

  // 0.7.6 悬停预览：选中军团时给出该格的行军/进攻预估，并在图上画出路径
  function clearHoverPreview() { R._hovPath = null; R._hovPathKey = ''; R._hovExtra = ''; }
  function computeHoverPreview(st, idx) {
    clearHoverPreview();
    if (idx < 0 || !st.tiles[idx]) return;
    var UI = LC.UI || {};
    if (!UI.selArmy || !UI.reach || !UI.reach[idx]) return;
    var a = G.getArmy(st, UI.selArmy), civ = st.civs[st.playerCiv];
    if (!a || !civ || a.owner !== civ.id) return;
    var rt = UI.reach[idx];
    if (rt.attack) {
      var best = null;
      ['steady', 'assault', 'flank'].forEach(function (tac) {
        var pv = G.previewAttack(st, civ.id, a.id, idx, tac);
        if (pv && pv.ok && (!best || (pv.winProb || 0) > best.winProb)) best = { winProb: pv.winProb || 0, kind: pv.kind, tactic: tac };
      });
      R._hovExtra = best ? '<span class="tip-pv atk">⚔ 可进攻 · 预计胜率 ' + Math.round(best.winProb * 100) + '%' + (best.kind === 'city' ? '（攻城）' : '（野战）') + ' · 点击后选战术</span>'
        : '<span class="tip-pv atk">⚔ 可进攻 · 点击后选战术</span>';
    } else {
      R._hovExtra = '<span class="tip-pv">➜ 可进军 · 耗行军力 ' + (rt.cost !== undefined && rt.cost !== null ? Math.round(rt.cost) : '?') + '</span>';
      var fp = G.findPath(st, civ.id, a.tile, idx, {});
      if (fp && fp.path && fp.path.length > 1) { R._hovPath = fp.path; R._hovPathKey = fp.path.join(','); }
    }
  }

  R.resize = function () {
    var wrap = $('mapWrap'); if (!wrap || !R.canvas) return;
    var w = wrap.clientWidth, h = wrap.clientHeight;
    if (!w || !h) return;
    R.W = w; R.H = h;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    R.canvas.width = Math.round(w * dpr); R.canvas.height = Math.round(h * dpr);
    R.canvas.style.width = w + 'px'; R.canvas.style.height = h + 'px';
    R.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    R.resizeMini();
    R.computeLayout(); R.clampView(); R.schedule();
  };

  // 小地图背板按「CSS 显示尺寸 × devicePixelRatio」设置，显示尺寸保持不变
  R.resizeMini = function () {
    if (!R.mini) return;
    var cw = R.mini.clientWidth || 220, ch = R.mini.clientHeight || 150;
    var dpr = Math.min(3, window.devicePixelRatio || 1);
    var bw = Math.max(1, Math.round(cw * dpr)), bh = Math.max(1, Math.round(ch * dpr));
    if (R.mini.width !== bw || R.mini.height !== bh) { R.mini.width = bw; R.mini.height = bh; }
    R.miniCssW = cw; R.miniCssH = ch;
    R.miniScale = bw / cw;
  };

  R.computeLayout = function () {
    var st = LC.state; if (!st || !R.W || !R.H) return;
    var padX = 12, padY = 10;
    var s1 = (R.W - padX * 2) / (Math.sqrt(3) * (st.cols + 1));
    var s2 = (R.H - padY * 2) / (1.5 * st.rows + 0.5);
    R.S = Math.max(10, Math.min(s1, s2));
    R.ox = (R.W - Math.sqrt(3) * R.S * (st.cols + 1)) / 2 + Math.sqrt(3) * R.S / 2;
    R.oy = (R.H - R.S * (1.5 * st.rows + 0.5)) / 2 + R.S;
  };
  function centerOf(t) { return { x: R.ox + Math.sqrt(3) * R.S * (t.q + 0.5 * (t.r & 1)), y: R.oy + 1.5 * R.S * t.r }; }
  R.mapBounds = function (st) {
    return { minX: R.ox - Math.sqrt(3) * R.S * 0.55, maxX: R.ox + Math.sqrt(3) * R.S * (st.cols - 0.5) + Math.sqrt(3) * R.S * 0.55, minY: R.oy - R.S, maxY: R.oy + 1.5 * R.S * (st.rows - 1) + R.S };
  };
  R.tileFromPixel = function (px, py) {
    var st = LC.state; if (!st) return -1;
    if (!R.S) R.computeLayout();
    var bx = (px - R.panX) / R.zoom, by = (py - R.panY) / R.zoom;
    var best = -1, bd = 1e18;
    for (var i = 0; i < st.tiles.length; i++) {
      var c = centerOf(st.tiles[i]);
      var dx = bx - c.x, dy = by - c.y, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    }
    return bd <= (R.S * 1.28) * (R.S * 1.28) ? best : -1;
  };
  // 0.7.6 选格容错：优先落在“可操作”的格（己方军队/城市/可达格），否则 15px 内吸附到最近可操作格
  R.isActionableTile = function (st, idx) {
    if (!st || idx < 0 || !st.tiles[idx]) return false;
    var ui = LC.UI || {};
    if (ui.reach && ui.reach[idx]) return true;
    if (G.cityCenterAt(st, idx)) return true;
    var as = G.armiesAt(st, idx);
    for (var i = 0; i < as.length; i++) if (as[i].owner === st.playerCiv) return true;
    return false;
  };
  R.pickTile = function (px, py) {
    var st = LC.state; if (!st) return -1;
    var idx = R.tileFromPixel(px, py);
    if (idx >= 0 && R.isActionableTile(st, idx)) return idx;
    var best = -1, bd = 15 * 15;
    if (!R.S) R.computeLayout();
    for (var i = 0; i < st.tiles.length; i++) {
      if (!R.isActionableTile(st, i)) continue;
      var c = centerOf(st.tiles[i]);
      var sx = R.panX + c.x * R.zoom, sy = R.panY + c.y * R.zoom;
      var dx = px - sx, dy = py - sy, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    }
    return best >= 0 ? best : idx;
  };
  // 某格中心在画布上的 CSS 像素坐标（供命中与测试使用）
  R.tileScreenPos = function (idx) {
    var st = LC.state; if (!st || !st.tiles[idx]) return null;
    var c = centerOf(st.tiles[idx]);
    return { x: R.panX + c.x * R.zoom, y: R.panY + c.y * R.zoom };
  };
  R.clampView = function () {
    var st = LC.state; if (!st || !R.W) return;
    var b = R.mapBounds(st);
    var mapW = (b.maxX - b.minX) * R.zoom, mapH = (b.maxY - b.minY) * R.zoom;
    if (mapW <= R.W - 8) R.panX = R.W / 2 - R.zoom * (b.minX + b.maxX) / 2;
    else R.panX = Math.min(80 - R.zoom * b.minX, Math.max(R.W - 80 - R.zoom * b.maxX, R.panX));
    if (mapH <= R.H - 8) R.panY = R.H / 2 - R.zoom * (b.minY + b.maxY) / 2;
    else R.panY = Math.min(80 - R.zoom * b.minY, Math.max(R.H - 80 - R.zoom * b.maxY, R.panY));
  };
  R.zoomAt = function (cx, cy, factor) {
    var nz = clamp(R.zoom * factor, 0.85, 3.8);
    if (nz === R.zoom) return;
    var bx = (cx - R.panX) / R.zoom, by = (cy - R.panY) / R.zoom;
    R.zoom = nz; R.panX = cx - bx * nz; R.panY = cy - by * nz;
    R.clampView(); R.schedule();
  };
  R.zoomBy = function (factor) { R.zoomAt(R.W / 2, R.H / 2, factor); };
  R.resetView = function () { R.zoom = 1; R.panX = 0; R.panY = 0; R.clampView(); R.schedule(); };
  R.centerOnBase = function (bx, by) { R.panX = R.W / 2 - R.zoom * bx; R.panY = R.H / 2 - R.zoom * by; R.clampView(); R.schedule(); };
  R.centerOnTile = function (idx) {
    var st = LC.state; if (!st || !st.tiles[idx]) return;
    var c = centerOf(st.tiles[idx]); R.centerOnBase(c.x, c.y);
  };

  // 0.7.6 相机平滑：滚轮以鼠标为锚点缓动缩放、拖拽惯性、选中单位平滑跟随
  function nowMs() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
  function startInertia(vx, vy) {
    if (!isFinite(vx) || !isFinite(vy) || Math.abs(vx) + Math.abs(vy) < 0.12) return;
    var last = 0;
    function frame(ts) {
      if (!last) last = ts;
      var dt = Math.min(40, ts - last); last = ts;
      R.panX += vx * dt; R.panY += vy * dt;
      var fr = Math.pow(0.93, dt / 16.67); vx *= fr; vy *= fr;
      R.clampView(); R.schedule();
      if (Math.abs(vx) + Math.abs(vy) > 0.02) R._inertiaRaf = requestAnimationFrame(frame); else R._inertiaRaf = 0;
    }
    R._inertiaRaf = requestAnimationFrame(frame);
  }
  function animateCam(dur, step) {
    if (R._camRaf) { cancelAnimationFrame(R._camRaf); R._camRaf = 0; }
    var t0 = nowMs();
    function frame() {
      var t = dur <= 0 ? 1 : Math.min(1, (nowMs() - t0) / dur);
      step(easeOutCubic(t));
      R.clampView(); R.schedule();
      if (t < 1) R._camRaf = requestAnimationFrame(frame); else R._camRaf = 0;
    }
    R._camRaf = requestAnimationFrame(frame);
  }
  R.zoomAtSmooth = function (cx, cy, factor) {
    var z0 = R.zoom, z1 = clamp(z0 * factor, 0.85, 3.8);
    if (z1 === z0) return;
    var bx = (cx - R.panX) / z0, by = (cy - R.panY) / z0;
    animateCam(140, function (e) { var z = z0 + (z1 - z0) * e; R.zoom = z; R.panX = cx - bx * z; R.panY = cy - by * z; });
  };
  R.zoomBySmooth = function (factor) { R.zoomAtSmooth(R.W / 2, R.H / 2, factor); };
  R.resetViewSmooth = function () {
    var z0 = R.zoom, x0 = R.panX, y0 = R.panY;
    R.zoom = 1; R.panX = 0; R.panY = 0; R.clampView();
    var tx = R.panX, ty = R.panY;
    R.zoom = z0; R.panX = x0; R.panY = y0;
    animateCam(220, function (e) { R.zoom = z0 + (1 - z0) * e; R.panX = x0 + (tx - x0) * e; R.panY = y0 + (ty - y0) * e; });
  };
  R.centerOnBaseSmooth = function (bx, by) {
    var x0 = R.panX, y0 = R.panY, z = R.zoom;
    var tx = R.W / 2 - z * bx, ty = R.H / 2 - z * by;
    animateCam(220, function (e) { R.panX = x0 + (tx - x0) * e; R.panY = y0 + (ty - y0) * e; });
  };
  R.centerOnTileSmooth = function (idx) {
    var st = LC.state; if (!st || !st.tiles[idx]) return;
    var c = centerOf(st.tiles[idx]); R.centerOnBaseSmooth(c.x, c.y);
  };

  // ---------- 提示框 ----------
  function riverSummary(st, idx) {
    var lv = 0;
    M.neighborsOfTile(st, idx).forEach(function (nb) { var r = G.riverBetween(st, idx, nb); if (r > lv) lv = r; });
    return lv;
  }
  R.tileTip = function (st, idx) {
    var pcvT = st.civs[st.playerCiv];
    if (pcvT && pcvT.seen && !pcvT.seen[idx]) return '<b>未探明</b><span class="faint"> · 派军队靠近以揭开迷雾</span>';
    var t = st.tiles[idx], ter = C.TERRAIN[t.terrain], y = ter.yields;
    var out = [];
    out.push('<b>' + ter.name + '</b>' + (t.feature ? ' · <span style="color:' + (C.FEATURES[t.feature] ? C.FEATURES[t.feature].color : '#fff') + '">' + esc(C.FEATURES[t.feature] ? C.FEATURES[t.feature].name : t.feature) + '</span>' : ''));
    if (t.owner !== null) {
      var c = st.civs[t.owner];
      if (c) out.push('<span class="dot" style="background:' + c.color + ';display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:4px"></span>' + esc(c.name) + ' · 领地');
    } else if (ter.pass) out.push('无主之地');
    if (t.owner !== null) {
      var featY = t.feature && C.FEATURES[t.feature] && C.FEATURES[t.feature].tileYield;
      var fy = featY || {};
      out.push('产出：粮 ' + (y.food + (fy.food || 0)) + ' · 产 ' + (y.prod + (fy.prod || 0)) + ' · 金 ' + (y.gold + (fy.gold || 0)) + (fy.sci ? ' · 研 ' + fy.sci : ''));
    }
    if (C.TERRAIN_COMBAT_NOTE[t.terrain]) out.push('<span class="faint">' + esc(C.TERRAIN_COMBAT_NOTE[t.terrain]) + '</span>');
    if (ter.pass) out.push('<span class="faint">行军消耗 ' + ter.move + '</span>');
    var rs = riverSummary(st, idx);
    if (rs) out.push((rs === 2 ? '<span style="color:#9ad0f5">濒临大河</span>（无渡口不可渡）' : '<span style="color:#9ad0f5">濒临小河</span>（可涉渡）') + (t.feature === 'ford' ? ' · <b>渡口</b>' : ''));
    if (t.feature && C.FEATURES[t.feature]) out.push('<span class="small">' + esc(C.FEATURES[t.feature].desc) + '</span>');
    if (t.road) out.push('<span class="faint">驰道：进入此格少耗 1 行军力</span>');
    if (t.improvement && C.IMPROVEMENTS[t.improvement]) out.push('改良：<b>' + esc(C.IMPROVEMENTS[t.improvement].name) + '</b> · ' + esc(C.IMPROVEMENTS[t.improvement].desc));
    var center = G.cityCenterAt(st, idx);
    if (center) {
      var oc = st.civs[center.owner];
      out.push('城邑 <b>' + esc(center.name) + '</b> · ' + esc(oc ? oc.name : '?') + (center.capital ? '（都城）' : '') + ' · 人口 ' + center.pop + ' · 城防 ' + Math.round(center.hp) + '/' + center.maxHp);
    } else if (t.cityId) {
      var tc = G.getCity(st, t.cityId);
      if (tc) out.push('属 ' + esc(tc.name) + ' 之邑地');
    }
    var armies = G.armiesAt(st, idx);
    if (armies.length) {
      armies.slice(0, 4).forEach(function (a) {
        var nm = a.owner === -1 ? '流寇' : (st.civs[a.owner] ? st.civs[a.owner].name : '?');
        out.push((a.owner === -1 ? '☠ ' : '⚔ ') + esc(nm) + (a.settler ? '拓荒队' : '军 ' + a.divisions.length + ' 队') + (a.leaderId && st.chars[a.leaderId] ? '（' + esc(st.chars[a.leaderId].name) + '）' : ''));
      });
      if (armies.length > 4) out.push('……另有 ' + (armies.length - 4) + ' 支');
    }
    if (ter.settle && t.owner === null && !center) out.push('<span class="small" style="color:#8fb27e">可建城（需无主且距他城≥3格）</span>');
    return out.join('<br>');
  };

  R.schedule = function () {
    if (R.raf) return;
    R.raf = requestAnimationFrame(function () { R.raf = 0; try { R.draw(); } catch (e) { console.error(e); } });
  };

  // ---------- 绘制辅助 ----------
  function hexPath(ctx, cx, cy, S) {
    ctx.beginPath();
    for (var i = 0; i < 6; i++) {
      var a = Math.PI / 180 * (-90 + 60 * i);
      var x = cx + S * Math.cos(a), y = cy + S * Math.sin(a);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }
  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawDetail(ctx, terrain, cx, cy, S) {
    ctx.save();
    ctx.lineWidth = Math.max(1, S * 0.035);
    ctx.lineCap = 'round';
    if (terrain === 'forest') {
      ctx.fillStyle = 'rgba(28, 58, 34, 0.55)';
      for (var i = 0; i < 3; i++) {
        var tx = cx + (i - 1) * S * 0.24, ty = cy + S * 0.16 - (i === 1 ? S * 0.08 : 0);
        var r = S * 0.16;
        ctx.beginPath();
        ctx.moveTo(tx, ty - r * 1.5); ctx.lineTo(tx + r, ty); ctx.lineTo(tx - r, ty); ctx.closePath(); ctx.fill();
        ctx.fillRect(tx - S * 0.025, ty, S * 0.05, S * 0.1);
      }
    } else if (terrain === 'hills') {
      ctx.strokeStyle = 'rgba(66, 52, 30, 0.55)';
      for (var k = 0; k < 2; k++) {
        var hx = cx + (k - 0.5) * S * 0.34, hy = cy + S * 0.16;
        ctx.beginPath(); ctx.arc(hx, hy, S * (0.24 - k * 0.03), Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      }
    } else if (terrain === 'mountain') {
      ctx.fillStyle = 'rgba(70, 74, 82, 0.9)';
      ctx.beginPath(); ctx.moveTo(cx - S * 0.40, cy + S * 0.26); ctx.lineTo(cx - S * 0.08, cy - S * 0.30); ctx.lineTo(cx + S * 0.26, cy + S * 0.26); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx + S * 0.02, cy + S * 0.26); ctx.lineTo(cx + S * 0.26, cy - S * 0.16); ctx.lineTo(cx + S * 0.48, cy + S * 0.26); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(235, 240, 245, 0.8)';
      ctx.beginPath(); ctx.moveTo(cx - S * 0.08, cy - S * 0.30); ctx.lineTo(cx - S * 0.18, cy - S * 0.12); ctx.lineTo(cx - S * 0.04, cy - S * 0.16); ctx.lineTo(cx + S * 0.06, cy - S * 0.12); ctx.closePath(); ctx.fill();
    } else if (terrain === 'pass') {
      // 关隘：两山夹一关门
      ctx.fillStyle = 'rgba(62, 66, 74, 0.9)';
      ctx.beginPath(); ctx.moveTo(cx - S * 0.46, cy + S * 0.26); ctx.lineTo(cx - S * 0.20, cy - S * 0.24); ctx.lineTo(cx - S * 0.02, cy + S * 0.26); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx + S * 0.02, cy + S * 0.26); ctx.lineTo(cx + S * 0.20, cy - S * 0.24); ctx.lineTo(cx + S * 0.46, cy + S * 0.26); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(25, 30, 36, 0.9)'; ctx.fillRect(cx - S * 0.09, cy - S * 0.02, S * 0.18, S * 0.28);
      ctx.fillStyle = 'rgba(220, 190, 120, 0.8)'; ctx.fillRect(cx - S * 0.14, cy - S * 0.06, S * 0.28, S * 0.06);
    } else if (terrain === 'desert') {
      ctx.fillStyle = 'rgba(120, 94, 45, 0.5)';
      for (var d = 0; d < 4; d++) {
        ctx.beginPath(); ctx.arc(cx + (d - 1.5) * S * 0.2, cy + ((d % 2) ? S * 0.12 : -S * 0.06), S * 0.045, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(150, 120, 60, 0.45)';
      ctx.beginPath(); ctx.moveTo(cx - S * 0.3, cy + S * 0.24); ctx.quadraticCurveTo(cx, cy + S * 0.12, cx + S * 0.32, cy + S * 0.26); ctx.stroke();
    } else if (terrain === 'desert_plains') {
      // 沙漠平原：干草与沙点混合，和普通平原的草纹、荒漠的纯沙丘区分
      ctx.strokeStyle = 'rgba(120, 96, 50, 0.42)';
      ctx.fillStyle = 'rgba(135, 108, 55, 0.34)';
      for (var dp = 0; dp < 4; dp++) {
        var dpx = cx + (dp - 1.5) * S * 0.2, dpy = cy + S * 0.18;
        ctx.beginPath(); ctx.moveTo(dpx, dpy); ctx.lineTo(dpx - S * 0.03, dpy - S * 0.10); ctx.moveTo(dpx, dpy); ctx.lineTo(dpx + S * 0.04, dpy - S * 0.09); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx + (dp - 1.5) * S * 0.16, cy - S * 0.08, S * 0.035, 0, Math.PI * 2); ctx.fill();
      }
    } else if (terrain === 'grassland' || terrain === 'plains') {
      ctx.strokeStyle = terrain === 'grassland' ? 'rgba(52, 90, 44, 0.45)' : 'rgba(95, 88, 42, 0.4)';
      for (var g = 0; g < 4; g++) {
        var gx = cx + (g - 1.5) * S * 0.18, gy = cy + S * 0.2;
        ctx.beginPath();
        if (terrain === 'grassland') { ctx.moveTo(gx, gy); ctx.lineTo(gx - S * 0.035, gy - S * 0.12); ctx.moveTo(gx, gy); ctx.lineTo(gx + S * 0.045, gy - S * 0.1); }
        else { ctx.moveTo(gx - S * 0.06, gy - S * 0.02); ctx.lineTo(gx + S * 0.06, gy - S * 0.02); }
        ctx.stroke();
      }
    } else if (terrain === 'tundra') {
      ctx.strokeStyle = 'rgba(70, 86, 96, 0.45)';
      for (var u = 0; u < 3; u++) {
        var ux = cx + (u - 1) * S * 0.24, uy = cy + S * 0.16;
        ctx.beginPath(); ctx.moveTo(ux - S * 0.06, uy); ctx.lineTo(ux + S * 0.06, uy); ctx.moveTo(ux, uy - S * 0.06); ctx.lineTo(ux, uy + S * 0.06); ctx.stroke();
      }
    } else if (terrain === 'coast') {
      ctx.strokeStyle = 'rgba(190, 220, 240, 0.32)';
      ctx.beginPath(); ctx.moveTo(cx - S * 0.3, cy + S * 0.08); ctx.quadraticCurveTo(cx - S * 0.15, cy - S * 0.06, cx, cy + S * 0.08); ctx.quadraticCurveTo(cx + S * 0.15, cy + S * 0.2, cx + S * 0.3, cy + S * 0.06); ctx.stroke();
    } else if (terrain === 'ocean') {
      ctx.strokeStyle = 'rgba(150, 190, 220, 0.10)';
      ctx.beginPath(); ctx.moveTo(cx - S * 0.25, cy); ctx.quadraticCurveTo(cx - S * 0.1, cy - S * 0.07, cx + S * 0.02, cy); ctx.stroke();
    }
    ctx.restore();
  }

  // 河流：沿两格共用的边绘制
  function drawRivers(ctx, st) {
    if (!st.riverEdges) return;
    var S = R.S;
    Object.keys(st.riverEdges).forEach(function (ek) {
      var lvl = st.riverEdges[ek]; var parts = ek.split('-');
      var ta = st.tiles[Number(parts[0])], tb = st.tiles[Number(parts[1])];
      if (!ta || !tb) return;
      if (ta.terrain === 'river' && tb.terrain === 'river') return;
      var a = centerOf(ta), b = centerOf(tb);
      var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      var dx = b.x - a.x, dy = b.y - a.y, len = Math.sqrt(dx * dx + dy * dy) || 1;
      var ux = -dy / len, uy = dx / len;
      var bulge = (LC.Rng.hashStr(ek) % 9 - 4) / 40; // 轻微弯曲
      var half = S * 0.5;
      var x1 = mx - ux * half, y1 = my - uy * half, x2 = mx + ux * half, y2 = my + uy * half;
      var cxp = mx + (dx / len) * S * bulge * 2, cyp = my + (dy / len) * S * bulge * 2;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(cxp, cyp, x2, y2);
      ctx.lineWidth = Math.max(2, S * (lvl === 2 ? 0.20 : 0.11));
      ctx.strokeStyle = lvl === 2 ? 'rgba(42, 104, 152, 0.95)' : 'rgba(86, 150, 196, 0.9)';
      ctx.stroke();
      if (lvl === 2) {
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(cxp, cyp, x2, y2);
        ctx.lineWidth = Math.max(1, S * 0.07); ctx.strokeStyle = 'rgba(150, 205, 240, 0.55)'; ctx.stroke();
      }
      ctx.restore();
    });
  }

  function drawImprovement(ctx, t, cx, cy, S) {
    var imp = C.IMPROVEMENTS[t.improvement]; if (!imp) return;
    var size = Math.max(S * 0.36, 17 / R.zoom);
    var x = cx - S * 0.40, y = cy + S * 0.30;
    roundRect(ctx, x - size / 2, y - size / 2, size, size, size * 0.25);
    ctx.fillStyle = 'rgba(10, 16, 22, 0.78)'; ctx.fill();
    ctx.lineWidth = Math.max(1 / R.zoom, S * 0.03); ctx.strokeStyle = 'rgba(220, 200, 150, 0.7)'; ctx.stroke();
    var fs = size * 0.62;
    ctx.font = '700 ' + fs.toFixed(1) + 'px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.fillStyle = '#ecd9b0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(imp.glyph, x, y + fs * 0.04);
  }
  // 驰道（连接相邻有路格或城邑）与桥（横跨河段）
  function drawRoadsAndBridges(ctx, st) {
    var S = R.S;
    ctx.save(); ctx.lineCap = 'round';
    var isolated = [];
    for (var i = 0; i < st.tiles.length; i++) {
      var t = st.tiles[i]; if (!t.road) continue;
      var a = centerOf(t), linked = false;
      M.neighborsOfTile(st, i).forEach(function (nb) {
        var nt = st.tiles[nb];
        if (!nt.road && !G.cityCenterAt(st, nb)) return;
        linked = true;
        if (nt.road && nb < i) return; // 两格都是路时只从编号小的一端画一次，避免叠线
        var b = centerOf(nt);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
        ctx.lineWidth = Math.max(2.2, S * 0.15); ctx.strokeStyle = 'rgba(28, 20, 12, 0.55)'; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
        ctx.lineWidth = Math.max(1.4, S * 0.085); ctx.strokeStyle = 'rgba(232, 196, 137, 0.9)'; ctx.stroke();
      });
      if (!linked && !G.cityCenterAt(st, i)) isolated.push(i);
    }
    // 孤立修一格路时给一个「道」标记，避免修完在地图上完全看不出
    isolated.forEach(function (idx) {
      var t2 = st.tiles[idx], c = centerOf(t2);
      var size = Math.max(S * 0.32, 16 / R.zoom);
      var x = c.x + S * 0.40, y = c.y + S * 0.30;
      roundRect(ctx, x - size / 2, y - size / 2, size, size, size * 0.25);
      ctx.fillStyle = 'rgba(10, 16, 22, 0.82)'; ctx.fill();
      ctx.lineWidth = Math.max(1.1 / R.zoom, S * 0.04); ctx.strokeStyle = 'rgba(232, 196, 137, 0.9)'; ctx.stroke();
      var fs = size * 0.62;
      ctx.font = '700 ' + fs.toFixed(1) + 'px "Microsoft YaHei", "PingFang SC", sans-serif';
      ctx.fillStyle = '#ecd9b0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('道', x, y + fs * 0.04);
    });
    if (st.bridgeEdges) Object.keys(st.bridgeEdges).forEach(function (ek) {
      var parts = ek.split('-'), ta = st.tiles[Number(parts[0])], tb = st.tiles[Number(parts[1])];
      if (!ta || !tb) return;
      var a = centerOf(ta), b = centerOf(tb);
      var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      var dx = b.x - a.x, dy = b.y - a.y, len = Math.sqrt(dx * dx + dy * dy) || 1;
      var ux = dx / len, uy = dy / len;
      ctx.beginPath(); ctx.moveTo(mx - ux * S * 0.36, my - uy * S * 0.36); ctx.lineTo(mx + ux * S * 0.36, my + uy * S * 0.36);
      ctx.lineWidth = Math.max(2.5, S * 0.17); ctx.strokeStyle = 'rgba(30, 24, 16, 0.75)'; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(mx - ux * S * 0.34, my - uy * S * 0.34); ctx.lineTo(mx + ux * S * 0.34, my + uy * S * 0.34);
      ctx.lineWidth = Math.max(1.6, S * 0.11); ctx.strokeStyle = '#d9b27c'; ctx.stroke();
    });
    ctx.restore();
  }
  function drawFeature(ctx, st, t, cx, cy, S) {
    if (!t.feature || !C.FEATURES[t.feature]) return;
    var f = C.FEATURES[t.feature];
    var effS = S * R.zoom;
    var size = Math.max(S * 0.42, 20 / R.zoom);
    var x = cx - S * 0.42, y = cy - S * 0.40;
    roundRect(ctx, x - size / 2, y - size / 2, size, size, size * 0.25);
    ctx.fillStyle = 'rgba(10, 16, 22, 0.82)'; ctx.fill();
    ctx.shadowColor = f.color; ctx.shadowBlur = 7;
    ctx.lineWidth = Math.max(1.2 / R.zoom, S * 0.045); ctx.strokeStyle = f.color; ctx.stroke();
    ctx.shadowBlur = 0;
    var fs = size * 0.64;
    ctx.font = '700 ' + fs.toFixed(1) + 'px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.fillStyle = f.color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(f.glyph, x, y + fs * 0.04);
  }

  function drawCity(ctx, st, city, cx, cy, S) {
    var oc = st.civs[city.owner]; if (!oc) return;
    var col = oc.color, z = R.zoom;
    var effS = S * z;
    var r = Math.max(S * 0.2, 6.5 / z);
    var iy = cy - S * 0.05;
    ctx.beginPath(); ctx.arc(cx, iy, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(10, 16, 22, 0.92)'; ctx.fill();
    ctx.lineWidth = Math.max(1.5 / z, S * 0.05); ctx.strokeStyle = col; ctx.stroke();
    var k = r / (S * 0.21);
    ctx.fillStyle = shade(col, 0.12);
    ctx.fillRect(cx - S * 0.09 * k, iy - S * 0.07 * k, S * 0.18 * k, S * 0.17 * k);
    ctx.fillRect(cx - S * 0.12 * k, iy - S * 0.1 * k, S * 0.05 * k, S * 0.07 * k);
    ctx.fillRect(cx - S * 0.025 * k, iy - S * 0.1 * k, S * 0.05 * k, S * 0.07 * k);
    ctx.fillRect(cx + S * 0.07 * k, iy - S * 0.1 * k, S * 0.05 * k, S * 0.07 * k);
    ctx.fillStyle = 'rgba(8, 12, 16, 0.85)';
    ctx.fillRect(cx - S * 0.03 * k, iy + S * 0.03 * k, S * 0.06 * k, S * 0.07 * k);
    if (city.capital) {
      ctx.strokeStyle = '#f0d38c'; ctx.lineWidth = Math.max(1 / z, S * 0.028);
      ctx.beginPath(); ctx.moveTo(cx + S * 0.1 * k, iy - S * 0.08 * k); ctx.lineTo(cx + S * 0.1 * k, iy - S * 0.26 * k); ctx.stroke();
      ctx.fillStyle = '#f0d38c';
      ctx.beginPath(); ctx.moveTo(cx + S * 0.1 * k, iy - S * 0.26 * k); ctx.lineTo(cx + S * 0.24 * k, iy - S * 0.21 * k); ctx.lineTo(cx + S * 0.1 * k, iy - S * 0.16 * k); ctx.closePath(); ctx.fill();
    }
    if (city.hp < city.maxHp - 0.5) {
      var bw = S * 0.66, bh = Math.max(2.5 / z, S * 0.075);
      var bx = cx - bw / 2, by = cy + S * 0.2;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.6)'; ctx.fillRect(bx, by, bw, bh);
      var pct = Math.max(0, Math.min(1, city.hp / city.maxHp));
      ctx.fillStyle = pct > 0.55 ? '#8fc47a' : (pct > 0.25 ? '#d9b45b' : '#e07a62');
      ctx.fillRect(bx, by, bw * pct, bh);
    }
    // 名称牌
    var fs = clamp(effS * 0.30, 9.5, 15) / z;
    ctx.font = '600 ' + fs + 'px "Microsoft YaHei", "PingFang SC", sans-serif';
    var label = city.name + ' ' + city.pop;
    var tw = ctx.measureText(label).width;
    var lw = tw + 10 / z, lh = fs + 5 / z;
    var lx = cx - lw / 2, ly = cy + S * 0.30;
    roundRect(ctx, lx, ly, lw, lh, 4 / z);
    ctx.fillStyle = 'rgba(7, 11, 16, 0.8)'; ctx.fill();
    ctx.strokeStyle = rgba(col, 0.55); ctx.lineWidth = 1 / z; ctx.stroke();
    ctx.fillStyle = '#f0e8d6'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, ly + lh / 2 + fs * 0.04);
  }

  function drawArmy(ctx, st, army, cx, cy, S, selected) {
    var col = civColor(st, army.owner), z = R.zoom;
    var r = Math.max(S * 0.2, 9.5 / z);
    // 己方尚有行动力的单位：金色圆环 + 柔光 + 右上小亮点（区别于选中态的米白细环）
    var ready = army.owner === st.playerCiv && army.mp > 0;
    var hr = r + Math.max(7 / z, S * 0.16);
    if (ready) {
      ctx.save();
      var hg = ctx.createRadialGradient(cx, cy, r * 0.7, cx, cy, hr + 4 / z);
      hg.addColorStop(0, 'rgba(255, 208, 74, 0)');
      hg.addColorStop(0.72, 'rgba(255, 208, 74, 0.42)');
      hg.addColorStop(1, 'rgba(255, 208, 74, 0)');
      ctx.fillStyle = hg;
      ctx.beginPath(); ctx.arc(cx, cy, hr + 4 / z, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx, cy, hr, 0, Math.PI * 2);
      ctx.lineWidth = Math.max(2.2 / z, S * 0.075);
      ctx.strokeStyle = '#ffd24d';
      ctx.shadowColor = 'rgba(255, 190, 40, 0.95)';
      ctx.shadowBlur = Math.min(14, 6 / z + S * 0.12);
      ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = army.fleet ? (army.owner === -1 ? '#2b3f55' : shade(col, 0.08)) : (army.owner === -1 ? '#3f444d' : shade(col, -0.05)); ctx.fill();
    ctx.lineWidth = 2 / z; ctx.strokeStyle = 'rgba(6, 10, 14, 0.85)'; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r - 1.5 / z, 0, Math.PI * 2);
    ctx.lineWidth = 1.2 / z; ctx.strokeStyle = army.owner === -1 ? 'rgba(220,120,100,0.7)' : 'rgba(255,255,255,0.55)'; ctx.stroke();
    if (selected) {
      ctx.beginPath(); ctx.arc(cx, cy, r + 4 / z, 0, Math.PI * 2);
      ctx.lineWidth = 2.6 / z; ctx.strokeStyle = '#f6e3ae'; ctx.stroke();
    }
    var fleetGlyph = null;
    if (army.fleet) {
      var hasWar = false, hasTr = false;
      army.divisions.forEach(function (dd) {
        var tp = G.getTemplate(st, dd.tpl);
        if (tp && tp.comp) { if ((tp.comp.warship || 0) > 0) hasWar = true; if ((tp.comp.transport || 0) > 0) hasTr = true; }
      });
      fleetGlyph = hasWar && hasTr ? '师' : (hasWar ? '舰' : '运');
    }
    var txt = army.fleet ? fleetGlyph : (army.settler ? (army.engineer ? '工' : '垦') : (army.owner === -1 ? '寇' : String(army.divisions.length)));
    ctx.font = '700 ' + Math.max(10, r * 0.95) + 'px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#fff8e8'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(txt, cx, cy + 0.5 / z);
    if (army.leaderId && st.chars[army.leaderId]) {
      var lc = st.chars[army.leaderId];
      if (st.civs[lc.civId] && st.civs[lc.civId].rulerId === lc.id) {
        ctx.fillStyle = '#f6e3ae'; ctx.font = '700 ' + Math.max(9, r * 0.85) + 'px sans-serif';
        ctx.fillText('★', cx + r * 0.85, cy - r * 0.8);
      }
    }
    if (ready) {
      var dx = cx + hr * 0.72, dy = cy - hr * 0.72;
      var dr = Math.max(1.8 / z, S * 0.055);
      ctx.beginPath(); ctx.arc(dx, dy, dr, 0, Math.PI * 2);
      ctx.fillStyle = '#ffe27a'; ctx.fill();
      ctx.lineWidth = Math.max(1 / z, S * 0.02); ctx.strokeStyle = 'rgba(60, 40, 6, 0.9)'; ctx.stroke();
    }
  }


  // ---------- 0.7.9 迷雾：未探明 = 羊皮纸 + 手绘国旗与古地图装饰；已探明无视野 = 褪色氧化；视野内 = 原色 ----------
  var FOG = { img: null, pattern: null, deco: null, failed: false };
  var FOG_INK = '#4e3d28';
  var FOG_FLAG_COLS = ['#a85f48', '#54788f', '#b89246', '#73895a', '#8a6b93', '#9a5f6a'];
  var FOG_TEX_SCALE = 0.62;   // 底纹 768px → 世界坐标约 476px（约 30 格宽），随地图一起平移缩放

  function fogRng(str) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return function () {
      h = (h + 0x6D2B79F5) >>> 0;
      var t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function fogPattern(ctx) {
    var A = window.LCFogAssets;
    if (!A || !A.parchment || FOG.failed) return null;
    if (!FOG.img) {
      FOG.img = new Image();
      FOG.img.onload = function () { FOG.pattern = null; if (R.schedule) R.schedule(); };
      FOG.img.onerror = function () { FOG.failed = true; };
      FOG.img.src = A.parchment;
      return null;
    }
    if (!FOG.img.complete || !FOG.img.naturalWidth) return null;
    if (!FOG.pattern) {
      var pat = ctx.createPattern(FOG.img, 'repeat');
      if (pat && pat.setTransform) { try { pat.setTransform(new DOMMatrix([FOG_TEX_SCALE, 0, 0, FOG_TEX_SCALE, 0, 0])); } catch (e) { } }
      FOG.pattern = pat;
    }
    return FOG.pattern;
  }
  function fogHexPath(ctx, cx, cy, rad) {
    for (var i = 0; i < 6; i++) {
      var a = Math.PI / 180 * (-90 + 60 * i);
      var x = cx + rad * Math.cos(a), y = cy + rad * Math.sin(a);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }
  function fogHexInto(p, x, y, rad) {
    for (var i = 0; i < 6; i++) {
      var a = Math.PI / 180 * (-90 + 60 * i);
      var px = x + rad * Math.cos(a), py = y + rad * Math.sin(a);
      if (i === 0) p.moveTo(px, py); else p.lineTo(px, py);
    }
    p.closePath();
  }

  // ----- 平涂手绘小旗：旗面写国名 -----
  function fogFlag(ctx, S, x, y, name, ci, tilt, sc) {
    var col = FOG_FLAG_COLS[ci % FOG_FLAG_COLS.length];
    var poleH = 5.6 * S * sc, bh = 1.95 * S * sc;
    var lw = Math.max(1.1, S * 0.10 * sc);
    ctx.save();
    ctx.translate(x, y);
    var tx = tilt * 0.14 * poleH;
    ctx.lineCap = 'round';
    ctx.strokeStyle = FOG_INK; ctx.lineWidth = Math.max(1.2, S * 0.16 * sc);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(tx, -poleH); ctx.stroke();
    ctx.fillStyle = FOG_INK;
    ctx.beginPath(); ctx.arc(tx, -poleH, Math.max(1.1, S * 0.13 * sc), 0, Math.PI * 2); ctx.fill();
    // 旗面：宽度随字数（国名多为 2 字）
    var n = Math.max(1, name.length);
    var bw = (n * 1.45 + 1.1) * S * sc;
    var bx = tx + S * 0.10, by = -poleH + S * 0.30;
    var wave = S * 0.26 * sc;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + bw * 0.58, by + wave * 0.45);
    ctx.quadraticCurveTo(bx + bw * 0.84, by - wave, bx + bw, by + wave * 0.1);
    ctx.lineTo(bx + bw, by + bh + wave * 0.1);
    ctx.lineTo(bx + bw * 0.58, by + bh + wave * 0.45);
    ctx.quadraticCurveTo(bx + bw * 0.30, by + bh - wave, bx, by + bh);
    ctx.closePath();
    ctx.fillStyle = col; ctx.fill();
    ctx.lineWidth = lw; ctx.strokeStyle = FOG_INK; ctx.stroke();
    ctx.fillStyle = '#2f2416';
    ctx.font = '700 ' + (bh * 0.62) + 'px "Noto Serif SC","Songti SC","STSong","SimSun",serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(name, bx + bw * 0.5, by + bh * 0.54 + wave * 0.22);
    ctx.restore();
  }

  // ----- 古地图装饰：罗盘、帆船、山峦、树林、水波 -----
  function fogCompass(ctx, S, x, y, sc, rot) {
    var r = 3.0 * S * sc, lw = Math.max(1, S * 0.10 * sc);
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0);
    ctx.lineCap = 'butt';
    ctx.strokeStyle = FOG_INK; ctx.lineWidth = lw;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.70, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    for (var i = 0; i < 16; i++) {
      var a = i * Math.PI / 8;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); ctx.stroke();
    }
    for (var k = 0; k < 8; k++) {
      var a1 = k * Math.PI / 4, long = (k % 2 === 0) ? r * 0.80 : r * 0.42;
      var px = Math.cos(a1), py = Math.sin(a1), qx = -py, qy = px, w = r * 0.13;
      ctx.beginPath(); ctx.moveTo(px * long, py * long); ctx.lineTo(qx * w, qy * w); ctx.lineTo(0, 0); ctx.closePath(); ctx.fillStyle = (k % 4 === 0) ? FOG_INK : 'rgba(168,95,72,0.85)'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(px * long, py * long); ctx.lineTo(-qx * w, -qy * w); ctx.lineTo(0, 0); ctx.closePath(); ctx.fillStyle = 'rgba(244,236,214,0.9)'; ctx.fill();
    }
    ctx.beginPath(); ctx.arc(0, 0, r * 0.10, 0, Math.PI * 2); ctx.fillStyle = FOG_INK; ctx.fill();
    ctx.fillStyle = FOG_INK; ctx.font = '700 ' + (S * 0.95 * sc) + 'px "Noto Serif SC","Songti SC","SimSun",serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('北', 0, -r * 1.24);
    ctx.restore();
  }
  function fogShip(ctx, S, x, y, sc, flip) {
    ctx.save(); ctx.translate(x, y); if (flip) ctx.scale(-1, 1); ctx.scale(sc, sc);
    var lw = Math.max(1, S * 0.12);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-S * 1.95, 0); ctx.quadraticCurveTo(-S * 1.35, S * 0.72, 0, S * 0.72);
    ctx.quadraticCurveTo(S * 1.35, S * 0.72, S * 2.05, 0); ctx.closePath();
    ctx.fillStyle = '#9a6a45'; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = FOG_INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -S * 2.85); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(S * 0.12, -S * 2.66); ctx.quadraticCurveTo(S * 1.42, -S * 1.72, S * 0.12, -S * 0.55); ctx.closePath();
    ctx.fillStyle = '#efe3c4'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-S * 0.12, -S * 2.40); ctx.quadraticCurveTo(-S * 1.02, -S * 1.60, -S * 0.12, -S * 0.60); ctx.closePath();
    ctx.fillStyle = '#e7d9b8'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -S * 2.80); ctx.lineTo(S * 0.72, -S * 2.56); ctx.lineTo(0, -S * 2.36); ctx.closePath(); ctx.fillStyle = '#a85f48'; ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  function fogMtn(ctx, S, x, y, sc) {
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
    var peaks = [[-2.0, 0.25, 0.78, 1.45], [-0.75, 0, 0.85, 2.05], [0.65, 0.1, 0.78, 1.75], [1.85, 0.25, 0.62, 1.25]];
    for (var i = 0; i < peaks.length; i++) {
      var p = peaks[i], px = p[0] * S, pb = p[1] * S + S * 0.55, hw = p[2] * S * 0.62, hh = p[3] * S;
      ctx.beginPath(); ctx.moveTo(px - hw, pb); ctx.lineTo(px, pb - hh); ctx.lineTo(px + hw, pb); ctx.closePath();
      ctx.fillStyle = '#e9dcbb'; ctx.fill();
      ctx.lineWidth = Math.max(1, S * 0.11); ctx.strokeStyle = FOG_INK; ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.moveTo(px, pb - hh); ctx.lineTo(px + hw, pb); ctx.lineTo(px + hw * 0.1, pb); ctx.closePath(); ctx.clip();
      ctx.strokeStyle = 'rgba(78,61,40,0.42)'; ctx.lineWidth = Math.max(0.8, S * 0.07);
      for (var k = -3; k <= 3; k++) { ctx.beginPath(); ctx.moveTo(px - hw * 0.3, pb - hh * (k / 4)); ctx.lineTo(px + hw * 1.1, pb - hh * (k / 4) + hw * 0.7); ctx.stroke(); }
      ctx.restore();
    }
    ctx.restore();
  }
  function fogTrees(ctx, S, x, y, sc) {
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
    ctx.lineCap = 'round';
    var spots = [[-0.95, 0.18], [0.02, -0.16], [0.98, 0.15]];
    for (var i = 0; i < spots.length; i++) {
      var tx = spots[i][0] * S, ty = spots[i][1] * S;
      ctx.strokeStyle = FOG_INK; ctx.lineWidth = Math.max(1, S * 0.12);
      ctx.beginPath(); ctx.moveTo(tx, ty + S * 0.95); ctx.lineTo(tx, ty + S * 0.32); ctx.stroke();
      ctx.beginPath(); ctx.arc(tx, ty - S * 0.08, S * 0.52, 0, Math.PI * 2); ctx.fillStyle = '#7f9460'; ctx.fill();
      ctx.lineWidth = Math.max(0.9, S * 0.09); ctx.stroke();
      ctx.beginPath(); ctx.arc(tx - S * 0.3, ty + S * 0.22, S * 0.30, 0, Math.PI * 2); ctx.fillStyle = '#738a56'; ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
  function fogWaves(ctx, S, x, y, sc) {
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
    ctx.strokeStyle = 'rgba(88,120,140,0.75)'; ctx.lineWidth = Math.max(1, S * 0.11); ctx.lineCap = 'round';
    for (var r = 0; r < 3; r++) {
      var yy = r * S * 0.62;
      ctx.beginPath();
      for (var k = 0; k < 3; k++) { var bx = (k - 1) * S * 0.95; ctx.moveTo(bx - S * 0.38, yy); ctx.quadraticCurveTo(bx, yy - S * 0.24, bx + S * 0.38, yy); }
      ctx.stroke();
    }
    ctx.restore();
  }

  function fogDecoEnsure(st, pcivF) {
    var key = String(st.seed || '') + '|' + st.tiles.length + '|' + st.cols + 'x' + st.rows;
    if (FOG.deco && FOG.deco.key === key) return FOG.deco;
    var rnd = fogRng('fogdeco:' + key);
    var unseen = [], land = [], sea = [];
    for (var i = 0; i < st.tiles.length; i++) {
      if (pcivF.seen[i]) continue;
      unseen.push(i);
      var tt = st.tiles[i].terrain;
      if (tt === 'ocean' || tt === 'coast' || tt === 'lake') sea.push(i);
      else if (C.TERRAIN[tt].pass) land.push(i);
    }
    var used = {};
    function pick(arr) {
      if (!arr.length) return -1;
      for (var k = 0; k < 30; k++) { var t = arr[Math.floor(rnd() * arr.length)]; if (!used[t]) { used[t] = 1; return t; } }
      return arr[Math.floor(rnd() * arr.length)];
    }
    // 国名：从国名池随机挑几个（纯装饰，不代表真实位置）
    var pool = (C.NAMES && C.NAMES.stateNames) ? C.NAMES.stateNames : [];
    var flagN = Math.max(4, Math.min(8, Math.round(unseen.length / 380)));
    var names = [], guard = 0;
    while (names.length < flagN && names.length < pool.length && guard++ < 200) { var nm = pool[Math.floor(rnd() * pool.length)]; if (names.indexOf(nm) < 0) names.push(nm); }
    var flags = [];
    for (var fi = 0; fi < names.length; fi++) {
      var ft = pick(land.length ? land : unseen); if (ft < 0) continue;
      flags.push({ tile: ft, name: names[fi], ci: Math.floor(rnd() * FOG_FLAG_COLS.length), tilt: (rnd() * 2 - 1), sc: 0.92 + rnd() * 0.32 });
    }
    var items = [], n = unseen.length, t2;
    var cmpN = 1 + Math.round(n / 2200);
    for (i = 0; i < cmpN; i++) { t2 = pick(sea.length ? sea : unseen); if (t2 >= 0) items.push({ kind: 'compass', tile: t2, sc: 0.92 + rnd() * 0.22, rot: (rnd() * 2 - 1) * 0.28 }); }
    var shipN = 2 + Math.round(n / 1100);
    for (i = 0; i < shipN; i++) { t2 = pick(sea.length ? sea : unseen); if (t2 >= 0) items.push({ kind: 'ship', tile: t2, sc: 0.85 + rnd() * 0.35, flip: rnd() < 0.5 }); }
    var mtnN = 2 + Math.round(n / 800);
    for (i = 0; i < mtnN; i++) { t2 = pick(land.length ? land : unseen); if (t2 >= 0) items.push({ kind: 'mtn', tile: t2, sc: 0.88 + rnd() * 0.3 }); }
    var treeN = 3 + Math.round(n / 520);
    for (i = 0; i < treeN; i++) { t2 = pick(land.length ? land : unseen); if (t2 >= 0) items.push({ kind: 'trees', tile: t2, sc: 0.82 + rnd() * 0.3 }); }
    var waveN = 3 + Math.round(n / 700);
    for (i = 0; i < waveN; i++) { t2 = pick(sea.length ? sea : unseen); if (t2 >= 0) items.push({ kind: 'waves', tile: t2, sc: 0.85 + rnd() * 0.3 }); }
    FOG.deco = { key: key, flags: flags, items: items };
    return FOG.deco;
  }

  function drawFogAtmosphere(ctx, st, S, pcivF) {
    if (!pcivF || !pcivF.seen) return;
    var seen = pcivF.seen, vis = pcivF.visible || {};
    var pat = fogPattern(ctx);
    var i, t, c, k;
    // A) 已探明无视野：去饱和 + 暖褐氧化罩 + 半透明纸纹（"氧化褪色"感）
    var hasFaded = false;
    for (i = 0; i < st.tiles.length; i++) if (seen[i] && !vis[i]) { hasFaded = true; break; }
    if (hasFaded) {
      ctx.save();
      ctx.globalCompositeOperation = 'saturation';
      ctx.fillStyle = 'hsl(0, 0%, 50%)';
      for (i = 0; i < st.tiles.length; i++) {
        if (!seen[i] || vis[i]) continue;
        c = centerOf(st.tiles[i]);
        ctx.beginPath(); fogHexPath(ctx, c.x, c.y, S + 0.7); ctx.fill();
      }
      ctx.restore();
      for (i = 0; i < st.tiles.length; i++) {
        if (!seen[i] || vis[i]) continue;
        c = centerOf(st.tiles[i]);
        var nbsF = M.neighborsOfTile(st, i), nbU = 0;
        for (k = 0; k < nbsF.length; k++) if (!seen[nbsF[k]]) nbU++;
        ctx.beginPath(); fogHexPath(ctx, c.x, c.y, S + 0.7);
        ctx.fillStyle = 'rgba(160,118,66,0.27)'; ctx.fill();
        if (pat) { ctx.globalAlpha = 0.19 + 0.34 * (nbU / 6); ctx.fillStyle = pat; ctx.fill(); ctx.globalAlpha = 1; }
      }
    }
    // B) 视野边缘的柔化：视野内、但贴着未探明/褪色格的格子罩一层半透明纸色（软边）
    for (i = 0; i < st.tiles.length; i++) {
      if (!vis[i]) continue;
      var nbs = M.neighborsOfTile(st, i), kn = 0;
      for (k = 0; k < nbs.length; k++) { if (!seen[nbs[k]]) kn += 1; else if (!vis[nbs[k]]) kn += 0.6; }
      if (kn <= 0) continue;
      c = centerOf(st.tiles[i]);
      ctx.save();
      ctx.globalAlpha = Math.min(0.42, 0.42 * (kn / 6));
      ctx.fillStyle = pat || '#e6dac0';
      ctx.beginPath(); fogHexPath(ctx, c.x, c.y, S + 0.7); ctx.fill();
      ctx.restore();
    }
    // C) 未探明：整块羊皮纸（略外扩盖住格缝）+ 淡格线 + 手绘装饰（裁剪在未探明区域内）
    var up = new Path2D(), any = false;
    for (i = 0; i < st.tiles.length; i++) { if (seen[i]) continue; c = centerOf(st.tiles[i]); fogHexInto(up, c.x, c.y, S + 0.8); any = true; }
    if (!any) return;
    ctx.save();
    ctx.fillStyle = pat || '#e6dac0';
    ctx.fill(up);
    ctx.strokeStyle = 'rgba(96,74,44,0.15)'; ctx.lineWidth = Math.max(0.8 / R.zoom, S * 0.022);
    for (i = 0; i < st.tiles.length; i++) {
      if (seen[i]) continue;
      c = centerOf(st.tiles[i]);
      ctx.beginPath(); fogHexPath(ctx, c.x, c.y, S - 0.3); ctx.stroke();
    }
    ctx.save();
    ctx.clip(up);
    var deco = fogDecoEnsure(st, pcivF);
    for (var di = 0; di < deco.items.length; di++) {
      var it = deco.items[di], ic = centerOf(st.tiles[it.tile]); if (!ic) continue;
      if (it.kind === 'compass') fogCompass(ctx, S, ic.x, ic.y, it.sc, it.rot);
      else if (it.kind === 'ship') fogShip(ctx, S, ic.x, ic.y + S * 0.8, it.sc, it.flip);
      else if (it.kind === 'mtn') fogMtn(ctx, S, ic.x, ic.y, it.sc);
      else if (it.kind === 'trees') fogTrees(ctx, S, ic.x, ic.y, it.sc);
      else if (it.kind === 'waves') fogWaves(ctx, S, ic.x, ic.y, it.sc);
    }
    for (var fj = 0; fj < deco.flags.length; fj++) {
      var fl = deco.flags[fj], fc = centerOf(st.tiles[fl.tile]); if (!fc) continue;
      fogFlag(ctx, S, fc.x, fc.y + S * 0.5, fl.name, fl.ci, fl.tilt, fl.sc);
    }
    ctx.restore();
    ctx.restore();
  }

  R._fogDebug = function () {
    var st = LC.state, deco = FOG.deco;
    var unseen = 0;
    if (st && st.civs && st.civs[st.playerCiv] && st.civs[st.playerCiv].seen) {
      var pv = st.civs[st.playerCiv];
      for (var i = 0; i < st.tiles.length; i++) if (!pv.seen[i]) unseen++;
    }
    return {
      hasAsset: !!(window.LCFogAssets && window.LCFogAssets.parchment),
      pattern: !!FOG.pattern, failed: FOG.failed, unseen: unseen,
      flags: deco ? deco.flags.map(function (f) { return f.name; }) : [],
      items: deco ? deco.items.length : 0
    };
  };
  R.draw = function () {
    var st = LC.state, ctx = R.ctx;
    if (!ctx) return;
    if (!R.W || !R.H) return;
    ctx.save();
    ctx.setTransform(Math.min(2, window.devicePixelRatio || 1), 0, 0, Math.min(2, window.devicePixelRatio || 1), 0, 0);
    var bg = ctx.createRadialGradient(R.W * 0.5, R.H * 0.42, 40, R.W * 0.5, R.H * 0.5, Math.max(R.W, R.H) * 0.75);
    bg.addColorStop(0, '#13222f'); bg.addColorStop(1, '#080e15');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, R.W, R.H);
    if (!st) { ctx.restore(); return; }
    if (!R.S) R.computeLayout();
    var S = R.S;
    var UI = LC.UI || { selTile: null, selCity: null, selArmy: null, reach: {}, hoverTile: -1 };
    ctx.translate(R.panX, R.panY); ctx.scale(R.zoom, R.zoom);
    var i;
    // 1 地形与领地
    for (i = 0; i < st.tiles.length; i++) {
      var t = st.tiles[i], ter = C.TERRAIN[t.terrain];
      var c = centerOf(t);
      hexPath(ctx, c.x, c.y, S - 0.5);
      ctx.fillStyle = ter.color; ctx.fill();
      if (t.owner !== null) {
        var oc = st.civs[t.owner];
        if (oc) {
          ctx.fillStyle = rgba(oc.color, 0.28); ctx.fill();
          // 斜纹：让领地归属不靠地形底色也能一眼辨认（解决蓝色靠海、绿色在森林看不清）
          ctx.save();
          hexPath(ctx, c.x, c.y, S - 0.5); ctx.clip();
          ctx.strokeStyle = rgba(oc.color, 0.42); ctx.lineWidth = Math.max(1.1 / R.zoom, S * 0.035);
          var hstep = Math.max(S * 0.30, 5 / R.zoom);
          for (var hx = -S * 1.4; hx <= S * 1.4; hx += hstep) {
            ctx.beginPath(); ctx.moveTo(c.x + hx, c.y - S); ctx.lineTo(c.x + hx + S * 1.4, c.y + S); ctx.stroke();
          }
          ctx.restore();
          hexPath(ctx, c.x, c.y, S - 0.5);
          ctx.lineWidth = Math.max(2 / R.zoom, S * 0.06); ctx.strokeStyle = rgba(oc.color, 0.95); ctx.stroke();
        }
      }
      ctx.lineWidth = Math.max(1 / R.zoom, S * 0.022); ctx.strokeStyle = 'rgba(6, 10, 14, 0.55)'; ctx.stroke();
    }
    // 0.6.1 战线（与交战国接壤或邻近敌军的己方格）
    if (st.playerCiv !== undefined && G.frontTiles) {
      var ftiles = G.frontTiles(st, st.playerCiv);
      for (var fk in ftiles) {
        var ftc = centerOf(st.tiles[Number(fk)]);
        hexPath(ctx, ftc.x, ftc.y, S - 3);
        ctx.fillStyle = 'rgba(214, 72, 54, 0.15)'; ctx.fill();
        ctx.lineWidth = Math.max(2 / R.zoom, S * 0.05); ctx.strokeStyle = 'rgba(255, 118, 96, 0.85)'; ctx.stroke();
      }
    }
    // 0.6.3 省界（预留显示）：同国不同省之间画金色界线
    if (G.provinceIdOfTile) {
      for (i = 0; i < st.tiles.length; i++) {
        var tPr = st.tiles[i]; if (tPr.owner === null || tPr.owner === undefined || !tPr.cityId) continue;
        var pA = G.provinceIdOfTile(st, i); if (!pA) continue;
        var nbPr = M.neighborsOfTile(st, i);
        for (var pj = 0; pj < nbPr.length; pj++) {
          var jPr = nbPr[pj]; if (jPr < i) continue;
          var tPr2 = st.tiles[jPr]; if (tPr2.owner !== tPr.owner || !tPr2.cityId) continue;
          var pB = G.provinceIdOfTile(st, jPr); if (!pB || pB === pA) continue;
          var cA = centerOf(tPr), cB = centerOf(tPr2);
          var mPrX = (cA.x + cB.x) / 2, mPrY = (cA.y + cB.y) / 2;
          var dPrX = cB.x - cA.x, dPrY = cB.y - cA.y, lPr = Math.hypot(dPrX, dPrY) || 1;
          var pxPr = -dPrY / lPr * S * 0.5, pyPr = dPrX / lPr * S * 0.5;
          ctx.beginPath(); ctx.moveTo(mPrX + pxPr, mPrY + pyPr); ctx.lineTo(mPrX - pxPr, mPrY - pyPr);
          ctx.strokeStyle = 'rgba(240, 211, 140, 0.85)'; ctx.lineWidth = Math.max(1.6 / R.zoom, S * 0.05); ctx.stroke();
        }
      }
    }
    // 0.6.1 ZoC（选中军团且交战时，标出敌军军团相邻格）
    if (UI.selArmy) {
      var selA0 = G.getArmy(st, UI.selArmy), pciv = st.civs[st.playerCiv];
      if (selA0 && pciv && pciv.wars && pciv.wars.length) {
        var zocSet = {};
        st.armies.forEach(function (ea) {
          if (ea.owner >= 0 && ea.owner !== pciv.id && pciv.wars.indexOf(ea.owner) >= 0 && ea.divisions.length) {
            M.neighborsOfTile(st, ea.tile).forEach(function (nbi) { zocSet[nbi] = 1; });
          }
        });
        for (var zk in zocSet) {
          var ztc = centerOf(st.tiles[Number(zk)]);
          hexPath(ctx, ztc.x, ztc.y, S - 5);
          ctx.save(); ctx.setLineDash([4 / R.zoom, 4 / R.zoom]); ctx.lineWidth = Math.max(1.2 / R.zoom, S * 0.03);
          ctx.strokeStyle = 'rgba(255, 170, 90, 0.75)'; ctx.stroke(); ctx.restore();
        }
      }
    }
    // 2 地形细节 + 战略点
    for (i = 0; i < st.tiles.length; i++) {
      var t2 = st.tiles[i], c2 = centerOf(t2);
      drawDetail(ctx, t2.terrain, c2.x, c2.y, S);
    }
    if (R.showRes !== false) {
      for (i = 0; i < st.tiles.length; i++) {
        var tf = st.tiles[i];
        var timp = tf.improvement ? C.IMPROVEMENTS[tf.improvement] : null;
        // 特殊改良已经覆盖同一资源时只画改良徽记，避免「牧马地 + 军马场」等出现两个同字图标
        if (tf.feature && !(timp && timp.feature === tf.feature)) { var c3 = centerOf(tf); drawFeature(ctx, st, tf, c3.x, c3.y, S); }
      }
      for (i = 0; i < st.tiles.length; i++) {
        if (st.tiles[i].improvement) { var ci = centerOf(st.tiles[i]); drawImprovement(ctx, st.tiles[i], ci.x, ci.y, S); }
      }
    }
    // 3 河流
    drawRivers(ctx, st);
    var pcivF = st.civs[st.playerCiv];
    // 4 可达格
    if (UI.reach) {
      var selA = UI.selArmy ? G.getArmy(st, UI.selArmy) : null;
      var selSettler = selA && selA.settler && !selA.engineer && selA.owner === st.playerCiv;
      for (var key in UI.reach) {
        var idx = Number(key), rt = UI.reach[key]; if (!st.tiles[idx]) continue;
        var rc = centerOf(st.tiles[idx]);
        hexPath(ctx, rc.x, rc.y, S - 1.5);
        if (selSettler && G.canFoundCity(st, st.playerCiv, idx)) {
          ctx.fillStyle = 'rgba(110, 190, 120, 0.28)'; ctx.fill();
          ctx.lineWidth = 2.2 / R.zoom; ctx.strokeStyle = 'rgba(170, 235, 170, 0.95)'; ctx.stroke(); continue;
        }
        if (rt.attack) {
          ctx.fillStyle = 'rgba(214, 72, 54, 0.3)'; ctx.fill();
          ctx.lineWidth = 2 / R.zoom; ctx.strokeStyle = 'rgba(255, 118, 96, 0.9)'; ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(245, 235, 200, 0.09)'; ctx.fill();
          ctx.lineWidth = 1.5 / R.zoom; ctx.strokeStyle = 'rgba(240, 211, 140, 0.55)'; ctx.stroke();
        }
      }
    }
    // 0.7.6 悬停预览路径：选中军团悬停在可达格上时画出路线
    if (R._hovPath && R._hovPath.length > 1 && UI.selArmy) {
      var saH = G.getArmy(st, UI.selArmy);
      if (saH && R._hovPath[0] === saH.tile) {
        ctx.save(); ctx.setLineDash([5 / R.zoom, 5 / R.zoom]); ctx.lineWidth = Math.max(2 / R.zoom, S * 0.055);
        ctx.strokeStyle = 'rgba(255, 226, 150, 0.85)'; ctx.lineJoin = 'round';
        ctx.beginPath();
        for (var hp = 0; hp < R._hovPath.length; hp++) { var hc = centerOf(st.tiles[R._hovPath[hp]]); if (!hc) continue; if (hp === 0) ctx.moveTo(hc.x, hc.y); else ctx.lineTo(hc.x, hc.y); }
        ctx.stroke(); ctx.restore();
      }
    }
    // 道路在可达格高亮之上绘制，避免选中工程队时被绿色/金色高亮盖住
    drawRoadsAndBridges(ctx, st);
    // 5 选中/悬停
    function outline(idx, color, lw) {
      if (idx === null || idx === undefined || idx < 0 || !st.tiles[idx]) return;
      var cc = centerOf(st.tiles[idx]);
      hexPath(ctx, cc.x, cc.y, S - 1.5);
      ctx.lineWidth = lw / R.zoom; ctx.strokeStyle = color; ctx.stroke();
    }
    if (UI.hoverTile !== undefined && UI.hoverTile >= 0) outline(UI.hoverTile, 'rgba(255,255,255,0.45)', 1.8);
    if (UI.selTile !== null && UI.selTile !== undefined) outline(UI.selTile, 'rgba(255, 240, 200, 0.9)', 2.4);
    if (UI.selCity) {
      for (i = 0; i < st.cities.length; i++) if (st.cities[i].id === UI.selCity) outline(st.cities[i].tile, 'rgba(240, 211, 140, 0.95)', 2.6);
    }
    if (UI.selArmy) { var sa = G.getArmy(st, UI.selArmy); if (sa) outline(sa.tile, 'rgba(255, 240, 200, 0.95)', 2.6); }
    // 6 城市
    // 预设行军令：虚线连到目标格并圈出目标
    for (i = 0; i < st.armies.length; i++) {
      var oa = st.armies[i]; if (!oa.order) continue;
      var oc1 = centerOf(st.tiles[oa.tile]), oc2 = centerOf(st.tiles[oa.order.tile]);
      ctx.save();
      ctx.setLineDash([6 / R.zoom, 6 / R.zoom]); ctx.lineWidth = Math.max(1.5 / R.zoom, S * 0.045); ctx.strokeStyle = 'rgba(246, 227, 174, 0.75)';
      ctx.beginPath(); ctx.moveTo(oc1.x, oc1.y); ctx.lineTo(oc2.x, oc2.y); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(oc2.x, oc2.y, S * 0.28, 0, Math.PI * 2); ctx.strokeStyle = '#f6e3ae'; ctx.lineWidth = Math.max(2 / R.zoom, S * 0.06); ctx.stroke();
      ctx.restore();
    }
    for (i = 0; i < st.cities.length; i++) {
      var city = st.cities[i], cc4 = centerOf(st.tiles[city.tile]);
      if (city.owner !== st.playerCiv && pcivF && pcivF.visible && !pcivF.visible[city.tile]) continue;
      drawCity(ctx, st, city, cc4.x, cc4.y, S);
    }
    // 7 军队
    var byTile = {};
    for (i = 0; i < st.armies.length; i++) { var a = st.armies[i]; (byTile[a.tile] = byTile[a.tile] || []).push(a); }
    for (var tid in byTile) {
      var arr = byTile[tid], tc = st.tiles[Number(tid)], tcC = centerOf(tc);
      var hasCity = !!G.cityCenterAt(st, Number(tid));
      arr.sort(function (x, y) { return (x.settler ? 1 : 0) - (y.settler ? 1 : 0); });
      for (var k = 0; k < arr.length; k++) {
        var aa = arr[k];
        if (aa.owner !== st.playerCiv && pcivF && pcivF.visible && !pcivF.visible[aa.tile]) continue;
        var bx = tcC.x + (k - (arr.length - 1) / 2) * S * 0.36;
        var by = tcC.y - (hasCity ? S * 0.4 : S * 0.08);
        drawArmy(ctx, st, aa, bx, by, S, UI.selArmy === aa.id || (UI.selArmies && UI.selArmies.indexOf && UI.selArmies.indexOf(aa.id) >= 0));
      }
    }
    // 0.6.1 框选矩形
    if (R.box && R.canvas) {
      var brect2 = R.canvas.getBoundingClientRect();
      var wx0 = (Math.min(R.box.sx, R.box.x) - brect2.left - R.panX) / R.zoom;
      var wy0 = (Math.min(R.box.sy, R.box.y) - brect2.top - R.panY) / R.zoom;
      var ww0 = Math.abs(R.box.x - R.box.sx) / R.zoom, wh0 = Math.abs(R.box.y - R.box.sy) / R.zoom;
      ctx.save(); ctx.setLineDash([6 / R.zoom, 4 / R.zoom]); ctx.lineWidth = 1.5 / R.zoom;
      ctx.fillStyle = 'rgba(255, 238, 190, 0.10)'; ctx.strokeStyle = 'rgba(255, 238, 190, 0.95)';
      ctx.fillRect(wx0, wy0, ww0, wh0); ctx.strokeRect(wx0, wy0, ww0, wh0); ctx.restore();
    }
    drawFogAtmosphere(ctx, st, S, pcivF);
    ctx.restore();
    // 屏幕边角压暗
    var vg = ctx.createRadialGradient(R.W / 2, R.H / 2, Math.min(R.W, R.H) * 0.42, R.W / 2, R.H / 2, Math.max(R.W, R.H) * 0.80);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.34)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, R.W, R.H);
    R.drawMini(st);
    ctx.restore();
  };

  R.drawMini = function (st) {
    if (!R.mini || !R.miniCtx) return;
    if (!R.miniCssW || !R.miniCssH) R.resizeMini();
    var ctx = R.miniCtx, W = R.miniCssW, H = R.miniCssH, ms = R.miniScale || 1;
    ctx.setTransform(ms, 0, 0, ms, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, W, H);
    var b = R.mapBounds(st);
    function fx(x) { return (x - b.minX) / (b.maxX - b.minX) * W; }
    function fy(y) { return (y - b.minY) / (b.maxY - b.minY) * H; }
    // 海洋底色
    var og = ctx.createLinearGradient(0, 0, 0, H);
    og.addColorStop(0, '#1a3d5c'); og.addColorStop(1, '#0a1b2b');
    ctx.fillStyle = og; ctx.fillRect(0, 0, W, H);
    // 直接在小地图当前分辨率的背板上画格块（地形色 + 势力色覆盖），不再经低分辨率离屏图平滑放大
    var t00 = st.tiles[0], t10 = null, t01 = null;
    for (var k = 0; k < st.tiles.length; k++) {
      var tk = st.tiles[k];
      if (!t10 && tk.q === 1 && tk.r === 0) t10 = tk;
      if (!t01 && tk.q === 0 && tk.r === 1) t01 = tk;
      if (t10 && t01) break;
    }
    var c00 = centerOf(t00);
    var dxb = t10 ? Math.abs(fx(centerOf(t10).x) - fx(c00.x)) : W / Math.max(1, st.cols);
    var dyb = t01 ? Math.abs(fy(centerOf(t01).y) - fy(c00.y)) : H / Math.max(1, st.rows);
    var bw = Math.max(2.2, dxb * 1.22), bh = Math.max(2.2, dyb * 1.22);
    var pfM = st.civs[st.playerCiv] || null;
    for (var i = 0; i < st.tiles.length; i++) {
      var t = st.tiles[i], c = centerOf(t);
      var x = fx(c.x) - bw / 2, y = fy(c.y) - bh / 2;
      var unseenM = pfM && pfM.seen && !pfM.seen[i];
      var fadedM = pfM && pfM.seen && pfM.seen[i] && !(pfM.visible && pfM.visible[i]);
      if (unseenM) { ctx.fillStyle = '#e2d5b6'; ctx.fillRect(x, y, bw + 0.3, bh + 0.3); continue; }
      ctx.fillStyle = C.TERRAIN[t.terrain].color;
      ctx.fillRect(x, y, bw + 0.3, bh + 0.3);
      if (t.owner !== null && st.civs[t.owner]) {
        ctx.fillStyle = rgba(st.civs[t.owner].color, fadedM ? 0.38 : 0.82);
        ctx.fillRect(x, y, bw + 0.3, bh + 0.3);
      }
      if (fadedM) { ctx.fillStyle = 'rgba(224,211,182,0.55)'; ctx.fillRect(x, y, bw + 0.3, bh + 0.3); }
    }
    // 轻微高光/暗角
    var vg = ctx.createLinearGradient(0, 0, 0, H);
    vg.addColorStop(0, 'rgba(255,255,255,0.07)'); vg.addColorStop(0.45, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    // 城邑亮点
    for (var ci = 0; ci < st.cities.length; ci++) {
      var city = st.cities[ci], cc = centerOf(st.tiles[city.tile]);
      if (pfM && pfM.seen && !pfM.seen[city.tile]) continue;
      var fadedC = pfM && pfM.seen && !(pfM.visible && pfM.visible[city.tile]);
      var cs = city.capital ? 3.4 : 2.4;
      ctx.fillStyle = city.capital ? (fadedC ? 'rgba(214,196,150,0.6)' : '#ffe9a8') : (fadedC ? 'rgba(200,186,150,0.55)' : '#fff8e6');
      ctx.strokeStyle = 'rgba(10,16,22,0.8)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(fx(cc.x), fy(cc.y), cs * 0.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    // 视口框
    var vl = (0 - R.panX) / R.zoom, vt = (0 - R.panY) / R.zoom;
    var vr = (R.W - R.panX) / R.zoom, vb = (R.H - R.panY) / R.zoom;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 3;
    ctx.strokeRect(fx(vl) + 0.5, fy(vt) + 0.5, Math.max(2, fx(vr) - fx(vl)), Math.max(2, fy(vb) - fy(vt)));
    ctx.strokeStyle = 'rgba(255, 238, 190, 0.95)'; ctx.lineWidth = 1.3;
    ctx.strokeRect(fx(vl) + 0.5, fy(vt) + 0.5, Math.max(2, fx(vr) - fx(vl)), Math.max(2, fy(vb) - fy(vt)));
  };
})();
