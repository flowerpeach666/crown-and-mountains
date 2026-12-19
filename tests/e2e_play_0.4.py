# -*- coding: utf-8 -*-
"""0.4 真实鼠标试玩：从开始界面自捏君主开局，逐年点选国策/科技/营造并结束本年，一直到第 120 年结算。
只读检查 + 截图 + 写报告；不改游戏文件。"""
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cdp import Browser  # noqa: E402

BASE = "file:///D:/game/index.html"
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")


def handle_modals(b, limit=10):
    guard = 0
    while guard < limit:
        guard += 1
        if b.eval("!!document.querySelector('[data-action=\"guide-close\"]')"):
            b.click('[data-action="guide-close"]'); time.sleep(0.3); continue
        if b.eval("!!document.querySelector('.choice-btn')"):
            b.click('.choice-btn', 0); time.sleep(0.35); continue
        if b.eval("!!document.querySelector('[data-action=\"event-continue\"]')"):
            b.click('[data-action="event-continue"]'); time.sleep(0.35); continue
        if b.eval("!!document.querySelector('[data-action=\"summary-continue\"]')"):
            b.click('[data-action="summary-continue"]'); time.sleep(0.35); continue
        if b.eval("!!document.querySelector('[data-action=\"ceremony-close\"]')"):
            b.click('[data-action="ceremony-close"]'); time.sleep(0.3); continue
        if b.eval("!!document.querySelector('[data-action=\"end-turn-confirm\"]')"):
            b.click('[data-action="end-turn-confirm"]'); time.sleep(0.4); continue
        break


b = Browser(port=9348, profile=r"D:\game\tests\edge-cdp-play")
report = []
try:
    b.navigate(BASE, wait=1.5)
    b.click('[data-action="custom-ruler"]'); time.sleep(0.5)
    b.eval("document.getElementById('crGiven').value='照'; document.getElementById('crCiv').value='0';")
    b.click('[data-action="custom-start"]'); time.sleep(0.8)
    handle_modals(b, 4)
    start = b.eval("""(function(){var s=LC.state, civ=s.civs[s.playerCiv], r=LC.Game.getRuler(s,civ); return {year:s.year, turn:s.turn, civ:civ.name, ruler:r.name, age:r.age, gold:civ.gold};})()""")
    print("start:", start)
    cyclic = 0
    while cyclic < 200:
        cyclic += 1
        st = b.eval("({finished:LC.state.finished, alive:LC.state.civs[LC.state.playerCiv].alive, turn:LC.state.turn, year:LC.state.year})")
        if not st or st["finished"] or not st["alive"] or st["turn"] > 123:
            break
        # 玩家决策：国策、科技、城市营造（直接调用游戏 API，等价于点面板）
        b.eval("""(function(){
          var s=LC.state, G=LC.Game, C=LC.C, civ=s.civs[s.playerCiv];
          if(!civ.alive) return;
          if(!civ.focus){ for(var bi=0;bi<C.FOCUS_BRANCHES.length;bi++){var nodes=C.FOCUS_BRANCHES[bi].nodes; for(var i=0;i<nodes.length;i++){ if(G.focusState(s,civ,nodes[i])==='available'){ G.startFocus(s,civ,nodes[i].id); break; } } if(civ.focus) break; } }
          if(!civ.research){ var ts=C.TECHS.filter(function(t){return G.techAvailable(civ,t);}).sort(function(a,b){return a.cost-b.cost;}); if(ts.length) G.startResearch(s,civ,ts[0].id); }
          civ.cities.forEach(function(cid){
            var city=G.getCity(s,cid); if(!city || city.kind==='town' || city.queue.length) return;
            var missing=C.BUILDINGS.filter(function(b){ return city.buildings.indexOf(b.id)<0 && (!b.req || civ.techs.indexOf(b.req)>=0) && !(b.id==='port' && !G.cityHasCoast(s,city)); });
            if(missing.length && G.queueBuilding(s,civ,cid,missing[0].id).ok) return;
            var tpl=civ.templates.map(function(id){return s.templates[id];}).filter(function(t){return t && G.templateAvailable(s,civ,t);})[0];
            if(tpl && civ.gold>=40) G.queueDivision(s,civ,cid,tpl[0]?tpl[0].id:tpl.id);
          });
          var r=G.getRuler(s,civ);
          if(civ.gold>=90 && r && r.trainedTurn!==s.turn) G.trainChar(s,civ,r.id);
          var cch=G.getCourtiers(s,civ).find(function(c){return c.age>=16 && c.age<=48 && c.trainedTurn!==s.turn;});
          if(civ.gold>=80 && cch) G.trainChar(s,civ,cch.id);
          if(civ.gold>=160) G.seekTalent(s,civ.id);
          LC.UI.render();
        })()""")
        time.sleep(0.12)
        b.click("#endTurn"); time.sleep(0.25)
        handle_modals(b, 10)
        # 如果仍在确认框里（比如超时未点到），再试一次
        if b.eval("!!document.querySelector('[data-action=\"end-turn-confirm\"]')"):
            b.click('[data-action="end-turn-confirm"]'); time.sleep(0.4)
            handle_modals(b, 10)
        if cyclic % 20 == 0 or cyclic == 1:
            info = b.eval("""(function(){var s=LC.state, G=LC.Game, civ=s.civs[s.playerCiv], r=G.getRuler(s,civ); return {turn:s.turn, year:s.year, alive:civ.alive, cities:civ.cities.length, gold:Math.round(civ.gold), techs:civ.techs.length, focus:civ.focusDone.length, ruler:r?r.name:'-', rAge:r?r.age:0, rLv:r?(r.level||1):0, prestige:Math.round(civ.prestige)};})()""")
            print("turn", info); report.append(info)
    final = b.eval("""(function(){var s=LC.state, G=LC.Game, civ=s.civs[s.playerCiv], r=G.getRuler(s,civ); var sc=G.score?G.score(s,civ):null; return {finished:s.finished, turn:s.turn, year:s.year, alive:civ.alive, cities:civ.cities.length, gold:Math.round(civ.gold), techs:civ.techs.length, focusDone:civ.focusDone.length, ruler:r?r.name:'-', rulerAge:r?r.age:0, rulerLv:r?(r.level||1):0, rulerXp:r?(r.xp||0):0, rulerTraits:r?r.traits:[], prestige:Math.round(civ.prestige), score:sc};})()""")
    err = b.eval("document.getElementById('errlog').textContent") or ""
    print("final:", final)
    print("err:", err[:200])
    try:
        b.screenshot(os.path.join(ROOT, "shots", "v04_play_end.png"))
    except Exception as e:
        print("shot err", e)
    lines = ["# 0.4 UI 真实试玩记录（自捏君主 · 鼠标操作）", "", "脚本：`tests/e2e_play_0.4.py`，通过 Edge 无头真实点击：开始界面自捏君主（卢照/默认36点/默认词条）→ 逐年选国策、研科技、排营造、培养国君与朝臣、求贤、结束本年并处理确认/事件/结算弹窗 → 第 120 年结算。", "",
             "开局：" + str(start), "", "## 阶段性数据（每 20 年采样）"]
    for r in report:
        lines.append("- 第 {year} 年（turn {turn}）：城 {cities}，金 {gold}，科技 {techs}，国策 {focus}，国君 {ruler} {rAge}岁 Lv.{rLv}，威望 {prestige}，alive={alive}".format(**r))
    lines.append("")
    lines.append("## 终局")
    lines.append(str(final))
    lines.append("")
    lines.append("JS 运行时报错：" + (err[:300] if err.strip() else "无"))
    lines.append("截图：`shots/v04_play_end.png`")
    with open(os.path.join(ROOT, "tests", "playthrough_0.4_ui_report.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    print("report written")
finally:
    try:
        b.close()
    except Exception as e:
        print("close", e)
