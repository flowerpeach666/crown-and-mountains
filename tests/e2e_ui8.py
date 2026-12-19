# -*- coding: utf-8 -*-
"""0.3 批次一：回合结束确认弹窗、返回未完成项、研究即时完成提示、朝臣属性不截断。"""
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cdp import Browser  # noqa: E402

BASE = "file:///D:/game/index.html"
fails = []


def check(cond, name, extra=""):
    if cond:
        print("PASS -", name)
    else:
        print("FAIL -", name, extra); fails.append(name)


b = Browser(port=9346, profile=r"D:\game\tests\edge-cdp8")
try:
    b.navigate(BASE + "?autostart=1&seed=alpha&civ=0", wait=1.8)
    b.eval("(function(){ LC.UI.guideShown = true; LC.UI.render(); })()")
    # 结束本年 → 应有未完成提醒
    b.click("#endTurn"); time.sleep(0.45)
    check(b.eval("!!document.querySelector('.modal-title')") and "还没行动完" in (b.eval("document.querySelector('.modal-title').textContent") or ""), "未完成时点结束本年会弹确认框")
    txt = b.eval("document.querySelector('#overlay').textContent") or ""
    check("尚未选定国策" in txt and "尚未选定科研课题" in txt and "尚有余行动力" in txt, "确认框列出未选国策、未选科研、未用行军力", txt[:200])
    check("本回合还没行动完" in txt and "确定进入下一年" in txt and "回去处理" in txt, "确认框文案与两个按钮齐全")
    # 点「回去处理」→ 跳到第一个未完成项（国策页）
    b.click('[data-action="end-turn-fix"]'); time.sleep(0.4)
    check(b.eval("LC.UI.tab === 'focus'"), "选「回去处理」跳到国策页", str(b.eval("LC.UI.tab")))
    check(b.eval("document.getElementById('overlay').classList.contains('hidden')"), "返回后关闭确认框")
    # 再点结束本年 → 直接确认进入下一年
    b.click("#endTurn"); time.sleep(0.4)
    if b.eval("!!document.querySelector('[data-action=\"end-turn-confirm\"]')"):
        b.click('[data-action="end-turn-confirm"]'); time.sleep(0.5)
    guard = 0
    while guard < 8:
        guard += 1
        if b.eval("!!document.querySelector('.choice-btn')"):
            b.click(".choice-btn", 0); time.sleep(0.45); continue
        if b.eval("!!document.querySelector('[data-action=\"event-continue\"]')"):
            b.click('[data-action="event-continue"]'); time.sleep(0.5); continue
        if b.eval("!!document.querySelector('[data-action=\"summary-continue\"]')"):
            b.click('[data-action="summary-continue"]'); time.sleep(0.5); continue
        if b.eval("!!document.querySelector('[data-action=\"ceremony-close\"]')"):
            b.click('[data-action="ceremony-close"]'); time.sleep(0.3); continue
        break
    check(b.eval("LC.state.turn") >= 2, "确认后正常进入下一年", str(b.eval("LC.state.turn")))
    # 朝臣属性显示完整（不截断/不换行省略）
    b.click('[data-action="tab"][data-tab="court"]'); time.sleep(0.35)
    res = b.eval("""(function(){
      var el=document.querySelector('.char-row .cstats'); if(!el) return null;
      var cs=getComputedStyle(el);
      return {ellipsis: cs.textOverflow, whiteSpace: cs.whiteSpace, clip: el.scrollWidth > el.clientWidth + 1, text: el.textContent};
    })()""")
    check(res is not None and res["ellipsis"] != "ellipsis" and res["whiteSpace"] == "normal", "朝臣属性允许换行、不再省略号截断", str(res))
    check(res is not None and res["clip"] is False, "朝臣属性内容完整可见", str(res))
    # 研究即时完成 toast：给足科研点后点击一个可研究科技（若进度池足够会立即完成）
    b.click('[data-action="tab"][data-tab="tech"]'); time.sleep(0.35)
    tid = b.eval("""(function(){var s=LC.state, civ=s.civs[s.playerCiv]; var t=LC.C.TECHS.filter(function(x){return LC.Game.techAvailable(civ,x);})[0]; if(!t) return null; civ.sciPool=9999; LC.UI.render(); return t.id;})()""")
    if tid:
        b.eval("(function(){var s=LC.state, civ=s.civs[s.playerCiv]; var btn=document.querySelector('[data-action=\"research\"][data-id=\"%s\"]'); if(btn) btn.click(); })()" % tid)
        time.sleep(0.4)
        toasts = b.eval("document.getElementById('toasts').textContent") or ""
        check("科研完成" in toasts, "点击研究并立即完成时提示「科研完成」", toasts[:120])
    err = b.eval("document.getElementById('errlog').textContent") or ""
    check(not err.strip(), "全程无 JS 运行时错误", err[:300])
finally:
    try:
        b.close()
    except Exception as e:
        print("close", e)

print("=" * 40)
if fails:
    print("E2E8 FAILURES:", len(fails))
    for f in fails:
        print(" -", f)
    sys.exit(1)
print("E2E8 ALL PASSED")
