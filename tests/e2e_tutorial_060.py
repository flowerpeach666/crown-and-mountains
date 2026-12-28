# -*- coding: utf-8 -*-
"""0.6 tutorial UI check: main menu entry, in-game tutorial modal with chapters and prev/next."""
import sys, time, urllib.parse
sys.path.insert(0, 'tests')
from cdp import Browser

URL = 'file:///D:/game/' + urllib.parse.quote('王冠与山河.html')
fails = []
def check(cond, name):
    print(('PASS - ' if cond else 'FAIL - ') + name)
    if not cond: fails.append(name)

b = Browser(port=9421, profile=r'D:\game\tests\edge-tut-060')
try:
    b.navigate(URL, wait=1.5)
    b.eval("(function(){LC.Indie.showTitle(); return true;})()"); time.sleep(0.35)
    check(b.eval("!!document.querySelector('#titleScreen:not(.hidden) [data-action=\"indie-tutorial\"]')"), 'main menu has tutorial entry')
    b.click('#titleScreen [data-action="indie-tutorial"]'); time.sleep(0.35)
    mtxt = b.eval("document.querySelector('#indieModal') ? document.querySelector('#indieModal').textContent : ''") or ''
    check('是什么' in mtxt and '有什么用' in mtxt and '怎么用' in mtxt, 'main-menu tutorial lists what/why/how for systems')
    b.eval("(function(){var x=document.querySelector('#indieModal [data-close]'); if(x) x.click(); return true;})()"); time.sleep(0.2)
    # enter game
    b.eval("(function(){var s=LC.Game.newGame('tut-ui-check'); LC.Game.beginGame(s,0); LC.state=s; var t=document.getElementById('titleScreen'); if(t) t.classList.add('hidden'); LC.UI.afterNewGame(true); LC.UI.render(); return true;})()"); time.sleep(0.3)
    b.click('#topbar [data-action="tutorial-open"]'); time.sleep(0.3)
    title = b.eval("document.querySelector('.modal-title') ? document.querySelector('.modal-title').textContent : ''") or ''
    body = b.eval("document.querySelector('.modal-body') ? document.querySelector('.modal-body').textContent : ''") or ''
    check('治国手册' in title and '是什么' in body and '有什么用' in body and '怎么用' in body, 'in-game tutorial modal shows what/why/how')
    idx0 = b.eval("LC.UI.tutorialIndex")
    b.click('.modal-actions [data-action="tutorial-next"]'); time.sleep(0.25)
    idx1 = b.eval("LC.UI.tutorialIndex")
    check(idx1 == idx0 + 1, 'tutorial next advances the chapter')
    b.eval("(function(){var b=document.querySelector('[data-action=\"tutorial-open\"][data-id=\"resource\"]'); if(b) b.click(); return !!b;})()"); time.sleep(0.25)
    body2 = b.eval("document.querySelector('.modal-body') ? document.querySelector('.modal-body').textContent : ''") or ''
    check('战略资源（0.6A）' in body2 and '军粮比例' in body2, 'tutorial has a strategic resources chapter')
    b.click('.modal-actions [data-action="modal-close"]'); time.sleep(0.2)
    check(b.eval("!!LC.C.TUTORIAL && LC.C.TUTORIAL.length >= 10"), 'tutorial content covers at least 10 systems')
    print('0.6.0 TUTORIAL UI SUMMARY: %d failures' % len(fails))
finally:
    b.close()
sys.exit(1 if fails else 0)
