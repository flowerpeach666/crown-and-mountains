  // ---------- 0.6.3 省：数据结构与默认分组（0.7.1 起从数据升级为可玩系统） ----------
  function newProvinceObject(st, pid, name, capitalCityId, cityIds, owner) {
    return {
      id: pid, name: name, capitalCityId: capitalCityId, cityIds: cityIds, owner: owner,
      governorId: null, development: 0, adminLevel: 1, corruption: 0, unrest: 0,
      taxRate: 1, grainRatio: null, projects: {}
    };
  }
  function ensureProvinceState(st) {
    if (!st.provinces) st.provinces = [];
    st.provinces.forEach(function (p) {
      if (p.governorId === undefined) p.governorId = null;
      if (typeof p.development !== 'number' || !isFinite(p.development)) p.development = 0;
      if (typeof p.adminLevel !== 'number' || !isFinite(p.adminLevel)) p.adminLevel = 1;
      if (typeof p.corruption !== 'number' || !isFinite(p.corruption)) p.corruption = 0;
      if (typeof p.unrest !== 'number' || !isFinite(p.unrest)) p.unrest = 0;
      if (typeof p.taxRate !== 'number' || !isFinite(p.taxRate)) p.taxRate = 1;
      if (p.grainRatio === undefined) p.grainRatio = null;
      if (!p.projects || typeof p.projects !== 'object') p.projects = {};
    });
    return st;
  }
  function getProvince(st, id) {
    if (!st || !st.provinces || !id) return null;
    for (var i = 0; i < st.provinces.length; i++) if (st.provinces[i].id === id) return st.provinces[i];
    return null;
  }
  function provinceOfCity(st, city) {
    return (city && city.provinceId) ? getProvince(st, city.provinceId) : null;
  }
  function provinceGovernor(st, prov) {
    if (!prov || !prov.governorId) return null;
    var g = getChar(st, prov.governorId);
    if (!g || !g.alive || g.prisonerOf || g.civId !== prov.owner || g.governsProv !== prov.id) return null;
    return g;
  }
  // 省修正：发展度 +（最高 +50%）、腐败 −（最高 −35%）、叛乱 −（最高 −40%）、税率；总督治国/智谋/魅力加成
  function provinceEffective(st, prov) {
    if (!prov) return null;
    var gov = provinceGovernor(st, prov);
    var gs = gov ? charWorkStats(st, gov) : null;
    var devMult = 1 + Math.min(0.50, (prov.development || 0) * 0.005);
    var corpMult = 1 - Math.min(0.35, (prov.corruption || 0) * 0.0035);
    var unrestMult = 1 - Math.min(0.40, (prov.unrest || 0) * 0.004);
    var taxMult = prov.taxRate || 1;
    return { gov: gov, gs: gs, devMult: devMult, corpMult: corpMult, unrestMult: unrestMult, taxMult: taxMult };
  }
  // 0.7.24 地方兵源与粮秣：省的发展/行政/总督/腐败/民怨 → 征募折扣与驻军口粮分担（默认自动生效，不增加操作）
  function provinceMilitaryInfo(st, prov) {
    if (!prov) return { goldOff: 0, mpOff: 0, grainRate: 0, granaryCities: 0 };
    var dev = Math.max(0, Math.min(100, prov.development || 0));
    var admin = Math.max(1, Math.min(5, prov.adminLevel || 1));
    var corr = Math.max(0, Math.min(100, prov.corruption || 0));
    var unr = Math.max(0, Math.min(100, prov.unrest || 0));
    var gov = provinceGovernor(st, prov);
    var gs = gov ? charWorkStats(st, gov) : null;
    var health = (1 - corr / 200) * (1 - unr / 200);
    var mpOff = Math.max(0, (admin - 1) * 0.025 + dev * 0.0015 + (gs ? gs.stewardship * 0.004 : 0)) * health;
    var goldOff = Math.max(0, (admin - 1) * 0.012 + dev * 0.0008 + (gs ? gs.stewardship * 0.003 : 0)) * health;
    mpOff = Math.min(0.25, mpOff); goldOff = Math.min(0.15, goldOff);
    var granaryCities = 0;
    (prov.cityIds || []).forEach(function (cid) { var c = getCity(st, cid); if (c && c.owner === prov.owner && (c.buildings || []).indexOf('granary') >= 0) granaryCities++; });
    var grainRate = Math.max(0, (granaryCities > 0 ? 0.12 + Math.min(0.08, (granaryCities - 1) * 0.02) : 0) + dev * 0.0015 + (admin - 1) * 0.02 + (gs ? gs.stewardship * 0.004 : 0)) * health;
    if (prov.projects && prov.projects.silo) grainRate += 0.08;
    grainRate = Math.min(0.45, grainRate);
    return { goldOff: goldOff, mpOff: mpOff, grainRate: grainRate, granaryCities: granaryCities };
  }
  function recruitCostInfo(st, civ, city, tpl) {
    var t = tpl && tpl.comp ? LC.deriveTemplate(tpl.comp) : tpl;
    if (!t) return null;
    var prov = (city && city.provinceId) ? getProvince(st, city.provinceId) : null;
    var mi = provinceMilitaryInfo(st, prov);
    var gold = Math.round(t.gold * (1 - mi.goldOff) * 10) / 10;
    var mp = Math.round(t.manpower * (1 - mi.mpOff));
    return { gold: gold, manpower: mp, baseGold: t.gold, baseManpower: t.manpower, prod: t.prod, goldOff: mi.goldOff, mpOff: mi.mpOff, grainRate: mi.grainRate, provName: prov ? prov.name : '' };
  }
  // 驻在本国省内、归属本国的军队：本地粮秣可分担多少比例的口粮
  function armyLocalGrainRate(st, army) {
    if (!army || army.settler || army.engineer || !army.divisions || !army.divisions.length) return 0;
    var t = st.tiles[army.tile];
    if (!t || t.owner !== army.owner) return 0;
    var pid = provinceIdOfTile(st, army.tile);
    var prov = pid ? getProvince(st, pid) : null;
    if (!prov || prov.owner !== army.owner) return 0;
    return provinceMilitaryInfo(st, prov).grainRate;
  }
  function attachProvince(st, city) {
    if (!st.provinces) st.provinces = [];
    var civ = getCiv(st, city.owner); if (!civ) return;
    if (city.kind !== 'town') {
      st.provinceSeq = (st.provinceSeq || 0) + 1;
      var pid = 'prov' + st.provinceSeq;
      var prov = newProvinceObject(st, pid, city.name + '省', city.id, [city.id], civ.id);
      city.provinceId = pid; st.provinces.push(prov); return;
    }
    var best = null, bd = 999;
    st.provinces.forEach(function (p) { if (p.owner !== civ.id) return; var bc = getCity(st, p.capitalCityId); if (!bc) return; var d = M.tileDist(st, city.tile, bc.tile); if (d < bd) { bd = d; best = p; } });
    if (best) { city.provinceId = best.id; best.cityIds.push(city.id); }
  }
  function provinceIdOfTile(st, tileIdx) {
    var t = st.tiles[tileIdx]; if (!t || !t.cityId) return null;
    var c = getCity(st, t.cityId); return c && c.provinceId ? c.provinceId : null;
  }
  // 重建全部省份：城（非镇）各自成省，镇并入同国最近的省；按省城保留原有经营数据（发展/腐败/总督等）
  function rebuildProvinces(st) {
    var old = st.provinces || [];
    st.provinces = []; st.provinceSeq = st.provinceSeq || 0;
    st.cities.forEach(function (c) { c.provinceId = null; });
    st.cities.forEach(function (c) { if (c.kind !== 'town') attachProvince(st, c); });
    st.cities.forEach(function (c) { if (c.kind === 'town') attachProvince(st, c); });
    var byCap = {};
    old.forEach(function (p) { if (p && p.capitalCityId) byCap[p.capitalCityId] = p; });
    st.provinces.forEach(function (p) {
      var o = byCap[p.capitalCityId]; if (!o) return;
      ['development', 'adminLevel', 'corruption', 'unrest', 'taxRate', 'grainRatio'].forEach(function (k) { if (o[k] !== undefined) p[k] = o[k]; });
      if (o.governorId) { var g = getChar(st, o.governorId); if (g && g.alive && g.civId === p.owner && g.governsProv === o.id) { p.governorId = g.id; g.governsProv = p.id; } }
      (o.cityIds || []).forEach(function (cid) {});
    });
    return ensureProvinceState(st).provinces;
  }
  // 省面板用的汇总
  function provinceDetail(st, prov) {
    var civ = prov ? getCiv(st, prov.owner) : null;
    var cities = (prov.cityIds || []).map(function (cid) { return getCity(st, cid); }).filter(function (c) { return c && c.owner === prov.owner; });
    var pop = 0; cities.forEach(function (c) { pop += c.pop; });
    var pe = provinceEffective(st, prov);
    return { id: prov.id, name: prov.name, owner: prov.owner, capitalCityId: prov.capitalCityId, cities: cities, pop: pop, development: Math.round(prov.development || 0), adminLevel: prov.adminLevel || 1, corruption: Math.round(prov.corruption || 0), unrest: Math.round(prov.unrest || 0), taxRate: prov.taxRate || 1, grainRatio: prov.grainRatio, governor: pe.gov, devMult: pe.devMult, corpMult: pe.corpMult, unrestMult: pe.unrestMult, taxMult: pe.taxMult };
  }
  // 岁末：发展度↑、行政等级、腐败↑、叛乱↑；叛乱爆表 → 民变（叛军出现在省城郊）
  function processProvinces(st) {
    ensureProvinceState(st);
    st.provinces.forEach(function (p) {
      var civ = getCiv(st, p.owner); if (!civ || !civ.alive) return;
      var cities = (p.cityIds || []).map(function (cid) { return getCity(st, cid); }).filter(function (c) { return c && c.owner === p.owner; });
      if (!cities.length) return;
      var pop = 0; cities.forEach(function (c) { pop += c.pop; });
      var gov = provinceGovernor(st, p);
      var gs = gov ? charWorkStats(st, gov) : null;
      p.development = R.clamp((p.development || 0) + 0.6 + pop * 0.025 + (gs ? gs.stewardship * 0.03 : 0) + (p.adminLevel || 1) * 0.1, 0, 100);
      p.adminLevel = Math.max(1, Math.min(5, 1 + Math.floor(p.development / 20)));
      var corrGrow = 0.5 + cities.length * 0.15 + (p.taxRate > 1 ? 0.5 : 0) - (gs ? gs.intrigue * 0.05 : 0) - (p.adminLevel - 1) * 0.25
        + Math.max(0, ((civ.cities || []).length - 4)) * 0.12 // 0.7.25 B8 帝国治理成本：城多则吏治更难
        - ((p.projects && p.projects.silo) ? 0.2 : 0); // 0.7.31 省仓抑制本省腐败增速
      if (civ.techs.indexOf('bureaucracy') >= 0) corrGrow -= 0.3;
      p.corruption = R.clamp((p.corruption || 0) + corrGrow, 0, 100);
      var unrestGrow = (p.taxRate - 1) * 8 + (civ.stability < 40 ? 1.2 : 0) + (p.corruption > 50 ? 0.8 : 0) - (gs ? gs.martial * 0.06 : 0) - (civ.stability > 65 ? 0.6 : 0) - (p.adminLevel - 1) * 0.2;
      p.unrest = R.clamp((p.unrest || 0) + unrestGrow, 0, 100);
      if (p.unrest >= 100) {
        var cap = getCity(st, p.capitalCityId) || cities[0];
        var spot = -1;
        if (cap) {
          M.neighborsOfTile(st, cap.tile).forEach(function (nb) {
            if (spot >= 0) return;
            var nt = st.tiles[nb];
            if (nt && C.TERRAIN[nt.terrain] && C.TERRAIN[nt.terrain].pass && !cityCenterAt(st, nb) && !armiesAt(st, nb).length) spot = nb;
          });
        }
        if (spot >= 0) {
          var tplId = null;
          for (var tid in st.templates) { var tp = st.templates[tid]; if (tp && tp.ownerId === -1 && tp.name === '叛军') { tplId = tid; break; } }
          if (!tplId) tplId = makeTemplate(st, -1, '叛军', { infantry: 2, archer: 1 });
          var ra = newArmy(st, -1, spot, {});
          ra.divisions.push({ tpl: tplId, strength: 85 });
          ra.divisions.push({ tpl: tplId, strength: 75 });
          ra.mp = maxArmyMP(st, ra); ra.rebel = true;
          addLog(st, 'war', '【民变】' + p.name + '民变四起，叛军啸聚于' + (cap ? cap.name : '') + '近郊！', p.owner);
          notify(st, p.owner, p.name + '民变！叛军已出现在' + (cap ? cap.name : '') + '附近。');
          p.unrest = 45;
        } else p.unrest = 80;
      }
    });
  }
  // ---------- 省的操作接口 ----------
  function setProvinceGovernor(st, civId, provId, charId) {
    var civ = getCiv(st, civId), prov = getProvince(st, provId);
    if (!civ || !civ.alive || !prov || prov.owner !== civ.id) return { ok: false, msg: '无此省' };
    if (!charId) {
      var old = prov.governorId ? getChar(st, prov.governorId) : null;
      if (old && old.governsProv === prov.id) old.governsProv = null;
      prov.governorId = null;
      return { ok: true, msg: '已解除总督' };
    }
    var res = assignChar(st, civ, charId, { type: 'province', id: prov.id });
    if (res && res.ok) return { ok: true, msg: '已任命' + getChar(st, charId).name + '为' + prov.name + '总督' };
    return res || { ok: false, msg: '任命失败' };
  }
  function setProvinceTax(st, civId, provId, rate) {
    var civ = getCiv(st, civId), prov = getProvince(st, provId);
    if (!civ || !civ.alive || !prov || prov.owner !== civ.id) return { ok: false, msg: '无此省' };
    rate = Number(rate);
    if (!isFinite(rate) || rate < 0.8 || rate > 1.2) return { ok: false, msg: '税率只能在 80%~120% 之间' };
    prov.taxRate = Math.round(rate * 10) / 10;
    return { ok: true, msg: prov.name + '税率设为 ' + Math.round(prov.taxRate * 100) + '%' };
  }
  function setProvinceGrain(st, civId, provId, ratio) {
    var civ = getCiv(st, civId), prov = getProvince(st, provId);
    if (!civ || !civ.alive || !prov || prov.owner !== civ.id) return { ok: false, msg: '无此省' };
    if (ratio === '' || ratio === null || ratio === undefined) { prov.grainRatio = null; return { ok: true, msg: prov.name + '军粮比例改回随全国' }; }
    ratio = Number(ratio);
    if (!isFinite(ratio)) return { ok: false, msg: '比例无效' };
    ratio = Math.max(0, Math.min(C.GRAIN_RATIO_MAX || 0.8, Math.round(ratio * 10) / 10));
    prov.grainRatio = ratio;
    return { ok: true, msg: prov.name + '军粮比例设为 ' + Math.round(ratio * 100) + '%' };
  }
  function cleanProvinceCorruption(st, civId, provId) {
    var civ = getCiv(st, civId), prov = getProvince(st, provId);
    if (!civ || !civ.alive || !prov || prov.owner !== civ.id) return { ok: false, msg: '无此省' };
    if (civ.gold < 25) return { ok: false, msg: '国库不足（肃贪需 25 金）' };
    civ.gold -= 25;
    prov.corruption = Math.max(0, (prov.corruption || 0) - 25);
    addLog(st, 'econ', civ.name + '遣使巡查' + prov.name + '，肃清风纪。', civ.id);
    return { ok: true, msg: prov.name + '肃贪完成：腐败 -25（花 25 金）' };
  }
  function queueProvinceDivision(st, civId, provId, tplId) {
    var civ = getCiv(st, civId), prov = getProvince(st, provId);
    if (!civ || !civ.alive || !prov || prov.owner !== civ.id) return { ok: false, msg: '无此省' };
    var tpl = getTemplate(st, tplId); if (!tpl) return { ok: false, msg: '无此编制' };
    var cands = (prov.cityIds || []).map(function (cid) { return getCity(st, cid); })
      .filter(function (c) { return c && c.owner === civ.id && c.kind !== 'town'; })
      .sort(function (a, b) { return a.queue.length - b.queue.length; });
    var lastMsg = '本省无可用之城';
    for (var i = 0; i < cands.length; i++) {
      var res = queueDivision(st, civ, cands[i].id, tplId);
      if (res && res.ok) return { ok: true, msg: '已在' + cands[i].name + '征募 ' + tpl.name };
      if (res && res.msg) lastMsg = res.msg;
    }
    return { ok: false, msg: lastMsg };
  }
  function mergeProvinces(st, civId, fromId, toId) {
    var civ = getCiv(st, civId), from = getProvince(st, fromId), to = getProvince(st, toId);
    if (!civ || !civ.alive || !from || !to || from.id === to.id || from.owner !== civ.id || to.owner !== civ.id) return { ok: false, msg: '并省对象无效' };
    (from.cityIds || []).forEach(function (cid) {
      var c = getCity(st, cid); if (!c) return;
      c.provinceId = to.id; if (to.cityIds.indexOf(cid) < 0) to.cityIds.push(cid);
    });
    if (from.governorId) { var g = getChar(st, from.governorId); if (g && g.governsProv === from.id) g.governsProv = null; }
    st.provinces = st.provinces.filter(function (p) { return p.id !== from.id; });
    return { ok: true, msg: '「' + from.name + '」并入「' + to.name + '」' };
  }
  function splitProvince(st, civId, provId, cityId) {
    var civ = getCiv(st, civId), prov = getProvince(st, provId), city = getCity(st, cityId);
    if (!civ || !civ.alive || !prov || prov.owner !== civ.id) return { ok: false, msg: '无此省' };
    if (!city || city.owner !== civ.id || (prov.cityIds || []).indexOf(city.id) < 0) return { ok: false, msg: '该城不在省内' };
    if (city.id === prov.capitalCityId) return { ok: false, msg: '省城不可拆出（改拆其他城，或先把省城迁走）' };
    prov.cityIds = prov.cityIds.filter(function (x) { return x !== city.id; });
    st.provinceSeq = (st.provinceSeq || 0) + 1;
    var pid = 'prov' + st.provinceSeq;
    var np = newProvinceObject(st, pid, city.name + '省', city.id, [city.id], civ.id);
    city.provinceId = pid; st.provinces.push(np);
    return { ok: true, msg: '已从「' + prov.name + '」拆出「' + np.name + '」' };
  }
  function provinceListOfCiv(st, civId) {
    return (st.provinces || []).filter(function (p) { return p.owner === civId; });
  }
  // 0.7.31 Phase 5 省级工程：每省各建一次，粮/治两线取舍（省水利、省仓）
  var PROVINCE_PROJECTS = {
    water: { id: 'water', name: '省水利', cost: 70, desc: '全省粮产 +6%、人口增长 +4%' },
    silo:  { id: 'silo',  name: '省仓',   cost: 60, desc: '本省驻军口粮再分担 +8%，全省腐败增长 −0.2/年' }
  };
  function buildProvinceProject(st, civId, provId, pid) {
    var civ = getCiv(st, civId), prov = getProvince(st, provId), def = PROVINCE_PROJECTS[pid];
    if (!civ || !civ.alive || !prov || prov.owner !== civ.id) return { ok: false, msg: '无此省' };
    if (!def) return { ok: false, msg: '无此省工程' };
    prov.projects = prov.projects || {};
    if (prov.projects[pid]) return { ok: false, msg: '本省已建成' + def.name };
    if (civ.gold < def.cost) return { ok: false, msg: '国库不足（' + def.name + '需 ' + def.cost + ' 金）' };
    civ.gold -= def.cost; prov.projects[pid] = true;
    addLog(st, 'build', civ.name + '在' + prov.name + '建成「' + def.name + '」：' + def.desc + '。', civ.id);
    notify(st, civ.id, prov.name + '建成「' + def.name + '」。');
    return { ok: true, msg: prov.name + '建成「' + def.name + '」（' + def.cost + ' 金）：' + def.desc };
  }
  function cityHasCoast(st, city) { return city.tiles.some(function (ti) { var tn = st.tiles[ti].terrain; return tn === 'coast' || tn === 'ocean'; }); }
  // 0.7.27 镇做深：镇专精分两级；升格为城时可选保留「专精底色」（弱化版）
  function townSpecLevel(city) { return (city && city.spec) ? Math.max(1, Math.min(2, city.specLevel || 1)) : 0; }
  function townSpecEffect(city) {
    if (!city || !city.spec || city.kind !== 'town') return { food: 0, growth: 0, def: 0, manpower: 0, conv: 0, level: 0 };
    var lvl = townSpecLevel(city);
    if (city.spec === 'agri') return { food: 3 * lvl, growth: 0.30 + 0.15 * (lvl - 1), def: 0, manpower: 0, conv: 0, level: lvl };
    if (city.spec === 'mining') return { food: 0, growth: 0, def: 0, manpower: 0, conv: lvl === 2 ? 0.75 : 0.4, level: lvl };
    if (city.spec === 'trade') return { food: 0, growth: lvl === 2 ? -0.20 : -0.15, def: lvl === 2 ? -0.20 : -0.15, manpower: 0, conv: lvl === 2 ? 0.9 : 0.6, level: lvl };
    if (city.spec === 'fort') return { food: 0, growth: 0, def: lvl === 2 ? 0.55 : 0.35, manpower: lvl === 2 ? 4 : 2, conv: 0, level: lvl };
    return { food: 0, growth: 0, def: 0, manpower: 0, conv: 0, level: lvl };
  }
  function cityRetainedSpecEffect(city) {
    if (!city || city.kind !== 'city' || !city.spec) return null;
    if (city.spec === 'agri') return { foodPct: 0.08, growthPct: 0.06 };
    if (city.spec === 'mining') return { prodPct: 0.08 };
    if (city.spec === 'trade') return { goldPct: 0.08, cityDefPct: -0.05 };
    if (city.spec === 'fort') return { cityDefPct: 0.12, manpowerPct: 0.15 };
    return null;
  }
  function townSpecDesc(city) {
    var e = townSpecEffect(city), nm = city.spec ? (C.TOWN_SPEC_BY_ID[city.spec] || {}).name : '';
    if (!nm) return '';
    if (city.spec === 'agri') return nm + ' Lv.' + e.level + '：粮食 +' + e.food + '、人口增长 +' + Math.round(e.growth * 100) + '%';
    if (city.spec === 'mining') return nm + ' Lv.' + e.level + '：生产折金倍率 ' + Math.round((1 + e.conv) * 100) + '%';
    if (city.spec === 'trade') return nm + ' Lv.' + e.level + '：生产折金倍率 ' + Math.round((1 + e.conv) * 100) + '%；人口增长 ' + Math.round(e.growth * 100) + '%、城防 ' + Math.round(e.def * 100) + '%';
    if (city.spec === 'fort') return nm + ' Lv.' + e.level + '：城防 +' + Math.round(e.def * 100) + '%，每年额外 +' + e.manpower + ' 人力';
    return '';
  }
  function townConv(city) { var e = townSpecEffect(city); return 1 + (e ? e.conv : 0); }
  function taskYield(st, civ) {
    var out = { prodPerCity: 0, gold: 0, sci: 0, culture: 0, manpower: 0, stability: 0, prestige: 0, relationDrift: 0 };
    if (!civ) return out;
    for (var id in st.chars) {
      var ch = st.chars[id];
      if (!ch.alive || ch.civId !== civ.id || !ch.task || ch.prisonerOf) continue;
      var s = charStats(st, ch);
      if (ch.task === 'works') out.prodPerCity += 0.6 + s.stewardship * 0.15;
      else if (ch.task === 'trade') out.gold += 1 + s.stewardship * 0.2;
      else if (ch.task === 'study') { out.sci += 1 + s.intrigue * 0.25; out.culture += 0.5; }
      else if (ch.task === 'pacify') { out.manpower += 1 + s.charisma * 0.2; out.stability += 0.15; }
      else if (ch.task === 'envoys') { out.relationDrift += 0.1 + s.charisma * 0.02; out.prestige += 0.3; }
    }
    return out;
  }
  // 进入某格的移动力消耗；大河无渡口/桥不可通行；浅海需水师（或流寇）；有驰道/桥的格更省行军力
  function stepMoveCost(st, fromIdx, toIdx, civId, fleet) {
    var t = st.tiles[toIdx]; if (!t) return Infinity;
    var ter = C.TERRAIN[t.terrain];
    if (fleet) {
      if (!tileAllowed(st, civId, t, true)) return Infinity;
      return t.terrain === 'ocean' ? 2 : 1;
    }
    var riverStep = false;
    if (!ter.pass) {
      if (t.terrain !== 'river') return Infinity;
      var riverOk = t.feature === 'ford' || (t.bridge !== undefined && t.bridge === civId);
      if (!riverOk) {
        // 0.5.0 / 0.6.3：研究「航海术」后陆军可涉渡大河（整格河格），多耗行动力
        var navc = (civId !== undefined && civId !== null && civId >= 0) ? getCiv(st, civId) : null;
        if (navc && navc.techs && navc.techs.indexOf('navigation') >= 0) riverOk = true;
        else return Infinity;
      }
      riverStep = true;
    }
    var c = t.terrain === 'river' ? 2 : Math.max(1, ter.move || 1);
    if (riverStep && t.feature !== 'ford' && !(t.bridge !== undefined && t.bridge === civId)) c += 1;
    var rv = riverBetween(st, fromIdx, toIdx);
    if (rv) {
      var cross = isFord(st, fromIdx) || isFord(st, toIdx) || hasBridge(st, fromIdx, toIdx);
      if (rv === 2 && !cross) {
        // 0.5.0：研究「航海术」后陆军可涉渡大河（多耗 2 行军力；渡河进攻的减益照旧）
        var lc = (civId !== undefined && civId !== null && civId >= 0) ? getCiv(st, civId) : null;
        if (!(lc && lc.techs && lc.techs.indexOf('navigation') >= 0)) return Infinity;
        c += 2;
      } else if (!cross) c += 1;
    }
    if (t.road) c = Math.max(1, c - 1);
    // 0.6.1 ZoC：进入与敌方野战军团相邻的格，多耗 2 行军力（难以穿越敌军控制区）
    if (civId !== undefined && civId !== null && civId >= 0) {
      var zc = getCiv(st, civId);
      if (zc && zc.wars && zc.wars.length) {
        var zn = M.neighborsOfTile(st, toIdx), inZoc = false;
        for (var zi = 0; zi < zn.length && !inZoc; zi++) {
          for (var zj = 0; zj < st.armies.length; zj++) {
            var za = st.armies[zj];
            if (za.owner >= 0 && za.owner !== civId && zc.wars.indexOf(za.owner) >= 0 && za.tile === zn[zi] && za.divisions.length > 0) { inZoc = true; break; }
          }
        }
        // 0.7.26 B9：ZoC 加价封顶——单步消耗最高 3，MP3 主力总能走上一步
        if (inZoc) c = Math.min(3, c + 2);
      }
    }
    return c;
  }
  // 0.7.23 地形契合：将才最高两项作战属性的地形倾向 × 编制适性占比 + 作战特质，攻防同加，封顶 +12%
  var TERRAIN_FIT_STATS = {
    martial: ['hills', 'pass', 'plateau', 'forest'],
    intrigue: ['forest', 'hills', 'marsh', 'woodland'],
    prowess: ['plains', 'grassland', 'desert', 'desert_plains']
  };
  var TERRAIN_FIT_UNITS = {
    infantry: ['forest', 'hills', 'marsh', 'woodland'],
    archer: ['forest', 'hills', 'plateau', 'woodland'],
    cavalry: ['plains', 'grassland', 'desert', 'desert_plains'],
    heavy: ['pass', 'hills', 'plateau']
  };
  function terrainFitShareOfComp(comp, terrain) {
    var total = 0, fit = 0;
    ALL_UNIT_ORDER.forEach(function (u) {
      var n = comp && comp[u] ? comp[u] : 0;
      total += n;
      if (TERRAIN_FIT_UNITS[u] && TERRAIN_FIT_UNITS[u].indexOf(terrain) >= 0) fit += n;
    });
    return total > 0 ? fit / total : 0;
  }
  function terrainFitInfo(st, army, tileIdx) {
    var out = { pct: 0, share: 0, terrain: '', leaderName: '', mainKey: null, mainVal: 0, mainMatch: false, secondKey: null, secondVal: 0, secondMatch: false, tie: false, trait: false };
    if (!army) return out;
    var ti = (tileIdx === undefined || tileIdx === null) ? army.tile : tileIdx;
    var tile = st.tiles[ti]; if (!tile) return out;
    var terrain = tile.terrain; out.terrain = terrain;
    out.share = terrainFitShareOfComp(compOf(st, army), terrain);
    var ch = army.leaderId ? getChar(st, army.leaderId) : null;
    if (!ch || !ch.alive) return out;
    out.leaderName = ch.name;
    var cs = charStats(st, ch);
    var rows = [
      { key: 'martial', val: cs.martial },
      { key: 'intrigue', val: cs.intrigue },
      { key: 'prowess', val: cs.prowess }
    ];
    rows.sort(function (a, b) { return b.val - a.val; });
    var top = rows.slice(0, 2);
    out.mainKey = top[0].key; out.mainVal = top[0].val; out.mainMatch = TERRAIN_FIT_STATS[top[0].key].indexOf(terrain) >= 0;
    out.secondKey = top[1].key; out.secondVal = top[1].val; out.secondMatch = TERRAIN_FIT_STATS[top[1].key].indexOf(terrain) >= 0;
    out.tie = top[0].val === top[1].val;
    var head = 0;
    if (out.mainMatch) head += top[0].val * 0.01;
    if (out.secondMatch) head += top[1].val * (out.tie ? 0.01 : 0.005);
    out.trait = (ch.traits || []).some(function (tid) {
      var tm = C.TRAITS[tid] && C.TRAITS[tid].mods;
      return !!(tm && (tm.armyAtkPct > 0 || tm.armyDefPct > 0));
    });
    out.pct = (head > 0 && out.share > 0) ? Math.max(0, Math.min(0.12, head * out.share + (out.trait ? 0.02 : 0))) : 0;
    return out;
  }
  function terrainFitTemplate(comp) {
    var out = [];
    if (!comp) return out;
    Object.keys(C.TERRAIN).forEach(function (terr) {
      var share = terrainFitShareOfComp(comp, terr);
      if (share > 0) out.push({ terrain: terr, name: C.TERRAIN[terr].name, share: share });
    });
    out.sort(function (a, b) { return b.share - a.share; });
    return out;
  }
  function powerDetail(st, army, mode, tileIdx, enemyComp, opts) {
    army = estimateArmyVariant(army, opts);
    if (!army || !army.divisions.length) return { total: 0, base: 0, mult: 0, leaderPart: 0, cavMult: 1, riverMult: 1, counterAvg: 1, cavShare: 0, modPct: 0, flankMult: 1 };
    var atk = mode === 'atk';
    var ti = (tileIdx === undefined || tileIdx === null) ? army.tile : tileIdx;
    var tile = st.tiles[ti], ter = C.TERRAIN[tile.terrain];
    var civ = getCiv(st, army.owner);
    var mods = civ ? getMods(st, civ) : modsZero();
    ensureWarState(army);
    var supW = armySupplyInfo(st, army);
    var supplyMult = supW.level === 1 ? 1 : (supW.level === 0.5 ? 0.93 : 0.85);
    var orgMult = 0.75 + 0.25 * Math.max(0, Math.min(100, army.org)) / 100;
    var moraleMult = 0.80 + 0.20 * Math.max(0, Math.min(100, army.morale)) / 100;
    var base = 0, baseRaw = 0, totW = 0, cavW = 0, counterW = 0;
    army.divisions.forEach(function (d) {
      var tpl = getTemplate(st, d.tpl); if (!tpl) return;
      var f = Math.max(0, d.strength) / 100;
      ALL_UNIT_ORDER.forEach(function (u) {
        var n = tpl.comp[u] || 0; if (!n) return;
        var cf = counterFactor(u, enemyComp);
        var def = C.UNIT_TYPES[u];
        baseRaw += (atk ? def.atk : def.def) * n * f;
        base += (atk ? def.atk : def.def) * n * f * cf;
        totW += n * f; counterW += n * f * cf;
        if (u === 'cavalry') cavW += n * f;
      });
    });
    var modPart = atk ? mods.armyAtkPct : mods.armyDefPct;
    var leaderPart = 0, leaderMartialPart = 0, leaderProwessPart = 0, leaderTraitPart = 0, leaderName = '';
    var ch = army.leaderId ? getChar(st, army.leaderId) : null;
    if (ch && ch.alive) {
      var s = charStats(st, ch);
      leaderName = ch.name;
      leaderMartialPart = s.martial * (atk ? 0.015 : 0.012);
      leaderProwessPart = s.prowess * (atk ? 0.006 : 0.004);
      if (!civ || ch.id !== civ.rulerId) {
        ch.traits.forEach(function (tid) {
          var tm = C.TRAITS[tid].mods;
          if (tm) leaderTraitPart += (atk ? (tm.armyAtkPct || 0) : (tm.armyDefPct || 0));
        });
      }
      leaderPart = leaderMartialPart + leaderProwessPart + leaderTraitPart;
    }
    var cavShare = totW > 0 ? cavW / totW : 0;
    var cavMult = 1;
    if (atk && cavShare > 0) {
      if (tile.terrain === 'plains' || tile.terrain === 'grassland' || tile.terrain === 'desert' || tile.terrain === 'desert_plains') cavMult += cavShare * 0.25;
      else if (tile.terrain === 'forest' || tile.terrain === 'hills') cavMult -= cavShare * 0.30;
      else if (tile.terrain === 'pass') cavMult -= cavShare * 0.35;
      else if (tile.terrain === 'tundra') cavMult -= cavShare * 0.10;
    }
    var riverMult = 1;
    if (atk && ti !== army.tile) {
      var rv = riverBetween(st, army.tile, ti);
      if (rv && !isFord(st, army.tile) && !isFord(st, ti) && !hasBridge(st, army.tile, ti)) riverMult = 0.75;
    }
    // 多军团夹击：目标格周围每有一支其他己方战兵军团，+8%（最多 +24%）
    var flankMult = 1;
    if (army.owner >= 0 && tile) {
      var around = M.neighborsOfTile(st, ti), fl = 0;
      for (var fi = 0; fi < st.armies.length; fi++) {
        var fa = st.armies[fi];
        if (fa.id !== army.id && fa.owner === army.owner && !fa.settler && !fa.fleet && around.indexOf(fa.tile) >= 0) fl++;
      }
      flankMult = 1 + Math.min(0.24, fl * 0.08);
    }
    var frontMult = 1, fortMult = 1, navyMult = 1, weatherMult = 1, weatherId = weatherAtTile(st, ti), weatherName = '';
    var mult = Math.max(0.2, 1 + modPart + leaderPart) * cavMult * riverMult * flankMult;
    mult *= supplyMult * orgMult * moraleMult;
    var frontBonus = 0;
    if (!atk && civ && tileOnFrontline(st, civ.id, ti)) { mult *= 1.10; frontBonus = 0.10; frontMult = 1.10; }
    if (!atk && tile.improvement === 'fort') { mult *= 1.15; fortMult = 1.15; }
    // 水师：在浅海作战（攻守）时每船 +5%，最多 +25%
    if (tile.terrain === 'coast' && civ && (civ.navy || 0) > 0) { navyMult = 1 + Math.min(0.25, civ.navy * 0.05); mult *= navyMult; }
    var armyLv = army.level || 1; var levelPct = Math.min(0.20, (armyLv - 1) * 0.05);
    mult *= 1 + levelPct;
    var wtP = C.WEATHER_BY_ID[weatherId];
    if (wtP) {
      weatherName = wtP.name;
      if (atk) {
        if (wtP.atkPct) weatherMult *= 1 + wtP.atkPct;
        if (wtP.cavPct) weatherMult *= 1 + wtP.cavPct * cavShare;
      } else if (wtP.defPct) {
        weatherMult *= 1 + wtP.defPct;
      }
      mult *= weatherMult;
    }
    var tf = terrainFitInfo(st, army, ti);
    mult *= (1 + tf.pct);
    // 0.7.26 B3 军团学说（科技解锁，常设）：攻/防按学说加成
    var doc = docOf(st, army, civ);
    var docPct = doc ? (atk ? (doc.atk || 0) : (doc.def || 0)) : 0;
    mult *= 1 + docPct;
    return {
      total: base * mult, base: base, baseRaw: baseRaw, mult: mult, modPart: modPart, leaderPart: leaderPart,
      leaderName: leaderName, leaderMartialPart: leaderMartialPart, leaderProwessPart: leaderProwessPart, leaderTraitPart: leaderTraitPart,
      cavMult: cavMult, riverMult: riverMult, counterAvg: totW > 0 ? counterW / totW : 1, cavShare: cavShare, modPct: modPart, flankMult: flankMult, levelPct: levelPct,
      supply: supW.level, supplyLabel: supW.label, supplyMult: supplyMult, orgMult: orgMult, moraleMult: moraleMult,
      org: army.org, morale: army.morale, frontBonus: frontBonus, frontMult: frontMult, fortMult: fortMult, navyMult: navyMult,
      weatherMult: weatherMult, weatherId: weatherId, weatherName: weatherName,
      terrainFitPct: tf.pct, terrainFit: tf, docPct: docPct
    };
  }
  function armyPower(st, army, mode, tileIdx, enemyComp) {
    if (!army || !army.divisions.length) return 0;
    return powerDetail(st, army, mode, tileIdx, enemyComp).total;
  }
  function armyName(st, army) {
    var ch = army.leaderId ? getChar(st, army.leaderId) : null;
    if (army.fleet) return ch ? ch.name + '水师' : (army.owner === -1 ? '海寇' : civName(st, army.owner) + '水师');
    return ch ? ch.name + '部' : (army.engineer ? '工程队' : (army.settler ? '拓荒队' : civName(st, army.owner) + '军'));
  }
  function armiesAt(st, tileIdx) {
    var out = [];
    for (var i = 0; i < st.armies.length; i++) if (st.armies[i].tile === tileIdx) out.push(st.armies[i]);
    return out;
  }
  function civMilitaryPower(st, civ) {
    if (!civ) return 0;
    var p = 0;
    st.armies.forEach(function (a) { if (a.owner === civ.id) p += armyPower(st, a, 'atk') + armyPower(st, a, 'def'); });
    return p;
  }
  function cityDefense(st, civ, city, enemyComp) {
    var mods = getMods(st, civ);
    var localPct = 0;
    city.buildings.forEach(function (bid) { var b = C.BUILDING_BY_ID[bid]; if (b && b.effects.cityDefPct) localPct += b.effects.cityDefPct; });
    var govD = city.governorId ? getChar(st, city.governorId) : null;
    if (govD && govD.alive && govD.civId === civ.id && govD.governs === city.id && !govD.prisonerOf) localPct += charWorkStats(st, govD).martial * 0.012;
    if (city.kind === 'town' && city.spec) localPct += townSpecEffect(city).def;
    var rse = cityRetainedSpecEffect(city);
    if (rse && rse.cityDefPct) localPct += rse.cityDefPct;
    var roleDef = cityRoleInfo(st, city);
    if (roleDef && roleDef.mods && roleDef.mods.cityDefPct) localPct += roleDef.mods.cityDefPct;
    var ter = C.TERRAIN[st.tiles[city.tile].terrain];
    localPct += (ter.def || 0) / 100 * 0.5;
    var navyDef = cityHasCoast(st, city) ? Math.min(0.15, (civ.navy || 0) * 0.03) : 0;
    var intrinsic = (10 + city.pop * 2.5) * (1 + mods.cityDefPct + localPct + navyDef + (mods.armyDefPct || 0) * 0.5);
    var totalArmy = 0, list = [];
    var defComp = {};
    st.armies.forEach(function (a) {
      if (a.tile === city.tile && a.owner === city.owner && !a.settler) {
        var p = armyPower(st, a, 'def', city.tile, enemyComp) * (1 + localPct * 0.5);
        totalArmy += p; list.push(a);
        addComp(defComp, compOf(st, a));
      }
    });
    // 0.7.24 防守方略：守军主力的常设方略与阵型进入城防
    var leadDef = null;
    list.forEach(function (a) { if (!leadDef || a.divisions.length > leadDef.divisions.length) leadDef = a; });
    var gStance = leadDef ? defStanceOf(st, leadDef) : null;
    var gFormation = leadDef ? defFormationOf(st, leadDef) : null;
    var stanceMult = gStance ? gStance.defMul * (gFormation ? gFormation.def[1] : 1) : 1;
    return { intrinsic: intrinsic, armyDef: totalArmy, total: intrinsic + totalArmy, defArmies: list, localPct: localPct, mods: mods, defComp: defComp,
      stanceMult: stanceMult, stanceOwnLoss: gStance ? gStance.ownLoss : 1, stanceFoeLoss: gStance ? gStance.foeLoss : 1,
      stanceName: gStance ? gStance.name : '', formationName: gFormation ? gFormation.name : '' };
  }
