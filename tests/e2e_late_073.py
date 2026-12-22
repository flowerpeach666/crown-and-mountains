# -*- coding: utf-8 -*-
"""0.7.3 UI 回归：省份页签、文化传播显示、后期科技/奢侈品展示。"""
import sys, time, json, urllib.parse
sys.path.insert(0, 'tests')
from cdp import Browser

URL = 'file:///D:/game/' + urllib.parse.quote('王冠与山河.html')
fails = []


def check(cond, name):
    print(('PASS - ' if cond else 'FAIL - ') + name)
    if not cond:
        fails.append(name)


b = Browser(port=9431, profile=r'D:\game\tests\edge-late-073')
try:
    b.navigate(URL, wait=2.0)
    b.eval("(function(){var G=LC.Game,s=G.newGame('late-ui-073'); G.beginGame(s,0); LC.state=s; LC.UI.afterNewGame(true); LC.UI.render(); return true;})()")
    r = b.eval("(function(){return {tabs:document.querySelectorAll('#tabs .tab').length, provEntry:!!document.querySelector('#topbar [data-action=\"pages-menu\"]'), more:!!document.querySelector('#topbar .navgroup'), ver:LC.C.VERSION};})()")
    print(json.dumps(r, ensure_ascii=False))
    check(r.get('tabs') == 0 and r.get('provEntry') and r.get('more'), 'drawer tab row removed; pages accessible from topbar/more menu')
    b.click('#tabs [data-tab="prov"]'); time.sleep(0.2)
    r = b.eval("(function(){var t=document.getElementById('tabContent').textContent; return {has: t.indexOf('省份 · 地方大政')>=0, gov:!!document.querySelector('#tabContent [data-change=\"prov-governor\"]'), tax:!!document.querySelector('#tabContent [data-change=\"prov-tax\"]')};})()")
    check(r.get('has') and r.get('gov') and r.get('tax'), 'province tab lists provinces with governor/tax controls')
    b.click('#tabs [data-tab="focus"]'); time.sleep(0.2)
    r = b.eval("document.getElementById('tabContent').textContent")
    check('认可我国文化' in r and '需 ≥ 60%' in r.replace(' ', ' '), 'focus/culture card shows city-acceptance culture victory condition')
    b.click('#tabs [data-tab="tech"]'); time.sleep(0.2)
    r = b.eval("document.getElementById('tabContent').textContent")
    check('交子纸币' in r and '第五纪元' in r, 'tech page shows era-5 late techs')
    r = b.eval("(function(){LC.UI.showResourceLedger(); var t=document.querySelector('.modal-body')?document.querySelector('.modal-body').textContent:''; return {silk:t.indexOf('丝绸')>=0, tea:t.indexOf('茶叶')>=0, wine:t.indexOf('美酒')>=0};})()")
    check(r.get('silk') and r.get('tea') and r.get('wine'), 'resource ledger lists the three luxury goods')
finally:
    b.close()

print('LATE/0.7.3 UI SUMMARY: %d failures' % len(fails))
sys.exit(1 if fails else 0)
