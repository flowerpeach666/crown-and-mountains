// 0.5 六局对照中的第 2–6 局：五种不同策略的自动试玩（Node 规则层驱动，同一 seed 便于对照）
// 用法：node tests/playthrough_0.5_strategies.js [seed]
// 输出：tests/playthrough_0.5_results.json + 控制台摘要；不改游戏代码。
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

// ---------- 计分/事件 ----------
function val(eff) {
  if (!eff) return 0;
  return (eff.gold || 0) * 0.4 + (eff.manpower || 0) * 0.3 + (eff.prestige || 0) * 0.8 + (eff.stability || 0) * 1.2 +
    (eff.sci || 0) * 0.5 + (eff.culture || 0) * 0.8 + (eff.courtOpinion || 0) * 0.4 + (eff.relationsAll || 0) * 0.3 + (eff.addCourtier ? 15 : 0);
}
function resolveEvent(st, civ) {
  if (!st.pendingEvent) return;
  const ev = C.EVENT_BY_ID[st.pendingEvent]; if (!ev) { st.pendingEvent = null; return; }
  const r = G.getRuler(st, civ), rs = G.charStats(st, r);
  let best = 0, bv = -1e9;
  ev.choices.forEach((c, i) => {
    let v;
    if (c.stat) { const p = Math.max(0.08, Math.min(0.92, 0.40 + (rs[c.stat] - c.dc) * 0.055)); v = p * val(c.success && c.success.effects) + (1 - p) * val(c.failure && c.failure.effects); }
    else v = val(c.effects);
    if (v > bv) { bv = v; best = i; }
  });
  G.resolveEventChoice(st, civ, best);
}

// 0.5.0 新弹窗在规则层的等价回应：宣战通报（可紧急征召）、索贡要求、求和提案。
// 真实 UI 局必须回应这些弹窗；旧套件忽略它们，会让 50 局存活率偏乐观。
function respondDiplomacy(st, civ, prof, stat) {
  while (st.warAlerts && st.warAlerts.length) {
    st.warAlerts.shift();
    stat.warAlertsSeen++;
    if (civ.gold >= 60) {
      const lr = G.emergencyLevy(st, civ);
      if (lr && lr.ok) stat.levies++;
    }
  }
  while (st.tributeDemands && st.tributeDemands.length) {
    const d = st.tributeDemands[0];
    const accept = prof.warMode !== 'conquer' && civ.gold >= d.amount + 40;
    const tr = G.answerTribute(st, d.from, accept);
    if (tr && tr.ok) {
      if (accept) stat.tributesAccepted++; else stat.tributesRejected++;
    } else {
      // 国库不足 / 对象消失：按拒绝收尾，避免数组卡住
      G.answerTribute(st, d.from, false);
      stat.tributesRejected++;
    }
  }
  while (st.peaceOffers && st.peaceOffers.length) {
    const o = st.peaceOffers[0];
    const f = G.getCiv(st, o.civ);
    if (!f) { st.peaceOffers.shift(); continue; }
    const me = G.civMilitaryPower(st, civ), th = G.civMilitaryPower(st, f);
    const accept = prof.warMode === 'conquer' ? (me < th * 0.65 || civ.stability < 25) : (o.tribute <= 0 || civ.gold >= o.tribute + 40);
    const pr = G.answerPeaceOffer(st, o.civ, accept);
    if (pr && pr.ok) {
      if (accept) stat.peacesAccepted++; else stat.peacesRejected++;
    } else {
      G.answerPeaceOffer(st, o.civ, false);
      stat.peacesRejected++;
    }
  }
}

// ---------- 通用工具 ----------
function citiesOf(st, civ) { return civ.cities.map(id => G.getCity(st, id)).filter(Boolean); }
function standing(st, civ) { return st.armies.filter(a => a.owner === civ.id && !a.settler && !a.engineer && a.divisions.length > 0); }
function totalDiv(st, civ) { return standing(st, civ).reduce((n, a) => n + a.divisions.length, 0); }
function queuedDiv(st, civ) {
  let n = 0;
  citiesOf(st, civ).forEach(c => c.queue.forEach(q => { if (q.kind === 'division') { const t = st.templates[q.tplId]; if (t) n += LC.deriveTemplate(t.comp).count; } }));
  return n;
}
function queuedSettlers(st, civ) { let n = 0; citiesOf(st, civ).forEach(c => c.queue.forEach(q => { if (q.kind === 'settler') n++; })); return n; }
function minCityDist(st, a, b) {
  let best = 999;
  citiesOf(st, a).forEach(x => citiesOf(st, b).forEach(y => { const d = M.tileDist(st, x.tile, y.tile); if (d < best) best = d; }));
  return best;
}
function tplsOf(st, civ) { return civ.templates.map(id => st.templates[id]).filter(t => t && G.templateAvailable(st, civ, t)); }
function pickTpl(st, civ, prof) {
  const scored = tplsOf(st, civ).map(t => {
    const d = LC.deriveTemplate(t.comp);
    const cost = Math.max(1, d.gold * 0.8 + d.manpower * 0.5);
    let sc;
    if (prof.id === 'turtle') sc = d.def / cost;
    else if (prof.id === 'conquest') sc = (d.atk * 1.15 + d.def) / cost;
    else if (prof.id === 'wide') sc = -(d.gold * 0.6 + d.manpower * 0.4);
    else sc = (d.atk + d.def) / cost;
    return { t, sc };
  });
  scored.sort((a, b) => b.sc - a.sc);
  return scored.length ? scored[0].t : null;
}

// ---------- 国策 / 科技 ----------
function scoreTech(t, pref) {
  const m = t.mods || {};
  const u = t.unlock || [];
  if (pref === 'defense') return -(t.cost * 0.5) + (m.armyDefPct || 0) * 260 + (m.cityDefPct || 0) * 260 + (m.armyAtkPct || 0) * 40 + (m.prodPct || 0) * 60 + (m.goldPct || 0) * 40 + (u.indexOf('walls') >= 0 ? 14 : 0) + (u.indexOf('barracks') >= 0 ? 10 : 0);
  if (pref === 'military') return -(t.cost * 0.5) + (m.armyAtkPct || 0) * 240 + (m.armyDefPct || 0) * 120 + (m.siegePct || 0) * 220 + (u.indexOf('heavy') >= 0 || u.indexOf('cavalry') >= 0 ? 16 : 0) + (m.prodPct || 0) * 40;
  if (pref === 'culture') return -(t.cost * 0.5) + ((m.sciPct || 0) + (m.culturePct || 0)) * 260 + (u.indexOf('library') >= 0 || u.indexOf('university') >= 0 ? 16 : 0);
  if (pref === 'economy') return -(t.cost * 0.5) + ((m.goldPct || 0) + (m.prodPct || 0) + (m.foodPct || 0) + (m.growthPct || 0)) * 240 + (m.goldPct || 0) * 60;
  return -(t.cost * 0.8) + ((m.armyAtkPct || 0) + (m.armyDefPct || 0) + (m.goldPct || 0) + (m.prodPct || 0) + (m.foodPct || 0)) * 120 + ((m.sciPct || 0) + (m.culturePct || 0)) * 80;
}
function chooseFocus(st, civ, prof) {
  if (civ.focus) return;
  // 已解锁的风味国策优先（三国风味只能选一条）
  const fb = G.flavorBranchesFor(st, civ);
  for (let i = 0; i < fb.length; i++) {
    for (let j = 0; j < fb[i].nodes.length; j++) {
      const n = fb[i].nodes[j];
      if (G.focusState(st, civ, n) === 'available') { if (G.startFocus(st, civ, n.id).ok) return; break; }
    }
  }
  for (let bi = 0; bi < prof.focusOrder.length; bi++) {
    const b = C.FOCUS_BRANCHES.find(x => x.id === prof.focusOrder[bi]);
    if (!b) continue;
    const avail = b.nodes.filter(n => G.focusState(st, civ, n) === 'available');
    if (!avail.length) continue;
    let pick = avail[0];
    for (let k = 0; k < (prof.preferNodes || []).length; k++) {
      const hit = avail.find(n => n.id === prof.preferNodes[k]);
      if (hit) { pick = hit; break; }
    }
    if (G.startFocus(st, civ, pick.id).ok) return;
  }
}
function chooseResearch(st, civ, prof) {
  if (civ.research) return;
  const ts = C.TECHS.filter(t => G.techAvailable(civ, t));
  if (!ts.length) return;
  ts.sort((a, b) => scoreTech(b, prof.techPref) - scoreTech(a, prof.techPref));
  G.startResearch(st, civ, ts[0].id);
}

// ---------- 朝堂 ----------
function assignCourt(st, civ) {
  const court = G.getCourtiers(st, civ).filter(c => c.age >= 16);
  const used = {};
  C.OFFICE_IDS.forEach(oid => {
    const holder = court.filter(c => c.office === oid)[0];
    if (holder) { used[holder.id] = 1; return; }
    const cands = court.filter(c => !used[c.id] && !c.armyId && !c.office && !c.governs);
    if (!cands.length) return;
    const stat = C.OFFICES[oid].stat;
    cands.sort((a, b) => G.charStats(st, b)[stat] - G.charStats(st, a)[stat]);
    if (G.charStats(st, cands[0])[stat] >= 5) { G.assignChar(st, civ, cands[0].id, { type: 'office', id: oid }); used[cands[0].id] = 1; }
  });
  const armies = st.armies.filter(a => a.owner === civ.id && !a.settler).sort((a, b) => b.divisions.length - a.divisions.length);
  armies.forEach(a => {
    if (a.leaderId) { const lc = G.getChar(st, a.leaderId); if (lc) used[lc.id] = 1; return; }
    const cands = court.filter(c => !used[c.id] && c.age >= 16 && !c.office && !c.armyId && !c.governs);
    if (!cands.length) return;
    cands.sort((x, y) => G.charStats(st, y).martial - G.charStats(st, x).martial);
    G.assignChar(st, civ, cands[0].id, { type: 'army', id: a.id }); used[cands[0].id] = 1;
  });
  citiesOf(st, civ).filter(c => !c.governorId).forEach(c => {
    const cands = court.filter(x => !used[x.id] && x.age >= 16 && !x.office && !x.armyId && !x.governs);
    if (!cands.length) return;
    cands.sort((x, y) => { const a = G.charStats(st, x), b = G.charStats(st, y); return (b.stewardship + b.charisma * 0.5) - (a.stewardship + a.charisma * 0.5); });
    G.assignChar(st, civ, cands[0].id, { type: 'post', id: c.id }); used[cands[0].id] = 1;
  });
  court.forEach(c => {
    if (used[c.id] || c.office || c.armyId || c.governs || c.task) return;
    const s = G.charStats(st, c); let task;
    if (s.stewardship >= s.intrigue && s.stewardship >= s.charisma) task = s.stewardship >= 7 ? 'works' : 'trade';
    else if (s.intrigue >= s.charisma) task = 'study'; else task = 'pacify';
    if (G.assignChar(st, civ, c.id, { type: 'task', id: task }).ok) used[c.id] = 1;
  });
}
function bestStat(ch) { const s = ch.stats || {}; return Math.max(s.martial || 0, s.intrigue || 0, s.stewardship || 0, s.charisma || 0, s.prowess || 0); }
function trainSeek(st, civ, prof) {
  const r = G.getRuler(st, civ);
  if (r && civ.gold >= prof.trainGold && r.trainedTurn !== st.turn) G.trainChar(st, civ, r.id);
  let n = 0;
  G.getCourtiers(st, civ).filter(c => c.age >= 16 && c.age <= 48 && c.trainedTurn !== st.turn && !c.prisonerOf)
    .sort((a, b) => bestStat(b) - bestStat(a))
    .forEach(c => { if (n < 2 && civ.gold >= prof.trainGold + 20) { if (G.trainChar(st, civ, c.id).ok) n++; } });
  if (civ.gold >= prof.seekGold) G.seekTalent(st, civ.id);
}

// ---------- 拓荒队 ----------
function moveSettlers(st, civ) {
  const settlers = st.armies.filter(a => a.owner === civ.id && a.settler && !a.engineer);
  settlers.forEach(a => {
    if (!G.getArmy(st, a.id)) return;
    if (G.canFoundCity(st, civ.id, a.tile)) { G.foundCity(st, civ, a); return; }
    if (a.mp <= 0) return;
    const sites = [];
    for (let i = 0; i < st.tiles.length; i++) {
      if (G.canFoundCity(st, civ.id, i) && !st.armies.some(x => x.tile === i)) sites.push(i);
    }
    if (!sites.length) return;
    sites.sort((x, y) => M.tileDist(st, a.tile, x) - M.tileDist(st, a.tile, y));
    for (let si = 0; si < Math.min(6, sites.length); si++) {
      const p = G.findPath(st, civ.id, a.tile, sites[si], { settler: true }); if (!p || p.path.length < 2) continue;
      let acc = 0, last = -1;
      for (let k = 1; k < p.path.length; k++) { const c = G.stepMoveCost(st, p.path[k - 1], p.path[k], civ.id); if (!isFinite(c) || acc + c > a.mp) break; acc += c; last = k; }
      if (last < 0) continue;
      const rr = G.moveArmy(st, civ.id, a.id, p.path[last]); if (!rr.ok) continue;
      const na = G.getArmy(st, a.id); if (na && G.canFoundCity(st, civ.id, na.tile)) G.foundCity(st, civ, na);
      return;
    }
  });
}

// ---------- 城市营造 ----------
function tryWonder(st, civ, city, prof) {
  const ws = C.WONDERS.filter(w => G.wonderBuildable(st, civ, city, w).ok && civ.gold >= w.gold + prof.wonderReserve);
  if (!ws.length) return false;
  ws.sort((a, b) => (a.gold + a.cost * 0.1) - (b.gold + b.cost * 0.1));
  return G.queueWonder(st, civ, city.id, ws[0].id).ok;
}
function cityTurn(st, civ, city, prof) {
  if (!city || city.owner !== civ.id || city.kind === 'town' || city.queue.length) return;
  const hasB = b => city.buildings.indexOf(b) >= 0;
  const tpl = pickTpl(st, civ, prof); const td = tpl ? LC.deriveTemplate(tpl.comp) : null;
  const divNow = totalDiv(st, civ) + queuedDiv(st, civ);
  const cities = citiesOf(st, civ);
  const setts = st.armies.filter(a => a.owner === civ.id && a.settler && !a.engineer).length + queuedSettlers(st, civ);
  function buildOrder(list) {
    for (let i = 0; i < list.length; i++) {
      if (hasB(list[i])) continue;
      if (G.queueBuilding(st, civ, city.id, list[i]).ok) return true;
    }
    return false;
  }
  function recruit(reserve) {
    if (!tpl || !td) return false;
    if (civ.gold < td.gold + reserve || civ.manpower < td.manpower) return false;
    const inc = G.civIncome(st, civ);
    if (inc.gold - td.upkeep < -2 && civ.gold < 90) return false;
    return G.queueDivision(st, civ, city.id, tpl.id).ok;
  }
  switch (prof.id) {
    case 'turtle':
      if (!hasB('walls') && buildOrder(['walls'])) return;
      if (divNow < cities.length * 8 + 3 && recruit(prof.goldReserve)) return;
      if (buildOrder(['barracks', 'market', 'granary', 'workshop', 'library', 'temple', 'aqueduct', 'courthouse', 'university', 'guildhall', 'bank', 'port'])) return;
      if (divNow < cities.length * prof.hardCapPerCity && recruit(0)) return; // 0.4.3：兜底征募设上限，避免无限增兵
      break;
    case 'balanced':
      if (!hasB('walls') && buildOrder(['walls'])) return;
      if (divNow < cities.length * 4 + 2 && recruit(prof.goldReserve)) return;
      if (setts + cities.length < prof.maxCities && city.pop >= 4 && civ.gold >= 18 + 15) { if (G.queueSettler(st, civ, city.id).ok) return; }
      if (cities.length >= 2 && tryWonder(st, civ, city, prof)) return;
      if (buildOrder(['market', 'granary', 'workshop', 'library', 'temple', 'barracks', 'aqueduct', 'courthouse', 'university', 'guildhall', 'bank', 'port'])) return;
      if (divNow < cities.length * prof.hardCapPerCity && recruit(0)) return; // 0.4.3：兜底征募设上限，避免无限增兵
      break;
    case 'conquest':
      if (divNow < cities.length * 7 + 3 && recruit(prof.goldReserve)) return;
      if (setts + cities.length < prof.maxCities && city.pop >= 4 && civ.gold >= 18 + 30) { if (G.queueSettler(st, civ, city.id).ok) return; }
      if (buildOrder(['barracks', 'workshop', 'market', 'granary', 'walls', 'aqueduct', 'courthouse', 'library', 'temple', 'university', 'guildhall', 'bank', 'port'])) return;
      if (divNow < cities.length * prof.hardCapPerCity && recruit(0)) return; // 0.4.3：兜底征募设上限，避免无限增兵
      break;
    case 'wide':
      if (setts + cities.length < prof.maxCities && city.pop >= 3 && civ.gold >= 18) { if (G.queueSettler(st, civ, city.id).ok) return; }
      if (!hasB('walls') && buildOrder(['walls'])) return;
      if (divNow < cities.length * 2 + 1 && recruit(prof.goldReserve)) return;
      if (buildOrder(['granary', 'market', 'workshop', 'barracks', 'library', 'temple', 'aqueduct', 'courthouse', 'guildhall', 'university', 'bank', 'port'])) return;
      if (divNow < cities.length * prof.hardCapPerCity && recruit(0)) return; // 0.4.3：兜底征募设上限，避免无限增兵
      break;
    case 'culture':
      if (!hasB('walls') && buildOrder(['walls'])) return;
      if (divNow < cities.length * 3 + 2 && recruit(prof.goldReserve)) return;
      if (setts + cities.length < prof.maxCities && city.pop >= 4 && civ.gold >= 18 + 25) { if (G.queueSettler(st, civ, city.id).ok) return; }
      if (tryWonder(st, civ, city, prof)) return;
      if (buildOrder(['library', 'temple', 'market', 'granary', 'workshop', 'university', 'barracks', 'aqueduct', 'courthouse', 'guildhall', 'bank', 'port'])) return;
      if (divNow < cities.length * prof.hardCapPerCity && recruit(0)) return; // 0.4.3：兜底征募设上限，避免无限增兵
      break;
  }
}

// ---------- 外交 ----------
function diplomacy(st, civ, prof) {
  civ.wars.slice().forEach(eid => {
    const e = st.civs[eid]; if (!e || !e.alive) return;
    const since = (civ.warSince && civ.warSince[eid]) || st.turn;
    const dur = st.turn - since;
    const myP = G.civMilitaryPower(st, civ), theirP = G.civMilitaryPower(st, e);
    const losing = myP < theirP * 0.65 || civ.stability < 24;
    if (dur >= 6 && (losing || dur >= 12)) G.tryPeace(st, civ.id, eid);
  });
  if (prof.warMode === 'conquer' && civ.wars.length === 0 && st.turn >= prof.warStartTurn) {
    if (totalDiv(st, civ) < prof.minDivToWar) return;
    const myP = G.civMilitaryPower(st, civ);
    const cands = st.civs.filter(o => o.alive && o.id !== civ.id).map(o => ({
      o, d: minCityDist(st, civ, o), p: G.civMilitaryPower(st, o)
    })).filter(x => x.d <= prof.warRange && myP > x.p * prof.warRatio + 6);
    if (!cands.length) return;
    cands.sort((a, b) => (a.p / a.d) - (b.p / b.d));
    G.declareWar(st, civ.id, cands[0].o.id);
  }
}

// ---------- 军事 ----------
function pickTactic(st, civ, army, targetTile) {
  let best = 'steady', bw = -1;
  ['steady', 'assault', 'flank'].forEach(id => {
    const pv = G.previewAttack(st, civ.id, army.id, targetTile, id);
    if (pv.ok && pv.winProb > bw + 0.001) { bw = pv.winProb; best = id; }
  });
  return best;
}
function advanceTo(st, civ, army, targetTile) {
  if (!army || army.mp <= 0 || !G.getArmy(st, army.id)) return false;
  if (army.tile === targetTile) return false;
  const p = G.findPath(st, civ.id, army.tile, targetTile, {});
  if (!p) return false;
  if (p.cost <= army.mp) {
    const res = G.moveArmy(st, civ.id, army.id, targetTile, {});
    return !!(res && res.ok);
  }
  let acc = 0, dest = army.tile, prev = army.tile;
  for (let i = 1; i < p.path.length; i++) {
    const idx = p.path[i];
    const c = G.stepMoveCost(st, prev, idx, civ.id, !!army.fleet);
    if (!isFinite(c) || acc + c > army.mp) break;
    const occupied = st.armies.some(x => x.tile === idx && x.id !== army.id) || !!G.cityCenterAt(st, idx);
    if (occupied && idx !== targetTile) break;
    acc += c; dest = idx; prev = idx;
  }
  if (dest === army.tile) return false;
  const r = G.moveArmy(st, civ.id, army.id, dest, {});
  return !!(r && r.ok);
}
function militaryTurn(st, civ, prof) {
  const myCities = citiesOf(st, civ);
  if (!myCities.length) return;
  const wars = civ.wars.slice();
  const enemies = [];
  st.armies.forEach(a => { if (a.owner === civ.id || !a.divisions.length) return; if (a.owner === -1 || civ.wars.indexOf(a.owner) >= 0) enemies.push(a); });
  const armies = standing(st, civ).sort((a, b) => b.divisions.length - a.divisions.length);
  function nearestCityDist(tile) { let best = 999; myCities.forEach(c => { const d = M.tileDist(st, tile, c.tile); if (d < best) best = d; }); return best; }
  const urgent = enemies.filter(e => nearestCityDist(e.tile) <= 3);

  for (let ai = 0; ai < armies.length; ai++) {
    const army = armies[ai];
    if (!G.getArmy(st, army.id) || army.mp <= 0) continue;
    // 1) 可达目标中挑胜算最高的打
    const reach = G.reachableTiles(st, civ.id, army);
    let bestTile = null, bestScore = -1;
    Object.keys(reach).forEach(k => {
      if (!reach[k].attack) return;
      const tt = Number(k);
      const pv = G.previewAttack(st, civ.id, army.id, tt, 'steady');
      if (!pv.ok) return;
      const score = pv.winProb * 100 + (pv.kind === 'city' ? 15 : 0) + (pv.kind === 'settler' ? 5 : 0);
      if (pv.winProb >= prof.attackThreshold && score > bestScore) { bestScore = score; bestTile = tt; }
    });
    if (bestTile !== null) {
      const res = G.moveArmy(st, civ.id, army.id, bestTile, { tactic: pickTactic(st, civ, army, bestTile) });
      if (res && res.ok) continue;
    }
    // 2) 和平时清剿附近流寇
    if (wars.length === 0) {
      let bandit = null, bd = 5;
      enemies.forEach(e => { if (e.owner !== -1) return; const d = M.tileDist(st, army.tile, e.tile); if (d < bd) { bd = d; bandit = e; } });
      if (bandit) { if (advanceTo(st, civ, army, bandit.tile)) continue; }
    }
    // 3) 战时行动
    if (wars.length > 0) {
      if (prof.warMode !== 'conquer') {
        // 防守策略：只应对逼近己城的敌军团，其余回防（守城）
        const near = urgent.slice().sort((a, b) => M.tileDist(st, army.tile, a.tile) - M.tileDist(st, army.tile, b.tile))[0];
        if (near) { if (advanceTo(st, civ, army, near.tile)) continue; }
        // 否则回最近己城驻守（若不在城里）
        const home = myCities.slice().sort((a, b) => M.tileDist(st, army.tile, a.tile) - M.tileDist(st, army.tile, b.tile))[0];
        if (home && army.tile !== home.tile) { advanceTo(st, civ, army, home.tile); }
      } else {
        // 征服策略：防守优先（敌军逼近 → 回援/迎击），否则推进最近敌城
        if (urgent.length) {
          const near = urgent.slice().sort((a, b) => M.tileDist(st, army.tile, a.tile) - M.tileDist(st, army.tile, b.tile))[0];
          if (near && M.tileDist(st, near.tile, myCities[0].tile) <= 3) {
            const pv = G.previewAttack(st, civ.id, army.id, near.tile, 'steady');
            if (pv.ok && pv.winProb >= 0.5) { if (G.moveArmy(st, civ.id, army.id, near.tile, { tactic: 'assault' }).ok) continue; }
            if (advanceTo(st, civ, army, near.tile)) continue;
          }
        }
        const targets = [];
        wars.forEach(eid => { const e = st.civs[eid]; if (e && e.alive) citiesOf(st, e).forEach(c => targets.push(c)); });
        targets.sort((a, b) => M.tileDist(st, army.tile, a.tile) - M.tileDist(st, army.tile, b.tile));
        for (let ti = 0; ti < Math.min(4, targets.length); ti++) { if (advanceTo(st, civ, army, targets[ti].tile)) break; }
      }
    }
  }
  // 4) 合兵：非主力向最大军团靠拢
  if (armies.length > 1) {
    const main = armies[0];
    for (let i = 1; i < armies.length; i++) {
      const a = armies[i]; if (!G.getArmy(st, a.id) || a.mp <= 0) continue;
      if (M.tileDist(st, a.tile, main.tile) > 10) continue;
      const p = G.findPath(st, civ.id, a.tile, main.tile, {});
      if (p && p.cost <= a.mp) G.moveArmy(st, civ.id, a.id, main.tile, { merge: true });
    }
  }
}

// ---------- 快照 / 对局 ----------
function snapshot(st, civ) {
  const cs = citiesOf(st, civ);
  const pop = cs.reduce((a, c) => a + c.pop, 0);
  let wonders = 0; cs.forEach(c => { wonders += (c.wonders || []).length; });
  const ev = G.evaluate(st);
  const idx = ev.rows.findIndex(r => r.civId === civ.id);
  const row = idx >= 0 ? ev.rows[idx] : null;
  const fl = G.activeFlavorBranch(civ);
  const r = G.getRuler(st, civ);
  const inc = G.civIncome(st, civ);
  let tiles = 0; for (let ti = 0; ti < st.tiles.length; ti++) if (st.tiles[ti].owner === civ.id) tiles++;
  return {
    turn: st.turn, year: st.year, alive: civ.alive, finished: st.finished, cities: cs.length, pop, tiles, culture: Math.round(civ.culture || 0),
    goldGross: Math.round(inc.goldGross), upkeep: Math.round(inc.upkeep), goldNet: Math.round(inc.gold),
    gold: Math.round(civ.gold), manpower: Math.round(civ.manpower), techs: civ.techs.length, focusDone: civ.focusDone.length,
    wonders, flavor: fl ? C.FLAVOR_FOCUS_BY_ID[fl].name : '无', prestige: Math.round(civ.prestige), stability: Math.round(civ.stability),
    divisions: totalDiv(st, civ), armies: standing(st, civ).length, wars: civ.wars.slice(),
    ruler: r ? r.name : '-', rulerAge: r ? r.age : 0, rulerLv: r ? (r.level || 1) : 0,
    score: row ? row.score : 0, rank: idx + 1, leader: ev.rows[0] ? ev.rows[0].name : '-', leaderScore: ev.rows[0] ? ev.rows[0].score : 0, leaderCities: ev.rows[0] ? ev.rows[0].cities : 0,
    rows: ev.rows.map(x => ({ name: x.name, alive: x.alive, score: x.score, cities: x.cities, pop: x.pop, techs: x.techs }))
  };
}
function play(prof, seed) {
  const st = G.newGame(seed, { size: 'standard' });
  // 日志会被内核裁到 800 条（裁掉最早 300 条）；这里镜像全部日志，便于终局统计（不改游戏逻辑）
  const allLogs = [];
  st.log = new Proxy(st.log, {
    get(target, prop) {
      if (prop === 'push') return function (...args) { for (const a of args) allLogs.push(a); return target.push(...args); };
      const v = target[prop];
      return typeof v === 'function' ? v.bind(target) : v;
    },
    set(target, prop, val) { target[prop] = val; return true; }
  });
  const civ = st.civs[st.playerCiv];
  const cr = G.applyCustomRuler(st, civ.id, RULER_CFG);
  if (!cr.ok) throw new Error('custom ruler failed: ' + cr.msg);
  const diploStat = { warAlertsSeen: 0, levies: 0, tributesAccepted: 0, tributesRejected: 0, peacesAccepted: 0, peacesRejected: 0 };
  const milestones = []; let guard = 0; let lostCities = 0;
  function tradeTurn(st, civ) {
    if (!G.proposeTrade || !G.tradeWillingness) return;
    st.civs.forEach(o => {
      if (!o.alive || o.id === civ.id) return;
      if (!(civ.wars || []).includes(o.id) && !(civ.tradeEmbargo && civ.tradeEmbargo[o.id]) && !civ.tradeAgreements[o.id]) {
        if (G.tradeWillingness(st, o, civ) >= 45) G.proposeTrade(st, civ.id, o.id);
      }
      if (civ.tradeAgreements[o.id] && civ.tradeTariffs[o.id] === undefined) G.setTariff(st, civ.id, o.id, 10);
    });
  }
  function cultureTurn(st, civ) {
    if (!G.buyPolicy || !G.policySlots) return;
    const slots = G.policySlots(civ);
    if ((civ.policies || []).length < slots) {
      const waiting = (civ.policyOwned || []).filter(id => !(civ.policies || []).includes(id));
      if (waiting.length) G.togglePolicy(st, civ.id, waiting[0]);
      else {
        const card = C.POLICY_CARDS.slice().sort((a, b) => a.cost - b.cost).find(c => !(civ.policyOwned || []).includes(c.id) && civ.culture >= c.cost + 30);
        if (card) G.buyPolicy(st, civ.id, card.id);
      }
    }
    if (civ.focus && civ.culture >= (C.FOCUS_RUSH_COST || 25) + 40) G.rushFocus(st, civ.id);
  }
  function religionTurn(st, civ, prof) {
    if (!G.chooseReligion) return;
    if (!civ.religion) {
      const map = { turtle: 'nature', balanced: 'scholars', conquest: 'ancestors', wide: 'merchants', culture: 'scholars' };
      G.chooseReligion(st, civ.id, map[prof.id] || C.RELIGION_IDS[0]);
    }
    if (G.buyFavor && civ.religion) G.buyFavor(st, civ.id);
  }
  function greatTurn(st, civ) {
    if (!G.useGreatAbility) return;
    (civ.greatPeople || []).forEach(id => {
      const ch = G.getChar(st, id);
      if (ch && ch.alive && ch.civId === civ.id && !ch.prisonerOf && (ch.greatCooldown || 0) <= st.turn) G.useGreatAbility(st, civ.id, id);
    });
  }
  while (guard++ < 420 && !st.finished && civ.alive) {
    respondDiplomacy(st, civ, prof, diploStat);
    resolveEvent(st, civ);
    chooseFocus(st, civ, prof);
    chooseResearch(st, civ, prof);
    assignCourt(st, civ);
    tradeTurn(st, civ);
    cultureTurn(st, civ);
    religionTurn(st, civ, prof);
    greatTurn(st, civ);
    citiesOf(st, civ).forEach(city => cityTurn(st, civ, city, prof));
    trainSeek(st, civ, prof);
    moveSettlers(st, civ);
    diplomacy(st, civ, prof);
    militaryTurn(st, civ, prof);
    const midSet = new Set(civ.cities);
    const res = G.endTurn(st);
    if (res && res.ok === false) { resolveEvent(st, civ); break; }
    resolveEvent(st, civ);
    if (st.pendingEraChoice) { const pe = st.pendingEraChoice.options; G.resolveEraChoice(st, pe.traits[0], pe.spirits[0]); }
    respondDiplomacy(st, civ, prof, diploStat);
    const afterSet = new Set(civ.cities);
    lostCities += Math.max(0, midSet.size - afterSet.size);
    if (st.turn % 20 === 0 || st.turn === 2 || st.finished || !civ.alive) milestones.push(snapshot(st, civ));
  }
  const final = snapshot(st, civ);
  const texts = allLogs.map(l => l.x || '');
  const warsDeclaredOnPlayer = texts.filter(x => x.indexOf('【宣战】') >= 0 && x.indexOf('向' + civ.name + '宣战') >= 0).length;
  const warsDeclaredByPlayer = texts.filter(x => x.indexOf('【宣战】' + civ.name + '向') >= 0).length;
  const peaces = texts.filter(x => x.indexOf('【议和】') >= 0 && x.indexOf(civ.name) >= 0).length;
  const citiesTaken = texts.filter(x => x.indexOf('【陷城】' + civ.name + '攻陷') >= 0).length;
  const citiesFounded = texts.filter(x => x.indexOf(civ.name + '在') >= 0 && x.indexOf('筑城立邑') >= 0).length;
  const battleWins = texts.filter(x => x.indexOf('【野战】' + civ.name + '胜') >= 0).length;
  const battleLosses = texts.filter(x => /【野战】.*胜/.test(x) && x.indexOf('【野战】' + civ.name + '胜') < 0 && x.indexOf('胜' + civ.name + '于') >= 0).length;
  const wondersBuilt = texts.filter(x => x.indexOf('【奇观】' + civ.name + '在') >= 0 && x.indexOf('建成世界奇观') >= 0).length;
  const siegesByPlayer = texts.filter(x => x.indexOf('【攻城】' + civ.name) >= 0).length;
  const siegesOnPlayer = texts.filter(x => x.indexOf('【攻城】') >= 0 && x.indexOf('强攻' + civ.name + '的') >= 0).length;
  return {
    profile: prof.id, name: prof.name, style: prof.desc, seed, alive: civ.alive, finished: st.finished, turn: st.turn, year: st.year,
    warsDeclaredOnPlayer, warsDeclaredByPlayer, peaces, warEvents: [], citiesTaken, citiesFounded, citiesLost: lostCities, battleWins, battleLosses, wondersBuilt, siegesByPlayer, siegesOnPlayer,
    warAlertsSeen: diploStat.warAlertsSeen, levies: diploStat.levies, tributesAccepted: diploStat.tributesAccepted, tributesRejected: diploStat.tributesRejected,
    peacesAccepted: diploStat.peacesAccepted, peacesRejected: diploStat.peacesRejected,
    final, milestones, logTail: texts.slice(-8)
  };
}

// ---------- 五个策略 ----------
const PROFILES = [
  { id: 'turtle', name: '龟缩防守', desc: '单城固守：先城墙兵营、堆防御型军团，不拓荒、不抢奇观，国策走军事（坚壁清野）。', focusOrder: ['military', 'governance', 'culture', 'expansion'], preferNodes: ['m3b'], techPref: 'defense', attackThreshold: 0.72, warMode: 'defend', maxCities: 1, trainGold: 60, seekGold: 100, goldReserve: 25, hardCapPerCity: 20 },
  { id: 'balanced', name: '均衡发展', desc: '内政优先＋适度扩张到 4 城、保持 4 队/城的军备、有余钱抢奇观，不主动宣战。', focusOrder: ['governance', 'culture', 'military', 'expansion'], techPref: 'balanced', attackThreshold: 0.62, warMode: 'defend', maxCities: 4, trainGold: 95, seekGold: 140, goldReserve: 20, wonderReserve: 40, hardCapPerCity: 10 },
  { id: 'conquest', name: '军事征服', desc: '军事国策＋重兵、最多 3 城；兵力占优时主动向邻国宣战并攻取最近敌城。', focusOrder: ['military', 'expansion', 'governance', 'culture'], techPref: 'military', attackThreshold: 0.56, warMode: 'conquer', warStartTurn: 16, warRatio: 1.12, warRange: 12, minDivToWar: 9, maxCities: 3, trainGold: 110, seekGold: 160, goldReserve: 8, wonderReserve: 100, hardCapPerCity: 14 },
  { id: 'wide', name: '爆铺开拓', desc: '全力拓荒到 6 城（市镇先铺、后补建筑），低军费（2 队/城），不惹事不抢奇观。', focusOrder: ['expansion', 'governance', 'culture', 'military'], techPref: 'economy', attackThreshold: 0.68, warMode: 'defend', maxCities: 6, trainGold: 120, seekGold: 160, goldReserve: 6, hardCapPerCity: 8 },
  { id: 'culture', name: '文化奇观', desc: '文教国策（百家争鸣）＋学宫神庙、尽早抢建世界奇观（最多 3 城），保持基本守军。', focusOrder: ['culture', 'governance', 'military', 'expansion'], preferNodes: ['c3b'], techPref: 'culture', attackThreshold: 0.65, warMode: 'defend', maxCities: 3, trainGold: 70, seekGold: 110, goldReserve: 20, wonderReserve: 15, hardCapPerCity: 6 }
];

// ---------- 主流程 ----------
const only = process.argv[3] || null;
const results = [];
for (const prof of PROFILES) {
  if (only && only !== prof.id) continue;
  const t0 = Date.now();
  const r = play(prof, SEED);
  r.seconds = Math.round((Date.now() - t0) / 100) / 10;
  results.push(r);
  console.log('===' + SEL(prof) + ' seed=' + SEED + ' => alive=' + r.alive + ' finished=' + r.finished + ' year=' + r.year +
    ' cities=' + r.final.cities + ' pop=' + r.final.pop + ' techs=' + r.final.techs + ' focus=' + r.final.focusDone +
    ' wonders=' + r.final.wonders + ' divisions=' + r.final.divisions + ' score=' + r.final.score + ' rank=' + r.final.rank +
    ' | AI leader ' + r.final.leader + ' ' + r.final.leaderScore + '分/' + r.final.leaderCities + '城 | warsOnPlayer=' + r.warsDeclaredOnPlayer + ' playerWars=' + r.warsDeclaredByPlayer + ' peaces=' + r.peaces + ' took=' + r.citiesTaken + ' founded=' + r.citiesFounded + ' lost=' + r.citiesLost + ' wins=' + r.battleWins + ' losses=' + r.battleLosses + ' (' + r.seconds + 's)');
}
function SEL(p) { return p.id; }
const outPath = path.join(__dirname, process.env.PLAY_OUT || 'playthrough_0.5_results.json');
let existing = [];
if (fs.existsSync(outPath)) { try { existing = JSON.parse(fs.readFileSync(outPath, 'utf8')); } catch (e) { existing = []; } }
const merged = existing.filter(x => !results.some(r => r.profile === x.profile)).concat(results);
fs.writeFileSync(outPath, JSON.stringify(merged, null, 1), 'utf8');
console.log('results written:', outPath);
