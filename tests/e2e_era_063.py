# -*- coding: utf-8 -*-
"""0.6.3-fix 时代系统 UI 回归：200 年五时代 + 危机触发 + 时代评定（特质/精神三选一）弹窗。"""
import sys, time, json, urllib.parse
sys.path.insert(0, 'tests')
from cdp import Browser

URL = 'file:///D:/game/' + urllib.parse.quote('王冠与山河.html')
fails = []


def check(cond, name):
    print(('PASS - ' if cond else 'FAIL - ') + name)
    if not cond:
        fails.append(name)


b = Browser(port=9428, profile=r'D:\game\tests\edge-era-063')
try:
    b.navigate(URL, wait=2.0)
    info = b.eval("""(function(){var G=LC.Game,C=LC.C,s=G.newGame('era-063'); G.beginGame(s,0); LC.state=s; LC.UI.afterNewGame(true);
      var civ=s.civs[s.playerCiv];
      while (s.pendingEvent) G.resolveEventChoice(s, civ, 0);
      s.turn=20; s.year=20;
      var r=G.endTurn(s);
      var crisis1=(r.event&&r.event.id)||s.pendingEvent||'';
      while (s.pendingEvent) G.resolveEventChoice(s, civ, 0);
      s.turn=40; s.year=40;
      r=G.endTurn(s);
      var crisis2=(r.event&&r.event.id)||s.pendingEvent||'';
      while (s.pendingEvent) G.resolveEventChoice(s, civ, 0);
      var pend=G.eraChoiceInfo(s);
      return {max:C.MAX_TURNS, eras:C.ERA_STAGES.map(function(e){return e.name;}).join('/'), crisis1:crisis1, crisis2:crisis2,
        hasPend:!!pend, traits:pend?pend.options.traits.length:0, spirits:pend?pend.options.spirits.length:0, eraName:pend?pend.options.eraName:''};})()""")
    print(json.dumps(info, ensure_ascii=False))
    check(info['max'] == 200, 'game total length is 200 years')
    check(info['eras'] == '开篇/启蒙/发展/争霸/终章', 'five 40-year eras are configured')
    check('crisis_kp_1' in (info['crisis1'] or ''), 'year-20 crisis event fires')
    check('crisis_kp_2' in (info['crisis2'] or ''), 'year-40 era-end crisis fires')
    check(info['hasPend'] and info['traits'] == 3 and info['spirits'] == 3 and info['eraName'] == '开篇', 'era-end choice has 3 monarch traits + 3 national spirits')

    b.eval("LC.UI.showEraChoice(); true"); time.sleep(0.3)
    cnt = b.eval("(function(){return {trait:document.querySelectorAll('[data-action=era-pick][data-kind=trait]').length, spirit:document.querySelectorAll('[data-action=era-pick][data-kind=spirit]').length, disabled:document.querySelector('[data-action=era-confirm]').disabled};})()")
    check(cnt['trait'] == 3 and cnt['spirit'] == 3 and cnt['disabled'] is True, 'era choice modal shows 3+3 cards and confirm starts disabled')
    b.eval("(function(){document.querySelector('[data-action=era-pick][data-kind=trait]').click(); return true;})()"); time.sleep(0.2)
    b.eval("(function(){document.querySelector('[data-action=era-pick][data-kind=spirit]').click(); return true;})()"); time.sleep(0.2)
    enabled = b.eval("!document.querySelector('[data-action=era-confirm]').disabled")
    check(enabled is True, 'confirm enables after picking one trait and one spirit')
    b.eval("(function(){document.querySelector('[data-action=era-confirm]').click(); return true;})()"); time.sleep(0.3)
    res = b.eval("(function(){var s=LC.state,c=s.civs[s.playerCiv],r=LC.Game.getRuler(s,c); return {pend:!!s.pendingEraChoice, rec:!!s.eraChoices[0], traitOnRuler:r.traits.some(function(t){return t.indexOf('mt_')===0;}), spirit:c.spirits.length};})()")
    check(res['pend'] is False and res['rec'] is True and res['traitOnRuler'] is True and res['spirit'] >= 1, 'confirm applies trait to ruler, spirit to civ, and clears the pending choice')
finally:
    b.close()

print('ERA UI SUMMARY: %d failures' % len(fails))
sys.exit(1 if fails else 0)
