# -*- coding: utf-8 -*-
"""0.7.22 B-007 3D 回归：四种地图模式着色/标记 + 镜头跟随行军（真实点击）。"""
import os, sys, time, json, urllib.parse
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from cdp import Browser  # noqa: E402

SINGLE = os.environ.get('GAME_URL') or ('file:///D:/game/' + urllib.parse.quote('王冠与山河.html'))
fails = []


def check(cond, name, extra=''):
    if cond:
        print('PASS -', name, flush=True)
    else:
        print('FAIL -', name, extra, flush=True)
        fails.append(name)


def mouse_click(b, x, y, wait=0.35):
    b.send('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': x, 'y': y})
    b.send('Input.dispatchMouseEvent', {'type': 'mousePressed', 'x': x, 'y': y, 'button': 'left', 'buttons': 1, 'clickCount': 1})
    time.sleep(0.06)
    b.send('Input.dispatchMouseEvent', {'type': 'mouseReleased', 'x': x, 'y': y, 'button': 'left', 'buttons': 0, 'clickCount': 1})
    time.sleep(wait)


b = Browser(port=9638, profile=r'D:\game\tests\edge-mapmodes3d-0722')
try:
    b.navigate(SINGLE, wait=1.8)
    st = b.eval("""(function(){
      var s=LC.Game.newGame('mode3d-0722'); LC.Game.beginGame(s,0); LC.state=s; LC.UI.afterNewGame(true);
      var gd=document.querySelector('[data-action="guide-close"]'); if(gd) gd.click();
      var G=LC.Game, civ=s.civs[s.playerCiv], cap=G.getCity(s, civ.capitalCityId);
      for (var i=0;i<s.tiles.length;i++){ civ.seen[i]=1; civ.visible[i]=1; }
      function pass(i){ var t=s.tiles[i]; return !!(t && LC.C.TERRAIN[t.terrain].pass && !G.cityCenterAt(s,i) && !s.armies.some(function(a){return a.tile===i;})); }
      var capT=s.tiles[cap.tile], ft=undefined;
      for (var fi=0; fi<s.tiles.length; fi++) {
        var tt=s.tiles[fi], dd=LC.Map.distQR(tt.q, tt.r, capT.q, capT.r);
        if (dd>=3 && dd<=4 && pass(fi)) { ft=fi; break; }
      }
      var fa=G._internal.newArmy(s, civ.id, ft); fa.divisions.push({tpl:civ.templates[0], strength:100}); fa.mp=G.maxArmyMP(s, fa);
      s.tiles[cap.tile].feature='iron';
      if (LC.UI.setMapMode) LC.UI.setMapMode('political', {silent:true});
      LC.Render.zoom=1.7; LC.Render.centerOnTile(ft); LC.Render.schedule();
      LC.UI.render();
      return {cap:cap.tile, ft:ft, fa:fa.id};
    })()""")
    check(st.get('ft') is not None and st.get('fa'), '构造 3D 地图模式测试局面', st)
    b.click('[data-action="toggle-3d"]')
    time.sleep(3.2)
    for _ in range(40):
        ci = b.eval("LC.Map3D._chessInfo ? LC.Map3D._chessInfo() : null")
        if ci and ci.get('active') and len(ci.get('tpl') or []) >= 7:
            break
        time.sleep(0.3)
    check(bool(ci) and ci.get('active'), '3D 已打开且兵棋模型加载', ci and {'active': ci.get('active'), 'tpl': ci.get('tpl')})

    bar = b.eval("""(function(){
      var el=document.getElementById('mapModes'); var ms=el?el.querySelectorAll('.mm'):[];
      if (!el) return {n:0, visible:false};
      var r=el.getBoundingClientRect(); var b0=ms[0]?ms[0].getBoundingClientRect():null;
      var top=null; if(b0 && b0.width>0) top=document.elementFromPoint(b0.left+b0.width/2, b0.top+b0.height/2);
      var ca=top && top.closest ? top.closest('[data-action]') : null;
      return {n:ms.length, visible:r.width>0&&r.height>0, topAction: ca ? ca.getAttribute('data-action') : null, topMode: ca ? ca.getAttribute('data-mode') : null};
    })()""")
    check(bar.get('n') == 5 and bar.get('visible'), '地图模式栏在 3D 中可见且有 5 个模式', bar)
    check(bar.get('topAction') == 'map-mode', '地图模式按钮未被 3D 画布遮挡（可点）', bar)

    infos = {}
    steps = [
        ('relations', lambda m: m.get('overlayTiles', 0) > 0, '关系模式生成关系色覆盖层'),
        ('provinces', lambda m: m.get('overlayTiles', 0) > 0, '省份模式生成民怨色覆盖层'),
        ('resources', lambda m: m.get('markers', 0) > 0, '资源模式生成资源点标记'),
        ('armies', lambda m: m.get('armyRings', 0) > 0 and m.get('armyTinted', 0) > 0, '军团模式生成状态环并给兵棋上军团状态色'),
        ('political', lambda m: m.get('overlayTiles', 0) == 0 and m.get('markers', 0) == 0 and m.get('armyRings', 0) == 0, '切回政治模式清空覆盖层/标记/状态环'),
    ]
    for mode, pred, name in steps:
        b.click('[data-action="map-mode"][data-mode="%s"]' % mode)
        time.sleep(0.45)
        info = b.eval("LC.Map3D._modeInfo ? LC.Map3D._modeInfo() : null")
        infos[mode] = info
        check(bool(info) and info.get('mode') == mode and pred(info), name, info)
    check(b.eval("LC.UI.mapMode") == 'political', 'UI 地图模式同步回政治模式', b.eval("LC.UI._modeInfo ? LC.UI._modeInfo() : null"))

    # ---------- 镜头跟随：真实点击移动 ----------
    follow_ui = b.eval("LC.UI._followInfo ? LC.UI._followInfo() : null")
    check(bool(follow_ui) and follow_ui.get('followMove') is True and follow_ui.get('followReady') is True,
          'UI 跟随开关默认开启且 3D 跟随接口就绪', follow_ui)
    b.eval("""(function(){
      var s=LC.state, G=LC.Game; LC.UI.selArmy=%s; LC.UI.selTile=%s; LC.UI.selCity=null; LC.UI.tab='army'; LC.UI.refreshReach(); LC.UI.render(); return true;
    })()""" % (json.dumps(st['fa']), json.dumps(st['ft'])))
    time.sleep(0.25)
    choice = b.eval("""(function(){
      var s=LC.state, civ=s.civs[s.playerCiv], G=LC.Game, a=G.getArmy(s, %s);
      if(!a) return null;
      var reach=G.reachableTiles(s, civ.id, a), cands=[];
      Object.keys(reach).forEach(function(k){ var r=reach[k], ti=Number(k); if(!r || r.attack || ti===a.tile || G.cityCenterAt(s,ti) || s.armies.some(function(x){return x.tile===ti && x.id!==a.id;})) return; cands.push(ti); });
      var host=document.getElementById('map3dHost'), hr=host?host.getBoundingClientRect():null;
      if(!hr) return null;
      for (var c=0;c<cands.length;c++) {
        var xy=LC.Map3D._projTile(cands[c], 0.2); if(!xy) continue;
        if (xy[0] < hr.left+40 || xy[0] > hr.right-40 || xy[1] < hr.top+80 || xy[1] > hr.bottom-90) continue;
        var el=document.elementFromPoint(xy[0], xy[1]);
        if (el && host.contains(el) && LC.Map3D._pickAt(xy[0], xy[1]) === cands[c]) return {tile:cands[c], x:xy[0], y:xy[1], from:a.tile};
      }
      var dbg=[]; cands.slice(0,8).forEach(function(t){ var xy=LC.Map3D._projTile(t,0.2); if (xy) { var e=document.elementFromPoint(xy[0],xy[1]); dbg.push({t:t, xy:[Math.round(xy[0]),Math.round(xy[1])], inHost:!!(e && host.contains(e)), top:(e&&e.id)||null}); } else dbg.push({t:t,xy:null}); });
      return {none:true, cands:cands.slice(0,8), host:[hr.left,hr.top,hr.width,hr.height], proj:dbg};
    })()""" % json.dumps(st['fa']))
    check(bool(choice) and choice.get('tile') is not None, '找到 3D 画面内可达移动目标格', choice)
    if choice and choice.get('tile') is not None:
        mouse_click(b, choice['x'], choice['y'], 0.4)
        time.sleep(1.3)
        mv = b.eval("""(function(){
          var s=LC.state, G=LC.Game, a=G.getArmy(s, %s);
          return {tile: a ? a.tile : null, sel: LC.UI.selArmy, focus: LC.Map3D._focusInfo ? LC.Map3D._focusInfo() : null, cam: LC.Map3D._getCam ? LC.Map3D._getCam() : null};
        })()""" % json.dumps(st['fa']))
        check(mv.get('tile') == choice['tile'], '真实点击可达格后军团移动到目标格', {'choice': choice, 'mv': mv})
        fi = mv.get('focus') or {}
        check(fi.get('tile') == choice['tile'], '移动后 3D 镜头跟随到军团新格', fi)
        cam = mv.get('cam') or {}
        tgt = fi.get('target') or []
        # 0.7.23：3D 视口改为全宽后软件渲染更慢，等缓动真正收敛（最多再等 4.8s）再比对
        d3 = None
        for _ in range(24):
            if len(tgt) == 3 and len(cam.get('t') or []) == 3:
                d3 = max(abs(cam['t'][k] - tgt[k]) for k in range(3))
                if d3 < 0.25:
                    break
            time.sleep(0.2)
            cam = b.eval("LC.Map3D._getCam ? LC.Map3D._getCam() : null") or {}
            fi = b.eval("LC.Map3D._focusInfo ? LC.Map3D._focusInfo() : null") or {}
            tgt = fi.get('target') or []
        if len(tgt) == 3 and len(cam.get('t') or []) == 3:
            d3 = max(abs(cam['t'][k] - tgt[k]) for k in range(3))
            check(d3 < 0.25, '跟随完成后镜头目标点贴近新格', {'camT': cam.get('t'), 'target': tgt, 'maxDiff': d3})
        else:
            check(False, '跟随完成后镜头目标点贴近新格', {'cam': cam, 'focus': fi})
    else:
        check(False, '找到 3D 画面内可达移动目标格', choice)

    b.screenshot(r'D:\game\shots\mapmodes3d_0722.png')
    err = b.eval("document.getElementById('errlog').textContent") or ''
    check(not err.strip(), '无 JS 运行时错误', err[:300])
    cons = [c for c in b.console if ('rror' in c or 'warn' in c)][:6]
    check(not cons, '控制台无异常/告警', cons)
finally:
    try:
        b.close()
    except Exception as e:
        print('close:', e)

print('========================================')
if fails:
    print('MAPMODES3D 0.7.22 FAILURES:', len(fails), '|', '; '.join(fails))
    sys.exit(1)
print('MAPMODES3D 0.7.22 E2E ALL PASSED')
