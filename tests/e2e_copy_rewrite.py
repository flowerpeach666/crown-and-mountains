# -*- coding: utf-8 -*-
"""文案白话化回归：事件卡、国史史评文案在白话版单文件中正常渲染。"""
import sys, time, json, urllib.parse
sys.path.insert(0, 'tests')
from cdp import Browser

URL = 'file:///D:/game/' + urllib.parse.quote('王冠与山河.html')
fails = []

def check(cond, name):
    print(('PASS - ' if cond else 'FAIL - ') + name)
    if not cond:
        fails.append(name)

b = Browser(port=9431, profile=r'D:\game\tests\edge-copy-rewrite')
try:
    b.navigate(URL, wait=2.0)
    info = b.eval("""(function(){var G=LC.Game; var s=G.newGame('copy-rewrite'); G.beginGame(s,0); LC.state=s; LC.UI.afterNewGame(true);
      while (s.pendingEvent) G.resolveEventChoice(s, s.civs[s.playerCiv], 0);
      return {events: LC.C.EVENTS.length, ok: document.querySelectorAll('.modal').length>=0};})()""")
    check(info['events'] == 87, 'event library has 87 events')

    b.eval("LC.UI.showEvent('assassin', null); true"); time.sleep(0.4)
    t1 = b.eval("(document.querySelector('#overlay .result-text')||{}).textContent||''")
    check('半夜，寝殿的屋檐上有人影一闪' in t1, 'B-style event shows vernacular text')
    check('君上' not in t1, 'B-style event no longer uses 君上')
    b.screenshot('shots/copy_rewrite_B_assassin.png')
    b.eval("LC.UI.closeOverlay(); true"); time.sleep(0.2)

    b.eval("LC.UI.showEvent('drought', null); true"); time.sleep(0.4)
    t2 = b.eval("(document.querySelector('#overlay .result-text')||{}).textContent||''")
    check('开春之后，滴雨未落' in t2, 'A-style event shows vernacular chronicle text')
    b.screenshot('shots/copy_rewrite_A_drought.png')
    b.eval("LC.UI.closeOverlay(); true"); time.sleep(0.2)

    ch = b.eval("(function(){var G=LC.Game,s=LC.state,c=s.civs[s.playerCiv]; return {rev: LC.Chronicle.currentReview(s,c), end: LC.Chronicle.endSummary(s,c).verdict};})()")
    check('史官私记' in ch['rev'], 'chronicle review renders')
    check('史评' in ch['end'], 'end summary verdict renders')
    print(json.dumps(ch, ensure_ascii=False))
finally:
    b.close()

print('COPY REWRITE SUMMARY: %d failures' % len(fails))
sys.exit(1 if fails else 0)
