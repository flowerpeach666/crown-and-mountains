# -*- coding: utf-8 -*-
"""0.4.2 快照 · UI 自动试玩复现（run2）：
加载 tests/snap_0.4.2.html（0.4.2 单文件快照，C.VERSION 0.4.0），用与 fix1 完全相同的旧自动策略
（自捏君主 → 逐年点国策/科技/营造/奇观/征兵/培养/求贤 → 拓荒队建城 → 结束本年 → 到第 120 年结算）。
本副本额外记录：开局 seed；终局无论胜负/是否 finished 都抓取 seed、turn/year/alive、城市(名字+人口)、
金/科技/国策/奇观/风味/分数/排名、civ.wars、最后 20 条 LC.state.log 文本、errlog。只写报告与截图。"""
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cdp import Browser  # noqa: E402

BASE = "file:///D:/game/tests/snap_0.4.2.html"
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
  var settlersNow = s.armies.filter(function(a){return a.owner===civ.id && a.settler && !a.engineer;}).length;
  var queuedSettlers = 0; civ.cities.forEach(function(cid){ var c=G.getCity(s,cid); if(c) c.queue.forEach(function(q){ if(q.kind==='settler') queuedSettlers++; }); });
  civ.cities.forEach(function(cid){
    var city=G.getCity(s,cid); if(!city || city.kind==='town' || city.queue.length) return;
    var tpl=civ.templates.map(function(id){return s.templates[id];}).filter(function(t){return t && G.templateAvailable(s,civ,t);})[0];
    if(city.buildings.indexOf('walls')<0 && civ.techs.indexOf('masonry')>=0){ if(G.queueBuilding(s,civ,cid,'walls').ok) return; }
    if((atWarNow || standing < civ.cities.length*3 + 2) && tpl && civ.gold>=30){ if(G.queueDivision(s,civ,cid,tpl.id).ok){ standing++; return; } }
    // 和平时先拓荒（多城税基与纵深优先），达到 3 城后再抢奇观
    if(city.pop>=4 && !atWarNow && civ.cities.length + settlersNow + queuedSettlers < 5 && civ.gold>=45){ if(G.queueSettler(s,civ,cid).ok){ queuedSettlers++; return; } }
    var aw=[]; if(civ.cities.length>=3) C.WONDERS.forEach(function(ww){ if(civ.gold >= ww.gold + 80 && G.wonderBuildable(s,civ,city,ww).ok) aw.push(ww); });
    if(aw.length){ aw.sort(function(a,b){return a.gold-b.gold;}); if(G.queueWonder(s,civ,cid,aw[0].id).ok) return; }
    var missing=C.BUILDINGS.filter(function(b){ return city.buildings.indexOf(b.id)<0 && (!b.req || civ.techs.indexOf(b.req)>=0) && !(b.id==='port' && !G.cityHasCoast(s,city)); });
    if(missing.length){ missing.sort(function(a,b){return a.cost-b.cost;}); if(G.queueBuilding(s,civ,cid,missing[0].id).ok) return; }
    if(tpl && civ.gold>=45){ G.queueDivision(s,civ,cid,tpl.id); }
  });
  // 4) 培养与求贤
  var r=G.getRuler(s,civ);
  if(civ.gold>=100 && r && r.trainedTurn!==s.turn) G.trainChar(s,civ,r.id);
  var cch=G.getCourtiers(s,civ).find(function(c){return c.age>=16 && c.age<=48 && c.trainedTurn!==s.turn;});
  if(civ.gold>=90 && cch) G.trainChar(s,civ,cch.id);
  if(civ.gold>=150) G.seekTalent(s,civ.id);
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

b = Browser(port=9362, profile=r"D:\game\tests\edge-cdp-fix1b")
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
        b.screenshot(os.path.join(ROOT, "shots", "v04_fix1b_play_start.png"))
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
                    b.screenshot(os.path.join(ROOT, "shots", "v04_fix1b_play_y%03d.png" % info["turn"]))
                except Exception as e:
                    print("shot err", e)
    final = b.eval("""(function(){var s=LC.state, G=LC.Game, C=LC.C, civ=s.civs[s.playerCiv], r=G.getRuler(s,civ); var w=0; s.cities.forEach(function(c){ if(c.owner===civ.id) w+=(c.wonders||[]).length; }); var fl=G.activeFlavorBranch(civ); var terr={}; s.tiles.forEach(function(t){ if(C.TERRAIN[t.terrain] && ['marsh','woodland','plateau','river'].indexOf(t.terrain)>=0) terr[t.terrain]=(terr[t.terrain]||0)+1; }); var ev=G.evaluate?G.evaluate(s):null; var wars=civ.wars.map(function(id){return s.civs[id]?s.civs[id].name:('#'+id);}); var logs20=(s.log||[]).slice(-20).map(function(l){return {t:l.t,k:l.k,x:l.x};}); return {seed:s.seed, finished:s.finished, turn:s.turn, year:s.year, alive:civ.alive, cities:civ.cities.map(function(id){var c=G.getCity(s,id); return c.name+'('+c.pop+')';}), gold:Math.round(civ.gold), techs:civ.techs.length, focusDone:civ.focusDone.length, wonders:w, flavor: fl ? C.FLAVOR_FOCUS_BY_ID[fl].name : '无', ruler:r?r.name:'-', rulerAge:r?r.age:0, rulerLv:r?(r.level||1):0, rulerXp:r?(r.xp||0):0, prestige:Math.round(civ.prestige), weather:(C.WEATHER_BY_ID[s.weather||'clear']||{}).name, seenWeather:Object.keys(window.__seenWeather||{}), newTerrains:terr, orderDemo:window.__orderDemo||null, orderDone: window.__orderDemo ? (function(){var a=G.getArmy(s, window.__orderDemo.army); return a ? {tile:a.tile, order:a.order} : 'disbanded';})() : null, score: G.score?G.score(s,civ):null, ranking: ev && ev.rows ? ev.rows : null, evalTop: ev && ev.rows ? ev.rows.slice(0,5) : null, wars:wars, logs20:logs20};})()""")
    err = b.eval("document.getElementById('errlog').textContent") or ""
    print("final:", final)
    print("err:", err[:300])
    check(final and final.get("finished") is True, "完整推到 120 年结算")
    check(final and final.get("alive") is True, "全程存活到终局")
    check(bool(final and final.get("cities") and len(final["cities"]) >= 2), "至少建出第二座城（扩张玩法体验）", final and final.get("cities"))
    check(bool(final and final.get("wonders") and final["wonders"] >= 1), "玩家至少建成 1 座世界奇观", final and final.get("wonders"))
    check(bool(final and final.get("seenWeather") and len(final["seenWeather"]) >= 2), "经历过至少 2 种天气", final and final.get("seenWeather"))
    check(not err.strip(), "全程无 JS 运行时错误", err[:300])
    try:
        b.screenshot(os.path.join(ROOT, "shots", "v04_fix1b_final.png"))
    except Exception as e:
        print("shot final err", e)
    print("logs20:", (final or {}).get("logs20"))
    SNAP_SHA = "DCA67E6B626D40F0E912E65BF8B2D2ED88137ED2A9304367B895C9A2A910D946"
    lines = ["# 0.4.2 快照 · UI 自动试玩复现（run2）", "",
             "- 脚本：`tests/e2e_play_0.4_fix1_run2.py`（由 `tests/e2e_play_0.4_fix1.py` 复制修改；自动决策策略与 fix1 相同）。",
             "- 加载页面：`tests/snap_0.4.2.html`（0.4.2 单文件快照，SHA256 `" + SNAP_SHA + "`，C.VERSION 0.4.0）；不改游戏代码、不重新 build。",
             "- 浏览器：Edge 无头 CDP，端口 9362，profile `tests/edge-cdp-fix1b`；开局自捏君主「照」，国家由 `crCiv='0'`（随机）确定，本局抽中的国家见开局（与 fix1 相同操作）。",
             "- seed 每局随机生成，已完整记录；终局无论胜负、是否 finished 都抓取快照。", "",
             "## 开局（含 seed）",
             str(start), "",
             "## 关键里程碑"]
    for m in milestones:
        lines.append("- 第 {year} 年（turn {turn}）：城 {cities}，人口 {pop}，金 {gold}，科技 {techs}，国策 {focus}，奇观 {wonders}，风味 {flavor}，天时 {weather}，国君 {ruler}（{rAge}岁 Lv.{rLv}），威望 {prestige}，存活 {alive}".format(**m))
    lines.append("")
    lines.append("## 终局")
    if final:
        lines.append("- seed：`{seed}`；finished={finished}，turn={turn}，year={year}，alive={alive}".format(**final))
        lines.append("- 城市（名字+人口）：" + ("、".join(final.get("cities") or []) or "无"))
        lines.append("- 金 {gold}；科技 {techs}；国策(focusDone) {focusDone}；奇观 {wonders}；风味 {flavor}；威望 {prestige}；score {score}".format(**final))
        lines.append("- 国君 {ruler}（{rulerAge} 岁，Lv.{rulerLv}，xp {rulerXp}）；天时 {weather}；天气经历：{sw}；新地形：{nt}；行军令演示：{od} → {odo}".format(sw="、".join(final.get("seenWeather") or []) or "—", nt=final.get("newTerrains"), od=final.get("orderDemo"), odo=final.get("orderDone"), **final))
        lines.append("- civ.wars：" + ("、".join(final.get("wars") or []) or "无") + ("（玩家已亡国，destroyCiv 会清空 wars；末次战争见下方日志）" if not final.get("alive") else "（当前不在战争中）"))
        lines.append("")
        lines.append("### 终局各国分数/城数（LC.Game.evaluate 排名）")
        lines.append("")
        lines.append("| 名次 | 国家 | 存活 | 分数 | 城数 | 人口 | 科技 | 国策 | 威望 |")
        lines.append("|---|---|---|---|---|---|---|---|---|")
        for i, r in enumerate(final.get("ranking") or []):
            lines.append("| {i} | {name} | {alive} | {score} | {cities} | {pop} | {techs} | {focuses} | {prestige} |".format(i=i + 1, **r))
    else:
        lines.append("终局抓取失败（final=None）")
    lines.append("")
    lines.append("### 最后 20 条 LC.state.log（文本 l.x）")
    if final and final.get("logs20"):
        for l in final["logs20"]:
            lines.append("- [turn {t} · {k}] {x}".format(**l))
    else:
        lines.append("- （无日志记录）")
    lines.append("")
    lines.append("### errlog")
    lines.append(err.strip() if err.strip() else "无 JS 运行时错误")
    lines.append("")
    lines.append("### 自动断言（沿用 fix1 原断言，仅作记录）")
    lines.append("- 未通过项：" + ("、".join(fails) if fails else "无"))
    lines.append("")
    lines.append("## 与修前基线 / 0.4.1 的对比判断（仅证据与初步结论）")
    lines.append("- 修前基线 A（`tests/playthrough_0.4_final_report.md`，e2e_play_0.4_final.py，开局金 60）：第 3 局存活到 121 年结算，1 城 16 人口、科技 23、国策 23、奇观 0、终局 724 分（第 4 名）；AI 第一 3229 分、8 城。")
    lines.append("- 修前基线 B（`tests/playthrough_0.4_final_report_defeat.md`）：第 1 局第 41 年 3 城 3 奇观，第 75 年被灭；终局 AI 第一 1666 分、8 城。")
    lines.append("- 修后 fix1（`tests/playthrough_0.4_fix1_report.md`）：33 年被灭，0 城 0 奇观，科技 8、国策 8、score 132；seed 未记录。")
    lines.append("- 修后 Node 规则层同种子 six-1 五策略（`tests/playthrough_0.5_six_report.md`）：全部存活 121 年，终局第一 2098～2676 分、5 城。")
    if final:
        if final.get("alive"):
            lines.append("- 本局（run2，0.4.2 快照）：seed=`{seed}`，存活至第 {year} 年（turn {turn}，finished={finished}），{nc} 城，score {score}。".format(nc=len(final.get("cities") or []), **final))
            lines.append("- 初步结论：本局仍活着，与修前 121 年基线的方向一致；单局 random seed 不能排除随机/地图因素，也只是旧自动策略的一次样本。")
        else:
            lines.append("- 本局（run2，0.4.2 快照）：seed=`{seed}`，第 {year} 年（turn {turn}）亡国，finished={finished}，score {score}。".format(**final))
            lines.append("- 初步结论：修后第 1 局（33 年亡）与本局（{year} 年亡）形成两次亡国样本，方向指向修后旧策略生存性变差；但两局 seed 不同、都很随机，且旧策略本身不授官、无最低守军，需结合更多同 seed 对照与 AI/数值数据再定性，这里不下最终裁决。".format(**final))
            lines.append("- 年份口径：终局状态 turn/year={turn}，亡国日志在 turn {t_prev} 记「凡51年而亡」式的纪年；灭国发生在该次 endTurn 结算内，脚本在下一回合开头检测到 alive=False，故状态年份比日志纪年多 1。".format(t_prev=final.get("turn", 0) - 1, **final))
    lines.append("- 对照变量：每局 seed 随机；修前基线用 `e2e_play_0.4_final.py` + `index.html`（开局金 60），修后 fix1/run2 为开局金 80、拓荒队 18 金/26 生产、AI 拓荒封顶 5 城。单局同脚本不同 seed 只能作证据之一。")
    lines.append("- 说明：仓库文档中未见「0.4.1」独立报告；现存基线为修前 0.4 第四版（`e2e_play_0.4_final.py`）与修后 fix1。")
    lines.append("- 截图：开局 `shots/v04_fix1b_play_start.png`、终局 `shots/v04_fix1b_final.png`；回合 41/81/121 的里程碑截图仅在到达该回合时生成（`shots/v04_fix1b_play_y041.png` 等）。")
    with open(os.path.join(ROOT, "tests", "playthrough_0.4_fix1_recheck_run2.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    print("report written, fails:", fails)
finally:
    try:
        b.close()
    except Exception as e:
        print("close", e)
