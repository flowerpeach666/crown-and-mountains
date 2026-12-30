# -*- coding: utf-8 -*-
"""0.7.3-fix 五种胜利各“全力冲一遍”的真实 UI 试玩（Edge 无头 CDP，200 年全长）。
一局只冲一种胜利：高分（vhigh）/ 统治（vdom，全力抢原始首都）/ 一统（vuni，全力灭国）/
经济（veco，全力商贸）/ 文化（vcul，全力文教传播 + 同盟 + 奇观）。
用法：python tests/play_074_victory.py [tag ...]"""
import json
import os
import sys
import time
import urllib.parse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cdp import Browser  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
GAME_URI = "file:///D:/game/" + urllib.parse.quote("王冠与山河.html")

RULER_CFG = {
    "given": "照", "gender": "m", "civ": 0,
    "stats": {"martial": 8, "prowess": 7, "intrigue": 7, "stewardship": 8, "charisma": 6},
    "posTraits": ["diligent", "just"], "negTraits": ["suspicious"],
}

PROFILES = {
    "turtle": {"id": "turtle", "name": "龟缩防守", "focusOrder": ["military", "governance", "culture", "expansion"], "preferNodes": ["m3b"], "techPref": "defense", "attackThreshold": 0.72, "warMode": "defend", "maxCities": 1, "trainGold": 60, "seekGold": 100, "goldReserve": 25, "hardCapPerCity": 20},
    "balanced": {"id": "balanced", "name": "均衡发展", "focusOrder": ["governance", "culture", "military", "expansion"], "techPref": "balanced", "attackThreshold": 0.62, "warMode": "defend", "maxCities": 4, "trainGold": 95, "seekGold": 140, "goldReserve": 20, "wonderReserve": 40, "hardCapPerCity": 10},
    "conquest": {"id": "conquest", "name": "军事征服", "focusOrder": ["military", "expansion", "governance", "culture"], "techPref": "military", "attackThreshold": 0.56, "warMode": "conquer", "warStartTurn": 16, "warRatio": 1.12, "warRange": 12, "minDivToWar": 9, "maxCities": 3, "trainGold": 110, "seekGold": 160, "goldReserve": 8, "wonderReserve": 100, "hardCapPerCity": 14},
    "wide": {"id": "wide", "name": "爆铺开拓", "focusOrder": ["expansion", "governance", "culture", "military"], "techPref": "economy", "attackThreshold": 0.68, "warMode": "defend", "maxCities": 6, "trainGold": 120, "seekGold": 160, "goldReserve": 6, "hardCapPerCity": 8},
    "culture": {"id": "culture", "name": "文化奇观", "focusOrder": ["culture", "governance", "military", "expansion"], "preferNodes": ["c3b"], "techPref": "culture", "attackThreshold": 0.65, "warMode": "defend", "maxCities": 3, "trainGold": 70, "seekGold": 110, "goldReserve": 20, "wonderReserve": 15, "hardCapPerCity": 6},
    "vhigh": {"id": "vhigh", "base": "wide", "name": "全力高分", "focusOrder": ["expansion", "governance", "culture", "military"], "techPref": "economy", "attackThreshold": 0.68, "warMode": "defend", "maxCities": 6, "trainGold": 120, "seekGold": 160, "goldReserve": 6, "hardCapPerCity": 8, "tariff": 5},
    "veco": {"id": "veco", "base": "wide", "name": "全力商贸", "focusOrder": ["governance", "expansion", "culture", "military"], "techPref": "economy", "attackThreshold": 0.72, "warMode": "defend", "maxCities": 6, "trainGold": 120, "seekGold": 160, "goldReserve": 6, "hardCapPerCity": 8, "tariff": 0, "tradePolicy": "war", "allInTrade": True},
    "vcul": {"id": "vcul", "base": "culture", "name": "全力文教", "focusOrder": ["culture", "governance", "expansion", "military"], "preferNodes": ["c3b"], "techPref": "culture", "attackThreshold": 0.62, "warMode": "defend", "maxCities": 4, "trainGold": 70, "seekGold": 110, "goldReserve": 20, "wonderReserve": 0, "hardCapPerCity": 6, "alliance": True},
    "vdom": {"id": "vdom", "base": "conquest", "name": "全力统治", "focusOrder": ["military", "expansion", "governance", "culture"], "techPref": "military", "attackThreshold": 0.45, "warMode": "conquer", "warStartTurn": 12, "warRatio": 0.85, "warRange": 30, "minDivToWar": 45, "warMinDiv": 75, "maxCities": 4, "trainGold": 150, "seekGold": 180, "goldReserve": 0, "wonderReserve": 300, "noPeace": True, "targetCapitals": True, "focusWeakCiv": False, "sequentialWar": "nearest", "hubRecruit": False, "queueRecruit": True, "coreFirst": False, "lightCav": False, "cavDivs": 8, "cavBaseDivs": 16, "readyRatio": 0.6, "gatherRatio": 0, "garrisonDiv": 8, "homeDefenseRadius": 2, "allInArmy": True, "blitz": True, "blitzWarDiv": 16, "blitzFieldWin": 0.55, "blitzCityWin": 0.45, "blitzStackMin": 16, "blitzMaxStacks": 1, "blitzSplitAbove": 999, "blitzSplitSize": 18, "blitzGarrisonDonor": 45, "blitzStickyGoal": True, "coreMinCities": 5, "pragmatic": False, "researchPlan": ["bronze", "iron", "masonry", "engineering", "strategy"], "engineer": False, "engineerMax": 4},
    "vuni": {"id": "vuni", "base": "conquest", "name": "全力一统", "focusOrder": ["military", "expansion", "governance", "culture"], "techPref": "military", "attackThreshold": 0.45, "warMode": "conquer", "warStartTurn": 12, "warRatio": 0.85, "warRange": 30, "minDivToWar": 45, "warMinDiv": 75, "maxCities": 4, "trainGold": 150, "seekGold": 180, "goldReserve": 0, "wonderReserve": 300, "noPeace": True, "targetCapitals": True, "focusWeakCiv": False, "sequentialWar": "weak", "hubRecruit": False, "queueRecruit": True, "coreFirst": False, "lightCav": False, "cavDivs": 8, "cavBaseDivs": 16, "readyRatio": 0.6, "gatherRatio": 0, "garrisonDiv": 8, "homeDefenseRadius": 2, "allInArmy": True, "blitz": True, "blitzWarDiv": 16, "blitzFieldWin": 0.55, "blitzCityWin": 0.45, "blitzStackMin": 16, "blitzMaxStacks": 1, "blitzSplitAbove": 999, "blitzSplitSize": 18, "blitzGarrisonDonor": 45, "blitzStickyGoal": True, "coreMinCities": 5, "pragmatic": False, "researchPlan": ["bronze", "iron", "masonry", "engineering", "strategy"], "engineer": False, "engineerMax": 4},
}

# 五局：每种胜利方式各一局，全力冲刺。
SESSIONS = [
    {"tag": "V1_highscore", "profile": "vhigh", "seed": "six-1", "custom": True, "maxTurns": 214},
    {"tag": "V2_domination", "profile": "vdom", "seed": "suite-08", "custom": True, "maxTurns": 214},
    {"tag": "V3_unification", "profile": "vuni", "seed": "suite-03", "custom": True, "maxTurns": 214},
    {"tag": "V4_economy", "profile": "veco", "seed": "suite-01", "custom": True, "maxTurns": 214},
    {"tag": "V5_culture", "profile": "vcul", "seed": "suite-02", "custom": True, "maxTurns": 214},
]

PLAY_JS = r"""
(function(){
  var G = LC.Game, C = LC.C, M = LC.Map;
  function profBase(p) { return (p && p.base) || (p && p.id); }
  function val(eff) {
    if (!eff) return 0;
    return (eff.gold || 0) * 0.4 + (eff.manpower || 0) * 0.3 + (eff.prestige || 0) * 0.8 + (eff.stability || 0) * 1.2 +
      (eff.sci || 0) * 0.5 + (eff.culture || 0) * 0.8 + (eff.courtOpinion || 0) * 0.4 + (eff.relationsAll || 0) * 0.3 + (eff.addCourtier ? 15 : 0);
  }
  window.__playSetup = function (prof) {
    window.__prof = prof;
    function citiesOf(st, civ) { return civ.cities.map(function (id) { return G.getCity(st, id); }).filter(Boolean); }
    function standing(st, civ) { return st.armies.filter(function (a) { return a.owner === civ.id && !a.settler && !a.engineer && a.divisions.length > 0; }); }
    function totalDiv(st, civ) { return standing(st, civ).reduce(function (n, a) { return n + a.divisions.length; }, 0); }
    function queuedDiv(st, civ) {
      var n = 0;
      citiesOf(st, civ).forEach(function (c) { c.queue.forEach(function (q) { if (q.kind === 'division') { var t = st.templates[q.tplId]; if (t) n += LC.deriveTemplate(t.comp).count; } }); });
      return n;
    }
    function queuedSettlers(st, civ) { var n = 0; citiesOf(st, civ).forEach(function (c) { c.queue.forEach(function (q) { if (q.kind === 'settler') n++; }); }); return n; }
    // 0.7.23 B-008：7 城 → 五建筑（粮仓/工坊/市集/兵营/城墙）→ 全面爆兵
    var CORE_BUILDINGS = ['granary', 'workshop', 'market', 'barracks', 'walls'];
    function coreCityCount(st, civ) {
      return citiesOf(st, civ).filter(function (c) { return c.kind !== 'town'; }).length;
    }
    function allCitiesHaveCore(st, civ) {
      var cs = citiesOf(st, civ).filter(function (c) { return c.kind !== 'town'; });
      if (!cs.length) return false;
      for (var i = 0; i < cs.length; i++) {
        for (var j = 0; j < CORE_BUILDINGS.length; j++) if (cs[i].buildings.indexOf(CORE_BUILDINGS[j]) < 0) return false;
      }
      return true;
    }
    function corePhaseReady(st, civ, p) {
      if (!p || !p.coreFirst) return true;
      // 找不到足够空地时（如 5~6 城后无合法建城点）也必须结束核心期，否则永不爆兵（vuni 曾因此 0 兵到终局）。
      var need = Math.min(p.maxCities || 7, p.coreMinCities || (p.maxCities || 7));
      if (coreCityCount(st, civ) < need) return false;
      return allCitiesHaveCore(st, civ);
    }
    function minCityDist(st, a, b) {
      var best = 999;
      citiesOf(st, a).forEach(function (x) { citiesOf(st, b).forEach(function (y) { var d = M.tileDist(st, x.tile, y.tile); if (d < best) best = d; }); });
      return best;
    }
    function tplsOf(st, civ) { return civ.templates.map(function (id) { return st.templates[id]; }).filter(function (t) { return t && G.templateAvailable(st, civ, t); }); }
    function tplsFor(st, civ, p) {
      var ts = tplsOf(st, civ);
      if (profBase(p) === 'conquest' && p.lightCav) {
        ts = ts.filter(function (t) {
          if ((t.comp.heavy || 0) > 0) return false;
          if ((t.comp.cavalry || 0) > 0 && t.name !== '轻骑队') return false;
          return true;
        });
      }
      return ts;
    }
    function tplArmyMp(t, d) {
      var cp = t.comp || {};
      var total = (cp.infantry || 0) + (cp.archer || 0) + (cp.cavalry || 0) + (cp.heavy || 0);
      var cavShare = total > 0 ? (cp.cavalry || 0) / total : 0;
      return (d.move || 3) + Math.round(cavShare * 2);
    }
    function mainFieldArmy(st, civ) {
      var field = fieldArmies(st, civ);
      return field.slice().sort(function (a, b) { return b.divisions.length - a.divisions.length; })[0] || null;
    }
    function rallyCityFor(st, civ) {
      var main = mainFieldArmy(st, civ);
      if (!main) return citiesOf(st, civ)[0] || null;
      var at = G.cityCenterAt(st, main.tile);
      if (at && at.owner === civ.id) return at;
      var cities = citiesOf(st, civ);
      cities.sort(function (a, b) {
        return M.tileDist(st, a.tile, main.tile) - M.tileDist(st, b.tile, main.tile);
      });
      return cities[0] || null;
    }
    function fieldCavDivs(st, civ) {
      var n = 0;
      fieldArmies(st, civ).forEach(function (a) {
        a.divisions.forEach(function (d) {
          var t = G.getTemplate(st, d.tpl);
          if (t && (t.comp.cavalry || 0) > 0) n++;
        });
      });
      return n;
    }
    function ensureLightCav(st, civ, p) {
      if (profBase(p) !== 'conquest' || !p.lightCav) return;
      if ((civ.techs || []).indexOf('riding') < 0) return;
      var has = civ.templates.some(function (id) { var t = st.templates[id]; return t && t.name === '轻骑队'; });
      if (!has) G.addTemplate(st, civ, '轻骑队', { cavalry: 2 });
    }
    // 0.7.32 B-008 新策略：弓骑混编编制（单项上限6、总12 → 6 弓 + 6 骑）
    // 0.7.32 B-008 新策略 3：务实主力编制——重甲/步兵抗线 + 弓输出 + 少量骑兵（4重+3步+4弓+1骑=12）
    function ensurePragmaticArmy(st, civ, p) {
      if (!p.pragmatic) return;
      var has = civ.templates.some(function (id) { var t = st.templates[id]; return t && t.name === '主力队'; });
      if (!has) G.addTemplate(st, civ, '主力队', { heavy: 4, infantry: 3, archer: 4, cavalry: 1 });
    }
    function originalCapOfCiv(st, civId) {
      var o = (st.originalCapitals || []).filter(function (x) { return x.civId === civId; })[0];
      return o ? G.getCity(st, o.cityId) : null;
    }
    function nextWarTarget(st, civ, p) {
      var bot = (window.__bot = window.__bot || {});
      var main = mainFieldArmy(st, civ);
      if (!main) return null;
      if (bot.focusCiv !== undefined && bot.focusCiv !== null) {
        var cur = G.getCiv(st, bot.focusCiv);
        if (!cur || !cur.alive) {
          bot.focusCiv = null;
        } else {
          var done = false;
          if (p.targetCapitals && p.sequentialWar !== 'weak') {
            var curCap = originalCapOfCiv(st, cur.id);
            if (curCap && curCap.owner === civ.id) done = true;
          }
          if (!done) return cur;
          bot.focusCiv = null;
        }
      }
      var alive = st.civs.filter(function (o) {
        return o.alive && o.id !== civ.id && (!civ.allies || civ.allies.indexOf(o.id) < 0);
      });
      var reach = [];
      alive.forEach(function (o) {
        var cap = originalCapOfCiv(st, o.id);
        var path = cap ? G.findPath(st, civ.id, main.tile, cap.tile, { assumeWar: o.id }) : null;
        if (path) reach.push({ o: o, path: path });
      });
      if (!reach.length) {
        alive.sort(function (a, b) { return minCityDist(st, civ, a) - minCityDist(st, civ, b); });
        return alive[0] || null;
      }
      if (p.sequentialWar === 'weak') {
        reach.sort(function (a, b) {
          return a.o.cities.length - b.o.cities.length ||
            G.civMilitaryPower(st, a.o) - G.civMilitaryPower(st, b.o) ||
            a.path.cost - b.path.cost;
        });
      } else {
        reach.sort(function (a, b) { return a.path.cost - b.path.cost; });
      }
      bot.focusCiv = reach[0].o.id;
      return reach[0].o;
    }
    function pickTpl(st, civ, p) {
      var scored = tplsFor(st, civ, p).map(function (t) {
        var d = LC.deriveTemplate(t.comp);
        var cost = Math.max(1, d.gold * 0.8 + d.manpower * 0.5);
        var sc;
        if (profBase(p) === 'turtle') sc = d.def / cost;
        else if (profBase(p) === 'conquest') {
          // 保留轻步/弓/骑的机动性，避免全堆重甲把主力拖成 MP2。
          var mv = tplArmyMp(t, d);
          sc = (d.atk * 1.15 + d.def) / cost * (mv >= 4 ? 1.55 : (mv >= 3 ? 1.10 : 0.55));
        }
        else if (profBase(p) === 'wide') sc = -(d.gold * 0.6 + d.manpower * 0.4);
        else sc = (d.atk + d.def) / cost;
        return { t: t, sc: sc };
      });
      scored.sort(function (a, b) { return b.sc - a.sc; });
      return scored.length ? scored[0].t : null;
    }
    function scoreTech(t, pref) {
      var m = t.mods || {}, u = t.unlock || [];
      if (pref === 'defense') return -(t.cost * 0.5) + (m.armyDefPct || 0) * 260 + (m.cityDefPct || 0) * 260 + (m.armyAtkPct || 0) * 40 + (m.prodPct || 0) * 60 + (m.goldPct || 0) * 40 + (u.indexOf('walls') >= 0 ? 14 : 0) + (u.indexOf('barracks') >= 0 ? 10 : 0);
      if (pref === 'military') return -(t.cost * 0.5) + (m.armyAtkPct || 0) * 240 + (m.armyDefPct || 0) * 120 + (m.siegePct || 0) * 220 + ((u.indexOf('heavy') >= 0 || u.indexOf('cavalry') >= 0) ? 16 : 0) + (m.prodPct || 0) * 40;
      if (pref === 'culture') return -(t.cost * 0.5) + ((m.sciPct || 0) + (m.culturePct || 0)) * 260 + ((u.indexOf('library') >= 0 || u.indexOf('university') >= 0) ? 16 : 0);
      if (pref === 'economy') return -(t.cost * 0.5) + ((m.goldPct || 0) + (m.prodPct || 0) + (m.foodPct || 0) + (m.growthPct || 0)) * 240 + (m.goldPct || 0) * 60;
      return -(t.cost * 0.8) + ((m.armyAtkPct || 0) + (m.armyDefPct || 0) + (m.goldPct || 0) + (m.prodPct || 0) + (m.foodPct || 0)) * 120 + ((m.sciPct || 0) + (m.culturePct || 0)) * 80;
    }
    function chooseFocus(st, civ, p) {
      if (civ.focus) return;
      var fb = G.flavorBranchesFor(st, civ);
      for (var i = 0; i < fb.length; i++) {
        for (var j = 0; j < fb[i].nodes.length; j++) {
          var n = fb[i].nodes[j];
          if (G.focusState(st, civ, n) === 'available') { if (G.startFocus(st, civ, n.id).ok) return; break; }
        }
      }
      for (var bi = 0; bi < p.focusOrder.length; bi++) {
        var b = C.FOCUS_BRANCHES.filter(function (x) { return x.id === p.focusOrder[bi]; })[0];
        if (!b) continue;
        var avail = b.nodes.filter(function (n) { return G.focusState(st, civ, n) === 'available'; });
        if (!avail.length) continue;
        var pick = avail[0];
        for (var k = 0; k < (p.preferNodes || []).length; k++) {
          var hit = avail.filter(function (n) { return n.id === p.preferNodes[k]; })[0];
          if (hit) { pick = hit; break; }
        }
        if (G.startFocus(st, civ, pick.id).ok) return;
      }
    }
    function chooseResearch(st, civ, p) {
      if (civ.research) return;
      var ts = C.TECHS.filter(function (t) { return G.techAvailable(civ, t); });
      if (!ts.length) return;
      if (p.coreFirst) {
        // 五建筑的前置科技：兵营需青铜铸造、城墙需营造术；弓骑队还要骑术
        var needTech = p.researchPlan || ['bronze', 'masonry'];
        for (var ct = 0; ct < needTech.length; ct++) {
          if ((civ.techs || []).indexOf(needTech[ct]) < 0) {
            var pickT = ts.filter(function (t) { return t.id === needTech[ct]; })[0];
            if (pickT) { G.startResearch(st, civ, pickT.id); return; }
          }
        }
      }
      ts.sort(function (a, b) { return scoreTech(b, p.techPref) - scoreTech(a, p.techPref); });
      G.startResearch(st, civ, ts[0].id);
    }
    function assignCourt(st, civ) {
      var court = G.getCourtiers(st, civ).filter(function (c) { return c.age >= 16; });
      var used = {};
      C.OFFICE_IDS.forEach(function (oid) {
        var holder = court.filter(function (c) { return c.office === oid; })[0];
        if (holder) { used[holder.id] = 1; return; }
        var cands = court.filter(function (c) { return !used[c.id] && !c.armyId && !c.office && !c.governs; });
        if (!cands.length) return;
        var stat = C.OFFICES[oid].stat;
        cands.sort(function (a, b) { return G.charStats(st, b)[stat] - G.charStats(st, a)[stat]; });
        if (G.charStats(st, cands[0])[stat] >= 5) { G.assignChar(st, civ, cands[0].id, { type: 'office', id: oid }); used[cands[0].id] = 1; }
      });
      var armies = st.armies.filter(function (a) { return a.owner === civ.id && !a.settler; }).sort(function (a, b) { return b.divisions.length - a.divisions.length; });
      armies.forEach(function (a) {
        if (a.leaderId) { var lc = G.getChar(st, a.leaderId); if (lc) used[lc.id] = 1; return; }
        var cands = court.filter(function (c) { return !used[c.id] && c.age >= 16 && !c.office && !c.armyId && !c.governs; });
        if (!cands.length) return;
        cands.sort(function (x, y) { return G.charStats(st, y).martial - G.charStats(st, x).martial; });
        G.assignChar(st, civ, cands[0].id, { type: 'army', id: a.id }); used[cands[0].id] = 1;
      });
      citiesOf(st, civ).filter(function (c) { return !c.governorId; }).forEach(function (c) {
        var cands = court.filter(function (x) { return !used[x.id] && x.age >= 16 && !x.office && !x.armyId && !x.governs; });
        if (!cands.length) return;
        cands.sort(function (x, y) { var a = G.charStats(st, x), b = G.charStats(st, y); return (b.stewardship + b.charisma * 0.5) - (a.stewardship + a.charisma * 0.5); });
        G.assignChar(st, civ, cands[0].id, { type: 'post', id: c.id }); used[cands[0].id] = 1;
      });
      court.forEach(function (c) {
        if (used[c.id] || c.office || c.armyId || c.governs || c.task) return;
        var cs = G.charStats(st, c); var task;
        if (cs.stewardship >= cs.intrigue && cs.stewardship >= cs.charisma) task = cs.stewardship >= 7 ? 'works' : 'trade';
        else if (cs.intrigue >= cs.charisma) task = 'study'; else task = 'pacify';
        if (G.assignChar(st, civ, c.id, { type: 'task', id: task }).ok) used[c.id] = 1;
      });
    }
    function bestStat(ch) { var s = ch.stats || {}; return Math.max(s.martial || 0, s.intrigue || 0, s.stewardship || 0, s.charisma || 0, s.prowess || 0); }
    function trainSeek(st, civ, p) {
      var r = G.getRuler(st, civ);
      if (r && civ.gold >= p.trainGold && r.trainedTurn !== st.turn) G.trainChar(st, civ, r.id);
      var n = 0;
      G.getCourtiers(st, civ).filter(function (c) { return c.age >= 16 && c.age <= 48 && c.trainedTurn !== st.turn && !c.prisonerOf; })
        .sort(function (a, b) { return bestStat(b) - bestStat(a); })
        .forEach(function (c) { if (n < 2 && civ.gold >= p.trainGold + 20) { if (G.trainChar(st, civ, c.id).ok) n++; } });
      if (civ.gold >= p.seekGold) G.seekTalent(st, civ.id);
    }
    function moveSettlers(st, civ, p) {
      var settlers = st.armies.filter(function (a) { return a.owner === civ.id && a.settler && !a.engineer; });
      settlers.forEach(function (a) {
        if (!G.getArmy(st, a.id)) return;
        if (G.canFoundCity(st, civ.id, a.tile)) { G.foundCity(st, civ, a); return; }
        if (a.mp <= 0) return;
        var sites = [];
        for (var i = 0; i < st.tiles.length; i++) {
          if (G.canFoundCity(st, civ.id, i) && !st.armies.some(function (x) { return x.tile === i; })) sites.push(i);
        }
        if (!sites.length) return;
        if (p && p.archerCav) {
          // 0.7.32：弓骑队要马——爆铺选点优先靠「牧马地」一格（占了能建军马场产马）
          var hn = function (ti) { return M.neighborsOfTile(st, ti).some(function (nb) { return st.tiles[nb] && st.tiles[nb].feature === 'horse'; }); };
          sites.sort(function (x, y) { return (M.tileDist(st, a.tile, x) - (hn(x) ? 5 : 0)) - (M.tileDist(st, a.tile, y) - (hn(y) ? 5 : 0)); });
        } else {
          sites.sort(function (x, y) { return M.tileDist(st, a.tile, x) - M.tileDist(st, a.tile, y); });
        }
        for (var si = 0; si < Math.min(6, sites.length); si++) {
          var p = G.findPath(st, civ.id, a.tile, sites[si], { settler: true }); if (!p || p.path.length < 2) continue;
          var acc = 0, last = -1;
          for (var k = 1; k < p.path.length; k++) { var c = G.stepMoveCost(st, p.path[k - 1], p.path[k], civ.id); if (!isFinite(c) || acc + c > a.mp) break; acc += c; last = k; }
          if (last < 0) continue;
          var rr = G.moveArmy(st, civ.id, a.id, p.path[last]); if (!rr.ok) continue;
          var na = G.getArmy(st, a.id); if (na && G.canFoundCity(st, civ.id, na.tile)) G.foundCity(st, civ, na);
          return;
        }
      });
    }
    // 0.7.32 B-008 新策略：不造兵的时候造工程队，自动挑地块改良
    var IMP_BY_FEATURE = { iron: 'ironworks', horse: 'horsefarm', salt: 'saltwell', grain: 'stategranary', scholar: 'shuyuan' };
    function pickImprovement(st, civ, t) {
      if (!t || t.improvement || t.wonder || G.cityCenterAt(st, t.i)) return null;
      if (t.owner !== civ.id) return null;
      if (t.feature && IMP_BY_FEATURE[t.feature] && G.improvementAllowed(t, IMP_BY_FEATURE[t.feature])) return IMP_BY_FEATURE[t.feature];
      var order = ['farm', 'pasture', 'mine', 'lumber'];
      for (var i = 0; i < order.length; i++) if (G.improvementAllowed(t, order[i])) return order[i];
      return null;
    }
    function engineerCount(st, civ) {
      var n = st.armies.filter(function (a) { return a.owner === civ.id && a.engineer; }).length;
      citiesOf(st, civ).forEach(function (c) { c.queue.forEach(function (q) { if (q.kind === 'engineer') n++; }); });
      return n;
    }
    function engineerTurn(st, civ, p) {
      if (!p.engineer) return;
      var engs = st.armies.filter(function (a) { return a.owner === civ.id && a.engineer; });
      for (var i = 0; i < engs.length; i++) {
        var a = G.getArmy(st, engs[i].id); if (!a || a.mp <= 0) continue;
        var cur = st.tiles[a.tile];
        if (cur && cur.owner === civ.id) {
          var id0 = pickImprovement(st, civ, cur);
          if (id0 && G.buildImprovement(st, civ, a, id0).ok) continue;
        }
        if (a.mp <= 0) continue;
        var reach = G.reachableTiles(st, civ.id, a);
        var keys = Object.keys(reach || {}), pick = -1, pickScore = -1;
        for (var ks = 0; ks < keys.length; ks++) {
          var ti = Number(keys[ks]), tt = st.tiles[ti]; if (!tt) continue;
          var imp = pickImprovement(st, civ, tt); if (!imp) continue;
          var sc = (tt.feature ? 3 : 1) * 100 - M.tileDist(st, a.tile, ti);
          if (sc > pickScore) { pickScore = sc; pick = ti; }
        }
        if (pick >= 0) {
          var mr = G.moveArmy(st, civ.id, a.id, pick);
          if (mr && mr.ok) {
            var na = G.getArmy(st, a.id);
            if (na) { var id2 = pickImprovement(st, civ, st.tiles[pick]); if (id2) G.buildImprovement(st, civ, na, id2); }
          }
        }
      }
    }
    function tryWonder(st, civ, city, p) {
      var ws = C.WONDERS.filter(function (w) { return G.wonderBuildable(st, civ, city, w).ok && civ.gold >= w.gold + (p.wonderReserve || 0); });
      if (!ws.length) return false;
      ws.sort(function (a, b) { return (a.gold + a.cost * 0.1) - (b.gold + b.cost * 0.1); });
      return G.queueWonder(st, civ, city.id, ws[0].id).ok;
    }
    function cityTurn(st, civ, city, p) {
      if (!city || city.owner !== civ.id || city.kind === 'town' || (city.queue.length && !p.queueRecruit)) return;
      function hasB(b) { return city.buildings.indexOf(b) >= 0; }
      var tpl = pickTpl(st, civ, p); var td = tpl ? LC.deriveTemplate(tpl.comp) : null;
      var divNow = totalDiv(st, civ) + queuedDiv(st, civ);
      var cities = citiesOf(st, civ);
      var setts = st.armies.filter(function (a) { return a.owner === civ.id && a.settler && !a.engineer; }).length + queuedSettlers(st, civ);
      function buildOrder(list) {
        for (var i = 0; i < list.length; i++) {
          if (hasB(list[i])) continue;
          if (G.queueBuilding(st, civ, city.id, list[i]).ok) return true;
        }
        return false;
      }
      function recruit(reserve) {
        // 0.7.3-fix：按战力分从高到低尝试，战备资源（铁/马）不足的重甲/骑兵模板自动回退到可征募模板
        if (p.maxDiv && (totalDiv(st, civ) + queuedDiv(st, civ)) >= p.maxDiv) return false;
        if (profBase(p) === 'conquest' && p.hubRecruit !== false) {
          // 新兵集中到主力所在城（或最近城），避免各地冒出 1 师小军团、主力越打越散。
          var hub = rallyCityFor(st, civ);
          if (hub && hub.id !== city.id) return false;
        }
        if (profBase(p) === 'conquest' && p.lightCav) {
          var lcTpl = tplsOf(st, civ).filter(function (t) { return t.name === '轻骑队'; })[0];
          var wantCav = p.cavDivs || 8;
          var cavN = fieldCavDivs(st, civ);
          var prewar = !(civ.wars && civ.wars.length);
          var totalCav = totalDiv(st, civ) + queuedDiv(st, civ);
          var horse = (civ.strategic && civ.strategic.horse) || 0;
          var botC = (window.__bot = window.__bot || {});
          if (prewar && cavN < wantCav && totalCav >= (p.cavBaseDivs || 16)) {
            // 先用 16 个轻步/弓/骑维持基本战力；攒够 40 马后开始补纯骑编制，把主力 MP 抬到 4。
            if (!lcTpl) return false;
            if (!botC.cavBuilding && horse < 40) return false;
            if (horse < 4) return false;
            var dl = LC.deriveTemplate(lcTpl.comp);
            if ((civ.gold || 0) < dl.gold + reserve || (civ.manpower || 0) < dl.manpower) return false;
            if (G.queueDivision(st, civ, city.id, lcTpl.id).ok) { botC.cavBuilding = true; return true; }
            return false;
          }
          if (!prewar && lcTpl && cavN < wantCav && horse >= 4) {
            var dl2 = LC.deriveTemplate(lcTpl.comp);
            if ((civ.gold || 0) >= dl2.gold + reserve && (civ.manpower || 0) >= dl2.manpower && G.queueDivision(st, civ, city.id, lcTpl.id).ok) { botC.cavBuilding = true; return true; }
          }
        }
        var inc = G.civIncome(st, civ);
        // 0.7.32 B-008 新策略 3：优先用务实主力队（4重+3步+4弓+1骑）；资源不够/缺科技就自动回退到其它可征募模板，避免卡死
        if (p.pragmatic) {
          var pmT = tplsOf(st, civ).filter(function (t) { return t.name === '主力队'; })[0];
          if (pmT) {
            var pd = LC.deriveTemplate(pmT.comp);
            if (civ.gold >= pd.gold + reserve && civ.manpower >= pd.manpower && G.queueDivision(st, civ, city.id, pmT.id).ok) return true;
          }
        }
        var cands = tplsFor(st, civ, p).filter(function (t) {
          if (profBase(p) === 'conquest' && p.lightCav && t.name === '轻骑队') {
            var prewar2 = !(civ.wars && civ.wars.length);
            var total2 = totalDiv(st, civ) + queuedDiv(st, civ);
            if (prewar2 && total2 < (p.cavBaseDivs || 16)) return false;
          }
          return true;
        }).map(function (t) {
          var d = LC.deriveTemplate(t.comp);
          var cost = Math.max(1, d.gold * 0.8 + d.manpower * 0.5);
          var sc;
          if (profBase(p) === 'turtle') sc = d.def / cost;
          else if (profBase(p) === 'conquest') {
            var mv2 = tplArmyMp(t, d);
            sc = (d.atk * 1.15 + d.def) / cost * (mv2 >= 4 ? 1.55 : (mv2 >= 3 ? 1.10 : 0.55));
          }
          else if (profBase(p) === 'wide') sc = -(d.gold * 0.6 + d.manpower * 0.4);
          else sc = (d.atk + d.def) / cost;
          return { t: t, d: d, sc: sc };
        }).sort(function (a, b) { return b.sc - a.sc; });
        for (var i = 0; i < cands.length; i++) {
          var t2 = cands[i].t, d2 = cands[i].d;
          if (civ.gold < d2.gold + reserve || civ.manpower < d2.manpower) continue;
          if (inc.gold - d2.upkeep < -2 && civ.gold < 90) continue;
          if (G.queueDivision(st, civ, city.id, t2.id).ok) return true;
        }
        return false;
      }
      if (profBase(p) === 'turtle') {
        if (!hasB('walls') && buildOrder(['walls'])) return;
        if (divNow < cities.length * 8 + 3 && recruit(p.goldReserve)) return;
        if (buildOrder(['barracks', 'market', 'granary', 'workshop', 'library', 'temple', 'aqueduct', 'courthouse', 'university', 'guildhall', 'bank', 'port'])) return;
        if (divNow < cities.length * p.hardCapPerCity && recruit(0)) return;
      } else if (profBase(p) === 'balanced') {
        if (!hasB('walls') && buildOrder(['walls'])) return;
        if (divNow < cities.length * 4 + 2 && recruit(p.goldReserve)) return;
        if (setts + cities.length < p.maxCities && city.pop >= 4 && civ.gold >= 18 + 15) { if (G.queueSettler(st, civ, city.id).ok) return; }
        if (cities.length >= 2 && tryWonder(st, civ, city, p)) return;
        if (buildOrder(['market', 'granary', 'workshop', 'library', 'temple', 'barracks', 'aqueduct', 'courthouse', 'university', 'guildhall', 'bank', 'port'])) return;
        if (divNow < cities.length * p.hardCapPerCity && recruit(0)) return;
      } else if (profBase(p) === 'conquest') {
        if (p.coreFirst) {
          // 0.7.23 B-008：爆铺到 7 城 → 每城粮仓/工坊/市集/兵营/城墙 → 全面爆兵
          // 不设 maxDiv / 每城 hardCap 硬顶；多城可同时排队（queueRecruit）
          var botC2 = (window.__bot = window.__bot || {});
          if (setts + coreCityCount(st, civ) < p.maxCities && city.pop >= 4 && civ.gold >= 18 + 30) {
            if (G.queueSettler(st, civ, city.id).ok) return;
          }
          if (!botC2.coreDone) {
            if (buildOrder(CORE_BUILDINGS)) return;
            if (corePhaseReady(st, civ, p)) botC2.coreDone = true;
            else return; // 等前置科技（青铜铸造/营造术）或营造队列腾位
          }
          if (recruit(0)) return;
          // 0.7.32：不造兵的时候造工程队（上限 engineerMax），由 engineerTurn 派去改良地块
          if (p.engineer && engineerCount(st, civ) < (p.engineerMax || 4) && G.queueEngineer(st, civ, city.id).ok) return;
          return;
        }
        if (divNow < cities.length * 7 + 3 && recruit(p.goldReserve)) return;
        if (setts + cities.length < p.maxCities && city.pop >= 4 && civ.gold >= 18 + 30) { if (G.queueSettler(st, civ, city.id).ok) return; }
        if (buildOrder(['barracks', 'workshop', 'market', 'granary', 'walls', 'aqueduct', 'courthouse', 'library', 'temple', 'university', 'guildhall', 'bank', 'port'])) return;
        if (divNow < cities.length * p.hardCapPerCity && recruit(0)) return;
      } else if (profBase(p) === 'wide') {
        if (setts + cities.length < p.maxCities && city.pop >= 3 && civ.gold >= 18) { if (G.queueSettler(st, civ, city.id).ok) return; }
        if (!hasB('walls') && buildOrder(['walls'])) return;
        if (divNow < cities.length * 2 + 1 && recruit(p.goldReserve)) return;
        if (buildOrder(['granary', 'market', 'workshop', 'barracks', 'library', 'temple', 'aqueduct', 'courthouse', 'guildhall', 'university', 'bank', 'port'])) return;
        if (divNow < cities.length * p.hardCapPerCity && recruit(0)) return;
      } else if (profBase(p) === 'culture') {
        if (!hasB('walls') && buildOrder(['walls'])) return;
        if (divNow < cities.length * 3 + 2 && recruit(p.goldReserve)) return;
        if (setts + cities.length < p.maxCities && city.pop >= 4 && civ.gold >= 18 + 25) { if (G.queueSettler(st, civ, city.id).ok) return; }
        if (tryWonder(st, civ, city, p)) return;
        if (buildOrder(['library', 'temple', 'market', 'granary', 'workshop', 'university', 'barracks', 'aqueduct', 'courthouse', 'guildhall', 'bank', 'port'])) return;
        if (divNow < cities.length * p.hardCapPerCity && recruit(0)) return;
      }
    }
    function diplomacy(st, civ, p) {
      civ.wars.slice().forEach(function (eid) {
        var e = st.civs[eid]; if (!e || !e.alive) return;
        var since = (civ.warSince && civ.warSince[eid]) || st.turn;
        var dur = st.turn - since;
        var myP = G.civMilitaryPower(st, civ), theirP = G.civMilitaryPower(st, e);
        var losing = myP < theirP * 0.65 || civ.stability < 24;
        if (!p.noPeace && dur >= 6 && (losing || dur >= 12)) G.tryPeace(st, civ.id, eid);
      });
      if (p.warMode !== 'conquer' || st.turn < p.warStartTurn) return;
      if (p.blitz) { blitzDiplomacy(st, civ, p); return; }
      if (p.coreFirst) {
        // 宣战推迟到：7 城 + 每城五建筑完成（达成一次后不再回退，避免占领城拖住后续宣战）
        var botD = (window.__bot = window.__bot || {});
        if (!botD.coreDone) {
          if (!corePhaseReady(st, civ, p)) return;
          botD.coreDone = true;
        }
      }
      if (p.allInArmy) {
        if (!window.__armyReady || totalDiv(st, civ) < p.minDivToWar) return;
        if (p.sequentialWar) {
          var wt = nextWarTarget(st, civ, p);
          if (wt && civ.wars.indexOf(wt.id) < 0) G.declareWar(st, civ.id, wt.id);
          return;
        }
        if (civ.wars.length === 0) {
          st.civs.forEach(function (o) { if (o.alive && o.id !== civ.id) G.declareWar(st, civ.id, o.id); });
        }
        return;
      }
      if (civ.wars.length !== 0) return;
      var myP = G.civMilitaryPower(st, civ);
      var cands = st.civs.filter(function (o) { return o.alive && o.id !== civ.id; }).map(function (o) {
        return { o: o, d: minCityDist(st, civ, o), p: G.civMilitaryPower(st, o) };
      }).filter(function (x) { return x.d <= p.warRange && myP > x.p * p.warRatio + 6; });
      if (!cands.length) return;
      cands.sort(function (a, b) { return (a.p / a.d) - (b.p / b.d); });
      G.declareWar(st, civ.id, cands[0].o.id);
    }
    function allianceTurn(st, civ, p) {
      if (!p.alliance) return;
      st.civs.forEach(function (o) {
        if (!o.alive || o.id === civ.id || G.isWar(st, civ.id, o.id)) return;
        if (G.areAllies && G.areAllies(st, civ.id, o.id)) return;
        var rel = ((civ.rel[o.id] || 0) + (o.rel[civ.id] || 0)) / 2;
        if (rel >= 25 && rel < 60 && civ.gold >= 70) G.sendGift(st, civ.id, o.id);
        if (rel >= 50 && G.formAlliance) G.formAlliance(st, civ.id, o.id);
      });
    }
    function tradeTurn(st, civ, p) {
      if (!G.proposeTrade || !G.tradeWillingness) return;
      window.__tradeLog = window.__tradeLog || {signed: 0, tariff: 0, dump: 0, monopoly: 0, embargo: 0};
      var tariffTarget = (p.tariff !== undefined) ? p.tariff : (profBase(p) === 'wide' ? 5 : (profBase(p) === 'conquest' ? 15 : 10));
      var policy = p.tradePolicy || (profBase(p) === 'conquest' ? 'war' : (profBase(p) === 'wide' ? 'expand' : 'fair'));
      st.civs.forEach(function (o) {
        if (!o.alive || o.id === civ.id) return;
        if (!civ.tradeAgreements[o.id] && !G.isWar(st, civ.id, o.id) && !(civ.tradeEmbargo && civ.tradeEmbargo[o.id])) {
          if (G.tradeWillingness(st, o, civ) >= 45) {
            var pr = G.proposeTrade(st, civ.id, o.id);
            if (pr && pr.ok) window.__tradeLog.signed++;
          }
        }
        if (civ.tradeAgreements[o.id] && civ.tradeTariffs[o.id] === undefined) {
          if (G.setTariff(st, civ.id, o.id, tariffTarget).ok) window.__tradeLog.tariff++;
        }
      });
      if (policy !== 'fair' && st.turn > 24 && civ.gold > 150) {
        var used = window.__tradeWarUsed = window.__tradeWarUsed || {};
        st.civs.some(function (o) {
          if (!o.alive || o.id === civ.id || used[o.id]) return false;
          var ti = G.tradeInfo(st, civ, o);
          if (!ti || !ti.active) return false;
          if (policy === 'war' && civ.gold >= 200) {
            var rm = G.tradeMonopoly(st, civ.id, o.id);
            if (rm.ok) { window.__tradeLog.monopoly++; used[o.id] = true; return true; }
          }
          if (civ.gold >= 150) {
            var rd = G.tradeDump(st, civ.id, o.id);
            if (rd.ok) { window.__tradeLog.dump++; used[o.id] = true; return true; }
          }
          return false;
        });
      }
    }
    function cultureTurn(st, civ, p) {
      if (!G.buyPolicy || !G.policySlots) return;
      window.__cultureLog = window.__cultureLog || { bought: 0, toggled: 0, rushed: 0 };
      var slots = G.policySlots(civ);
      if ((civ.policies || []).length < slots) {
        var waiting = (civ.policyOwned || []).filter(function (id) { return (civ.policies || []).indexOf(id) < 0; });
        if (waiting.length) {
          if (G.togglePolicy(st, civ.id, waiting[0]).ok) window.__cultureLog.toggled++;
        } else {
          var cards = C.POLICY_CARDS.slice().sort(function (a, b) { return a.cost - b.cost; });
          for (var i = 0; i < cards.length; i++) {
            var card = cards[i];
            if ((civ.policyOwned || []).indexOf(card.id) < 0 && (civ.culture || 0) >= card.cost + 30) {
              if (G.buyPolicy(st, civ.id, card.id).ok) { window.__cultureLog.bought++; break; }
            }
          }
        }
      }
      if (civ.focus && (civ.culture || 0) >= (C.FOCUS_RUSH_COST || 25) + 40) {
        if (G.rushFocus(st, civ.id).ok) window.__cultureLog.rushed++;
      }
    }
    function religionTurn(st, civ, p) {
      if (!G.chooseReligion) return;
      window.__religionLog = window.__religionLog || { chosen: 0, favor: 0, missions: 0 };
      if (!civ.religion) {
        var map = { turtle: 'nature', balanced: 'scholars', conquest: 'ancestors', wide: 'merchants', culture: 'scholars' };
        if (G.chooseReligion(st, civ.id, map[profBase(p)] || C.RELIGION_IDS[0]).ok) window.__religionLog.chosen++;
      }
      if (G.buyFavor && civ.religion && G.buyFavor(st, civ.id).ok) window.__religionLog.favor++;
      if (G.sendMission && civ.religion && (civ.faith || 0) >= 50) {
        var target = st.civs.filter(function (o) { return o.alive && o.id !== civ.id; }).sort(function (a, b) {
          return (a.religion ? 1 : 0) - (b.religion ? 1 : 0);
        })[0];
        if (target && G.sendMission(st, civ.id, target.id).ok) window.__religionLog.missions++;
      }
    }
    function greatTurn(st, civ, p) {
      window.__greatLog = window.__greatLog || { awarded: 0, used: 0 };
      if (!G.useGreatAbility) return;
      (civ.greatPeople || []).forEach(function (id) {
        var ch = G.getChar ? G.getChar(st, id) : null;
        if (!ch || !ch.alive || ch.civId !== civ.id || ch.prisonerOf) return;
        if (ch.greatType === 'general' && !ch.armyId) {
          var ar = st.armies.filter(function (a) { return a.owner === civ.id && !a.settler && !a.engineer; })[0];
          if (ar && G.assignChar) G.assignChar(st, civ, ch.id, { type: 'army', id: ar.id });
        }
        if (G.useGreatAbility(st, civ.id, id).ok) window.__greatLog.used++;
      });
    }
    function resourceTurn(st, civ, p) {
      if (!G.strategicSummary) return;
      window.__resLog = window.__resLog || { sold: 0, preSold: 0, ratioSet: 0 };
      if (window.__resLog.ratioSet === 0) { if (G.setGrainRatio(st, civ.id, 0.3).ok) window.__resLog.ratioSet++; }
      var sum = G.strategicSummary(st, civ);
      ['salt', 'iron', 'grain'].forEach(function (rid) {
        var r = sum.rows[rid];
        var keep = (rid === 'grain') ? 80 : (rid === 'iron' ? 25 : 12);
        if (r.stock > keep + 10) {
          var q = Math.min(10, Math.floor(r.stock - keep));
          if (q > 0 && G.sellStrategic(st, civ.id, rid, q).ok) window.__resLog.sold++;
        }
        if (st.turn > 30 && r.stock > keep && rid === 'salt' && window.__resLog.preSold < 3) {
          if (G.sellStrategicOutput(st, civ.id, rid, 5).ok) window.__resLog.preSold++;
        }
      });
    }
    function pickTactic(st, civ, army, targetTile) {
      var best = 'steady', bw = -1;
      ['steady', 'assault', 'flank'].forEach(function (id) {
        var pv = G.previewAttack(st, civ.id, army.id, targetTile, id);
        if (pv.ok && pv.winProb > bw + 0.001) { bw = pv.winProb; best = id; }
      });
      return best;
    }
    function advanceTo(st, civ, army, targetTile) {
      if (!army || army.mp <= 0 || !G.getArmy(st, army.id)) return false;
      if (army.tile === targetTile) return false;
      var p = G.findPath(st, civ.id, army.tile, targetTile, {});
      if (!p) return false;
      if (p.cost <= army.mp) { var res = G.moveArmy(st, civ.id, army.id, targetTile, {}); return !!(res && res.ok); }
      var acc = 0, dest = army.tile, prev = army.tile;
      for (var i = 1; i < p.path.length; i++) {
        var idx = p.path[i];
        var c = G.stepMoveCost(st, prev, idx, civ.id, !!army.fleet);
        if (!isFinite(c) || acc + c > army.mp) break;
        var occupied = st.armies.some(function (x) { return x.tile === idx && x.id !== army.id; }) || !!G.cityCenterAt(st, idx);
        if (occupied && idx !== targetTile) break;
        acc += c; dest = idx; prev = idx;
      }
      if (dest === army.tile) return false;
      var r = G.moveArmy(st, civ.id, army.id, dest, {});
      return !!(r && r.ok);
    }
    function militaryTurn(st, civ, p) {
      var myCities = citiesOf(st, civ);
      if (!myCities.length) return;
      var wars = civ.wars.slice();
      var enemies = [];
      st.armies.forEach(function (a) { if (a.owner === civ.id || !a.divisions.length) return; if (a.owner === -1 || civ.wars.indexOf(a.owner) >= 0) enemies.push(a); });
      var armies = standing(st, civ).sort(function (a, b) { return b.divisions.length - a.divisions.length; });
      function nearestCityDist(tile) { var best = 999; myCities.forEach(function (c) { var d = M.tileDist(st, tile, c.tile); if (d < best) best = d; }); return best; }
      var urgent = enemies.filter(function (e) { return nearestCityDist(e.tile) <= 3; });
      for (var ai = 0; ai < armies.length; ai++) {
        var army = armies[ai];
        if (!G.getArmy(st, army.id) || army.mp <= 0) continue;
        var reach = G.reachableTiles(st, civ.id, army);
        var bestTile = null, bestScore = -1;
        Object.keys(reach).forEach(function (k) {
          if (!reach[k].attack) return;
          var tt = Number(k);
          var pv = G.previewAttack(st, civ.id, army.id, tt, 'steady');
          if (!pv.ok) return;
          var score = pv.winProb * 100 + (pv.kind === 'city' ? 15 : 0) + (pv.kind === 'settler' ? 5 : 0);
          if (pv.winProb >= p.attackThreshold && score > bestScore) { bestScore = score; bestTile = tt; }
        });
        if (bestTile !== null) {
          var res = G.moveArmy(st, civ.id, army.id, bestTile, { tactic: pickTactic(st, civ, army, bestTile) });
          if (res && res.ok) continue;
        }
        if (wars.length === 0) {
          var bandit = null, bd = 5;
          enemies.forEach(function (e) { if (e.owner !== -1) return; var d = M.tileDist(st, army.tile, e.tile); if (d < bd) { bd = d; bandit = e; } });
          if (bandit) { if (advanceTo(st, civ, army, bandit.tile)) continue; }
        }
        if (wars.length > 0) {
          if (p.warMode !== 'conquer') {
            var near = urgent.slice().sort(function (a, b) { return M.tileDist(st, army.tile, a.tile) - M.tileDist(st, army.tile, b.tile); })[0];
            if (near) { if (advanceTo(st, civ, army, near.tile)) continue; }
            var home = myCities.slice().sort(function (a, b) { return M.tileDist(st, army.tile, a.tile) - M.tileDist(st, army.tile, b.tile); })[0];
            if (home && army.tile !== home.tile) advanceTo(st, civ, army, home.tile);
          } else {
            if (urgent.length) {
              var near2 = urgent.slice().sort(function (a, b) { return M.tileDist(st, army.tile, a.tile) - M.tileDist(st, army.tile, b.tile); })[0];
              if (near2 && M.tileDist(st, near2.tile, myCities[0].tile) <= 3) {
                var pv2 = G.previewAttack(st, civ.id, army.id, near2.tile, 'steady');
                if (pv2.ok && pv2.winProb >= 0.5) { if (G.moveArmy(st, civ.id, army.id, near2.tile, { tactic: 'assault' }).ok) continue; }
                if (advanceTo(st, civ, army, near2.tile)) continue;
              }
            }
            var targets = [];
            wars.forEach(function (eid) { var e = st.civs[eid]; if (e && e.alive) citiesOf(st, e).forEach(function (c) { targets.push(c); }); });
            var capIds = (st.originalCapitals || []).map(function (o) { return o.cityId; });
            targets.sort(function (a, b) {
              if (p.targetCapitals) { var ca = capIds.indexOf(a.id) >= 0 ? 0 : 1, cb = capIds.indexOf(b.id) >= 0 ? 0 : 1; if (ca !== cb) return ca - cb; }
              return M.tileDist(st, army.tile, a.tile) - M.tileDist(st, army.tile, b.tile);
            });
            for (var ti = 0; ti < Math.min(4, targets.length); ti++) { if (advanceTo(st, civ, army, targets[ti].tile)) break; }
          }
        }
      }
      if (armies.length > 1) {
        var main = armies[0];
        for (var i = 1; i < armies.length; i++) {
          var a = armies[i]; if (!G.getArmy(st, a.id) || a.mp <= 0) continue;
          if (M.tileDist(st, a.tile, main.tile) > 10) continue;
          var pp = G.findPath(st, civ.id, a.tile, main.tile, {});
          if (pp && pp.cost <= a.mp) G.moveArmy(st, civ.id, a.id, main.tile, { merge: true });
        }
      }
    }
    function movePartial(st, civ, army, path, goalTile) {
      var acc = 0, dest = army.tile, prev = army.tile;
      for (var i = 1; i < path.path.length; i++) {
        var idx = path.path[i];
        if (idx === goalTile && G.cityCenterAt(st, idx)) break;
        var c = G.stepMoveCost(st, prev, idx, civ.id, !!army.fleet);
        if (!isFinite(c) || acc + c > army.mp) break;
        var ccIdx = G.cityCenterAt(st, idx);
        var occupied = st.armies.some(function (x) { return x.tile === idx && x.id !== army.id && x.owner !== civ.id; }) || !!(ccIdx && ccIdx.owner !== civ.id);
        if (occupied) break;
        acc += c; dest = idx; prev = idx;
      }
      if (dest !== army.tile) G.moveArmy(st, civ.id, army.id, dest, {});
    }
    function botCityList(st) { return (st.cities || []).filter(function (c) { return c && c.owner !== null && c.owner !== undefined; }); }
    function botStepToward(st, civ, army, goalTile, isGather) {
      if (!army || army.mp <= 0) return false;
      var path = G.findPath(st, civ.id, army.tile, goalTile, {});
      if (path && path.cost > army.mp) {
        // 和 AI 的 armyPath 一样：当前最短路上有单步消耗 > 本年 MP 时，
        // 改走“每条边都 ≤ 本年 MP”的绕行路线，避免在河边/丘陵前永久站桩。
        var slowPath = G.findPath(st, civ.id, army.tile, goalTile, { maxStep: army.mp });
        if (slowPath) path = slowPath;
      }
      var curCost = path ? path.cost : Infinity;
      if (path && path.path.length > 1) {
        var acc = 0, dest = army.tile, prev = army.tile;
        for (var i = 1; i < path.path.length; i++) {
          var idx = path.path[i];
          if (idx === goalTile) break;
          var c = G.stepMoveCost(st, prev, idx, civ.id, !!army.fleet);
          if (!isFinite(c) || acc + c > army.mp) break;
          var cc = G.cityCenterAt(st, idx);
          if (cc && cc.owner !== civ.id) break;
          if (st.armies.some(function (x) { return x.tile === idx && x.id !== army.id && x.owner !== civ.id; })) break;
          acc += c; dest = idx; prev = idx;
        }
        if (dest !== army.tile) { var r1 = G.moveArmy(st, civ.id, army.id, dest, {}); window.__botLast = { kind: isGather ? 'gather' : 'step', ok: !!(r1 && r1.ok), msg: r1 && r1.msg, dest: dest }; return !!(r1 && r1.ok); }
      }
      // 沿路径走不动（ZoC/地形）→ 在可达格里选「到目标真实路径代价最小」的格，绕开阻塞
      var reach = G.reachableTiles(st, civ.id, army);
      var bestT = -1, bestC = curCost - 0.01;
      Object.keys(reach).forEach(function (k) {
        var tt = Number(k);
        if (tt === army.tile || reach[k].attack) return;
        if (st.armies.some(function (x) { return x.tile === tt && x.id !== army.id; })) return;
        var cc2 = G.cityCenterAt(st, tt); if (cc2 && cc2.owner !== civ.id) return;
        var pp = G.findPath(st, civ.id, tt, goalTile, {});
        if (!pp) return;
        if (pp.cost < bestC) { bestC = pp.cost; bestT = tt; }
      });
      if (bestT >= 0) { var r2 = G.moveArmy(st, civ.id, army.id, bestT, {}); window.__botLast = { kind: isGather ? 'gather2' : 'step2', ok: !!(r2 && r2.ok), msg: r2 && r2.msg, dest: bestT }; return !!(r2 && r2.ok); }
      window.__botLast = { kind: isGather ? 'gather0' : 'step0', ok: false, msg: 'no move', curCost: curCost };
      return false;
    }
    function botAttackBest(st, civ, army, p) {
      var reach = G.reachableTiles(st, civ.id, army);
      var best = null, bestSc = -1, bestTac = 'steady';
      Object.keys(reach).forEach(function (k) {
        if (!reach[k].attack) return;
        var tt = Number(k);
        ['steady', 'assault', 'flank'].forEach(function (tac) {
          var pv = G.previewAttack(st, civ.id, army.id, tt, tac);
          if (!pv || !pv.ok) return;
          var sc = pv.winProb * 100 + (pv.kind === 'city' ? 30 : 0);
          var need = pv.kind === 'city' ? p.attackThreshold : Math.min(p.attackThreshold, 0.55);
          if (pv.winProb >= need && sc > bestSc) { bestSc = sc; best = tt; bestTac = tac; }
        });
      });
      if (best !== null) { var r3 = G.moveArmy(st, civ.id, army.id, best, { tactic: bestTac }); window.__botLast = { kind: 'attack', ok: !!(r3 && r3.ok), msg: r3 && r3.msg, dest: best, tac: bestTac }; return !!(r3 && r3.ok); }
      return false;
    }
    function isOriginalCapitalCity(st, city) {
      return !!(city && (st.originalCapitals || []).some(function (o) { return o.cityId === city.id; }));
    }
    function armyDivMove(st, d) {
      var t = G.getTemplate(st, d.tpl);
      if (!t) return 3;
      var dr = LC.deriveTemplate(t.comp);
      return dr.move || 3;
    }
    function splitOffGarrison(st, civ, army, count) {
      if (!army || army.divisions.length < count + 6) return null;
      // 优先把慢的重甲留给守军，让主力保持较高 MP。
      var ranked = army.divisions.map(function (d, i) { return { d: d, i: i, mv: armyDivMove(st, d) }; });
      ranked.sort(function (a, b) { return a.mv - b.mv; });
      var picked = ranked.slice(0, count).map(function (x) { return x.d; });
      picked.forEach(function (d) { var i = army.divisions.indexOf(d); if (i >= 0) army.divisions.splice(i, 1); });
      var na = G._internal.newArmy(st, civ.id, army.tile);
      na.divisions = picked;
      na.mp = G.maxArmyMP(st, na);
      na.__b008Garrison = true;
      return na;
    }
    function splitExcessGarrison(st, civ, army, gsize) {
      if (!army || !army.__b008Garrison || army.divisions.length <= gsize) return null;
      // 城内新兵会并入驻军；驻军超过 3-4 师后，把多出来的快速部队拆成野战军交给主力。
      var ranked = army.divisions.map(function (d, i) { return { d: d, i: i, mv: armyDivMove(st, d) }; });
      ranked.sort(function (a, b) { return b.mv - a.mv; });
      var extra = ranked.slice(0, army.divisions.length - gsize).map(function (x) { return x.d; });
      extra.forEach(function (d) { var i = army.divisions.indexOf(d); if (i >= 0) army.divisions.splice(i, 1); });
      var na = G._internal.newArmy(st, civ.id, army.tile);
      na.divisions = extra;
      na.mp = G.maxArmyMP(st, na);
      return na;
    }
    function ensureGarrisons(st, civ, p) {
      var gsize = p.garrisonDiv || 0;
      if (!gsize) return;
      var all = standing(st, civ);
      var holds = citiesOf(st, civ).filter(function (c) { return isOriginalCapitalCity(st, c); });
      // 已在原始首都的小股驻军固定为守军，避免被主力抽走。
      all.forEach(function (a) {
        if (a.__b008Garrison || a.divisions.length > gsize) return;
        var c = G.cityCenterAt(st, a.tile);
        if (!c || c.owner !== civ.id || !isOriginalCapitalCity(st, c)) return;
        if (all.some(function (x) { return x.__b008Garrison && x.tile === a.tile; })) return;
        if (all.some(function (x) { return x.id !== a.id && x.divisions.length > gsize; })) a.__b008Garrison = true;
      });
      all.forEach(function (a) {
        if (a.__b008Garrison && a.divisions.length > gsize) splitExcessGarrison(st, civ, a, gsize);
      });
      holds.forEach(function (c) {
        var at = standing(st, civ).filter(function (a) { return a.tile === c.tile; });
        if (at.some(function (a) { return a.__b008Garrison; })) return;
        var donorNeed = ((p.blitz ? (p.blitzGarrisonDonor || 14) : (p.minDivToWar || 12)) + gsize);
        var donor = at.filter(function (a) { return !a.__b008Garrison && a.divisions.length >= donorNeed; }).sort(function (a, b) { return b.divisions.length - a.divisions.length; })[0];
        if (!donor) return;
        splitOffGarrison(st, civ, donor, gsize);
      });
    }
    function fieldArmies(st, civ) {
      var all = standing(st, civ);
      var field = all.filter(function (a) { return !a.__b008Garrison; });
      return field.length ? field : all;
    }
    function tryAttackTile(st, civ, army, tile, p, need) {
      if (!army || army.mp <= 0 || !G.getArmy(st, army.id)) return false;
      var path = G.findPath(st, civ.id, army.tile, tile, {});
      if (!path || path.cost > army.mp) return false;
      var best = null, bestProb = -1;
      ['steady', 'assault', 'flank'].forEach(function (tac) {
        var pv = G.previewAttack(st, civ.id, army.id, tile, tac);
        if (pv && pv.ok && pv.winProb > bestProb) { bestProb = pv.winProb; best = tac; }
      });
      if (!best || bestProb < need) return false;
      var r = G.moveArmy(st, civ.id, army.id, tile, { tactic: best });
      if (r && r.ok) window.__botLast = { kind: 'defend-attack', ok: true, dest: tile, tac: best, msg: r.msg, need: need, winProb: bestProb };
      return !!(r && r.ok);
    }
    function botPathTo(st, civ, army, tile) {
      var path = G.findPath(st, civ.id, army.tile, tile, {});
      if (!path) return null;
      if (path.cost <= army.mp) return path;
      var stepPath = G.findPath(st, civ.id, army.tile, tile, { maxStep: army.mp });
      if (stepPath) return stepPath;
      path.blocked = true;
      return path;
    }
    function clearBlocker(st, civ, p, main) {
      // 全图寻路被敌军/流寇堵在关隘时，先清掉最近的拦路军团，再恢复对城市的寻路。
      var cands = [];
      st.armies.forEach(function (a) {
        if (a.owner === civ.id || !a.divisions.length || a.owner === null) return;
        if (a.owner >= 0 && civ.wars.indexOf(a.owner) < 0) return;
        var path = G.findPath(st, civ.id, main.tile, a.tile, {});
        if (path) cands.push({ army: a, path: path });
      });
      if (!cands.length) return false;
      cands.sort(function (a, b) { return a.path.cost - b.path.cost || b.army.divisions.length - a.army.divisions.length; });
      var pick = cands[0];
      if (pick.path.cost <= main.mp && tryAttackTile(st, civ, main, pick.army.tile, p, Math.min(p.attackThreshold, 0.55))) return true;
      return botStepToward(st, civ, main, pick.army.tile, false);
    }
    function defendHome(st, civ, p, main) {
      if (!civ.wars || !civ.wars.length || !main) return false;
      var radius = p.homeDefenseRadius || 3;
      var holds = citiesOf(st, civ).filter(function (c) { return isOriginalCapitalCity(st, c); });
      var urgent = [];
      holds.forEach(function (c) {
        var near = [];
        st.armies.forEach(function (a) {
          if (a.owner === civ.id || !a.divisions.length || a.owner === null || a.owner === -1) return;
          if (civ.wars.indexOf(a.owner) < 0) return;
          if (M.tileDist(st, a.tile, c.tile) <= radius) near.push(a);
        });
        if (!near.length) return;
        var threatDiv = 0, defDiv = 0;
        near.forEach(function (a) { threatDiv += a.divisions.length; });
        st.armies.forEach(function (a) { if (a.owner === civ.id && a.tile === c.tile) defDiv += a.divisions.length; });
        var worst = near.slice().sort(function (a, b) { return b.divisions.length - a.divisions.length; })[0];
        var ownCap = c.id === civ.capitalCityId;
        if (threatDiv > defDiv + 1 || (ownCap && threatDiv > defDiv) || c.hp < c.maxHp * 0.45) {
          urgent.push({ city: c, threat: worst, threatDiv: threatDiv, defDiv: defDiv });
        }
      });
      if (!urgent.length) return false;
      urgent.sort(function (a, b) {
        var ao = a.city.id === civ.capitalCityId ? 0 : 1, bo = b.city.id === civ.capitalCityId ? 0 : 1;
        if (ao !== bo) return ao - bo;
        return M.tileDist(st, main.tile, a.threat.tile) - M.tileDist(st, main.tile, b.threat.tile);
      });
      var u = urgent[0];
      if (tryAttackTile(st, civ, main, u.threat.tile, p, Math.min(p.attackThreshold, 0.55))) return true;
      var dest = u.threat.tile;
      var path = G.findPath(st, civ.id, main.tile, dest, {});
      if (!path) { dest = u.city.tile; path = G.findPath(st, civ.id, main.tile, dest, {}); }
      if (!path || path.cost > (p.homeDefenseMaxCost || 80)) return false;
      if (botStepToward(st, civ, main, dest, false)) { if (window.__botLast) window.__botLast.defend = true; return true; }
      return false;
    }
    function botPickTarget(st, civ, p, main) {
      var bot = (window.__bot = window.__bot || {});
      var wset = {}; (civ.wars || []).forEach(function (id) { wset[id] = 1; });
      function validTarget(c) { return c && c.owner !== null && c.owner !== undefined && c.owner !== civ.id && wset[c.owner] && (G.getCiv(st, c.owner) || {}).alive; }
      bot.skip = bot.skip || {};
      var caps = st.originalCapitals || [];
      function capRank(c) { return caps.some(function (o) { return o.cityId === c.id; }) ? 0 : 1; }
      if (bot.targetId) {
        var cur = G.getCity(st, bot.targetId);
        var curPath = validTarget(cur) && !(bot.skip[bot.targetId] && st.turn < bot.skip[bot.targetId]) ? G.findPath(st, civ.id, main.tile, cur.tile, {}) : null;
        if (curPath) {
          if (typeof bot.targetHp !== 'number') bot.targetHp = cur.hp;
          if (cur.hp > bot.targetHp + 0.5) bot.targetRecover = (bot.targetRecover || 0) + 1;
          else if (cur.hp < bot.targetHp - 0.5) bot.targetRecover = 0;
          bot.targetHp = cur.hp;
          // 城防连续恢复：释放目标，过一段时间再试。走不到的停滞由 allInMilitary 的 bot.stuck 处理。
          if ((bot.targetRecover || 0) >= 2) {
            bot.skip[cur.id] = st.turn + 12;
            bot.targetId = null; bot.targetCost = null; bot.targetRecover = 0; bot.targetBlocked = false;
          } else {
            var livePath = botPathTo(st, civ, main, cur.tile);
            bot.targetBlocked = !!(livePath && livePath.blocked);
            return cur;
          }
        } else {
          bot.targetId = null; bot.targetCost = null; bot.targetRecover = 0; bot.targetBlocked = false;
        }
      }
      var allCands = botCityList(st).filter(validTarget).map(function (c) {
        var path = botPathTo(st, civ, main, c.tile);
        return path ? { c: c, path: path, blocked: !!path.blocked } : null;
      }).filter(Boolean);
      if (!allCands.length) return null;
      var cands = allCands.filter(function (x) { return !(bot.skip[x.c.id] && st.turn < bot.skip[x.c.id]); });
      if (!cands.length) cands = allCands;
      if (!cands.length) return null;
      if (bot.focusCiv !== undefined && bot.focusCiv !== null) {
        var focus = G.getCiv(st, bot.focusCiv);
        if (focus && focus.alive) {
          var focused = cands.filter(function (x) { return x.c.owner === focus.id; });
          if (focused.length) cands = focused;
        }
      }
      cands.sort(function (a, b) {
        if (a.blocked !== b.blocked) return a.blocked - b.blocked;
        if (p.targetCapitals) { var ca = capRank(a.c), cb = capRank(b.c); if (ca !== cb) return ca - cb; }
        return a.path.cost - b.path.cost || a.c.hp - b.c.hp;
      });
      var pick = cands[0];
      if (bot.skip[pick.c.id]) delete bot.skip[pick.c.id];
      bot.targetId = pick.c.id;
      bot.targetCost = pick.path.cost;
      bot.targetHp = pick.c.hp;
      bot.targetRecover = 0;
      bot.targetBlocked = !!pick.blocked;
      return pick.c;
    }
    // ===== 0.7.31b blitz（仅 p.blitz 的 vdom / vuni 启用）：忽略占位敌人求路、无 skip、无等待 =====
    function blitzAllowedTile(st, civ, warSet, t, anyTerritory) {
      if (!t) return false;
      if (t.terrain === 'river') {
        if (t.feature === 'ford' || (t.bridge !== undefined && t.bridge === civ.id)) return true;
        return (civ.techs || []).indexOf('navigation') >= 0;
      }
      var ter = C.TERRAIN[t.terrain];
      if (!ter || !ter.pass) return false;
      if (anyTerritory) return true;
      if (t.owner === null || t.owner === undefined || t.owner === civ.id) return true;
      return !!warSet[t.owner];
    }
    function blitzDijkstraFrom(st, civ, startTile, warSet, anyTerritory) {
      var n = st.cols * st.rows;
      var dist = new Array(n); for (var i = 0; i < n; i++) dist[i] = Infinity;
      if (startTile === null || startTile === undefined || !st.tiles[startTile]) return dist;
      var heap = [{ i: startTile, d: 0 }]; dist[startTile] = 0;
      function push(d, i) { heap.push({ d: d, i: i }); var k = heap.length - 1; while (k > 0) { var p = (k - 1) >> 1; if (heap[p].d <= heap[k].d) break; var tmp = heap[p]; heap[p] = heap[k]; heap[k] = tmp; k = p; } }
      function pop() { var top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; var k = 0; for (;;) { var l = k * 2 + 1, r = l + 1, m = k; if (l < heap.length && heap[l].d < heap[m].d) m = l; if (r < heap.length && heap[r].d < heap[m].d) m = r; if (m === k) break; var tmp = heap[m]; heap[m] = heap[k]; heap[k] = tmp; k = m; } } return top; }
      while (heap.length) {
        var top = pop(), u = top.i; if (top.d > dist[u] + 1e-9) continue;
        var ut = st.tiles[u]; var dirs = (ut.r & 1) ? M.ODD_DIRS : M.EVEN_DIRS;
        for (var k = 0; k < 6; k++) {
          var nq = ut.q + dirs[k][0], nr = ut.r + dirs[k][1];
          if (!M.inBounds(st, nq, nr)) continue;
          var v = nr * st.cols + nq; var vt = st.tiles[v];
          if (!blitzAllowedTile(st, civ, warSet, vt, anyTerritory)) continue;
          var c = G.stepMoveCost(st, u, v, civ.id, false);
          if (!isFinite(c)) continue;
          var nd = top.d + c;
          if (nd < dist[v] - 1e-9) { dist[v] = nd; push(nd, v); }
        }
      }
      return dist;
    }
    // 反向 Dijkstra：dist[u] = 从 u 走到 goalTile 的代价（把 ZoC/地形/占领区的入射代价算在正确的方向上）
    function blitzDistTo(st, civ, goalTile, warSet, anyTerritory) {
      var n = st.cols * st.rows;
      var dist = new Array(n); for (var i = 0; i < n; i++) dist[i] = Infinity;
      if (goalTile === null || goalTile === undefined || !st.tiles[goalTile]) return dist;
      var heap = [{ i: goalTile, d: 0 }]; dist[goalTile] = 0;
      function push(d, i) { heap.push({ d: d, i: i }); var k = heap.length - 1; while (k > 0) { var p = (k - 1) >> 1; if (heap[p].d <= heap[k].d) break; var tmp = heap[p]; heap[p] = heap[k]; heap[k] = tmp; k = p; } }
      function pop() { var top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; var k = 0; for (;;) { var l = k * 2 + 1, r = l + 1, m = k; if (l < heap.length && heap[l].d < heap[m].d) m = l; if (r < heap.length && heap[r].d < heap[m].d) m = r; if (m === k) break; var tmp = heap[m]; heap[m] = heap[k]; heap[k] = tmp; k = m; } } return top; }
      while (heap.length) {
        var top = pop(), u = top.i; if (top.d > dist[u] + 1e-9) continue;
        var ut = st.tiles[u]; var dirs = (ut.r & 1) ? M.ODD_DIRS : M.EVEN_DIRS;
        for (var k = 0; k < 6; k++) {
          var nq = ut.q + dirs[k][0], nr = ut.r + dirs[k][1];
          if (!M.inBounds(st, nq, nr)) continue;
          var v = nr * st.cols + nq; var vt = st.tiles[v];
          if (!blitzAllowedTile(st, civ, warSet, vt, anyTerritory)) continue;
          var c = G.stepMoveCost(st, v, u, civ.id, false);
          if (!isFinite(c)) continue;
          var nd = top.d + c;
          if (nd < dist[v] - 1e-9) { dist[v] = nd; push(nd, v); }
        }
      }
      return dist;
    }
    function blitzAdvanceTo(st, civ, army, distTo, isGather) {
      if (!army || army.mp <= 0) return false;
      var reach = G.reachableTiles(st, civ.id, army);
      var cur = distTo[army.tile];
      var bestD = isFinite(cur) ? cur - 1e-6 : Infinity;
      var bestT = -1, bestCost = Infinity;
      Object.keys(reach).forEach(function (k) {
        var tt = Number(k);
        if (reach[k].attack) return;
        var dd = distTo[tt]; if (!isFinite(dd)) return;
        if (dd < bestD || (Math.abs(dd - bestD) <= 1e-6 && reach[k].cost < bestCost)) { bestD = dd; bestT = tt; bestCost = reach[k].cost; }
      });
      if (bestT < 0) return false;
      var r = G.moveArmy(st, civ.id, army.id, bestT, {});
      window.__botLast = { kind: isGather ? 'gather' : 'march', ok: !!(r && r.ok), msg: r && r.msg, dest: bestT };
      return !!(r && r.ok);
    }
    function blitzAttackIfPossible(st, civ, p, army, goal) {
      var reach = G.reachableTiles(st, civ.id, army);
      var best = null;
      var cityNeed = (p.blitzCityWin !== undefined) ? Math.max(p.attackThreshold, p.blitzCityWin) : p.attackThreshold;
      var fieldNeed = (p.blitzFieldWin !== undefined) ? p.blitzFieldWin : 0.62;
      Object.keys(reach).forEach(function (k) {
        if (!reach[k].attack) return;
        var tt = Number(k);
        ['steady', 'assault', 'flank'].forEach(function (tac) {
          var pv = G.previewAttack(st, civ.id, army.id, tt, tac);
          if (!pv || !pv.ok) return;
          var isCity = pv.kind === 'city';
          // 只啃锁定目标城：避免一年换一座城，城防每年 +10 回满，永远攻不下。
          if (isCity && (!goal || tt !== goal.tile)) return;
          var need = isCity ? cityNeed : fieldNeed;
          if (pv.winProb < need) return;
          var sc = pv.winProb * 100 + (isCity ? 30 : 0) + (goal && tt === goal.tile ? (isCity ? 15 : 8) : 0);
          if (isCity && pv.winProb >= 0.9) sc += (pv.dmgIfWin || 0) * 0.5;
          if (!best || sc > best.sc) best = { sc: sc, tile: tt, tac: tac, kind: pv.kind, win: pv.winProb };
        });
      });
      if (!best) return false;
      var r = G.moveArmy(st, civ.id, army.id, best.tile, { tactic: best.tac });
      window.__botLast = { kind: best.kind === 'city' ? 'siege' : 'field', ok: !!(r && r.ok), msg: r && r.msg, dest: best.tile, tac: best.tac, win: Math.round(best.win * 100) / 100 };
      return !!(r && r.ok);
    }
    function blitzForceAttack(st, civ, p, army, goal) {
      var reach = G.reachableTiles(st, civ.id, army);
      var best = null;
      Object.keys(reach).forEach(function (k) {
        if (!reach[k].attack) return;
        var tt = Number(k);
        ['steady', 'assault', 'flank'].forEach(function (tac) {
          var pv = G.previewAttack(st, civ.id, army.id, tt, tac);
          if (!pv || !pv.ok) return;
          var isCity = pv.kind === 'city';
          if (isCity && (!goal || tt !== goal.tile)) return;
          if (pv.winProb < 0.42) return;
          var sc = pv.winProb * 100 + (isCity ? 20 : 0) + (goal && tt === goal.tile ? 10 : 0);
          if (!best || sc > best.sc) best = { sc: sc, tile: tt, tac: tac, kind: pv.kind, win: pv.winProb };
        });
      });
      if (!best) return false;
      var r = G.moveArmy(st, civ.id, army.id, best.tile, { tactic: best.tac });
      window.__botLast = { kind: 'force', ok: !!(r && r.ok), msg: r && r.msg, dest: best.tile, win: Math.round(best.win * 100) / 100 };
      return !!(r && r.ok);
    }
    function blitzPickGoalFor(st, civ, p, army, usedGoal) {
      var warSet = {}; (civ.wars || []).forEach(function (id) { warSet[id] = 1; });
      var anyMap = blitzDijkstraFrom(st, civ, army.tile, warSet, true);
      var realMap = blitzDijkstraFrom(st, civ, army.tile, warSet, false);
      var best = null;
      function consider(c, bonus) {
        if (!c || usedGoal[c.id] || c.owner === civ.id) return;
        var real = realMap[c.tile], dd = anyMap[c.tile];
        if (!isFinite(real) && !isFinite(dd)) return;
        if (!isFinite(real)) real = dd + 25;
        var sc = real + bonus;
        if (!best || sc < best.sc) best = { c: c, sc: sc };
      }
      if (p.id === 'vuni') {
        st.civs.forEach(function (o) {
          if (!o.alive || o.id === civ.id || !warSet[o.id]) return;
          o.cities.forEach(function (cid) {
            var c = G.getCity(st, cid); if (!c) return;
            consider(c, (c.hp / Math.max(1, c.maxHp)) * 8 + o.cities.length * 6);
          });
        });
      } else {
        (st.originalCapitals || []).forEach(function (o) {
          if (o.civId === civ.id) return;
          var c = G.getCity(st, o.cityId); if (!c) return;
          if (c.owner === civ.id || c.owner === null || c.owner === undefined) return;
          var owner = G.getCiv(st, c.owner); if (!owner || !owner.alive) return;
          consider(c, warSet[c.owner] ? 0 : 6);
        });
      }
      return best ? best.c : null;
    }
    function blitzDiplomacy(st, civ, p) {
      var total = totalDiv(st, civ);
      if (total >= (p.blitzWarDiv || 24)) window.__armyReady = true;
      if (!window.__armyReady) return;
      var main = mainFieldArmy(st, civ);
      if (!main) return;
      var warSet = {}; (civ.wars || []).forEach(function (id) { warSet[id] = 1; });
      if (p.id === 'vuni') {
        var hasWar = (civ.wars || []).some(function (id) { var o = G.getCiv(st, id); return o && o.alive; });
        if (hasWar) return;
        var dm0 = blitzDijkstraFrom(st, civ, main.tile, warSet, true);
        var cands = st.civs.filter(function (o) { return o.alive && o.id !== civ.id; }).map(function (o) {
          var cap = originalCapOfCiv(st, o.id) || G.getCity(st, o.cities[0]);
          return { o: o, d: cap ? dm0[cap.tile] : Infinity, n: o.cities.length };
        }).filter(function (x) { return isFinite(x.d); });
        cands.sort(function (a, b) { return (a.n * 12 + a.d) - (b.n * 12 + b.d); });
        if (cands.length) G.declareWar(st, civ.id, cands[0].o.id);
        return;
      }
      var anyMap = blitzDijkstraFrom(st, civ, main.tile, warSet, true);
      var realMap = blitzDijkstraFrom(st, civ, main.tile, warSet, false);
      var pick = null;
      (st.originalCapitals || []).forEach(function (o) {
        if (o.civId === civ.id) return;
        var c = G.getCity(st, o.cityId); if (!c || c.owner === civ.id) return;
        var owner = G.getCiv(st, c.owner); if (!owner || !owner.alive) return;
        var dd = anyMap[c.tile]; if (!isFinite(dd)) return;
        var real = realMap[c.tile];
        var atWar = !!warSet[c.owner];
        var enemyPow = 0; try { enemyPow = G.civMilitaryPower(st, owner) || 0; } catch (e) { }
        // 0.7.32 早攻：选「近 + 弱」的首都（城少、军力小先打）
        var sc = (isFinite(real) ? real : dd + 8) + (atWar ? 0 : 4) + (owner.cities ? owner.cities.length : 0) * 4 + enemyPow * 0.02;
        if (!pick || sc < pick.sc) pick = { c: c, owner: owner, sc: sc, atWar: atWar };
      });
      if (pick && !pick.atWar) G.declareWar(st, civ.id, pick.owner.id);
    }
    function blitzMergeToward(st, civ, ar, distTo) {
      // 后队向前队合并：主力/拳头身边常有一圈己方小军团挡路，逐级「并到离目标更近的那支」才能一路汇入。
      var curD = distTo[ar.tile];
      if (!isFinite(curD)) curD = Infinity;
      var cands = [];
      var others = standing(st, civ);
      for (var oi = 0; oi < others.length; oi++) {
        var oa = others[oi];
        if (oa.id === ar.id) continue;
        if (M.tileDist(st, oa.tile, ar.tile) > 7) continue;
        if (oa.tile === ar.tile) continue;
        var od = distTo[oa.tile]; if (!isFinite(od)) continue;
        if (od > curD + 1e-6) continue;
        if (oa.__b008Garrison) continue;
        cands.push({ tile: oa.tile, od: od, n: oa.divisions.length });
      }
      if (!cands.length) return false;
      cands.sort(function (a, b) { return a.od - b.od || b.n - a.n; });
      for (var ci = 0; ci < cands.length; ci++) {
        var mpth = G.findPath(st, civ.id, ar.tile, cands[ci].tile, {});
        if (!mpth || mpth.cost > ar.mp) continue;
        var rr = G.moveArmy(st, civ.id, ar.id, cands[ci].tile, { merge: true });
        if (rr && rr.ok) { var bb = (window.__bot = window.__bot || {}); bb.merges = (bb.merges || 0) + 1; window.__botLast = { kind: 'merge', ok: true, msg: rr.msg, dest: cands[ci].tile }; return true; }
      }
      return false;
    }
    function blitzMilitary(st, civ, p) {
      ensureGarrisons(st, civ, p);
      var all = standing(st, civ);
      if (!all.length) { window.__armyReady = false; return; }
      var field = fieldArmies(st, civ);
      var allTotal = 0; all.forEach(function (a) { allTotal += a.divisions.length; });
      if (!window.__armyReady && allTotal >= (p.blitzWarDiv || 24)) window.__armyReady = true;
      var bot = (window.__bot = window.__bot || {});
      var warSet = {}; (civ.wars || []).forEach(function (id) { warSet[id] = 1; });
      // 0.7.32 B-008 早攻方案：没攒够出击兵力但已被人宣战时，先回防（以前只集结、不防守，城被 AI 吃掉）
      if (!window.__armyReady && (civ.wars || []).length) {
        var em = field.slice().sort(function (a, b) { return b.divisions.length - a.divisions.length; })[0] || all[0];
        if (em && defendHome(st, civ, p, em)) return;
      }
      var fieldSorted = field.slice().sort(function (a, b) { return b.divisions.length - a.divisions.length; });
      var atWar = (civ.wars || []).some(function (id) { var o = G.getCiv(st, id); return o && o.alive; });
      // 出拳的「拳头」：每支 ≥ blitzStackMin 师，最多 blitzMaxStacks 支，分别锁定不同城市同时围城。
      var minStack = p.blitzStackMin || 30;
      var maxStacks = p.blitzMaxStacks || 4;
      // 拆军：大军团拆成多个 ~blitzSplitSize 的攻城拳头，多城同时围城（城防每年 +10，单拳头一年换一城永远打不下）。
      // 小拳头每年只按自身规模折损 6~9%，绝对损失远小于 60+ 师的大堆。
      var splitAbove = p.blitzSplitAbove || 34;
      var splitSize = p.blitzSplitSize || 18;
      if (window.__armyReady && atWar) {
        for (var bi = 0; bi < fieldSorted.length; bi++) {
          var ba = fieldSorted[bi];
          if (ba.__b008Garrison) continue;
          for (var guard = 0; guard < 6; guard++) {
            if (ba.divisions.length <= splitAbove) break;
            var nStrike = 0;
            standing(st, civ).forEach(function (x) { if (!x.__b008Garrison && x.divisions.length >= minStack) nStrike++; });
            if (nStrike >= maxStacks) break;
            var ranked = ba.divisions.map(function (d, ii) { return { d: d, mv: armyDivMove(st, d) }; });
            ranked.sort(function (x, y) { return y.mv - x.mv; });
            var picked = ranked.slice(0, splitSize).map(function (x) { return x.d; });
            if (ba.divisions.length - picked.length < 6) break;
            picked.forEach(function (d) { var ii = ba.divisions.indexOf(d); if (ii >= 0) ba.divisions.splice(ii, 1); });
            var na = G._internal.newArmy(st, civ.id, ba.tile);
            na.divisions = picked;
            na.mp = G.maxArmyMP(st, na);
          }
        }
        field = fieldArmies(st, civ);
        fieldSorted = field.slice().sort(function (a, b) { return b.divisions.length - a.divisions.length; });
      }
      var strikes = [];
      if (window.__armyReady && atWar) {
        for (var si = 0; si < fieldSorted.length && strikes.length < maxStacks; si++) {
          if (fieldSorted[si].__b008Garrison) continue;
          if (fieldSorted[si].divisions.length >= minStack) strikes.push(fieldSorted[si]);
        }
        if (!strikes.length) {
          for (var sj = 0; sj < fieldSorted.length; sj++) { if (!fieldSorted[sj].__b008Garrison) { strikes.push(fieldSorted[sj]); break; } }
        }
      }
      // 打残的拳头退出攻坚序列（留给二线军团并回去），避免残师原地等死。
      var aliveStrikes = [];
      strikes.forEach(function (a) {
        if (a.divisions.length < Math.max(4, minStack * 0.55)) { a.__blitzGoal = null; return; }
        aliveStrikes.push(a);
      });
      strikes = aliveStrikes;
      if (window.__armyReady && atWar && !strikes.length) {
        for (var sk = 0; sk < fieldSorted.length; sk++) { if (!fieldSorted[sk].__b008Garrison) { strikes.push(fieldSorted[sk]); break; } }
      }
      // blitzStickyGoal=false：每年重选最近目标（vuni 初版实测最佳；锁定目标对 vdom 无益）
      if (p.blitzStickyGoal === false) strikes.forEach(function (a) { a.__blitzGoal = null; });
      // 目标锁定：攻下或易主之前不换目标（否则每年换城，城防 +10/年永远打不下来）。
      var usedGoal = {};
      strikes.forEach(function (a) {
        var g = a.__blitzGoal ? G.getCity(st, a.__blitzGoal) : null;
        var ok = !!(g && g.owner !== civ.id && g.owner !== null && g.owner !== undefined);
        if (ok) { var ow = G.getCiv(st, g.owner); ok = !!(ow && ow.alive && warSet[ow.id]); }
        if (ok && p.id !== 'vuni' && !isOriginalCapitalCity(st, g)) ok = false;
        if (ok && !usedGoal[g.id]) usedGoal[g.id] = 1; else a.__blitzGoal = null;
      });
      strikes.forEach(function (a) {
        if (a.__blitzGoal) return;
        var g = blitzPickGoalFor(st, civ, p, a, usedGoal);
        if (g) { a.__blitzGoal = g.id; usedGoal[g.id] = 1; }
      });
      // 二线军团向最近的拳头靠拢（能并则并，否则沿最短路逐级靠拢）。
      // 未开战/未 ready 时也要向最大的一支（未来主力）汇合，否则开战时兵力还是散的。
      var gatherHosts = strikes.length ? strikes : (fieldSorted.length ? [fieldSorted[0]] : []);
      if (gatherHosts.length) {
        var strikeMaps = [];
        var strikeIds = {};
        gatherHosts.forEach(function (s) {
          strikeIds[s.id] = 1;
          strikeMaps.push({ id: s.id, dist: blitzDistTo(st, civ, s.tile, warSet, false) });
        });
        fieldSorted.forEach(function (a) {
          if (strikeIds[a.id]) return;
          var ar = G.getArmy(st, a.id); if (!ar || ar.mp <= 0) return;
          var best = null;
          strikeMaps.forEach(function (sm) {
            if (!G.getArmy(st, sm.id)) return;
            var dd = sm.dist[ar.tile]; if (!isFinite(dd)) return;
            if (!best || dd < best.d) best = { d: dd, id: sm.id, map: sm.dist };
          });
          if (!best) return;
          var host = G.getArmy(st, best.id);
          if (host) {
            var pp = G.findPath(st, civ.id, ar.tile, host.tile, {});
            if (pp && pp.cost <= ar.mp) { G.moveArmy(st, civ.id, a.id, host.tile, { merge: true }); return; }
          }
          if (blitzMergeToward(st, civ, ar, best.map)) return;
          blitzAdvanceTo(st, civ, ar, best.map, true);
        });
      }
      // 各拳头行动：先攻城（只打锁定目标），再向目标推进，被彻底堵死时强行攻击。
      strikes.forEach(function (a) {
        var army = G.getArmy(st, a.id);
        if (!army || army.mp <= 0) return;
        var goal = army.__blitzGoal ? G.getCity(st, army.__blitzGoal) : null;
        if (!goal || goal.owner === civ.id) return;
        if (blitzAttackIfPossible(st, civ, p, army, goal)) { bot.stuck = 0; return; }
        var distTo = blitzDistTo(st, civ, goal.tile, warSet, false);
        if (blitzAdvanceTo(st, civ, army, distTo, false)) { bot.stuck = 0; return; }
        if (blitzForceAttack(st, civ, p, army, goal)) { bot.stuck = 0; return; }
      });
      var topGoal = null;
      for (var gi = 0; gi < strikes.length; gi++) { var ga = G.getArmy(st, strikes[gi].id); if (ga && ga.__blitzGoal) { topGoal = ga.__blitzGoal; break; } }
      bot.targetId = topGoal; bot.targetBlocked = false; bot.skip = {}; bot.waitCount = 0;
    }
    function allInMilitary(st, civ, p) {
      ensureGarrisons(st, civ, p);
      var all = standing(st, civ);
      if (!all.length) { window.__armyReady = false; return; }
      var field = fieldArmies(st, civ);
      var fieldTotal = 0; field.forEach(function (a) { fieldTotal += a.divisions.length; });
      var allTotal = 0; all.forEach(function (a) { allTotal += a.divisions.length; });
      var main = field.slice().sort(function (a, b) { return b.divisions.length - a.divisions.length; })[0];
      // ready 只约束主动宣战/决战，不再阻断已到城下的进攻。
      window.__armyReady = main.divisions.length >= (p.minDivToWar || 5) &&
        main.divisions.length >= fieldTotal * (p.readyRatio || 0.5) &&
        allTotal >= (p.warMinDiv || ((p.minDivToWar || 5) + (p.garrisonDiv || 0)));
      if (defendHome(st, civ, p, main)) return;
      field.forEach(function (a) {
        if (a.id === main.id) return;
        var ar = G.getArmy(st, a.id); if (!ar || ar.mp <= 0) return;
        var pp = G.findPath(st, civ.id, ar.tile, main.tile, {});
        if (pp && pp.cost <= ar.mp) { G.moveArmy(st, civ.id, a.id, main.tile, { merge: true }); return; }
        botStepToward(st, civ, ar, main.tile, true);
      });
      main = G.getArmy(st, main.id) || main;
      if (!main || main.mp <= 0) return;
      var bot = (window.__bot = window.__bot || {});
      if (botAttackBest(st, civ, main, p)) { bot.waitCount = 0; return; }
      if (!main.mp || main.mp <= 0) return;
      if (!(civ.wars || []).length) return;
      var fieldNow = fieldArmies(st, civ);
      var fieldNowTotal = 0; fieldNow.forEach(function (a) { fieldNowTotal += a.divisions.length; });
      var gatherRatio = (p.gatherRatio !== undefined && p.gatherRatio !== null) ? p.gatherRatio : 0.6;
      if (fieldNow.length > 1 && main.divisions.length < fieldNowTotal * gatherRatio) {
        bot.waitCount = (bot.waitCount || 0) + 1;
        if (bot.waitCount <= 4) return;
      } else bot.waitCount = 0;
      var tg = botPickTarget(st, civ, p, main);
      if (!tg) { clearBlocker(st, civ, p, main); return; }
      if (bot.targetBlocked) {
        if (clearBlocker(st, civ, p, main)) return;
      }
      var moved = botStepToward(st, civ, main, tg.tile, false);
      if (moved) { bot.stuck = 0; bot.waitCount = 0; }
      else { bot.stuck = (bot.stuck || 0) + 1; if (bot.stuck >= 3) { bot.skip = bot.skip || {}; bot.skip[tg.id] = st.turn + 12; bot.targetId = null; bot.stuck = 0; } }
    }
    window.__playTurn = function () {
      var st = LC.state; if (!st) return;
      var civ = st.civs[st.playerCiv]; if (!civ || !civ.alive) return;
      var p = window.__prof;
      ensureLightCav(st, civ, p);
      ensurePragmaticArmy(st, civ, p);
      chooseFocus(st, civ, p);
      chooseResearch(st, civ, p);
      assignCourt(st, civ);
      citiesOf(st, civ).forEach(function (city) { cityTurn(st, civ, city, p); });
      trainSeek(st, civ, p);
      moveSettlers(st, civ, p);
      engineerTurn(st, civ, p);
      diplomacy(st, civ, p);
      allianceTurn(st, civ, p);
      tradeTurn(st, civ, p);
      resourceTurn(st, civ, p);
      cultureTurn(st, civ, p);
      religionTurn(st, civ, p);
      greatTurn(st, civ, p);
      if (p.allInArmy) { if (p.blitz) blitzMilitary(st, civ, p); else allInMilitary(st, civ, p); } else militaryTurn(st, civ, p);
    };
    window.__bestEventChoice = function () {
      var st = LC.state; if (!st || !st.pendingEvent) return 0;
      var ev = C.EVENT_BY_ID[st.pendingEvent]; if (!ev) return 0;
      var civ = st.civs[st.playerCiv], r = G.getRuler(st, civ), rs = G.charStats(st, r);
      var best = 0, bv = -1e9;
      ev.choices.forEach(function (c, i) {
        var v;
        if (c.stat) { var pr = Math.max(0.08, Math.min(0.92, 0.40 + (rs[c.stat] - c.dc) * 0.055)); v = pr * val(c.success && c.success.effects) + (1 - pr) * val(c.failure && c.failure.effects); }
        else v = val(c.effects);
        if (v > bv) { bv = v; best = i; }
      });
      return best;
    };
  };
})();
"""

SNAP_JS = r"""
(function(){
  var s = LC.state, G = LC.Game, C = LC.C, civ = s.civs[s.playerCiv];
  var cs = civ.cities.map(function(id){ return G.getCity(s, id); }).filter(Boolean);
  var pop = cs.reduce(function(a,c){ return a + c.pop; }, 0);
  var wonders = 0; cs.forEach(function(c){ wonders += (c.wonders || []).length; });
  var divs = s.armies.filter(function(a){ return a.owner === civ.id; }).reduce(function(n,a){ return n + a.divisions.length; }, 0);
  var ev = G.evaluate(s);
  var idx = ev.rows.findIndex(function(r){ return r.civId === s.playerCiv; });
  var row = idx >= 0 ? ev.rows[idx] : null;
  var r = G.getRuler(s, civ);
  var texts = s.log.map(function(l){ return l.x || ''; });
  function count(re){ return texts.filter(function(t){ return re.test(t); }).length; }
  var modalTitle = document.querySelector('.modal-title') ? document.querySelector('.modal-title').textContent : '';
  return {
    version: C.VERSION, seed: s.seed, turn: s.turn, year: s.year, alive: civ.alive, finished: s.finished,
    civ: civ.name, ruler: r ? r.name : '-', rulerAge: r ? r.age : 0, rulerLv: r ? (r.level || 1) : 0,
    cities: cs.length, cityList: cs.map(function(c){ return c.name + ':' + c.pop + ':' + (c.owner === civ.id ? 'mine' : 'lost'); }),
    pop: pop, gold: Math.round(civ.gold), manpower: Math.round(civ.manpower),
    techs: civ.techs.length, techList: civ.techs.slice(), focusDone: civ.focusDone.length, focusList: civ.focusDone.slice(),
    culture: Math.round(civ.culture || 0), prestige: Math.round(civ.prestige), stability: Math.round(civ.stability),
    wonders: wonders, divisions: divs, score: row ? row.score : 0, rank: idx + 1,
    leader: ev.rows[0] ? ev.rows[0].name : '-', leaderScore: ev.rows[0] ? ev.rows[0].score : 0,
    rows: ev.rows.map(function(x){ return { name: x.name, alive: x.alive, score: x.score, cities: x.cities, pop: x.pop, techs: x.techs }; }),
    wars: civ.wars.slice(), warCount: count(/【宣战】/), raidReports: count(/【边报】/), peaceCount: count(/【议和】/),
    tributeCount: count(/索贡|交贡|献金/), battleWins: count(new RegExp('【野战】' + civ.name + '胜')), battleLoss: count(/【野战】.*胜/),
    levyLog: count(/紧急征召/), cityTaken: count(new RegExp('【陷城】' + civ.name + '攻陷')), cityLost: count(new RegExp('【陷城】.*攻陷' + civ.name)),
    modalTitle: modalTitle,
    modalActions: Array.prototype.map.call(document.querySelectorAll('.modal-actions [data-action]'), function(b){ return b.dataset.action; }),
    logTail: texts.slice(-12)
  };
})()
"""


EXTRA_JS = r"""
(function(){var s=LC.state,c=s.civs[s.playerCiv]; var era=LC.Game.eraState(s); var ts=LC.Game.tradeSummary(s,c); var rule=LC.Game.economicRule(s); var cs=LC.Game.cultureSummary(s,c); var temples=0; (c.cities||[]).forEach(function(cid){var cc=LC.Game.getCity(s,cid); if(cc&&(cc.buildings||[]).indexOf('temple')>=0)temples++;}); return {era:era.name, eraStage:s.eraStage, goal:era.goal, victories:Object.keys(s.victories||{}), victoryQueue:(s.victoryQueue||[]).length, wonderGoals:(s.wonderGoals||[]).filter(function(g){return g.status==='lost';}).map(function(g){return g.name;}), eraEventsPending:(s.eraEvents||[]).length, trade:{share:ts.share, balance:ts.balance, volume:ts.volume, exports:ts.exports, imports:ts.imports, activeRoutes:ts.activeRoutes, agreements:ts.agreements, hold:c.tradeVictoryHold||0, gold:ts.gold, rule:{sharePct:rule.sharePct, holdYears:rule.holdYears, minSurplus:rule.minSurplus}}, tradeLog: window.__tradeLog||{}, culture:{share:cs.share, influence:cs.influence, wonders:cs.wonders, hold:c.cultureVictoryHold||0, policies:c.policies||[], owned:(c.policyOwned||[]).length, slots:LC.Game.policySlots(c), opening:(c.openingTraits||[]), roll:(c.openingTraitRoll||[]), log:window.__cultureLog||{}}, cultureCfg:LC.C.CULTURE_VICTORY, religion:{id:c.religion||null, faith:c.faith||0, favorUntil:c.favorUntil||0, favorRemain:Math.max(0,(c.favorUntil||0)-s.turn), temples:temples, log:window.__religionLog||{}}, greats:(c.greatPeople||[]).map(function(id){var g=LC.Game.getChar(s,id); return g?{name:g.name, type:g.greatType, alive:g.alive, prisoner:!!g.prisonerOf, armyId:g.armyId, office:g.office, governs:g.governs, cooldown:g.greatCooldown||0}:null;}).filter(Boolean), greatLog:window.__greatLog||{}, strategic:(function(){var su=LC.Game.strategicSummary(s,c); return {rows:su.order.map(function(rid){var r=su.rows[rid]; return {id:rid,stock:r.stock,cap:r.cap,prod:r.prod,use:r.use,net:r.net,shortage:r.shortage};}), ratio:su.ratio, log:window.__resLog||{}};})(), tutorial:{reward:!!s.tutorialReward, tasks:(LC.Game.tutorialTasks?LC.Game.tutorialTasks(s).map(function(t){return {id:t.id,done:t.done};}):[])}};})()
"""


EXTRA2_JS = r"""
(function(){var s=LC.state,c=s.civs[s.playerCiv],g=LC.Game;
  var prs=g.provinceListOfCiv?g.provinceListOfCiv(s,c.id):[];
  return {spirits:(c.spirits||[]).slice(), allies:(c.allies||[]).slice(), eraChoices:s.eraChoices||{},
    provinces:prs.map(function(p){return {name:p.name,cities:p.cityIds.length,dev:Math.round(p.development||0),corruption:Math.round(p.corruption||0),unrest:Math.round(p.unrest||0),gov:!!p.governorId};}),
    worldWar:s.worldWar||null};})()
"""


VICT_JS = r"""
(function(){var s=LC.state,c=s.civs[s.playerCiv],G=LC.Game;
  var caps=(s.originalCapitals||[]).map(function(o){var cc=G.getCity(s,o.cityId); var oc=cc&&cc.owner!==undefined&&cc.owner!==null?G.getCiv(s,cc.owner):null; return {civ:o.civId, name:o.name, ownerCiv:cc?cc.owner:null, mine:!!(cc&&cc.owner===c.id)};});
  var cs=G.cultureSummary(s,c), ts=G.tradeSummary(s,c);
  return {victories: s.victories||{}, victoryQueue: s.victoryQueue||[], originalCapitals:caps,
    aliveCivs: s.civs.filter(function(x){return x.alive;}).map(function(x){return x.name;}),
    activeRoutes: ts.activeRoutes, share: Math.round(ts.share*10)/10, balance: Math.round(ts.balance*10)/10,
    cultureAcceptPct: Math.round((cs.acceptPct||0)*10)/10, cultureShare: Math.round((cs.share||0)*10)/10, wonders: cs.wonders};})()
"""
def sm(v, n=0):
    if isinstance(v, float):
        return round(v, n)
    return v


def click_if(b, sel):
    try:
        if b.eval("!!document.querySelector(%s)" % json.dumps(sel)):
            b.click(sel)
            return True
    except Exception:
        pass
    return False


def handle_modals(b, ctx, prof):
    for _ in range(30):
        # 终局 / 胜利 / 亡国弹窗留在屏幕上供记录
        if b.eval("!!document.querySelector('[data-action=\"continue-sandbox\"]')"):
            title = b.eval("document.querySelector('.modal-title') ? document.querySelector('.modal-title').textContent : ''")
            fin = b.eval("!!LC.state.finished") or False
            if fin or title == '功业评定':
                ctx["final_modal"] = title
                return
            ctx["victoryModals"].append({"title": title, "year": b.eval("LC.state.year")})
            b.click('[data-action="continue-sandbox"]'); time.sleep(0.15)
            continue
        if b.eval("!!document.querySelector('[data-action=\"restart\"]')"):
            ctx["defeat_modal"] = b.eval("document.querySelector('.modal-title') ? document.querySelector('.modal-title').textContent : ''")
            return
        if click_if(b, '[data-action="guide-close"]'):
            time.sleep(0.2); continue
        if b.eval("!!document.querySelector('[data-action=\"era-pick\"]')"):
            t = b.eval("(function(){var x=document.querySelector('[data-action=\"era-pick\"][data-kind=\"trait\"]'); if(x){x.click(); return x.dataset.id;} return null;})()")
            time.sleep(0.12)
            sp = b.eval("(function(){var x=document.querySelector('[data-action=\"era-pick\"][data-kind=\"spirit\"]'); if(x){x.click(); return x.dataset.id;} return null;})()")
            time.sleep(0.12)
            b.eval("(function(){var x=document.querySelector('[data-action=\"era-confirm\"]'); if(x && !x.disabled){x.click(); return true;} return false;})()")
            time.sleep(0.15)
            ctx.setdefault("eraChoices", []).append({"trait": t, "spirit": sp})
            continue
        if b.eval("!!document.querySelector('.choice-btn')"):
            idx = b.eval("window.__bestEventChoice ? window.__bestEventChoice() : 0") or 0
            meta = b.eval("(function(){var s=LC.state, ev=LC.C.EVENT_BY_ID[s.pendingEvent]; return ev ? {id: ev.id, title: ev.title, label: ev.choices[%d].label} : null;})()" % idx)
            b.click(".choice-btn", int(idx)); time.sleep(0.15)
            ctx["events"].append(meta)
            continue
        if b.eval("!!document.querySelector('[data-action=\"event-continue\"]')"):
            ttl = b.eval("document.querySelector('.modal-title') ? document.querySelector('.modal-title').textContent : ''") or ""
            if ttl in ('时代推进', '世界大战'):
                body = b.eval("document.querySelector('.modal-body') ? document.querySelector('.modal-body').textContent : ''") or ""
                ctx["eraEvents"].append({"title": ttl, "text": body[:260]})
            b.click('[data-action="event-continue"]'); time.sleep(0.15); continue
        if click_if(b, '[data-action="summary-continue"]'):
            time.sleep(0.15); continue
        if click_if(b, '[data-action="end-turn-confirm"]'):
            time.sleep(0.2); continue
        if click_if(b, '[data-action="ceremony-close"]'):
            time.sleep(0.15); ctx["ceremonies"] += 1; continue
        if b.eval("!!document.querySelector('[data-action=\"war-levy\"]')"):
            ctx["warAlerts"] += 1
            gold = b.eval("Math.round(LC.state.civs[LC.state.playerCiv].gold)") or 0
            if gold >= 60:
                b.click('[data-action="war-levy"]'); ctx["levies"] += 1
            else:
                b.click('[data-action="modal-close"]')
            time.sleep(0.15); continue
        if b.eval("!!document.querySelector('[data-action=\"peace-accept\"]')") or b.eval("!!document.querySelector('[data-action=\"peace-reject\"]')"):
            d = b.eval("""(function(){var s=LC.state,c=s.civs[s.playerCiv],o=s.peaceOffers&&s.peaceOffers[0],f=o?LC.Game.getCiv(s,o.civ):null; if(!o||!f) return {accept:false}; var me=LC.Game.civMilitaryPower(s,c), th=LC.Game.civMilitaryPower(s,f); var accept = window.__prof.noPeace ? false : (window.__prof.warMode === 'conquer' ? (me < th * 0.65 || c.stability < 25) : (o.tribute <= 0 || c.gold >= o.tribute + 40)); return {accept: accept, tribute: o.tribute, foe: f.name, my: Math.round(me), their: Math.round(th)};})()""")
            if d and d.get("accept"):
                b.click('[data-action="peace-accept"]'); ctx["peaceAccepted"] += 1
            else:
                b.click('[data-action="peace-reject"]'); ctx["peaceRejected"] += 1
            ctx["peaceOffers"].append(d)
            time.sleep(0.15); continue
        if b.eval("!!document.querySelector('[data-action=\"tribute-accept\"]')") or b.eval("!!document.querySelector('[data-action=\"tribute-reject\"]')"):
            d = b.eval("""(function(){var s=LC.state,c=s.civs[s.playerCiv],o=s.tributeDemands&&s.tributeDemands[0]; if(!o) return {accept:false}; var accept = window.__prof.warMode !== 'conquer' && c.gold >= o.amount + 40; return {accept: accept, amount: o.amount, from: o.from};})()""")
            if d and d.get("accept"):
                b.click('[data-action="tribute-accept"]'); ctx["tributeAccepted"] += 1
            else:
                b.click('[data-action="tribute-reject"]'); ctx["tributeRejected"] += 1
            ctx["tributeDemands"].append(d)
            time.sleep(0.15); continue
        if b.eval("!!document.querySelector('[data-action=\"modal-close\"]')"):
            title = b.eval("document.querySelector('.modal-title') ? document.querySelector('.modal-title').textContent : ''") or ""
            if "宣战通报" in title:
                ctx["warAlerts"] += 1
            b.click('[data-action="modal-close"]'); time.sleep(0.15); continue
        break


def state_small(b):
    return b.eval("(function(){var s=LC.state,c=s.civs[s.playerCiv];return {turn:s.turn,year:s.year,alive:c.alive,finished:s.finished,modal:!!document.querySelector('.modal-title'),title:document.querySelector('.modal-title')?document.querySelector('.modal-title').textContent:''};})()")


def run_session(b, sess):
    base = sess["tag"]
    prof = PROFILES[sess["profile"]]
    b.navigate(GAME_URI + "?seed=" + urllib.parse.quote(sess["seed"]), wait=1.5)
    # 试玩脚本要求固定种子：导航后的选国界面默认是随机种子，这里显式用会话的 seed 重建预览
    b.eval("LC.UI.showStart(" + json.dumps(sess["seed"]) + "); true")
    time.sleep(0.4)
    if sess["custom"]:
        b.click('[data-action="custom-ruler"]'); time.sleep(0.4)
        cfg = RULER_CFG
        b.eval("""(function(c){document.getElementById('crGiven').value=c.given; document.getElementById('crCiv').value=String(c.civ); document.getElementById('crGender').value=c.gender; document.querySelectorAll('.cr-stat').forEach(function(inp){inp.value=c.stats[inp.dataset.stat]||inp.value;}); document.getElementById('crPos1').value=c.posTraits[0]; document.getElementById('crPos2').value=c.posTraits[1]; document.getElementById('crNeg').value=c.negTraits[0]; if(LC.UI.updateCustomSum) LC.UI.updateCustomSum();})(""" + json.dumps(cfg) + ")")
        b.click('[data-action="custom-start"]'); time.sleep(0.7)
    else:
        b.click('[data-action="start-nation"][data-civ="0"]'); time.sleep(0.7)
    b.eval(PLAY_JS)
    b.eval("window.__playSetup(" + json.dumps(prof) + ")")
    ctx = {"tag": base, "profile": prof["name"], "seed": sess["seed"], "custom": sess["custom"], "warAlerts": 0, "levies": 0, "events": [], "peaceOffers": [], "peaceAccepted": 0, "peaceRejected": 0, "tributeDemands": [], "tributeAccepted": 0, "tributeRejected": 0, "ceremonies": 0, "final_modal": "", "defeat_modal": "", "victoryModals": [], "eraEvents": []}
    handle_modals(b, ctx, prof)

    start = b.eval("""(function(){var s=LC.state,c=s.civs[s.playerCiv],r=LC.Game.getRuler(s,c),cap=LC.Game.getCity(s,c.capitalCityId); return {version:LC.C.VERSION, seed:s.seed, year:s.year, turn:s.turn, civ:c.name, dynasty:c.dynasty, ruler:r?r.name:'-', age:r?r.age:0, capital:cap?cap.name:'-', gold:Math.round(c.gold), size:s.cols+'x'+s.rows};})()""")
    print("START", base, json.dumps(start, ensure_ascii=False))
    try:
        b.screenshot(os.path.join(ROOT, "shots", "play074_%s_start.png" % base))
    except Exception as e:
        print("shot err", e)

    milestones = []
    last_turn = 0
    stuck = 0
    loop_guard = 0
    while loop_guard < (sess.get("maxTurns", 130) + 10):
        loop_guard += 1
        st = state_small(b)
        if not st:
            break
        if st["finished"] or not st["alive"]:
            break
        if st["modal"] and st["title"] in ("功业评定", "社稷倾覆", "国亡"):
            break
        b.eval("window.__playTurn()")
        time.sleep(0.04)
        b.click("#endTurn"); time.sleep(0.18)
        handle_modals(b, ctx, prof)
        st2 = state_small(b)
        if os.environ.get('DBG074') and base in ('V2_domination', 'V3_unification') and st2 and st2["turn"] % 5 == 0:
            print("DBG", base, st2["turn"], b.eval("""(function(){var s=LC.state,c=s.civs[s.playerCiv],G=LC.Game; var armies=s.armies.filter(function(a){return a.owner===c.id&&!a.settler&&a.divisions.length>0;}).sort(function(a,b){return b.divisions.length-a.divisions.length;}); var main=armies[0]; var b=window.__bot||{}; var tg=b.targetId?G.getCity(s,b.targetId):null; var caps=(s.originalCapitals||[]).filter(function(o){var cc=G.getCity(s,o.cityId); return cc&&cc.owner===c.id;}).length; return {cities:(c.cities||[]).length, capsMine:caps, total:armies.reduce(function(n,a){return n+a.divisions.length;},0), armiesN:armies.length, mainDiv:main?main.divisions.length:0, mainMp:main?main.mp:null, mainTile:main?main.tile:null, target:tg?tg.name:null, tdist:(main&&tg)?Math.round(LC.Map.tileDist(s,main.tile,tg.tile)):null, wars:(c.wars||[]).slice(), ready:!!window.__armyReady, last:(window.__botLast||null)};})()"""))
        if st2 and st2["turn"] == st["turn"]:
            stuck += 1
            if stuck >= 5:
                title = st2.get("title", "")
                print("STUCK", base, "turn", st["turn"], "modal", title)
                handle_modals(b, ctx, prof)
                st3 = state_small(b)
                if st3 and st3["turn"] == st["turn"]:
                    break
                stuck = 0
        else:
            stuck = 0
        if st2 and (st2["year"] in (2, 20, 40, 60, 80, 100, 120, 140, 160, 180, 201) or st2["finished"] or not st2["alive"]):
            snap = b.eval(SNAP_JS)
            snap.update(b.eval(EXTRA_JS) or {})
            snap.update(b.eval(EXTRA2_JS) or {})
            snap.update(b.eval(VICT_JS) or {})
            milestones.append(snap)
            print("MILESTONE", base, snap["year"], "cities", snap["cities"], "score", snap["score"], "rank", snap["rank"], "alive", snap["alive"], "gold", snap["gold"], "techs", snap["techs"], "focus", snap["focusDone"], "wonders", snap["wonders"], "wars", len(snap["wars"]))
            if st2["year"] in (60, 201) or not st2["alive"] or st2["finished"]:
                try:
                    b.screenshot(os.path.join(ROOT, "shots", "play074_%s_y%d.png" % (base, st2["year"])))
                except Exception:
                    pass
        if st2 and st2["finished"]:
            break

    # 让最终弹窗就位（若在岁末结算后尚未点继续）
    if not ctx["final_modal"] and not ctx["defeat_modal"]:
        handle_modals(b, ctx, prof)
    final = b.eval(SNAP_JS)
    final.update(b.eval(EXTRA_JS) or {})
    final.update(b.eval(EXTRA2_JS) or {})
    final.update(b.eval(VICT_JS) or {})
    try:
        b.screenshot(os.path.join(ROOT, "shots", "play074_%s_end.png" % base))
    except Exception:
        pass
    errlog = b.eval("document.getElementById('errlog').textContent") or ""
    final["errlog"] = errlog[:500]
    final["console"] = b.console[-15:]
    final["ctx"] = ctx
    final["milestones"] = milestones
    print("FINAL", base, "year", final.get("year"), "alive", final.get("alive"), "score", final.get("score"), "rank", final.get("rank"), "modal", final.get("modalTitle"), "finalModal", ctx["final_modal"], "victories", json.dumps(final.get("victories", {}), ensure_ascii=False), "victoryModals", json.dumps(ctx.get("victoryModals", []), ensure_ascii=False), "err", (errlog or "")[:120])
    return {"session": sess, "start": start, "final": final}


def main():
    only = set(sys.argv[1:])
    results = []
    for i, sess in enumerate(SESSIONS):
        if only and sess["tag"] not in only and sess["profile"] not in only:
            continue
        port = 9440 + i
        profdir = os.path.join(ROOT, "tests", "edge-play-074-%d" % i)
        b = Browser(port=port, profile=profdir)
        try:
            results.append(run_session(b, sess))
        except Exception as e:
            import traceback
            traceback.print_exc()
            results.append({"session": sess, "error": str(e)})
        finally:
            try:
                b.close()
            except Exception:
                pass
            time.sleep(0.5)

    out_name = os.environ.get("PLAY_074_OUT") or "play_0.7.2_ui_results.json"
    out_path = os.path.join(ROOT, "tests", out_name)
    existing = []
    if os.path.exists(out_path):
        try:
            with open(out_path, "r", encoding="utf-8") as f:
                existing = json.load(f)
        except Exception:
            existing = []
    new_tags = set(r["session"]["tag"] for r in results)
    merged = [r for r in existing if r.get("session", {}).get("tag") not in new_tags] + results
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(merged, f, ensure_ascii=False, indent=1)
    print("results written:", out_path)

    if os.environ.get("B008_STRICT") == "1":
        required = {"V2_domination": "domination", "V3_unification": "unification"}
        bad = []
        selected_required = False
        for r in results:
            sess = r.get("session", {})
            tag = sess.get("tag")
            want = required.get(tag)
            if not want:
                continue
            selected_required = True
            if r.get("error"):
                bad.append("%s: error=%s" % (tag, r.get("error")))
                continue
            final = r.get("final") or {}
            hit = (final.get("victories") or {}).get(want)
            if not hit:
                bad.append("%s: no %s victory (year=%s)" % (tag, want, final.get("year")))
            elif int(hit.get("year", 9999)) > 200:
                bad.append("%s: %s at year %s > 200" % (tag, want, hit.get("year")))
        if bad:
            print("B008_STRICT FAIL: " + " | ".join(bad))
            sys.exit(1)
        if selected_required:
            print("B008_STRICT PASS: selected B-008 victory checks within 200 years")


if __name__ == "__main__":
    main()
