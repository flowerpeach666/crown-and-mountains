# -*- coding: utf-8 -*-
"""0.6.2 UI check: enter real-time battle from the attack preview, auto-command to completion, result applied to the strategy map."""
import sys, time, urllib.parse
sys.path.insert(0, 'tests')
from cdp import Browser

URL = 'file:///D:/game/' + urllib.parse.quote('王冠与山河.html')
fails = []
def check(cond, name):
    print(('PASS - ' if cond else 'FAIL - ') + name)
    if not cond: fails.append(name)

b = Browser(port=9423, profile=r'D:\game\tests\edge-live-062')
try:
    b.navigate(URL, wait=1.5)
    b.eval("(function(){var s=LC.Game.newGame('live-ui-check'); LC.Game.beginGame(s,0); LC.state=s; LC.UI.afterNewGame(true); LC.UI.render(); return true;})()")
    info = b.eval("""(function(){var s=LC.state,c=s.civs[s.playerCiv]; var e=s.civs.find(function(x){return x.id!==c.id&&x.alive;});
      LC.Game.declareWar(s,c.id,e.id);
      var a=s.armies.find(function(x){return x.owner===c.id;});
      var ea=s.armies.find(function(x){return x.owner===e.id && x.divisions.length;});
      var nbs=LC.Map.neighborsOfTile(s,a.tile); var spot=nbs.find(function(n){return LC.C.TERRAIN[s.tiles[n].terrain].pass && !s.armies.some(function(x){return x.tile===n;}) && !LC.Game.cityCenterAt(s,n);});
      if(spot===undefined) return {ok:false};
      ea.tile=spot;
      LC.UI.selArmy=a.id; LC.UI.selTile=a.tile; LC.UI.selArmies=[a.id];
      LC.UI.pendingAttack={armyId:a.id,targetIdx:spot}; LC.UI.showAttackPreview();
      return {ok:true, spot:spot, a:a.id, ea:ea.id, hasLB:!!LC.LiveBattle, hasOpen:!!(LC.LiveBattle&&LC.LiveBattle.open)};})()""")
    check(info.get('ok') and info.get('hasOpen'), 'live battle module loaded and field battle prepared')
    body = b.eval("document.querySelector('.modal-body') ? document.querySelector('.modal-body').textContent : ''") or ''
    check('战前评估' in (b.eval("document.querySelector('.modal-title')?document.querySelector('.modal-title').textContent:''") or '') and '手动指挥' in (b.eval("document.querySelector('.modal-actions')?document.querySelector('.modal-actions').textContent:''") or ''), 'attack preview offers the manual-command button')
    b.click('[data-action="attack-live"]'); time.sleep(1.2)
    check(b.eval("!!document.getElementById('liveBattleHost') && !!document.getElementById('liveBattleHost').shadowRoot"), 'live battle overlay mounts in a shadow root')
    check(b.eval("!!(document.getElementById('liveBattleHost').shadowRoot.querySelector('#battleCanvas')) && !!LC.LiveBattle._current"), 'live battle canvas and engine are present')
    b.eval("LC.LiveBattle._current.start(true); true")
    ended = False
    for _ in range(150):
        time.sleep(1.0)
        st = b.eval("LC.LiveBattle._current ? {phase:LC.LiveBattle._current.state.phase, winner:LC.LiveBattle._current.state.phase==='ended'} : null")
        if st and st.get('phase') == 'ended':
            ended = True; break
    check(ended, 'auto-command battle reaches an end')
    time.sleep(0.4)
    txt = b.eval("document.getElementById('liveBattleHost').shadowRoot.querySelector('#result').textContent") or ''
    check('胜利' in txt or '败退' in txt, 'battle result screen shows win/lose')
    log = b.eval("LC.state.log.map(function(l){return l.x;}).join('||')") or ''
    check('实时会战' in log, 'live battle result is written back to the strategy game log')
    b.eval("document.getElementById('liveBattleHost').shadowRoot.querySelector('#btnRestart').click(); true")
    time.sleep(0.4)
    check(b.eval("!document.getElementById('liveBattleHost')"), 'return-to-map button closes the live battle overlay')
    print('0.6.2 LIVE BATTLE UI SUMMARY: %d failures' % len(fails))
finally:
    b.close()
sys.exit(1 if fails else 0)
