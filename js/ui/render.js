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

    // 0.7.15 MapView：指针输入由 LC.MapView 统一路由（一套 window pointer 监听），
    // 这里只实现 2D 视图自己的处理；3D 打开时 MapView 会把输入交给 3D 视图。
    var view2d = R.view2d = {
      name: '2d',
      clickSlop: 4,
      surfaceHit: function (ev) { return document.elementFromPoint(ev.clientX, ev.clientY) === R.canvas; },
      pick: function (clientX, clientY) {
        var rect = R.canvas.getBoundingClientRect();
        return R.pickTile(clientX - rect.left, clientY - rect.top);
      },
      down: function (ev) {
        if (ev.button !== 0) return;
        if (ev.shiftKey) { ev.preventDefault(); R.box = { sx: ev.clientX, sy: ev.clientY, x: ev.clientX, y: ev.clientY }; return; }
        if (R._camRaf) { cancelAnimationFrame(R._camRaf); R._camRaf = 0; }
        if (R._inertiaRaf) { cancelAnimationFrame(R._inertiaRaf); R._inertiaRaf = 0; }
        R.dragging = { sx: ev.clientX, sy: ev.clientY, px: R.panX, py: R.panY, moved: false, lx: ev.clientX, ly: ev.clientY, lt: nowMs(), vx: 0, vy: 0 };
      },
      move: function (ev) {
        if (LC.Map3D && LC.Map3D.active) return;   // 双保险：3D 打开时不跑 2D 悬停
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
      },
      up: function (ev) {
        if (LC.Map3D && LC.Map3D.active) { R.dragging = null; return; }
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
      }
    };
    if (LC.MapView) LC.MapView.register('2d', view2d);

    R.canvas.addEventListener('mouseleave', function () {
      R.hover = -1; if (LC.UI) LC.UI.hoverTile = -1; clearHoverPreview(); var tip = $('hoverTip'); if (tip) tip.classList.add('hidden');
      if (R.canvas) R.canvas.classList.remove('pointer'); R.schedule();
    });
    R.canvas.addEventListener('wheel', function (ev) {
      ev.preventDefault();
      var rect = R.canvas.getBoundingClientRect();
      R.zoomAtSmooth(ev.clientX - rect.left, ev.clientY - rect.top, ev.deltaY < 0 ? 1.12 : 1 / 1.12);
    }, { passive: false });
    R.canvas.addEventListener('contextmenu', function (ev) {
      ev.preventDefault();
      if (LC.UI && LC.UI.wonderMode) { if (LC.UI.cancelWonderMode) LC.UI.cancelWonderMode(); else { LC.UI.wonderMode = null; LC.UI.render(); } }
      else if (LC.UI && LC.UI.orderMode) { LC.UI.orderMode = null; LC.UI.render(); }
      else if (LC.UI && LC.UI.deselectArmy) LC.UI.deselectArmy();
    });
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
      if (LC.Map3D && LC.Map3D.active) return;   // 0.7.13 3D 模式下不跑 2D 悬停（防假“未探明”提示）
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
  // 0.7.22 大陆架分层：深海离陆地 1/2 格的洋面用中间色带；海岸（coast）保持原色
  var _shelfCache = null;
  function shelfColorFor(st, i) {
    var t = st && st.tiles && st.tiles[i]; if (!t) return null;
    if (t.terrain !== 'ocean') return null;
    // 已在迷雾中但当前无视野的格保持原色，避免破坏 2D 褪色表现（e2e_fog_079）
    var pc = st.civs && st.civs[st.playerCiv];
    if (pc && pc.seen && pc.seen[i] && !(pc.visible && pc.visible[i])) return null;
    var key = String(st.seed || '') + '|' + st.tiles.length + '|' + st.cols + 'x' + st.rows;
    if (!_shelfCache || _shelfCache.key !== key) {
      var d = new Int16Array(st.tiles.length);
      for (var q0 = 0; q0 < d.length; q0++) d[q0] = -1;
      var queue = [];
      for (var li = 0; li < st.tiles.length; li++) {
        var tt = st.tiles[li], tr = C.TERRAIN[tt.terrain];
        if (tr && !tr.water) { d[li] = 0; queue.push(li); }
      }
      for (var qi = 0; qi < queue.length; qi++) {
        var u = queue[qi], nbs = M.neighborsOfTile(st, u);
        for (var ni = 0; ni < nbs.length; ni++) { var v = nbs[ni]; if (d[v] < 0) { d[v] = d[u] + 1; queue.push(v); } }
      }
      _shelfCache = { key: key, dist: d };
    }
    var dist = _shelfCache.dist[i];
    if (dist === 1) return '#2b5b7c';
    if (dist === 2) return '#254c69';
    return null;
  }
  R._shelfColorFor = function (st, i) { return shelfColorFor(st, i); };
  R._shelfInfo = function (st) {
    if (!st) return null;
    var n1 = 0, n2 = 0, deep = 0;
    for (var i = 0; i < st.tiles.length; i++) {
      if (!st.tiles[i] || st.tiles[i].terrain !== 'ocean') continue;
      var c = shelfColorFor(st, i);
      if (c) { if (_shelfCache && _shelfCache.dist[i] === 1) n1++; else n2++; } else deep++;
    }
    return { shelf: n1, slope: n2, deep: deep };
  };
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
    var z = R.zoom;
    var mapW = (b.maxX - b.minX) * z, mapH = (b.maxY - b.minY) * z;
    // 0.7.23 A-2：不再“小图强制居中”。滚轮始终以光标为锚点，边界只做两件事：
    //   地图比视口小 → 整张图留在视口内（可在窗口内滑动）；地图比视口大 → 铺满视口不露底。
    // 两段在 mapLen === viewport 处是同一个点，缩放/拖动跨过临界不会跳。
    if (mapW <= R.W) R.panX = Math.max(-b.minX * z, Math.min(R.W - b.maxX * z, R.panX));
    else R.panX = Math.max(R.W - b.maxX * z, Math.min(-b.minX * z, R.panX));
    if (mapH <= R.H) R.panY = Math.max(-b.minY * z, Math.min(R.H - b.maxY * z, R.panY));
    else R.panY = Math.max(R.H - b.maxY * z, Math.min(-b.minY * z, R.panY));
  };
  // 0.7.11 主 2D 地图放大到阈值自动进 3D（滚轮/按钮缩放走这里；3D 关闭后放大不会再立刻弹回，需先缩到 2.2 以下）
  function auto3DCheck() {
    if (!LC.state || !LC.Map3D || !LC.Map3D.open || LC.Map3D.active) return;
    if (R._noAuto3D) { if (R.zoom < 2.2) R._noAuto3D = false; return; }
    if (R.zoom < 2.75) return;
    R._noAuto3D = true;
    try {
      var st = LC.state, idx = -1;
      try { if (R.tileFromPixel) idx = R.tileFromPixel(R.W / 2, R.H / 2); } catch (e) { idx = -1; }
      if (idx < 0 || idx === undefined) {
        var bc = (R.W / 2 - R.panX) / R.zoom, cc = (R.H / 2 - R.panY) / R.zoom, best = Infinity;
        for (var i = 0; i < st.tiles.length; i++) { var c = centerOf(st.tiles[i]); var dx = c.x - bc, dy = c.y - cc, d = dx * dx + dy * dy; if (d < best) { best = d; idx = i; } }
      }
      LC.Map3D._focusTile = idx; LC.Map3D._focusZoom = R.zoom;
      LC.Map3D.open();
      var b3 = document.querySelector('[data-action="toggle-3d"]'); if (b3) b3.textContent = '2D';
    } catch (e) { }
  }
  R.zoomAt = function (cx, cy, factor) {
    var nz = clamp(R.zoom * factor, 0.85, 3.8);
    if (nz === R.zoom) return;
    var bx = (cx - R.panX) / R.zoom, by = (cy - R.panY) / R.zoom;
    R.zoom = nz; R.panX = cx - bx * nz; R.panY = cy - by * nz;
    R.clampView(); R.schedule();
    auto3DCheck();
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
      if (t < 1) R._camRaf = requestAnimationFrame(frame); else { R._camRaf = 0; auto3DCheck(); }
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
    // 0.7.32 战略点与战略资源合并：未研究对应科技的资源点不透露名字/加成
    var __frHidden = !!(t.feature && G.featureRevealed && !G.featureRevealed(st, pcvT, t.feature));
    var out = [];
    out.push('<b>' + ter.name + '</b>' + (t.feature && !__frHidden ? ' · <span style="color:' + (C.FEATURES[t.feature] ? C.FEATURES[t.feature].color : '#fff') + '">' + esc(C.FEATURES[t.feature] ? C.FEATURES[t.feature].name : t.feature) + '</span>' : ''));
    if (t.owner !== null) {
      var c = st.civs[t.owner];
      if (c) out.push('<span class="dot" style="background:' + c.color + ';display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:4px"></span>' + esc(c.name) + ' · 领地');
    } else if (ter.pass) out.push('无主之地');
    if (t.owner !== null) {
      var featY = (!__frHidden) && t.feature && C.FEATURES[t.feature] && C.FEATURES[t.feature].tileYield;
      var fy = featY || {};
      out.push('产出：粮 ' + (y.food + (fy.food || 0)) + ' · 产 ' + (y.prod + (fy.prod || 0)) + ' · 金 ' + (y.gold + (fy.gold || 0)) + (fy.sci ? ' · 研 ' + fy.sci : ''));
    }
    if (C.TERRAIN_COMBAT_NOTE[t.terrain]) out.push('<span class="faint">' + esc(C.TERRAIN_COMBAT_NOTE[t.terrain]) + '</span>');
    if (ter.pass) out.push('<span class="faint">行军消耗 ' + ter.move + '</span>');
    var rs = riverSummary(st, idx);
    if (rs) out.push((rs === 2 ? '<span style="color:#9ad0f5">濒临大河</span>（无渡口不可渡）' : '<span style="color:#9ad0f5">濒临小河</span>（可涉渡）') + (t.feature === 'ford' ? ' · <b>渡口</b>' : ''));
    if (t.feature && !__frHidden && C.FEATURES[t.feature]) out.push('<span class="small">' + esc(C.FEATURES[t.feature].desc) + '</span>');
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

  // ---------- 0.7.22 地图模式（B-007 2D；数据在 js/ui/map_modes.js） ----------
  var _modeStats = { mode: 'political', fills: 0, hatch: 0, markers: 0, wash: 0, ownBorder: 0 };
  function mapModeNow() { return (LC.UI && LC.UI.mapMode) || 'political'; }
  function mapModes() { return LC.MapModes || null; }
  function resetModeStats(mode) { _modeStats = { mode: mode, fills: 0, hatch: 0, markers: 0, wash: 0, ownBorder: 0 }; }
  function modeHasSeen(st, i) {
    try { if (G.hasSeen) return G.hasSeen(st, st.playerCiv, i); } catch (e) { /* 按已探明处理 */ }
    return true;
  }
  R._modeInfo = function () {
    var o = {}; for (var k in _modeStats) o[k] = _modeStats[k];
    o.hasMM = !!LC.MapModes;
    return o;
  };
  // 关系/省份/后勤/威胁填色（含腐败斜纹、我国金边）；资源/军团只做“底图压灰”
  R.drawModeFills = function (ctx, st, S, mode) {
    var MM = LC.MapModes; if (!MM) return;
    var i, t, c, mm, nbs;
    if (MM.invalidateModeCache) MM.invalidateModeCache();
    if (mode === 'relations' || mode === 'provinces' || mode === 'supply' || mode === 'threat') {
      for (i = 0; i < st.tiles.length; i++) {
        t = st.tiles[i];
        if (!modeHasSeen(st, i)) continue;
        mm = MM.tileFill(st, i, mode);
        if (!mm || !mm.hex) continue;
        c = centerOf(t);
        hexPath(ctx, c.x, c.y, S - 0.5);
        ctx.fillStyle = rgba(mm.hex, mm.alpha);
        ctx.fill();
        _modeStats.fills++;
        if (mode === 'provinces' && mm.kind === 'own' && mm.hatch > 0) {
          var spec = MM.hatchSpec(mm.hatch) || { spacing: 12, alpha: 0.5 };
          var sp = Math.max(3 / R.zoom, spec.spacing / R.zoom);
          ctx.save();
          hexPath(ctx, c.x, c.y, S - 0.5); ctx.clip();
          ctx.lineWidth = Math.max(1.1 / R.zoom, S * 0.03);
          ctx.strokeStyle = 'rgba(6,8,8,' + spec.alpha + ')';
          for (var hx = c.x - S * 1.5; hx <= c.x + S * 1.5; hx += sp) {
            ctx.beginPath(); ctx.moveTo(hx, c.y - S); ctx.lineTo(hx + S * 1.5, c.y + S); ctx.stroke();
          }
          ctx.restore();
          _modeStats.hatch++;
        }
      }
      if (mode === 'relations') {
        var ownId = st.playerCiv;
        for (i = 0; i < st.tiles.length; i++) {
          t = st.tiles[i];
          if (t.owner !== ownId || !modeHasSeen(st, i)) continue;
          c = centerOf(t);
          nbs = M.neighborsOfTile(st, i);
          for (var k = 0; k < nbs.length; k++) {
            var nt = st.tiles[nbs[k]];
            if (!nt || nt.owner === ownId) continue;
            var nc = centerOf(nt);
            var mx = (c.x + nc.x) / 2, my = (c.y + nc.y) / 2;
            var dx = nc.x - c.x, dy = nc.y - c.y, len = Math.sqrt(dx * dx + dy * dy) || 1;
            var px = -dy / len * S * 0.5, py = dx / len * S * 0.5;
            ctx.beginPath(); ctx.moveTo(mx + px, my + py); ctx.lineTo(mx - px, my - py);
            ctx.lineWidth = Math.max(2 / R.zoom, S * 0.06);
            ctx.strokeStyle = rgba(MM.OWN_COLOR, 0.95); ctx.stroke();
            _modeStats.ownBorder++;
          }
        }
      }
      return;
    }
    if (MM.isWashMode && MM.isWashMode(mode)) {
      for (i = 0; i < st.tiles.length; i++) {
        t = st.tiles[i];
        var ter = C.TERRAIN[t.terrain];
        if (ter && ter.water) continue;
        if (!modeHasSeen(st, i)) continue;
        c = centerOf(t);
        hexPath(ctx, c.x, c.y, S - 0.5);
        ctx.fillStyle = rgba(MM.GRAY, 0.42);
        ctx.fill();
        _modeStats.wash++;
      }
    }
  };
  // 资源节点标记（名称+数量；外圈亮边=已改良；? = 科技未揭示）
  R.drawModeMarkers = function (ctx, st, S, mode) {
    var MM = LC.MapModes; if (!MM) return;
    // 0.9 后勤：我军野战军团所在格画补给档色圈 + 「充足/紧张/断绝」标签
    if (mode === 'supply') {
      var mdS = MM.modeData ? MM.modeData(st, 'supply') : null;
      var listS = (mdS && mdS.armies) || [];
      for (var si = 0; si < listS.length; si++) {
        var ae = listS[si], stt = st.tiles[ae.tile]; if (!stt) continue;
        var sc = centerOf(stt), scol = MM.SUPPLY_COLORS[ae.key] || '#e0b96a';
        var sr = Math.max(9, Math.min(26, S * 0.42));
        ctx.save();
        ctx.beginPath(); ctx.arc(sc.x, sc.y, sr, 0, Math.PI * 2);
        ctx.lineWidth = Math.max(2, sr * 0.2); ctx.strokeStyle = rgba(scol, 0.98); ctx.stroke();
        var sLabel = ae.label || MM.SUPPLY_LABELS[ae.key] || '';
        if (sLabel) {
          var sFs = Math.max(9, Math.min(13, S * 0.32));
          ctx.font = '700 ' + sFs + 'px "Microsoft YaHei",sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          var sTw = ctx.measureText(sLabel).width, sLw = sTw + 8, sLh = sFs + 5;
          var sLy = sc.y + sr + 2;
          roundRect(ctx, sc.x - sLw / 2, sLy, sLw, sLh, 3);
          ctx.fillStyle = 'rgba(9,12,14,.84)'; ctx.fill();
          ctx.strokeStyle = rgba(scol, 0.8); ctx.lineWidth = 1; ctx.stroke();
          ctx.fillStyle = '#f0ead8'; ctx.fillText(sLabel, sc.x, sLy + sLh / 2 + 0.5);
        }
        ctx.restore();
        _modeStats.markers++;
      }
      return;
    }
    // 0.9 威胁：交战国野战军团所在格画深红圈 + 「敌」标记
    if (mode === 'threat') {
      var mdT = MM.modeData ? MM.modeData(st, 'threat') : null;
      var listT = (mdT && mdT.enemies) || [];
      var tcol = MM.THREAT_COLORS.enemy;
      for (var ti = 0; ti < listT.length; ti++) {
        var te = listT[ti], ttt = st.tiles[te.tile]; if (!ttt) continue;
        var tc = centerOf(ttt), tr = Math.max(9, Math.min(24, S * 0.4));
        ctx.save();
        ctx.beginPath(); ctx.arc(tc.x, tc.y, tr, 0, Math.PI * 2);
        ctx.lineWidth = Math.max(2.2, tr * 0.24); ctx.strokeStyle = rgba(tcol, 0.98); ctx.stroke();
        ctx.beginPath(); ctx.arc(tc.x, tc.y, tr * 0.64, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(24,8,8,.62)'; ctx.fill();
        ctx.fillStyle = '#ffe9dc'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = '700 ' + Math.max(11, tr * 0.9) + 'px "Microsoft YaHei",sans-serif';
        ctx.fillText('敌', tc.x, tc.y + 1);
        ctx.restore();
        _modeStats.markers++;
      }
      return;
    }
    if (mode !== 'resources') return;
    var z = R.zoom || 1;
    for (var i = 0; i < st.tiles.length; i++) {
      var t = st.tiles[i];
      if (!modeHasSeen(st, i)) continue;
      var info = MM.resourceOfTile(st, t); if (!info) continue;
      var c = centerOf(t);
      var r = Math.max(7, Math.min(13, S * 0.34));
      var cy = c.y - S * 0.05;
      ctx.save();
      ctx.beginPath(); ctx.arc(c.x, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(14,19,22,.88)'; ctx.fill();
      ctx.lineWidth = Math.max(1.6, r * 0.22); ctx.strokeStyle = rgba(info.color, 0.98); ctx.stroke();
      if (info.improved) {
        ctx.beginPath(); ctx.arc(c.x, cy, r + Math.max(3, r * 0.34), 0, Math.PI * 2);
        ctx.lineWidth = Math.max(1.4, r * 0.16); ctx.strokeStyle = 'rgba(233,226,208,.92)'; ctx.stroke();
      }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (!info.revealed) {
        ctx.fillStyle = '#d6d0c0';
        ctx.font = '700 ' + Math.max(10, r * 1.0) + 'px "Microsoft YaHei",sans-serif';
        ctx.fillText('?', c.x, cy + 1);
      } else {
        ctx.fillStyle = 'rgba(238,232,214,.96)';
        ctx.font = '700 ' + Math.max(9, r * 0.92) + 'px "Songti SC","SimSun",serif';
        ctx.fillText(info.glyph, c.x, cy + 1.5);
        if (z >= 0.9) {
          var resDef = (info.rid && C.RESOURCES) ? C.RESOURCES[info.rid] : null;
          var label = (resDef ? resDef.name : info.name) + ' ' + info.yield;
          var fs = 10 / z;
          ctx.font = '600 ' + fs + 'px "Microsoft YaHei",sans-serif';
          var tw = ctx.measureText(label).width, lw = tw + 10 / z, lh = fs + 6 / z;
          var lx = c.x - lw / 2, ly = cy + r + 4 / z;
          roundRect(ctx, lx, ly, lw, lh, 3 / z);
          ctx.fillStyle = 'rgba(9,12,14,.82)'; ctx.fill();
          ctx.strokeStyle = rgba(info.color, 0.55); ctx.lineWidth = 1 / z; ctx.stroke();
          ctx.fillStyle = '#e9e3d3';
          ctx.fillText(label, c.x, ly + lh / 2 + fs * 0.04);
        }
      }
      ctx.restore();
      _modeStats.markers++;
    }
  };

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
    // 0.7.22 军团模式：按行动状态/归属换色（政治模式走原国色，不改任何既有行为）
    var modeA = mapModeNow(), MMA = mapModes();
    var astA = (modeA === 'armies' && MMA && MMA.armyState) ? MMA.armyState(st, army) : null;
    var col = astA ? (MMA.ARMY_COLORS[astA] || civColor(st, army.owner)) : civColor(st, army.owner), z = R.zoom;
    var r = Math.max(S * 0.2, 9.5 / z);
    // 己方尚有行动力的单位：金色圆环 + 柔光 + 右上小亮点（区别于选中态的米白细环）
    var ready = army.owner === st.playerCiv && army.mp > 0;
    if (astA) _modeStats.markers++;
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
    ctx.fillStyle = astA ? shade(col, -0.12) : (army.fleet ? (army.owner === -1 ? '#2b3f55' : shade(col, 0.08)) : (army.owner === -1 ? '#3f444d' : shade(col, -0.05))); ctx.fill();
    ctx.lineWidth = 2 / z; ctx.strokeStyle = 'rgba(6, 10, 14, 0.85)'; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r - 1.5 / z, 0, Math.PI * 2);
    ctx.lineWidth = 1.2 / z; ctx.strokeStyle = astA ? rgba(col, 0.9) : (army.owner === -1 ? 'rgba(220,120,100,0.7)' : 'rgba(255,255,255,0.55)'); ctx.stroke();
    if (selected) {
      ctx.beginPath(); ctx.arc(cx, cy, r + 4 / z, 0, Math.PI * 2);
      ctx.lineWidth = 2.6 / z; ctx.strokeStyle = '#f6e3ae'; ctx.stroke();
    }
    if (astA && (army.engineer || army.settler)) {
      // 方 = 工程队，菱 = 拓荒队（样稿军团模式图例）
      var rr2 = r + 5 / z;
      ctx.beginPath();
      if (army.settler) { ctx.moveTo(cx, cy - rr2); ctx.lineTo(cx + rr2, cy); ctx.lineTo(cx, cy + rr2); ctx.lineTo(cx - rr2, cy); ctx.closePath(); }
      else ctx.rect(cx - rr2, cy - rr2, rr2 * 2, rr2 * 2);
      ctx.lineWidth = Math.max(1.6 / z, S * 0.05); ctx.strokeStyle = col; ctx.stroke();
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
  var FOG = { img: null, pattern: null, deco: null, failed: false, stamps: {} };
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

  // ----- 古地图手绘插图（AI 生成图章，白底以 multiply 叠到羊皮纸上） -----
  var FOG_STAMP_SIZE = { compass: 10.0, ship: 11.5, serpent: 12.0, mountains: 9.0, trees: 5.0 };
  function fogStampImg(key) {
    var A = window.LCFogAssets;
    if (!A || !A.stamps || !A.stamps[key]) return null;
    var rec = FOG.stamps[key];
    if (!rec) {
      var img = new Image();
      img.onload = function () { if (R.schedule) R.schedule(); };
      img.src = A.stamps[key];
      FOG.stamps[key] = { img: img };
      return null;
    }
    if (!rec.img || !rec.img.complete || !rec.img.naturalWidth) return null;
    return rec.img;
  }
  function fogStamp(ctx, S, key, x, y, size, rot, flip) {
    var img = fogStampImg(key); if (!img) return false;
    var A = window.LCFogAssets, meta = (A && A.meta && A.meta[key]) || { w: img.naturalWidth, h: img.naturalHeight };
    var w = meta.w || img.naturalWidth, h = meta.h || img.naturalHeight;
    var sc = size / Math.max(w, h), dw = w * sc, dh = h * sc;
    ctx.save();
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    if (flip) ctx.scale(-1, 1);
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.9;
    ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
    return true;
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
  var FOG_BANNERS = ['banner_red', 'banner_blue', 'banner_gold'];
  // 手绘旗幡（AI 图章）+ 旗面写国名（文字用 canvas 画，保证国名不会画错字）
  function fogFlag(ctx, S, x, y, name, variant, tilt, sc) {
    var key = FOG_BANNERS[variant % FOG_BANNERS.length];
    var img = fogStampImg(key);
    var A = window.LCFogAssets, meta = (A && A.meta && A.meta[key]) || { w: 320, h: 340, tc: [0.55, 0.33], tf: 0.17 };
    var w = meta.w, h = meta.h;
    var box = 8.4 * S * sc;                     // 图章长边
    var sc2 = box / Math.max(w, h), dw = w * sc2, dh = h * sc2;
    if (!img) return;
    var dx = -dw / 2, dy = -dh + S * 0.55;      // 旗杆底端落在目标格中心略下
    ctx.save();
    ctx.translate(x, y);
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.92;
    ctx.drawImage(img, dx, dy, dw, dh);
    ctx.restore();
    var tc = meta.tc || [0.55, 0.33];
    ctx.save();
    ctx.fillStyle = '#2b2013';
    ctx.font = '700 ' + Math.max(6, box * (meta.tf || 0.17)) + 'px "Noto Serif SC","Songti SC","STSong","SimSun",serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(name, x + dx + tc[0] * dw, y + dy + tc[1] * dh);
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
    var usedT = [];
    function pick(arr, minD) {
      if (!arr.length) return -1;
      minD = minD || 0;
      for (var k = 0; k < 90; k++) {
        var t = arr[Math.floor(rnd() * arr.length)], tt = st.tiles[t], ok = true;
        for (var u = 0; u < usedT.length; u++) { var ut = st.tiles[usedT[u]]; if (M.distQR(tt.q, tt.r, ut.q, ut.r) < minD) { ok = false; break; } }
        if (ok) { usedT.push(t); return t; }
      }
      return -1;
    }
    // 国名：从国名池随机挑几个（纯装饰，不代表真实位置）
    var pool = (C.NAMES && C.NAMES.stateNames) ? C.NAMES.stateNames : [];
    var flagN = Math.max(3, Math.min(5, Math.round(unseen.length / 700)));
    var names = [], guard = 0;
    while (names.length < flagN && names.length < pool.length && guard++ < 200) { var nm = pool[Math.floor(rnd() * pool.length)]; if (names.indexOf(nm) < 0) names.push(nm); }
    var flags = [];
    for (var fi = 0; fi < names.length; fi++) {
      var ft = pick(land.length ? land : unseen, 4); if (ft < 0) continue;
      flags.push({ tile: ft, name: names[fi], variant: Math.floor(rnd() * FOG_BANNERS.length), tilt: (rnd() * 2 - 1), sc: 0.9 + rnd() * 0.3 });
    }
    // 0.7.12 少而精：数量约为原来 1/3，尺寸放大 1.6~2 倍，并保证彼此间隔（minD 格）
    var items = [], n = unseen.length, t2;
    var cmpN = 1;
    for (i = 0; i < cmpN; i++) { t2 = pick(sea.length ? sea : unseen, 9); if (t2 >= 0) items.push({ kind: 'compass', tile: t2, sc: 0.92 + rnd() * 0.18 }); }
    var shipN = 1 + (n > 1700 ? 1 : 0);
    for (i = 0; i < shipN; i++) { t2 = pick(sea.length ? sea : unseen, 8); if (t2 >= 0) items.push({ kind: 'ship', tile: t2, sc: 0.9 + rnd() * 0.2, flip: rnd() < 0.5 }); }
    var serpN = n > 1600 ? 1 : 0;
    for (i = 0; i < serpN; i++) { t2 = pick(sea.length ? sea : unseen, 9); if (t2 >= 0) items.push({ kind: 'serpent', tile: t2, sc: 0.88 + rnd() * 0.2, flip: rnd() < 0.5 }); }
    var mtnN = 1 + Math.round(n / 2400);
    for (i = 0; i < mtnN; i++) { t2 = pick(land.length ? land : unseen, 7); if (t2 >= 0) items.push({ kind: 'mtn', tile: t2, sc: 0.9 + rnd() * 0.2 }); }
    var treeN = 1 + Math.round(n / 2800);
    for (i = 0; i < treeN; i++) { t2 = pick(land.length ? land : unseen, 6); if (t2 >= 0) items.push({ kind: 'trees', tile: t2, sc: 0.9 + rnd() * 0.2 }); }
    var waveN = 2 + Math.round(n / 2000);
    for (i = 0; i < waveN; i++) { t2 = pick(sea.length ? sea : unseen, 5); if (t2 >= 0) items.push({ kind: 'waves', tile: t2, sc: 0.85 + rnd() * 0.25 }); }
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
    // C0) 未探明边缘的墨晕（模糊外扩，打散硬六边形边）
    var haloP = new Path2D(), anyH = false;
    for (i = 0; i < st.tiles.length; i++) { if (seen[i]) continue; c = centerOf(st.tiles[i]); fogHexInto(haloP, c.x, c.y, S * 2.0); anyH = true; }
    if (anyH) {
      ctx.save();
      try { ctx.filter = 'blur(' + Math.max(2.5, S * 0.55) + 'px)'; } catch (e) { }
      ctx.globalAlpha = 0.30;
      ctx.fillStyle = pat || '#e6dac0';
      ctx.fill(haloP);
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
      if (it.kind === 'compass') fogStamp(ctx, S, 'compass', ic.x, ic.y, FOG_STAMP_SIZE.compass * S * it.sc, 0, false);
      else if (it.kind === 'ship') fogStamp(ctx, S, 'ship', ic.x, ic.y, FOG_STAMP_SIZE.ship * S * it.sc, 0, it.flip);
      else if (it.kind === 'serpent') fogStamp(ctx, S, 'serpent', ic.x, ic.y, FOG_STAMP_SIZE.serpent * S * it.sc, 0, it.flip);
      else if (it.kind === 'mtn') fogStamp(ctx, S, 'mountains', ic.x, ic.y, FOG_STAMP_SIZE.mountains * S * it.sc, 0, false);
      else if (it.kind === 'trees') fogStamp(ctx, S, 'trees', ic.x, ic.y, FOG_STAMP_SIZE.trees * S * it.sc, 0, false);
      else if (it.kind === 'waves') fogWaves(ctx, S, ic.x, ic.y, it.sc);
    }
    for (var fj = 0; fj < deco.flags.length; fj++) {
      var fl = deco.flags[fj], fc = centerOf(st.tiles[fl.tile]); if (!fc) continue;
      fogFlag(ctx, S, fc.x, fc.y, fl.name, fl.variant, fl.tilt, fl.sc);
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
    var mode = mapModeNow();
    resetModeStats(mode);
    ctx.translate(R.panX, R.panY); ctx.scale(R.zoom, R.zoom);
    var i;
    // 1 地形与领地
    for (i = 0; i < st.tiles.length; i++) {
      var t = st.tiles[i], ter = C.TERRAIN[t.terrain];
      var c = centerOf(t);
      hexPath(ctx, c.x, c.y, S - 0.5);
      ctx.fillStyle = shelfColorFor(st, i) || ter.color; ctx.fill();
      if (t.owner !== null && mode === 'political') {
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
    // 0.7.22 关系/省份填色（含腐败斜纹、我国金边）；资源/军团底图压灰
    if (mode !== 'political' && LC.MapModes) R.drawModeFills(ctx, st, S, mode);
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
    if (G.provinceIdOfTile && (mode === 'political' || mode === 'provinces')) {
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
    // 0.7.22 政治模式才画通用资源/改良/地貌徽记；关系/省份/军团模式只留模式层，资源模式用自己的标记
    if (R.showRes !== false && mode === 'political') {
      var __pcvR = st.civs[st.playerCiv];
      for (i = 0; i < st.tiles.length; i++) {
        var tf = st.tiles[i];
        var timp = tf.improvement ? C.IMPROVEMENTS[tf.improvement] : null;
        // 0.7.32 战略点与战略资源合并：资源点没研究对应科技 = 未发现，不画徽记
        if (tf.feature && !G.featureRevealed(st, __pcvR, tf.feature)) continue;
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
    // 0.7.16 奇观选址：金框标出所有可选格
    if (UI.wonderMode && UI.wonderMode.cityId && G.wonderSites) {
      var wmC = G.getCity(st, UI.wonderMode.cityId), wmW = C.WONDER_BY_ID[UI.wonderMode.wonderId];
      if (wmC && wmW) {
        var wsites = G.wonderSites(st, st.civs[st.playerCiv], wmC, wmW);
        for (var wsi = 0; wsi < wsites.length; wsi++) {
          var wsc = centerOf(st.tiles[wsites[wsi]]);
          hexPath(ctx, wsc.x, wsc.y, S - 1.5);
          ctx.fillStyle = 'rgba(240, 211, 140, 0.22)'; ctx.fill();
          ctx.lineWidth = Math.max(1.6 / R.zoom, S * 0.055); ctx.strokeStyle = 'rgba(255, 226, 150, 0.95)'; ctx.stroke();
        }
      }
    }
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
    // 0.7.22 资源节点标记（名称/数量/已改良/未揭示）
    if (mode !== 'political' && LC.MapModes) R.drawModeMarkers(ctx, st, S, mode);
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
    // 0.7.16 世界奇观：在所占格上画徽记（未见格不画）
    for (i = 0; i < st.tiles.length; i++) {
      var wt = st.tiles[i]; if (!wt.wonder) continue;
      var wdef = C.WONDER_BY_ID ? C.WONDER_BY_ID[wt.wonder] : null; if (!wdef) continue;
      if (wt.owner !== st.playerCiv && pcivF && pcivF.visible && !pcivF.visible[i]) continue;
      var wc0 = centerOf(wt), wr = S * 0.30;
      ctx.save();
      ctx.beginPath(); ctx.arc(wc0.x, wc0.y - S * 0.34, wr, 0, Math.PI * 2);
      ctx.fillStyle = wdef.color || '#e2c06b'; ctx.fill();
      ctx.lineWidth = Math.max(1.6 / R.zoom, S * 0.06); ctx.strokeStyle = '#3a2a1c'; ctx.stroke();
      ctx.fillStyle = '#2b1c12'; ctx.font = 'bold ' + Math.round(wr * 1.25) + 'px "Microsoft YaHei",sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(wdef.glyph || '奇', wc0.x, wc0.y - S * 0.34 + wr * 0.06);
      ctx.restore();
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
    // 0.7.22 小地图随地图模式换色（政治模式完全走原逻辑 → 像素不变）
    var modeM = mapModeNow(), MMm = mapModes();
    var armyMini = [];
    if (modeM !== 'political' && MMm && MMm.invalidateModeCache) MMm.invalidateModeCache();
    if (modeM === 'armies' && MMm) {
      for (var am0 = 0; am0 < st.armies.length; am0++) {
        var aaM = st.armies[am0];
        if (pfM && pfM.seen && !pfM.seen[aaM.tile]) continue;
        var acM = centerOf(st.tiles[aaM.tile]);
        armyMini.push({ x: fx(acM.x), y: fy(acM.y), col: MMm.ARMY_COLORS[MMm.armyState(st, aaM)] || '#e0b96a' });
      }
    }
    for (var i = 0; i < st.tiles.length; i++) {
      var t = st.tiles[i], c = centerOf(t);
      var x = fx(c.x) - bw / 2, y = fy(c.y) - bh / 2;
      var unseenM = pfM && pfM.seen && !pfM.seen[i];
      var fadedM = pfM && pfM.seen && pfM.seen[i] && !(pfM.visible && pfM.visible[i]);
      if (unseenM) { ctx.fillStyle = '#e2d5b6'; ctx.fillRect(x, y, bw + 0.3, bh + 0.3); continue; }
      ctx.fillStyle = shelfColorFor(st, i) || C.TERRAIN[t.terrain].color;
      ctx.fillRect(x, y, bw + 0.3, bh + 0.3);
      if (t.owner !== null && st.civs[t.owner]) {
        ctx.fillStyle = rgba(st.civs[t.owner].color, fadedM ? 0.38 : 0.82);
        ctx.fillRect(x, y, bw + 0.3, bh + 0.3);
      }
      if (fadedM) { ctx.fillStyle = 'rgba(224,211,182,0.55)'; ctx.fillRect(x, y, bw + 0.3, bh + 0.3); }
      if (modeM !== 'political' && MMm) {
        if (modeM === 'relations' || modeM === 'provinces') {
          var mfM = MMm.tileFill(st, i, modeM);
          if (mfM && mfM.hex) { ctx.fillStyle = rgba(mfM.hex, 0.85); ctx.fillRect(x, y, bw + 0.3, bh + 0.3); }
        } else if (modeM === 'supply' || modeM === 'threat') {
          // 0.9 后勤/威胁：小地图同样按 tileFill 着色（alpha 抬高一点，保证小尺寸下可辨）
          var mfM2 = MMm.tileFill(st, i, modeM);
          if (mfM2 && mfM2.hex) {
            var maM = (mfM2.alpha === undefined ? 0.6 : mfM2.alpha);
            ctx.fillStyle = rgba(mfM2.hex, Math.min(0.95, maM + 0.3));
            ctx.fillRect(x, y, bw + 0.3, bh + 0.3);
          }
        } else {
          ctx.fillStyle = 'rgba(47,58,60,0.5)'; ctx.fillRect(x, y, bw + 0.3, bh + 0.3);
          if (modeM === 'resources' && (C.RESOURCE_FEATURE_RES[t.feature] || t.feature === 'scholar')) {
            var infoM = MMm.resourceOfTile(st, t);
            if (infoM) {
              ctx.fillStyle = rgba(infoM.color, 0.95);
              ctx.beginPath(); ctx.arc(fx(c.x), fy(c.y), Math.max(1.4, bw * 0.42), 0, Math.PI * 2); ctx.fill();
            }
          }
        }
      }
    }
    if (armyMini.length) {
      for (var am1 = 0; am1 < armyMini.length; am1++) {
        ctx.fillStyle = armyMini[am1].col;
        ctx.beginPath(); ctx.arc(armyMini[am1].x, armyMini[am1].y, 2.2, 0, Math.PI * 2); ctx.fill();
      }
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
