# -*- coding: utf-8 -*-
"""0.7.13 回归（针对用户实玩反馈）：
- 3D 里可达格高亮画在树/地形之上（onTop，不再“看不见该点哪”）
- 3D 下 2D 悬停提示不出现在 3D 画面上（不再在国都上弹“未探明”）
- 点兵棋带 4px 手抖也选中；真实悬停后再点击目标格 ⇢ 军团移动
"""
import sys, time, urllib.parse
sys.path.insert(0, 'tests')
from cdp import Browser

URL = 'file:///D:/game/' + urllib.parse.quote('王冠与山河.html')
fails = []
def check(cond, name, extra=''):
    print(('PASS - ' if cond else 'FAIL - ') + name + ((' | ' + str(extra)) if (not cond and extra) else ''))
    if not cond: fails.append(name)

b = Browser(port=9611, profile=r'D:\game\tests\edge-3dclick-0713')
def wheel(x, y, dy):
    b.send('Input.dispatchMouseEvent', {'type': 'mouseWheel', 'x': x, 'y': y, 'deltaX': 0, 'deltaY': dy})
def mv(x, y, buttons=0):
    b.send('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': x, 'y': y, 'buttons': buttons})
def click_xy(x, y, jitter=(0, 0)):
    b.send('Input.dispatchMouseEvent', {'type': 'mousePressed', 'x': x, 'y': y, 'button': 'left', 'buttons': 1, 'clickCount': 1})
    time.sleep(0.05)
    if jitter != (0, 0):
        mv(x + jitter[0], y + jitter[1], 1); time.sleep(0.02)
    b.send('Input.dispatchMouseEvent', {'type': 'mouseReleased', 'x': x + jitter[0], 'y': y + jitter[1], 'button': 'left', 'buttons': 0, 'clickCount': 1})
    time.sleep(0.5)
def click_sel(sel, wait=0.35):
    pos = b.eval("""(function(){ var el=document.querySelector(%s); if(!el) return null; var r=el.getBoundingClientRect(); return r.width>0 ? [r.left+r.width/2, r.top+r.height/2] : null; })()""" % repr(sel))
    if not pos: return False
    b.send('Input.dispatchMouseEvent', {'type': 'mousePressed', 'x': pos[0], 'y': pos[1], 'button': 'left', 'buttons': 1, 'clickCount': 1})
    time.sleep(0.05)
    b.send('Input.dispatchMouseEvent', {'type': 'mouseReleased', 'x': pos[0], 'y': pos[1], 'button': 'left', 'buttons': 0, 'clickCount': 1})
    time.sleep(wait)
    return True

try:
    b.navigate(URL, wait=2.2)
    b.click('.nation-card'); time.sleep(1.0)
    if b.eval("!!document.querySelector('[data-action=\"guide-close\"]')"):
        click_sel('[data-action="guide-close"]'); time.sleep(0.4)

    # 像用户一样：在 2D 里对着军团滚轮放大 → 自动进 3D（镜头就对着军团）
    # 把 2D 视野也切到该军团，否则放大后自动进 3D 的镜头中心可能偏离军团
    b.eval("""(function(){ var s=LC.state, c=s.civs[s.playerCiv], a=s.armies.filter(function(x){return x.owner===c.id;})[0]; if (a && LC.Render.centerOnTile) LC.Render.centerOnTile(a.tile); })()""")
    time.sleep(0.35)
    cap = b.eval("""(function(){ var s=LC.state, c=s.civs[s.playerCiv], a=s.armies.filter(function(x){return x.owner===c.id;})[0];
      if (!a) return null; var p = LC.Render.tileScreenPos ? LC.Render.tileScreenPos(a.tile) : null; var r = document.getElementById('mapCanvas').getBoundingClientRect();
      return p ? [r.left + p.x, r.top + p.y, a.tile] : null; })()""")
    if cap:
        for k in range(30):
            wheel(cap[0], cap[1], -120); time.sleep(0.28)
            if b.eval("!!(LC.Map3D && LC.Map3D.active)"): break
    time.sleep(3.0)
    check(b.eval("!!(LC.Map3D && LC.Map3D.active)"), 'wheel-zoom near the army auto-enters 3D', bool(cap))

    # 0.7.18 城内驻军显示为城上圆牌：找圆牌屏幕位置；若不可点就左键拖地图把它拖到可点区域
    def garrison_pt():
        t0 = time.time()
        while time.time() - t0 < 9:
            inf = b.eval("LC.Map3D._garrisonInfo ? LC.Map3D._garrisonInfo() : null") or []
            tile = b.eval("(function(){var s=LC.state,c=s.civs[s.playerCiv],a=s.armies.filter(function(x){return x.owner===c.id;})[0]; return a?a.tile:-1;})()")
            for g in inf:
                if g.get('tile') != tile or not g.get('visible'): continue
                sx, sy = g['x'], g['y']
                ok = b.eval("""(function(x,y){ var host=document.getElementById('map3dHost'); return document.elementFromPoint(x,y)===host && x>60 && x<window.innerWidth-350 && y>150 && y<window.innerHeight-5; })(%s,%s)""" % (sx, sy))
                if ok: return (sx, sy)
            time.sleep(0.3)
        return None
    pt = garrison_pt()
    for _ in range(6):
        if pt: break
        inf = b.eval("LC.Map3D._garrisonInfo ? LC.Map3D._garrisonInfo() : null") or []
        tile = b.eval("(function(){var s=LC.state,c=s.civs[s.playerCiv],a=s.armies.filter(function(x){return x.owner===c.id;})[0]; return a?a.tile:-1;})()")
        scr = [g for g in inf if g.get('tile') == tile and g.get('visible')]
        if not scr: continue
        sx, sy = scr[0]['x'], scr[0]['y']
        dx = max(-400, min(400, (620 - sx) * 0.8)); dy = max(-300, min(300, (430 - sy) * 0.8))
        if abs(dx) < 10 and abs(dy) < 10: dx = 60
        mv(620, 430); b.send('Input.dispatchMouseEvent', {'type': 'mousePressed', 'x': 620, 'y': 430, 'button': 'left', 'buttons': 1, 'clickCount': 1})
        for k in range(1, 7):
            mv(620 + dx * k / 6, 430 + dy * k / 6, 1); time.sleep(0.02)
        b.send('Input.dispatchMouseEvent', {'type': 'mouseReleased', 'x': 620 + dx, 'y': 430 + dy, 'button': 'left', 'buttons': 0, 'clickCount': 1})
        time.sleep(0.6)
        pt = garrison_pt()
    check(pt is not None, 'garrison card is on screen and clickable', pt)
    if not pt:
        raise SystemExit(1)

    # 1) 普通点击选中 → 高亮画在最上层
    click_xy(pt[0], pt[1])
    sel = b.eval("LC.UI.selArmy")
    hl = b.eval("LC.Map3D._hlInfo ? LC.Map3D._hlInfo() : null")
    check(bool(sel), 'clicking the garrison card selects the army', sel)
    check(bool(hl) and hl.get('reach', 0) >= 2, 'reachable-tile highlight exists after selecting', hl)
    check(bool(hl) and hl.get('onTop') is True, 'reachable highlight & selection ring draw on top of terrain/trees (depthTest off)', hl)

    # 2) 3D 里移动鼠标 → 2D 的 hoverTip 不应出现（假“未探明”）
    mv(pt[0] + 30, pt[1] + 15); time.sleep(0.35)
    tip = b.eval("(function(){ var t=document.getElementById('hoverTip'); if(!t) return 'no-tip'; var cs=getComputedStyle(t); return cs.display + '|' + (t.className||''); })()")
    check(tip.startswith('none'), '2D hover tooltip is hidden in 3D (no fake 未探明)', tip)

    # 3) 带 4px 手抖的点击也能选中
    b.eval("LC.UI.deselectArmy()"); time.sleep(0.3)
    pt = garrison_pt() or pt
    click_xy(pt[0], pt[1], (3, 3))
    check(bool(b.eval("LC.UI.selArmy")), 'a click with 4px hand jitter still selects the army', b.eval("LC.UI.selArmy"))
    if not b.eval("LC.UI.selArmy"):
        click_xy(pt[0], pt[1])

    # 4) 悬停在可达格 → 路径线出现；真实移到目标再点 → 军团移动
    pt2 = b.eval("""(function(){
      var reach = LC.UI.reach || {}, host = document.getElementById('map3dHost');
      for (var y = 150; y < window.innerHeight - 20; y += 10) for (var x = 60; x < window.innerWidth - 350; x += 10) {
        if (document.elementFromPoint(x, y) !== host) continue;
        var idx = LC.Map3D._pickAt(x, y);
        if (idx >= 0 && reach[idx] && !reach[idx].attack && idx !== LC.UI.selTile) return [x, y, idx];
      }
      return null; })()""")
    check(pt2 is not None, 'found a reachable non-attack tile on screen', pt2)
    if pt2:
        mv(pt2[0], pt2[1]); time.sleep(0.4)
        hl2 = b.eval("LC.Map3D._hlInfo()")
        check(bool(hl2) and hl2.get('pathVisible') is True, 'hover path preview line appears on a reachable tile', hl2)
        # 用「已选军团的 id」追踪（移动后若合并，id 会变；selArmy 也可能变 null，这里看军团自身的 tile 变化）
        a0 = b.eval("(function(){ var a=LC.Game.getArmy(LC.state, LC.UI.selArmy); return a ? {id:a.id, tile:a.tile, mp:a.mp} : null; })()")
        click_xy(pt2[0], pt2[1])
        a1 = b.eval("(function(){ var a=LC.Game.getArmy(LC.state, %s); return a ? {id:a.id, tile:a.tile, mp:a.mp} : null; })()" % repr(a0['id'] if a0 else ''))
        stt = b.eval("({selArmy: LC.UI.selArmy, selTile: LC.UI.selTile, armies: LC.state.armies.filter(function(a){return a.owner===LC.state.playerCiv;}).map(function(a){return {id:a.id, tile:a.tile, mp:a.mp};})})")
        print('   [move diag] before', a0, 'after(by id)', a1, 'state', stt)
        check(a0 is not None and a1 is not None and a1['tile'] != a0['tile'], 'mouse move to a gold tile then click moves the army', (a0, a1))
    err = b.eval("document.getElementById('errlog').textContent") or ''
    check(not err.strip(), 'no JS runtime error', err[:300])
finally:
    try: b.close()
    except Exception as e: print('close', e)

print('=' * 40)
if fails:
    print('3DCLICK FAILURES:', len(fails))
    for f in fails: print(' -', f)
    sys.exit(1)
print('3DCLICK ALL PASSED')
