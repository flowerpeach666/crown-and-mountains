# -*- coding: utf-8 -*-
"""0.5.4 UI check: religion choice/favor and great-person ability."""
import sys, time, urllib.parse
sys.path.insert(0, 'tests')
from cdp import Browser

URL = 'file:///D:/game/' + urllib.parse.quote('王冠与山河.html')
fails = []
def check(cond, name):
    print(('PASS - ' if cond else 'FAIL - ') + name)
    if not cond: fails.append(name)
b = Browser(port=9399, profile=r'D:\game\tests\edge-great-054')
try:
    b.navigate(URL, wait=1.5)
    b.eval("(function(){var s=LC.Game.newGame('great-religion-ui'); LC.Game.beginGame(s,0); LC.state=s; LC.UI.afterNewGame(true); LC.UI.tab='focus'; LC.UI.render(); return true;})()")
    check('信仰与教派' in (b.eval("document.body.textContent") or '') and b.eval("!!document.querySelector('[data-action=\"choose-religion\"]')"), 'religion panel appears in focus tab')
    b.click('[data-action="choose-religion"][data-relig="scholars"]'); time.sleep(0.2)
    check(b.eval("LC.state.civs[LC.state.playerCiv].religion === 'scholars'"), 'religion choice button locks a religion')
    b.eval("LC.state.civs[LC.state.playerCiv].faith=100; LC.UI.render();")
    check(b.eval("!!document.querySelector('[data-action=\"buy-favor\"]')"), 'faith favor button appears after choosing a religion')
    b.click('[data-action="buy-favor"]'); time.sleep(0.2)
    check(b.eval("LC.state.civs[LC.state.playerCiv].favorUntil > LC.state.turn"), 'buy-favor uses faith and starts a timed favor')
    b.eval("""(function(){var s=LC.state,c=s.civs[s.playerCiv]; LC.Game.awardGreatPerson(s,c.id,'writer'); LC.UI.tab='court'; LC.UI.render(); return true;})()""")
    check('伟人' in (b.eval("document.body.textContent") or '') and b.eval("!!document.querySelector('[data-action=\"gp-ability\"]')"), 'great-person panel and ability button appear')
    c0 = b.eval("LC.state.civs[LC.state.playerCiv].culture")
    b.click('[data-action="gp-ability"]'); time.sleep(0.2)
    c1 = b.eval("LC.state.civs[LC.state.playerCiv].culture")
    check(c1 == c0 + 60, 'great-person active ability applies its culture effect')
    print('GREAT/RELIGION UI SUMMARY: %d failures' % len(fails))
finally:
    b.close()
sys.exit(1 if fails else 0)
