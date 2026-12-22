# -*- coding: utf-8 -*-
"""0.4 第四版 UI：天时天气、世界奇观营造、风味国策入口、预设行军令、资源开关。"""
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cdp import Browser  # noqa: E402

BASE = "file:///D:/game/index.html"
fails = []


def check(cond, name, extra=""):
    if cond:
        print("PASS -", name)
    else:
        print("FAIL -", name, extra); fails.append(name)


b = Browser(port=9349, profile=r"D:\game\tests\edge-cdp10")
try:
    b.navigate(BASE + "?autostart=1&seed=alpha&civ=0", wait=1.8)
    b.eval("(function(){ LC.UI.guideShown = true; LC.UI.closeOverlay && LC.UI.closeOverlay(); })()")
    time.sleep(0.25)
    top = b.eval("document.getElementById('topbar').textContent") or ""
    check("天时" in top, "顶栏显示天时天气", top[:120])
    # 准备城市：科技/金、选都城
    prep = b.eval("""(function(){
      var s=LC.state, G=LC.Game, civ=s.civs[s.playerCiv];
      ['masonry','navigation','writing','bronze','agriculture','rites','iron','riding'].forEach(function(t){ if(civ.techs.indexOf(t)<0) civ.techs.push(t); });
      civ.gold = 500;
      var cap=G.getCity(s, civ.capitalCityId);
      cap.prodStock = 0;
      // 0.7.16 奇观要占格：在首都领地内造一个沙漠空格给金字塔选址
      var site = -1;
      for (var i = 0; i < cap.tiles.length; i++) {
        var ti = cap.tiles[i], tt = s.tiles[ti];
        if (ti !== cap.tile && !LC.C.TERRAIN[tt.terrain].water && !G.cityCenterAt(s, ti) && !tt.wonder && !tt.feature && !tt.improvement) { site = ti; break; }
      }
      if (site >= 0) { var ts = s.tiles[site]; ts.terrain = 'desert'; ts.feature = null; ts.improvement = null; ts.owner = civ.id; }
      LC.UI.selCity=cap.id; LC.UI.selTile=cap.tile; LC.UI.selArmy=null; LC.UI.tab='city'; LC.UI.render();
      return {cap:cap.id, site:site};
    })()""")
    time.sleep(0.35)
    site = prep.get("site", -1)
    txt = b.eval("document.querySelector('#tabContent').textContent") or ""
    check("世界奇观" in txt, "城市页出现世界奇观区块")
    check(b.eval("!!document.querySelector('[data-action=\"queue-wonder\"][data-id=\"pyramid\"]:not([disabled])')"), "可营造大金字塔按钮可见")
    b.click('[data-action="queue-wonder"][data-id="pyramid"]'); time.sleep(0.35)
    check(b.eval("!!(LC.UI.wonderMode && LC.UI.wonderMode.wonderId === 'pyramid')"), "点击营造进入奇观选址模式")
    if site is not None and site >= 0:
        b.eval("LC.Render.centerOnTile(%d)" % site); time.sleep(0.35)
        pos = b.eval("""(function(){var sp=LC.Render.tileScreenPos(%d); var r=document.getElementById('mapCanvas').getBoundingClientRect(); return [r.left+sp.x, r.top+sp.y];})()""" % site)
        b.send('Input.dispatchMouseEvent', {'type':'mousePressed','x':pos[0],'y':pos[1],'button':'left','buttons':1,'clickCount':1})
        b.send('Input.dispatchMouseEvent', {'type':'mouseReleased','x':pos[0],'y':pos[1],'button':'left','buttons':0,'clickCount':1})
        time.sleep(0.4)
    q = b.eval("(function(){var s=LC.state, civ=s.civs[s.playerCiv], cap=LC.Game.getCity(s, civ.capitalCityId); return {queued: cap.queue.some(function(x){return x.kind==='wonder'&&x.id==='pyramid';}), gold:civ.gold, goldCost: LC.C.WONDER_BY_ID.pyramid.gold};})()")
    check(q and q["queued"] and q["gold"] == 500 - q["goldCost"], "点击营造：奇观入队并扣金", str(q))
    b.eval("(function(){var s=LC.state, civ=s.civs[s.playerCiv], cap=LC.Game.getCity(s, civ.capitalCityId); cap.prodStock=999; LC.Game._internal.processEconomy(s,civ); LC.UI.render();})()")
    time.sleep(0.3)
    check(b.eval("(LC.Game.getCity(LC.state, LC.Game.getCity(LC.state, LC.state.civs[LC.state.playerCiv].capitalCityId).id).wonders||[]).indexOf('pyramid')>=0"), "奇观营造完成并记入城市")
    # 风味国策
    b.eval("""(function(){var s=LC.state, G=LC.Game, civ=s.civs[s.playerCiv]; var cap=G.getCity(s,civ.capitalCityId); var b=LC.C.BUILDINGS.filter(function(x){return (x.effects.sci||0)>0||(x.effects.culture||0)>0;})[0]; if(b && cap.buildings.indexOf(b.id)<0) cap.buildings.push(b.id); LC.UI.tab='focus'; LC.UI.render();})()""")
    time.sleep(0.35)
    ftxt = b.eval("document.querySelector('#tabContent').textContent") or ""
    check("华夏 · 礼乐天下" in ftxt, "满足条件后国策页出现风味国策", ftxt[:160])
    check(b.eval("!!document.querySelector('[data-action=\"focus-branch\"][data-branch=\"flavor_han\"]')"), "风味国策支线按钮可切换")
    b.click('[data-action="focus-branch"][data-branch="flavor_han"]'); time.sleep(0.35)
    ftxt2 = b.eval("document.querySelector('#tabContent').textContent") or ""
    check("史官制度" in ftxt2, "切换到华夏风味支线并显示节点")
    # 预设行军令
    sel = b.eval("""(function(){
      var s=LC.state, G=LC.Game, civ=s.civs[s.playerCiv], M=LC.Map;
      var army=s.armies.find(function(a){return a.owner===civ.id && !a.settler && a.divisions.length;});
      if(!army) return null;
      for(var zi=0; zi<s.tiles.length; zi++){ civ.seen[zi]=1; civ.visible[zi]=1; }
      LC.UI.selArmy=army.id; LC.UI.selTile=army.tile; LC.UI.selCity=null; LC.UI.tab='army'; LC.UI.refreshReach(); LC.UI.render();
      return {id:army.id, tile:army.tile};
    })()""")
    time.sleep(0.35)
    check(b.eval("!!document.querySelector('[data-action=\"army-order\"]')"), "军团面板出现预设自动行军按钮")
    if sel:
        b.click('[data-action="army-order"]'); time.sleep(0.3)
        check(b.eval("LC.UI.orderMode === '%s'" % sel["id"]), "点击后进入选目标模式")
        tgt = b.eval("""(function(){
          var s=LC.state, G=LC.Game, civ=s.civs[s.playerCiv], M=LC.Map, a=G.getArmy(s, LC.UI.selArmy);
          for(var ti=0; ti<s.tiles.length; ti++){
            var t=s.tiles[ti];
            if(ti===a.tile || !LC.C.TERRAIN[t.terrain].pass || G.cityCenterAt(s,ti) || s.armies.some(function(x){return x.tile===ti;})) continue;
            if(t.owner!==null && t.owner!==civ.id) continue;
            var p=G.findPath(s, civ.id, a.tile, ti, {settler:a.settler, fleet:!!a.fleet});
            if(p && p.cost > (a.mp||3) + 1) return ti;
          }
          return -1;
        })()""")
        if tgt >= 0:
            b.eval("LC.UI.handleMapClick(%d)" % tgt); time.sleep(0.35)
            check(b.eval("LC.Game.getArmy(LC.state, '%s').order && LC.Game.getArmy(LC.state, '%s').order.tile === %d" % (sel["id"], sel["id"], tgt)), "点地图目标格后写入行军令")
            check(b.eval("LC.UI.orderMode === null"), "设置后退出选目标模式")
            check(b.eval("(document.querySelector('#tabContent').textContent||'').indexOf('预设行军令')>=0"), "军团面板显示已设行军令与取消按钮")
        else:
            print("SKIP - 无可用的相邻目标格")
    # 资源开关
    if b.eval("!!document.querySelector('#mapCtrls [data-action=\"toggle-res\"]')"):
        before = b.eval("LC.Render.showRes !== false")
        b.click('#mapCtrls [data-action="toggle-res"]'); time.sleep(0.3)
        after = b.eval("LC.Render.showRes !== false")
        check(before != after, "资源按钮可切换资源/地貌标记显示")
    err = b.eval("document.getElementById('errlog').textContent") or ""
    check(not err.strip(), "全程无 JS 运行时错误", err[:300])
finally:
    try:
        b.close()
    except Exception as e:
        print("close", e)

print("=" * 40)
if fails:
    print("E2E10 FAILURES:", len(fails))
    for f in fails:
        print(" -", f)
    sys.exit(1)
print("E2E10 ALL PASSED")
