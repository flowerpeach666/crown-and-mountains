  // ---------- 城市与产出 ----------
  // 0.7.25 B14 城市角色：两座指定建筑同城即可成型（每城只取第一个满足的组合），让“每城建什么”有取舍
  function cityRoleInfo(st, city) {
    var bs = (city && city.buildings) || [];
    function has(id) { return bs.indexOf(id) >= 0; }
    if (has('granary') && has('aqueduct')) return { id: 'breadbasket', name: '粮城', desc: '粮仓 + 水渠：粮产 +8%、人口增长 +5%', mods: { foodPct: 0.08, growthPct: 0.05 } };
    if (has('market') && has('bank')) return { id: 'merchant', name: '商城', desc: '市集 + 钱庄：金收 +8%', mods: { goldPct: 0.08 } };
    if (has('workshop') && has('guildhall')) return { id: 'artisan', name: '工城', desc: '工坊 + 行会公所：生产 +8%', mods: { prodPct: 0.08 } };
    if (has('library') && has('university')) return { id: 'academy', name: '学城', desc: '学宫 + 太学：科研 +8%、文化 +8%', mods: { sciPct: 0.08, culturePct: 0.08 } };
    if (has('barracks') && has('walls')) return { id: 'garrison', name: '兵城', desc: '兵营 + 城墙：城防 +10%、人力 +15%', mods: { cityDefPct: 0.10, manpowerPct: 0.15 } };
    return null;
  }
  function cityYields(st, civ, city, modsOverride) {
    var list = [];
    for (var i = 0; i < city.tiles.length; i++) {
      var t = st.tiles[city.tiles[i]];
      var y0 = C.TERRAIN[t.terrain].yields;
      var fy = (t.feature && C.FEATURES[t.feature] && C.FEATURES[t.feature].tileYield && featureRevealed(st, civ, t.feature)) ? C.FEATURES[t.feature].tileYield : null;
      var iy = (t.improvement && C.IMPROVEMENTS[t.improvement]) ? C.IMPROVEMENTS[t.improvement].y : null;
      var y = y0;
      if (fy || iy) {
        y = {
          food: y0.food + ((fy && fy.food) || 0) + ((iy && iy.food) || 0),
          prod: y0.prod + ((fy && fy.prod) || 0) + ((iy && iy.prod) || 0),
          gold: y0.gold + ((fy && fy.gold) || 0) + ((iy && iy.gold) || 0),
          sci: y0.sci + ((fy && fy.sci) || 0) + ((iy && iy.sci) || 0),
          culture: y0.culture + ((fy && fy.culture) || 0) + ((iy && iy.culture) || 0)
        };
      }
      var score = y.food * 1.0 + y.prod * 1.0 + y.gold * 0.8 + y.sci * 1.5 + y.culture * 1.0;
      list.push({ y: y, s: score });
    }
    list.sort(function (a, b) { return b.s - a.s; });
    var worked = Math.min(list.length, city.pop + 2);
    var sum = { food: 1, prod: 0, gold: 0, sci: 0, culture: 0 };
    for (i = 0; i < worked; i++) {
      var yy = list[i].y;
      sum.food += yy.food; sum.prod += yy.prod; sum.gold += yy.gold; sum.sci += yy.sci; sum.culture += yy.culture;
    }
    var tilesSnap = { food: sum.food, prod: sum.prod, gold: sum.gold, sci: sum.sci, culture: sum.culture };
    var localGrowth = 0, localDef = 0, localManpower = 0, sciB = 0, culB = 0;
    var bSnap = { food: 0, prod: 0, gold: 0, sci: 0, culture: 0 };
    city.buildings.forEach(function (bid) {
      var b = C.BUILDING_BY_ID[bid]; if (!b) return;
      var e = b.effects;
      sum.food += e.food || 0; sum.prod += e.prod || 0; sum.gold += e.gold || 0; sum.sci += e.sci || 0; sum.culture += e.culture || 0;
      bSnap.food += e.food || 0; bSnap.prod += e.prod || 0; bSnap.gold += e.gold || 0; bSnap.sci += e.sci || 0; bSnap.culture += e.culture || 0;
      localGrowth += e.growthPct || 0; localDef += e.cityDefPct || 0; localManpower += e.manpower || 0;
      if ((e.sci || 0) > 0) sciB++;
      if ((e.culture || 0) > 0) culB++;
    });
    if (city.kind === 'town' && city.spec) {
      var tse = townSpecEffect(city);
      sum.food += tse.food; localDef += tse.def; localManpower += tse.manpower;
    }
    var flatGold = 3 + city.pop * 0.3, flatSci = 2 + city.pop * 0.2, flatCul = 1 + city.pop * 0.1;
    sum.gold += flatGold; sum.sci += flatSci; sum.culture += flatCul;
    // 0.4：学宫/神庙等文教建筑放大人口的基础科研/文化贡献（每座 +8% / +6% 人口系数，封顶 +30% / +24%）
    var popSci = city.pop * Math.min(0.3, sciB * 0.08);
    var popCul = city.pop * Math.min(0.24, culB * 0.06);
    sum.sci += popSci;
    sum.culture += popCul;
    // modsOverride：同一次收入/顶栏计算里多城共用一份 getMods 结果（省掉每城重算全量人物/资源点）
    var mods = modsOverride || getMods(st, civ);
    var gov = city.governorId ? getChar(st, city.governorId) : null;
    if (gov && (!gov.alive || gov.prisonerOf || gov.civId !== civ.id || gov.governs !== city.id)) gov = null;
    var gs = gov ? charWorkStats(st, gov) : null;
    var govAdmin = gs ? gs.stewardship * 0.012 : 0;
    var govLearn = gs ? gs.intrigue * 0.01 : 0;
    var govCharm = gs ? gs.charisma * 0.012 : 0;
    var govMartial = gs ? gs.martial * 0.012 : 0;
    var stabMult = 0.75 + civ.stability * 0.005;
    var role = cityRoleInfo(st, city);
    var rmods = (role && role.mods) || {};
    var rFood = 1 + (rmods.foodPct || 0), rProd = 1 + (rmods.prodPct || 0), rGold = 1 + (rmods.goldPct || 0), rSci = 1 + (rmods.sciPct || 0), rCul = 1 + (rmods.culturePct || 0);
    // 0.7.27 升格为城时保留的专精底色（弱化版）：并入乘区，A4 对账仍一致
    var rsp = cityRetainedSpecEffect(city);
    if (rsp) {
      rFood *= 1 + (rsp.foodPct || 0); rProd *= 1 + (rsp.prodPct || 0); rGold *= 1 + (rsp.goldPct || 0);
      localManpower *= 1 + (rsp.manpowerPct || 0); localDef += (rsp.cityDefPct || 0);
    }
    var y2 = {};
    y2.foodGross = sum.food * (1 + mods.foodPct) * stabMult * rFood;
    y2.foodUse = city.pop * 1.0;
    y2.netFood = y2.foodGross - y2.foodUse;
    y2.prod = sum.prod * (1 + mods.prodPct + govAdmin) * stabMult * rProd;
    y2.gold = sum.gold * (1 + mods.goldPct + govAdmin) * stabMult * rGold;
    y2.sci = sum.sci * (1 + mods.sciPct + govLearn) * stabMult * rSci;
    y2.culture = sum.culture * (1 + mods.culturePct + govLearn) * stabMult * rCul;
    y2.growthMult = 1 + mods.growthPct + (rmods.growthPct || 0) + localGrowth + govCharm + (rsp ? (rsp.growthPct || 0) : 0);
    // 0.7.1 省：发展度/腐败/叛乱/税率/总督影响产出与增长（省军粮比例见下）
    var prov = city.provinceId && st.provinces ? getProvince(st, city.provinceId) : null;
    var pe = prov ? provinceEffective(st, prov) : null;
    if (pe) {
      var pm = pe.devMult * pe.corpMult * pe.unrestMult;
      var gsP = pe.gs;
      y2.foodGross *= pm; y2.netFood = y2.foodGross - y2.foodUse;
      y2.prod *= pm * (gsP ? 1 + gsP.stewardship * 0.008 : 1);
      y2.gold *= pm * pe.taxMult * (gsP ? 1 + gsP.stewardship * 0.008 : 1);
      y2.sci *= pm * (gsP ? 1 + gsP.intrigue * 0.006 : 1);
      y2.culture *= pm * (gsP ? 1 + gsP.intrigue * 0.006 : 1);
      y2.growthMult += (gsP ? gsP.charisma * 0.006 : 0) - (pe.taxMult - 1) * 0.4;
      // 0.7.31 省水利：全省粮产 +6%、增长 +4%
      if (prov.projects && prov.projects.water) { y2.foodGross *= 1.06; y2.netFood = y2.foodGross - y2.foodUse; y2.growthMult += 0.04; }
    }
    // 0.6.3 淡水：城旁有湖 / 河（河格或格边河）时人口增长 +8%
    var freshNear = false;
    if (st.tiles) {
      var cnb = M.neighborsOfTile(st, city.tile);
      for (var fi = 0; fi < cnb.length; fi++) {
        var ftn = st.tiles[cnb[fi]].terrain;
        if (ftn === 'lake' || ftn === 'river' || riverBetween(st, city.tile, cnb[fi]) > 0) { freshNear = true; break; }
      }
    }
    if (freshNear) y2.growthMult += 0.08;
    if (city.kind === 'town' && city.spec) y2.growthMult += townSpecEffect(city).growth;
    var wtY = C.WEATHER_BY_ID[weatherAtTile(st, city.tile)] || C.WEATHER_BY_ID.clear;
    if (wtY && wtY.foodPct) { y2.foodGross *= 1 + wtY.foodPct; y2.netFood = y2.foodGross - y2.foodUse; }
    // 0.6A：每年粮产按玩家可调比例转军粮，余下留给人口增长
    ensureStrategic(civ);
    var grainRatio = Math.max(0, Math.min(C.GRAIN_RATIO_MAX || 0.8, Number(civ.grainRatio) || 0));
    if (prov && prov.grainRatio !== null && prov.grainRatio !== undefined) grainRatio = Math.max(0, Math.min(C.GRAIN_RATIO_MAX || 0.8, Number(prov.grainRatio) || 0));
    y2.grainRatio = grainRatio;
    y2.grainMilitary = Math.max(0, y2.netFood) * grainRatio;
    y2.netFood = y2.netFood - y2.grainMilitary;
    y2.localDef = localDef + govMartial + (rmods.cityDefPct || 0);
    y2.governorId = gov ? gov.id : null;
    y2.localManpower = localManpower * (1 + (rmods.manpowerPct || 0));
    y2.threshold = 8 + city.pop * 5;
    y2.worked = worked;
    y2.isTown = city.kind === 'town';
    y2.provinceId = prov ? prov.id : null;
    // 0.7.25 A4 产出来源快照（与结算同源，用于城市页“产出来源”对账）
    y2.role = role ? role.id : null; y2.roleName = role ? role.name : ''; y2.roleDesc = role ? role.desc : '';
    y2.bd = {
      tiles: tilesSnap, buildings: bSnap,
      flat: { gold: flatGold, sci: 2, culture: 1 },
      popBase: { sci: city.pop * 0.2, culture: city.pop * 0.1 },
      popBonus: { sci: popSci, culture: popCul },
      mods: { foodPct: mods.foodPct || 0, prodPct: mods.prodPct || 0, goldPct: mods.goldPct || 0, sciPct: mods.sciPct || 0, culturePct: mods.culturePct || 0 },
      stabMult: stabMult, gov: { admin: govAdmin, learn: govLearn },
      roleMult: { food: rFood, prod: rProd, gold: rGold, sci: rSci, culture: rCul },
      provinceMult: pe ? (pe.devMult * pe.corpMult * pe.unrestMult) : 1, provinceTax: pe ? pe.taxMult : 1,
      provinceGovProd: (pe && pe.gs) ? pe.gs.stewardship * 0.008 : 0, provinceGovSci: (pe && pe.gs) ? pe.gs.intrigue * 0.006 : 0,
      weatherFood: (wtY && wtY.foodPct) || 0
    };
    return y2;
  }
  // ---------- 0.5.2 商贸与商战 ----------
  function ensureTrade(civ) {
    if (!civ) return civ;
    civ.tradeAgreements = civ.tradeAgreements || {};
    civ.tradeTariffs = civ.tradeTariffs || {};
    civ.tradeEmbargo = civ.tradeEmbargo || {};
    civ.tradeDump = civ.tradeDump || {};
    civ.tradeMonopoly = civ.tradeMonopoly || {};
    civ.tradeVictoryHold = civ.tradeVictoryHold || 0;
    return civ;
  }
  function civPopTotal(st, civ) {
    var n = 0;
    (civ.cities || []).forEach(function (cid) { var c = getCity(st, cid); if (c) n += c.pop; });
    return n;
  }
  function civPortCount(st, civ) {
    var n = 0;
    (civ.cities || []).forEach(function (cid) {
      var c = getCity(st, cid);
      if (c && c.owner === civ.id && (c.buildings || []).indexOf('port') >= 0) n++;
    });
    return n;
  }
  function civCapTile(st, civ) {
    var c = getCity(st, civ.capitalCityId) || getCity(st, (civ.cities || [])[0]);
    return c ? c.tile : null;
  }
  function tradeRel(st, a, b) {
    return ((a.rel && a.rel[b.id]) || 0) / 2 + ((b.rel && b.rel[a.id]) || 0) / 2;
  }
  function tradePower(st, civ) {
    ensureTrade(civ);
    // 0.7.3 加强商贸：商贸力更看财富、城池与科技（0.7.3 让经济胜利更可达）
    return Math.sqrt(Math.max(1, civPopTotal(st, civ))) * 1.2 + (civ.cities || []).length * 1.8 +
      ((civ.techs || []).length) * 0.25 + civPortCount(st, civ) * 1.8 + Math.min(10, (civ.gold || 0) / 150);
  }
  function tariffRate(civ, otherId) {
    ensureTrade(civ);
    var r = civ.tradeTariffs[otherId];
    return r === undefined || r === null ? 10 : r;
  }
  function tradeInfo(st, a, b) {
    if (!a || !b || a.id === b.id || !a.alive || !b.alive) return null;
    ensureTrade(a); ensureTrade(b);
    var popA = civPopTotal(st, a), popB = civPopTotal(st, b);
    var cities = (a.cities || []).length + (b.cities || []).length;
    var portsA = civPortCount(st, a), portsB = civPortCount(st, b);
    var rel = tradeRel(st, a, b);
    var ta = civCapTile(st, a), tb = civCapTile(st, b);
    var dist = (ta !== null && tb !== null) ? M.tileDist(st, ta, tb) : 12;
    var relFactor = 0.7 + Math.max(-60, Math.min(60, rel)) / 200;
    var distFactor = Math.max(0.35, Math.min(1, 1 - dist / 40));
    var base = Math.sqrt(Math.max(1, popA * popB)) * 1.2 + cities * 0.9 + (portsA + portsB) * 2.2;
    var faithFactor = (a.religion && b.religion && a.religion === b.religion) ? 1.10 : 1;
    var potential = Math.max(0.1, base * relFactor * distFactor * faithFactor);
    var signed = !!(a.tradeAgreements[b.id] && b.tradeAgreements[a.id]);
    var atWar = (a.wars || []).indexOf(b.id) >= 0 || (b.wars || []).indexOf(a.id) >= 0;
    var embargo = !!(a.tradeEmbargo[b.id] || b.tradeEmbargo[a.id]);
    var active = signed && !atWar && !embargo;
    var rateA = tariffRate(a, b.id), rateB = tariffRate(b, a.id);
    // 0.7.24 水师封锁：被封锁的港口每处令本国贸易额 -8%（封顶 -24%）；双方都被封锁则两边都减
    var blkA = blockadeShare(st, a), blkB = blockadeShare(st, b);
    var volume = active ? potential * Math.max(0.35, 1 - (rateA + rateB) / 200) * (1 - blkA) * (1 - blkB) : 0;
    var powerA = tradePower(st, a), powerB = tradePower(st, b);
    var shareA = powerA / (powerA + powerB) || 0.5;
    var dumpA = active && ((a.tradeDump[b.id] || 0) > st.turn);
    var dumpB = active && ((b.tradeDump[a.id] || 0) > st.turn);
    var monoA = active && ((a.tradeMonopoly[b.id] || 0) > st.turn);
    var monoB = active && ((b.tradeMonopoly[a.id] || 0) > st.turn);
    if (dumpA) shareA += 0.15;
    if (dumpB) shareA -= 0.15;
    if (monoA) shareA += 0.25;
    if (monoB) shareA -= 0.25;
    shareA = Math.max(0.08, Math.min(0.92, shareA));
    var exportsA = volume * shareA, exportsB = volume * (1 - shareA);
    // 0.7.3 加强商贸：贸易金系数 0.14 → 0.24（让经济胜利可达）
    var goldA = active ? (volume * 0.24 + (exportsA - exportsB) * 0.18 + exportsB * rateA * 0.005) : 0;
    var goldB = active ? (volume * 0.24 + (exportsB - exportsA) * 0.18 + exportsA * rateB * 0.005) : 0;
    return {
      aId: a.id, bId: b.id, signed: signed, active: active, atWar: atWar, embargo: embargo,
      potential: potential, volume: volume, exportsA: exportsA, exportsB: exportsB,
      balanceA: exportsA - exportsB, goldA: goldA, goldB: goldB, shareA: shareA,
      tariffA: rateA, tariffB: rateB, dumpA: dumpA, dumpB: dumpB, monoA: monoA, monoB: monoB,
      blockadeA: blkA, blockadeB: blkB,
      relation: rel, distance: dist
    };
  }
  function worldTrade(st) {
    var rows = {};
    st.civs.forEach(function (c) { ensureTrade(c); rows[c.id] = { civId: c.id, exports: 0, imports: 0, volume: 0, balance: 0, gold: 0, activeRoutes: 0, inactiveRoutes: 0, agreements: 0, share: 0 }; });
    var totalExports = 0;
    for (var i = 0; i < st.civs.length; i++) {
      for (var j = i + 1; j < st.civs.length; j++) {
        var a = st.civs[i], b = st.civs[j];
        if (!a.alive || !b.alive) continue;
        var ti = tradeInfo(st, a, b); if (!ti) continue;
        if (ti.signed) { rows[a.id].agreements++; rows[b.id].agreements++; }
        if (!ti.active) { if (ti.signed) { rows[a.id].inactiveRoutes++; rows[b.id].inactiveRoutes++; } continue; }
        rows[a.id].activeRoutes++; rows[b.id].activeRoutes++;
        rows[a.id].exports += ti.exportsA; rows[a.id].imports += ti.exportsB; rows[a.id].volume += ti.volume; rows[a.id].gold += ti.goldA;
        rows[b.id].exports += ti.exportsB; rows[b.id].imports += ti.exportsA; rows[b.id].volume += ti.volume; rows[b.id].gold += ti.goldB;
        totalExports += ti.volume;
      }
    }
    st.civs.forEach(function (c) {
      var r = rows[c.id];
      r.balance = r.exports - r.imports;
      r.share = totalExports > 0 ? r.exports / totalExports * 100 : 0;
    });
    return { rows: rows, totalExports: totalExports };
  }
  function tradeSummary(st, civ) {
    var w = worldTrade(st);
    var r = w.rows[civ.id] || { civId: civ.id, exports: 0, imports: 0, volume: 0, balance: 0, gold: 0, activeRoutes: 0, inactiveRoutes: 0, agreements: 0, share: 0 };
    r.worldExports = w.totalExports;
    return r;
  }
  function tradeWillingness(st, a, b) {
    if (!a || !b || a.id === b.id || !a.alive || !b.alive) return 0;
    ensureTrade(a); ensureTrade(b);
    if ((a.wars || []).indexOf(b.id) >= 0 || (b.wars || []).indexOf(a.id) >= 0) return 0;
    if (a.tradeEmbargo[b.id] || b.tradeEmbargo[a.id]) return 0;
    var rel = tradeRel(st, a, b);
    if (rel < -20) return 0;
    var info = tradeInfo(st, a, b); if (!info) return 0;
    var estVol = info.potential * Math.max(0.35, 1 - (info.tariffA + info.tariffB) / 200);
    var estIncome = estVol * 0.24 + estVol * (2 * info.shareA - 1) * 0.18 + estVol * (1 - info.shareA) * info.tariffA * 0.005;
    var base = 50 + rel * 0.8 + Math.min(20, Math.max(0, estIncome) * 4);
    if ((a.wars || []).length) base -= 8;
    if ((a.gold || 0) < 30) base -= 8;
    return Math.round(R.clamp(base, 0, 100));
  }
  function signTradePair(st, a, b, quiet) {
    if (!a || !b || a.id === b.id || !a.alive || !b.alive) return false;
    ensureTrade(a); ensureTrade(b);
    if ((a.wars || []).indexOf(b.id) >= 0 || (b.wars || []).indexOf(a.id) >= 0) return false;
    if (a.tradeEmbargo[b.id] || b.tradeEmbargo[a.id]) return false;
    a.tradeAgreements[b.id] = true; b.tradeAgreements[a.id] = true;
    a.rel[b.id] = R.clamp((a.rel[b.id] || 0) + 5, -100, 100);
    b.rel[a.id] = R.clamp((b.rel[a.id] || 0) + 5, -100, 100);
    if (!quiet) addLog(st, 'diplo', '【商贸】' + a.name + '与' + b.name + '签订商路协定。', a.id);
    return true;
  }
  function proposeTrade(st, civId, target) {
    var a = getCiv(st, civId), b = getCiv(st, target);
    if (!a || !b || !a.alive || !b.alive) return { ok: false, msg: '对象不存在' };
    if (a.id === b.id) return { ok: false, msg: '不可与本国通商' };
    ensureTrade(a); ensureTrade(b);
    if (a.tradeAgreements[b.id] && b.tradeAgreements[a.id]) return { ok: false, msg: '两国已有商路协定' };
    if ((a.wars || []).indexOf(b.id) >= 0 || (b.wars || []).indexOf(a.id) >= 0) return { ok: false, msg: '两国交战中，商路不通' };
    if (a.tradeEmbargo[b.id] || b.tradeEmbargo[a.id]) return { ok: false, msg: '两国处于禁运状态，先解除禁运' };
    var will = tradeWillingness(st, b, a);
    if (will < 45) return { ok: false, msg: b.name + '暂无通商意愿（意愿 ' + will + '/100）' };
    signTradePair(st, a, b, false);
    return { ok: true, msg: '与' + b.name + '签订商路协定，关系 +5（对方意愿 ' + will + '/100）' };
  }
  function cancelTrade(st, civId, target) {
    var a = getCiv(st, civId), b = getCiv(st, target);
    if (!a || !b) return { ok: false, msg: '对象不存在' };
    ensureTrade(a); ensureTrade(b);
    if (!a.tradeAgreements[b.id] && !b.tradeAgreements[a.id]) return { ok: false, msg: '两国没有商路协定' };
    delete a.tradeAgreements[b.id]; delete b.tradeAgreements[a.id];
    a.rel[b.id] = R.clamp((a.rel[b.id] || 0) - 6, -100, 100);
    b.rel[a.id] = R.clamp((b.rel[a.id] || 0) - 6, -100, 100);
    addLog(st, 'diplo', '【商贸】' + a.name + '中止了与' + b.name + '的商路协定。', a.id);
    return { ok: true, msg: '已中止与' + b.name + '的商路协定（关系 -6）' };
  }
  function setTariff(st, civId, target, rate) {
    var a = getCiv(st, civId), b = getCiv(st, target);
    if (!a || !b) return { ok: false, msg: '对象不存在' };
    ensureTrade(a);
    var r = Math.round(R.clamp(Number(rate) || 0, 0, 40) / 5) * 5;
    a.tradeTariffs[b.id] = r;
    return { ok: true, msg: '对' + b.name + '的关税调整为 ' + r + '%' };
  }
  function setEmbargo(st, civId, target, on) {
    var a = getCiv(st, civId), b = getCiv(st, target);
    if (!a || !b || !a.alive || !b.alive) return { ok: false, msg: '对象不存在' };
    ensureTrade(a); ensureTrade(b);
    if (on) {
      a.tradeEmbargo[b.id] = true;
      a.rel[b.id] = R.clamp((a.rel[b.id] || 0) - 12, -100, 100);
      b.rel[a.id] = R.clamp((b.rel[a.id] || 0) - 12, -100, 100);
      addLog(st, 'diplo', '【禁运】' + a.name + '对' + b.name + '实施贸易禁运。', a.id);
    } else {
      delete a.tradeEmbargo[b.id];
      addLog(st, 'diplo', '【商贸】' + a.name + '解除对' + b.name + '的贸易禁运。', a.id);
    }
    return { ok: true, msg: (on ? '已对' + b.name + '实施禁运：商路中断' : '已解除对' + b.name + '的禁运') };
  }
  function tradeDump(st, civId, target) {
    var a = getCiv(st, civId), b = getCiv(st, target);
    if (!a || !b) return { ok: false, msg: '对象不存在' };
    var ti = tradeInfo(st, a, b);
    if (!ti || !ti.active) return { ok: false, msg: '两国商路未通，无法倾销' };
    if (a.gold < 30) return { ok: false, msg: '国库不足 30 金' };
    ensureTrade(a);
    if ((a.tradeDump[b.id] || 0) > st.turn) return { ok: false, msg: '对该国的低价倾销仍在进行' };
    a.gold -= 30; a.tradeDump[b.id] = st.turn + 3;
    a.rel[b.id] = R.clamp((a.rel[b.id] || 0) - 2, -100, 100);
    b.rel[a.id] = R.clamp((b.rel[a.id] || 0) - 6, -100, 100);
    addLog(st, 'diplo', '【商战】' + a.name + '以低价向' + b.name + '倾销货物，抢占商路份额。', a.id);
    return { ok: true, msg: '开始向' + b.name + '低价倾销（3 年，出口份额 +15%；关系下降）' };
  }
  function tradeMonopoly(st, civId, target) {
    var a = getCiv(st, civId), b = getCiv(st, target);
    if (!a || !b) return { ok: false, msg: '对象不存在' };
    var ti = tradeInfo(st, a, b);
    if (!ti || !ti.active) return { ok: false, msg: '两国商路未通，无法垄断' };
    if (a.gold < 60) return { ok: false, msg: '国库不足 60 金' };
    ensureTrade(a);
    if ((a.tradeMonopoly[b.id] || 0) > st.turn) return { ok: false, msg: '对该国的市场垄断仍在进行' };
    a.gold -= 60; a.tradeMonopoly[b.id] = st.turn + 5;
    a.rel[b.id] = R.clamp((a.rel[b.id] || 0) - 4, -100, 100);
    b.rel[a.id] = R.clamp((b.rel[a.id] || 0) - 10, -100, 100);
    addLog(st, 'diplo', '【商战】' + a.name + '垄断' + b.name + '市场，强夺商路份额。', a.id);
    return { ok: true, msg: '开始垄断' + b.name + '市场（5 年，出口份额 +25%；关系下降）' };
  }
  function economicRule(st) {
    var base = C.ECONOMIC_VICTORY || { sharePct: 55, holdYears: 5, minSurplus: 0 };
    st.economicRule = st.economicRule || {};
    if (st.economicRule.sharePct === undefined) st.economicRule.sharePct = base.sharePct;
    if (st.economicRule.holdYears === undefined) st.economicRule.holdYears = base.holdYears;
    if (st.economicRule.minSurplus === undefined) st.economicRule.minSurplus = base.minSurplus;
    return st.economicRule;
  }
  function setEconomicRule(st, patch) {
    var r = economicRule(st); patch = patch || {};
    if (patch.sharePct !== undefined) r.sharePct = R.clamp(Number(patch.sharePct) || 0, 40, 60);
    if (patch.holdYears !== undefined) r.holdYears = Math.round(R.clamp(Number(patch.holdYears) || 0, 5, 10));
    if (patch.minSurplus !== undefined) r.minSurplus = Math.max(0, Number(patch.minSurplus) || 0);
    return r;
  }
  function economicConditionsMet(st, civ) {
    var rule = economicRule(st), ts = tradeSummary(st, civ);
    var minRoutes = (C.ECONOMIC_VICTORY && C.ECONOMIC_VICTORY.minRoutes) || 0;
    var minYear = (C.ECONOMIC_VICTORY && C.ECONOMIC_VICTORY.minYear) || 0;
    return (st.year || 0) >= minYear && ts.volume > 0 && ts.activeRoutes >= minRoutes && ts.share >= rule.sharePct && ts.balance > (rule.minSurplus || 0);
  }
  function economicHoldReady(st, civ) {
    return economicConditionsMet(st, civ) && (civ.tradeVictoryHold || 0) >= economicRule(st).holdYears;
  }
  function updateTradeState(st) {
    if (!st) return;
    st.civs.forEach(function (civ) {
      if (!civ.alive) return;
      ensureTrade(civ);
      if (economicConditionsMet(st, civ) && !(civ.id !== st.playerCiv && (st.year || 0) < AI_VICTORY_MIN_YEAR)) civ.tradeVictoryHold = (civ.tradeVictoryHold || 0) + 1;
      else civ.tradeVictoryHold = 0;
    });
  }
  function aiTrade(st, civ) {
    if (!civ || !civ.alive) return;
    ensureTrade(civ);
    var others = st.civs.filter(function (o) { return o.alive && o.id !== civ.id; });
    others.forEach(function (o) {
      ensureTrade(o);
      if ((civ.wars || []).indexOf(o.id) >= 0) { civ.tradeEmbargo[o.id] = true; return; }
      if (civ.tradeEmbargo[o.id] && (civ.rel[o.id] || 0) > -5 && R.chance(st, 0.2)) { delete civ.tradeEmbargo[o.id]; return; }
      if (!civ.tradeEmbargo[o.id] && !o.tradeEmbargo[civ.id] && (civ.rel[o.id] || 0) < -30 && R.chance(st, 0.08)) {
        civ.tradeEmbargo[o.id] = true;
        addLog(st, 'diplo', '【禁运】' + civ.name + '对' + o.name + '实施贸易禁运。', civ.id);
        if (o.id === st.playerCiv || civ.id === st.playerCiv) notify(st, st.playerCiv, '【经贸】' + civ.name + '对' + o.name + '实施贸易禁运。');
        return;
      }
      var rel = civ.rel[o.id] || 0;
      civ.tradeTariffs[o.id] = rel > 30 ? 5 : (rel < -10 ? 25 : 10);
    });
    if (st.turn < 8) return;
    others.forEach(function (o) {
      if (o.id === st.playerCiv) return;
      ensureTrade(o);
      if (civ.tradeAgreements[o.id] && o.tradeAgreements[civ.id]) return;
      if ((civ.wars || []).indexOf(o.id) >= 0 || (o.wars || []).indexOf(civ.id) >= 0) return;
      if (civ.tradeEmbargo[o.id] || o.tradeEmbargo[civ.id]) return;
      // AI 主动缔约最多 2 条，避免所有 AI 两两通商把世界贸易网络铺满；玩家不设此上限
      if (Object.keys(civ.tradeAgreements).length >= 2 || Object.keys(o.tradeAgreements).length >= 2) return;
      if (tradeWillingness(st, civ, o) >= 45 && tradeWillingness(st, o, civ) >= 45) {
        if (signTradePair(st, civ, o, true)) addLog(st, 'diplo', '【商贸】' + civ.name + '与' + o.name + '签订商路协定。', civ.id);
      }
    });
  }

  function civIncome(st, civ) {
    var inc = { goldGross: 0, gold: 0, upkeep: 0, sci: 0, culture: 0, manpower: 0, food: 0 };
    var pop = 0, barracks = 0;
    var mods = getMods(st, civ);
    civ.cities.forEach(function (cid) {
      var city = getCity(st, cid); if (!city) return;
      var y = cityYields(st, civ, city, mods);
      inc.goldGross += y.gold + (city.kind === 'town' ? y.prod * townConv(city) : 0);
      inc.sci += y.sci; inc.culture += y.culture; inc.food += y.netFood;
      pop += city.pop; barracks += y.localManpower;
    });
    var upkeep = 0, fieldDivs = 0;
    st.armies.forEach(function (a) {
      if (a.owner !== civ.id) return;
      a.divisions.forEach(function (d) {
        var tpl = getTemplate(st, d.tpl); if (!tpl) return;
        fieldDivs++;
        upkeep += LC.deriveTemplate(tpl.comp).upkeep;
      });
    });
    upkeep += (civ.navy || 0) * 0.5;
    // 0.4.3 军饷随军队规模递增：全国军团超过 20 队后，每多 1 队全军军饷 +0.8%（封顶 ×2）
    var upMult = 1 + Math.min(1, Math.max(0, fieldDivs - 20) * 0.008);
    upkeep = Math.round(upkeep * upMult * 10) / 10;
    inc.upkeep = upkeep;
    inc.fieldDivs = fieldDivs;
    inc.upkeepMult = upMult;
    inc.gold = inc.goldGross - upkeep;
    inc.manpower = (1 + pop * 0.3 + barracks) * (1 + mods.manpowerPct);
    // 朝臣任务：金/科研/文化/人力直接计入年度收入；其余（督造、稳定、威望、外交）在结算时处理
    var te = taskYield(st, civ);
    inc.goldGross += te.gold; inc.gold += te.gold;
    inc.sci += te.sci; inc.culture += te.culture; inc.manpower += te.manpower;
    var trade = tradeSummary(st, civ);
    inc.trade = trade; inc.tradeIncome = trade.gold;
    inc.goldGross += trade.gold; inc.gold += trade.gold;
    inc.faith = civTempleCount(st, civ) * 2;
    return inc;
  }
  function claimTiles(st, city, radius) {
    var c = st.tiles[city.tile];
    for (var i = 0; i < st.tiles.length; i++) {
      var t = st.tiles[i];
      if (t.owner === null && M.distQR(c.q, c.r, t.q, t.r) <= radius) {
        t.owner = city.owner; t.cityId = city.id;
        if (city.tiles.indexOf(i) < 0) city.tiles.push(i);
      }
    }
    if (radius > city.claimRadius) city.claimRadius = radius;
  }
  function createCity(st, civ, tileIdx, pop, opts) {
    opts = opts || {};
    var t = st.tiles[tileIdx];
    var city = {
      id: nid(st, 'city'), name: opts.name || genCityName(st), owner: civ.id, tile: tileIdx, pop: pop,
      capital: !!opts.capital, maxHp: 100 + pop * 10, hp: 0, foodStock: 0, prodStock: 0,
      buildings: [], queue: [], tiles: [], claimRadius: 0, foundedTurn: st.turn, governorId: null,
      kind: opts.kind === 'town' ? 'town' : 'city', spec: null
    };
    city.hp = city.maxHp;
    st.cities.push(city);
    var oldCityId = t.cityId;
    t.cityId = city.id;
    if (city.tiles.indexOf(tileIdx) < 0) {
      city.tiles.push(tileIdx);
      if (oldCityId) { var oldCity = getCity(st, oldCityId); if (oldCity) oldCity.tiles = oldCity.tiles.filter(function (x) { return x !== tileIdx; }); }
    }
    claimTiles(st, city, 2);
    civ.cities.push(city.id);
    if (opts.kind !== 'town' && (opts.capital || !civ.capitalCityId)) { civ.capitalCityId = city.id; city.capital = true; }
    if (st.provinces) attachProvince(st, city);
    return city;
  }
  function canFoundCity(st, civId, tileIdx, opts) {
    var t = st.tiles[tileIdx]; if (!t) return false;
    var ter = C.TERRAIN[t.terrain];
    if (!ter.settle || !ter.pass) return false;
    // 0.7.16 奇观占格：已建成奇观或已被奇观营造预约的格子不可建城/镇
    if (t.wonder || wonderTileReserved(st, tileIdx)) return false;
    var isTown = !!(opts && opts.kind === 'town');
    if (isTown) {
      if (cityCenterAt(st, tileIdx)) return false;
      if (t.owner !== null && t.owner !== civId) return false;
    } else {
      if (t.cityId) return false;
      if (t.owner !== null) return false;
    }
    for (var i = 0; i < st.cities.length; i++) {
      var c = st.cities[i];
      var d = M.tileDist(st, tileIdx, c.tile);
      if (isTown ? d < 2 : d <= 2) return false;
    }
    return true;
  }
