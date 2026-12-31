  // ---------- 0.8 B · 战线和约 ----------
  // 玩家点选 2~4 支有兵野战军团，连成战线；和谈时以线为界，割取线我方一侧、距线 ≤5 格的敌城。
  function frontierIsFieldArmy(a) {
    return !!(a && a.divisions && a.divisions.length > 0 && !a.settler && !a.engineer && !a.fleet);
  }
  function frontierBuildLine(st, civId, armyIds) {
    var bad = function (msg) { return { ok: false, msg: msg, lineTiles: [], lineSet: {}, ends: [] }; };
    var civ = getCiv(st, civId);
    if (!civ) return bad('国家不存在');
    if (!Array.isArray(armyIds)) return bad('请点选 2~4 支有兵野战军团');
    if (armyIds.length < 2) return bad('战线至少需要 2 支军团（当前 ' + armyIds.length + ' 支）');
    if (armyIds.length > 4) return bad('战线最多选 4 支军团（当前 ' + armyIds.length + ' 支）');
    var picked = [], seen = {};
    for (var i = 0; i < armyIds.length; i++) {
      var aid = armyIds[i];
      if (seen[aid]) return bad('同一支军团不能重复选入战线');
      seen[aid] = true;
      var a = getArmy(st, aid);
      if (!a) return bad('所选军团不存在');
      if (a.owner !== civId) return bad('只能点选本国军团');
      if (!frontierIsFieldArmy(a)) return bad('只能点选有兵的野战军团（拓荒/工程/水师不算）');
      picked.push(a);
    }
    // 按所在格 (r, q) 排序
    picked.sort(function (x, y) {
      var tx = st.tiles[x.tile], ty = st.tiles[y.tile];
      return (tx.r - ty.r) || (tx.q - ty.q);
    });
    var lineSet = {};
    picked.forEach(function (a) { lineSet[a.tile] = 1; });
    // 相邻两支格距 ≤2 才能连；格距 2 补一个同时邻接两者的中间格
    for (var k = 0; k + 1 < picked.length; k++) {
      var t1 = picked[k].tile, t2 = picked[k + 1].tile;
      var d = M.tileDist(st, t1, t2);
      if (d > 2) return bad('战线军团相距太远：相邻两支军团格距须 ≤2');
      if (d === 2) {
        var n1 = M.neighborsOfTile(st, t1), n2 = M.neighborsOfTile(st, t2);
        var mid = -1, midPass = -1;
        for (var x = 0; x < n1.length; x++) {
          if (n2.indexOf(n1[x]) < 0) continue;
          if (mid < 0) mid = n1[x];
          var mt = st.tiles[n1[x]], mter = mt ? C.TERRAIN[mt.terrain] : null;
          if (mter && mter.pass === true) { midPass = n1[x]; break; }
        }
        if (midPass >= 0) mid = midPass;
        if (mid < 0) return bad('相邻军团之间找不到可补的中间格');
        lineSet[mid] = 1;
      }
    }
    // 两端水平延伸：最前一支沿本行向左（q 递减），最后一支沿本行向右（q 递增）
    function extend(startTile, dir) {
      var t0 = st.tiles[startTile], r = t0.r, q = t0.q + dir, last = startTile;
      for (;;) {
        if (!M.inBounds(st, q, r)) break;                    // ① 出界
        var idx = r * st.cols + q, nt = st.tiles[idx];
        if (!nt) break;
        var ter = C.TERRAIN[nt.terrain];
        if (!ter || ter.pass !== true) break;                // ② 海/湖/山等不可通行
        if (nt.owner === civId) break;                       // ③ 踏入我国土（国界），该格不入线
        lineSet[idx] = 1;                                    // ④ 敌国/第三国/无主 → 入线继续
        last = idx; q += dir;
      }
      return last;
    }
    var leftEnd = extend(picked[0].tile, -1);
    var rightEnd = extend(picked[picked.length - 1].tile, 1);
    var lineTiles = Object.keys(lineSet).map(Number).sort(function (a, b) { return a - b; });
    return { ok: true, msg: '战线已成：共 ' + lineTiles.length + ' 格', lineTiles: lineTiles, lineSet: lineSet, ends: [leftEnd, rightEnd], leftEnd: leftEnd, rightEnd: rightEnd };
  }
  // 从我国都（无效则任一我方城）做 4/6 邻 BFS：只走陆地可通行格、不穿线格 → 线我方一侧
  function frontierOurSide(st, civId, lineSet) {
    var line = lineSet || {};
    var civ = getCiv(st, civId);
    var start = -1;
    if (civ) {
      var cap = (civ.capitalCityId !== undefined && civ.capitalCityId !== null) ? getCity(st, civ.capitalCityId) : null;
      if (!cap && civ.cities && civ.cities.length) cap = getCity(st, civ.cities[0]);
      if (cap) start = cap.tile;
    }
    var side = {};
    if (start < 0) return { side: side, start: -1 };
    side[start] = 1;
    var queue = [start], head = 0;
    while (head < queue.length) {
      var cur = queue[head++];
      var nbs = M.neighborsOfTile(st, cur);
      for (var i = 0; i < nbs.length; i++) {
        var nb = nbs[i];
        if (side[nb] || line[nb]) continue;
        var nt = st.tiles[nb]; if (!nt) continue;
        var ter = C.TERRAIN[nt.terrain];
        if (!ter || ter.pass !== true) continue;
        side[nb] = 1; queue.push(nb);
      }
    }
    return { side: side, start: start };
  }
  // 可割区：① city.tile ∈ side（线我方一侧、从我都城可达，即与我国土同一连通块）
  // ② 距线 ≤5 格 ③ 按人口升序、最多 3 座（都城也可被划）
  function frontierCessionCandidates(st, civId, targetId, lineSet, side) {
    var out = [];
    var civ = getCiv(st, civId), target = getCiv(st, targetId);
    if (!civ || !target || !side) return out;
    var lineTiles = Object.keys(lineSet || {}).map(Number);
    if (!lineTiles.length) return out;
    (target.cities || []).forEach(function (cid) {
      var c = getCity(st, cid);
      if (!c || c.owner !== targetId) return;
      if (!side[c.tile]) return;
      var best = 999;
      for (var i = 0; i < lineTiles.length; i++) {
        var d = M.tileDist(st, c.tile, lineTiles[i]);
        if (d < best) best = d;
      }
      if (best > 5) return;
      out.push(c);
    });
    out.sort(function (x, y) { return (x.pop || 0) - (y.pop || 0); });
    return out.slice(0, 3);
  }
  function tryFrontierPeace(st, civId, targetId, armyIds) {
    var civ = getCiv(st, civId), target = getCiv(st, targetId);
    if (!civ || !target || !civ.alive || !target.alive) return { ok: false, msg: '对象不存在', cities: [] };
    if (!isWar(st, civId, targetId)) return { ok: false, msg: '与' + target.name + '并未交战', cities: [] };
    var bl = frontierBuildLine(st, civId, armyIds);
    if (!bl.ok) return { ok: false, msg: bl.msg, cities: [] };
    var sideRes = frontierOurSide(st, civId, bl.lineSet);
    var cands = frontierCessionCandidates(st, civId, targetId, bl.lineSet, sideRes.side);
    if (!cands.length) return { ok: false, msg: '战线我方一侧、距线 5 格内没有可割的敌城', cities: [] };
    var myP = civMilitaryPower(st, civ), theirP = civMilitaryPower(st, target);
    var adv = myP / Math.max(1, theirP);
    var ex = target.warExhaustion || 0;
    var stab = (target.stability === undefined) ? 55 : target.stability;
    if (!(adv >= 1.2 || ex >= 60 || stab < 25)) {
      return { ok: false, msg: target.name + '拒绝以战线为界：当前我军军力为对方的 ' + (Math.round(adv * 100) / 100) + ' 倍（须 ≥1.2 倍，或对方厌战 ≥60，或对方稳定 <25；对方厌战 ' + Math.round(ex) + '、稳定 ' + Math.round(stab) + '）。', cities: [] };
    }
    // 候选先固化为 {id, isOrigCap}：cedeCity 会重建省，后续取城/取省一律用最新对象
    var picks = cands.map(function (c) {
      var isOrigCap = (st.originalCapitals || []).some(function (x) { return x.cityId === c.id; });
      return { id: c.id, isOrigCap: isOrigCap };
    });
    var names = [], cities = [];
    picks.forEach(function (it) {
      var city = getCity(st, it.id);
      if (!city || city.owner !== targetId) return;
      if (!cedeCity(st, city, target, civ)) return;
      var pv = city.provinceId ? getProvince(st, city.provinceId) : null;
      if (pv) pv.unrest = R.clamp((pv.unrest || 0) + (it.isOrigCap ? 20 : 12), 0, 100);
      names.push(city.name); cities.push({ id: city.id, name: city.name });
    });
    if (!cities.length) return { ok: false, msg: '割城未能执行', cities: [] };
    setPeace(st, civId, targetId);
    var line = '【和约】' + civ.name + '以战线为界，割' + names.join('、') + '，' + target.name + '罢兵。';
    addLog(st, 'diplo', line, civId);
    return { ok: true, msg: line, cities: cities };
  }
