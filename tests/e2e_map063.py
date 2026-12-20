# -*- coding: utf-8 -*-
"""0.6.3 UI check: default 66x43 / 80x56 sizes, world options (islands/inland sea/multi), lake+rivers, fog, zone weather, provinces, 3D toggle & picking."""
import sys, time, json, urllib.parse
sys.path.insert(0, 'tests')
from cdp import Browser

URL = 'file:///D:/game/' + urllib.parse.quote('王冠与山河.html')
fails = []
def check(cond, name):
    print(('PASS - ' if cond else 'FAIL - ') + name)
    if not cond: fails.append(name)

b = Browser(port=9425, profile=r'D:\game\tests\edge-map-063')
try:
    b.navigate(URL, wait=1.8)
    info = b.eval("""(function(){var M=LC.Map,G=LC.Game;
      var a=G.newGame('map063-ui'); var b2=G.newGame('map063-ui',{size:'large'}); var m=G.newGame('map063-multi',{size:'standard',world:'multi'});
      function comps(st){var seen={},out=[];for(var i=0;i<st.tiles.length;i++){if(seen[i]||!LC.C.TERRAIN[st.tiles[i].terrain].pass)continue;var n=0,s=[i];seen[i]=1;while(s.length){var k=s.pop();n++;LC.Map.neighborsOfTile(st,k).forEach(function(nb){if(!seen[nb]&&LC.C.TERRAIN[st.tiles[nb].terrain].pass){seen[nb]=1;s.push(nb);}});}out.push(n);}return out.sort(function(x,y){return y-x;});}
      var mc=comps(m);
      var lakes=0; a.tiles.forEach(function(t){if(t.terrain==='lake')lakes++;});
      return {defCols:a.cols,defRows:a.rows,gCols:b2.cols,gRows:b2.rows,multiTop:mc.slice(0,2),lakes:lakes,
        lakeTerrain:!!LC.C.TERRAIN.lake, sizeKeys:Object.keys(M.SIZES), provinces:a.provinces.length};})()""")
    check(info['defCols'] == 66 and info['defRows'] == 43, 'default map is 66x43')
    check(info['gCols'] == 99 and info['gRows'] == 65, 'large option gives 99x65 (= standard x1.5)')
    check(sorted(info['sizeKeys']) == ['earth', 'large', 'standard', 'xlarge'], 'map size options are standard/large/xlarge + reserved earth')
    mt = info['multiTop']
    check(len(mt) >= 2 and mt[1] >= 60, 'multi-continent option yields two sizable landmasses (' + str(mt) + ')')
    check(info['lakeTerrain'], 'lake terrain is defined')
    check(info['provinces'] >= 5, 'provinces data structure is initialised (one per capital)')
    # enter game
    b.eval("(function(){var s=LC.Game.newGame('map063-ui'); LC.Game.beginGame(s,0); LC.state=s; LC.UI.afterNewGame(true); LC.UI.render(); return true;})()")
    b.eval("(function(){var s=LC.state; return LC.Game.updateFog(s);})()")
    fog = b.eval("""(function(){var s=LC.state,c=s.civs[s.playerCiv]; var seen=Object.keys(c.seen).length,vis=Object.keys(c.visible).length;
      var unseen=-1, seenNotVis=-1;
      for(var i=0;i<s.tiles.length;i++){ if(!c.seen[i] && unseen<0) unseen=i; if(c.seen[i] && !c.visible[i] && seenNotVis<0) seenNotVis=i; }
      return {seen:seen,vis:vis,unseen:unseen,snv:seenNotVis,tipUnseen: unseen>=0 ? LC.Render.tileTip(s, unseen) : ''};})()""")
    check(fog['seen'] > 0 and fog['seen'] < 2000, 'fog: starting civ has partial explored area')
    check('未探明' in fog['tipUnseen'], 'unseen tile tooltip says 未探明')
    # weather zones
    wz = b.eval("""(function(){var s=LC.state; return {z: s.zoneWeather && s.zoneWeather.length, kind: s.climateKind, cycle: s.climateLeft, at: LC.Game.weatherAtTile(s, s.tiles[LC.Game.getCity(s, s.civs[s.playerCiv].capitalCityId).tile].i)};})()""")
    check(wz['z'] == 3 and isinstance(wz['at'], str), 'regional weather: three latitude zones with a weather per zone')
    # province borders exist for capital tile
    pv = b.eval("(function(){var s=LC.state,c=LC.Game.getCity(s,s.civs[s.playerCiv].capitalCityId); return LC.Game.provinceIdOfTile(s, c.tile);})()")
    check(bool(pv), 'province id resolves for capital tile (border drawing data)')
    # 3D toggle & picking（先把玩家视野拉满，避免点到未探明格被迷雾拦下）
    b.eval("(function(){var s=LC.state,c=s.civs[s.playerCiv]; for(var i=0;i<s.tiles.length;i++){c.seen[i]=1;c.visible[i]=1;} return true;})()")
    b.click('[data-action="toggle-3d"]'); time.sleep(1.0)
    ok3 = b.eval("!!document.getElementById('map3dHost') && !!document.getElementById('map3dHost').shadowRoot && !!LC.Map3D.active")
    check(ok3, '3D near-view opens in a shadow host')
    pick = b.eval("""(function(){var sr=document.getElementById('map3dHost').shadowRoot; var cv=sr.querySelector('#app canvas'); if(!cv) return {ok:false};
      var r=cv.getBoundingClientRect(); var cx=r.left+r.width/2, cy=r.top+r.height/2;
      LC.UI.selTile = -1;
      var before=LC.UI.selTile;
      cv.dispatchEvent(new PointerEvent('pointerdown',{clientX:cx,clientY:cy,button:0,bubbles:true}));
      cv.dispatchEvent(new PointerEvent('pointerup',{clientX:cx,clientY:cy,button:0,bubbles:true}));
      return {ok:true, before:before, after:LC.UI.selTile, changed: LC.UI.selTile!==before};})()""")
    check(pick.get('ok') and pick.get('changed'), '3D click picks a tile and updates the shared selection (' + json.dumps(pick) + ')')
    b.click('[data-action="toggle-3d"]'); time.sleep(0.4)
    check(not b.eval("!!document.getElementById('map3dHost') || LC.Map3D.active"), '3D toggle closes back to 2D')
    print('0.6.3 MAP UI SUMMARY: %d failures' % len(fails))
finally:
    b.close()
sys.exit(1 if fails else 0)
