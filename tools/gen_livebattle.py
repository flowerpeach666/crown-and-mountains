# -*- coding: utf-8 -*-
"""0.6.2: build js/ui/livebattle.js from battle_demo2/battle.js (Shadow-DOM mountable engine)."""
import json, re, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = open(os.path.join(ROOT, 'battle_demo2', 'battle.js'), encoding='utf-8').read()
css = open(os.path.join(ROOT, 'battle_demo2', 'battle.css'), encoding='utf-8').read()
html = open(os.path.join(ROOT, 'battle_demo2', 'index.html'), encoding='utf-8').read()

i = src.find("'use strict';")
body = src[i + len("'use strict';"):].rstrip()
assert body.endswith('})();')
body = body[:-len('})();')]

def rep(old, new, count=1):
    global body
    assert old in body, 'missing: ' + old[:80]
    body = body.replace(old, new, count)

rep("var $ = function (id) { return document.getElementById(id); };",
    "var $ = function (id) { return root.querySelector('#' + id); };\n  var TC = setup.terrain || {};")
rep("Array.prototype.forEach.call(document.querySelectorAll('.cmd-btn[data-order]'),",
    "Array.prototype.forEach.call(root.querySelectorAll('.cmd-btn[data-order]'),")
body, n = re.subn(r"  var PLAYER_ROSTER = \[.*?\n  \];\n  var ENEMY_ROSTER = \[.*?\n  \];\n",
                  "  var PLAYER_ROSTER = setup.player || [];\n  var ENEMY_ROSTER = setup.enemy || [];\n", body, flags=re.S)
assert n == 1
rep("function isRiver(x, z) { return Math.abs(x) < RIVER_HALF; }",
    "function isRiver(x, z) { return !!TC.river && Math.abs(x) < RIVER_HALF; }")
rep("function isBridge(x, z) { return Math.abs(z) <= BRIDGE_HALF_Z && Math.abs(x) < 3.1; }",
    "function isBridge(x, z) { return !!TC.river && Math.abs(z) <= BRIDGE_HALF_Z && Math.abs(x) < 3.1; }")
rep("function isFord(x, z) { return Math.abs(x) < RIVER_HALF && Math.abs(z - FORD_Z) < 1.5; }",
    "function isFord(x, z) { return !!TC.river && Math.abs(x) < RIVER_HALF && Math.abs(z - FORD_Z) < 1.5; }")
rep("function isBank(x, z) { return Math.abs(x) > RIVER_HALF && Math.abs(x) < 4.0 && Math.abs(z) > BRIDGE_HALF_Z; }",
    "function isBank(x, z) { return !!TC.river && Math.abs(x) > RIVER_HALF && Math.abs(x) < 4.0 && Math.abs(z) > BRIDGE_HALF_Z; }")
rep("    h += gauss(x, z, 12, 11, 7.0, 5.0, 1.1);\n",
    "    h += gauss(x, z, 12, 11, 7.0, 5.0, 1.1);\n    if (TC.hills) h += gauss(x, z, -7, 7, 7, 6, 1.8) + gauss(x, z, 10, -8, 7, 6, 1.5);\n    if (TC.forest) h += 0.10 * Math.sin(x * 0.45) * Math.cos(z * 0.4);\n")
rep("treeCount < 132", "treeCount < (TC.forest ? 220 : 70)")
# water plane & builders guard
rep("  var waterPlane = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 48), waterMat);\n  waterPlane.rotation.x = -Math.PI / 2; waterPlane.position.set(0, -0.42, 0); scene.add(waterPlane);\n",
    "  if (TC.river) { var waterPlane = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 48), waterMat); waterPlane.rotation.x = -Math.PI / 2; waterPlane.position.set(0, -0.42, 0); scene.add(waterPlane); }\n")
rep("  (function buildBridge() {", "  if (TC.river) (function buildBridge() {")
rep("  (function buildFord() {", "  if (TC.river) (function buildFord() {")
# keydown -> removable
rep("  document.addEventListener('keydown', function (e) {\n", "  var onKey = function (e) {\n")
rep("    else if (e.key === 'r' || e.key === 'R') { cam.yaw = 0; cam.x = 0; cam.z = 0; cam.dist = 44; }\n  });\n",
    "    else if (e.key === 'r' || e.key === 'R') { cam.yaw = 0; cam.x = 0; cam.z = 0; cam.dist = 44; }\n  };\n  document.addEventListener('keydown', onKey);\n")
rep("  $('btnRestart').addEventListener('click', function () { location.reload(); });",
    "  $('btnRestart').addEventListener('click', function () { if (LC.LiveBattle && LC.LiveBattle._close) LC.LiveBattle._close(); });")
rep("  function animate() {\n    requestAnimationFrame(animate);\n",
    "  var disposed = false, raf = 0;\n  function animate() {\n    if (disposed) return;\n    raf = requestAnimationFrame(animate);\n")
# finishBattle callback
rep("    $('result').classList.remove('hidden'); $('btnPause').textContent = '继续'; $('commandBar').classList.add('hidden'); $('phaseBanner').style.display = 'none';\n  }\n",
    "    $('result').classList.remove('hidden'); $('btnPause').textContent = '继续'; $('commandBar').classList.add('hidden'); $('phaseBanner').style.display = 'none';\n" +
    "    var pack = function (u) { return { id: u.id, type: u.type, name: u.name, strength: u.strength, removed: !!u.removed, routing: !!u.routing }; };\n" +
    "    if (typeof setup.onFinish === 'function') { var cb = setup.onFinish; setup.onFinish = null; cb({ winner: winner, playerUnits: playerUnits.map(pack), enemyUnits: enemyUnits.map(pack) }); }\n  }\n")
# export
rep("  window.BATTLE = {", "  var api = {")
assert body.count('  };\n  animate();\n') == 1
rep("  };\n  animate();\n", "  };\n  LC.LiveBattle._current = api;\n  animate();\n")

# shadow CSS & HTML
css = css.replace(':root {', ':host {').replace('html, body {', ':host {')
css = ":host { display:block; position:fixed; inset:0; width:100%; height:100%; z-index:9000; color:#eee7d6; }\n" + css
m = re.search(r'<body>(.*)</body>', html, re.S)
bh = m.group(1)
bh = re.sub(r'<script[^>]*></script>', '', bh)
bh = bh.replace('重新开始', '返回地图')
bh = bh.replace('河谷渡口', '野外会战')
bh = bh.replace('夺下并守住桥头', '击溃敌军')

head = '''/* 0.6.2 实时战场：由 battle_demo2/battle.js 自动转换来（Shadow DOM 挂载，可在主游戏内重开）
 * 不要手改本文件的引擎部分；改 battle_demo2 后运行 tools/gen_livebattle.py 重新生成。 */
(function () {
  'use strict';
  var LC = window.LC;
  var LB = LC.LiveBattle = LC.LiveBattle || {};
  var BATTLE_CSS = ''' + json.dumps(css, ensure_ascii=False) + ''';
  var BATTLE_HTML = ''' + json.dumps(bh, ensure_ascii=False) + ''';
  LB._close = null; LB._current = null;
  LB.open = function (setup, onDone) {
    setup = setup || {}; setup.onFinish = onDone;
    if (LB._close) LB._close();
    var host = document.createElement('div');
    host.id = 'liveBattleHost';
    host.style.cssText = 'position:fixed;inset:0;z-index:9000;display:block;';
    document.body.appendChild(host);
    var root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
    root.innerHTML = '<style>' + BATTLE_CSS + '</style>' + BATTLE_HTML;
    var titleEl = root.querySelector('.brand b'); if (titleEl) titleEl.textContent = setup.title || '野外会战';
    var subEl = root.querySelector('.brand .sub'); if (subEl) subEl.textContent = '实时战场 · 手动指挥';
    var objEl = root.querySelector('.objective'); if (objEl) objEl.innerHTML = '<span class="tag">目标</span>' + (setup.objective || '击溃敌军');
'''
tail = '''
  LC.LiveBattle._close = function () {
    if (disposed) return;
    disposed = true;
    try { cancelAnimationFrame(raf); } catch (e) {}
    try { window.removeEventListener('resize', resize); } catch (e) {}
    try { document.removeEventListener('keydown', onKey); } catch (e) {}
    try { renderer.dispose(); } catch (e) {}
    if (host.parentNode) host.parentNode.removeChild(host);
    LB._current = null; LB._close = null;
  };
  return api;
  };
})();
'''
out = head + body + tail
open(os.path.join(ROOT, 'js', 'ui', 'livebattle.js'), 'w', encoding='utf-8', newline='\n').write(out)
print('written js/ui/livebattle.js', len(out))
left = [l.strip() for l in body.splitlines() if 'document.querySelector' in l or 'document.getElementById' in l or 'location.reload' in l]
print('leftover doc refs:', left)
