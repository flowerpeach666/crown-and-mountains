# -*- coding: utf-8 -*-
"""回归测试：结算一局 → 重开新局 → 选国家必须能直接继续；继续自动存档后遮罩应关闭。"""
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


b = Browser(port=9344, profile=r"D:\game\tests\edge-cdp6")
try:
    b.navigate(BASE, wait=1.4)
    b.click(".nation-card", 0); time.sleep(0.6)
    if b.eval("!!document.querySelector('[data-action=\"guide-close\"]')"):
        b.click('[data-action="guide-close"]'); time.sleep(0.3)
    check(b.eval("!!LC.state && LC.state.turn === 1"), "首局从开始界面进入")
    check(b.eval("document.getElementById('overlay').classList.contains('hidden')"), "首局指引关闭后遮罩隐藏")

    # 模拟功业评定 → 重开新局 → 选择国家
    b.eval("(function(){ LC.Game.finishNow(LC.state); LC.UI.showFinal('功业评定'); })()"); time.sleep(0.3)
    check(b.eval("document.querySelector('.modal-title').textContent === '功业评定'"), "弹出功业评定")
    b.click('[data-action="restart"]'); time.sleep(0.8)
    check(b.eval("!!document.querySelector('.start-screen') && !LC.state"), "重开新局回到开始界面")
    b.click(".nation-card", 0); time.sleep(0.7)
    check(b.eval("!!LC.state && LC.state.turn === 1"), "第二局点击国家后进入新局")
    if b.eval("!!document.querySelector('[data-action=\"guide-close\"]')"):
        b.click('[data-action="guide-close"]'); time.sleep(0.3)
    check(b.eval("document.getElementById('overlay').classList.contains('hidden')"), "第二局开局后遮罩隐藏、可直接操作",
          b.eval("document.querySelector('#overlay .modal-title') ? document.querySelector('#overlay .modal-title').textContent : 'start-screen still visible?'"))
    check(b.eval("!document.querySelector('#tabs .tab') && document.querySelectorAll('#topbar [data-action=\"goto-tab\"]').length === 7 && document.querySelectorAll('.nation-card').length === 0"), "第二局主界面可用")

    # 再循环一次：无指引情况下重开
    b.eval("(function(){ LC.Game.finishNow(LC.state); LC.UI.showFinal('功业评定'); })()"); time.sleep(0.25)
    b.click('[data-action="restart"]'); time.sleep(0.7)
    b.click(".nation-card", 0); time.sleep(0.7)
    check(b.eval("!!LC.state && LC.state.turn === 1"), "第三局点击国家后进入新局")
    check(b.eval("document.getElementById('overlay').classList.contains('hidden') || !!document.querySelector('[data-action=\"guide-close\"]')"), "第三局无卡死遮罩")

    # 自动存档 → 新页面 loadauto 应直接进入游戏
    if b.eval("!!document.querySelector('[data-action=\"guide-close\"]')"):
        b.click('[data-action="guide-close"]'); time.sleep(0.3)
    b.eval("LC.Main.saveNow()"); time.sleep(0.2)
    b.navigate(BASE + "?loadauto=1&seed=x", wait=1.2)
    check(b.eval("!!LC.state"), "loadauto 读档成功")
    check(b.eval("document.getElementById('overlay').classList.contains('hidden') || !!document.querySelector('.modal-title')"), "读档后不残留开局遮罩", b.eval("document.querySelector('#overlay .modal-title') ? 'modal:' + document.querySelector('#overlay .modal-title').textContent : ''"))

    err = b.eval("document.getElementById('errlog').textContent") or ""
    check(not err.strip(), "全程无 JS 运行时错误", err[:300])
finally:
    try:
        b.close()
    except Exception as e:
        print("close", e)

print("=" * 40)
if fails:
    print("E2E6 FAILURES:", len(fails))
    for f in fails:
        print(" -", f)
    sys.exit(1)
print("E2E6 ALL PASSED")
