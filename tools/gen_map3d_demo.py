# -*- coding: utf-8 -*-
"""0.6.3 3D 近景：把 map_demos/map3d_full.html 的内联脚本原样搬进 js/ui/map3d.js（Shadow DOM 模块化）。
不要手改 js/ui/map3d.js 的引擎部分；改 demo 后重新运行本脚本。"""
import json, re, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
html = open(os.path.join(ROOT, 'map_demos', 'map3d_full.html'), encoding='utf-8').read()

m = re.search(r'<style>(.*?)</style>', html, re.S)
css = m.group(1)
mbody = re.search(r'<body>(.*?)<script src="\.\./js/core/rng\.js"></script>', html, re.S)
bodyhtml = mbody.group(1)
# inline script: last <script> ... </script>
ms = re.findall(r'<script>\n(.*?)\n</script>', html, re.S)
script = ms[-1]
assert script.lstrip().startswith('(function () {'), script[:80]
a = script.index("'use strict';")
b = script.rindex('})();')
body = script[a + len("'use strict';"):b]
body = body.rstrip()
assert body.endswith('}') or body.endswith(';'), body[-80:]

def rep(old, new, cnt=1):
    global body
    assert old in body, 'MISSING: ' + old[:100]
    body = body.replace(old, new, cnt)

# 1. $ → shadow root
rep("var $ = function (id) { return document.getElementById(id); };",
    "var $ = function (id) { return root.querySelector('#' + id); };")

# 2. state from main game
old_state = """  var Q = new URLSearchParams(location.search);
  var scenario = Q.get('scenario') || '';
  var seed = Q.get('seed') || (scenario === 'kingdom' ? 'great-realm' : 'demo');
  var sizeKey = Q.get('size') || (scenario === 'kingdom' ? 'colossal' : 'triple');
  var mapArg = sizeKey === 'triple' ? { cols: 66, rows: 43 } : (sizeKey === 'colossal' ? { cols: 72, rows: 48 } : sizeKey);
  var st;
  try { st = LC.Game.newGame(seed, mapArg); }
  catch (e) { fail('生成对局失败：' + e.message); return; }
  LC.state = st;
  LC.UI = LC.UI || {};
  if (!st || !st.tiles || !st.cities || !st.cities.length) { fail('状态里没有地图'); return; }"""
assert old_state in body
body = body.replace(old_state, """  var Q = new URLSearchParams('');
  var scenario = '';
  var st = LC.state;
  if (!st || !st.tiles || !st.cities || !st.cities.length) { fail('状态里没有地图'); return; }
  var seed = st.seed || 'live';
  var sizeKey = st.cols + 'x' + st.rows;""")

# 3. 2D-mode setup block → stubs (main game owns its 2D map; LC.Render untouched)
i0 = body.index("  // ---------- 2D 战略地图（只读调用游戏自带 LC.Render 绘制到独立 canvas） ----------")
i1 = body.index("  function demoArmy2D() {", i0)
body = body[:i0] + """  // 0.6.3 主游戏接入：2D 由主游戏自己的地图负责，本模块不接管 LC.Render
  var map2d = $('map2d');
  var R2 = null;
  var mode2D = false, dirty2D = false, drag2D = null, switchTimer = null, camTween = null;
  var hoverArmyIdx = -1, selectedArmyIdx = -1, armyScreen = [];
  function resize2D() {}
""" + body[i1:]

# 4. initial view block → 3D raised view
i0 = body.index("  resize2D();\n  var initialView = Q.get('view') || 'top';")
i1 = body.index("  Array.prototype.forEach.call(document.querySelectorAll('[data-view]'), function (b) {", i0)
body = body[:i0] + "  setView('raised');\n" + body[i1:]

# 5. zoom-out from 3D → close overlay (back to main 2D map)
rep("if (zoom < 1.03 && !userDragging && !camTween) { enter2DFrom3D(); return; }",
    "if (zoom < 1.03 && !userDragging && !camTween) { if (LC.Map3D && LC.Map3D.close) LC.Map3D.close(); return; }")

# 6. animate with disposal guard
rep("  function animate() {\n    requestAnimationFrame(animate);\n",
    "  var __dead = false, __raf = 0;\n  function animate() {\n    if (__dead) return;\n    __raf = requestAnimationFrame(animate);\n")

# 7. resize listener named (removable) + host size
old_r = """  window.addEventListener('resize', function () {
    camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    computeFit();
    resize2D();
  });"""
assert old_r in body
body = body.replace(old_r, """  function __onResize() {
    camera.aspect = host.clientWidth / Math.max(1, host.clientHeight); camera.updateProjectionMatrix();
    renderer.setSize(host.clientWidth, host.clientHeight);
    computeFit();
  }
  window.addEventListener('resize', __onResize);""")
body = body.replace('window.innerWidth', 'host.clientWidth').replace('window.innerHeight', 'host.clientHeight')

# 7a. 0.7.11 3D 键位：左键拖=平移地图（抓手），右键拖=旋转/俯仰，滚轮=缩放；单击（位移≤6px）仍走选格/下令
rep("var controls = new THREE.OrbitControls(camera, renderer.domElement);",
    """var controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: -1 };
  controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
  controls.screenSpacePanning = true;
  controls.enablePan = true; controls.enableRotate = true; controls.enableZoom = true;
  // 0.7.13 关掉 OrbitControls 阻尼滑行：demo 原来是 enableDamping=true(dampingFactor .08)，
  // 点击时手只要带 2~5px 移动 → 镜头被平拖一下 → 松手后还继续滑，下一击落到的格子已经变了
  // （表现为“点棋子/点金格没反应、移不动”）。关掉后松手即停，指哪点哪。
  controls.enableDamping = false;
  // 0.7.12 左键拖=平移地图；Shift/Alt + 左键拖=旋转/俯仰（不占右键，避免浏览器右键菜单）；右键单击仍是下令/取消
  (function () {
    var dom = renderer.domElement;
    function setLeft(e) { controls.mouseButtons.LEFT = (e.shiftKey || e.altKey) ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN; }
    // 监听必须挂在 window 捕获阶段：OrbitControls 在 canvas 自身（目标阶段）先注册，挂在 canvas 上会晚于它
    window.addEventListener('pointerdown', function (e) { if (e.target === dom && e.button === 0) setLeft(e); }, true);
    window.addEventListener('pointerup', function (e) { if (e.button === 0 || e.button === 2) controls.mouseButtons.LEFT = THREE.MOUSE.PAN; }, true);
  })();""")

# 0.7.14 的 enableDamping=false 会被 demo 原下一行重新设回 true；这里把原行也改掉（否则修复无效）
rep("controls.enableDamping = true; controls.dampingFactor = 0.08;",
    "controls.enableDamping = false; controls.dampingFactor = 0.08;")

# 7b. 0.6.3-fix 浅迷雾（与 2D 同规则）：未探明近黑、已探明无视野压暗；敌军/敌城只在视野内显示
rep("  var region = st.tiles.slice();", """  var region = st.tiles.slice();
  var __pv = st.civs && st.civs[st.playerCiv];
  var __fog = !!(__pv && __pv.seen && __pv.visible);
  function __tileSeen(ti) { return !__fog || !!__pv.seen[ti]; }
  function __tileVisible(ti) { return !__fog || !!__pv.visible[ti]; }
  function __ownerVisible(owner, tileIdx) { return owner === st.playerCiv || __tileVisible(tileIdx); }""")

rep("""  st.cities.forEach(function (city) {
    var t = st.tiles[city.tile]; if (!t) return;
    var c = centerOf(t), civ = st.civs[city.owner] || { color: '#c9a25a' };""",
    """  st.cities.forEach(function (city) {
    var t = st.tiles[city.tile]; if (!t) return;
    if (!__ownerVisible(city.owner, city.tile)) return;
    var c = centerOf(t), civ = st.civs[city.owner] || { color: '#c9a25a' };""")

rep("""    st.armies.forEach(function (a) {
      // 0.7.18 城内驻军：不再摆兵棋/低模兵，改为城上守军圆牌（一城一张，汇总城内全部驻军）""",
    """    st.armies.forEach(function (a) {
      if (!__ownerVisible(a.owner, a.tile)) return;
      // 0.7.18 城内驻军：不再摆兵棋/低模兵，改为城上守军圆牌（一城一张，汇总城内全部驻军）""")

# 8. picking + close hooks + camera restore, appended before the loading hide / animate() call
pick = r"""
  // ---------- 0.6.3 接入主游戏：3D 拾取 + 与 2D 共用选中/指令（左键选择、右键下令） ----------
  var __ray = new THREE.Raycaster(), __ndc = new THREE.Vector2(), __downPt = null, __lastPickGarrisonTile = -1;
  var __ring = new THREE.Mesh(new THREE.RingGeometry(0.90, 1.04, 6), new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
  __ring.rotation.x = -Math.PI / 2; __ring.rotation.z = Math.PI / 6; __ring.visible = false; scene.add(__ring);
  // 0.7.18 守军圆牌：射线命中圆牌 → {tile, d}（按距离与兵棋/地形比较，避免抢走前面兵棋的点击）
  function __garrisonHit(ev) {
    if (!garrisonGroup || !garrisonGroup.visible) return null;
    var rr = renderer.domElement.getBoundingClientRect();
    __ndc.x = ((ev.clientX - rr.left) / Math.max(1, rr.width)) * 2 - 1;
    __ndc.y = -((ev.clientY - rr.top) / Math.max(1, rr.height)) * 2 + 1;
    __ray.setFromCamera(__ndc, camera);
    var gh = __ray.intersectObject(garrisonGroup, true);
    for (var i = 0; i < gh.length; i++) {
      var o = gh[i].object, tile = -1, p = o;
      while (p && p !== garrisonGroup) { if (p.userData && typeof p.userData.garrisonTile === 'number') { tile = p.userData.garrisonTile; break; } p = p.parent; }
      if (tile >= 0) return { tile: tile, d: gh[i].distance };
    }
    return null;
  }
  function __tileFromEvent(ev) {
    __lastPickGarrisonTile = -1;
    var r = renderer.domElement.getBoundingClientRect();
    __ndc.x = ((ev.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
    __ndc.y = -((ev.clientY - r.top) / Math.max(1, r.height)) * 2 + 1;
    __ray.setFromCamera(__ndc, camera);
    var __ghit = __garrisonHit(ev);
    // 0.7.7 兵棋拾取：先测兵棋模型（命中棋子 → 映射回军团真实所在格），再与地形命中比距离
    var chD = Infinity, chTile = -1;
    if (chessActive && chessGroup && chessGroup.visible) {
      var ch = __ray.intersectObject(chessGroup, true);
      for (var ci = 0; ci < ch.length; ci++) {
        var o = ch[ci].object, tileM = -1, p = o;
        while (p && p !== chessGroup) { if (p.userData && typeof p.userData.chessTile === 'number' && p.userData.chessTile >= 0) { tileM = p.userData.chessTile; break; } p = p.parent; }
        if (tileM >= 0 && ch[ci].distance < chD) { chD = ch[ci].distance; chTile = tileM; }
      }
    }
    var hits = __ray.intersectObject(terrainMesh, false);
    var terD = (hits && hits.length) ? hits[0].distance : Infinity, terTile = -1;
    if (hits && hits.length) { var t = tileAtWorld(hits[0].point.x, hits[0].point.z); if (t) terTile = t.i; }
    if (__ghit && __ghit.tile >= 0 && __ghit.d <= Math.min(chD, terD)) { __lastPickGarrisonTile = __ghit.tile; return __ghit.tile; }
    if (chTile >= 0 && (terTile < 0 || chD <= terD)) {
      // 0.7.17 已选中军团时，点到自己那颗展示棋子压着的可达目标格 → 按目标格下达移动（不再只是重选自己）
      if (terTile >= 0 && LC.UI && LC.UI.selArmy && LC.UI.reach && LC.UI.reach[terTile]) {
        var __sown = LC.Game.getArmy(st, LC.UI.selArmy);
        if (__sown && chTile === __sown.tile) return terTile;
      }
      return chTile;
    }
    // 0.7.17 已选中军团时，光标落在可达目标格上：目标格优先于后面“靠近棋子”的容错吸附
    if (terTile >= 0 && LC.UI && LC.UI.selArmy && LC.UI.reach && LC.UI.reach[terTile]) return terTile;
    // 0.7.12 点选容错：光标落在兵棋屏幕位置的 18px 内也算点到该棋（返回兵棋真实格，不是它错开显示的那格）
    try {
      if (chessActive && chessGroup && chessGroup.visible && chessSpots && chessSpots.length) {
        var __sb = -1, __sd = 18 * 18, __qv = new THREE.Vector3();
        for (var __qi = 0; __qi < chessSpots.length; __qi++) {
          var __qs = chessSpots[__qi];
          if (__qs.tile === undefined || __qs.tile === null || __qs.tile < 0) continue;
          __qv.set(__qs.x, __qs.y + 0.45, __qs.z).project(camera);
          if (__qv.z > 1) continue;
          var __qx = (__qv.x * 0.5 + 0.5) * r.width + r.left - ev.clientX, __qy = (-__qv.y * 0.5 + 0.5) * r.height + r.top - ev.clientY;
          if (__qx * __qx + __qy * __qy < __sd) { __sd = __qx * __qx + __qy * __qy; __sb = __qs.tile; }
        }
        if (__sb >= 0) return __sb;
      }
    } catch (__e) { }
    // 0.7.17 兵棋模型加载中/失败时的低模棋子：按展示位屏幕段（底座到顶）吸附回军团真实格
    try {
      var __ab = -1, __ad = 18 * 18, __av = new THREE.Vector3(), __av2 = new THREE.Vector3();
      for (var __ai = 0; __ai < armyEntries.length; __ai++) {
        var __ae = armyEntries[__ai]; if (!__ae || !__ae.real || __ae.px === undefined) continue;
        __av.set(__ae.px, __ae.py + 0.06, __ae.pz).project(camera);
        __av2.set(__ae.px, __ae.py + 0.62, __ae.pz).project(camera);
        if (__av.z > 1 || __av2.z > 1) continue;
        var __ax1 = (__av.x * 0.5 + 0.5) * r.width + r.left, __ay1 = (-__av.y * 0.5 + 0.5) * r.height + r.top;
        var __ax2 = (__av2.x * 0.5 + 0.5) * r.width + r.left, __ay2 = (-__av2.y * 0.5 + 0.5) * r.height + r.top;
        var __vx = __ax2 - __ax1, __vy = __ay2 - __ay1, __l2 = __vx * __vx + __vy * __vy;
        var __t = __l2 > 0 ? ((ev.clientX - __ax1) * __vx + (ev.clientY - __ay1) * __vy) / __l2 : 0;
        if (__t < 0) __t = 0; else if (__t > 1) __t = 1;
        var __dx = __ax1 + __vx * __t - ev.clientX, __dy = __ay1 + __vy * __t - ev.clientY, __d = __dx * __dx + __dy * __dy;
        if (__d < __ad) { __ad = __d; __ab = __ae.tile; }
      }
      if (__ab >= 0) return __ab;
    } catch (__e3) { }
    if (terTile >= 0) return terTile;
    // 0.7.6 拾取容错：射线未命中地形时，按屏幕距离吸附到最近兵棋/格子（22px 内）
    try {
      var v = new THREE.Vector3(), mx = ev.clientX - r.left, my = ev.clientY - r.top, best = -1, bd = 22 * 22;
      if (chessActive && chessGroup && chessGroup.visible) {
        for (var si = 0; si < chessSpots.length; si++) {
          var sp = chessSpots[si]; v.set(sp.x, sp.y + 0.7, sp.z).project(camera);
          if (v.z > 1) continue;
          var sx0 = (v.x * 0.5 + 0.5) * r.width, sy0 = (-v.y * 0.5 + 0.5) * r.height;
          var dx0 = sx0 - mx, dy0 = sy0 - my, d0 = dx0 * dx0 + dy0 * dy0;
          if (d0 < bd) { bd = d0; best = (sp.tile === undefined || sp.tile === null) ? -1 : sp.tile; }
        }
        if (best >= 0) return best;
      }
      for (var i = 0; i < st.tiles.length; i++) {
        var c = centerOf(st.tiles[i]);
        v.set(c.x, Math.max(terrainY(c.x, c.z), WATER_Y) + 0.1, c.z).project(camera);
        if (v.z > 1) continue;
        var sx = (v.x * 0.5 + 0.5) * r.width, sy = (-v.y * 0.5 + 0.5) * r.height;
        var dx = sx - mx, dy = sy - my, d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = i; }
      }
      return best;
    } catch (e) { return -1; }
  }
  // 0.7.7 测试/诊断用接口：屏幕点拾取 & 兵棋状态
  LC.Map3D._pickAt = function (clientX, clientY) { return __tileFromEvent({ clientX: clientX, clientY: clientY }); };
  LC.Map3D._chessInfo = function () {
    var m = {}, dup = 0;
    for (var i = 0; i < chessSpots.length; i++) {
      var k = Math.round(chessSpots[i].x * 50) + ',' + Math.round(chessSpots[i].z * 50);
      if (m[k]) dup++; m[k] = 1;
    }
    var rr0 = renderer.domElement.getBoundingClientRect(), vv0 = new THREE.Vector3();
    function __scr0(sp, dy) { vv0.set(sp.x, sp.y + dy, sp.z).project(camera); return [rr0.left + (vv0.x * 0.5 + 0.5) * rr0.width, rr0.top + (-vv0.y * 0.5 + 0.5) * rr0.height]; }
    return { active: !!chessActive, fail: !!window.__LCChessFail, loading: !!window.__LCChessLoading, tpl: Object.keys(window.__LCChessTpl || {}), spots: chessSpots.length, groups: chessGroup ? chessGroup.children.length : 0, samePos: dup, disp: chessSpots.map(function (s) { return s.dispTile; }), tiles: chessSpots.map(function (s) { return s.tile; }), tiers: chessSpots.map(function (s) { return s.tier; }), kinds: chessSpots.map(function (s) { return s.kind || 'chess'; }), screen: chessSpots.map(function (s) { return __scr0(s, 0.45); }), screenHigh: chessSpots.map(function (s) { return __scr0(s, 0.8); }), legacyShown: !!(armiesMesh && armiesMesh.visible) };
  };
  function __placeRing(idx) {
    if (idx < 0 || !st.tiles[idx]) { __ring.visible = false; return; }
    var c = centerOf(st.tiles[idx]);
    __ring.position.set(c.x, Math.max(terrainY(c.x, c.z), WATER_Y) + 0.14, c.z); __ring.visible = true;
  }
  var __cv = renderer.domElement;
  __cv.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
  // 0.7.15 MapView：3D 只注册自己的视图；点选/悬停统一由 LC.MapView 分发（window 上一套 pointer 监听）
  if (LC.MapView) LC.MapView.register('3d', {
    name: '3d',
    clickSlop: 16,
    surfaceHit: function (ev) { return document.elementFromPoint(ev.clientX, ev.clientY) === host; },
    pick: function (clientX, clientY) { return __tileFromEvent({ clientX: clientX, clientY: clientY }); },
    pickMeta: function () { return __lastPickGarrisonTile >= 0 ? { kind: 'garrison', tile: __lastPickGarrisonTile } : null; },
    down: function (ev) { __downPt = { x: ev.clientX, y: ev.clientY, b: ev.button }; },
    move: function (ev) {
      if (__downPt) return;
      if (document.elementFromPoint(ev.clientX, ev.clientY) !== host) { __ring.visible = false; if (__pathLine) __pathLine.visible = false; return; }
      var __pi = __tileFromEvent(ev);
      __placeRing(__pi);
      if (__updatePath) __updatePath(__pi);
    },
    up: function (ev) { __downPt = null; },
    cancel: function () { __downPt = null; __ring.visible = false; if (__pathLine) __pathLine.visible = false; }
  });

  LC.Map3D._getCam = function () {
    try { return { p: camera.position.toArray(), t: controls.target.toArray() }; } catch (e) { return null; }
  };
  LC.Map3D._close = function () {
    if (__dead) return;
    __dead = true;
    try { clearInterval(__hlTimer); } catch (e) { }
    try { document.body.classList.remove('mode3d'); } catch (e) { }
    try { cancelAnimationFrame(__raf); } catch (e) { }
    try { window.removeEventListener('resize', __onResize); } catch (e) { }
    try { controls.dispose(); } catch (e) { }
    try { renderer.dispose(); } catch (e) { }
    if (host && host.parentNode) host.parentNode.removeChild(host);
    LC.Map3D.active = false; LC.Map3D._close = null;
    var tb = document.querySelector('[data-action="toggle-3d"]'); if (tb) tb.textContent = '3D';
  };
  if (LC.Map3D._keepCam) {
    var __kc = LC.Map3D._keepCam; LC.Map3D._keepCam = null;
    try { camera.position.fromArray(__kc.p); controls.target.fromArray(__kc.t); controls.update(); } catch (e) { }
  }
  // 0.7.32 镜头跟随修复：必须先还原用户相机（_keepCam），再消费“重建后待跟随”。
  // 旧顺序相反：focusTileFollow 在还原前调用，off/fromT 取到的是 setView('raised') 的默认机位
  // （目标=全图中心、距离=fitDist*0.48、极角 1.0）；重建后镜头先跳到默认全图视角（很远）再缓回军团新格，且用户的缩放/俯仰被覆盖。
  try { lastZoom = fitDist / Math.max(0.001, camera.position.distanceTo(controls.target)); } catch (e) { }
  // 0.7.22 B-007：场景重建后消费待处理的跟随目标（仅在 1.6s 内有效）
  if (LC.Map3D._pendingFollowTile && performance.now() - LC.Map3D._pendingFollowTile.t < 1600) {
    var __pfti = LC.Map3D._pendingFollowTile.idx; LC.Map3D._pendingFollowTile = null;
    try { focusTileFollow(__pfti, { dur: 450 }); } catch (e) { }
  }
  try { document.body.classList.add('mode3d'); } catch (e) { }
  LC.Map3D.active = true;
  LC.Map3D._sigNow = LC.Map3D._sig ? LC.Map3D._sig(st) : '';
  // 0.7.12 3D 里的操作反馈：可达格高亮（金=移动、红=进攻）、选中环、悬停路径（对应 2D 的金边格/金框/虚线）
  var __hlGroup = new THREE.Group(); scene.add(__hlGroup);
  __hlGroup.children && (__hlGroup.renderOrder = 9);
  var __hlGeo = new THREE.CircleGeometry(1, 6, -Math.PI / 2); __hlGeo.rotateX(-Math.PI / 2);
  var __hlRingGeo = new THREE.RingGeometry(0.86, 1.0, 6, 1, -Math.PI / 2); __hlRingGeo.rotateX(-Math.PI / 2);
  var __selRing = new THREE.Mesh(__hlRingGeo, new THREE.MeshBasicMaterial({ color: 0xfff0b8, transparent: true, opacity: 0.95, depthWrite: false, depthTest: false, side: THREE.DoubleSide }));
  __selRing.visible = false; __selRing.renderOrder = 10; scene.add(__selRing);
  var __pathGeo = new THREE.BufferGeometry();
  var __pathPos = new Float32Array(64 * 3);
  __pathGeo.setAttribute('position', new THREE.BufferAttribute(__pathPos, 3));
  __pathGeo.setDrawRange(0, 0);
  var __pathLine = new THREE.Line(__pathGeo, new THREE.LineBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.95, depthWrite: false }));
  __pathLine.visible = false; scene.add(__pathLine);
  var __hlSig = null, __hlTimer = 0;
  function __hlTick() {
    var s = LC.state, ui = LC.UI || {};
    var sa = ui.selArmy && LC.Game.getArmy(s, ui.selArmy);
    var sig = (ui.selArmy || '') + '|' + (ui.selCity || '') + '|' + (ui.selTile === undefined || ui.selTile === null ? '' : ui.selTile) + '|' + (sa ? sa.tile : '') + '|' + Object.keys(ui.reach || {}).join(',');
    if (sig === __hlSig) return;
    __hlSig = sig;
    for (var i = __hlGroup.children.length - 1; i >= 0; i--) { var m = __hlGroup.children[i]; __hlGroup.remove(m); if (m.material) m.material.dispose(); }
    var reach = ui.reach || {};
    for (var k in reach) {
      var idx = Number(k), t = s.tiles[idx]; if (!t) continue;
      var c = centerOf(t), y = Math.max(SEA_Y + 0.015, terrainY(c.x, c.z)) + 0.075;
      var atk = !!(reach[k] && reach[k].attack), col = atk ? 0xe2574a : 0xf2d58a;
      var fill = new THREE.Mesh(__hlGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: atk ? 0.36 : 0.2, depthWrite: false, depthTest: false, side: THREE.DoubleSide }));
      fill.position.set(c.x, y, c.z); fill.scale.set(S * 0.93, 1, S * 0.93); fill.renderOrder = 9; __hlGroup.add(fill);
      var ring = new THREE.Mesh(__hlRingGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, depthWrite: false, depthTest: false, side: THREE.DoubleSide }));
      ring.position.set(c.x, y + 0.012, c.z); ring.scale.set(S * 0.93, 1, S * 0.93); ring.renderOrder = 9; __hlGroup.add(ring);
    }
    var selT = -1;
    if (ui.selArmy && sa) selT = sa.tile;
    else if (ui.selCity) { var sc = LC.Game.getCity(s, ui.selCity); if (sc) selT = sc.tile; }
    else if (ui.selTile !== undefined && ui.selTile !== null && s.tiles[ui.selTile]) selT = ui.selTile;
    if (selT >= 0) {
      var stt = s.tiles[selT], sc2 = centerOf(stt);
      __selRing.position.set(sc2.x, Math.max(SEA_Y + 0.015, terrainY(sc2.x, sc2.z)) + 0.09, sc2.z);
      __selRing.scale.set(S * 0.98, 1, S * 0.98); __selRing.visible = true;
    } else __selRing.visible = false;
  }
  function __updatePath(idx) {
    try {
      var s = LC.state, ui = LC.UI || {};
      var sa = ui.selArmy && LC.Game.getArmy(s, ui.selArmy);
      if (!sa || idx < 0 || !(ui.reach && ui.reach[idx]) || idx === sa.tile) { __pathLine.visible = false; __pathGeo.setDrawRange(0, 0); return; }
      var fp = LC.Game.findPath(s, s.civs[s.playerCiv].id, sa.tile, idx, { settler: sa.settler, fleet: !!sa.fleet });
      if (!fp || !fp.path || fp.path.length < 2) { __pathLine.visible = false; return; }
      var n = Math.min(fp.path.length, 64), pos = __pathGeo.attributes.position.array;
      for (var i = 0; i < n; i++) { var c = centerOf(s.tiles[fp.path[i]]); pos[i * 3] = c.x; pos[i * 3 + 1] = Math.max(SEA_Y + 0.02, terrainY(c.x, c.z)) + 0.22; pos[i * 3 + 2] = c.z; }
      __pathGeo.setDrawRange(0, n); __pathGeo.attributes.position.needsUpdate = true;
      __pathLine.visible = true;
    } catch (e) { __pathLine.visible = false; }
  }
  LC.Map3D._hlInfo = function () {
    var onTop = true;
    for (var hi = 0; hi < __hlGroup.children.length; hi++) { var hm = __hlGroup.children[hi]; if (!hm.material || hm.material.depthTest !== false) onTop = false; }
    if (__selRing.material.depthTest !== false) onTop = false;
    return { reach: __hlGroup.children.length, selVisible: !!__selRing.visible, pathVisible: !!(__pathLine && __pathLine.visible), onTop: onTop };
  };
  __hlTimer = setInterval(function () { if (!__dead) { try { __hlTick(); } catch (e) { } } }, 120);

  // 0.7.11 从主 2D 地图放大自动进 3D：_focusTile / _focusZoom 由 LC.Render 传入，镜头对准当时视野中心
  if (LC.Map3D._focusTile !== undefined && LC.Map3D._focusTile !== null) {
    var __fti = LC.Map3D._focusTile; LC.Map3D._focusTile = null;
    var __fz = LC.Map3D._focusZoom || 2.6; LC.Map3D._focusZoom = null;
    try {
      var __ft = st.tiles[__fti];
      if (__ft) {
        var __fc = centerOf(__ft);
        var __z3 = Math.max(1.6, Math.min(3.2, __fz * 0.75));
        tweenCamera(__fc.x, Math.max(0.5, terrainY(__fc.x, __fc.z) + 0.4), __fc.z, 0.30, 0.95, 1, fitDist / __z3);
      }
    } catch (e) { }
  }
"""

# ---------------- 7c. 0.7.12 3D 真迷雾：未探明格不建地形/水/山/树/物/归属/边界，只在主地形循环里画“羊皮纸浮雕” ----------------
def rep_opt(old, new):
    global body
    if old in body:
        body = body.replace(old, new, 1)
        return True
    return False
rep_opt("""  region.forEach(function (t) {
    var c = centerOf(t);
    if (isSeaTile(t)) {""", """  region.forEach(function (t) {
    var c = centerOf(t);
    if (!__tileSeen(t.i)) {
      // 0.7.12 真迷雾（未探明）：不画地形色/水色，只画一张羊皮纸浮雕（高度明暗 + 淡格线），不暴露地形色、归属、地物
      var __upaper = hexLin('#e3d8bd');
      function __uh(x, z) { return Math.max(SEA_Y + 0.015, terrainY(x, z)); }
      function __uc() { return __upaper; }
      var __ur = ring12(c.x, c.z, __uh, __uc);
      var __uch = Math.max(SEA_Y + 0.015, terrainY(c.x, c.z));
      for (var __j = 0; __j < 12; __j++) {
        var __u1 = __ur[__j], __u2 = __ur[(__j + 1) % 12];
        var __uhA = (__uch + __u1.h + __u2.h) / 3;
        var __um = 0.80 + Math.max(0, Math.min(0.22, (__uhA - SEA_Y) * 0.12)) + rng() * 0.05;
        bmTer.tri([c.x, __uch, c.z], [__u1.x, __u1.h, __u1.z], [__u2.x, __u2.h, __u2.z], tint(__upaper, __um));
      }
      for (var __k = 0; __k < 6; __k++) {
        var __g1 = __ur[__k * 2], __gm = __ur[__k * 2 + 1], __g2 = __ur[(__k * 2 + 2) % 12];
        gridEdges.push(__g1.x, __g1.h + 0.025, __g1.z, __gm.x, __gm.h + 0.025, __gm.z, __gm.x, __gm.h + 0.025, __gm.z, __g2.x, __g2.h + 0.025, __g2.z);
      }
      return;
    }
    if (isSeaTile(t)) {""")

rep_opt("""  region.forEach(function (t) {
    if (isSeaTile(t) || isRiverTile(t)) return;
    var c = centerOf(t);""", """  region.forEach(function (t) {
    if (isSeaTile(t) || isRiverTile(t)) return;
    if (!__tileSeen(t.i)) return;
    var c = centerOf(t);""")

rep_opt("""  // 河/湖入海口的落差墙：河面比海面高时补齐
  region.forEach(function (t) {
    if (!isRiverTile(t)) return;""", """  // 河/湖入海口的落差墙：河面比海面高时补齐
  region.forEach(function (t) {
    if (!isRiverTile(t)) return;
    if (!__tileSeen(t.i)) return;""")

rep_opt("""  // big river banks
  region.forEach(function (t) {
    if (t.terrain !== 'river') return;""", """  // big river banks
  region.forEach(function (t) {
    if (t.terrain !== 'river') return;
    if (!__tileSeen(t.i)) return;""")

rep_opt("""  region.forEach(function (t) {
    if (t.owner === null || t.owner === undefined || isWater(t)) return;
    ownerCivs[t.owner] = 1;""", """  region.forEach(function (t) {
    if (t.owner === null || t.owner === undefined || isWater(t)) return;
    if (!__tileSeen(t.i)) return;
    ownerCivs[t.owner] = 1;""")

rep_opt("""  // city borders
  var borderPos = [];
  region.forEach(function (t) {
    if (t.cityId === null || t.cityId === undefined) return;""", """  // city borders
  var borderPos = [];
  region.forEach(function (t) {
    if (t.cityId === null || t.cityId === undefined) return;
    if (!__tileSeen(t.i)) return;""")

rep_opt("""  region.forEach(function (t) {
    var eo = effOwner[t.i]; if (eo === undefined) return;""", """  region.forEach(function (t) {
    var eo = effOwner[t.i]; if (eo === undefined) return;
    if (!__tileSeen(t.i)) return;""")

rep_opt("""      if (en === eo) continue;
      if (en !== undefined && nb < t.i) continue;""", """      if (en === eo) continue;
      if (en !== undefined && nb < t.i) continue;
      if (!__tileSeen(nb)) continue;""")

rep_opt("var mtTiles = region.filter(function (t) { return t.terrain === 'mountain'; });",
    "var mtTiles = region.filter(function (t) { return t.terrain === 'mountain' && __tileSeen(t.i); });")

rep_opt("""  region.forEach(function (t) {
    if (t.terrain !== 'forest' && t.terrain !== 'woodland') return;""", """  region.forEach(function (t) {
    if (t.terrain !== 'forest' && t.terrain !== 'woodland') return;
    if (!__tileSeen(t.i)) return;""")

rep_opt("""  region.forEach(function (t) {
    if (t.terrain !== 'grassland' && t.terrain !== 'plains' && t.terrain !== 'hills') return;""", """  region.forEach(function (t) {
    if (t.terrain !== 'grassland' && t.terrain !== 'plains' && t.terrain !== 'hills') return;
    if (!__tileSeen(t.i)) return;""")

rep_opt("""  region.forEach(function (t) {
    var terr = t.terrain;
    if (terr !== 'desert' && terr !== 'desert_plains' && terr !== 'tundra' && terr !== 'marsh' &&""", """  region.forEach(function (t) {
    var terr = t.terrain;
    if (!__tileSeen(t.i)) return;
    if (terr !== 'desert' && terr !== 'desert_plains' && terr !== 'tundra' && terr !== 'marsh' &&""")

rep_opt("""  if (mtTiles.length) {
    region.forEach(function (t) {
      if (t.terrain !== 'river' || lakeSet[t.i]) return;""", """  if (mtTiles.length) {
    region.forEach(function (t) {
      if (t.terrain !== 'river' || lakeSet[t.i]) return;
      if (!__tileSeen(t.i)) return;""")

rep_opt("""  Object.keys(st.riverEdges || {}).forEach(function (ek) {
    var parts = ek.split('-');
    addRiverEdge(Number(parts[0]), Number(parts[1]), st.riverEdges[ek]);""", """  Object.keys(st.riverEdges || {}).forEach(function (ek) {
    var parts = ek.split('-');
    if (!__tileSeen(Number(parts[0])) || !__tileSeen(Number(parts[1]))) return;
    addRiverEdge(Number(parts[0]), Number(parts[1]), st.riverEdges[ek]);""")

rep_opt("""  region.forEach(function (t) {
    if (isWater(t) || t.terrain === 'mountain' || !t.cityId) return;""", """  region.forEach(function (t) {
    if (isWater(t) || t.terrain === 'mountain' || !t.cityId) return;
    if (!__tileSeen(t.i)) return;""")

rep_opt("""  region.forEach(function (t) {
    if (isWater(t) || t.terrain === 'mountain') return;
    if (LC.Game.cityCenterAt(st, t.i)) return;""", """  region.forEach(function (t) {
    if (isWater(t) || t.terrain === 'mountain') return;
    if (!__tileSeen(t.i)) return;
    if (LC.Game.cityCenterAt(st, t.i)) return;""")

rep_opt("""  var drawnRoadEdges = {};
  region.forEach(function (t) {
    if (!t.road) return;""", """  var drawnRoadEdges = {};
  region.forEach(function (t) {
    if (!t.road) return;
    if (!__tileSeen(t.i)) return;""")

rep_opt("""      var nt = st.tiles[nb]; if (!nt || (!nt.road && !LC.Game.cityCenterAt(st, nb))) return;
      if (nt.road && nb < t.i) return;""", """      var nt = st.tiles[nb]; if (!nt || (!nt.road && !LC.Game.cityCenterAt(st, nb))) return;
      if (!__tileSeen(nb)) return;
      if (nt.road && nb < t.i) return;""")
print('[7c] tileSeen-skip injections applied:', body.count('__tileSeen(t.i)) return'))

anchor = "  $('loading').style.display = 'none';\n  animate();"
assert anchor in body
fog = r"""
  // 0.7.12 3D 迷雾：未探明 = 羊皮纸浮雕（主地形循环里生成，没有盖板、不漏山）；这里只做“已探明无视野”的暖灰褪色薄罩（贴着地形，不悬空）
  if (LC.Map3D) LC.Map3D._fogInfo = { on: false, unseen: 0, seenOnly: 0 };
  if (__fog) {
    var __fSeenPos = [];
    var __fUnseenN = 0, __fSeenN = 0;
    function __fPush(a, b, c) { __fSeenPos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); }
    function __fMid(a, b) { var mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2; return [mx, Math.max(SEA_Y + 0.015, terrainY(mx, mz)) + 0.12, mz]; }
    function __fSub(a, b, c, depth) {
      if (depth <= 0) { __fPush(a, b, c); return; }
      var mab = __fMid(a, b), mbc = __fMid(b, c), mca = __fMid(c, a);
      __fSub(a, mab, mca, depth - 1); __fSub(mab, b, mbc, depth - 1);
      __fSub(mca, mbc, c, depth - 1); __fSub(mab, mbc, mca, depth - 1);
    }
    st.tiles.forEach(function (t) {
      if (!__tileSeen(t.i)) { __fUnseenN++; return; }
      if (__tileVisible(t.i)) return;
      __fSeenN++;
      var c = centerOf(t), cs = [];
      for (var k = 0; k < 6; k++) { var cc = cornerOf(c.x, c.z, k); cs.push([cc[0], Math.max(SEA_Y + 0.015, terrainY(cc[0], cc[1])) + 0.12, cc[1]]); }
      var ctr = [c.x, Math.max(SEA_Y + 0.015, terrainY(c.x, c.z)) + 0.12, c.z];
      for (k = 0; k < 6; k++) __fSub(ctr, cs[k], cs[(k + 1) % 6], 0);
    });
    if (__fSeenPos.length) {
      var __fGeo = new THREE.BufferGeometry();
      __fGeo.setAttribute('position', new THREE.Float32BufferAttribute(__fSeenPos, 3));
      var __fMat = new THREE.MeshBasicMaterial({ color: 0x9a9180, transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
      var __fMesh = new THREE.Mesh(__fGeo, __fMat); __fMesh.renderOrder = 6; group.add(__fMesh);
    }
    if (LC.Map3D) LC.Map3D._fogInfo = { on: true, unseen: __fUnseenN, seenOnly: __fSeenN, top: 0.12 };
  }
"""
body = body.replace(anchor, pick + "\n" + fog + "\n" + anchor)

# CSS: scope root/body selectors to :host
css = css.replace(':root{', ':host{').replace('html,body{', ':host{')
css += "\n.topbar,.note,.stats,#legend,.dock,.frame,#loading{display:none!important}\n#map2d{display:none!important}\n#app{position:absolute!important;inset:0!important}\ncanvas{display:block}\n"

head = """/* 0.6.3 3D 近景：map_demos/map3d_full.html 原样搬入（由 tools/gen_map3d_demo.py 生成；引擎部分不要手改）
 * 同一套 DEMO 渲染管线（连续高度场、山脊/雪线、密林、湖/河、城墙/农田、五级兵棋（GLB）、LCProps 改良/资源模型、LOD）。
 * 挂载：Shadow DOM #map3dHost（#mapWrap 内）；左键选择、右键下令，走主游戏同一套 LC.UI.handleMapClick 选中/指令逻辑。 */
(function () {
  'use strict';
  var LC = window.LC;
  if (!LC) return;
  var M3 = LC.Map3D = LC.Map3D || {};
  var DEMO_CSS = """ + json.dumps(css, ensure_ascii=False) + """;
  var DEMO_HTML = """ + json.dumps(bodyhtml, ensure_ascii=False) + """;
  M3.active = false; M3._close = null;
  M3.open = function () {
    if (M3.active) return;
    if (!LC.state || !window.THREE || !THREE.OrbitControls || !window.LCProps) return;
    var wrap = document.getElementById('mapWrap'); if (!wrap) return;
    var host = document.createElement('div'); host.id = 'map3dHost';
    host.style.cssText = 'position:absolute;inset:0;z-index:2;display:block;';
    wrap.appendChild(host);
    var root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
    root.innerHTML = '<style>' + DEMO_CSS + '</style>' + DEMO_HTML;
"""
tail = """
  };
  M3.close = function () { if (__rfTimer) { clearTimeout(__rfTimer); __rfTimer = 0; } if (M3._close) M3._close(); };
  M3.toggle = function () { if (M3.active) M3.close(); else M3.open(); };
  M3._sig = function (st) {
    if (!st) return '';
    // 只纳入 3D 场景真正用到的字段（城/军团位置与归属、领地改良道路、影响迷雾的 pop>=7）
    var s = st.playerCiv + '';
    for (var i = 0; i < st.armies.length; i++) s += '|a' + st.armies[i].id + ':' + st.armies[i].owner + ':' + st.armies[i].tile + ':' + st.armies[i].divisions.length + ':' + (st.armies[i].fleet ? 1 : 0) + (st.armies[i].settler ? 1 : 0) + (st.armies[i].engineer ? 1 : 0);
    for (var j = 0; j < st.cities.length; j++) { var c = st.cities[j]; s += '|c' + c.id + ':' + c.owner + ':' + c.tile + ':' + (c.capital ? 1 : 0) + ':' + (c.kind === 'town' ? 1 : 0) + ':' + (c.pop || 0) + ':' + (c.spec || '') + ':' + ((c.buildings || []).join(',')); }
    for (var k = 0; k < st.tiles.length; k++) {
      var t = st.tiles[k];
      if (t.owner !== null && t.owner !== undefined) s += '|t' + k + ':' + (t.improvement || '') + ':' + (t.road ? 1 : 0) + ':' + (t.owner === undefined ? '' : t.owner) + ':' + (t.cityId || '') + ':' + (t.wonder || '');
    }
    return s;
  };
  var __rfTimer = 0;
  M3.refreshIfNeeded = function () {
    if (!M3.active) return;
    var st = LC.state; if (!st) return;
    var sig = M3._sig(st);
    if (sig === M3._sigNow) return;
    if (__rfTimer) return;
    // 合并同一帧内的多次状态变化，避免连续重建整场景
    __rfTimer = setTimeout(function () {
      __rfTimer = 0;
      if (!M3.active) return;
      var s2 = LC.state; if (!s2) return;
      var sg = M3._sig(s2);
      if (sg === M3._sigNow) return;
      M3._sigNow = sg;
      M3._keepCam = M3._getCam ? M3._getCam() : null;
      M3._close();
      M3.open();
    }, 0);
  };
})();
"""
# 0.7.32 镜头跟随修复：demo 末尾原有的“消费待跟随”块，从生成物正文里移除，改由上面注入的 _keepCam 还原块在还原之后消费
rep("""  // 0.7.22 B-007：场景重建后消费待处理的跟随目标（仅在 1.6s 内有效）
  if (LC.Map3D._pendingFollowTile && performance.now() - LC.Map3D._pendingFollowTile.t < 1600) {
    var __pfti = LC.Map3D._pendingFollowTile.idx; LC.Map3D._pendingFollowTile = null;
    try { focusTileFollow(__pfti, { dur: 450 }); } catch (e) { }
  }
""", "")
out = head + body + tail
open(os.path.join(ROOT, 'js', 'ui', 'map3d.js'), 'w', encoding='utf-8', newline='\n').write(out)
print('written js/ui/map3d.js', len(out))
