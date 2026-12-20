  // ---------- 0.7.2 世界大战（100 年后解锁；五国全部卷入同一场多方大战才触发） ----------
  var WORLD_WAR_YEAR = 101;
  function ensureWorldWarState(st) { if (st.worldWar === undefined) st.worldWar = null; return st; }
  function pushCivSpirit(st, civ, sid) {
    if (!civ || !sid || !C.ERA_SPIRIT_BY_ID[sid]) return false;
    if (!civ.spirits) civ.spirits = [];
    if (civ.spirits.indexOf(sid) >= 0) return false;
    if (civ.spirits.length >= 4) civ.spirits.shift();
    civ.spirits.push(sid);
    return true;
  }
  function giveRulerTrait(civ, ruler, tid) {
    if (!ruler || !tid || !C.TRAITS[tid]) return false;
    if (!ruler.traits) ruler.traits = [];
    if (ruler.traits.indexOf(tid) >= 0) return false;
    ruler.traits.push(tid);
    return true;
  }
  // 五个国家俱在、每国都与别国交战、且战争图连通（单一多方大战）才爆发
  function checkWorldWar(st) {
    ensureWorldWarState(st);
    if (st.worldWar && st.worldWar.active) return false;
    if (!st.year || st.year < WORLD_WAR_YEAR) return false;
    var alive = st.civs.filter(function (c) { return c.alive; });
    if (alive.length !== 5) return false;
    for (var i = 0; i < alive.length; i++) {
      var has = false;
      for (var j = 0; j < alive.length; j++) if (i !== j && isWar(st, alive[i].id, alive[j].id)) { has = true; break; }
      if (!has) return false;
    }
    var ids = alive.map(function (c) { return c.id; });
    var seen = {}; var q = [ids[0]]; seen[ids[0]] = 1;
    for (var qi = 0; qi < q.length; qi++) {
      for (var k = 0; k < ids.length; k++) if (!seen[ids[k]] && isWar(st, q[qi], ids[k])) { seen[ids[k]] = 1; q.push(ids[k]); }
    }
    if (q.length !== ids.length) return false;
    // 阵营划分：战争图二染色（不能二染则为五国混战）
    var color = {}, okBip = true;
    var bfs = [ids[0]]; color[ids[0]] = 0;
    for (var bi = 0; bi < bfs.length; bi++) {
      for (var m = 0; m < ids.length; m++) {
        var v = ids[m]; if (v === bfs[bi] || !isWar(st, bfs[bi], v)) continue;
        if (color[v] === undefined) { color[v] = 1 - color[bfs[bi]]; bfs.push(v); }
        else if (color[v] === color[bfs[bi]]) okBip = false;
      }
    }
    var sideA = [], sideB = [];
    if (okBip) ids.forEach(function (id) { (color[id] === 1 ? sideB : sideA).push(id); });
    else sideA = ids.slice();
    st.worldWar = { active: true, startYear: st.year, participants: ids.slice(), sideA: sideA, sideB: sideB, winners: [], losers: [] };
    st.eraEvents = st.eraEvents || [];
    st.eraEvents.push({ stage: -2, title: '世界大战爆发', text: '百年已过，列国积怨已深，五国尽入战局，兵连祸结，天下再无旁观之国。此战将决定此后数十年的格局。', year: st.year, war: true });
    addLog(st, 'war', '【世界大战】五国尽入战局，天下大乱！', null);
    st.civs.forEach(function (c) { if (c.alive) notify(st, c.id, '【世界大战】五国尽入战局，天下大乱！'); });
    return true;
  }
  function processWorldWar(st) {
    ensureWorldWarState(st);
    var ww = st.worldWar;
    if (!ww || !ww.active) return null;
    var alive = st.civs.filter(function (c) { return c.alive; });
    var alivePart = alive.filter(function (c) { return (ww.participants || []).indexOf(c.id) >= 0; });
    var anyWar = false;
    for (var i = 0; i < alivePart.length && !anyWar; i++) for (var j = i + 1; j < alivePart.length; j++) if (isWar(st, alivePart[i].id, alivePart[j].id)) { anyWar = true; break; }
    var end = alivePart.length <= 1 || !anyWar;
    if (!end) return null;
    // 胜负：一方阵营全灭 → 另一方胜；若全体停战或混战难分，按终局评分第一名定胜
    var aAlive = (ww.sideA || []).filter(function (id) { var c = getCiv(st, id); return c && c.alive; });
    var bAlive = (ww.sideB || []).filter(function (id) { var c = getCiv(st, id); return c && c.alive; });
    var winners = [];
    if (alivePart.length === 1) winners = [alivePart[0].id];
    else if (ww.sideB && ww.sideB.length) {
      if (aAlive.length && !bAlive.length) winners = aAlive.slice();
      else if (bAlive.length && !aAlive.length) winners = bAlive.slice();
    }
    if (!winners.length) {
      var ev = evaluate(st);
      for (var r = 0; r < ev.rows.length; r++) if (alivePart.some(function (c) { return c.id === ev.rows[r].civId; })) { winners = [ev.rows[r].civId]; break; }
    }
    var aliveIds = alivePart.map(function (c) { return c.id; });
    var losers = aliveIds.filter(function (id) { return winners.indexOf(id) < 0; });
    // 固定词条：胜者「世界大战的胜利者」（负面精神），败者「世界大战的战败者」；特质给现任君主
    alivePart.forEach(function (c) {
      var ruler = getRuler(st, c);
      if (winners.indexOf(c.id) >= 0) {
        pushCivSpirit(st, c, 'sp_ww_winner'); giveRulerTrait(c, ruler, 'mt_ww_winner');
        notify(st, c.id, '【世界大战】' + c.name + '赢得世界大战：国家精神「世界大战的胜利者」、君主特质「世界大战的胜利者」。');
      } else {
        pushCivSpirit(st, c, 'sp_ww_loser'); giveRulerTrait(c, ruler, 'mt_ww_loser');
        notify(st, c.id, '【世界大战】' + c.name + '在世界大战中落败：国家精神「世界大战的战败者」、君主特质「世界大战的战败者」。');
      }
    });
    ww.active = false; ww.endYear = st.year; ww.winners = winners; ww.losers = losers;
    var winNames = winners.map(function (id) { var c = getCiv(st, id); return c ? c.name : ''; }).join('、');
    var msg = '【世界大战】战事落幕：' + (winNames || '无人') + '胜出。胜者得「世界大战的胜利者」（负面精神），败者得「世界大战的战败者」。';
    addLog(st, 'war', msg, null);
    st.eraEvents = st.eraEvents || [];
    st.eraEvents.push({ stage: -2, title: '世界大战落幕', text: msg, year: st.year, war: true });
    return ww;
  }
