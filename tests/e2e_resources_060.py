# -*- coding: utf-8 -*-
"""0.6.0 UI check: strategic resources row, ledger modal, grain ratio, market sell, recruit gating."""
import sys, time, urllib.parse
sys.path.insert(0, 'tests')
from cdp import Browser

URL = 'file:///D:/game/' + urllib.parse.quote('王冠与山河.html')
fails = []
def check(cond, name):
    print(('PASS - ' if cond else 'FAIL - ') + name)
    if not cond: fails.append(name)

b = Browser(port=9420, profile=r'D:\game\tests\edge-res-060b')
try:
    b.navigate(URL, wait=1.5)
    b.eval("(function(){var s=LC.Game.newGame('res-ui-check'); LC.Game.beginGame(s,0); LC.state=s; LC.UI.afterNewGame(true); LC.UI.tab='city'; LC.UI.render(); return true;})()")
    txt = b.eval("document.getElementById('topbar') ? document.getElementById('topbar').textContent : ''") or ''
    check('战略物资' in txt and '铁' in txt and '马' in txt and '盐' in txt and '粮' in txt, 'topbar shows the four strategic resources row')
    check(b.eval("!!document.querySelector('[data-action=\"res-ledger\"]')"), 'topbar has resource ledger button')
    b.click('[data-action="res-toggle"]'); time.sleep(0.2)
    check(b.eval("LC.UI.resOpen === true"), 'resource row expands')
    b.click('[data-action="res-toggle"]'); time.sleep(0.15)
    b.click('[data-action="res-ledger"]'); time.sleep(0.3)
    modal = b.eval("document.querySelector('.modal-body') ? document.querySelector('.modal-body').textContent : ''") or ''
    check('资源账' in (b.eval("document.querySelector('.modal-title') ? document.querySelector('.modal-title').textContent : ''") or ''), 'ledger modal opens')
    check('库存/上限' in modal and '售价' in modal and '预售5产出' in modal and '每年粮产转军粮比例' in modal, 'ledger modal lists stock/cap, price, sell and grain ratio controls')
    # resource point info in tile card
    b.click('[data-action="modal-close"]'); time.sleep(0.2)
    res_idx = b.eval("(function(){var s=LC.state; for(var i=0;i<s.strategic.length;i++){var t=s.tiles[s.strategic[i]]; if(t.feature==='iron') return s.strategic[i];} return -1;})()")
    check(res_idx is not None and int(res_idx) >= 0, 'map has an iron point index')
    b.eval("(function(){LC.UI.selCity=null; LC.UI.selTile=%d; LC.UI.tab='city'; LC.UI.render(); return true;})()" % int(res_idx))
    card = b.eval("document.getElementById('tabContent').textContent") or ''
    check('资源点' in card and '等级' in card and '铁矿' in card, 'tile info card describes the resource point grade')
    # market sell: give stock, open ledger, sell 10
    b.eval("(function(){var s=LC.state,c=s.civs[s.playerCiv]; c.strategic.iron=30; LC.UI.render(); LC.UI.showResourceLedger(); return true;})()")
    gold0 = b.eval("LC.state.civs[LC.state.playerCiv].gold")
    b.click('[data-action="res-sell"][data-res="iron"]'); time.sleep(0.3)
    gold1 = b.eval("LC.state.civs[LC.state.playerCiv].gold")
    iron1 = b.eval("LC.state.civs[LC.state.playerCiv].strategic.iron")
    check(gold1 > gold0 and iron1 == 20, 'selling 10 stock adds gold and subtracts stock')
    # grain ratio change via select
    b.eval("(function(){var el=document.querySelector('select[data-change=\"grain-ratio\"]'); if(!el) return false; el.value='0.5'; el.dispatchEvent(new Event('change',{bubbles:true})); return true;})()")
    time.sleep(0.3)
    check(abs((b.eval("LC.state.civs[LC.state.playerCiv].grainRatio") or 0) - 0.5) < 1e-6, 'grain ratio select updates the state')
    # recruit card shows resource gating when heavy unlocked
    b.eval("(function(){var s=LC.state,c=s.civs[s.playerCiv],city=LC.Game.getCity(s,c.cities[0]); c.techs.push('iron'); c.strategic.iron=0; LC.UI.selCity=city.id; LC.UI.selTile=city.tile; LC.UI.selArmy=null; LC.UI.tab='city'; LC.UI.render(); return true;})()")
    citytxt = b.eval("document.getElementById('tabContent').textContent") or ''
    check('铁 6' in citytxt or ('铁' in citytxt and '战略资源不足' in citytxt), 'recruit cards show iron requirement and insufficient state')
    print('0.6.0 RESOURCE UI SUMMARY: %d failures' % len(fails))
finally:
    b.close()
sys.exit(1 if fails else 0)
