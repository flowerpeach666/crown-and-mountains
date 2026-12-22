/* 王冠与山河 · MapView：2D/3D 地图共用的语义输入路由（0.7.15）
 *
 * 2D（LC.Render）与 3D（LC.Map3D）各自实现同一套接口并注册进来：
 *   { name, clickSlop, surfaceHit(ev), pick(clientX, clientY), down(ev), move(ev), up(ev) }
 * 本模块只在 window 上装一套 pointer 监听，按当前激活的视图分发；同一时刻只有一套
 * 选中/悬停/点格入口。视图内部的相机控制（2D 拖拽、3D OrbitControls、滚轮）仍归视图自己。
 * 真正改游戏状态的地方只有两处：LC.UI.handleMapClick（选中/移动/下令）与各视图的悬停表现。
 */
(function () {
  'use strict';
  var LC = window.LC;
  if (!LC) return;
  var MV = LC.MapView = {
    views: {},
    down: null,          // { view, name, x, y, button, pointerId }
    lastPick: null,      // 测试/诊断用：最近一次指针命中的格
    init: false
  };

  MV.register = function (name, view) {
    if (!name || !view) return;
    view.name = name;
    MV.views[name] = view;
  };

  // 当前激活的视图：3D 打开时是 3d，否则是 2d
  MV.name = function () {
    return (LC.Map3D && LC.Map3D.active) ? '3d' : '2d';
  };
  MV.view = function () {
    return MV.views[MV.name()] || null;
  };

  function inSurface(view, ev) {
    try { return !!(view && view.surfaceHit && view.surfaceHit(ev)); } catch (e) { return false; }
  }

  function dispatchClick(view, name, ev) {
    if (ev.button === 2 && name === '3d' && LC.UI && LC.UI.wonderMode) {
      if (LC.UI.cancelWonderMode) LC.UI.cancelWonderMode();
      else { LC.UI.wonderMode = null; LC.UI.render(); }
      return;
    }
    var idx = -1;
    try { idx = view.pick ? view.pick(ev.clientX, ev.clientY) : -1; } catch (e) { idx = -1; }
    MV.lastPick = idx;
    if (idx < 0) return;
    if (!LC.UI || !LC.UI.handleMapClick) return;
    if (ev.button === 0) {
      var __meta = null;
      try { if (view.pickMeta) __meta = view.pickMeta(ev.clientX, ev.clientY); } catch (e) { __meta = null; }
      if (__meta && __meta.kind === 'garrison') LC.UI.handleMapClick(idx, { garrison: true });
      else LC.UI.handleMapClick(idx);
    } else if (ev.button === 2 && name === '3d' && LC.UI.selArmy) {
      // 3D 里右键单击仍是下令（需已有选中军团）；2D 的右键仍走 contextmenu（取消/取消行令）
      LC.UI.handleMapClick(idx);
    }
  }

  function onDown(ev) {
    if (ev.isPrimary === false) return;
    var v = MV.view();
    if (!inSurface(v, ev)) return;
    MV.down = { view: v, name: v.name, x: ev.clientX, y: ev.clientY, button: ev.button, pointerId: ev.pointerId };
    if (v.down) v.down(ev);
  }

  function onMove(ev) {
    if (ev.isPrimary === false) return;
    var v = MV.view();
    if (v && v.move) v.move(ev);
  }

  function onUp(ev) {
    if (ev.isPrimary === false) return;
    var d = MV.down;
    MV.down = null;
    if (d && d.view && ev.pointerId === d.pointerId) {
      if (d.view.up) d.view.up(ev);
      if (ev.button === d.button && MV.name() === d.name) {
        var slop = (d.view.clickSlop === undefined || d.view.clickSlop === null) ? 6 : d.view.clickSlop;
        var moved = Math.abs(ev.clientX - d.x) + Math.abs(ev.clientY - d.y);
        if (moved <= slop && inSurface(d.view, ev)) dispatchClick(d.view, d.name, ev);
      }
    }
  }

  function onCancel(ev) {
    var d = MV.down;
    MV.down = null;
    if (d && d.view && d.view.cancel) d.view.cancel(ev);
  }

  MV.pick = function (clientX, clientY) {
    var v = MV.view();
    if (!v || !v.pick) return -1;
    try { return v.pick(clientX, clientY); } catch (e) { return -1; }
  };

  if (!MV.init) {
    MV.init = true;
    // 捕获阶段：点击语义统一在这里分发，视图内部不再各装一套 pointer 监听
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', onCancel, true);
  }
})();
