# -*- coding: utf-8 -*-
"""0.2 第三轮 & 单文件分发：国史页、亡国典礼、单文件 HTML 可直接开局。"""
import os
import sys
import time
import urllib.parse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cdp import Browser  # noqa: E402

BASE = "file:///D:/game/index.html"
fails = []


def check(cond, name, extra=""):
    if cond:
        print("PASS -", name)
    else:
        print("FAIL -", name, extra); fails.append(name)


b = Browser(port=9345, profile=r"D:\game\tests\edge-cdp7")
try:
    b.navigate(BASE + "?autostart=1&seed=alpha&civ=0", wait=1.6)
    check(b.eval("!document.querySelector('#tabs .tab') && document.querySelectorAll('#topbar [data-action=\"goto-tab\"]').length == 7 && !!document.querySelector('#topbar [data-action=\"pages-menu\"]')"), "抽屉无页签行；顶栏入口 + 更多菜单在位")
    b.click('[data-action="tab"][data-tab="annals"]'); time.sleep(0.35)
    txt = b.eval("document.querySelector('#tabContent').textContent") or ""
    check("国史" in txt and "历代国君" in txt and "亡国者列传" in txt, "国史页显示国史、历代国君与亡国者列传")
    check("史官私记" in txt, "国史页有当前国君史官评语")
    # 强制灭一国 → 国殇典礼
    info = b.eval("""(function(){
      var s=LC.state, G=LC.Game, civ=s.civs[s.playerCiv];
      var enemy=s.civs.filter(function(c){return c.alive && c.id!==civ.id;})[0];
      G._internal.destroyCiv(s, enemy, civ);
      LC.UI.render(); LC.UI.checkStates();
      return {name: enemy.name};
    })()""")
    time.sleep(0.4)
    check(b.eval("!!document.querySelector('.modal-title') && document.querySelector('.modal-title').textContent.indexOf('国殇') >= 0"), "灭国弹出「国殇」典礼", b.eval("document.querySelector('.modal-title') && document.querySelector('.modal-title').textContent"))
    check(b.eval("LC.state.epitaphs.length === 1"), "亡国者列传录入 1 条")
    b.click('[data-action="ceremony-close"]'); time.sleep(0.4)
    check(b.eval("document.getElementById('overlay').classList.contains('hidden') || !!document.querySelector('.modal.closable')"), "典礼关闭后回到游戏")
    while b.eval("!!document.querySelector('.modal')") and b.eval("!!document.querySelector('[data-action=\"continue-sandbox\"]')"):
        b.click('[data-action="continue-sandbox"]'); time.sleep(0.3)
    b.click('[data-action="tab"][data-tab="annals"]'); time.sleep(0.35)
    txt = b.eval("document.querySelector('#tabContent').textContent") or ""
    check(info["name"] in txt and "亡国者列传" in txt and ("国殇" in txt or "为" in txt), "国史页新增亡国者列传条目")
    # 君主驾崩 → 历代国君带史评
    b.eval("(function(){var s=LC.state, civ=s.civs[s.playerCiv], r=LC.Game.getRuler(s,civ); LC.Game._internal.removeChar(s, r, civ, []); LC.UI.render();})()")
    time.sleep(0.35)
    b.click('[data-action="tab"][data-tab="annals"]'); time.sleep(0.3)
    txt = b.eval("document.querySelector('#tabContent').textContent") or ""
    check("史官记" in txt, "历代国君显示史评")
    check(b.eval("LC.state.civs[LC.state.playerCiv].rulerHistory.length >= 2"), "君主驾崩后国史记录延续")

    # 单文件 HTML
    single = "file:///D:/game/" + urllib.parse.quote("王冠与山河.html") + "?autostart=1&seed=single&civ=0"
    b.navigate(single, wait=1.8)
    check(b.eval("!!LC.state && LC.state.turn === 1"), "单文件 HTML 可独立开局")
    check(b.eval("!document.querySelector('#tabs .tab') && document.querySelectorAll('#topbar [data-action=\"goto-tab\"]').length === 7 && !!document.querySelector('#sideHead')"), "单文件 HTML 含完整界面")
    check(b.eval("(function(){var ss=document.querySelectorAll('script[src]'); for(var i=0;i<ss.length;i++){ if(String(ss[i].src).indexOf('hm.baidu.com')<0) return false; } return !document.querySelector('link[rel=\"stylesheet\"]'); })()"), "单文件无任何外部 css/js 依赖（仅允许百度统计 hm.baidu.com 一条）")
    b.end_turn(0.05); time.sleep(1.0)
    guard = 0
    while guard < 6:
        guard += 1
        if b.eval("!!document.querySelector('.choice-btn')") and b.eval("!!document.querySelector('[data-action=\"event-choice\"]')"):
            b.click(".choice-btn", 0); time.sleep(0.6); continue
        if b.eval("!!document.querySelector('[data-action=\"event-continue\"]')"):
            b.click('[data-action="event-continue"]'); time.sleep(0.7); continue
        if b.eval("!!document.querySelector('[data-action=\"summary-continue\"]')"):
            b.click('[data-action="summary-continue"]'); time.sleep(0.6); continue
        if b.eval("!!document.querySelector('[data-action=\"ceremony-close\"]')"):
            b.click('[data-action="ceremony-close"]'); time.sleep(0.4); continue
        break
    check(b.eval("LC.state.turn") >= 2, "单文件 HTML 可正常结束本年")
    err = b.eval("document.getElementById('errlog').textContent") or ""
    check(not err.strip(), "单文件/国史流程无 JS 错误", err[:300])
finally:
    try:
        b.close()
    except Exception as e:
        print("close", e)

print("=" * 40)
if fails:
    print("E2E7 FAILURES:", len(fails))
    for f in fails:
        print(" -", f)
    sys.exit(1)
print("E2E7 ALL PASSED")
