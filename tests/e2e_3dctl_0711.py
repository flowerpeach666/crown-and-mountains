# -*- coding: utf-8 -*-
"""0.7.12 回归：3D 左键拖平移 / Shift+左键拖旋转 / 滚轮缩放 / 右键拖不动镜头；3D 点兵棋选中 → 可达格高亮+选中环；
3D 迷雾信息（纸面浮雕+已探明暖灰罩）；主 2D 滚轮放大 >=2.75 自动进 3D、关后不立刻弹回、缩到 <2.1 再放大可再进。"""
import sys, time, urllib.parse
sys.path.insert(0, 'tests')
from cdp import Browser

URL = 'file:///D:/game/' + urllib.parse.quote('王冠与山河.html')
fails = []
def check(cond, name, extra=''):
    print(('PASS - ' if cond else 'FAIL - ') + name + ((' | ' + str(extra)) if (not cond and extra) else ''))
    if not cond: fails.append(name)

b = Browser(port=9561, profile=r'D:\game\tests\edge-3dctl-0712')
def wheel(x, y, dy):
    b.send('Input.dispatchMouseEvent', {'type': 'mouseWheel', 'x': x, 'y': y, 'deltaX': 0, 'deltaY': dy})
def drag(x0, y0, x1, y1, button='left', mods=0, steps=8):
    buttons = 1 if button == 'left' else 2
    b.send('Input.dispatchMouseEvent', {'type': 'mousePressed', 'x': x0, 'y': y0, 'button': button, 'buttons': buttons, 'clickCount': 1, 'modifiers': mods})
    for k in range(1, steps + 1):
        b.send('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': x0 + (x1 - x0) * k / steps, 'y': y0 + (y1 - y0) * k / steps, 'button': button, 'buttons': buttons, 'modifiers': mods})
        time.sleep(0.02)
    b.send('Input.dispatchMouseEvent', {'type': 'mouseReleased', 'x': x1, 'y': y1, 'button': button, 'buttons': 0, 'clickCount': 1, 'modifiers': mods})
    time.sleep(0.4)
def click_xy(x, y):
    b.send('Input.dispatchMouseEvent', {'type': 'mousePressed', 'x': x, 'y': y, 'button': 'left', 'buttons': 1, 'clickCount': 1})
    time.sleep(0.05)
    b.send('Input.dispatchMouseEvent', {'type': 'mouseReleased', 'x': x, 'y': y, 'button': 'left', 'buttons': 0, 'clickCount': 1})
    time.sleep(0.5)
def camdist(c):
    p, t = c['p'], c['t']
    return sum((p[i] - t[i]) ** 2 for i in range(3)) ** 0.5
def maxdiff(a, b):
    return max(abs(a[i] - b[i]) for i in range(3))

def wait_card(wait_s=9.0):
    t0 = time.time(); inf = None
    tile = b.eval("(function(){var s=LC.state,c=s.civs[s.playerCiv],a=s.armies.filter(function(x){return x.owner===c.id;})[0]; return a?a.tile:-1;})()")
    while time.time() - t0 < wait_s:
        inf = b.eval("LC.Map3D._garrisonInfo ? LC.Map3D._garrisonInfo() : null")
        if inf:
            for g in inf:
                if g.get('tile') == tile and g.get('visible'): return inf, tile
        time.sleep(0.35)
    return inf or [], tile
def card_clickable():
    inf, tile = wait_card()
    for g in inf:
        if g.get('tile') != tile or not g.get('visible'): continue
        sx, sy = g['x'], g['y']
        ok = b.eval("""(function(x, y){
          var host = document.getElementById('map3dHost');
          return document.elementFromPoint(x, y) === host && x > 60 && x < window.innerWidth - 350 && y > 150 && y < window.innerHeight - 5;
        })(%s, %s)""" % (sx, sy))
        return (sx, sy) if ok else None
    return None
def ensure_card():
    """反复把守军圆牌拖到可点区域（左键拖平移地图）直到能点，返回屏幕坐标。"""
    for attempt in range(8):
        pt = card_clickable()
        if pt is not None:
            return pt
        inf, tile = wait_card()
        scr = [g for g in inf if g.get('tile') == tile and g.get('visible')]
        if not scr:
            continue
        sx, sy = scr[0]['x'], scr[0]['y']
        w, h = b.eval("[window.innerWidth, window.innerHeight]")
        inwin = (-60 < sx < w + 60) and (-60 < sy < h + 60)
        if not inwin:
            b.click('[data-action="toggle-3d"]'); time.sleep(0.7)
            b.click('[data-action="toggle-3d"]'); time.sleep(3.8)
            continue
        # 目标：把兵棋拖到地图区中部 (620, 430)
        dx = 620 - sx; dy = 430 - sy
        dx = max(-420, min(420, dx * 0.85)); dy = max(-320, min(320, dy * 0.85))
        if abs(dx) < 8 and abs(dy) < 8:
            dx = 60; dy = 0
        drag(620, 430, 620 + dx, 430 + dy, 'left', 0, 6)
        time.sleep(0.8)
    return None
def settle_cam(max_s=4.0):
    """等相机缓动停稳：连续两次读数差 <0.01 或超时。"""
    t0 = time.time(); prev = b.eval("LC.Map3D._getCam()")
    while time.time() - t0 < max_s:
        time.sleep(0.15)
        cur = b.eval("LC.Map3D._getCam()")
        if max(abs(cur['p'][i] - prev['p'][i]) for i in range(3)) < 0.01 and max(abs(cur['t'][i] - prev['t'][i]) for i in range(3)) < 0.01:
            return cur
        prev = cur
    return prev

try:
    b.navigate(URL, wait=2.4)
    b.click('.nation-card'); time.sleep(1.0)
    if b.eval("!!document.querySelector('[data-action=\"guide-close\"]')"):
        b.click('[data-action="guide-close"]'); time.sleep(0.4)

    # 0.7.15 测试加固（B-010）：把 3D 首次镜头固定对准首个己方军团，避免随机开局下兵棋落在
    # 不可点区域导致“chess not clickable”偶发；选择/高亮/控镜断言本身不变。
    b.eval("""(function(){var s=LC.state; if(!s) return -1; var c=s.civs[s.playerCiv]; var a=s.armies.filter(function(x){return x.owner===c.id;})[0]; if(!a) return -1; LC.Map3D._focusTile=a.tile; LC.Map3D._focusZoom=2.6; return a.tile;})()""")

    # 1) 进入 3D（按钮 → 全景机位）
    b.click('[data-action="toggle-3d"]'); time.sleep(4.0)
    st = b.eval("({active: !!(LC.Map3D && LC.Map3D.active), btn: (document.querySelector('[data-action=\"toggle-3d\"]')||{}).textContent})")
    check(bool(st['active']), '3D button enters 3D map', st)
    check(st['btn'] == '2D', 'button flips to 2D in 3D mode', st)
    check(b.eval("document.body.classList.contains('mode3d')"), 'body.mode3d is set in 3D mode')
    check(b.eval("getComputedStyle(document.getElementById('guideCard')).display") == 'none', 'opening guide card is hidden in 3D mode')

    # 2) 3D 迷雾信息（未探明=纸面浮雕；已探明无视野=暖灰罩）
    fi = b.eval("LC.Map3D._fogInfo || null")
    check(bool(fi) and fi.get('on') is True, '3D fog layer is enabled', fi)
    check(bool(fi) and fi.get('unseen', 0) > 100, '3D fog reports unexplored tiles', fi)
    check(bool(fi) and 'top' in fi and fi['top'] >= 0, 'seen-only fade cover exists (top set)', fi)

    # 3) 0.7.18 城内驻军显示为城上圆牌：点圆牌选中 → 可达格高亮 + 选中环（不在可点区域就左键拖地图把它拖到中间）
    pt = ensure_card()
    check(pt is not None, 'garrison card is visible & clickable in the 3D viewport', pt)
    if pt is not None:
        click_xy(pt[0], pt[1])
        sel = b.eval("LC.UI.selArmy")
        hl = b.eval("LC.Map3D._hlInfo ? LC.Map3D._hlInfo() : null")
        check(bool(sel), 'clicking the garrison card selects the army', sel)
        check(bool(hl) and hl.get('reach', 0) >= 2, '3D shows reachable-tile highlight after selecting an army', hl)
        check(bool(hl) and hl.get('selVisible') is True, '3D shows selection ring after selecting an army', hl)
    else:
        check(False, 'clicking the garrison card selects the army', 'card not clickable')
        check(False, '3D shows reachable-tile highlight after selecting an army', 'card not clickable')
        check(False, '3D shows selection ring after selecting an army', 'card not clickable')

    # 4) 左键拖 = 平移；右键拖 = 不动镜头；Shift+左键拖 = 旋转；滚轮 = 缩放
    time.sleep(0.6)
    c0 = b.eval("LC.Map3D._getCam()")
    drag(700, 450, 850, 520, 'left')
    time.sleep(0.8)
    c1 = b.eval("LC.Map3D._getCam()")
    check(maxdiff(c0['t'], c1['t']) > 0.5, 'left-drag pans the map (camera target moves)', (round(maxdiff(c0['t'], c1['t']), 2), round(maxdiff(c0['p'], c1['p']), 2)))
    check(abs(camdist(c1) - camdist(c0)) < max(1.0, camdist(c0) * 0.02), 'left-drag does not zoom', (round(camdist(c0), 2), round(camdist(c1), 2)))
    c1s = settle_cam()
    drag(700, 450, 850, 500, 'right')
    c2 = settle_cam()
    c1 = c1s
    # 右键拖后允许相机缓动余量（≤0.6 且远小于左键拖的平移量 4~6），关键是它不产生平移/旋转
    _panAmt = maxdiff(c0['t'], c1['t'])
    check(maxdiff(c1['p'], c2['p']) < max(0.6, _panAmt * 0.2) and maxdiff(c1['t'], c2['t']) < max(0.6, _panAmt * 0.2), 'right-drag does not move the camera', (round(maxdiff(c1['p'], c2['p']), 2), round(maxdiff(c1['t'], c2['t']), 2), 'panAmt', round(_panAmt, 2)))
    drag(700, 450, 850, 500, 'left', 8)
    c3 = settle_cam()
    check(maxdiff(c2['p'], c3['p']) > 2 and maxdiff(c2['t'], c3['t']) < maxdiff(c2['p'], c3['p']) * 0.5, 'Shift+left-drag rotates/orbits the camera', (round(maxdiff(c2['p'], c3['p']), 2), round(maxdiff(c2['t'], c3['t']), 2)))
    check(abs(camdist(c3) - camdist(c2)) < max(1.0, camdist(c2) * 0.02), 'Shift+left-drag does not zoom', (round(camdist(c2), 2), round(camdist(c3), 2)))
    for k in range(3):
        wheel(700, 450, -240); time.sleep(0.2)
    time.sleep(0.5)
    c4 = b.eval("LC.Map3D._getCam()")
    check(camdist(c4) < camdist(c3) * 0.97, 'wheel zooms the 3D camera', (round(camdist(c3), 2), round(camdist(c4), 2)))

    # 5) 关掉 3D 回 2D；主 2D 滚轮放大到 >=2.75 自动进 3D；关后不立刻弹回；缩到 <2.1 再放大可再进
    b.click('[data-action="toggle-3d"]'); time.sleep(0.6)
    check(not b.eval("!!(LC.Map3D && LC.Map3D.active)"), 'clicking 2D closes the 3D overlay')
    check(not b.eval("document.body.classList.contains('mode3d')"), 'body.mode3d is removed after closing 3D')
    for k in range(22):
        wheel(500, 450, -120); time.sleep(0.3)
        if b.eval("!!(LC.Map3D && LC.Map3D.active)"): break
    time.sleep(2.2)
    check(b.eval("!!(LC.Map3D && LC.Map3D.active)"), 'wheel-zoom on main 2D map auto-enters 3D (>=2.75x)', b.eval("LC.Render.zoom"))
    check(b.eval("(document.querySelector('[data-action=\"toggle-3d\"]')||{}).textContent") == '2D', '3D button label flips to 2D after auto-enter')
    b.click('[data-action="toggle-3d"]'); time.sleep(0.6)
    wheel(500, 450, -120); time.sleep(0.7)
    check(not b.eval("!!(LC.Map3D && LC.Map3D.active)"), 'zooming in right after closing does not instantly re-open 3D')
    for k in range(14):
        wheel(500, 450, 120); time.sleep(0.12)
        if b.eval("LC.Render.zoom < 2.1"): break
    for k in range(26):
        wheel(500, 450, -120); time.sleep(0.2)
        if b.eval("!!(LC.Map3D && LC.Map3D.active)") or b.eval("LC.Render.zoom >= 3.7"): break
    time.sleep(0.8)
    check(b.eval("!!(LC.Map3D && LC.Map3D.active)"), 'after zooming back out (<2.1) and in again, auto-enter 3D works again', b.eval("LC.Render.zoom"))

    err = b.eval("document.getElementById('errlog').textContent") or ''
    check(not err.strip(), 'no JS runtime error', err[:300])
finally:
    try: b.close()
    except Exception as e: print('close', e)

print('=' * 40)
if fails:
    print('3DCTL FAILURES:', len(fails))
    for f in fails: print(' -', f)
    sys.exit(1)
print('3DCTL ALL PASSED')
