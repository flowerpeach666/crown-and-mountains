  // ---------- 战斗 ----------
  // 带随机状态的真实扣损
  function applyLossesR(st, army, prop, jitterLow, jitterHigh) {
    var lost = 0;
    if (!army) return 0;
    var pool = 0;
    for (var i = 0; i < army.divisions.length; i++) {
      var f = R.randRange(st, jitterLow || 0.8, jitterHigh || 1.2);
      pool += 100 * prop * f;
    }
    // 把总伤亡集中扣到整队上：累计满 100 点少 1 队，余量留在最后一支残队；
    // 不再把伤害平均摊到所有队，避免战报长期显示「折损 0 队」。
    for (var j = army.divisions.length - 1; j >= 0 && pool > 0; j--) {
      var d = army.divisions[j];
      var take = Math.min(d.strength, pool);
      d.strength -= take; pool -= take;
      if (d.strength <= 0) { army.divisions.splice(j, 1); lost++; }
    }
    return lost;
  }
  function retreatArmy(st, army) {
    // 败退到最近的本方城市；没有则就地瓦解
    var civ = getCiv(st, army.owner);
    if (!civ) { removeArmy(st, army); return; }
    var best = null, bestD = 999;
    civ.cities.forEach(function (cid) {
      var c = getCity(st, cid); if (!c) return;
      var d = M.tileDist(st, army.tile, c.tile);
      if (d < bestD) { bestD = d; best = c; }
    });
    if (!best) {
      // 流寇或已无城：就地溃散
      removeArmy(st, army); return;
    }
    if (army.fleet) {
      var fbest = null;
      M.neighborsOfTile(st, best.tile).forEach(function (nb) { if (fbest === null && st.tiles[nb].terrain === 'coast') fbest = nb; });
      if (fbest !== null) { relocateArmy(st, army, fbest); return; }
      relocateArmy(st, army, army.tile); return;
    }
    relocateArmy(st, army, best.tile);
  }
  // 把军队迁到同方另一支军队所在格时自动合并，避免同格重复驻军
  function relocateArmy(st, army, destTile) {
    if (!army.settler) {
      var host = null;
      st.armies.forEach(function (a) { if (a !== army && a.owner === army.owner && a.tile === destTile && !a.settler) host = a; });
      if (host) {
        host.divisions = host.divisions.concat(army.divisions);
        if (!host.leaderId && army.leaderId) {
          host.leaderId = army.leaderId;
          var lc = getChar(st, army.leaderId); if (lc) lc.armyId = host.id;
          army.leaderId = null;
        } else if (army.leaderId) {
          var lc2 = getChar(st, army.leaderId); if (lc2) lc2.armyId = null;
          army.leaderId = null;
        }
        removeArmy(st, army);
        return;
      }
    }
    army.tile = destTile; army.mp = 0;
  }
  // 野战：三阶段（前哨/主力/追击）逐段结算；兵种克制、地形、骑军、渡河、主将、战术均进入战力拆解
  // ---------- 0.5.0：野战分阶段（可交互）与会战阵型 ----------
  function stageTactic(st, attArmy, tacticId) {
    var tactic = C.TACTIC_BY_ID[tacticId] || C.TACTIC_BY_ID.assault;
    if (tactic.needCav && cavShareOf(st, attArmy) < tactic.needCav) tactic = C.TACTIC_BY_ID.steady;
    if (!tacticUnlocked(st, attArmy.owner, tactic.id)) tactic = C.TACTIC_BY_ID.steady;
    return tactic;
  }
  function formationOf(id) { return (C.FORMATION_BY_ID && C.FORMATION_BY_ID[id]) || null; }
  function fieldBattlePowers(st, b, tactic) {
    var ad = powerDetail(st, b.attArmy, 'atk', b.targetTile, compOf(st, b.defArmy));
    var dd = powerDetail(st, b.defArmy, 'def', b.targetTile, compOf(st, b.attArmy));
    var A = ad.total * tactic.atkMul; if (b.attCivId === -1) A *= 0.9;
    var D = dd.total * (tactic.ignoreTerrain ? 1 : (1 + (b.ter.def || 0) / 100));
    return { A: A, D: D, ad: ad, dd: dd };
  }
  function fieldBattleInit(st, attCivId, attArmy, defArmy, opts) {
    opts = opts || {};
    var targetTile = defArmy.tile;
    var b = {
      attCivId: attCivId, defCivId: defArmy.owner, attArmyId: attArmy.id, defArmyId: defArmy.id,
      attArmy: attArmy, defArmy: defArmy, targetTile: targetTile, ter: C.TERRAIN[st.tiles[targetTile].terrain],
      formation: formationOf(opts.formation), si: 0, report: [], attLossDiv: 0, defLossDiv: 0, prevWinner: null,
      defTactic: (opts && opts.defTactic) || defStanceOf(st, defArmy),
      defFormation: (opts && opts.defFormation !== undefined) ? formationOf(opts.defFormation) : defFormationOf(st, defArmy),
      ended: false, retreated: false, lastTactic: null,
      attName: civName(st, attCivId), defName: civName(st, defArmy.owner)
    };
    b.start = fieldBattlePowers(st, b, stageTactic(st, attArmy, opts.tactic || 'assault'));
    return b;
  }
  function fieldBattleDoStage(st, b, tacticId) {
    if (b.ended) return { done: true, stage: null };
    if (!b.attArmy.divisions.length || !b.defArmy.divisions.length) { b.ended = true; return { done: true, stage: null }; }
    var si = b.si, sd = FIELD_STAGES[si];
    var tactic = stageTactic(st, b.attArmy, tacticId || 'assault');
    b.lastTactic = tactic;
    var fm = b.formation;
    var dt = b.defTactic || null, dfm = b.defFormation || null;
    var cur = fieldBattlePowers(st, b, tactic);
    var Aeff = cur.A * (fm ? fm.atk[si] : 1) * sd.intensity * R.randRange(st, 0.9, 1.1);
    var Deff = cur.D * (dt ? dt.defMul : 1) * (dfm ? dfm.def[si] : 1) * (fm ? fm.def[si] : 1) * sd.intensity * R.randRange(st, 0.9, 1.1);
    if (si === 2 && b.prevWinner === 'att') { Aeff *= 1.18; Deff *= 0.86; }
    else if (si === 2 && b.prevWinner === 'def') { Deff *= 1.18; Aeff *= 0.86; }
    var attStage = Aeff >= Deff;
    var ratio = attStage ? Aeff / Math.max(Deff, 1) : Deff / Math.max(Aeff, 1);
    var loserProp = R.clamp(0.10 + 0.075 * Math.min(ratio, 3), 0.08, 0.30) * sd.lossMul;
    var winnerProp = R.clamp(0.03 + 0.018 / ratio, 0.01, 0.08) * sd.lossMul;
    var ownMul = tactic.ownLoss * (fm ? fm.ownLoss[si] : 1);
    var foeMul = tactic.foeLoss * (fm ? fm.foeLoss[si] : 1);
    var lAtt = 0, lDef = 0;
    // 0.7.24 防守方略：守方常设方略影响防御、自损与予敌杀伤
    if (attStage) {
      lDef = applyLossesR(st, b.defArmy, loserProp * foeMul * (dt ? dt.ownLoss : 1));
      lAtt = applyLossesR(st, b.attArmy, winnerProp * ownMul * (dt ? dt.foeLoss : 1));
    } else {
      lAtt = applyLossesR(st, b.attArmy, loserProp * ownMul * (dt ? dt.foeLoss : 1));
      lDef = applyLossesR(st, b.defArmy, winnerProp * foeMul * (dt ? dt.ownLoss : 1));
    }
    b.attLossDiv += lAtt; b.defLossDiv += lDef;
    var rep = { name: sd.name, att: Math.round(Aeff), def: Math.round(Deff), winner: attStage ? 'att' : 'def', attLoss: lAtt, defLoss: lDef };
    b.report.push(rep);
    b.prevWinner = attStage ? 'att' : 'def';
    b.si = si + 1;
    if (b.si >= FIELD_STAGES.length || !b.attArmy.divisions.length || !b.defArmy.divisions.length) b.ended = true;
    return { done: b.ended, stage: rep };
  }
  function fieldBattleConclude(st, b) {
    var attCivId = b.attCivId, defCivId = b.defCivId, attArmy = b.attArmy, defArmy = b.defArmy;
    var attName = b.attName, defName = b.defName, targetTile = b.targetTile, ter = b.ter;
    if (b.retreated) {
      attArmy.mp = 0;
      ensureWarState(attArmy); attArmy.morale = Math.max(0, attArmy.morale - 8); attArmy.org = Math.max(0, attArmy.org - 10);
      var rmsg = '【野战】' + attName + '在会战中主动撤退，双方脱离接触。';
      addLog(st, 'war', rmsg, attCivId);
      notify(st, attCivId, rmsg); notify(st, defCivId, rmsg);
      var rc = getCiv(st, attCivId); if (rc) rc.prestige = Math.max(0, rc.prestige - 1);
      return { ok: true, winner: 'none', retreated: true, msg: rmsg, report: b.report, tactic: (b.lastTactic || C.TACTIC_BY_ID.steady).id, terrainName: ter.name, terrainDef: ter.def };
    }
    var tactic = b.lastTactic || stageTactic(st, attArmy, 'assault');
    var attAlive = attArmy.divisions.length > 0, defAlive = defArmy.divisions.length > 0;
    var fin0 = fieldBattlePowers(st, b, tactic);
    var fm = b.formation;
    var dt = b.defTactic || null, dfm = b.defFormation || null;
    var finA = fin0.A * (fm ? fm.atk[2] : 1), finD = fin0.D * (fm ? fm.def[2] : 1) * (dt ? dt.defMul : 1) * (dfm ? dfm.def[2] : 1);
    var attWins;
    if (!defAlive) attWins = attAlive;
    else if (!attAlive) attWins = false;
    else attWins = finA >= finD * 0.985;
    if (attWins) {
      var defCiv = getCiv(st, defCivId);
      if (defCiv) {
        if (R.chance(st, 0.5)) captureLeader(st, defArmy, attCivId);
        retreatArmy(st, defArmy);
      } else removeArmy(st, defArmy);
      if (attArmy.divisions.length > 0) attArmy.tile = targetTile;
      attArmy.mp = 0;
      st.armies.slice().forEach(function (a) {
        if (a.tile === targetTile && a !== attArmy && a.owner !== attCivId && (a.owner === -1 || isWar(st, attCivId, a.owner))) {
          if (a.settler) removeArmy(st, a);
        }
      });
    } else {
      if (attCivId !== -1 && R.chance(st, 0.4)) captureLeader(st, attArmy, defCivId);
      attArmy.mp = 0;
      if (!attArmy.divisions.length) removeArmy(st, attArmy);
    }
    armyBattleShock(st, attArmy, attWins);
    armyBattleShock(st, defArmy, !attWins);
    var report = b.report, attLossDiv = b.attLossDiv, defLossDiv = b.defLossDiv;
    var winnerCiv = getCiv(st, attWins ? attCivId : defCivId), loserCiv = getCiv(st, attWins ? defCivId : attCivId);
    if (winnerCiv) { winnerCiv.prestige += 3; winnerCiv.battleWins = (winnerCiv.battleWins || 0) + 1; }
    if (loserCiv) loserCiv.prestige = Math.max(0, loserCiv.prestige - 2);
    var wname = attWins ? attName : defName, lname = attWins ? defName : attName;
    var wCivId = attWins ? attCivId : defCivId, lCivId = attWins ? defCivId : attCivId;
    var stageTxt = report.map(function (r) {
      return r.name + (r.winner === 'att' ? '攻方小胜' : '守方小胜') + '（攻' + r.att + '/守' + r.def + '）';
    }).join('，');
    var lossTxt = lname + '折损' + (attWins ? defLossDiv : attLossDiv) + '队，' + wname + '折损' + (attWins ? attLossDiv : defLossDiv) + '队';
    var msg = '【野战】' + wname + '胜' + lname + '于' + ter.name + '（' + tactic.name + '）' + (stageTxt ? '：' + stageTxt + '。' : '。') + lossTxt + '。';
    addLog(st, 'war', msg, wCivId);
    notify(st, wCivId, msg); notify(st, lCivId, msg);
    if (getArmy(st, attArmy.id)) gainArmyXp(st, attArmy, attWins ? 30 : 15);
    if (getArmy(st, defArmy.id)) gainArmyXp(st, defArmy, attWins ? 15 : 30);
    return {
      ok: true, winner: attWins ? 'att' : 'def', attLossDiv: attLossDiv, defLossDiv: defLossDiv, msg: msg,
      report: report, tactic: tactic.id, terrainName: ter.name, terrainDef: ter.def,
      breakdown: { att: detailForUI(b.start.ad, b.start.A), def: detailForUI(b.start.dd, b.start.D), terrainDef: ter.def, terrainName: ter.name, tactic: tactic.name }
    };
  }
  function fieldBattle(st, attCivId, attArmy, defArmy, tacticId) {
    if (defArmy.settler) {
      removeArmy(st, defArmy);
      attArmy.tile = defArmy.tile; attArmy.mp = 0;
      var sm = '【劫掠】' + civName(st, attCivId) + '击溃' + civName(st, defArmy.owner) + '的拓荒队。';
      addLog(st, 'war', sm, attCivId); notify(st, defArmy.owner, civName(st, attCivId) + '击溃了我国的拓荒队！');
      return { ok: true, winner: 'att', destroyed: true, msg: sm, report: [], tactic: (C.TACTIC_BY_ID[tacticId] || C.TACTIC_BY_ID.assault).id };
    }
    var b = fieldBattleInit(st, attCivId, attArmy, defArmy, { tactic: tacticId });
    for (var si = 0; si < FIELD_STAGES.length && !b.ended; si++) fieldBattleDoStage(st, b, tacticId);
    return fieldBattleConclude(st, b);
  }
  function fieldBattleRetreat(st, b) {
    if (!b) return null;
    if (b.ended) return fieldBattleConclude(st, b);
    b.retreated = true; b.ended = true;
    return fieldBattleConclude(st, b);
  }
  // 0.5.0 交互式野战：验证（同 moveArmy 野战分支）→ 玩家选战术/阵型 → 打第一阶段
  function beginPlayerFieldBattle(st, civId, armyId, targetIdx, tacticId, formationId) {
    var army = getArmy(st, armyId);
    if (!army || army.owner !== civId) return { ok: false, msg: '军队不存在' };
    if (army.mp <= 0) return { ok: false, msg: '本年行军力已用尽' };
    if (targetIdx === army.tile) return { ok: false, msg: '' };
    if (army.settler) return { ok: false, msg: '拓荒队不能作战' };
    var tt = st.tiles[targetIdx];
    if (!tt || !tileAllowed(st, civId, tt, army.fleet)) return { ok: false, msg: army.fleet ? '水师只能在海岸与海洋航行（深海需「远洋术」）' : '山高水远，此路不通' };
    if (cityCenterAt(st, targetIdx)) return { ok: false, msg: '那里是城邑，请直接攻城' };
    var targetArmy = null;
    for (var i = 0; i < st.armies.length; i++) {
      var a = st.armies[i]; if (a.tile !== targetIdx || a.owner === civId) continue;
      if (a.owner === -1 || isWar(st, civId, a.owner)) { if (!targetArmy && !a.settler) targetArmy = a; }
      else return { ok: false, msg: '那里驻扎着' + civName(st, a.owner) + '的军队，须先宣战' };
    }
    if (!targetArmy) return { ok: false, msg: '那里没有可进攻的野战军团' };
    if (tt.owner !== null && tt.owner !== civId && !isWar(st, civId, tt.owner) && civId !== -1) return { ok: false, msg: '未获' + civName(st, tt.owner) + '通行许可，须先宣战' };
    var path = findPath(st, civId, army.tile, targetIdx, { settler: army.settler, fleet: !!army.fleet });
    if (!path) return { ok: false, msg: '道路不通（大河需走渡口，或前路被阻）' };
    if (path.cost > army.mp) return { ok: false, msg: '行军力不足（需 ' + path.cost + '，余 ' + army.mp + '）' };
    army.mp = 0;
    var b = fieldBattleInit(st, civId, army, targetArmy, { tactic: tacticId, formation: formationId });
    var r = fieldBattleDoStage(st, b, tacticId);
    return { ok: true, battle: b, stage: r.stage, done: b.ended };
  }
  function playerFieldBattleNext(st, b, tacticId) {
    if (!b || b.ended) return { ok: false, msg: '战斗已结束' };
    var r = fieldBattleDoStage(st, b, tacticId);
    return { ok: true, stage: r.stage, done: b.ended };
  }

  function nearestOwnCityTile(st, civ, fromTile, excludeCityId) {
    var best = null, bestD = 999;
    civ.cities.forEach(function (cid) {
      if (cid === excludeCityId) return;
      var c = getCity(st, cid); if (!c) return;
      var d = M.tileDist(st, fromTile, c.tile);
      if (d < bestD) { bestD = d; best = c.tile; }
    });
    return best;
  }
  function destroyCiv(st, civ, conqueror) {
    if (LC.Chronicle && LC.Chronicle.onCivDestroyed) LC.Chronicle.onCivDestroyed(st, civ, conqueror);
    civ.alive = false;
    civ.wars = []; civ.capitalCityId = null;
    st.armies.slice().forEach(function (a) { if (a.owner === civ.id) removeArmy(st, a); });
    st.civs.forEach(function (o) { o.wars = o.wars.filter(function (x) { return x !== civ.id; }); });
    // 清理其朝臣 / 俘虏
    for (var id in st.chars) {
      var ch = st.chars[id];
      if (!ch.alive || ch.civId !== civ.id) continue;
      unassignChar(st, ch);
      if (ch.id === civ.rulerId) ch.alive = false;
      else { ch.retired = true; ch.consort = false; }
    }
    st.civs.forEach(function (o) {
      o.prisoners = o.prisoners.filter(function (cid) {
        var c = st.chars[cid];
        if (c && c.civId === civ.id) { c.prisonerOf = null; c.retired = true; return false; }
        return true;
      });
      o.rel && (o.rel[civ.id] = o.rel[civ.id] || -100);
    });
    civ.prisoners.forEach(function (pid) { var p = st.chars[pid]; if (p) p.prisonerOf = null; });
    civ.prisoners = [];
    addLog(st, 'diplo', '【灭亡】' + civ.name + '为' + (conqueror ? conqueror.name : '他人') + '所灭，宗庙倾覆。', conqueror ? conqueror.id : civ.id);
    notify(st, civ.id, '国都陷落，' + civ.name + '亡国。');
    if (conqueror) notify(st, conqueror.id, '灭' + civ.name + '之国！');
  }
  function captureCity(st, attCiv, attArmy, city, defCiv) {
    var lostWonders = (defCiv.id === st.playerCiv && city.wonders) ? city.wonders.slice() : [];
    if (city.governorId) {
      var oldGov = getChar(st, city.governorId);
      if (oldGov && oldGov.governs === city.id) oldGov.governs = null;
      city.governorId = null;
    }
    city.owner = attCiv.id;
    if (lostWonders.length) lostWonders.forEach(function (wid) { noteWonderLost(st, defCiv, wid, attCiv.id, city.id, 'capture'); });
    city.pop = Math.max(1, Math.round(city.pop * 0.75));
    city.queue = []; city.prodStock = 0; city.foodStock = 0;
    city.hp = Math.floor(city.maxHp * 0.4);
    // 占领地产
    st.tiles.forEach(function (t) { if (t.cityId === city.id) t.owner = attCiv.id; });
    // 部分建筑毁于兵火
    city.buildings = city.buildings.filter(function (b) { return b === 'walls' ? R.chance(st, 0.6) : R.chance(st, 0.75); });
    // 守军败退
    var defArmies = st.armies.filter(function (a) { return a.tile === city.tile && a.owner === defCiv.id; });
    defArmies.forEach(function (a) {
      if (a.settler) { removeArmy(st, a); return; }
      if (a.leaderId && R.chance(st, 0.5)) captureLeader(st, a, attCiv.id);
      var dest = nearestOwnCityTile(st, defCiv, city.tile, city.id);
      if (dest === null) { removeArmy(st, a); return; }
      relocateArmy(st, a, dest);
    });
    // 换主
    defCiv.cities = defCiv.cities.filter(function (x) { return x !== city.id; });
    attCiv.cities.push(city.id);
    city.capital = false;
    attArmy.tile = city.tile; attArmy.mp = 0;
    attCiv.prestige += 12; attCiv.stability = R.clamp(attCiv.stability + 2, 0, 100);
    defCiv.stability = R.clamp(defCiv.stability - 10, 0, 100); defCiv.prestige = Math.max(0, defCiv.prestige - 8);
    var msg = '【陷城】' + attCiv.name + '攻陷' + defCiv.name + '的' + city.name + '！';
    if (attArmy.leaderId === attCiv.rulerId) { attCiv.prestige += 3; msg += attCiv.name + '国君亲征破城，威震列国。'; }
    addLog(st, 'war', msg, attCiv.id);
    notify(st, attCiv.id, msg); notify(st, defCiv.id, msg);
    if (defCiv.capitalCityId === city.id) {
      addLog(st, 'war', '【都城陷落】' + defCiv.name + '都城' + city.name + '陷落，宗庙震动，社稷无主。', attCiv.id);
      notify(st, defCiv.id, '都城' + city.name + '陷落！');
      notify(st, attCiv.id, '攻陷' + defCiv.name + '都城' + city.name + '！');
      // 0.7.24 战争目标「夺都」：攻陷敌都城即达成，威望 +10、稳定 +5（每场战争一次）
      var wg = attCiv.warGoals && attCiv.warGoals[defCiv.id];
      if (wg && wg.goal === 'capital' && !wg.achieved) {
        wg.achieved = true; wg.achievedYear = st.year;
        attCiv.prestige += 10; attCiv.stability = R.clamp(attCiv.stability + 5, 0, 100);
        var wgm = '【战争目标】' + attCiv.name + '攻陷' + defCiv.name + '都城，达成「夺都」之约：威望 +10、稳定 +5。';
        addLog(st, 'war', wgm, attCiv.id); notify(st, attCiv.id, wgm);
      }
      if (defCiv.cities.length) defCiv.capitalCityId = defCiv.cities[0];
      var nc = getCity(st, defCiv.capitalCityId); if (nc) nc.capital = true;
    }
    if (!defCiv.cities.length) destroyCiv(st, defCiv, attCiv);
    if (st.provinces) {
      rebuildProvinces(st);
      // 0.7.26 B9 占领区治理成本：新占领的省民怨上涨（0.7.31b 回调：原始首都 +20，其余 +12）
      var cpv = city.provinceId ? getProvince(st, city.provinceId) : null;
      if (cpv) {
        var isOrigCap = (st.originalCapitals || []).some(function (o) { return o.cityId === city.id; });
        cpv.unrest = R.clamp((cpv.unrest || 0) + (isOrigCap ? 20 : 12), 0, 100);
      }
    }
    return msg;
  }
  function banditLoot(st, attArmy, city, defCiv) {
    var loot = Math.floor(defCiv.gold * 0.2);
    defCiv.gold -= loot;
    city.hp = Math.floor(city.maxHp * 0.3);
    city.pop = Math.max(1, city.pop - 1);
    city.foodStock = 0;
    removeArmy(st, attArmy);
    var msg = '【寇警】流寇攻破' + defCiv.name + '的' + city.name + '外郭，劫走 ' + loot + ' 金后散去。';
    addLog(st, 'war', msg, defCiv.id);
    notify(st, defCiv.id, msg);
    return msg;
  }
  function assaultCity(st, attCivId, attArmy, city, tacticId, formationId) {
    var defCiv = getCiv(st, city.owner);
    if (!defCiv) return { ok: false, msg: '无效目标' };
    var attCiv = getCiv(st, attCivId);
    var attMods = attCiv ? getMods(st, attCiv) : modsZero();
    var tactic = C.TACTIC_BY_ID[tacticId] || C.TACTIC_BY_ID.assault;
    if (tactic.needCav && cavShareOf(st, attArmy) < tactic.needCav) tactic = C.TACTIC_BY_ID.steady;
    if (!tacticUnlocked(st, attCivId, tactic.id)) tactic = C.TACTIC_BY_ID.steady;
    var attComp = compOf(st, attArmy);
    var cd = cityDefense(st, defCiv, city, attComp);
    var attD = powerDetail(st, attArmy, 'atk', city.tile, cd.defComp);
    var fmCity = formationOf(formationId);
    var docC = docOf(st, attArmy, attCiv);
    var docSiege = docC ? (docC.siege || 0) : 0;
    var A = attD.total * (1 + (attMods.siegePct || 0) + docSiege) * tactic.atkMul * (fmCity ? fmCity.atk[1] : 1) * R.randRange(st, 0.9, 1.1);
    if (attCivId === -1) A *= 0.9;
    if (cityHasCoast(st, city)) A *= 1 + Math.min(0.2, ((attCiv && attCiv.navy) || 0) * 0.04);
    var D = cd.total * (cd.stanceMult || 1) * R.randRange(st, 0.9, 1.1);
    attArmy.mp = 0;
    var attName = civName(st, attCivId), defName = defCiv.name;
    var msg;
    var terName = C.TERRAIN[st.tiles[city.tile].terrain].name;
    var detail = { tactic: tactic.name, attack: Math.round(A), defense: Math.round(D), intrinsic: Math.round(cd.intrinsic), armyDef: Math.round(cd.armyDef), terrain: terName, attackBreakdown: detailForUI(attD, attD.total * (1 + (attMods.siegePct || 0) + docSiege) * tactic.atkMul),
      defStance: cd.stanceName || '', defFormation: cd.formationName || '', stanceMult: cd.stanceMult || 1 };
    if (A <= D) {
      // 0.7.31b 平衡：攻城折损按大军规模摊薄（sqrt），小股部队仍吃亏；大军不再每攻一次掉 7–10%
      var attScale = Math.min(1, 4 / Math.sqrt(Math.max(1, attArmy.divisions.length)));
      var loss = R.clamp(0.10 + 0.07 * (D / Math.max(A, 1)), 0.08, 0.38) * tactic.ownLoss * attScale;
      var ld = applyLossesR(st, attArmy, loss * (cd.stanceFoeLoss || 1));
      cd.defArmies.forEach(function (a) { applyLossesR(st, a, 0.03 * tactic.foeLoss * (cd.stanceOwnLoss || 1)); if (!a.divisions.length) removeArmy(st, a); });
      if (attCivId !== -1 && R.chance(st, 0.15)) captureLeader(st, attArmy, city.owner);
      if (!attArmy.divisions.length) removeArmy(st, attArmy);
      armyBattleShock(st, attArmy, false);
      defCiv.prestige += 2;
      if (attCiv) attCiv.prestige = Math.max(0, attCiv.prestige - 1);
      msg = '【攻城】' + attName + '（' + tactic.name + '）强攻' + defName + '的' + city.name + '受挫：攻方 ' + Math.round(A) + ' 对守方 ' + Math.round(D) + '（城防 ' + Math.round(cd.intrinsic) + ' + 驻军 ' + Math.round(cd.armyDef) + '），折损 ' + ld + ' 队。';
      addLog(st, 'war', msg, attCivId === -1 ? city.owner : attCivId);
      notify(st, attCivId, msg); notify(st, city.owner, msg);
      if (getArmy(st, attArmy.id)) gainArmyXp(st, attArmy, 12);
      return { ok: true, captured: false, msg: msg, tactic: tactic.id, detail: detail };
    }
    var ratio = A / Math.max(D, 1);
    var attScale2 = Math.min(1, 4 / Math.sqrt(Math.max(1, attArmy.divisions.length)));
    var attLoss = applyLossesR(st, attArmy, R.clamp(0.07 + 0.05 / ratio, 0.03, 0.20) * tactic.ownLoss * (cd.stanceFoeLoss || 1) * attScale2);
    var defLoss = 0;
    cd.defArmies.forEach(function (a) {
      defLoss += applyLossesR(st, a, R.clamp(0.15 + 0.09 * Math.min(ratio, 2.5), 0.15, 0.48) * tactic.foeLoss * (cd.stanceOwnLoss || 1));
      if (!a.divisions.length) removeArmy(st, a);
    });
    armyBattleShock(st, attArmy, true);
    cd.defArmies.forEach(function (a) { armyBattleShock(st, a, false); });
    var dmg = Math.round((18 + 14 * Math.min(ratio, 2.5)) * (tactic.dmgMul || 1));
    city.hp = Math.max(0, city.hp - dmg);
    if (city.hp <= 0) {
      if (attCivId === -1) return { ok: true, captured: false, msg: banditLoot(st, attArmy, city, defCiv), tactic: tactic.id, detail: detail };
      if (attArmy.divisions.length <= 0) {
        city.hp = 1;
        return { ok: true, captured: false, msg: '【攻城】' + city.name + '城门将破，但攻方已无兵可用。', tactic: tactic.id, detail: detail };
      }
      gainArmyXp(st, attArmy, 35);
      var cmsg = captureCity(st, attCiv, attArmy, city, defCiv);
      return { ok: true, captured: true, msg: cmsg + '（攻方 ' + Math.round(A) + ' 对守方 ' + Math.round(D) + '，城防 -' + dmg + '，攻方折损 ' + attLoss + ' 队）', tactic: tactic.id, detail: detail };
    }
    msg = '【攻城】' + attName + '（' + tactic.name + '）强攻' + defName + '的' + city.name + '：攻方 ' + Math.round(A) + ' 对守方 ' + Math.round(D) + '（城防 ' + Math.round(cd.intrinsic) + ' + 驻军 ' + Math.round(cd.armyDef) + '），城防 -' + dmg + '，守军折损 ' + defLoss + ' 队，攻方折损 ' + attLoss + ' 队。';
    addLog(st, 'war', msg, attCivId === -1 ? city.owner : attCivId);
    notify(st, attCivId, msg); notify(st, city.owner, msg);
    if (getArmy(st, attArmy.id)) gainArmyXp(st, attArmy, 25);
    return { ok: true, captured: false, msg: msg, tactic: tactic.id, detail: detail };
  }
