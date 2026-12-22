# -*- coding: utf-8 -*-
"""0.7.19 拓荒队/工程队标识回归：
- 3D 野战拓荒队用篷车模型、工程队用三脚吊架模型，与战斗兵种（国际象棋）不同；
- 两枚头顶各有“垦/工”圆形小徽；
- 城内只有拓荒队时守军圆牌主字为“垦”，只有工程队时为“工”（不写国名城名）；
- 点拓荒/工程棋子能选中各自军团；点城上圆牌仍能选中城内守军。
"""
import os, sys, time, json, urllib.parse
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from cdp import Browser  # noqa: E402

SINGLE = 'file:///D:/game/' + urllib.parse.quote('王冠与山河.html')
PORT = 9635
PROFILE = r'D:\game\tests\edge-civilians-0719'
fails = []


def check(cond, name, extra=''):
    if cond:
        print('PASS -', name, flush=True)
    else:
        print('FAIL -', name, extra, flush=True)
        fails.append(name)


def click_xy(b, x, y, wait=0.45):
    b.send('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': x, 'y': y})
    b.send('Input.dispatchMouseEvent', {'type': 'mousePressed', 'x': x, 'y': y, 'button': 'left', 'buttons': 1, 'clickCount': 1})
    time.sleep(0.06)
    b.send('Input.dispatchMouseEvent', {'type': 'mouseReleased', 'x': x, 'y': y, 'button': 'left', 'buttons': 0, 'clickCount': 1})
    time.sleep(wait)


def setup_civ_game(b, seed, engine_only_city=False):
    b.navigate(SINGLE, wait=1.8)
    return b.eval("""(function(){
      var s=LC.Game.newGame(%s); LC.Game.beginGame(s,0); LC.state=s; LC.UI.afterNewGame(true);
      var p=s.civs[s.playerCiv], G=LC.Game, cap=G.getCity(s, p.capitalCityId);
      var a=s.armies.filter(function(x){return x.owner===p.id;})[0];
      function field(ti){ var t=s.tiles[ti]; return !!(t && LC.C.TERRAIN[t.terrain].pass && !G.cityCenterAt(s,ti)); }
      var fields=[], nbs=LC.Map.neighborsOfTile(s, cap.tile);
      for (var i=0;i<nbs.length;i++) if(field(nbs[i])) fields.push(nbs[i]);
      if(fields.length<3 && fields.length){ var n2=LC.Map.neighborsOfTile(s, s.tiles[fields[0]].q, s.tiles[fields[0]].r);
        for(var j=0;j<n2.length;j++) if(field(n2[j]) && fields.indexOf(n2[j])<0) fields.push(n2[j]); }
      a.tile = fields[0]; // 战斗军团放到野外，作为对比
      s.armies.push({id:'civ-settler-field', owner:p.id, tile:fields[1], mp:1, divisions:[], settler:true});
      s.armies.push({id:'civ-engineer-field', owner:p.id, tile:fields[2], mp:1, divisions:[], settler:true, engineer:true});
      if (%s) s.armies.push({id:'civ-engineer-city', owner:p.id, tile:cap.tile, mp:1, divisions:[], settler:true, engineer:true});
      else s.armies.push({id:'civ-settler-city', owner:p.id, tile:cap.tile, mp:1, divisions:[], settler:true});
      LC.UI.render();
      return {cap:cap.tile, fields:fields.slice(0,3), combat:a.id};
    })()""" % (json.dumps(seed), 'true' if engine_only_city else 'false'))


def close_cam(b, cap):
    return b.eval("""(function(){ var t=LC.state.tiles[%d]; return {x: Math.sqrt(3)*(t.q+0.5*(t.r&1)), z: 1.5*t.r}; })()""" % cap)


def open_3d(b, cap):
    cam = close_cam(b, cap)
    # 从北侧看：城南侧的格子在前景，避免城上圆牌挡住野外部队
    b.eval("LC.Map3D._keepCam = %s;" % json.dumps({'p': [cam['x'] + 7.5, 10.5, cam['z'] - 12.0], 't': [cam['x'], 0.7, cam['z']]}))
    b.click('[data-action="toggle-3d"]')
    time.sleep(3.0)
    for _ in range(40):
        ci = b.eval("LC.Map3D._chessInfo ? LC.Map3D._chessInfo() : null")
        if ci and ci.get('active') and len(ci.get('tpl') or []) >= 7:
            return ci
        time.sleep(0.3)
    return b.eval("LC.Map3D._chessInfo ? LC.Map3D._chessInfo() : null")


b = Browser(port=PORT, profile=PROFILE)
try:
    # ============== 1) 野战拓荒/工程 + 城内纯拓荒圆牌 ==============
    st = setup_civ_game(b, 'civ-0719')
    check(len(st.get('fields') or []) >= 3, '构造野战/城内测试局面', st)
    ci = open_3d(b, st['cap'])
    check(bool(ci) and ci.get('active'), '3D 打开且兵棋模型加载', ci and {'active': ci.get('active'), 'tpl': ci.get('tpl')})
    check(len(ci.get('tpl') or []) >= 7 and 'settler' in ci.get('tpl', []) and 'engineer' in ci.get('tpl', []),
          '拓荒队/工程队模型模板已加载（7 个模板）', ci.get('tpl'))
    by_tile = {int(t): (ci.get('kinds') or [])[i] for i, t in enumerate(ci.get('tiles') or [])}
    check(by_tile.get(st['fields'][1]) == 'settler', '野战拓荒队用 settler 模型（不是兵棋）', by_tile)
    check(by_tile.get(st['fields'][2]) == 'engineer', '野战工程队用 engineer 模型（不是兵棋）', by_tile)
    check(by_tile.get(st['fields'][0]) == 'chess', '战斗军团仍用兵棋', by_tile)

    labels = b.eval("LC.Map3D._unitLabelInfo ? LC.Map3D._unitLabelInfo() : null") or []
    gl = {int(x.get('tile')): x.get('glyph') for x in labels}
    check(gl.get(st['fields'][1]) == '垦' and gl.get(st['fields'][2]) == '工', '拓荒/工程棋子头顶有“垦/工”小徽', labels)

    cards = b.eval("LC.Map3D._garrisonInfo ? LC.Map3D._garrisonInfo() : null") or []
    card = next((c for c in cards if int(c.get('tile')) == st['cap']), None)
    check(bool(card) and card.get('icon') == '垦' and card.get('settlers') == 1 and card.get('mil') == 0,
          '城内只有拓荒队时，圆牌主字为“垦”、数字 1', card)

    # 真实鼠标点拓荒/工程棋子
    for name, field_tile, army_id, kind in (
        ('拓荒队', st['fields'][1], 'civ-settler-field', 'settler'),
        ('工程队', st['fields'][2], 'civ-engineer-field', 'engineer')):
        idx = next((i for i, t in enumerate(ci.get('tiles') or []) if int(t) == field_tile), -1)
        if idx < 0:
            check(False, '点%s棋子选中该军团' % name, 'no spot')
            continue
        sx, sy = ci['screen'][idx]
        pick = b.eval("LC.Map3D._pickAt(%s,%s)" % (sx, sy))
        vis = b.eval("""(function(x,y){var h=document.getElementById('map3dHost'); return document.elementFromPoint(x,y)===h && x>60 && x<window.innerWidth-350 && y>140;})(%s,%s)""" % (sx, sy))
        b.eval("LC.UI.selTile=null; LC.UI.selArmy=null; LC.UI.selCity=null; LC.UI.render(); true")
        click_xy(b, sx, sy, 0.4)
        sel = b.eval("LC.UI.selArmy")
        check(vis and sel == army_id, '点%s棋子选中该军团' % name, {'pick': pick, 'visible': vis, 'sel': sel, 'want': army_id})

    if card:
        b.eval("LC.UI.selTile=null; LC.UI.selArmy=null; LC.UI.selCity=null; LC.UI.render(); true")
        click_xy(b, card['x'], card['y'], 0.4)
        sel = b.eval("LC.UI.selArmy")
        check(sel == 'civ-settler-city', '点城上“垦”圆牌仍选中城内拓荒队', sel)

    b.screenshot(r'D:\game\shots\civilians_0719.png')
    err = b.eval("document.getElementById('errlog').textContent") or ''
    check(not err.strip(), '第一阶段无 JS 运行时错误', err[:300])

    # ============== 2) 城内只有工程队 → 圆牌主字“工” ==============
    st2 = setup_civ_game(b, 'civ-0719-eng', engine_only_city=True)
    ci2 = open_3d(b, st2['cap'])
    cards2 = b.eval("LC.Map3D._garrisonInfo ? LC.Map3D._garrisonInfo() : null") or []
    card2 = next((c for c in cards2 if int(c.get('tile')) == st2['cap']), None)
    check(bool(card2) and card2.get('icon') == '工' and card2.get('engineers') == 1 and card2.get('mil') == 0,
          '城内只有工程队时，圆牌主字为“工”、数字 1', card2)
    check(not ((b.eval("document.getElementById('errlog').textContent") or '').strip()), '第二阶段无 JS 运行时错误')

    cons = [c for c in b.console if ('rror' in c or 'warn' in c)][:6]
    check(not cons, '控制台无异常/告警', cons)
finally:
    try:
        b.close()
    except Exception as e:
        print('close:', e)

print('========================================')
if fails:
    print('CIVILIANS 0.7.19 FAILURES:', len(fails), '|', '; '.join(fails))
    sys.exit(1)
print('CIVILIANS 0.7.19 E2E ALL PASSED')
