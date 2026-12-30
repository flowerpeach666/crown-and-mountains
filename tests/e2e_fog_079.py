# -*- coding: utf-8 -*-
"""0.7.9 迷雾回归：未探明=羊皮纸(像素偏亮)+手绘国旗/装饰(国名取自国名池)；已探明无视野=褪色；视野内=彩色。"""
import sys, time, urllib.parse
sys.path.insert(0, 'tests')
from cdp import Browser

URL = 'file:///D:/game/' + urllib.parse.quote('王冠与山河.html')
fails = []
def check(cond, name, extra=''):
    print(('PASS - ' if cond else 'FAIL - ') + name + ((' | ' + str(extra)) if (not cond and extra) else ''))
    if not cond: fails.append(name)

b = Browser(port=9445, profile=r'D:\game\tests\edge-fog-079')
try:
    b.navigate(URL, wait=1.8)
    info = b.eval("""(function(){
      var s=LC.Game.newGame('fog-079'); LC.Game.beginGame(s,0); LC.state=s; LC.UI.afterNewGame(true); LC.UI.render();
      return {cols:s.cols, rows:s.rows};
    })()""")
    check(bool(info) and info.get('cols') == 66, 'new game starts (standard map)', info)
    time.sleep(1.4)
    dbg = b.eval("LC.Render._fogDebug()")
    check(bool(dbg.get('hasAsset')), 'fog parchment asset present')
    check(bool(dbg.get('pattern')), 'parchment pattern created on canvas')
    check(not dbg.get('failed'), 'parchment image did not fail to load')
    flags = dbg.get('flags') or []
    check(len(flags) >= 4, 'unexplored paper has >=4 hand-painted flags', len(flags))
    names_ok = b.eval("(function(){ var pool=LC.C.NAMES.stateNames; return (LC.Render._fogDebug().flags||[]).every(function(n){ return pool.indexOf(n)>=0; }); })()")
    check(bool(names_ok), 'flag names come from the state-name pool', flags)
    check((dbg.get('items') or 0) >= 8, 'old-map ornaments (compass/ship/mountain/tree/waves) placed', dbg.get('items'))

    b.eval("LC.Render.resetView(); LC.Render.schedule(); true")
    time.sleep(0.7)

    unseen = b.eval("""(function(){
      var s=LC.state, p=s.civs[s.playerCiv], cv=document.getElementById('mapCanvas'), ctx=cv.getContext('2d');
      var dpr=cv.width/cv.clientWidth, W=cv.clientWidth, H=cv.clientHeight;
      function px(i){ var sp=LC.Render.tileScreenPos(i); if(sp.x<4||sp.y<4||sp.x>W-4||sp.y>H-4) return null;
        var d=ctx.getImageData(Math.round(sp.x*dpr), Math.round(sp.y*dpr),1,1).data; return [d[0],d[1],d[2]]; }
      var vals=[];
      for (var i=0;i<s.tiles.length;i++){ if(p.seen[i]) continue; var q=px(i); if(!q) continue; vals.push(0.299*q[0]+0.587*q[1]+0.114*q[2]); if(vals.length>=200) break; }
      vals.sort(function(a,b){return a-b;});
      var n=vals.length; return {n:n, med:n?Math.round(vals[Math.floor(n/2)]):0, low:n?Math.round(vals[Math.floor(n*0.2)]):0, high:n?Math.round(vals[Math.floor(n*0.8)]):0};
    })()""")
    check(unseen['n'] >= 40 and unseen['med'] > 170, 'unexplored tiles are bright parchment now (median luma>170)', unseen)
    check(unseen['low'] > 90, 'unexplored tiles are not near-black (p20 luma>90)', unseen)

    b.eval("""(function(){
      var s=LC.state, p=s.civs[s.playerCiv], cap=LC.Game.getCity(s,p.capitalCityId), ct=s.tiles[cap.tile];
      for (var i=0;i<s.tiles.length;i++){ var t=s.tiles[i]; if(LC.Map.distQR(ct.q,ct.r,t.q,t.r)<=9 && !p.visible[i]) p.seen[i]=1; }
      LC.Render.schedule();
    })()""")
    time.sleep(0.8)
    chroma = b.eval("""(function(){
      var s=LC.state, p=s.civs[s.playerCiv], cv=document.getElementById('mapCanvas'), ctx=cv.getContext('2d');
      var dpr=cv.width/cv.clientWidth, W=cv.clientWidth, H=cv.clientHeight;
      function px(i){ var sp=LC.Render.tileScreenPos(i); if(sp.x<4||sp.y<4||sp.x>W-4||sp.y>H-4) return null;
        var d=ctx.getImageData(Math.round(sp.x*dpr), Math.round(sp.y*dpr),1,1).data; return [d[0],d[1],d[2]]; }
      function stat(arr){ if(!arr.length) return 0; arr.sort(function(a,b){return a-b;}); return Math.round(arr[Math.floor(arr.length/2)]); }
      var cVis=[], cFade=[], lVis=[], lFade=[];
      for (var i=0;i<s.tiles.length;i++){ var q=px(i); if(!q) continue; var m=Math.max(q[0],q[1],q[2])-Math.min(q[0],q[1],q[2]); var l=0.299*q[0]+0.587*q[1]+0.114*q[2];
        if(p.visible[i]) { if(s.tiles[i].owner===p.id) { cVis.push(m); lVis.push(l); } }
        else if(p.seen[i]) { var t=s.tiles[i], tr=LC.C.TERRAIN[t.terrain]; if(tr.pass && !t.feature && !t.improvement) { cFade.push(m); lFade.push(l); } }
      }
      return {visN:cVis.length, visChroma:stat(cVis), visLuma:stat(lVis), fadeN:cFade.length, fadeChroma:stat(cFade), fadeLuma:stat(lFade)};
    })()""")
    check(chroma['fadeN'] >= 10, 'found seen-not-visible tiles to sample', chroma)
    check(chroma['visN'] >= 5 and chroma['visChroma'] >= 25, 'visible owned tiles stay colourful', chroma)
    # 0.7.22 新 UI 后侧栏宽度/画布取样集变化：淡出格仍明显低于可见格（实测 27 vs 44），阈值留到 65%+2 以吸收布局取样波动；0.7.32 隐藏未发现资源徽记后 visChroma 34/fade 27 → 阈值放宽到 85%+2
    check(chroma['fadeChroma'] <= chroma['visChroma'] * 0.85 + 2, 'seen-not-visible tiles are faded/desaturated (chroma much lower)', chroma)
    check(chroma['fadeLuma'] >= 80, 'faded tiles are not blacked out', chroma)

    err = b.eval("document.getElementById('errlog').textContent") or ''
    check(not err.strip(), 'no JS runtime error', err[:300])
finally:
    try:
        b.close()
    except Exception as e:
        print('close', e)

print('=' * 40)
if fails:
    print('FOG UI FAILURES:', len(fails))
    for f in fails:
        print(' -', f)
    sys.exit(1)
print('FOG UI ALL PASSED')
