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
    var hits = __ray.intersectObject(terrainMesh, false);
    if (hits && hits.length) { var t = tileAtWorld(hits[0].point.x, hits[0].point.z); return t ? t.i : -1; }
    return -1;
  }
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
"""
anchor = "  $('loading').style.display = 'none';\n  animate();"
assert anchor in body
body = body.replace(anchor, pick + "\n" + anchor)

# CSS: scope root/body selectors to :host
css = css.replace(':root{', ':host{').replace('html,body{', ':host{')
css += "\n.topbar,.note,.stats,#legend,.dock,.frame,#loading{display:none!important}\n#map2d{display:none!important}\n#app{position:absolute!important;inset:0!important}\ncanvas{display:block}\n"

head = """/* 0.6.3 3D 近景：map_demos/map3d_full.html 原样搬入（由 tools/gen_map3d_demo.py 生成；引擎部分不要手改）
 * 同一套 DEMO 渲染管线（连续高度场、山脊/雪线、密林、湖/河、城墙/农田、四级兵棋、LCProps 改良/资源模型、LOD）。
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
  M3.close = function () { if (M3._close) M3._close(); };
  M3.toggle = function () { if (M3.active) M3.close(); else M3.open(); };
  M3._sig = function (st) {
    if (!st) return '';
    var s = st.turn + '|' + st.cities.length + '|' + st.armies.length + '|' + st.playerCiv;
    for (var i = 0; i < st.armies.length; i++) s += '|' + st.armies[i].id + ':' + st.armies[i].tile + ':' + st.armies[i].divisions.length;
    for (var j = 0; j < st.cities.length; j++) s += '|' + st.cities[j].id + ':' + st.cities[j].pop + ':' + (st.cities[j].buildings ? st.cities[j].buildings.length : 0);
    for (var k = 0; k < st.tiles.length; k++) {
      var t = st.tiles[k];
      if (t.owner !== null && t.owner !== undefined) s += '|' + k + ':' + (t.improvement || '') + ':' + (t.road ? 1 : 0) + ':' + (t.owner === undefined ? '' : t.owner);
    }
    return s;
  };
  M3.refreshIfNeeded = function () {
    if (!M3.active) return;
    var st = LC.state; if (!st) return;
    var sig = M3._sig(st);
    if (sig === M3._sigNow) return;
    M3._sigNow = sig;
    M3._keepCam = M3._getCam ? M3._getCam() : null;
    M3.close();
    M3.open();
  };
})();
"""
out = head + body + tail
open(os.path.join(ROOT, 'js', 'ui', 'map3d.js'), 'w', encoding='utf-8', newline='\n').write(out)
print('written js/ui/map3d.js', len(out))
