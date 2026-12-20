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
  controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
  controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
  controls.screenSpacePanning = true;
  controls.enablePan = true; controls.enableRotate = true; controls.enableZoom = true;""")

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
      var dt = pickArmyDisplayTile(a.tile, __dispUsed); if (dt < 0) return;""",
    """    st.armies.forEach(function (a) {
      if (!__ownerVisible(a.owner, a.tile)) return;
      var dt = pickArmyDisplayTile(a.tile, __dispUsed); if (dt < 0) return;""")

# 8. picking + close hooks + camera restore, appended before the loading hide / animate() call
pick = r"""
  // ---------- 0.6.3 接入主游戏：3D 拾取 + 与 2D 共用选中/指令（左键选择、右键下令） ----------
  var __ray = new THREE.Raycaster(), __ndc = new THREE.Vector2(), __downPt = null;
  var __ring = new THREE.Mesh(new THREE.RingGeometry(0.90, 1.04, 6), new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
  __ring.rotation.x = -Math.PI / 2; __ring.rotation.z = Math.PI / 6; __ring.visible = false; scene.add(__ring);
  function __tileFromEvent(ev) {
    var r = renderer.domElement.getBoundingClientRect();
    __ndc.x = ((ev.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
    __ndc.y = -((ev.clientY - r.top) / Math.max(1, r.height)) * 2 + 1;
    __ray.setFromCamera(__ndc, camera);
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
    if (chTile >= 0 && (terTile < 0 || chD <= terD)) return chTile;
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
    return { active: !!chessActive, fail: !!window.__LCChessFail, loading: !!window.__LCChessLoading, tpl: Object.keys(window.__LCChessTpl || {}), spots: chessSpots.length, groups: chessGroup ? chessGroup.children.length : 0, samePos: dup, disp: chessSpots.map(function (s) { return s.dispTile; }), tiles: chessSpots.map(function (s) { return s.tile; }), tiers: chessSpots.map(function (s) { return s.tier; }), screen: chessSpots.map(function (s) { return __scr0(s, 0.45); }), screenHigh: chessSpots.map(function (s) { return __scr0(s, 0.8); }), legacyShown: !!(armiesMesh && armiesMesh.visible) };
  };
  function __placeRing(idx) {
    if (idx < 0 || !st.tiles[idx]) { __ring.visible = false; return; }
    var c = centerOf(st.tiles[idx]);
    __ring.position.set(c.x, Math.max(terrainY(c.x, c.z), WATER_Y) + 0.14, c.z); __ring.visible = true;
  }
  var __cv = renderer.domElement;
  __cv.addEventListener('pointerdown', function (ev) { __downPt = { x: ev.clientX, y: ev.clientY, b: ev.button }; });
  __cv.addEventListener('pointermove', function (ev) {
    if (__downPt) return;
    __placeRing(__tileFromEvent(ev));
  });
  __cv.addEventListener('pointerup', function (ev) {
    var d = __downPt; __downPt = null;
    if (!d || d.b !== ev.button) return;
    if (Math.abs(ev.clientX - d.x) + Math.abs(ev.clientY - d.y) > 6) return;
    var idx = __tileFromEvent(ev);
    if (idx < 0) return;
    if (ev.button === 2) {
      if (LC.UI && LC.UI.selArmy && LC.UI.handleMapClick) LC.UI.handleMapClick(idx);
      return;
    }
    if (ev.button === 0 && LC.UI && LC.UI.handleMapClick) LC.UI.handleMapClick(idx);
  });
  __cv.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });

  LC.Map3D._getCam = function () {
    try { return { p: camera.position.toArray(), t: controls.target.toArray() }; } catch (e) { return null; }
  };
  LC.Map3D._close = function () {
    if (__dead) return;
    __dead = true;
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
  LC.Map3D.active = true;
  LC.Map3D._sigNow = LC.Map3D._sig ? LC.Map3D._sig(st) : '';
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
anchor = "  $('loading').style.display = 'none';\n  animate();"
assert anchor in body
fog = r"""
  // 0.7.11 迷雾（与 2D 一致）：未探明=羊皮纸整块盖住（抬到所有地物之上，彻底解决“漏山”）；已探明无视野=暖灰褪色罩
  if (LC.Map3D) LC.Map3D._fogInfo = { on: false, unseen: 0, seenOnly: 0 };
  if (__fog) {
    var __fUnseenXZ = [], __fSeenXZ = [];
    var __fUnseenN = 0, __fSeenN = 0;
    var __fMaxY = SEA_Y + 0.2;
    function __fTri(arr, ax, az, bx, bz, cx2, cz2) { arr.push(ax, az, bx, bz, cx2, cz2); }
    st.tiles.forEach(function (t) {
      if (__tileVisible(t.i)) return;
      var arr = __tileSeen(t.i) ? __fSeenXZ : __fUnseenXZ;
      if (__tileSeen(t.i)) __fSeenN++; else __fUnseenN++;
      var c = centerOf(t);
      __fMaxY = Math.max(__fMaxY, terrainY(c.x, c.z));
      var cs = [];
      for (var k = 0; k < 6; k++) { var cc = cornerOf(c.x, c.z, k); cs.push([cc[0], cc[1]]); __fMaxY = Math.max(__fMaxY, terrainY(cc[0], cc[1])); }
      for (k = 0; k < 6; k++) __fTri(arr, c.x, c.z, cs[k][0], cs[k][1], cs[(k + 1) % 6][0], cs[(k + 1) % 6][1]);
    });
    var __fTop = __fMaxY + 2.4;
    function __fMeshFrom(xz, opacity, colorHex, tex, lift) {
      if (!xz.length) return null;
      var pos = [], uv = [];
      var yy = __fTop - (lift || 0);
      for (var i = 0; i < xz.length; i += 2) { pos.push(xz[i], yy, xz[i + 1]); uv.push(xz[i] * 0.06, xz[i + 1] * 0.06); }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      var mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: opacity, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
      if (tex) { mat.map = tex; mat.color.setHex(0xffffff); mat.needsUpdate = true; }
      var mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = 6; return mesh;
    }
    var __fTex = null;
    try {
      if (window.LCFogAssets && LCFogAssets.parchment) {
        __fTex = new THREE.TextureLoader().load(LCFogAssets.parchment);
        __fTex.wrapS = __fTex.wrapT = THREE.RepeatWrapping;
        if ('colorSpace' in __fTex) { try { __fTex.colorSpace = THREE.SRGBColorSpace; } catch (e) { } }
        else if ('encoding' in __fTex && THREE.sRGBEncoding !== undefined) { try { __fTex.encoding = THREE.sRGBEncoding; } catch (e) { } }
      }
    } catch (e) { __fTex = null; }
    var __fm1 = __fMeshFrom(__fUnseenXZ, 0.98, 0xe8dcc0, __fTex, 0); if (__fm1) group.add(__fm1);
    var __fm2 = __fMeshFrom(__fSeenXZ, 0.42, 0x9a9180, null, 0.05); if (__fm2) group.add(__fm2);
    if (LC.Map3D) LC.Map3D._fogInfo = { on: true, unseen: __fUnseenN, seenOnly: __fSeenN, top: __fTop };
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
      if (t.owner !== null && t.owner !== undefined) s += '|t' + k + ':' + (t.improvement || '') + ':' + (t.road ? 1 : 0) + ':' + (t.owner === undefined ? '' : t.owner) + ':' + (t.cityId || '');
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
out = head + body + tail
open(os.path.join(ROOT, 'js', 'ui', 'map3d.js'), 'w', encoding='utf-8', newline='\n').write(out)
print('written js/ui/map3d.js', len(out))
