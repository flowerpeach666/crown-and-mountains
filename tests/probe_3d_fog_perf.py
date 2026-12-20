# -*- coding: utf-8 -*-
"""3D 浅迷雾一致性 + 80x56 大图 3D 帧率/重建耗时探针（Edge 无头 CDP）。

用法: python tests/probe_3d_fog_perf.py
检查:
  1) 3D 迷雾覆盖计数与 2D 迷雾数据一致（unseen = 总格-已探明, seenOnly = 已探明-可见）
  2) 3D 城市标签数量 = 玩家城 + 视野内他国城（与 2D 同规则）
  3) 80x56 大图 3D 重建耗时与 requestAnimationFrame 平均帧间隔
"""
import sys, time, json, urllib.parse
sys.path.insert(0, 'tests')
from cdp import Browser

URL = 'file:///D:/game/' + urllib.parse.quote('王冠与山河.html')
fails = []


def check(cond, name):
    print(('PASS - ' if cond else 'FAIL - ') + name)
    if not cond:
        fails.append(name)


b = Browser(port=9426, profile=r'D:\game\tests\edge-probe-3d')
try:
    b.navigate(URL, wait=2.0)
    size = b.eval("(function(){var G=LC.Game,s=G.newGame('probe3d-grand',{size:'large'}); G.beginGame(s,0); LC.state=s; LC.UI.afterNewGame(true); LC.UI.render(); return s.cols+'x'+s.rows;})()")
    check(size == '99x65', 'large map 99x65 created for 3D probe')
    b.click('[data-action="toggle-3d"]')
    time.sleep(2.5)
    info = b.eval("""(function(){var M=LC.Map3D,s=LC.state,c=s.civs[s.playerCiv]; var fi=M._fogInfo||{};
      var seen=0,vis=0; for(var i=0;i<s.tiles.length;i++){ if(c.seen&&c.seen[i])seen++; if(c.visible&&c.visible[i])vis++; }
      var cities=s.cities.length, visCities=0; s.cities.forEach(function(ci){ if(ci.owner===st_player(c)) visCities++; else if(c.visible&&c.visible[ci.tile]) visCities++; });
      function st_player(civ){ return civ.id; }
      var host=document.getElementById('map3dHost'); var labels=host&&host.shadowRoot?host.shadowRoot.querySelectorAll('.clabel').length:-1;
      return {fogInfo:fi, tiles:s.tiles.length, seen:seen, vis:vis, visCities:visCities, labels:labels};})()""")
    print('3D fog/perf info:', json.dumps(info, ensure_ascii=False))
    fi = info['fogInfo']
    check(fi.get('on') is True, '3D fog overlay is active when game has fog')
    check(fi.get('unseen') == info['tiles'] - info['seen'], '3D unseen tile count matches 2D fog data')
    check(fi.get('seenOnly') == info['seen'] - info['vis'], '3D seen-but-not-visible tile count matches 2D fog data')
    check(info['labels'] == info['visCities'], '3D city labels match 2D visibility rule (' + str(info['labels']) + '/' + str(info['visCities']) + ')')

    rebuild_ms = b.eval("(function(){var t0=performance.now(); LC.Map3D.close(); LC.Map3D.open(); return Math.round(performance.now()-t0);})()")
    print('80x56 3D full rebuild ms:', rebuild_ms)
    check(isinstance(rebuild_ms, (int, float)) and rebuild_ms < 900, '80x56 3D rebuild under 900ms (measured ' + str(rebuild_ms) + 'ms)')

    b.eval("(function(){window.__fpsN=0; window.__fpsT0=performance.now(); window.__fpsDone=0; (function loop(){ window.__fpsN++; if (performance.now()-window.__fpsT0 < 2000) requestAnimationFrame(loop); else window.__fpsDone=1; })(); return true;})()")
    time.sleep(2.6)
    fps = b.eval("(function(){var d=performance.now()-window.__fpsT0; return {frames:window.__fpsN, done:!!window.__fpsDone, avgMs: window.__fpsN? Math.round(d/window.__fpsN*10)/10 : -1};})()")
    print('80x56 3D rAF over 2s:', json.dumps(fps))
    check(fps.get('done') and fps.get('frames', 0) >= 20, '80x56 3D renders at least 10 fps in headless probe (' + str(fps.get('frames')) + ' frames / 2s)')
finally:
    b.close()

print('3D FOG/PERF PROBE: %d failures' % len(fails))
sys.exit(1 if fails else 0)
