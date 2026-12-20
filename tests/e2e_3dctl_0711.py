# -*- coding: utf-8 -*-
"""0.7.11 回归：主 2D 地图滚轮放大自动进 3D；3D 左键拖=平移、右键拖=旋转、滚轮=缩放；3D 雾为羊皮纸整块覆盖（不漏山）；关掉 3D 后放大不立刻弹回。"""
import sys, time, urllib.parse
sys.path.insert(0, 'tests')
from cdp import Browser

URL = 'file:///D:/game/' + urllib.parse.quote('王冠与山河.html')
fails = []
def check(cond, name, extra=''):
    print(('PASS - ' if cond else 'FAIL - ') + name + ((' | ' + str(extra)) if (not cond and extra) else ''))
    if not cond: fails.append(name)

b = Browser(port=9561, profile=r'D:\game\tests\edge-3dctl-0711')
def wheel(x, y, dy):
    b.send('Input.dispatchMouseEvent', {'type': 'mouseWheel', 'x': x, 'y': y, 'deltaX': 0, 'deltaY': dy})
def drag(x0, y0, x1, y1, button, steps=8):
    buttons = 1 if button == 'left' else 2
    b.send('Input.dispatchMouseEvent', {'type': 'mousePressed', 'x': x0, 'y': y0, 'button': button, 'buttons': buttons, 'clickCount': 1})
    for k in range(1, steps + 1):
        b.send('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': x0 + (x1 - x0) * k / steps, 'y': y0 + (y1 - y0) * k / steps, 'button': button, 'buttons': buttons})
        time.sleep(0.02)
    b.send('Input.dispatchMouseEvent', {'type': 'mouseReleased', 'x': x1, 'y': y1, 'button': button, 'buttons': 0, 'clickCount': 1})
    time.sleep(0.35)
def camdist(c):
    p, t = c['p'], c['t']
    return sum((p[i] - t[i]) ** 2 for i in range(3)) ** 0.5
def maxdiff(a, b):
    return max(abs(a[i] - b[i]) for i in range(3))

try:
    b.navigate(URL, wait=2.4)
    b.click('.nation-card'); time.sleep(1.0)
    if b.eval("!!document.querySelector('[data-action=\"guide-close\"]')"):
        b.click('[data-action="guide-close"]'); time.sleep(0.4)

    # 1) 主 2D 地图滚轮放大 → 自动进 3D
    for k in range(22):
        wheel(500, 450, -120); time.sleep(0.32)
        if b.eval("!!(LC.Map3D && LC.Map3D.active)"): break
    time.sleep(2.6)
    st = b.eval("({active: !!(LC.Map3D && LC.Map3D.active), zoom: LC.Render.zoom, btn: (document.querySelector('[data-action=\"toggle-3d\"]')||{}).textContent})")
    check(bool(st['active']), 'wheel-zoom on main 2D map auto-enters 3D (>=2.75x)', st)
    check(st['btn'] == '2D', '3D button label flips to 2D after auto-enter', st)

    fi = b.eval("LC.Map3D._fogInfo || null")
    check(bool(fi) and fi.get('on') is True, '3D fog layer is enabled', fi)
    check(bool(fi) and fi.get('unseen', 0) > 100, '3D fog covers unexplored tiles', fi)
    check(bool(fi) and 'top' in fi and fi['top'] > 2, '3D fog sheet lifted above terrain/features (no mountain leak)', fi)

    # 2) 左键拖 = 平移（target 跟着动、距离不变）
    c0 = b.eval("LC.Map3D._getCam()")
    drag(700, 450, 850, 520, 'left')
    c1 = b.eval("LC.Map3D._getCam()")
    check(maxdiff(c0['t'], c1['t']) > 0.5, 'left-drag pans the map (camera target moves)', (round(maxdiff(c0['t'], c1['t']), 2), round(maxdiff(c0['p'], c1['p']), 2)))
    check(abs(camdist(c1) - camdist(c0)) < max(1.0, camdist(c0) * 0.02), 'left-drag does not zoom', (round(camdist(c0), 2), round(camdist(c1), 2)))

    # 3) 右键拖 = 旋转（相机环绕，距离不变）
    c2 = b.eval("LC.Map3D._getCam()")
    drag(700, 450, 850, 500, 'right')
    c3 = b.eval("LC.Map3D._getCam()")
    check(maxdiff(c2['p'], c3['p']) > 2 and maxdiff(c2['t'], c3['t']) < maxdiff(c2['p'], c3['p']) * 0.5, 'right-drag rotates/orbits the camera (target mostly stays)', (round(maxdiff(c2['p'], c3['p']), 2), round(maxdiff(c2['t'], c3['t']), 2)))
    check(abs(camdist(c3) - camdist(c2)) < max(1.0, camdist(c2) * 0.02), 'right-drag does not zoom', (round(camdist(c2), 2), round(camdist(c3), 2)))

    # 4) 滚轮 = 缩放（距离变小）
    c4 = b.eval("LC.Map3D._getCam()")
    for k in range(3):
        wheel(700, 450, -240); time.sleep(0.2)
    c5 = b.eval("LC.Map3D._getCam()")
    check(camdist(c5) < camdist(c4) * 0.97, 'wheel zooms the 3D camera', (round(camdist(c4), 2), round(camdist(c5), 2)))

    # 5) 关掉 3D 后放大不立刻弹回；缩到 2.2 以下再放大才重新自动进入
    b.click('[data-action="toggle-3d"]'); time.sleep(0.6)
    check(not b.eval("!!(LC.Map3D && LC.Map3D.active)"), 'clicking 2D closes the 3D overlay')
    wheel(500, 450, -120); time.sleep(0.6)
    check(not b.eval("!!(LC.Map3D && LC.Map3D.active)"), 'zooming in right after closing does not instantly re-open 3D')
    for k in range(14):
        wheel(500, 450, 120); time.sleep(0.12)
        if b.eval("LC.Render.zoom < 2.1"): break
    for k in range(26):
        wheel(500, 450, -120); time.sleep(0.22)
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
