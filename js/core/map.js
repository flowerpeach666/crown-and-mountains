/* 王冠与山河 · 六角格地图与世界生成（core）
 * 地形用噪声生成；山脉沿山脊成脉并留出关隘；河流沿六角格的边从高处流向水域；
 * 小河可涉渡（多耗行军力、渡河进攻减益），大河只有渡口（之后还有桥）可过；
 * 地图上分布战略点（铁矿/牧马地/盐场/粮仓之地/文脉之地）。 */
(function (root) {
  'use strict';
  var LC = root.LC = root.LC || {};
  var R = LC.Rng;

  var EVEN_DIRS = [[1, 0], [-1, 0], [0, -1], [-1, -1], [0, 1], [-1, 1]];
  var ODD_DIRS  = [[1, 0], [-1, 0], [1, -1], [0, -1], [1, 1], [0, 1]];
  // 0.7.8 地图尺度只保留三档（以“标准”为基准、按边长等比）：
  //   标准 66×43；大型 = 标准 ×1.5 → 99×65（43×1.5=64.5 四舍五入）；超大 = 标准 ×3 → 198×129。
  //   earth 为「模拟地球」预留槽：reserved=true，当前不可选，resolveSize 会退回标准尺寸。
  var SIZES = {
    standard: { cols: 66, rows: 43, label: '标准 · 66×43' },
    large:    { cols: 99, rows: 65, label: '大型 · 99×65（标准×1.5）' },
    xlarge:   { cols: 198, rows: 129, label: '超大 · 198×129（标准×3）' },
    earth:    { cols: 0, rows: 0, label: '模拟地球 · 预留', reserved: true, note: '预留端口：未来接入真实地球数据（地形/海陆/河流），暂不可用' }
  };

  function inBounds(state, q, r) { return q >= 0 && q < state.cols && r >= 0 && r < state.rows; }
  function tileAt(state, q, r) { return inBounds(state, q, r) ? state.tiles[r * state.cols + q] : null; }
  function neighbors(state, q, r) {
    var dirs = (r & 1) ? ODD_DIRS : EVEN_DIRS;
    var out = [];
    for (var k = 0; k < 6; k++) {
      var nq = q + dirs[k][0], nr = r + dirs[k][1];
      if (inBounds(state, nq, nr)) out.push(nr * state.cols + nq);
    }
    return out;
  }
  function neighborsOfTile(state, i) { var t = state.tiles[i]; return neighbors(state, t.q, t.r); }

  // odd-r 偏移坐标 -> 立方坐标距离
  function distQR(q1, r1, q2, r2) {
    var x1 = q1 - ((r1 - (r1 & 1)) >> 1), z1 = r1, y1 = -x1 - z1;
    var x2 = q2 - ((r2 - (r2 & 1)) >> 1), z2 = r2, y2 = -x2 - z2;
    return Math.max(Math.abs(x1 - x2), Math.abs(y1 - y2), Math.abs(z1 - z2));
  }
  function tileDist(state, i, j) {
    var a = state.tiles[i], b = state.tiles[j];
    return distQR(a.q, a.r, b.q, b.r);
  }
  function edgeKey(a, b) { return a < b ? a + '-' + b : b + '-' + a; }

  function vnoise(x, y, s) {
    var xi = Math.floor(x), yi = Math.floor(y);
    var xf = x - xi, yf = y - yi;
    var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    var a = R.hash2(xi, yi, s), b = R.hash2(xi + 1, yi, s);
    var c = R.hash2(xi, yi + 1, s), d = R.hash2(xi + 1, yi + 1, s);
    return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
  }
  function fbm(x, y, s, oct) {
    var amp = 1, freq = 1, sum = 0, norm = 0;
    for (var i = 0; i < oct; i++) {
      sum += amp * vnoise(x * freq, y * freq, (s + i * 1013) >>> 0);
      norm += amp; amp *= 0.5; freq *= 2.02;
    }
    return sum / norm;
  }

  function buildAttempt(s, COLS, ROWS, world) {
    var n = COLS * ROWS;
    var tiles = [], landMask = new Array(n), elevs = new Array(n);
    var cxc = (COLS - 1) / 2, cyc = (ROWS - 1) / 2;
    for (var r = 0; r < ROWS; r++) {
      for (var q = 0; q < COLS; q++) {
        var warpx = fbm(q * 0.14 + 17.1, r * 0.14 + 9.4, (s ^ 0x51ed270b) >>> 0, 3) - 0.5;
        var warpy = fbm(q * 0.14 + 41.7, r * 0.14 + 23.9, (s ^ 0x2f7c1b3d) >>> 0, 3) - 0.5;
        var base = fbm((q + warpx * 5.0) * 0.155, (r + warpy * 3.6) * 0.17, s, 5);
        var detail = fbm(q * 0.5 + 3.3, r * 0.5 + 8.8, (s + 1013) >>> 0, 2);
        var dx = (q - cxc) / cxc, dy = (r - cyc) / cyc;
        var edge = Math.pow(Math.max(Math.abs(dx), Math.abs(dy)), 2.2);
        var v = base * 0.72 + detail * 0.28 - edge * 0.31;
        if (world === 'multi') {
          // 0.6.3 多大陆：沿南北向凿一条随噪声摆动的海峡——带内强制压低成海，保证切穿两块大陆
          var bandC = cxc + (fbm(r * 0.18 + 3.3, 7.7, (s + 919) >>> 0, 2) - 0.5) * COLS * 0.16;
          var bandW = COLS * 0.055 + (fbm(q * 0.3, r * 0.3, (s + 313) >>> 0, 2) - 0.5) * COLS * 0.03;
          var bd = Math.abs(q - bandC);
          if (bd < bandW) v = Math.min(v, 0.315 - 0.05 * (1 - bd / bandW));
        }
        elevs[r * COLS + q] = v;
        landMask[r * COLS + q] = v > 0.345;
      }
    }
    for (r = 0; r < ROWS; r++) {
      for (q = 0; q < COLS; q++) {
        var i = r * COLS + q;
        var elev = elevs[i], land = landMask[i], terrain;
        if (!land) {
          terrain = 'ocean';
          for (var k = 0; k < 6; k++) {
            var d = (r & 1) ? ODD_DIRS[k] : EVEN_DIRS[k];
            var nq = q + d[0], nr = r + d[1];
            if (nq >= 0 && nq < COLS && nr >= 0 && nr < ROWS && landMask[nr * COLS + nq]) { terrain = 'coast'; break; }
          }
        } else {
          var temp = 1 - Math.abs(r / (ROWS - 1) - 0.62) * 1.7 +
            (fbm(q * 0.12 + 7, r * 0.12 + 3, (s + 77) >>> 0, 3) - 0.5) * 0.35 - (elev - 0.5) * 0.6;
          temp = Math.max(0, Math.min(1, temp));
          var moist = fbm(q * 0.14 + 40, r * 0.14 + 11, (s + 555) >>> 0, 4);
          // 山脊：把山地连成山脉，而不是零散的点（0.4.4：按地图尺寸归一化，各尺度下山脉的相对大小一致，
          // 不再出现小图被大山占满、大图山脉比例失衡）
          var rkx = 0.062 * COLS / 38, rky = 0.085 * ROWS / 25;
          var ridge = 1 - Math.abs(2 * fbm(q * rkx + 13.1, r * rky + 7.7, (s + 4241) >>> 0, 3) - 1);
          var relief = Math.max(0, (elev - 0.345) / 0.25) * 0.58 + Math.max(0, (ridge - 0.40) / 0.60) * 0.55;
          if (relief > 0.79) terrain = 'mountain';
          else if (relief > 0.645) terrain = 'hills';
          else if (temp < 0.28) terrain = 'tundra';
          else if (temp > 0.66 && moist < 0.48) terrain = 'desert';
          else if (temp > 0.60 && moist < 0.52) terrain = 'desert_plains';
          else if (moist > 0.54) terrain = 'forest';
          else if (moist > 0.44) terrain = 'plains';
          else terrain = 'grassland';
        }
        tiles.push({ i: i, q: q, r: r, terrain: terrain, elev: elev, owner: null, cityId: null, feature: null });
      }
    }
    return { tiles: tiles, cols: COLS, rows: ROWS };
  }

  function components(tiles, cols, rows, test) {
    var n = tiles.length, seen = new Array(n), out = [];
    for (var i = 0; i < n; i++) {
      if (seen[i] || !test(tiles[i])) continue;
      var stack = [i], comp = [];
      seen[i] = true;
      while (stack.length) {
        var cur = stack.pop(); comp.push(cur);
        var t = tiles[cur], dirs = (t.r & 1) ? ODD_DIRS : EVEN_DIRS;
        for (var k = 0; k < 6; k++) {
          var nq = t.q + dirs[k][0], nr = t.r + dirs[k][1];
          if (nq < 0 || nq >= cols || nr < 0 || nr >= rows) continue;
          var ni = nr * cols + nq;
          if (!seen[ni] && test(tiles[ni])) { seen[ni] = true; stack.push(ni); }
        }
      }
      out.push(comp);
    }
    return out;
  }

  function isWaterT(t) { return t.terrain === 'ocean' || t.terrain === 'coast' || t.terrain === 'lake'; }
  function passableLand(t) { return LC.C.TERRAIN[t.terrain].pass; }

  // 在群山中选出可供大军穿行的关隘：优先挑能连接不同可通行区域的格，
  // 数量按山脉块大小 1~3 个，且相互间距 >=4。
  function carvePasses(tiles, cols, rows, lr) {
    var passes = [];
    var n = cols * rows;
    var comps = components(tiles, cols, rows, function (t) { return t.terrain === 'mountain'; });
    comps.sort(function (a, b) { return b.length - a.length; });
    comps.forEach(function (comp) {
      if (comp.length < 4) return;
      // 当前可通行区域：关隘候选要尽量落在两个不同区域之间，而不是山脚的死胡同
      var regs = components(tiles, cols, rows, function (t) { return passableLand(t); });
      var region = new Array(n);
      for (var ri = 0; ri < regs.length; ri++) for (var rj = 0; rj < regs[ri].length; rj++) region[regs[ri][rj]] = ri;
      var cands = [];
      comp.forEach(function (i) {
        var t = tiles[i], dirs = (t.r & 1) ? ODD_DIRS : EVEN_DIRS, open = 0, seenReg = {};
        for (var k = 0; k < 6; k++) {
          var nq = t.q + dirs[k][0], nr = t.r + dirs[k][1];
          if (nq < 0 || nq >= cols || nr < 0 || nr >= rows) continue;
          var ni = nr * cols + nq;
          if (!passableLand(tiles[ni])) continue;
          open++;
          if (region[ni] !== undefined) seenReg[region[ni]] = 1;
        }
        if (open < 2) return;
        var distinct = Object.keys(seenReg).length;
        cands.push({ i: i, score: distinct * 100 + open * 2 + R.rand(lr) * 0.5 });
      });
      if (!cands.length) return;
      cands.sort(function (a, b) { return b.score - a.score; });
      var picked = [];
      var want = comp.length >= 30 ? 3 : (comp.length >= 14 ? 2 : 1);
      for (var j = 0; j < cands.length && picked.length < want; j++) {
        var ok = true;
        for (var m = 0; m < picked.length; m++) if (distQR(tiles[cands[j].i].q, tiles[cands[j].i].r, tiles[picked[m]].q, tiles[picked[m]].r) < 4) ok = false;
        if (ok) picked.push(cands[j].i);
      }
      picked.forEach(function (i) {
        tiles[i].terrain = 'pass'; tiles[i].feature = 'pass'; passes.push(i);
      });
    });
    return passes;
  }

  // 0.6.3 河流重写：填洼 → 流向（最低邻格）→ 汇流累积 → 按流量定河宽 → 入海/入湖。
  // 小河仍沿六角格边（riverEdges level 1），大流量下游转整格河格（terrain='river'，riverEdges level 2）；
  // 填洼形成的成片低地转为湖泊（淡水，lake）。保证水流不倒流、不断头。
  function carveRivers(tiles, cols, rows, lr) {
    var n = cols * rows, riverEdges = {}, riverTiles = {}, riverChains = [];
    var ms = { tiles: tiles, cols: cols, rows: rows };
    function isLakeT(t) { return t.terrain === 'lake'; }
    function isSeaT(t) { return t.terrain === 'ocean' || t.terrain === 'coast'; }
    function isWater(t) { return isSeaT(t) || isLakeT(t); }
    var hf = new Array(n), visited = new Array(n), heap = [];
    function hpush(i) {
      heap.push(i); var k = heap.length - 1;
      while (k > 0) { var p = (k - 1) >> 1; if (hf[heap[p]] <= hf[heap[k]]) break; var t = heap[p]; heap[p] = heap[k]; heap[k] = t; k = p; }
    }
    function hpop() {
      var top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last; var k = 0, L = heap.length;
        for (;;) { var l = 2 * k + 1, r = l + 1, m = k; if (l < L && hf[heap[l]] < hf[heap[m]]) m = l; if (r < L && hf[heap[r]] < hf[heap[m]]) m = r; if (m === k) break; var t = heap[m]; heap[m] = heap[k]; heap[k] = t; k = m; }
      }
      return top;
    }
    var EPS = 0.0006, i, k;
    for (i = 0; i < n; i++) { if (isWater(tiles[i])) { hf[i] = -1; visited[i] = 1; hpush(i); } }
    while (heap.length) {
      var cur = hpop();
      var nbs = neighbors(ms, tiles[cur].q, tiles[cur].r);
      for (k = 0; k < nbs.length; k++) {
        var ni = nbs[k]; if (visited[ni]) continue; visited[ni] = 1;
        hf[ni] = Math.max(tiles[ni].elev, hf[cur] + EPS);
        hpush(ni);
      }
    }
    // 洼地成湖：被填高的成片低地转为湖泊（淡水）
    var dep = new Array(n);
    for (i = 0; i < n; i++) dep[i] = (isWater(tiles[i]) || hf[i] === undefined) ? 0 : (hf[i] - tiles[i].elev);
    var compsD = components(tiles, cols, rows, function (t) { return !isWater(t) && dep[t.i] > 0.028; });
    compsD.sort(function (a, b) { return b.length - a.length; });
    var lakeCount = 0, maxLakes = 1 + Math.floor(n / 900);
    for (var ci = 0; ci < compsD.length && lakeCount < maxLakes; ci++) {
      var comp = compsD[ci];
      if (comp.length < 2 || comp.length > 18) continue;
      comp.forEach(function (ti) { var tt = tiles[ti]; tt.terrain = 'lake'; tt.feature = null; tt.owner = null; tt.cityId = null; });
      lakeCount++;
    }
    // 流向：每个陆格指向填洼后最低的邻格
    var down = new Array(n);
    for (i = 0; i < n; i++) {
      if (isWater(tiles[i])) { down[i] = -1; continue; }
      var nb2 = neighbors(ms, tiles[i].q, tiles[i].r), best = -1, bh = Infinity;
      for (k = 0; k < nb2.length; k++) {
        var x = nb2[k], xh = isWater(tiles[x]) ? -1 : hf[x];
        if (xh < bh) { bh = xh; best = x; }
      }
      down[i] = (best >= 0 && bh < hf[i]) ? best : -1;
    }
    // 汇流累积
    var order = [], flow = new Array(n);
    for (i = 0; i < n; i++) { flow[i] = isWater(tiles[i]) ? 0 : 1; if (!isWater(tiles[i])) order.push(i); }
    order.sort(function (a, b) { return hf[b] - hf[a]; });
    for (var oi = 0; oi < order.length; oi++) { var o = order[oi], d = down[o]; if (d >= 0) flow[d] += flow[o]; }
    // 0.7.8：河流阈值改为按相对“标准图”的边长倍率缩放（标准 66×43 时与旧版一致：MIN_FLOW=7、GREAT_FLOW=35，标准图种子结果不变）；
    // 旧版按面积（n/380、×5）线性放大，导致大图上大河几乎绝迹（探针：标准 178/大型 90/超大 13）。
    var __lin = Math.sqrt(n / (SIZES.standard.cols * SIZES.standard.rows));
    var MIN_FLOW = Math.max(5, Math.round(7 * Math.pow(__lin, 0.75)));
    var GREAT_FLOW = Math.max(22, Math.round(35 * Math.pow(__lin, 0.5)));
    var cnt = 0;
    for (i = 0; i < n; i++) {
      var d2 = down[i]; if (d2 < 0 || flow[i] < MIN_FLOW) continue;
      var lvl = flow[i] >= GREAT_FLOW ? 2 : 1;
      var ek = edgeKey(i, d2);
      if (!riverEdges[ek] || riverEdges[ek] < lvl) riverEdges[ek] = lvl;
      riverTiles[i] = 1; riverTiles[d2] = 1;
      if (lvl === 2) cnt++;
    }
    // 大河下游：流量达到阈值的陆格转整格河格（可通航、陆路仅渡口可过）
    for (i = 0; i < n; i++) {
      if (isWater(tiles[i]) || flow[i] < GREAT_FLOW) continue;
      var tt = tiles[i];
      tt.terrain = 'river'; tt.feature = null; tt.owner = null; tt.cityId = null;
      riverTiles[i] = 1;
    }
    var chains = components(tiles, cols, rows, function (t) { return t.terrain === 'river'; });
    chains.forEach(function (c) { if (c.length >= 1) riverChains.push(c); });
    return { riverEdges: riverEdges, riverTiles: riverTiles, riverChains: riverChains, riverCount: Math.max(1, Math.round(cnt / 3)) };
  }

  // 0.6.3 世界结构：离岸岛屿 + 内海（默认单主大陆）；multi 模式只加离岸岛。
  function applyWorldFeatures(tiles, cols, rows, lr, world) {
    var n = tiles.length, ms = { tiles: tiles, cols: cols, rows: rows };
    function isLandT(t) { var d = LC.C.TERRAIN[t.terrain]; return d.pass && !d.water; }
    function nb(i) { return neighbors(ms, tiles[i].q, tiles[i].r); }
    var cands = [], i, k;
    for (i = 0; i < n; i++) {
      var t = tiles[i]; if (t.terrain !== 'ocean' && t.terrain !== 'coast') continue;
      var ns = nb(i), near = false;
      for (k = 0; k < ns.length; k++) if (isLandT(tiles[ns[k]])) near = true;
      if (!near) cands.push(i);
    }
    R.shuffle(lr, cands);
    var wantIslands = Math.max(2, Math.round(n / 240)), made = 0;
    for (var c = 0; c < cands.length && made < wantIslands; c++) {
      var idx = cands[c], tt = tiles[idx];
      if (tt.terrain !== 'ocean' && tt.terrain !== 'coast') continue;
      var nbs2 = nb(idx), near2 = false;
      for (k = 0; k < nbs2.length; k++) if (isLandT(tiles[nbs2[k]])) near2 = true;
      if (near2) continue;
      tt.terrain = R.pick(lr, ['grassland', 'grassland', 'plains', 'forest', 'hills']);
      tt.feature = null; tt.owner = null; tt.cityId = null;
      if (R.chance(lr, 0.4)) {
        var ex = null;
        for (k = 0; k < nbs2.length; k++) {
          var xi = nbs2[k], xt = tiles[xi];
          if (xt.terrain !== 'ocean' && xt.terrain !== 'coast') continue;
          var xn = nb(xi), xNear = false;
          for (var q2 = 0; q2 < xn.length; q2++) if (isLandT(tiles[xn[q2]])) xNear = true;
          if (!xNear) { ex = xi; break; }
        }
        if (ex !== null) { var et = tiles[ex]; et.terrain = R.pick(lr, ['grassland', 'plains', 'forest']); et.feature = null; et.owner = null; et.cityId = null; }
      }
      made++;
    }
    if (world === 'multi') return;
    // 内海：离海最远的低地挖一小片浅海，并开一条 1 格宽水道连到外海
    var dist = new Array(n), queue = [], head = 0;
    for (i = 0; i < n; i++) dist[i] = -1;
    for (i = 0; i < n; i++) if (tiles[i].terrain === 'ocean' || tiles[i].terrain === 'coast') { dist[i] = 0; queue.push(i); }
    while (head < queue.length) {
      var cur = queue[head++], cn = nb(cur);
      for (k = 0; k < cn.length; k++) { var n1 = cn[k]; if (dist[n1] < 0 && isLandT(tiles[n1])) { dist[n1] = dist[cur] + 1; queue.push(n1); } }
    }
    var inner = [];
    var landBefore = 0;
    for (i = 0; i < n; i++) if (isLandT(tiles[i])) { landBefore++; if (dist[i] >= 4) inner.push(i); }
    if (!inner.length) return;
    inner.sort(function (a, b) { return tiles[a].elev - tiles[b].elev; });
    var center = inner[0];
    var prev = new Array(n), q2 = [center], hd = 0, seaTile = -1;
    for (i = 0; i < n; i++) prev[i] = -2;
    prev[center] = -1;
    while (hd < q2.length) {
      var cc = q2[hd++], cns = nb(cc);
      if (tiles[cc].terrain === 'ocean' || tiles[cc].terrain === 'coast') { seaTile = cc; break; }
      for (k = 0; k < cns.length; k++) { var n3 = cns[k]; if (prev[n3] === -2) { prev[n3] = cc; q2.push(n3); } }
    }
    if (seaTile < 0) return;
    var saved = [];
    function carveToSea(ti) {
      var tc = tiles[ti];
      if (tc.terrain === 'ocean' || tc.terrain === 'coast') return;
      saved.push([ti, tc.terrain, tc.feature, tc.owner, tc.cityId]);
      tc.terrain = 'coast'; tc.feature = null; tc.owner = null; tc.cityId = null;
    }
    var cur2 = seaTile;
    while (cur2 >= 0 && cur2 !== center) { carveToSea(cur2); cur2 = prev[cur2]; }
    carveToSea(center);
    var cn2 = nb(center);
    for (k = 0; k < cn2.length && k < 2; k++) if (isLandT(tiles[cn2[k]])) carveToSea(cn2[k]);
    // 内海不得把主大陆切碎：若主陆块跌破原陆地的 80%，整段回滚
    var lc = components(tiles, cols, rows, function (t) { var d = LC.C.TERRAIN[t.terrain]; return d.pass && !d.water; });
    lc.sort(function (a, b) { return b.length - a.length; });
    if (!lc.length || lc[0].length < landBefore * 0.80) {
      saved.forEach(function (r) { var tt = tiles[r[0]]; tt.terrain = r[1]; tt.feature = r[2]; tt.owner = r[3]; tt.cityId = r[4]; });
    }
  }

  // 河格上的渡口：陆路只能从渡口河格跨河；水师可沿河格溯流而上。
  // 每条河链先排成沿河顺序，再按 ≤5 格间距放渡口，保证没有无渡口的长河段（每条链至少 1 个）。
  function riverCellFords(tiles, cols, rows, riverChains) {
    var out = [];
    function chainOrder(chain) {
      if (chain.length <= 1) return chain.slice();
      var set = {}; chain.forEach(function (ti) { set[ti] = 1; });
      var ms = { tiles: tiles, cols: cols, rows: rows };
      var adj = {};
      chain.forEach(function (ti) { adj[ti] = neighbors(ms, tiles[ti].q, tiles[ti].r).filter(function (nb) { return set[nb]; }); });
      var start = chain[0];
      for (var si = 0; si < chain.length; si++) if (adj[chain[si]].length <= 1) { start = chain[si]; break; }
      var order = [], prev = -1, cur = start;
      while (cur !== null && cur !== undefined) {
        order.push(cur);
        var nxt = null;
        for (var k = 0; k < adj[cur].length; k++) { var nb = adj[cur][k]; if (nb !== prev && order.indexOf(nb) < 0) { nxt = nb; break; } }
        prev = cur; cur = nxt;
      }
      if (order.length < chain.length) chain.forEach(function (ti) { if (order.indexOf(ti) < 0) order.push(ti); });
      return order;
    }
    riverChains.forEach(function (chain) {
      if (!chain.length) return;
      var order = chainOrder(chain);
      var picks = [];
      if (order.length <= 5) picks.push(Math.floor(order.length / 2));
      else for (var pos = 2; pos < order.length; pos += 5) picks.push(pos);
      if (!picks.length) picks.push(Math.floor(order.length / 2));
      var placed = false;
      function tryPlace(pi, force) {
        var ti = order[pi], t = tiles[ti];
        if (!t || t.terrain !== 'river') return false;
        if (!force) {
          for (var k = 0; k < out.length; k++) if (distQR(tiles[out[k]].q, tiles[out[k]].r, t.q, t.r) < 3) return false;
        }
        if (!t.feature) { t.feature = 'ford'; out.push(ti); }
        return true;
      }
      picks.forEach(function (pi) { if (tryPlace(pi, false)) placed = true; });
      if (!placed) tryPlace(picks[0], true);
    });
    return out;
  }

  // 选出大河上的渡口（至少 1 个，最多 6 个，尽量分散）
  function placeFords(tiles, cols, riverEdges, lr) {
    var greatEndpoints = {}, out = [];
    Object.keys(riverEdges).forEach(function (ek) {
      if (riverEdges[ek] !== 2) return;
      ek.split('-').forEach(function (x) {
        var i = Number(x);
        if (tiles[i].feature) return;
        if (passableLand(tiles[i]) && tiles[i].terrain !== 'pass') greatEndpoints[i] = 1;
      });
    });
    var cands = R.shuffle(lr, Object.keys(greatEndpoints).map(Number));
    for (var i = 0; i < cands.length && out.length < 6; i++) {
      var idx = cands[i], ok = true;
      for (var j = 0; j < out.length; j++) if (distQR(tiles[idx].q, tiles[idx].r, tiles[out[j]].q, tiles[out[j]].r) < 3) ok = false;
      if (!ok) continue;
      tiles[idx].feature = 'ford'; out.push(idx);
    }
    return out;
  }

  function placeFeatures(tiles, cols, rows, lr) {
    var n = tiles.length;
    var placed = [];
    function rollGrade() {
      var gs = LC.C.RESOURCE_GRADE_ORDER || ['scarce', 'average', 'rich', 'surplus'];
      var defs = LC.C.RESOURCE_GRADES || {};
      var total = 0;
      gs.forEach(function (g) { total += (defs[g] && defs[g].weight) || 25; });
      var r = R.rand(lr) * total;
      for (var gi = 0; gi < gs.length; gi++) { r -= (defs[gs[gi]] && defs[gs[gi]].weight) || 25; if (r <= 0) return gs[gi]; }
      return 'average';
    }
    var scale = Math.max(0.6, n / 600);
    var wants = { iron: 2, horse: 2, salt: 2, grain: 2, scholar: 1 };
    var terrainPref = {
      iron: ['hills', 'plains', 'tundra'], horse: ['grassland', 'plains'], salt: ['desert', 'tundra', 'plains'],
      grain: ['grassland', 'plains'], scholar: ['hills', 'forest', 'plains']
    };
    function nearMountain(i) {
      var t = tiles[i], dirs = (t.r & 1) ? ODD_DIRS : EVEN_DIRS;
      for (var k = 0; k < 6; k++) {
        var nq = t.q + dirs[k][0], nr = t.r + dirs[k][1];
        if (nq < 0 || nq >= cols || nr < 0 || nr >= rows) continue;
        if (tiles[nr * cols + nq].terrain === 'mountain') return true;
      }
      return false;
    }
    function nearWater(i) {
      var t = tiles[i], dirs = (t.r & 1) ? ODD_DIRS : EVEN_DIRS;
      for (var k = 0; k < 6; k++) {
        var nq = t.q + dirs[k][0], nr = t.r + dirs[k][1];
        if (nq < 0 || nq >= cols || nr < 0 || nr >= rows) continue;
        if (isWaterT(tiles[nr * cols + nq])) return true;
      }
      return false;
    }
    Object.keys(wants).forEach(function (fid) {
      var count = Math.max(1, Math.round(wants[fid] * scale));
      var cands = [];
      for (var i = 0; i < n; i++) {
        var t = tiles[i];
        if (!passableLand(t) || t.terrain === 'pass' || t.feature) continue;
        if (terrainPref[fid].indexOf(t.terrain) < 0 && !(fid === 'iron' && nearMountain(i)) && !(fid === 'salt' && nearWater(i))) continue;
        cands.push(i);
      }
      if (cands.length < count) {
        for (i = 0; i < n; i++) {
          t = tiles[i];
          if (fid === 'horse' && t.terrain !== 'grassland' && t.terrain !== 'plains') continue;
          if (passableLand(t) && t.terrain !== 'pass' && !t.feature && cands.indexOf(i) < 0) cands.push(i);
        }
      }
      R.shuffle(lr, cands);
      var got = 0;
      for (var c = 0; c < cands.length && got < count; c++) {
        var idx = cands[c], ok = true;
        for (var p = 0; p < placed.length; p++) if (distQR(tiles[idx].q, tiles[idx].r, tiles[placed[p]].q, tiles[placed[p]].r) < 3) ok = false;
        if (!ok) continue;
        var already = false;
        for (var q = 0; q < placed.length; q++) if (placed[q] === idx) already = true;
        if (already) continue;
        tiles[idx].feature = fid; tiles[idx].grade = rollGrade(); placed.push(idx); got++;
      }
    });
    return placed;
  }

  function analyzeMap(tiles, cols, rows) {
    var comps = components(tiles, cols, rows, function (t) { return LC.C.TERRAIN[t.terrain].pass; });
    comps.sort(function (a, b) { return b.length - a.length; });
    var landCount = 0;
    for (var i = 0; i < tiles.length; i++) if (LC.C.TERRAIN[tiles[i].terrain].pass) landCount++;
    return { landCount: landCount, mainSize: comps.length ? comps[0].length : 0, mainTiles: comps.length ? comps[0] : [], comps: comps };
  }

  function resolveSize(opts) {
    if (!opts) return { cols: SIZES.standard.cols, rows: SIZES.standard.rows };
    if (typeof opts === 'string') opts = { size: opts };
    if (opts.cols && opts.rows) return { cols: Math.max(16, Math.min(512, opts.cols | 0)), rows: Math.max(12, Math.min(512, opts.rows | 0)) };
    var sz = SIZES[opts.size] || SIZES.standard;
    // 预留槽（earth）或未知尺寸：退回标准（旧上限 96×64 会静默截断新的大尺寸，已移除）
    if (!sz || sz.reserved || !sz.cols || !sz.rows) sz = SIZES.standard;
    return { cols: sz.cols, rows: sz.rows };
  }

  // 0.4 新地形：部分森林→疏林、部分丘陵→高原、临水草原则可能成沼泽（在验收前套用）
  function applyNewTerrains(tiles, cols, rows, lr) {
    var ms = { tiles: tiles, cols: cols, rows: rows };
    var i;
    for (i = 0; i < tiles.length; i++) {
      var t = tiles[i];
      if (t.terrain === 'forest' && R.chance(lr, 0.30)) t.terrain = 'woodland';
      else if (t.terrain === 'hills' && R.chance(lr, 0.25)) t.terrain = 'plateau';
    }
    for (i = 0; i < tiles.length; i++) {
      var t2 = tiles[i];
      if ((t2.terrain === 'grassland' || t2.terrain === 'plains') && R.chance(lr, 0.30)) {
        var nbs = neighbors(ms, t2.q, t2.r), wet = false;
        for (var k = 0; k < nbs.length; k++) { var nt = tiles[nbs[k]]; if (nt.terrain === 'coast' || nt.terrain === 'ocean' || nt.terrain === 'marsh') { wet = true; break; } }
        if (wet) t2.terrain = 'marsh';
      }
    }
  }
  // ---------- 模拟地球（预留端口） ----------
  // 未来接入真实地球：由接入方调用 setEarthProvider(fn)，fn(seedStr, opts) 返回与 generate() 同结构的
  // 世界对象 { cols, rows, tiles, landRatio, mainTiles, mainSize, riverEdges, strategic, riverCount, ... }；
  // 返回 null 或抛错表示未接入/失败，generate() 会忽略端口并回退到程序化地形生成。
  // opts.world === 'earth' 或 opts.size === 'earth' 时 generate() 会先调用该端口。
  var EARTH_PORT = { reserved: true, ready: false, hook: null };
  function setEarthProvider(fn) { EARTH_PORT.hook = (typeof fn === 'function') ? fn : null; EARTH_PORT.ready = !!EARTH_PORT.hook; }
  function generateEarth(seedStr, opts) {
    if (EARTH_PORT.hook) {
      try { return EARTH_PORT.hook(seedStr, opts); }
      catch (e) { if (typeof console !== 'undefined') console.error('[earth] provider failed', e); }
    }
    return null;
  }
  function generate(seedStr, opts) {
    var dim = resolveSize(opts), COLS = dim.cols, ROWS = dim.rows;
    var world = (opts && opts.world) || 'single';
    if (opts && (opts.world === 'earth' || opts.size === 'earth')) {
      var earth = generateEarth(seedStr, opts);
      if (earth && earth.tiles && earth.tiles.length && earth.cols && earth.rows) return earth;
      world = 'single'; // 预留端口未接入：回退到程序化生成（earth 尺寸走标准）
    }
    var seedNum = R.hashStr('map:' + seedStr) >>> 0;
    var best = null, bestScore = -Infinity;
    var maxAttempts = world === 'multi' ? 64 : 16;
    for (var attempt = 0; attempt < maxAttempts; attempt++) {
      var s = (seedNum + attempt * 7919) >>> 0;
      var built = buildAttempt(s, COLS, ROWS, world);
      var tiles = built.tiles;
      applyNewTerrains(tiles, COLS, ROWS, { rng: (s ^ 0x33c0ffee) >>> 0 });
      var an = analyzeMap(tiles, COLS, ROWS);
      var ratio = an.landCount / tiles.length;
      var ok, score;
      if (world === 'multi') {
        ok = ratio >= 0.40 && ratio <= 0.66 && an.comps.length >= 2 && an.comps[1].length >= an.landCount * 0.15 && an.mainSize <= an.landCount * 0.85;
        score = (an.comps.length >= 2 ? 0 : -5) - Math.abs(ratio - 0.56) * 10;
      } else {
        ok = ratio >= 0.46 && ratio <= 0.66 && an.mainSize >= an.landCount * 0.78 && an.mainSize >= tiles.length * 0.27;
        score = -Math.abs(ratio - 0.57) * 10 - Math.abs(an.mainSize / Math.max(1, an.landCount) - 1) * 3;
      }
      if (ok) {
        // 地形既定：整备关隘、河流、渡口、战略点
        var lr = { rng: (s ^ 0x9e3779b9) >>> 0 };
        applyWorldFeatures(tiles, COLS, ROWS, lr, world);
        var passes = carvePasses(tiles, COLS, ROWS, lr);
        var rivers = carveRivers(tiles, COLS, ROWS, lr);
        var fords = placeFords(tiles, COLS, rivers.riverEdges, lr);
        fords = fords.concat(riverCellFords(tiles, COLS, ROWS, rivers.riverChains));
        var feats = placeFeatures(tiles, COLS, ROWS, lr);
        var an2 = analyzeMap(tiles, COLS, ROWS);
        var strategic = [];
        for (var i = 0; i < tiles.length; i++) if (tiles[i].feature) strategic.push(i);
        best = {
          tiles: tiles, analysis: an2, attempt: attempt, subSeed: s, cols: COLS, rows: ROWS,
          landRatio: an2.landCount / tiles.length, mainTiles: an2.mainTiles, mainSize: an2.mainSize,
          seedNum: seedNum, riverEdges: rivers.riverEdges, strategic: strategic,
          riverCount: rivers.riverCount, passCount: passes.length, fordCount: fords.length, featureCount: feats.length
        };
        break;
      }
      if (score > bestScore) { bestScore = score; best = { tiles: tiles, analysis: an, attempt: attempt, subSeed: s, failed: true }; }
    }
    if (best && best.failed) {
      // 退路：用最好的一次尝试硬生成（保证总有可玩地图）
      var lr2 = { rng: (best.subSeed ^ 0x9e3779b9) >>> 0 };
      applyWorldFeatures(best.tiles, COLS, ROWS, lr2, world);
      var passes2 = carvePasses(best.tiles, COLS, ROWS, lr2);
      var rivers2 = carveRivers(best.tiles, COLS, ROWS, lr2);
      var fords2 = placeFords(best.tiles, COLS, rivers2.riverEdges, lr2);
      fords2 = fords2.concat(riverCellFords(best.tiles, COLS, ROWS, rivers2.riverChains));
      var feats2 = placeFeatures(best.tiles, COLS, ROWS, lr2);
      var an3 = analyzeMap(best.tiles, COLS, ROWS);
      var strategic2 = [];
      for (var j = 0; j < best.tiles.length; j++) if (best.tiles[j].feature) strategic2.push(j);
      best = {
        tiles: best.tiles, analysis: an3, attempt: best.attempt, subSeed: best.subSeed, cols: COLS, rows: ROWS,
        landRatio: an3.landCount / best.tiles.length, mainTiles: an3.mainTiles, mainSize: an3.mainSize,
        seedNum: seedNum, riverEdges: rivers2.riverEdges, strategic: strategic2,
        riverCount: rivers2.riverCount, passCount: passes2.length, fordCount: fords2.length, featureCount: feats2.length
      };
    }
    return {
      cols: best.cols, rows: best.rows, tiles: best.tiles, landRatio: best.landRatio,
      mainTiles: best.mainTiles, mainSize: best.mainSize, seedNum: seedNum, subSeed: best.subSeed, attempt: best.attempt,
      riverEdges: best.riverEdges, strategic: best.strategic,
      riverCount: best.riverCount, passCount: best.passCount, fordCount: best.fordCount, world: world
    };
  }

  LC.Map = {
    EVEN_DIRS: EVEN_DIRS, ODD_DIRS: ODD_DIRS, SIZES: SIZES,
    inBounds: inBounds, tileAt: tileAt, neighbors: neighbors, neighborsOfTile: neighborsOfTile,
    distQR: distQR, tileDist: tileDist, edgeKey: edgeKey, generate: generate, fbm: fbm, vnoise: vnoise,
    EARTH_PORT: EARTH_PORT, setEarthProvider: setEarthProvider, generateEarth: generateEarth
  };
})(typeof window !== 'undefined' ? window : globalThis);
