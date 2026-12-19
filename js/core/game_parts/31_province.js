  // ---------- 0.6.3 省：数据结构与默认分组（省的玩法留到 0.7 内政篇，本版只做数据＋省界显示） ----------
  function attachProvince(st, city) {
    if (!st.provinces) st.provinces = [];
    var civ = getCiv(st, city.owner); if (!civ) return;
    if (city.kind !== 'town') {
      st.provinceSeq = (st.provinceSeq || 0) + 1;
      var pid = 'prov' + st.provinceSeq;
      var prov = { id: pid, name: city.name + '省', capitalCityId: city.id, cityIds: [city.id], owner: civ.id };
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
  // 重建全部省份：城（非镇）各自成省，镇并入同国最近的省；城易主 / 镇升格 / 读旧档后调用。
  function rebuildProvinces(st) {
    st.provinces = []; st.provinceSeq = 0;
    st.cities.forEach(function (c) { c.provinceId = null; });
    st.cities.forEach(function (c) { if (c.kind !== 'town') attachProvince(st, c); });
    st.cities.forEach(function (c) { if (c.kind === 'town') attachProvince(st, c); });
    return st.provinces;
  }
  function cityHasCoast(st, city) { return city.tiles.some(function (ti) { var tn = st.tiles[ti].terrain; return tn === 'coast' || tn === 'ocean'; }); }
  function townConv(city) { var spec = city.spec ? C.TOWN_SPEC_BY_ID[city.spec] : null; return 1 + (spec ? spec.conv : 0); }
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
        if (inZoc) c += 2;
      }
    }
    return c;
  }
  function powerDetail(st, army, mode, tileIdx, enemyComp) {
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
    var base = 0, totW = 0, cavW = 0, counterW = 0;
    army.divisions.forEach(function (d) {
      var tpl = getTemplate(st, d.tpl); if (!tpl) return;
      var f = Math.max(0, d.strength) / 100;
      ALL_UNIT_ORDER.forEach(function (u) {
        var n = tpl.comp[u] || 0; if (!n) return;
        var cf = counterFactor(u, enemyComp);
        var def = C.UNIT_TYPES[u];
        base += (atk ? def.atk : def.def) * n * f * cf;
        totW += n * f; counterW += n * f * cf;
        if (u === 'cavalry') cavW += n * f;
      });
    });
    var modPart = atk ? mods.armyAtkPct : mods.armyDefPct;
    var leaderPart = 0;
    var ch = army.leaderId ? getChar(st, army.leaderId) : null;
    if (ch && ch.alive) {
      var s = charStats(st, ch);
      leaderPart = s.martial * (atk ? 0.015 : 0.012) + s.prowess * (atk ? 0.006 : 0.004);
      if (!civ || ch.id !== civ.rulerId) {
        ch.traits.forEach(function (tid) {
          var tm = C.TRAITS[tid].mods; if (tm) leaderPart += (atk ? (tm.armyAtkPct || 0) : (tm.armyDefPct || 0));
        });
      }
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
    var mult = Math.max(0.2, 1 + modPart + leaderPart) * cavMult * riverMult * flankMult;
    mult *= supplyMult * orgMult * moraleMult;
    var frontBonus = 0;
    if (!atk && civ && tileOnFrontline(st, civ.id, ti)) { mult *= 1.10; frontBonus = 0.10; }
    if (!atk && tile.improvement === 'fort') mult *= 1.15;
    // 水师：在浅海作战（攻守）时每船 +5%，最多 +25%
    if (tile.terrain === 'coast' && civ && (civ.navy || 0) > 0) mult *= 1 + Math.min(0.25, civ.navy * 0.05);
    var armyLv = army.level || 1; var levelPct = Math.min(0.20, (armyLv - 1) * 0.05);
    mult *= 1 + levelPct;
    var wtP = C.WEATHER_BY_ID[weatherAtTile(st, ti)];
    if (wtP) {
      if (atk && wtP.atkPct) mult *= 1 + wtP.atkPct;
      if (!atk && wtP.defPct) mult *= 1 + wtP.defPct;
      if (atk && wtP.cavPct) mult *= 1 + wtP.cavPct * cavShare;
    }
    return {
      total: base * mult, base: base, mult: mult, modPart: modPart, leaderPart: leaderPart,
      cavMult: cavMult, riverMult: riverMult, counterAvg: totW > 0 ? counterW / totW : 1, cavShare: cavShare, modPct: modPart, flankMult: flankMult, levelPct: levelPct,
      supply: supW.level, supplyLabel: supW.label, supplyMult: supplyMult, orgMult: orgMult, moraleMult: moraleMult,
      org: army.org, morale: army.morale, frontBonus: frontBonus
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
    if (govD && govD.alive && govD.civId === civ.id && govD.governs === city.id && !govD.prisonerOf) localPct += charStats(st, govD).martial * 0.012;
    if (city.kind === 'town') {
      if (city.spec === 'fort') localPct += 0.35;
      else if (city.spec === 'trade') localPct -= 0.15;
    }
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
    return { intrinsic: intrinsic, armyDef: totalArmy, total: intrinsic + totalArmy, defArmies: list, localPct: localPct, mods: mods, defComp: defComp };
  }
