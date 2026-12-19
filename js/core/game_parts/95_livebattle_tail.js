  // ---------- 0.6.2 实时战场（手动指挥）----------
  // 为一场野战生成实时战场设置：双方军团编制、地块地形（河/丘/林）、站位。
  function liveBattleSetup(st, attCivId, attArmyId, targetIdx) {
    var att = getArmy(st, attArmyId);
    if (!att) return null;
    var defArmy = null;
    (st.armies || []).forEach(function (a) {
      if (a.tile !== targetIdx || a.owner === attCivId || a.settler || a.engineer) return;
      if (!defArmy || (defArmy.owner === -1 && a.owner !== -1)) defArmy = a;
    });
    if (!defArmy) return null;
    var tile = st.tiles[targetIdx], nbs = M.neighborsOfTile(st, targetIdx);
    var near = [targetIdx].concat(nbs);
    var river = riverBetween(st, att.tile, targetIdx) > 0 || tile.terrain === 'river' || tile.feature === 'ford' ||
      near.some(function (i) { var tt = st.tiles[i].terrain; return tt === 'river' || tt === 'coast' || tt === 'ocean'; });
    var hills = near.some(function (i) { var tt = st.tiles[i].terrain; return tt === 'hills' || tt === 'plateau' || tt === 'mountain' || tt === 'pass'; });
    var forest = near.some(function (i) { var tt = st.tiles[i].terrain; return tt === 'forest' || tt === 'woodland'; });
    function typeOf(comp) {
      var best = 'infantry', bn = -1;
      ['heavy', 'cavalry', 'archer', 'infantry'].forEach(function (u) { if ((comp[u] || 0) > bn) { bn = comp[u] || 0; best = u; } });
      return best;
    }
    function roster(army, side) {
      var out = [];
      for (var i = 0; i < army.divisions.length && i < 8; i++) {
        var d = army.divisions[i], tpl = getTemplate(st, d.tpl);
        var ty = typeOf(tpl ? tpl.comp : { infantry: 1 });
        var col = i % 3, row = Math.floor(i / 3);
        var x = side === 'player' ? (-15.5 - col * 2.6) : (7.5 + col * 2.4);
        var z = side === 'player' ? ((row - 1) * 7.5) : ((row - 1) * 6.5);
        out.push({ type: ty, name: (side === 'player' ? '我军' : '敌军') + '·' + (C.UNIT_TYPES[ty] ? C.UNIT_TYPES[ty].name : ty) + (i + 1), x: x, z: z });
      }
      return out;
    }
    return {
      title: '会战 · ' + (C.TERRAIN[tile.terrain] ? C.TERRAIN[tile.terrain].name : '') + '（' + tile.q + ',' + tile.r + '）',
      objective: '击溃 ' + civName(st, defArmy.owner) + ' 的军团',
      terrain: { river: river, hills: hills, forest: forest },
      player: roster(att, 'player'), enemy: roster(defArmy, 'enemy'),
      attArmyId: att.id, defArmyId: defArmy.id, targetIdx: targetIdx
    };
  }
  // 把实时战场结果写回大战局：兵员按小队剩余强度折算，胜负走与自动野战一致的处置。
  function applyLiveBattleResult(st, attCivId, attArmyId, defArmyId, targetIdx, res) {
    var att = getArmy(st, attArmyId), def = getArmy(st, defArmyId);
    if (!att || !res) return { ok: false, msg: '战场数据丢失' };
    var attWins = res.winner === 'player';
    function applySide(army, units) {
      var lost = 0;
      if (!army || !units) return 0;
      for (var i = 0; i < units.length && i < army.divisions.length; i++) {
        var u = units[i], d = army.divisions[i];
        var frac = (u.removed || u.routing) ? 0 : Math.max(0, Math.min(1, Number(u.strength) || 0));
        d.strength = Math.round(d.strength * frac);
        if (d.strength <= 0) lost++;
      }
      for (var j = army.divisions.length - 1; j >= 0; j--) if (army.divisions[j].strength <= 0) army.divisions.splice(j, 1);
      return lost;
    }
    var attLost = applySide(att, res.playerUnits);
    var defLost = applySide(def, res.enemyUnits);
    var attName = civName(st, attCivId), defOwner = def ? def.owner : -1, defName = civName(st, defOwner);
    if (attWins) {
      if (def) {
        if (def.divisions.length === 0 || def.owner === -1) { removeArmy(st, def); }
        else { if (R.chance(st, 0.5)) captureLeader(st, def, attCivId); retreatArmy(st, def); }
      }
      if (att.divisions.length > 0) { att.tile = targetIdx; att.mp = 0; } else { removeArmy(st, att); }
      st.armies.slice().forEach(function (a) {
        if (a.tile === targetIdx && a !== att && a.owner !== attCivId && (a.owner === -1 || isWar(st, attCivId, a.owner))) {
          if (a.settler) removeArmy(st, a);
        }
      });
    } else {
      if (def && R.chance(st, 0.4)) captureLeader(st, att, def.owner);
      att.mp = 0;
      if (!att.divisions.length) removeArmy(st, att);
    }
    var winnerCiv = getCiv(st, attWins ? attCivId : defOwner), loserCiv = getCiv(st, attWins ? defOwner : attCivId);
    if (winnerCiv) { winnerCiv.prestige += 3; winnerCiv.battleWins = (winnerCiv.battleWins || 0) + 1; }
    if (loserCiv) loserCiv.prestige = Math.max(0, loserCiv.prestige - 2);
    if (getArmy(st, attArmyId)) armyBattleShock(st, att, attWins);
    if (def && getArmy(st, def.id)) armyBattleShock(st, def, !attWins);
    if (getArmy(st, attArmyId)) gainArmyXp(st, att, attWins ? 30 : 15);
    if (def && getArmy(st, def.id)) gainArmyXp(st, def, attWins ? 15 : 30);
    var msg = '【实时会战】' + attName + (attWins ? '胜' : '败') + defName + '：攻方折损 ' + attLost + ' 队、守方折损 ' + defLost + ' 队。';
    addLog(st, 'war', msg, attCivId);
    notify(st, attCivId, msg);
    return { ok: true, winner: attWins ? 'att' : 'def', attLost: attLost, defLost: defLost, msg: msg };
  }

  function finishNow(st) { st.finished = true; return evaluate(st); }
  function continueSandbox(st) {
    st.finished = false;
    if (st.turn > C.MAX_TURNS) st.autoEndDone = true;
    return st;
  }
  function addNotice(st, civId, text) { addLog(st, 'info', text, civId); notify(st, civId, text); }

  LC.Game = {
    MOD_KEYS: MOD_KEYS, CIV_COUNT: CIV_COUNT,
    newGame: newGame, beginGame: beginGame, endTurn: endTurn,
    getCiv: getCiv, getCity: getCity, cityCenterAt: cityCenterAt, getArmy: getArmy, getTemplate: getTemplate, getChar: getChar,
    civName: civName, getRuler: getRuler, getHeir: getHeir, getChildren: getChildren, getCourtiers: getCourtiers,
    charStats: charStats, getMods: getMods, templateAvailable: templateAvailable, deriveTemplate: LC.deriveTemplate,
    cityYields: cityYields, civIncome: civIncome, cityDefense: cityDefense, armyPower: armyPower, powerDetail: powerDetail,
    maxArmyMP: maxArmyMP, cavShareOf: cavShareOf, compOf: compOf, armyName: armyName, armiesAt: armiesAt, civMilitaryPower: civMilitaryPower,
    startFocus: startFocus, focusState: focusState, blockedByExcl: blockedByExcl, reqMet: reqMet,
    startResearch: startResearch, techAvailable: techAvailable, allocateResearch: allocateResearch,
    addTemplate: addTemplate, updateTemplate: updateTemplate, deleteTemplate: deleteTemplate,
    queueBuilding: queueBuilding, queueDivision: queueDivision, queueSettler: queueSettler, queueEngineer: queueEngineer, queueShip: queueShip, queueTransport: queueTransport, queueWonder: queueWonder, wonderBuildable: wonderBuildable, cancelQueue: cancelQueue,
    fleetCapacity: fleetCapacity, embarkArmy: embarkArmy, disembarkFleet: disembarkFleet, spawnFleetShip: spawnFleetShip,
    assignChar: assignChar, declareWar: declareWar, sendGift: sendGift, marriageTie: marriageTie, tryPeace: tryPeace, setPeace: setPeace, isWar: isWar,
    answerPeaceOffer: answerPeaceOffer, answerTribute: answerTribute, demandTribute: demandTribute, warThreats: warThreats, emergencyLevy: emergencyLevy,
    customRulerInfo: customRulerInfo, applyCustomRuler: applyCustomRuler, trainChar: trainChar, gainCharXp: gainCharXp, talentChance: talentChance, seekTalent: seekTalent, gainArmyXp: gainArmyXp,
    flavorUnlocked: flavorUnlocked, activeFlavorBranch: activeFlavorBranch, flavorBranchesFor: flavorBranchesFor,
    processMoveOrders: processMoveOrders,
    moveArmy: moveArmy, mergeArmies: mergeArmies, mergeIntoHost: mergeIntoHost, previewAttack: previewAttack, findPath: findPath, reachableTiles: reachableTiles,
    beginPlayerFieldBattle: beginPlayerFieldBattle, playerFieldBattleNext: playerFieldBattleNext, fieldBattleRetreat: fieldBattleRetreat, fieldBattleConclude: fieldBattleConclude,
    fieldBattleInit: fieldBattleInit, fieldBattleDoStage: fieldBattleDoStage,
    stepMoveCost: stepMoveCost, riverBetween: riverBetween, isFord: isFord, hasBridge: hasBridge, canFoundCity: canFoundCity, foundCity: foundCity,
    buildRoad: buildRoad, buildBridge: buildBridge, buildImprovement: buildImprovement, improvementAllowed: improvementAllowed,
    specializeTown: specializeTown, upgradeTown: upgradeTown, taskYield: taskYield, townConv: townConv, cityHasCoast: cityHasCoast,
    resolveEventChoice: resolveEventChoice, choiceChance: choiceChance, eventText: eventText,
    ransomValue: ransomValue, releasePrisoner: releasePrisoner,
    score: score, evaluate: evaluate, finishNow: finishNow, continueSandbox: continueSandbox,
    checkVictory: checkVictory, advanceEra: advanceEra, eraState: eraState, registerVictoryCheck: registerVictoryCheck,
    checkWonderGoals: checkWonderGoals, activeWonderGoals: activeWonderGoals, noteWonderLost: noteWonderLost,
    tradeInfo: tradeInfo, worldTrade: worldTrade, tradeSummary: tradeSummary, tradeWillingness: tradeWillingness,
    proposeTrade: proposeTrade, cancelTrade: cancelTrade, setTariff: setTariff, setEmbargo: setEmbargo,
    tradeDump: tradeDump, tradeMonopoly: tradeMonopoly, economicRule: economicRule, setEconomicRule: setEconomicRule,
    updateTradeState: updateTradeState, aiTrade: aiTrade,
    rushFocus: rushFocus, policySlots: policySlots, buyPolicy: buyPolicy, togglePolicy: togglePolicy,
    cultureInfluence: cultureInfluence, worldCulture: worldCulture, cultureSummary: cultureSummary,
    updateCultureState: updateCultureState, rollOpeningTraits: rollOpeningTraits,
    awardGreatPerson: awardGreatPerson, checkGreatPeople: checkGreatPeople, useGreatAbility: useGreatAbility,
    chooseReligion: chooseReligion, buyFavor: buyFavor, sendMission: sendMission, aiReligion: aiReligion,
    tutorialTasks: tutorialTasks, checkTutorial: checkTutorial,
    strategicProduction: strategicProduction, strategicUpkeep: strategicUpkeep, strategicSummary: strategicSummary,
    sellStrategic: sellStrategic, sellStrategicOutput: sellStrategicOutput, setGrainRatio: setGrainRatio, resourcePrice: resourcePrice,
    recruitResourceNeed: recruitResourceNeed, resourcePointGrade: resourcePointGrade,
    armySupplyInfo: armySupplyInfo, frontTiles: frontTiles, tileOnFrontline: tileOnFrontline, processArmyWarState: processArmyWarState,
    liveBattleSetup: liveBattleSetup, applyLiveBattleResult: applyLiveBattleResult,
    weatherAtTile: weatherAtTile, weatherOfCiv: weatherOfCiv, tileZone: tileZone, zoneName: zoneName,
    updateFog: updateFog, canSee: canSee, hasSeen: hasSeen,
    provinceIdOfTile: provinceIdOfTile, attachProvince: attachProvince,
    migrateState: migrateState,
    addLog: addLog, notify: notify, addNotice: addNotice,
    // 供 AI 与调试使用
    _internal: {
      makeChar: makeChar, makeTemplate: makeTemplate, newArmy: newArmy, removeArmy: removeArmy, mergeInto: null,
      spawnDivisionAt: spawnDivisionAt, correct: null, claimTiles: claimTiles, processEconomy: processEconomy,
      resetAllArmyMP: resetAllArmyMP, applyEffects: applyEffects, applyLossesR: applyLossesR, captureLeader: captureLeader, retreatArmy: retreatArmy,
      siteScore: siteScore, banditLoot: banditLoot, removeChar: killChar, allocateResearch: allocateResearch, destroyCiv: destroyCiv
      , settleStrategic: settleStrategic, ensureStrategic: ensureStrategic
      , ensureWarState: ensureWarState, armyBattleShock: armyBattleShock
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
