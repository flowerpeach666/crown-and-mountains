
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
    terrainFitInfo: terrainFitInfo, terrainFitTemplate: terrainFitTemplate, terrainFitShareOfComp: terrainFitShareOfComp, TERRAIN_FIT_STATS: TERRAIN_FIT_STATS, TERRAIN_FIT_UNITS: TERRAIN_FIT_UNITS,
    maxArmyMP: maxArmyMP, cavShareOf: cavShareOf, compOf: compOf, armyName: armyName, armiesAt: armiesAt, civMilitaryPower: civMilitaryPower,
    startFocus: startFocus, focusState: focusState, blockedByExcl: blockedByExcl, reqMet: reqMet,
    startResearch: startResearch, techAvailable: techAvailable, allocateResearch: allocateResearch,
    addTemplate: addTemplate, updateTemplate: updateTemplate, deleteTemplate: deleteTemplate,
    queueBuilding: queueBuilding, queueDivision: queueDivision, queueSettler: queueSettler, queueEngineer: queueEngineer, queueShip: queueShip, queueTransport: queueTransport, queueWonder: queueWonder, wonderBuildable: wonderBuildable, wonderSiteOk: wonderSiteOk, wonderSites: wonderSites, pickWonderSite: pickWonderSite, cancelQueue: cancelQueue, setQueueWeight: setQueueWeight, equalizeQueueWeights: equalizeQueueWeights,
    fleetCapacity: fleetCapacity, embarkArmy: embarkArmy, disembarkFleet: disembarkFleet, spawnFleetShip: spawnFleetShip,
    assignChar: assignChar, declareWar: declareWar, sendGift: sendGift, marriageTie: marriageTie, tryPeace: tryPeace, setPeace: setPeace, isWar: isWar,
    answerPeaceOffer: answerPeaceOffer, answerTribute: answerTribute, demandTribute: demandTribute, warThreats: warThreats, emergencyLevy: emergencyLevy,
    customRulerInfo: customRulerInfo, applyCustomRuler: applyCustomRuler, rollCustomRulerTraits: rollCustomRulerTraits, rerollCustomRulerTraits: rerollCustomRulerTraits, CUSTOM_TRAIT_RARITY: CUSTOM_TRAIT_RARITY, trainChar: trainChar, gainCharXp: gainCharXp, talentChance: talentChance, seekTalent: seekTalent, gainArmyXp: gainArmyXp,
    flavorUnlocked: flavorUnlocked, activeFlavorBranch: activeFlavorBranch, flavorBranchesFor: flavorBranchesFor,
    processMoveOrders: processMoveOrders,
    moveArmy: moveArmy, mergeArmies: mergeArmies, mergeIntoHost: mergeIntoHost, previewAttack: previewAttack, findPath: findPath, reachableTiles: reachableTiles,
    beginPlayerFieldBattle: beginPlayerFieldBattle, playerFieldBattleNext: playerFieldBattleNext, fieldBattleRetreat: fieldBattleRetreat, fieldBattleConclude: fieldBattleConclude,
    fieldBattleInit: fieldBattleInit, fieldBattleDoStage: fieldBattleDoStage,
    stepMoveCost: stepMoveCost, riverBetween: riverBetween, isFord: isFord, hasBridge: hasBridge, canFoundCity: canFoundCity, foundCity: foundCity,
    buildRoad: buildRoad, buildBridge: buildBridge, buildImprovement: buildImprovement, improvementAllowed: improvementAllowed,
    specializeTown: specializeTown, upgradeTown: upgradeTown, upgradeTownSpec: upgradeTownSpec, townSpecEffect: townSpecEffect, townSpecLevel: townSpecLevel, townSpecDesc: townSpecDesc, cityRetainedSpecEffect: cityRetainedSpecEffect, taskYield: taskYield, townConv: townConv, cityHasCoast: cityHasCoast,
    resolveEventChoice: resolveEventChoice, choiceChance: choiceChance, eventText: eventText,
    ransomValue: ransomValue, releasePrisoner: releasePrisoner,
    score: score, evaluate: evaluate, finishNow: finishNow, continueSandbox: continueSandbox,
    checkVictory: checkVictory, advanceEra: advanceEra, eraState: eraState, registerVictoryCheck: registerVictoryCheck,
    captureCity: captureCity,
    checkWonderGoals: checkWonderGoals, activeWonderGoals: activeWonderGoals, noteWonderLost: noteWonderLost,
    tradeInfo: tradeInfo, worldTrade: worldTrade, tradeSummary: tradeSummary, tradeWillingness: tradeWillingness,
    proposeTrade: proposeTrade, cancelTrade: cancelTrade, setTariff: setTariff, setEmbargo: setEmbargo,
    tradeDump: tradeDump, tradeMonopoly: tradeMonopoly, economicRule: economicRule, setEconomicRule: setEconomicRule,
    updateTradeState: updateTradeState, aiTrade: aiTrade,
    rushFocus: rushFocus, policySlots: policySlots, buyPolicy: buyPolicy, togglePolicy: togglePolicy,
    cultureInfluence: cultureInfluence, worldCulture: worldCulture, cultureSummary: cultureSummary,
    cultureSpreadTable: cultureSpreadTable, cultureConditionsMet: cultureConditionsMet, cultureHoldReady: cultureHoldReady,
    updateCultureState: updateCultureState, rollOpeningTraits: rollOpeningTraits,
    awardGreatPerson: awardGreatPerson, checkGreatPeople: checkGreatPeople, useGreatAbility: useGreatAbility,
    chooseReligion: chooseReligion, buyFavor: buyFavor, sendMission: sendMission, aiReligion: aiReligion, RELIGION_RITES: RELIGION_RITES, religionRite: religionRite,
    tutorialTasks: tutorialTasks, checkTutorial: checkTutorial,
    strategicProduction: strategicProduction, strategicUpkeep: strategicUpkeep, strategicSummary: strategicSummary,
    sellStrategic: sellStrategic, sellStrategicOutput: sellStrategicOutput, setGrainRatio: setGrainRatio, resourcePrice: resourcePrice,
    recruitResourceNeed: recruitResourceNeed, resourcePointGrade: resourcePointGrade, featureRevealed: featureRevealed, resourceRevealed: resourceRevealed, featureResource: featureResource,
    armySupplyInfo: armySupplyInfo, frontTiles: frontTiles, tileOnFrontline: tileOnFrontline, processArmyWarState: processArmyWarState,
    // 0.7.24 防守方略 / 补给线路 / 水师封锁
    DEF_STANCES: DEF_STANCES, DEF_STANCE_ORDER: DEF_STANCE_ORDER, defStanceOf: defStanceOf, defFormationOf: defFormationOf, setDefenseOrders: setDefenseOrders,
    tacticUnlocked: tacticUnlocked, DOCTRINES: DOCTRINES, DOCTRINE_ORDER: DOCTRINE_ORDER, docOf: docOf, setDoctrine: setDoctrine,
    fleetWarshipCount: fleetWarshipCount, cityBlockadedBy: cityBlockadedBy, blockadedPorts: blockadedPorts, blockadeShare: blockadeShare, fleetBlockadeInfo: fleetBlockadeInfo,
    // 1.0 海权 / 水师：岁末海战
    resolveNavalBattles: resolveNavalBattles, navalPower: navalPower, fleetNavalPower: fleetNavalPower, isNavalFleet: isNavalFleet,
    // 0.7.24 地方兵源与粮秣 / 地图相关
    provinceMilitaryInfo: provinceMilitaryInfo, recruitCostInfo: recruitCostInfo, armyLocalGrainRate: armyLocalGrainRate,
    // 0.7.24 战争目标 / 战争疲劳 / 和约条款 / 朝堂跨岗
    WAR_GOALS: WAR_GOALS, processWarWeariness: processWarWeariness, cessionCandidates: cessionCandidates, peaceDemandOptions: peaceDemandOptions, cedeCity: cedeCity, charWorkStats: charWorkStats, HANDOVER_EFF: HANDOVER_EFF,
    // 0.8 B 战线和约
    frontierBuildLine: frontierBuildLine, frontierOurSide: frontierOurSide, frontierCessionCandidates: frontierCessionCandidates, tryFrontierPeace: tryFrontierPeace,
    // 1.0 附庸 / 朝贡 / 多条款和约
    tryVassalize: tryVassalize, processVassalTribute: processVassalTribute, isVassalOf: isVassalOf, vassalOf: vassalOf, tryGrandPeace: tryGrandPeace,
    // 0.7.25 A1 胜利进度 / B13 事件链 / B14 城市角色
    victoryProgress: victoryProgress, cityRoleInfo: cityRoleInfo, maybeEvent: maybeEvent, processCourtOpinion: processCourtOpinion, checkRivalVictory: checkRivalVictory,
    FACTIONS: FACTIONS, FACTION_ORDER: FACTION_ORDER, charFaction: charFaction, factions: factions, dominantFaction: dominantFaction,
    weatherAtTile: weatherAtTile, weatherOfCiv: weatherOfCiv, tileZone: tileZone, zoneName: zoneName,
    updateFog: updateFog, canSee: canSee, hasSeen: hasSeen,
    provinceIdOfTile: provinceIdOfTile, attachProvince: attachProvince, rebuildProvinces: rebuildProvinces,
    migrateState: migrateState,
    eraChoiceInfo: eraChoiceInfo, resolveEraChoice: resolveEraChoice,
    // 0.7.1 省制
    ensureProvinceState: ensureProvinceState, getProvince: getProvince, provinceOfCity: provinceOfCity,
    provinceGovernor: provinceGovernor, provinceEffective: provinceEffective, provinceDetail: provinceDetail, processProvinces: processProvinces, PROVINCE_PROJECTS: PROVINCE_PROJECTS, buildProvinceProject: buildProvinceProject,
    provinceListOfCiv: provinceListOfCiv, setProvinceGovernor: setProvinceGovernor, setProvinceTax: setProvinceTax,
    setProvinceGrain: setProvinceGrain, cleanProvinceCorruption: cleanProvinceCorruption,
    queueProvinceDivision: queueProvinceDivision, mergeProvinces: mergeProvinces, splitProvince: splitProvince,
    processProvinces: processProvinces, processProvinceRebellion: processProvinceRebellion,
    // 0.7.2 关系 / 同盟 / 世界大战
    relationTier: relationTier, areAllies: areAllies, allianceWillingness: allianceWillingness,
    formAlliance: formAlliance, breakAlliance: breakAlliance, ALLIANCE_REL_MIN: ALLIANCE_REL_MIN,
    checkWorldWar: checkWorldWar, processWorldWar: processWorldWar, WORLD_WAR_YEAR: WORLD_WAR_YEAR,
    pushCivSpirit: pushCivSpirit, giveRulerTrait: giveRulerTrait,
    addLog: addLog, notify: notify, addNotice: addNotice,
    // 供 AI 与调试使用
    _internal: {
      makeChar: makeChar, makeTemplate: makeTemplate, newArmy: newArmy, removeArmy: removeArmy, mergeInto: null,
      spawnDivisionAt: spawnDivisionAt, correct: null, claimTiles: claimTiles, processEconomy: processEconomy,
      resetAllArmyMP: resetAllArmyMP, applyEffects: applyEffects, applyLossesR: applyLossesR, captureLeader: captureLeader, retreatArmy: retreatArmy,
      siteScore: siteScore, banditLoot: banditLoot, removeChar: killChar, allocateResearch: allocateResearch, destroyCiv: destroyCiv
      , settleStrategic: settleStrategic, ensureStrategic: ensureStrategic
      , ensureWarState: ensureWarState, armyBattleShock: armyBattleShock
      , queueEngineer: queueEngineer, completeFocus: completeFocus
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
