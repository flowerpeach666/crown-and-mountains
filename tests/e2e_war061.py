# -*- coding: utf-8 -*-
"""0.6.1 UI check: war-management layer (org/morale/supply/frontline/ZoC), army panel, shift-drag box select + multi move."""
import sys, time, urllib.parse, json
sys.path.insert(0, 'tests')
from cdp import Browser

URL = 'file:///D:/game/' + urllib.parse.quote('王冠与山河.html')
fails = []
def check(cond, name):
    print(('PASS - ' if cond else 'FAIL - ') + name)
    if not cond: fails.append(name)

b = Browser(port=9422, profile=r'D:\game\tests\edge-war-061')
try:
    b.navigate(URL, wait=1.5)
    b.eval("(function(){var s=LC.Game.newGame('war-ui-check'); LC.Game.beginGame(s,0); LC.state=s; LC.UI.afterNewGame(true); LC.UI.render(); return true;})()")
    info = b.eval("""(function(){var s=LC.state,c=s.civs[s.playerCiv]; var e=s.civs.find(function(x){return x.id!==c.id&&x.alive;});
      LC.Game.declareWar(s,c.id,e.id);
      var a=s.armies.find(function(x){return x.owner===c.id;}); var nbs=LC.Map.neighborsOfTile(s,a.tile);
      if(nbs.length){ s.tiles[nbs[0]].owner = e.id; }
      return {wars:c.wars.length, front:Object.keys(LC.Game.frontTiles(s,c.id)).length};})()""")
    check(info['wars'] >= 1, 'war declared for front line test')
    check(info['front'] >= 1, 'frontTiles marks border tiles after war')
    b.eval("(function(){var s=LC.state,c=s.civs[s.playerCiv]; var a=s.armies.find(function(x){return x.owner===c.id;}); LC.UI.selArmy=a.id; LC.UI.selTile=a.tile; LC.UI.selArmies=[a.id]; LC.UI.tab='army'; LC.UI.refreshReach(); LC.UI.render(); return true;})()")
    tab = b.eval("document.getElementById('tabContent').textContent") or ''
    check('战争经营' in tab and '组织度' in tab and '士气' in tab and '补给' in tab, 'army panel shows org/morale/supply')
    zoc = b.eval("""(function(){var s=LC.state,c=s.civs[s.playerCiv]; var a=s.armies.find(function(x){return x.owner===c.id;}); var nbs=LC.Map.neighborsOfTile(s,a.tile);
      var target=nbs.find(function(n){return LC.C.TERRAIN[s.tiles[n].terrain].pass;}); if(target===undefined) return {ok:false};
      var before=LC.Game.stepMoveCost(s,a.tile,target,c.id);
      var en=s.civs[c.wars[0]]; var ea=s.armies.find(function(x){return x.owner===en.id;}); if(!ea) return {ok:false, why:'no enemy army'};
      var spot=LC.Map.neighborsOfTile(s,target).find(function(n){return n!==a.tile && n!==ea.tile && LC.C.TERRAIN[s.tiles[n].terrain].pass;});
      if(spot===undefined) return {ok:false, why:'no spot'};
      ea.tile=spot; var after=LC.Game.stepMoveCost(s,a.tile,target,c.id);
      return {ok:true, before:before, after:after};})()""")
    check(zoc.get('ok') and zoc['after'] == min(3, zoc['before'] + 2) and zoc['after'] >= zoc['before'], 'ZoC adds up to +2 MP next to an enemy army, capped at 3 per step')
    prep = b.eval("""(function(){var s=LC.state,c=s.civs[s.playerCiv]; var a=s.armies.find(function(x){return x.owner===c.id;}); var nbs=LC.Map.neighborsOfTile(s,a.tile);
      var spot=nbs.find(function(n){return LC.C.TERRAIN[s.tiles[n].terrain].pass && !LC.Game.cityCenterAt(s,n) && !s.armies.some(function(x){return x.tile===n;}) && s.tiles[n].owner!==c.wars[0];});
      if(spot===undefined) return {ok:false};
      var na=LC.Game._internal.newArmy(s,c.id,spot); na.divisions.push({tpl:c.templates[0],strength:100}); na.mp=LC.Game.maxArmyMP(s,na);
      LC.UI.selArmy=null; LC.UI.selArmies=[]; LC.UI.refreshReach(); LC.UI.render();
      var r=LC.Render.canvas.getBoundingClientRect(); var p1=LC.Render.tileScreenPos(a.tile), p2=LC.Render.tileScreenPos(na.tile);
      return {ok:true, a1:a.id, a2:na.id, x1:p1.x+r.left, y1:p1.y+r.top, x2:p2.x+r.left, y2:p2.y+r.top};})()""")
    check(prep.get('ok'), 'second army placed for box-select test')
    if prep.get('ok'):
        x0 = min(prep['x1'], prep['x2']) - 26; x1 = max(prep['x1'], prep['x2']) + 26
        y0 = min(prep['y1'], prep['y2']) - 26; y1 = max(prep['y1'], prep['y2']) + 26
        b.send('Input.dispatchMouseEvent', {'type': 'mousePressed', 'x': x0, 'y': y0, 'button': 'left', 'clickCount': 1, 'modifiers': 8})
        b.send('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': (x0 + x1) / 2, 'y': (y0 + y1) / 2, 'button': 'left', 'buttons': 1, 'modifiers': 8})
        b.send('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': x1, 'y': y1, 'button': 'left', 'buttons': 1, 'modifiers': 8})
        b.send('Input.dispatchMouseEvent', {'type': 'mouseReleased', 'x': x1, 'y': y1, 'button': 'left', 'clickCount': 1, 'modifiers': 8})
        time.sleep(0.3)
        sel = b.eval("({n:LC.UI.selArmies.length, list:LC.UI.selArmies.slice(), tab:LC.UI.tab})")
        check(sel['n'] >= 2, 'shift-drag box-select selects both armies (' + json.dumps(sel) + ')')
        if sel['n'] >= 2:
            move = b.eval("""(function(){var ids=LC.UI.selArmies.slice(); var dest=Object.keys(LC.UI.reach).map(Number).find(function(i){return !LC.UI.reach[i].attack;});
              if(dest===undefined) return {ok:false};
              var before=ids.map(function(id){var a=LC.Game.getArmy(LC.state,id); return a?a.tile:null;});
              LC.UI.handleMapClick(dest);
              var after=ids.map(function(id){var a=LC.Game.getArmy(LC.state,id); return a?a.tile:null;});
              return {ok:true, dest:dest, before:before, after:after};})()""")
            check(move.get('ok') and any(a == move['dest'] for a in move['after']), 'multi-selected armies can be ordered to move')
    print('0.6.1 WAR UI SUMMARY: %d failures' % len(fails))
finally:
    b.close()
sys.exit(1 if fails else 0)
