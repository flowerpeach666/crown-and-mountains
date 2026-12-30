# -*- coding: utf-8 -*-
"""0.7.18 守军圆牌回归：
- 城内有驻军时，3D 不再把兵棋摆到城外，而是在城上方显示一枚有厚度的圆形守军牌（一城一张，数字=城内驻军队数）。
- 圆牌显示的是全部守军：同城两支军团（拆分出来）只显示一张牌，数字为两队。
- 真实鼠标点圆牌 → 选中城内守军；再点金边目标格 → 军团真的移动；移动后圆牌仍在（另一支守军还在），数字变 1。
- 兵棋 GLB 不可用（低模回退）时，圆牌照常显示、可点、可指挥移动。
"""
import os
import sys
import time
import json
import urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from cdp import Browser  # noqa: E402

SINGLE = 'file:///D:/game/' + urllib.parse.quote('王冠与山河.html')
PORT = 9634
PROFILE = r'D:\game\tests\edge-garrison-0718'
fails = []


def check(cond, name, extra=''):
    if cond:
        print('PASS -', name, flush=True)
    else:
        print('FAIL -', name, extra, flush=True)
        fails.append(name)


def click_xy(b, x, y, wait=0.45):
    b.send('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': x, 'y': y})
    time.sleep(0.05)
    b.send('Input.dispatchMouseEvent', {'type': 'mousePressed', 'x': x, 'y': y, 'button': 'left', 'buttons': 1, 'clickCount': 1})
    time.sleep(0.06)
    b.send('Input.dispatchMouseEvent', {'type': 'mouseReleased', 'x': x, 'y': y, 'button': 'left', 'buttons': 0, 'clickCount': 1})
    time.sleep(wait)


def wheel(b, x, y, dy=-120, wait=0.14):
    b.send('Input.dispatchMouseEvent', {'type': 'mouseWheel', 'x': x, 'y': y, 'deltaX': 0, 'deltaY': dy})
    time.sleep(wait)


def setup_game(b, seed):
    b.navigate(SINGLE, wait=1.8)
    return b.eval("""(function(){
      var s=LC.Game.newGame(%s); LC.Game.beginGame(s,0); LC.state=s; LC.UI.afterNewGame(true); LC.UI.render();
      var c=s.civs[s.playerCiv], cap=LC.Game.getCity(s, c.capitalCityId);
      var a=s.armies.filter(function(x){ return x.owner===c.id; })[0];
      return a ? {armyId:a.id, armyTile:a.tile, capId:cap.id, capTile:cap.tile} : null;
    })()""" % json.dumps(seed))


def enter_3d_by_wheel(b, tile):
    b.eval("LC.Render.centerOnTile(%d)" % tile)
    time.sleep(0.35)
    pos = b.eval("""(function(){ var sp=LC.Render.tileScreenPos(%d), r=document.getElementById('mapCanvas').getBoundingClientRect();
      return [r.left+sp.x, r.top+sp.y]; })()""" % tile)
    for _ in range(50):
        wheel(b, pos[0], pos[1], -120, 0.14)
        if b.eval("!!(LC.Map3D && LC.Map3D.active)"):
            return True
    return False


def wait_card(b, tile, want=None, tries=60):
    for _ in range(tries):
        inf = b.eval("LC.Map3D._garrisonInfo ? LC.Map3D._garrisonInfo() : null") or []
        for c in inf:
            if c.get('tile') == tile and c.get('visible'):
                if want is None or int(c.get('count') or 0) == want:
                    return c
        time.sleep(0.3)
    return None


def card_clickable(b, c):
    return b.eval("""(function(x,y){ var host=document.getElementById('map3dHost');
      return document.elementFromPoint(x,y)===host && x>60 && x<window.innerWidth-60 && y>140 && y<window.innerHeight-5; })(%s,%s)""" % (c['x'], c['y']))


def reach_all_seen(b):
    return b.eval("""(function(){ var s=LC.state, c=s.civs[s.playerCiv], r=LC.UI.reach || {};
      var ks=Object.keys(r); return ks.length>0 && ks.every(function(k){ return LC.Game.hasSeen(s, c.id, Number(k)); }); })()""")


def find_target(b):
    return b.eval("""(function(){
      var s=LC.state, a=LC.Game.getArmy(s, LC.UI.selArmy), host=document.getElementById('map3dHost'), out=null;
      Object.keys(LC.UI.reach || {}).forEach(function(k){ if (out) return; var r=LC.UI.reach[k], ti=Number(k);
        if (!a || ti===a.tile || (r && r.attack)) return;
        var p=LC.Map3D._projTile(ti, 0.02); if (!p) return; var x=p[0], y=p[1];
        if (x<70 || x>window.innerWidth-60 || y<160 || y>window.innerHeight-10) return;
        if (document.elementFromPoint(x,y)!==host) return;
        if (LC.Map3D._pickAt(x,y)!==ti) return;
        out={ti:ti, x:x, y:y}; });
      return out; })()""")


b = Browser(port=PORT, profile=PROFILE)
try:
    # ============== 第一阶段：同城两支军团 → 一张牌（2 队）→ 点牌选中 → 点目标移动 ==============
    st = setup_game(b, 'garrison-0718')
    check(bool(st) and st['armyTile'] == st['capTile'], '初始军团在都城（会走守军圆牌路径）', st)
    split = b.eval("""(function(){
      var s=LC.state, c=s.civs[s.playerCiv], cap=LC.Game.getCity(s, c.capitalCityId);
      var a=s.armies.filter(function(x){ return x.owner===c.id; })[0]; if (!a) return {err:'no army'};
      if (a.divisions.length < 2) a.divisions.push(Object.assign({}, a.divisions[0]));
      LC.UI.splitArmy(a.id); LC.UI.render();
      var arr=LC.Game.armiesAt(s, cap.tile).filter(function(x){ return x.owner===c.id; }), divs=0;
      arr.forEach(function(x){ divs += (x.divisions||[]).length; });
      return {cap:cap.tile, n:arr.length, divs:divs, ids:arr.map(function(x){ return x.id; })};
    })()""")
    check(split.get('n', 0) >= 2 and split.get('divs') == 2, '构造同城两支军团（拆分后共 2 队）', split)
    cap = split.get('cap')

    ok3d = enter_3d_by_wheel(b, cap)
    check(ok3d, '2D 滚轮放大自动进入 3D')
    time.sleep(2.6)
    b.eval("(function(){var o=document.getElementById('outliner'); if(o) o.style.display='none'; return true;})()")
    card = wait_card(b, cap)
    check(bool(card) and card.get('count') == 2, '同城两支军团只显示一张城上圆牌，数字=2', card)
    check(b.eval("(LC.Map3D._chessInfo && LC.Map3D._chessInfo()) ? LC.Map3D._chessInfo().spots : -1") == 0,
          '城内驻军不再在城外（或城内）显示兵棋')
    if card:
        print('CLICKDBG', b.eval("(function(x,y){var e=document.elementFromPoint(x,y); var h=document.getElementById('map3dHost'); return {tag:e&&e.tagName,id:e&&e.id,cls:e&&String(e.className).slice(0,120),inHost:!!(e&&h&&h.contains(e)),w:innerWidth,iw:innerWidth};})(%s,%s)" % (card['x'], card['y'])))
        check(card_clickable(b, card), '圆牌在屏幕上可点', card)
        click_xy(b, card['x'], card['y'], 0.5)
        sel = b.eval("({army: LC.UI.selArmy, tile: LC.UI.selTile, tab: LC.UI.tab})")
        check(sel.get('army') in (split.get('ids') or []) and sel.get('tile') == cap and sel.get('tab') == 'army',
              '点圆牌选中城内的守军军团（不是点空地）', sel)
        check(reach_all_seen(b), '选中守军后金边可达格只包含已探明格')
        moved_id = sel.get('army')
        tgt = find_target(b)
        check(bool(tgt), '找到可点的金边目标格')
        if tgt:
            before = b.eval("(function(){var a=LC.Game.getArmy(LC.state, %s); return a?a.tile:null;})()" % json.dumps(moved_id))
            click_xy(b, tgt['x'], tgt['y'], 0.6)
            after = b.eval("(function(){var a=LC.Game.getArmy(LC.state, %s); return a?a.tile:null;})()" % json.dumps(moved_id))
            check(before == cap and after == tgt['ti'], '点圆牌选守军后点目标格，军团真的移动出城', (before, after, tgt))
            card2 = wait_card(b, cap, want=1, tries=40)
            check(bool(card2) and card2.get('count') == 1, '一支守军出城后，圆牌仍在且数字变 1（另一支还在城内）', card2)
            spots2 = b.eval("(LC.Map3D._chessInfo && LC.Map3D._chessInfo()) ? LC.Map3D._chessInfo().spots : -1")
            check(spots2 is not None and spots2 >= 1, '出城后的军团恢复显示为兵棋', spots2)

    err = b.eval("document.getElementById('errlog').textContent") or ''
    check(not err.strip(), '第一阶段无 JS 运行时错误', err[:300])

    # ============== 第二阶段：兵棋 GLB 不可用，守军圆牌仍正常显示/可点/可指挥 ==============
    st2 = setup_game(b, 'garrison-0718b')
    check(bool(st2) and st2['armyTile'] == st2['capTile'], '第二阶段：初始军团在都城', st2)
    b.eval("window.LCChessModels = null; window.__LCChessTpl = null;")
    ok3d2 = enter_3d_by_wheel(b, st2['capTile'])
    check(ok3d2, '第二阶段：滚轮进入 3D')
    time.sleep(2.2)
    card3 = wait_card(b, st2['capTile'])
    check(bool(card3) and card3.get('count') == 1, '兵棋 GLB 不可用时，守军圆牌照常出现且数字=1', card3)
    cinf = b.eval("LC.Map3D._chessInfo ? LC.Map3D._chessInfo() : null")
    check(bool(cinf) and not cinf.get('active'), '第二阶段：兵棋 GLB 不可用（低模回退场景）', cinf and {'active': cinf.get('active'), 'spots': cinf.get('spots')})
    if card3:
        click_xy(b, card3['x'], card3['y'], 0.5)
        sel3 = b.eval("LC.UI.selArmy")
        check(sel3 == st2['armyId'], '低模场景：点圆牌也能选中守军', (sel3, st2['armyId']))
        tgt3 = find_target(b)
        check(bool(tgt3), '低模场景：找到可点的金边目标格')
        if tgt3:
            click_xy(b, tgt3['x'], tgt3['y'], 0.6)
            after3 = b.eval("(function(){var a=LC.Game.getArmy(LC.state, %s); return a?a.tile:null;})()" % json.dumps(st2['armyId']))
            check(after3 == tgt3['ti'], '低模场景：圆牌选守军后点目标格，军团移动', (after3, tgt3))
            gone = wait_card(b, st2['capTile'], tries=12)
            check(not gone, '守军全部出城后圆牌消失', gone)

    err2 = b.eval("document.getElementById('errlog').textContent") or ''
    check(not err2.strip(), '第二阶段无 JS 运行时错误', err2[:300])
    cons = [c for c in b.console if ('rror' in c or 'warn' in c)][:6]
    check(not cons, '控制台无异常/告警', cons)
finally:
    try:
        b.close()
    except Exception as e:
        print('close:', e)

print('========================================')
if fails:
    print('GARRISON 0.7.18 FAILURES:', len(fails), '|', '; '.join(fails))
    sys.exit(1)
print('GARRISON 0.7.18 E2E ALL PASSED')
