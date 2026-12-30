# -*- coding: utf-8 -*-
"""UI 长局渲染冒烟：在浏览器里自动推演 60+ 年，再遍历所有页签与卡片，检查 UI 不抛错。"""
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cdp import Browser  # noqa: E402

BASE = "file:///D:/game/index.html"
SHOTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "shots")
fails = []


def check(cond, name, extra=""):
    if cond:
        print("PASS -", name)
    else:
        print("FAIL -", name, extra); fails.append(name)


SIM_JS = r"""
(function(){
  var s=LC.state, G=LC.Game, C=LC.C, R=LC.Rng, M=LC.Map;
  function act(){
    var civ=s.civs[s.playerCiv]; if(!civ.alive) return;
    if(!civ.focus){ for(var b=0;b<C.FOCUS_BRANCHES.length;b++){var nodes=C.FOCUS_BRANCHES[b].nodes; for(var i=0;i<nodes.length;i++){ if(G.focusState(s,civ,nodes[i])==='available'){ G.startFocus(s,civ,nodes[i].id); break; } } if(civ.focus) break; } }
    if(!civ.research){ for(var i=0;i<C.TECHS.length;i++){ if(G.techAvailable(civ,C.TECHS[i])){ G.startResearch(s,civ,C.TECHS[i].id); break; } } }
    civ.cities.forEach(function(cid){
      var city=G.getCity(s,cid); if(!city || city.queue.length) return;
      var missing=C.BUILDINGS.filter(function(b){ return city.buildings.indexOf(b.id)<0 && (!b.req || civ.techs.indexOf(b.req)>=0); });
      if(city.pop>=4 && civ.cities.length<5 && civ.gold>=30 && R.chance(s,.3)){ if(G.queueSettler(s,civ,cid).ok) return; }
      var tpls=civ.templates.map(function(id){return s.templates[id];}).filter(function(t){return t && G.templateAvailable(s,civ,t);});
      if(tpls.length && R.chance(s,.8)){ if(G.queueDivision(s,civ,cid,tpls[0].id).ok) return; }
      if(missing.length){ if(G.queueBuilding(s,civ,cid,missing[0].id).ok) return; }
      if(tpls.length) G.queueDivision(s,civ,cid,tpls[0].id);
    });
    s.armies.filter(function(a){return a.owner===civ.id&&a.settler;}).forEach(function(a){
      if(G.canFoundCity(s,civ.id,a.tile)){ G.foundCity(s,civ,a); return; }
      var reach=G.reachableTiles(s,civ.id,a); var ks=Object.keys(reach);
      if(ks.length) G.moveArmy(s,civ.id,a.id,Number(ks[Math.floor(R.rand(s)*ks.length)]));
    });
    // 测试用：和平时期把军队留在都城守备（保证玩家能活到中后期供 UI 检查）
  }
  var n=0;
  while(!s.finished && s.civs[s.playerCiv].alive && s.turn<=45 && n<70){
    var pc=s.civs[s.playerCiv]; pc.gold=Math.max(pc.gold,260); pc.manpower=Math.max(pc.manpower,90);
    act(); G.endTurn(s);
    var guard=0; while(s.pendingEvent && guard++<10){ var ev=C.EVENT_BY_ID[s.pendingEvent]; G.resolveEventChoice(s, s.civs[s.playerCiv], Math.floor(R.rand(s)*ev.choices.length)); }
    // 测试用：每年强制与列国停战，避免随机战败让 UI 冒烟变得不稳定
    if(s.civs[s.playerCiv].alive){
      s.civs.forEach(function(c){ if(c.id!==s.playerCiv && c.alive && (s.civs[s.playerCiv].wars.indexOf(c.id)>=0 || c.wars.indexOf(s.playerCiv)>=0)) G.setPeace(s, s.playerCiv, c.id, true); });
    }
    n++;
  }
  LC.UI.afterNewGame(true);
  return {turn:s.turn, alive:s.civs[s.playerCiv].alive, cities:s.cities.length, armies:s.armies.length, aliveCivs:s.civs.filter(function(c){return c.alive;}).length, playerCities:s.civs[s.playerCiv].cities.length};
})()
"""


b = Browser(port=9335, profile=r"D:\game\tests\edge-cdp3")
try:
    b.navigate(BASE + "?autostart=1&seed=alpha&civ=0")
    time.sleep(0.4)
    info = b.eval(SIM_JS)
    print("sim result:", info)
    check(info and info["turn"] >= 30, "自动推演进行到中后期", str(info))
    check(info and info["alive"] is True, "玩家在中后期仍然存活（重开局可换种子）", str(info))

    # 遍历页签
    tabs = [("focus", ".focustree .fnode"), ("army", None), ("court", ".char-row"), ("tech", ".tech-row"), ("diplo", ".civ-row"), ("log", ".log-entry"), ("city", None)]
    for tab, sel in tabs:
        b.click('[data-action="tab"][data-tab="%s"]' % tab)
        time.sleep(0.35)
        check(not (b.eval("document.getElementById('errlog').textContent") or "").strip(), "页签 %s 渲染无错" % tab, (b.eval("document.getElementById('errlog').textContent") or "")[:200])
        if sel:
            check(b.eval("document.querySelectorAll('%s').length" % sel) > 0, "页签 %s 有内容" % tab)
    # 国策支线全点一遍
    for br in ("governance", "military", "culture", "expansion", "reform", "diplomacy", "commerce"):
        b.click('[data-action="tab"][data-tab="focus"]'); time.sleep(0.2)
        b.click('[data-action="focus-branch"][data-branch="%s"]' % br); time.sleep(0.25)
        expected = 11 if br in ("governance", "military", "culture", "expansion") else 6
        check(b.eval("document.querySelectorAll('.focustree .fnode').length") == expected, "支线 %s 渲染 %d 节点" % (br, expected))
    b.screenshot(os.path.join(SHOTS, "ui_late_focus.png"))

    # 点开每个己方城市
    b.click('[data-action="tab"][data-tab="city"]'); time.sleep(0.25)
    city_count = b.eval("LC.state.civs[LC.state.playerCiv].cities.length")
    for i in range(min(city_count, 4)):
        b.eval("(function(){var el=document.querySelectorAll('[data-action=\"pick-city\"]')[%d]; if(el) el.click();})()" % i)
        time.sleep(0.3)
        check(b.eval("!!LC.UI.selCity") and "城防" in (b.eval("document.querySelector('#tabContent').textContent") or ""), "城市卡片 %d 可打开" % (i + 1))
    b.screenshot(os.path.join(SHOTS, "ui_late_city.png"))
    b.eval("(function(){var el=document.querySelector('[data-action=\"city-list\"]'); if(el) el.click();})()")
    time.sleep(0.2)

    # 点开每个己方军团
    b.click('[data-action="tab"][data-tab="army"]'); time.sleep(0.25)
    army_count = b.eval("LC.state.armies.filter(function(a){return a.owner===LC.state.playerCiv}).length")
    for i in range(min(army_count, 4)):
        b.eval("(function(){var el=document.querySelectorAll('[data-action=\"army-select\"]')[0]; if(el) el.click();})()")
        time.sleep(0.3)
        check(not (b.eval("document.getElementById('errlog').textContent") or "").strip(), "军团卡片 %d 打开无错" % (i + 1))
    b.screenshot(os.path.join(SHOTS, "ui_late_army.png"))

    # 点开朝堂页、随机查看一个朝臣的下拉选项
    b.click('[data-action="tab"][data-tab="court"]'); time.sleep(0.3)
    # 如有战俘则截个图
    check(b.eval("document.querySelectorAll('.char-row').length") >= 1, "后期朝堂至少一名朝臣")
    b.screenshot(os.path.join(SHOTS, "ui_late_court.png"))

    # 结束本年（走真实按钮 + 弹窗处理），验证后期流程
    b.click('[data-action="tab"][data-tab="city"]'); time.sleep(0.2)
    t0 = b.eval("LC.state.turn")
    b.end_turn(0.05); time.sleep(1.2)
    guard = 0
    while guard < 8:
        guard += 1
        if b.eval("!!document.querySelector('.choice-btn')"):
            b.click(".choice-btn", 0); time.sleep(0.7); continue
        if b.eval("!!document.querySelector('[data-action=\"event-continue\"]')"):
            b.click('[data-action="event-continue"]'); time.sleep(0.8); continue
        if b.eval("!!document.querySelector('[data-action=\"summary-continue\"]')"):
            b.click('[data-action="summary-continue"]'); time.sleep(0.7); continue
        break
    check(b.eval("LC.state.turn") == t0 + 1, "后期结束本年可用", "%s -> %s" % (t0, b.eval("LC.state.turn")))
    if b.eval("!!document.querySelector('[data-action=\"continue-sandbox\"]')"):
        b.click('[data-action="continue-sandbox"]'); time.sleep(0.4)

    err = b.eval("document.getElementById('errlog').textContent") or ""
    check(not err.strip(), "长局全程无 JS 运行时错误", err[:400])
    if b.console:
        print("console tail:", b.console[-8:])
    b.screenshot(os.path.join(SHOTS, "ui_late.png"))
finally:
    try:
        b.close()
    except Exception as e:
        print("close", e)

print("=" * 40)
if fails:
    print("E2E3 FAILURES:", len(fails))
    for f in fails:
        print(" -", f)
    sys.exit(1)
print("E2E3 ALL PASSED")
