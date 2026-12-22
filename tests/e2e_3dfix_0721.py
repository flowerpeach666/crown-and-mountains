# -*- coding: utf-8 -*-
"""0.7.21 B-011/B-012/B-013 回归：
- 点 3D 按钮时，3D 镜头中心落在 2D 当前视野中心，而不是整张地图中心；
- 同格友军（城内拆分出的军团）在军团页出现会合入口，免费合并并保留宿主行军力；
- 3D 的“守军牌”开关可隐藏城上守军圆牌，让被挡住的野战部队可点选。
"""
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


def close_guide(b):
    b.eval("(function(){var g=document.querySelector('[data-action=\"guide-close\"]'); if(g) g.click(); return !!g;})()")
    time.sleep(0.25)


b = Browser(port=9637, profile=r'D:\game\tests\edge-3dfix-0721')
try:
    # ===================== B-011：3D 按钮镜头 =====================
    b.navigate(SINGLE, wait=1.8)
    info = b.eval("""(function(){
      var s=LC.Game.newGame('b011-0721'); LC.Game.beginGame(s,0); LC.state=s; LC.UI.afterNewGame(true);
      var gd=document.querySelector('[data-action="guide-close"]'); if(gd) gd.click();
      var R=LC.Render, G=LC.Game, civ=s.civs[s.playerCiv];
      var oldC=R.tileFromPixel(R.W/2,R.H/2);
      R.zoom=1.8;
      var target=-1;
      for (var i=0;i<s.tiles.length;i++) {
        var t=s.tiles[i]; if (t.owner!==civ.id) continue;
        R.centerOnTile(i);
        if (R.tileFromPixel(R.W/2,R.H/2)===i && i!==oldC) { target=i; break; }
      }
      if (target<0 && civ.capitalCityId) { var cap=G.getCity(s,civ.capitalCityId); if(cap) { R.centerOnTile(cap.tile); target=cap.tile; } }
      R.schedule();
      return {oldC:oldC, target:target, mid:R.tileFromPixel(R.W/2,R.H/2), zoom:R.zoom};
    })()""")
    time.sleep(0.4)
    mid2 = b.eval("LC.Render.tileFromPixel(LC.Render.W/2, LC.Render.H/2)")
    check(info.get('mid') == info.get('target') and info.get('target') != info.get('oldC'),
          'B-011 前置：2D 视野中心已移离地图中心', {'info': info, 'mid2': mid2})
    b.click('[data-action="toggle-3d"]')
    time.sleep(3.0)
    cam = b.eval("""(function(){
      var h=document.getElementById('map3dHost'); if(!h) return null;
      var r=h.getBoundingClientRect();
      return {active: !!(LC.Map3D && LC.Map3D.active), mid2: %s,
              pick: LC.Map3D && LC.Map3D._pickAt ? LC.Map3D._pickAt(r.left+r.width/2, r.top+r.height/2) : null};
    })()""" % json.dumps(mid2))
    check(bool(cam) and cam.get('active'), 'B-011：3D 已打开', cam)
    check(bool(cam) and cam.get('pick') == cam.get('mid2'), 'B-011：3D 镜头中心 = 2D 当前视野中心（不是整图中心）', cam)
    err = b.eval("document.getElementById('errlog').textContent") or ''
    check(not err.strip(), 'B-011：无 JS 错误', err[:300])

    # ===================== B-012：同格友军合并 =====================
    b.navigate(SINGLE, wait=1.8)
    su = b.eval("""(function(){
      var s=LC.Game.newGame('b012-0721'); LC.Game.beginGame(s,0); LC.state=s; LC.UI.afterNewGame(true);
      var gd=document.querySelector('[data-action="guide-close"]'); if(gd) gd.click();
      var G=LC.Game, civ=s.civs[s.playerCiv];
      var host=s.armies.find(function(a){return a.owner===civ.id && !a.settler;});
      var other=G._internal.newArmy(s, civ.id, host.tile);
      other.divisions.push({ tpl: civ.templates[0], strength: 100 });
      host.mp=0; other.mp=0;
      LC.UI.selArmy=host.id; LC.UI.selTile=host.tile; LC.UI.selCity=null; LC.UI.tab='army'; LC.UI.refreshReach(); LC.UI.render();
      return {host: host.id, other: other.id, hostDivs: host.divisions.length};
    })()""")
    time.sleep(0.3)
    btn_sel = '[data-action="army-merge"][data-target="%s"]' % su['other']
    has_btn = b.eval("!!document.querySelector(%s)" % json.dumps(btn_sel))
    row_txt = b.eval("""(function(){var el=document.querySelector(%s); return el ? (el.parentElement.innerText || '') : '';})()""" % json.dumps(btn_sel))
    check(bool(has_btn) and '同格' in (row_txt or ''), 'B-012：军团页列出同格友军并标明同格', row_txt)
    b.click(btn_sel)
    time.sleep(0.4)
    after = b.eval("""(function(){
      var s=LC.state, p=s.civs[s.playerCiv], G=LC.Game;
      var h=G.getArmy(s, %s);
      return {otherGone: !G.getArmy(s, %s), hostDivs: h ? h.divisions.length : -1, hostMp: h ? h.mp : -1};
    })()""" % (json.dumps(su['host']), json.dumps(su['other'])))
    check(bool(after) and after.get('otherGone') and after.get('hostDivs') == su['hostDivs'] + 1 and after.get('hostMp') == 0,
          'B-012：同格会合成功（宿主 0 行军力也可合，合并后仍为 0）', {'setup': su, 'after': after})
    err = b.eval("document.getElementById('errlog').textContent") or ''
    check(not err.strip(), 'B-012：无 JS 错误', err[:300])

    # ===================== B-013：守军牌开关让后方部队可点 =====================
    b.navigate(SINGLE, wait=1.8)
    st = b.eval("""(function(){
      var s=LC.Game.newGame('civ-0719'); LC.Game.beginGame(s,0); LC.state=s; LC.UI.afterNewGame(true);
      var gd=document.querySelector('[data-action="guide-close"]'); if(gd) gd.click();
      var G=LC.Game, civ=s.civs[s.playerCiv], cap=G.getCity(s, civ.capitalCityId);
      var a=s.armies.find(function(x){return x.owner===civ.id;});
      function ok(i){ var t=s.tiles[i]; return !!(t && LC.C.TERRAIN[t.terrain].pass && !G.cityCenterAt(s,i)); }
      var fields=[], nbs=LC.Map.neighborsOfTile(s, cap.tile);
      for (var i=0;i<nbs.length;i++) if(ok(nbs[i])) fields.push(nbs[i]);
      var seed=fields[0];
      if (fields.length<3 && seed!==undefined) { var n2=LC.Map.neighborsOfTile(s, s.tiles[seed].q, s.tiles[seed].r); for (var j=0;j<n2.length;j++) if(ok(n2[j]) && fields.indexOf(n2[j])<0) fields.push(n2[j]); }
      a.tile=fields[0];
      s.armies.push({id:'civ-settler-field', owner:civ.id, tile:fields[1], mp:1, divisions:[], settler:true});
      s.armies.push({id:'civ-engineer-field', owner:civ.id, tile:fields[2], mp:1, divisions:[], settler:true, engineer:true});
      s.armies.push({id:'civ-settler-city', owner:civ.id, tile:cap.tile, mp:1, divisions:[], settler:true});
      LC.UI.render();
      function tc(i){ var t=s.tiles[i]; return {x:Math.sqrt(3)*(t.q+0.5*(t.r&1)), z:1.5*t.r}; }
      var cc=tc(cap.tile);
      // 与 civ-0719 探针同一机位：从南侧看，战前工程队正好在城与圆牌后方（被圆牌挡住）
      LC.Map3D._keepCam={ p:[cc.x - 7.5, 10, cc.z + 12], t:[cc.x, 0.7, cc.z] };
      return {cap:cap.tile, fields:fields.slice(0,3)};
    })()""")
    time.sleep(0.25)
    b.click('[data-action="toggle-3d"]')
    time.sleep(3.0)
    for _ in range(30):
        ci = b.eval("LC.Map3D._chessInfo ? LC.Map3D._chessInfo() : null")
        if ci and ci.get('active') and len(ci.get('tpl') or []) >= 7:
            break
        time.sleep(0.3)
    eng_idx = next((i for i, k in enumerate(ci.get('kinds') or []) if k == 'engineer'), -1)
    check(eng_idx >= 0, 'B-013：场景中有野战工程队', ci and {'kinds': ci.get('kinds'), 'tpl': ci.get('tpl')})
    btn = b.eval("""(function(){
      var gb=document.querySelector('[data-action="toggle-garrison"]'); if(!gb) return null;
      var r=gb.getBoundingClientRect();
      var top=document.elementFromPoint(r.left+r.width/2, r.top+r.height/2);
      return {visible: r.width>0 && r.height>0, topIs: !!(top && top.getAttribute && top.getAttribute('data-action')==='toggle-garrison'),
              on: LC.Map3D._garrisonCardsOn ? LC.Map3D._garrisonCardsOn() : null};
    })()""")
    check(bool(btn) and btn.get('visible') and btn.get('topIs'), 'B-013：3D 中出现可点的“守军牌”开关', btn)
    check(bool(btn) and btn.get('on') is True, 'B-013：守军牌默认显示', btn)
    b.click('[data-action="toggle-garrison"]')
    time.sleep(0.35)
    off = b.eval("""(function(){
      var info=LC.Map3D._garrisonInfo ? LC.Map3D._garrisonInfo() : null;
      return {on: LC.Map3D._garrisonCardsOn(), info: info};
    })()""")
    check(bool(off) and off.get('on') is False and all(not g.get('visible') for g in (off.get('info') or [])),
          'B-013：关闭开关后守军圆牌全部隐藏', off)
    if eng_idx >= 0:
        sx, sy = ci['screen'][eng_idx]
        b.eval("LC.UI.selArmy=null; LC.UI.selCity=null; LC.UI.selTile=null; LC.UI.render(); true")
        b.send('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': sx, 'y': sy})
        b.send('Input.dispatchMouseEvent', {'type': 'mousePressed', 'x': sx, 'y': sy, 'button': 'left', 'buttons': 1, 'clickCount': 1})
        time.sleep(0.05)
        b.send('Input.dispatchMouseEvent', {'type': 'mouseReleased', 'x': sx, 'y': sy, 'button': 'left', 'buttons': 0, 'clickCount': 1})
        time.sleep(0.4)
        sel = b.eval("LC.UI.selArmy")
        check(sel == 'civ-engineer-field', 'B-013：圆牌隐藏后，点城后被挡住的工程队能选中', {'sel': sel, 'eng_idx': eng_idx, 'screen': [sx, sy]})
    b.click('[data-action="toggle-garrison"]')
    time.sleep(0.55)
    back = b.eval("({on: LC.Map3D._garrisonCardsOn(), info: LC.Map3D._garrisonInfo()})")
    check(bool(back) and back.get('on') is True and any(g.get('visible') for g in (back.get('info') or [])),
          'B-013：再次打开开关后守军圆牌恢复显示', back)
    b.screenshot(r'D:\game\shots\3dfix_0721.png')
    err = b.eval("document.getElementById('errlog').textContent") or ''
    check(not err.strip(), 'B-013：无 JS 错误', err[:300])

    cons = [c for c in b.console if ('rror' in c or 'warn' in c)][:6]
    check(not cons, '控制台无异常/告警', cons)
finally:
    try:
        b.close()
    except Exception as e:
        print('close:', e)

print('=' * 40)
if fails:
    print('3DFIX 0.7.21 FAILURES:', len(fails), '|', '; '.join(fails))
    sys.exit(1)
print('3DFIX 0.7.21 E2E ALL PASSED')
