# -*- coding: utf-8 -*-
"""把新皮肤所需的 DOM 结构改到 js/ui/ui.js：renderTop 分组顶栏、城市页题头/三仪表/五印。"""
import os

P = r"D:\game\js\ui\ui.js"
src = open(P, encoding="utf-8").read()

NEW_RENDER_TOP = r'''  U.renderTop = function () {
    var s = st(); var civ = player(); var tb = $('topbar'); if (!civ) { tb.innerHTML = ''; return; }
    var ruler = G.getRuler(s, civ);
    var inc = G.civIncome(s, civ);
    var score = G.score(s, civ);
    var mil = Math.round(G.civMilitaryPower(s, civ));
    var era = G.eraState(s);
    var wonderGoals = G.activeWonderGoals ? G.activeWonderGoals(s) : [];
    var wonderGoalNames = wonderGoals.map(function (g) { return g.name; }).join('、');
    var resHtml = '';
    if (civ.research) {
      var t = C.TECH_BY_ID[civ.research]; var p = civ.techProgress[civ.research] || 0;
      resHtml = '<span class="chip research" title="当前研究：' + esc(t.name) + '"><span class="lab">研</span><b>' + esc(t.name) + '</b><span class="muted">' + Math.floor(p) + '/' + t.cost + '</span>' + bar(p / t.cost, 'blue') + '</span>';
    } else if (C.TECHS.some(function (t) { return G.techAvailable(civ, t); })) {
      resHtml = '<span class="chip"><span class="lab">研</span><span class="muted">未选课题</span></span>';
    } else {
      resHtml = '<span class="chip" title="全部科技已完成"><span class="lab">研</span><span class="muted">科技已尽</span></span>';
    }
    function delta(v) { return '<span class="delta ' + (v >= 0 ? 'pos' : 'neg') + '">' + (v >= 0 ? '+' : '') + fmt(v) + '</span>'; }
    var stabCls = civ.stability >= 55 ? 'green' : (civ.stability >= 30 ? 'gold' : 'red');
    var g1 = '<span class="chip gold" title="国库；括号为每回合净收入"><span class="lab">金</span><b>' + Math.round(civ.gold) + '</b>' + delta(inc.gold) + '</span>' +
      '<span class="chip" title="可征募的丁壮"><span class="lab">人力</span><b>' + Math.round(civ.manpower) + '</b>' + delta(inc.manpower) + '</span>' + resHtml +
      '<span class="chip" title="科研点库存"><span class="lab">研点</span><b>' + Math.round(civ.sciPool || 0) + '</b>' + delta(inc.sci) + '</span>' +
      '<span class="chip" title="文化：可加速国策、研习政策卡，并计入文化胜利影响力"><span class="lab">文化</span><b>' + fmt(civ.culture) + '</b>' + delta(inc.culture) + '</span>' +
      '<span class="chip" title="每座神庙每年 +2 信仰；可用信仰换取 5 年神眷"><span class="lab">信仰</span><b>' + fmt(civ.faith || 0) + '</b>' + (inc.faith ? delta(inc.faith) : '') + '</span>';
    var g2 = '<span class="chip" title="稳定度越高，城市产出越高（0.75～1.25 倍）"><span class="lab">稳定</span><b class="' + stabCls + '">' + Math.round(civ.stability) + '</b></span>' +
      '<span class="chip" title="当前时代"><span class="lab">时代</span><b>' + esc(era.name) + '</b></span>' +
      '<span class="chip" title="下一目标"><span class="lab">下一目标</span><b>' + esc(era.goal) + '</b></span>' +
      (wonderGoals.length ? '<span class="chip" title="被夺或被抢先建成的奇观：夺回，或再建成任意一座奇观以超越（' + esc(wonderGoalNames) + '）"><span class="lab">奇观目标</span><b>' + esc(wonderGoalNames) + '</b></span>' : '');
    var moreChips = '<span class="chip"><span class="lab">威望</span><b>' + Math.round(civ.prestige) + '</b></span>' +
      '<span class="chip" title="全军攻防均值，反映军事实力"><span class="lab">军力</span><b>' + mil + '</b></span>' +
      '<span class="chip" title="水师舰船总数（战船+运输船）：可渡浅海、近海作战与沿海攻城加成；每年维护 0.5 金/艘，战船主战、运输船载兵"><span class="lab">水师</span><b>' + (civ.navy || 0) + '</b></span>' +
      (function () { var ww = C.WEATHER_BY_ID[s.weather || 'clear'] || C.WEATHER_BY_ID.clear; return '<span class="chip" title="天时：' + esc(ww.desc) + '（每年轮换）"><span class="lab">天时</span><b style="color:' + ww.color + '">' + ww.glyph + ' ' + ww.name + '</b></span>'; })() +
      (function () { var nw = C.WEATHER_BY_ID[s.nextWeather || ''] || C.WEATHER_BY_ID.clear; return '<span class="chip" title="明年天时预告（已在岁末预骰）"><span class="lab">明年</span><b style="color:' + nw.color + '">' + nw.glyph + ' ' + nw.name + '</b></span>'; })() +
      '<span class="chip" title="城市、人口、科技、国策、威望综合"><span class="lab">分数</span><b>' + score + '</b></span>';
    var moreOpen = !!U.topMore;
    var crest = '<svg class="brand-crest" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29.5" fill="#10202a" stroke="#d6b06a" stroke-width="1.5"/><circle cx="32" cy="32" r="25" fill="none" stroke="#d6b06a" stroke-width=".7" opacity=".55"/><path d="M19 42 L17 27 L25 33 L32 22 L39 33 L47 27 L45 42 Z" fill="#f0d492" stroke="#fbecc4" stroke-width="1"/><rect x="19" y="44" width="26" height="3" fill="#d6b06a"/></svg>';
    tb.innerHTML =
      '<div class="tb-row">' +
        '<div class="brand">' + crest + '<span class="logo">王冠与山河</span><span class="sub">第 ' + s.year + ' 年 · 第 ' + s.turn + ' 回合</span></div>' +
        '<div class="tb-civ"><span class="dot" style="background:' + civ.color + '"></span><span class="name">' + esc(civ.name) + '</span>' +
          '<span class="muted small">' + esc(civ.dynasty) + '氏 · ' + (ruler ? esc(ruler.name) + '（' + ruler.age + '岁）' : '—') + '</span></div>' +
        '<div class="tb-menu">' +
          '<button class="btn ghost small" data-action="open-menu" title="暂停菜单与设置">菜单</button>' +
          '<button class="btn ghost small" data-action="show-guide">指引</button>' +
          '<button class="btn ghost small" data-action="help">帮助</button>' +
          '<button class="btn ghost small" data-action="save">存档</button>' +
          '<button class="btn ghost small" data-action="load">读档</button>' +
          '<button class="btn ghost small" data-action="export">导出</button>' +
          '<button class="btn ghost small" data-action="import">导入</button>' +
        '</div>' +
      '</div>' +
      '<div class="tb-row tb-row-res">' +
        '<div class="tb-res">' +
          '<div class="res-group">' + g1 + '</div>' +
          '<i class="res-sep"></i>' +
          '<div class="res-group">' + g2 + '</div>' +
          '<i class="res-sep"></i>' +
          '<div class="res-group">' +
            '<button class="btn ghost small" data-action="top-more" title="展开/收起次要数值">' + (moreOpen ? '收起' : '更多') + '</button>' +
            '<span class="tb-more" style="display:' + (moreOpen ? 'inline-flex' : 'none') + '">' + moreChips + '</span>' +
          '</div>' +
        '</div>' +
        '<button id="endTurn" data-action="end-turn" title="结束本年，结算生产、科研、朝政与列国行动">结束本年 ▸</button>' +
      '</div>';
  };
'''

i = src.find("U.renderTop = function () {")
j = src.find("U.renderTabs = function () {")
assert i > 0 and j > i
src = src[:i] + NEW_RENDER_TOP + "\n  " + src[j:]

HEAD_OLD_START = "    var oc = s.civs[city.owner];\n    var own = city.owner === civ.id;\n"
i = src.find(HEAD_OLD_START)
j = src.find("    if (!own) {", i)
assert i > 0 and j > i
HEAD_NEW = r'''    var oc = s.civs[city.owner];
    var own = city.owner === civ.id;
    var def = G.cityDefense(s, oc, city);
    var kindTxt = city.kind === 'town' ? '镇' : (city.capital ? '都城' : '城邑');
    var cityCrest = '<svg class="cp-crest" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="cpShield" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a2418"/><stop offset="1" stop-color="#3a0f0a"/></linearGradient></defs><path d="M32 3 L58 12 V32 C58 46 46 56 32 61 C18 56 6 46 6 32 V12 Z" fill="url(#cpShield)" stroke="#d6b06a" stroke-width="1.6"/><path d="M32 7.5 L54 15 V32 C54 44 44 52.5 32 57 C20 52.5 10 44 10 32 V15 Z" fill="none" stroke="#e0b56a" stroke-width=".8" opacity=".55"/><path d="M22 43 V31 h4 v-3.5 h4 V31 h4 v-3.5 h4 V31 h4 v12 Z" fill="#f0d492" stroke="#8a5a24" stroke-width=".8"/><path d="M20 43 h24 v3 H20 Z" fill="#d6b06a"/></svg>';
    h += '<div class="cp-owner-toppad"><button class="btn ghost small" data-action="city-list">← 城市列表</button>' +
      '<span class="tag ' + (own ? 'gold' : 'red') + '">' + (own ? '本国城邑' : '他国城邑') + '</span></div>';
    h += '<header class="cp-head"><div class="cp-crest">' + cityCrest + '</div>' +
      '<div class="cp-title"><div class="cp-name-row"><h2>' + esc(city.name) + '</h2><span class="cp-seal">' + kindTxt + '</span></div>' +
      '<div class="cp-meta"><span class="dot" style="background:' + oc.color + ';vertical-align:middle"></span> ' + esc(oc.name) + ' · 建于第 ' + city.foundedTurn + ' 年</div></div></header>';
    var stabRef = own ? civ.stability : (oc.stability || 0);
    var defPct = Math.min(100, Math.round(city.hp / city.maxHp * 100));
    var popPct = Math.min(100, Math.round(city.pop / 16 * 100));
    h += '<div class="cp-gauges">' +
      '<div class="cp-gauge"><span class="cp-g-lab">城防</span><div class="cp-g-row"><span class="cp-g-num">' + Math.round(city.hp) + '</span><span class="cp-g-max">/' + city.maxHp + '</span></div><div class="cp-g-bar ' + (defPct > 50 ? '' : 'red') + '"><i style="width:' + defPct + '%"></i></div><span class="cp-g-sub">防守战力 ' + Math.round(def.total) + '</span></div>' +
      '<div class="cp-gauge"><span class="cp-g-lab">人口</span><div class="cp-g-row"><span class="cp-g-num">' + city.pop + '</span><span class="cp-g-max">/16</span></div><div class="cp-g-bar blue"><i style="width:' + popPct + '%"></i></div><span class="cp-g-sub">城防 ' + Math.round(def.intrinsic) + ' + 驻军 ' + Math.round(def.armyDef) + '</span></div>' +
      '<div class="cp-gauge"><span class="cp-g-lab">稳定系数</span><div class="cp-g-row"><span class="cp-g-num">' + Math.round((0.75 + stabRef * 0.005) * 100) + '</span><span class="cp-g-max">%</span></div><div class="cp-g-bar green"><i style="width:' + Math.min(100, Math.round(stabRef)) + '%"></i></div><span class="cp-g-sub">城市稳定 ' + Math.round(stabRef) + '</span></div>' +
    '</div>';
'''
src = src[:i] + HEAD_NEW + src[j:]

Y_OLD_START = "    var y = G.cityYields(s, civ, city);\n    var stabNote = Math.round((0.75 + civ.stability * 0.005) * 100);\n"
i = src.find(Y_OLD_START)
j = src.find("    // 镇：无营造队列", i)
assert i > 0 and j > i
Y_NEW = r'''    var y = G.cityYields(s, civ, city);
    var stabNote = Math.round((0.75 + civ.stability * 0.005) * 100);
    h += '<div class="cp-yields">' +
      '<div class="cp-yield"><span class="cp-yseal">粮</span><b class="' + (y.netFood >= 0 ? 'green' : 'red') + '">' + sg(y.netFood) + '</b><span>粮（净）</span></div>' +
      '<div class="cp-yield"><span class="cp-yseal">产</span><b>' + sg(y.prod) + '</b><span>生产</span></div>' +
      '<div class="cp-yield"><span class="cp-yseal">金</span><b>' + sg(y.gold) + '</b><span>金收</span></div>' +
      '<div class="cp-yield"><span class="cp-yseal">研</span><b>' + sg(y.sci) + '</b><span>科研</span></div>' +
      '<div class="cp-yield"><span class="cp-yseal">文</span><b>' + sg(y.culture) + '</b><span>文化</span></div>' +
    '</div>';
    h += '<div class="cp-meta2"><span>工作地块 <b>' + y.worked + '</b> 块</span><span class="sep">·</span><span>稳定系数 <b>' + stabNote + '%</b></span><span class="sep">·</span><span>增长倍率 <b>' + Math.round(y.growthMult * 100) + '%</b></span><span class="sep">·</span><span>城防建筑加成 <b>' + Math.round(y.localDef * 100) + '%</b></span></div>';
    h += '<div class="cp-g-row" style="margin-top:6px;justify-content:space-between;align-items:baseline"><span class="cp-g-lab">人口增长</span><span class="cp-g-max">' + fmt(city.foodStock) + ' / ' + y.threshold + '（人口 ' + city.pop + '/16）</span></div>' + bar(city.foodStock / y.threshold, 'green');
'''
src = src[:i] + Y_NEW + src[j:]

open(P, "w", encoding="utf-8", newline="\n").write(src)
print("patched ui.js ->", len(src))
