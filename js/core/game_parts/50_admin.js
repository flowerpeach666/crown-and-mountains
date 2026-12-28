  // ---------- 编制 / 征募 ----------
  function addTemplate(st, civ, name, comp) {
    if (!civ.alive) return { ok: false };
    var clean = sanitizeComp(comp);
    var count = LC.deriveTemplate(clean).count;
    if (count < 1) return { ok: false, msg: '编制至少要有 1 队兵' };
    if (count > 12) return { ok: false, msg: '编制最多 12 队兵' };
    if (civ.templates.length >= 8) return { ok: false, msg: '编制数量已达上限（8）' };
    name = (name || '').trim().slice(0, 8) || ('新编制' + (civ.templates.length + 1));
    var id = makeTemplate(st, civ.id, name, clean);
    civ.templates.push(id);
    return { ok: true, id: id, msg: '已创建编制「' + name + '」' };
  }
  function updateTemplate(st, civ, tplId, name, comp) {
    var tpl = getTemplate(st, tplId);
    if (!tpl || tpl.ownerId !== civ.id) return { ok: false, msg: '编制不存在' };
    var clean = sanitizeComp(comp);
    var count = LC.deriveTemplate(clean).count;
    if (count < 1) return { ok: false, msg: '编制至少要有 1 队兵' };
    if (count > 12) return { ok: false, msg: '编制最多 12 队兵' };
    if (name && name.trim()) tpl.name = name.trim().slice(0, 8);
    tpl.comp = clean;
    return { ok: true, msg: '编制「' + tpl.name + '」已更新（现有部队随之调整）' };
  }
  function deleteTemplate(st, civ, tplId) {
    var tpl = getTemplate(st, tplId);
    if (!tpl || tpl.ownerId !== civ.id) return { ok: false, msg: '编制不存在' };
    if (civ.templates.length <= 1) return { ok: false, msg: '至少保留一个编制' };
    for (var i = 0; i < st.armies.length; i++) {
      for (var j = 0; j < st.armies[i].divisions.length; j++) if (st.armies[i].divisions[j].tpl === tplId) return { ok: false, msg: '尚有部队使用此编制' };
    }
    for (var c = 0; c < st.cities.length; c++) {
      var cty = st.cities[c];
      if (cty.owner !== civ.id) continue;
      for (var q = 0; q < cty.queue.length; q++) if (cty.queue[q].tplId === tplId) return { ok: false, msg: '该编制正在征募队列中' };
    }
    civ.templates = civ.templates.filter(function (x) { return x !== tplId; });
    delete st.templates[tplId];
    return { ok: true, msg: '已删除编制' };
  }
  // 0.7.20 生产队列：每项默认均分（weight=1），progress 记录已投入的生产力
  function pushQueueItem(city, item) {
    if (typeof item.weight !== 'number' || !isFinite(item.weight)) item.weight = 1;
    if (typeof item.progress !== 'number' || !isFinite(item.progress)) item.progress = 0;
    city.queue.push(item);
    return item;
  }
  function queueBuilding(st, civ, cityId, buildingId) {
    var city = getCity(st, cityId), b = C.BUILDING_BY_ID[buildingId];
    if (!city || !b || city.owner !== civ.id) return { ok: false, msg: '无法建造' };
    if (city.kind === 'town') return { ok: false, msg: '镇没有营造队列，请先花金升格为城' };
    if (city.queue.length >= 6) return { ok: false, msg: '营造队列已满（6）' };
    if (city.buildings.indexOf(buildingId) >= 0) return { ok: false, msg: '该城已有此建筑' };
    for (var i = 0; i < city.queue.length; i++) if (city.queue[i].kind === 'building' && city.queue[i].id === buildingId) return { ok: false, msg: '已在营造队列中' };
    if (b.req && civ.techs.indexOf(b.req) < 0) return { ok: false, msg: '需要科技：' + C.TECH_BY_ID[b.req].name };
    if (b.id === 'port' && !cityHasCoast(st, city)) return { ok: false, msg: '本城不临海，无法修建港口' };
    pushQueueItem(city, { kind: 'building', id: b.id, name: b.name, cost: b.cost });
    return { ok: true };
  }
  function queueDivision(st, civ, cityId, tplId) {
    var city = getCity(st, cityId), tpl = getTemplate(st, tplId);
    if (!city || !tpl || city.owner !== civ.id || tpl.ownerId !== civ.id) return { ok: false, msg: '无法征募' };
    if (city.kind === 'town') return { ok: false, msg: '镇没有营造队列，请先花金升格为城' };
    if (city.queue.length >= 6) return { ok: false, msg: '营造队列已满（6）' };
    if (!templateAvailable(st, civ, tpl)) return { ok: false, msg: '编制中有尚未解锁的兵种' };
    var t = LC.deriveTemplate(tpl.comp);
    // 0.7.24 地方兵源：省内征募按省的兵源折扣结算（发展/行政/总督/清廉；开局为 0 折，等同原价）
    var cm = recruitCostInfo(st, civ, city, t);
    if (civ.gold < cm.gold - 0.001) return { ok: false, msg: '国库不足（需 ' + cm.gold + ' 金' + (cm.goldOff > 0 ? '，已计省兵源折扣' : '') + '）' };
    if (civ.manpower < cm.manpower) return { ok: false, msg: '人力不足（需 ' + cm.manpower + '）' };
    ensureStrategic(civ);
    var resNeed = recruitResourceNeed(tpl.comp);
    for (var rid in resNeed) {
      if ((civ.strategic[rid] || 0) + 1e-9 < resNeed[rid]) {
        var rdef = C.RESOURCES[rid];
        return { ok: false, msg: '战略资源不足：' + (rdef ? rdef.name : rid) + ' 需 ' + resNeed[rid] + '（现有 ' + round1(civ.strategic[rid] || 0) + '）' };
      }
    }
    civ.gold -= cm.gold; civ.manpower -= cm.manpower;
    for (var rid2 in resNeed) civ.strategic[rid2] -= resNeed[rid2];
    pushQueueItem(city, { kind: 'division', tplId: tplId, name: tpl.name, cost: t.prod, paidGold: cm.gold, paidMp: cm.manpower, resCost: resNeed });
    return { ok: true };
  }
  function queueSettler(st, civ, cityId) {
    var city = getCity(st, cityId);
    if (!city || city.owner !== civ.id) return { ok: false, msg: '无法征募' };
    if (city.kind === 'town') return { ok: false, msg: '镇没有营造队列，请先花金升格为城' };
    if (city.queue.length >= 6) return { ok: false, msg: '营造队列已满（6）' };
    if (civ.gold < 18) return { ok: false, msg: '国库不足（需 18 金）' };
    civ.gold -= 18;
    pushQueueItem(city, { kind: 'settler', name: '拓荒队', cost: 26, paidGold: 18, paidMp: 0 });
    return { ok: true };
  }
  function queueEngineer(st, civ, cityId) {
    var city = getCity(st, cityId);
    if (!city || city.owner !== civ.id) return { ok: false, msg: '无法征募' };
    if (city.kind === 'town') return { ok: false, msg: '镇没有营造队列，请先花金升格为城' };
    if (city.queue.length >= 6) return { ok: false, msg: '营造队列已满（6）' };
    if (civ.gold < 15) return { ok: false, msg: '国库不足（需 15 金）' };
    civ.gold -= 15;
    pushQueueItem(city, { kind: 'engineer', name: '工程队', cost: 20, paidGold: 15, paidMp: 0 });
    return { ok: true };
  }
  function queueShip(st, civ, cityId) {
    var city = getCity(st, cityId);
    if (!city || city.owner !== civ.id) return { ok: false, msg: '无法造船' };
    if (city.kind === 'town') return { ok: false, msg: '镇没有营造队列，请先花金升格为城' };
    if (city.buildings.indexOf('port') < 0) return { ok: false, msg: '需先在本城建成港口' };
    if (civ.techs.indexOf('navigation') < 0) return { ok: false, msg: '需要科技：航海术' };
    if (city.queue.length >= 6) return { ok: false, msg: '营造队列已满（6）' };
    if (civ.gold < 12) return { ok: false, msg: '国库不足（需 12 金）' };
    civ.gold -= 12;
    pushQueueItem(city, { kind: 'warship', name: '战船', cost: 22, paidGold: 12, paidMp: 0 });
    return { ok: true };
  }
  function queueTransport(st, civ, cityId) {
    var city = getCity(st, cityId);
    if (!city || city.owner !== civ.id) return { ok: false, msg: '无法造船' };
    if (city.kind === 'town') return { ok: false, msg: '镇没有营造队列，请先花金升格为城' };
    if (city.buildings.indexOf('port') < 0) return { ok: false, msg: '需先在本城建成港口' };
    if (civ.techs.indexOf('navigation') < 0) return { ok: false, msg: '需要科技：航海术' };
    if (city.queue.length >= 6) return { ok: false, msg: '营造队列已满（6）' };
    if (civ.gold < 8) return { ok: false, msg: '国库不足（需 8 金）' };
    civ.gold -= 8;
    pushQueueItem(city, { kind: 'transport', name: '运输船', cost: 16, paidGold: 8, paidMp: 0 });
    return { ok: true };
  }
  function fleetCapacity(st, fleet) {
    if (!fleet || !fleet.fleet) return 0;
    var cap = 0;
    fleet.divisions.forEach(function (d) {
      var tpl = getTemplate(st, d.tpl);
      if (tpl && tpl.comp && tpl.comp.transport) cap += tpl.comp.transport * 2;
    });
    return cap;
  }
  // ---------- 0.4 世界奇观 ----------
  // 0.7.16 奇观选址：占一个本城领地内的陆地空格，且要满足该奇观的地形/临河/临海条件。
  function wonderTileReserved(st, ti) {
    for (var i = 0; i < st.cities.length; i++) {
      var q = st.cities[i].queue || [];
      for (var j = 0; j < q.length; j++) if (q[j].kind === 'wonder' && q[j].tile === ti) return st.cities[i];
    }
    return null;
  }
  function wonderSiteOk(st, civ, city, w, ti) {
    if (typeof w === 'string') w = C.WONDER_BY_ID[w];
    if (!w) return { ok: false, msg: '无此奇观' };
    if (!city || city.owner !== civ.id) return { ok: false, msg: '不是本国城市' };
    if (ti === undefined || ti === null || ti === '' || !st.tiles[ti]) return { ok: false, msg: '请选择奇观所在格' };
    ti = Number(ti);
    var t = st.tiles[ti], terr = C.TERRAIN[t.terrain] || {};
    if (city.tiles.indexOf(ti) < 0) return { ok: false, msg: '须建在本城领地内' };
    if (t.owner !== civ.id) return { ok: false, msg: '须建在本国领土内' };
    if (ti === city.tile) return { ok: false, msg: '不可建在城邑中心' };
    if (terr.water || !terr.pass) return { ok: false, msg: '须建在陆地上' };
    if (t.wonder) return { ok: false, msg: '该格已有奇观' };
    if (t.improvement) return { ok: false, msg: '该格已有改良' };
    if (t.feature) return { ok: false, msg: '该格有资源或战略点' };
    var rq = wonderTileReserved(st, ti); if (rq) return { ok: false, msg: '该格已被' + rq.name + '的奇观营造占用' };
    var rule = w.site || {};
    if (rule.terrain && rule.terrain.indexOf(t.terrain) < 0) return { ok: false, msg: '选址须为' + (rule.text || '指定地形') };
    if (rule.river) {
      var hasR = t.terrain === 'river' || M.neighborsOfTile(st, ti).some(function (nb) { return st.tiles[nb] && st.tiles[nb].terrain === 'river'; });
      if (!hasR) return { ok: false, msg: '选址须临河（相邻河流格）' };
    }
    if (rule.coast) {
      var hasC = M.neighborsOfTile(st, ti).some(function (nb) { return st.tiles[nb] && (st.tiles[nb].terrain === 'coast' || st.tiles[nb].terrain === 'ocean'); });
      if (!hasC) return { ok: false, msg: '选址须临海（相邻浅海或深海）' };
    }
    return { ok: true };
  }
  function wonderSites(st, civ, city, w) {
    if (typeof w === 'string') w = C.WONDER_BY_ID[w];
    var out = [];
    if (!city || !city.tiles) return out;
    for (var i = 0; i < city.tiles.length; i++) {
      var ti = city.tiles[i];
      if (wonderSiteOk(st, civ, city, w, ti).ok) out.push(ti);
    }
    return out;
  }
  function pickWonderSite(st, civ, city, w) {
    var sites = wonderSites(st, civ, city, w);
    return sites.length ? sites[0] : -1;
  }
  function wonderBuildable(st, civ, city, w) {
    if (typeof w === 'string') w = C.WONDER_BY_ID[w];
    if (!w) return { ok: false, msg: '无此奇观' };
    if (!city || city.owner !== civ.id) return { ok: false, msg: '不是本国城市' };
    if (city.kind === 'town') return { ok: false, msg: '镇不可建造奇观' };
    for (var i = 0; i < st.cities.length; i++) if ((st.cities[i].wonders || []).indexOf(w.id) >= 0) return { ok: false, msg: '「' + w.name + '」已被' + civName(st, st.cities[i].owner) + '建成（全图唯一，先到先得）' };
    for (var q = 0; q < city.queue.length; q++) if (city.queue[q].kind === 'wonder' && city.queue[q].id === w.id) return { ok: false, msg: '本城已在营造「' + w.name + '」' };
    if (w.reqTech) for (var t = 0; t < w.reqTech.length; t++) if (civ.techs.indexOf(w.reqTech[t]) < 0) return { ok: false, msg: '需要科技：' + C.TECH_BY_ID[w.reqTech[t]].name };
    if (w.cond === 'inland' && cityHasCoast(st, city)) return { ok: false, msg: '须建在内陆（不临海）城市' };
    if (w.cond === 'coastCity' && !cityHasCoast(st, city)) return { ok: false, msg: '须建在临海城市' };
    if (w.cond === 'river') {
      var hasRiver = false;
      for (var ci = 0; ci < civ.cities.length && !hasRiver; ci++) {
        var c2 = getCity(st, civ.cities[ci]); if (!c2) continue;
        if (c2.tiles.some(function (ti) { var tt = st.tiles[ti]; if (tt.terrain === 'river') return true; return M.neighborsOfTile(st, ti).some(function (nb) { return st.tiles[nb].terrain === 'river'; }); })) hasRiver = true;
      }
      if (!hasRiver) return { ok: false, msg: '须至少有一城临近河格（河流单元格）' };
    }
    if (!wonderSites(st, civ, city, w).length) return { ok: false, msg: '本城领地内没有符合选址条件的空格（' + ((w.site && w.site.text) || '指定地形') + '）' };
    return { ok: true };
  }
  function queueWonder(st, civ, cityId, wonderId, tile) {
    var city = getCity(st, cityId), w = C.WONDER_BY_ID[wonderId];
    if (!w) return { ok: false, msg: '无此奇观' };
    var chk = wonderBuildable(st, civ, city, w); if (!chk.ok) return chk;
    if (tile === undefined || tile === null || tile === '') {
      tile = pickWonderSite(st, civ, city, w);
      if (tile < 0) return { ok: false, msg: '没有可用的奇观选址（' + ((w.site && w.site.text) || '指定地形') + '）' };
    }
    tile = Number(tile);
    var sok = wonderSiteOk(st, civ, city, w, tile); if (!sok.ok) return sok;
    if (city.queue.length >= 6) return { ok: false, msg: '营造队列已满（6）' };
    if (civ.gold < w.gold) return { ok: false, msg: '国库不足（需 ' + w.gold + ' 金）' };
    civ.gold -= w.gold;
    pushQueueItem(city, { kind: 'wonder', id: w.id, name: w.name, cost: w.cost, paidGold: w.gold, paidMp: 0, tile: tile });
    var rivalCivs = [];
    st.cities.forEach(function (oc) {
      if (!oc || oc.id === city.id) return;
      if (oc.queue.some(function (q) { return q.kind === 'wonder' && q.id === w.id; }) && rivalCivs.indexOf(oc.owner) < 0) rivalCivs.push(oc.owner);
    });
    if (rivalCivs.length) {
      if (civ.id === st.playerCiv || rivalCivs.indexOf(st.playerCiv) >= 0) {
        var raceNames = [civ.name];
        rivalCivs.forEach(function (id) { var n = civName(st, id); if (raceNames.indexOf(n) < 0) raceNames.push(n); });
        var raceMsg = '【奇观争夺】「' + w.name + '」出现多方竞争：' + raceNames.join('、') + '，先建成者得。';
        addLog(st, 'diplo', raceMsg, st.playerCiv);
        notify(st, st.playerCiv, raceMsg);
      }
    } else if (civ.id !== st.playerCiv) {
      var startMsg = '【奇观争夺】' + civ.name + '开始营造「' + w.name + '」（全图唯一，先建成者得）。';
      addLog(st, 'diplo', startMsg, st.playerCiv);
      notify(st, st.playerCiv, startMsg);
    }
    return { ok: true, msg: '开始营造世界奇观「' + w.name + '」（需生产 ' + w.cost + '，全图唯一）' };
  }
  function embarkArmy(st, civId, fleetId, armyId) {
    var fleet = getArmy(st, fleetId), army = getArmy(st, armyId);
    if (!fleet || !army) return { ok: false, msg: '找不到部队' };
    if (!fleet.fleet) return { ok: false, msg: '目标不是水师' };
    if (fleet.owner !== civId || army.owner !== civId) return { ok: false, msg: '只能装载本国陆军' };
    if (army.fleet || army.engineer) return { ok: false, msg: '只有战兵军团与拓荒队可以登船' };
    if (fleet.cargo) return { ok: false, msg: '水师上已有装载的部队' };
    if (M.neighborsOfTile(st, fleet.tile).indexOf(army.tile) < 0) return { ok: false, msg: '部队须与水师相邻（沿海）才能登船' };
    // 0.4.4：拓荒队亦可登船（占 1 个运输位），否则跨海无主地永远到不了
    var isSettler = !!army.settler;
    var need = isSettler ? 1 : army.divisions.length;
    if (!isSettler && need <= 0) return { ok: false, msg: '没有可登船的部队' };
    if (fleetCapacity(st, fleet) < need) return { ok: false, msg: '运力不足：需 ' + need + ' 个运输位，水师只有 ' + fleetCapacity(st, fleet) + ' 个（每艘运输船 2 位）' };
    var ldr = army.leaderId;
    fleet.cargo = isSettler ? { divisions: [], leaderId: null, fromTile: army.tile, settler: true } : { divisions: army.divisions, leaderId: ldr, fromTile: army.tile, settler: false };
    army.divisions = []; army.leaderId = null;
    removeArmy(st, army);
    if (ldr) { var ch = getChar(st, ldr); if (ch) ch.armyId = fleet.id; }
    return { ok: true, msg: isSettler ? '拓荒队已登船（占 1 个运输位）；水师可载其渡海，选中水师后选择登陆点' : '陆军已登船（' + fleet.cargo.divisions.length + ' 队）；水师可载其渡海，选中水师后可选择登陆点' };
  }
  function disembarkFleet(st, civId, fleetId, targetIdx) {
    var fleet = getArmy(st, fleetId);
    if (!fleet || !fleet.fleet) return { ok: false, msg: '不是水师' };
    if (fleet.owner !== civId) return { ok: false, msg: '不是本国水师' };
    if (!fleet.cargo || !(fleet.cargo.divisions.length || fleet.cargo.settler)) return { ok: false, msg: '船上没有部队' };
    if (M.neighborsOfTile(st, fleet.tile).indexOf(targetIdx) < 0) return { ok: false, msg: '只能登陆到相邻的陆地格' };
    var tt = st.tiles[targetIdx], ter = C.TERRAIN[tt.terrain];
    if (!ter.pass) return { ok: false, msg: '那里不是陆地' };
    var cc = cityCenterAt(st, targetIdx);
    if (cc && cc.owner !== civId && !isWar(st, civId, cc.owner)) return { ok: false, msg: '不能在' + civName(st, cc.owner) + '的城邑登陆（须先宣战）' };
    if (st.armies.some(function (a) { return a.tile === targetIdx; })) return { ok: false, msg: '登陆点已有部队占据' };
    if (tt.owner !== null && tt.owner !== civId && !isWar(st, civId, tt.owner)) return { ok: false, msg: '未获' + civName(st, tt.owner) + '通行许可，不能在那里登陆' };
    var army = newArmy(st, civId, targetIdx, fleet.cargo.settler ? { settler: true } : {});
    if (!fleet.cargo.settler) {
      army.divisions = fleet.cargo.divisions;
      army.leaderId = fleet.cargo.leaderId || null;
      if (army.leaderId) { var ch = getChar(st, army.leaderId); if (ch) ch.armyId = army.id; }
    }
    army.mp = maxArmyMP(st, army);
    fleet.cargo = null;
    return { ok: true, msg: army.settler ? '拓荒队已登陆，可在无主之地建城' : '陆军已登陆（' + army.divisions.length + ' 队）', armyId: army.id };
  }
  // 在港口附近水面生成或并入水师
  function spawnFleetShip(st, civ, city, shipKind) {
    var water = null;
    city.tiles.forEach(function (ti) { if (!water && st.tiles[ti].terrain === 'coast') water = ti; });
    if (water === null) city.tiles.forEach(function (ti) { if (!water && C.TERRAIN[st.tiles[ti].terrain].water) water = ti; });
    if (water === null) {
      for (var i = 0; i < st.tiles.length && water === null; i++) {
        if (st.tiles[i].terrain !== 'coast') continue;
        if (M.neighborsOfTile(st, i).some(function (nb) { return st.tiles[nb].owner === civ.id; })) water = i;
      }
    }
    if (water === null) { notify(st, civ.id, city.name + '战船造成，但附近找不到可下水的海岸。'); return null; }
    var fleet = null;
    for (var a = 0; a < st.armies.length; a++) if (st.armies[a].owner === civ.id && st.armies[a].fleet && st.armies[a].tile === water) fleet = st.armies[a];
    if (!fleet) { fleet = newArmy(st, civ.id, water, { fleet: true }); }
    var tplId = civ.navalTpl[shipKind === 'transport' ? 'transport' : 'war'];
    fleet.divisions.push({ tpl: tplId, strength: 100 });
    fleet.mp = maxArmyMP(st, fleet);
    return fleet;
  }
  function cancelQueue(st, civ, cityId, index) {
    var city = getCity(st, cityId);
    if (!city || city.owner !== civ.id) return { ok: false };
    var item = city.queue[index]; if (!item) return { ok: false };
    ensureStrategic(civ);
    if (item.paidGold) civ.gold += Math.floor(item.paidGold * 0.5);
    if (item.paidMp) civ.manpower += Math.floor(item.paidMp * 0.5);
    if (item.resCost) Object.keys(item.resCost).forEach(function (rid) {
      civ.strategic[rid] = Math.min(resourceCap(civ, rid), (civ.strategic[rid] || 0) + Math.floor(item.resCost[rid] * 0.5));
    });
    // 0.7.20 该项已投入的生产力退回城市生产池（金/人力/资源仍退一半）
    if (item.progress) city.prodStock += item.progress;
    city.queue.splice(index, 1);
    return { ok: true, msg: '已取消「' + item.name + '」（已付费用退还一半）' };
  }
  // 0.7.20 调整 / 均分队列项的生产分配权重（0=暂停，1~9 份；实际按权重占比分产能）
  function setQueueWeight(st, civ, cityId, index, weight) {
    var city = getCity(st, cityId);
    if (!city || city.owner !== civ.id) return { ok: false, msg: '不是本国城市' };
    if (city.kind === 'town') return { ok: false, msg: '镇没有营造队列' };
    var item = city.queue[index]; if (!item) return { ok: false, msg: '无此队列项' };
    var w = Number(weight); if (!isFinite(w)) w = 1;
    item.weight = Math.max(0, Math.min(9, Math.round(w)));
    return { ok: true };
  }
  function equalizeQueueWeights(st, civ, cityId) {
    var city = getCity(st, cityId);
    if (!city || city.owner !== civ.id) return { ok: false, msg: '不是本国城市' };
    if (city.kind === 'town') return { ok: false, msg: '镇没有营造队列' };
    for (var i = 0; i < city.queue.length; i++) city.queue[i].weight = 1;
    return { ok: true };
  }
  // ---------- 0.4 历史文明风味国策 ----------
  function flavorUnlocked(st, civ, branch) {
    if (!branch || !branch.flavor) return true;
    if (branch.cond === 'rome') {
      var coastal = 0, ports = 0;
      (civ.cities || []).forEach(function (cid) { var c = getCity(st, cid); if (!c) return; if (cityHasCoast(st, c)) coastal++; if (c.buildings.indexOf('port') >= 0) ports++; });
      return coastal >= 2 && ports >= 1 && (civ.navy || 0) >= 2;
    }
    if (branch.cond === 'egypt') {
      var grain = 0;
      if (st.strategic) st.strategic.forEach(function (idx) { var t = st.tiles[idx]; if (t.owner === civ.id && t.feature === 'grain') grain++; });
      return (civ.cities || []).length >= 3 && grain >= 1;
    }
    if (branch.cond === 'han') {
      var sciB = 0;
      (civ.cities || []).forEach(function (cid) { var c = getCity(st, cid); if (!c) return; c.buildings.forEach(function (bid) { var b = C.BUILDING_BY_ID[bid]; if (b && b.effects && ((b.effects.sci || 0) > 0 || (b.effects.culture || 0) > 0)) sciB++; }); });
      return (civ.techs || []).length >= 5 && sciB >= 1;
    }
    return false;
  }
  function activeFlavorBranch(civ) {
    var ids = (civ.focusDone || []).concat(civ.focus ? [civ.focus] : []);
    for (var i = 0; i < ids.length; i++) { var f = C.FOCUS_BY_ID[ids[i]]; if (f && f.flavor) return f.flavor; }
    return null;
  }
  function flavorBranchesFor(st, civ) {
    var out = [];
    C.FLAVOR_FOCUS.forEach(function (b) { if (flavorUnlocked(st, civ, b) || activeFlavorBranch(civ) === b.id) out.push(b); });
    return out;
  }
  function checkFlavorUnlocks(st) {
    st.civs.forEach(function (c) {
      if (!c.alive) return;
      c.flavorSeen = c.flavorSeen || {};
      C.FLAVOR_FOCUS.forEach(function (b) {
        if (c.flavorSeen[b.id]) return;
        if (flavorUnlocked(st, c, b)) {
          c.flavorSeen[b.id] = true;
          addLog(st, 'focus', c.name + '满足条件，可择定风味国策「' + b.name + '」（' + b.condDesc + '）。', c.id);
          notify(st, c.id, '风味国策解锁：「' + b.name + '」——可在国策页择定（三国风味只能选一条文化认同）。');
        }
      });
    });
  }
  function startFocus(st, civ, focusId) {
    var f = C.FOCUS_BY_ID[focusId];
    if (!f) return { ok: false, msg: '无此国策' };
    if (civ.focusDone.indexOf(focusId) >= 0) return { ok: false, msg: '已完成' };
    if (civ.focus === focusId) return { ok: false, msg: '已在进行中' };
    if (f.minYear && st.year < f.minYear) return { ok: false, msg: '此国策第 ' + f.minYear + ' 年起开放（现为第 ' + st.year + ' 年）' };
    if (f.flavor) {
      var fb = C.FLAVOR_FOCUS_BY_ID[f.flavor];
      var af = activeFlavorBranch(civ);
      if (af && af !== f.flavor) return { ok: false, msg: '已择定文化认同「' + C.FLAVOR_FOCUS_BY_ID[af].name + '」，不可再改' };
      if (!flavorUnlocked(st, civ, fb)) return { ok: false, msg: '风味国策尚未解锁：' + fb.condDesc };
    }
    if (blockedByExcl(civ, f)) return { ok: false, msg: '与已选路线互斥' };
    if (!reqMet(civ, f)) return { ok: false, msg: '前置国策未完成' };
    civ.focus = focusId;
    return { ok: true, msg: '开始国策「' + f.name + '」' };
  }
  function blockedByExcl(civ, f) {
    if (!f.excl) return false;
    for (var i = 0; i < f.excl.length; i++) if (civ.focusDone.indexOf(f.excl[i]) >= 0) return true;
    return false;
  }
  function reqMet(civ, f) {
    if (f.req && f.req.length) { for (var i = 0; i < f.req.length; i++) if (civ.focusDone.indexOf(f.req[i]) < 0) return false; }
    if (f.reqAny && f.reqAny.length) { var any = false; for (var j = 0; j < f.reqAny.length; j++) if (civ.focusDone.indexOf(f.reqAny[j]) >= 0) any = true; if (!any) return false; }
    return true;
  }
  function focusState(st, civ, f) {
    if (civ.focusDone.indexOf(f.id) >= 0) return 'done';
    if (f.minYear && st.year < f.minYear) return 'locked';
    if (f.flavor) {
      var af = activeFlavorBranch(civ);
      if (af && af !== f.flavor) return 'blocked';
      if (!flavorUnlocked(st, civ, C.FLAVOR_FOCUS_BY_ID[f.flavor])) return 'locked';
    }
    if (blockedByExcl(civ, f)) return 'blocked';
    if (!reqMet(civ, f)) return 'locked';
    if (civ.focus === f.id) return 'active';
    return 'available';
  }
  function startResearch(st, civ, techId) {
    var t = C.TECH_BY_ID[techId];
    if (!t) return { ok: false, msg: '无此科技' };
    if (civ.techs.indexOf(techId) >= 0) return { ok: false, msg: '已完成' };
    for (var i = 0; i < t.req.length; i++) if (civ.techs.indexOf(t.req[i]) < 0) return { ok: false, msg: '需要前置科技：' + C.TECH_BY_ID[t.req[i]].name };
    if (civ.research === techId) return { ok: false, msg: '正在研究' };
    civ.research = techId;
    allocateResearch(st, civ);
    return { ok: true, msg: '开始研究「' + t.name + '」' };
  }
  function techAvailable(civ, t) {
    if (civ.techs.indexOf(t.id) >= 0) return false;
    for (var i = 0; i < t.req.length; i++) if (civ.techs.indexOf(t.req[i]) < 0) return false;
    return true;
  }

  // ---------- 建造完成 / 回合结算 ----------
  function spawnDivisionAt(st, civ, city, tplId) {
    var army = null;
    st.armies.forEach(function (a) { if (a.tile === city.tile && a.owner === civ.id && !a.settler) army = a; });
    if (!army) { army = newArmy(st, civ.id, city.tile); army.mp = 0; }
    army.divisions.push({ tpl: tplId, strength: 100 });
  }
  function completeProduction(st, civ, city, item) {
    if (item.kind === 'building') {
      city.buildings.push(item.id);
      addLog(st, 'build', civ.name + '的' + city.name + '建成「' + C.BUILDING_BY_ID[item.id].name + '」。', civ.id);
      notify(st, civ.id, city.name + '建成「' + C.BUILDING_BY_ID[item.id].name + '」。');
    } else if (item.kind === 'division') {
      var tpl = getTemplate(st, item.tplId); if (!tpl) return;
      spawnDivisionAt(st, civ, city, item.tplId);
      addLog(st, 'army', civ.name + '在' + city.name + '编成「' + tpl.name + '」。', civ.id);
      notify(st, civ.id, city.name + '编成「' + tpl.name + '」，已并入当地驻军。');
    } else if (item.kind === 'settler') {
      var sa = newArmy(st, civ.id, city.tile, { settler: true });
      sa.mp = maxArmyMP(st, sa);
      addLog(st, 'army', civ.name + '在' + city.name + '组建拓荒队。', civ.id);
      notify(st, civ.id, city.name + '组建了拓荒队，可派往无主之地建城。');
    } else if (item.kind === 'engineer') {
      var ea = newArmy(st, civ.id, city.tile, { settler: true, engineer: true });
      ea.mp = maxArmyMP(st, ea);
      addLog(st, 'army', civ.name + '在' + city.name + '组建工程队。', civ.id);
      notify(st, civ.id, city.name + '组建了工程队：可修驰道、架桥、修农田/矿场/林场/堡垒。');
    } else if (item.kind === 'warship' || item.kind === 'transport') {
      civ.navy = (civ.navy || 0) + 1;
      var fl = spawnFleetShip(st, civ, city, item.kind);
      addLog(st, 'army', civ.name + '在' + city.name + '造成一艘' + (item.kind === 'warship' ? '战船' : '运输船') + '，编入水师（共 ' + civ.navy + ' 艘）。', civ.id);
      notify(st, civ.id, city.name + '造成' + (item.kind === 'warship' ? '战船' : '运输船：每艘运输船可载 2 队陆军') + '。水师已出现在' + (fl ? '城外水面' : '海岸') + '，可在军团页选中调遣。');
    } else if (item.kind === 'wonder') {
      var w = C.WONDER_BY_ID[item.id]; if (!w) return;
      var builtAt = null;
      for (var wi = 0; wi < st.cities.length; wi++) {
        if ((st.cities[wi].wonders || []).indexOf(w.id) >= 0) { builtAt = st.cities[wi]; break; }
      }
      // 完成时再次校验全图唯一：旧档或并发队列里晚完成的这一份不再生效
      if (builtAt) {
        if (item.paidGold) civ.gold += item.paidGold;
        var lostRace = '「' + w.name + '」已由' + civName(st, builtAt.owner) + '建成在先，' + city.name + '的营造中止，预付款 ' + (item.paidGold || 0) + ' 金已退还。';
        addLog(st, 'city', lostRace, civ.id);
        notify(st, civ.id, lostRace);
        if (civ.id === st.playerCiv) noteWonderLost(st, civ, w.id, builtAt.owner, builtAt.id, 'race');
        return;
      }
      // 0.7.16 奇观占格：完工时再校验选址（开工后格子可能被占/城市易主）；旧队列没有 tile 时自动选一个合法空位
      var wti = (item.tile === undefined || item.tile === null || item.tile === '') ? pickWonderSite(st, civ, city, w) : Number(item.tile);
      var wsite = wti < 0 ? { ok: false, msg: '没有符合选址条件的空格' } : wonderSiteOk(st, civ, city, w, wti);
      if (!wsite.ok) {
        if (item.paidGold) civ.gold += item.paidGold;
        var wfail = '「' + w.name + '」营造中止：' + wsite.msg + '，预付款 ' + (item.paidGold || 0) + ' 金已退还。';
        addLog(st, 'city', wfail, civ.id); notify(st, civ.id, wfail);
        return;
      }
      st.tiles[wti].wonder = w.id;
      city.wonders = city.wonders || [];
      if (city.wonders.indexOf(w.id) < 0) city.wonders.push(w.id);
      civ.wonderBuilds = (civ.wonderBuilds || 0) + 1;
      applyEffects(st, civ, w.instant, 'wonder');
      var wm = '【奇观】' + civ.name + '在' + city.name + '建成世界奇观「' + w.name + '」！' + w.desc;
      addLog(st, 'city', wm, civ.id);
      notify(st, civ.id, '世界奇观「' + w.name + '」落成：' + w.desc);
      st.civs.forEach(function (o) { if (o.alive && o.id !== civ.id) notify(st, o.id, '【奇观】' + civ.name + '建成了世界奇观「' + w.name + '」，此奇观全图唯一，不可再建。'); });
      // 先建成者独占：中止所有其他城市对同一奇观的营造，退还预付款
      var playerLostRace = false;
      st.cities.forEach(function (oc) {
        if (!oc || oc.id === city.id) return;
        for (var qi = oc.queue.length - 1; qi >= 0; qi--) {
          var q = oc.queue[qi];
          if (q.kind !== 'wonder' || q.id !== w.id) continue;
          oc.queue.splice(qi, 1);
          var owner = getCiv(st, oc.owner);
          if (owner && q.paidGold) owner.gold += q.paidGold;
          if (owner) {
            var stopMsg = '【奇观】' + civ.name + '先建成「' + w.name + '」，' + oc.name + '的营造中止（全图唯一），预付款 ' + (q.paidGold || 0) + ' 金已退还。';
            addLog(st, 'city', stopMsg, owner.id);
            notify(st, owner.id, stopMsg);
            if (owner.id === st.playerCiv) playerLostRace = true;
          }
        }
      });
      if (playerLostRace) noteWonderLost(st, getCiv(st, st.playerCiv), w.id, civ.id, city.id, 'race');
    }
  }
  function processCity(st, civ, city) {
    var y = cityYields(st, civ, city);
    if (city.kind === 'town') {
      // 镇无营造，生产按专精倍率折为金收（在 civIncome 中计入）
      city.prodStock = 0;
    } else {
      city.prodStock += y.prod;
      // 0.7.20 生产力按队列各项权重分配；某项完成后释放的份额同年继续分给剩余项
      var pool = city.prodStock; city.prodStock = 0;
      var guard = 0;
      while (pool > 1e-9 && city.queue.length > 0 && guard++ < 80) {
        var totalW = 0, qi;
        for (qi = 0; qi < city.queue.length; qi++) {
          var qw = city.queue[qi].weight; if (qw === undefined) qw = 1;
          if (qw > 0) totalW += qw;
        }
        if (totalW <= 0) break; // 全部暂停：产能留在 prodStock
        var spent = 0;
        for (qi = 0; qi < city.queue.length; qi++) {
          var it = city.queue[qi], w = it.weight === undefined ? 1 : it.weight;
          if (w <= 0) continue;
          if (it.progress === undefined) it.progress = 0;
          var share = pool * w / totalW;
          var need = it.cost - it.progress; if (need < 0) need = 0;
          var put = share < need ? share : need;
          it.progress += put; spent += put;
        }
        var done = [];
        for (qi = 0; qi < city.queue.length; qi++) {
          var it2 = city.queue[qi];
          if ((it2.progress || 0) >= it2.cost - 1e-9) done.push(it2);
        }
        for (qi = 0; qi < done.length; qi++) {
          var di = city.queue.indexOf(done[qi]); if (di >= 0) city.queue.splice(di, 1);
        }
        pool -= spent; if (pool < 0) pool = 0;
        for (qi = 0; qi < done.length; qi++) {
          completeProduction(st, civ, city, done[qi]);
          if (!civ.alive) return;
        }
        if (!done.length) break;
      }
      if (pool > 1e-9) city.prodStock = pool;
    }
    if (y.netFood >= 0) city.foodStock += y.netFood * y.growthMult;
    else city.foodStock += y.netFood;
    var POP_CAP = 16;
    if (city.pop >= POP_CAP) {
      city.foodStock = Math.min(city.foodStock, y.threshold);
    } else if (city.foodStock >= y.threshold) {
      city.foodStock -= y.threshold;
      city.pop += 1; city.maxHp += 10;
      if (city.pop >= 4 && city.claimRadius < 3) claimTiles(st, city, 3);
      if (city.pop >= 7 && city.claimRadius < 4) claimTiles(st, city, 4);
      addLog(st, 'city', civ.name + '的' + city.name + '人口增至 ' + city.pop + '。', civ.id);
    } else if (city.foodStock < 0) {
      if (city.pop > 1) {
        city.pop -= 1; city.maxHp = Math.max(60, city.maxHp - 10); city.foodStock = 0;
        addLog(st, 'city', civ.name + '的' + city.name + '闹饥荒，人口降至 ' + city.pop + '。', civ.id);
        notify(st, civ.id, city.name + '闹饥荒，人口减少。');
      } else city.foodStock = 0;
    }
    city.hp = Math.min(city.maxHp, city.hp + 10);
  }
  function processEconomy(st, civ) {
    if (!civ.alive) return;
    var inc = civIncome(st, civ);
    var after = civ.gold + inc.gold;
    if (after < 0) {
      civ.gold = 0;
      civ.stability = R.clamp(civ.stability - 1, 0, 100);
      addLog(st, 'econ', civ.name + '府库空虚，军饷拖欠，人心浮动。', civ.id);
      notify(st, civ.id, '国库空虚，军饷拖欠，稳定 -1。');
    } else civ.gold = after;
    // 0.7.25 B8 帝国治理成本：城数超过 4 后，每多一城每年行政开支 1.2 金（AI 同规则）
    var adminCost = Math.max(0, (civ.cities || []).length - 4) * 1.2;
    if (adminCost > 0) {
      if (civ.gold >= adminCost) civ.gold -= adminCost;
      else { civ.gold = 0; civ.stability = R.clamp(civ.stability - 0.5, 0, 100); }
    }
    // 0.4.3 后期金去处（0.6.3-fix：门槛 800→1500，避免中后期刚攒点钱就被自动折威望）：超出部分每 100 金 = 1 威望
    if (civ.gold > 1500) {
      var reward = Math.floor((civ.gold - 1500) / 100) * 100;
      if (reward > 0) {
        civ.gold -= reward;
        var rewardPrestige = reward / 100;
        civ.prestige += rewardPrestige;
        addLog(st, 'econ', civ.name + '岁末赏赉三军群臣，用金 ' + reward + '，威望 +' + rewardPrestige + '。', civ.id);
        notify(st, civ.id, '岁末赏赉：国库支出 ' + reward + ' 金，威望 +' + rewardPrestige + '。');
      }
    }
    civ.manpower = Math.min(3000, civ.manpower + inc.manpower);
    // 0.7.5 列国（AI）国运：模拟玩家才有的随机事件威望收益，随时代与城池数增长
    if (st.playerCiv !== undefined && civ.id !== st.playerCiv) {
      var aiYr = st.year || 1;
      var aiEraIdx = Math.min(4, Math.max(0, Math.floor((aiYr - 1) / 40)));
      civ.prestige += (0.25 + 0.10 * aiEraIdx) * Math.max(1, (civ.cities || []).length);
    }
    civ.culture += inc.culture;
    civ.cultureEarned = (civ.cultureEarned || 0) + inc.culture;
    civ.faith = (civ.faith || 0) + (inc.faith || 0);
    civ.sciPool = (civ.sciPool || 0) + inc.sci;
    // 魅力 → 民心：稳定度低于「30 + 魅力×3」时逐年回升，魅力越高回升越快、上限越高
    var rulerNow = getRuler(st, civ);
    if (rulerNow && rulerNow.alive) {
      var cha = charStats(st, rulerNow).charisma;
      var baseStab = Math.min(100, 30 + cha * 3);
      if (civ.stability < baseStab) civ.stability = Math.min(baseStab, civ.stability + 0.6 + cha * 0.06);
    }
    var wtE = C.WEATHER_BY_ID[weatherOfCiv(st, civ)];
    if (wtE && wtE.stability) civ.stability = R.clamp(civ.stability + wtE.stability, 0, 100);
    // 朝臣任务：督造（为各城加生产）、稳定、威望、外交；金/科研/文化/人力已计入 civIncome
    var te = taskYield(st, civ);
    if (te.prodPerCity) {
      for (var tci = 0; tci < civ.cities.length; tci++) {
        var tcity = getCity(st, civ.cities[tci]);
        if (tcity && tcity.kind !== 'town') tcity.prodStock += te.prodPerCity;
      }
    }
    if (te.stability) civ.stability = R.clamp(civ.stability + te.stability, 0, 100);
    if (te.prestige) civ.prestige += te.prestige;
    if (te.relationDrift) {
      st.civs.forEach(function (o) {
        if (o.alive && o.id !== civ.id && !isWar(st, civ.id, o.id) && (civ.rel[o.id] || 0) < 50) {
          civ.rel[o.id] = Math.min(50, (civ.rel[o.id] || 0) + te.relationDrift);
        }
      });
    }
    if (civ.research) allocateResearch(st, civ);
    if (civ.focus) {
      var f = C.FOCUS_BY_ID[civ.focus];
      if (f) {
        if (civ.focusDone.indexOf(f.id) >= 0) civ.focus = null;
        else {
          var p = (civ.focusProgress[f.id] || 0) + 1;
          civ.focusProgress[f.id] = p;
          if (p >= f.cost) completeFocus(st, civ, f);
        }
      } else civ.focus = null;
    }
    for (var i = 0; i < civ.cities.length; i++) {
      var city = getCity(st, civ.cities[i]);
      if (city) processCity(st, civ, city);
    }
    // 休整：驻在本方城市的部队恢复部分兵员
    for (i = 0; i < st.armies.length; i++) {
      var a = st.armies[i];
      if (a.owner !== civ.id || a.settler) continue;
      var tt = st.tiles[a.tile];
      var here = 0;
      var hc = cityCenterAt(st, a.tile);
      if (hc && hc.owner === civ.id) here = 1;
      else if (tt.owner === civ.id) here = 0.5;
      if (here <= 0) continue;
      for (var d = 0; d < a.divisions.length; d++) {
        a.divisions[d].strength = Math.min(100, a.divisions[d].strength + 6 * here);
      }
    }
    settleStrategic(st, civ);
  }
  function resetAllArmyMP(st) {
    for (var i = 0; i < st.armies.length; i++) st.armies[i].mp = maxArmyMP(st, st.armies[i]);
  }
