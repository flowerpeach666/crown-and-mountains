# -*- coding: utf-8 -*-
"""0.5.5 UI check: opening guide, topbar collapse, updated help."""
import sys, time, urllib.parse
sys.path.insert(0, 'tests')
from cdp import Browser

URL = 'file:///D:/game/' + urllib.parse.quote('王冠与山河.html')
fails = []
def check(cond, name):
    print(('PASS - ' if cond else 'FAIL - ') + name)
    if not cond: fails.append(name)
b = Browser(port=9400, profile=r'D:\game\tests\edge-ux-055')
try:
    b.navigate(URL, wait=1.5)
    b.eval("(function(){var s=LC.Game.newGame('ux-ui-check'); LC.Game.beginGame(s,0); LC.state=s; LC.UI.afterNewGame(true); LC.UI.tab='city'; LC.UI.render(); return true;})()")
    txt = b.eval("document.body.textContent") or ''
    check('开局引导 · 前 15 年' in txt and '0/5' in txt, 'opening 15-year guide appears')
    check(b.eval("!!document.querySelector('[data-action=\"top-more\"]')"), 'topbar has a more/less collapse button')
    vis0 = b.eval("document.querySelector('.tb-more') ? getComputedStyle(document.querySelector('.tb-more')).display : ''")
    b.click('[data-action="top-more"]'); time.sleep(0.2)
    vis1 = b.eval("document.querySelector('.tb-more') ? getComputedStyle(document.querySelector('.tb-more')).display : ''")
    check(vis0 == 'none' and vis1 != 'none', 'topbar secondary chips open and close')
    b.click('[data-action="top-more"]'); time.sleep(0.15)
    b.click('#topbar [data-action="help"]'); time.sleep(0.3)
    help = b.eval("document.querySelector('.modal-body') ? document.querySelector('.modal-body').textContent : ''") or ''
    check('商贸与商战' in help and '文化、政策卡与国策' in help and '伟人与宗教' in help and '开局引导' in help, 'help text covers the new systems')
    b.click('[data-action="help-close"]'); time.sleep(0.2)
    b.eval("""(function(){var s=LC.state,c=s.civs[s.playerCiv]; var tech=LC.C.TECHS.find(function(t){return (!t.req||!t.req.length)&&LC.Game.techAvailable(c,t);}); LC.Game.startFocus(s,c,'g1'); if(tech)LC.Game.startResearch(s,c,tech.id); var court=LC.Game.getCourtiers(s,c).find(function(x){return x.age>=16;}); if(court)LC.Game.assignChar(s,c,court.id,{type:'office',id:'chancellor'}); LC.Game.chooseReligion(s,c.id,'heaven'); c.tradeAgreements[1]=true; LC.Game.checkTutorial(s); LC.UI.render(); return true;})()""")
    check(b.eval("LC.state.tutorialReward === true"), 'five task completion marks the guide as rewarded')
    check(b.eval("document.getElementById('tabContent').textContent.indexOf('开局引导 · 前 15 年') < 0"), 'guide card disappears after reward')
    print('UX UI SUMMARY: %d failures' % len(fails))
finally:
    b.close()
sys.exit(1 if fails else 0)
