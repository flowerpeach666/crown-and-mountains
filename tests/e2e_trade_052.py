# -*- coding: utf-8 -*-
"""0.5.2 UI check for the diplomacy trade panel."""
import sys, time, urllib.parse
sys.path.insert(0, 'tests')
from cdp import Browser

URL = 'file:///D:/game/' + urllib.parse.quote('王冠与山河.html')
fails = []
def check(cond, name):
    print(('PASS - ' if cond else 'FAIL - ') + name)
    if not cond: fails.append(name)
b = Browser(port=9397, profile=r'D:\game\tests\edge-trade-052')
try:
    b.navigate(URL, wait=1.5)
    b.eval("(function(){var s=LC.Game.newGame('trade-ui-check'); LC.Game.beginGame(s,0); LC.state=s; LC.UI.afterNewGame(true); s.civs.forEach(function(c){c.gold=500; s.civs.forEach(function(o){if(o.id!==c.id) c.rel[o.id]=30;});}); LC.UI.tab='diplo'; LC.UI.render(); return true;})()")
    check(b.eval("document.body.textContent.indexOf('商贸面板') >= 0"), 'diplomacy trade panel renders')
    target = b.eval("(function(){var s=LC.state,p=s.civs[s.playerCiv]; for(var i=0;i<s.civs.length;i++){var o=s.civs[i]; if(o.id!==p.id && o.alive && !p.tradeAgreements[o.id]) return o.id;} return -1;})()")
    check(target >= 0, 'a trade partner is available')
    b.click('[data-action="trade-sign"][data-civ="%d"]' % target); time.sleep(0.2)
    check(b.eval("!!LC.state.civs[LC.state.playerCiv].tradeAgreements[%d] && LC.Game.tradeInfo(LC.state, LC.state.civs[LC.state.playerCiv], LC.Game.getCiv(LC.state,%d)).active" % (target, target)), 'trade-sign button signs an active route')
    check(b.eval("document.body.textContent.indexOf('已通商') >= 0 && document.body.textContent.indexOf('贸易额') >= 0"), 'trade panel shows volume after signing')
    var_before = b.eval("LC.state.civs[LC.state.playerCiv].tradeTariffs[%d]" % target)
    b.click('[data-action="trade-tariff"][data-civ="%d"][data-delta="10"]' % target); time.sleep(0.2)
    var_after = b.eval("LC.state.civs[LC.state.playerCiv].tradeTariffs[%d]" % target)
    check(var_after > (var_before if var_before is not None else 10), 'tariff button raises the tariff')
    b.click('[data-action="trade-dump"][data-civ="%d"]' % target); time.sleep(0.2)
    check(b.eval("(LC.state.civs[LC.state.playerCiv].tradeDump[%d]||0) > LC.state.turn" % target), 'dumping button starts a trade war')
    b.click('[data-action="trade-embargo"][data-civ="%d"]' % target); time.sleep(0.2)
    check(b.eval("!!LC.state.civs[LC.state.playerCiv].tradeEmbargo[%d] && !LC.Game.tradeInfo(LC.state, LC.state.civs[LC.state.playerCiv], LC.Game.getCiv(LC.state,%d)).active" % (target, target)), 'embargo button cuts trade')
    rule0 = b.eval("LC.Game.economicRule(LC.state).sharePct")
    b.click('[data-action="trade-rule"][data-kind="share"]'); time.sleep(0.2)
    rule1 = b.eval("LC.Game.economicRule(LC.state).sharePct")
    check(rule1 != rule0, 'economic victory threshold button adjusts the rule')
    b.eval("""(function(){var s=LC.Game.newGame('econ-victory-ui'); LC.Game.beginGame(s,0); LC.state=s; s.year=120; s.turn=120; LC.UI.afterNewGame(true); var p=s.civs[s.playerCiv]; p.cities.forEach(function(cid){var c=LC.Game.getCity(s,cid); c.pop=20; c.buildings.push('port');}); while(p.techs.length<30)p.techs.push('probe-tech-'+p.techs.length); p.gold=2000; s.civs.forEach(function(x){if(x.id===p.id)return; p.tradeAgreements[x.id]=true; x.tradeAgreements[p.id]=true; p.rel[x.id]=30; x.rel[p.id]=30;}); LC.Game.setEconomicRule(s,{sharePct:50,holdYears:5,minSurplus:0}); for(var i=0;i<5;i++)LC.Game.updateTradeState(s); LC.Game.checkVictory(s,false); LC.UI.render(); LC.UI.checkStates(); return true;})()""")
    check(b.eval("document.querySelector('.modal-title') ? document.querySelector('.modal-title').textContent === '商路帝国' : false") and b.eval("!!document.querySelector('[data-action=\"continue-sandbox\"]')"), 'economic victory popup appears')
    b.click('[data-action="continue-sandbox"]'); time.sleep(0.2)
    check(b.eval("document.getElementById('overlay').classList.contains('hidden') && !LC.state.finished"), 'economic victory can continue into sandbox')
    print('TRADE UI SUMMARY: %d failures' % len(fails))
finally:
    b.close()
sys.exit(1 if fails else 0)
