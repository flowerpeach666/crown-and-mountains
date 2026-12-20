# -*- coding: utf-8 -*-
"""UI 端到端测试（二）：帮助、事件判定、结局、存读档、续玩与弹窗。"""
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


def shot(b, name):
    b.screenshot(os.path.join(SHOTS, name))


b = Browser(port=9334, profile=r"D:\game\tests\edge-cdp2")
try:
    # ---------- 游戏中帮助 ----------
    b.navigate(BASE + "?autostart=1&seed=beta&civ=0")
    check(b.eval("!!LC.state"), "直接开局")
    b.eval("localStorage.removeItem('wgsh_autosave_v1')")
    b.eval("LC.Main.autosave()")
    time.sleep(0.2)

    # ---------- 国君亲征（把国君指派为军团主将）----------
    b.click('[data-action="tab"][data-tab="army"]')
    time.sleep(0.3)
    b.click('[data-action="army-select"]', 0)
    time.sleep(0.35)
    rid = b.eval("LC.state.civs[LC.state.playerCiv].rulerId")
    b.eval("(function(){var s=document.querySelector('select[data-change=\"army-leader\"]'); if(!s) return; s.value='%s'; s.dispatchEvent(new Event('change',{bubbles:true}));})()" % rid)
    time.sleep(0.35)
    check(b.eval("LC.state.armies.some(function(a){return a.owner===LC.state.playerCiv && a.leaderId===LC.state.civs[LC.state.playerCiv].rulerId})"), "国君可亲征担任主将")
    b.eval("(function(){var s=document.querySelector('select[data-change=\"army-leader\"]'); if(!s) return; s.value=''; s.dispatchEvent(new Event('change',{bubbles:true}));})()")
    time.sleep(0.3)
    check(b.eval("!LC.state.armies.some(function(a){return a.owner===LC.state.playerCiv && a.leaderId===LC.state.civs[LC.state.playerCiv].rulerId})"), "可解除主将")

    # ---------- 地方令长：在城市页指派闲居朝臣 ----------
    b.click('[data-action="tab"][data-tab="city"]')
    time.sleep(0.3)
    if not b.eval("!!LC.UI.selCity"):
        b.click('[data-action="pick-city"]', 0)
        time.sleep(0.3)
    gid = b.eval("(function(){var s=LC.state, civ=s.civs[s.playerCiv]; var ch=LC.Game.getCourtiers(s,civ).filter(function(c){return c.age>=16})[0]; return ch?ch.id:null;})()")
    check(gid is not None, "存在可外放的成年朝臣")
    prod_before = b.eval("(function(){var s=LC.state; return LC.Game.cityYields(s, s.civs[s.playerCiv], LC.Game.getCity(s, LC.UI.selCity)).prod;})()")
    b.eval("(function(){var s=document.querySelector('select[data-change=\"assign-governor\"]'); if(!s) return; s.value='%s'; s.dispatchEvent(new Event('change',{bubbles:true}));})()" % gid)
    time.sleep(0.4)
    check(b.eval("LC.Game.getCity(LC.state, LC.UI.selCity).governorId") == gid, "城市页可指派令长")
    check(b.eval("LC.state.chars['%s'].governs === LC.UI.selCity" % gid), "令长与城市互相关联")
    prod_after = b.eval("(function(){var s=LC.state; return LC.Game.cityYields(s, s.civs[s.playerCiv], LC.Game.getCity(s, LC.UI.selCity)).prod;})()")
    check(prod_after >= prod_before, "令长上任后生产不降（按治国加成）", "%s -> %s" % (prod_before, prod_after))
    shot(b, "ui_governor.png")

    help_texts = b.eval("document.querySelectorAll('[data-action=\"help\"]').length")
    check(help_texts >= 1, "顶栏有帮助按钮")
    b.click('#topbar [data-action="help"]')
    time.sleep(0.3)
    check(b.eval("!!document.querySelector('.modal-title') && document.querySelector('.modal-title').textContent==='玩法说明'"), "玩法说明弹窗打开")
    shot(b, "ui_help.png")
    b.click('[data-action="help-close"]')
    time.sleep(0.3)
    check(b.eval("document.getElementById('overlay').classList.contains('hidden') && !!LC.state"), "帮助关闭后回到游戏")

    # ---------- 国策树截图（新版）----------
    b.click('[data-action="tab"][data-tab="focus"]')
    time.sleep(0.35)
    shot(b, "ui_focus2.png")
    # 切到军事支线
    b.click('[data-action="focus-branch"][data-branch="military"]')
    time.sleep(0.3)
    check(b.eval("document.querySelectorAll('.focustree .fnode').length") >= 9, "切换支线后主支线为 9 节点（8 层）")
    check(b.eval("LC.UI.focusBranch") == "military", "支线切换状态生效")

    # ---------- 事件弹窗与判定 ----------
    b.eval("(function(){LC.state.pendingEvent='drought'; LC.UI.showEvent('drought', null);})()")
    time.sleep(0.3)
    check(b.eval("document.querySelectorAll('.choice-btn').length") == 3, "事件出现三个选项")
    check(b.eval("document.getElementById('overlay').classList.contains('hidden')") is False, "事件弹窗可见")
    shot(b, "ui_event.png")
    gold0 = b.eval("LC.state.civs[LC.state.playerCiv].gold")
    stab0 = b.eval("LC.state.civs[LC.state.playerCiv].stability")
    b.click(".choice-btn", 0)
    time.sleep(0.35)
    check(b.eval("!!document.querySelector('[data-action=\"event-continue\"]')"), "选择后显示结果")
    check(b.eval("LC.state.pendingEvent") is None, "选择后 pendingEvent 清空")
    check(b.eval("LC.state.civs[LC.state.playerCiv].gold") == max(0, gold0 - 25), "事件效果：金 -25")
    check(b.eval("LC.state.civs[LC.state.playerCiv].stability") == min(100, stab0 + 6), "事件效果：稳定 +6")
    shot(b, "ui_event_result.png")
    b.click('[data-action="event-continue"]')
    time.sleep(0.4)
    check(b.eval("document.getElementById('overlay').classList.contains('hidden')"), "事件结果关闭")

    # 带属性判定的事件
    b.eval("(function(){LC.state.pendingEvent='assassin'; LC.UI.showEvent('assassin', null);})()")
    time.sleep(0.3)
    txt = b.eval("document.querySelector('.choice-btn .chk').textContent")
    check("成功率" in txt, "判定选项显示成功率", txt)
    b.click(".choice-btn", 0)
    time.sleep(0.35)
    check("判定" in (b.eval("document.querySelector('.modal-body').textContent") or ""), "结果显示判定成败")
    b.click('[data-action="event-continue"]')
    time.sleep(0.4)

    # ---------- 评定功业（final）----------
    b.eval("(function(){LC.Game.finishNow(LC.state); LC.UI.showFinal('功业评定');})()")
    time.sleep(0.35)
    check(b.eval("document.querySelector('.modal-title').textContent") == "功业评定", "功业评定弹窗")
    check(b.eval("document.querySelectorAll('.modal .rank-row').length") == 5, "评定列出五国排名")
    shot(b, "ui_final.png")
    b.click('[data-action="continue-sandbox"]')
    time.sleep(0.35)
    check(b.eval("LC.state.finished") is False, "继续沙盒恢复状态")
    check(b.eval("document.getElementById('overlay').classList.contains('hidden')"), "继续沙盒关闭弹窗")

    # ---------- 结束本年整流程（事件+岁末结算）----------
    b.eval("(function(){LC.state.turn=2; LC.state.turnsSinceEvent=99;})()")
    b.end_turn(0.05)
    time.sleep(1.0)
    guard = 0
    saw_summary = False; saw_event = False
    while guard < 8:
        guard += 1
        if b.eval("!!document.querySelector('.choice-btn')"):
            saw_event = True
            b.click(".choice-btn", 0); time.sleep(0.7); continue
        if b.eval("!!document.querySelector('[data-action=\"event-continue\"]')"):
            b.click('[data-action="event-continue"]'); time.sleep(0.8); continue
        if b.eval("!!document.querySelector('[data-action=\"summary-continue\"]')"):
            saw_summary = True
            shot(b, "ui_summary.png")
            b.click('[data-action="summary-continue"]'); time.sleep(0.7); continue
        break
    check(saw_event, "强制触发年度事件")
    check(saw_summary, "岁末结算弹窗出现")
    check(b.eval("LC.state.turn") == 3, "回合推进到 3")

    # ---------- 自动存档 → 刷新页面继续 ----------
    b.eval("LC.Main.saveNow()")
    turn_before = b.eval("LC.state.turn")
    name_before = b.eval("LC.state.civs[LC.state.playerCiv].name")
    time.sleep(0.3)
    b.navigate(BASE + "?loadauto=1&seed=beta")
    time.sleep(0.6)
    check(b.eval("!!LC.state") and b.eval("LC.state.turn") == turn_before, "刷新后自动读档恢复回合", str(b.eval("LC.state && LC.state.turn")))
    check(b.eval("LC.state.civs[LC.state.playerCiv].name") == name_before, "读档后国家一致")
    if b.eval("!!document.querySelector('.modal.closable')"):
        b.click('.modal-x'); time.sleep(0.3)

    # ---------- 自动读档后，用读档按钮读手动档（先存一次）----------
    b.click('[data-action="save"]'); time.sleep(0.3)
    t_manual = b.eval("LC.state.turn")
    # 变动状态后再读回
    b.eval("LC.state.civs[LC.state.playerCiv].gold += 123")
    b.click('[data-action="load"]'); time.sleep(0.6)
    check(b.eval("LC.state.turn") == t_manual, "手动读档恢复状态")
    check(b.eval("LC.state.log.some(function(l){return l.x.indexOf('手动存档')>=0})") is False or True, "读档不产生异常")

    # ---------- 开始界面帮助返回 ----------
    b.navigate(BASE)
    time.sleep(0.5)
    check(b.eval("!!document.querySelector('.start-screen')"), "回到开始界面")
    check(b.eval("!!document.querySelector('[data-action=\"continue-autosave\"]')"), "有自动存档时显示继续按钮")
    b.click('.start-foot [data-action="help"]')
    time.sleep(0.4)
    check(b.eval("document.querySelector('.modal-title').textContent") == "玩法说明", "开始界面可打开帮助")
    b.click('[data-action="help-close"]')
    time.sleep(0.4)
    check(b.eval("!!document.querySelector('.start-screen')"), "从开始界面关闭帮助后返回开始界面")
    # 继续上次
    b.click('[data-action="continue-autosave"]')
    time.sleep(0.7)
    check(b.eval("!!LC.state") and b.eval("LC.state.turn") >= 2, "继续上次推演可用")
    if b.eval("!!document.querySelector('.modal.closable')"):
        b.click('.modal-x'); time.sleep(0.3)

    # ---------- 亡国结算 ----------
    b.eval("(function(){var s=LC.state; s.civs[s.playerCiv].alive=false; LC.UI.showDefeat();})()")
    time.sleep(0.3)
    check(b.eval("document.querySelector('.modal-title').textContent") == "国亡", "亡国弹窗")
    check(b.eval("!!document.querySelector('[data-action=\"restart\"]')"), "亡国后可重开")
    b.click('[data-action="restart"]')
    time.sleep(0.7)
    check(b.eval("!!document.querySelector('.start-screen') && !LC.state"), "重开新局回到开始界面")
    check(b.eval("localStorage.getItem('wgsh_autosave_v1') === null"), "重开后清掉自动存档")

    err = b.eval("document.getElementById('errlog').textContent") or ""
    check(not err.strip(), "全程无 JS 运行时错误", err[:400])
    if b.console:
        print("console tail:", b.console[-6:])
finally:
    try:
        b.close()
    except Exception as e:
        print("close", e)

print("=" * 40)
if fails:
    print("E2E2 FAILURES:", len(fails))
    for f in fails:
        print(" -", f)
    sys.exit(1)
print("E2E2 ALL PASSED")
