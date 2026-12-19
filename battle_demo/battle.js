/* 王冠与山河 · 0.6B2 指挥视角战场原型
 * 独立垂直切片：不修改主游戏；数据在内存中，不接存档。
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var viewport = $('viewport');
  var canvas = $('battleCanvas');
  var labels = $('labels');
  var mini = $('miniBattle');
  var miniCtx = mini ? mini.getContext('2d') : null;
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x08131c);
  scene.fog = new THREE.Fog(0x08131c, 62, 145);
  var camera = new THREE.PerspectiveCamera(42, 1, 0.1, 320);
  var cam = { x: 0, z: 0, dist: 43, pitch: 0.86, min: 20, max: 80 };
  var clock = new THREE.Clock();

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function gauss(x, z, cx, cz, rx, rz, amp) {
    var dx = (x - cx) / rx, dz = (z - cz) / rz;
    return amp * Math.exp(-(dx * dx + dz * dz));
  }
  function isRiver(x, z) { return Math.abs(x) < 2.6 && Math.abs(z) > 3.25; }
  function isFord(x, z) { return Math.abs(x) <= 2.8 && Math.abs(z) <= 3.35; }
  function isBank(x, z) { return Math.abs(x) > 2.6 && Math.abs(x) < 4.1 && Math.abs(z) > 3.3; }
  function isRoad(x, z) { return Math.abs(z) < 1.45 && Math.abs(x) > 2.6 && Math.abs(x) < 31; }
  function isForest(x, z) {
    return gauss(x, z, -15, 14, 6.5, 5.5, 1) > 0.42 ||
      gauss(x, z, 17, -13, 6.5, 5.0, 1) > 0.40 ||
      gauss(x, z, 17, 15, 5.6, 4.2, 1) > 0.45;
  }
  function terrainHeight(x, z) {
    var h = 0.12;
    h += gauss(x, z, -11, -10, 8, 7, 3.0);
    h += gauss(x, z, -15, 13, 6.8, 5.0, 0.8);
    h += gauss(x, z, 12, -12, 6.2, 4.6, 0.9);
    h += 0.25 * Math.sin(x * 0.21) * Math.cos(z * 0.18);
    if (isRiver(x, z)) h -= 0.92;
    return h;
  }
  function terrainDefense(x, z) {
    if (isForest(x, z)) return 1.10;
    if (terrainHeight(x, z) > 1.1) return 1.14;
    return 1;
  }
  function terrainSpeed(x, z) {
    var m = 1;
    if (isForest(x, z)) m *= 0.68;
    if (terrainHeight(x, z) > 1.1) m *= 0.84;
    if (isRoad(x, z)) m *= 1.08;
    return m;
  }

  // ---------- terrain ----------
  var terrainGeo = new THREE.PlaneGeometry(64, 56, 80, 72);
  terrainGeo.rotateX(-Math.PI / 2);
  var pos = terrainGeo.attributes.position;
  var colors = [];
  var c = new THREE.Color();
  for (var ti = 0; ti < pos.count; ti++) {
    var tx = pos.getX(ti), tz = pos.getZ(ti);
    var ty = terrainHeight(tx, tz);
    pos.setY(ti, ty);
    if (isRiver(tx, tz)) c.setHex(0x264e5f);
    else if (isFord(tx, tz)) c.setHex(0x735b3d);
    else if (isRoad(tx, tz)) c.setHex(0x76664c);
    else if (isBank(tx, tz)) c.setHex(0x7c7352);
    else {
      c.copy(new THREE.Color(0x4f6b52)).lerp(new THREE.Color(0x726b56), clamp((ty - 0.3) / 2.5, 0, 1) * 0.8);
      if (isForest(tx, tz)) c.lerp(new THREE.Color(0x37543f), 0.6);
    }
    var shade = 0.88 + ((ti * 37) % 17) / 120;
    colors.push(c.r * shade, c.g * shade, c.b * shade);
  }
  terrainGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();
  var terrain = new THREE.Mesh(terrainGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0, flatShading: true }));
  terrain.receiveShadow = true;
  scene.add(terrain);
  var RAY = new THREE.Raycaster();

  var waterMat = new THREE.MeshLambertMaterial({ color: 0x2b5f76, transparent: true, opacity: 0.86 });
  [15.65, -15.65].forEach(function (z) {
    var ge = new THREE.PlaneGeometry(5.15, 24.7);
    ge.rotateX(-Math.PI / 2);
    var w = new THREE.Mesh(ge, waterMat);
    w.position.set(0, -0.42, z);
    scene.add(w);
  });
  var fordGeo = new THREE.PlaneGeometry(5.1, 6.7);
  fordGeo.rotateX(-Math.PI / 2);
  var ford = new THREE.Mesh(fordGeo, new THREE.MeshLambertMaterial({ color: 0x6e5438 }));
  ford.position.set(0, -0.34, 0);
  scene.add(ford);
  // A few planks/stones make the ford readable at a glance.
  for (var pi = -2; pi <= 2; pi++) {
    var plank = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.11, 0.52), new THREE.MeshLambertMaterial({ color: 0x8a6a46 }));
    plank.position.set(0, -0.25 + (Math.abs(pi) === 2 ? -0.08 : 0), pi * 1.18);
    scene.add(plank);
  }

  var treeGeoTrunk = new THREE.CylinderGeometry(0.09, 0.14, 1.0, 5);
  var treeGeoCrown = new THREE.ConeGeometry(0.72, 2.1, 7);
  var treeMatTrunk = new THREE.MeshLambertMaterial({ color: 0x3b2c20 });
  var treeMatCrown = new THREE.MeshLambertMaterial({ color: 0x2e4f35 });
  function rngFactory(seed) {
    var s = seed >>> 0;
    return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  }
  var rnd = rngFactory(7331);
  // Ford railings / bridge posts.
  var woodMat = new THREE.MeshLambertMaterial({ color: 0x6b5137 });
  for (var px = -3.2; px <= 3.21; px += 1.6) {
    [1.72, -1.72].forEach(function (pz) {
      var post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 1.05, 6), woodMat);
      post.position.set(px, 0.5, pz); post.castShadow = true; scene.add(post);
    });
  }
  [1.72, -1.72].forEach(function (rz) {
    var rail = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.12, 0.14), woodMat);
    rail.position.set(0, 0.92, rz); scene.add(rail);
  });

  // A small village and watchtower on the eastern bank give the field a sense of place.
  var houseBaseMat = new THREE.MeshLambertMaterial({ color: 0x97866d });
  var houseRoofMat = new THREE.MeshLambertMaterial({ color: 0x5c3d2d });
  function addHouse(hx, hz, size, rot) {
    var g = new THREE.Group();
    var base = new THREE.Mesh(new THREE.BoxGeometry(1.8 * size, 1.15 * size, 1.55 * size), houseBaseMat);
    base.position.y = 0.58 * size; base.castShadow = true; base.receiveShadow = true; g.add(base);
    var roof = new THREE.Mesh(new THREE.ConeGeometry(1.42 * size, 0.95 * size, 4), houseRoofMat);
    roof.position.y = 1.55 * size; roof.rotation.y = Math.PI / 4; roof.castShadow = true; g.add(roof);
    var chimney = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.6, 0.22), woodMat);
    chimney.position.set(0.42 * size, 1.85 * size, 0.2); g.add(chimney);
    g.position.set(hx, terrainHeight(hx, hz), hz); g.rotation.y = rot || 0;
    scene.add(g);
  }
  addHouse(23, 20, 1.0, 0.15); addHouse(26, 17, 0.9, -0.2); addHouse(21, 23, 0.9, 0.5);
  addHouse(27, 23, 0.8, 0.1); addHouse(24, -22, 0.95, -0.35); addHouse(27, -18, 0.8, 0.2);
  // watchtower near the east bank
  (function () {
    var tg = new THREE.Group();
    var tower = new THREE.Mesh(new THREE.BoxGeometry(1.35, 3.8, 1.35), new THREE.MeshLambertMaterial({ color: 0x796349 }));
    tower.position.y = 1.9; tower.castShadow = true; tg.add(tower);
    var top = new THREE.Mesh(new THREE.ConeGeometry(1.25, 1.0, 4), houseRoofMat);
    top.position.y = 4.2; top.rotation.y = Math.PI / 4; tg.add(top);
    var flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.8, 5), woodMat);
    flagPole.position.set(0.35, 5.1, 0); tg.add(flagPole);
    var flag = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.45, 0.03), new THREE.MeshLambertMaterial({ color: 0xa95040 }));
    flag.position.set(0.8, 5.75, 0); tg.add(flag);
    tg.position.set(20.4, terrainHeight(20.4, 4), 4);
    scene.add(tg);
  })();

  var treeCount = 0;
  for (var attempt = 0; attempt < 600 && treeCount < 96; attempt++) {
    var gx = -31 + rnd() * 62, gz = -27 + rnd() * 54;
    if (!isForest(gx, gz) || Math.abs(gx) < 4 || Math.abs(gz) < 3) continue;
    var tg = new THREE.Group();
    var trunk = new THREE.Mesh(treeGeoTrunk, treeMatTrunk); trunk.position.y = 0.5;
    var crown = new THREE.Mesh(treeGeoCrown, treeMatCrown); crown.position.y = 1.85;
    trunk.castShadow = true; crown.castShadow = true;
    tg.add(trunk, crown);
    var scale = 0.72 + rnd() * 0.55;
    tg.scale.setScalar(scale);
    tg.position.set(gx, terrainHeight(gx, gz), gz);
    scene.add(tg); treeCount++;
  }

  // Grass tufts, reeds and scattered stones make the ground read as terrain rather than a flat plane.
  var grassGeo = new THREE.ConeGeometry(0.12, 0.6, 4);
  var grassMat = new THREE.MeshLambertMaterial({ color: 0x58744b });
  var reedMat = new THREE.MeshLambertMaterial({ color: 0x7b8c56 });
  for (var gi = 0; gi < 130; gi++) {
    var gx2 = -31 + rnd() * 62, gz2 = -27 + rnd() * 54;
    if (isRiver(gx2, gz2) || isFord(gx2, gz2) || isRoad(gx2, gz2)) continue;
    var tuft = new THREE.Mesh(grassGeo, gi % 4 === 0 ? reedMat : grassMat);
    tuft.position.set(gx2, terrainHeight(gx2, gz2) + 0.26, gz2);
    tuft.scale.setScalar(0.7 + rnd() * 0.7);
    scene.add(tuft);
  }
  var rockGeo = new THREE.IcosahedronGeometry(0.42, 0);
  var rockMat = new THREE.MeshLambertMaterial({ color: 0x777365 });
  for (var ri = 0; ri < 30; ri++) {
    var rx = -31 + rnd() * 62, rz = -27 + rnd() * 54;
    if (isRiver(rx, rz) || isFord(rx, rz) || isRoad(rx, rz)) continue;
    var rock = new THREE.Mesh(rockGeo, rockMat);
    rock.castShadow = true; rock.receiveShadow = true;
    rock.position.set(rx, terrainHeight(rx, rz) + 0.18, rz);
    rock.scale.set(0.55 + rnd() * 0.65, 0.45 + rnd() * 0.55, 0.55 + rnd() * 0.65);
    rock.rotation.y = rnd() * Math.PI;
    scene.add(rock);
  }

  // ---------- lights / camera ----------
  scene.add(new THREE.HemisphereLight(0xdce7df, 0x17221e, 0.72));
  var sun = new THREE.DirectionalLight(0xffe8b8, 0.98);
  sun.position.set(-35, 55, 26);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -42; sun.shadow.camera.right = 42;
  sun.shadow.camera.top = 38; sun.shadow.camera.bottom = -38;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 150;
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  var moveMarker = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.82, 24),
    new THREE.MeshBasicMaterial({ color: 0xffdc82, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
  );
  moveMarker.rotation.x = -Math.PI / 2; moveMarker.visible = false;
  scene.add(moveMarker);
  var markerLife = 0;
  var arrows = [];
  var arrowGeo = new THREE.BoxGeometry(0.035, 0.035, 0.72);
  var arrowMat = new THREE.MeshBasicMaterial({ color: 0xffe6a0 });
  var dusts = [];
  var dustMat = (function () {
    var dc = document.createElement('canvas'); dc.width = 64; dc.height = 64;
    var dg = dc.getContext('2d');
    var grad = dg.createRadialGradient(32, 32, 2, 32, 32, 31);
    grad.addColorStop(0, 'rgba(224,211,178,.85)'); grad.addColorStop(0.45, 'rgba(202,188,155,.36)'); grad.addColorStop(1, 'rgba(180,168,138,0)');
    dg.fillStyle = grad; dg.fillRect(0, 0, 64, 64);
    return new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(dc), transparent: true, opacity: 0.6, depthWrite: false });
  })();
  function spawnDust(x, z) {
    var sp = new THREE.Sprite(dustMat.clone());
    sp.position.set(x + (Math.random() - 0.5) * 1.2, terrainHeight(x, z) + 0.28, z + (Math.random() - 0.5) * 1.2);
    sp.scale.setScalar(0.55 + Math.random() * 0.5);
    scene.add(sp); dusts.push({ sp: sp, t: 0, dur: 0.7 + Math.random() * 0.35, base: sp.scale.x });
  }

  function updateCamera() {
    var y = Math.sin(cam.pitch) * cam.dist;
    var z = Math.cos(cam.pitch) * cam.dist;
    camera.position.set(cam.x, y, cam.z + z);
    camera.lookAt(cam.x, 0, cam.z);
  }

  // ---------- units ----------
  var TYPES = {
    infantry: { name: '步兵', short: '步', atk: 1.00, def: 1.00, speed: 4.2, range: 2.8, men: 18 },
    heavy: { name: '重甲', short: '重', atk: 1.10, def: 1.32, speed: 2.9, range: 2.8, men: 15 },
    archer: { name: '弓兵', short: '弓', atk: 0.86, def: 0.78, speed: 3.7, range: 13.0, men: 16 },
    cavalry: { name: '骑兵', short: '骑', atk: 1.28, def: 0.94, speed: 6.4, range: 3.0, men: 12 }
  };
  var PLAYER_ORDER = [
    { type: 'heavy', name: '铁壁营', x: -17, z: 0 },
    { type: 'infantry', name: '左翼步营', x: -19, z: -8 },
    { type: 'infantry', name: '右翼步营', x: -19, z: 8 },
    { type: 'archer', name: '北弓营', x: -23, z: -13 },
    { type: 'archer', name: '南弓营', x: -23, z: 13 },
    { type: 'cavalry', name: '游骑营', x: -14, z: -18 }
  ];
  var ENEMY_ORDER = [
    { type: 'heavy', name: '赤甲营', x: 17, z: 0 },
    { type: 'infantry', name: '西拒步营', x: 19, z: 8 },
    { type: 'infantry', name: '东拒步营', x: 19, z: -8 },
    { type: 'archer', name: '南弓营', x: 23, z: 13 },
    { type: 'archer', name: '北弓营', x: 23, z: -13 },
    { type: 'cavalry', name: '疾风骑', x: 14, z: 18 }
  ];

  var soldiersGeo = {
    body: new THREE.CylinderGeometry(0.17, 0.23, 0.58, 6),
    head: new THREE.SphereGeometry(0.15, 6, 5),
    leg: new THREE.CylinderGeometry(0.055, 0.08, 0.42, 5),
    helmet: new THREE.ConeGeometry(0.17, 0.22, 6),
    shield: new THREE.BoxGeometry(0.38, 0.44, 0.08),
    spear: new THREE.CylinderGeometry(0.02, 0.025, 1.45, 4),
    bow: new THREE.TorusGeometry(0.28, 0.025, 4, 12, Math.PI),
    horse: new THREE.BoxGeometry(0.52, 0.40, 1.05),
    horseHead: new THREE.BoxGeometry(0.20, 0.28, 0.36),
    banner: new THREE.BoxGeometry(0.86, 0.46, 0.025),
    pole: new THREE.CylinderGeometry(0.025, 0.035, 2.4, 5),
    ring: new THREE.RingGeometry(1.72, 2.02, 24)
  };
  var sideBody = {
    player: [0x527ca6, 0x355e80, 0x6e94b5],
    enemy: [0xa65243, 0x76372e, 0xb66c59]
  };
  var sideFlag = { player: 0x4f86ba, enemy: 0xb65344 };

  function makeSoldier(type, side, mats) {
    var g = new THREE.Group();
    var legL = new THREE.Mesh(soldiersGeo.leg, mats.armor);
    var legR = new THREE.Mesh(soldiersGeo.leg, mats.armor);
    legL.position.set(-0.11, 0.22, 0); legR.position.set(0.11, 0.22, 0);
    g.add(legL, legR);
    var body = new THREE.Mesh(soldiersGeo.body, mats.body);
    body.position.y = 0.61; g.add(body);
    var head = new THREE.Mesh(soldiersGeo.head, mats.head);
    head.position.y = 1.08; g.add(head);
    var helmet = new THREE.Mesh(soldiersGeo.helmet, mats.armor);
    helmet.position.y = 1.24; g.add(helmet);
    if (type === 'heavy') {
      var shield = new THREE.Mesh(soldiersGeo.shield, mats.shield);
      shield.position.set(0.25, 0.68, 0.24); g.add(shield);
      var spear = new THREE.Mesh(soldiersGeo.spear, mats.weapon);
      spear.position.set(-0.28, 0.96, 0); spear.rotation.z = 0.08; g.add(spear);
    } else if (type === 'infantry') {
      var pike = new THREE.Mesh(soldiersGeo.spear, mats.weapon);
      pike.position.set(-0.25, 0.98, 0); pike.rotation.z = 0.06; g.add(pike);
    } else if (type === 'archer') {
      var bow = new THREE.Mesh(soldiersGeo.bow, mats.weapon);
      bow.position.set(-0.22, 0.83, 0.12); bow.rotation.set(Math.PI / 2, 0, 0); g.add(bow);
    } else if (type === 'cavalry') {
      var horse = new THREE.Mesh(soldiersGeo.horse, mats.horse);
      horse.position.y = 0.48; g.add(horse);
      var hh = new THREE.Mesh(soldiersGeo.horseHead, mats.horse);
      hh.position.set(0, 0.65, 0.57); g.add(hh);
      var hl = new THREE.Mesh(soldiersGeo.leg, mats.horse);
      var hr = new THREE.Mesh(soldiersGeo.leg, mats.horse);
      hl.position.set(-0.17, -0.02, 0.34); hr.position.set(0.17, -0.02, 0.34); g.add(hl, hr);
      var hlb = new THREE.Mesh(soldiersGeo.leg, mats.horse);
      var hrb = new THREE.Mesh(soldiersGeo.leg, mats.horse);
      hlb.position.set(-0.17, -0.02, -0.34); hrb.position.set(0.17, -0.02, -0.34); g.add(hlb, hrb);
      var rider = new THREE.Mesh(soldiersGeo.body, mats.body);
      rider.position.y = 0.98; rider.scale.setScalar(0.85); g.add(rider);
      var rh = new THREE.Mesh(soldiersGeo.head, mats.head);
      rh.position.y = 1.38; rh.scale.setScalar(0.9); g.add(rh);
      var rip = new THREE.Mesh(soldiersGeo.spear, mats.weapon);
      rip.position.set(-0.23, 1.13, 0); g.add(rip);
    }
    g.userData.legs = [legL, legR];
    return g;
  }

  function buildSquadVisual(s) {
    var group = new THREE.Group();
    var mats = {
      body: new THREE.MeshLambertMaterial({ color: sideBody[s.side][s.colorIdx % sideBody[s.side].length] }),
      head: new THREE.MeshLambertMaterial({ color: 0xd6b98f }),
      shield: new THREE.MeshLambertMaterial({ color: s.side === 'player' ? 0x9b7a41 : 0x8c2a20 }),
      weapon: new THREE.MeshLambertMaterial({ color: 0x9d9b8b }),
      horse: new THREE.MeshLambertMaterial({ color: 0x4c3526 }),
      armor: new THREE.MeshLambertMaterial({ color: s.side === 'player' ? 0x3e5668 : 0x643b30 })
    };
    s.mats = mats;
    var cols = Math.ceil(Math.sqrt(s.maxMen * 1.15));
    var rows = Math.ceil(s.maxMen / cols);
    for (var i = 0; i < s.maxMen; i++) {
      var col = i % cols, row = Math.floor(i / cols);
      var soldier = makeSoldier(s.type, s.side, mats);
      soldier.traverse(function (m) { if (m.isMesh) { m.castShadow = true; } });
      soldier.position.set((col - (cols - 1) / 2) * 0.67, 0, (row - (rows - 1) / 2) * 0.82);
      group.add(soldier); s.soldiers.push(soldier);
    }
    var ring = new THREE.Mesh(soldiersGeo.ring, new THREE.MeshBasicMaterial({
      color: s.side === 'player' ? 0xffe29a : 0xd55a48, transparent: true, opacity: 0.85, side: THREE.DoubleSide
    }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.045; ring.visible = false;
    group.add(ring); s.ring = ring;
    var pole = new THREE.Mesh(soldiersGeo.pole, new THREE.MeshLambertMaterial({ color: 0x5a4431 }));
    pole.position.set(0.86, 1.2, 0); group.add(pole);
    var flag = new THREE.Mesh(soldiersGeo.banner, new THREE.MeshLambertMaterial({ color: sideFlag[s.side], side: THREE.DoubleSide }));
    flag.position.set(1.3, 2.15, 0); flag.rotation.y = 0.25; group.add(flag);
    group.position.set(s.x, terrainHeight(s.x, s.z), s.z);
    scene.add(group); s.group = group;
    var hit = new THREE.Mesh(
      new THREE.CylinderGeometry(1.85, 1.85, 3.3, 8),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hit.position.y = 1.35; hit.userData.squad = s; group.add(hit); s.hit = hit;

    var el = document.createElement('div');
    el.className = 'unit-label ' + s.side;
    el.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      e.preventDefault(); e.stopPropagation();
      if (s.side === 'player') selectSquad(s, e.shiftKey);
    });
    el.addEventListener('contextmenu', function (e) {
      e.preventDefault(); e.stopPropagation();
      if (s.side === 'enemy' && battle.phase === 'battle' && selected.size) issueAttackOrder(s);
    });
    labels.appendChild(el); s.labelEl = el;
  }

  function createSquad(def, side, idx) {
    var type = TYPES[def.type];
    var s = {
      id: side + '_' + idx, side: side, type: def.type, def: type,
      name: side === 'player' ? def.name : '敌军·' + def.name,
      x: def.x, z: def.z, maxMen: type.men, men: type.men,
      strength: 1, org: 100, morale: 100, routing: false, removed: false,
      order: 'hold', orderPoint: null, leader: null, target: null,
      selected: false, soldiers: [], colorIdx: idx, group: null, ring: null, labelEl: null,
      cardEl: null, aiTimer: 0, note: '', crossZ: 0, shotTimer: 0, dustTimer: 0, hit: null
    };
    buildSquadVisual(s);
    if (s.group) s.group.scale.setScalar(1.32);
    return s;
  }

  var units = [];
  PLAYER_ORDER.forEach(function (d, i) { units.push(createSquad(d, 'player', i)); });
  ENEMY_ORDER.forEach(function (d, i) { units.push(createSquad(d, 'enemy', i)); });
  var playerUnits = units.filter(function (u) { return u.side === 'player'; });
  var enemyUnits = units.filter(function (u) { return u.side === 'enemy'; });
  var selected = new Set();

  var battle = {
    phase: 'deploy', paused: false, speed: 1, time: 0, autoMode: false,
    autoTimer: 0, enemyTimer: 0, ended: false
  };
  window.BATTLE = {
    state: battle, units: units, playerUnits: playerUnits, enemyUnits: enemyUnits,
    selectAll: function () { selectAll(); }, start: function (auto) { startBattle(!!auto); },
    selectType: function (type) { selected.clear(); playerUnits.forEach(function (u) { if (u.type === type) selected.add(u.id); }); refreshSelection(); },
    order: function (order) { applyOrder(order); },
    api: true
  };

  // ---------- selection / labels / cards ----------
  function unitScreen(u) {
    var v = new THREE.Vector3(u.x, terrainHeight(u.x, u.z) + 2.75, u.z).project(camera);
    var rect = viewport.getBoundingClientRect();
    return { x: (v.x * 0.5 + 0.5) * rect.width, y: (-v.y * 0.5 + 0.5) * rect.height };
  }
  function refreshSelection() {
    playerUnits.forEach(function (u) {
      u.selected = selected.has(u.id) && !u.removed;
      if (u.ring) u.ring.visible = u.selected;
    });
    updateCards();
    updateLabels();
  }
  function selectSquad(u, additive) {
    if (u.side !== 'player' || u.removed) return;
    if (!additive) selected.clear();
    if (selected.has(u.id) && additive) selected.delete(u.id); else selected.add(u.id);
    refreshSelection();
  }
  function selectAll() {
    selected.clear();
    playerUnits.forEach(function (u) { if (!u.removed && !u.routing) selected.add(u.id); });
    refreshSelection();
  }
  function clearSelection() { selected.clear(); refreshSelection(); }

  function buildCards() {
    var box = $('unitCards'); box.innerHTML = '';
    playerUnits.forEach(function (u) {
      var b = document.createElement('button');
      b.className = 'unit-card'; b.type = 'button'; b.dataset.uid = u.id;
      b.addEventListener('click', function (e) { e.preventDefault(); selectSquad(u, e.shiftKey); });
      box.appendChild(b); u.cardEl = b;
    });
    updateCards();
  }
  function barHtml(pct) { return '<div class="uc-bar"><i style="width:' + clamp(pct, 0, 100) + '%"></i></div>'; }
  function updateCards() {
    playerUnits.forEach(function (u) {
      if (!u.cardEl) return;
      u.cardEl.className = 'unit-card' + (u.selected ? ' selected' : '') + (u.routing ? ' routing' : '');
      u.cardEl.innerHTML = '<div class="uc-top"><span class="uc-name">' + u.name + '</span><span class="uc-type">' + u.def.name + '</span></div>' +
        '<div class="uc-sub"><span>' + (u.removed ? '已溃散' : (u.routing ? '溃散中' : '兵 ' + Math.ceil(u.maxMen * u.strength))) + '</span><span>' + u.order + '</span></div>' +
        '<div class="uc-bars">' + barHtml(u.strength * 100) + '<div class="uc-bar org"><i style="width:' + clamp(u.org, 0, 100) + '%"></i></div></div>';
    });
  }
  function updateLabels() {
    var vw = viewport.clientWidth, vh = viewport.clientHeight;
    units.forEach(function (u) {
      if (!u.labelEl) return;
      if (u.removed) { u.labelEl.style.display = 'none'; return; }
      var p = unitScreen(u);
      u.labelEl.style.left = clamp(p.x, 48, vw - 48) + 'px';
      u.labelEl.style.top = clamp(p.y, 70, vh - 32) + 'px';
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
  function setHint(txt) { $('hint').textContent = txt; }
  function fmtTime(t) { var s = Math.floor(t); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
  function drawMini() {
    if (!miniCtx) return;
    var w = mini.width, h = mini.height;
    miniCtx.clearRect(0, 0, w, h);
    miniCtx.fillStyle = '#102119'; miniCtx.fillRect(0, 0, w, h);
    // river band at x=0
    miniCtx.fillStyle = '#24566b'; miniCtx.fillRect(w / 2 - 8, 0, 16, h);
    // forest patches
    miniCtx.fillStyle = 'rgba(43,76,51,.95)';
    [[8, 34, 23], [46, 37, 20], [48, 14, 18]].forEach(function (f) {
      var fx = f[0] / 64 * w, fy = f[1] / 56 * h;
      miniCtx.beginPath(); miniCtx.ellipse(fx, fy, f[2], f[2] * 0.7, 0, 0, Math.PI * 2); miniCtx.fill();
    });
    // road
    miniCtx.strokeStyle = 'rgba(173,142,89,.8)'; miniCtx.lineWidth = 2;
    miniCtx.beginPath(); miniCtx.moveTo(0, h * 0.5); miniCtx.lineTo(w, h * 0.5); miniCtx.stroke();
    units.forEach(function (u) {
      if (u.removed) return;
      var x = (u.x + 32) / 64 * w, y = (u.z + 28) / 56 * h;
      miniCtx.beginPath(); miniCtx.arc(x, y, u.selected ? 4.2 : 2.7, 0, Math.PI * 2);
      miniCtx.fillStyle = u.side === 'player' ? '#7db4e7' : '#d56b59';
      miniCtx.fill();
      if (u.selected) { miniCtx.strokeStyle = '#ffe29a'; miniCtx.lineWidth = 1.2; miniCtx.stroke(); }
    });
  }

  // ---------- battle logic ----------
  function aliveTargets(u) { return (u.side === 'player' ? enemyUnits : playerUnits).filter(function (x) { return !x.removed; }); }
  function nearestEnemy(u) {
    var list = aliveTargets(u), best = null, bd = 1e9;
    list.forEach(function (x) {
      if (x.routing) return;
      var d = Math.hypot(x.x - u.x, x.z - u.z);
      if (d < bd) { bd = d; best = x; }
    });
    if (!best) {
      list.forEach(function (x) { var d = Math.hypot(x.x - u.x, x.z - u.z); if (d < bd) { bd = d; best = x; } });
    }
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
  function moveUnit(u, tx, tz, dt, speedMul) {
    var wx = tx, wz = tz;
    // The only crossing is the ford at (0,0). If the direct route crosses the river,
    // route through the ford first.
    if (u.x * tx < 0 && !(Math.abs(u.z) <= 3.4 && Math.abs(u.x) <= 4.4)) {
      wx = 0; wz = clamp(u.crossZ || 0, -2.1, 2.1);
    }
    var dx = wx - u.x, dz = wz - u.z;
    var d = Math.hypot(dx, dz);
    if (d < 0.18) return;
    var step = u.def.speed * (speedMul || 1) * terrainSpeed(u.x, u.z) * dt;
    step = Math.min(step, d);
    u.x += dx / d * step; u.z += dz / d * step;
    u.x = clamp(u.x, -33, 33); u.z = clamp(u.z, -27, 27);
    if (u.group) {
      u.group.position.set(u.x, terrainHeight(u.x, u.z), u.z);
      if (d > 0.2) u.group.rotation.y = Math.atan2(dx, dz);
    }
  }
  function fireArrow(u, target) {
    var start = new THREE.Vector3(u.x, terrainHeight(u.x, u.z) + 1.15, u.z);
    var end = new THREE.Vector3(target.x, terrainHeight(target.x, target.z) + 1.05, target.z);
    var mesh = new THREE.Mesh(arrowGeo, arrowMat);
    mesh.position.copy(start);
    mesh.lookAt(end);
    scene.add(mesh);
    arrows.push({ mesh: mesh, start: start, end: end, t: 0, dur: 0.42 });
  }
  function routUnit(u) {
    if (u.routing || u.removed) return;
    u.routing = true; u.order = 'retreat';
    selected.delete(u.id);
    if (u.ring) u.ring.visible = false;
    refreshSelection();
    updateForceStatus();
  }
  function attackTarget(u, tgt, dt) {
    if (u.routing || tgt.removed) return;
    var rate = 0.0105 * typeMod(u.type, tgt.type) * (0.68 + 0.32 * u.org / 100) * (0.62 + 0.38 * u.strength) * (u.order === 'charge' ? 1.20 : 1);
    rate /= (tgt.def.def * terrainDefense(tgt.x, tgt.z) * (0.82 + 0.18 * tgt.strength));
    var dmg = rate * dt;
    tgt.strength = Math.max(0, tgt.strength - dmg);
    tgt.org = Math.max(0, tgt.org - dmg * 55);
    tgt.morale = Math.max(0, tgt.morale - dmg * 88);
    if (tgt.strength <= 0.045 || tgt.morale <= 23) routUnit(tgt);
  }
  function updateUnit(u, dt) {
    if (u.removed) return;
    if (u.routing) {
      var edge = u.side === 'player' ? -36 : 36;
      moveUnit(u, edge, u.z, dt, 1.25);
      if (Math.abs(u.x) >= 34.6 || Math.abs(u.z) >= 27.6) {
        u.removed = true; u.strength = 0;
        if (u.group) u.group.visible = false;
        updateForceStatus();
      }
      return;
    }
    if (u.morale <= 23 || u.strength <= 0.045) { routUnit(u); return; }
    var enemy = nearestEnemy(u); if (!enemy) return;
    if (u.order === 'attack') {
      if (u.target && !u.target.removed && !u.target.routing) enemy = u.target;
      else { u.order = 'hold'; u.target = null; return; }
    }
    var d = Math.hypot(enemy.x - u.x, enemy.z - u.z);
    var rng = u.def.range;
    var moveTo = null, sp = 1, attack = false;
    if (u.order === 'hold') {
      if (d <= rng) attack = true;
    } else if (u.order === 'retreat') {
      moveTo = { x: u.side === 'player' ? -35 : 35, z: u.z };
    } else if (u.order === 'move') {
      if (u.orderPoint) moveTo = u.orderPoint;
    } else if (u.order === 'attack') {
      if (d > rng * 0.9) moveTo = { x: enemy.x, z: enemy.z };
      if (d <= rng) attack = true;
    } else if (u.order === 'advance') {
      if (d > rng * 0.92) moveTo = { x: enemy.x, z: enemy.z };
      if (d <= rng) attack = true;
    } else if (u.order === 'charge') {
      if (d > rng * 0.86) { moveTo = { x: enemy.x, z: enemy.z }; sp = 1.25; }
      if (d <= rng) attack = true;
    } else if (u.order === 'flank') {
      var sideSign = u.z < enemy.z ? -1 : 1;
      var flankD = clamp(d * 0.45, 3.5, 7);
      moveTo = { x: enemy.x + (u.side === 'player' ? -1.8 : 1.8), z: enemy.z + sideSign * flankD };
      if (d <= rng) attack = true;
    } else if (u.order === 'follow') {
      var lead = u.leader;
      if (!lead || lead.removed || lead.id === u.id) {
        if (d > rng * 0.92) moveTo = { x: enemy.x, z: enemy.z };
      } else {
        var ld = Math.hypot(lead.x - u.x, lead.z - u.z);
        if (ld > 4) moveTo = { x: lead.x, z: lead.z };
      }
      if (d <= rng) attack = true;
    }
    if (moveTo) moveUnit(u, moveTo.x, moveTo.z, dt, sp);
    if (u.order === 'move' && u.orderPoint && Math.hypot(u.orderPoint.x - u.x, u.orderPoint.z - u.z) < 0.32) {
      u.order = 'hold'; u.orderPoint = null;
    }
    // Recheck after moving for melee/archer contact.
    if (attack && Math.hypot(enemy.x - u.x, enemy.z - u.z) <= rng) {
      attackTarget(u, enemy, dt);
      if (u.type === 'archer' && u.shotTimer <= 0) { fireArrow(u, enemy); u.shotTimer = 0.36; }
    }
  }
  function setOrder(u, order) {
    if (u.side !== 'player' || u.removed || u.routing) return;
    u.order = order; u.orderPoint = null; u.target = null;
    if (order === 'follow') {
      var lead = playerUnits.find(function (x) { return x !== u && selected.has(x.id) && !x.removed && !x.routing; });
      if (!lead) lead = playerUnits.find(function (x) { return x !== u && !x.removed && !x.routing; });
      u.leader = lead || null;
    } else {
      u.leader = null;
    }
  }
  function issueAttackOrder(enemy) {
    if (battle.phase !== 'battle' || !enemy) return;
    var picked = playerUnits.filter(function (u) { return selected.has(u.id) && !u.removed && !u.routing; });
    if (!picked.length) { setHint('先选择我方小队'); return; }
    picked.forEach(function (u) { u.order = 'attack'; u.target = enemy; u.orderPoint = null; u.leader = null; });
    setHint('命令：攻击 ' + enemy.name);
  }
  function applyOrder(order) {
    if (battle.phase !== 'battle') return;
    var picked = playerUnits.filter(function (u) { return selected.has(u.id) && !u.removed && !u.routing; });
    if (!picked.length) { setHint('先选择我方小队（左键点击或拖拽框选）'); return; }
    picked.forEach(function (u) { setOrder(u, order); });
    setHint('命令：' + ({ advance: '前进', hold: '坚守', charge: '冲锋', follow: '跟随', flank: '包抄', retreat: '撤退' }[order] || order) + ' · ' + picked.length + ' 队');
  }
  function assignEnemyOrders() {
    enemyUnits.forEach(function (u) {
      if (u.removed || u.routing) return;
      var e = nearestEnemy(u); if (!e) return;
      var d = Math.hypot(e.x - u.x, e.z - u.z);
      if (u.type === 'archer') u.order = d > u.def.range * 0.85 ? 'advance' : 'hold';
      else if (u.type === 'cavalry') u.order = d > 4.5 ? 'flank' : 'charge';
      else u.order = d < 7 ? 'charge' : 'advance';
    });
  }
  function autoOrders() {
    playerUnits.forEach(function (u) {
      if (u.removed || u.routing) return;
      var e = nearestEnemy(u); if (!e) return;
      var d = Math.hypot(e.x - u.x, e.z - u.z);
      if (u.type === 'archer') u.order = d > u.def.range * 0.85 ? 'advance' : 'hold';
      else if (u.type === 'cavalry') u.order = d > 5 ? 'flank' : 'charge';
      else u.order = d < 7 ? 'charge' : 'advance';
    });
  }
  function startBattle(auto) {
    if (battle.phase !== 'deploy') return;
    battle.phase = 'battle';
    battle.autoMode = !!auto;
    if (battle.autoMode) { battle.speed = 2; $('btnSpeed2').classList.add('active'); $('btnSpeed1').classList.remove('active'); $('btnAuto').textContent = '自动指挥中'; }
    $('phaseText').textContent = '实时指挥';
    $('btnStart').disabled = true;
    $('phaseBanner').style.display = 'none';
    $('commandBar').classList.remove('hidden');
    playerUnits.forEach(function (u) { u.order = 'hold'; });
    enemyUnits.forEach(function (u) { u.order = 'advance'; });
    assignEnemyOrders();
    setHint('左键点选 / 拖拽框选 / Shift 多选　右键点地面移动、右键敌军攻击　命令栏：前进 · 坚守 · 冲锋 · 跟随 · 包抄 · 撤退');
    updateForceStatus();
  }
  function finishBattle(winner) {
    if (battle.ended) return;
    battle.ended = true; battle.phase = 'ended'; battle.paused = true;
    var pAlive = playerUnits.filter(function (u) { return !u.removed && !u.routing; }).length;
    var eAlive = enemyUnits.filter(function (u) { return !u.removed && !u.routing; }).length;
    $('resultTitle').textContent = winner === 'player' ? '胜利' : '败退';
    $('resultSummary').textContent = '用时 ' + fmtTime(battle.time) + '\n我方仍在阵线：' + pAlive + ' 队　敌军仍在阵线：' + eAlive + ' 队\n' + (winner === 'player' ? '渡口之战守住了。' : '军团溃散，残部已撤出战场。');
    $('result').classList.remove('hidden');
    $('btnPause').textContent = '继续';
    $('commandBar').classList.add('hidden');
    if (window.parent !== window) { /* no-op: intentionally standalone */ }
  }

  // ---------- input ----------
  function groundPoint(clientX, clientY) {
    var rect = canvas.getBoundingClientRect();
    var ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    RAY.setFromCamera(ndc, camera);
    var hit = RAY.intersectObject(terrain, false)[0];
    return hit ? hit.point : null;
  }
  function pickSquad(clientX, clientY) {
    var rect = canvas.getBoundingClientRect();
    var ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    RAY.setFromCamera(ndc, camera);
    var proxies = [];
    units.forEach(function (u) { if (!u.removed && u.hit) proxies.push(u.hit); });
    var hits = RAY.intersectObjects(proxies, false);
    if (hits.length && hits[0].object.userData.squad) return hits[0].object.userData.squad;
    var best = null, bd = 38;
    units.forEach(function (u) {
      if (u.removed) return;
      var v = new THREE.Vector3(u.x, terrainHeight(u.x, u.z) + 1.0, u.z).project(camera);
      var px = (v.x * 0.5 + 0.5) * rect.width, py = (-v.y * 0.5 + 0.5) * rect.height;
      var d = Math.hypot(px - (clientX - rect.left), py - (clientY - rect.top));
      if (d < bd) { bd = d; best = u; }
    });
    return best;
  }
  function placeSelected(point) {
    if (point.x > -4.5) { setHint('部署区在西岸（河以西）；请点击西岸地面'); return; }
    var ids = Array.from(selected).map(function (id) { return playerUnits.find(function (u) { return u.id === id; }); }).filter(Boolean);
    if (!ids.length) return;
    var cols = Math.ceil(Math.sqrt(ids.length));
    ids.forEach(function (u, i) {
      var ox = (i % cols) * 2.4 - (cols - 1) * 1.2;
      var oz = Math.floor(i / cols) * 2.4 - (Math.ceil(ids.length / cols) - 1) * 1.2;
      u.x = clamp(point.x + ox, -30, -5); u.z = clamp(point.z + oz, -26, 26);
      u.order = 'hold'; u.orderPoint = null;
      if (u.group) u.group.position.set(u.x, terrainHeight(u.x, u.z), u.z);
    });
    setHint('已移动 ' + ids.length + ' 个小队到西岸部署位置');
  }
  function issueGroundOrder(point) {
    if (battle.phase !== 'battle') return;
    var picked = playerUnits.filter(function (u) { return selected.has(u.id) && !u.removed && !u.routing; });
    if (!picked.length) { setHint('先选择我方小队'); return; }
    moveMarker.position.set(point.x, terrainHeight(point.x, point.z) + 0.13, point.z);
    moveMarker.visible = true; markerLife = 1.25; moveMarker.material.opacity = 0.9;
    var enemy = null, ed = 4.2;
    enemyUnits.forEach(function (u) { if (u.removed || u.routing) return; var d = Math.hypot(u.x - point.x, u.z - point.z); if (d < ed) { ed = d; enemy = u; } });
    if (enemy) {
      issueAttackOrder(enemy);
    } else {
      var cols = Math.ceil(Math.sqrt(picked.length));
      var rows = Math.ceil(picked.length / cols);
      picked.forEach(function (u, i) {
        var col = i % cols, row = Math.floor(i / cols);
        var tx = clamp(point.x + (col - (cols - 1) / 2) * 2.35, -31, 31);
        var tz = clamp(point.z + (row - (rows - 1) / 2) * 2.0, -26, 26);
        u.order = 'move'; u.orderPoint = { x: tx, z: tz }; u.leader = null;
        u.crossZ = clamp(-2.0 + (i % 5) * 1.0, -2, 2);
      });
      setHint('命令：移动到地面位置');
    }
  }

  var pointer = { mode: null, x: 0, y: 0, lastX: 0, lastY: 0, moved: 0, panX: 0, panZ: 0, shift: false };
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  canvas.addEventListener('pointerdown', function (e) {
    pointer.x = e.clientX; pointer.y = e.clientY; pointer.lastX = e.clientX; pointer.lastY = e.clientY; pointer.moved = 0; pointer.shift = e.shiftKey;
    if (e.button === 2 || e.button === 1) {
      pointer.mode = 'pan';
      pointer.panX = cam.x; pointer.panZ = cam.z;
    } else if (e.button === 0) {
      pointer.mode = 'select';
      pointer.lastX = e.clientX; pointer.lastY = e.clientY;
    }
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!pointer.mode) return;
    var dx = e.clientX - pointer.lastX, dy = e.clientY - pointer.lastY;
    if (pointer.mode === 'pan') {
      var m = cam.dist / 55;
      cam.x = clamp(pointer.panX - dx * 0.055 * m, -20, 20);
      cam.z = clamp(pointer.panZ - dy * 0.07 * m, -18, 18);
    } else if (pointer.mode === 'select') {
      var rect = canvas.getBoundingClientRect();
      var x = e.clientX - rect.left, y = e.clientY - rect.top;
      var x0 = pointer.x - rect.left, y0 = pointer.y - rect.top;
      if (Math.abs(e.clientX - pointer.x) + Math.abs(e.clientY - pointer.y) > 6) {
        var sx = Math.min(x, x0), sy = Math.min(y, y0), ex = Math.abs(x - x0), ey = Math.abs(y - y0);
        var box = $('selectionBox'); box.style.left = sx + 'px'; box.style.top = sy + 'px'; box.style.width = ex + 'px'; box.style.height = ey + 'px';
        box.classList.remove('hidden');
      }
    }
    pointer.moved += Math.abs(dx) + Math.abs(dy);
    pointer.lastX = e.clientX; pointer.lastY = e.clientY;
  });
  canvas.addEventListener('pointerup', function (e) {
    var mode = pointer.mode; pointer.mode = null;
    $('selectionBox').classList.add('hidden');
    if (mode === 'select') {
      var moved = Math.abs(e.clientX - pointer.x) + Math.abs(e.clientY - pointer.y) > 7;
      var rect = canvas.getBoundingClientRect();
      if (moved) {
        var x = e.clientX - rect.left, y = e.clientY - rect.top, x0 = pointer.x - rect.left, y0 = pointer.y - rect.top;
        var lx = Math.min(x, x0), rx = Math.max(x, x0), ty = Math.min(y, y0), by = Math.max(y, y0);
        if (!pointer.shift) selected.clear();
        playerUnits.forEach(function (u) {
          if (u.removed || u.routing) return;
          var p = unitScreen(u);
          if (p.x >= lx && p.x <= rx && p.y >= ty && p.y <= by) selected.add(u.id);
        });
        refreshSelection();
        return;
      }
      if (battle.phase === 'deploy') {
        var hit = pickSquad(e.clientX, e.clientY);
        if (hit && hit.side === 'player') { selectSquad(hit, pointer.shift); return; }
        var point = groundPoint(e.clientX, e.clientY);
        if (point && selected.size) { placeSelected(point); refreshSelection(); }
      } else if (battle.phase === 'battle') {
        var hit2 = pickSquad(e.clientX, e.clientY);
        if (hit2 && hit2.side === 'player') { selectSquad(hit2, pointer.shift); return; }
        if (hit2 && hit2.side === 'enemy' && selected.size) {
          issueAttackOrder(hit2);
          return;
        }
        if (!hit2 && !pointer.shift) clearSelection();
      }
    } else if (mode === 'pan') {
      if (Math.hypot(e.clientX - pointer.x, e.clientY - pointer.y) < 6 && battle.phase === 'battle' && e.button === 2) {
        var hit3 = pickSquad(e.clientX, e.clientY);
        if (hit3 && hit3.side === 'enemy') issueAttackOrder(hit3);
        else {
          var gp = groundPoint(e.clientX, e.clientY); if (gp) issueGroundOrder(gp);
        }
      }
    }
  });
  canvas.addEventListener('wheel', function (e) {
    e.preventDefault();
    cam.dist = clamp(cam.dist * Math.exp(e.deltaY * 0.0008), cam.min, cam.max);
  }, { passive: false });

  $('btnPause').addEventListener('click', function () {
    if (battle.phase === 'ended') return;
    battle.paused = !battle.paused;
    $('btnPause').textContent = battle.paused ? '继续' : '暂停';
  });
  $('btnSpeed1').addEventListener('click', function () { battle.speed = 1; $('btnSpeed1').classList.add('active'); $('btnSpeed2').classList.remove('active'); });
  $('btnSpeed2').addEventListener('click', function () { battle.speed = 2; $('btnSpeed2').classList.add('active'); $('btnSpeed1').classList.remove('active'); });
  $('btnStart').addEventListener('click', function () { startBattle(false); });
  $('btnSelectAll').addEventListener('click', function () { selectAll(); });
  function autoResolve() {
    if (battle.phase === 'ended') return;
    if (battle.phase === 'deploy') startBattle(true);
    battle.autoMode = true;
    $('btnAuto').textContent = '自动结算中';
    // Fast-forward the same simulation, so auto and manual share one combat model.
    for (var i = 0; i < 3100 && battle.phase === 'battle'; i++) simulate(0.1);
    if (battle.phase === 'battle') finishBattle('enemy');
  }
  $('btnAuto').addEventListener('click', autoResolve);
  $('btnRestart').addEventListener('click', function () { location.reload(); });
  Array.prototype.forEach.call(document.querySelectorAll('.cmd-btn'), function (b) {
    b.addEventListener('click', function () { applyOrder(b.dataset.order); });
  });
  document.addEventListener('keydown', function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (e.code === 'Space' && battle.phase === 'battle') {
      e.preventDefault(); battle.paused = !battle.paused;
      $('btnPause').textContent = battle.paused ? '继续' : '暂停';
      return;
    }
    if (e.key >= '1' && e.key <= '6') {
      var u = playerUnits[Number(e.key) - 1];
      if (u && !u.removed && !u.routing) selectSquad(u, e.shiftKey);
    } else if (e.key === 'Escape') {
      clearSelection();
    }
  });

  // ---------- main loop ----------
  function simulate(dt) {
    if (battle.phase !== 'battle') return;
    battle.time += dt;
    if (markerLife > 0) {
      markerLife -= dt;
      moveMarker.material.opacity = Math.max(0, markerLife / 1.25 * 0.9);
      if (markerLife <= 0) moveMarker.visible = false;
    }
    if (battle.autoMode) {
      battle.autoTimer -= dt;
      if (battle.autoTimer <= 0) { autoOrders(); battle.autoTimer = 1.3; }
    }
    battle.enemyTimer -= dt;
    if (battle.enemyTimer <= 0) { assignEnemyOrders(); battle.enemyTimer = 2.2; }
    units.forEach(function (u) {
      if (u.removed) return;
      u.shotTimer = Math.max(0, u.shotTimer - dt);
      updateUnit(u, dt);
      if (u.removed) return;
      if (!u.routing && (u.order === 'advance' || u.order === 'charge' || u.order === 'move' || u.order === 'flank' || u.order === 'follow')) {
        u.dustTimer -= dt;
        if (u.dustTimer <= 0) { spawnDust(u.x, u.z); u.dustTimer = 0.28 + Math.random() * 0.18; }
      }
      if (u.routing) {
        if (u.group) u.group.visible = true;
      }
      // visual: hide casualties
      var aliveCount = Math.ceil(u.maxMen * u.strength);
      for (var i = 0; i < u.soldiers.length; i++) {
        var show = i < aliveCount;
        u.soldiers[i].visible = show;
        if (show) {
          u.soldiers[i].position.y = Math.sin(battle.time * 5.5 + i * 1.7 + u.colorIdx) * 0.022 + (u.routing ? -0.04 : 0);
          var legs = u.soldiers[i].userData.legs;
          if (legs) {
            var moving = u.order === 'advance' || u.order === 'charge' || u.order === 'move' || u.order === 'flank' || u.order === 'follow';
            var swing = moving ? Math.sin(battle.time * 10 + i * 1.7) * 0.45 : 0;
            legs[0].rotation.x = swing; legs[1].rotation.x = -swing;
          }
        }
      }
      if (u.group) u.group.position.set(u.x, terrainHeight(u.x, u.z), u.z);
    });
    for (var ai = arrows.length - 1; ai >= 0; ai--) {
      var a = arrows[ai];
      a.t += dt;
      var k = clamp(a.t / a.dur, 0, 1);
      a.mesh.position.lerpVectors(a.start, a.end, k);
      a.mesh.position.y += Math.sin(k * Math.PI) * 0.28;
      a.mesh.lookAt(a.end);
      if (k >= 1) { scene.remove(a.mesh); arrows.splice(ai, 1); }
    }
    for (var di = dusts.length - 1; di >= 0; di--) {
      var du = dusts[di]; du.t += dt;
      var dk = du.t / du.dur;
      du.sp.position.y += dt * 0.35;
      du.sp.scale.setScalar(du.base * (0.9 + dk * 1.5));
      du.sp.material.opacity = Math.max(0, 0.55 * (1 - dk));
      if (dk >= 1) { scene.remove(du.sp); du.sp.material.dispose(); dusts.splice(di, 1); }
    }
    var p = playerUnits.filter(function (u) { return !u.removed && !u.routing; }).length;
    var e = enemyUnits.filter(function (u) { return !u.removed && !u.routing; }).length;
    if (e === 0) finishBattle('player');
    else if (p === 0) finishBattle('enemy');
    else if (battle.time >= 300) finishBattle(playerUnits.reduce(function (a, u) { return a + u.strength; }, 0) >= enemyUnits.reduce(function (a, u) { return a + u.strength; }, 0) ? 'player' : 'enemy');
  }

  var uiTimer = 0;
  function animate() {
    requestAnimationFrame(animate);
    var dt = Math.min(0.05, clock.getDelta());
    if (!battle.paused) simulate(dt * battle.speed);
    updateCamera();
    updateLabels();
    uiTimer -= dt;
    if (uiTimer <= 0) {
      updateCards(); updateForceStatus();
      $('clock').textContent = fmtTime(battle.time);
      drawMini();
      uiTimer = 0.18;
    }
    renderer.render(scene, camera);
  }

  function resize() {
    var w = viewport.clientWidth, h = viewport.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();
  buildCards();
  refreshSelection();
  updateForceStatus();
  animate();
})();
