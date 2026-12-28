  // ---------- 评分 ----------
  function score(st, civ) {
    if (!civ) return 0;
    var pop = 0, cities = 0, wonders = 0, walls = 0;
    civ.cities.forEach(function (cid) { var c = getCity(st, cid); if (c) { pop += c.pop; cities++; wonders += (c.wonders || []).length; if (c.buildings && c.buildings.indexOf('walls') >= 0) walls++; } });
    var tiles = 0;
    for (var i = 0; i < st.tiles.length; i++) if (st.tiles[i].owner === civ.id) tiles++;
    // 0.4.3 计分调整：城市边际递减（前 3 城 8 分/城，之后 4 分/城）；科技、国策、奇观、威望加权；
    // 文化存量改为开方计分（仍有分量，但不再让后期文化存量独大、盖过疆域/奇观/武功）。
    var cityScore = cities <= 3 ? cities * 8 : 24 + (cities - 3) * 4;
    // 0.6.3-fix：防守/内政路线不再只靠城数与奇观计分——安定度与城防（城墙）也计入
    var s = cityScore + tiles * 0.3 + pop * 2.0 + civ.techs.length * 6 + civ.focusDone.length * 5 + wonders * 30 + civ.prestige * 0.9 + civ.gold * 0.005 + Math.sqrt(Math.max(0, civ.culture || 0)) * 4 + (civ.stability || 0) * 0.5 + walls * 10;
    return Math.round(s);
  }
  function evaluate(st) {
    var rows = st.civs.map(function (c) {
      var pop = 0, cities = 0;
      c.cities.forEach(function (cid) { var city = getCity(st, cid); if (city) { pop += city.pop; cities++; } });
      return { civId: c.id, name: c.name, alive: c.alive, score: c.alive ? score(st, c) : 0, cities: cities, pop: pop, techs: c.techs.length, focuses: c.focusDone.length, prestige: Math.round(c.prestige), ruler: getRuler(st, c) ? getRuler(st, c).name : '—', color: c.color };
    });
    rows.sort(function (a, b) { return b.score - a.score; });
    return { rows: rows, winner: rows.length && rows[0].alive ? rows[0] : null };
  }

  // ---------- 随机种子与开局 ----------
  function siteScore(st, tileIdx) {
    // 0.7.8：只统计六角距离 ≤2 的格子（中心+6+12 共 19 格），避免大地图下逐候选全图扫描 O(n²) 卡死；
    // 按格号升序累加，与旧版逐格扫描的求和顺序一致。
    var c = st.tiles[tileIdx], idxs = {};
    idxs[tileIdx] = 1;
    var n1 = M.neighbors(st, c.q, c.r);
    for (var a = 0; a < n1.length; a++) {
      idxs[n1[a]] = 1;
      var t1 = st.tiles[n1[a]]; if (!t1) continue;
      var n2 = M.neighbors(st, t1.q, t1.r);
      for (var b = 0; b < n2.length; b++) idxs[n2[b]] = 1;
    }
    var list = Object.keys(idxs).map(Number).sort(function (x, y) { return x - y; });
    var s = 0;
    for (var k = 0; k < list.length; k++) {
      var t = st.tiles[list[k]]; if (!t) continue;
      var y = C.TERRAIN[t.terrain].yields;
      s += y.food * 1.1 + y.prod * 1.0 + y.gold * 0.7 + (C.TERRAIN[t.terrain].pass ? 0.1 : 0);
    }
    return s;
  }
  function pickSites(st, count) {
    var cands = st.mainTiles.slice().filter(function (i) { var ter = C.TERRAIN[st.tiles[i].terrain]; return ter.settle && ter.pass; });
    if (cands.length < count) {
      // 退路：取全图可耕格
      cands = [];
      for (var j = 0; j < st.tiles.length; j++) { var ter2 = C.TERRAIN[st.tiles[j].terrain]; if (ter2.settle && ter2.pass) cands.push(j); }
    }
    var scored = cands.map(function (i) { return { i: i, s: siteScore(st, i) + R.rand(st) * 4 }; });
    scored.sort(function (a, b) { return b.s - a.s; });
    var sites = [];
    var minD = 5;
    while (minD >= 3 && sites.length < count) {
      for (var k = 0; k < scored.length && sites.length < count; k++) {
        var ok = true;
        for (var m = 0; m < sites.length; m++) if (M.tileDist(st, scored[k].i, sites[m]) < minD) { ok = false; break; }
        if (ok) sites.push(scored[k].i);
      }
      if (sites.length < count && minD > 3) minD--;
      else if (minD === 3) break;
    }
    return sites;
  }

  function spawnCiv(st, id, siteIdx, siteName, surname) {
    var civ = {
      id: id, name: siteName, dynasty: surname, color: C.CIV_COLORS[id % C.CIV_COLORS.length],
      rulerId: null, spouseId: null, capitalCityId: null, cities: [], allies: [],
      gold: 80, manpower: 25, sciPool: 0, culture: 0, prestige: 5, stability: 55, alive: true, navy: 0, wonderBuilds: 0,
      techs: [], techProgress: {}, research: null, focusProgress: {}, focus: null, focusDone: [],
      templates: [], rel: {}, wars: [], warSince: {}, prisoners: [], marriageTies: {},
      tradeAgreements: {}, tradeTariffs: {}, tradeEmbargo: {}, tradeDump: {}, tradeMonopoly: {}, tradeVictoryHold: 0,
      spirits: [],
      seen: {}, visible: {},
      policyOwned: [], policies: [], openingTraits: [], openingTraitRoll: [], cultureEarned: 0, cultureVictoryHold: 0,
      greatPeople: [], greatMilestones: {}, battleWins: 0, religion: null, faith: 0, favorUntil: 0,
      rulerHistory: [],
      strategic: JSON.parse(JSON.stringify(C.RESOURCE_INIT || { iron: 12, horse: 8, salt: 8, grain: 60 })),
      grainRatio: C.GRAIN_RATIO_DEFAULT, stockShort: { iron: false, horse: false, salt: false, grain: false }, outputSales: {},
      ai: { aggression: 0.3 + R.rand(st) * 0.5, expansion: 0.35 + R.rand(st) * 0.5 },
      warExhaustion: 0, warGoals: {}
    };
    st.civs.push(civ);
    // 君主
    var ruler = makeChar(st, { civId: id, age: 28 + R.randInt(st, 15), surname: surname, gender: R.chance(st, 0.5) ? 'm' : 'f', ruler: true, bias: R.pick(st, C.STAT_KEYS), quality: 2, traits: 2, lifespan: 56 + R.randInt(st, 24), opinion: 100 });
    civ.rulerId = ruler.id;
    ruler.crownedYear = 1;
    civ.rulerHistory = [{ charId: ruler.id, name: ruler.name, startYear: 1, endYear: null, eulogy: null }];
    // 配偶
    var spouse = makeChar(st, { civId: id, age: Math.max(16, ruler.age - 4 + R.randInt(st, 8)), gender: ruler.gender === 'm' ? 'f' : 'm', positive: true, bias: R.pick(st, ['charisma', 'stewardship', 'intrigue']), quality: 1, traits: 1, opinion: 0, lifespan: 58 + R.randInt(st, 24) });
    spouse.consort = true; civ.spouseId = spouse.id;
    // 子女
    var kids = 1 + R.randInt(st, 3);
    for (var k = 0; k < kids; k++) {
      makeChar(st, { civId: id, age: 1 + R.randInt(st, 14), gender: R.chance(st, 0.5) ? 'm' : 'f', surname: surname, parentId: ruler.id, child: true, lifespan: 62 + R.randInt(st, 20), opinion: 60 });
    }
    // 朝臣
    for (k = 0; k < 5; k++) {
      makeChar(st, { civId: id, age: 24 + R.randInt(st, 30), bias: k === 0 ? 'martial' : undefined, positive: R.chance(st, 0.5), quality: 1 + R.randInt(st, 2), traits: 2, opinion: 5 + R.randInt(st, 26) });
    }
    // 编制
    START_TEMPLATES.forEach(function (t) {
      var tid = makeTemplate(st, id, t.name, JSON.parse(JSON.stringify(t.comp)));
      civ.templates.push(tid);
    });
    // 水师舰种编制（不出现在陆军编制列表里）
    civ.navalTpl = { war: makeTemplate(st, id, '战船队', { warship: 1 }), transport: makeTemplate(st, id, '运输船队', { transport: 1 }) };
    // 都城
    var city = createCity(st, civ, siteIdx, 3, { capital: true });
    city.name = siteName;
    st.usedCityNames[siteName] = 1;
    // 初始驻军
    var mixId = null;
    civ.templates.forEach(function (tid) { if (st.templates[tid].name === '步弓队') mixId = tid; });
    var army = newArmy(st, id, siteIdx);
    army.divisions.push({ tpl: mixId, strength: 100 });
    army.mp = maxArmyMP(st, army);
  }

  function newGame(seedStr, opts) {
    seedStr = String(seedStr || 'crown-1').slice(0, 40);
    var map = M.generate(seedStr, opts);
    var st = {
      version: C.VERSION, seed: seedStr, rng: R.hashStr('game:' + seedStr) >>> 0, idSeq: 1,
      cols: map.cols, rows: map.rows, tiles: map.tiles, turn: 1, year: 1,
      riverEdges: map.riverEdges || {}, bridgeEdges: {}, strategic: map.strategic || [],
      civs: [], chars: {}, cities: [], armies: [], templates: {},
      playerCiv: 0, log: [], usedNames: {}, usedCityNames: {},
      seen: {}, eventHistory: [], turnsSinceEvent: 0, pendingEvent: null, finished: false, weather: 'clear',
      zoneWeather: ['clear', 'clear', 'clear'], zoneNextWeather: ['clear', 'clear', 'clear'], climateKind: 'normal', climateLeft: 5,
      epitaphs: [], ceremony: null,
      originalCapitals: [], victories: {}, victoryQueue: [], eraStage: 0, eraEvents: [], autoEndDone: false, wonderGoals: [],
      economicRule: (function () { var e = C.ECONOMIC_VICTORY || {}; return { sharePct: e.sharePct !== undefined ? e.sharePct : 55, holdYears: e.holdYears !== undefined ? e.holdYears : 5, minSurplus: e.minSurplus !== undefined ? e.minSurplus : 0 }; })(),
      tutorialReward: false, rivalVictory: null, rivalWarned: {},
      onboard: { step: 0, done: false, skipped: false },
      eraChoices: {}, pendingEraChoice: null, crisisDone: {},
      provinces: [], provinceSeq: 0,
      mainTiles: map.mainTiles.slice()
    };
    // 命名池洗牌
    var stateNames = R.shuffle(st, C.NAMES.stateNames.slice());
    var surnames = R.shuffle(st, C.NAMES.surnames.slice());
    var sites = pickSites(st, CIV_COUNT);
    for (var i = 0; i < sites.length; i++) {
      spawnCiv(st, i, sites[i], stateNames[i % stateNames.length], surnames[i % surnames.length]);
    }
    st.originalCapitals = st.civs.map(function (c) {
      var cap = getCity(st, c.capitalCityId);
      return { cityId: c.capitalCityId, civId: c.id, name: cap ? cap.name : '' };
    });
    st.civs.forEach(function (c) { rollOpeningTraits(st, c); });
    st.zoneNextWeather = [rollZoneWeather(st, 0), rollZoneWeather(st, 1), rollZoneWeather(st, 2)];
    st.nextWeather = st.zoneNextWeather[capitalZoneOf(st, st.civs[st.playerCiv])] || 'clear';
    updateFog(st);
    // 关系初始化
    for (i = 0; i < st.civs.length; i++) {
      for (var j = 0; j < st.civs.length; j++) if (i !== j) st.civs[i].rel[j] = R.randInt(st, 31) - 15;
    }
    // 初始国策/研究提示（不自动选，留给玩家；AI 在首回合末选择）
    addLog(st, 'system', '山河初定：列国并立，纪年肇始。', null);
    return st;
  }

  function beginGame(st, civIdx) {
    st = st || LC.Game.newGame('crown-1');
    if (civIdx !== undefined && st.civs[civIdx]) st.playerCiv = civIdx;
    var civ = getCiv(st, st.playerCiv);
    if (civ) addLog(st, 'system', '君上' + getRuler(st, civ).name + '执掌' + civ.name + '，史称' + civ.dynasty + '氏。', civ.id);
    if (civ && civ.openingTraits && civ.openingTraits.length) {
      var labels = civ.openingTraits.map(function (id) {
        var t = C.OPENING_BY_ID[id];
        return t ? t.name + '（' + (C.QUALITY_NAMES[t.quality] || t.quality) + '）' : id;
      });
      addLog(st, 'system', '本局天命词条：' + labels.join('、') + '。', civ.id);
    }
    return st;
  }

  // ---------- 存档迁移（读档统一入口）----------
  // 旧档缺字段时在这里一次性补齐；今后新增系统字段优先加到这里，业务函数里的 ensureXxx 只作兜底。
  function migrateState(st) {
    if (!st || !Array.isArray(st.tiles) || !Array.isArray(st.civs)) return st;
    function def(k, v) { if (st[k] === undefined || st[k] === null) st[k] = v; }
    ['cities', 'armies', 'log', 'eventHistory', 'epitaphs', 'victoryQueue', 'eraEvents', 'wonderGoals', 'provinces', 'originalCapitals', 'mainTiles', 'strategic'].forEach(function (k) { def(k, []); });
    ['chars', 'templates', 'usedNames', 'usedCityNames', 'victories', 'bridgeEdges', 'riverEdges'].forEach(function (k) { def(k, {}); });
    def('turnsSinceEvent', 0); def('pendingEvent', null); def('weather', 'clear');
    def('finished', false); def('ceremony', null); def('eraStage', 0); def('autoEndDone', false);
    def('tutorialReward', false); def('provinceSeq', 0); def('climateKind', 'normal'); def('climateLeft', 5);
    // 0.6.3 之前存档没有开局引导：旧档不弹出步进引导（可随时用「重看开局引导」重开）
    if (!st.onboard) st.onboard = { step: 0, done: true, skipped: true };
    def('eraChoices', {}); def('crisisDone', {}); if (st.pendingEraChoice === undefined) st.pendingEraChoice = null;
    def('rivalVictory', null); def('rivalWarned', {});
    if (!Array.isArray(st.zoneWeather) || st.zoneWeather.length < 3) st.zoneWeather = [st.weather || 'clear', st.weather || 'clear', st.weather || 'clear'];
    if (!Array.isArray(st.zoneNextWeather) || st.zoneNextWeather.length < 3) st.zoneNextWeather = st.zoneWeather.slice();
    if (!st.nextWeather) st.nextWeather = st.zoneNextWeather[0] || 'clear';
    if (!st.economicRule) {
      var e = C.ECONOMIC_VICTORY || {};
      st.economicRule = { sharePct: e.sharePct !== undefined ? e.sharePct : 55, holdYears: e.holdYears !== undefined ? e.holdYears : 5, minSurplus: e.minSurplus !== undefined ? e.minSurplus : 0 };
    }
    // 0.6.0 之前没有战略点清单：从现有资源点地貌反推
    if (!st.strategic.length) st.tiles.forEach(function (t, i) { if (t && t.feature) st.strategic.push(i); });
    // 0.6.3 之前没有 mainTiles：退化为全部可通行陆地格（仅旧档建城选点兜底用）
    if (!st.mainTiles.length) st.tiles.forEach(function (t, i) { if (t && C.TERRAIN[t.terrain] && C.TERRAIN[t.terrain].pass) st.mainTiles.push(i); });

    st.civs.forEach(function (civ) {
      if (!civ) return;
      ensureCultureState(civ); ensureGreatState(civ); ensureReligion(civ); ensureStrategic(civ); ensureTrade(civ);
      civ.seen = civ.seen || {}; civ.visible = civ.visible || {};
      civ.techs = civ.techs || []; civ.focusDone = civ.focusDone || []; civ.cities = civ.cities || [];
      civ.wars = civ.wars || []; civ.warSince = civ.warSince || {}; civ.rel = civ.rel || {};
      civ.prisoners = civ.prisoners || []; civ.marriageTies = civ.marriageTies || {};
      civ.templates = civ.templates || []; civ.rulerHistory = civ.rulerHistory || [];
      civ.spirits = civ.spirits || [];
      civ.allies = civ.allies || [];
      if (typeof civ.warExhaustion !== 'number' || !isFinite(civ.warExhaustion)) civ.warExhaustion = 0;
      civ.warGoals = civ.warGoals || {};
    });
    (st.armies || []).forEach(function (a) { ensureWarState(a); if (!Array.isArray(a.divisions)) a.divisions = []; });
    (st.cities || []).forEach(function (c) {
      if (!Array.isArray(c.queue)) c.queue = [];
      if (!Array.isArray(c.buildings)) c.buildings = [];
      // 0.7.20 生产队列分配：旧档队列项补默认权重 1（均分）与已投入进度 0
      c.queue.forEach(function (q) {
        if (typeof q.weight !== 'number' || !isFinite(q.weight)) q.weight = 1;
        if (typeof q.progress !== 'number' || !isFinite(q.progress)) q.progress = 0;
      });
    });
    // 0.7.16 奇观占格：旧档奇观只有 city.wonders、没有格子 → 迁到一个合法空位；没有就找任意空领地格，最后退回城中心
    st.cities.forEach(function (c) {
      if (!c || !Array.isArray(c.wonders)) return;
      c.wonders.forEach(function (wid) {
        var w = C.WONDER_BY_ID[wid]; if (!w) return;
        for (var ti = 0; ti < st.tiles.length; ti++) if (st.tiles[ti] && st.tiles[ti].wonder === wid) return;
        var civ = getCiv(st, c.owner), pickTi = -1;
        if (civ && Array.isArray(c.tiles)) {
          pickTi = pickWonderSite(st, civ, c, w);
          if (pickTi < 0) for (var k = 0; k < c.tiles.length; k++) {
            var tt = st.tiles[c.tiles[k]];
            if (tt && !tt.wonder && (tt.owner === undefined || tt.owner === c.owner)) { pickTi = c.tiles[k]; break; }
          }
        }
        if (pickTi < 0) pickTi = c.tile;
        if (st.tiles[pickTi] && !st.tiles[pickTi].wonder) st.tiles[pickTi].wonder = wid;
      });
    });
    // 0.6.3 之前没有省数据：按现有城/镇重建省（城为省城，镇并入最近省）
    st.provinceSeq = st.provinceSeq || 0;
    if (!st.provinces.length) {
      rebuildProvinces(st);
    }
    ensureProvinceState(st);
    ensureOriginalCapitals(st);
    updateFog(st);
    return st;
  }
