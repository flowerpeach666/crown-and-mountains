  // ---------- 事件 ----------
  function eventEligible(st, civ, e) {
    if (e.once !== false && st.seen[e.id]) return false;
    var w = e.when || {};
    if (w.minTurn && st.turn < w.minTurn) return false;
    if (w.maxTurn && st.turn > w.maxTurn) return false;
    if (w.atWar && !(civ.wars.length > 0)) return false;
    if (w.notAtWar && (civ.wars.length > 0)) return false;
    if (w.minCities && civ.cities.length < w.minCities) return false;
    if (w.goldMin && civ.gold < w.goldMin) return false;
    if (w.minStability && civ.stability < w.minStability) return false;
    if (w.maxStability && civ.stability > w.maxStability) return false;
    if (w.rulerTrait) { var tr = getRuler(st, civ); if (!tr || tr.traits.indexOf(w.rulerTrait) < 0) return false; }
    if (w.openingTrait) { if ((civ.openingTraits || []).indexOf(w.openingTrait) < 0) return false; }
    if (st.eventHistory.length) {
      var recent = st.eventHistory.slice(-6);
      if (recent.indexOf(e.id) >= 0) return false;
    }
    return true;
  }
  function maybeEvent(st) {
    var civ = getCiv(st, st.playerCiv);
    if (!civ || !civ.alive) return null;
    st.turnsSinceEvent++;
    if (st.turn < 2) return null;
    var force = st.turnsSinceEvent >= 3;
    if (!force && !R.chance(st, 0.42)) return null;
    var pool = [];
    for (var i = 0; i < C.EVENTS.length; i++) if (!C.EVENTS[i].crisis && eventEligible(st, civ, C.EVENTS[i])) pool.push(C.EVENTS[i]);
    if (!pool.length) return null;
    var latePool = pool.filter(function (e) { return e.when && e.when.minTurn && e.when.minTurn >= 81; });
    if (latePool.length && R.chance(st, 0.6)) pool = latePool;
    var ev = R.pick(st, pool);
    st.seen[ev.id] = (st.seen[ev.id] || 0) + 1;
    st.eventHistory.push(ev.id);
    if (st.eventHistory.length > 30) st.eventHistory.shift();
    st.turnsSinceEvent = 0;
    return ev;
  }
  function eventText(st, text) {
    var civ = getCiv(st, st.playerCiv), ruler = getRuler(st, civ);
    var others = st.civs.filter(function (c) { return c.alive && c.id !== st.playerCiv; });
    var h0 = R.hashStr(String(text) + '|' + st.turn);
    var other = others.length ? others[h0 % others.length].name : '邻邦';
    var rivalCiv = others.length ? others[(h0 + 1) % others.length] : null;
    var rival = rivalCiv ? (getRuler(st, rivalCiv) ? getRuler(st, rivalCiv).name : '邻国国君') : '邻国国君';
    var heir = getHeir(st, civ);
    var court = civ ? getCourtiers(st, civ).filter(function (c) { return c.age >= 16; }) : [];
    var courtier = court.length ? court[(h0 + 2) % court.length].name : '近臣';
    return String(text)
      .replace(/\{ruler\}/g, ruler ? ruler.name : '君上')
      .replace(/\{civ\}/g, civ ? civ.name : '我国')
      .replace(/\{other\}/g, other)
      .replace(/\{heir\}/g, heir ? heir.name : '储君')
      .replace(/\{courtier\}/g, courtier)
      .replace(/\{rival\}/g, rival);
  }
  function choiceChance(st, civ, ch) {
    if (!ch.stat) return 1;
    var ruler = getRuler(st, civ);
    var s = ruler ? charStats(st, ruler)[ch.stat] : 5;
    return R.clamp(0.40 + (s - ch.dc) * 0.055, 0.08, 0.92);
  }
  function resolveEventChoice(st, civ, choiceIndex) {
    if (!st.pendingEvent) return { ok: false, msg: '当前没有待处理事件' };
    var ev = C.EVENT_BY_ID[st.pendingEvent];
    if (!ev) { st.pendingEvent = null; return { ok: false, msg: '事件不存在' }; }
    var ch = ev.choices[choiceIndex];
    if (!ch) return { ok: false, msg: '无效选项' };
    var text, effects, success = true;
    if (ch.stat) {
      var p = choiceChance(st, civ, ch);
      success = R.rand(st) < p;
      var br = success ? ch.success : ch.failure;
      text = br.text; effects = br.effects || {};
    } else { text = ch.result || ''; effects = ch.effects || {}; }
    applyEffects(st, civ, effects, 'event');
    var ctxText = eventText(st, ev.title + '：' + ch.label + '。' + text);
    addLog(st, 'event', '【' + eventText(st, ev.title) + '】' + ctxText, civ.id);
    st.pendingEvent = null;
    return { ok: true, title: eventText(st, ev.title), text: ctxText, effects: effects, success: success, stat: ch.stat || null };
  }

  // ---------- 0.5.1 胜利 / 时代 / 奇观争夺目标 ----------
  var extraVictoryChecks = {};
  function registerVictoryCheck(type, fn) { if (C.VICTORY_TYPES[type]) extraVictoryChecks[type] = fn; }
  function ensureOriginalCapitals(st) {
    if (!st.originalCapitals || !st.originalCapitals.length) {
      st.originalCapitals = st.civs.map(function (c) {
        var cap = getCity(st, c.capitalCityId);
        return { cityId: c.capitalCityId, civId: c.id, name: cap ? cap.name : '' };
      }).filter(function (o) { return o.cityId !== null && o.cityId !== undefined; });
    }
    return st.originalCapitals;
  }
  function allOriginalCapitalsOwned(st, civ) {
    var caps = ensureOriginalCapitals(st);
    if (!caps.length) return false;
    for (var i = 0; i < caps.length; i++) {
      var c = getCity(st, caps[i].cityId);
      if (!c || c.owner !== civ.id) return false;
    }
    return true;
  }
  function checkVictory(st, atEnd) {
    if (!st) return [];
    st.victories = st.victories || {};
    st.victoryQueue = st.victoryQueue || [];
    var civ = getCiv(st, st.playerCiv);
    if (!civ || !civ.alive) return [];
    var newly = [];
    function achieve(type) {
      if (!C.VICTORY_TYPES[type] || st.victories[type]) return;
      st.victories[type] = { year: st.year };
      newly.push(type);
    }
    var others = st.civs.some(function (c) { return c.id !== civ.id && c.alive; });
    if (!others) achieve('unification');
    if (allOriginalCapitalsOwned(st, civ)) achieve('domination');
    if (atEnd && C.VICTORY_TYPES.highScore.enabled !== false) {
      var ev = evaluate(st);
      if (ev.rows.length && ev.rows[0].civId === civ.id) achieve('highScore');
    }
    Object.keys(extraVictoryChecks).forEach(function (type) {
      if (!C.VICTORY_TYPES[type] || C.VICTORY_TYPES[type].enabled === false || st.victories[type]) return;
      if (extraVictoryChecks[type](st, civ)) achieve(type);
    });
    if (newly.length) {
      // 0.7.3-fix 同一回合达成多个胜利时，按全局优先级把每一个都排队弹窗（原先只 push 一个）
      var ordered = [];
      for (var i = 0; i < C.VICTORY_ORDER.length; i++) {
        if (newly.indexOf(C.VICTORY_ORDER[i]) >= 0) ordered.push(C.VICTORY_ORDER[i]);
      }
      newly.forEach(function (t) { if (ordered.indexOf(t) < 0) ordered.push(t); });
      ordered.forEach(function (t) { st.victoryQueue.push({ type: t, year: st.year }); });
    }
    return newly;
  }
  // 0.6.3-fix 时代改为纯时间制：每个时代 40 年，共 5 个时代（开篇/启蒙/发展/争霸/终章）
  function eraIndexForYear(year) {
    return Math.max(0, Math.min(C.ERA_STAGES.length - 1, Math.floor((year - 1) / (C.ERA_LENGTH || 40))));
  }
  function advanceEra(st) {
    if (!st) return false;
    var idx = eraIndexForYear(st.year);
    var prev = st.eraStage || 0;
    if (idx <= prev) { if (st.eraStage === undefined) st.eraStage = idx; return false; }
    st.eraStage = idx;
    var stage = C.ERA_STAGES[idx];
    st.eraEvents = st.eraEvents || [];
    if (stage && stage.event) st.eraEvents.push({ stage: idx, title: stage.event.title, text: stage.event.text, year: st.year });
    addLog(st, 'system', '【时代】进入「' + stage.name + '」时代。', st.playerCiv);
    return true;
  }
  function eraState(st) {
    var idx = Math.max(0, Math.min(C.ERA_STAGES.length - 1, (st && st.eraStage) || 0));
    var stage = C.ERA_STAGES[idx];
    return { index: idx, name: stage.name, goal: stage.goal };
  }
  // ---------- 0.6.3-fix 时代危机 / 时代评定（君主特质 + 国家精神） ----------
  function ensureEraState(st) {
    if (!st.eraChoices) st.eraChoices = {};
    if (st.pendingEraChoice === undefined) st.pendingEraChoice = null;
    if (!st.crisisDone) st.crisisDone = {};
    st.civs.forEach(function (c) { if (c && !c.spirits) c.spirits = []; });
    return st;
  }
  // 岁末调用：每 20 年一次危机（时代中段 + 时代末）；每 40 年末、即时代结束时生成一次时代评定
  function processEraTurn(st) {
    ensureEraState(st);
    var endedYear = st.year - 1;
    if (endedYear < 1 || endedYear % 20 !== 0) return null;
    if (endedYear > (C.MAX_TURNS || 200)) return null;
    var era = Math.min(C.ERA_STAGES.length - 1, Math.floor((endedYear - 1) / (C.ERA_LENGTH || 40)));
    var phase = Math.floor((endedYear - 1) / 20) % 2; // 0 时代中段，1 时代末
    var tag = ['kp', 'qm', 'fz', 'zb', 'zz'][era] || 'kp';
    var cid = 'crisis_' + tag + '_' + (phase + 1);
    var out = { crisis: null, choice: false };
    if (!st.crisisDone[cid] && C.EVENT_BY_ID[cid]) { st.crisisDone[cid] = true; out.crisis = cid; }
    if (phase === 1 && !st.eraChoices[era] && !st.pendingEraChoice) {
      st.pendingEraChoice = { era: era, options: rollEraChoice(st, era) };
      out.choice = true;
    }
    // 0.7.5 AI 列国也做时代评定（只选正面的特质/精神，补上被动的国家精神与特质加成，保持与玩家同频）
    if (phase === 1) {
      st.civs.forEach(function (c2) {
        if (!c2.alive || c2.id === st.playerCiv || (c2.eraDone && c2.eraDone[era])) return;
        c2.eraDone = c2.eraDone || {}; c2.eraDone[era] = true;
        var aiOpts = rollEraChoice(st, era);
        var posT = aiOpts.traits.filter(function (id) { var tr = C.TRAITS[id]; return tr && !tr.neg; })[0] || aiOpts.traits[0];
        var posS = aiOpts.spirits.filter(function (id) { var sp = C.ERA_SPIRIT_BY_ID[id]; return sp && !sp.neg; })[0] || aiOpts.spirits[0];
        var rl = getRuler(st, c2);
        if (rl && rl.traits && rl.traits.indexOf(posT) < 0) rl.traits.push(posT);
        if (posS) { if (c2.spirits.indexOf(posS) < 0) { if (c2.spirits.length >= 4) c2.spirits.shift(); c2.spirits.push(posS); } }
      });
    }
    return out;
  }
  // 生成三选一：2 个正面 + 1 个负面（君主特质与国家精神各自独立池）
  function rollEraChoice(st, era) {
    function pick3(pool) {
      var free = pool.filter(function (x) { return !x.fixed; });
      var pos = free.filter(function (x) { return !x.neg; }), ng = free.filter(function (x) { return x.neg; });
      var a = R.shuffle(st, pos).slice(0, 2), b = R.shuffle(st, ng).slice(0, 1);
      return a.concat(b).map(function (x) { return x.id; });
    }
    return {
      era: era, eraName: (C.ERA_STAGES[era] || {}).name || '',
      traits: pick3(C.ERA_MONARCH_TRAITS), spirits: pick3(C.ERA_SPIRITS)
    };
  }
  function eraChoiceInfo(st) { return (st && st.pendingEraChoice) ? st.pendingEraChoice : null; }
  // 0.6.3-fix 国策消解 / 反转负面国家精神：完成 counter 指定的国策时，负面精神移除并转为 flip 的正面精神
  function resolveSpiritsByFocus(st, civ, focusId) {
    if (!civ || !civ.spirits || !civ.spirits.length) return;
    var fname = (C.FOCUS_BY_ID[focusId] || {}).name || focusId;
    for (var i = civ.spirits.length - 1; i >= 0; i--) {
      var sp = C.ERA_SPIRIT_BY_ID[civ.spirits[i]];
      if (!sp || !sp.neg || sp.counter !== focusId) continue;
      var oldName = sp.name;
      civ.spirits.splice(i, 1);
      var msg;
      if (sp.flip && C.ERA_SPIRIT_BY_ID[sp.flip]) {
        if (civ.spirits.indexOf(sp.flip) < 0) civ.spirits.push(sp.flip);
        msg = '【国策】「' + fname + '」既成：国家精神「' + oldName + '」消解，转为「' + C.ERA_SPIRIT_BY_ID[sp.flip].name + '」。';
      } else {
        msg = '【国策】「' + fname + '」既成：国家精神「' + oldName + '」消解。';
      }
      addLog(st, 'focus', msg, civ.id);
      notify(st, civ.id, msg);
    }
  }
  function resolveEraChoice(st, traitId, spiritId) {
    ensureEraState(st);
    var pend = st.pendingEraChoice; if (!pend) return { ok: false, msg: '当前没有待定的时代评定' };
    var civ = getCiv(st, st.playerCiv); if (!civ || !civ.alive) return { ok: false, msg: '国已不存' };
    if (pend.options.traits.indexOf(traitId) < 0 || pend.options.spirits.indexOf(spiritId) < 0) return { ok: false, msg: '所选不在本次评定之中' };
    var ruler = getRuler(st, civ), trait = C.TRAITS[traitId], spirit = C.ERA_SPIRIT_BY_ID[spiritId];
    if (!trait || !spirit) return { ok: false, msg: '评定内容有误' };
    if (ruler && ruler.traits.indexOf(traitId) < 0) ruler.traits.push(traitId);
    if (civ.spirits.indexOf(spiritId) < 0) {
      if (civ.spirits.length >= 4) civ.spirits.shift(); // 上限 4：满则替换最旧
      civ.spirits.push(spiritId);
    }
    st.eraChoices[pend.era] = { trait: traitId, spirit: spiritId, year: st.year };
    st.pendingEraChoice = null;
    var msg = '【时代评定】' + (pend.options.eraName || '') + '时代落幕：君主获得特质「' + trait.name + '」，国家获得精神「' + spirit.name + '」。';
    addLog(st, 'system', msg, civ.id);
    notify(st, civ.id, msg);
    return { ok: true, msg: msg, trait: traitId, spirit: spiritId };
  }
  function noteWonderLost(st, civ, wonderId, byCivId, cityId, reason) {
    if (!st || !civ || civ.id !== st.playerCiv) return;
    var w = C.WONDER_BY_ID[wonderId]; if (!w) return;
    st.wonderGoals = st.wonderGoals || [];
    if (st.wonderGoals.some(function (g) { return g.wonderId === wonderId && g.status === 'lost'; })) return;
    st.wonderGoals.push({ wonderId: wonderId, name: w.name, byCivId: byCivId, cityId: cityId, year: st.year, baseline: civ.wonderBuilds || 0, status: 'lost', reason: reason || 'race' });
    civ.culture = Math.max(0, (civ.culture || 0) + 12);
    civ.prestige = Math.max(0, (civ.prestige || 0) + 3);
    var by = getCiv(st, byCivId);
    var msg = '【奇观】「' + w.name + '」被' + (by ? by.name : '他国') + (reason === 'capture' ? '夺走' : '抢先建成') + '。文化替代：文化 +12、威望 +3；目标：夺回该奇观，或在失落后再建成任意一座世界奇观以完成超越。';
    addLog(st, 'diplo', msg, civ.id);
    notify(st, civ.id, msg);
  }
  function checkWonderGoals(st) {
    if (!st || !st.wonderGoals) return;
    var civ = getCiv(st, st.playerCiv);
    if (!civ || !civ.alive) return;
    st.wonderGoals.forEach(function (g) {
      if (g.status !== 'lost') return;
      var owned = false;
      for (var i = 0; i < st.cities.length; i++) {
        if (st.cities[i].owner === civ.id && (st.cities[i].wonders || []).indexOf(g.wonderId) >= 0) { owned = true; break; }
      }
      if (!owned && (civ.wonderBuilds || 0) <= (g.baseline || 0)) return;
      g.status = owned ? 'recovered' : 'surpassed';
      civ.prestige = Math.max(0, (civ.prestige || 0) + 10);
      civ.culture = Math.max(0, (civ.culture || 0) + 10);
      var msg = '【奇观目标】' + (owned ? '夺回' : '超越') + '「' + g.name + '」：威望 +10、文化 +10。';
      addLog(st, 'diplo', msg, civ.id);
      notify(st, civ.id, msg);
    });
  }
  function activeWonderGoals(st) {
    return (st && st.wonderGoals ? st.wonderGoals : []).filter(function (g) { return g.status === 'lost'; });
  }
  registerVictoryCheck('economic', function (st, civ) { return economicHoldReady(st, civ); });
  registerVictoryCheck('culture', function (st, civ) { return cultureHoldReady(st, civ); });

  // ---------- 回合 ----------
  function endTurn(st) {
    if (!st || st.finished) return { ok: false, msg: '推演已结束' };
    if (st.pendingEvent) return { ok: false, msg: '尚有事件待决' };
    var player = getCiv(st, st.playerCiv);
    if (player && !player.alive) return { ok: false, msg: '我国已亡，推演终结' };
    var notices = [];
    st._turnNotices = notices;
    var order = st.civs.slice().sort(function (a, b) { return (a.id === st.playerCiv ? -1 : 0) - (b.id === st.playerCiv ? -1 : 0); });
    for (var i = 0; i < order.length; i++) { var c = order[i]; if (c.alive) processEconomy(st, c); }
    processProvinces(st);
    for (i = 0; i < order.length; i++) { c = order[i]; if (c.alive) processArmyWarState(st, c); }
    for (i = 0; i < order.length; i++) { c = order[i]; if (c.alive) processCharacters(st, c, notices); }
    resetAllArmyMP(st);
    processMoveOrders(st);
    if (LC.AI && LC.AI.run) LC.AI.run(st, notices);
    if (LC.AI && LC.AI.bandits) LC.AI.bandits(st, notices);
    checkFlavorUnlocks(st);
    // 事件
    var ev = null;
    var p2 = getCiv(st, st.playerCiv);
    if (p2 && p2.alive) {
      ev = maybeEvent(st);
      if (ev) st.pendingEvent = ev.id;
    }
    st.turn += 1; st.year += 1;
    // 0.6.3-fix 时代系统：每 20 年一次危机（时代中段/时代末），每 40 年末时代结束时生成一次评定（君主特质+国家精神）
    var pcr = getCiv(st, st.playerCiv);
    var eraOut = (pcr && pcr.alive) ? processEraTurn(st) : null;
    if (eraOut && eraOut.crisis) { st.pendingEvent = eraOut.crisis; ev = C.EVENT_BY_ID[eraOut.crisis]; }
    // 0.6.3 区域天气 + 多年气候周期：三个纬度带各自预骰明年天时；st.weather/st.nextWeather 仍是玩家都城所在带的口径
    climateNext(st);
    if (!st.zoneWeather || !st.zoneNextWeather) {
      st.zoneWeather = [st.weather || 'clear', st.weather || 'clear', st.weather || 'clear'];
      st.zoneNextWeather = [st.nextWeather || 'clear', st.nextWeather || 'clear', st.nextWeather || 'clear'];
    }
    st.zoneWeather = st.zoneNextWeather.slice();
    st.zoneNextWeather = [0, 1, 2].map(function (z) { return rollZoneWeather(st, z); });
    var pcz = capitalZoneOf(st, getCiv(st, st.playerCiv) || {});
    st.weather = st.zoneWeather[pcz] || 'clear';
    st.nextWeather = st.zoneNextWeather[pcz] || 'clear';
    resetAllArmyMP(st);
    var finished = false, atEnd = false;
    if (!st.autoEndDone && st.turn > C.MAX_TURNS) {
      st.autoEndDone = true;
      finished = true;
      st.finished = true;
      atEnd = true;
    }
    checkWonderGoals(st);
    updateTradeState(st);
    updateCultureState(st);
    checkGreatPeople(st);
    checkTutorial(st);
    var newVictories = checkVictory(st, atEnd);
    advanceEra(st);
    processWorldWar(st);
    checkWorldWar(st);
    updateFog(st);
    delete st._turnNotices;
    return { ok: true, notices: notices, event: ev ? { id: ev.id } : null, turn: st.turn, year: st.year, finished: finished, victories: newVictories };
  }
  // ---------- 0.6.3 浅迷雾：未探明变暗；已探明留地形记忆；敌军只在当前视野内可见（玩家与 AI 同规则） ----------
  function updateFog(st) {
    if (!st || !st.civs) return;
    for (var ci = 0; ci < st.civs.length; ci++) {
      var civ = st.civs[ci]; if (!civ || !civ.alive) continue;
      if (!civ.seen) civ.seen = {};
      civ.visible = {};
      var reveal = function (center, r) {
        var ct = st.tiles[center]; if (!ct) return;
        for (var i = 0; i < st.tiles.length; i++) {
          var tt = st.tiles[i];
          if (M.distQR(ct.q, ct.r, tt.q, tt.r) <= r) { civ.visible[i] = 1; civ.seen[i] = 1; }
        }
      };
      (civ.cities || []).forEach(function (cid) { var c = getCity(st, cid); if (c) reveal(c.tile, c.pop >= 7 ? 5 : 4); });
      (st.armies || []).forEach(function (a) {
        if (a.owner !== civ.id) return;
        reveal(a.tile, a.fleet ? 4 : ((a.settler || a.engineer) ? 2 : 3));
      });
    }
  }
  function canSee(st, civId, tileIdx) {
    var civ = getCiv(st, civId); if (!civ) return true;
    if (!civ.visible) return true; // 旧档无迷雾数据 → 视为全可见
    return !!civ.visible[tileIdx];
  }
  function hasSeen(st, civId, tileIdx) {
    var civ = getCiv(st, civId); if (!civ) return true;
    if (!civ.seen) return true;
    return !!civ.seen[tileIdx];
  }
  function rollWeather(st) {
    var list = C.WEATHERS || []; var total = 0;
    list.forEach(function (w) { total += w.weight || 0; });
    if (!total) return 'clear';
    var r = R.rand(st) * total;
    for (var i = 0; i < list.length; i++) { r -= list[i].weight || 0; if (r <= 0) return list[i].id; }
    return 'clear';
  }
  // ---------- 0.6.3 区域天气（按纬度三带）＋多年气候周期 ----------
  function tileZone(st, tile) { return Math.max(0, Math.min(2, Math.floor((tile ? tile.r : 0) / Math.max(1, st.rows) * 3))); }
  function zoneName(z) { return ['北境（寒带）', '中州（温带）', '南疆（暖带）'][z] || ('区域' + (z + 1)); }
  function weatherAtTile(st, tileIdx) {
    if (st.zoneWeather && st.tiles && st.tiles[tileIdx]) return st.zoneWeather[tileZone(st, st.tiles[tileIdx])] || st.weather || 'clear';
    return st.weather || 'clear';
  }
  function capitalZoneOf(st, civ) {
    if (!civ) return 1;
    var c = getCity(st, civ.capitalCityId) || getCity(st, (civ.cities || [])[0]);
    return c ? tileZone(st, st.tiles[c.tile]) : 1;
  }
  function weatherOfCiv(st, civ) {
    if (!civ) return st.weather || 'clear';
    if (st.zoneWeather) { var z = capitalZoneOf(st, civ); if (st.zoneWeather[z]) return st.zoneWeather[z]; }
    return st.weather || 'clear';
  }
  function climateNext(st) {
    st.climateLeft = (st.climateLeft === undefined ? 5 : st.climateLeft) - 1;
    if (st.climateLeft > 0) return;
    var kinds = [['normal', 46], ['drought', 18], ['wet', 18], ['cold', 18]], total = 0, i, r = R.rand(st) * 100;
    for (i = 0; i < kinds.length; i++) total += kinds[i][1];
    r = R.rand(st) * total;
    var pick = 'normal';
    for (i = 0; i < kinds.length; i++) { r -= kinds[i][1]; if (r <= 0) { pick = kinds[i][0]; break; } }
    st.climateKind = pick;
    st.climateLeft = 3 + Math.floor(R.rand(st) * 7); // 3～9 年
  }
  function rollZoneWeather(st, zone) {
    var list = C.WEATHERS || []; if (!list.length) return 'clear';
    var kind = st.climateKind || 'normal', ws = [], total = 0;
    list.forEach(function (w) {
      var k = w.weight || 1;
      if (zone === 0) { if (w.id === 'snow') k *= 2.0; else if (w.id === 'cold') k *= 1.8; else if (w.id === 'drought') k *= 0.5; else if (w.id === 'rain') k *= 0.8; }
      else if (zone === 2) { if (w.id === 'drought') k *= 1.8; else if (w.id === 'rain') k *= 1.2; else if (w.id === 'snow') k *= 0.3; else if (w.id === 'cold') k *= 0.4; }
      if (kind === 'drought') { if (w.id === 'drought') k *= 2.6; else if (w.id === 'rain') k *= 0.5; }
      else if (kind === 'wet') { if (w.id === 'rain') k *= 2.2; else if (w.id === 'drought') k *= 0.4; }
      else if (kind === 'cold') { if (w.id === 'snow' || w.id === 'cold') k *= 2.2; else if (w.id === 'drought') k *= 0.5; }
      ws.push([w.id, k]); total += k;
    });
    var r = R.rand(st) * total;
    for (var i = 0; i < ws.length; i++) { r -= ws[i][1]; if (r <= 0) return ws[i][0]; }
    return 'clear';
  }
