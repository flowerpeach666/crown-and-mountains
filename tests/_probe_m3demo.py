# -*- coding: utf-8 -*-
import sys, time, json, urllib.parse
sys.path.insert(0, 'tests')
from cdp import Browser

seed = 'map063-ui'
b = Browser(port=9427, profile=r'D:\game\tests\edge-m3cmp', size=(1600, 1000))
try:
    url = 'file:///D:/game/' + urllib.parse.quote('王冠与山河.html')
    b.navigate(url, wait=1.8)
    b.eval("(function(){var s=LC.Game.newGame('" + seed + "'); LC.Game.beginGame(s,0); LC.state=s; LC.UI.afterNewGame(true); LC.UI.render(); return true;})()")
    time.sleep(0.5)
    b.click('[data-action="toggle-3d"]'); time.sleep(2.2)
    print('active', b.eval("LC.Map3D.active"), 'shadow', b.eval("!!document.getElementById('map3dHost')"))
    print('canvas', b.eval("(function(){var sr=document.getElementById('map3dHost').shadowRoot; var c=sr.querySelector('#app canvas'); return c? [c.width,c.height]:null;})()"))
    print('console', b.console[-6:])
    b.screenshot(r'D:\game\shots\m3_port_main.png')
    # 触发一次渲染刷新（状态未变应不重建）与一次回合推进后的重建
    r = b.eval("(function(){var ok=true; try{ LC.UI.render(); }catch(e){ ok='ERR '+e.message; } return ok;})()")
    print('render after open:', r)
    b.eval("(function(){var s=LC.state; LC.Game.endTurn(s); while(s.pendingEvent){ LC.Game.resolveEventChoice(s, s.civs[s.playerCiv], 0); } LC.UI.render(); return true;})()")
    time.sleep(1.5)
    print('after turn:', b.eval("LC.Map3D.active"), 'sigok', b.eval("LC.Map3D._sigNow === LC.Map3D._sig(LC.state)"))
    print('console2', b.console[-6:])
    b.screenshot(r'D:\game\shots\m3_port_after_turn.png')
    # 对比：demo 原页面同种子同视角
    b.navigate('file:///D:/game/map_demos/map3d_full.html?seed=' + urllib.parse.quote(seed) + '&view=raised', wait=2.5)
    b.screenshot(r'D:\game\shots\m3_demo_ref.png')
    print('demo ready', b.eval("!!window.__REAL_MAP_READY__"))
finally:
    b.close()
