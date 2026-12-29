/* 0.6.3 3D 近景：map_demos/map3d_full.html 原样搬入（由 tools/gen_map3d_demo.py 生成；引擎部分不要手改）
 * 同一套 DEMO 渲染管线（连续高度场、山脊/雪线、密林、湖/河、城墙/农田、五级兵棋（GLB）、LCProps 改良/资源模型、LOD）。
 * 挂载：Shadow DOM #map3dHost（#mapWrap 内）；左键选择、右键下令，走主游戏同一套 LC.UI.handleMapClick 选中/指令逻辑。 */
(function () {
  'use strict';
  var LC = window.LC;
  if (!LC) return;
  var M3 = LC.Map3D = LC.Map3D || {};
  var DEMO_CSS = "\n  :host{--bg:#0d1a22;--panel:rgba(10,20,26,.86);--line:rgba(184,146,84,.36);--gold:#c9a25a;--gold-hi:#ecd39a;--ink:#efe6d2;--muted:#98a3a0}\n  *{box-sizing:border-box}\n  :host{height:100%;margin:0;overflow:hidden;background:var(--bg);color:var(--ink);font-family:\"Microsoft YaHei\",\"PingFang SC\",\"Noto Sans SC\",sans-serif}\n  #app{position:fixed;inset:0}\n  canvas{display:block}\n  .frame{position:absolute;inset:14px;border:1px solid rgba(201,162,90,.22);border-radius:6px;pointer-events:none;z-index:3}\n  .topbar{position:absolute;left:34px;right:34px;top:22px;display:flex;justify-content:space-between;align-items:flex-start;pointer-events:none;z-index:5}\n  .brand h1{margin:0;font-family:\"Noto Serif SC\",\"Songti SC\",\"STSong\",\"SimSun\",serif;font-weight:700;font-size:22px;letter-spacing:.14em;color:var(--gold-hi);text-shadow:0 2px 18px rgba(0,0,0,.7)}\n  .brand h1 small{font-size:12px;letter-spacing:.08em;color:var(--gold);font-weight:400;margin-left:10px}\n  .brand .rule{width:56px;height:2px;margin-top:8px;background:linear-gradient(90deg,var(--gold),transparent)}\n  .chip{margin-top:4px;padding:6px 13px;border:1px solid var(--line);border-radius:999px;background:var(--panel);font-size:11px;letter-spacing:.05em;color:var(--gold);backdrop-filter:blur(8px);white-space:nowrap}\n  .note{position:absolute;left:34px;top:98px;z-index:5;max-width:380px;pointer-events:none;border-left:2px solid var(--gold);padding:2px 0 2px 13px;background:linear-gradient(90deg,rgba(10,20,26,.7),rgba(10,20,26,0))}\n  .note b{font-family:\"Noto Serif SC\",\"Songti SC\",serif;font-size:15px;letter-spacing:.1em;color:var(--gold-hi);font-weight:600}\n  .note p{margin:5px 0 0;font-size:12px;line-height:1.78;color:var(--muted);letter-spacing:.02em}\n  .note,.stats{display:none!important}\n  .stats{position:absolute;right:34px;top:84px;z-index:5;width:218px;padding:11px 14px;border:1px solid var(--line);border-radius:10px;background:var(--panel);backdrop-filter:blur(10px);box-shadow:0 10px 30px rgba(0,0,0,.35);pointer-events:none}\n  .stats h2{margin:0 0 7px;font-family:\"Noto Serif SC\",\"Songti SC\",serif;font-size:12px;letter-spacing:.14em;color:var(--gold);font-weight:600;border-bottom:1px solid var(--line);padding-bottom:6px}\n  .stats .row{display:flex;justify-content:space-between;align-items:baseline;font-size:11px;line-height:1.85;color:var(--muted)}\n  .stats .row b{color:var(--ink);font-weight:600;font-variant-numeric:tabular-nums}\n  #legend{position:absolute;right:34px;top:322px;z-index:5;width:218px;padding:9px 14px;border:1px solid var(--line);border-radius:10px;background:var(--panel);pointer-events:none}\n  #legend h2{margin:0 0 5px;font-family:\"Noto Serif SC\",\"Songti SC\",serif;font-size:12px;letter-spacing:.14em;color:var(--gold);font-weight:600}\n  #legend .lg{display:flex;align-items:center;gap:7px;font-size:11.5px;line-height:1.8;color:var(--muted)}\n  #legend .sw{width:10px;height:10px;border-radius:2px;flex:0 0 auto}\n  #labelLayer{position:absolute;inset:0;pointer-events:none;z-index:4}\n  #map2d{position:absolute;inset:0;z-index:3;display:none;cursor:grab;transition:opacity .42s ease;filter:saturate(.95) contrast(.98) brightness(1.01)}\n  #map2d:active{cursor:grabbing}\n  #armyTip{position:absolute;z-index:8;display:none;pointer-events:none;padding:8px 12px;border:1px solid rgba(201,162,90,.75);border-radius:7px;background:rgba(17,15,11,.94);color:#f2e6cc;font-size:12px;line-height:1.6;box-shadow:0 6px 24px rgba(0,0,0,.45);white-space:nowrap}\n  .clabel{position:absolute;transform:translate(-50%,-100%);white-space:nowrap;padding:2px 8px 3px;border-radius:4px;background:rgba(245,235,210,.94);border:1px solid rgba(60,40,22,.85);box-shadow:0 2px 6px rgba(0,0,0,.35);color:#2c1c10;font-family:\"Noto Serif SC\",\"Songti SC\",\"STSong\",\"SimSun\",serif;letter-spacing:.05em;font-size:11.5px;line-height:1.25}\n  .dock{position:absolute;left:50%;bottom:22px;transform:translateX(-50%);z-index:6;display:flex;align-items:center;gap:7px;padding:8px 13px;border:1px solid var(--line);border-radius:14px;background:var(--panel);backdrop-filter:blur(12px);box-shadow:0 10px 34px rgba(0,0,0,.45);width:max-content;max-width:calc(100vw - 26px);flex-wrap:wrap;justify-content:center}\n  .btn{appearance:none;border:1px solid transparent;background:transparent;color:var(--muted);font:inherit;font-size:12.5px;letter-spacing:.05em;padding:8px 12px;border-radius:9px;cursor:pointer;transition:.16s;white-space:nowrap}\n  .btn:hover{color:var(--ink);background:rgba(255,255,255,.05)}\n  .btn.active{color:#1a1409;background:linear-gradient(180deg,#ecd39a,#c9a25a);font-weight:600}\n  .dock .sep{width:1px;height:22px;background:var(--line);margin:0 3px}\n  .dock .hint{font-size:11px;color:#6f7c7a;padding:0 3px;white-space:nowrap}\n  #loading{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 45%,#16303a,#0a1218);letter-spacing:.18em;color:var(--gold);font-family:\"Noto Serif SC\",serif;font-size:14px;text-align:center;padding:30px;white-space:pre-wrap}\n\n.topbar,.note,.stats,#legend,.dock,.frame,#loading{display:none!important}\n#map2d{display:none!important}\n#app{position:absolute!important;inset:0!important}\ncanvas{display:block}\n";
  var DEMO_HTML = "\n<div id=\"app\"></div>\n<div class=\"frame\"></div>\n<canvas id=\"map2d\"></canvas>\n<div id=\"armyTip\"></div>\n<div id=\"labelLayer\"></div>\n<div class=\"topbar\">\n  <div class=\"brand\"><h1>真实全图 · 3D<small>66×43 = 2,838 格（约 medium 3 倍）· 山海城同一套生成器</small></h1><div class=\"rule\"></div></div>\n  <div class=\"chip\" id=\"chip\">读取中…</div>\n</div>\n<div class=\"note\"><b>同源地图 · 远 2D 战略图 / 近 3D 沙盘</b><p><b>临时瀑布竖片已删除</b>（等统一河床落差管线再重做）。<b>2D 远景</b>：底图由与 3D 相同的 <code>terrainY</code>/<code>terrainColorAt</code> 高度颜色场烘焙成山体阴影（不再是独立山脉图标/独有配色），上面叠政治国色、国界、海陆与大陆架、河流、城市标签和兵棋方块。<b>3D 近景</b>：地形、山体、密林、城内房屋、兵棋从同一状态派生；切到 2D 时 420ms 淡出、3D 俯角度缓动，坐标按 R.S 比例换算。</p></div>\n<div class=\"stats\"><h2>实时指标</h2>\n  <div class=\"row\"><span>全图地块</span><b id=\"stTiles\">–</b></div>\n  <div class=\"row\"><span>城 / 山 / 林</span><b id=\"stCounts\">–</b></div>\n  <div class=\"row\"><span>渲染三角面</span><b id=\"stTris\">–</b></div>\n  <div class=\"row\"><span>Draw calls</span><b id=\"stCalls\">–</b></div>\n  <div class=\"row\"><span>生成耗时</span><b id=\"stGen\">–</b></div>\n  <div class=\"row\"><span>FPS（本机）</span><b id=\"stFps\">–</b></div>\n</div>\n<div id=\"legend\"><h2>地图上的国家</h2></div>\n<div class=\"dock\">\n  <button class=\"btn\" data-view=\"raised\">3D 视角</button>\n  <button class=\"btn active\" data-view=\"top\">2D 全图</button>\n  <button class=\"btn\" data-view=\"city\">城市近景</button>\n  <span class=\"sep\"></span>\n  <button class=\"btn\" id=\"btnGrid\">显示六角格</button>\n  <span class=\"sep\"></span>\n  <span class=\"hint\">拖拽旋转 · 滚轮缩放 · 右键平移</span>\n</div>\n<div id=\"loading\">正在读取真实地图状态…</div>\n\n";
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

  var $ = function (id) { return root.querySelector('#' + id); };
  function fail(msg) { $('loading').style.display = 'flex'; $('loading').textContent = msg; console.error(msg); }
  if (!window.LC || !LC.Game || !LC.C || !LC.Map) { fail('核心脚本加载失败'); return; }

  var Q = new URLSearchParams('');
  var scenario = '';
  var st = LC.state;
  if (!st || !st.tiles || !st.cities || !st.cities.length) { fail('状态里没有地图'); return; }
  var seed = st.seed || 'live';
  var sizeKey = st.cols + 'x' + st.rows;
  var player = st.civs[st.playerCiv];
  var region = st.tiles.slice();
  var __pv = st.civs && st.civs[st.playerCiv];
  var __fog = !!(__pv && __pv.seen && __pv.visible);
  function __tileSeen(ti) { return !__fog || !!__pv.seen[ti]; }
  function __tileVisible(ti) { return !__fog || !!__pv.visible[ti]; }
  function __ownerVisible(owner, tileIdx) { return owner === st.playerCiv || __tileVisible(tileIdx); }
  var inRegion = {};
  for (var ri0 = 0; ri0 < region.length; ri0++) inRegion[ri0] = true;

  // ---------- helpers ----------
  function srgbToLin(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  var _hc = {};
  function hexLin(hex) {
    if (_hc[hex]) return _hc[hex];
    var n = parseInt(hex.slice(1), 16);
    var v = [srgbToLin((n >> 16) & 255), srgbToLin((n >> 8) & 255), srgbToLin(n & 255)];
    _hc[hex] = v; return v;
  }
  function tint(c, m) { return [c[0] * m, c[1] * m, c[2] * m]; }
  function mixC(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function linColor(hex) { var l = hexLin(hex); return new THREE.Color(l[0], l[1], l[2]); }
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  var rng = mulberry32(0x9e3779b9 ^ (st.subSeed || 12345));

  var S = 1.0, SQ3 = Math.sqrt(3), WATER_Y = -0.10, BOTTOM_Y = -0.35;
  function centerOf(t) { return { x: SQ3 * S * (t.q + 0.5 * (t.r & 1)), z: 1.5 * S * t.r }; }
  function cornerOf(cx, cz, k) { var a = Math.PI / 6 + k * Math.PI / 3; return [cx + Math.cos(a) * S, cz + Math.sin(a) * S]; }
  function isWater(t) { var ter = LC.C.TERRAIN[t.terrain]; return !!(ter && ter.water); }
  function tileH(t) {
    if (isWater(t)) return WATER_Y;
    var v = Math.max(0, Math.min(1, (t.elev - 0.345) / 0.25));
    var h = 0.15 + v * 0.55;
    if (t.terrain === 'hills') h += 0.30;
    else if (t.terrain === 'plateau') h += 0.42;
    else if (t.terrain === 'mountain') h += 0.16;
    return h;
  }

  // 水面流动纹理
  function makeWaterTexture() {
    var W = 256, H = 512, cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var g = cv.getContext('2d');
    var grd = g.createLinearGradient(0, 0, W, 0);
    grd.addColorStop(0, '#2e80a8'); grd.addColorStop(0.5, '#46a0c6'); grd.addColorStop(1, '#2e80a8');
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    for (var k = 0; k < 7; k++) {
      var baseY = (k + 0.5) * H / 7, amp = 8 + (k % 3) * 3, phase = k * 1.37;
      g.strokeStyle = 'rgba(196,228,242,' + (0.16 + (k % 3) * 0.05) + ')';
      g.lineWidth = 3 + (k % 2) * 2; g.beginPath();
      for (var x = 0; x <= W; x += 8) {
        var y = baseY + Math.sin(x / W * Math.PI * 4 + phase) * amp;
        if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
    var rnd = mulberry32(4242);
    for (var j = 0; j < 26; j++) {
      var px = rnd() * W, py = rnd() * H;
      g.strokeStyle = 'rgba(205,236,248,' + (0.10 + rnd() * 0.12) + ')';
      g.lineWidth = 2; g.beginPath(); g.moveTo(px, py);
      g.lineTo(px + 20 + rnd() * 30, py + (rnd() - 0.5) * 6); g.stroke();
    }
    var tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 4;
    return tex;
  }

  // ---------- three setup ----------
  var renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true }); }
  catch (e) { fail('WebGL 初始化失败'); return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(host.clientWidth, host.clientHeight);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  $('app').appendChild(renderer.domElement);

  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0d1a22);
  scene.fog = new THREE.Fog(0xa8b2a6, 72, 320);
  var camera = new THREE.PerspectiveCamera(34, host.clientWidth / host.clientHeight, 0.5, 400);
  var controls = new THREE.OrbitControls(camera, renderer.domElement);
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
  })();
  controls.enableDamping = false; controls.dampingFactor = 0.08;
  controls.minDistance = 8; controls.maxDistance = 160;
  controls.maxPolarAngle = 1.42;
  controls.screenSpacePanning = false;

  scene.add(new THREE.HemisphereLight(0xfff5e4, 0x4b4336, 0.46));
  var sun = new THREE.DirectionalLight(0xfff1d6, 1.12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0006;
  scene.add(sun);
  var fill = new THREE.DirectionalLight(0xe4ecf6, 0.28); fill.position.set(30, 20, 40); scene.add(fill);

  // ?scenario=kingdom：演示用五城之国（只在本演示页内存中补城市/领地/农田/道路/军团，不改游戏文件）
  if (scenario === 'kingdom') {
    var pciv = st.civs[st.playerCiv];
    var origCap = null;
    st.cities.forEach(function (c) { if (c.owner === pciv.id && c.capital) origCap = c; });
    if (!origCap) st.cities.forEach(function (c) { if (!origCap && c.owner === pciv.id) origCap = c; });
    var cityTiles0 = {}; st.cities.forEach(function (c) { cityTiles0[c.tile] = 1; });
    function sPass(t) { var ter = LC.C.TERRAIN[t.terrain]; return !!(t && ter && ter.pass && t.terrain !== 'mountain' && !isWater(t)); }
    function sDist(a, b) { var ca = centerOf(a), cb = centerOf(b); return Math.hypot(ca.x - cb.x, ca.z - cb.z); }
    if (origCap) {
      var capT = st.tiles[origCap.tile], capC = centerOf(capT);
      var extraNames = ['辽阳', '辽中', '辽北', '辽南'], placed = [];
      var angles = [0.55, 1.75, 2.95, 4.25], radii = [7.2, 8.6, 7.4, 9.2];
      for (var ci = 0; ci < 4; ci++) {
        var tgtx = capC.x + Math.cos(angles[ci]) * radii[ci], tgtz = capC.z + Math.sin(angles[ci]) * radii[ci];
        var best = null, bdBest = 1e9;
        st.tiles.forEach(function (t) {
          if (!sPass(t) || cityTiles0[t.i]) return;
          if (t.owner !== null && t.owner !== undefined && t.owner !== pciv.id) return;
          var p = centerOf(t), dd = Math.hypot(p.x - tgtx, p.z - tgtz);
          if (dd > 5.0) return;
          for (var j = 0; j < st.cities.length; j++) {
            var ct = st.tiles[st.cities[j].tile]; if (!ct) continue;
            if (sDist(t, ct) < 4.4) return;
          }
          if (dd < bdBest) { bdBest = dd; best = t; }
        });
        if (!best) continue;
        cityTiles0[best.i] = 1;
        var nc = { id: 900 + ci, name: extraNames[ci], owner: pciv.id, tile: best.i, capital: false, kind: 'city', pop: 3 + ci, hp: 100, maxHp: 100 };
        st.cities.push(nc); placed.push(nc);
      }
      // 领地：每城向外 2 格（不跨水、不占山、不抢他国）
      st.cities.filter(function (c) { return c.owner === pciv.id; }).forEach(function (city) {
        var ct = st.tiles[city.tile]; if (!ct) return;
        var q = [{ i: ct.i, d: 0 }], seen = {}; seen[ct.i] = 1;
        for (var qi = 0; qi < q.length; qi++) {
          var cur = q[qi], t = st.tiles[cur.i]; if (!t) continue;
          if (sPass(t)) {
            if (t.owner === null || t.owner === undefined || t.owner === pciv.id) {
              t.owner = pciv.id;
              if (city.id >= 900) t.cityId = city.id; else if (!t.cityId) t.cityId = city.id;
            }
          }
          if (cur.d >= 2) continue;
          LC.Map.neighbors(st, t.q, t.r).forEach(function (nb) {
            var nt = st.tiles[nb]; if (!nt || seen[nb] || !sPass(nt)) return;
            seen[nb] = 1; q.push({ i: nb, d: cur.d + 1 });
          });
        }
      });
      // 道路：都城 → 每座新城（沿可通行陆地 BFS）
      function sRoad(startIdx, goalIdx) {
        var prev = {}, seen = {}, qq = [startIdx], qi = 0; seen[startIdx] = 1;
        while (qi < qq.length) {
          var cur = qq[qi++]; if (cur === goalIdx) break;
          var t = st.tiles[cur]; if (!t) continue;
          LC.Map.neighbors(st, t.q, t.r).forEach(function (nb) {
            var nt = st.tiles[nb]; if (!nt || seen[nb] || !sPass(nt)) return;
            seen[nb] = 1; prev[nb] = cur; qq.push(nb);
          });
        }
        if (seen[goalIdx]) { var cc = goalIdx; while (cc !== startIdx && cc !== undefined) { st.tiles[cc].road = true; cc = prev[cc]; } st.tiles[startIdx].road = true; }
      }
      placed.forEach(function (c) { sRoad(origCap.tile, c.tile); });
    }
    // 改良：先农场，再少量牧/矿/林/堡，避开城市与已有模型
    var playerCities = st.cities.filter(function (c) { return c.owner === pciv.id; });
    playerCities.forEach(function (city, ci) {
      var ct = st.tiles[city.tile], cc = centerOf(ct), cands = [];
      st.tiles.forEach(function (t) {
        if (!sPass(t) || t.i === city.tile || t.owner !== pciv.id) return;
        if (t.improvement || t.feature || cityTiles0[t.i]) return;
        var p = centerOf(t), dd = Math.hypot(p.x - cc.x, p.z - cc.z);
        if (dd < 1.55 || dd > 3.0) return;
        cands.push({ t: t, d: dd, farm: (t.terrain === 'plains' || t.terrain === 'grassland') ? 0 : 1 });
      });
      cands.sort(function (a, b) { return (a.farm - b.farm) || (a.d - b.d) || (a.t.i - b.t.i); });
      var picked = 0;
      for (var k = 0; k < cands.length && picked < 4; k++) {
        var t = cands[k].t, id;
        if (picked < 2) id = 'farm';
        else if (t.terrain === 'hills') id = 'mine';
        else if (t.terrain === 'forest') id = 'lumber';
        else if (t.terrain === 'grassland') id = 'pasture';
        else id = 'farm';
        t.improvement = id; picked++;
      }
    });
    // 军团：每城一支，编制 10/6/4/2/3，错开城市与改良
    var armyCities = [];
    if (typeof origCap !== 'undefined' && origCap) armyCities.push(origCap);
    armyCities = armyCities.concat(playerCities.filter(function (c) { return c !== origCap; }));
    var countsByCity = [10, 6, 4, 2, 3], usedArmyTiles = {};
    armyCities.forEach(function (city, ci) {
      var ct = st.tiles[city.tile]; if (!ct) return;
      var cc = centerOf(ct), pick = null, bd = 1e9;
      st.tiles.forEach(function (t) {
        if (!sPass(t) || cityTiles0[t.i] || t.improvement || t.feature || usedArmyTiles[t.i] || t.owner !== pciv.id) return;
        var p = centerOf(t), dd = Math.hypot(p.x - cc.x, p.z - cc.z);
        if (dd < 1.2 || dd > 2.7) return;
        var score = dd + ((t.terrain === 'forest' || t.terrain === 'woodland') ? 2.5 : 0);
        if (score < bd) { bd = score; pick = t; }
      });
      if (!pick) return;
      usedArmyTiles[pick.i] = 1;
      var cnt = countsByCity[ci % countsByCity.length];
      st.armies.push({ id: -500 - ci, owner: pciv.id, tile: pick.i, mp: 1, divisions: new Array(cnt).fill({}) });
    });
  }

  // ---------- BlockMesh ----------
  function BlockMesh() { this.pos = []; this.nor = []; this.col = []; this.edges = []; }
  BlockMesh.prototype.tri = function (a, b, c, col) {
    var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    var vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    var l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l;
    this.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    this.nor.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    this.col.push(col[0], col[1], col[2], col[0], col[1], col[2], col[0], col[1], col[2]);
  };
  BlockMesh.prototype.quad = function (a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); };
  BlockMesh.prototype.edge = function (a, b) { this.edges.push(a[0], a[1], a[2], b[0], b[1], b[2]); };
  BlockMesh.prototype.build = function (opts) {
    opts = opts || {};
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    var m = opts.basic
      ? new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
      : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: opts.rough === undefined ? 0.9 : opts.rough, metalness: 0, flatShading: true, side: THREE.DoubleSide });
    var mesh = new THREE.Mesh(g, m);
    mesh.castShadow = !!opts.cast; mesh.receiveShadow = opts.receive !== false;
    return mesh;
  };
  BlockMesh.prototype.buildEdges = function (color, opacity) {
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.edges, 3));
    return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: linColor(color || '#2b1c12'), transparent: true, opacity: opacity === undefined ? 0.32 : opacity }));
  };

  // 点顶六角（尖角朝屏幕上下）：angles 30°+60k
  var PEAK_ROT = Math.PI / 6;
  function ring(cx, cz, y, r, n, rot, jitter, rngl) {
    var pts = [];
    for (var i = 0; i < n; i++) {
      var a = rot + i / n * Math.PI * 2;
      var rr = r * (1 + ((rngl ? rngl() : rng()) - 0.5) * jitter);
      pts.push([cx + Math.cos(a) * rr, y, cz + Math.sin(a) * rr]);
    }
    return pts;
  }
  function ringCenter(rp) { var x = 0, y = 0, z = 0; for (var i = 0; i < rp.length; i++) { x += rp[i][0]; y += rp[i][1]; z += rp[i][2]; } return [x / rp.length, y / rp.length, z / rp.length]; }

  var STONE = ['#9c917e', '#b3a893', '#cbc2b0'].map(hexLin);
  var SNOW = ['#f7f3e9', '#f1ede3', '#e9e5da'].map(hexLin);

  function addPeak(bm, cx, cz, y0, sc, H, snowLine) {
    var n = 6, tiers = [
      { y0: 0, y1: 0.26, r0: 1.02, r1: 0.88 },
      { y0: 0.26, y1: 0.54, r0: 0.74, r1: 0.60 },
      { y0: 0.54, y1: 0.79, r0: 0.52, r1: 0.37 }
    ];
    var rot = PEAK_ROT + rng() * 0.15;
    for (var t = 0; t < 3; t++) {
      var ti = tiers[t];
      var bot = ring(cx, cz, y0 + ti.y0 * H, ti.r0 * sc, n, rot, 0.09);
      var ox = (rng() - 0.5) * 0.05 * sc, oz = (rng() - 0.5) * 0.05 * sc;
      var top = ring(cx + ox, cz + oz, y0 + ti.y1 * H, ti.r1 * sc, n, rot + 0.3, 0.09);
      var col = tint(t >= snowLine ? SNOW[t] : STONE[t], 0.96 + rng() * 0.08);
      for (var i = 0; i < n; i++) { var j = (i + 1) % n; bm.quad(bot[i], bot[j], top[j], top[i], col); bm.edge(bot[i], bot[j]); bm.edge(top[i], top[j]); }
      var ctr = ringCenter(top);
      for (i = 0; i < n; i++) bm.tri(top[i], top[(i + 1) % n], ctr, tint(col, 0.98));
      rot += 0.4 + rng() * 0.2;
    }
    var tipY = y0 + 0.79 * H;
    var r0 = ring(cx, cz, tipY, 0.30 * sc, n, rot, 0.07);
    var apex = [cx + (rng() - 0.5) * 0.10 * sc, y0 + H, cz + (rng() - 0.5) * 0.10 * sc];
    var tc = tint(snowLine <= 3 ? SNOW[0] : STONE[2], 0.97 + rng() * 0.05);
    for (var k = 0; k < n; k++) { var kk = (k + 1) % n; bm.tri(r0[k], r0[kk], apex, tc); bm.edge(r0[k], apex); }
  }
  function addMound(bm, cx, cz, y, sc, col) {
    var n = 6, rot = PEAK_ROT;
    var rA = ring(cx, cz, y - 0.02, 0.62 * sc, n, rot, 0.08);
    var rB = ring(cx, cz, y + 0.26 * sc, 0.40 * sc, n, rot + 0.2, 0.08);
    var rC = ring(cx, cz, y + 0.44 * sc, 0.18 * sc, n, rot + 0.4, 0.08);
    var c1 = tint(col, 0.95 + rng() * 0.08), c2 = tint(col, 1.02 + rng() * 0.06);
    for (var i = 0; i < n; i++) { var j = (i + 1) % n; bm.quad(rA[i], rA[j], rB[j], rB[i], c1); bm.quad(rB[i], rB[j], rC[j], rC[i], c2); }
    var ctr = ringCenter(rC);
    for (i = 0; i < n; i++) bm.tri(rC[i], rC[(i + 1) % n], ctr, tint(c2, 1.04));
  }
  function addTree(bm, cx, cz, y, sc) {
    var n = 8, rot = PEAK_ROT;
    var trunk = tint(hexLin('#6b4b2e'), 0.95 + rng() * 0.1);
    var t0 = ring(cx, cz, y - 0.04, 0.07 * sc, n, rot, 0.04);
    var t1 = ring(cx, cz, y + 0.34 * sc, 0.045 * sc, n, rot, 0.04);
    for (var i = 0; i < n; i++) bm.quad(t0[i], t0[(i + 1) % n], t1[(i + 1) % n], t1[i], trunk);
    var tiers = [
      { y: 0.22, r: 0.52, h: 0.36, c: '#4c7147' },
      { y: 0.46, r: 0.43, h: 0.34, c: '#587e4e' },
      { y: 0.70, r: 0.33, h: 0.30, c: '#638a55' },
      { y: 0.93, r: 0.21, h: 0.30, c: '#6e965d' }
    ];
    for (var t = 0; t < tiers.length; t++) {
      var tr = tiers[t], col = tint(hexLin(tr.c), 0.92 + rng() * 0.14);
      var ry = y + tr.y * sc;
      var rb = ring(cx, cz, ry, tr.r * sc, n, rot + t * 0.24, 0.07);
      var apex = [cx + (rng() - 0.5) * 0.05 * sc, ry + tr.h * sc, cz + (rng() - 0.5) * 0.05 * sc];
      for (i = 0; i < n; i++) bm.tri(rb[i], rb[(i + 1) % n], apex, col);
    }
  }
  // 草原/平原/丘陵的地表细节：草丛、野花、碎石、灌木
  function addGrassTuft(bm, cx, cz, y, sc) {
    var cols = ['#6f9152', '#7fa35e', '#8fae66', '#5c7f47', '#9db36b'];
    var blades = 3 + ((rng() * 3) | 0);
    for (var i = 0; i < blades; i++) {
      var a = rng() * Math.PI * 2, len = (0.16 + rng() * 0.14) * sc, w = 0.045 * sc;
      var ox = cx + Math.cos(a + 1.57) * (rng() - 0.5) * 0.16 * sc, oz = cz + Math.sin(a + 1.57) * (rng() - 0.5) * 0.16 * sc;
      var dx = Math.cos(a) * w, dz = Math.sin(a) * w;
      var tx = ox + Math.cos(a + 0.35) * len * 0.45, tz = oz + Math.sin(a + 0.35) * len * 0.45;
      var col = tint(hexLin(cols[(rng() * cols.length) | 0]), 0.86 + rng() * 0.24);
      bm.tri([ox - dx, y, oz - dz], [ox + dx, y, oz + dz], [tx, y + len, tz], col);
      bm.tri([ox + dx, y, oz - dz * 0.4], [ox - dx, y, oz + dz * 0.4], [tx, y + len * 0.9, tz], tint(col, 0.9));
    }
  }
  function addFlower(bm, cx, cz, y, sc) {
    var cols = ['#f2e27a', '#f6f1e0', '#d9c0e8', '#e8a0a0', '#9fc3ea', '#f0c060'];
    var col = tint(hexLin(cols[(rng() * cols.length) | 0]), 0.92 + rng() * 0.16);
    var h = (0.09 + rng() * 0.06) * sc, w = 0.013 * sc;
    bm.quad([cx - w, y, cz], [cx + w, y, cz], [cx + w * 0.6, y + h, cz], [cx - w * 0.6, y + h, cz], hexLin('#59784a'));
    var s = (0.035 + rng() * 0.012) * sc;
    for (var i = 0; i < 2; i++) {
      var ax = Math.cos(i * 1.5708) * s, az = Math.sin(i * 1.5708) * s;
      bm.quad([cx - ax, y + h, cz - az], [cx + ax, y + h, cz + az], [cx + ax, y + h + s * 1.5, cz + az], [cx - ax, y + h + s * 1.5, cz - az], col);
    }
  }
  function addStone(bm, cx, cz, y, sc, col) {
    var n = 6, rot = rng() * Math.PI;
    var r0 = ring(cx, cz, y - 0.015, 0.12 * sc, n, rot, 0.25), r1 = ring(cx, cz, y + 0.07 * sc, 0.075 * sc, n, rot + 0.2, 0.2);
    var c0 = tint(col, 0.9 + rng() * 0.14), c1 = tint(col, 0.98 + rng() * 0.12);
    for (var i = 0; i < n; i++) { var j = (i + 1) % n; bm.quad(r0[i], r0[j], r1[j], r1[i], c0); }
    var ctr = ringCenter(r1);
    for (i = 0; i < n; i++) bm.tri(r1[i], r1[(i + 1) % n], ctr, c1);
  }
  function addBush(bm, cx, cz, y, sc, col) {
    var n = 6, rot = rng() * Math.PI;
    var r0 = ring(cx, cz, y - 0.015, 0.16 * sc, n, rot, 0.18), r1 = ring(cx, cz, y + 0.11 * sc, 0.105 * sc, n, rot + 0.2, 0.16);
    var c0 = tint(col, 0.86 + rng() * 0.18), c1 = tint(col, 1.0 + rng() * 0.14);
    for (var i = 0; i < n; i++) { var j = (i + 1) % n; bm.quad(r0[i], r0[j], r1[j], r1[i], c0); }
    var ctr = ringCenter(r1);
    for (i = 0; i < n; i++) bm.tri(r1[i], r1[(i + 1) % n], ctr, c1);
  }
  // ---- 其余地形细节（荒漠/冻土/沼泽/高原/山地/关隘）----
  function decoGroundY(x, z) { return Math.max(SEA_Y + 0.015, terrainY(x, z)); }
  function addFlatPatch(bm, cx, cz, r, n, col, jitter) {
    var pts = [], rot = rng() * Math.PI;
    for (var i = 0; i < n; i++) {
      var a = rot + i / n * Math.PI * 2, rr = r * (1 + (rng() - 0.5) * (jitter || 0.3));
      var x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr;
      pts.push([x, decoGroundY(x, z) + 0.018, z]);
    }
    var ctr = [cx, decoGroundY(cx, cz) + 0.02, cz];
    for (i = 0; i < n; i++) bm.tri(ctr, pts[i], pts[(i + 1) % n], col);
  }
  function addRipple(bm, cx, cz, len, ang, wid, col) {
    var ca = Math.cos(ang), sa = Math.sin(ang), nx = -sa, nz = ca, prevL = null, prevR = null;
    for (var i = 0; i <= 4; i++) {
      var t = i / 4 - 0.5, off = Math.sin(t * 3.1) * len * 0.12;
      var mx = cx + ca * t * len + nx * off, mz = cz + sa * t * len + nz * off;
      var w2 = wid * (0.35 + 0.65 * Math.sin((i / 4) * Math.PI));
      var lx = mx + nx * w2, lz = mz + nz * w2, rx = mx - nx * w2, rz = mz - nz * w2;
      var Lp = [lx, decoGroundY(lx, lz) + 0.02, lz], Rp = [rx, decoGroundY(rx, rz) + 0.02, rz];
      if (prevL) bm.quad(prevL, Lp, Rp, prevR, col);
      prevL = Lp; prevR = Rp;
    }
  }
  function addDryTuft(bm, cx, cz, y, sc, cols) {
    var blades = 3 + ((rng() * 3) | 0);
    for (var i = 0; i < blades; i++) {
      var a = rng() * Math.PI * 2, len = (0.13 + rng() * 0.12) * sc, w = 0.035 * sc;
      var ox = cx + Math.cos(a + 1.57) * (rng() - 0.5) * 0.14 * sc, oz = cz + Math.sin(a + 1.57) * (rng() - 0.5) * 0.14 * sc;
      var dx = Math.cos(a) * w, dz = Math.sin(a) * w;
      var tx = ox + Math.cos(a + 0.35) * len * 0.45, tz = oz + Math.sin(a + 0.35) * len * 0.45;
      var col = tint(hexLin(cols[(rng() * cols.length) | 0]), 0.9 + rng() * 0.18);
      bm.tri([ox - dx, y, oz - dz], [ox + dx, y, oz + dz], [tx, y + len, tz], col);
      bm.tri([ox + dx, y, oz - dz * 0.4], [ox - dx, y, oz + dz * 0.4], [tx, y + len * 0.9, tz], tint(col, 0.9));
    }
  }
  function addReeds(bm, cx, cz, sc, n) {
    for (var i = 0; i < n; i++) {
      var a = rng() * Math.PI * 2, r = rng() * 0.11 * sc;
      var x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      var h = (0.15 + rng() * 0.14) * sc, w = 0.014 * sc;
      var col = rng() < 0.35 ? hexLin('#7a6a3a') : hexLin('#5c7f45');
      var gy = decoGroundY(x, z), an = rng() * Math.PI;
      var ax = Math.cos(an) * w, az = Math.sin(an) * w;
      bm.quad([x - ax, gy, z - az], [x + ax, gy, z + az], [x + ax * 0.4, gy + h, z + az * 0.4], [x - ax * 0.4, gy + h, z - az * 0.4], col);
    }
  }
  function addPebble(bm, x, z, sc, col) {
    var y = decoGroundY(x, z);
    addStone(bm, x, z, y + 0.006, 0.35 + sc * 0.5, col);
  }
  // 城市发展等级：0 村镇 / 1 小城 / 2 中城 / 3 大城（都城）
  function cityTier(city) {
    // 只给“城”用：1 小城 / 2 中城 / 3 大城（都城身份略占优）；镇走独立的 addTown
    var p = city.pop || 1;
    var s = p + (city.capital ? 1 : 0);
    return s <= 3 ? 1 : (s <= 6 ? 2 : 3);
  }
  // ---------- 城市建模小工具（统一画法：米色墙 + 赤陶坡顶 + 石墙） ----------
  function cityPts(cx, cz, R) {
    var p = [];
    for (var i = 0; i < 6; i++) { var a = i * Math.PI / 3; p.push([cx + Math.cos(a) * R, cz + Math.sin(a) * R]); }
    return p;
  }
  function boxAt(bm, cx, cz, y0, y1, sx, sz, ang, col, topCol) {
    var c = Math.cos(ang), s = Math.sin(ang), hx = sx / 2, hz = sz / 2;
    function P(lx, lz) { return [cx + lx * c - lz * s, cz + lx * s + lz * c]; }
    var p1 = P(-hx, -hz), p2 = P(hx, -hz), p3 = P(hx, hz), p4 = P(-hx, hz);
    var A = [p1[0], y0, p1[1]], B = [p2[0], y0, p2[1]], C = [p3[0], y0, p3[1]], D = [p4[0], y0, p4[1]];
    var A1 = [p1[0], y1, p1[1]], B1 = [p2[0], y1, p2[1]], C1 = [p3[0], y1, p3[1]], D1 = [p4[0], y1, p4[1]];
    bm.quad(A, B, B1, A1, col); bm.quad(B, C, C1, B1, tint(col, 0.94));
    bm.quad(C, D, D1, C1, col); bm.quad(D, A, A1, D1, tint(col, 0.9));
    bm.quad(A1, B1, C1, D1, topCol || tint(col, 1.03));
  }
  function towerSpire(bm, cx, cz, y, r, h, roofC) {
    var sr = []; for (var i = 0; i < 4; i++) { var a = Math.PI / 4 + i * Math.PI / 2; sr.push([cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]); }
    var ap = [cx, y + h, cz];
    for (i = 0; i < 4; i++) { var j = (i + 1) % 4; bm.tri(sr[i], sr[j], ap, tint(roofC, 0.95 + rng() * 0.08)); }
  }
  // 双坡顶民居：米色墙 + 赤陶坡顶 + 墙基 + 山墙 + 屋脊 + 烟囱 + 门 + 两扇窗；two 为两层（上层收进）
  function gableHouse(bm, cx, cz, y, w, d, h, rot, wallC, roofC, two) {
    var c = Math.cos(rot), s = Math.sin(rot);
    function P(lx, lz) { return [cx + lx * c - lz * s, cz + lx * s + lz * c]; }
    var hw = w / 2, hd = d / 2, stoneD = hexLin('#b4ab97'), dark = hexLin('#3a2a1c');
    boxAt(bm, cx, cz, y - 0.002, y + 0.012, w + 0.024, d + 0.024, rot, stoneD, tint(stoneD, 1.05));
    boxAt(bm, cx, cz, y + 0.012, y + h, w, d, rot, wallC, tint(wallC, 1.02));
    var hw2 = hw, hd2 = hd;
    if (two) {
      hw2 = hw * 0.74; hd2 = hd * 0.74;
      boxAt(bm, cx, cz, y + h, y + h * 1.55, hw2 * 2, hd2 * 2, rot, tint(wallC, 0.97), tint(wallC, 1.02));
    }
    var ye = y + h * (two ? 1.55 : 1.0), rh = Math.max(0.04, hd2 * 0.72), yr = ye + rh;
    var e1 = P(-hw2 - 0.014, -hd2 - 0.022), e2 = P(hw2 + 0.014, -hd2 - 0.022), e3 = P(hw2 + 0.014, hd2 + 0.022), e4 = P(-hw2 - 0.014, hd2 + 0.022);
    var rl = P(-hw2 - 0.014, 0), rr = P(hw2 + 0.014, 0);
    var A = [e1[0], ye, e1[1]], B = [e2[0], ye, e2[1]], C = [e3[0], ye, e3[1]], D = [e4[0], ye, e4[1]];
    var RL = [rl[0], yr, rl[1]], RR = [rr[0], yr, rr[1]];
    bm.quad(A, B, RR, RL, roofC);
    bm.quad(D, C, RR, RL, tint(roofC, 0.88));
    // 山墙
    var g1 = P(-hw2, -hd2), g2 = P(-hw2, hd2), g3 = P(hw2, -hd2), g4 = P(hw2, hd2);
    bm.tri([g1[0], ye, g1[1]], [g2[0], ye, g2[1]], RL, tint(wallC, 0.95));
    bm.tri([g3[0], ye, g3[1]], [g4[0], ye, g4[1]], RR, tint(wallC, 0.95));
    // 烟囱
    if (rng() < 0.55) {
      var chp = P(hw2 * 0.35, hd2 * 0.35);
      boxAt(bm, chp[0], chp[1], ye, yr + 0.035, 0.02, 0.02, rot, hexLin('#9c9080'), hexLin('#b1a48f'));
    }
    // 门 + 窗
    var dw = Math.min(0.05, hw * 0.42), dh = Math.min(h * 0.78, 0.10);
    var d1 = P(-dw, hd + 0.004), d2 = P(dw, hd + 0.004);
    bm.quad([d1[0], y + 0.012, d1[1]], [d2[0], y + 0.012, d2[1]], [d2[0], y + dh, d2[1]], [d1[0], y + dh, d1[1]], dark);
    var wy = y + (two ? h * 1.28 : h * 0.55), ww = Math.min(0.024, hw2 * 0.26), wh = Math.min(0.045, h * 0.3);
    for (var side = -1; side <= 1; side += 2) {
      var w1 = P(side * hw2 * 0.52 - ww, hd2 + 0.004), w2 = P(side * hw2 * 0.52 + ww, hd2 + 0.004);
      bm.quad([w1[0], wy, w1[1]], [w2[0], wy, w2[1]], [w2[0], wy + wh, w2[1]], [w1[0], wy + wh, w1[1]], dark);
    }
  }
  // 圆塔：body + 锥顶(cone) 或 平顶环垛口(bat)
  function roundTower(bm, cx, cz, y0, r, h, bodyC, bodyD, kind, roofC) {
    var n = 8, rot = Math.PI / 8;
    var r0 = ring(cx, cz, y0, r, n, rot, 0.0), r1 = ring(cx, cz, y0 + h, r * 0.94, n, rot, 0.0);
    for (var i = 0; i < n; i++) { var j = (i + 1) % n; bm.quad(r0[i], r0[j], r1[j], r1[i], i % 2 ? bodyC : tint(bodyD, 1.02)); }
    if (kind === 'cone') {
      var rr = ring(cx, cz, y0 + h, r * 1.24, n, rot + 0.2, 0.0), ap = [cx, y0 + h + r * 2.1, cz];
      for (i = 0; i < n; i++) { j = (i + 1) % n; bm.tri(rr[i], rr[j], ap, tint(roofC, 0.94 + rng() * 0.08)); }
    } else {
      var ctr = [cx, y0 + h, cz];
      for (i = 0; i < n; i++) { j = (i + 1) % n; bm.tri(ctr, r1[i], r1[j], tint(bodyC, 1.03)); }
      var mh = r * 0.55, mw = r * 0.5;
      for (i = 0; i < n; i++) {
        if (i % 2) continue;
        var a2 = rot + (i + 0.5) * Math.PI * 2 / n;
        var mx = cx + Math.cos(a2) * r * 0.85, mz = cz + Math.sin(a2) * r * 0.85;
        boxAt(bm, mx, mz, y0 + h, y0 + h + mh, mw, mw * 0.9, a2 + Math.PI / 2, bodyC, tint(bodyC, 1.05));
      }
    }
  }
  // 直城墙段 + 顶面垛口（放在弦线上，不悬空）
  function wallSeg(bm, p0, p1, y0, y1, thick, wallC, wallD, merlonH) {
    var dx = p1[0] - p0[0], dz = p1[1] - p0[1], L = Math.hypot(dx, dz) || 1;
    var ang = Math.atan2(dz, dx), nx = -dz / L * thick / 2, nz = dx / L * thick / 2;
    var A0 = [p0[0] + nx, y0, p0[1] + nz], B0 = [p1[0] + nx, y0, p1[1] + nz], C0 = [p1[0] - nx, y0, p1[1] - nz], D0 = [p0[0] - nx, y0, p0[1] - nz];
    var A1 = [A0[0], y1, A0[2]], B1 = [B0[0], y1, B0[2]], C1 = [C0[0], y1, C0[2]], D1 = [D0[0], y1, D0[2]];
    bm.quad(A0, B0, B1, A1, wallC);
    bm.quad(C0, C1, B1, B0, wallD);
    bm.quad(A1, B1, C1, D1, tint(wallC, 1.04));
    bm.quad(D0, D1, C1, C0, tint(wallD, 0.92));
    if (merlonH > 0) {
      var n = Math.max(2, Math.floor(L / (thick * 2.7)));
      for (var k = 0; k < n; k++) {
        var t = (k + 0.5) / n, mx = p0[0] + dx * t, mz = p0[1] + dz * t;
        boxAt(bm, mx, mz, y1, y1 + merlonH, thick * 1.2, thick * 1.0, ang, wallC, tint(wallC, 1.05));
      }
    }
  }
  function addFlag(bm, x, z, yBase, poleH, w, col) {
    var dark = hexLin('#3a2a1c');
    boxAt(bm, x, z, yBase, yBase + poleH, 0.02, 0.02, 0, dark, dark);
    var yT = yBase + poleH;
    bm.tri([x, yT, z], [x + w, yT - w * 0.35, z], [x, yT - w * 0.7, z], tint(col, 1.0));
  }
  // 中心城市地标：0 小祠堂 / 1 议事厅+钟楼 / 2 大教堂（中殿+后殿+前塔） / 3 大殿（十字厅+穹顶+前塔+宫殿翼）
  function addLandmark(bm, cx, cz, y, tier, civCol, sc) {
    var wall = hexLin('#e6d8bd'), roofT = hexLin('#c2573a'), roofD = hexLin('#b34a30'), dark = hexLin('#3a2a1c');
    if (tier === 0) {
      gableHouse(bm, cx, cz + 0.02 * sc, y, 0.22 * sc, 0.17 * sc, 0.14 * sc, 0, wall, roofT, false);
    } else if (tier === 1) {
      gableHouse(bm, cx, cz - 0.02 * sc, y, 0.27 * sc, 0.18 * sc, 0.18 * sc, 0, wall, roofT, false);
      boxAt(bm, cx, cz - 0.14 * sc, y, y + 0.36 * sc, 0.085 * sc, 0.085 * sc, 0, tint(wall, 0.97), tint(wall, 1.02));
      towerSpire(bm, cx, cz - 0.14 * sc, y + 0.36 * sc, 0.075 * sc, 0.15 * sc, roofT);
      addFlag(bm, cx, cz - 0.14 * sc, y + 0.50 * sc, 0.14 * sc, 0.09 * sc, civCol);
    } else if (tier === 2) {
      gableHouse(bm, cx, cz - 0.03 * sc, y, 0.28 * sc, 0.16 * sc, 0.22 * sc, 0, wall, roofT, false);
      roundTower(bm, cx, cz - 0.16 * sc, y, 0.085 * sc, 0.20 * sc, tint(wall, 0.97), wall, 'cone', roofD);
      boxAt(bm, cx, cz + 0.09 * sc, y, y + 0.42 * sc, 0.105 * sc, 0.105 * sc, 0, wall, tint(wall, 1.02));
      towerSpire(bm, cx, cz + 0.09 * sc, y + 0.42 * sc, 0.088 * sc, 0.19 * sc, roofT);
      bm.quad([cx - 0.03 * sc, y, cz + 0.144 * sc], [cx + 0.03 * sc, y, cz + 0.144 * sc], [cx + 0.03 * sc, y + 0.09 * sc, cz + 0.144 * sc], [cx - 0.03 * sc, y + 0.09 * sc, cz + 0.144 * sc], dark);
      addFlag(bm, cx, cz + 0.09 * sc, y + 0.60 * sc, 0.15 * sc, 0.10 * sc, civCol);
    } else {
      // 中殿
      gableHouse(bm, cx, cz - 0.03 * sc, y, 0.30 * sc, 0.17 * sc, 0.24 * sc, 0, wall, roofT, false);
      // 十字厅
      gableHouse(bm, cx, cz - 0.06 * sc, y, 0.20 * sc, 0.20 * sc, 0.23 * sc, Math.PI / 2, tint(wall, 0.98), roofD, false);
      // 穹顶（鼓座 + 八边穹面）
      var dz0 = cz - 0.06 * sc, dr = 0.105 * sc, dy0 = y + 0.27 * sc, dy1 = y + 0.37 * sc;
      var drum0 = ring(cx, dz0, dy0, dr, 8, Math.PI / 8, 0.0), drum1 = ring(cx, dz0, dy1, dr * 0.97, 8, Math.PI / 8, 0.0);
      for (var i = 0; i < 8; i++) { var j = (i + 1) % 8; bm.quad(drum0[i], drum0[j], drum1[j], drum1[i], tint(wall, 1.0)); }
      var dome = ring(cx, dz0, dy1, dr * 1.02, 8, Math.PI / 8 + 0.15, 0.0), apex = [cx, dy1 + 0.13 * sc, dz0];
      for (i = 0; i < 8; i++) { j = (i + 1) % 8; bm.tri(dome[i], dome[j], apex, tint(roofT, 0.96 + rng() * 0.06)); }
      towerSpire(bm, cx, dz0, dy1 + 0.13 * sc, 0.03 * sc, 0.08 * sc, hexLin('#d8b35f'));
      // 前塔
      boxAt(bm, cx, cz + 0.10 * sc, y, y + 0.48 * sc, 0.11 * sc, 0.11 * sc, 0, wall, tint(wall, 1.02));
      towerSpire(bm, cx, cz + 0.10 * sc, y + 0.48 * sc, 0.09 * sc, 0.20 * sc, roofT);
      bm.quad([cx - 0.03 * sc, y, cz + 0.158 * sc], [cx + 0.03 * sc, y, cz + 0.158 * sc], [cx + 0.03 * sc, y + 0.10 * sc, cz + 0.158 * sc], [cx - 0.03 * sc, y + 0.10 * sc, cz + 0.158 * sc], dark);
      addFlag(bm, cx, cz + 0.10 * sc, y + 0.68 * sc, 0.16 * sc, 0.11 * sc, civCol);
      // 宫殿侧翼（左侧偏后，国色屋顶）
      gableHouse(bm, cx - 0.23 * sc, cz - 0.10 * sc, y, 0.20 * sc, 0.13 * sc, 0.15 * sc, 0.4, tint(wall, 0.98), civCol, true);
    }
  }
  // 整格城市
  function addCity(bm, cx, cz, baseY, civCol, sc, isCap, tier, hasWalls) {
    tier = tier || 0;
    if (hasWalls === undefined) hasWalls = true;
    var wall = hexLin('#e6d8bd'), wallD = hexLin('#cdbb9c'), stone = hexLin('#d2cab7'), stoneD = hexLin('#b4ab97');
    var roofT = hexLin('#c2573a'), dark = hexLin('#3a2a1c'), wood = hexLin('#6f5638');
    var y0 = baseY, R = 0.80 * sc, yFloor = y0 + 0.06 * sc;
    var wallH = (tier === 0 ? 0.10 : (tier === 1 ? 0.15 : (tier === 2 ? 0.17 : 0.20))) * sc;
    var merH = (tier === 0 ? 0 : (tier === 1 ? 0.04 : 0.05)) * sc;
    if (!hasWalls) { wallH *= 0.55; merH = 0; }   // 没造城墙：矮墙、无垛口
    var yTop = yFloor + wallH;
    // 六边形石台
    var Rp = R * 1.10;
    var top = cityPts(cx, cz, Rp), bot = cityPts(cx, cz, Rp * 0.985);
    for (var i = 0; i < 6; i++) {
      var j = (i + 1) % 6;
      bm.quad([bot[i][0], y0, bot[i][1]], [bot[j][0], y0, bot[j][1]], [top[j][0], yFloor, top[j][1]], [top[i][0], yFloor, top[i][1]], stoneD);
      bm.tri([cx, yFloor, cz], [top[i][0], yFloor, top[i][1]], [top[j][0], yFloor, top[j][1]], tint(stone, 0.97));
    }
    // 城墙（六条直边；南边留城门）
    var cor = cityPts(cx, cz, R);
    var gw = 0.24 * sc, gateZ = cz + R * 0.8660254;
    for (i = 0; i < 6; i++) {
      var a = cor[i], b = cor[(i + 1) % 6];
      if (i === 1) {
        wallSeg(bm, a, [cx + gw / 2, gateZ], yFloor, yTop, 0.05 * sc, wall, wallD, merH);
        wallSeg(bm, [cx - gw / 2, gateZ], b, yFloor, yTop, 0.05 * sc, wall, wallD, merH);
      } else {
        wallSeg(bm, a, b, yFloor, yTop, 0.05 * sc, wall, wallD, merH);
      }
    }
    // 城门（没造城墙的城只有简单门柱横梁）
    if (tier === 0 || !hasWalls) {
      for (var sgn = -1; sgn <= 1; sgn += 2) boxAt(bm, cx + sgn * (gw / 2 + 0.02 * sc), gateZ, yFloor, yTop + 0.06 * sc, 0.05 * sc, 0.05 * sc, 0, wood, tint(wood, 1.1));
      boxAt(bm, cx, gateZ, yTop, yTop + 0.05 * sc, gw + 0.14 * sc, 0.045 * sc, 0, wood, tint(wood, 1.1));
    } else {
      var gt = yTop + 0.10 * sc;
      boxAt(bm, cx, gateZ, yFloor, gt, gw + 0.10 * sc, 0.075 * sc, 0, wallD, tint(wall, 1.03));
      bm.quad([cx - gw * 0.33, yFloor + 0.005, gateZ + 0.045 * sc], [cx + gw * 0.33, yFloor + 0.005, gateZ + 0.045 * sc], [cx + gw * 0.33, yFloor + wallH * 0.82, gateZ + 0.045 * sc], [cx - gw * 0.33, yFloor + wallH * 0.82, gateZ + 0.045 * sc], dark);
      for (var mk = 0; mk < 3; mk++) {
        var mx = cx + (mk - 1) * gw * 0.45;
        boxAt(bm, mx, gateZ, gt, gt + 0.045 * sc, 0.055 * sc, 0.06 * sc, 0, wall, tint(wall, 1.04));
      }
      for (sgn = -1; sgn <= 1; sgn += 2) {
        var tx = cx + sgn * (gw / 2 + 0.075 * sc);
        roundTower(bm, tx, gateZ, yFloor, 0.065 * sc, wallH + 0.16 * sc, tint(wall, 0.99), wall, tier >= 2 ? 'bat' : 'cone', roofT);
      }
      if (tier >= 2) addFlag(bm, cx, gateZ - 0.01 * sc, gt + 0.03 * sc, 0.26 * sc, 0.13 * sc, civCol);
    }
    // 角楼（有城墙才立）
    var tc = !hasWalls ? [] : (tier === 2 ? [0, 3, 4, 5] : (tier >= 3 ? [0, 1, 2, 3, 4, 5] : []));
    for (var t = 0; t < tc.length; t++) {
      var cp = cor[tc[t]];
      var tx2 = cx + (cp[0] - cx) * 0.93, tz2 = cz + (cp[1] - cz) * 0.93;
      roundTower(bm, tx2, tz2, yFloor, 0.072 * sc, wallH + (tier >= 3 ? 0.15 : 0.10) * sc, tint(wall, 0.98), wallD, 'bat', roofT);
    }
    addLandmark(bm, cx, cz, yFloor, tier, civCol, sc);
  }
  // ---- 城内建筑（仅“城”，按 city.buildings 摆放；每类一个小模型）----
  function cityBuildSlots(sc) {
    // 内环 6 个大位 + 外环 5 个小位（坐标相对城市中心；避开南门与都城宫殿区）
    var inn = [[150, 0.42], [196, 0.42], [250, 0.42], [300, 0.42], [335, 0.42], [35, 0.42]];
    var out = [[30, 0.68], [150, 0.68], [210, 0.68], [270, 0.68], [330, 0.68]];
    var arr = [], i, a;
    for (i = 0; i < inn.length; i++) { a = inn[i][0] * Math.PI / 180; arr.push({ x: Math.cos(a) * inn[i][1] * sc, z: Math.sin(a) * inn[i][1] * sc, big: true }); }
    for (i = 0; i < out.length; i++) { a = out[i][0] * Math.PI / 180; arr.push({ x: Math.cos(a) * out[i][1] * sc, z: Math.sin(a) * out[i][1] * sc, big: false }); }
    return arr;
  }
  function cityBuildingLayout(city, sc) {
    var ids = (city.buildings || []), slots = cityBuildSlots(sc), inner = [], outer = [], i;
    for (i = 0; i < slots.length; i++) (slots[i].big ? inner : outer).push(slots[i]);
    var layout = [], has = function (id) { return ids.indexOf(id) >= 0; };
    ['library', 'university', 'temple', 'courthouse', 'bank', 'guildhall'].forEach(function (id) { if (has(id)) { var sl = inner.shift() || outer.shift(); if (sl) layout.push({ id: id, slot: sl }); } });
    ['granary', 'workshop', 'market', 'barracks'].forEach(function (id) { if (has(id)) { var sl = outer.shift() || inner.shift(); if (sl) layout.push({ id: id, slot: sl }); } });
    return layout;
  }
  function cityPortAngle(st, t, c) {
    var nbs = LC.Map.neighbors(st, t.q, t.r), i, nb, c2;
    for (i = 0; i < nbs.length; i++) {
      nb = st.tiles[nbs[i]];
      if (nb && isWater(nb)) { c2 = centerOf(nb); return Math.atan2(c2.z - c.z, c2.x - c.x); }
    }
    return null;
  }
  function addAqueduct(bm, cx, cz, sc, ang) {
    var stone = hexLin('#d2cab7'), stoneD = hexLin('#b4ab97'), waterC = hexLin('#8fb9cc');
    var dx = Math.cos(ang), dz = Math.sin(ang), R1 = 0.86 * S, R2 = 1.10 * S, n = 3, i;
    for (i = 0; i < n; i++) {
      var r = R1 + (R2 - R1) * i / (n - 1), px = cx + dx * r, pz = cz + dz * r;
      var gy = Math.max(SEA_Y + 0.015, terrainY(px, pz));
      boxAt(bm, px, pz, gy, gy + 0.17 * sc, 0.05 * sc, 0.05 * sc, ang, stoneD, stone);
    }
    var mx = cx + dx * (R1 + R2) / 2, mz = cz + dz * (R1 + R2) / 2;
    var ya = Math.max(SEA_Y + 0.015, terrainY(cx + dx * R1, cz + dz * R1), terrainY(cx + dx * R2, cz + dz * R2)) + 0.16 * sc;
    // 拱券（斜梁两段）
    for (i = 0; i < n - 1; i++) {
      var ra = R1 + (R2 - R1) * (i + 0.5) / (n - 1);
      var ax = cx + dx * ra, az = cz + dz * ra;
      boxAt(bm, ax - dz * 0.04 * sc, az + dx * 0.04 * sc, ya - 0.012 * sc, ya + 0.045 * sc, 0.06 * sc, 0.035 * sc, ang, stone, stoneD);
      boxAt(bm, ax + dz * 0.04 * sc, az - dx * 0.04 * sc, ya - 0.012 * sc, ya + 0.045 * sc, 0.06 * sc, 0.035 * sc, ang, stone, stoneD);
    }
    boxAt(bm, mx, mz, ya + 0.045 * sc, ya + 0.075 * sc, (R2 - R1) + 0.08 * sc, 0.09 * sc, ang, stoneD, stone);
    boxAt(bm, mx, mz, ya + 0.075 * sc, ya + 0.09 * sc, (R2 - R1) + 0.02 * sc, 0.06 * sc, ang, waterC, tint(waterC, 1.15));
  }
  function addPort(bm, cx, cz, sc, ang) {
    var wood = hexLin('#8a6a45'), woodD = hexLin('#6b4f31'), thatch = hexLin('#c2a05a');
    var dx = Math.cos(ang), dz = Math.sin(ang), r0 = 0.86 * S, r1 = 1.12 * S;
    var deckY = SEA_Y + 0.10, mx = cx + dx * (r0 + r1) / 2, mz = cz + dz * (r0 + r1) / 2, i, sgn;
    boxAt(bm, mx, mz, deckY, deckY + 0.025 * sc, (r1 - r0), 0.11 * sc, ang, wood, tint(wood, 1.08));
    for (i = 0; i < 3; i++) {
      var r = r0 + (r1 - r0) * i / 2, px = cx + dx * r, pz = cz + dz * r;
      for (sgn = -1; sgn <= 1; sgn += 2) boxAt(bm, px - dz * sgn * 0.045 * sc, pz + dx * sgn * 0.045 * sc, SEA_Y - 0.02, deckY, 0.025 * sc, 0.025 * sc, ang, woodD, wood);
    }
    // 栈桥尽头货箱
    boxAt(bm, cx + dx * (r1 - 0.14 * S), cz + dz * (r1 - 0.14 * S), deckY + 0.025 * sc, deckY + 0.07 * sc, 0.06 * sc, 0.05 * sc, ang, hexLin('#b08c5e'), hexLin('#c9a26a'));
    // 小船停在栈桥一侧
    var bx = cx + dx * (r1 - 0.10 * S) - dz * 0.13 * S, bz = cz + dz * (r1 - 0.10 * S) + dx * 0.13 * S, yB = SEA_Y + 0.005;
    boxAt(bm, bx, bz, yB, yB + 0.05 * sc, 0.22 * S, 0.08 * S, ang, woodD, wood);
    boxAt(bm, bx, bz, yB + 0.05 * sc, yB + 0.10 * sc, 0.09 * S, 0.06 * S, ang, thatch, tint(thatch, 1.12));
    boxAt(bm, bx + dx * 0.06 * S, bz + dz * 0.06 * S, yB + 0.05 * sc, yB + 0.28 * sc, 0.016, 0.016, 0, woodD, woodD);
  }
  function addCityModel(bm, id, x, z, y, sc, rot, civCol) {
    var wall = hexLin('#e6d8bd'), wallD = hexLin('#cdbb9c'), roofT = hexLin('#c2573a'), roofD = hexLin('#b34a30'), roofB = hexLin('#9a5a3a');
    var plank = hexLin('#b08c5e'), thatch = hexLin('#c2a05a'), thatchD = hexLin('#a8873f'), stone = hexLin('#d2cab7'), stoneD = hexLin('#b4ab97');
    var dark = hexLin('#3a2a1c'), gold = hexLin('#d8b35f'), wood = hexLin('#6f5638'), woodD = hexLin('#57402a'), red = hexLin('#b5483c'), blue = hexLin('#3f6f9a');
    var cc = Math.cos(rot), ss = Math.sin(rot);
    function L(lx, lz) { return [x + lx * cc - lz * ss, z + lx * ss + lz * cc]; }
    var p, p2, k;
    if (id === 'granary') {
      roundTower(bm, x, z, y, 0.062 * sc, 0.15 * sc, wall, wallD, 'cone', thatch);
      p = L(0.06, -0.02); roundTower(bm, p[0], p[1], y, 0.045 * sc, 0.11 * sc, tint(wall, 0.97), wallD, 'cone', thatchD);
      p = L(-0.04, 0.07); boxAt(bm, p[0], p[1], y, y + 0.04 * sc, 0.05 * sc, 0.045 * sc, rot + 0.3, hexLin('#c9a26a'), hexLin('#d9b47a'));
    } else if (id === 'workshop') {
      gableHouse(bm, x, z, y, 0.15 * sc, 0.11 * sc, 0.10 * sc, rot, plank, roofD, false);
      p = L(0.045, -0.025); boxAt(bm, p[0], p[1], y + 0.10 * sc, y + 0.22 * sc, 0.03 * sc, 0.03 * sc, rot, stoneD, stone);
      p = L(-0.075, 0.02); boxAt(bm, p[0], p[1], y, y + 0.035 * sc, 0.045 * sc, 0.045 * sc, rot, dark, dark);
      boxAt(bm, p[0], p[1], y + 0.035 * sc, y + 0.055 * sc, 0.066 * sc, 0.04 * sc, rot, hexLin('#4a4740'), hexLin('#5c584f'));
    } else if (id === 'market') {
      p = L(-0.045, 0); p2 = L(0.05, 0.02);
      stall(bm, p[0], p[1], y, 0.11 * sc, red);
      stall(bm, p2[0], p2[1], y, 0.10 * sc, blue);
      p = L(-0.085, 0.03); crateStack(bm, p[0], p[1], y, 0.032 * sc, 2, rot + 0.2);
    } else if (id === 'barracks') {
      gableHouse(bm, x, z, y, 0.16 * sc, 0.11 * sc, 0.10 * sc, rot, plank, thatchD, false);
      for (k = 0; k < 3; k++) { p = L(-0.085 + k * 0.018, 0.032); boxAt(bm, p[0], p[1], y, y + 0.20 * sc, 0.01 * sc, 0.01 * sc, rot, wood, wood); boxAt(bm, p[0], p[1], y + 0.20 * sc, y + 0.24 * sc, 0.016 * sc, 0.016 * sc, rot, hexLin('#a3acb2'), hexLin('#b6bfc4')); }
      p = L(0.092, 0.0); addFlag(bm, p[0], p[1], y, 0.26 * sc, 0.085 * sc, civCol);
    } else if (id === 'library') {
      gableHouse(bm, x, z, y + 0.012 * sc, 0.16 * sc, 0.11 * sc, 0.13 * sc, rot, wall, roofD, false);
      for (k = -1; k <= 1; k++) { p = L(k * 0.045 * sc, 0.068 * sc); boxAt(bm, p[0], p[1], y, y + 0.115 * sc, 0.022 * sc, 0.022 * sc, rot, wallD, wall); }
      p = L(0, 0.082 * sc); boxAt(bm, p[0], p[1], y + 0.115 * sc, y + 0.135 * sc, 0.16 * sc, 0.055 * sc, rot, wallD, wall);
      p = L(0, 0.088 * sc); boxAt(bm, p[0], p[1], y, y + 0.012 * sc, 0.14 * sc, 0.055 * sc, rot, stone, stoneD);
    } else if (id === 'temple') {
      boxAt(bm, x, z, y, y + 0.035 * sc, 0.19 * sc, 0.15 * sc, rot, stone, stoneD);
      for (k = -1.5; k <= 1.5; k += 1) { p = L(k * 0.05 * sc, 0.072 * sc); boxAt(bm, p[0], p[1], y + 0.035 * sc, y + 0.17 * sc, 0.026 * sc, 0.026 * sc, rot, wall, tint(wall, 1.03)); }
      p = L(0, -0.012 * sc); gableHouse(bm, p[0], p[1], y + 0.035 * sc, 0.16 * sc, 0.10 * sc, 0.125 * sc, rot, tint(wall, 0.97), roofB, false);
      p = L(0, 0.075 * sc); boxAt(bm, p[0], p[1], y + 0.165 * sc, y + 0.19 * sc, 0.18 * sc, 0.075 * sc, rot, wallD, wall);
      p = L(0, 0.10 * sc); boxAt(bm, p[0], p[1], y, y + 0.018 * sc, 0.13 * sc, 0.05 * sc, rot, stoneD, stone);
    } else if (id === 'courthouse') {
      gableHouse(bm, x, z, y + 0.012 * sc, 0.15 * sc, 0.12 * sc, 0.11 * sc, rot, wall, roofD, true);
      p = L(0, 0.085 * sc); boxAt(bm, p[0], p[1], y, y + 0.02 * sc, 0.13 * sc, 0.05 * sc, rot, stone, stoneD);
      p = L(0.085, 0.0); addFlag(bm, p[0], p[1], y, 0.30 * sc, 0.09 * sc, civCol);
    } else if (id === 'guildhall') {
      gableHouse(bm, x, z, y + 0.012 * sc, 0.15 * sc, 0.115 * sc, 0.115 * sc, rot, wall, roofT, true);
      p = L(0, 0.07 * sc); boxAt(bm, p[0], p[1], y + 0.115 * sc, y + 0.13 * sc, 0.10 * sc, 0.03 * sc, rot, roofD, tint(roofD, 1.12));
      p = L(-0.072, 0.045); barrel(bm, p[0], p[1], y, 0.026 * sc, 0.058 * sc);
    } else if (id === 'university') {
      gableHouse(bm, x, z, y + 0.012 * sc, 0.15 * sc, 0.11 * sc, 0.13 * sc, rot, wall, roofB, false);
      p = L(-0.088 * sc, 0.0); gableHouse(bm, p[0], p[1], y + 0.012 * sc, 0.10 * sc, 0.085 * sc, 0.10 * sc, rot + Math.PI / 2, tint(wall, 0.97), roofD, false);
      p2 = L(0.088 * sc, 0.0); gableHouse(bm, p2[0], p2[1], y + 0.012 * sc, 0.10 * sc, 0.085 * sc, 0.10 * sc, rot + Math.PI / 2, tint(wall, 0.97), roofD, false);
      p = L(0, 0.07 * sc); boxAt(bm, p[0], p[1], y + 0.115 * sc, y + 0.135 * sc, 0.16 * sc, 0.055 * sc, rot, wallD, wall);
      p = L(0, 0.088 * sc); boxAt(bm, p[0], p[1], y, y + 0.012 * sc, 0.14 * sc, 0.055 * sc, rot, stone, stoneD);
    } else if (id === 'bank') {
      gableHouse(bm, x, z, y + 0.012 * sc, 0.15 * sc, 0.115 * sc, 0.115 * sc, rot, tint(wall, 0.98), roofT, true);
      p = L(0, 0.062 * sc); boxAt(bm, p[0], p[1], y + 0.115 * sc, y + 0.135 * sc, 0.10 * sc, 0.03 * sc, rot, gold, tint(gold, 1.15));
      p = L(-0.06, 0.05); boxAt(bm, p[0], p[1], y, y + 0.04 * sc, 0.05 * sc, 0.042 * sc, rot, gold, tint(gold, 1.2));
    }
  }
  function addCityBuildings(bm, cx, cz, yFloor, sc, city, civCol, layout, waterAng) {
    var i, o, slot;
    for (i = 0; i < layout.length; i++) {
      o = layout[i]; slot = o.slot;
      addCityModel(bm, o.id, cx + slot.x, cz + slot.z, yFloor, sc, Math.atan2(slot.z, slot.x) + Math.PI / 2, civCol);
    }
    if ((city.buildings || []).indexOf('aqueduct') >= 0) addAqueduct(bm, cx, cz, sc, 210 * Math.PI / 180);
    if ((city.buildings || []).indexOf('port') >= 0 && waterAng !== null && waterAng !== undefined) addPort(bm, cx, cz, sc, waterAng);
  }
  // 城内民居：按环排列（村镇 1 环 / 小城 2 环 / 中城 2 环更多 / 大城 3 环）
  function addCityHouses(bm, cx, cz, baseY, civCol, sc, tier, slots) {
    tier = tier || 0;
    var wall = hexLin('#e6d8bd'), roofT = hexLin('#c2573a'), roofD = hexLin('#b34a30'), roofB = hexLin('#9a5a3a');
    var yFloor = baseY + 0.06 * sc;
    var rings = tier === 0 ? [[0.42, 6]] : (tier === 1 ? [[0.42, 6], [0.55, 6]] : (tier === 2 ? [[0.42, 7], [0.54, 7]] : [[0.44, 8], [0.54, 8], [0.615, 9]]));
    for (var ri = 0; ri < rings.length; ri++) {
      var rr = rings[ri][0] * sc, cnt = rings[ri][1];
      for (var k = 0; k < cnt; k++) {
        var ang = k * Math.PI * 2 / cnt + ri * 0.45 + 0.15;
        var da = Math.atan2(Math.sin(ang - Math.PI / 2), Math.cos(ang - Math.PI / 2));
        if (Math.abs(da) < 0.36) continue;
        if (tier >= 3 && ri === 0 && ang > 3.25 && ang < 4.05) continue;
        var r2 = rr * (0.96 + rng() * 0.06);
        var hx = cx + Math.cos(ang) * r2, hz = cz + Math.sin(ang) * r2;
        if (slots) { var skipH = false; for (var si = 0; si < slots.length; si++) { if (Math.hypot(hx - cx - slots[si].x, hz - cz - slots[si].z) < 0.14 * sc) { skipH = true; break; } } if (skipH) continue; }
        var w = (ri === 0 ? 0.165 : 0.175) * sc * (0.9 + rng() * 0.2);
        var d = 0.115 * sc * (0.9 + rng() * 0.2);
        var h = (tier === 0 ? 0.095 : (tier === 1 ? 0.105 : 0.115)) * sc * (0.85 + rng() * 0.3);
        var rot = ang + Math.PI / 2;
        var two = (tier >= 2 && k % 3 === 0) || (tier >= 3 && ri === 1 && k % 2 === 0);
        var rc = (rng() < 0.25) ? roofD : ((rng() < 0.2) ? roofB : roofT);
        gableHouse(bm, hx, hz, yFloor, w, d, h, rot, wall, rc, two);
      }
    }
  }
  function crateCol(k) { return [hexLin('#b08c5e'), hexLin('#8a6a45'), hexLin('#c9a26a')][k % 3]; }
  // 草垛 & 摊棚（镇的专精细节用）
  function haystack(bm, x, z, y, r, col) {
    var rr = ring(x, z, y, r, 7, 0.2, 0.05), rr2 = ring(x, z, y + r * 0.7, r * 0.85, 7, 0.4, 0.06);
    for (var i = 0; i < 7; i++) { var j = (i + 1) % 7; bm.quad(rr[i], rr[j], rr2[j], rr2[i], tint(col, 0.92 + rng() * 0.1)); }
    var ap = [x, y + r * 1.8, z];
    for (i = 0; i < 7; i++) { j = (i + 1) % 7; bm.tri(rr2[i], rr2[j], ap, tint(col, 0.96 + rng() * 0.08)); }
  }
  function stall(bm, x, z, y, w, col) {
    var wood = hexLin('#6b4f31');
    for (var sx = -1; sx <= 1; sx += 2) for (var sz = -1; sz <= 1; sz += 2)
      boxAt(bm, x + sx * w * 0.4, z + sz * w * 0.36, y, y + 0.09, 0.018, 0.018, 0, wood, wood);
    boxAt(bm, x, z, y + 0.09, y + 0.112, w, w * 0.82, 0.0, col, tint(col, 1.12));
  }
  function torch(bm, x, z, y, h) {
    boxAt(bm, x, z, y, y + h, 0.022, 0.022, 0, hexLin('#5a452c'), hexLin('#6b4f31'));
    boxAt(bm, x, z, y + h, y + h + h * 0.24, 0.055, 0.055, 0, hexLin('#3a2a1c'), hexLin('#3a2a1c'));
    boxAt(bm, x, z, y + h + h * 0.24, y + h + h * 0.42, 0.036, 0.036, 0, hexLin('#ffb04a'), hexLin('#ffd27a'));
  }
  function well(bm, x, z, y, r) {
    var stone = hexLin('#cfc7b5'), stoneD = hexLin('#b1a894'), wood = hexLin('#6b4f31'), thatch = hexLin('#c2a05a'), dark = hexLin('#1d3330');
    var r0 = ring(x, z, y, r, 8, 0.39, 0.0), r1 = ring(x, z, y + r * 0.85, r * 0.9, 8, 0.39, 0.0);
    for (var i = 0; i < 8; i++) { var j = (i + 1) % 8; bm.quad(r0[i], r0[j], r1[j], r1[i], i % 2 ? stone : stoneD); }
    var ctr = [x, y + r * 0.85, z];
    for (i = 0; i < 8; i++) { j = (i + 1) % 8; bm.tri(ctr, r1[i], r1[j], dark); }
    for (var s2 = -1; s2 <= 1; s2 += 2) boxAt(bm, x + s2 * r * 0.85, z, y, y + r * 2.4, 0.024, 0.024, 0, wood, wood);
    boxAt(bm, x, z, y + r * 2.4, y + r * 2.6, r * 2.0, r * 1.4, 0, wood, wood);
    towerSpire(bm, x, z, y + r * 2.6, r * 1.15, r * 1.2, thatch);
  }
  function crateStack(bm, x, z, y, s, n, rot) {
    for (var k = 0; k < n; k++) {
      var lx = (k % 2) * s * 1.0, lz = Math.floor(k / 2) * s * 1.0;
      var c = Math.cos(rot || 0), sn = Math.sin(rot || 0);
      boxAt(bm, x + lx * c - lz * sn, z + lx * sn + lz * c, y, y + s * (0.8 + (k % 3) * 0.15), s, s, (rot || 0) + 0.15, hexLin('#b08c5e'), hexLin('#c9a26a'));
    }
  }
  function barrel(bm, x, z, y, r, h) {
    var rr0 = ring(x, z, y, r, 8, 0.39, 0.0), rr1 = ring(x, z, y + h * 0.5, r * 1.08, 8, 0.39, 0.0), rr2 = ring(x, z, y + h, r, 8, 0.39, 0.0);
    for (var i = 0; i < 8; i++) { var j = (i + 1) % 8; bm.quad(rr0[i], rr0[j], rr1[j], rr1[i], hexLin('#9c7a4e')); bm.quad(rr1[i], rr1[j], rr2[j], rr2[i], hexLin('#8a6a42')); }
    var ctr = [x, y + h, z];
    for (i = 0; i < 8; i++) { j = (i + 1) % 8; bm.tri(ctr, rr2[i], rr2[j], hexLin('#7a5c36')); }
  }
  function cart(bm, x, z, y, s, rot) {
    var wood = hexLin('#8a6a45'), woodD = hexLin('#6b4f31'), c = Math.cos(rot), sn = Math.sin(rot);
    boxAt(bm, x, z, y + s * 0.28, y + s * 0.55, s * 1.1, s * 0.68, rot, wood, tint(wood, 1.05));
    for (var sx = -1; sx <= 1; sx += 2) {
      var wx = x + c * sx * s * 0.32, wz = z + sn * sx * s * 0.32;
      boxAt(bm, wx, wz, y, y + s * 0.52, s * 0.30, s * 0.15, rot, woodD, wood);
      var hx = x - c * s * 0.72 - sn * (sx * s * 0.26), hz = z - sn * s * 0.72 + c * (sx * s * 0.26);
      boxAt(bm, hx, hz, y + s * 0.42, y + s * 0.47, s * 0.6, s * 0.05, rot, woodD, woodD);
    }
  }
  function miniCabbage(bm, x, z, y, s, c1, c2) {
    boxAt(bm, x, z, y, y + s * 0.55, s, s, 0.3, c2, tint(c2, 1.1));
    boxAt(bm, x, z, y + s * 0.55, y + s * 0.8, s * 0.6, s * 0.6, 0.6, c1, tint(c1, 1.12));
  }
  function wheatTuft(bm, x, z, y, s, col) {
    for (var k = 0; k < 3; k++) {
      var a = k * 2.1 + x * 17.0;
      boxAt(bm, x + Math.cos(a) * s * 0.25, z + Math.sin(a) * s * 0.25, y, y + s * (1.2 + k * 0.15), s * 0.28, s * 0.28, a, col, tint(col, 1.1));
    }
  }
  // 尖顶木桩寨墙
  function stockade(bm, cx, cz, PR, y, sc, gapHalf) {
    var wood = hexLin('#8a6a45'), woodD = hexLin('#6b4f31');
    for (var e = 0; e < 6; e++) {
      var a0 = Math.PI / 3 * e + Math.PI / 6, a1 = Math.PI / 3 * (e + 1) + Math.PI / 6;
      var p0 = [cx + Math.cos(a0) * PR, cz + Math.sin(a0) * PR], p1 = [cx + Math.cos(a1) * PR, cz + Math.sin(a1) * PR];
      var dx = p1[0] - p0[0], dz = p1[1] - p0[1], L = Math.hypot(dx, dz) || 1, n = Math.max(2, Math.round(L / (0.055 * sc)));
      for (var k = 0; k < n; k++) {
        var t = (k + 0.5) / n, mx = p0[0] + dx * t, mz = p0[1] + dz * t;
        if (gapHalf > 0 && mz > cz + PR * 0.7 && Math.abs(mx - cx) < gapHalf) continue;
        var h = (0.13 + (k % 2) * 0.02) * sc;
        boxAt(bm, mx, mz, y, y + h, 0.052 * sc, 0.052 * sc, Math.atan2(dz, dx), wood, tint(wood, 1.05));
        towerSpire(bm, mx, mz, y + h, 0.038 * sc, 0.045 * sc, tint(woodD, 1.05));
      }
    }
  }
  // 四柱木哨塔：四柱 + 斜撑 + 平台 + 栏杆 + 梯子 + 顶棚（结构不穿插）
  function watchtower(bm, x, z, y, sc, roofCol) {
    var wood = hexLin('#8a6a45'), woodD = hexLin('#6b4f31'), plank = hexLin('#b08c5e');
    var half = 0.055 * sc, ph = 0.32 * sc;
    for (var sx = -1; sx <= 1; sx += 2) for (var sz = -1; sz <= 1; sz += 2) boxAt(bm, x + sx * half, z + sz * half, y, y + ph, 0.03 * sc, 0.03 * sc, 0, wood, wood);
    boxAt(bm, x - half, z, y, y + ph, 0.02 * sc, 0.02 * sc, 0, woodD, woodD);
    boxAt(bm, x + half, z, y, y + ph, 0.02 * sc, 0.02 * sc, 0, woodD, woodD);
    boxAt(bm, x, z, y + ph, y + ph + 0.025 * sc, 0.175 * sc, 0.175 * sc, 0, plank, tint(plank, 1.04));
    for (sx = -1; sx <= 1; sx += 2) for (sz = -1; sz <= 1; sz += 2) boxAt(bm, x + sx * 0.075 * sc, z + sz * 0.075 * sc, y + ph + 0.025 * sc, y + ph + 0.10 * sc, 0.02 * sc, 0.02 * sc, 0, woodD, wood);
    for (sx = -1; sx <= 1; sx += 2) {
      boxAt(bm, x, z + sx * 0.075 * sc, y + ph + 0.065 * sc, y + ph + 0.085 * sc, 0.175 * sc, 0.018 * sc, 0, wood, wood);
      boxAt(bm, x + sx * 0.075 * sc, z, y + ph + 0.065 * sc, y + ph + 0.085 * sc, 0.018 * sc, 0.175 * sc, 0, wood, wood);
    }
    // 梯子（正面 z+）
    for (sx = -1; sx <= 1; sx += 2) boxAt(bm, x + sx * 0.028 * sc, z + 0.088 * sc, y, y + ph + 0.03 * sc, 0.016 * sc, 0.016 * sc, 0.10, woodD, wood);
    for (var r = 0; r < 4; r++) boxAt(bm, x, z + 0.088 * sc, y + (0.055 + r * 0.07) * sc, y + (0.07 + r * 0.07) * sc, 0.065 * sc, 0.014 * sc, 0.10, wood, wood);
    // 顶棚支柱 + 草顶
    for (sx = -1; sx <= 1; sx += 2) for (sz = -1; sz <= 1; sz += 2) boxAt(bm, x + sx * 0.065 * sc, z + sz * 0.065 * sc, y + ph + 0.09 * sc, y + ph + 0.20 * sc, 0.02 * sc, 0.02 * sc, 0, woodD, wood);
    towerSpire(bm, x, z, y + ph + 0.20 * sc, 0.13 * sc, 0.10 * sc, roofCol);
  }
  // 镇：次级城市，功能特化（只留镇心；四种专精各有专属细节）
  function addTown(bm, bmH, cx, cz, baseY, civCol, sc, spec) {
    spec = spec || null;
    var wood = hexLin('#8a6a45'), woodD = hexLin('#6b4f31'), plank = hexLin('#b08c5e');
    var thatch = hexLin('#c2a05a'), thatchD = hexLin('#a8873f'), cream = hexLin('#e2d5ba'), stone = hexLin('#c9bda3'), stoneD = hexLin('#b0a489');
    var dark = hexLin('#3a2a1c'), rust = hexLin('#9b5b42'), rock = hexLin('#8d8a80'), ember = hexLin('#ff7a3a'), soil = hexLin('#6d5b3f'), gold = hexLin('#d9b65d'), green = hexLin('#9fb066');
    var steel = hexLin('#a3acb2');
    var y = baseY + 0.004 * sc;
    var PZ = 0.40 * sc;
    // 石铺广场（两圈）
    var pzA = ring(cx, cz, y + 0.002 * sc, PZ, 8, Math.PI / 8, 0.0), pcA = [cx, y + 0.002 * sc, cz];
    for (var pi2 = 0; pi2 < 8; pi2++) bm.tri(pcA, pzA[pi2], pzA[(pi2 + 1) % 8], tint(stone, 0.97));
    var pzB = ring(cx, cz, y + 0.004 * sc, PZ * 0.72, 8, Math.PI / 8, 0.0);
    for (pi2 = 0; pi2 < 8; pi2++) { var pj2 = (pi2 + 1) % 8; bm.quad(pzA[pi2], pzA[pj2], pzB[pj2], pzB[pi2], tint(stone, 1.02)); }
    var pctr = [cx, y + 0.005 * sc, cz];
    for (pi2 = 0; pi2 < 8; pi2++) bm.tri(pctr, pzB[pi2], pzB[(pi2 + 1) % 8], tint(stone, 0.99));
    var deg = function (d) { return d * Math.PI / 180; };
    if (spec === 'agri') {
      // 谷仓（左后）+ 侧屋 + 草垛
      gableHouse(bm, cx - 0.14 * sc, cz - 0.14 * sc, y + 0.012 * sc, 0.22 * sc, 0.13 * sc, 0.14 * sc, 0.04, plank, thatch, false);
      gableHouse(bm, cx - 0.29 * sc, cz - 0.04 * sc, y + 0.012 * sc, 0.10 * sc, 0.09 * sc, 0.09 * sc, 1.45, cream, thatchD, false);
      haystack(bm, cx - 0.32 * sc, cz - 0.18 * sc, y, 0.055 * sc, thatch);
      haystack(bm, cx + 0.02 * sc, cz - 0.25 * sc, y, 0.06 * sc, thatchD);
      // 民居（右后、右中）
      gableHouse(bmH, cx + 0.22 * sc, cz - 0.16 * sc, y + 0.012 * sc, 0.11 * sc, 0.085 * sc, 0.08 * sc, 0.3, cream, thatch, false);
      gableHouse(bmH, cx + 0.31 * sc, cz + 0.02 * sc, y + 0.012 * sc, 0.10 * sc, 0.08 * sc, 0.075 * sc, 1.3, plank, thatchD, false);
      // 田 A：麦田（左前），4 垄 + 麦丛 + 水沟 + 篱笆
      boxAt(bmH, cx - 0.15 * sc, cz + 0.19 * sc, y + 0.004 * sc, y + 0.016 * sc, 0.27 * sc, 0.15 * sc, 0.04, soil, tint(soil, 1.12));
      for (var rA = 0; rA < 4; rA++) {
        var zA = cz + 0.13 * sc + rA * 0.04 * sc;
        boxAt(bmH, cx - 0.15 * sc, zA, y + 0.016 * sc, y + 0.026 * sc, 0.25 * sc, 0.016 * sc, 0.04, tint(soil, 0.9), tint(soil, 1.0));
        for (var kA = 0; kA < 6; kA++) wheatTuft(bmH, cx - 0.25 * sc + kA * 0.04 * sc, zA, y + 0.026 * sc, 0.028 * sc, (kA + rA) % 2 ? gold : hexLin('#cfe08a'));
      }
      boxAt(bmH, cx - 0.30 * sc, cz + 0.19 * sc, y + 0.004 * sc, y + 0.012 * sc, 0.02 * sc, 0.17 * sc, 0, hexLin('#6fa3bf'), hexLin('#86bcd6'));
      for (var fA = 0; fA < 4; fA++) boxAt(bmH, cx - 0.29 * sc + fA * 0.085 * sc, cz + 0.285 * sc, y, y + 0.055 * sc, 0.02 * sc, 0.02 * sc, 0, woodD, wood);
      wallSeg(bmH, [cx - 0.30 * sc, cz + 0.285 * sc], [cx, cz + 0.285 * sc], y + 0.03 * sc, y + 0.045 * sc, 0.014 * sc, wood, woodD, 0);
      // 田 B：菜畦（右前），3 垄 + 菜球
      boxAt(bmH, cx + 0.16 * sc, cz + 0.17 * sc, y + 0.004 * sc, y + 0.016 * sc, 0.19 * sc, 0.13 * sc, -0.08, soil, tint(soil, 1.12));
      for (var rB = 0; rB < 3; rB++) for (var kB = 0; kB < 4; kB++) {
        miniCabbage(bmH, cx + 0.09 * sc + kB * 0.045 * sc, cz + 0.12 * sc + rB * 0.04 * sc, y + 0.016 * sc, 0.035 * sc, (kB + rB) % 2 ? green : hexLin('#b9c98a'), hexLin('#6f8f52'));
      }
      // 水井、火把、粮袋
      well(bm, cx + 0.25 * sc, cz - 0.02 * sc, y, 0.04 * sc);
      torch(bm, cx - 0.02 * sc, cz - 0.14 * sc, y, 0.22 * sc);
      torch(bm, cx + 0.30 * sc, cz + 0.14 * sc, y, 0.20 * sc);
      crateStack(bmH, cx + 0.02 * sc, cz - 0.02 * sc, y, 0.05 * sc, 2, 0.3);
      // 旗（右侧空地）
      addFlag(bm, cx + 0.33 * sc, cz + 0.06 * sc, y, 0.30 * sc, 0.09 * sc, civCol);
    } else if (spec === 'mining') {
      // 岩壁 + 矿洞木架（完整露出，带斜撑）+ 轨道 + 矿车
      var mx0 = cx - 0.08 * sc, mz0 = cz - 0.14 * sc;
      var rk0 = ring(mx0, mz0 - 0.06 * sc, y - 0.01, 0.14 * sc, 7, 0.2, 0.16), rk1 = ring(mx0, mz0 - 0.06 * sc, y + 0.16 * sc, 0.095 * sc, 7, 0.5, 0.16);
      for (var i0 = 0; i0 < 7; i0++) { var j0 = (i0 + 1) % 7; bm.quad(rk0[i0], rk0[j0], rk1[j0], rk1[i0], tint(rock, 0.9 + rng() * 0.12)); }
      var rkc0 = [mx0, y + 0.185 * sc, mz0 - 0.06 * sc];
      for (i0 = 0; i0 < 7; i0++) bm.tri(rk1[i0], rk1[(i0 + 1) % 7], rkc0, tint(rock, 1.02));
      // 木架：两柱 + 横梁 + 斜撑（立在岩壁前，不埋）
      for (var sgn = -1; sgn <= 1; sgn += 2) {
        boxAt(bm, mx0 + sgn * 0.075 * sc, mz0 + 0.06 * sc, y, y + 0.19 * sc, 0.028 * sc, 0.028 * sc, 0, wood, woodD);
        boxAt(bm, mx0 + sgn * 0.11 * sc, mz0 + 0.06 * sc, y, y + 0.12 * sc, 0.018 * sc, 0.018 * sc, sgn * 0.55, woodD, wood);
      }
      boxAt(bm, mx0, mz0 + 0.06 * sc, y + 0.19 * sc, y + 0.225 * sc, 0.20 * sc, 0.032 * sc, 0, woodD, tint(wood, 1.1));
      bm.quad([mx0 - 0.06 * sc, y + 0.004, mz0 + 0.045 * sc], [mx0 + 0.06 * sc, y + 0.004, mz0 + 0.045 * sc], [mx0 + 0.06 * sc, y + 0.185 * sc, mz0 + 0.045 * sc], [mx0 - 0.06 * sc, y + 0.185 * sc, mz0 + 0.045 * sc], dark);
      // 轨道 + 矿车（从洞口伸出）
      for (var sgn2 = -1; sgn2 <= 1; sgn2 += 2) boxAt(bmH, mx0 + sgn2 * 0.05 * sc, cz + 0.04 * sc, y, y + 0.010 * sc, 0.024 * sc, 0.34 * sc, 0, hexLin('#3a2a1c'), hexLin('#4a3a2a'));
      for (var sl = 0; sl < 4; sl++) boxAt(bmH, mx0, cz - 0.08 * sc + sl * 0.08 * sc, y, y + 0.006 * sc, 0.14 * sc, 0.02 * sc, 0, wood, wood);
      // 矿车（车厢：底板 + 四壁 + 矿石 + 四轮）
      var cyz = cz + 0.06 * sc;
      boxAt(bmH, mx0, cyz, y + 0.048 * sc, y + 0.062 * sc, 0.14 * sc, 0.095 * sc, 0, woodD, tint(woodD, 1.1));
      for (var wz = -1; wz <= 1; wz += 2) boxAt(bmH, mx0, cyz + wz * 0.045 * sc, y + 0.062 * sc, y + 0.115 * sc, 0.14 * sc, 0.014 * sc, 0, woodD, wood);
      for (var wx2 = -1; wx2 <= 1; wx2 += 2) boxAt(bmH, mx0 + wx2 * 0.064 * sc, cyz, y + 0.062 * sc, y + 0.115 * sc, 0.014 * sc, 0.095 * sc, 0, woodD, wood);
      for (var wl = -1; wl <= 1; wl += 2) for (var wl2 = -1; wl2 <= 1; wl2 += 2)
        boxAt(bmH, mx0 + wl * 0.05 * sc, cyz + wl2 * 0.032 * sc, y, y + 0.05 * sc, 0.022 * sc, 0.032 * sc, 0, hexLin('#3a2a1c'), hexLin('#4a3a2a'));
      boxAt(bmH, mx0 - 0.02 * sc, cyz, y + 0.098 * sc, y + 0.135 * sc, 0.05 * sc, 0.05 * sc, 0.3, tint(rust, 0.95), tint(rust, 1.1));
      boxAt(bmH, mx0 + 0.03 * sc, cyz + 0.01 * sc, y + 0.098 * sc, y + 0.128 * sc, 0.045 * sc, 0.045 * sc, 0.7, tint(rust, 0.9), tint(rust, 1.05));
      // 民居（左右都有，不被矿体挡）
      gableHouse(bmH, cx + 0.24 * sc, cz - 0.18 * sc, y + 0.012 * sc, 0.11 * sc, 0.085 * sc, 0.085 * sc, 0.3, cream, thatch, false);
      gableHouse(bmH, cx + 0.31 * sc, cz - 0.02 * sc, y + 0.012 * sc, 0.10 * sc, 0.08 * sc, 0.08 * sc, 1.2, plank, thatchD, false);
      gableHouse(bmH, cx - 0.29 * sc, cz + 0.08 * sc, y + 0.012 * sc, 0.10 * sc, 0.08 * sc, 0.08 * sc, 2.0, cream, thatchD, false);
      // 冶炉（右后）+ 烟囱 + 炉火 + 铁砧
      var fx0 = cx + 0.18 * sc, fz0 = cz - 0.08 * sc;
      boxAt(bm, fx0, fz0, y, y + 0.16 * sc, 0.12 * sc, 0.12 * sc, 0.1, stoneD, tint(stone, 1.02));
      boxAt(bm, fx0, fz0, y + 0.16 * sc, y + 0.30 * sc, 0.055 * sc, 0.055 * sc, 0.1, stone, tint(stone, 1.05));
      boxAt(bm, fx0, fz0, y + 0.30 * sc, y + 0.325 * sc, 0.075 * sc, 0.075 * sc, 0.1, stoneD, tint(stone, 1.08));
      bm.quad([fx0 - 0.035 * sc, y + 0.02 * sc, fz0 + 0.062 * sc], [fx0 + 0.035 * sc, y + 0.02 * sc, fz0 + 0.062 * sc], [fx0 + 0.035 * sc, y + 0.085 * sc, fz0 + 0.062 * sc], [fx0 - 0.035 * sc, y + 0.085 * sc, fz0 + 0.062 * sc], ember);
      boxAt(bmH, cx + 0.12 * sc, cz + 0.20 * sc, y + 0.004 * sc, y + 0.045 * sc, 0.06 * sc, 0.10 * sc, 0.3, hexLin('#4a4740'), hexLin('#5c584f'));
      boxAt(bmH, cx + 0.12 * sc, cz + 0.20 * sc, y + 0.045 * sc, y + 0.065 * sc, 0.10 * sc, 0.055 * sc, 0.3, hexLin('#4a4740'), hexLin('#6a665c'));
      // 矿块堆 + 火把
      for (var k6 = 0; k6 < 4; k6++) boxAt(bmH, cx + 0.04 * sc + (k6 % 2) * 0.05 * sc, cz + 0.13 * sc + Math.floor(k6 / 2) * 0.05 * sc, y, y + (0.035 + (k6 % 2) * 0.016) * sc, 0.04 * sc, 0.04 * sc, k6 * 0.5, tint(rust, 0.92), tint(rust, 1.05));
      torch(bm, mx0 - 0.14 * sc, mz0 + 0.02 * sc, y, 0.20 * sc);
      torch(bm, cx + 0.26 * sc, cz + 0.06 * sc, y, 0.20 * sc);
      addFlag(bm, cx + 0.33 * sc, cz + 0.06 * sc, y, 0.30 * sc, 0.09 * sc, civCol);
    } else if (spec === 'trade') {
      // 货栈（左后）+ 门廊
      gableHouse(bm, cx - 0.08 * sc, cz - 0.16 * sc, y + 0.012 * sc, 0.24 * sc, 0.13 * sc, 0.15 * sc, 0.03, plank, thatch, false);
      for (var pp = -1; pp <= 1; pp += 2) boxAt(bm, cx - 0.08 * sc + pp * 0.08 * sc, cz - 0.06 * sc, y, y + 0.10 * sc, 0.022 * sc, 0.022 * sc, 0, woodD, wood);
      boxAt(bm, cx - 0.08 * sc, cz - 0.06 * sc, y + 0.10 * sc, y + 0.12 * sc, 0.22 * sc, 0.08 * sc, 0.03, woodD, tint(wood, 1.08));
      // 客栈（右后，两层）
      gableHouse(bm, cx + 0.24 * sc, cz - 0.18 * sc, y + 0.012 * sc, 0.12 * sc, 0.10 * sc, 0.09 * sc, 0.35, cream, hexLin('#b5483c'), true);
      // 民居（左中、右中）
      gableHouse(bmH, cx - 0.30 * sc, cz - 0.02 * sc, y + 0.012 * sc, 0.10 * sc, 0.08 * sc, 0.08 * sc, 1.4, cream, thatch, false);
      gableHouse(bmH, cx + 0.30 * sc, cz + 0.02 * sc, y + 0.012 * sc, 0.10 * sc, 0.08 * sc, 0.075 * sc, 1.2, plank, thatchD, false);
      // 三顶摊棚（红 / 蓝 / 米，全部放在前排可见）
      stall(bm, cx - 0.20 * sc, cz + 0.16 * sc, y + 0.006 * sc, 0.14 * sc, hexLin('#b5483c'));
      stall(bm, cx + 0.00 * sc, cz + 0.22 * sc, y + 0.006 * sc, 0.14 * sc, hexLin('#3f6f9a'));
      stall(bm, cx + 0.21 * sc, cz + 0.14 * sc, y + 0.006 * sc, 0.13 * sc, hexLin('#d9c98a'));
      for (var st = 0; st < 3; st++) {
        var sx2 = [cx - 0.20 * sc, cx + 0.00 * sc, cx + 0.21 * sc][st], sz2 = [cz + 0.16 * sc, cz + 0.22 * sc, cz + 0.14 * sc][st];
        boxAt(bmH, sx2, sz2, y + 0.055 * sc, y + 0.075 * sc, 0.09 * sc, 0.05 * sc, 0, wood, tint(wood, 1.06));
        boxAt(bmH, sx2 - 0.02 * sc, sz2, y + 0.075 * sc, y + 0.095 * sc, 0.04 * sc, 0.035 * sc, 0.2, [gold, hexLin('#b5483c'), green][st], hexLin('#f2e6c8'));
      }
      // 货箱、木桶、水井、货车
      crateStack(bmH, cx - 0.32 * sc, cz + 0.06 * sc, y + 0.004 * sc, 0.05 * sc, 3, 0.25);
      barrel(bmH, cx - 0.10 * sc, cz + 0.02 * sc, y + 0.004 * sc, 0.032 * sc, 0.07 * sc);
      barrel(bmH, cx - 0.04 * sc, cz - 0.03 * sc, y + 0.004 * sc, 0.028 * sc, 0.06 * sc);
      well(bm, cx + 0.13 * sc, cz + 0.02 * sc, y, 0.033 * sc);
      cart(bmH, cx + 0.10 * sc, cz + 0.32 * sc, y + 0.004 * sc, 0.085 * sc, 0.5);
      torch(bm, cx - 0.06 * sc, cz - 0.02 * sc, y, 0.20 * sc);
      torch(bm, cx + 0.31 * sc, cz + 0.10 * sc, y, 0.20 * sc);
      addFlag(bm, cx + 0.32 * sc, cz + 0.20 * sc, y, 0.30 * sc, 0.09 * sc, civCol);
    } else if (spec === 'fort') {
      // 木桩寨墙（南面留门）
      var PR = 0.40 * sc;
      stockade(bm, cx, cz, PR, y, sc, 0.11 * sc);
      // 寨门：两柱 + 横梁 + 草顶小檐
      for (var sg = -1; sg <= 1; sg += 2) boxAt(bm, cx + sg * 0.115 * sc, cz + PR * 0.86, y, y + 0.24 * sc, 0.055 * sc, 0.055 * sc, 0, woodD, tint(wood, 1.08));
      boxAt(bm, cx, cz + PR * 0.86, y + 0.20 * sc, y + 0.245 * sc, 0.30 * sc, 0.05 * sc, 0, wood, tint(wood, 1.1));
      boxAt(bm, cx, cz + PR * 0.86, y + 0.245 * sc, y + 0.275 * sc, 0.34 * sc, 0.09 * sc, 0, thatchD, tint(thatch, 1.04));
      // 兵营（左后长屋）
      gableHouse(bm, cx - 0.10 * sc, cz - 0.12 * sc, y + 0.012 * sc, 0.24 * sc, 0.11 * sc, 0.10 * sc, 0.04, plank, thatchD, false);
      // 哨塔（右后）
      watchtower(bm, cx + 0.17 * sc, cz - 0.15 * sc, y, sc, thatch);
      // 民居两间
      gableHouse(bmH, cx - 0.29 * sc, cz - 0.01 * sc, y + 0.012 * sc, 0.10 * sc, 0.08 * sc, 0.08 * sc, 1.3, cream, thatch, false);
      gableHouse(bmH, cx + 0.30 * sc, cz - 0.01 * sc, y + 0.012 * sc, 0.10 * sc, 0.08 * sc, 0.075 * sc, 1.3, plank, thatchD, false);
      // 拒马 ×2
      for (var cg = 0; cg < 2; cg++) {
        var gx2 = cx + (cg ? 0.20 : -0.20) * sc, gz2 = cz + 0.10 * sc;
        boxAt(bmH, gx2, gz2, y, y + 0.07 * sc, 0.15 * sc, 0.02 * sc, 0.55, woodD, wood);
        boxAt(bmH, gx2, gz2, y, y + 0.07 * sc, 0.15 * sc, 0.02 * sc, -0.55, woodD, wood);
        boxAt(bmH, gx2, gz2, y, y + 0.08 * sc, 0.02 * sc, 0.15 * sc, 0, woodD, wood);
      }
      // 兵器架（三支枪）+ 靶子
      boxAt(bmH, cx - 0.24 * sc, cz - 0.20 * sc, y, y + 0.09 * sc, 0.14 * sc, 0.02 * sc, 0.3, woodD, wood);
      for (var s3 = 0; s3 < 3; s3++) {
        var sx3 = cx - 0.28 * sc + s3 * 0.04 * sc, sz3 = cz - 0.205 * sc;
        boxAt(bmH, sx3, sz3, y + 0.01 * sc, y + 0.25 * sc, 0.012 * sc, 0.012 * sc, 0.15, wood, wood);
        boxAt(bmH, sx3, sz3, y + 0.25 * sc, y + 0.31 * sc, 0.02 * sc, 0.02 * sc, 0.15, steel, tint(steel, 1.1));
      }
      boxAt(bmH, cx + 0.02 * sc, cz + 0.16 * sc, y, y + 0.16 * sc, 0.022 * sc, 0.022 * sc, 0, woodD, wood);
      boxAt(bmH, cx + 0.02 * sc, cz + 0.16 * sc, y + 0.09 * sc, y + 0.17 * sc, 0.07 * sc, 0.02 * sc, 0, hexLin('#d9c58a'), hexLin('#d9c58a'));
      torch(bm, cx - 0.11 * sc, cz + 0.30 * sc, y, 0.22 * sc);
      torch(bm, cx + 0.11 * sc, cz + 0.30 * sc, y, 0.22 * sc);
      addFlag(bm, cx + 0.30 * sc, cz + 0.10 * sc, y, 0.30 * sc, 0.09 * sc, civCol);
    } else {
      gableHouse(bm, cx + 0.02 * sc, cz - 0.06 * sc, y + 0.012 * sc, 0.20 * sc, 0.12 * sc, 0.11 * sc, 0, plank, thatch, false);
      well(bm, cx + 0.22 * sc, cz + 0.04 * sc, y, 0.036 * sc);
      torch(bm, cx - 0.16 * sc, cz + 0.10 * sc, y, 0.2 * sc);
      addFlag(bm, cx + 0.30 * sc, cz + 0.06 * sc, y, 0.30 * sc, 0.09 * sc, civCol);
    }
  }
  // 城体随地形顶点级贴合
  function drapeRange(bm, from, cx, cz) {
    var base = terrainY(cx, cz);
    for (var i = from; i < bm.pos.length; i += 3) {
      var x = bm.pos[i], z = bm.pos[i + 2];
      var dy = terrainY(x, z) - base;
      if (dy > 0.30) dy = 0.30; else if (dy < -0.30) dy = -0.30;
      bm.pos[i + 1] += dy;
    }
  }
  // ============ 新兵棋：国际象棋五级（GLB base64 内嵌；GLTFLoader.parse 后按国色实例化） ============
  var CHESS_KEYS = ['pawn', 'knight', 'bishop', 'rook', 'king', 'settler', 'engineer'];
  var CHESS_SCALE = 0.58;
  var _cUp = new THREE.Vector3(0, 1, 0), _cn = new THREE.Vector3();
  var chessSpots = [], chessGroup = null, chessMatCache = (window.__LCChessMatCache = window.__LCChessMatCache || {}), chessActive = false;
  function chessTier(count) { var c = count || 1; return c <= 3 ? 0 : (c <= 6 ? 1 : (c <= 9 ? 2 : (c <= 12 ? 3 : 4))); }
  function b64ToArrayBuffer(b64) {
    var bin = atob(b64), n = bin.length, u8 = new Uint8Array(n);
    for (var i = 0; i < n; i++) u8[i] = bin.charCodeAt(i);
    return u8.buffer;
  }
  function chessPrepHook(tpl) {
    tpl.traverse(function (o) {
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = true;
      var ms = Array.isArray(o.material) ? o.material : [o.material];
      for (var i = 0; i < ms.length; i++) {
        var m = ms[i]; if (!m) continue;
        if (m.name === 'Gold') { m.metalness = 0.45; m.roughness = 0.34; }
        else if (m.name === 'Ivory' || m.name === 'IvoryD') { m.roughness = 0.5; }
      }
    });
  }
  // 0.7.7 修复：加载失败不锁死（重开 3D 会重试），并且失败时回调，让场景回退到旧版低模兵棋
  function loadChessModels(cb) {
    var W = window;
    if (W.__LCChessTpl) { if (cb) cb(true); return; }
    if (cb) (W.__LCChessCbs = W.__LCChessCbs || []).push(cb);
    if (W.__LCChessLoading) return;
    function finish(ok) {
      var cbs = W.__LCChessCbs || []; W.__LCChessCbs = [];
      for (var i = 0; i < cbs.length; i++) { try { cbs[i](!!ok); } catch (e) { console.error(e); } }
    }
    W.__LCChessFail = false;
    if (!THREE.GLTFLoader || !W.LCChessModels) { W.__LCChessFail = true; finish(false); return; }
    W.__LCChessLoading = true;
    var loader = new THREE.GLTFLoader(), left = CHESS_KEYS.length, tpl = {}, failed = false;
    function done() {
      W.__LCChessLoading = false;
      if (failed) { W.__LCChessFail = true; finish(false); return; }
      W.__LCChessTpl = tpl;
      finish(true);
    }
    CHESS_KEYS.forEach(function (k) {
      try {
        loader.parse(b64ToArrayBuffer(W.LCChessModels[k]), '', function (gltf) {
          tpl[k] = gltf.scene; chessPrepHook(gltf.scene);
          if (--left === 0) done();
        }, function (e) { failed = true; console.warn('[chess] parse fail', k, e); if (--left === 0) done(); });
      } catch (e) { failed = true; console.warn('[chess] load fail', k, e); if (--left === 0) done(); }
    });
  }
  function chessMatFor(src, hex, mult) {
    var key = src.name + '|' + hex + '|' + mult;
    if (chessMatCache[key]) return chessMatCache[key];
    var m = src.clone(), c = hexLin(hex);
    m.color.setRGB(c[0] * mult, c[1] * mult, c[2] * mult);
    m.metalness = 0; m.roughness = 0.62;
    chessMatCache[key] = m; return m;
  }
  function buildChessGroup() {
    var tpl = window.__LCChessTpl || {};
    if (!tpl.pawn) { chessActive = false; return; }
    if (chessGroup) { group.remove(chessGroup); chessGroup = null; }
    chessGroup = new THREE.Group(); chessGroup.name = 'armyChess';
    for (var si = 0; si < chessSpots.length; si++) {
      var sp = chessSpots[si], src = sp.kind ? tpl[sp.kind] : tpl[CHESS_KEYS[sp.tier]];
      if (!src) src = tpl[CHESS_KEYS[sp.tier]];
      if (!src) continue;
      var inst = src.clone(true);
      inst.traverse(function (o) {
        if (!o.isMesh) return;
        o.castShadow = true; o.receiveShadow = true;
        if (o.material && o.material.name === 'Faction') o.material = chessMatFor(o.material, sp.color, 1.0);
        else if (o.material && o.material.name === 'FactionBase') o.material = chessMatFor(o.material, sp.color, 0.62);
      });
      // 按所在地面坡度刚性倾斜（整枚棋子不弯）：上方向对齐地表法线
      var eC = 0.20;
      var cnx = (terrainY(sp.x - eC, sp.z) - terrainY(sp.x + eC, sp.z)) / (2 * eC);
      var cnz = (terrainY(sp.x, sp.z - eC) - terrainY(sp.x, sp.z + eC)) / (2 * eC);
      _cn.set(cnx, 1, cnz).normalize();
      inst.quaternion.setFromUnitVectors(_cUp, _cn);
      inst.position.set(sp.x, sp.y - 0.004, sp.z);
      inst.scale.setScalar(CHESS_SCALE);
      // 0.7.7 修复：3D 拾取点到兵棋模型时映射回军团真实所在格（城内军团不是城外展示格）
      inst.userData.chessTile = (sp.tile === undefined || sp.tile === null) ? -1 : sp.tile;
      inst.userData.chessArmyId = sp.armyId || null;
      inst.userData.chessColor = sp.color;
      chessGroup.add(inst);
    }
    if (typeof __retintChessForMode === 'function') {
      try { var __tcnt = __retintChessForMode(__mapMode); if (__modeInfo) __modeInfo.armyTinted = __tcnt; } catch (e) { }
    }
    chessActive = chessGroup.children.length > 0;
    group.add(chessGroup);
  }
  function attachChessModels() {
    if (!window.LCChessModels) return; // 无模型脚本：直接显示 bmArmies 里的旧版低模兵棋
    if (window.__LCChessTpl) { buildChessGroup(); return; }
    loadChessModels(function (ok) {
      if (typeof __dead !== 'undefined' && __dead) return;
      if (ok) buildChessGroup();
      // ok=false：保留 bmArmies 旧版低模兵棋（回退），不黑屏
    });
  }
  // ============ 地物：Blender GLB（base64 内嵌；按格放置，Ground 底座按地形着色，Faction 按国色）============
  var propSpots = [], propGroup = null, propMatCache = (window.__LCPropMatCache = window.__LCPropMatCache || {}), propActive = false, PROP_SCALE = 0.78;
  function propPrepHook(tpl) {
    tpl.traverse(function (o) {
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = true;
      var ms = Array.isArray(o.material) ? o.material : [o.material];
      for (var i = 0; i < ms.length; i++) { var m = ms[i]; if (m && m.name === 'Ground') { m.roughness = 0.95; m.metalness = 0; } }
    });
  }
  function loadPropModels(cb) {
    var W = window;
    if (W.__LCPropTpl) { if (cb) cb(true); return; }
    if (cb) (W.__LCPropCbs = W.__LCPropCbs || []).push(cb);
    if (W.__LCPropLoading) return;
    function finish(ok) {
      var cbs = W.__LCPropCbs || []; W.__LCPropCbs = [];
      for (var i = 0; i < cbs.length; i++) { try { cbs[i](!!ok); } catch (e) { console.error(e); } }
    }
    W.__LCPropFail = false;
    if (!THREE.GLTFLoader || !W.LCPropModels) { W.__LCPropFail = true; finish(false); return; }
    var keys = Object.keys(W.LCPropModels), left = keys.length, tpl = {}, failed = 0;
    if (!left) { finish(false); return; }
    W.__LCPropLoading = true;
    function done() {
      W.__LCPropLoading = false;
      if (failed) { W.__LCPropFail = true; finish(false); return; }
      W.__LCPropTpl = tpl; finish(true);
    }
    var loader = new THREE.GLTFLoader();
    keys.forEach(function (k) {
      try {
        loader.parse(b64ToArrayBuffer(W.LCPropModels[k]), '', function (gltf) {
          tpl[k] = gltf.scene; propPrepHook(gltf.scene);
          if (--left === 0) done();
        }, function (e) { failed++; console.warn('[prop] parse fail', k, e); if (--left === 0) done(); });
      } catch (e) { failed++; console.warn('[prop] load fail', k, e); if (--left === 0) done(); }
    });
  }
  function propMatFor(src, key, hex, mult) {
    if (propMatCache[key]) return propMatCache[key];
    var m = src.clone(), c = hexLin(hex);
    m.color.setRGB(c[0] * mult, c[1] * mult, c[2] * mult);
    m.metalness = 0; m.roughness = 0.72;
    propMatCache[key] = m; return m;
  }
  var propUp = new THREE.Vector3(0, 1, 0), propNormal = new THREE.Vector3(), propQA = new THREE.Quaternion(), propQY = new THREE.Quaternion();
  function buildPropGroup() {
    var tpl = window.__LCPropTpl || {};
    if (propGroup) { group.remove(propGroup); propGroup = null; }
    propGroup = new THREE.Group(); propGroup.name = 'propModels';
    for (var si = 0; si < propSpots.length; si++) {
      var sp = propSpots[si], src = tpl[sp.id]; if (!src) continue;
      var inst = src.clone(true), ghex = DEMO_PAL[sp.terrain] || '#7f9860';
      inst.traverse(function (o) {
        if (!o.isMesh) return;
        o.castShadow = true; o.receiveShadow = true;
        var wasArr = Array.isArray(o.material);
        var mats = wasArr ? o.material.slice() : [o.material], changed = false;
        for (var i = 0; i < mats.length; i++) {
          var m = mats[i]; if (!m) continue;
          if (m.name === 'Ground') { mats[i] = propMatFor(m, 'G|' + ghex, ghex, 1.0); changed = true; }
          else if (m.name === 'Faction') { mats[i] = propMatFor(m, 'F|' + sp.color, sp.color, 1.0); changed = true; }
        }
        if (changed) o.material = wasArr ? mats : mats[0];
      });
      inst.position.set(sp.x, sp.y, sp.z);
      inst.quaternion.setFromAxisAngle(propUp, sp.rot || 0);
      inst.scale.setScalar(PROP_SCALE);
      propGroup.add(inst);
      inst.updateMatrixWorld(true);
      // 顶点级贴地：每个顶点按所在 xz 的真实地表高度抬/压（相对格心），让整块地物随曲面弯下去贴住地面
      var baseY = terrainY(sp.x, sp.z);
      inst.traverse(function (o) {
        if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
        var geo = o.geometry.clone(); o.geometry = geo;
        var pos = geo.attributes.position, v = new THREE.Vector3();
        for (var vi = 0; vi < pos.count; vi++) {
          v.fromBufferAttribute(pos, vi); o.localToWorld(v);
          var dy = terrainY(v.x, v.z) - baseY;
          if (dy > 0.34) dy = 0.34; else if (dy < -0.34) dy = -0.34;
          v.y += dy; o.worldToLocal(v);
          pos.setXYZ(vi, v.x, v.y, v.z);
        }
        pos.needsUpdate = true;
        geo.computeVertexNormals();
        geo.computeBoundingSphere();
      });
    }
    propActive = propGroup.children.length > 0;
    group.add(propGroup);
  }
  function attachPropModels() {
    if (!window.LCPropModels) return;
    if (window.__LCPropTpl) { buildPropGroup(); return; }
    loadPropModels(function (ok) {
      if (typeof __dead !== 'undefined' && __dead) return;
      if (ok) buildPropGroup();
    });
  }
  // ============ 0.7.16 世界奇观：6 座 GLB（gzip+base64 内嵌；占格摆放，faction 材质按国色） ============
  var wonderSpots = [], wonderGroup = null, wonderMatCache = (window.__LCWonderMatCache = window.__LCWonderMatCache || {});
  var WONDER_SCALE = { pyramid: 0.90, gardens: 0.90, great_wall: 0.90, library: 0.90, canal: 0.82, lighthouse: 0.90 };
  function gunzipB64(b64, cb) {
    var done = false;
    function fin(v) { if (done) return; done = true; cb(v); }
    try {
      if (typeof DecompressionStream === 'undefined') { fin(null); return; }
      var raw = b64ToArrayBuffer(b64);
      var stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'));
      new Response(stream).arrayBuffer().then(fin, function () { fin(null); });
    } catch (e) { fin(null); }
  }
  function wonderPrepHook(tpl) {
    tpl.traverse(function (o) {
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = true;
    });
  }
  function loadWonderModels(cb) {
    var W = window;
    if (W.__LCWonderTpl) { if (cb) cb(true); return; }
    if (cb) (W.__LCWonderCbs = W.__LCWonderCbs || []).push(cb);
    if (W.__LCWonderLoading) return;
    function finish(ok) {
      var cbs = W.__LCWonderCbs || []; W.__LCWonderCbs = [];
      for (var i = 0; i < cbs.length; i++) { try { cbs[i](!!ok); } catch (e) { console.error(e); } }
    }
    W.__LCWonderFail = false;
    if (!THREE.GLTFLoader || !W.LCWonderModelsGz) { W.__LCWonderFail = true; finish(false); return; }
    var keys = Object.keys(W.LCWonderModelsGz), left = keys.length, tpl = {}, failed = 0;
    if (!left) { finish(false); return; }
    W.__LCWonderLoading = true;
    function done() {
      W.__LCWonderLoading = false;
      if (failed) { W.__LCWonderFail = true; finish(false); return; }
      W.__LCWonderTpl = tpl; finish(true);
    }
    var loader = new THREE.GLTFLoader();
    keys.forEach(function (k) {
      gunzipB64(W.LCWonderModelsGz[k], function (buf) {
        if (!buf) { failed++; console.warn('[wonder] gunzip fail', k); if (--left === 0) done(); return; }
        try {
          loader.parse(buf, '', function (gltf) {
            tpl[k] = gltf.scene; wonderPrepHook(gltf.scene);
            if (--left === 0) done();
          }, function (e) { failed++; console.warn('[wonder] parse fail', k, e); if (--left === 0) done(); });
        } catch (e) { failed++; console.warn('[wonder] load fail', k, e); if (--left === 0) done(); }
      });
    });
  }
  function buildWonderGroup() {
    var tpl = window.__LCWonderTpl || {};
    if (wonderGroup) { group.remove(wonderGroup); wonderGroup = null; }
    wonderGroup = new THREE.Group(); wonderGroup.name = 'wonderModels';
    for (var si = 0; si < wonderSpots.length; si++) {
      var sp = wonderSpots[si], src = tpl[sp.id]; if (!src) continue;
      var inst = src.clone(true);
      var ccol = (st.civs[sp.owner] && st.civs[sp.owner].color) || '#c9a25a', cc = hexLin(ccol);
      inst.traverse(function (o) {
        if (!o.isMesh) return;
        o.castShadow = true; o.receiveShadow = true;
        var wasArr = Array.isArray(o.material), mats = wasArr ? o.material.slice() : [o.material], changed = false;
        for (var i = 0; i < mats.length; i++) {
          var m = mats[i]; if (!m) continue;
          if (m.name === 'faction') {
            var mk = sp.id + '|' + ccol;
            if (!wonderMatCache[mk]) { var nm = m.clone(); nm.color.setRGB(cc[0], cc[1], cc[2]); wonderMatCache[mk] = nm; }
            mats[i] = wonderMatCache[mk]; changed = true;
          }
        }
        if (changed) o.material = wasArr ? mats : mats[0];
      });
      inst.position.set(sp.x, sp.y, sp.z);
      inst.rotation.y = sp.rot || 0;
      inst.scale.setScalar(WONDER_SCALE[sp.id] || 0.90);
      wonderGroup.add(inst);
    }
    group.add(wonderGroup);
  }
  function attachWonderModels() {
    if (!window.LCWonderModelsGz) return;
    if (!wonderSpots.length) return; // 没有已建成奇观时不加载 6 个 GLB（首次建成后重建场景再加载）
    if (window.__LCWonderTpl) { buildWonderGroup(); return; }
    loadWonderModels(function (ok) {
      if (typeof __dead !== 'undefined' && __dead) return;
      if (ok) buildWonderGroup();
    });
  }
  if (LC.Map3D) LC.Map3D._wonderInfo = function () {
    var scr = [], rr = renderer.domElement.getBoundingClientRect(), vv = new THREE.Vector3();
    for (var wi = 0; wi < wonderSpots.length; wi++) {
      var sp = wonderSpots[wi]; vv.set(sp.x, sp.y + 0.35, sp.z).project(camera);
      scr.push([rr.left + (vv.x * 0.5 + 0.5) * rr.width, rr.top + (-vv.y * 0.5 + 0.5) * rr.height]);
    }
    return { fail: !!window.__LCWonderFail, loading: !!window.__LCWonderLoading, tpl: Object.keys(window.__LCWonderTpl || {}),
      spots: wonderSpots.length, built: wonderGroup ? wonderGroup.children.length : 0, screen: scr };
  };
  // 测试/诊断：把某个格子的格心投影到屏幕坐标（3D 拾取排查用）
  if (LC.Map3D) LC.Map3D._projTile = function (ti, dy) {
    var t = st.tiles[ti]; if (!t) return null;
    var c = centerOf(t), v = new THREE.Vector3(c.x, Math.max(terrainY(c.x, c.z), WATER_Y) + (dy === undefined ? 0.12 : dy), c.z).project(camera);
    var rr = renderer.domElement.getBoundingClientRect();
    return [rr.left + (v.x * 0.5 + 0.5) * rr.width, rr.top + (-v.y * 0.5 + 0.5) * rr.height, v.z];
  };
  // 测试/诊断：低模（GLB 加载中/失败）军团棋子的屏幕位置
  if (LC.Map3D) LC.Map3D._armyInfo = function () {
    var rr = renderer.domElement.getBoundingClientRect(), vv = new THREE.Vector3(), out = [];
    for (var ai = 0; ai < armyEntries.length; ai++) {
      var ae = armyEntries[ai]; if (!ae || !ae.real || ae.px === undefined) continue;
      vv.set(ae.px, ae.py + 0.45, ae.pz).project(camera);
      out.push({ tile: ae.tile, disp: ae.dispTile, x: rr.left + (vv.x * 0.5 + 0.5) * rr.width, y: rr.top + (-vv.y * 0.5 + 0.5) * rr.height, z: vv.z });
    }
    return out;
  };
  // 测试/诊断：城上守军圆牌的屏幕位置
  if (LC.Map3D) LC.Map3D._garrisonInfo = function () {
    var rr = renderer.domElement.getBoundingClientRect(), v = new THREE.Vector3(), out = [];
    if (garrisonGroup) for (var gi = 0; gi < garrisonGroup.children.length; gi++) {
      var gh = garrisonGroup.children[gi]; v.copy(gh.position).project(camera);
      out.push({ tile: gh.userData.garrisonTile, owner: gh.userData.owner, count: gh.userData.count,
        icon: gh.userData.icon, mil: gh.userData.mil, settlers: gh.userData.settlers, engineers: gh.userData.engineers,
        x: rr.left + (v.x * 0.5 + 0.5) * rr.width, y: rr.top + (-v.y * 0.5 + 0.5) * rr.height, z: v.z, visible: gh.visible && garrisonGroup.visible });
    }
    return out;
  };
  function addArmyPiece(bm, cx, cz, baseY, sc, civCol, count) {
    var ivory = hexLin('#efe6cf'), ivoryD = hexLin('#c7b89d'), dark = hexLin('#292621'), gold = hexLin('#d8b35f');
    var cnt = count || 1;
    var tier = cnt >= 9 ? 3 : (cnt >= 6 ? 2 : (cnt >= 3 ? 1 : 0));
    var s = sc * [0.82, 0.98, 1.08, 1.22][tier], rot = PEAK_ROT;
    function ringX(x, z, y, r, n, off) { return ring(x, z, y, r, n, rot + (off || 0), 0.02); }
    function ringAt(y, r, n, off) { return ringX(cx, cz, y, r, n, off); }
    function capAt(R, col) { var c = ringCenter(R); for (var i = 0; i < R.length; i++) bm.tri(R[i], R[(i + 1) % R.length], c, col); }
    function quads(A, B, col, n) { for (var i = 0; i < n; i++) { var j = (i + 1) % n; bm.quad(A[i], A[j], B[j], B[i], col); } }
    function prism(y0, r0, y1, r1, n, col, off) {
      var A = ringAt(y0, r0, n, off), B = ringAt(y1, r1, n, off);
      quads(A, B, col, n); return B;
    }
    // 十二边底座 + 领圈（金环只在高级单位）
    var baseTop = prism(baseY, 0.35 * s, baseY + 0.09 * s, 0.31 * s, 12, tint(civCol, 0.68), 0);
    capAt(baseTop, tint(civCol, 0.86));
    var collar = prism(baseY + 0.09 * s, 0.305 * s, baseY + 0.145 * s, 0.24 * s, 12, tier >= 2 ? tint(gold, 0.9) : ivoryD, 0);
    capAt(collar, tier >= 2 ? tint(gold, 0.95) : ivory);
    var y = baseY + 0.145 * s;
    if (tier === 0) {
      // 兵卒：细腰纺锤 + 八面体头
      prism(y, 0.16 * s, y + 0.14 * s, 0.10 * s, 8, ivory, 0.2);
      prism(y + 0.14 * s, 0.10 * s, y + 0.34 * s, 0.155 * s, 8, ivory, 0.2);
      var nt = prism(y + 0.34 * s, 0.155 * s, y + 0.44 * s, 0.07 * s, 8, ivory, 0.2); capAt(nt, ivory);
      var h0 = ringAt(y + 0.44 * s, 0.085 * s, 8, 0.1), h1 = ringAt(y + 0.52 * s, 0.125 * s, 8, 0.1), h2 = ringAt(y + 0.60 * s, 0.07 * s, 8, 0.1);
      quads(h0, h1, tint(ivory, 0.97), 8); quads(h1, h2, ivory, 8);
      var hap = [cx, y + 0.68 * s, cz]; for (var i = 0; i < 8; i++) bm.tri(h2[i], h2[(i + 1) % 8], hap, ivory);
    } else if (tier === 1) {
      // 城堡：塔身 + 垛口 + 国色旗
      prism(y, 0.17 * s, y + 0.08 * s, 0.20 * s, 8, ivory, 0.2);
      prism(y + 0.08 * s, 0.20 * s, y + 0.48 * s, 0.175 * s, 8, ivory, 0.2);
      var tr = prism(y + 0.48 * s, 0.175 * s, y + 0.56 * s, 0.245 * s, 8, ivoryD, 0.2); capAt(tr, ivory);
      for (var ci = 0; ci < 4; ci++) {
        var a = rot + ci * Math.PI / 2, bx = cx + Math.cos(a) * 0.165 * s, bz = cz + Math.sin(a) * 0.165 * s;
        var cr0 = ringX(bx, bz, y + 0.56 * s, 0.058 * s, 4, 0.4), cr1 = ringX(bx, bz, y + 0.66 * s, 0.052 * s, 4, 0.4);
        quads(cr0, cr1, ivory, 4); capAt(cr1, ivoryD);
      }
      prism(y + 0.56 * s, 0.014 * s, y + 0.95 * s, 0.011 * s, 4, dark, 0);
      bm.tri([cx, y + 0.95 * s, cz], [cx + 0.26 * s, y + 0.86 * s, cz], [cx, y + 0.78 * s, cz], civCol);
    } else if (tier === 2) {
      // 主教：细长身 + 分瓣法冠
      prism(y, 0.17 * s, y + 0.12 * s, 0.12 * s, 8, ivory, 0.2);
      prism(y + 0.12 * s, 0.12 * s, y + 0.46 * s, 0.145 * s, 8, ivory, 0.2);
      prism(y + 0.46 * s, 0.145 * s, y + 0.58 * s, 0.09 * s, 8, ivoryD, 0.2);
      var m0 = ringAt(y + 0.58 * s, 0.12 * s, 8, 0.2), m1 = ringAt(y + 0.72 * s, 0.19 * s, 8, 0.2), m2 = ringAt(y + 0.88 * s, 0.07 * s, 8, 0.2);
      quads(m0, m1, tint(ivory, 0.97), 8); quads(m1, m2, tint(ivory, 1.02), 8);
      var map = [cx, y + 1.0 * s, cz]; for (i = 0; i < 8; i++) bm.tri(m2[i], m2[(i + 1) % 8], map, ivory);
      var gb = prism(y + 0.58 * s, 0.125 * s, y + 0.63 * s, 0.165 * s, 8, tint(gold, 0.9), 0.2);
      var o0 = ringAt(y + 1.0 * s, 0.035 * s, 6, 0), o1 = ringAt(y + 1.05 * s, 0.055 * s, 6, 0);
      quads(o0, o1, gold, 6); var oc = ringCenter(o1); for (i = 0; i < 6; i++) bm.tri(o1[i], o1[(i + 1) % 6], [cx, y + 1.11 * s, cz], gold);
    } else {
      // 国王：高身 + 六尖王冠 + 宝珠 + 长旗
      prism(y, 0.19 * s, y + 0.10 * s, 0.14 * s, 8, ivory, 0.2);
      prism(y + 0.10 * s, 0.14 * s, y + 0.52 * s, 0.16 * s, 8, ivory, 0.2);
      prism(y + 0.52 * s, 0.16 * s, y + 0.60 * s, 0.115 * s, 8, ivoryD, 0.2);
      var crown = prism(y + 0.60 * s, 0.15 * s, y + 0.70 * s, 0.23 * s, 8, gold, 0.2); capAt(crown, tint(gold, 0.95));
      for (var ki = 0; ki < 6; ki++) {
        var ka = rot + ki * Math.PI / 3, kx = cx + Math.cos(ka) * 0.21 * s, kz = cz + Math.sin(ka) * 0.21 * s;
        var kr0 = ringX(kx, kz, y + 0.70 * s, 0.05 * s, 4, ka), kr1 = ringX(kx, kz, y + 0.82 * s, 0.022 * s, 4, ka);
        quads(kr0, kr1, gold, 4); var kap = [kx, y + 0.93 * s, kz]; for (i = 0; i < 4; i++) bm.tri(kr1[i], kr1[(i + 1) % 4], kap, gold);
      }
      var ob0 = ringAt(y + 0.72 * s, 0.045 * s, 6, 0), ob1 = ringAt(y + 0.78 * s, 0.07 * s, 6, 0);
      quads(ob0, ob1, tint(gold, 1.03), 6); var obc = ringCenter(ob1); for (i = 0; i < 6; i++) bm.tri(ob1[i], ob1[(i + 1) % 6], [cx, y + 0.86 * s, cz], gold);
      prism(y + 0.70 * s, 0.015 * s, y + 1.18 * s, 0.012 * s, 4, dark, 0);
      bm.tri([cx, y + 1.18 * s, cz], [cx + 0.30 * s, y + 1.09 * s, cz], [cx, y + 1.0 * s, cz], civCol);
    }
  }
  function makeCanvasTex(w, h, draw) {
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    var g = cv.getContext('2d'); draw(g, w, h);
    var t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    return t;
  }
  function addFarSprite(tex, x, y, z, sw, sh) {
    var mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 1 });
    var sp = new THREE.Sprite(mat); sp.position.set(x, y, z); sp.scale.set(sw, sh, 1);
    farMats.push(mat); farGroup.add(sp); return sp;
  }

  // ---------- full map build v2: hex coastline + distinct sea / river ----------
  var t0 = performance.now();
  var counts = { cities: 0, mountains: 0, forests: 0, riverEdges: 0, tiles: region.length };
  var ownerCivs = {}, labelData = [];
  var bmMountain = new BlockMesh();
  var bmCities = new BlockMesh();
  var bmCityDetail = new BlockMesh();
  var bmArmies = new BlockMesh();
  var bmFields = new BlockMesh();
  var bmProps = new BlockMesh();
  var bmTrees = new BlockMesh();
  var bmDeco = new BlockMesh();
  var farGroup = new THREE.Group(), farMats = [];
  var waterTex = makeWaterTexture();
  var SEA_Y = 0.03;

  function smooth01(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
  function isSeaTile(t) { return t.terrain === 'ocean' || t.terrain === 'coast'; }
  function isRiverTile(t) { return t.terrain === 'river'; }
  function tileLandH(t) {
    if (isWater(t)) return -0.45;
    var v = Math.max(0, Math.min(1, (t.elev - 0.345) / 0.25));
    var h = 0.16 + v * 0.45;
    if (t.terrain === 'hills') h += 0.38;
    else if (t.terrain === 'plateau') h += 0.50;
    else if (t.terrain === 'mountain') h += 0.42;
    else if (t.terrain === 'forest' || t.terrain === 'woodland') h += 0.05;
    return h;
  }
  var DEMO_PAL = {
    grassland: '#7f9860', plains: '#9ea671', desert_plains: '#c6b381', desert: '#cebd90',
    tundra: '#a0aea7', forest: '#5d7f55', woodland: '#748c60', hills: '#9e916d',
    plateau: '#b6a98d', mountain: '#b2a998', pass: '#ad9776', marsh: '#6c8a7c'
  };

  var minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  var tilePts = region.map(function (t) {
    var c = centerOf(t);
    minX = Math.min(minX, c.x); maxX = Math.max(maxX, c.x);
    minZ = Math.min(minZ, c.z); maxZ = Math.max(maxZ, c.z);
    return {
      x: c.x, z: c.z, h: tileLandH(t), water: isWater(t), sea: isSeaTile(t), river: isRiverTile(t),
      col: hexLin(DEMO_PAL[t.terrain] || (LC.C.TERRAIN[t.terrain] || LC.C.TERRAIN.plains).color), t: t
    };
  });
  var X0 = minX - SQ3 * S * 0.5 - 1.2, X1 = maxX + SQ3 * S * 0.5 + 1.2;
  var Z0 = minZ - S - 1.2, Z1 = maxZ + S + 1.2;
  var cx0 = (X0 + X1) / 2, cz0 = (Z0 + Z1) / 2, bw = X1 - X0, bd = Z1 - Z0;

  var BK = 2.3, buckets = {};
  tilePts.forEach(function (p) {
    var key = Math.floor(p.x / BK) + ',' + Math.floor(p.z / BK);
    (buckets[key] = buckets[key] || []).push(p);
  });
  function nearbyTiles(x, z) {
    var bx = Math.floor(x / BK), bz = Math.floor(z / BK), out = [];
    for (var ix = bx - 2; ix <= bx + 2; ix++) for (var iz = bz - 2; iz <= bz + 2; iz++) {
      var arr = buckets[ix + ',' + iz];
      if (arr) for (var k = 0; k < arr.length; k++) out.push(arr[k]);
    }
    return out;
  }

  function sampleField(x, z) {
    var SH = 0, WH = 0, SC0 = 0, SC1 = 0, SC2 = 0, WC = 0, SW = 0, WW = 0, near = null, nd = 1e18;
    var md2 = 1e18;
    var hillW = 0, hillWS = 0;
    var list = nearbyTiles(x, z);
    for (var i = 0; i < list.length; i++) {
      var p = list[i], dx = x - p.x, dz = z - p.z, d2 = dx * dx + dz * dz;
      if (d2 < nd) { nd = d2; near = p; }
      if (p.t.terrain === 'mountain' && d2 < md2) md2 = d2;
      if (d2 > 16) continue;
      var gw = Math.exp(-d2 / (2 * 0.80 * 0.80));
      WW += gw; if (p.sea) SW += gw;
      if (!p.water) {
        var gh = Math.exp(-d2 / (2 * 0.95 * 0.95));
        SH += gh * p.h; WH += gh;
        var gc = Math.exp(-d2 / (2 * 1.15 * 1.15));
        SC0 += gc * p.col[0]; SC1 += gc * p.col[1]; SC2 += gc * p.col[2]; WC += gc;
        var ghs = Math.exp(-d2 / (2 * 1.10 * 1.10));
        hillW += ghs * (p.t.terrain === 'hills' ? 1 : (p.t.terrain === 'plateau' ? 0.8 : 0));
        hillWS += ghs;
      }
    }
    var hLand = WH > 0 ? SH / WH : 0.22;
    var col = WC > 0 ? [SC0 / WC, SC1 / WC, SC2 / WC] : [0.3, 0.35, 0.2];
    // 山体影响场：山脚/高原台肩随距离平滑下降
    var infl = 0;
    if (md2 < 1e17) infl = 1 - smooth01((Math.sqrt(md2) - 1.0 * S) / (2.6 * S));
    hLand += infl * 0.34;
    if (infl > 0.01) {
      var rock = hexLin('#c0af90'), ik = Math.min(0.45, infl * 0.5);
      col = [col[0] + (rock[0] - col[0]) * ik, col[1] + (rock[1] - col[1]) * ik, col[2] + (rock[2] - col[2]) * ik];
    }
    // 丘陵与山麓过渡：直接在连续高度场里叠起伏（不再摆独立小土包）
    var hillAvg = hillWS > 0 ? hillW / hillWS : 0;
    var u1 = 0.5 + 0.5 * Math.sin(x * 0.62 + z * 0.47 + 1.2);
    var u2 = 0.5 + 0.5 * Math.sin(x * 1.05 - z * 0.83 + 2.6);
    hLand += hillAvg * (0.25 + 0.80 * u1 + 0.35 * u2);
    hLand += infl * (1 - infl) * (0.22 + 0.25 * u2);
    if (hillAvg > 0.01) {
      var hl = hexLin('#9f9f6d'), hk = Math.min(0.42, hillAvg * 0.42);
      col = [col[0] + (hl[0] - col[0]) * hk, col[1] + (hl[1] - col[1]) * hk, col[2] + (hl[2] - col[2]) * hk];
      var shade = 0.93 + 0.12 * Math.max(0, u1 - 0.15);
      col = [col[0] * shade, col[1] * shade, col[2] * shade];
    }
    var w = WW > 0 ? SW / WW : 0;
    var k = smooth01((w - 0.36) / (0.74 - 0.36));
    // 海/湖是独立六角水面；陆地格不再随水遍度下沉，避免岸边出现灰白平片
    var h = hLand;
    if (near && near.river) h = Math.min(h, hLand - 0.10);
    if (k > 0.02) {
      var sand = hexLin('#dccba3'), sk = Math.min(0.55, k * 0.8);
      col = [col[0] + (sand[0] - col[0]) * sk, col[1] + (sand[1] - col[1]) * sk, col[2] + (sand[2] - col[2]) * sk];
    }
    return { h: h, col: col };
  }

  var STEP = 0.72;
  var NX = Math.max(8, Math.round(bw / STEP) + 1), NZ = Math.max(8, Math.round(bd / STEP) + 1);
  var DGX = bw / (NX - 1), DGZ = bd / (NZ - 1);
  var HG = [], CG = [];
  for (var iz = 0; iz < NZ; iz++) {
    HG[iz] = []; CG[iz] = [];
    for (var ix = 0; ix < NX; ix++) {
      var f = sampleField(X0 + DGX * ix, Z0 + DGZ * iz);
      HG[iz][ix] = f.h; CG[iz][ix] = f.col;
    }
  }
  function terrainY(x, z) {
    var fx = (x - X0) / DGX, fz = (z - Z0) / DGZ;
    var ix = Math.floor(fx), iz = Math.floor(fz);
    if (ix < 0 || iz < 0 || ix >= NX - 1 || iz >= NZ - 1) return -0.12;
    var tx = fx - ix, tz = fz - iz;
    var hA = HG[iz][ix], hB = HG[iz][ix + 1], hC = HG[iz + 1][ix], hD = HG[iz + 1][ix + 1];
    if ((ix + iz) % 2 === 0) {
      if (tz <= tx) return hA + (hB - hA) * tx + (hD - hB) * tz;
      return hA + (hD - hC) * tx + (hC - hA) * tz;
    }
    if (tx + tz <= 1) return hA + (hB - hA) * tx + (hC - hA) * tz;
    return hB + (hD - hB) * tz + (hC - hD) * (1 - tx);
  }
  function tileAtWorld(x, z) {
    var rr = Math.round(z / (1.5 * S));
    var q0 = Math.round(x / (SQ3 * S) - 0.5 * (rr & 1));
    var best = null, bd = 1e9;
    for (var dr = -1; dr <= 1; dr++) {
      var r = rr + dr; if (r < 0 || r >= st.rows) continue;
      for (var dq = -1; dq <= 1; dq++) {
        var q = q0 + dq; if (q < 0 || q >= st.cols) continue;
        var t = st.tiles[r * st.cols + q]; if (!t) continue;
        var c = centerOf(t), dx = x - c.x, dz = z - c.z, d = dx * dx + dz * dz;
        if (d < bd) { bd = d; best = t; }
      }
    }
    return best;
  }
  function waterAt(x, z) { var t = tileAtWorld(x, z); return !t || isWater(t); }
  function terrainColorAt(x, z) {
    var fx = (x - X0) / DGX, fz = (z - Z0) / DGZ;
    var ix = Math.floor(fx), iz = Math.floor(fz);
    if (ix < 0 || iz < 0 || ix >= NX - 1 || iz >= NZ - 1) return [0.3, 0.35, 0.2];
    var tx = fx - ix, tz = fz - iz;
    var A = CG[iz][ix], B = CG[iz][ix + 1], C = CG[iz + 1][ix], D = CG[iz + 1][ix + 1];
    function lerp(a, b, t) { return a + (b - a) * t; }
    if ((ix + iz) % 2 === 0) {
      if (tz <= tx) return [lerp(lerp(A[0], B[0], tx), D[0], tz), lerp(lerp(A[1], B[1], tx), D[1], tz), lerp(lerp(A[2], B[2], tx), D[2], tz)];
      return [lerp(lerp(A[0], C[0], tz), D[0], tx), lerp(lerp(A[1], C[1], tz), D[1], tx), lerp(lerp(A[2], C[2], tz), D[2], tx)];
    }
    if (tx + tz <= 1) return [lerp(lerp(A[0], B[0], tx), C[0], tz), lerp(lerp(A[1], B[1], tx), C[1], tz), lerp(lerp(A[2], B[2], tx), C[2], tz)];
    var u = 1 - tx;
    return [lerp(lerp(B[0], D[0], tz), C[0], u), lerp(lerp(B[1], D[1], tz), C[1], u), lerp(lerp(B[2], D[2], tz), C[2], u)];
  }

  // 六角对齐的陆地网格 + 平顶海面六角 + 河面 + 岸壁
  var bmTer = new BlockMesh();
  var bmSea = new BlockMesh();
  var bmCoast = new BlockMesh();
  var bmLake = new BlockMesh();
  var bmFall = new BlockMesh();
  var riverPos2 = [], riverUV2 = [], bankPos = [];
  var waterEdges = [], gridEdges = [];

  function ring12(cx, cz, hFn, cFn) {
    var pts = [];
    for (var k = 0; k < 6; k++) {
      var a1 = Math.PI / 6 + k * Math.PI / 3, a2 = Math.PI / 3 + k * Math.PI / 3;
      var x1 = cx + Math.cos(a1) * S, z1 = cz + Math.sin(a1) * S;
      var x2 = cx + Math.cos(a2) * S * 0.8660254, z2 = cz + Math.sin(a2) * S * 0.8660254;
      pts.push({ x: x1, z: z1, h: hFn(x1, z1), c: cFn(x1, z1) });
      pts.push({ x: x2, z: z2, h: hFn(x2, z2), c: cFn(x2, z2) });
    }
    return pts;
  }

  // MAIN TILE LOOP: land hex mesh / sea hex mesh / river hex mesh
  // 河格分类：河网鼓包（≥3 个河邻格）或不通海的河段 → 湖（浅海色、不流动）
  var riverDeg = {}, lakeSet = {};
  region.forEach(function (t) {
    if (!isRiverTile(t)) return;
    var nbs = LC.Map.neighbors(st, t.q, t.r), deg = 0;
    for (var k = 0; k < nbs.length; k++) {
      var nt = st.tiles[nbs[k]];
      if (nt && nt.terrain === 'river') deg++;
    }
    riverDeg[t.i] = deg;
    if (deg >= 3) lakeSet[t.i] = 1;
  });
  (function () {
    var seen = {};
    region.forEach(function (t) {
      if (!isRiverTile(t) || seen[t.i]) return;
      var stack = [t], comp = [], touchesSea = false;
      seen[t.i] = 1;
      while (stack.length) {
        var cur = stack.pop(); comp.push(cur);
        var nbs = LC.Map.neighbors(st, cur.q, cur.r);
        for (var k = 0; k < nbs.length; k++) {
          var nt = st.tiles[nbs[k]];
          if (!nt) continue;
          if (isSeaTile(nt)) touchesSea = true;
          else if (isRiverTile(nt) && !seen[nt.i]) { seen[nt.i] = 1; stack.push(nt); }
        }
      }
      if (!touchesSea) comp.forEach(function (x) { lakeSet[x.i] = 1; });
    });
  })();

  // 海/湖/大陆架分层：不与边界连通的 ocean/coast = 湖；连海的水体按到陆地距离分
  // 0~1 格泻湖浅滩、2~3 格大陆架、4~6 格陆坡、>6 格深海
  var seaColMap = {};
  var seaTiles = region.filter(isSeaTile);
  var seaSeen = {}, seaComps = [];
  seaTiles.forEach(function (t) {
    if (seaSeen[t.i]) return;
    var stack = [t], comp = [], touchesEdge = false;
    seaSeen[t.i] = 1;
    while (stack.length) {
      var cur = stack.pop(); comp.push(cur);
      if (cur.q === 0 || cur.q === st.cols - 1 || cur.r === 0 || cur.r === st.rows - 1) touchesEdge = true;
      var nbs = LC.Map.neighbors(st, cur.q, cur.r);
      for (var k = 0; k < nbs.length; k++) {
        var nt = st.tiles[nbs[k]];
        if (nt && isSeaTile(nt) && !seaSeen[nt.i]) { seaSeen[nt.i] = 1; stack.push(nt); }
      }
    }
    seaComps.push({ comp: comp, touchesEdge: touchesEdge });
  });
  var lakeSea = {};
  seaComps.forEach(function (c) { if (!c.touchesEdge) c.comp.forEach(function (t) { lakeSea[t.i] = 1; }); });
  var seaDist = {}, bfs = [];
  seaTiles.forEach(function (t) {
    if (lakeSea[t.i]) return;
    var nbs = LC.Map.neighbors(st, t.q, t.r), nearLand = false;
    for (var k = 0; k < nbs.length; k++) {
      var nt = st.tiles[nbs[k]];
      if (nt && !isSeaTile(nt)) { nearLand = true; break; }
    }
    if (nearLand) { seaDist[t.i] = 0; bfs.push(t.i); }
  });
  for (var bq = 0; bq < bfs.length; bq++) {
    var bti = bfs[bq], bt = st.tiles[bti], bdist = seaDist[bti];
    var bnbs = LC.Map.neighbors(st, bt.q, bt.r);
    for (var bk = 0; bk < bnbs.length; bk++) {
      var bnt = st.tiles[bnbs[bk]];
      if (!bnt || !isSeaTile(bnt) || lakeSea[bnt.i] || seaDist[bnt.i] !== undefined) continue;
      seaDist[bnt.i] = bdist + 1; bfs.push(bnt.i);
    }
  }
  seaTiles.forEach(function (t) {
    var hex;
    if (lakeSea[t.i]) hex = '#67b6cf';
    else {
      var d = seaDist[t.i] === undefined ? 99 : seaDist[t.i];
      if (t.terrain === 'coast') hex = '#7cc6d6';
      else if (d <= 1) hex = '#5aa9c8';
      else if (d <= 2) hex = '#3d84a8';
      else hex = '#1b4568';
    }
    seaColMap[t.i] = hexLin(hex);
  });

  region.forEach(function (t) {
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
    if (isSeaTile(t)) {
      var baseCol = seaColMap[t.i] || hexLin(t.terrain === 'ocean' ? '#1f4d72' : '#5aa9c8');
      var cs = [];
      for (var k = 0; k < 6; k++) { var cc = cornerOf(c.x, c.z, k); cs.push([cc[0], SEA_Y, cc[1]]); }
      for (k = 0; k < 6; k++) bmSea.tri([c.x, SEA_Y, c.z], cs[k], cs[(k + 1) % 6], tint(baseCol, 0.93 + rng() * 0.12));
      for (k = 0; k < 6; k++) {
        var a = cornerOf(c.x, c.z, k), b = cornerOf(c.x, c.z, (k + 1) % 6);
        waterEdges.push(a[0], SEA_Y + 0.012, a[1], b[0], SEA_Y + 0.012, b[1]);
      }
      return;
    }
    if (isRiverTile(t)) {
      // 河面与陆格共用同一高度函数 → 共边顶点高度一致，不再露缝
      var rh = function (x, z) { return Math.max(SEA_Y + 0.015, terrainY(x, z)); };
      var rp = ring12(c.x, c.z, rh, terrainColorAt);
      var ctrH = rh(c.x, c.z);
      function pushR(x, h, z) { riverPos2.push(x, h, z); riverUV2.push(x / 2.8, z / 2.8); }
      var isLake = !!lakeSet[t.i];
      var lakeCol = hexLin('#5aa9c8');
      for (var i = 0; i < 12; i++) {
        var q1 = rp[i], q2 = rp[(i + 1) % 12];
        if (isLake) {
          bmLake.tri([c.x, ctrH, c.z], [q1.x, q1.h, q1.z], [q2.x, q2.h, q2.z], tint(lakeCol, 0.93 + rng() * 0.10));
        } else {
          pushR(c.x, ctrH, c.z); pushR(q1.x, q1.h, q1.z); pushR(q2.x, q2.h, q2.z);
        }
      }
      for (i = 0; i < 6; i++) {
        var ca = rp[i * 2], cb = rp[(i * 2 + 2) % 12];
        waterEdges.push(ca.x, ca.h + 0.02, ca.z, cb.x, cb.h + 0.02, cb.z);
      }
      return;
    }
    // land tile: 12-sided fan mesh, heights/colours sampled from continuous fields (shared vertices → seamless)
    function lh(x, z) { return Math.max(SEA_Y + 0.015, terrainY(x, z)); }
    var lp = ring12(c.x, c.z, lh, terrainColorAt);
    var centerH = Math.max(SEA_Y + 0.015, terrainY(c.x, c.z));
    var centerC = terrainColorAt(c.x, c.z);
    var ctr = [c.x, centerH, c.z];
    for (var j = 0; j < 12; j++) {
      var p1 = lp[j], p2 = lp[(j + 1) % 12];
      var col = [
        (centerC[0] + p1.c[0] + p2.c[0]) / 3,
        (centerC[1] + p1.c[1] + p2.c[1]) / 3,
        (centerC[2] + p1.c[2] + p2.c[2]) / 3
      ];
      var hh = (centerH + p1.h + p2.h) / 3;
      var m = (0.90 + Math.max(0, Math.min(0.12, hh * 0.06))) * (0.95 + rng() * 0.08);
      bmTer.tri(ctr, [p1.x, p1.h, p1.z], [p2.x, p2.h, p2.z], tint(col, m));
    }
    for (var k2 = 0; k2 < 6; k2++) {
      var c1 = lp[k2 * 2], cm = lp[k2 * 2 + 1], c2 = lp[(k2 * 2 + 2) % 12];
      gridEdges.push(c1.x, c1.h + 0.025, c1.z, cm.x, cm.h + 0.025, cm.z,
                     cm.x, cm.h + 0.025, cm.z, c2.x, c2.h + 0.025, c2.z);
    }
  });

  // coast walls: land tile edges next to sea → vertical sandy wall down to sea level
  region.forEach(function (t) {
    if (isSeaTile(t) || isRiverTile(t)) return;
    if (!__tileSeen(t.i)) return;
    var c = centerOf(t);
    var nbs = LC.Map.neighbors(st, t.q, t.r);
    for (var ni = 0; ni < nbs.length; ni++) {
      var nt = st.tiles[nbs[ni]];
      if (!nt || !isSeaTile(nt)) continue;
      var nc = centerOf(nt);
      var ang = Math.atan2(nc.z - c.z, nc.x - c.x) * 180 / Math.PI;
      var k = Math.round((ang - 60) / 60); k = ((k % 6) + 6) % 6;
      var a = cornerOf(c.x, c.z, k), b = cornerOf(c.x, c.z, (k + 1) % 6);
      var mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      var ah = Math.max(SEA_Y + 0.015, terrainY(a[0], a[1]));
      var mh = Math.max(SEA_Y + 0.015, terrainY(mx, mz));
      var bh = Math.max(SEA_Y + 0.015, terrainY(b[0], b[1]));
      var tc = terrainColorAt(mx, mz);
      var wallCol = mixC(tc, hexLin('#cdbb90'), 0.45);
      var bot = SEA_Y - 0.02;
      bmCoast.quad([a[0], ah, a[1]], [mx, mh, mz], [mx, bot, mz], [a[0], bot, a[1]], wallCol);
      bmCoast.quad([mx, mh, mz], [b[0], bh, b[1]], [b[0], bot, b[1]], [mx, bot, mz], wallCol);
    }
  });

  // 河/湖入海口的落差墙：河面比海面高时补齐
  region.forEach(function (t) {
    if (!isRiverTile(t)) return;
    if (!__tileSeen(t.i)) return;
    var c = centerOf(t), nbs = LC.Map.neighbors(st, t.q, t.r);
    for (var ni = 0; ni < nbs.length; ni++) {
      var nt = st.tiles[nbs[ni]];
      if (!nt || !isSeaTile(nt)) continue;
      var nc = centerOf(nt);
      var ang = Math.atan2(nc.z - c.z, nc.x - c.x) * 180 / Math.PI;
      var k = Math.round((ang - 60) / 60); k = ((k % 6) + 6) % 6;
      var a = cornerOf(c.x, c.z, k), b = cornerOf(c.x, c.z, (k + 1) % 6);
      var mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      var ah = Math.max(SEA_Y + 0.015, terrainY(a[0], a[1]));
      var mh = Math.max(SEA_Y + 0.015, terrainY(mx, mz));
      var bh = Math.max(SEA_Y + 0.015, terrainY(b[0], b[1]));
      var bot = SEA_Y - 0.02, col = hexLin('#4d94b8');
      bmCoast.quad([a[0], ah, a[1]], [mx, mh, mz], [mx, bot, mz], [a[0], bot, a[1]], col);
      bmCoast.quad([mx, mh, mz], [b[0], bh, b[1]], [b[0], bot, b[1]], [mx, bot, mz], col);
    }
  });

  // big river banks
  region.forEach(function (t) {
    if (t.terrain !== 'river') return;
    if (!__tileSeen(t.i)) return;
    var c = centerOf(t), nbs = LC.Map.neighbors(st, t.q, t.r);
    for (var ni = 0; ni < nbs.length; ni++) {
      var nt = st.tiles[nbs[ni]];
      if (nt && nt.terrain === 'river') continue;
      if (!nt) continue;
      var nc = centerOf(nt);
      var ang = Math.atan2(nc.z - c.z, nc.x - c.x) * 180 / Math.PI;
      var ke = Math.round((ang - 60) / 60); ke = ((ke % 6) + 6) % 6;
      var a = cornerOf(c.x, c.z, ke), b = cornerOf(c.x, c.z, (ke + 1) % 6);
      var prevB = null;
      for (var s = 0; s <= 4; s++) {
        var tt = s / 4, x0 = a[0] + (b[0] - a[0]) * tt, z0 = a[1] + (b[1] - a[1]) * tt;
        var pb = [x0, Math.max(SEA_Y + 0.02, terrainY(x0, z0)) + 0.03, z0];
        if (prevB) bankPos.push(prevB[0], prevB[1], prevB[2], pb[0], pb[1], pb[2]);
        prevB = pb;
      }
    }
  });

  // territory overlay (skip sea + river)
  var terPos = [], terCol = [];
  function overlayTri(a, b, c, col) {
    terPos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    terCol.push(col[0], col[1], col[2], col[0], col[1], col[2], col[0], col[1], col[2]);
  }
  function midO(a, b) { var mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2; return [mx, terrainY(mx, mz) + 0.055, mz]; }
  function subOverlay(a, b, c, depth, col) {
    if (depth <= 0) { overlayTri(a, b, c, col); return; }
    var mab = midO(a, b), mbc = midO(b, c), mca = midO(c, a);
    subOverlay(a, mab, mca, depth - 1, col);
    subOverlay(mab, b, mbc, depth - 1, col);
    subOverlay(mca, mbc, c, depth - 1, col);
    subOverlay(mab, mbc, mca, depth - 1, col);
  }
  region.forEach(function (t) {
    if (t.owner === null || t.owner === undefined || isWater(t)) return;
    if (!__tileSeen(t.i)) return;
    ownerCivs[t.owner] = 1;
    if (isWater(t)) return;
    var civ = st.civs[t.owner]; if (!civ) return;
    var col = hexLin(civ.color), c = centerOf(t), cs = [];
    for (var k = 0; k < 6; k++) { var cc = cornerOf(c.x, c.z, k); cs.push([cc[0], Math.max(SEA_Y + 0.015, terrainY(cc[0], cc[1])) + 0.055, cc[1]]); }
    var ctr = [c.x, Math.max(SEA_Y + 0.015, terrainY(c.x, c.z)) + 0.055, c.z];
    for (k = 0; k < 6; k++) subOverlay(ctr, cs[k], cs[(k + 1) % 6], 2, col);
  });

  // city borders
  var borderPos = [];
  region.forEach(function (t) {
    if (t.cityId === null || t.cityId === undefined) return;
    if (!__tileSeen(t.i)) return;
    var c = centerOf(t), nbs = LC.Map.neighbors(st, t.q, t.r);
    for (var ni = 0; ni < nbs.length; ni++) {
      var nt = st.tiles[nbs[ni]];
      if (!nt || nt.cityId === t.cityId) continue;
      var nc = centerOf(nt);
      var ang = Math.atan2(nc.z - c.z, nc.x - c.x) * 180 / Math.PI;
      var k = Math.round((ang - 60) / 60); k = ((k % 6) + 6) % 6;
      var a = cornerOf(c.x, c.z, k), b = cornerOf(c.x, c.z, (k + 1) % 6);
      for (var s = 0; s < 4; s++) {
        var t1 = s / 4, t2 = (s + 1) / 4;
        var x1 = a[0] + (b[0] - a[0]) * t1, z1 = a[1] + (b[1] - a[1]) * t1;
        var x2 = a[0] + (b[0] - a[0]) * t2, z2 = a[1] + (b[1] - a[1]) * t2;
        var y1 = isWater(t) ? SEA_Y + 0.06 : Math.max(SEA_Y + 0.015, terrainY(x1, z1)) + 0.08;
        var y2 = isWater(t) ? SEA_Y + 0.06 : Math.max(SEA_Y + 0.015, terrainY(x2, z2)) + 0.08;
        borderPos.push(x1, y1, z1, x2, y2, z2);
      }
    }
  });

  // 3D 国界：黑框 + 国色细线的扁平飘带（贴地），替代大块国色罩染
  var ownBorderBlackPos = [], ownBorderBlackCol = [], ownBorderColorPos = [], ownBorderColorCol = [];
  var borderCornerSet = {};
  function addFlatBorderRibbon(pp, cc, ax, az, bx, bz, width, yOff, col) {
    var dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz) || 1, nx = -dz / len * width / 2, nz = dx / len * width / 2;
    var raw = [[ax + nx, az + nz], [ax - nx, az - nz], [bx - nx, bz - nz], [bx + nx, bz + nz]], pts = [];
    for (var i = 0; i < 4; i++) pts.push([raw[i][0], Math.max(SEA_Y + 0.015, terrainY(raw[i][0], raw[i][1])) + yOff, raw[i][1]]);
    var order = [0, 1, 2, 0, 2, 3];
    for (var k = 0; k < 6; k++) {
      var p = [pts[order[k]][0], pts[order[k]][1], pts[order[k]][2]];
      pp.push(p[0], p[1], p[2]);
      cc.push(col[0], col[1], col[2]);
    }
  }
  function addBorderCornerDisc(pp, cc, x, z, radius, yOff, col) {
    var n = 16, cy = Math.max(SEA_Y + 0.015, terrainY(x, z)) + yOff, pts = [];
    for (var i = 0; i < n; i++) {
      var a = i / n * Math.PI * 2, px = x + Math.cos(a) * radius, pz = z + Math.sin(a) * radius;
      pts.push([px, Math.max(SEA_Y + 0.015, terrainY(px, pz)) + yOff, pz]);
    }
    var ctr = [x, Math.max(SEA_Y + 0.015, terrainY(x, z)) + yOff, z];
    for (i = 0; i < n; i++) {
      var p1 = pts[i], p2 = pts[(i + 1) % n];
      pp.push(ctr[0], ctr[1], ctr[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]);
      for (var k = 0; k < 3; k++) cc.push(col[0], col[1], col[2]);
    }
  }
  // 有效归属：内湖整块并给相邻多数国家，这样湖内不画圈，湖的外侧边界不断线
  var effOwner = {};
  region.forEach(function (t) { if (t.owner !== null && t.owner !== undefined) effOwner[t.i] = t.owner; });
  var lakeSeen = {};
  region.forEach(function (t) {
    if (lakeSeen[t.i] || !isWater(t) || !(lakeSea[t.i] || (lakeSet && lakeSet[t.i]))) return;
    var stack = [t], comp = [], ownerCnt = {};
    lakeSeen[t.i] = 1;
    while (stack.length) {
      var cur = stack.pop(); comp.push(cur);
      LC.Map.neighbors(st, cur.q, cur.r).forEach(function (nb) {
        var nt = st.tiles[nb]; if (!nt) return;
        if (isWater(nt) && (lakeSea[nb] || (lakeSet && lakeSet[nb]))) {
          if (!lakeSeen[nb]) { lakeSeen[nb] = 1; stack.push(nt); }
        } else if (nt.owner !== null && nt.owner !== undefined) {
          ownerCnt[nt.owner] = (ownerCnt[nt.owner] || 0) + 1;
        }
      });
    }
    var bestO = null, bestC = 0;
    Object.keys(ownerCnt).forEach(function (k) { if (ownerCnt[k] > bestC) { bestC = ownerCnt[k]; bestO = Number(k); } });
    if (bestO !== null) comp.forEach(function (ct) { effOwner[ct.i] = bestO; });
  });
  region.forEach(function (t) {
    var eo = effOwner[t.i]; if (eo === undefined) return;
    if (!__tileSeen(t.i)) return;
    var oc = st.civs[eo]; if (!oc) return;
    var c = centerOf(t), nbs = LC.Map.neighbors(st, t.q, t.r);
    for (var ni = 0; ni < nbs.length; ni++) {
      var nb = nbs[ni], nt = st.tiles[nb]; if (!nt) continue;
      var en = effOwner[nb];
      if (en === eo) continue;
      if (en !== undefined && nb < t.i) continue;
      if (!__tileSeen(nb)) continue;
      var nc = centerOf(nt), ang = Math.atan2(nc.z - c.z, nc.x - c.x) * 180 / Math.PI;
      var k = Math.round((ang - 60) / 60); k = ((k % 6) + 6) % 6;
      var a = cornerOf(c.x, c.z, k), b = cornerOf(c.x, c.z, (k + 1) % 6);
      borderCornerSet[Math.round(a[0] * 100) + ',' + Math.round(a[1] * 100)] = [a[0], a[1], oc.color];
      borderCornerSet[Math.round(b[0] * 100) + ',' + Math.round(b[1] * 100)] = [b[0], b[1], oc.color];
      for (var s = 0; s < 4; s++) {
        var t1 = s / 4, t2 = (s + 1) / 4;
        var x1 = a[0] + (b[0] - a[0]) * t1, z1 = a[1] + (b[1] - a[1]) * t1;
        var x2 = a[0] + (b[0] - a[0]) * t2, z2 = a[1] + (b[1] - a[1]) * t2;
        addFlatBorderRibbon(ownBorderBlackPos, ownBorderBlackCol, x1, z1, x2, z2, 0.27, 0.11, hexLin('#251b11'));
        addFlatBorderRibbon(ownBorderColorPos, ownBorderColorCol, x1, z1, x2, z2, 0.15, 0.125, tint(mixC(hexLin(oc.color), hexLin('#d3bd93'), 0.18), 0.92));
      }
    }
  });
  Object.keys(borderCornerSet).forEach(function (ck) {
    var q = borderCornerSet[ck];
    addBorderCornerDisc(ownBorderBlackPos, ownBorderBlackCol, q[0], q[1], 0.135, 0.112, hexLin('#251b11'));
    addBorderCornerDisc(ownBorderColorPos, ownBorderColorCol, q[0], q[1], 0.075, 0.127, tint(mixC(hexLin(q[2] || '#c9a25a'), hexLin('#d3bd93'), 0.18), 0.92));
  });

  // 山脚裙坡：底环逐点取真实地形高度并下沉 0.08，中环做坡度衔接，不再平面悬浮
  function addSkirt(bm, cx, cz, sc, col, hFactor) {
    var n = 6, rot = PEAK_ROT;
    var centerY = Math.max(SEA_Y + 0.015, terrainY(cx, cz));
    var topY = centerY + (hFactor === undefined ? 0.20 : hFactor) * sc;
    var baseR = [];
    for (var k = 0; k < n; k++) {
      var a = rot + k * Math.PI / 3, bestR = 0.45 * sc, found = false;
      for (var tryR = 1.95 * sc; tryR >= 0.45 * sc; tryR -= 0.14 * sc) {
        var tx = cx + Math.cos(a) * tryR, tz = cz + Math.sin(a) * tryR;
        if (!waterAt(tx, tz)) { bestR = tryR; found = true; break; }
      }
      baseR.push(found ? bestR : 0.45 * sc);
    }
    var rr = [0, 1, 2].map(function (ri) {
      var pts = [];
      for (var k = 0; k < n; k++) {
        var a = rot + k * Math.PI / 3;
        var r = ri === 0 ? baseR[k] : (ri === 1 ? baseR[k] * 0.74 : Math.min(1.10 * sc, baseR[k] * 0.78));
        var x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
        var g = Math.max(SEA_Y + 0.015, terrainY(x, z));
        var y;
        var w = ri === 0 ? 0 : (ri === 1 ? 0.55 : 1);
        if (w === 0) y = Math.min(g - 0.08, topY - 0.05);
        else y = g * (1 - w) + (topY - 0.04) * w;
        pts.push([x, y, z]);
      }
      return pts;
    });
    for (var t = 0; t < 2; t++) {
      var A = rr[t], B = rr[t + 1];
      for (var i = 0; i < n; i++) {
        var j = (i + 1) % n;
        bm.quad(A[i], A[j], B[j], B[i], tint(col, (0.94 + t * 0.05) * (0.96 + rng() * 0.06)));
      }
    }
    var top = rr[2], ctr = [cx, topY, cz];
    for (i = 0; i < n; i++) bm.tri(top[i], top[(i + 1) % n], ctr, tint(col, 1.0));
    return topY;
  }
  function addMoundGrounded(bm, cx, cz, sc, col) {
    var n = 6, rot = PEAK_ROT;
    var centerY = Math.max(SEA_Y + 0.015, terrainY(cx, cz));
    var topY = centerY + 0.44 * sc;
    var specs = [{ r: 0.62 * sc, w: 0 }, { r: 0.40 * sc, w: 0.55 }, { r: 0.18 * sc, w: 1 }];
    var rr = specs.map(function (rg) {
      var pts = [];
      for (var k = 0; k < n; k++) {
        var a = rot + k * Math.PI / 3;
        var x = cx + Math.cos(a) * rg.r, z = cz + Math.sin(a) * rg.r;
        var g = Math.max(SEA_Y + 0.015, terrainY(x, z));
        var y;
        if (rg.w === 0) y = Math.min(g - 0.07, topY - 0.05);
        else y = g * (1 - rg.w) + (topY - 0.04) * rg.w;
        pts.push([x, y, z]);
      }
      return pts;
    });
    for (var t = 0; t < 2; t++) {
      var A = rr[t], B = rr[t + 1];
      for (var i = 0; i < n; i++) {
        var j = (i + 1) % n;
        bm.quad(A[i], A[j], B[j], B[i], tint(col, (0.95 + t * 0.05) * (0.96 + rng() * 0.06)));
      }
    }
    var top = rr[2], ctr = [cx, topY, cz];
    for (i = 0; i < n; i++) bm.tri(top[i], top[(i + 1) % n], ctr, tint(col, 1.02));
  }

  var mtTiles = region.filter(function (t) { return t.terrain === 'mountain' && __tileSeen(t.i); });
  counts.mountains = mtTiles.length;
  var mtSet = {}, mtSeen = {};
  mtTiles.forEach(function (t) { mtSet[t.i] = 1; });
  var comps = [];
  mtTiles.forEach(function (t) {
    if (mtSeen[t.i]) return;
    var stack = [t], comp = []; mtSeen[t.i] = 1;
    while (stack.length) {
      var cur = stack.pop(); comp.push(cur);
      var nbs = LC.Map.neighbors(st, cur.q, cur.r);
      for (var k = 0; k < nbs.length; k++) {
        var ni = nbs[k];
        if (mtSet[ni] && !mtSeen[ni]) { mtSeen[ni] = 1; stack.push(st.tiles[ni]); }
      }
    }
    comps.push(comp);
  });
  function addRidgeBridge(bm, ma, mb, ha, hb, width) {
    var dx = mb.c.x - ma.c.x, dz = mb.c.z - ma.c.z, len = Math.hypot(dx, dz) || 1;
    var px = -dz / len, pz = dx / len, segs = 8;
    for (var ck = 0; ck <= segs; ck++) {
      var t0 = ck / segs, sx = ma.c.x + dx * t0, sz = ma.c.z + dz * t0;
      if (waterAt(sx, sz)) return;
    }
    var prev = null;
    var faceCols = ['#6d665a', '#8a8272', '#6f685b', '#817969'];
    for (var s = 0; s <= segs; s++) {
      var t = s / segs, cx = ma.c.x + dx * t, cz = ma.c.z + dz * t;
      var base = Math.max(SEA_Y + 0.015, terrainY(cx, cz));
      var crestH = (0.34 + 0.62 * Math.min(ha, hb)) * (0.70 + 0.30 * Math.sin(Math.PI * t));
      crestH *= 0.94 + 0.10 * Math.sin(s * 2.17 + ma.c.x + mb.c.z);
      var crest = base + crestH;
      var ww = width * (0.66 + 0.34 * Math.sin(Math.PI * t));
      var pts = [];
      var fr = [-1, -0.45, 0, 0.45, 1];
      var fy = [0, 0.54, 1, 0.54, 0];
      for (var fi = 0; fi < 5; fi++) {
        var x = cx + px * ww * fr[fi], z = cz + pz * ww * fr[fi];
        var gy = Math.max(SEA_Y + 0.015, terrainY(x, z));
        var y = fi === 0 || fi === 4 ? gy - 0.07 : base + (crest - base) * fy[fi] + (fi === 2 ? 0 : (rng() - 0.5) * 0.06);
        pts.push([x, y, z]);
      }
      if (prev) {
        for (var fc = 0; fc < 4; fc++) {
          bm.quad(prev[fc], prev[fc + 1], pts[fc + 1], pts[fc], tint(hexLin(faceCols[fc]), 0.92 + rng() * 0.14));
        }
      }
      prev = pts;
    }
  }
  comps.forEach(function (comp) {
    comp.sort(function (a, b) { return b.elev - a.elev; });
    var maxE = comp[0].elev, minE = comp[comp.length - 1].elev;
    var mains = [], shoulders = [];
    comp.forEach(function (t) {
      var c = centerOf(t), ok = true;
      for (var i = 0; i < mains.length; i++) {
        if (Math.hypot(c.x - mains[i].c.x, c.z - mains[i].c.z) < 1.78 * S) { ok = false; break; }
      }
      if (!ok) return;
      var mr = { c: c, t: t };
      t._isMain = 1;
      mains.push(mr);
    });
    mains.forEach(function (m, idx) {
      var rankT = mains.length > 1 ? 1 - idx / (mains.length - 1) : 0.72;
      var eT = Math.max(0, Math.min(1, (m.t.elev - minE) / (maxE - minE + 1e-6)));
      var c = m.c, y0 = Math.max(SEA_Y + 0.015, terrainY(c.x, c.z)) - 0.05;
      var sc = 1.10 + rankT * 0.12 + rng() * 0.08;
      var H = 1.05 + eT * 1.5 + rankT * 0.55 + rng() * 0.18;
      m.H = H; m.sc = sc;
      var nearW = false, mnbs = LC.Map.neighbors(st, m.t.q, m.t.r);
      for (var mni = 0; mni < mnbs.length; mni++) {
        var mnt = st.tiles[mnbs[mni]];
        if (!mnt || isWater(mnt) || mnt.terrain === 'river' || (lakeSet && lakeSet[mnt.i])) { nearW = true; break; }
      }
      var psc = nearW ? sc * 0.68 : sc;
      var topSk = addSkirt(bmMountain, c.x, c.z, psc, hexLin('#b3a794'));
      addPeak(bmMountain, c.x, c.z, topSk - 0.02 * psc, psc, H, H >= 2.55 ? 2 : 3);
    });
    // 主峰之间补连续山脊（三角截面脊线，两侧坡面、贴地）
    var linked = {};
    mains.forEach(function (m, i) {
      var best = -1, bd = 1e9;
      mains.forEach(function (n, j) {
        if (i === j) return;
        var d = Math.hypot(m.c.x - n.c.x, m.c.z - n.c.z);
        if (d < 3.2 * S && d < bd) { bd = d; best = j; }
      });
      if (best >= 0) {
        var key = Math.min(i, best) + '-' + Math.max(i, best);
        if (!linked[key]) { linked[key] = 1; addRidgeBridge(bmMountain, m, mains[best], m.H, mains[best].H, 0.64 * S); }
      }
    });
    // 非主峰山格 → 低矮宽石台（不是小土包），把主峰连成连续山体
    comp.forEach(function (t) {
      if (t._isMain) return;
      var c = centerOf(t);
      var ms = 0.86 + rng() * 0.08, mn2 = LC.Map.neighbors(st, t.q, t.r), nearW2 = false;
      for (var mi2 = 0; mi2 < mn2.length; mi2++) {
        var m2t = st.tiles[mn2[mi2]];
        if (!m2t || isWater(m2t) || m2t.terrain === 'river' || (lakeSet && lakeSet[m2t.i])) { nearW2 = true; break; }
      }
      if (nearW2) ms *= 0.68;
      addSkirt(bmMountain, c.x, c.z, ms, hexLin('#b0a693'), 0.14);
    });
  });

  // 森林/疏林：连片密林 + 8 边 4 层针叶树，近景才出现
  var cityTileSet = {}, cityCentersAll = [];
  st.cities.forEach(function (city) {
    cityTileSet[city.tile] = 1;
    var ct = st.tiles[city.tile];
    if (ct) cityCentersAll.push(centerOf(ct));
  });
  // 兵棋展示落点提前算好：城内军团移到城外邻格并清空树，保证近景能看见 3D 兵棋；同格多军团各挑一个空闲邻格
  function pickArmyDisplayTile(tileIdx, used) {
    var t = st.tiles[tileIdx]; if (!t) return -1;
    if (!LC.Game.cityCenterAt(st, tileIdx)) return tileIdx;
    var nbs = LC.Map.neighbors(st, t.q, t.r), pick = -1, fallback = -1, clean = -1, pickFree = -1, cleanFree = -1, fallbackFree = -1;
    function isUsed(id) { return !!(used && used[id]); }
    for (var k = 0; k < nbs.length; k++) {
      var nt = st.tiles[nbs[k]];
      if (!nt || !LC.C.TERRAIN[nt.terrain] || !LC.C.TERRAIN[nt.terrain].pass) continue;
      if (fallback < 0) fallback = nbs[k];
      if (!isUsed(nbs[k]) && fallbackFree < 0) fallbackFree = nbs[k];
      if (!nt.improvement && !nt.feature) {
        if (clean < 0) clean = nbs[k];
        if (!isUsed(nbs[k]) && cleanFree < 0) cleanFree = nbs[k];
        if (nt.terrain !== 'forest' && nt.terrain !== 'woodland') {
          if (pick < 0) pick = nbs[k];
          if (!isUsed(nbs[k]) && pickFree < 0) pickFree = nbs[k];
        }
      }
    }
    if (used) {
      if (pickFree >= 0) return pickFree;
      if (cleanFree >= 0) return cleanFree;
      if (fallbackFree >= 0) return fallbackFree;
    }
    if (pick < 0) pick = clean >= 0 ? clean : fallback;
    return pick;
  }
  var armyEntries = [], armyDisplayTiles = {}, armyCenters = [];
  var garrisonEntries = [], garrisonGroup = null, garrisonTexCache = {}, garrisonCardsOn = true;
  if (st.armies && st.armies.length) {
    var __dispUsed = {};
    st.armies.forEach(function (a) {
      if (!__ownerVisible(a.owner, a.tile)) return;
      // 0.7.18 城内驻军：不再摆兵棋/低模兵，改为城上守军圆牌（一城一张，汇总城内全部驻军）
      if (LC.Game.cityCenterAt(st, a.tile)) {
        armyEntries.push({ id: a.id, owner: a.owner, tile: a.tile, dispTile: -1, real: true, inCity: true,
          count: a.divisions ? a.divisions.length : 0, settler: !!a.settler, engineer: !!a.engineer });
        return;
      }
      var dt = pickArmyDisplayTile(a.tile, __dispUsed); if (dt < 0) return;
      __dispUsed[dt] = (__dispUsed[dt] || 0) + 1;
      armyEntries.push({ id: a.id, owner: a.owner, tile: a.tile, dispTile: dt, real: true, count: a.divisions ? a.divisions.length : 1,
        settler: !!a.settler, engineer: !!a.engineer });
      armyDisplayTiles[dt] = 1; armyCenters.push(centerOf(st.tiles[dt]));
    });
  }
  // 一城一张：战兵按队数汇总，拓荒队/工程队各算 1
  armyEntries.forEach(function (a) {
    if (!a.inCity) return;
    var g = null;
    for (var gi = 0; gi < garrisonEntries.length; gi++) if (garrisonEntries[gi].tile === a.tile) { g = garrisonEntries[gi]; break; }
    if (!g) { g = { tile: a.tile, owner: a.owner, count: 0, armies: 0, mil: 0, settlers: 0, engineers: 0, icon: '兵' }; garrisonEntries.push(g); }
    if (a.settler || a.engineer) {
      g.count += 1;
      if (a.engineer) g.engineers++; else g.settlers++;
    } else {
      g.mil += (a.count || 0); g.count += (a.count || 0);
    }
    g.armies++;
    g.icon = g.mil > 0 ? '兵' : (g.settlers > 0 ? '垦' : '工');
  });
  if (!armyEntries.length) {
    var sortedCityAll = st.cities.slice().sort(function (a, b) {
      return (b.owner === st.playerCiv ? 1 : 0) - (a.owner === st.playerCiv ? 1 : 0);
    });
    sortedCityAll.slice(0, 6).forEach(function (city) {
      var t = st.tiles[city.tile]; if (!t) return;
      var pick = pickArmyDisplayTile(city.tile);
      if (pick < 0) return;
      armyEntries.push({ owner: city.owner, tile: pick, dispTile: pick, demo: true });
      armyDisplayTiles[pick] = 1; armyCenters.push(centerOf(st.tiles[pick]));
    });
  }
  // ============ 0.7.18 守军圆牌：像硬币一样有厚度，悬浮在城上方（一城一张，点一下选中守军） ============
  var GARRISON_R = 0.38, GARRISON_T = 0.11, garrisonCoinGeo = null, garrisonSideMat = null;
  function garrisonFaceTex(color, count, mil, settlers, engineers) {
    var primary = mil > 0 ? '兵' : (settlers > 0 ? '垦' : '工');
    var key = color + '|' + count + '|' + primary + '|' + settlers + '|' + engineers;
    if (garrisonTexCache[key]) return garrisonTexCache[key];
    var t = makeCanvasTex(256, 256, function (g, w, h) {
      g.clearRect(0, 0, w, h);
      // 国色外圈
      g.beginPath(); g.arc(128, 128, 124, 0, Math.PI * 2); g.fillStyle = color; g.fill();
      // 金属边
      g.beginPath(); g.arc(128, 128, 115, 0, Math.PI * 2); g.lineWidth = 12; g.strokeStyle = '#d8b35f'; g.stroke();
      g.beginPath(); g.arc(128, 128, 103, 0, Math.PI * 2); g.fillStyle = '#f2e6c6'; g.fill();
      g.beginPath(); g.arc(128, 128, 103, 0, Math.PI * 2); g.lineWidth = 4; g.strokeStyle = 'rgba(58,42,26,0.55)'; g.stroke();
      g.beginPath(); g.arc(128, 128, 92, 0, Math.PI * 2); g.lineWidth = 2; g.strokeStyle = 'rgba(58,42,26,0.28)'; g.stroke();
      // 主字：纯守军=兵；无战兵有拓荒=垦；只有工程=工
      g.fillStyle = '#3a2a1a'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = 'bold 82px "KaiTi","STKaiti","FangSong","SimSun",serif'; g.fillText(primary, 128, 108);
      // 混编时左右加小徽（如 兵+垦、兵+工、垦+工）
      var badges = [];
      if (settlers > 0 && primary !== '垦') badges.push('垦');
      if (engineers > 0 && primary !== '工') badges.push('工');
      for (var bi = 0; bi < badges.length; bi++) {
        var bx = badges.length > 1 ? (bi === 0 ? 52 : 204) : 204;
        g.beginPath(); g.arc(bx, 128, 21, 0, Math.PI * 2); g.fillStyle = color; g.fill();
        g.beginPath(); g.arc(bx, 128, 21, 0, Math.PI * 2); g.lineWidth = 2.5; g.strokeStyle = '#d8b35f'; g.stroke();
        g.fillStyle = '#f7ecd0'; g.font = 'bold 24px "KaiTi","STKaiti","FangSong","SimSun",serif';
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(badges[bi], bx, 129);
      }
      // 队数
      var num = String(count);
      g.font = 'bold ' + (num.length > 2 ? 34 : 46) + 'px Georgia,"Times New Roman",serif'; g.fillStyle = '#7a2e1c';
      g.fillText(num, 128, 192);
      g.strokeStyle = 'rgba(216,179,95,0.9)'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(92, 222); g.lineTo(164, 222); g.stroke();
    });
    t.center.set(0.5, 0.5); t.rotation = Math.PI / 2; // 圆柱端面的 UV 与 canvas 差 90°，把“兵/数字”转正
    garrisonTexCache[key] = t; return t;
  }
  function buildGarrisonCards() {
    if (garrisonGroup) { group.remove(garrisonGroup); garrisonGroup = null; }
    if (!garrisonEntries.length) return;
    garrisonGroup = new THREE.Group(); garrisonGroup.name = 'garrisonCards';
    if (!garrisonCoinGeo) garrisonCoinGeo = new THREE.CylinderGeometry(GARRISON_R, GARRISON_R, GARRISON_T, 48, 1, false);
    if (!garrisonSideMat) garrisonSideMat = new THREE.MeshStandardMaterial({ color: 0xb88a45, metalness: 0.7, roughness: 0.36 });
    for (var i = 0; i < garrisonEntries.length; i++) {
      var ge = garrisonEntries[i], city = LC.Game.cityCenterAt(st, ge.tile); if (!city) continue;
      var c = centerOf(st.tiles[ge.tile]);
      // 0.7.19 降低到城顶附近：悬得过高会挡住城后方的野战部队（相机斜看时尤其明显）
      var baseY = Math.max(SEA_Y + 0.015, terrainY(c.x, c.z)) + 1.20;
      var col = (st.civs[city.owner] && st.civs[city.owner].color) || '#c9a25a';
      var fm = new THREE.MeshStandardMaterial({ map: garrisonFaceTex(col, ge.count, ge.mil, ge.settlers, ge.engineers), metalness: 0.16, roughness: 0.56 });
      var coin = new THREE.Mesh(garrisonCoinGeo, [garrisonSideMat, fm, fm]);
      coin.rotation.x = Math.PI / 2; coin.rotation.y = 0.20; // 正面朝向镜头，略偏出让硬币厚度可见
      var holder = new THREE.Group();
      holder.position.set(c.x, baseY, c.z);
      holder.userData.garrisonTile = ge.tile; holder.userData.count = ge.count; holder.userData.owner = city.owner;
      holder.userData.icon = ge.icon; holder.userData.mil = ge.mil; holder.userData.settlers = ge.settlers; holder.userData.engineers = ge.engineers;
      holder.userData.baseY = baseY; holder.userData.phase = i * 1.9;
      holder.add(coin);
      garrisonGroup.add(holder);
    }
    garrisonGroup.visible = false;
    group.add(garrisonGroup);
  }
  // 0.7.21 B-013：守军圆牌可一键隐藏，避免斜视角下挡住城后的野战部队
  LC.Map3D.toggleGarrisonCards = function () {
    garrisonCardsOn = !garrisonCardsOn;
    if (garrisonGroup) garrisonGroup.visible = garrisonCardsOn;
    return garrisonCardsOn;
  };
  LC.Map3D._garrisonCardsOn = function () { return garrisonCardsOn; };
  region.forEach(function (t) {
    if (t.terrain !== 'forest' && t.terrain !== 'woodland') return;
    if (!__tileSeen(t.i)) return;
    if (cityTileSet[t.i] || armyDisplayTiles[t.i]) return;
    counts.forests++;
    var c = centerOf(t);
    var nTrees = t.terrain === 'forest' ? 5 : 2;
    for (var j = 0; j < nTrees; j++) {
      for (var attempt = 0; attempt < 4; attempt++) {
        var ang = rng() * Math.PI * 2, rad = Math.sqrt(rng()) * 0.62 * S;
        var tx = c.x + Math.cos(ang) * rad, tz = c.z + Math.sin(ang) * rad;
        var nearCity = false;
        for (var ci = 0; ci < cityCentersAll.length; ci++) {
          if (Math.hypot(tx - cityCentersAll[ci].x, tz - cityCentersAll[ci].z) < 1.28 * S) { nearCity = true; break; }
        }
        for (ci = 0; ci < armyCenters.length; ci++) {
          if (Math.hypot(tx - armyCenters[ci].x, tz - armyCenters[ci].z) < 1.05 * S) { nearCity = true; break; }
        }
        if (nearCity) continue;
        addTree(bmTrees, tx, tz, Math.max(SEA_Y + 0.015, terrainY(tx, tz)), 0.52 + rng() * 0.28);
        break;
      }
    }
  });

  // 草原 / 平原 / 丘陵 地表细节（草丛、野花、灌木、碎石）
  var decoCounts = { tuft: 0, flower: 0, stone: 0, bush: 0 };
  function decoClear(x, z) {
    for (var ci = 0; ci < cityCentersAll.length; ci++) if (Math.hypot(x - cityCentersAll[ci].x, z - cityCentersAll[ci].z) < 1.02 * S) return false;
    for (ci = 0; ci < armyCenters.length; ci++) if (Math.hypot(x - armyCenters[ci].x, z - armyCenters[ci].z) < 0.86 * S) return false;
    return true;
  }
  function decoPoint(c, maxR) {
    var a = rng() * Math.PI * 2, r = Math.sqrt(rng()) * maxR * S;
    var x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r;
    return [x, z, Math.max(SEA_Y + 0.015, terrainY(x, z))];
  }
  region.forEach(function (t) {
    if (t.terrain !== 'grassland' && t.terrain !== 'plains' && t.terrain !== 'hills') return;
    if (!__tileSeen(t.i)) return;
    if (cityTileSet[t.i] || armyDisplayTiles[t.i] || t.improvement || t.feature) return;
    var c = centerOf(t), p, k;
    if (t.terrain === 'grassland') {
      for (k = 0; k < 7; k++) { p = decoPoint(c, 0.68); if (!decoClear(p[0], p[1])) continue; addGrassTuft(bmDeco, p[0], p[1], p[2], 0.85 + rng() * 0.45); decoCounts.tuft++; }
      for (k = 0; k < 2; k++) { if (rng() < 0.7) { p = decoPoint(c, 0.6); if (decoClear(p[0], p[1])) { addFlower(bmDeco, p[0], p[1], p[2], 0.85 + rng() * 0.35); decoCounts.flower++; } } }
      if (rng() < 0.45) { p = decoPoint(c, 0.62); if (decoClear(p[0], p[1])) { addGrassTuft(bmDeco, p[0], p[1], p[2], 1.15 + rng() * 0.35); decoCounts.tuft++; } }
      if (rng() < 0.26) { p = decoPoint(c, 0.62); if (decoClear(p[0], p[1])) { addStone(bmDeco, p[0], p[1], p[2], 0.55 + rng() * 0.4, hexLin('#aca391')); decoCounts.stone++; } }
    } else if (t.terrain === 'plains') {
      for (k = 0; k < 3; k++) { p = decoPoint(c, 0.66); if (!decoClear(p[0], p[1])) continue; addGrassTuft(bmDeco, p[0], p[1], p[2], 0.75 + rng() * 0.4); decoCounts.tuft++; }
      if (rng() < 0.75) { p = decoPoint(c, 0.62); if (decoClear(p[0], p[1])) { addFlower(bmDeco, p[0], p[1], p[2], 0.8 + rng() * 0.35); decoCounts.flower++; } }
      if (rng() < 0.5) { p = decoPoint(c, 0.62); if (decoClear(p[0], p[1])) { addGrassTuft(bmDeco, p[0], p[1], p[2], 0.95 + rng() * 0.35); decoCounts.tuft++; } }
      if (rng() < 0.22) { p = decoPoint(c, 0.6); if (decoClear(p[0], p[1])) { addStone(bmDeco, p[0], p[1], p[2], 0.5 + rng() * 0.35, hexLin('#b3aa94')); decoCounts.stone++; } }
    } else {
      if (rng() < 0.85) { p = decoPoint(c, 0.58); if (decoClear(p[0], p[1])) { addStone(bmDeco, p[0], p[1], p[2], 0.85 + rng() * 0.7, hexLin('#a89d87')); decoCounts.stone++; } }
      if (rng() < 0.55) { p = decoPoint(c, 0.62); if (decoClear(p[0], p[1])) { addStone(bmDeco, p[0], p[1], p[2], 0.55 + rng() * 0.4, hexLin('#b7ad97')); decoCounts.stone++; } }
      for (k = 0; k < 3; k++) { p = decoPoint(c, 0.66); if (!decoClear(p[0], p[1])) continue; addGrassTuft(bmDeco, p[0], p[1], p[2], 0.75 + rng() * 0.4); decoCounts.tuft++; }
      if (rng() < 0.5) { p = decoPoint(c, 0.62); if (decoClear(p[0], p[1])) { addGrassTuft(bmDeco, p[0], p[1], p[2], 1.0 + rng() * 0.35); decoCounts.tuft++; } }
    }
  });

  // 荒漠 / 沙漠平原 / 冻土 / 沼泽 / 高原 / 山地 / 关隘 细节
  region.forEach(function (t) {
    var terr = t.terrain;
    if (!__tileSeen(t.i)) return;
    if (terr !== 'desert' && terr !== 'desert_plains' && terr !== 'tundra' && terr !== 'marsh' &&
        terr !== 'plateau' && terr !== 'mountain' && terr !== 'pass') return;
    if (cityTileSet[t.i] || armyDisplayTiles[t.i] || t.improvement || t.feature) return;
    var c = centerOf(t), p, k;
    var sandL = hexLin('#dcc890'), sandD = hexLin('#c9b47e');
    if (terr === 'desert' || terr === 'desert_plains') {
      var nR = terr === 'desert' ? 5 : 3;
      for (k = 0; k < nR; k++) {
        p = decoPoint(c, 0.62);
        if (!decoClear(p[0], p[1])) continue;
        addRipple(bmDeco, p[0], p[1], (0.34 + rng() * 0.22) * S, rng() * Math.PI, 0.032 * S, k % 2 ? sandL : sandD);
      }
      for (k = 0; k < 2; k++) {
        p = decoPoint(c, 0.6);
        if (decoClear(p[0], p[1])) addPebble(bmDeco, p[0], p[1], 0.5 + rng() * 0.5, hexLin('#b6a88c'));
      }
      for (k = 0; k < (terr === 'desert' ? 2 : 4); k++) {
        p = decoPoint(c, 0.58);
        if (decoClear(p[0], p[1])) addDryTuft(bmDeco, p[0], p[1], p[2], 0.8 + rng() * 0.3, ['#b3a25e', '#a89450', '#8f8a52']);
      }
      if (terr === 'desert_plains' && rng() < 0.6) {
        p = decoPoint(c, 0.6);
        if (decoClear(p[0], p[1])) addFlatPatch(bmDeco, p[0], p[1], 0.2 * S, 6, tint(sandL, 1.04));
      }
    } else if (terr === 'tundra') {
      for (k = 0; k < 3; k++) {
        p = decoPoint(c, 0.62);
        if (decoClear(p[0], p[1])) addFlatPatch(bmDeco, p[0], p[1], (0.16 + rng() * 0.18) * S, 6, k % 2 ? hexLin('#eef2ee') : hexLin('#dde7e8'), 0.35);
      }
      for (k = 0; k < 3; k++) {
        p = decoPoint(c, 0.6);
        if (decoClear(p[0], p[1])) addPebble(bmDeco, p[0], p[1], 0.5 + rng() * 0.5, hexLin('#8f9c9c'));
      }
      for (k = 0; k < 3; k++) {
        p = decoPoint(c, 0.58);
        if (decoClear(p[0], p[1])) addDryTuft(bmDeco, p[0], p[1], p[2], 0.75 + rng() * 0.3, ['#9aa27f', '#8b8f6e', '#a39a75']);
      }
    } else if (terr === 'marsh') {
      for (k = 0; k < 3; k++) {
        p = decoPoint(c, 0.6);
        if (decoClear(p[0], p[1])) addFlatPatch(bmDeco, p[0], p[1], (0.15 + rng() * 0.14) * S, 7, tint(hexLin('#4c7a72'), 0.9 + rng() * 0.2), 0.4);
      }
      for (k = 0; k < 2; k++) {
        p = decoPoint(c, 0.62);
        if (decoClear(p[0], p[1])) addFlatPatch(bmDeco, p[0], p[1], (0.14 + rng() * 0.12) * S, 7, tint(hexLin('#6f9159'), 0.92 + rng() * 0.14), 0.35);
      }
      for (k = 0; k < 4; k++) {
        p = decoPoint(c, 0.62);
        if (decoClear(p[0], p[1])) addReeds(bmDeco, p[0], p[1], 0.9 + rng() * 0.3, 4 + ((rng() * 4) | 0));
      }
    } else if (terr === 'plateau') {
      for (k = 0; k < 3; k++) {
        p = decoPoint(c, 0.62);
        if (decoClear(p[0], p[1])) addFlatPatch(bmDeco, p[0], p[1], (0.14 + rng() * 0.16) * S, 6, k % 2 ? hexLin('#b3a88f') : hexLin('#a3967b'), 0.3);
      }
      for (k = 0; k < 3; k++) {
        p = decoPoint(c, 0.6);
        if (decoClear(p[0], p[1])) addPebble(bmDeco, p[0], p[1], 0.9 + rng() * 0.8, hexLin('#a89c86'));
      }
      for (k = 0; k < 2; k++) {
        p = decoPoint(c, 0.62);
        if (decoClear(p[0], p[1])) addFlatPatch(bmDeco, p[0], p[1], (0.14 + rng() * 0.12) * S, 6, tint(hexLin('#7e9460'), 0.92 + rng() * 0.14), 0.35);
      }
      for (k = 0; k < 2; k++) {
        p = decoPoint(c, 0.6);
        if (decoClear(p[0], p[1])) addDryTuft(bmDeco, p[0], p[1], p[2], 0.75 + rng() * 0.3, ['#9aa27f', '#a89f6f']);
      }
    } else if (terr === 'mountain') {
      for (k = 0; k < 2; k++) {
        p = decoPoint(c, 0.66);
        if (decoClear(p[0], p[1])) addPebble(bmDeco, p[0], p[1], 1.2 + rng() * 0.9, k % 2 ? hexLin('#94958f') : hexLin('#86877f'));
      }
      if (rng() < 0.65) {
        p = decoPoint(c, 0.5);
        if (decoClear(p[0], p[1])) addFlatPatch(bmDeco, p[0], p[1], (0.12 + rng() * 0.12) * S, 6, hexLin('#e9eeeb'), 0.3);
      }
    } else if (terr === 'pass') {
      for (k = 0; k < 2; k++) {
        p = decoPoint(c, 0.6);
        if (decoClear(p[0], p[1])) addPebble(bmDeco, p[0], p[1], 0.8 + rng() * 0.6, hexLin('#a89c86'));
      }
      p = decoPoint(c, 0.58);
      if (decoClear(p[0], p[1])) addDryTuft(bmDeco, p[0], p[1], p[2], 0.75 + rng() * 0.3, ['#9a9a74', '#a89f6f']);
    }
  });

  // 山脚瀑布：山格紧邻的河格，取落差最大的 8 处
  var fallSites = [];
  if (mtTiles.length) {
    region.forEach(function (t) {
      if (t.terrain !== 'river' || lakeSet[t.i]) return;
      if (!__tileSeen(t.i)) return;
      var nbs = LC.Map.neighbors(st, t.q, t.r), bestM = null, bestE = -1e9;
      for (var i = 0; i < nbs.length; i++) {
        var nt = st.tiles[nbs[i]];
        if (nt && nt.terrain === 'mountain' && nt.elev > bestE) { bestE = nt.elev; bestM = nt; }
      }
      if (!bestM) return;
      var c = centerOf(t), mc = centerOf(bestM);
      var ang = Math.atan2(mc.z - c.z, mc.x - c.x) * 180 / Math.PI;
      var ke = Math.round((ang - 60) / 60); ke = ((ke % 6) + 6) % 6;
      var a = cornerOf(c.x, c.z, ke), b = cornerOf(c.x, c.z, (ke + 1) % 6);
      var mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      var bottom = Math.max(SEA_Y + 0.02, terrainY(mx, mz) + 0.02);
      var top = Math.max(terrainY(mx, mz) + 0.35, terrainY(mc.x, mc.z) - 0.15);
      if (top - bottom < 0.28) return;
      fallSites.push({ a: a, b: b, mx: mx, mz: mz, top: top, bottom: bottom, drop: top - bottom, c: c, mc: mc });
    });
  }
  // 临时瀑布竖片已删除：等统一高度场地貌管线时再按真实河床落差重做
  var pickedFalls = [];

  // small river edge ribbons
  var riverPos = [];
  function addRiverEdge(i, j, level) {
    var A = st.tiles[i], B = st.tiles[j];
    if (!A || !B) return;
    if (A.terrain === 'river' && B.terrain === 'river') return;
    var ca = centerOf(A), cb = centerOf(B);
    var mx = (ca.x + cb.x) / 2, mz = (ca.z + cb.z) / 2;
    var dx = cb.x - ca.x, dz = cb.z - ca.z, l = Math.hypot(dx, dz) || 1;
    var nx = -dz / l, nz = dx / l, half = S / 2;
    var w = level === 2 ? 0.075 : 0.045;
    var ax = mx - nx * half, az = mz - nz * half, bx = mx + nx * half, bz = mz + nz * half;
    var steps = 3, prev = null;
    for (var s = 0; s <= steps; s++) {
      var tt = s / steps, x0 = ax + (bx - ax) * tt, z0 = az + (bz - az) * tt;
      var y0 = Math.max(SEA_Y + 0.04, terrainY(x0, z0) + 0.06);
      var cur = { l: [x0 + nx * w, y0, z0 + nz * w], r: [x0 - nx * w, y0, z0 - nz * w] };
      if (prev) {
        riverPos.push(prev.l[0], prev.l[1], prev.l[2], prev.r[0], prev.r[1], prev.r[2], cur.r[0], cur.r[1], cur.r[2],
                      prev.l[0], prev.l[1], prev.l[2], cur.r[0], cur.r[1], cur.r[2], cur.l[0], cur.l[1], cur.l[2]);
      }
      prev = cur;
    }
    counts.riverEdges++;
  }
  Object.keys(st.riverEdges || {}).forEach(function (ek) {
    var parts = ek.split('-');
    if (!__tileSeen(Number(parts[0])) || !__tileSeen(Number(parts[1]))) return;
    addRiverEdge(Number(parts[0]), Number(parts[1]), st.riverEdges[ek]);
  });

  // cities
  var cityCenters = [];
  st.cities.forEach(function (city) {
    var t = st.tiles[city.tile]; if (!t) return;
    if (!__ownerVisible(city.owner, city.tile)) return;
    var c = centerOf(t), civ = st.civs[city.owner] || { color: '#c9a25a' };
    var isTown = city.kind === 'town';
    var sc = isTown ? 0.86 : 1.0;
    var cy = Math.max(SEA_Y + 0.015, terrainY(c.x, c.z)) + 0.03;
    var __ci = bmCities.pos.length, __ch = bmCityDetail.pos.length;
    if (isTown) {
      addTown(bmCities, bmCityDetail, c.x, c.z, cy, hexLin(civ.color), 1.0, city.spec || null);
    } else {
      var ctier = cityTier(city);
      addCity(bmCities, c.x, c.z, cy, hexLin(civ.color), sc, !!city.capital, ctier);
      addCityHouses(bmCityDetail, c.x, c.z, cy, hexLin(civ.color), sc, ctier);
    }
    drapeRange(bmCities, __ci, c.x, c.z);
    drapeRange(bmCityDetail, __ch, c.x, c.z);
    counts.cities++;
    labelData.push({ x: c.x, y: cy + 2.02, z: c.z, text: city.name + (city.capital ? ' · 都城' : (city.kind === 'town' ? ' · 镇' : ' · 城')) });
    cityCenters.push({ city: city, x: c.x, z: c.z, y: cy });
  });
  // 0.7.16 奇观占格：从 tile.wonder 取每个已建成奇观的位置，3D 模型竖立在那个格子上
  st.tiles.forEach(function (t) {
    if (!t.wonder) return;
    if (typeof __tileSeen === 'function' && !__tileSeen(t.i)) return; // 与地形/地物一致：未探明的奇观不建模型
    var wc = centerOf(t);
    wonderSpots.push({ id: t.wonder, tile: t.i, x: wc.x, y: Math.max(SEA_Y + 0.015, terrainY(wc.x, wc.z)) + 0.004, z: wc.z, owner: t.owner,
      rot: ((t.i * 37 + 11) % 6) * Math.PI / 3 });
  });

  // 远景 2D 标记：城市圆徽、山脉剪影
  var cityTexCache = {};
  function cityTex(color) {
    if (cityTexCache[color]) return cityTexCache[color];
    var t = makeCanvasTex(64, 64, function (g) {
      g.clearRect(0, 0, 64, 64);
      g.beginPath(); g.arc(32, 32, 24, 0, Math.PI * 2);
      g.fillStyle = color; g.fill(); g.lineWidth = 6; g.strokeStyle = '#f7eedb'; g.stroke();
      g.fillStyle = '#fff6e0'; g.fillRect(27, 28, 10, 18);
      g.beginPath(); g.moveTo(22, 29); g.lineTo(32, 15); g.lineTo(42, 29); g.closePath(); g.fill();
    });
    cityTexCache[color] = t; return t;
  }
  cityCenters.forEach(function (cc) {
    var civ = st.civs[cc.city.owner] || { color: '#c9a25a' };
    addFarSprite(cityTex(civ.color), cc.x, cc.y + 1.35, cc.z, 1.20 * S, 1.20 * S);
  });
  var mtnTex = makeCanvasTex(128, 84, function (g, w, h) {
    g.clearRect(0, 0, w, h);
    function peak(cx, by, pw, ph) {
      g.beginPath(); g.moveTo(cx - pw / 2, by); g.lineTo(cx, by - ph); g.lineTo(cx + pw / 2, by); g.closePath();
      g.fillStyle = '#9a9080'; g.fill(); g.strokeStyle = '#4a4135'; g.lineWidth = 5; g.lineJoin = 'round'; g.stroke();
      g.beginPath(); g.moveTo(cx - pw * 0.18, by - ph * 0.62); g.lineTo(cx, by - ph); g.lineTo(cx + pw * 0.18, by - ph * 0.62); g.closePath();
      g.fillStyle = '#f2eee4'; g.fill();
    }
    peak(40, 78, 62, 48); peak(82, 80, 70, 56); peak(108, 80, 38, 30);
  });
  comps.forEach(function (comp) {
    var sx = 0, sz = 0;
    comp.forEach(function (t) { var c = centerOf(t); sx += c.x; sz += c.z; });
    sx /= comp.length; sz /= comp.length;
    var wdt = (1.30 + Math.min(2.6, comp.length * 0.06)) * S;
    addFarSprite(mtnTex, sx, Math.max(0.35, terrainY(sx, sz)) + 1.5, sz, wdt, wdt * 0.66);
  });

  // 兵棋：真实军团（城内军团移到城外展示位）或演示军团
  var armyTexCache = {};
  function armyTex(color) {
    if (armyTexCache[color]) return armyTexCache[color];
    var t = makeCanvasTex(128, 88, function (g) {
      g.clearRect(0, 0, 128, 88);
      g.fillStyle = '#f2e8d2'; g.strokeStyle = color; g.lineWidth = 8;
      g.beginPath(); g.rect(8, 8, 112, 72); g.fill(); g.stroke();
      g.strokeStyle = '#2a2620'; g.lineWidth = 6;
      g.beginPath(); g.moveTo(22, 22); g.lineTo(106, 66); g.moveTo(106, 22); g.lineTo(22, 66); g.stroke();
    });
    armyTexCache[color] = t; return t;
  }
  // 0.7.19 野战拓荒队/工程队：头顶圆形“垦/工”小徽（兵棋 GLB 缺失时也能分辨）
  var unitLabelGroup = new THREE.Group(), unitLabelMats = [], unitLabelTexCache = {};
  function unitLabelTex(glyph, color) {
    var key = glyph + '|' + color;
    if (unitLabelTexCache[key]) return unitLabelTexCache[key];
    var t = makeCanvasTex(128, 128, function (g) {
      g.clearRect(0, 0, 128, 128);
      g.beginPath(); g.arc(64, 64, 60, 0, Math.PI * 2); g.fillStyle = color; g.fill();
      g.beginPath(); g.arc(64, 64, 54, 0, Math.PI * 2); g.lineWidth = 6; g.strokeStyle = '#e6cf94'; g.stroke();
      g.beginPath(); g.arc(64, 64, 46, 0, Math.PI * 2); g.fillStyle = '#f4ead0'; g.fill();
      g.fillStyle = '#3a2a1a'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = 'bold 52px "KaiTi","STKaiti","FangSong","SimSun",serif'; g.fillText(glyph, 64, 67);
    });
    unitLabelTexCache[key] = t; return t;
  }
  function addUnitLabel(glyph, color, x, y, z, tile) {
    var mat = new THREE.SpriteMaterial({ map: unitLabelTex(glyph, color), transparent: true, depthWrite: false });
    var sp = new THREE.Sprite(mat);
    sp.position.set(x, y + 1.15, z);
    sp.scale.set(0.62, 0.62, 1);
    sp.userData.unitLabelGlyph = glyph; sp.userData.unitTile = tile;
    unitLabelMats.push(mat); unitLabelGroup.add(sp);
  }
  if (LC.Map3D) LC.Map3D._unitLabelInfo = function () {
    var rr = renderer.domElement.getBoundingClientRect(), v = new THREE.Vector3(), out = [];
    for (var i = 0; i < unitLabelGroup.children.length; i++) {
      var sp = unitLabelGroup.children[i]; v.copy(sp.position).project(camera);
      out.push({ glyph: sp.userData.unitLabelGlyph, tile: sp.userData.unitTile,
        x: rr.left + (v.x * 0.5 + 0.5) * rr.width, y: rr.top + (-v.y * 0.5 + 0.5) * rr.height, z: v.z });
    }
    return out;
  };
  (function () {
    var __dispCount = {}, __dispSeen = {};
    var __field = armyEntries.filter(function (a) { return !a.inCity; });
    __field.forEach(function (a) { var k0 = a.dispTile || a.tile; __dispCount[k0] = (__dispCount[k0] || 0) + 1; });
    __field.forEach(function (a) {
      var dtile = a.dispTile || a.tile, t = st.tiles[dtile]; if (!t) return;
      var c = centerOf(t), total = __dispCount[dtile] || 1, ord = __dispSeen[dtile] || 0; __dispSeen[dtile] = ord + 1;
      // 0.7.7 修复：同一展示格上的多个军团（守军+拓荒队，或展示格与真实驻军重合）在格内错开摆放，避免完全重叠
      var ox = 0, oz = 0;
      if (total > 1) { var ang = (ord / total) * Math.PI * 2 + Math.PI / 2, rad = total === 2 ? 0.30 : 0.34; ox = Math.cos(ang) * rad; oz = Math.sin(ang) * rad; }
      var px = c.x + ox, pz = c.z + oz, y0 = Math.max(SEA_Y + 0.015, terrainY(px, pz));
      a.px = px; a.py = y0; a.pz = pz; // 0.7.17 低模棋子也要能按屏幕位置点中并映射回军团真实格
      var civ = st.civs[a.owner] || { color: '#c9a25a' };
      var kind = a.engineer ? 'engineer' : (a.settler ? 'settler' : '');
      if (window.LCChessModels) chessSpots.push({ tier: chessTier(a.count || 1), kind: kind, x: px, y: y0, z: pz, color: civ.color, tile: a.tile, dispTile: dtile, armyId: a.id });
      // 旧版低模兵棋始终建一份：GLB 加载失败/缺失时回退显示，加载成功后隐藏
      addArmyPiece(bmArmies, px, pz, y0, 1.10, hexLin(civ.color), a.count || 1);
      if (kind) addUnitLabel(kind === 'engineer' ? '工' : '垦', civ.color, px, y0, pz, a.tile);
      addFarSprite(armyTex(civ.color), px, y0 + 2.0, pz, 2.20 * S, 1.55 * S);
    });
  })();

  // 农田：城邑领地内平地上的小块田垄（减少大片空白地）
  region.forEach(function (t) {
    if (isWater(t) || t.terrain === 'mountain' || !t.cityId) return;
    if (!__tileSeen(t.i)) return;
    if (cityTileSet[t.i]) return;
    if (!(t.terrain === 'plains' || t.terrain === 'grassland' || t.terrain === 'desert_plains' || t.terrain === 'hills')) return;
    var cc0 = centerOf(t);
    for (var ci0 = 0; ci0 < cityCentersAll.length; ci0++) {
      if (Math.hypot(cc0.x - cityCentersAll[ci0].x, cc0.z - cityCentersAll[ci0].z) < 1.35 * S) return;
    }
    var c = centerOf(t), hv = ((t.q * 73856093) ^ (t.r * 19349663)) >>> 0;
    function rnd() { hv = (Math.imul(hv, 1664525) + 1013904223) >>> 0; return (hv >>> 8) % 1000 / 1000; }
    var cols = ['#b8ae6c', '#98a05e', '#c8b47a', '#8f9a58'];
    for (var k = 0; k < (rnd() < 0.55 ? 2 : 1); k++) {
      var ox = (rnd() - 0.5) * 0.36 * S, oz = (rnd() - 0.5) * 0.36 * S, ang = rnd() * Math.PI, hw = 0.21 * S, hh = 0.10 * S;
      var ca = Math.cos(ang), sa = Math.sin(ang), pts = [];
      var quadPts = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
      for (var pi = 0; pi < 4; pi++) {
        var x = c.x + ox + quadPts[pi][0] * ca - quadPts[pi][1] * sa, z = c.z + oz + quadPts[pi][0] * sa + quadPts[pi][1] * ca;
        pts.push([x, Math.max(SEA_Y + 0.015, terrainY(x, z)) + 0.035, z]);
      }
      bmFields.quad(pts[0], pts[1], pts[2], pts[3], hexLin(cols[(rnd() * cols.length) | 0]));
    }
  });

  // 地块改良 / 资源点 / 道路与桥（全部由 state 驱动；近景出现）
  function propY(x, z) { return Math.max(SEA_Y + 0.015, terrainY(x, z)) + 0.07; }
  region.forEach(function (t) {
    if (isWater(t) || t.terrain === 'mountain') return;
    if (!__tileSeen(t.i)) return;
    if (LC.Game.cityCenterAt(st, t.i)) return;
    if (!(t.improvement && LC.C.IMPROVEMENTS[t.improvement]) && !(t.feature && LC.C.FEATURES[t.feature])) return;
    var c = centerOf(t), psc = 0.84, prad = 0.50 * psc;
    var y0 = Math.max(SEA_Y + 0.015, terrainY(c.x, c.z));
    for (var pk = 0; pk < 8; pk++) {
      var pa = pk / 8 * Math.PI * 2, px = c.x + Math.cos(pa) * prad * 1.38, pz = c.z + Math.sin(pa) * prad * 1.38;
      y0 = Math.max(y0, terrainY(px, pz));
    }
    y0 += 0.06;
    var isFarm = t.improvement === 'farm';
    var civ = st.civs[t.owner] || { color: '#c9a25a' };
    if (window.LCPropModels) {
      // 不再加台体：地物直接贴在地表上（模型已无底座板），中心点略沉 0.012 避免悬空
      var gy = Math.max(SEA_Y + 0.015, terrainY(c.x, c.z)) + 0.003;
      var prot = (((t.i * 37 + 11) % 5) * 0.16 - 0.32);
      if (t.improvement && LC.C.IMPROVEMENTS[t.improvement]) propSpots.push({ id: t.improvement, kind: 'improvement', x: c.x, y: gy, z: c.z, terrain: t.terrain, color: civ.color, rot: prot });
      else if (t.feature && LC.C.FEATURES[t.feature]) propSpots.push({ id: t.feature, kind: 'feature', x: c.x, y: gy, z: c.z, terrain: t.terrain, color: civ.color, rot: prot });
    } else {
      if (!isFarm) LCProps.foundation(bmProps, c.x, c.z, prad, y0, null, propY);
      if (t.improvement && LC.C.IMPROVEMENTS[t.improvement]) LCProps.build(bmProps, 'improvement', t.improvement, c.x, c.z, isFarm ? Math.max(SEA_Y + 0.015, terrainY(c.x, c.z)) + 0.04 : y0, psc, hexLin(civ.color), isFarm ? propY : null);
      else if (t.feature && LC.C.FEATURES[t.feature]) LCProps.build(bmProps, 'feature', t.feature, c.x, c.z, y0, psc, hexLin(civ.color));
    }
  });
  var drawnRoadEdges = {};
  region.forEach(function (t) {
    if (!t.road) return;
    if (!__tileSeen(t.i)) return;
    var a = centerOf(t), nbs = LC.Map.neighbors(st, t.q, t.r);
    nbs.forEach(function (nb) {
      var nt = st.tiles[nb]; if (!nt || (!nt.road && !LC.Game.cityCenterAt(st, nb))) return;
      if (!__tileSeen(nb)) return;
      if (nt.road && nb < t.i) return;
      var ek = Math.min(t.i, nb) + '-' + Math.max(t.i, nb);
      if (drawnRoadEdges[ek]) return; drawnRoadEdges[ek] = 1;
      var b = centerOf(nt), mx = (a.x + b.x) / 2 + (a.z - b.z) * 0.06, mz = (a.z + b.z) / 2 + (b.x - a.x) * 0.06;
      var isBridge = st.bridgeEdges && (st.bridgeEdges[ek] || st.bridgeEdges[t.i + '-' + nb] || st.bridgeEdges[nb + '-' + t.i]);
      if (isBridge) LCProps.bridge(bmProps, [a.x, a.z], [b.x, b.z], 0.12, propY);
      else LCProps.road(bmProps, [[a.x, a.z], [mx, mz], [b.x, b.z]], 0.11, hexLin('#c2a56d'), propY);
    });
  });

  // assemble
  var group = new THREE.Group();
  var terrainMesh = bmTer.build({ rough: 0.97, cast: false, receive: true });
  var seaMesh = bmSea.build({ rough: 0.78, cast: false, receive: false });
  var coastMesh = bmCoast.build({ rough: 0.96, cast: false, receive: true });
  var lakeMesh = bmLake.build({ rough: 0.74, cast: false, receive: true });
  var fallMesh = bmFall.build({ basic: true, cast: false, receive: false });
  group.add(terrainMesh); group.add(seaMesh); group.add(coastMesh); group.add(lakeMesh); group.add(fallMesh);
  if (riverPos2.length) {
    var rvGeo = new THREE.BufferGeometry();
    rvGeo.setAttribute('position', new THREE.Float32BufferAttribute(riverPos2, 3));
    rvGeo.setAttribute('uv', new THREE.Float32BufferAttribute(riverUV2, 2));
    group.add(new THREE.Mesh(rvGeo, new THREE.MeshBasicMaterial({ map: waterTex, side: THREE.DoubleSide })));
  }
  var mountainsMesh = bmMountain.build({ rough: 0.95, cast: true, receive: true });
  var citiesMesh = bmCities.build({ rough: 0.92, cast: true, receive: true });
  var cityDetailMesh = bmCityDetail.build({ rough: 0.92, cast: true, receive: true });
  var armiesMesh = bmArmies.build({ rough: 0.90, cast: true, receive: true });
  group.add(mountainsMesh); group.add(citiesMesh); group.add(cityDetailMesh); group.add(armiesMesh);
  var treesMesh = bmTrees.build({ rough: 0.94, cast: true, receive: true });
  group.add(treesMesh);
  var decoMesh = bmDeco.build({ rough: 0.96, cast: false, receive: true });
  group.add(decoMesh);
  var fieldsMesh = bmFields.build({ rough: 0.95, cast: false, receive: true });
  group.add(fieldsMesh);
  var propsMesh = bmProps.build({ rough: 0.94, cast: true, receive: true });
  group.add(propsMesh);
  if (false && terPos.length) {
    var tGeo = new THREE.BufferGeometry();
    tGeo.setAttribute('position', new THREE.Float32BufferAttribute(terPos, 3));
    tGeo.setAttribute('color', new THREE.Float32BufferAttribute(terCol, 3));
    group.add(new THREE.Mesh(tGeo, new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.10, side: THREE.DoubleSide,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    })));
  }
  if (riverPos.length) {
    var rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(riverPos, 3));
    group.add(new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: linColor('#4d8fb3'), side: THREE.DoubleSide })));
  }
  if (bankPos.length) {
    var bkg = new THREE.BufferGeometry(); bkg.setAttribute('position', new THREE.Float32BufferAttribute(bankPos, 3));
    group.add(new THREE.LineSegments(bkg, new THREE.LineBasicMaterial({ color: linColor('#24465c'), transparent: true, opacity: 0.85 })));
  }
  if (borderPos.length) {
    var bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(borderPos, 3));
    group.add(new THREE.LineSegments(bg, new THREE.LineBasicMaterial({ color: linColor('#f0d38c'), transparent: true, opacity: 0.95 })));
  }
  if (ownBorderBlackPos.length) {
    var obg = new THREE.BufferGeometry();
    obg.setAttribute('position', new THREE.Float32BufferAttribute(ownBorderBlackPos, 3));
    var obc = new THREE.Float32BufferAttribute(ownBorderBlackCol, 3);
    obg.setAttribute('color', obc);
    group.add(new THREE.Mesh(obg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 })));
  }
  if (ownBorderColorPos.length) {
    var ocg = new THREE.BufferGeometry();
    ocg.setAttribute('position', new THREE.Float32BufferAttribute(ownBorderColorPos, 3));
    var occ = new THREE.Float32BufferAttribute(ownBorderColorCol, 3);
    ocg.setAttribute('color', occ);
    group.add(new THREE.Mesh(ocg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7 })));
  }
  var gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gridEdges, 3));
  var gridLines = new THREE.LineSegments(gg, new THREE.LineBasicMaterial({ color: linColor('#2b1c12'), transparent: true, opacity: 0.20 }));
  gridLines.visible = false;
  group.add(gridLines);
  var wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(waterEdges, 3));
  var waterLines = new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: linColor('#143246'), transparent: true, opacity: 0.35 }));
  group.add(waterLines);

  var base = new THREE.Mesh(new THREE.BoxGeometry(bw + 2.6, 0.5, bd + 2.6),
    new THREE.MeshStandardMaterial({ color: linColor('#c8bb9f'), roughness: 0.93, metalness: 0 }));
  base.position.set(cx0, -0.72, cz0); base.receiveShadow = true;
  group.add(base);
  scene.add(group);
  buildGarrisonCards();
  group.add(unitLabelGroup);
  attachChessModels();
  attachPropModels();
  attachWonderModels();

  // ============ 0.7.22 B-007：3D 地图模式（关系 / 省份 / 资源 / 军团）============
  // 只对 __tileVisible 的格上色；覆盖层独立放置，不参与拾取；切模式只重建这一组网格。
  var __modeGroup = new THREE.Group(); __modeGroup.name = 'mapModeOverlay'; group.add(__modeGroup);
  var __modeMarkers = new THREE.Group(); __modeMarkers.name = 'mapModeMarkers'; group.add(__modeMarkers);
  var __mapMode = 'political';
  var __modeInfo = { mode: 'political', overlayTiles: 0, hatchTiles: 0, markers: 0, armyRings: 0, armyTinted: 0, pending: 'political' };
  var __washMats = null;
  function __modeMeshDispose(root) {
    if (!root) return;
    for (var i = root.children.length - 1; i >= 0; i--) {
      var ch = root.children[i];
      try { if (ch.geometry) ch.geometry.dispose(); } catch (e) { }
      var mats = ch.material ? (Array.isArray(ch.material) ? ch.material : [ch.material]) : [];
      for (var k = 0; k < mats.length; k++) {
        var m = mats[k]; if (!m) continue;
        try { if (m.map) m.map.dispose(); } catch (e) { }
        try { m.dispose(); } catch (e) { }
      }
      root.remove(ch);
    }
  }
  function __applyWash(on) {
    if (!__washMats) {
      __washMats = [];
      [terrainMesh, seaMesh, coastMesh, lakeMesh, mountainsMesh, citiesMesh, cityDetailMesh, armiesMesh, treesMesh, decoMesh, fieldsMesh, propsMesh].forEach(function (mesh) {
        if (!mesh || !mesh.material) return;
        var mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach(function (mat) { if (mat && mat.color) __washMats.push({ mat: mat, c: mat.color.clone() }); });
      });
    }
    for (var i = 0; i < __washMats.length; i++) {
      var o = __washMats[i]; o.mat.color.copy(o.c);
      if (on) o.mat.color.multiplyScalar(0.62);
    }
  }
  function __modeMarkerTex(glyph, color, label, improved, unknown) {
    var col = color || '#c9a25a';
    return makeCanvasTex(128, 128, function (g) {
      g.clearRect(0, 0, 128, 128);
      g.beginPath(); g.arc(64, 64, 58, 0, Math.PI * 2); g.fillStyle = 'rgba(8,12,14,0.84)'; g.fill();
      g.beginPath(); g.arc(64, 64, 58, 0, Math.PI * 2); g.lineWidth = 8; g.strokeStyle = unknown ? '#8b948f' : col; g.stroke();
      if (improved) { g.beginPath(); g.arc(64, 64, 49, 0, Math.PI * 2); g.lineWidth = 4; g.strokeStyle = '#e9e2d0'; g.stroke(); }
      g.fillStyle = '#f2ead2'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = 'bold 48px "KaiTi","STKaiti","FangSong","SimSun",serif'; g.fillText(glyph || '?', 64, 55);
      if (label) { g.font = 'bold 22px Georgia,"Times New Roman",serif'; g.fillStyle = '#f0d38c'; g.fillText(label, 64, 96); }
    });
  }
  function __buildModeOverlay(mode) {
    var MM = LC.MapModes; if (!MM || !MM.tileFill) return;
    var pos = [], col = [];
    function tri(a, b, c, color) {
      pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      col.push(color[0], color[1], color[2], color[0], color[1], color[2], color[0], color[1], color[2]);
    }
    function mid(a, b) {
      var mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2;
      return [mx, Math.max(SEA_Y + 0.015, terrainY(mx, mz)) + 0.07, mz];
    }
    function sub(a, b, c, depth, color) {
      if (depth <= 0) { tri(a, b, c, color); return; }
      var mab = mid(a, b), mbc = mid(b, c), mca = mid(c, a);
      sub(a, mab, mca, depth - 1, color); sub(mab, b, mbc, depth - 1, color);
      sub(mca, mbc, c, depth - 1, color); sub(mab, mbc, mca, depth - 1, color);
    }
    for (var i = 0; i < region.length; i++) {
      var t = region[i]; if (!t || isWater(t)) continue;
      var ti = (t.i === undefined || t.i === null) ? i : t.i;
      if (typeof __tileVisible === 'function' && !__tileVisible(ti)) continue;
      var fill = null; try { fill = MM.tileFill(st, ti, mode); } catch (e) { fill = null; }
      if (!fill || !fill.hex) continue;
      var color = hexLin(fill.hex), c = centerOf(t), cs = [];
      for (var k = 0; k < 6; k++) {
        var cc = cornerOf(c.x, c.z, k);
        cs.push([cc[0], Math.max(SEA_Y + 0.015, terrainY(cc[0], cc[1])) + 0.07, cc[1]]);
      }
      var ctr = [c.x, Math.max(SEA_Y + 0.015, terrainY(c.x, c.z)) + 0.07, c.z];
      for (var k2 = 0; k2 < 6; k2++) sub(ctr, cs[k2], cs[(k2 + 1) % 6], 1, color);
      __modeInfo.overlayTiles++;
    }
    if (!pos.length) return;
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    var mat = new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false,
      side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    });
    var mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = 7; __modeGroup.add(mesh);
  }
  function __buildResourceMarkers() {
    var MM = LC.MapModes; if (!MM || !MM.resourceOfTile) return;
    for (var i = 0; i < region.length; i++) {
      var t = region[i]; if (!t || !t.feature || isWater(t)) continue;
      var ti = (t.i === undefined || t.i === null) ? i : t.i;
      if (typeof __tileVisible === 'function' && !__tileVisible(ti)) continue;
      var ro = null; try { ro = MM.resourceOfTile(st, t); } catch (e) { ro = null; }
      if (!ro) continue;
      var color = ro.color || (MM.RES_COLORS && MM.RES_COLORS[ro.rid]) || '#c9b25a';
      var unknown = ro.revealed === false;
      var glyph = unknown ? '?' : (ro.glyph || (LC.C.FEATURES[t.feature] && LC.C.FEATURES[t.feature].glyph) || '?');
      var label = unknown ? '' : (ro.yield !== undefined ? String(Math.round(ro.yield * 10) / 10) : '');
      var tex = __modeMarkerTex(glyph, color, label, !!ro.improved, unknown);
      var mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
      var sp = new THREE.Sprite(mat); var c = centerOf(t);
      sp.position.set(c.x, Math.max(SEA_Y + 0.015, terrainY(c.x, c.z)) + 0.95, c.z);
      sp.scale.set(0.92, 0.92, 1); __modeMarkers.add(sp); __modeInfo.markers++;
    }
  }
  function __buildArmyRings() {
    var MM = LC.MapModes; if (!MM || !MM.armyState || !st.armies) return;
    for (var ai = 0; ai < st.armies.length; ai++) {
      var a = st.armies[ai], t = st.tiles[a.tile]; if (!t || isWater(t)) continue;
      if (typeof __ownerVisible === 'function' && !__ownerVisible(a.owner, a.tile)) continue;
      var state = MM.armyState(st, a);
      var hex = (MM.ARMY_COLORS && MM.ARMY_COLORS[state]) || '#e0b96a';
      var c = centerOf(t), geo = new THREE.RingGeometry(0.84, 1.0, 6);
      geo.rotateX(-Math.PI / 2);
      var mat = new THREE.MeshBasicMaterial({ color: hexLin(hex), transparent: true, opacity: 0.95, depthWrite: false, depthTest: false, side: THREE.DoubleSide, toneMapped: false });
      var ring = new THREE.Mesh(geo, mat);
      ring.position.set(c.x, Math.max(SEA_Y + 0.015, terrainY(c.x, c.z)) + 0.12, c.z);
      ring.renderOrder = 9; __modeMarkers.add(ring); __modeInfo.armyRings++;
    }
  }
  function __retintChessForMode(mode) {
    if (!chessGroup || !LC.MapModes) return 0;
    var tinted = 0;
    for (var i = 0; i < chessGroup.children.length; i++) {
      var inst = chessGroup.children[i], ud = inst.userData || {};
      var hex = ud.chessColor || '#c9a25a', state = null;
      if (mode === 'armies' && LC.Game && LC.Game.getArmy && ud.chessArmyId) {
        var ar = LC.Game.getArmy(st, ud.chessArmyId);
        if (ar) { state = LC.MapModes.armyState(st, ar); if (state && LC.MapModes.ARMY_COLORS[state]) hex = LC.MapModes.ARMY_COLORS[state]; }
      }
      inst.traverse(function (o) {
        if (!o.isMesh || !o.material) return;
        var mats = Array.isArray(o.material) ? o.material : [o.material];
        for (var k = 0; k < mats.length; k++) {
          var m = mats[k]; if (!m) continue;
          if (m.name === 'Faction' || m.name === 'FactionBase') {
            var nm = chessMatFor(m, hex, m.name === 'FactionBase' ? 0.62 : 1.0);
            if (Array.isArray(o.material)) o.material[k] = nm; else o.material = nm;
          }
        }
      });
      if (state) tinted++;
    }
    return tinted;
  }
  function __applyMapMode(mode) {
    if (!__modeGroup || !__modeMarkers) return;
    mode = mode || 'political';
    if (['political', 'resources', 'relations', 'provinces', 'armies'].indexOf(mode) < 0) mode = 'political';
    __mapMode = mode;
    __modeMeshDispose(__modeGroup); __modeMeshDispose(__modeMarkers);
    __modeInfo = { mode: mode, overlayTiles: 0, hatchTiles: 0, markers: 0, armyRings: 0, armyTinted: 0, pending: mode };
    var MM = LC.MapModes;
    if (!MM || mode === 'political') { __applyWash(false); __retintChessForMode('political'); return; }
    __applyWash(mode === 'resources' || mode === 'armies');
    if (mode === 'relations' || mode === 'provinces') __buildModeOverlay(mode);
    else if (mode === 'resources') __buildResourceMarkers();
    else if (mode === 'armies') __buildArmyRings();
    __modeInfo.armyTinted = __retintChessForMode(mode);
  }
  LC.Map3D._applyMapMode = __applyMapMode;
  LC.Map3D.setMapMode = function (mode) {
    LC.Map3D._pendingMode = mode || 'political';
    if (LC.Map3D._applyMapMode) LC.Map3D._applyMapMode(mode);
  };
  LC.Map3D._modeInfo = function () { return __modeInfo; };
  LC.Map3D._modeDiag = function () {
    var ids = [];
    if (chessGroup) {
      for (var di = 0; di < chessGroup.children.length; di++) {
        var ud = chessGroup.children[di].userData || {};
        ids.push({ tile: ud.chessTile, armyId: ud.chessArmyId, color: ud.chessColor });
      }
    }
    return { group: chessGroup ? chessGroup.children.length : -1, ids: ids, mode: __mapMode };
  };
  __applyMapMode((LC.UI && LC.UI.mapMode) || LC.Map3D._pendingMode || 'political');

  // sun fit
  sun.position.set(cx0 - 20, 16, cz0 - 15);
  sun.target.position.set(cx0, 0, cz0); scene.add(sun.target);
  sun.shadow.camera.left = -bw * 0.62; sun.shadow.camera.right = bw * 0.62;
  sun.shadow.camera.top = bd * 0.62; sun.shadow.camera.bottom = -bd * 0.62;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 90;
  sun.shadow.camera.updateProjectionMatrix();

  // camera fit
  var fitDist;
  function computeFit() {
    var vf = camera.fov * Math.PI / 180;
    var hNeed = bd * 0.58 + 2.0;
    var wNeed = bw * 0.6;
    fitDist = Math.max(hNeed / (2 * Math.tan(vf / 2)), wNeed / (2 * Math.tan(vf / 2) * camera.aspect)) * 1.6;
  }
  computeFit();
  var viewMode = 'top';
  var lastZoom = null;
  function setView(v) {
    viewMode = v;
    camTween = null;
    var target = new THREE.Vector3(cx0, 0.7, cz0);
    var polar = 0.16, az = 0, dist = fitDist * 1.02;
    if (v === 'top') { polar = 0.16; az = 0; dist = fitDist * 1.02; }
    else if (v === 'raised') { polar = 1.0; az = -0.55; dist = fitDist * 0.48; }
    else if (v === 'low') { polar = 1.33; az = -0.55; dist = fitDist * 0.42; target.set(cx0, 1.0, cz0); }
    else if (v === 'falls' && pickedFalls.length) {
      var pf = pickedFalls[0];
      target.set(pf.mx, (pf.top + pf.bottom) / 2, pf.mz);
      polar = 1.0; az = -0.55; dist = 8.5;
    }
    else if (v === 'city') {
      var cc = null;
      for (var ci = 0; ci < st.cities.length; ci++) {
        if (st.cities[ci].id === player.capitalCityId) { cc = st.cities[ci]; break; }
      }
      if (!cc && st.cities.length) cc = st.cities[0];
      if (cc) {
        var ct = st.tiles[cc.tile], cp = centerOf(ct);
        target.set(cp.x, Math.max(0.5, terrainY(cp.x, cp.z) + 0.4), cp.z);
      }
      polar = 0.95; az = -0.55; dist = 10.5;
    }
    var sp = Math.sin(polar);
    camera.position.set(target.x + Math.sin(az) * sp * dist, target.y + Math.cos(polar) * dist, target.z + Math.cos(az) * sp * dist);
    controls.target.copy(target); controls.update();
    lastZoom = fitDist / Math.max(0.001, camera.position.distanceTo(controls.target));
    Array.prototype.forEach.call(document.querySelectorAll('[data-view]'), function (b) { b.classList.toggle('active', b.getAttribute('data-view') === v); });
  }
  setView('top');
  if (Q.get('view') === 'raised') setView('raised');
  else if (Q.get('view') === 'top') setView('top');
  else if (Q.get('view') === 'city') setView('city');
  else if (Q.get('view') === 'falls') setView('falls');
  else if (Q.get('view') === 'low') setView('low');

  // UI text
  var genMs = performance.now() - t0;
  $('stTiles').textContent = String(counts.tiles);
  $('stCounts').textContent = counts.cities + ' / ' + counts.mountains + ' / ' + counts.forests;
  $('stGen').textContent = genMs.toFixed(1) + ' ms';
  $('chip').textContent = 'seed=' + seed + ' · 玩家 ' + player.name + ' · ' + sizeKey + ' ' + st.cols + '×' + st.rows + '（' + counts.tiles + ' 格）';
  var legend = $('legend');
  Object.keys(ownerCivs).forEach(function (id) {
    var civ = st.civs[Number(id)]; if (!civ) return;
    var row = document.createElement('div'); row.className = 'lg';
    var sw = document.createElement('span'); sw.className = 'sw'; sw.style.background = civ.color;
    row.appendChild(sw); row.appendChild(document.createTextNode(civ.name + (Number(id) === st.playerCiv ? '（玩家）' : '')));
    legend.appendChild(row);
  });
  var labelLayer = $('labelLayer'), labelDom = [];
  labelData.forEach(function (l) {
    var el = document.createElement('div'); el.className = 'clabel'; el.textContent = l.text;
    labelLayer.appendChild(el); labelDom.push({ el: el, x: l.x, y: l.y, z: l.z });
  });
  function updateLabels() {
    var v = new THREE.Vector3();
    for (var i = 0; i < labelDom.length; i++) {
      var l = labelDom[i]; v.set(l.x, l.y, l.z).project(camera);
      if (v.z > 1 || v.z < -1) { l.el.style.display = 'none'; continue; }
      l.el.style.display = 'block';
      l.el.style.left = ((v.x * 0.5 + 0.5) * host.clientWidth).toFixed(1) + 'px';
      l.el.style.top = ((-v.y * 0.5 + 0.5) * host.clientHeight).toFixed(1) + 'px';
    }
  }

  // 0.6.3 主游戏接入：2D 由主游戏自己的地图负责，本模块不接管 LC.Render
  var map2d = $('map2d');
  var R2 = null;
  var mode2D = false, dirty2D = false, drag2D = null, switchTimer = null, camTween = null;
  var hoverArmyIdx = -1, selectedArmyIdx = -1, armyScreen = [];
  function resize2D() {}
  function demoArmy2D() {
    var ctx = R2.ctx, dpr = Math.min(2, window.devicePixelRatio || 1);
    ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (var i = 0; i < armyEntries.length; i++) {
      var a = armyEntries[i]; if (a.real) continue;
      var p = R2.tileScreenPos(a.tile); if (!p) continue;
      var civ = st.civs[a.owner] || { color: '#c9a25a' };
      var z = R2.zoom, w = Math.max(20, 18 * z), h = w * 0.72;
      var x = p.x - w / 2, y = p.y - h / 2 - R2.S * z * 0.55;
      ctx.fillStyle = '#f2e8d2'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = civ.color; ctx.lineWidth = Math.max(2, 2.2 * z); ctx.strokeRect(x, y, w, h);
      ctx.strokeStyle = '#2a2620'; ctx.lineWidth = Math.max(1.3, 1.5 * z);
      ctx.beginPath();
      ctx.moveTo(x + w * 0.18, y + h * 0.2); ctx.lineTo(x + w * 0.82, y + h * 0.8);
      ctx.moveTo(x + w * 0.82, y + h * 0.2); ctx.lineTo(x + w * 0.18, y + h * 0.8);
      ctx.stroke();
    }
    ctx.restore();
  }
  function hexRgba(hex, a) {
    hex = String(hex || '#888888').replace('#', '');
    if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    var n = parseInt(hex, 16) || 0;
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  // 2D 与 3D 共用同一高度场/颜色场：预先烘焙成一张山体阴影图
  var stratTerrainCv = null;
  function buildStratTerrain() {
    var RW = 1600, RH = Math.max(32, Math.round(RW * bd / bw));
    var cv = document.createElement('canvas'); cv.width = RW; cv.height = RH;
    var g = cv.getContext('2d');
    var img = g.createImageData(RW, RH), data = img.data, step = 0.85;
    var maxH = 0.01;
    for (var mz = 0; mz < NZ; mz++) for (var mx = 0; mx < NX; mx++) if (HG[mz][mx] > maxH) maxH = HG[mz][mx];
    var lx = -0.42, ly = 0.80, lz = -0.43, ll = Math.sqrt(lx * lx + ly * ly + lz * lz);
    for (var py = 0; py < RH; py++) {
      var wz = Z0 + (py + 0.5) / RH * bd;
      for (var px = 0; px < RW; px++) {
        var wx = X0 + (px + 0.5) / RW * bw;
        var hc = terrainY(wx, wz);
        var hR = terrainY(wx + step, wz), hL = terrainY(wx - step, wz), hD = terrainY(wx, wz + step), hU = terrainY(wx, wz - step);
        var nx = -(hR - hL) / (2 * step) * 2.2, nz = -(hD - hU) / (2 * step) * 2.2, ny = 1;
        var nl = Math.sqrt(nx * nx + ny * ny + nz * nz);
        var dot = (lx * nx + ly * ny + lz * nz) / nl / ll;
        var shade = 0.80 + 0.78 * dot + 0.10 * Math.min(1, hc * 0.5);
        shade = Math.max(0.36, Math.min(1.30, shade));
        var col = terrainColorAt(wx, wz);
        var eT = Math.max(0, Math.min(1, (hc - 0.50) / Math.max(0.2, maxH - 0.50)));
        if (eT > 0.30) {
          var rk = Math.min(0.46, (eT - 0.30) * 1.05);
          col = [col[0] + (0.58 - col[0]) * rk, col[1] + (0.55 - col[1]) * rk, col[2] + (0.50 - col[2]) * rk];
        }
        if (eT > 0.84) {
          var sk = Math.min(0.55, (eT - 0.84) / 0.16 * 0.55);
          col = [col[0] + (0.92 - col[0]) * sk, col[1] + (0.92 - col[1]) * sk, col[2] + (0.88 - col[2]) * sk];
        }
        // 羊皮纸暖调、低饱和 + 纸纤维颗粒
        col = [col[0] + (0.72 - col[0]) * 0.24, col[1] + (0.64 - col[1]) * 0.24, col[2] + (0.47 - col[2]) * 0.24];
        var grain = Math.sin((px * 12.9898 + py * 78.233) * 0.5) * 43758.5453;
        grain = grain - Math.floor(grain);
        shade *= 0.96 + grain * 0.08;
        var idx = (py * RW + px) * 4;
        data[idx] = Math.min(255, Math.pow(Math.max(0, Math.min(1, col[0])), 0.68) * 255 * shade);
        data[idx + 1] = Math.min(255, Math.pow(Math.max(0, Math.min(1, col[1])), 0.68) * 255 * shade);
        data[idx + 2] = Math.min(255, Math.pow(Math.max(0, Math.min(1, col[2])), 0.68) * 255 * shade);
        data[idx + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    stratTerrainCv = cv;
  }
  // 优化后的 2D 战略地图：底图来自 3D 同源高度场山体阴影 + 政治/河流/城市/兵棋层
  function drawStrategyMap() {
    var ctx = R2.ctx, W = R2.W, H = R2.H, S = R2.S, z = R2.zoom;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.save();
    var bg = ctx.createRadialGradient(W * 0.5, H * 0.42, 60, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
    bg.addColorStop(0, '#2a2419'); bg.addColorStop(1, '#0d0c09');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.translate(R2.panX, R2.panY); ctx.scale(z, z);
    function poly(cx, cy, r) {
      ctx.beginPath();
      for (var k = 0; k < 6; k++) {
        var a = Math.PI / 6 + k * Math.PI / 3, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
        if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
    }
    function c2(t) { return { x: R2.ox + Math.sqrt(3) * S * (t.q + 0.5 * (t.r & 1)), y: R2.oy + 1.5 * S * t.r }; }
    if (!stratTerrainCv) buildStratTerrain();
    ctx.imageSmoothingEnabled = true;
    ctx.save();
    ctx.beginPath();
    ctx.rect(R2.ox - 0.92 * S, R2.oy - 1.05 * S, Math.sqrt(3) * S * st.cols + 0.92 * S, 1.5 * S * (st.rows - 1) + 2.05 * S);
    ctx.clip();
    ctx.drawImage(stratTerrainCv, R2.ox + X0 * S, R2.oy + Z0 * S, bw * S, bd * S);
    ctx.restore();
    for (var i = 0; i < st.tiles.length; i++) {
      var t = st.tiles[i], c = c2(t);
      if (isSeaTile(t) || isRiverTile(t)) {
        var col;
        if (isRiverTile(t)) col = (lakeSet && lakeSet[t.i]) ? '#7ba3a4' : '#4e7f91';
        else if (lakeSea[t.i]) col = '#7ba3a4';
        else if (t.terrain === 'coast') col = '#8fb3ad';
        else { var dd = seaDist[t.i]; col = dd === undefined ? '#3d5c6b' : (dd <= 1 ? '#7ba3a4' : (dd <= 2 ? '#5e8793' : '#3d5c6b')); }
        poly(c.x, c.y, S - 0.3); ctx.fillStyle = col; ctx.fill();
        poly(c.x, c.y, S - 0.3); ctx.lineWidth = 0.45; ctx.strokeStyle = 'rgba(20,30,32,0.06)'; ctx.stroke();
      } else {
        if (t.owner !== null && t.owner !== undefined && st.civs[t.owner]) {
          poly(c.x, c.y, S - 0.3); ctx.fillStyle = hexRgba(st.civs[t.owner].color, 0.19); ctx.fill();
        }
        poly(c.x, c.y, S - 0.3); ctx.lineWidth = 0.3; ctx.strokeStyle = 'rgba(40,30,16,0.06)'; ctx.stroke();
      }
    }
    // 海岸墨线（陆/水共享边，地图感）
    st.tiles.forEach(function (t) {
      if (isWater(t)) return;
      var c = c2(t), nbs = LC.Map.neighbors(st, t.q, t.r);
      for (var ni = 0; ni < nbs.length; ni++) {
        var nt = st.tiles[nbs[ni]];
        if (!nt || !isWater(nt)) continue;
        var nc = c2(nt), ang = Math.atan2(nc.y - c.y, nc.x - c.x) * 180 / Math.PI;
        var k = Math.round((ang - 60) / 60); k = ((k % 6) + 6) % 6;
        var a1 = Math.PI / 6 + k * Math.PI / 3, a2 = Math.PI / 6 + (k + 1) * Math.PI / 3;
        ctx.beginPath(); ctx.moveTo(c.x + Math.cos(a1) * S, c.y + Math.sin(a1) * S); ctx.lineTo(c.x + Math.cos(a2) * S, c.y + Math.sin(a2) * S);
        ctx.lineWidth = Math.max(0.08 * S, 1.3 / z); ctx.strokeStyle = 'rgba(34,38,33,0.55)'; ctx.stroke();
      }
    });
    Object.keys(st.riverEdges || {}).forEach(function (ek) {
      var lvl = st.riverEdges[ek], p = ek.split('-'), ta = st.tiles[+p[0]], tb = st.tiles[+p[1]];
      if (!ta || !tb || (ta.terrain === 'river' && tb.terrain === 'river')) return;
      var a = c2(ta), b = c2(tb), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      var dx = b.x - a.x, dy = b.y - a.y, len = Math.sqrt(dx * dx + dy * dy) || 1;
      var ux = -dy / len, uy = dx / len, half = S * 0.5;
      var x1 = mx - ux * half, y1 = my - uy * half, x2 = mx + ux * half, y2 = my + uy * half;
      var bulge = ((LC.Rng.hashStr(ek) % 9) - 4) / 40;
      var cxp = mx + (dx / len) * S * bulge * 2, cyp = my + (dy / len) * S * bulge * 2;
      ctx.save(); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(cxp, cyp, x2, y2);
      ctx.lineWidth = Math.max(1.2, S * (lvl === 2 ? 0.22 : 0.12));
      ctx.strokeStyle = lvl === 2 ? 'rgba(32,88,126,0.95)' : 'rgba(59,124,164,0.95)'; ctx.stroke();
      if (lvl === 2) {
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(cxp, cyp, x2, y2);
        ctx.lineWidth = Math.max(0.6, S * 0.07); ctx.strokeStyle = 'rgba(160,212,236,0.7)'; ctx.stroke();
      }
      ctx.restore();
    });
    st.tiles.forEach(function (t) {
      if (t.owner === null || t.owner === undefined) return;
      var c = c2(t), nbs = LC.Map.neighbors(st, t.q, t.r);
      for (var ni = 0; ni < nbs.length; ni++) {
        var nt = st.tiles[nbs[ni]];
        if (!nt || nt.owner === t.owner) continue;
        var nc = c2(nt), ang = Math.atan2(nc.y - c.y, nc.x - c.x) * 180 / Math.PI;
        var k = Math.round((ang - 60) / 60); k = ((k % 6) + 6) % 6;
        var a1 = Math.PI / 6 + k * Math.PI / 3, a2 = Math.PI / 6 + (k + 1) * Math.PI / 3;
        var x1b = c.x + Math.cos(a1) * S, y1b = c.y + Math.sin(a1) * S, x2b = c.x + Math.cos(a2) * S, y2b = c.y + Math.sin(a2) * S;
        ctx.beginPath(); ctx.moveTo(x1b, y1b); ctx.lineTo(x2b, y2b);
        ctx.lineWidth = Math.max(0.18 * S, 2.2 / z); ctx.strokeStyle = 'rgba(32,23,12,0.72)'; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x1b, y1b); ctx.lineTo(x2b, y2b);
        ctx.lineWidth = Math.max(0.09 * S, 1.2 / z);
        var oc = st.civs[t.owner]; ctx.strokeStyle = oc ? hexRgba(oc.color, 0.96) : 'rgba(240,230,205,0.7)'; ctx.stroke();
      }
    });
    // roads (only tiles that already have road data)
    st.tiles.forEach(function (t) {
      if (!t.road) return;
      var a = c2(t), nbs = LC.Map.neighbors(st, t.q, t.r);
      for (var ni = 0; ni < nbs.length; ni++) {
        var nb = nbs[ni], nt = st.tiles[nb];
        if (!nt || (!nt.road && !LC.Game.cityCenterAt(st, nb))) continue;
        if (nt.road && nb < t.i) continue;
        var b = c2(nt);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
        ctx.lineWidth = Math.max(0.12 * S, 1.5 / z); ctx.strokeStyle = 'rgba(62,45,26,0.72)'; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
        ctx.lineWidth = Math.max(0.065 * S, 0.8 / z); ctx.strokeStyle = 'rgba(233,207,154,0.92)'; ctx.stroke();
      }
    });
    ctx.restore();
    // cities (screen space)
    st.cities.forEach(function (city) {
      var t = st.tiles[city.tile]; if (!t) return;
      var c = c2(t), sx = R2.panX + c.x * z, sy = R2.panY + c.y * z;
      if (sx < -80 || sx > W + 80 || sy < -80 || sy > H + 80) return;
      var civ = st.civs[city.owner] || { color: '#c9a25a' };
      var r = Math.max(6, S * z * 0.52);
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, 6.2832); ctx.fillStyle = 'rgba(11,17,22,0.95)'; ctx.fill();
      ctx.lineWidth = Math.max(2, r * 0.22); ctx.strokeStyle = civ.color; ctx.stroke();
      var tw = r * 0.55;
      ctx.fillStyle = '#e9dfc9'; ctx.fillRect(sx - tw * 0.35, sy - r * 0.1, tw * 0.7, r * 0.75);
      ctx.beginPath(); ctx.moveTo(sx - tw * 0.5, sy - r * 0.08); ctx.lineTo(sx, sy - r * 0.65); ctx.lineTo(sx + tw * 0.5, sy - r * 0.08); ctx.closePath();
      ctx.fillStyle = civ.color; ctx.fill();
      if (city.capital) { ctx.fillStyle = '#f0d38c'; ctx.font = '700 ' + Math.max(10, r * 1.1) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('★', sx + r * 0.95, sy - r * 0.85); }
      var fs = Math.max(10.5, Math.min(15, S * z * 0.33));
      ctx.font = '600 ' + fs + 'px "Noto Serif SC","Songti SC",serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      var tw2 = ctx.measureText(city.name).width, lw = tw2 + 10, lh = fs + 6, lx = sx - lw / 2, ly = sy + r + 4;
      ctx.fillStyle = 'rgba(236,223,194,0.94)'; ctx.fillRect(lx, ly, lw, lh);
      ctx.strokeStyle = 'rgba(58,40,20,0.82)'; ctx.lineWidth = 1; ctx.strokeRect(lx, ly, lw, lh);
      ctx.fillStyle = hexRgba(civ.color, 0.95); ctx.fillRect(lx, ly, 3, lh);
      ctx.fillStyle = '#2c1c0e'; ctx.fillText(city.name, sx + 1.5, ly + lh / 2 + 0.5);
    });
    // resources / improvements (screen space)
    st.tiles.forEach(function (t) {
      var fc = t.feature ? LC.C.FEATURES[t.feature] : null;
      var im = t.improvement ? LC.C.IMPROVEMENTS[t.improvement] : null;
      if (!fc && !(im && z >= 1.8)) return;
      var c = c2(t), sx = R2.panX + c.x * z, sy = R2.panY + c.y * z;
      if (sx < -40 || sx > W + 40 || sy < -40 || sy > H + 40) return;
      if (fc) {
        var rr = Math.max(8, Math.min(14, S * z * 0.34)), x0 = sx - (im && z >= 1.8 ? rr * 1.15 : 0), y0 = sy - S * z * 0.28;
        ctx.beginPath(); ctx.arc(x0, y0, rr, 0, 6.2832);
        ctx.fillStyle = 'rgba(244,235,214,0.92)'; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = hexRgba(fc.color, 0.95); ctx.stroke();
        ctx.fillStyle = '#3a2a18'; ctx.font = '700 ' + Math.round(rr * 1.15) + 'px "Noto Serif SC","SimSun",serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(fc.glyph || '?', x0, y0 + 1);
      }
      if (im && z >= 1.8) {
        var ri = Math.max(6, Math.min(10, S * z * 0.25)), xi = sx + S * z * 0.40, yi = sy + S * z * 0.18;
        ctx.beginPath(); ctx.arc(xi, yi, ri, 0, 6.2832);
        ctx.fillStyle = 'rgba(238,228,205,0.88)'; ctx.fill();
        ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(83,67,42,0.85)'; ctx.stroke();
        ctx.fillStyle = '#4a3820'; ctx.font = '600 ' + Math.round(ri * 1.1) + 'px "Noto Serif SC","SimSun",serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(im.glyph || '?', xi, yi + 1);
      }
    });
    // armies (screen space): 国色底 + 旗/编制数字 + 档位点(1~5)，悬停才显示完整信息
    armyScreen = [];
    var byTile = {};
    st.armies.forEach(function (a, idx) { (byTile[a.tile] = byTile[a.tile] || []).push({ a: a, idx: idx }); });
    Object.keys(byTile).forEach(function (tid) {
      var t = st.tiles[+tid]; if (!t) return;
      var c = c2(t), arr = byTile[tid], hasCity = !!LC.Game.cityCenterAt(st, +tid);
      var sx = R2.panX + c.x * z, sy = R2.panY + c.y * z;
      if (sx < -90 || sx > W + 90 || sy < -90 || sy > H + 90) return;
      for (var k = 0; k < arr.length; k++) {
        var it = arr[k], a = it.a, cnt = a.divisions ? a.divisions.length : 0;
        var tier = cnt <= 3 ? 1 : (cnt <= 6 ? 2 : (cnt <= 9 ? 3 : (cnt <= 12 ? 4 : 5)));
        var w = Math.max(24, Math.min(44, S * z * 1.28)), h = w * 0.68;
        var cx0 = sx + (k - (arr.length - 1) / 2) * w * 1.16;
        var ax = cx0 - w / 2, ay = sy - (hasCity ? S * z * 0.95 : S * z * 0.48) - h / 2;
        var civ = st.civs[a.owner] || { color: '#c9a25a' };
        var sel = it.idx === selectedArmyIdx || it.idx === hoverArmyIdx;
        ctx.fillStyle = 'rgba(10,12,10,0.35)'; ctx.fillRect(ax + 2, ay + 3, w, h);
        ctx.fillStyle = civ.color; ctx.fillRect(ax, ay, w, h);
        ctx.lineWidth = sel ? 3 : 1.6;
        ctx.strokeStyle = sel ? '#ffe9ad' : 'rgba(245,235,210,0.95)';
        ctx.strokeRect(ax, ay, w, h);
        if (sel) { ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,225,150,0.9)'; ctx.strokeRect(ax - 4, ay - 4, w + 8, h + 8); }
        var fx = ax + w * 0.13, fy = ay + h * 0.24;
        ctx.fillStyle = 'rgba(255,248,230,0.96)';
        ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + w * 0.20, fy + h * 0.11); ctx.lineTo(fx, fy + h * 0.22); ctx.closePath(); ctx.fill();
        ctx.fillRect(fx - 0.8, fy, 1.5, h * 0.46);
        ctx.fillStyle = '#fff6e2'; ctx.font = '700 ' + Math.max(12, h * 0.64) + 'px "Noto Serif SC","SimSun",serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(cnt), ax + w * 0.58, ay + h * 0.52);
        if (w >= 31) { ctx.font = '600 ' + Math.max(8, h * 0.28) + 'px sans-serif'; ctx.fillText('队', ax + w * 0.84, ay + h * 0.72); }
        if (z >= 1.35) {
          for (var d = 0; d < tier; d++) {
            ctx.beginPath(); ctx.arc(ax + w - 7 - d * 7, ay + 6, 2.1, 0, 6.2832);
            ctx.fillStyle = '#ffe9ad'; ctx.fill();
          }
        }
        armyScreen.push({ idx: it.idx, x: ax, y: ay, w: w, h: h });
      }
    });
    var vg = ctx.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.42, W * 0.5, H * 0.5, Math.max(W, H) * 0.82);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.28)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  function updateViewButtons(v) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-view]'), function (b) { b.classList.toggle('active', b.getAttribute('data-view') === v); });
  }
  function setMode2D(on, instant) {
    var next = !!on;
    if (next === mode2D && !instant) return;
    mode2D = next;
    var ll = document.getElementById('labelLayer'); if (ll) ll.style.display = mode2D ? 'none' : 'block';
    clearTimeout(switchTimer);
    if (mode2D) {
      map2d.style.display = 'block';
      dirty2D = true;
      if (instant) {
        map2d.style.transition = 'none'; map2d.style.opacity = '1'; map2d.style.pointerEvents = 'auto';
        renderer.domElement.style.visibility = 'hidden';
      } else {
        map2d.style.transition = 'none'; map2d.style.opacity = '0'; map2d.style.pointerEvents = 'none';
        void map2d.offsetWidth;
        map2d.style.transition = 'opacity .42s ease'; map2d.style.opacity = '1';
        switchTimer = setTimeout(function () {
          map2d.style.pointerEvents = 'auto';
          renderer.domElement.style.visibility = 'hidden';
        }, 430);
      }
    } else {
      renderer.domElement.style.visibility = 'visible';
      var tipHide = document.getElementById('armyTip'); if (tipHide) tipHide.style.display = 'none';
      hoverArmyIdx = -1;
      if (instant) {
        map2d.style.display = 'none'; map2d.style.transition = 'none'; map2d.style.opacity = '0'; map2d.style.pointerEvents = 'none';
        return;
      }
      map2d.style.display = 'block';
      map2d.style.transition = 'opacity .42s ease';
      map2d.style.pointerEvents = 'none';
      map2d.style.opacity = '0';
      switchTimer = setTimeout(function () { if (!mode2D) map2d.style.display = 'none'; }, 440);
    }
  }
  function center2DOnWorld(wx, wz, zoom) {
    R2.computeLayout();
    R2.zoom = zoom || 1;
    if (wx === undefined) { R2.panX = 0; R2.panY = 0; }
    else {
      R2.panX = R2.W / 2 - R2.zoom * (R2.ox + (wx / S) * R2.S);
      R2.panY = R2.H / 2 - R2.zoom * (R2.oy + (wz / S) * R2.S);
    }
    R2.clampView(); dirty2D = true;
  }
  function tweenCamera(tx, ty, tz, fromPolar, toPolar, dur, dist) {
    camTween = { t0: performance.now(), dur: dur, tx: tx, ty: ty, tz: tz, p0: fromPolar, p1: toPolar, az: -0.55, dist: dist };
    var sp = Math.sin(fromPolar);
    camera.position.set(tx + Math.sin(-0.55) * sp * dist, ty + Math.cos(fromPolar) * dist, tz + Math.cos(-0.55) * sp * dist);
    controls.target.set(tx, ty, tz); controls.update();
  }
  // 0.7.22 B-007 镜头跟随：保持用户当前角度/缩放，只把目标点缓动到军团新格
  var followCam = null;
  function focusTileFollow(idx, opts) {
    if (mode2D || camTween) return false;
    var t = st.tiles[idx]; if (!t) return false;
    var c = centerOf(t);
    var target = new THREE.Vector3(c.x, Math.max(0.5, terrainY(c.x, c.z) + 0.4), c.z);
    var off = camera.position.clone().sub(controls.target);
    followCam = { t0: performance.now(), dur: (opts && opts.dur) || 450, fromT: controls.target.clone(), toT: target, off: off, tile: idx };
    LC.Map3D._focusInfoData = { tile: idx, target: target.toArray(), t0: followCam.t0, active: true };
    return true;
  }
  LC.Map3D._applyFollow = focusTileFollow;
  LC.Map3D.followTile = function (idx, opts) {
    LC.Map3D._pendingFollowTile = { idx: idx, t: performance.now() };
    if (LC.Map3D.active && LC.Map3D._applyFollow) return LC.Map3D._applyFollow(idx, opts);
    return false;
  };
  LC.Map3D._focusInfo = function () { return LC.Map3D._focusInfoData || null; };
  function enter3DFrom2D() {
    R2.computeLayout();
    var bx = (R2.W / 2 - R2.panX) / R2.zoom, by = (R2.H / 2 - R2.panY) / R2.zoom;
    var wx = (bx - R2.ox) / R2.S * S, wz = (by - R2.oy) / R2.S * S;
    wx = Math.max(cx0 - bw / 2, Math.min(cx0 + bw / 2, wx));
    wz = Math.max(cz0 - bd / 2, Math.min(cz0 + bd / 2, wz));
    var zoom3 = Math.max(1.6, Math.min(3.2, R2.zoom * 0.75));
    var dist = fitDist / zoom3;
    setMode2D(false);
    viewMode = 'raised';
    tweenCamera(wx, Math.max(0.5, terrainY(wx, wz) + 0.4), wz, 0.30, 0.95, 620, dist);
    lastZoom = fitDist / Math.max(0.001, camera.position.distanceTo(controls.target));
    updateViewButtons('raised');
  }
  function enter2DFrom3D() {
    var twx = controls.target.x, twz = controls.target.z;
    var zoom3 = fitDist / Math.max(0.001, camera.position.distanceTo(controls.target));
    var zoom2 = Math.max(0.85, Math.min(2.7, zoom3 * 1.05));
    camTween = null; viewMode = 'top';
    setMode2D(true);
    center2DOnWorld(twx, twz, zoom2);
    updateViewButtons('top');
  }
  setView('raised');
  Array.prototype.forEach.call(document.querySelectorAll('[data-view]'), function (b) {
    b.addEventListener('click', function () {
      var v = b.getAttribute('data-view');
      camTween = null;
      if (v === 'top') {
        setView('top'); setMode2D(true); center2DOnWorld(undefined, undefined, 1); updateViewButtons('top');
      } else { setMode2D(false); setView(v); }
    });
  });
  map2d.addEventListener('wheel', function (ev) {
    if (!mode2D) return;
    ev.preventDefault();
    var rect = map2d.getBoundingClientRect();
    R2.zoomAt(ev.clientX - rect.left, ev.clientY - rect.top, ev.deltaY < 0 ? 1.15 : 1 / 1.15);
    dirty2D = true;
    if (R2.zoom >= 2.75) enter3DFrom2D();
  }, { passive: false });
  map2d.addEventListener('pointerdown', function (ev) {
    if (!mode2D || ev.button !== 0) return;
    drag2D = { x: ev.clientX, y: ev.clientY, px: R2.panX, py: R2.panY };
    if (map2d.setPointerCapture) map2d.setPointerCapture(ev.pointerId);
  });
  map2d.addEventListener('pointermove', function (ev) {
    if (!drag2D) return;
    R2.panX = drag2D.px + (ev.clientX - drag2D.x);
    R2.panY = drag2D.py + (ev.clientY - drag2D.y);
    R2.clampView(); dirty2D = true;
  });
  map2d.addEventListener('pointerup', function () { drag2D = null; });
  map2d.addEventListener('pointercancel', function () { drag2D = null; });
  var armyTipEl = document.getElementById('armyTip');
  function armyTipText(idx) {
    var a = st.armies[idx]; if (!a) return '';
    var cnt = a.divisions ? a.divisions.length : 0;
    var leader = a.leaderId && st.chars[a.leaderId] ? st.chars[a.leaderId].name : '无';
    return '第' + (idx + 1) + '军团 · ' + cnt + '队 · 主将' + leader + (a.fleet ? '（水师）' : '');
  }
  function hitArmy(mx, my) {
    for (var i = armyScreen.length - 1; i >= 0; i--) {
      var m = armyScreen[i];
      if (mx >= m.x && mx <= m.x + m.w && my >= m.y && my <= m.y + m.h) return m.idx;
    }
    return -1;
  }
  function showArmyTip(x, y) {
    var idx = hoverArmyIdx >= 0 ? hoverArmyIdx : selectedArmyIdx;
    if (idx < 0 || !st.armies[idx]) { armyTipEl.style.display = 'none'; return; }
    armyTipEl.textContent = armyTipText(idx);
    armyTipEl.style.display = 'block';
    armyTipEl.style.left = Math.min(host.clientWidth - 260, x + 16) + 'px';
    armyTipEl.style.top = Math.min(host.clientHeight - 70, y + 16) + 'px';
  }
  map2d.addEventListener('pointermove', function (ev) {
    if (!mode2D || drag2D) return;
    var rect = map2d.getBoundingClientRect();
    var idx = hitArmy(ev.clientX - rect.left, ev.clientY - rect.top);
    if (idx !== hoverArmyIdx) { hoverArmyIdx = idx; dirty2D = true; }
    if (idx >= 0) { showArmyTip(ev.clientX, ev.clientY); }
    else if (selectedArmyIdx >= 0) { showArmyTip(ev.clientX, ev.clientY); }
    else { armyTipEl.style.display = 'none'; }
  });
  map2d.addEventListener('click', function (ev) {
    if (!mode2D) return;
    var rect = map2d.getBoundingClientRect();
    var idx = hitArmy(ev.clientX - rect.left, ev.clientY - rect.top);
    selectedArmyIdx = idx >= 0 ? (selectedArmyIdx === idx ? -1 : idx) : -1;
    if (selectedArmyIdx >= 0) showArmyTip(ev.clientX, ev.clientY);
    else { hoverArmyIdx = -1; armyTipEl.style.display = 'none'; }
    dirty2D = true;
  });
  map2d.addEventListener('pointerleave', function () {
    if (selectedArmyIdx < 0) { hoverArmyIdx = -1; armyTipEl.style.display = 'none'; dirty2D = true; }
  });
  $('btnGrid').addEventListener('click', function () {
    var on = !gridLines.visible; gridLines.visible = on; $('btnGrid').classList.toggle('active', on);
  });

  function __onResize() {
    camera.aspect = host.clientWidth / Math.max(1, host.clientHeight); camera.updateProjectionMatrix();
    renderer.setSize(host.clientWidth, host.clientHeight);
    computeFit();
  }
  window.addEventListener('resize', __onResize);

  var frames = 0, lastT = performance.now();
  var userDragging = false;
  renderer.domElement.addEventListener('pointerdown', function () { userDragging = true; });
  window.addEventListener('pointerup', function () { userDragging = false; });
  window.addEventListener('pointercancel', function () { userDragging = false; });
  function setLodMesh(mesh, k, cast) {
    if (!mesh) return;
    mesh.visible = k > 0.015;
    mesh.castShadow = !!cast && k > 0.55;
    mesh.renderOrder = 2;
    var mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (var mi = 0; mi < mats.length; mi++) {
      var m = mats[mi];
      if (k >= 0.995) {
        if (m.userData.fadeOn) { m.transparent = false; m.depthWrite = true; m.opacity = 1; m.needsUpdate = true; m.userData.fadeOn = false; }
      } else {
        if (!m.userData.fadeOn) { m.transparent = true; m.needsUpdate = true; m.userData.fadeOn = true; }
        m.opacity = k; m.depthWrite = true;
      }
    }
  }
  var __dead = false, __raf = 0;
  function animate() {
    if (__dead) return;
    __raf = requestAnimationFrame(animate);
    if (mode2D) {
      if (dirty2D) {
        try { drawStrategyMap(); } catch (err) { console.error(err); }
        dirty2D = false;
      }
      frames++;
      var now2 = performance.now();
      if (now2 - lastT > 700) {
        $('stTris').textContent = '—'; $('stCalls').textContent = '—';
        var fps2 = frames * 1000 / (now2 - lastT); $('stFps').textContent = fps2.toFixed(0);
        frames = 0; lastT = now2;
      }
      return;
    }
    if (waterTex) waterTex.offset.y = -(performance.now() * 0.00009) % 1;
    controls.update();
    if (followCam) {
      if (userDragging || camTween) {
        followCam = null; if (LC.Map3D._focusInfoData) LC.Map3D._focusInfoData.active = false;
      } else {
        var fnow = performance.now();
        var fk = Math.max(0, Math.min(1, (fnow - followCam.t0) / followCam.dur));
        fk = fk * fk * (3 - 2 * fk);
        controls.target.lerpVectors(followCam.fromT, followCam.toT, fk);
        camera.position.copy(controls.target).add(followCam.off);
        controls.update();
        if (fk >= 1) { followCam = null; if (LC.Map3D._focusInfoData) LC.Map3D._focusInfoData.active = false; }
      }
    }
    var camD = camera.position.distanceTo(controls.target);
    var zoom = fitDist / Math.max(0.001, camD);
    if (lastZoom === null) lastZoom = zoom;
    if (camTween) {
      var ct = performance.now(), ck = Math.max(0, Math.min(1, (ct - camTween.t0) / camTween.dur));
      ck = ck * ck * (3 - 2 * ck);
      var tvPolar = camTween.p0 + (camTween.p1 - camTween.p0) * ck;
      var tvDist = camTween.dist, spT = Math.sin(tvPolar), azT = camTween.az;
      camera.position.set(camTween.tx + Math.sin(azT) * spT * tvDist, camTween.ty + Math.cos(tvPolar) * tvDist, camTween.tz + Math.cos(azT) * spT * tvDist);
      controls.target.set(camTween.tx, camTween.ty, camTween.tz);
      controls.update();
      camD = camera.position.distanceTo(controls.target);
      zoom = fitDist / Math.max(0.001, camD);
      if (ck >= 1) { camTween = null; }
      lastZoom = zoom;
    } else if (!userDragging && Math.abs(zoom - lastZoom) > 0.0008) {
      var kz = smooth01((zoom - 1.05) / (2.1 - 1.05));
      var tgtPolar = 0.16 + (0.98 - 0.16) * kz;
      var offv = camera.position.clone().sub(controls.target);
      var sph = new THREE.Spherical().setFromVector3(offv);
      sph.phi += (tgtPolar - sph.phi) * 0.15;
      offv.setFromSpherical(sph);
      camera.position.copy(controls.target).add(offv);
      camera.lookAt(controls.target);
      controls.update();
      camD = camera.position.distanceTo(controls.target);
      zoom = fitDist / Math.max(0.001, camD);
    }
    lastZoom = zoom;
    if (zoom < 1.03 && !userDragging && !camTween) { if (LC.Map3D && LC.Map3D.close) LC.Map3D.close(); return; }
    var kFar = 1 - smooth01((zoom - 1.02) / 0.72);
    var k3D = smooth01((zoom - 1.10) / 0.80);
    var kTrees = smooth01((zoom - 1.25) / 1.05);
    var kCity = smooth01((zoom - 2.15) / 1.0);
    setLodMesh(mountainsMesh, k3D, true);
    setLodMesh(citiesMesh, k3D, true);
    setLodMesh(treesMesh, kTrees, true);
    setLodMesh(fieldsMesh, k3D, false);
    setLodMesh(propsMesh, k3D, true);
    setLodMesh(decoMesh, kTrees, false);
    if (propGroup) propGroup.visible = propActive && k3D > 0.015;
    // 0.7.7：兵棋就绪才隐藏旧版低模兵棋；加载中/失败时显示旧版（回退）
    var __armyLod = (chessActive && !window.__LCChessFail) ? 0 : k3D;
    setLodMesh(armiesMesh, __armyLod, true);
    if (chessGroup) chessGroup.visible = chessActive && k3D > 0.015;
    setLodMesh(cityDetailMesh, kCity, true);
    setLodMesh(coastMesh, k3D, false);
    setLodMesh(fallMesh, k3D, false);
    // 0.7.18 守军圆牌：始终面向镜头，轻微浮动；选中的守军所在城的圆牌略放大
    if (garrisonGroup) {
      garrisonGroup.visible = garrisonCardsOn && k3D > 0.05;
      if (garrisonGroup.visible) {
        var __gtm = performance.now(), __selGA = (LC.UI && LC.UI.selArmy) ? LC.Game.getArmy(st, LC.UI.selArmy) : null;
        for (var __gci = 0; __gci < garrisonGroup.children.length; __gci++) {
          var __gch = garrisonGroup.children[__gci];
          __gch.quaternion.copy(camera.quaternion);
          __gch.position.y = __gch.userData.baseY + Math.sin(__gtm * 0.0016 + __gch.userData.phase) * 0.028;
          var __gsc = (__selGA && __selGA.tile === __gch.userData.garrisonTile) ? 1.14 : 1.0;
          __gch.scale.set(__gsc, __gsc, __gsc);
        }
      }
    }
    if (unitLabelGroup) unitLabelGroup.visible = k3D > 0.05;
    renderer.render(scene, camera);
    updateLabels();
    frames++;
    var now = performance.now();
    if (now - lastT > 700) {
      $('stTris').textContent = renderer.info.render.triangles.toLocaleString();
      $('stCalls').textContent = String(renderer.info.render.calls);
      var fps = frames * 1000 / (now - lastT); $('stFps').textContent = fps.toFixed(0);
      frames = 0; lastT = now;
    }
  }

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

  $('loading').style.display = 'none';
  animate();
  window.__REAL_MAP_READY__ = { tiles: counts.tiles, cities: counts.cities, seed: seed };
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
