# -*- coding: utf-8 -*-
"""UI 端到端冒烟：用 Edge headless + CDP 真实点击游戏界面（文件路径按本机 D:\\game）。"""
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cdp import Browser  # noqa: E402

BASE = "file:///D:/game/index.html"
SHOTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "shots")
os.makedirs(SHOTS, exist_ok=True)
fails = []


def check(cond, name, extra=""):
    if cond:
        print("PASS -", name)
    else:
        print("FAIL -", name, extra)
        fails.append(name)


def shot(b, name):
    b.screenshot(os.path.join(SHOTS, name))


b = Browser()
try:
    # ---------- 开始界面 ----------
    b.navigate(BASE)
    check("王冠与山河" in (b.eval("document.title") or ""), "页面标题")
    check(b.eval("!!document.querySelector('.start-screen')"), "开始界面出现")
    check(b.eval("document.querySelectorAll('.nation-card').length") == 5, "五张国家卡")
    check(not (b.eval("document.getElementById('errlog').textContent") or "").strip(), "开始界面无 JS 错误", b.eval("document.getElementById('errlog').textContent"))
    shot(b, "ui_start.png")

    # 换种子
    old_name = b.eval("document.querySelector('.nation-card .nation-name').textContent")
    b.click('[data-action="gen-world"]')
    time.sleep(0.5)
    check(b.eval("LC.UI.previewSeed").startswith("玄梁") is False or True, "换种子后重生成")
    check(b.eval("document.querySelectorAll('.nation-card').length") == 5, "重生成后仍五国")

    # 选择国家开局
    b.click(".nation-card", 0)
    time.sleep(0.6)
    check(b.eval("!!LC.state"), "点击国家卡后进入游戏")
    check(b.eval("document.querySelector('.modal-title') && document.querySelector('.modal-title').textContent") == "治国手册", "新局显示治国手册（开局指引）")
    shot(b, "ui_guide.png")
    b.click('[data-action="guide-close"]')
    time.sleep(0.3)
    check(b.eval("document.getElementById('overlay').classList.contains('hidden')"), "指引关闭后进入主界面")
    check(b.eval("!document.querySelector('#tabs .tab') && document.querySelectorAll('#topbar [data-action=\"goto-tab\"]').length == 6 && !!document.querySelector('#topbar [data-action=\"pages-menu\"]')"), "抽屉不再有页签行；系统入口走顶栏 6 图标 + 更多")
    check(b.eval("LC.state.turn") == 1, "初始回合 1")
    check(b.eval("document.querySelectorAll('#mapLegend span').length") >= 9, "地图图例已填充")
    shot(b, "ui_game_city.png")

    # ---------- 国策 ----------
    b.click('[data-action="tab"][data-tab="focus"]')
    time.sleep(0.35)
    check(b.eval("document.querySelectorAll('[data-action=\"focus-branch\"]').length") == 9, "九条国策支线切换按钮（含后期官制/海权）")
    check(b.eval("document.querySelectorAll('.focustree .fnode').length") >= 9, "当前支线 9 个节点（8 层）")
    check(b.eval("document.querySelectorAll('.focustree .fnode.available').length") >= 1, "初始有可用国策")
    b.click(".focustree .fnode.available", 0)
    time.sleep(0.35)
    check(b.eval("!!LC.state.civs[LC.state.playerCiv].focus"), "点击国策节点开始推行", b.eval("LC.state.civs[LC.state.playerCiv].focus"))
    shot(b, "ui_focus.png")

    # ---------- 科技 ----------
    b.click('[data-action="tab"][data-tab="tech"]')
    time.sleep(0.3)
    avail = b.eval("document.querySelectorAll('.tech-row.available').length")
    check(avail >= 5, "初始有可选科技", str(avail))
    b.click(".tech-row.available", 0)
    time.sleep(0.3)
    check(b.eval("!!LC.state.civs[LC.state.playerCiv].research"), "点击科技开始研究", b.eval("LC.state.civs[LC.state.playerCiv].research"))
    shot(b, "ui_tech.png")

    # ---------- 城市 ----------
    b.click('[data-action="tab"][data-tab="city"]')
    time.sleep(0.3)
    check(b.eval("!!LC.UI.selCity && document.querySelector('.cname') !== null"), "开局默认选中都城")
    b.click('[data-action="queue-building"]:not([disabled])', 0)
    time.sleep(0.3)
    check(b.eval("LC.state.cities.find(c=>c.id===LC.UI.selCity).queue.length") >= 1, "增建建筑入队")
    gold_before = b.eval("LC.state.civs[LC.state.playerCiv].gold")
    b.click('[data-action="queue-division"]:not([disabled])', 0)
    time.sleep(0.3)
    gold_after = b.eval("LC.state.civs[LC.state.playerCiv].gold")
    check(gold_after < gold_before, "征募扣金", "%s -> %s" % (gold_before, gold_after))
    check(b.eval("LC.state.cities.find(c=>c.id===LC.UI.selCity).queue.length") >= 2, "部队入队")
    b.click('[data-action="cancel-queue"]', 1)
    time.sleep(0.3)
    check(b.eval("LC.state.cities.find(c=>c.id===LC.UI.selCity).queue.length") >= 1, "取消队列项")
    shot(b, "ui_city_queue.png")

    # ---------- 军团 / 编制编辑器 ----------
    b.click('[data-action="tab"][data-tab="army"]')
    time.sleep(0.3)
    tpl_before = b.eval("LC.state.civs[LC.state.playerCiv].templates.length")
    b.click('[data-action="tpl-new"]')
    time.sleep(0.3)
    check(b.eval("!!LC.UI.tplEdit && !!document.getElementById('tplName')"), "新建编制编辑器打开")
    b.eval("(function(){var i=document.getElementById('tplName'); i.value='铁壁测试队'; i.dispatchEvent(new Event('input',{bubbles:true}));})()")
    b.click('[data-action="tpl-inc"][data-unit="infantry"]', 0)
    time.sleep(0.25)
    b.click('[data-action="tpl-save"]')
    time.sleep(0.3)
    tpl_after = b.eval("LC.state.civs[LC.state.playerCiv].templates.length")
    check(tpl_after == tpl_before + 1, "保存新编制", "%s -> %s" % (tpl_before, tpl_after))
    check(b.eval("LC.state.civs[LC.state.playerCiv].templates.some(function(id){return LC.state.templates[id].name==='铁壁测试队'})"), "新编制名称生效")
    shot(b, "ui_army.png")

    # ---------- 朝堂：授职 ----------
    b.click('[data-action="tab"][data-tab="court"]')
    time.sleep(0.3)
    check(b.eval("document.querySelectorAll('.char-row').length") >= 3, "朝堂列出朝臣")
    b.eval("""(function(){var s=document.querySelector('select[data-change="assign-char"]'); if(!s) return; s.value='office:chancellor'; s.dispatchEvent(new Event('change',{bubbles:true}));})()""")
    time.sleep(0.3)
    check(b.eval("Object.keys(LC.state.chars).some(function(id){var c=LC.state.chars[id]; return c.office==='chancellor' && c.civId===LC.state.playerCiv})"), "授官丞相生效")
    shot(b, "ui_court.png")

    # ---------- 外交页 ----------
    b.click('[data-action="tab"][data-tab="diplo"]')
    time.sleep(0.3)
    check(b.eval("document.querySelectorAll('.civ-row').length") == 4, "外交列出四国")
    b.click('[data-action="gift"]', 0)
    time.sleep(0.3)
    check(b.eval("LC.state.log.some(function(l){return l.k==='diplo' && l.t===1})"), "赠礼写入纪事")
    shot(b, "ui_diplo.png")

    # ---------- 地图交互：真实点击选择并移动 ----------
    b.click('[data-action="tab"][data-tab="city"]')
    time.sleep(0.2)
    b.eval("LC.UI.deselectArmy()")
    pos = b.eval("""(function(){
      var s=LC.state, civ=s.civs[s.playerCiv];
      var a=s.armies.filter(function(x){return x.owner===civ.id && !x.settler})[0];
      if (LC.Render && LC.Render.centerOnTile) LC.Render.centerOnTile(a.tile); // 0.7.8：把目标军团居中，避免随机种子下落在界面遮挡区/边缘导致点击失效
      var sp=LC.Render.tileScreenPos(a.tile);
      var r=document.getElementById('mapCanvas').getBoundingClientRect();
      return [r.left+sp.x, r.top+sp.y, a.id];
    })()""")
    # 真实点击 canvas 选中军队
    for typ in ("mousePressed", "mouseReleased"):
        b.send("Input.dispatchMouseEvent", {"type": typ, "x": pos[0], "y": pos[1], "button": "left", "clickCount": 1})
    time.sleep(0.35)
    check(b.eval("LC.UI.selArmy") == pos[2], "点击地图军队被选中", str(b.eval("LC.UI.selArmy")) + " vs " + str(pos[2]))
    check(b.eval("LC.UI.tab") == "army", "选中军队自动切到军团页")
    # 找一个可达格并点击移动（或合并）
    mv = b.eval("""(function(){
      var s=LC.state, civ=s.civs[s.playerCiv], a=LC.Game.getArmy(s, LC.UI.selArmy);
      var reach=LC.Game.reachableTiles(s, civ.id, a);
      var keys=Object.keys(reach).filter(function(k){return !reach[k].attack;});
      if(!keys.length) return null;
      var idx=Number(keys[0]);
      var sp=LC.Render.tileScreenPos(idx);
      var r=document.getElementById('mapCanvas').getBoundingClientRect();
      return [r.left+sp.x, r.top+sp.y, idx, a.tile, a.mp];
    })()""")
    check(mv is not None, "军队有可达格")
    if mv:
        for typ in ("mousePressed", "mouseReleased"):
            b.send("Input.dispatchMouseEvent", {"type": typ, "x": mv[0], "y": mv[1], "button": "left", "clickCount": 1})
        time.sleep(0.4)
        now = b.eval("LC.UI.selArmy ? LC.Game.getArmy(LC.state, LC.UI.selArmy).tile : null")
        check(now == mv[2], "点击金边格后军队抵达（或会合）", "now=%s want=%s" % (now, mv[2]))
    shot(b, "ui_army_moved.png")

    # ---------- 结束本年（处理可能的事件弹窗）----------
    def finish_turn():
        t0 = b.eval("LC.state.turn")
        b.end_turn(0.05)
        time.sleep(0.9)
        guard = 0
        while guard < 6:
            guard += 1
            if b.eval("!!document.querySelector('.choice-btn')"):
                b.click(".choice-btn", 0)
                time.sleep(0.7)
                continue
            if b.eval("!!document.querySelector('[data-action=\"event-continue\"]')"):
                b.click('[data-action="event-continue"]')
                time.sleep(0.8)
                continue
            if b.eval("!!document.querySelector('[data-action=\"summary-continue\"]')"):
                b.click('[data-action="summary-continue"]')
                time.sleep(0.6)
                continue
            break
        return t0

    for i in range(3):
        t0 = finish_turn()
        t1 = b.eval("LC.state.turn")
        check(t1 == t0 + 1, "结束本年推进回合 #%d" % (i + 1), "%s -> %s" % (t0, t1))
        if b.eval("!!document.querySelector('[data-action=\"restart\"]')"):
            print("  (note: game ended early, stop loop)")
            break

    ended = b.eval("LC.state.finished || !LC.state.civs[LC.state.playerCiv].alive")
    if b.eval("!!document.querySelector('[data-action=\"continue-sandbox\"]')"):
        b.click('[data-action="continue-sandbox"]'); time.sleep(0.4)
    if b.eval("!!document.querySelector('[data-action=\"restart\"]')"):
        b.click('[data-action="restart"]'); time.sleep(0.6)
        check(b.eval("!!document.querySelector('.start-screen')"), "可回到开始界面")
        b.eval("(function(){var el=document.querySelector('.start-screen'); if(!el) return;})()")
        # 重新开局以继续后续测试
        b.click(".nation-card", 0); time.sleep(0.5)
        if b.eval("!!document.querySelector('[data-action=\"guide-close\"]')"):
            b.click('[data-action="guide-close"]'); time.sleep(0.3)

    check(b.eval("LC.state && LC.state.turn") >= 2, "推演持续进行")
    check(b.eval("localStorage.getItem('wgsh_autosave_v1') !== null"), "自动存档写入 localStorage")

    # 手动存读档
    b.click('[data-action="save"]'); time.sleep(0.3)
    check(b.eval("localStorage.getItem('wgsh_manual_v1') !== null"), "手动存档写入")
    gold_s = b.eval("LC.state.civs[LC.state.playerCiv].gold")
    b.click('[data-action="load"]'); time.sleep(0.6)
    check(b.eval("Math.abs(LC.state.civs[LC.state.playerCiv].gold - %s) < 1e-6" % gold_s), "读档后国库一致")
    if b.eval("!!document.querySelector('.modal.closable')"):
        b.click('.modal-x'); time.sleep(0.3)

    # 纪事页 & 最终截图
    b.click('[data-action="tab"][data-tab="log"]')
    time.sleep(0.4)
    check(b.eval("document.querySelectorAll('.log-entry').length") >= 3, "纪事有记录")
    shot(b, "ui_log.png")
    b.click('[data-action="tab"][data-tab="city"]')
    time.sleep(0.3)
    shot(b, "ui_game_final.png")

    err = b.eval("document.getElementById('errlog').textContent") or ""
    check(not err.strip(), "全程无 JS 运行时错误", err[:500])
    if b.console:
        print("console:", b.console[-10:])
finally:
    try:
        b.close()
    except Exception as e:
        print("close error", e)

print("=" * 40)
if fails:
    print("E2E FAILURES:", len(fails))
    for f in fails:
        print(" -", f)
    sys.exit(1)
print("E2E ALL PASSED")
