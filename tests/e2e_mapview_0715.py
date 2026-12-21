# -*- coding: utf-8 -*-
"""0.7.15 MapView 回归：2D/3D 共用一套语义输入路由（点选/悬停），同一时刻只激活一个视图。"""
import sys, time, urllib.parse
sys.path.insert(0, 'tests')
from cdp import Browser

URL = 'file:///D:/game/' + urllib.parse.quote('王冠与山河.html')
fails = []
def check(cond, name, extra=''):
    print(('PASS - ' if cond else 'FAIL - ') + name + ((' | ' + str(extra)) if (not cond and extra) else ''))
    if not cond: fails.append(name)
def click(x, y):
    for typ in ('mousePressed', 'mouseReleased'):
        b.send('Input.dispatchMouseEvent', {'type': typ, 'x': x, 'y': y, 'button': 'left', 'clickCount': 1})
    time.sleep(0.35)
def move(x, y):
    b.send('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': x, 'y': y})
    time.sleep(0.2)

b = Browser(port=9621, profile=r'D:\game\tests\edge-mapview-0715')
try:
    b.navigate(URL, wait=1.8)
    b.eval("(function(){var s=LC.Game.newGame('mv-0715'); LC.Game.beginGame(s,0); LC.state=s; LC.UI.afterNewGame(true); LC.UI.render(); return true;})()")
    time.sleep(0.4)
    check(b.eval("!!LC.MapView && !!LC.MapView.views['2d'] && LC.MapView.name()==='2d'"), 'MapView 已加载，2D 视图已注册且为当前视图')

    # 2D 点选（真实鼠标）：把己方军团居中后点它的格子
    tile = b.eval("""(function(){
      var s=LC.state, c=s.civs[s.playerCiv];
      var a=s.armies.filter(function(x){return x.owner===c.id && !x.settler;})[0] || s.armies.filter(function(x){return x.owner===c.id;})[0];
      LC.Render.centerOnTile(a.tile); return a.tile;
    })()""")
    time.sleep(0.5)
    pos = b.eval("(function(){var sp=LC.Render.tileScreenPos(%d); var r=document.getElementById('mapCanvas').getBoundingClientRect(); return [r.left+sp.x, r.top+sp.y];})()" % tile)
    click(pos[0], pos[1])
    sel = b.eval("LC.UI.selArmy")
    check(bool(sel), '2D 视图：点军团格子选中（走 MapView）', sel)

    # 2D 悬停：经 MapView 分发到 2D → hoverTile 更新、提示条可见
    hv = b.eval("""(function(){var s=LC.state,c=s.civs[s.playerCiv],G=LC.Game,UI=LC.UI;
      var a=UI.selArmy?G.getArmy(s,UI.selArmy):null; if(!a) return {mv:-1};
      var reach=UI.reach||{}; var mv=-1; Object.keys(reach).forEach(function(k){ if(mv<0 && !reach[k].attack) mv=Number(k); });
      if(mv<0) return {mv:-1}; var sp=LC.Render.tileScreenPos(mv); var r=document.getElementById('mapCanvas').getBoundingClientRect(); return {mv:mv,x:r.left+sp.x,y:r.top+sp.y};})()""")
    if hv.get('mv', -1) >= 0:
        move(hv['x'], hv['y'])
        cur = b.eval("LC.UI.hoverTile")
        check(cur == hv['mv'], '2D 视图：鼠标悬停经 MapView 更新 hoverTile', (cur, hv['mv']))
        check(b.eval("document.getElementById('hoverTip').classList.contains('hidden')") is False, '2D 视图：悬停提示条可见')

    # 打开 3D：MapView 切到 3D 视图
    b.click('[data-action="toggle-3d"]'); time.sleep(3.5)
    check(b.eval("!!(LC.Map3D && LC.Map3D.active) && LC.MapView.name()==='3d' && !!LC.MapView.views['3d']"), 'MapView 切到 3D 视图（3D 打开后 name=3d 且 3D 视图已注册）')
    check(b.eval("LC.MapView.view() === LC.MapView.views['3d'] && LC.MapView.pick(700, 450) !== undefined"), 'MapView.pick 走当前激活的 3D 视图')

    # 关 3D：MapView 回到 2D
    b.click('[data-action="toggle-3d"]'); time.sleep(0.5)
    check(b.eval("!(LC.Map3D && LC.Map3D.active) && LC.MapView.name()==='2d' && LC.MapView.view() === LC.MapView.views['2d']"), '关闭 3D 后 MapView 回到 2D 视图')

    err = b.eval("document.getElementById('errlog').textContent") or ''
    check(not err.strip(), 'no JS runtime error', err[:300])
finally:
    try: b.close()
    except Exception as e: print('close', e)

print('=' * 40)
if fails:
    print('MAPVIEW FAILURES:', len(fails))
    for f in fails: print(' -', f)
    sys.exit(1)
print('MAPVIEW ALL PASSED')
