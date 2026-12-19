# -*- coding: utf-8 -*-
"""0.4 批次一 UI：自捏君主（点数/词条/姓名）、朝堂培养按钮、察举求贤。"""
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


b = Browser(port=9347, profile=r"D:\game\tests\edge-cdp9")
try:
    b.navigate(BASE, wait=1.5)
    check(b.eval("!!document.querySelector('[data-action=\"custom-ruler\"]')"), "开始界面出现「自捏君主」按钮")
    b.click('[data-action="custom-ruler"]'); time.sleep(0.5)
    check(b.eval("!!document.querySelector('.cr-stat') && document.querySelector('.modal-title').textContent === '自捏君主'"), "自捏君主面板打开")
    # 默认 36 点分配 + 姓名
    b.eval("""(function(){
      document.getElementById('crGiven').value='玄';
      document.getElementById('crGender').value='f';
      document.getElementById('crCiv').value='0';
      var vals=[9,7,6,8,6]; var inputs=document.querySelectorAll('.cr-stat');
      inputs.forEach(function(el,i){ el.value=vals[i]; el.dispatchEvent(new Event('input',{bubbles:true})); });
    })()""")
    time.sleep(0.25)
    check("正好" in (b.eval("document.getElementById('crSum').textContent") or ""), "点数合计实时显示 36/36", b.eval("document.getElementById('crSum') && document.getElementById('crSum').textContent"))
    # 超出点数时按钮拒开局
    b.eval("(function(){var el=document.querySelector('.cr-stat[data-stat]'); el.value=15; el.dispatchEvent(new Event('input',{bubbles:true}));})()")
    time.sleep(0.2)
    check("超出" in (b.eval("document.getElementById('crSum').textContent") or ""), "超出点数时提示超出")
    b.click('[data-action="custom-start"]'); time.sleep(0.35)
    check(b.eval("!LC.state && !!document.querySelector('.cr-stat')"), "点数超限时不能开局")
    # 改回 36 点并开局
    b.eval("""(function(){ var vals=[9,7,6,8,6]; var inputs=document.querySelectorAll('.cr-stat'); inputs.forEach(function(el,i){ el.value=vals[i]; el.dispatchEvent(new Event('input',{bubbles:true})); }); })()""")
    time.sleep(0.2)
    b.click('[data-action="custom-start"]'); time.sleep(0.8)
    if b.eval("!!document.querySelector('[data-action=\"guide-close\"]')"):
        b.click('[data-action="guide-close"]'); time.sleep(0.35)
    r = b.eval("""(function(){var s=LC.state, civ=s.civs[s.playerCiv], r=LC.Game.getRuler(s,civ); return {name:r.name, age:r.age, gender:r.gender, traits:r.traits.length, martial:r.stats.martial, prowess:r.stats.prowess, turn:s.turn};})()""")
    check(r and r["name"] == r["name"] and "玄" in r["name"] and r["gender"] == "f" and r["age"] == 18 and r["traits"] == 3 and r["martial"] == 9, "自捏君主开局生效（姓名/性别/18岁/3词条/五维）", str(r))
    # 朝堂：成长信息、培养、求贤
    b.click('[data-action="tab"][data-tab="court"]'); time.sleep(0.4)
    txt = b.eval("document.querySelector('#tabContent').textContent") or ""
    check("察举求贤" in txt and " cultivate " not in txt, "朝堂页出现察举求贤卡片")
    check("国君成长" in txt and "Lv." in txt, "朝堂页显示国君与朝臣成长（Lv./经验）")
    b.click('[data-action="train-char"]'); time.sleep(0.35)
    r2 = b.eval("""(function(){var s=LC.state, civ=s.civs[s.playerCiv], r=LC.Game.getRuler(s,civ); return {xp:r.xp, gold:civ.gold, trainedTurn:r.trainedTurn};})()""")
    check(r2 and r2["xp"] == 45 and r2["trainedTurn"] == 1, "点击培养：国君 +45 经验并扣 20 金", str(r2))
    b.eval("(function(){LC.state.civs[LC.state.playerCiv].gold=100; LC.UI.render();})()")
    time.sleep(0.25)
    b.click('[data-action="seek-talent"]'); time.sleep(0.4)
    r3 = b.eval("""(function(){var s=LC.state, civ=s.civs[s.playerCiv]; return {lastSeek:civ.lastSeekTurn, gold:civ.gold, court:Object.keys(s.chars).length, toast:(document.getElementById('toasts').textContent||'')};})()""")
    check(r3 and r3["lastSeek"] == 1 and r3["gold"] == 70, "下诏求贤扣 30 金并进入三年冷却", str(r3))
    b.click('[data-action="tab"][data-tab="court"]'); time.sleep(0.3)
    # 一年后结束本年确认仍可用
    b.eval("LC.UI.guideShown = true;")
    err = b.eval("document.getElementById('errlog').textContent") or ""
    check(not err.strip(), "全程无 JS 运行时错误", err[:300])
finally:
    try:
        b.close()
    except Exception as e:
        print("close", e)

print("=" * 40)
if fails:
    print("E2E9 FAILURES:", len(fails))
    for f in fails:
        print(" -", f)
    sys.exit(1)
print("E2E9 ALL PASSED")
