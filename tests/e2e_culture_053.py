# -*- coding: utf-8 -*-
"""0.5.3 UI check: culture panel, policy cards, focus rushing, culture victory."""
import sys, time, urllib.parse
sys.path.insert(0, 'tests')
from cdp import Browser

URL = 'file:///D:/game/' + urllib.parse.quote('王冠与山河.html')
fails = []
def check(cond, name):
    print(('PASS - ' if cond else 'FAIL - ') + name)
    if not cond: fails.append(name)
b = Browser(port=9398, profile=r'D:\game\tests\edge-culture-053')
try:
    b.navigate(URL, wait=1.5)
    b.eval("(function(){var s=LC.Game.newGame('culture-ui-check'); LC.Game.beginGame(s,0); LC.state=s; LC.UI.afterNewGame(true); LC.state.civs[LC.state.playerCiv].culture=500; LC.UI.tab='focus'; LC.UI.render(); return true;})()")
    txt = b.eval("document.body.textContent") or ''
    check('文化 · 影响力' in txt and '政策卡 · 文化立国' in txt, 'culture influence and policy card panels render')
    check('本局天命词条' in txt, 'opening trait roll is visible')
    b.click('[data-action="policy-buy"][data-card="light_tax"]'); time.sleep(0.2)
    check(b.eval("LC.state.civs[LC.state.playerCiv].policyOwned.indexOf('light_tax') >= 0"), 'policy-buy button purchases a card')
    b.eval("(function(){var s=LC.state,c=s.civs[s.playerCiv]; LC.Game.startFocus(s,c,'g1'); LC.UI.render(); return true;})()")
    c0 = b.eval("Math.round(LC.state.civs[LC.state.playerCiv].culture)")
    p0 = b.eval("LC.state.civs[LC.state.playerCiv].focusProgress.g1 || 0")
    b.click('[data-action="focus-rush"]'); time.sleep(0.2)
    c1 = b.eval("Math.round(LC.state.civs[LC.state.playerCiv].culture)")
    p1 = b.eval("LC.state.civs[LC.state.playerCiv].focusProgress.g1 || 0")
    check(c1 == c0 - 25 and p1 == p0 + 1, 'focus-rush spends 25 culture for +1 progress')
    b.eval("""(function(){var s=LC.Game.newGame('culture-victory-ui'); LC.Game.beginGame(s,0); LC.state=s; s.year=120; s.turn=120; LC.UI.afterNewGame(true); var p=s.civs[s.playerCiv]; p.culture=500; p.cultureEarned=500; p.prestige=200; s.civs.forEach(function(o){if(o.id!==p.id){o.culture=0;o.cultureEarned=0;o.prestige=0;}}); LC.Game.getCity(s,p.cities[0]).wonders=[LC.C.WONDERS[0].id,LC.C.WONDERS[1].id,LC.C.WONDERS[2].id]; for(var i=0;i<5;i++)LC.Game.updateCultureState(s); LC.Game.checkVictory(s,false); LC.UI.render(); LC.UI.checkStates(); return true;})()""")
    check(b.eval("document.querySelector('.modal-title') ? document.querySelector('.modal-title').textContent === '文明灯塔' : false") and b.eval("!!document.querySelector('[data-action=\"continue-sandbox\"]')"), 'culture victory popup appears')
    b.click('[data-action="continue-sandbox"]'); time.sleep(0.2)
    check(b.eval("document.getElementById('overlay').classList.contains('hidden') && !LC.state.finished"), 'culture victory can continue into sandbox')
    print('CULTURE UI SUMMARY: %d failures' % len(fails))
finally:
    b.close()
sys.exit(1 if fails else 0)
