# -*- coding: utf-8 -*-
"""0.7.7 3D 兵棋回归：点棋子选军团、点棋子高处不穿到后方、加载失败回退旧兵棋并可重试、同格多军团错开。"""
import sys, time, json, urllib.parse
sys.path.insert(0, 'tests')
from cdp import Browser

URL = 'file:///D:/game/' + urllib.parse.quote('王冠与山河.html')
fails = []
def check(cond, name, extra=''):
    print(('PASS - ' if cond else 'FAIL - ') + name + ((' | ' + str(extra)) if (not cond and extra) else ''))
    if not cond:
        fails.append(name)

b = Browser(port=9437, profile=r'D:\game\tests\edge-chess-077')
try:
    b.navigate(URL, wait=1.8)
    setup = b.eval("""(function(){
      var s=LC.Game.newGame('chess-077'); LC.Game.beginGame(s,0); LC.state=s; LC.UI.afterNewGame(true); LC.UI.render();
      var p=s.civs[s.playerCiv]; for(var i=0;i<s.tiles.length;i++){ p.seen[i]=1; p.visible[i]=1; }
      var G=LC.Game, cap=G.getCity(s,p.capitalCityId);
      var arm=s.armies.filter(function(a){return a.owner===p.id;})[0];
      var tplD = arm.divisions[0] || {tpl:'infantry'};
      function fill(a,n){ a.divisions=[]; for(var k=0;k<n;k++) a.divisions.push(Object.assign({},tplD)); }
      fill(arm,16);
      function fieldTile(ti){ var t=s.tiles[ti]; return !!(t && LC.C.TERRAIN[t.terrain] && LC.C.TERRAIN[t.terrain].pass && !G.cityCenterAt(s,ti)); }
      var nbs=LC.Map.neighborsOfTile(s,cap.tile), nb=-1, nb2=-1;
      for(var q=0;q<nbs.length;q++){ if(!fieldTile(nbs[q])) continue; if(nb<0) nb=nbs[q]; else if(nb2<0){ nb2=nbs[q]; break; } }
      if(nb2<0){ var nbs2=LC.Map.neighborsOfTile(s, s.tiles[nb].q, s.tiles[nb].r); for(var q2=0;q2<nbs2.length;q2++){ if(nbs2[q2]!==cap.tile && fieldTile(nbs2[q2])){ nb2=nbs2[q2]; break; } } }
      if(nb2<0) nb2=nb;
      // 0.7.18 城内驻军改为城上圆牌；本测试专测兵棋，把王(16师)与拓荒队放到城外格
      arm.tile = nb2;
      var extra=[]; for(var z=0;z<8;z++) extra.push(Object.assign({},tplD));
      s.armies.push({ id:'chess-077-bishop', owner:p.id, tile:nb, mp:1, divisions:extra });
      s.armies.push({ id:'chess-077-settler', owner:p.id, tile:nb2, mp:1, divisions:[], settler:true });
      LC.UI.render();
      var fieldArmies = s.armies.filter(function(a){ return a.owner===p.id && !G.cityCenterAt(s, a.tile); }).length;
      return {cap:cap.tile, king:arm.id, kingTile:arm.tile, bishop:'chess-077-bishop', bishopTile:nb, armies:s.armies.length, fieldArmies:fieldArmies};
    })()""")
    check(setup['kingTile'] >= 0 and setup['kingTile'] != setup['cap'] and setup['bishopTile'] >= 0, '测试局面就绪（城外格16师/邻格8师/同格拓荒队）', setup)

    # 把 3D 近景相机固定到首都附近（默认相机会因城的位置把兵棋放到屏幕外，测试不稳定）
    cam = b.eval("""(function(){ var t=LC.state.tiles[%d]; return {x: Math.sqrt(3)*(t.q+0.5*(t.r&1)), z: 1.5*t.r}; })()""" % setup['cap'])
    close_cam = {'p': [cam['x'] - 9, 12, cam['z'] + 15], 't': [cam['x'], 0.7, cam['z']]}
    def open3d():
        b.eval("LC.Map3D._keepCam = %s; true" % json.dumps(close_cam))
        b.click('[data-action="toggle-3d"]')

    # ---------- 打开 3D，等兵棋模板加载完 ----------
    open3d()
    info = None
    for _ in range(80):
        time.sleep(0.15)
        info = b.eval("(LC.Map3D && LC.Map3D._chessInfo) ? LC.Map3D._chessInfo() : null")
        if info and info.get('active') and len(info.get('tpl') or []) == 7:
            break
    check(info is not None and info.get('active'), '3D 近景打开且兵棋已实例化', info and {k: info.get(k) for k in ('active', 'fail', 'tpl', 'spots', 'groups')})
    check(info and sorted(info.get('tpl') or []) == ['bishop', 'engineer', 'king', 'knight', 'pawn', 'rook', 'settler'], '五级兵棋 + 拓荒/工程模板全部加载', info and info.get('tpl'))
    check(info and info.get('fail') is False, '首次加载无失败标记')
    check(info and info.get('spots') == setup['fieldArmies'], '每个可见野战军团都有一个兵棋展示位（城内守军走圆牌）', '%s vs %s' % (info.get('spots') if info else None, setup['fieldArmies']))
    check(info and info.get('groups') == info.get('spots'), '兵棋实例数等于展示位数', info and (info.get('groups'), info.get('spots')))
    check(info and info.get('legacyShown') is False, '兵棋就绪后旧版低模兵棋隐藏', info and info.get('legacyShown'))
    # 同格多军团：首都格有两个展示位（16师王 + 拓荒队兵），且不在同一位置
    kt = setup['kingTile']
    idx_cap = [i for i, t in enumerate(info['tiles']) if t == kt]
    king_i = [i for i in idx_cap if info['tiers'][i] == 4]
    settler_i = [i for i in idx_cap if info['tiers'][i] == 0]
    bishop_i = [i for i, t in enumerate(info['tiles']) if t == setup['bishopTile']]
    check(len(king_i) == 1 and len(settler_i) >= 1, '同格上的王(16师)与拓荒队(0师)兵棋都在', (idx_cap, info['tiers']))
    if len(king_i) == 1 and len(settler_i) >= 1:
        d1, d2 = info['disp'][king_i[0]], info['disp'][settler_i[0]]
        check(d1 == d2 and d1 == kt, '同一野战格上的王与拓荒队共用一个展示格（格内错开）', (d1, d2, kt))
    check(info.get('samePos') == 0, '没有两枚兵棋落在同一位置（不再重叠）', info.get('samePos'))

    # ---------- 3D 拾取：点棋子（含高处）映射到军团真实格 ----------
    ki = king_i[0] if king_i else -1
    if ki >= 0:
        p_lo = b.eval("LC.Map3D._pickAt(%f,%f)" % (info['screen'][ki][0], info['screen'][ki][1]))
        p_hi = b.eval("LC.Map3D._pickAt(%f,%f)" % (info['screenHigh'][ki][0], info['screenHigh'][ki][1]))
        check(p_lo == kt, '种子中段命中 → 映射回军团真实格（不是展示邻格）', '%s vs kt=%s disp=%s' % (p_lo, kt, info['disp'][ki]))
        check(p_hi == kt, '点王棋高处 → 仍映射回军团真实格（不穿到后方地面）', '%s vs kt=%s' % (p_hi, kt))
    if bishop_i:
        bi = bishop_i[0]
        pb = b.eval("LC.Map3D._pickAt(%f,%f)" % (info['screen'][bi][0], info['screen'][bi][1]))
        check(pb == setup['bishopTile'], '邻格军团兵棋命中 → 自己的格', '%s vs %s' % (pb, setup['bishopTile']))

    # ---------- 真实鼠标点击：兵棋 → 选中军团 ----------
    def click_at(pt):
        for typ in ('mousePressed', 'mouseReleased'):
            b.send('Input.dispatchMouseEvent', {'type': typ, 'x': pt[0], 'y': pt[1], 'button': 'left', 'clickCount': 1})
        time.sleep(0.3)
    if ki >= 0:
        b.eval("LC.UI.selTile=null; LC.UI.selArmy=null; LC.UI.selCity=null; LC.UI.render(); true")
        click_at(info['screen'][ki])
        st1 = b.eval("({army: LC.UI.selArmy, tile: LC.UI.selTile, tab: LC.UI.tab})")
        check(st1['army'] == setup['king'], '左键点王棋选中城内军团', st1)
        check(st1['tile'] == setup['kingTile'], '选中后 selTile 为军团真实格', st1)
    if bishop_i:
        b.eval("LC.UI.selTile=null; LC.UI.selArmy=null; LC.UI.selCity=null; LC.UI.render(); true")
        click_at(info['screen'][bishop_i[0]])
        st2 = b.eval("({army: LC.UI.selArmy, tile: LC.UI.selTile, tab: LC.UI.tab})")
        check(st2['army'] == setup['bishop'], '左键点邻格兵棋选中该军团', st2)

    # ---------- 加载失败：回退旧版低模兵棋（不黑屏），重开可重试 ----------
    b.click('[data-action="toggle-3d"]'); time.sleep(0.5)
    b.eval("window.__TplBk = window.__LCChessTpl; window.__GltfBk = THREE.GLTFLoader; window.__LCChessTpl = null; THREE.GLTFLoader = undefined; true")
    open3d(); time.sleep(1.4)
    f1 = b.eval("LC.Map3D._chessInfo()")
    check(f1['fail'] is True and f1['active'] is False and f1['groups'] == 0, '缺少 GLTFLoader：兵棋加载失败且不谎报成功', {k: f1.get(k) for k in ('fail', 'active', 'groups')})
    check(f1['legacyShown'] is True, '加载失败时回退显示旧版低模兵棋（不黑屏）', f1.get('legacyShown'))
    b.click('[data-action="toggle-3d"]'); time.sleep(0.5)
    b.eval("THREE.GLTFLoader = window.__GltfBk; true")
    open3d()
    f2 = None
    for _ in range(80):
        time.sleep(0.15)
        f2 = b.eval("(LC.Map3D && LC.Map3D._chessInfo) ? LC.Map3D._chessInfo() : null")
        if f2 and f2.get('active') and len(f2.get('tpl') or []) == 7:
            break
    check(f2 and f2.get('active') and f2.get('fail') is False and len(f2.get('tpl') or []) == 7, '失败后重开 3D 可重试并成功加载', f2 and {k: f2.get(k) for k in ('active', 'fail', 'tpl')})
    check(f2 and f2.get('legacyShown') is False, '重试成功后再次隐藏旧版兵棋')

    err = (b.eval("document.getElementById('errlog').textContent") or '').strip()
    exc = [c for c in b.console if 'EXCEPTION' in c or '[chess]' in c]
    check(not err, '全程无 JS 错误', err[:200])
    check(not exc, '控制台无异常/兵棋解析告警', exc[:3])
    print('3D CHESS UI SUMMARY: %d failures' % len(fails))
finally:
    b.close()
sys.exit(1 if fails else 0)
