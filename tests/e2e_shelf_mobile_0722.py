# -*- coding: utf-8 -*-
"""0.7.22：2D 大陆架分层 + 手机/平板基础适配回归。"""
import os, sys, time, json, urllib.parse
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from cdp import Browser  # noqa: E402

SINGLE = 'file:///D:/game/' + urllib.parse.quote('王冠与山河.html')
fails = []


def check(cond, name, extra=''):
    if cond:
        print('PASS -', name, flush=True)
    else:
        print('FAIL -', name, extra, flush=True)
        fails.append(name)


def setup_game(b, seed):
    b.navigate(SINGLE, wait=1.8)
    return b.eval("""(function(){
      var s=LC.Game.newGame(%s); LC.Game.beginGame(s,0); LC.state=s; LC.UI.afterNewGame(true);
      var gd=document.querySelector('[data-action="guide-close"]'); if(gd) gd.click();
      return {seed:s.seed, cap:LC.Game.getCity(s, s.civs[s.playerCiv].capitalCityId).tile};
    })()""" % json.dumps(seed))


# ---------- 1) 大陆架分层 ----------
b = Browser(port=9640, profile=r'D:\game\tests\edge-shelf-0722')
try:
    setup_game(b, 'shelf-0722')
    time.sleep(0.3)
    info = b.eval("""(function(){
      var s=LC.state, R=LC.Render, sh=R._shelfInfo(s), tiles=[];
      for (var i=0;i<s.tiles.length && tiles.length<8;i++) { if (s.tiles[i].terrain==='ocean') { var c=R._shelfColorFor(s,i); if (c) tiles.push({i:i, c:c}); } }
      return {info:sh, samples:tiles};
    })()""")
    sh = (info or {}).get('info') or {}
    check((sh.get('shelf') or 0) > 0 and (sh.get('slope') or 0) > 0, '大陆架模式在离陆 1/2 格的深海生成分层色带', info)
    check((sh.get('deep') or 0) > 0, '离陆 3 格以上的深海保持原色', sh)
    check(any(t.get('c') == '#2b5b7c' for t in (info or {}).get('samples') or []), '离陆 1 格洋面取大陆架色 #2b5b7c', info)
    err = b.eval("document.getElementById('errlog').textContent") or ''
    check(not err.strip(), '大陆架：无 JS 运行错误', err[:300])
    b.screenshot(r'D:\game\shots\shelf_0722.png')
finally:
    try:
        b.close()
    except Exception as e:
        print('close shelf:', e)

# ---------- 2) 手机竖屏 390x844 ----------
b = Browser(port=9641, profile=r'D:\game\tests\edge-mobile-portrait-0722', size=(390, 844))
try:
    b.send('Emulation.setDeviceMetricsOverride', {'width': 390, 'height': 844, 'deviceScaleFactor': 1, 'mobile': True})
    st = setup_game(b, 'mobile-0722')
    time.sleep(0.3)
    base = b.eval("""(function(){
      return {w:window.innerWidth, h:window.innerHeight, side:!!LC.UI.sideCollapsed,
        sideVisible: (function(){var e=document.getElementById('side'); if(!e) return false; var r=e.getBoundingClientRect(); return r.width>0&&r.height>0;})(),
        outliner: (function(){var e=document.getElementById('outliner'); return !!(e && e.offsetWidth>0);})(),
        modesCollapsed: document.getElementById('mapModes').classList.contains('collapsed'),
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        endTurn: (function(){var e=document.getElementById('endTurn'); if(!e) return null; var r=e.getBoundingClientRect(); return {w:r.width,h:r.height,visible:r.width>0&&r.top>=0&&r.top<window.innerHeight};})(),
        toggle3d: (function(){var e=document.querySelector('[data-action="toggle-3d"]'); if(!e) return null; var r=e.getBoundingClientRect(); return {w:r.width,h:r.height};})()
      };
    })()""")
    check(base.get('w') == 390 and base.get('side') is True, '手机竖屏：初始侧栏收起（地图优先）', base)
    check(base.get('sideVisible') is False and base.get('outliner') is True, '手机竖屏：侧栏不遮地图，概览大纲显示', base)
    check(base.get('modesCollapsed') is True, '手机竖屏：地图模式栏默认折叠', base)
    check(base.get('overflow', 99) <= 2, '手机竖屏：无横向溢出', base)
    check(bool(base.get('endTurn')) and base['endTurn'].get('w', 0) > 0, '手机竖屏：结束本年按钮可见', base)
    # 选城 → 侧栏自动展开；再点顶栏侧栏开关收起
    opened = b.eval("""(function(){ LC.UI.handleMapClick(%s); return {side:LC.UI.sideCollapsed, city:LC.UI.selCity, army:LC.UI.selArmy, visible:(function(){var e=document.getElementById('side'); var r=e.getBoundingClientRect(); return r.width>0&&r.height>0;})()}; })()""" % json.dumps(st['cap']))
    time.sleep(0.35)
    check(opened.get('side') is False and (opened.get('city') is not None or opened.get('army') is not None) and opened.get('visible') is True, '手机竖屏：点选首都（城市/驻军）后侧栏自动展开', opened)
    head = b.eval("({tabRow:document.querySelectorAll('#tabs .tab').length, head:!!document.querySelector('#sideHead .side-title')})") or {}
    check(head.get('tabRow') == 0 and head.get('head'), '手机竖屏：抽屉无页签行，侧头/关闭在位', head)
    b.click('#sideToggle')
    time.sleep(0.35)
    closed = b.eval("({side:!!LC.UI.sideCollapsed, out:(function(){var e=document.getElementById('outliner'); return !!(e && e.offsetWidth>0);})()})")
    check(closed.get('side') is True and closed.get('out') is True, '手机竖屏：顶栏开关可收起侧栏并恢复概览', closed)
    b.screenshot(r'D:\game\shots\mobile_portrait_0722.png')
    err = b.eval("document.getElementById('errlog').textContent") or ''
    check(not err.strip(), '手机竖屏：无 JS 运行错误', err[:300])
finally:
    try:
        b.close()
    except Exception as e:
        print('close portrait:', e)

# ---------- 3) 手机横屏 844x390 ----------
b = Browser(port=9642, profile=r'D:\game\tests\edge-mobile-landscape-0722', size=(844, 390))
try:
    b.send('Emulation.setDeviceMetricsOverride', {'width': 844, 'height': 390, 'deviceScaleFactor': 1, 'mobile': True})
    setup_game(b, 'mobile-land-0722')
    time.sleep(0.3)
    land = b.eval("""(function(){
      var mapWrap=document.getElementById('mapWrap'), side=document.getElementById('side');
      var mr=mapWrap?mapWrap.getBoundingClientRect():null;
      return {w:window.innerWidth, h:window.innerHeight, side:!!LC.UI.sideCollapsed,
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        mapH: mr?mr.height:0, sideVisible: !!(side && side.getBoundingClientRect().width>0),
        modes: document.querySelectorAll('#mapModes .mm').length,
        topbar: (document.getElementById('topbar')||{}).offsetHeight||0};
    })()""")
    check(land.get('w') == 844 and land.get('side') is True, '手机横屏：初始侧栏收起', land)
    check(land.get('overflow', 99) <= 2, '手机横屏：无横向溢出', land)
    check(land.get('mapH', 0) >= 150, '手机横屏：地图仍有可用高度', land)
    check(land.get('modes') == 5, '手机横屏：地图模式栏 5 个模式仍在 DOM', land)
    b.screenshot(r'D:\game\shots\mobile_landscape_0722.png')
    err = b.eval("document.getElementById('errlog').textContent") or ''
    check(not err.strip(), '手机横屏：无 JS 运行错误', err[:300])
finally:
    try:
        b.close()
    except Exception as e:
        print('close landscape:', e)

print('=' * 40)
if fails:
    print('SHELF/MOBILE 0.7.22 FAILURES:', len(fails), '|', '; '.join(fails))
    sys.exit(1)
print('SHELF/MOBILE 0.7.22 E2E ALL PASSED')
