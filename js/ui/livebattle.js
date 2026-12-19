/* 0.6.2 实时战场：由 battle_demo2/battle.js 自动转换来（Shadow DOM 挂载，可在主游戏内重开）
 * 不要手改本文件的引擎部分；改 battle_demo2 后运行 tools/gen_livebattle.py 重新生成。 */
(function () {
  'use strict';
  var LC = window.LC;
  var LB = LC.LiveBattle = LC.LiveBattle || {};
  var BATTLE_CSS = ":host { display:block; position:fixed; inset:0; width:100%; height:100%; z-index:9000; color:#eee7d6; }\n:host {\n  --bg0:#060c11; --bg1:#0b1720; --bg2:#11242f; --bg3:#183441;\n  --gold:#d1aa62; --gold-hi:#f2d694; --ink:#eee7d6; --muted:#93a6a4;\n  --blue:#6fa2d4; --red:#c26352; --green:#8cbd6f;\n}\n* { box-sizing:border-box; }\n:host { margin:0; width:100%; height:100%; overflow:hidden; background:var(--bg0); color:var(--ink); font-family:\"Microsoft YaHei\",\"PingFang SC\",sans-serif; }\nbutton { font:inherit; }\n#app { width:100%; height:100%; display:flex; flex-direction:column; }\n#topbar { height:56px; flex:0 0 56px; display:flex; align-items:center; gap:18px; padding:0 16px; background:linear-gradient(180deg,#142a36,#0a161f); border-bottom:1px solid var(--gold); z-index:5; }\n.brand { display:flex; align-items:baseline; gap:8px; white-space:nowrap; }\n.brand .eyebrow { color:var(--gold); font-size:10px; letter-spacing:2px; }\n.brand b { color:var(--gold-hi); font-family:Georgia,\"STZhongsong\",serif; letter-spacing:.14em; font-size:18px; }\n.brand .sub { color:var(--muted); font-size:11px; }\n.objective { color:var(--ink); font-size:12px; white-space:nowrap; }\n.objective .tag { display:inline-block; margin-right:5px; padding:2px 7px; border:1px solid var(--gold); color:var(--gold-hi); font-size:11px; }\n.force-status { margin-left:auto; display:flex; gap:9px; align-items:center; font-size:12px; white-space:nowrap; }\n.force-status .side-p { color:#9fc8f1; }\n.force-status .side-e { color:#e5a195; }\n.clock { color:var(--muted); font-size:12px; font-variant-numeric:tabular-nums; }\n.top-actions { display:flex; gap:5px; }\n.hud-btn, .mini-btn, .start-btn, .cmd-btn { cursor:pointer; border:1px solid #58717a; background:linear-gradient(180deg,#1b3440,#0e2029); color:var(--ink); padding:6px 10px; border-radius:3px; }\n.hud-btn:hover, .mini-btn:hover, .start-btn:hover, .cmd-btn:hover { border-color:var(--gold); color:var(--gold-hi); }\n.hud-btn.active { border-color:var(--gold); color:var(--gold-hi); background:#233d46; }\n.hud-btn.gold, .start-btn { border-color:var(--gold); background:linear-gradient(180deg,#6c4d27,#3a2a13); color:#ffe8ae; }\n.hud-btn:disabled, .cmd-btn:disabled { opacity:.4; cursor:default; }\n#main { flex:1; min-height:0; display:flex; }\n#viewport { position:relative; flex:1; min-width:0; overflow:hidden; background:#0a141a; }\n#battleCanvas { width:100%; height:100%; display:block; outline:none; }\n#labels { position:absolute; inset:0; pointer-events:none; overflow:hidden; }\n#miniBattle { position:absolute; right:16px; top:16px; width:220px; height:160px; background:rgba(7,15,21,.88); border:1px solid rgba(209,170,98,.55); box-shadow:0 4px 16px rgba(0,0,0,.45); pointer-events:auto; cursor:crosshair; z-index:2; }\n.unit-label { position:absolute; transform:translate(-50%,-100%); min-width:86px; padding:3px 6px 3px; background:rgba(7,15,21,.86); border:1px solid rgba(209,170,98,.4); color:var(--ink); font-size:10px; text-align:center; border-radius:3px; white-space:nowrap; box-shadow:0 2px 6px rgba(0,0,0,.4); pointer-events:none; }\n.unit-label.enemy { border-color:rgba(194,99,82,.55); }\n.unit-label.selected { border-color:var(--gold-hi); }\n.unit-label.routing { opacity:.55; text-decoration:line-through; }\n.unit-label .ul-top { display:flex; justify-content:space-between; gap:5px; }\n.unit-label .ul-name { font-weight:700; color:#f5e5b7; }\n.unit-label.enemy .ul-name { color:#f2b7aa; }\n.unit-label .ul-type { color:var(--muted); }\n.unit-label .ul-bar { height:3px; margin:2px 0; background:#22313a; overflow:hidden; }\n.unit-label .ul-bar i { display:block; height:100%; width:100%; background:#8cbd6f; }\n.unit-label.enemy .ul-bar i { background:#b65344; }\n.unit-label .ul-meta { display:flex; justify-content:space-between; color:#a9b7b4; font-variant-numeric:tabular-nums; }\n.unit-label .ul-meta .org { color:#7fb3d6; }\n.phase-banner { position:absolute; top:14px; left:50%; transform:translateX(-50%); padding:7px 13px; background:rgba(7,15,21,.84); border:1px solid rgba(209,170,98,.55); color:#f3e4b8; font-size:12px; border-radius:3px; pointer-events:none; white-space:nowrap; }\n.hint { position:absolute; left:14px; bottom:14px; max-width:55%; padding:7px 10px; background:rgba(8,16,22,.78); border:1px solid rgba(88,113,122,.65); color:#b7c8c4; font-size:11px; line-height:1.5; pointer-events:none; }\n.command-bar { position:absolute; left:50%; bottom:14px; transform:translateX(-50%); display:flex; gap:5px; padding:5px; background:rgba(8,16,22,.84); border:1px solid rgba(209,170,98,.38); border-radius:4px; z-index:2; }\n.command-bar.hidden { display:none; }\n.cmd-btn { min-width:58px; padding:7px 10px; font-family:Georgia,\"STZhongsong\",serif; letter-spacing:.08em; }\n.selection-box { position:absolute; border:1px solid #f0d492; background:rgba(240,212,146,.12); pointer-events:none; z-index:3; }\n.selection-box.hidden { display:none; }\n#side { width:308px; flex:0 0 308px; background:linear-gradient(180deg,#10222c,#09141c); border-left:1px solid rgba(209,170,98,.5); display:flex; flex-direction:column; min-height:0; }\n.side-head { display:flex; align-items:center; justify-content:space-between; gap:8px; padding:13px 14px 10px; border-bottom:1px solid rgba(209,170,98,.2); }\n.side-kicker { color:var(--muted); font-size:11px; letter-spacing:.1em; }\n#phaseText { margin-top:3px; color:var(--gold-hi); font-family:Georgia,\"STZhongsong\",serif; font-size:17px; }\n.side-actions { display:flex; gap:5px; align-items:center; }\n.mini-btn { padding:5px 7px; font-size:11px; }\n.start-btn { padding:7px 10px; font-size:12px; white-space:nowrap; }\n.start-btn:disabled { opacity:.45; }\n.selected-summary { padding:8px 14px; border-bottom:1px solid rgba(209,170,98,.14); color:#c5d1cb; font-size:11px; min-height:30px; }\n.selected-summary b { color:var(--gold-hi); }\n.unit-cards { flex:1; min-height:0; overflow:auto; padding:10px 10px 8px; display:flex; flex-direction:column; gap:7px; }\n.unit-card { display:block; width:100%; text-align:left; cursor:pointer; padding:8px 9px; border:1px solid rgba(88,113,122,.7); background:rgba(13,29,38,.76); color:var(--ink); border-radius:3px; }\n.unit-card:hover { border-color:var(--gold); }\n.unit-card.selected { border-color:var(--gold-hi); background:rgba(35,64,73,.88); box-shadow:0 0 0 1px rgba(209,170,98,.35) inset; }\n.unit-card.routing { opacity:.5; }\n.uc-top { display:flex; justify-content:space-between; align-items:baseline; gap:8px; }\n.uc-name { color:#f0e2ba; font-weight:700; }\n.uc-type { color:var(--muted); font-size:11px; }\n.uc-sub { margin-top:3px; font-size:11px; color:#a9b7b4; display:flex; justify-content:space-between; gap:8px; }\n.uc-bars { margin-top:5px; display:grid; grid-template-columns:1fr 1fr; gap:5px; }\n.uc-bar { height:4px; background:#1c2c34; overflow:hidden; }\n.uc-bar i { display:block; height:100%; width:100%; background:#8cbd6f; }\n.uc-bar.org i { background:#77aedc; }\n.side-foot { padding:9px 14px 12px; border-top:1px solid rgba(209,170,98,.2); color:#8fa3a2; font-size:11px; line-height:1.55; }\n.side-foot b { color:#d8c39a; margin-right:3px; }\n.result { position:absolute; inset:0; background:rgba(4,10,15,.72); display:flex; align-items:center; justify-content:center; z-index:10; }\n.result.hidden { display:none; }\n.result-card { width:420px; max-width:80%; padding:24px 26px; background:linear-gradient(180deg,#17303b,#0c1821); border:1px solid var(--gold); box-shadow:0 10px 40px rgba(0,0,0,.6); text-align:center; }\n.result-kicker { color:var(--muted); font-size:11px; letter-spacing:.15em; }\n.result-card h1 { margin:8px 0 12px; color:var(--gold-hi); font-family:Georgia,\"STZhongsong\",serif; letter-spacing:.16em; }\n.result-summary { color:#d8e0db; font-size:13px; line-height:1.8; white-space:pre-line; }\n.result-actions { margin-top:18px; }\n::-webkit-scrollbar { width:7px; }\n::-webkit-scrollbar-thumb { background:#3d5359; border-radius:4px; }\n";
  var BATTLE_HTML = "\n  <div id=\"app\">\n    <header id=\"topbar\">\n      <div class=\"brand\">\n        <span class=\"eyebrow\">CROWN &amp; REALM</span>\n        <b>野外会战</b>\n        <span class=\"sub\">战场指挥原型 · 0.6B2</span>\n      </div>\n      <div class=\"objective\"><span class=\"tag\">目标</span>击溃敌军</div>\n      <div id=\"forceStatus\" class=\"force-status\"></div>\n      <div class=\"clock\">⏱ <span id=\"clock\">00:00</span></div>\n      <div class=\"top-actions\">\n        <button id=\"btnPause\" class=\"hud-btn\">暂停</button>\n        <button id=\"btnSpeed1\" class=\"hud-btn active\">1x</button>\n        <button id=\"btnSpeed2\" class=\"hud-btn\">2x</button>\n        <button id=\"btnAuto\" class=\"hud-btn gold\">自动指挥</button>\n      </div>\n    </header>\n\n    <main id=\"main\">\n      <section id=\"viewport\">\n        <canvas id=\"battleCanvas\"></canvas>\n        <div id=\"labels\"></div>\n        <canvas id=\"miniBattle\" width=\"220\" height=\"160\"></canvas>\n        <div id=\"phaseBanner\" class=\"phase-banner\">部署　敌方重甲守桥、东丘有弓兵、村后有预备骑；南侧浅滩可绕后</div>\n        <div id=\"hint\" class=\"hint\">左键选择 / 拖拽框选 / Shift 多选　右键地面移动、右键敌军攻击　中键或右键拖拽平移　滚轮缩放　QW 旋转镜头</div>\n        <div id=\"commandBar\" class=\"command-bar\">\n          <button data-order=\"hold\" class=\"cmd-btn\">停止</button>\n          <button data-order=\"advance\" class=\"cmd-btn\">进攻</button>\n          <button data-order=\"charge\" class=\"cmd-btn\">冲锋</button>\n          <button data-order=\"retreat\" class=\"cmd-btn\">撤退</button>\n          <button id=\"btnFormation\" class=\"cmd-btn\">变阵</button>\n        </div>\n        <div id=\"selectionBox\" class=\"selection-box hidden\"></div>\n        <div id=\"result\" class=\"result hidden\">\n          <div class=\"result-card\">\n            <div class=\"result-kicker\">野外会战之战</div>\n            <h1 id=\"resultTitle\">胜利</h1>\n            <div id=\"resultSummary\" class=\"result-summary\"></div>\n            <div class=\"result-actions\">\n              <button id=\"btnRestart\" class=\"hud-btn gold\">返回地图</button>\n            </div>\n          </div>\n        </div>\n      </section>\n\n      <aside id=\"side\">\n        <div class=\"side-head\">\n          <div>\n            <span class=\"side-kicker\">我方军团</span>\n            <div id=\"phaseText\">部署阶段</div>\n          </div>\n          <div class=\"side-actions\">\n            <button id=\"btnSelectAll\" class=\"mini-btn\">全选</button>\n            <button id=\"btnStart\" class=\"start-btn\">开始战斗</button>\n          </div>\n        </div>\n        <div id=\"selectedSummary\" class=\"selected-summary\">未选择部队</div>\n        <div id=\"unitCards\" class=\"unit-cards\"></div>\n        <div class=\"side-foot\">\n          <div><b>兵种</b> 重甲 · 步兵 · 弓兵 · 骑兵；小队内部士兵由 AI 控制</div>\n          <div><b>操作</b> 左键选/框选；右键移动/攻击；1～6 选对应小队；空格暂停</div>\n          <div><b>地形</b> 正面木桥、南侧浅滩两处过河；森林减速；丘陵提高防御；村落与瞭望塔为障碍</div>\n        </div>\n      </aside>\n    </main>\n  </div>\n\n  \n  \n";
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


  var $ = function (id) { return root.querySelector('#' + id); };
  var TC = setup.terrain || {};
  var viewport = $('viewport');
  var canvas = $('battleCanvas');
  var labels = $('labels');
  var mini = $('miniBattle');
  var miniCtx = mini.getContext('2d');
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0d1a21);
  scene.fog = new THREE.Fog(0x0d1a21, 48, 128);
  var camera = new THREE.PerspectiveCamera(42, 1, 0.1, 260);

  var WORLD = { xMin: -30, xMax: 30, zMin: -24, zMax: 24 };
  var RIVER_HALF = 2.4, BRIDGE_HALF_Z = 2.35, FORD_Z = -11.5;
  var cam = { x: 0, z: 0, dist: 44, yaw: 0, pitch: 0.84, minDist: 20, maxDist: 76 };
  var clock = new THREE.Clock();
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var dist2 = function (ax, az, bx, bz) { return Math.hypot(ax - bx, az - bz); };
  var rngFactory = function (seed) {
    var s = seed >>> 0;
    return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  };
  var rnd = rngFactory(20261219);
  var obstacles = [];

  function gauss(x, z, cx, cz, rx, rz, amp) {
    var dx = (x - cx) / rx, dz = (z - cz) / rz;
    return amp * Math.exp(-(dx * dx + dz * dz));
  }
  function isRiver(x, z) { return !!TC.river && Math.abs(x) < RIVER_HALF; }
  function isBridge(x, z) { return !!TC.river && Math.abs(z) <= BRIDGE_HALF_Z && Math.abs(x) < 3.1; }
  function isFord(x, z) { return !!TC.river && Math.abs(x) < RIVER_HALF && Math.abs(z - FORD_Z) < 1.5; }
  function isRoad(x, z) { return Math.abs(z) < 1.35 && Math.abs(x) > 2.8 && Math.abs(x) < 27; }
  function isBank(x, z) { return !!TC.river && Math.abs(x) > RIVER_HALF && Math.abs(x) < 4.0 && Math.abs(z) > BRIDGE_HALF_Z; }
  function isForest(x, z) {
    return gauss(x, z, -18, 14, 6.5, 5.5, 1) > 0.4 || gauss(x, z, -17, -14, 6.0, 5.0, 1) > 0.4 ||
      gauss(x, z, 18, 14, 6.0, 5.0, 1) > 0.4 || gauss(x, z, 17, -15, 6.5, 5.5, 1) > 0.4;
  }
  function terrainHeight(x, z) {
    var h = 0.14 + 0.12 * Math.sin(x * 0.17) * Math.cos(z * 0.15);
    h += gauss(x, z, -12, -9, 8.0, 7.0, 3.0);
    h += gauss(x, z, 12, 11, 7.0, 5.0, 1.1);
    if (TC.hills) h += gauss(x, z, -7, 7, 7, 6, 1.8) + gauss(x, z, 10, -8, 7, 6, 1.5);
    if (TC.forest) h += 0.10 * Math.sin(x * 0.45) * Math.cos(z * 0.4);
    // Raised edge hills frame the valley and hide the edge of the board.
    var edge = Math.max(0, (Math.abs(x) - 25) / 5, (Math.abs(z) - 19) / 5);
    h += edge * edge * 4.2;
    if (isRiver(x, z)) h -= 0.95;
    return h;
  }
  function unitY(x, z) { return isBridge(x, z) ? 0.12 : (isFord(x, z) ? 0.03 : terrainHeight(x, z)); }
  function terrainDefense(x, z) {
    if (isBridge(x, z)) return 1.04;
    if (isFord(x, z)) return 0.98;
    if (isForest(x, z)) return 1.10;
    if (terrainHeight(x, z) > 1.05) return 1.15;
    return 1;
  }
  function terrainSpeed(x, z) {
    var m = 1;
    if (isForest(x, z)) m *= 0.70;
    if (terrainHeight(x, z) > 1.05) m *= 0.84;
    if (isRoad(x, z)) m *= 1.10;
    if (isBridge(x, z)) m *= 1.04;
    if (isFord(x, z)) m *= 0.78;
    return m;
  }
  function isBlocked(x, z) {
    for (var i = 0; i < obstacles.length; i++) {
      var o = obstacles[i];
      if (Math.hypot(x - o.x, z - o.z) < o.r) return true;
    }
    return false;
  }
  function isWalkable(x, z) {
    if (x < WORLD.xMin + 0.4 || x > WORLD.xMax - 0.4 || z < WORLD.zMin + 0.4 || z > WORLD.zMax - 0.4) return false;
    if (isRiver(x, z) && !isBridge(x, z) && !isFord(x, z)) return false;
    return !isBlocked(x, z);
  }

  // ---------- textures ----------
  function makeGroundTexture() {
    var c = document.createElement('canvas'); c.width = c.height = 256;
    var g = c.getContext('2d');
    g.fillStyle = '#c7c2b2'; g.fillRect(0, 0, 256, 256);
    var r = rngFactory(90210);
    for (var i = 0; i < 4200; i++) {
      var x = r() * 256, y = r() * 256, a = r();
      g.fillStyle = a > 0.55 ? 'rgba(75,86,65,.16)' : 'rgba(255,250,230,.15)';
      g.fillRect(x, y, 1 + r() * 3, 1 + r() * 2);
    }
    for (i = 0; i < 260; i++) {
      var gx = r() * 256, gy = r() * 256;
      g.strokeStyle = 'rgba(92,112,78,.16)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx + (r() - 0.5) * 6, gy - 4 - r() * 4); g.stroke();
    }
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(16, 13);
    return t;
  }
  function makeWaterTexture() {
    var c = document.createElement('canvas'); c.width = c.height = 128;
    var g = c.getContext('2d'); g.fillStyle = '#4c8a9f'; g.fillRect(0, 0, 128, 128);
    var r = rngFactory(7711);
    for (var i = 0; i < 120; i++) {
      var x = r() * 128, y = r() * 128;
      g.strokeStyle = 'rgba(231,249,245,' + (0.15 + r() * 0.25) + ')';
      g.lineWidth = 0.8 + r(); g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 10, y - 3, x + 16, y + 3, x + 26, y); g.stroke();
    }
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1.5, 8);
    return t;
  }
  function makeSkyTexture() {
    var c = document.createElement('canvas'); c.width = 2; c.height = 256;
    var g = c.getContext('2d');
    var grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#0b1821'); grad.addColorStop(0.48, '#536b6c'); grad.addColorStop(0.72, '#a7a58e'); grad.addColorStop(1, '#c9b18a');
    g.fillStyle = grad; g.fillRect(0, 0, 2, 256);
    return new THREE.CanvasTexture(c);
  }
  function makeDustTexture() {
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var g = c.getContext('2d'); var grad = g.createRadialGradient(32, 32, 1, 32, 32, 31);
    grad.addColorStop(0, 'rgba(225,211,179,.85)'); grad.addColorStop(0.45, 'rgba(200,186,153,.35)'); grad.addColorStop(1, 'rgba(170,158,130,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }
  // static dark horizon keeps the diorama framed and avoids a bright empty backdrop.

  // ---------- terrain ----------
  var groundTex = makeGroundTexture();
  var waterTex = makeWaterTexture();
  var terrainGeo = new THREE.PlaneGeometry(60, 48, 120, 96);
  terrainGeo.rotateX(-Math.PI / 2);
  var pos = terrainGeo.attributes.position, colors = [], c = new THREE.Color();
  for (var i = 0; i < pos.count; i++) {
    var tx = pos.getX(i), tz = pos.getZ(i), ty = terrainHeight(tx, tz);
    pos.setY(i, ty);
    if (isRiver(tx, tz)) c.setHex(0x31515e);
    else if (isBridge(tx, tz)) c.setHex(0x7a6244);
    else if (isRoad(tx, tz)) c.setHex(0x816b4b);
    else if (isBank(tx, tz)) c.setHex(0x8f8260);
    else {
      c.copy(new THREE.Color(0x5a7454)).lerp(new THREE.Color(0x796b53), clamp((ty - 0.25) / 2.6, 0, 1) * 0.85);
      if (isForest(tx, tz)) c.lerp(new THREE.Color(0x3c5841), 0.68);
    }
    var shade = 0.88 + ((i * 37) % 19) / 100;
    colors.push(c.r * shade, c.g * shade, c.b * shade);
  }
  terrainGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();
  var terrain = new THREE.Mesh(terrainGeo, new THREE.MeshLambertMaterial({ map: groundTex, vertexColors: true }));
  terrain.receiveShadow = true; scene.add(terrain);
  var RAY = new THREE.Raycaster();

  var waterMat = new THREE.MeshPhongMaterial({ map: waterTex, color: 0x6f9ba8, transparent: true, opacity: 0.86, shininess: 70, specular: new THREE.Color(0x9bc4cc) });
  if (TC.river) { var waterPlane = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 48), waterMat); waterPlane.rotation.x = -Math.PI / 2; waterPlane.position.set(0, -0.42, 0); scene.add(waterPlane); }

  // wooden bridge across the river
  var woodMat = new THREE.MeshLambertMaterial({ color: 0x5f4732 });
  var woodLight = new THREE.MeshLambertMaterial({ color: 0x8d6d47 });
  if (TC.river) (function buildBridge() {
    var deck = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.22, 3.6), woodLight);
    deck.position.set(0, 0.08, 0); deck.castShadow = true; deck.receiveShadow = true; scene.add(deck);
    for (var px = -2.7; px <= 2.71; px += 1.35) {
      [1.85, -1.85].forEach(function (pz) {
        var post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 1.05, 6), woodMat);
        post.position.set(px, 0.57, pz); post.castShadow = true; scene.add(post);
      });
    }
    [1.85, -1.85].forEach(function (pz) {
      var rail = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.12, 0.14), woodMat);
      rail.position.set(0, 1.02, pz); scene.add(rail);
    });
    for (var pz2 = -1.4; pz2 <= 1.41; pz2 += 0.7) {
      var seam = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.025, 0.05), woodMat);
      seam.position.set(0, 0.2, pz2); scene.add(seam);
    }
  })();

  // shallow ford south of the bridge: a slower second crossing
  if (TC.river) (function buildFord() {
    var p = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 3.0), new THREE.MeshLambertMaterial({ color: 0x788078, transparent: true, opacity: 0.82 }));
    p.rotation.x = -Math.PI / 2; p.position.set(0, -0.26, FORD_Z); scene.add(p);
    var stoneMat = new THREE.MeshLambertMaterial({ color: 0x8f8d7e });
    for (var i = 0; i < 7; i++) {
      var st = new THREE.Mesh(new THREE.BoxGeometry(0.55 + rnd() * 0.45, 0.12, 0.45 + rnd() * 0.4), stoneMat);
      st.position.set(-1.9 + rnd() * 3.8, -0.18, FORD_Z - 1.1 + rnd() * 2.2); scene.add(st);
    }
    for (var j = 0; j < 16; j++) {
      var reed = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.75, 4), new THREE.MeshLambertMaterial({ color: 0x78865a }));
      reed.position.set(-2.8 + rnd() * 5.6, -0.05, FORD_Z - 1.8 + rnd() * 3.6); scene.add(reed);
    }
  })();

  // pines, boulders, grass and reeds
  var treeTrunkGeo = new THREE.CylinderGeometry(0.10, 0.16, 1.2, 6);
  var treeCrownGeo = new THREE.ConeGeometry(0.82, 2.2, 7);
  var treeMatTrunk = new THREE.MeshLambertMaterial({ color: 0x3b2d22 });
  var treeMatCrown = new THREE.MeshLambertMaterial({ color: 0x2d4f37 });
  function addTree(x, z, scale) {
    var g = new THREE.Group();
    var trunk = new THREE.Mesh(treeTrunkGeo, treeMatTrunk); trunk.position.y = 0.6;
    var c1 = new THREE.Mesh(treeCrownGeo, treeMatCrown); c1.position.y = 2.0;
    var c2 = new THREE.Mesh(treeCrownGeo, treeMatCrown); c2.position.y = 2.75; c2.scale.setScalar(0.72);
    var c3 = new THREE.Mesh(treeCrownGeo, treeMatCrown); c3.position.y = 3.35; c3.scale.setScalar(0.48);
    trunk.castShadow = true; c1.castShadow = true; c2.castShadow = true; c3.castShadow = true;
    g.add(trunk, c1, c2, c3); g.scale.setScalar(scale);
    g.position.set(x, terrainHeight(x, z), z); g.rotation.y = rnd() * Math.PI;
    scene.add(g);
  }
  var treeCount = 0;
  for (var attempt = 0; attempt < 900 && treeCount < (TC.forest ? 220 : 70); attempt++) {
    var gx = -29 + rnd() * 58, gz = -23 + rnd() * 46;
    if (!isForest(gx, gz) || Math.abs(gx) < 4.5 || Math.abs(gz) < 3.5) continue;
    if (Math.abs(gx) > 26 || Math.abs(gz) > 21) continue;
    addTree(gx, gz, 0.66 + rnd() * 0.52); treeCount++;
  }
  var rockGeo = new THREE.IcosahedronGeometry(0.48, 0), rockMat = new THREE.MeshLambertMaterial({ color: 0x716d60 });
  for (i = 0; i < 46; i++) {
    var rx = -29 + rnd() * 58, rz = -23 + rnd() * 46;
    if (isRiver(rx, rz) || isRoad(rx, rz) || Math.abs(rx) > 27 || Math.abs(rz) > 22) continue;
    var rock = new THREE.Mesh(rockGeo, rockMat);
    rock.position.set(rx, terrainHeight(rx, rz) + 0.14, rz);
    rock.scale.set(0.55 + rnd() * 0.75, 0.40 + rnd() * 0.6, 0.55 + rnd() * 0.75);
    rock.rotation.y = rnd() * Math.PI; rock.castShadow = true; scene.add(rock);
  }
  var grassGeo = new THREE.ConeGeometry(0.12, 0.65, 4), grassMat = new THREE.MeshLambertMaterial({ color: 0x58734d });
  for (i = 0; i < 260; i++) {
    var gx2 = -29 + rnd() * 58, gz2 = -23 + rnd() * 46;
    if (isRiver(gx2, gz2) || isRoad(gx2, gz2)) continue;
    var tuft = new THREE.Mesh(grassGeo, grassMat);
    tuft.position.set(gx2, terrainHeight(gx2, gz2) + 0.28, gz2);
    tuft.scale.set(0.55 + rnd() * 0.8, 0.7 + rnd() * 0.8, 0.55 + rnd() * 0.8);
    scene.add(tuft);
  }

  function addHouse(hx, hz, size, rot) {
    var g = new THREE.Group();
    var base = new THREE.Mesh(new THREE.BoxGeometry(1.9 * size, 1.25 * size, 1.55 * size), new THREE.MeshLambertMaterial({ color: 0x918369 }));
    base.position.y = 0.63 * size; base.castShadow = true; base.receiveShadow = true; g.add(base);
    var roof = new THREE.Mesh(new THREE.ConeGeometry(1.5 * size, 1.0 * size, 4), new THREE.MeshLambertMaterial({ color: 0x593c2d }));
    roof.position.y = 1.68 * size; roof.rotation.y = Math.PI / 4; roof.castShadow = true; g.add(roof);
    var door = new THREE.Mesh(new THREE.BoxGeometry(0.38 * size, 0.62 * size, 0.05), woodMat);
    door.position.set(0, 0.45 * size, 0.79 * size); g.add(door);
    var chim = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.65, 0.22), woodMat);
    chim.position.set(0.45 * size, 2.0 * size, 0.15); g.add(chim);
    g.position.set(hx, terrainHeight(hx, hz), hz); g.rotation.y = rot || 0; scene.add(g);
    obstacles.push({ x: hx, z: hz, r: 1.15 * size });
  }
  addHouse(23, 20, 1.0, 0.15); addHouse(26, 17.2, 0.9, -0.2); addHouse(21.5, 22.2, 0.85, 0.5);
  addHouse(27, 22.7, 0.75, 0.1); addHouse(24, -21.8, 0.95, -0.35); addHouse(27, -18.2, 0.78, 0.2);
  (function addWatchtower() {
    var g = new THREE.Group();
    var base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 4.2, 1.5), woodMat); base.position.y = 2.1; base.castShadow = true; g.add(base);
    var top = new THREE.Mesh(new THREE.ConeGeometry(1.35, 1.1, 4), new THREE.MeshLambertMaterial({ color: 0x593c2d }));
    top.position.y = 4.65; top.rotation.y = Math.PI / 4; g.add(top);
    var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 2.0, 5), woodMat); pole.position.set(0.35, 5.55, 0); g.add(pole);
    var flag = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.45, 0.03), new THREE.MeshLambertMaterial({ color: 0xa95040 })); flag.position.set(0.82, 6.22, 0); g.add(flag);
    g.position.set(20.2, terrainHeight(20.2, 4.5), 4.5); scene.add(g);
    obstacles.push({ x: 20.2, z: 4.5, r: 1.25 });
  })();
  function addTent(x, z, color) {
    var g = new THREE.Group();
    var cone = new THREE.Mesh(new THREE.ConeGeometry(1.2, 1.7, 6), new THREE.MeshLambertMaterial({ color: color }));
    cone.position.y = 0.85; cone.castShadow = true; g.add(cone);
    g.position.set(x, terrainHeight(x, z), z); scene.add(g);
  }
  addTent(-22, 9, 0x8f8b78); addTent(-23, 6.8, 0x7f8777); addTent(19, -19.5, 0x9a8a72); addTent(21, -20.5, 0x878874);

  // lights
  scene.add(new THREE.HemisphereLight(0xd8e4dc, 0x15211c, 0.62));
  var sun = new THREE.DirectionalLight(0xffe2ae, 0.86);
  sun.position.set(-34, 46, 24); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -44; sun.shadow.camera.right = 44;
  sun.shadow.camera.top = 40; sun.shadow.camera.bottom = -40;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 130; sun.shadow.bias = -0.0005;
  scene.add(sun);

  function updateCamera() {
    var cp = Math.cos(cam.pitch) * cam.dist, sp = Math.sin(cam.pitch) * cam.dist;
    camera.position.set(cam.x + Math.sin(cam.yaw) * cp, sp, cam.z + Math.cos(cam.yaw) * cp);
    camera.lookAt(cam.x, 0, cam.z);
  }

  // ---------- A* navigation ----------
  var NAV = { cell: 1.0, minX: WORLD.xMin, minZ: WORLD.zMin, cols: 60, rows: 48 };
  function cellWalkable(cx, cz) {
    if (cx < 0 || cz < 0 || cx >= NAV.cols || cz >= NAV.rows) return false;
    return isWalkable(NAV.minX + (cx + 0.5) * NAV.cell, NAV.minZ + (cz + 0.5) * NAV.cell);
  }
  function toCell(x, z) {
    return { x: clamp(Math.floor((x - NAV.minX) / NAV.cell), 0, NAV.cols - 1), z: clamp(Math.floor((z - NAV.minZ) / NAV.cell), 0, NAV.rows - 1) };
  }
  function cellCenter(cx, cz) { return { x: NAV.minX + (cx + 0.5) * NAV.cell, z: NAV.minZ + (cz + 0.5) * NAV.cell }; }
  function nearestWalkableCell(cx, cz) {
    if (cellWalkable(cx, cz)) return { x: cx, z: cz };
    for (var r = 1; r <= 10; r++) {
      for (var dx = -r; dx <= r; dx++) for (var dz = -r; dz <= r; dz++) {
        if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
        if (cellWalkable(cx + dx, cz + dz)) return { x: cx + dx, z: cz + dz };
      }
    }
    return null;
  }
  function nearestWalkablePoint(x, z) {
    var cell = nearestWalkableCell(toCell(x, z).x, toCell(x, z).z);
    if (!cell) return { x: x, z: z };
    var p = cellCenter(cell.x, cell.z);
    return isWalkable(x, z) ? { x: x, z: z } : p;
  }
  function Heap() { this.a = []; }
  Heap.prototype.push = function (v) {
    var a = this.a; a.push(v); var i = a.length - 1;
    while (i > 0) { var p = (i - 1) >> 1; if (a[p].f <= a[i].f) break; var t = a[p]; a[p] = a[i]; a[i] = t; i = p; }
  };
  Heap.prototype.pop = function () {
    var a = this.a, top = a[0], last = a.pop();
    if (a.length) { a[0] = last; var i = 0; while (true) { var l = i * 2 + 1, r = l + 1, m = i; if (l < a.length && a[l].f < a[m].f) m = l; if (r < a.length && a[r].f < a[m].f) m = r; if (m === i) break; var t = a[m]; a[m] = a[i]; a[i] = t; i = m; } }
    return top;
  };
  function pathCost(cx, cz) {
    var p = cellCenter(cx, cz);
    return 1 / terrainSpeed(p.x, p.z);
  }
  function findPath(sx, sz, gx, gz) {
    var s = (function () { var c = toCell(sx, sz); return nearestWalkableCell(c.x, c.z); })();
    var g = (function () { var c = toCell(gx, gz); return nearestWalkableCell(c.x, c.z); })();
    if (!s || !g) return [];
    var start = s.x + s.z * NAV.cols, goal = g.x + g.z * NAV.cols;
    var open = new Heap(), openMap = {}, came = {}, gScore = {};
    open.push({ x: s.x, z: s.z, f: Math.hypot(g.x - s.x, g.z - s.z), g: 0 }); openMap[start] = true; gScore[start] = 0;
    var dirs = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
    while (open.a.length) {
      var cur = open.pop(); var cid = cur.x + cur.z * NAV.cols;
      if (!openMap[cid]) continue; openMap[cid] = false;
      if (cid === goal) break;
      for (var d = 0; d < dirs.length; d++) {
        var nx = cur.x + dirs[d][0], nz = cur.z + dirs[d][1];
        if (!cellWalkable(nx, nz)) continue;
        if (dirs[d][2] > 1 && (!cellWalkable(cur.x, nz) || !cellWalkable(nx, cur.z))) continue;
        var nid = nx + nz * NAV.cols;
        var stepCost = dirs[d][2] * pathCost(nx, nz);
        var ng = cur.g + stepCost;
        if (gScore[nid] === undefined || ng < gScore[nid]) {
          gScore[nid] = ng; came[nid] = cid;
          open.push({ x: nx, z: nz, f: ng + Math.hypot(g.x - nx, g.z - nz), g: ng }); openMap[nid] = true;
        }
      }
    }
    if (came[goal] === undefined && goal !== start) return [];
    var path = [], id = goal;
    while (id !== undefined) {
      var cx = id % NAV.cols, cz = Math.floor(id / NAV.cols);
      path.push(cellCenter(cx, cz));
      if (id === start) break;
      id = came[id];
    }
    path.reverse();
    // Drop redundant leading point if it is the unit's current cell center.
    if (path.length > 1 && Math.hypot(path[0].x - sx, path[0].z - sz) < 0.7) path.shift();
    return path;
  }
  function setPathTo(u, x, z) {
    var target = nearestWalkablePoint(x, z);
    var p = findPath(u.x, u.z, target.x, target.z);
    u.path = p.length ? p : null; u.pathIndex = 0;
    return !!u.path;
  }

  // ---------- units ----------
  var TYPES = {
    infantry: { name: '步兵', short: '步', atk: 1.00, def: 1.00, speed: 4.0, range: 2.8, men: 14 },
    heavy: { name: '重甲', short: '重', atk: 1.10, def: 1.32, speed: 2.8, range: 2.8, men: 12 },
    archer: { name: '弓兵', short: '弓', atk: 0.86, def: 0.78, speed: 3.6, range: 13.0, men: 12 },
    cavalry: { name: '骑兵', short: '骑', atk: 1.28, def: 0.94, speed: 6.0, range: 3.0, men: 10 }
  };
  var PLAYER_ROSTER = setup.player || [];
  var ENEMY_ROSTER = setup.enemy || [];

  var GEOS = {
    body: new THREE.CylinderGeometry(0.17, 0.23, 0.58, 6),
    head: new THREE.SphereGeometry(0.15, 6, 5),
    leg: new THREE.CylinderGeometry(0.055, 0.08, 0.42, 5),
    helmet: new THREE.ConeGeometry(0.17, 0.22, 6),
    shield: new THREE.BoxGeometry(0.38, 0.44, 0.08),
    spear: new THREE.CylinderGeometry(0.02, 0.025, 1.45, 4),
    bow: new THREE.TorusGeometry(0.28, 0.025, 4, 12, Math.PI),
    horse: new THREE.BoxGeometry(0.52, 0.40, 1.05),
    horseHead: new THREE.BoxGeometry(0.20, 0.28, 0.36),
    banner: new THREE.BoxGeometry(0.95, 0.50, 0.025),
    pole: new THREE.CylinderGeometry(0.025, 0.035, 2.6, 5),
    ring: new THREE.RingGeometry(1.74, 2.06, 28),
    hit: new THREE.CylinderGeometry(1.85, 1.85, 3.3, 8)
  };
  var SIDE_BODY = { player: [0x587fa6, 0x355e80, 0x7899b7], enemy: [0xaa594b, 0x793b31, 0xb97260] };
  var SIDE_FLAG = { player: 0x4f86ba, enemy: 0xb65344 };
  var SIDE_ARMOR = { player: 0x364c5c, enemy: 0x653a30 };

  function makeSoldier(type, side, mats) {
    var g = new THREE.Group();
    var legL = new THREE.Mesh(GEOS.leg, mats.armor), legR = new THREE.Mesh(GEOS.leg, mats.armor);
    legL.position.set(-0.11, 0.22, 0); legR.position.set(0.11, 0.22, 0); g.add(legL, legR);
    var body = new THREE.Mesh(GEOS.body, mats.body); body.position.y = 0.61; g.add(body);
    var head = new THREE.Mesh(GEOS.head, mats.head); head.position.y = 1.08; g.add(head);
    var helmet = new THREE.Mesh(GEOS.helmet, mats.armor); helmet.position.y = 1.24; g.add(helmet);
    if (type === 'heavy') {
      var shield = new THREE.Mesh(GEOS.shield, mats.shield); shield.position.set(0.25, 0.68, 0.24); g.add(shield);
      var spear = new THREE.Mesh(GEOS.spear, mats.weapon); spear.position.set(-0.28, 0.96, 0); spear.rotation.z = 0.08; g.add(spear);
    } else if (type === 'infantry') {
      var pike = new THREE.Mesh(GEOS.spear, mats.weapon); pike.position.set(-0.25, 0.98, 0); pike.rotation.z = 0.06; g.add(pike);
    } else if (type === 'archer') {
      var bow = new THREE.Mesh(GEOS.bow, mats.weapon); bow.position.set(-0.22, 0.83, 0.12); bow.rotation.set(Math.PI / 2, 0, 0); g.add(bow);
    } else if (type === 'cavalry') {
      var horse = new THREE.Mesh(GEOS.horse, mats.horse); horse.position.y = 0.48; g.add(horse);
      var hh = new THREE.Mesh(GEOS.horseHead, mats.horse); hh.position.set(0, 0.65, 0.57); g.add(hh);
      [-0.17, 0.17].forEach(function (lx) {
        [0.34, -0.34].forEach(function (lz) { var hl = new THREE.Mesh(GEOS.leg, mats.horse); hl.position.set(lx, -0.02, lz); g.add(hl); });
      });
      var rider = new THREE.Mesh(GEOS.body, mats.body); rider.position.y = 0.98; rider.scale.setScalar(0.85); g.add(rider);
      var rh = new THREE.Mesh(GEOS.head, mats.head); rh.position.y = 1.38; rh.scale.setScalar(0.9); g.add(rh);
      var rip = new THREE.Mesh(GEOS.spear, mats.weapon); rip.position.set(-0.23, 1.13, 0); g.add(rip);
    }
    g.userData.legs = [legL, legR];
    return g;
  }
  function formationOffsets(n, mode) {
    var out = [], cols, rows, sx = 0.67, sz = 0.82;
    if (mode === 'column') { cols = 2; rows = Math.ceil(n / 2); sx = 0.80; sz = 0.72; }
    else if (mode === 'wedge') { cols = Math.ceil(Math.sqrt(n * 1.5)); rows = Math.ceil(n / cols); }
    else { cols = Math.ceil(Math.sqrt(n * 1.3)); rows = Math.ceil(n / cols); }
    for (var i = 0; i < n; i++) {
      var col = i % cols, row = Math.floor(i / cols);
      var ox = (col - (cols - 1) / 2) * sx, oz = (row - (rows - 1) / 2) * sz;
      if (mode === 'wedge') ox *= (row + 1) / cols;
      out.push({ x: ox, z: oz });
    }
    return out;
  }

  var units = [], playerUnits = [], enemyUnits = [];
  var selected = new Set(), hovered = null;
  var battle = { phase: 'deploy', paused: false, speed: 1, time: 0, auto: false, ended: false, controlOwner: 'enemy', controlTimer: 0 };
  var dustMat = new THREE.SpriteMaterial({ map: makeDustTexture(), transparent: true, opacity: 0.55, depthWrite: false });
  var dusts = [], arrows = [];
  var arrowGeo = new THREE.BoxGeometry(0.035, 0.035, 0.72), arrowMat = new THREE.MeshBasicMaterial({ color: 0xffe6a0 });
  var moveMarker = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.84, 24), new THREE.MeshBasicMaterial({ color: 0xffdc82, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
  moveMarker.rotation.x = -Math.PI / 2; moveMarker.visible = false; scene.add(moveMarker);
  var markerLife = 0;

  function spawnDust(x, z) {
    var sp = new THREE.Sprite(dustMat.clone());
    sp.position.set(x + (Math.random() - 0.5) * 1.2, unitY(x, z) + 0.25, z + (Math.random() - 0.5) * 1.2);
    sp.scale.setScalar(0.5 + Math.random() * 0.5); scene.add(sp);
    dusts.push({ sp: sp, t: 0, dur: 0.7 + Math.random() * 0.35, base: sp.scale.x });
  }
  function fireArrow(u, tgt) {
    var start = new THREE.Vector3(u.x, unitY(u.x, u.z) + 1.15, u.z);
    var end = new THREE.Vector3(tgt.x, unitY(tgt.x, tgt.z) + 1.05, tgt.z);
    var mesh = new THREE.Mesh(arrowGeo, arrowMat); mesh.position.copy(start); mesh.lookAt(end);
    scene.add(mesh); arrows.push({ mesh: mesh, start: start, end: end, t: 0, dur: 0.42 });
  }

  function buildSquadVisual(s) {
    var group = new THREE.Group();
    var mats = {
      body: new THREE.MeshLambertMaterial({ color: SIDE_BODY[s.side][s.colorIdx % 3] }),
      head: new THREE.MeshLambertMaterial({ color: 0xd6b98f }),
      shield: new THREE.MeshLambertMaterial({ color: s.side === 'player' ? 0x9b7a41 : 0x8c2a20 }),
      weapon: new THREE.MeshLambertMaterial({ color: 0x9d9b8b }),
      horse: new THREE.MeshLambertMaterial({ color: 0x4c3526 }),
      armor: new THREE.MeshLambertMaterial({ color: SIDE_ARMOR[s.side] })
    };
    s.mats = mats;
    var offs = formationOffsets(s.maxMen, s.formation);
    for (var i = 0; i < s.maxMen; i++) {
      var soldier = makeSoldier(s.type, s.side, mats);
      soldier.traverse(function (m) { if (m.isMesh) m.castShadow = true; });
      soldier.position.set(offs[i].x, 0, offs[i].z);
      group.add(soldier); s.soldiers.push(soldier);
    }
    var ring = new THREE.Mesh(GEOS.ring, new THREE.MeshBasicMaterial({ color: 0xffe29a, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; ring.visible = false; group.add(ring); s.ring = ring;
    var hit = new THREE.Mesh(GEOS.hit, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    hit.position.y = 1.35; hit.userData.squad = s; group.add(hit); s.hit = hit;
    var pole = new THREE.Mesh(GEOS.pole, new THREE.MeshLambertMaterial({ color: 0x5a4431 })); pole.position.set(0.88, 1.3, 0); group.add(pole);
    var flag = new THREE.Mesh(GEOS.banner, new THREE.MeshLambertMaterial({ color: SIDE_FLAG[s.side], side: THREE.DoubleSide })); flag.position.set(1.36, 2.35, 0); flag.rotation.y = 0.22; group.add(flag);
    group.position.set(s.x, unitY(s.x, s.z), s.z); group.scale.setScalar(1.30);
    scene.add(group); s.group = group;
    var el = document.createElement('div'); el.className = 'unit-label ' + s.side; el.style.display = 'none'; labels.appendChild(el); s.labelEl = el;
  }
  function createSquad(def, side, idx) {
    var td = TYPES[def.type];
    var s = {
      id: side + '_' + idx, side: side, type: def.type, def: td, name: side === 'player' ? def.name : '敌军·' + def.name,
      x: def.x, z: def.z, maxMen: td.men, strength: 1, org: 100, morale: 100, routing: false, removed: false,
      order: 'hold', target: null, path: null, pathIndex: 0, retime: 0, selected: false, hovered: false,
      formation: 'line', role: def.role || '', soldiers: [], colorIdx: idx, group: null, ring: null, hit: null, labelEl: null, cardEl: null,
      attackTimer: 0, shotTimer: 0, dustTimer: 0, facing: 0
    };
    buildSquadVisual(s); return s;
  }
  PLAYER_ROSTER.forEach(function (d, i) { var u = createSquad(d, 'player', i); units.push(u); playerUnits.push(u); });
  ENEMY_ROSTER.forEach(function (d, i) { var u = createSquad(d, 'enemy', i); units.push(u); enemyUnits.push(u); });

  // ---------- selection / labels / UI ----------
  function unitScreen(u) {
    var v = new THREE.Vector3(u.x, unitY(u.x, u.z) + 2.7, u.z).project(camera);
    var rect = canvas.getBoundingClientRect();
    return { x: (v.x * 0.5 + 0.5) * rect.width, y: (-v.y * 0.5 + 0.5) * rect.height };
  }
  function refreshSelection() {
    playerUnits.forEach(function (u) {
      u.selected = selected.has(u.id) && !u.removed;
      if (u.ring) u.ring.visible = false;
    });
    playerUnits.forEach(function (u) { if (u.selected) u.ring.visible = true; });
    updateCards(); updateSelectedSummary(); updateLabels(); updateRings();
  }
  function updateRings() {
    units.forEach(function (u) {
      if (!u.ring) return;
      var on = u.selected || u.hovered;
      u.ring.visible = on && !u.removed;
      if (on) u.ring.material.color.setHex(u.side === 'player' ? (u.selected ? 0xffe29a : 0xcbd79e) : 0xd46a55);
    });
  }
  function selectSquad(u, additive) {
    if (!u || u.side !== 'player' || u.removed) return;
    if (!additive) selected.clear();
    if (selected.has(u.id) && additive) selected.delete(u.id); else selected.add(u.id);
    refreshSelection();
  }
  function selectAll() {
    selected.clear(); playerUnits.forEach(function (u) { if (!u.removed && !u.routing) selected.add(u.id); });
    refreshSelection();
  }
  function clearSelection() { selected.clear(); refreshSelection(); }
  function buildCards() {
    var box = $('unitCards'); box.innerHTML = '';
    playerUnits.forEach(function (u) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'unit-card';
      b.addEventListener('click', function (e) { selectSquad(u, e.shiftKey); });
      box.appendChild(b); u.cardEl = b;
    });
    updateCards();
  }
  function orderLabel(o) { return ({ hold: '停止', move: '移动', attack: '攻击', advance: '进攻', charge: '冲锋', retreat: '撤退', rout: '溃散' }[o] || o); }
  function updateCards() {
    playerUnits.forEach(function (u) {
      if (!u.cardEl) return;
      u.cardEl.className = 'unit-card' + (u.selected ? ' selected' : '') + (u.routing ? ' routing' : '');
      u.cardEl.innerHTML = '<div class="uc-top"><span class="uc-name">' + u.name + '</span><span class="uc-type">' + u.def.name + '</span></div>' +
        '<div class="uc-sub"><span>' + (u.removed ? '已离场' : (u.routing ? '溃散中' : '兵 ' + Math.ceil(u.maxMen * u.strength))) + '</span><span>' + orderLabel(u.order) + '</span></div>' +
        '<div class="uc-bars"><div class="uc-bar"><i style="width:' + clamp(u.strength * 100, 0, 100) + '%"></i></div><div class="uc-bar org"><i style="width:' + clamp(u.org, 0, 100) + '%"></i></div></div>';
    });
  }
  function updateSelectedSummary() {
    var names = playerUnits.filter(function (u) { return u.selected; }).map(function (u) { return u.name; });
    $('selectedSummary').innerHTML = names.length ? '已选 <b>' + names.length + '</b> 队：' + names.join('、') : '未选择部队';
  }
  function updateLabels() {
    var rect = canvas.getBoundingClientRect();
    units.forEach(function (u) {
      if (!u.labelEl) return;
      if (u.removed || !(u.selected || u.hovered)) { u.labelEl.style.display = 'none'; return; }
      var p = unitScreen(u);
      u.labelEl.style.left = clamp(p.x, 48, rect.width - 48) + 'px';
      u.labelEl.style.top = clamp(p.y, 70, rect.height - 32) + 'px';
      u.labelEl.style.display = 'block';
      u.labelEl.className = 'unit-label ' + u.side + (u.selected ? ' selected' : '') + (u.routing ? ' routing' : '');
      u.labelEl.innerHTML = '<div class="ul-top"><span class="ul-name">' + u.name + '</span><span class="ul-type">' + u.def.short + '</span></div>' +
        '<div class="ul-bar"><i style="width:' + clamp(u.strength * 100, 0, 100) + '%"></i></div>' +
        '<div class="ul-meta"><span>' + Math.ceil(u.maxMen * u.strength) + '兵</span><span class="org">组' + Math.round(u.org) + '</span><span>气' + Math.round(u.morale) + '</span></div>';
    });
  }
  function updateForceStatus() {
    var pa = playerUnits.filter(function (u) { return !u.removed && !u.routing; }).length;
    var ea = enemyUnits.filter(function (u) { return !u.removed && !u.routing; }).length;
    $('forceStatus').innerHTML = '<span class="side-p">我方 ' + pa + ' 队</span><span>VS</span><span class="side-e">敌军 ' + ea + ' 队</span>';
  }
  function updateControlUI() {
    if (battle.phase === 'battle') {
      var txt = '夺桥：敌方控制';
      if (battle.controlOwner === 'player') txt = '夺桥：我方控制 ' + battle.controlTimer.toFixed(1) + ' / 8 秒';
      else if (battle.controlOwner === 'contest') txt = '夺桥：桥头争夺中';
      else if (battle.controlOwner === 'none') txt = '夺桥：桥头无人控制';
      $('phaseBanner').textContent = txt;
    }
  }
  function setHint(t) { $('hint').textContent = t; }
  function fmtTime(t) { var s = Math.floor(t); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
  function drawMini() {
    var w = mini.width, h = mini.height; miniCtx.clearRect(0, 0, w, h);
    miniCtx.fillStyle = '#102018'; miniCtx.fillRect(0, 0, w, h);
    miniCtx.fillStyle = '#2c6578'; miniCtx.fillRect(w * (30 - RIVER_HALF) / 60, 0, w * RIVER_HALF * 2 / 60, h);
    miniCtx.strokeStyle = 'rgba(181,145,88,.85)'; miniCtx.lineWidth = 2; miniCtx.beginPath(); miniCtx.moveTo(0, h * 0.5); miniCtx.lineTo(w, h * 0.5); miniCtx.stroke();
    miniCtx.fillStyle = 'rgba(50,82,57,.9)';
    [[12, 38, 16], [48, 37, 14], [13, 14, 14], [48, 14, 15]].forEach(function (f) { miniCtx.beginPath(); miniCtx.ellipse(f[0] / 60 * w, f[1] / 48 * h, f[2], f[2] * 0.65, 0, 0, Math.PI * 2); miniCtx.fill(); });
    units.forEach(function (u) {
      if (u.removed) return;
      var x = (u.x - WORLD.xMin) / 60 * w, y = (u.z - WORLD.zMin) / 48 * h;
      miniCtx.beginPath(); miniCtx.arc(x, y, u.selected ? 4 : 2.5, 0, Math.PI * 2);
      miniCtx.fillStyle = u.routing ? '#7d7d70' : (u.side === 'player' ? '#8abbeb' : '#d56b59'); miniCtx.fill();
      if (u.selected) { miniCtx.strokeStyle = '#ffe29a'; miniCtx.lineWidth = 1.1; miniCtx.stroke(); }
    });
  }

  // ---------- movement / combat ----------
  function nearestEnemy(u) {
    var list = u.side === 'player' ? enemyUnits : playerUnits, best = null, bd = 1e9;
    list.forEach(function (x) {
      if (x.removed || x.routing) return;
      var d = Math.hypot(x.x - u.x, x.z - u.z); if (d < bd) { bd = d; best = x; }
    });
    return best;
  }
  function typeMod(a, d) {
    if (a === 'cavalry' && d === 'archer') return 1.45;
    if (a === 'cavalry' && d === 'infantry') return 1.10;
    if (a === 'heavy' && d === 'infantry') return 1.20;
    if (a === 'archer' && d === 'infantry') return 1.12;
    if (a === 'infantry' && d === 'cavalry') return 1.14;
    return 1;
  }
  function followPath(u, dt, speedMul) {
    if (!u.path || u.pathIndex >= u.path.length) return true;
    var wp = u.path[u.pathIndex], dx = wp.x - u.x, dz = wp.z - u.z, d = Math.hypot(dx, dz);
    if (d < 0.30) { u.pathIndex++; return u.pathIndex >= u.path.length; }
    var step = u.def.speed * (speedMul || 1) * terrainSpeed(u.x, u.z) * dt;
    step = Math.min(step, d);
    u.x += dx / d * step; u.z += dz / d * step;
    u.facing = Math.atan2(dx, dz);
    return false;
  }
  function faceTo(u, target) { if (u.group) u.group.rotation.y = Math.atan2(target.x - u.x, target.z - u.z); }
  function attackTarget(u, tgt, dt) {
    if (u.routing || tgt.removed || tgt.routing) return;
    var rate = 0.0105 * typeMod(u.type, tgt.type) * (0.68 + 0.32 * u.org / 100) * (0.62 + 0.38 * u.strength) * (u.order === 'charge' ? 1.22 : 1);
    rate /= (tgt.def.def * terrainDefense(tgt.x, tgt.z) * (0.82 + 0.18 * tgt.strength));
    var dmg = rate * dt;
    tgt.strength = Math.max(0, tgt.strength - dmg);
    tgt.org = Math.max(0, tgt.org - dmg * 55);
    tgt.morale = Math.max(0, tgt.morale - dmg * 92);
    if (tgt.strength <= 0.045 || tgt.morale <= 23) routUnit(tgt);
  }
  function setRetreatPath(u) {
    var edge = u.side === 'player' ? WORLD.xMin + 1 : WORLD.xMax - 1;
    u.path = findPath(u.x, u.z, edge, clamp(u.z, WORLD.zMin + 2, WORLD.zMax - 2));
    u.pathIndex = 0;
  }
  function routUnit(u) {
    if (u.routing || u.removed) return;
    u.routing = true; u.order = 'rout'; u.target = null; u.path = null; selected.delete(u.id); setRetreatPath(u);
    if (u.ring) u.ring.visible = false;
    refreshSelection(); updateForceStatus();
  }
  function updateUnit(u, dt) {
    if (u.removed) return;
    if (u.routing) {
      followPath(u, dt, 1.25);
      if (!u.path || u.pathIndex >= u.path.length || u.x <= WORLD.xMin + 1.5 || u.x >= WORLD.xMax - 1.5) {
        u.removed = true; u.strength = 0; if (u.group) u.group.visible = false; updateForceStatus();
      }
      if (u.group && u.path) u.group.position.set(u.x, unitY(u.x, u.z), u.z);
      return;
    }
    if (u.morale <= 23 || u.strength <= 0.045) { routUnit(u); return; }
    var enemy = nearestEnemy(u);
    if (u.order === 'hold') {
      if (enemy && Math.hypot(enemy.x - u.x, enemy.z - u.z) <= u.def.range) {
        faceTo(u, enemy); attackTarget(u, enemy, dt);
        if (u.type === 'archer' && u.shotTimer <= 0) { fireArrow(u, enemy); u.shotTimer = 0.36; }
      }
      return;
    }
    if (u.order === 'move') {
      if (u.path) { followPath(u, dt, 1); if (u.pathIndex >= u.path.length) { u.path = null; u.order = 'hold'; } }
      else u.order = 'hold';
      if (u.group) u.group.position.set(u.x, unitY(u.x, u.z), u.z);
      return;
    }
    if (u.order === 'retreat') {
      if (!u.path || u.pathIndex >= u.path.length) u.path = findPath(u.x, u.z, u.side === 'player' ? WORLD.xMin + 1 : WORLD.xMax - 1, clamp(u.z, WORLD.zMin + 2, WORLD.zMax - 2));
      followPath(u, dt, 1.2);
      if (u.x <= WORLD.xMin + 1.2 || u.x >= WORLD.xMax - 1.2) { u.removed = true; if (u.group) u.group.visible = false; updateForceStatus(); }
      if (u.group) u.group.position.set(u.x, unitY(u.x, u.z), u.z);
      return;
    }
    // attack / advance / charge
    if (u.order === 'attack') {
      if (!u.target || u.target.removed || u.target.routing) { u.order = 'hold'; u.target = null; return; }
      enemy = u.target;
    } else {
      if (!enemy) { u.order = 'hold'; return; }
      if (u.order === 'advance' || u.order === 'charge') {
        u.retime -= dt;
        if (!u.target || u.target.removed || u.target.routing || u.retime <= 0) { u.target = enemy; u.retime = 1.2; u.path = null; }
        enemy = u.target;
      }
    }
    if (!enemy) return;
    var d = Math.hypot(enemy.x - u.x, enemy.z - u.z);
    if (d <= u.def.range) {
      u.path = null; faceTo(u, enemy); attackTarget(u, enemy, dt);
      if (u.type === 'archer' && u.shotTimer <= 0) { fireArrow(u, enemy); u.shotTimer = 0.36; }
    } else {
      u.retime -= dt;
      if (!u.path || u.retime <= 0) { setPathTo(u, enemy.x, enemy.z); u.retime = u.order === 'attack' ? 0.75 : 0.5; }
      followPath(u, dt, u.order === 'charge' ? 1.30 : 1.0);
    }
    if (u.group) u.group.position.set(u.x, unitY(u.x, u.z), u.z);
  }
  function separateUnits() {
    for (var i = 0; i < units.length; i++) {
      var a = units[i]; if (a.removed || a.routing) continue;
      for (var j = i + 1; j < units.length; j++) {
        var b = units[j]; if (b.removed || b.routing) continue;
        var dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), min = 1.75;
        if (d > 0.001 && d < min) {
          var push = (min - d) * 0.45, nx = dx / d * push, nz = dz / d * push;
          var ax = a.x - nx, az = a.z - nz, bx = b.x + nx, bz = b.z + nz;
          if (isWalkable(ax, az)) { a.x = ax; a.z = az; }
          if (isWalkable(bx, bz)) { b.x = bx; b.z = bz; }
        }
      }
    }
  }
  function stepSim(dt) {
    if (battle.phase !== 'battle') return;
    battle.time += dt;
    if (markerLife > 0) { markerLife -= dt; moveMarker.material.opacity = Math.max(0, markerLife / 1.25 * 0.9); if (markerLife <= 0) moveMarker.visible = false; }
    units.forEach(function (u) { if (!u.removed) { u.shotTimer = Math.max(0, u.shotTimer - dt); updateUnit(u, dt); } });
    separateUnits();
    units.forEach(function (u) {
      if (u.removed) return;
      if (u.group) u.group.position.set(u.x, unitY(u.x, u.z), u.z);
      if (u.routing) { u.group.visible = true; if (u.group) u.group.position.y = unitY(u.x, u.z); }
      var alive = Math.ceil(u.maxMen * u.strength);
      for (var i = 0; i < u.soldiers.length; i++) {
        var show = i < alive; u.soldiers[i].visible = show;
        if (show) {
          u.soldiers[i].position.y = Math.sin(battle.time * 5.5 + i * 1.7 + u.colorIdx) * 0.022;
          var legs = u.soldiers[i].userData.legs;
          if (legs) { var moving = u.order === 'move' || u.order === 'attack' || u.order === 'advance' || u.order === 'charge' || u.order === 'retreat'; var sw = moving ? Math.sin(battle.time * 10 + i * 1.7) * 0.42 : 0; legs[0].rotation.x = sw; legs[1].rotation.x = -sw; }
        }
      }
    });
    for (var ai = arrows.length - 1; ai >= 0; ai--) {
      var a = arrows[ai]; a.t += dt; var k = clamp(a.t / a.dur, 0, 1);
      a.mesh.position.lerpVectors(a.start, a.end, k); a.mesh.position.y += Math.sin(k * Math.PI) * 0.26; a.mesh.lookAt(a.end);
      if (k >= 1) { scene.remove(a.mesh); arrows.splice(ai, 1); }
    }
    for (var di = dusts.length - 1; di >= 0; di--) {
      var du = dusts[di]; du.t += dt; var dk = du.t / du.dur;
      du.sp.position.y += dt * 0.32; du.sp.scale.setScalar(du.base * (0.9 + dk * 1.5)); du.sp.material.opacity = Math.max(0, 0.5 * (1 - dk));
      if (dk >= 1) { scene.remove(du.sp); du.sp.material.dispose(); dusts.splice(di, 1); }
    }
    var pNear = playerUnits.some(function (u) { return !u.removed && !u.routing && Math.hypot(u.x, u.z) < 9.5; });
    var eNear = enemyUnits.some(function (u) { return !u.removed && !u.routing && Math.hypot(u.x, u.z) < 9.5; });
    if (pNear && !eNear) {
      battle.controlOwner = 'player'; battle.controlTimer += dt;
      if (battle.controlTimer >= 8) finishBattle('player');
    } else if (pNear && eNear) {
      battle.controlOwner = 'contest'; battle.controlTimer = 0;
    } else if (eNear) {
      battle.controlOwner = 'enemy'; battle.controlTimer = 0;
    } else if (battle.controlOwner === 'player' || battle.controlOwner === 'contest') {
      battle.controlOwner = 'none'; battle.controlTimer = 0;
    }
    var p = playerUnits.filter(function (u) { return !u.removed && !u.routing; }).length;
    var e = enemyUnits.filter(function (u) { return !u.removed && !u.routing; }).length;
    if (e === 0) finishBattle('player'); else if (p === 0) finishBattle('enemy');
    else if (battle.time >= 240) {
      var ps = playerUnits.reduce(function (a, u) { return a + u.strength; }, 0), es = enemyUnits.reduce(function (a, u) { return a + u.strength; }, 0);
      finishBattle(ps >= es ? 'player' : 'enemy');
    }
  }

  // ---------- orders / AI ----------
  function setOrder(u, order) {
    if (u.side !== 'player' || u.removed || u.routing) return;
    u.order = order; u.target = null; u.path = null; u.pathIndex = 0; u.retime = 0;
    if (order === 'hold') return;
    if (order === 'retreat') { setRetreatPath(u); return; }
    var e = nearestEnemy(u); if (!e) { u.order = 'hold'; return; }
    if (order === 'advance' || order === 'charge') { u.target = e; setPathTo(u, e.x, e.z); }
  }
  function issueAttack(target) {
    if (battle.phase !== 'battle' || !target) return;
    var picked = playerUnits.filter(function (u) { return selected.has(u.id) && !u.removed && !u.routing; });
    if (!picked.length) { setHint('先选择我方小队'); return; }
    picked.forEach(function (u) { u.order = 'attack'; u.target = target; u.path = null; u.retime = 0; u.pathIndex = 0; });
    setHint('攻击：' + target.name);
  }
  function orderMoveGroup(picked, point) {
    var cols = Math.ceil(Math.sqrt(picked.length)), rows = Math.ceil(picked.length / cols);
    picked.forEach(function (u, i) {
      var col = i % cols, row = Math.floor(i / cols);
      var x = clamp(point.x + (col - (cols - 1) / 2) * 2.1, WORLD.xMin + 1, WORLD.xMax - 1);
      var z = clamp(point.z + (row - (rows - 1) / 2) * 2.1, WORLD.zMin + 1, WORLD.zMax - 1);
      var p = nearestWalkablePoint(x, z);
      u.order = 'move'; u.target = null; u.path = findPath(u.x, u.z, p.x, p.z); u.pathIndex = 0; u.retime = 0;
    });
    moveMarker.position.set(point.x, terrainHeight(point.x, point.z) + 0.16, point.z); moveMarker.visible = true; markerLife = 1.25; moveMarker.material.opacity = 0.9;
  }
  function placeDeployment(picked, point) {
    if (point.x > -4.2) { setHint('部署区在西岸（河以西）'); return; }
    var cols = Math.ceil(Math.sqrt(picked.length)), rows = Math.ceil(picked.length / cols);
    picked.forEach(function (u, i) {
      var col = i % cols, row = Math.floor(i / cols);
      var x = clamp(point.x + (col - (cols - 1) / 2) * 2.1, WORLD.xMin + 1.5, -4.5);
      var z = clamp(point.z + (row - (rows - 1) / 2) * 2.1, WORLD.zMin + 1.5, WORLD.zMax - 1.5);
      var p = nearestWalkablePoint(x, z); u.x = p.x; u.z = p.z; u.order = 'hold'; u.target = null; u.path = null;
      if (u.group) u.group.position.set(u.x, unitY(u.x, u.z), u.z);
    });
    setHint('已移动 ' + picked.length + ' 队到西岸部署位置');
  }
  function applyOrder(order) {
    if (battle.phase !== 'battle') return;
    var picked = playerUnits.filter(function (u) { return selected.has(u.id) && !u.removed && !u.routing; });
    if (!picked.length) { setHint('先选择我方小队（左键点选或拖拽框选）'); return; }
    picked.forEach(function (u) { setOrder(u, order); });
    setHint('命令：' + orderLabel(order) + ' · ' + picked.length + ' 队');
  }
  function cycleFormation() {
    var picked = playerUnits.filter(function (u) { return selected.has(u.id) && !u.removed; });
    if (!picked.length) { setHint('先选择我方小队'); return; }
    picked.forEach(function (u) {
      u.formation = u.formation === 'line' ? 'wedge' : (u.formation === 'wedge' ? 'column' : 'line');
      var offs = formationOffsets(u.maxMen, u.formation);
      u.soldiers.forEach(function (s, i) { if (offs[i]) { s.position.x = offs[i].x; s.position.z = offs[i].z; } });
    });
    setHint('阵型：' + picked[0].formation + '（先选 / 框选可单独变阵）');
  }
  function playerAutoOrders() {
    playerUnits.forEach(function (u) {
      if (u.removed || u.routing) return;
      if (u.order !== 'advance') { u.order = 'advance'; u.target = null; u.path = null; u.retime = 0; }
    });
  }
  function enemyOrders() {
    var crossed = playerUnits.some(function (p) { return !p.removed && !p.routing && p.x > 2.4; });
    enemyUnits.forEach(function (u) {
      if (u.removed || u.routing) return;
      if (u.role === 'reserve') {
        if (crossed) {
          var e = nearestEnemy(u);
          if (e && (u.order !== 'attack' || !u.target || u.target.removed || u.target.routing)) {
            u.order = 'attack'; u.target = e; u.path = null; u.retime = 0;
          }
        } else if (u.order !== 'hold') { u.order = 'hold'; u.target = null; u.path = null; }
      } else if (u.order !== 'hold') {
        u.order = 'hold'; u.target = null; u.path = null;
      }
    });
  }
  function startBattle(auto) {
    if (battle.phase !== 'deploy') return;
    battle.phase = 'battle'; battle.auto = !!auto; battle.controlOwner = 'enemy'; battle.controlTimer = 0;
    $('phaseText').textContent = '实时指挥';
    $('btnStart').disabled = true; $('phaseBanner').style.display = 'block'; $('commandBar').classList.remove('hidden');
    playerUnits.forEach(function (u) { u.order = 'hold'; });
    enemyUnits.forEach(function (u) { u.order = 'hold'; u.path = null; u.target = null; });
    if (battle.auto) { $('btnAuto').textContent = '自动指挥中'; battle.speed = 2; $('btnSpeed2').classList.add('active'); $('btnSpeed1').classList.remove('active'); }
    setHint('敌军据守桥头，东丘弓兵可覆盖桥面；南侧浅滩可绕后。击败桥头守军并占桥 8 秒即胜。');
    updateForceStatus();
  }
  function finishBattle(winner) {
    if (battle.ended) return;
    battle.ended = true; battle.phase = 'ended'; battle.paused = true;
    var p = playerUnits.filter(function (u) { return !u.removed && !u.routing; }).length;
    var e = enemyUnits.filter(function (u) { return !u.removed && !u.routing; }).length;
    $('resultTitle').textContent = winner === 'player' ? '胜利' : '败退';
    $('resultSummary').textContent = '用时 ' + fmtTime(battle.time) + '\n我方仍在阵线：' + p + ' 队　敌军仍在阵线：' + e + ' 队\n' + (winner === 'player' ? '桥头已被夺下。' : '桥头仍在敌方手中。');
    $('result').classList.remove('hidden'); $('btnPause').textContent = '继续'; $('commandBar').classList.add('hidden'); $('phaseBanner').style.display = 'none';
    var pack = function (u) { return { id: u.id, type: u.type, name: u.name, strength: u.strength, removed: !!u.removed, routing: !!u.routing }; };
    if (typeof setup.onFinish === 'function') { var cb = setup.onFinish; setup.onFinish = null; cb({ winner: winner, playerUnits: playerUnits.map(pack), enemyUnits: enemyUnits.map(pack) }); }
  }

  // ---------- input ----------
  function ndcFromClient(clientX, clientY) {
    var rect = canvas.getBoundingClientRect();
    return new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
  }
  function groundPoint(clientX, clientY) {
    RAY.setFromCamera(ndcFromClient(clientX, clientY), camera);
    var hit = RAY.intersectObject(terrain, false)[0]; return hit ? hit.point : null;
  }
  function pickUnitAt(clientX, clientY) {
    RAY.setFromCamera(ndcFromClient(clientX, clientY), camera);
    var proxies = []; units.forEach(function (u) { if (!u.removed && u.hit) proxies.push(u.hit); });
    var hits = RAY.intersectObjects(proxies, false);
    if (hits.length && hits[0].object.userData.squad) return hits[0].object.userData.squad;
    return null;
  }
  var ptr = { mode: null, x: 0, y: 0, lastX: 0, lastY: 0, panX: 0, panZ: 0, shift: false, button: 0 };
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  canvas.addEventListener('pointerdown', function (e) {
    ptr.x = e.clientX; ptr.y = e.clientY; ptr.lastX = e.clientX; ptr.lastY = e.clientY; ptr.shift = e.shiftKey; ptr.button = e.button;
    if (e.button === 2 || e.button === 1) { ptr.mode = 'pan'; ptr.panX = cam.x; ptr.panZ = cam.z; }
    else if (e.button === 0) { ptr.mode = 'select'; }
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!ptr.mode) {
      var h = pickUnitAt(e.clientX, e.clientY);
      if (h !== hovered) { if (hovered) hovered.hovered = false; hovered = h; if (hovered) hovered.hovered = true; updateRings(); updateLabels(); }
      return;
    }
    if (ptr.mode === 'pan') {
      var dx = e.clientX - ptr.lastX, dy = e.clientY - ptr.lastY, m = cam.dist / 55;
      cam.x = clamp(ptr.panX - dx * 0.065 * m, -18, 18); cam.z = clamp(ptr.panZ - dy * 0.085 * m, -16, 16);
    } else if (ptr.mode === 'select') {
      var rect = canvas.getBoundingClientRect(), x = e.clientX - rect.left, y = e.clientY - rect.top;
      var x0 = ptr.x - rect.left, y0 = ptr.y - rect.top;
      if (Math.abs(e.clientX - ptr.x) + Math.abs(e.clientY - ptr.y) > 7) {
        var box = $('selectionBox'); var sx = Math.min(x, x0), sy = Math.min(y, y0), ex = Math.abs(x - x0), ey = Math.abs(y - y0);
        box.style.left = sx + 'px'; box.style.top = sy + 'px'; box.style.width = ex + 'px'; box.style.height = ey + 'px'; box.classList.remove('hidden');
      }
    }
    ptr.lastX = e.clientX; ptr.lastY = e.clientY;
  });
  canvas.addEventListener('pointerup', function (e) {
    var mode = ptr.mode; ptr.mode = null; $('selectionBox').classList.add('hidden');
    if (mode === 'select') {
      var moved = Math.abs(e.clientX - ptr.x) + Math.abs(e.clientY - ptr.y) > 7;
      var rect = canvas.getBoundingClientRect();
      if (moved) {
        var x = e.clientX - rect.left, y = e.clientY - rect.top, x0 = ptr.x - rect.left, y0 = ptr.y - rect.top;
        var lx = Math.min(x, x0), rx = Math.max(x, x0), ty = Math.min(y, y0), by = Math.max(y, y0);
        if (!ptr.shift) selected.clear();
        playerUnits.forEach(function (u) {
          if (u.removed || u.routing) return;
          var v = new THREE.Vector3(u.x, unitY(u.x, u.z) + 1.0, u.z).project(camera);
          var sx = (v.x * 0.5 + 0.5) * rect.width, sy = (-v.y * 0.5 + 0.5) * rect.height;
          if (sx >= lx && sx <= rx && sy >= ty && sy <= by) selected.add(u.id);
        });
        refreshSelection(); return;
      }
      var hit = pickUnitAt(e.clientX, e.clientY);
      if (battle.phase === 'deploy') {
        if (hit && hit.side === 'player') { selectSquad(hit, ptr.shift); return; }
        if (!hit && !ptr.shift) clearSelection();
        return;
      }
      if (battle.phase === 'battle') {
        if (hit && hit.side === 'player') { selectSquad(hit, ptr.shift); return; }
        if (!hit && !ptr.shift) clearSelection();
        return;
      }
    } else if (mode === 'pan') {
      if (Math.hypot(e.clientX - ptr.x, e.clientY - ptr.y) < 7 && ptr.button === 2 && battle.phase === 'battle' || Math.hypot(e.clientX - ptr.x, e.clientY - ptr.y) < 7 && ptr.button === 2 && battle.phase === 'deploy') {
        var hit2 = pickUnitAt(e.clientX, e.clientY);
        if (battle.phase === 'battle') {
          if (hit2 && hit2.side === 'enemy') { issueAttack(hit2); return; }
          var gp = groundPoint(e.clientX, e.clientY);
          var picked = playerUnits.filter(function (u) { return selected.has(u.id) && !u.removed && !u.routing; });
          if (gp && picked.length) orderMoveGroup(picked, gp);
          else if (battle.phase === 'battle') setHint('先选择我方小队，再右键地面移动');
        } else if (battle.phase === 'deploy' && hit2 && hit2.side === 'player') {
          selectSquad(hit2, ptr.shift);
        } else {
          var gp2 = groundPoint(e.clientX, e.clientY);
          var picked2 = playerUnits.filter(function (u) { return selected.has(u.id) && !u.removed; });
          if (gp2 && picked2.length) placeDeployment(picked2, gp2);
        }
      }
    }
  });
  canvas.addEventListener('pointerleave', function () { if (hovered) { hovered.hovered = false; hovered = null; updateRings(); updateLabels(); } });
  canvas.addEventListener('wheel', function (e) { e.preventDefault(); cam.dist = clamp(cam.dist * Math.exp(e.deltaY * 0.0008), cam.minDist, cam.maxDist); }, { passive: false });
  mini.addEventListener('click', function (e) {
    var r = mini.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, z = (e.clientY - r.top) / r.height;
    cam.x = clamp(WORLD.xMin + x * 60, -18, 18); cam.z = clamp(WORLD.zMin + z * 48, -16, 16);
  });
  Array.prototype.forEach.call(root.querySelectorAll('.cmd-btn[data-order]'), function (b) {
    b.addEventListener('click', function () { applyOrder(b.dataset.order); });
  });
  $('btnFormation').addEventListener('click', cycleFormation);
  $('btnStart').addEventListener('click', function () { startBattle(false); });
  $('btnSelectAll').addEventListener('click', selectAll);
  $('btnPause').addEventListener('click', function () { if (battle.phase === 'ended') return; battle.paused = !battle.paused; $('btnPause').textContent = battle.paused ? '继续' : '暂停'; });
  $('btnSpeed1').addEventListener('click', function () { battle.speed = 1; $('btnSpeed1').classList.add('active'); $('btnSpeed2').classList.remove('active'); });
  $('btnSpeed2').addEventListener('click', function () { battle.speed = 2; $('btnSpeed2').classList.add('active'); $('btnSpeed1').classList.remove('active'); });
  function autoResolve() {
    if (battle.phase === 'ended') return;
    if (battle.phase === 'deploy') startBattle(true);
    battle.auto = true; $('btnAuto').textContent = '自动指挥中';
    if (battle.phase === 'battle') { setHint('自动指挥已开启'); }
  }
  $('btnAuto').addEventListener('click', autoResolve);
  $('btnRestart').addEventListener('click', function () { if (LC.LiveBattle && LC.LiveBattle._close) LC.LiveBattle._close(); });
  var onKey = function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (e.code === 'Space' && battle.phase === 'battle') { e.preventDefault(); battle.paused = !battle.paused; $('btnPause').textContent = battle.paused ? '继续' : '暂停'; return; }
    if (e.key >= '1' && e.key <= '6') { var u = playerUnits[Number(e.key) - 1]; if (u && !u.removed && !u.routing) selectSquad(u, e.shiftKey); }
    else if (e.key === 'Escape') clearSelection();
    else if (e.key === 'q' || e.key === 'Q') cam.yaw -= 0.14;
    else if (e.key === 'e' || e.key === 'E') cam.yaw += 0.14;
    else if (e.key === 'r' || e.key === 'R') { cam.yaw = 0; cam.x = 0; cam.z = 0; cam.dist = 44; }
  };
  document.addEventListener('keydown', onKey);

  // ---------- loop ----------
  function resize() {
    var w = viewport.clientWidth, h = viewport.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  var uiTimer = 0, aiTimer = 0;
  var disposed = false, raf = 0;
  function animate() {
    if (disposed) return;
    raf = requestAnimationFrame(animate);
    var dt = Math.min(0.05, clock.getDelta());
    if (battle.phase === 'battle' && !battle.paused) stepSim(dt * battle.speed);
    if (battle.phase === 'battle') {
      aiTimer -= dt;
      if (aiTimer <= 0) {
        if (battle.auto) playerAutoOrders();
        enemyOrders();
        aiTimer = 1.6;
      }
    }
    if (markerLife > 0) { markerLife -= dt; moveMarker.material.opacity = Math.max(0, markerLife / 1.25 * 0.9); if (markerLife <= 0) moveMarker.visible = false; }
    if (waterTex) { waterTex.offset.x += dt * 0.008; waterTex.offset.y += dt * 0.012; }
    updateCamera();
    updateLabels(); updateRings();
    uiTimer -= dt;
    if (uiTimer <= 0) { updateCards(); updateSelectedSummary(); updateForceStatus(); updateControlUI(); drawMini(); $('clock').textContent = fmtTime(battle.time); uiTimer = 0.18; }
    renderer.render(scene, camera);
  }
  window.addEventListener('resize', resize);
  resize(); buildCards(); updateForceStatus(); updateSelectedSummary(); updateRings(); updateLabels();
  var api = {
    state: battle, units: units, playerUnits: playerUnits, enemyUnits: enemyUnits,
    selectType: function (t) { selected.clear(); playerUnits.forEach(function (u) { if (u.type === t) selected.add(u.id); }); refreshSelection(); },
    clearSelection: clearSelection, selectAll: selectAll, start: function (auto) { startBattle(!!auto); },
    order: applyOrder, issueAttack: issueAttack,
    screenOf: function (u) { var p = unitScreen(u), r = canvas.getBoundingClientRect(); return { x: p.x + r.left, y: p.y + r.top }; }
  };
  LC.LiveBattle._current = api;
  animate();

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
