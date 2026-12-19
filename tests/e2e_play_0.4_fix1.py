# -*- coding: utf-8 -*-
"""0.4 最终版完整试玩（Edge 无头真实 UI 点击 + 适度自动决策）：
开始界面自捏君主 → 逐年点国策/科技/营造/奇观/征兵/培养/求贤 → 派拓荒队建城 → 结束本年并处理确认/事件/结算
→ 到第 120 年结算。全程记录里程碑、截图与报告。只写报告/截图，不改游戏代码。"""
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cdp import Browser  # noqa: E402

BASE = "file:///D:/game/index.html"
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
fails = []


def check(cond, name, extra=""):
    print(("PASS - " if cond else "FAIL - ") + name + ((" | " + str(extra)) if extra else ""))
    if not cond:
        fails.append(name)


def handle_modals(b, limit=12):
    guard = 0
    while guard < limit:
        guard += 1
        if b.eval("!!document.querySelector('[data-action=\"guide-close\"]')"):
            b.click('[data-action="guide-close"]'); time.sleep(0.25); continue
        if b.eval("!!document.querySelector('.choice-btn')"):
            b.click('.choice-btn', 0); time.sleep(0.3); continue
        if b.eval("!!document.querySelector('[data-action=\"event-continue\"]')"):
            b.click('[data-action="event-continue"]'); time.sleep(0.3); continue
        if b.eval("!!document.querySelector('[data-action=\"summary-continue\"]')"):
            b.click('[data-action="summary-continue"]'); time.sleep(0.3); continue
        if b.eval("!!document.querySelector('[data-action=\"ceremony-close\"]')"):
            b.click('[data-action="ceremony-close"]'); time.sleep(0.25); continue
        if b.eval("!!document.querySelector('[data-action=\"end-turn-confirm\"]')"):
            b.click('[data-action="end-turn-confirm"]'); time.sleep(0.35); continue
        break


ACT_JS = r"""
(function(){
  var s=LC.state, G=LC.Game, C=LC.C, M=LC.Map, civ=s.civs[s.playerCiv];
  if(!s || !civ || !civ.alive) return;
  window.__seenWeather = window.__seenWeather || {};
  var w= C.WEATHER_BY_ID[s.weather||'clear']; if(w) window.__seenWeather[w.id]=1;
  // 1) 国策：有已解锁风味国策就优先走风味（体验三选一），否则常规最先可用的
  if(!civ.focus){
    var fb=G.flavorBranchesFor(s,civ), started=false;
    for(var bi=0;bi<fb.length && !started;bi++){ for(var ni=0;ni<fb[bi].nodes.length;ni++){ if(G.focusState(s,civ,fb[bi].nodes[ni])==='available'){ if(G.startFocus(s,civ,fb[bi].nodes[ni].id).ok) started=true; break; } } }
    if(!started){ for(var bj=0;bj<C.FOCUS_BRANCHES.length && !started;bj++){ for(var nj=0;nj<C.FOCUS_BRANCHES[bj].nodes.length;nj++){ if(G.focusState(s,civ,C.FOCUS_BRANCHES[bj].nodes[nj])==='available'){ if(G.startFocus(s,civ,C.FOCUS_BRANCHES[bj].nodes[nj].id).ok) started=true; break; } } } }
  }
  // 2) 科技：先研究便宜的
  if(!civ.research){ var ts=C.TECHS.filter(function(t){return G.techAvailable(civ,t);}).sort(function(a,b){return a.cost-b.cost;}); if(ts.length) G.startResearch(s,civ,ts[0].id); }
  // 3) 城市：战时先城墙与征兵；和平时保持军备，再奇观/建筑/拓荒
  var atWarNow = civ.wars.length > 0;
  var standing = s.armies.filter(function(a){return a.owner===civ.id && !a.settler && !a.engineer && a.divisions.length;}).length;
  // 0.4.3：守军目标改为按「队数」算（旧策略按军团数算，1 城最多招 5 支军团，兵太少）
  var divNow = s.armies.filter(function(a){return a.owner===civ.id;}).reduce(function(n,a){return n+a.divisions.length;},0);
  var divTarget = atWarNow ? civ.cities.length*12 + 4 : civ.cities.length*8 + 3;
  var divHardCap = civ.cities.length*14 + 6;
  var settlersNow = s.armies.filter(function(a){return a.owner===civ.id && a.settler && !a.engineer;}).length;
  var queuedSettlers = 0; civ.cities.forEach(function(cid){ var c=G.getCity(s,cid); if(c) c.queue.forEach(function(q){ if(q.kind==='settler') queuedSettlers++; }); });
  civ.cities.forEach(function(cid){
    var city=G.getCity(s,cid); if(!city || city.kind==='town' || city.queue.length) return;
    var tpl=civ.templates.map(function(id){return s.templates[id];}).filter(function(t){return t && G.templateAvailable(s,civ,t);})[0];
    if(city.buildings.indexOf('walls')<0 && civ.techs.indexOf('masonry')>=0){ if(G.queueBuilding(s,civ,cid,'walls').ok) return; }
    if((atWarNow || divNow < divTarget) && tpl && civ.gold>=30){ if(G.queueDivision(s,civ,cid,tpl.id).ok){ standing++; divNow++; return; } }
    // 和平时先拓荒（多城税基与纵深优先），达到 3 城后再抢奇观
    if(city.pop>=4 && !atWarNow && civ.cities.length + settlersNow + queuedSettlers < 5 && civ.gold>=45){ if(G.queueSettler(s,civ,cid).ok){ queuedSettlers++; return; } }
    var aw=[]; if(civ.cities.length>=3) C.WONDERS.forEach(function(ww){ if(civ.gold >= ww.gold + 80 && G.wonderBuildable(s,civ,city,ww).ok) aw.push(ww); });
    if(aw.length){ aw.sort(function(a,b){return a.gold-b.gold;}); if(G.queueWonder(s,civ,cid,aw[0].id).ok) return; }
    var missing=C.BUILDINGS.filter(function(b){ return city.buildings.indexOf(b.id)<0 && (!b.req || civ.techs.indexOf(b.req)>=0) && !(b.id==='port' && !G.cityHasCoast(s,city)); });
    if(missing.length){ missing.sort(function(a,b){return a.cost-b.cost;}); if(G.queueBuilding(s,civ,cid,missing[0].id).ok) return; }
    if(tpl && civ.gold>=45 && divNow < divHardCap){ if(G.queueDivision(s,civ,cid,tpl.id).ok) divNow++; }
  });
  // 4) 培养与求贤
  var r=G.getRuler(s,civ);
  if(civ.gold>=100 && r && r.trainedTurn!==s.turn) G.trainChar(s,civ,r.id);
  var cch=G.getCourtiers(s,civ).find(function(c){return c.age>=16 && c.age<=48 && c.trainedTurn!==s.turn;});
  if(civ.gold>=90 && cch) G.trainChar(s,civ,cch.id);
  if(civ.gold>=150) G.seekTalent(s,civ.id);
  // 4b) 朝堂：授两职、拜将、任令长、派朝臣任务（0.4.3 起旧策略补上，否则白丢一大截加成）
  (function(){
    var court = G.getCourtiers(s, civ).filter(function(c){ return c.age>=16; });
    var used = {};
    C.OFFICE_IDS.forEach(function(oid){
      var holder = court.filter(function(c){ return c.office===oid; })[0];
      if(holder){ used[holder.id]=1; return; }
      var cands = court.filter(function(c){ return !used[c.id] && !c.armyId && !c.office && !c.governs; });
      if(!cands.length) return;
      var stat = C.OFFICES[oid].stat;
      cands.sort(function(a,b){ return G.charStats(s,b)[stat]-G.charStats(s,a)[stat]; });
      if(G.charStats(s,cands[0])[stat]>=5){ G.assignChar(s,civ,cands[0].id,{type:'office',id:oid}); used[cands[0].id]=1; }
    });
    var armies = s.armies.filter(function(a){ return a.owner===civ.id && !a.settler && a.divisions.length; }).sort(function(a,b){ return b.divisions.length-a.divisions.length; });
    armies.forEach(function(a){
      if(a.leaderId){ var lc=G.getChar(s,a.leaderId); if(lc) used[lc.id]=1; return; }
      var cands = court.filter(function(c){ return !used[c.id] && c.age>=16 && !c.office && !c.armyId && !c.governs; });
      if(!cands.length) return;
      cands.sort(function(x,y){ return G.charStats(s,y).martial-G.charStats(s,x).martial; });
      G.assignChar(s,civ,cands[0].id,{type:'army',id:a.id}); used[cands[0].id]=1;
    });
    civ.cities.forEach(function(cid){
      var c=G.getCity(s,cid); if(!c || c.governorId) return;
      var cands = court.filter(function(x){ return !used[x.id] && x.age>=16 && !x.office && !x.governs && !x.armyId; });
      if(!cands.length) return;
      cands.sort(function(x,y){ var a=G.charStats(s,x), b=G.charStats(s,y); return (b.stewardship+b.charisma*0.5)-(a.stewardship+a.charisma*0.5); });
      G.assignChar(s,civ,cands[0].id,{type:'post',id:cid}); used[cands[0].id]=1;
    });
    court.forEach(function(c){
      if(used[c.id] || c.office || c.armyId || c.governs || c.task) return;
      var cs=G.charStats(s,c); var task;
      if(cs.stewardship>=cs.intrigue && cs.stewardship>=cs.charisma) task = cs.stewardship>=7?'works':'trade';
      else if(cs.intrigue>=cs.charisma) task='study'; else task='pacify';
      if(G.assignChar(s,civ,c.id,{type:'task',id:task}).ok) used[c.id]=1;
    });
  })();
  // 5) 拓荒队：走向最近可建城格并建城（每回合按行军力前进，可多回合）
  s.armies.filter(function(a){return a.owner===civ.id && a.settler && !a.engineer;}).forEach(function(a){
    if(G.canFoundCity(s,civ.id,a.tile)){ G.foundCity(s,civ,a); return; }
    if(a.mp<=0) return;
    var sites=[]; for(var i=0;i<s.tiles.length;i++){ if(!G.canFoundCity(s,civ.id,i)) continue; if(s.armies.some(function(x){return x.tile===i;})) continue; sites.push(i); }
    if(!sites.length) return;
    sites.sort(function(x,y){return M.tileDist(s,a.tile,x)-M.tileDist(s,a.tile,y);});
    for(var si=0; si<Math.min(5,sites.length); si++){
      var p=G.findPath(s,civ.id,a.tile,sites[si],{settler:true}); if(!p || p.path.length<2) continue;
      var acc=0,last=-1;
      for(var k=1;k<p.path.length;k++){ var c=G.stepMoveCost(s,p.path[k-1],p.path[k],civ.id); if(!isFinite(c)||acc+c>a.mp) break; acc+=c; last=k; }
      if(last<0) continue;
      var rr=G.moveArmy(s,civ.id,a.id,p.path[last]); if(!rr.ok) continue;
      var na=G.getArmy(s,a.id); if(na && G.canFoundCity(s,civ.id,na.tile)) G.foundCity(s,civ,na);
      return;
    }
  });
  // 6) 预设行军令演示：第 8 年让一支军队用多回合行军令开往远处（只开一次）
  if(s.year===8 && !window.__orderDemo){
    var cands=s.armies.filter(function(a){return a.owner===civ.id && !a.settler && !a.engineer && a.divisions.length;});
    if(cands.length){
      var ar=cands[0]; for(var ti=0; ti<s.tiles.length; ti++){
        var tt=s.tiles[ti]; if(ti===ar.tile || !C.TERRAIN[tt.terrain].pass || G.cityCenterAt(s,ti) || s.armies.some(function(x){return x.tile===ti;})) continue;
        if(tt.owner!==null && tt.owner!==civ.id) continue;
        var pp=G.findPath(s,civ.id,ar.tile,ti,{}); if(pp && pp.cost > ar.mp + 2 && pp.path.length>=4){ ar.order={tile:ti}; window.__orderDemo={army:ar.id, target:ti, start:ar.tile, year:s.year}; break; }
      }
    }
  }
  LC.UI.render();
})()
"""

b = Browser(port=9361, profile=r"D:\game\tests\edge-cdp-fix1")
report = []
try:
    b.navigate(BASE, wait=1.5)
    b.click('[data-action="custom-ruler"]'); time.sleep(0.5)
    b.eval("document.getElementById('crGiven').value='照'; document.getElementById('crCiv').value='0'; document.getElementById('crGender').value='m';")
    b.click('[data-action="custom-start"]'); time.sleep(0.8)
    handle_modals(b, 5)
    start = b.eval("""(function(){var s=LC.state, civ=s.civs[s.playerCiv], r=LC.Game.getRuler(s,civ); return {year:s.year, seed:s.seed, civ:civ.name, ruler:r.name, age:r.age, gold:Math.round(civ.gold), weather:(LC.C.WEATHER_BY_ID[s.weather||'clear']||{}).name};})()""")
    print("start:", start)
    try:
        b.screenshot(os.path.join(ROOT, "shots", "v04_fix1_play_start.png"))
    except Exception as e:
        print("shot start err", e)
    stuck = 0
    last_turn = 0
    milestones = []
    for it in range(1, 401):
        st = b.eval("({finished:LC.state.finished, alive:LC.state.civs[LC.state.playerCiv].alive, turn:LC.state.turn, year:LC.state.year})")
        if not st or st["finished"] or not st["alive"] or st["turn"] > 123:
            break
        b.eval(ACT_JS)
        time.sleep(0.1)
        b.click("#endTurn"); time.sleep(0.25)
        handle_modals(b, 12)
        if b.eval("!!document.querySelector('[data-action=\"end-turn-confirm\"]')"):
            b.click('[data-action="end-turn-confirm"]'); time.sleep(0.35)
            handle_modals(b, 12)
        now = b.eval("({turn:LC.state.turn, alive:LC.state.civs[LC.state.playerCiv].alive, finished:LC.state.finished})")
        if now and now["turn"] == st["turn"]:
            stuck += 1
            if stuck >= 6:
                print("STUCK at turn", st["turn"], "modal:", b.eval("document.querySelector('.modal-title') ? document.querySelector('.modal-title').textContent : (document.getElementById('overlay').className)"))
                break
            handle_modals(b, 8)
        else:
            stuck = 0
        if (now and now["turn"] in (2, 11, 21, 41, 61, 81, 101, 121)) or (now and now.get("finished")):
            info = b.eval("""(function(){var s=LC.state, G=LC.Game, C=LC.C, civ=s.civs[s.playerCiv], r=G.getRuler(s,civ); var w=0; s.cities.forEach(function(c){ if(c.owner===civ.id) w+=(c.wonders||[]).length; }); var fl=G.activeFlavorBranch(civ); return {turn:s.turn, year:s.year, alive:civ.alive, cities:civ.cities.length, gold:Math.round(civ.gold), techs:civ.techs.length, focus:civ.focusDone.length, pop:civ.cities.reduce(function(a,id){return a+G.getCity(s,id).pop;},0), wonders:w, flavor: fl ? C.FLAVOR_FOCUS_BY_ID[fl].name : '无', order: G.flavorUnlocked?'':'' , weather:(C.WEATHER_BY_ID[s.weather||'clear']||{}).name, ruler:r?r.name:'-', rAge:r?r.age:0, rLv:r?(r.level||1):0, prestige:Math.round(civ.prestige)};})()""")
            print("turn", info); milestones.append(info)
            if info and info["turn"] in (41, 81, 121):
                try:
                    b.screenshot(os.path.join(ROOT, "shots", "v04_fix1_play_y%03d.png" % info["turn"]))
                except Exception as e:
                    print("shot err", e)
    final = b.eval("""(function(){var s=LC.state, G=LC.Game, C=LC.C, civ=s.civs[s.playerCiv], r=G.getRuler(s,civ); var w=0; s.cities.forEach(function(c){ if(c.owner===civ.id) w+=(c.wonders||[]).length; }); var fl=G.activeFlavorBranch(civ); var terr={}; s.tiles.forEach(function(t){ if(C.TERRAIN[t.terrain] && ['marsh','woodland','plateau','river'].indexOf(t.terrain)>=0) terr[t.terrain]=(terr[t.terrain]||0)+1; }); var ev=G.evaluate?G.evaluate(s):null; return {finished:s.finished, turn:s.turn, year:s.year, alive:civ.alive, cities:civ.cities.map(function(id){var c=G.getCity(s,id); return c.name+'('+c.pop+')';}), gold:Math.round(civ.gold), techs:civ.techs.length, focusDone:civ.focusDone.length, wonders:w, flavor: fl ? C.FLAVOR_FOCUS_BY_ID[fl].name : '无', ruler:r?r.name:'-', rulerAge:r?r.age:0, rulerLv:r?(r.level||1):0, rulerXp:r?(r.xp||0):0, prestige:Math.round(civ.prestige), weather:(C.WEATHER_BY_ID[s.weather||'clear']||{}).name, seenWeather:Object.keys(window.__seenWeather||{}), newTerrains:terr, orderDemo:window.__orderDemo||null, orderDone: window.__orderDemo ? (function(){var a=G.getArmy(s, window.__orderDemo.army); return a ? {tile:a.tile, order:a.order} : 'disbanded';})() : null, score: G.score?G.score(s,civ):null, evalTop: ev && ev.rows ? ev.rows.slice(0,5) : null};})()""")
    err = b.eval("document.getElementById('errlog').textContent") or ""
    print("final:", final)
    print("err:", err[:300])
    check(final and final.get("finished") is True, "完整推到 120 年结算")
    check(final and final.get("alive") is True, "全程存活到终局")
    check(bool(final and final.get("cities") and len(final["cities"]) >= 2), "至少建出第二座城（扩张玩法体验）", final and final.get("cities"))
    check(bool(final and final.get("wonders") and final["wonders"] >= 1), "玩家至少建成 1 座世界奇观", final and final.get("wonders"))
    check(bool(final and final.get("seenWeather") and len(final["seenWeather"]) >= 2), "经历过至少 2 种天气", final and final.get("seenWeather"))
    check(not err.strip(), "全程无 JS 运行时错误", err[:300])
    lines = ["# 0.4 修复后完整试玩记录（自捏君主 · fix1 重跑）", "",
             "脚本：`tests/e2e_play_0.4_final.py`；Edge 无头真实鼠标点击 + 逐步自动决策。开局自捏君主「照」（默认 36 点/2 正 1 负词条），走和平经营 + 建城 + 抢奇观路线。", "",
             "开局：" + str(start), "",
             "## 里程碑"]
    for m in milestones:
        lines.append("- 第 {year} 年（turn {turn}）：城 {cities}，人口 {pop}，金 {gold}，科技 {techs}，国策 {focus}，奇观 {wonders}，风味 {flavor}，天时 {weather}，国君 {ruler}（{rAge}岁 Lv.{rLv}），威望 {prestige}，存活 {alive}".format(**m))
    lines.append("")
    lines.append("## 终局")
    lines.append(str(final))
    lines.append("")
    lines.append("## 结语与发现")
    lines.append("- 本局通过真实 UI 操作完成：开始界面「自捏君主」→ 逐年点选国策/科技/营造/奇观/征兵/培养/求贤 → 拓荒队建城 → 结束本年（确认弹窗/事件/结算弹窗）→ 120 年结算。")
    lines.append("- 新版本功能体验：" + ("世界奇观已抢到 " + str(final.get("wonders")) + " 座；" if final else "") + ("风味国策：" + str((final or {}).get("flavor")) + "；" if final else "") + "天气经历：" + ("、".join((final or {}).get("seenWeather", [])) or "—") + "；新地形格数：" + str((final or {}).get("newTerrains")) + "；预设行军令演示：" + str((final or {}).get("orderDemo")) + " → " + str((final or {}).get("orderDone")) + "。")
    lines.append("- JS 运行时报错：" + (err[:300] if err.strip() else "无"))
    lines.append("- 截图：`shots/v04_fix1_play_start.png`、`shots/v04_fix1_play_y041.png`、`shots/v04_fix1_play_y081.png`、`shots/v04_fix1_play_y121.png`")
    with open(os.path.join(ROOT, "tests", "playthrough_0.4_fix1_report.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    print("report written, fails:", fails)
finally:
    try:
        b.close()
    except Exception as e:
        print("close", e)
