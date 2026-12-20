# -*- coding: utf-8 -*-
"""0.7.2 外交与大战 UI 回归：关系等级、同盟标签/按钮、世界大战顶栏与结束。"""
import sys, time, json, urllib.parse
sys.path.insert(0, 'tests')
from cdp import Browser

URL = 'file:///D:/game/' + urllib.parse.quote('王冠与山河.html')
fails = []


def check(cond, name):
    print(('PASS - ' if cond else 'FAIL - ') + name)
    if not cond:
        fails.append(name)


b = Browser(port=9430, profile=r'D:\game\tests\edge-diplo-072')
try:
    b.navigate(URL, wait=2.0)
    b.eval("(function(){var G=LC.Game,s=G.newGame('diplo-ui-072'); G.beginGame(s,0); LC.state=s; LC.UI.afterNewGame(true); LC.UI.render(); return true;})()")
    # 关系等级 + 同盟按钮
    r = b.eval("""(function(){var s=LC.state,c=s.civs[s.playerCiv],G=LC.Game; var o=s.civs.filter(function(x){return x.id!==c.id;})[0];
      c.rel[o.id]=100; o.rel[c.id]=100;
      for(var i=0;i<30 && !G.areAllies(s,c.id,o.id);i++) G.formAlliance(s,c.id,o.id);
      LC.UI.tab='diplo'; LC.UI.render();
      var txt=document.getElementById('tabContent').textContent;
      return {ally:G.areAllies(s,c.id,o.id), tag:txt.indexOf('同盟')>=0, breakBtn:!!document.querySelector('[data-action="break-alliance"]'),
        declareDisabled:!!document.querySelector('[data-action="declare-war"][data-civ="'+o.id+'"]') && document.querySelector('[data-action="declare-war"][data-civ="'+o.id+'"]').disabled,
        tier:G.relationTier(35).name};})()""")
    print(json.dumps(r, ensure_ascii=False))
    check(r.get('ally') is True and r.get('tag') and r.get('breakBtn'), 'diplomacy panel shows alliance tag and break-alliance button')
    check(r.get('declareDisabled') is True, 'declare-war button is disabled for an ally')
    check(r.get('tier') == '友善', 'relationship tier 友善 is exposed by relationTier')
    # 解除同盟按钮点击
    r = b.eval("""(function(){var s=LC.state,c=s.civs[s.playerCiv]; var btn=document.querySelector('[data-action="break-alliance"]'); if(!btn) return {ok:false};
      btn.click(); return {ok:true};})()""")
    time.sleep(0.25)
    r2 = b.eval("(function(){var s=LC.state,c=s.civs[s.playerCiv]; return c.allies.length;})()")
    check(r.get('ok') and r2 == 0, 'break-alliance button removes the alliance')

    # 世界大战：构造 100 年后五国连通战局
    r = b.eval("""(function(){var s=LC.state,c=s.civs[s.playerCiv],G=LC.Game;
      s.year=101; s.turn=101;
      s.civs.forEach(function(x){x.wars=[];});
      [[0,1],[1,2],[2,3],[3,4]].forEach(function(pr){ s.civs[pr[0]].wars.push(pr[1]); s.civs[pr[1]].wars.push(pr[0]); });
      var okw=G.checkWorldWar(s);
      LC.UI.render();
      return {triggered:okw, active:!!(s.worldWar&&s.worldWar.active), chip:document.getElementById('topbar').textContent.indexOf('大战')>=0};})()""")
    print(json.dumps(r, ensure_ascii=False))
    check(r.get('triggered') is True and r.get('active') is True, 'world war triggers and is recorded in state')
    check(r.get('chip') is True, 'topbar shows the world-war indicator while active')
    r = b.eval("""(function(){var s=LC.state,G=LC.Game;
      s.civs.forEach(function(x){x.wars=[];});
      var out=G.processWorldWar(s);
      return {ended:!!out && s.worldWar.active===false, winners:s.worldWar.winners, ev:!!s.eraEvents.some(function(e){return e.title==='世界大战落幕';})};})()""")
    print(json.dumps(r, ensure_ascii=False))
    check(r.get('ended') is True and len(r.get('winners', [])) == 1 and r.get('ev') is True, 'world war can end, records a winner and queues the ending event')
finally:
    b.close()

print('DIPLOMACY/WORLDWAR UI SUMMARY: %d failures' % len(fails))
sys.exit(1 if fails else 0)
