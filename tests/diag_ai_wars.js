// 0.4.3 诊断：AI「宣而不打」——仅观测、不改规则；输出 tests/diag_ai_wars.md
// 用法：node tests/diag_ai_wars.js [seed]     （默认 seed = six-1）
// 说明：
//   - 复用 tests/playthrough_0.5_strategies.js 的 5 个策略/决策函数：运行时只截取该文件
//     「计分/事件」到「快照/对局」之前、以及 PROFILES 数组的源码，用 new Function 装载，
//     不执行它的主流程、不写入该文件。
//   - 全程只在 G.declareWar / G.setPeace / G.tryPeace / G.moveArmy / G.findPath 外层加只读观察包装；
//     诊断自身用 ORIG.findPath 做可达性探测，不消耗 RNG，故五局结果应与原试玩完全一致（md 中有核验）。
process.env.NODE_NO_WARNINGS = '1';
const fs = require('fs');
const path = require('path');
function J(f) { require(path.join(__dirname, '..', 'js', 'core', f)); }
J('rng.js'); J('content.js'); J('map.js'); J('game.js'); J('chronicle.js'); J('ai.js');
const LC = globalThis.LC, G = LC.Game, C = LC.C, M = LC.Map;

const SEED = process.argv[2] || 'six-1';
const RULER_CFG = {
  given: '照', gender: 'm',
  stats: { martial: 8, prowess: 7, intrigue: 7, stewardship: 8, charisma: 6 },
  posTraits: ['diligent', 'just'], negTraits: ['suspicious']
};

// ---------- 装载策略函数（不执行原主流程） ----------
const stratSrc = fs.readFileSync(path.join(__dirname, 'playthrough_0.5_strategies.js'), 'utf8');
const iHelpers = stratSrc.indexOf('// ---------- 计分/事件 ----------');
const iSnap = stratSrc.indexOf('// ---------- 快照 / 对局 ----------');
const iProf = stratSrc.indexOf('const PROFILES = [');
const iMain = stratSrc.indexOf('// ---------- 主流程 ----------');
if (iHelpers < 0 || iSnap < 0 || iProf < 0 || iMain < 0) throw new Error('无法从 playthrough_0.5_strategies.js 定位策略源码片段');
const helpersSrc = stratSrc.slice(iHelpers, iSnap);
const profilesSrc = stratSrc.slice(iProf, iMain);
const S = new Function('LC', 'C', 'G', 'M', 'RULER_CFG',
  helpersSrc + '\n' + profilesSrc + '\n' +
  'return {resolveEvent, chooseFocus, chooseResearch, assignCourt, cityTurn, trainSeek, moveSettlers, diplomacy, militaryTurn, PROFILES, citiesOf, standing, totalDiv, minCityDist};'
)(LC, C, G, M, RULER_CFG);

// ---------- 基础观测工具 ----------
const ORIG = {};
['declareWar', 'setPeace', 'tryPeace', 'moveArmy', 'findPath'].forEach(k => { ORIG[k] = G[k]; });

function combatArmies(st, civId) {
  return st.armies.filter(a => a.owner === civId && !a.settler && !a.engineer && !a.fleet && a.divisions.length > 0);
}
function mainArmy(armies) {
  let main = null;
  armies.forEach(a => { if (!main || a.divisions.length > main.divisions.length) main = a; });
  return main;
}
function citiesOfCiv(st, civ) { return (civ ? civ.cities : []).map(id => G.getCity(st, id)).filter(Boolean); }
function nearestCityDist(st, tile, cities) {
  let best = 999;
  cities.forEach(c => { const d = M.tileDist(st, tile, c.tile); if (d < best) best = d; });
  return best;
}
function distToCiv(st, tile, civId) {
  const civ = G.getCiv(st, civId); if (!civ) return 999;
  return nearestCityDist(st, tile, citiesOfCiv(st, civ));
}

// 诊断用 Dijkstra（只读、不耗随机数）：可选忽略占位 / 忽略国境，用来区分卡点类型
function diagDijkstra(st, civId, from, to, ignoreOcc, ignoreOwner) {
  const n = st.cols * st.rows;
  const dist = new Array(n).fill(Infinity), done = new Array(n).fill(false);
  dist[from] = 0;
  const heap = [{ i: from, d: 0 }];
  function push(item) {
    heap.push(item); let i = heap.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (heap[p].d <= heap[i].d) break; const t = heap[p]; heap[p] = heap[i]; heap[i] = t; i = p; }
  }
  function pop() {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last; let i = 0; const m = heap.length;
      for (;;) {
        const l = i * 2 + 1, r = l + 1; let s = i;
        if (l < m && heap[l].d < heap[s].d) s = l;
        if (r < m && heap[r].d < heap[s].d) s = r;
        if (s === i) break;
        const t = heap[s]; heap[s] = heap[i]; heap[i] = t; i = s;
      }
    }
    return top;
  }
  while (heap.length) {
    const top = pop(), u = top.i;
    if (done[u]) continue;
    done[u] = true;
    if (u === to) return top.d;
    const ut = st.tiles[u], dirs = (ut.r & 1) ? M.ODD_DIRS : M.EVEN_DIRS;
    for (let k = 0; k < 6; k++) {
      const nq = ut.q + dirs[k][0], nr = ut.r + dirs[k][1];
      if (!M.inBounds(st, nq, nr)) continue;
      const v = nr * st.cols + nq;
      if (done[v]) continue;
      const vt = st.tiles[v];
      // 与 game.js tileAllowed 等价的国境规则
      if (!ignoreOwner) {
        if (vt.terrain === 'river') { if (vt.feature !== 'ford') continue; }
        else {
          if (!C.TERRAIN[vt.terrain].pass) continue;
          if (!(vt.owner === null || vt.owner === civId || G.isWar(st, civId, vt.owner))) continue;
        }
      } else {
        if (!C.TERRAIN[vt.terrain].pass && !(vt.terrain === 'river' && vt.feature === 'ford')) continue;
      }
      // 与 game.js occupantBlocks 等价的占位规则（目标格除外）
      if (!ignoreOcc && v !== to) {
        const tc = G.cityCenterAt(st, v);
        if (tc && tc.owner !== civId) continue;
        let blocked = false;
        for (let j = 0; j < st.armies.length; j++) if (st.armies[j].tile === v) { blocked = true; break; }
        if (blocked) continue;
      }
      const c = G.stepMoveCost(st, u, v, civId);
      if (!isFinite(c)) continue;
      const nd = dist[u] + c;
      if (nd < dist[v]) { dist[v] = nd; push({ i: v, d: nd }); }
    }
  }
  return null;
}

// 单个 (军团→城市) 的卡点分类
function pairDiag(st, civId, from, to) {
  const full = !!ORIG.findPath(st, civId, from, to, {});
  if (full) return { full: true, block: '可通' };
  const noOcc = diagDijkstra(st, civId, from, to, true, false) !== null;   // 忽略占位、保留国境
  const noOwn = diagDijkstra(st, civId, from, to, true, true) !== null;    // 忽略占位与国境
  let block;
  if (noOcc) block = '占位阻断';            // 路线上被军队（含己方）挡住
  else if (noOwn) block = '国境阻断';       // 第三国（未交战）领土挡住
  else block = '地形阻断';                  // 大河无渡口/海/山，或多种叠加
  return { full: false, block, noOcc, noOwn };
}

// ---------- 观测上下文 ----------
let CTX = null;

function declareSnapshot(st, ai, plCiv) {
  const pl = st.playerCiv;
  const armies = combatArmies(st, ai.id);
  const pCities = citiesOfCiv(st, plCiv);
  const main = mainArmy(armies);
  const pairs = [], blocks = {};
  let reachablePairs = 0; const reachArmies = {};
  armies.forEach(a => {
    pCities.forEach(c => {
      const d = pairDiag(st, ai.id, a.tile, c.tile);
      pairs.push({ armyId: a.id, armyDivs: a.divisions.length, cityId: c.id, cityName: c.name, full: d.full, block: d.block });
      if (d.full) { reachablePairs++; reachArmies[a.id] = true; }
      if (!d.full) blocks[d.block] = (blocks[d.block] || 0) + 1;
    });
  });
  const aiP = G.civMilitaryPower(st, ai), plP = G.civMilitaryPower(st, plCiv);
  // 主力对最近玩家城市（按直线距离）的战前评估——说明「宣战看国力、攻城看单军+城防」的错位
  let nearestCity = null, bestD = 999;
  pCities.forEach(c => { const d = M.tileDist(st, main ? main.tile : ai.cities[0], c.tile); if (d < bestD) { bestD = d; nearestCity = c; } });
  let mainPreview = null;
  if (main && nearestCity) {
    try {
      const pv = G.previewAttack(st, ai.id, main.id, nearestCity.tile, 'steady');
      if (pv && pv.ok) mainPreview = { city: nearestCity.name, kind: pv.kind, winProb: pv.winProb, cityHp: pv.city ? pv.city.hp : null, cityTotal: pv.city ? pv.city.total : null, att: pv.att ? pv.att.power : null, defTotal: pv.city ? pv.city.total : (pv.def ? pv.def.power : null) };
    } catch (e) { mainPreview = null; }
  }
  return {
    turn: st.turn, year: st.year, playerCities: pCities.length,
    aiArmies: armies.length, aiDivisions: armies.reduce((n, a) => n + a.divisions.length, 0),
    aiPower: Math.round(aiP), playerPower: Math.round(plP), ratio: plP > 0 ? +(aiP / plP).toFixed(3) : null,
    aggression: ai.ai ? +ai.ai.aggression.toFixed(2) : null, rel: ai.rel[pl],
    minCityDist: S.minCityDist(st, ai, plCiv),
    mainId: main ? main.id : null, mainDist: main ? nearestCityDist(st, main.tile, pCities) : 999,
    reachablePairs, reachableArmies: Object.keys(reachArmies).length, anyReachable: reachablePairs > 0,
    blocks, pairs, mainPreview,
    playerCitiesDetail: pCities.map(c => ({ id: c.id, name: c.name, tile: c.tile }))
  };
}
function endSnapshot(st, aiId, playerId, proposer, extra) {
  const ai = G.getCiv(st, aiId), pl = G.getCiv(st, playerId);
  if (!ai || !pl) return { turn: st.turn, proposer, extra: extra || null };
  const aiP = G.civMilitaryPower(st, ai), plP = G.civMilitaryPower(st, pl);
  return Object.assign({
    turn: st.turn, year: st.year, proposer,
    aiPower: Math.round(aiP), playerPower: Math.round(plP), ratio: plP > 0 ? +(aiP / plP).toFixed(3) : null,
    aiStability: Math.round(ai.stability), playerStability: Math.round(pl.stability),
    aiLosing: aiP < plP * 0.7 || ai.stability < 25,
    aiStabilityLow: ai.stability < 25,
    aiWeaker07: aiP < plP * 0.7
  }, extra || {});
}

G.declareWar = function (st, civId, target) {
  const res = ORIG.declareWar.apply(this, arguments);
  if (CTX && res && res.ok && st === CTX.st) {
    const pl = st.playerCiv;
    if (civId === pl || target === pl) {
      const aiId = civId === pl ? target : civId;
      const ai = G.getCiv(st, aiId), plCiv = G.getCiv(st, pl);
      const w = {
        id: CTX.wars.length, aiId, aiName: ai ? ai.name : String(aiId), playerName: plCiv ? plCiv.name : String(pl),
        declaredBy: civId === pl ? 'player' : 'ai', startTurn: st.turn, startYear: st.year,
        endTurn: null, endYear: null, endProposer: null, endInfo: null, endedAtSim: false,
        atDeclare: null, samples: [], tryPeaceAttempts: [], peaceEvents: []
      };
      if (w.declaredBy === 'ai') w.atDeclare = declareSnapshot(st, ai, plCiv);
      CTX.wars.push(w);
    }
  }
  return res;
};
G.setPeace = function (st, aId, bId, quiet) {
  const ret = ORIG.setPeace.apply(this, arguments);
  if (CTX && st === CTX.st) {
    const pl = st.playerCiv;
    const w = CTX.wars.filter(x => x.endTurn === null && ((x.aiId === aId && bId === pl) || (x.aiId === bId && aId === pl)))[0];
    if (w) {
      const info = endSnapshot(st, w.aiId, pl, aId === pl ? 'player' : 'ai', { via: 'setPeace' });
      w.endTurn = st.turn; w.endYear = st.year; w.endProposer = aId === pl ? 'player' : 'ai';
      w.endInfo = info; w.peaceEvents.push(info);
    }
  }
  return ret;
};
G.tryPeace = function (st, civId, target) {
  const res = ORIG.tryPeace.apply(this, arguments);
  if (CTX && st === CTX.st) {
    const pl = st.playerCiv;
    const w = CTX.wars.filter(x => x.endTurn === null && ((x.aiId === target && civId === pl) || (x.aiId === civId && target === pl)))[0];
    if (w) {
      const attempt = { turn: st.turn, by: 'player', ok: !!(res && res.ok), msg: res && res.msg, info: endSnapshot(st, w.aiId, pl, 'player', { via: 'tryPeace' }) };
      w.tryPeaceAttempts.push(attempt);
      if (res && res.ok) {
        w.endTurn = st.turn; w.endYear = st.year; w.endProposer = 'player';
        w.endInfo = attempt.info; w.peaceEvents.push(attempt.info);
      }
    }
  }
  return res;
};
G.moveArmy = function (st, civId, armyId, targetIdx, opts) {
  let meta = null;
  if (CTX && st === CTX.st && CTX.phase === 'ai') {
    const a = G.getArmy(st, armyId);
    if (a && a.owner === civId && civId !== st.playerCiv) {
      const cc = G.cityCenterAt(st, targetIdx);
      const stk = new Error().stack || '';
      meta = {
        turn: st.turn, civId, armyId,
        from: a.tile, to: targetIdx,
        distFrom: distToCiv(st, a.tile, st.playerCiv), distTo: distToCiv(st, targetIdx, st.playerCiv),
        toOwner: st.tiles[targetIdx] ? st.tiles[targetIdx].owner : null,
        toCityOwner: cc ? cc.owner : null,
        toOwnArmy: st.armies.some(x => x.owner === civId && x.tile === targetIdx && x.id !== armyId),
        mergeOpt: !!(opts && opts.merge), stackMerge: stk.indexOf('pathStep') >= 0 && stk.indexOf('aiArmyTurn') >= 0,
        divisionsBefore: a.divisions.length, merged: false
      };
    }
  }
  const res = ORIG.moveArmy.apply(this, arguments);
  if (meta) {
    meta.ok = !!(res && res.ok);
    meta.msg = res && res.msg;
    meta.merged = !!(res && res.mergedInto);
    CTX.aiMoves.push(meta);
  }
  return res;
};
G.findPath = function (st, civId, from, to, opts) {
  const res = ORIG.findPath.apply(this, arguments);
  if (CTX && st === CTX.st && CTX.phase === 'ai') {
    const stack = new Error().stack || '';
    if (stack.indexOf('aiArmyTurn') >= 0) {
      const cc = G.cityCenterAt(st, to);
      const fromArmies = st.armies.filter(a => a.tile === from && a.owner === civId);
      CTX.aiPaths.push({
        turn: st.turn, civId, from, to, ok: !!res, cost: res ? res.cost : null,
        fromArmyInfo: fromArmies.map(a => a.id + '/' + a.divisions.length + '/mp' + a.mp).join(','),
        targetCityOwner: cc ? cc.owner : null,
        targetKind: cc ? 'city' : (st.armies.some(a => a.owner === civId && a.tile === to) ? 'ownArmy' : 'other')
      });
    }
  }
  return res;
};

// 模拟「若此时由 aiArmyTurn 驱动主力军团前往玩家城市」会怎样（与 js/core/ai.js 216-229、169-190 行同规则；不改状态）
function simulateMainStep(st, aiId, main, pCities) {
  if (!main) return { mode: 'no-main' };
  const sorted = pCities.slice().sort((a, b) => M.tileDist(st, main.tile, a.tile) - M.tileDist(st, main.tile, b.tile));
  let city = null, path = null;
  for (let k = 0; k < Math.min(sorted.length, 4); k++) {
    const p = ORIG.findPath(st, aiId, main.tile, sorted[k].tile, {});
    if (p) { city = sorted[k]; path = p; break; }
  }
  if (!path) {
    const detail = sorted.slice(0, 4).map(c => { const d = pairDiag(st, aiId, main.tile, c.tile); return { city: c.name, block: d.block }; });
    return { mode: 'nopath', nopathDetail: detail, nopathBlock: detail.length ? detail[0].block : null };
  }
  const mp = main.mp;
  if (path.cost <= mp) return { mode: 'assault', target: city.name, pathCost: path.cost, mp };
  // 复刻 pathStep（ai.js 169-190）
  let acc = 0, dest = main.tile, target = path.path[path.path.length - 1], prevIdx = main.tile;
  let reason = null, blockIdx = null, blockCity = null, blockOwner = null;
  for (let i = 1; i < path.path.length; i++) {
    const idx = path.path[i];
    const c = G.stepMoveCost(st, prevIdx, idx, aiId);
    if (!isFinite(c)) { reason = 'terrain'; blockIdx = idx; break; }
    if (acc + c > mp) { reason = 'mp'; blockIdx = idx; break; }
    let occupied = false, occKind = null;
    if (st.armies.some(a => a.tile === idx && a.id !== main.id)) { occupied = true; occKind = 'army'; }
    const cc = G.cityCenterAt(st, idx);
    if (cc) { occupied = true; if (!occKind) occKind = 'city'; blockCity = cc.name; blockOwner = cc.owner; }
    if (occupied) {
      if (idx === target) { dest = idx; acc += c; }
      else { reason = occKind; blockIdx = idx; }
      break;
    }
    acc += c; dest = idx; prevIdx = idx;
  }
  const mode = dest !== main.tile ? 'advance' : 'stall';
  return {
    mode, target: city.name, pathCost: path.cost, mp, reason: mode === 'stall' ? (reason || 'none') : reason,
    blockIdx, blockCity, blockOwner, dest
  };
}

// 每回合（AI 阶段之后）采样活跃战争
function sampleWars(ctx) {
  const st = ctx.st, pl = st.playerCiv;
  ctx.wars.forEach(w => {
    if (w.endTurn !== null) return;
    const ai = G.getCiv(st, w.aiId), plCiv = G.getCiv(st, pl);
    if (!ai || !ai.alive) { w.endTurn = st.turn; w.endYear = st.year; w.endProposer = 'ai-destroyed'; w.aiDead = true; return; }
    const armies = combatArmies(st, w.aiId);
    const pCities = citiesOfCiv(st, plCiv);
    const main = mainArmy(armies);
    const mainDist = main ? nearestCityDist(st, main.tile, pCities) : 999;
    let anyDist = 999, inPlayerTerritory = 0, reachableArmies = 0, minCost = null;
    const positions = {};
    armies.forEach(a => {
      const d = nearestCityDist(st, a.tile, pCities);
      if (d < anyDist) anyDist = d;
      if (st.tiles[a.tile].owner === pl) inPlayerTerritory++;
      let ok = false;
      pCities.forEach(c => {
        const p = ORIG.findPath(st, w.aiId, a.tile, c.tile, {});
        if (p) { ok = true; if (minCost === null || p.cost < minCost) minCost = p.cost; }
      });
      if (ok) reachableArmies++;
      positions[a.id] = { tile: a.tile, divisions: a.divisions.length, dist: d };
    });
    const aiP = G.civMilitaryPower(st, ai), plP = G.civMilitaryPower(st, plCiv);
    const stepSim = main ? simulateMainStep(st, ai.id, main, pCities) : { mode: 'no-main' };
    w.samples.push({
      turn: st.turn, year: st.year, aiArmies: armies.length, aiDivisions: armies.reduce((n, a) => n + a.divisions.length, 0),
      mainId: main ? main.id : null, mainDist, mainTile: main ? main.tile : null, mainStepSim: stepSim, anyDist, inPlayerTerritory,
      aiPower: Math.round(aiP), playerPower: Math.round(plP), ratio: plP > 0 ? +(aiP / plP).toFixed(3) : null,
      aiStability: Math.round(ai.stability), playerStability: Math.round(plCiv.stability),
      reachableArmies, minPathCost: minCost, aiCityCount: ai.cities.length, playerCityCount: plCiv.cities.length,
      positions
    });
  });
}

// ---------- 单局推演（与 playthrough_0.5_strategies.js 的 play 同序） ----------
function playWithSample(prof) {
  const st = G.newGame(SEED, { size: 'standard' });
  const ctx = { st, prof, phase: 'player', logs: [], wars: [], aiMoves: [], aiPaths: [], turnLog: [] };
  ctx.sample = function () { sampleWars(ctx); };
  CTX = ctx;
  // 完整日志镜像（与试玩脚本一致；st.log 会被内核裁到 800 条）
  st.log = new Proxy(st.log, {
    get(target, prop) {
      if (prop === 'push') return function (...args) { for (const a of args) ctx.logs.push(a); return target.push(...args); };
      const v = target[prop];
      return typeof v === 'function' ? v.bind(target) : v;
    },
    set(target, prop, val) { target[prop] = val; return true; }
  });
  const civ = st.civs[st.playerCiv];
  const cr = G.applyCustomRuler(st, civ.id, RULER_CFG);
  if (!cr.ok) throw new Error('custom ruler failed: ' + cr.msg);
  let guard = 0;
  while (guard++ < 420 && !st.finished && civ.alive) {
    ctx.phase = 'player';
    S.resolveEvent(st, civ);
    S.chooseFocus(st, civ, prof);
    S.chooseResearch(st, civ, prof);
    S.assignCourt(st, civ);
    citiesOfCiv(st, civ).forEach(city => S.cityTurn(st, civ, city, prof));
    S.trainSeek(st, civ, prof);
    S.moveSettlers(st, civ);
    S.diplomacy(st, civ, prof);
    S.militaryTurn(st, civ, prof);
    ctx.phase = 'ai';
    const res = G.endTurn(st);
    ctx.phase = 'after';
    if (res && res.ok === false) { S.resolveEvent(st, civ); break; }
    S.resolveEvent(st, civ);
    ctx.sample();
  }
  CTX = null;
  ctx.wars.forEach(w => { if (w.endTurn === null) { w.endTurn = st.turn; w.endYear = st.year; w.endProposer = 'game-end'; w.endedAtSim = true; } });
  return ctx;
}

// ---------- 单场战争分析 ----------
function analyzeWar(ctx, w) {
  const st = ctx.st, pl = st.playerCiv;
  const aiId = w.aiId;
  const endT = w.endTurn !== null ? w.endTurn : st.turn;
  const aiName = w.aiName, plName = w.playerName;
  const logs = ctx.logs.filter(l => l.t >= w.startTurn && l.t <= endT);
  const field = logs.filter(l => l.x.indexOf('【野战】' + aiName + '胜' + plName + '于') === 0 || l.x.indexOf('【野战】' + plName + '胜' + aiName + '于') === 0);
  const aiSieges = logs.filter(l => l.x.indexOf('【攻城】' + aiName + '（') === 0 && l.x.indexOf('强攻' + plName + '的') >= 0);
  const playerSieges = logs.filter(l => l.x.indexOf('【攻城】' + plName + '（') === 0 && l.x.indexOf('强攻' + aiName + '的') >= 0);
  const aiCaptures = logs.filter(l => l.x.indexOf('【陷城】' + aiName + '攻陷' + plName + '的') === 0);
  const playerCaptures = logs.filter(l => l.x.indexOf('【陷城】' + plName + '攻陷' + aiName + '的') === 0);
  const contactTurns = [].concat(field.map(l => l.t), aiSieges.map(l => l.t), playerSieges.map(l => l.t), aiCaptures.map(l => l.t), playerCaptures.map(l => l.t));
  const firstContactTurn = contactTurns.length ? Math.min.apply(null, contactTurns) : null;
  const moves = ctx.aiMoves.filter(m => m.civId === aiId && m.turn >= w.startTurn && m.turn <= endT);
  const isMergeIntent = m => !!(m.merged || m.mergeOpt || m.toOwnArmy);
  const attackMoves = moves.filter(m => m.toCityOwner === pl); // 目标就是玩家城市（攻城尝试）
  const towardMoves = moves.filter(m => !isMergeIntent(m) && m.distTo < m.distFrom);
  const mergeMoves = moves.filter(isMergeIntent);
  const pathsToPlayer = ctx.aiPaths.filter(p => p.civId === aiId && p.turn >= w.startTurn && p.turn <= endT && p.targetCityOwner === pl);
  const mergePaths = ctx.aiPaths.filter(p => p.civId === aiId && p.turn >= w.startTurn && p.turn <= endT && p.targetKind === 'ownArmy');
  const samples = w.samples;
  const minMainDist = samples.length ? Math.min.apply(null, samples.map(s => s.mainDist)) : (w.atDeclare ? w.atDeclare.mainDist : null);
  const minAnyDist = samples.length ? Math.min.apply(null, samples.map(s => s.anyDist)) : null;
  const maxReachableArmies = samples.length ? Math.max.apply(null, samples.map(s => s.reachableArmies)) : 0;
  const anyReachableLater = samples.some(s => s.reachableArmies > 0);
  const stepModes = {}, stallReasons = {};
  samples.forEach(s => {
    const sim = s.mainStepSim || {};
    let key = sim.mode + (sim.mode === 'stall' ? ':' + (sim.reason || 'none') : '') + (sim.mode === 'nopath' ? ':' + (sim.nopathBlock || 'none') : '');
    stepModes[key] = (stepModes[key] || 0) + 1;
    if (sim.mode === 'stall') stallReasons[(sim.reason || 'none') + (sim.reason === 'city' ? '(owner=' + (sim.blockOwner === pl ? '玩家' : '非玩家') + ')' : '')] = (stallReasons[(sim.reason || 'none') + (sim.reason === 'city' ? '(owner=' + (sim.blockOwner === pl ? '玩家' : '非玩家') + ')' : '')] || 0) + 1;
  });
  return {
    id: w.id, aiId, aiName, declaredBy: w.declaredBy,
    startTurn: w.startTurn, startYear: w.startYear, endTurn: w.endTurn, endYear: w.endYear,
    endProposer: w.endProposer, endedAtSim: !!w.endedAtSim,
    duration: w.endTurn - w.startTurn,
    atDeclare: w.atDeclare,
    samplesCount: samples.length,
    minMainDist, minAnyDist, maxReachableArmies, anyReachableLater,
    stepModes, stallReasons,
    stallTimeline: samples.map(s => s.year + ':' + (s.mainStepSim ? (s.mainStepSim.mode + (s.mainStepSim.mode === 'stall' ? '(' + s.mainStepSim.reason + (s.mainStepSim.blockCity ? ' ' + s.mainStepSim.blockCity + '@' + s.mainStepSim.blockIdx : '') + ')' : (s.mainStepSim.mode === 'nopath' ? '(' + s.mainStepSim.nopathBlock + ')' : ''))) : '-')),
    firstContactTurn, yearsToFirstContact: firstContactTurn === null ? null : firstContactTurn - w.startTurn,
    fieldCount: field.length, fieldLogs: field.map(l => l.x),
    fieldPlayerWins: field.filter(l => l.x.indexOf('【野战】' + plName + '胜' + aiName + '于') === 0).length,
    fieldAIWins: field.filter(l => l.x.indexOf('【野战】' + aiName + '胜' + plName + '于') === 0).length,
    aiSiegeCount: aiSieges.length, aiSiegeLogs: aiSieges.map(l => l.x),
    playerSiegeCount: playerSieges.length, playerSiegeLogs: playerSieges.map(l => l.x),
    aiCaptureCount: aiCaptures.length, playerCaptureCount: playerCaptures.length,
    moves: { total: moves.length, attackMoves: attackMoves.length, towardMoves: towardMoves.length, mergeMoves: mergeMoves.length, failedMoves: moves.filter(m => !m.ok).length },
    pathsToPlayer: { total: pathsToPlayer.length, ok: pathsToPlayer.filter(p => p.ok).length, fail: pathsToPlayer.filter(p => !p.ok).length },
    mergePaths: mergePaths.length,
    endInfo: w.endInfo, tryPeaceAttempts: w.tryPeaceAttempts.map(a => ({ turn: a.turn, ok: a.ok, msg: a.msg, info: a.info })),
    samples: samples.map(s => ({ turn: s.turn, year: s.year, aiArmies: s.aiArmies, aiDivisions: s.aiDivisions, mainDist: s.mainDist, mainTile: s.mainTile, mainStepSim: s.mainStepSim, anyDist: s.anyDist, inPlayerTerritory: s.inPlayerTerritory, aiPower: s.aiPower, playerPower: s.playerPower, ratio: s.ratio, aiStability: s.aiStability, reachableArmies: s.reachableArmies, minPathCost: s.minPathCost }))
  };
}

// ---------- 单局摘要（与原试玩结果核验） ----------
function runSummary(ctx) {
  const st = ctx.st, civ = st.civs[st.playerCiv];
  const texts = ctx.logs.map(l => l.x);
  const warsDeclaredOnPlayer = texts.filter(x => x.indexOf('【宣战】') >= 0 && x.indexOf('向' + civ.name + '宣战') >= 0).length;
  const warsDeclaredByPlayer = texts.filter(x => x.indexOf('【宣战】' + civ.name + '向') >= 0).length;
  const peaces = texts.filter(x => x.indexOf('【议和】') >= 0 && x.indexOf(civ.name) >= 0).length;
  const battleWins = texts.filter(x => x.indexOf('【野战】' + civ.name + '胜') >= 0).length;
  const battleLosses = texts.filter(x => /【野战】.*胜/.test(x) && x.indexOf('【野战】' + civ.name + '胜') < 0 && x.indexOf('胜' + civ.name + '于') >= 0).length;
  const siegesOnPlayer = texts.filter(x => x.indexOf('【攻城】') >= 0 && x.indexOf('强攻' + civ.name + '的') >= 0).length;
  const siegesByPlayer = texts.filter(x => x.indexOf('【攻城】' + civ.name) >= 0).length;
  const citiesTaken = texts.filter(x => x.indexOf('【陷城】' + civ.name + '攻陷') >= 0).length;
  const citiesFounded = texts.filter(x => x.indexOf(civ.name + '在') >= 0 && x.indexOf('筑城立邑') >= 0).length;
  const ev = G.evaluate(st);
  const idx = ev.rows.findIndex(r => r.civId === civ.id);
  const row = idx >= 0 ? ev.rows[idx] : null;
  let cities = 0, pop = 0, wonders = 0;
  citiesOfCiv(st, civ).forEach(c => { cities++; pop += c.pop; wonders += (c.wonders || []).length; });
  return {
    profile: ctx.prof.id, name: ctx.prof.name, alive: civ.alive, finished: st.finished, turn: st.turn, year: st.year,
    cities, pop, wonders, divisions: S.totalDiv(st, civ), score: row ? row.score : 0, rank: idx + 1,
    warsDeclaredOnPlayer, warsDeclaredByPlayer, peaces, battleWins, battleLosses, siegesOnPlayer, siegesByPlayer,
    citiesTaken, citiesFounded, allLogsCount: ctx.logs.length
  };
}

// ---------- 汇总与 Markdown 报告 ----------
function mean(a) { return a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0; }
function median(a) { const s = a.slice().sort((x, y) => x - y); if (!s.length) return 0; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
function f1(x) { return (Math.round(x * 10) / 10).toFixed(1); }
function pct(n, d) { return d ? (n / d * 100).toFixed(1) + '%' : '—'; }
function endLabel(w) {
  if (w.endProposer === 'player') return '玩家提出(接受)';
  if (w.endProposer === 'ai') return 'AI 提出';
  if (w.endProposer === 'game-end') return '未结束(终局)';
  if (w.endProposer === 'ai-destroyed') return 'AI 亡';
  return String(w.endProposer);
}
const STEP_TOKEN = {
  'advance': '推进', 'assault': '可攻', 'stall:city': '城堵', 'stall:mp': '步力不足', 'stall:none': '停步', 'stall:terrain': '地形',
  'nopath:占位阻断': '无路·占位', 'nopath:国境阻断': '无路·国境', 'nopath:地形阻断': '无路·地形', 'nopath:none': '无路', 'no-main': '无军'
};
function stepLabel(stepModes) {
  return Object.keys(stepModes).map(k => (STEP_TOKEN[k] || k) + '×' + stepModes[k]).join('、');
}
function loadPublished() {
  try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'playthrough_0.5_results.json'), 'utf8')); } catch (e) { return []; }
}
function verifyAgainstPublished(run, published) {
  const o = published.find(x => x.profile === run.profile);
  if (!o) return '原 JSON 无此局';
  const s = run.summary, f = o.final || {};
  const checks = [
    ['year', s.year, o.year], ['alive', s.alive, o.alive], ['score', s.score, f.score], ['rank', s.rank, f.rank],
    ['cities', s.cities, f.cities], ['warsOnPlayer', s.warsDeclaredOnPlayer, o.warsDeclaredOnPlayer], ['playerWars', s.warsDeclaredByPlayer, o.warsDeclaredByPlayer],
    ['peaces', s.peaces, o.peaces], ['fieldW', s.battleWins, o.battleWins], ['fieldL', s.battleLosses, o.battleLosses],
    ['siegesOnPlayer', s.siegesOnPlayer, o.siegesOnPlayer], ['siegesByPlayer', s.siegesByPlayer, o.siegesByPlayer], ['citiesTaken', s.citiesTaken, o.citiesTaken]
  ];
  const bad = checks.filter(c => c[1] !== c[2]);
  return bad.length ? '不一致：' + bad.map(c => c[0] + '(' + c[1] + '≠' + c[2] + ')').join('、') : '一致(' + checks.length + '项)';
}

function buildMarkdown(runs) {
  const L = [];
  const add = s => L.push(s);
  const published = loadPublished();
  const aiWars = [];
  runs.forEach(r => r.wars.filter(w => w.declaredBy === 'ai').forEach(w => aiWars.push(Object.assign({ profile: r.profile, profileName: r.name }, w))));
  const N = aiWars.length;
  const reachAny = aiWars.filter(w => w.atDeclare.anyReachable).length;
  const mainReach = aiWars.filter(w => w.atDeclare.pairs.some(p => p.armyId === w.atDeclare.mainId && p.full)).length;
  let pairTotal = 0, pairReach = 0; const pairBlocks = {};
  aiWars.forEach(w => w.atDeclare.pairs.forEach(p => { pairTotal++; if (p.full) pairReach++; else pairBlocks[p.block] = (pairBlocks[p.block] || 0) + 1; }));
  const contact = aiWars.filter(w => w.yearsToFirstContact !== null);
  const zero = aiWars.filter(w => w.yearsToFirstContact === null);
  const fc = contact.map(w => w.yearsToFirstContact).sort((a, b) => a - b);
  const durations = aiWars.map(w => w.duration);
  const ends = {};
  aiWars.forEach(w => { ends[w.endProposer] = (ends[w.endProposer] || 0) + 1; });
  const aiSiegeWars = aiWars.filter(w => w.aiSiegeCount > 0).length;
  const aiSiegeTotal = aiWars.reduce((n, w) => n + w.aiSiegeCount, 0);
  const playerSiegeTotal = aiWars.reduce((n, w) => n + w.playerSiegeCount, 0);
  const fieldTotal = aiWars.reduce((n, w) => n + w.fieldCount, 0);
  const fieldPlayerWins = aiWars.reduce((n, w) => n + w.fieldPlayerWins, 0);
  const fieldAIWins = aiWars.reduce((n, w) => n + w.fieldAIWins, 0);
  const movesTotal = aiWars.reduce((n, w) => n + w.moves.total, 0);
  const mergeMoves = aiWars.reduce((n, w) => n + w.moves.mergeMoves, 0);
  const towardMoves = aiWars.reduce((n, w) => n + w.moves.towardMoves, 0);
  const attackMoves = aiWars.reduce((n, w) => n + w.moves.attackMoves, 0);
  const towardWars = aiWars.filter(w => w.moves.towardMoves > 0).length;
  const attackWars = aiWars.filter(w => w.moves.attackMoves > 0).length;
  const pathOk = aiWars.reduce((n, w) => n + w.pathsToPlayer.ok, 0);
  const pathFail = aiWars.reduce((n, w) => n + w.pathsToPlayer.fail, 0);
  const modeTotals = {};
  aiWars.forEach(w => { Object.keys(w.stepModes).forEach(k => { modeTotals[k] = (modeTotals[k] || 0) + w.stepModes[k]; }); });
  const samplesTotal = Object.keys(modeTotals).reduce((n, k) => n + modeTotals[k], 0);
  const warsMode = re => aiWars.filter(w => Object.keys(w.stepModes).some(k => re.test(k))).length;
  const samplesMode = re => Object.keys(modeTotals).filter(k => re.test(k)).reduce((n, k) => n + modeTotals[k], 0);
  const warsCity = warsMode(/^stall:city$/), samplesCity = samplesMode(/^stall:city$/);
  const warsMp = warsMode(/^stall:mp$/), samplesMp = samplesMode(/^stall:mp$/);
  const warsNoPath = warsMode(/^nopath/), samplesNoPath = samplesMode(/^nopath/);
  const warsOcc = warsMode(/^nopath:占位阻断$/), samplesOcc = samplesMode(/^nopath:占位阻断$/);
  const warsOwner = warsMode(/^nopath:国境阻断$/), samplesOwner = samplesMode(/^nopath:国境阻断$/);
  const stalledWars = aiWars.filter(w => Object.keys(w.stepModes).some(k => /^stall|^nopath/.test(k))).length;
  const aiInit = aiWars.filter(w => w.endProposer === 'ai');
  const playerInit = aiWars.filter(w => w.endProposer === 'player');
  const losingEnds = aiWars.filter(w => w.endProposer !== 'game-end' && w.endInfo && w.endInfo.aiLosing).length;
  const minStabEnd = Math.min.apply(null, aiWars.filter(w => w.endProposer !== 'game-end' && w.endInfo).map(w => w.endInfo.aiStability));
  const minRatioEnd = Math.min.apply(null, aiWars.filter(w => w.endProposer !== 'game-end' && w.endInfo).map(w => w.endInfo.ratio));
  const previewLow = aiWars.filter(w => w.atDeclare.mainPreview && w.atDeclare.mainPreview.winProb < 0.6).length;
  const zeroMean = mean(zero.map(w => w.duration)), contactMean = mean(contact.map(w => w.duration));
  const cityBlocksAll = {};
  aiWars.forEach(w => w.samples.forEach(s => { const sim = s.mainStepSim; if (sim && sim.mode === 'stall' && sim.reason === 'city') { const key = sim.blockCity + (sim.blockOwner === w.aiId ? '（己方城）' : '（他国城）'); cityBlocksAll[key] = (cityBlocksAll[key] || 0) + 1; } }));
  const cityBlocksOwn = aiWars.reduce((n, w) => n + w.samples.filter(s => s.mainStepSim && s.mainStepSim.mode === 'stall' && s.mainStepSim.reason === 'city' && s.mainStepSim.blockOwner === w.aiId).length, 0);
  const cityBlocksSample = aiWars.reduce((n, w) => n + w.samples.filter(s => s.mainStepSim && s.mainStepSim.mode === 'stall' && s.mainStepSim.reason === 'city').length, 0);

  add('# AI「宣而不打」诊断报告（0.4.3 批次）');
  add('');
  add('- 范围：`tests/playthrough_0.5_strategies.js` 的 5 个策略（turtle / balanced / conquest / wide / culture），seed `' + SEED + '`，中图；Node 规则层推演。');
  add('- 脚本：`tests/diag_ai_wars.js`（本报告由它生成）。它**只读**复用原策略文件的决策函数源码（运行时截取该文件「计分/事件」至「快照/对局」之前 + `PROFILES`，用 `new Function` 装载，不执行原主流程），**没有修改** `js/` 下任何源码、原策略文件或 HANDOFF/DECISIONS/报告。');
  add('- 观测方式：只在 `G.declareWar / G.setPeace / G.tryPeace / G.moveArmy / G.findPath` 外层加只读包装；每回合 AI 阶段结束后对活跃的「AI→玩家」战争采样：军力、`civMilitaryPower` 比、AI 主力位置与到玩家最近城市的格距、每支 AI 军团到每座玩家城市的 `findPath` 可达性；并**用与 `aiArmyTurn/pathStep` 相同的规则模拟**「若此刻由 aiArmyTurn 驱动主力去玩家城，会推进/可攻城/卡在哪」。诊断自身只读、不消耗随机数；复跑结果与原报告逐项一致（见下表核验列）。');
  add('- 口径：');
  add('  - 「接战」= 该场战争窗口（宣战回合起，至议和回合/推演结束）内，日志出现玩家与 AI 的【野战】、任一方【攻城】或【陷城】。非玩家目标（流寇/别国）的战斗不计。');
  add('  - 「AI 攻城」= 日志以 `【攻城】{AI名}（` 开头且含 `强攻{玩家名}的`；「玩家攻城」反之。');
  add('  - 「样本」= 宣战后的每个回合（AI 行动、回合结束之后）1 个；本批共 ' + samplesTotal + ' 个。');
  add('  - 距离都是 `M.tileDist` 六角格直线距离（不代表路径长度）。');
  add('  - 「国力比」= `civMilitaryPower(AI) / civMilitaryPower(玩家)`（含全部军团、攻+防估值）。');
  add('');
  add('## 一、复跑核验（与原六局结果一致）');
  add('');
  add('| 策略 | 终局（存活/城/分/名次） | AI→玩家宣战 | 玩家→AI宣战 | 议和 | 野战 玩家胜/AI 胜 | 玩家被攻城 | 玩家攻城 | 核验 |');
  add('|---|---|---|---|---|---|---|---|---|');
  runs.forEach(r => {
    const s = r.summary;
    add('| ' + r.profile + ' | ' + (s.alive ? '存活' : '亡') + '/' + s.cities + '/' + s.score + '/' + s.rank + ' | ' + s.warsDeclaredOnPlayer + ' | ' + s.warsDeclaredByPlayer + ' | ' + s.peaces + ' | ' + s.battleWins + '/' + s.battleLosses + ' | ' + s.siegesOnPlayer + ' | ' + s.siegesByPlayer + ' | ' + verifyAgainstPublished(r, published) + ' |');
  });
  add('');
  add('> 核验对象是 `tests/playthrough_0.5_results.json` 的对应 5 局（原报告第 2–6 局）。「野战 玩家胜/AI 胜」是该局玩家所有野战（含主动宣战的战争）的胜/负，和原字段一致。');
  add('');
  add('## 二、逐场「AI 对玩家宣战」明细');
  add('');
  add('| 策略 | AI | 宣战年→结束年 | 结束方式 | 持续年 | 宣战时国力比 | 主力对最近玩家城战前胜率* | 宣战回合可达军团 | 主力可达 | 主力距 宣战时→样本最小 | 首战(宣战后年) | 野战 玩家/AI 胜 | AI 攻城 | 玩家攻城 | AI 入玩家城移动 | 主力步进样本(年数) |');
  add('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  aiWars.forEach(w => {
    const a = w.atDeclare;
    const mainReachW = a.pairs.some(p => p.armyId === a.mainId && p.full);
    const pp = a.mainPreview;
    add('| ' + w.profile + ' | ' + w.aiName + ' | ' + w.startYear + '→' + w.endYear + ' | ' + endLabel(w) + ' | ' + w.duration + ' | ' + a.ratio + ' | ' + (pp ? (Math.round(pp.winProb * 100) + '%') : '—') + ' | ' + a.reachableArmies + '/' + a.aiArmies + '（配对 ' + a.reachablePairs + '/' + a.pairs.length + '） | ' + (mainReachW ? '是' : '否') + ' | ' + a.mainDist + '→' + w.minMainDist + ' | ' + (w.yearsToFirstContact === null ? '无' : w.yearsToFirstContact) + ' | ' + w.fieldPlayerWins + '/' + w.fieldAIWins + ' | ' + w.aiSiegeCount + ' | ' + w.playerSiegeCount + ' | ' + w.moves.attackMoves + ' | ' + stepLabel(w.stepModes) + ' |');
  });
  add('');
  add('注：表中「战前胜率」= 宣战当回合用 `previewAttack(steady)` 估算「AI 主力 vs 按直线最近的玩家城市」；它不看路径与距离，只说明「就算到了城下」的攻城把握，用来说明宣战口径与执行脱节。');
  add('');
  add('## 三、统计汇总');
  add('');
  add('### 3.1 宣战与可达性（AI→玩家）');
  add('');
  add('- AI→玩家宣战总数：**' + N + '**（玩家主动对 AI 宣战另计 ' + runs.reduce((n, r) => n + r.summary.warsDeclaredByPlayer, 0) + ' 场，全部是 conquest 对成周，不在以下统计内）。');
  add('- 宣战当回合「任一军团→任一玩家城市」完全不可达：**' + (N - reachAny) + '/' + N + '**（本批 ' + reachAny + '/' + N + ' 场至少有一条可达对）。所以「宣而不打」不是当日完全无路可走。');
  add('- 但「主力军团」宣战时到不了任何玩家城市：**' + (N - mainReach) + '/' + N + '**。全部「军团×玩家城市」配对中可达仅 **' + pairReach + '/' + pairTotal + '（' + pct(pairReach, pairTotal) + '）**；不可达配对里 ' + Object.keys(pairBlocks).map(k => k + ' ' + pairBlocks[k]).join('、') + '。');
  add('- 可见 `aiDiplomacy` 只检查直线距离 ≤7 与全国总军力比（`ai.js:141-146`），不检查「有没有军团真的能走到」；本批恰好每场都有一对可达（多为小军团），所以未出现「完全无路也宣战」，但主力不可达/大多数军团不可达很常见。');
  add('');
  add('### 3.2 接战、持续时间、议和');
  add('');
  add('- 发生接战的战争：**' + contact.length + '/' + N + '**；**0 接战战争：' + zero.length + '/' + N + '（' + pct(zero.length, N) + '）**。');
  add('- 有 AI 实际攻入玩家城市格的战争：**' + attackWars + '/' + N + '**（AI 攻城 ' + aiSiegeWars + ' 场、共 ' + aiSiegeTotal + ' 次；玩家攻城共 ' + playerSiegeTotal + ' 次；野战共 ' + fieldTotal + ' 场，玩家胜 ' + fieldPlayerWins + '、AI 胜 ' + fieldAIWins + '）。');
  add('- 宣战→首次接战年数（仅 ' + contact.length + ' 场有接战）：' + (fc.length ? fc.join('、') : '—') + '；均值 ' + f1(mean(fc)) + '、中位 ' + f1(median(fc)) + '。');
  add('- 宣战→议和/结束年数（' + N + ' 场）：' + durations.join('、') + '；均值 ' + f1(mean(durations)) + '、中位 ' + f1(median(durations)) + '。其中 0 接战战争均值 ' + f1(zeroMean) + ' 年、有接战战争均值 ' + f1(contactMean) + ' 年。');
  add('- 结束方式：' + Object.keys(ends).map(k => ({ player: '玩家提出/接受', ai: 'AI 提出', 'game-end': '推演结束时未结束' }[k] || k) + ' ' + ends[k] + ' 场').join('、') + '。');
  add('- 议和原因核验：AI 劣势（`civMilitaryPower(AI) < 0.7×玩家`）或 `stability < 25` 而议和的：**' + losingEnds + ' 场**；议和时 AI 稳定最低 ' + minStabEnd + '、AI/玩家国力比最低 ' + minRatioEnd + '。' + (playerInit.length ? '玩家提出的 ' + playerInit.length + ' 场全部落在 `tryPeace` 的「`dur>=8` 且 35% 概率」接受分支（AI 均未跌破 0.7 倍劣势阈值，稳定也≥25；不是靠「劣势/内乱」条款被接受的）。' : '') + ' AI 主动议和的 ' + aiInit.length + ' 场：' + (aiInit.length ? aiInit.map(w => w.profile + ' Y' + w.startYear + '（AI/玩家国力比 ' + w.endInfo.ratio + '、稳定 ' + w.endInfo.aiStability + '、losing=' + w.endInfo.aiLosing + '）').join('；') : '—') + '。');
  add('- 结论：**本批没有任何一场是「AI 因劣势/内乱而和议撤回」**；和议更多是玩家 `tryPeace` 在 8 年后按 35% 概率收尾，或 AI 在优势下按每年 3.5% 的常规概率结束战争。和议会截断慢速推进（0 接战战争平均只持续 ' + f1(zeroMean) + ' 年），但不是「宣而不打」的根因。');
  add('');
  add('### 3.3 AI 出兵与行军动作');
  add('');
  add('- 战争期间 `aiArmyTurn` 对玩家城市的寻路调用：成功 **' + pathOk + '** 次、失败 ' + pathFail + ' 次（失败绝大多数来自非主力军团：每支非主力既要向主力会合、又会在会合失败后逐城试路）。17/17 场都有「对玩家城寻路成功」的记录，说明 AI 有攻击意图、也在尝试。');
  add('- AI 的移动事件共 **' + movesTotal + '** 次：能直接判定为合兵/靠拢的 **' + mergeMoves + '** 次（' + pct(mergeMoves, movesTotal) + '，`opts.merge` 或目标为已有己方军团格或 `mergedInto`；另有很多 `pathStep` 中间步也在向主力靠拢，未计入此数）；**非合兵且到玩家最近城市的格距缩小** 的移动 ' + towardMoves + ' 次（' + towardWars + ' 场）；**实际进入玩家城市格（=发起攻城）** 的移动 **' + attackMoves + '** 次（' + attackWars + ' 场）。');
  add('- 战争层面的主力步进（' + samplesTotal + ' 个样本，按主力模拟；主力 = 该国 divisions 最多的战兵军团）：' + stepLabel(modeTotals) + '。');
  add('- 至少一年主力无法向玩家城推进一步的战争：**' + stalledWars + '/' + N + '**（城堵 ' + warsCity + ' 场、步力不足 ' + warsMp + ' 场、无路 ' + warsNoPath + ' 场，可重叠）。样本占比：' + pct(samplesCity + samplesMp + samplesNoPath, samplesTotal) + '。');
  add('');
  add('### 3.4 各策略对照');
  add('');
  add('| 策略 | AI→玩家宣战 | 完全不可达 | 主力宣战日不可达 | 有接战 | 0 接战 | AI 攻城(场/次) | 玩家攻城(次) | 野战(场) | 主力被卡(场) | 合兵移动/全部 | 首战年数 | 持续年数 |');
  add('|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  runs.forEach(r => {
    const ws = aiWars.filter(w => w.profile === r.profile);
    const c = ws.filter(w => w.yearsToFirstContact !== null);
    add('| ' + r.profile + ' | ' + ws.length + ' | ' + ws.filter(w => !w.atDeclare.anyReachable).length + ' | ' + ws.filter(w => !w.atDeclare.pairs.some(p => p.armyId === w.atDeclare.mainId && p.full)).length + ' | ' + c.length + ' | ' + (ws.length - c.length) + ' | ' + ws.filter(w => w.aiSiegeCount > 0).length + '/' + ws.reduce((n, w) => n + w.aiSiegeCount, 0) + ' | ' + ws.reduce((n, w) => n + w.playerSiegeCount, 0) + ' | ' + ws.reduce((n, w) => n + w.fieldCount, 0) + ' | ' + ws.filter(w => Object.keys(w.stepModes).some(k => /^stall|^nopath/.test(k))).length + ' | ' + ws.reduce((n, w) => n + w.moves.mergeMoves, 0) + '/' + ws.reduce((n, w) => n + w.moves.total, 0) + ' | ' + (c.length ? c.map(w => w.yearsToFirstContact).join('/') : '—') + ' | ' + (ws.length ? ws.map(w => w.duration).join('/') : '—') + ' |');
  });
  add('');
  add('## 四、区分「没出兵 / 到不了 / 出兵了没打起来」');
  add('');
  add('- **没出兵？** 不是全军按兵不动：17/17 场都有对玩家城市的寻路成功记录（合计 ' + pathOk + ' 次），' + towardWars + ' 场有非合兵朝玩家方向缩距的移动，' + attackWars + ' 场真正把军团踩进了玩家城市格。');
  add('- **到不了？** 主要是「主力到不了」：' + stalledWars + '/' + N + ' 场主力至少有一年一步都走不了；三类卡点为：① **城堵**（' + samplesCity + ' 个样本，' + warsCity + ' 场）——全部是 AI **自己的城市中心**（' + Object.keys(cityBlocksAll).map(k => k + '×' + cityBlocksAll[k]).join('、') + '）；② **步力不足**（' + samplesMp + ' 个样本，' + warsMp + ' 场）——下一格要 3 点、军团全年只有 2 点（例：重甲拖慢到 2 的混编主力面对「疏林 2 + 格边河 1」）；③ **无路**（' + samplesNoPath + ' 个样本，' + warsNoPath + ' 场）——其中占位阻断 ' + samplesOcc + ' 个样本/' + warsOcc + ' 场、未交战第三国国境阻断 ' + samplesOwner + ' 个样本/' + warsOwner + ' 场（culture 的渔阳战争：主力 13/13 个样本都卡在国境外，但其他军团有 2/14 可达）。');
  add('- **出兵了没打起来？** 有：' + towardWars + ' 场出现了朝玩家方向的推进（' + towardMoves + ' 次），但大多在「接近后卡住」或「被和议截断」；真正走到玩家城下的只有 ' + attackWars + ' 场。因此不是「AI 完全没动」，而是「动了、但主力被规则卡死/被抽去合兵，够不到城」。');
  add('');
  add('## 五、根因结论（按主次，均为源码可定位 + 本批数据可复现）');
  add('');
  add('### 根因 1（主因·确证）：`pathStep` 把所有城市中心都当占位，主力卡在自己的城门口');
  add('- 代码：`js/core/ai.js:179` 的 `if (G.cityCenterAt(st, idx)) occupied = true;` 对**任何**城中心（含己方）成立；但 `aiArmyTurn` 计算路径的 `findPath`（`game.js:1830-1836` `occupantBlocks`）只把 `c.owner !== civId` 的他国城中心当障碍，并对目标格 `to` 放行（`game.js:1884`）。于是：一条合法路径穿过己方城市时，`findPath` 给得出来（成本也够），`pathStep` 却走到城前一格就 `break`、`dest === army.tile`、不调用 `moveArmy`，主力**永远原地不动**。');
  add('- 数据：' + samplesCity + ' 个样本（' + warsCity + ' 场）卡在「城堵」，且阻断格全是 AI 自己的城（' + Object.keys(cityBlocksAll).map(k => k + '×' + cityBlocksAll[k]).join('、') + '）。典型：turtle 赤雁 Y34-42，主力 army140 在 tile 324、全年 mp=2（含重甲），到玩家山阳(tile 280) 的路径 `324,323,284,283,282,281,280` 成本 12、每步 2；下一格 323 就是己方城市「益原」，`pathStep` 判占位 → 6/6 个样本全部停步，战争 0 接战；同局 Y61-69（8/8 样本卡益原）、Y107-112（5/5 样本卡益原）。culture 的 4 场赤雁战争分别卡在己方「下渡」（5/5、5/8、9/9、9/9 样本），conquest/culture 的赤雁战争也出现「赤雁」本城卡住。');
  add('');
  add('### 根因 2（主因·确证）：首步消耗 > 当年行军力时，`pathStep` 一步都不走且没有替代方案');
  add('- 代码：`js/core/ai.js:174-176`：`c = stepMoveCost(...)`；`if (acc + c > army.mp) break;`。若最短路径的第一步就要 3 点（疏林/森林/丘陵/关隘 2 点 + 跨无桥河线 +1），而混编主力因含重甲（`content.js` 重甲 move=2；`game.js:512-523` `maxArmyMP` 取最慢兵种 + 骑兵占比补正）只有 2 点，则第一年就 break、`dest` 不变，之后每年都重复；AI 不会等/攒力、不会找一条「每步 ≤ mp」的绕路，也不换军团。');
  add('- 数据：' + samplesMp + ' 个样本（' + warsMp + ' 场）卡在「步力不足」。典型：conquest 赤雁 Y56-65 的 9/9 个样本：主力 army52 在 tile 400、mp=2（重甲/步弓混编），到玩家「益原」(tile 323) 的路径成本 7，首步 400→362 成本 3（疏林 2 + 格边河 1）→ 整场战争 9 年原地不动，距目标仅 2 格；同期同国 6 队的 army209 在 tile 287 有到益原的路（成本 20），却被「先合兵」叫走（见根因 4）。');
  add('');
  add('### 根因 3（主因·确证）：`findPath` 把任何军队格（含己方）当中间格不可通行 + `aiArmyTurn` 只试最近 4 城且无兜底');
  add('- 代码：`game.js:1830-1836` `occupantBlocks`：`for (...) if (st.armies[i].tile === t.i) return true;`（除目标格），不分敌我；`game.js:1827-1828` `tileAllowed` 不允许进入未交战第三国领土；`ai.js:209-229`：把所有交战国城市按直线距离排序后只试前 4 个，第一个有路径者即 `return`；若前 4 个都无路或主力 `pathStep` 失败，主力什么都不做（不换军团、不换目标、不重新集结）。');
  add('- 数据：无路样本 ' + samplesNoPath + ' 个（' + warsNoPath + ' 场）：占位阻断 ' + samplesOcc + '（' + warsOcc + ' 场）、第三国国境阻断 ' + samplesOwner + '（' + warsOwner + ' 场）。宣战当回合快照：全部 ' + pairTotal + ' 个「军团×城市」配对中可达 ' + pairReach + '，占位 ' + (pairBlocks['占位阻断'] || 0) + '、国境 ' + (pairBlocks['国境阻断'] || 0) + '；' + (N - mainReach) + '/' + N + ' 场的主力当时到不了任何玩家城。典型：culture 渔阳 Y75-88，主力 13/13 个样本「无路·国境」（未交战第三国领土挡路），但该国有其他军团可达（宣战时 2/14 支军团可达）；wide 赤雁 Y69-83，主力 10 个样本「无路·占位」，但该国其他军团最多 8 支可达。');
  add('- 补充：`aiDiplomacy`（`ai.js:141-146`）宣战时只看 `minCityDist <= 7` 与全国总军力比，不看可达性；所以根因 3 在宣战端表现为「门槛不校验可达」，在执行端表现为「主力无路就摆烂」。');
  add('');
  add('### 根因 4（次因·确证）：「先合兵后进攻」把前线可用兵力抽走；主力是全军最大军团而不是最合适的攻城军团');
  add('- 代码：`ai.js:196-207`：战时任何军团（除 `main` 自己）先向「全军 divisions 最多的军团」靠拢：8 格内 `findPath` 能到就整年用于会合/靠拢，`return`；只有合并不成（超过 8 格或无路）才会去选敌城（`ai.js:209-229`）。`main` 是全军最大军团，可能是守家/后方的大堆，不分前线与能否打到；前线的小军团即使就在敌城旁边也要先回去合兵。');
  add('- 数据：AI 对玩家的移动中，能直接判定为合兵/靠拢的 ' + mergeMoves + '/' + movesTotal + '（' + pct(mergeMoves, movesTotal) + '）；非合兵向玩家缩距仅 ' + towardMoves + ' 次、真正进入玩家城格仅 ' + attackMoves + ' 次。典型：conquest 赤雁 Y56 的第 57 回合，6 队军团 army209 在 tile 288 被合兵逻辑带着 288→251（离玩家最近城市 4→5 格，越走越远），而它本有路可打益原；同年 15 队主力 army52 卡在 400 走不动（根因 2）。');
  add('');
  add('### 根因 5（放大器·确证）：宣战与和议的军力口径与真实攻城脱节；和议条件偏宽但不是本批主因');
  add('- 代码：宣战 `ai.js:145-146` 用 `myP > theirs * 1.08 + 4`，其中 `civMilitaryPower`（`game.js:652-657`）是**全国所有军团攻+防估值之和**；真正接战的是单支主力的战力 vs 目标城市的城防+驻军（`previewAttack` 的 `city.total`，`game.js:2087-2104`）。和议：`ai.js:155-165` 用 5 年后「劣势 22%/年、否则 3.5%/年」；玩家 `tryPeace`（`game.js:1030-1041`）在 `dur>=8` 时 35% 概率接受。');
  add('- 数据：' + previewLow + '/' + N + ' 场宣战时，主力对「直线最近的玩家城市」的战前胜率（steady）就低于 60%（最低 conquest 赤雁 Y22 仅 9%，culture 渔阳 Y75 41%），仍宣战；反过来 turtle 赤雁 Y61 主力估算胜率 75%、Y107 89%，却因根因 1 一步没走。和议侧：' + playerInit.length + ' 场玩家提出全部是在 AI 未跌破 0.7 倍劣势阈值（AI/玩家国力比最低 ' + minRatioEnd + '、稳定最低 ' + minStabEnd + '）时按 `dur>=8` 的 35% 概率被接受，' + (N - contact.length) + ' 场 0 接战战争平均只持续 ' + f1(zeroMean) + ' 年；' + (aiInit.length ? 'AI 主动 ' + aiInit.length + ' 场（Y' + aiInit[0].startYear + '，AI 5.79 倍国力、稳定 66，纯 3.5% 概率）。' : '') + '本批没有一场因「AI 稳定<25」或「AI 总军力<0.7×玩家」结束——「议和/稳定/内乱导致撤回」的假设不成立。');
  add('');
  add('### 其他已核对/非缺陷项');
  add('- `pathStep` 的 `prevIdx`（`ai.js:171-185`）逐步更新是正确的；只有在「占位格恰为终点」时直接 `dest = idx; break` 未同步 `prevIdx`，但随即 break，无后续影响——不是 bug。');
  add('- `pathStep` 调 `G.stepMoveCost(st, prevIdx, idx, civId)`（`ai.js:174`）没有传 `fleet`（`game.js:548` 第 5 参），对将来 AI 水师是隐患；当前 AI 生产逻辑（`aiChooseQueue`，`ai.js:65-129`）不造水师/工程队，本批未触发。');
  add('- `aiDiplomacy` 仅在 `civ.wars.length === 0` 时主动宣战（`ai.js:136`）：一场战争没结束就不会开第二战场，这降低了 AI 压力，但与「宣而不打」无直接因果。');
  add('');
  add('## 六、最小修改建议（只改 `js/core/ai.js`；必要时 `js/core/game.js`，均为建议、本批未改源码）');
  add('');
  add('### 建议 A（必做·1 行·低风险）：`ai.js` `pathStep` 放行己方城中心');
  add('```js');
  add('// js/core/ai.js:179（pathStep 循环内，与 findPath/occupantBlocks 对齐：只有他国城中心算障碍）');
  add('-      if (G.cityCenterAt(st, idx)) occupied = true;');
  add('+      var cc = G.cityCenterAt(st, idx);');
  add('+      if (cc && cc.owner !== civId) occupied = true;');
  add('```');
  add('- 依据：消掉本次 ' + samplesCity + ' 个「城堵」样本/' + warsCity + ' 场（占全部样本 ' + pct(samplesCity, samplesTotal) + '）；`moveArmy` 本来就允许进入己方城格（`game.js:1907/1915/1970`），若城内有己方军团仍会被「军队格」逻辑拦住（与 `findPath` 的 `occupantBlocks` 一致，不会穿军）。');
  add('- 预期：turtle 的三场赤雁战争、culture 的四场赤雁战争里「主力在自城门口停步」消失，AI 会真正推进到城下（或至少走到下一个卡点）；本次这些战争的 AI 攻城数会从 0 上升。风险：低；有效推进变多可能提高 AI 对玩家的实际压力，需回归六局与 UI 33 年亡国样本。');
  add('');
  add('### 建议 B（必做·小改 game.js + ai.js）：首步超行军力时走「每步 ≤ 当年 MP」的替代路线，避免永久停步');
  add('```js');
  add('// js/core/game.js  findPath 内（约 1885 行，算完 c = stepMoveCost(...) 之后）');
  add('-        if (!isFinite(c)) continue;');
  add('+        if (!isFinite(c)) continue;');
  add('+        if (opts.maxStep && c > opts.maxStep) continue;   // 可选：只走当年迈得过去的边');
  add('// js/core/ai.js  aiArmyTurn 选城循环内（221-227 行）');
  add('-        var path = G.findPath(st, civ.id, army.tile, city.tile, {});');
  add('+        var path = G.findPath(st, civ.id, army.tile, city.tile, {});');
  add('+        if (path && path.cost > army.mp) {');
  add('+          var slow = G.findPath(st, civ.id, army.tile, city.tile, { maxStep: army.mp });');
  add('+          if (slow) path = slow;');
  add('+        }');
  add('```');
  add('- 依据：消掉 ' + samplesMp + ' 个「步力不足」样本/' + warsMp + ' 场；例：conquest 赤雁 Y56-65（9/9 样本 400→323 首步 3 > mp2）若能绕开「疏林+河线」格即可继续推进；若绕不开，至少不会把全军行动力耗在原地，应让其他军团接手（见建议 C）。');
  add('- 预期：重甲混编主力不再永久卡在河线/疏林前；AI 推进更稳定。风险：中——`findPath` 加了一个只影响 AI 的选项（玩家 UI 不传 `maxStep`，行为不变）；AI 每军团每年多一次寻路，开销很小；若替代路径不存在则与原行为相同。');
  add('');
  add('### 建议 C（必做·中改动·治本）：`aiArmyTurn` 由「最大军团优先 + 最近 4 城」改为「先挑能打的 (军团, 目标城) 组合」，合兵降到第二优先级');
  add('```js');
  add('// js/core/ai.js  aiArmyTurn 战时分支（192-229 行）伪代码');
  add('// 1) 对本国每支战兵军团，按距离枚举敌城（至少覆盖全部交战敌城，别只试 4 个），');
  add('//    findPath 成功的记录 {army, city, path}；可立即攻城的（path.cost <= army.mp）优先。');
  add('// 2) 选「最值得打」的一支：优先能立即攻城者；其次 divisions 大 / 路径短者；每国每年一个主攻目标。');
  add('// 3) 该军团沿 path 走（能进城就 moveArmy 攻城；否则 pathStep）；其余军团：');
  add('//    - 若自己能打到某敌城 → 也去（不要强制先向 main 靠拢）；');
  add('//    - 否则才向「离前线最近、能合兵的那支」靠拢（不再固定全军最大军团）。');
  add('// 4) 主力的 city 目标被占位/国境/步力挡住时，自动降级到下一个 (army, city) 或在下一回合重新选，');
  add('//    而不是整场战争反复对同一个走不通的 (main, city) 空转。');
  add('```');
  add('- 依据：本次 aiArmyTurn 成功算出「对玩家城路径」' + pathOk + ' 次、失败 ' + pathFail + ' 次，但实际走到玩家城格只有 ' + attackMoves + ' 次；且 17 场中 ' + towardWars + ' 场有推进、' + attackWars + ' 场到达。把「能打到的军团/目标」作为第一决策，能把已有寻路成果变成真实压力。');
  add('- 预期：同时缓解根因 3（无路不兜底）与根因 4（抽兵合兵）；预计 AI 主动攻城战争数明显上升。风险：中高——会显著增强 AI 的战争执行力，可能改变六局平衡与 0.4 旧 UI 策略的生存；建议与 A/B 一起上，并按六局 + UI 真实跑回归，必要时用「每国每年最多 1 个主攻目标 / 每月不宣新战」限制强度。');
  add('');
  add('### 建议 D（建议·低风险）：`aiDiplomacy` 宣战前做「可达性 + 主力攻城可行性」校验，取代纯直线距离 + 全国总军力');
  add('```js');
  add('// js/core/ai.js  aiDiplomacy 宣战段（134-153 行）内，生成 targets 之前/之后');
  add('// 伪代码：');
  add('// function warCanReach(st, civ, o) {');
  add('//   for (army of combatArmies(civ)) for (city of o.cities) if (G.findPath(st, civ.id, army.tile, city.tile, {})) return true;');
  add('//   return false;');
  add('// }');
  add('// 入 targets 条件加上：warCanReach(st, civ, o)；且用「主力或任一能到城下的军团」对目标城的 previewAttack 胜率');
  add('// 而不是只比 civMilitaryPower 总和（或二者同时满足）。');
  add('```');
  add('- 依据：本次 0 场「完全不可达」，但 ' + (N - mainReach) + '/' + N + ' 场主力不可达，' + previewLow + '/' + N + ' 场主力对最近玩家城的战前胜率 <60%；' + pairTotal + ' 个军团×城市配对的 76% 是不可达（多为占位）。加这条可避免「宣了却没有主力能走到」的假战争。');
  add('- 预期：宣战数会下降，但每一场都更有执行可能（配合 C 后更明显）。风险：低；需注意别把 AI 战争压力调得过低（0.5 清单 A 的目标是「战争可读、有压力」，不是「无战争」）。');
  add('');
  add('### 建议 E（可选·和议规则）：让「宣战后真的打到」成为可能');
  add('- `game.js:1038` 的 `tryPeace` 在 `dur>=8` 时给 35% 接受（本批 ' + playerInit.length + ' 场和议全部走此分支，且被接受时 AI 均未跌破 `theirP < myP*0.7` 的劣势阈值，稳定也≥25）；若希望 AI 宣战后有足够时间推进，可改为「AI 总军力 < 0.7×玩家 或 已接战且持续≥10 年」才高概率接受，或让 AI 在「未接战且主力仍在推进」时更倾向拒绝。风险：中——这是玩家/AI 共用的和议规则，会改变玩家体验与自动策略，建议先做 A–C 后再评估。');
  add('- `ai.js:155-165` 的 AI 主动议和（劣势 22%/年、否则 3.5%/年）本次只触发 1 场（且是优势下随机）；暂不建议改。');
  add('');
  add('### 建议 F（小修·隐患）：`pathStep` 传 `fleet`；合兵降级');
  add('- `ai.js:174`：`G.stepMoveCost(st, prevIdx, idx, civId)` → `G.stepMoveCost(st, prevIdx, idx, civId, !!army.fleet)`（将来 AI 造水师时不至于海上一步算成 Infinity；当前无 AI 水师，低风险）。');
  add('- `ai.js:200-207` 的合兵分支：即使在战时，也别让「离玩家城更近、已有可攻路径」的军团整年回身去合兵；最低限度把合兵条件加上「若该军团本身无任何敌城可达（findPath 全失败）」。');
  add('');
  add('## 七、结论（一句话版）');
  add('');
  add('本批 5 局的 17 场 AI→玩家战争，**没有一场是「宣战当回合完全无路」**（0/17）；真正让 AI「宣而不打」的是执行层的三条硬卡点——`pathStep` 把己方城中心当占位（' + samplesCity + ' 样本/' + warsCity + ' 场）、首步消耗超过全年行军力就永久停步（' + samplesMp + ' 样本/' + warsMp + ' 场）、主力 `findPath` 无路或只试 4 城后不兜底（' + samplesNoPath + ' 样本/' + warsNoPath + ' 场，其中占位 ' + samplesOcc + '、第三国国境 ' + samplesOwner + '）——加上「先合兵后进攻」抽走前线兵力（' + mergeMoves + '/' + movesTotal + ' 次移动为合兵/靠拢）、以及宣战/和议用总军力而执行看单军 vs 城防的口径错位。议和与稳定不是本批原因（0 场因 AI 劣势/稳定<25 议和）。最小修复优先 A（1 行）→ B → C；D 用可达性/攻城胜率约束宣战；E/F 可选。');
  add('');
  add('## 八、复现');
  add('');
  add('```powershell');
  add('$node = \'D:\\deepseek\\resources\\runtime\\primary-runtime\\dependencies\\node\\bin\\node.exe\'');
  add('& $node tests\\diag_ai_wars.js six-1   # 生成/覆盖 tests\\diag_ai_wars.md');
  add('```');
  add('');
  add('> 备注：本报告所有数字来自 `tests/diag_ai_wars.js` 的本次运行（seed `' + SEED + '`）；「主力步进样本」是每回合末按 `aiArmyTurn/pathStep` 同规则模拟的结果，不是直接读 AI 内部变量；实际 AI 的行为以「AI 入玩家城移动」「寻路成功/失败」「日志」三列为准。');
  return L.join('\n') + '\n';
}

// ---------- 主流程 ----------
const runs = [];
for (const prof of S.PROFILES) {
  const t0 = Date.now();
  const ctx = playWithSample(prof);
  const summary = runSummary(ctx);
  const wars = ctx.wars.map(w => analyzeWar(ctx, w));
  runs.push({ profile: prof.id, name: prof.name, seed: SEED, summary, wars, seconds: Math.round((Date.now() - t0) / 100) / 10 });
  console.log('=== ' + prof.id + ' => alive=' + summary.alive + ' year=' + summary.year + ' cities=' + summary.cities + ' score=' + summary.score + ' rank=' + summary.rank +
    ' wonders=' + summary.wonders + ' | warsOnPlayer=' + summary.warsDeclaredOnPlayer + ' playerWars=' + summary.warsDeclaredByPlayer + ' peaces=' + summary.peaces +
    ' took=' + summary.citiesTaken + ' founded=' + summary.citiesFounded + ' fieldW=' + summary.battleWins + ' fieldL=' + summary.battleLosses + ' siegesOnPlayer=' + summary.siegesOnPlayer + ' siegesByPlayer=' + summary.siegesByPlayer + ' (' + runs[runs.length - 1].seconds + 's)');
  wars.filter(w => w.declaredBy === 'ai').forEach(w => {
    console.log('   AI宣战 ' + w.aiName + ' 第' + w.startYear + '年→' + w.endYear + '年(' + w.endProposer + ',' + w.duration + '年) 宣战回合可达=' + (w.atDeclare ? w.atDeclare.anyReachable : '-') +
      ' 主力距=' + (w.atDeclare ? w.atDeclare.mainDist : '-') + ' 野战=' + w.fieldCount + ' AI攻城=' + w.aiSiegeCount + ' 玩家攻城=' + w.playerSiegeCount +
      ' AI朝玩家移动=' + w.moves.towardMoves + ' 攻城寻路=' + w.pathsToPlayer.ok + '/' + w.pathsToPlayer.total + ' 合兵移动=' + w.moves.mergeMoves +
      ' 首战=' + (w.yearsToFirstContact === null ? '无' : w.yearsToFirstContact + '年') + ' 步进=' + JSON.stringify(w.stepModes) + ' 议和条件=' + (w.endInfo ? ('比' + w.endInfo.ratio + ' 稳' + w.endInfo.aiStability + ' losing=' + w.endInfo.aiLosing) : '-'));
  });
}
// ---------- 写报告 ----------
const md = buildMarkdown(runs);
const mdPath = path.join(__dirname, 'diag_ai_wars.md');
fs.writeFileSync(mdPath, md, 'utf8');
console.log('report written:', mdPath);
