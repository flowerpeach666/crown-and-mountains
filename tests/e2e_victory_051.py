# -*- coding: utf-8 -*-
"""0.5.1 scripted UI check: three victory popups and continue-sandbox."""
import os, sys, time, urllib.parse
sys.path.insert(0, 'tests')
from cdp import Browser

URL = 'file:///D:/game/' + urllib.parse.quote('王冠与山河.html')
fails = []
def check(cond, name):
    print(('PASS - ' if cond else 'FAIL - ') + name)
    if not cond: fails.append(name)

b = Browser(port=9396, profile=r'D:\game\tests\edge-victory-051')
try:
    b.navigate(URL, wait=1.5)
    def fresh():
        b.eval("(function(){var s=LC.Game.newGame('victory-ui-check'); LC.Game.beginGame(s,0); LC.state=s; LC.UI.afterNewGame(true); return true;})()")
    def modal_title():
        return b.eval("document.querySelector('.modal-title') ? document.querySelector('.modal-title').textContent : ''") or ''
    def has_continue():
        return b.eval("!!document.querySelector('[data-action=\"continue-sandbox\"]')")

    fresh()
    b.eval("(function(){var s=LC.state,c=s.civs[s.playerCiv]; s.originalCapitals.forEach(function(o){var x=LC.Game.getCity(s,o.cityId); if(x)x.owner=c.id;}); LC.Game.checkVictory(s,false); LC.UI.render(); LC.UI.checkStates(); return true;})()")
    check(modal_title() == '天下共主' and has_continue(), 'domination victory popup')
    b.click('[data-action="continue-sandbox"]'); time.sleep(0.25)
    check(b.eval("document.getElementById('overlay').classList.contains('hidden') && !LC.state.finished"), 'domination continue sandbox keeps playing')

    fresh()
    b.eval("(function(){var s=LC.state,c=s.civs[s.playerCiv]; s.civs.forEach(function(o){if(o.id!==c.id)o.alive=false;}); LC.Game.checkVictory(s,false); LC.UI.render(); LC.UI.checkStates(); return true;})()")
    check(modal_title() == '四海宾服' and has_continue(), 'unification victory popup')
    b.click('[data-action="continue-sandbox"]'); time.sleep(0.25)
    check(b.eval("document.getElementById('overlay').classList.contains('hidden') && !LC.state.finished"), 'unification continue sandbox keeps playing')

    fresh()
    b.eval("(function(){var s=LC.state,c=s.civs[s.playerCiv]; c.gold=1000000; s.turn=201; s.year=201; s.finished=true; LC.Game.checkVictory(s,true); LC.UI.render(); LC.UI.checkStates(); return true;})()")
    check(modal_title() == '盛世 · 列国第一' and has_continue(), 'high-score victory popup')
    b.click('[data-action="continue-sandbox"]'); time.sleep(0.25)
    check(b.eval("!LC.state.finished && LC.state.autoEndDone === true"), 'high-score continue sandbox marks end handled')
    print('VICTORY UI SUMMARY: %d failures' % len(fails))
finally:
    b.close()
sys.exit(1 if fails else 0)
