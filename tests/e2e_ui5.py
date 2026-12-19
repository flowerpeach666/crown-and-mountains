# -*- coding: utf-8 -*-
"""UI 端到端测试（五）：0.2 第二轮——工程队修路/改良、镇与升格、朝臣任务、水师。"""
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cdp import Browser  # noqa: E402

BASE = "file:///D:/game/index.html"
SHOTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "shots")
fails = []


def check(cond, name, extra=""):
    if cond:
        print("PASS -", name)
    else:
        print("FAIL -", name, extra); fails.append(name)


def shot(b, name):
    b.screenshot(os.path.join(SHOTS, name))


b = Browser(port=9343, profile=r"D:\game\tests\edge-cdp5")
try:
    b.navigate(BASE + "?autostart=1&seed=alpha&civ=0", wait=1.8)
    b.eval("(function(){var s=LC.state,civ=s.civs[s.playerCiv]; civ.gold=600; if(civ.techs.indexOf('masonry')<0) civ.techs.push('masonry'); LC.UI.tab='city'; LC.UI.render();})()")
    time.sleep(0.25)

    # ---------- 工程队：征募 ----------
    check(b.eval("!!document.querySelector('[data-action=\"queue-engineer\"]')"), "城市页出现工程队按钮")
    b.click('[data-action="queue-engineer"]'); time.sleep(0.3)
    check(b.eval("LC.state.cities.some(function(c){return c.owner===LC.state.playerCiv && c.queue.some(function(q){return q.kind==='engineer'})})"), "工程队入队")
    b.eval("(function(){var s=LC.state,civ=s.civs[s.playerCiv]; var c=LC.Game.getCity(s, LC.UI.selCity); c.prodStock=999; LC.Game._internal.processEconomy(s,civ); LC.UI.validateSelection(); LC.UI.refreshReach(); LC.UI.render();})()")
    time.sleep(0.3)
    eng = b.eval("(function(){var s=LC.state,civ=s.civs[s.playerCiv]; var a=s.armies.find(function(x){return x.owner===civ.id && x.engineer;}); return a?a.id:null;})()")
    check(eng is not None, "工程队生产完成")

    # 把工程队放到一块本国非城中心陆地（便于测修路/改良）
    b.eval("""(function(){
      var s=LC.state, civ=s.civs[s.playerCiv], G=LC.Game, C=LC.C;
      var eng=G.getArmy(s,'%s'); var target=null;
      var cap=G.getCity(s, civ.capitalCityId);
      cap.tiles.forEach(function(ti){ var t=s.tiles[ti]; if(!target && t.owner===civ.id && C.TERRAIN[t.terrain].pass && !G.cityCenterAt(s,ti) && !s.armies.some(function(a){return a.tile===ti;}) && !t.road) target=t; });
      if(!target){ target=s.tiles.find(function(t){return C.TERRAIN[t.terrain].pass && !G.cityCenterAt(s,t.i) && !s.armies.some(function(a){return a.tile===t.i;}) && !t.road;}); }
      eng.tile=target.i; eng.mp=3;
      LC.UI.selArmy=eng.id; LC.UI.selCity=null; LC.UI.selTile=eng.tile; LC.UI.tab='army'; LC.UI.refreshReach(); LC.UI.render();
    })()""" % eng)
    time.sleep(0.35)
    check(b.eval("!!document.querySelector('[data-action=\"build-road\"]:not([disabled])')"), "工程队面板出现可用的修路按钮")
    b.click('[data-action="build-road"]'); time.sleep(0.3)
    check(b.eval("LC.state.tiles[LC.Game.getArmy(LC.state,'%s').tile].road === true" % eng), "修路：地块获得驰道")
    # 改良：传送到可修农田/牧场的本国空地
    imp_ready = b.eval("""(function(){
      var s=LC.state, civ=s.civs[s.playerCiv], G=LC.Game, C=LC.C;
      var eng=G.getArmy(s,'%s'); var target=null;
      civ.cities.forEach(function(cid){ var c=G.getCity(s,cid); if(!c) return; c.tiles.forEach(function(ti){ var t=s.tiles[ti]; if(!target && t.owner===civ.id && C.TERRAIN[t.terrain].pass && !G.cityCenterAt(s,ti) && !t.improvement && !s.armies.some(function(a){return a.tile===ti;}) && ['plains','grassland','forest','hills'].indexOf(t.terrain)>=0) target=t; }); });
      if(!target) return false;
      eng.tile=target.i; eng.mp=3; LC.UI.selArmy=eng.id; LC.UI.selTile=eng.tile; LC.UI.tab='army'; LC.UI.refreshReach(); LC.UI.render();
      return target.i;
    })()""" % eng)
    time.sleep(0.35)
    check(imp_ready is not False, "找到可改良的本国地块")
    if imp_ready is not False:
        b.click('[data-action="build-improvement"]:not([disabled])'); time.sleep(0.3)
        check(b.eval("!!LC.state.tiles[%d].improvement" % imp_ready), "工程队修成地块改良", str(b.eval("LC.state.tiles[%d]" % imp_ready)))
    shot(b, "v02b_engineer.png")

    # ---------- 镇：建镇 → 专精 → 升格 ----------
    town_setup = b.eval("""(function(){
      var s=LC.state, civ=s.civs[s.playerCiv], G=LC.Game, C=LC.C;
      var site=-1; for(var i=0;i<s.tiles.length;i++){ if(G.canFoundCity(s,civ.id,i)){site=i;break;} }
      if(site<0) return {error:'no site'};
      var a=G._internal.newArmy(s, civ.id, site); a.settler=true; // 新Army直接设settler即可被UI识别
      LC.UI.selArmy=a.id; LC.UI.selTile=site; LC.UI.selCity=null; LC.UI.tab='army'; LC.UI.refreshReach(); LC.UI.render();
      return {army:a.id, site:site, btn: !!document.querySelector('[data-action="found-town"]:not([disabled])')};
    })()""")
    print("town setup:", town_setup)
    check(town_setup and not town_setup.get("error") and town_setup.get("btn") is True, "拓荒队面板出现「在此建镇」")
    if town_setup and not town_setup.get("error"):
        b.click('[data-action="found-town"]'); time.sleep(0.4)
        check(b.eval("LC.UI.selCity && LC.Game.getCity(LC.state, LC.UI.selCity).kind === 'town'"), "点击建镇后生成镇并打开镇面板")
        check(b.eval("LC.UI.tab === 'city' && document.querySelector('#tabContent').textContent.indexOf('镇 · 次级聚落') >= 0"), "城市页显示镇面板")
        b.click('[data-action="town-spec"][data-spec="trade"]'); time.sleep(0.35)
        check(b.eval("LC.Game.getCity(LC.state, LC.UI.selCity).spec === 'trade'"), "镇择定商埠专精")
        b.eval("(function(){ LC.state.civs[LC.state.playerCiv].gold = 600; LC.UI.render(); })()")
        time.sleep(0.25)
        b.click('[data-action="upgrade-town"]'); time.sleep(0.35)
        check(b.eval("LC.Game.getCity(LC.state, LC.UI.selCity).kind === 'city'"), "镇升格为城")
        shot(b, "v02b_town.png")

    # ---------- 朝臣任务 ----------
    b.click('[data-action="tab"][data-tab="court"]'); time.sleep(0.3)
    check(b.eval("document.querySelector('#tabContent').textContent.indexOf('朝臣任务') >= 0"), "朝堂页显示朝臣任务汇总")
    tid = b.eval("""(function(){
      var s=LC.state, civ=s.civs[s.playerCiv], G=LC.Game;
      var ch=G.getCourtiers(s,civ).find(function(c){return c.age>=16 && !c.office && !c.armyId && !c.governs && !c.task;});
      return ch ? ch.id : null;
    })()""")
    check(tid is not None, "存在可派差遣的闲居朝臣")
    if tid is not None:
        b.eval("(function(){var sel=document.querySelector('select[data-change=\"assign-char\"][data-char=\"%s\"]'); sel.value='task:trade'; sel.dispatchEvent(new Event('change',{bubbles:true}));})()" % tid)
        time.sleep(0.35)
        check(b.eval("LC.state.chars['%s'].task === 'trade'" % tid), "朝堂下拉可派朝臣任务（通商）")
        check(b.eval("(document.querySelector('#tabContent').textContent||'').indexOf('当前合计') >= 0"), "任务汇总显示当前合计效果")
        shot(b, "v02b_tasks.png")

    # ---------- 水师 ----------
    coast = b.eval("""(function(){
      var s=LC.state, civ=s.civs[s.playerCiv], G=LC.Game;
      var c=civ.cities.map(function(id){return G.getCity(s,id);}).find(function(x){return x && x.kind!=='town' && G.cityHasCoast(s,x);});
      if(!c) return null;
      if(c.buildings.indexOf('port')<0) c.buildings.push('port');
      if(civ.techs.indexOf('masonry')<0) civ.techs.push('masonry');
      if(civ.techs.indexOf('navigation')<0) civ.techs.push('navigation');
      civ.gold = 400;
      LC.UI.selCity=c.id; LC.UI.selTile=c.tile; LC.UI.selArmy=null; LC.UI.tab='city'; LC.UI.render();
      return c.id;
    })()""")
    if coast:
        time.sleep(0.3)
        check(b.eval("!!document.querySelector('[data-action=\"queue-ship\"]')"), "港口城市出现营造战船按钮")
        b.click('[data-action="queue-ship"]'); time.sleep(0.3)
        b.eval("(function(){var s=LC.state,civ=s.civs[s.playerCiv]; var c=LC.Game.getCity(s, LC.UI.selCity); c.prodStock=999; LC.Game._internal.processEconomy(s,civ); LC.UI.render();})()")
        time.sleep(0.25)
        check(b.eval("(LC.state.civs[LC.state.playerCiv].navy||0) >= 1"), "战船建成，水师 +1")
        check(b.eval("LC.state.armies.some(function(a){return a.owner===LC.state.playerCiv && a.fleet && LC.C.TERRAIN[LC.state.tiles[a.tile].terrain].water;})"), "战船成为水面上可选中的水师单位")
        check(b.eval("document.querySelector('#topbar').textContent.indexOf('水师') >= 0"), "顶栏显示水师数量")
        shot(b, "v02b_navy.png")
    else:
        print("SKIP - 首都圈不临海，跳过水师 UI 检查")

    err = b.eval("document.getElementById('errlog').textContent") or ""
    check(not err.strip(), "全程无 JS 运行时错误", err[:400])
    if b.console:
        print("console tail:", b.console[-6:])
finally:
    try:
        b.close()
    except Exception as e:
        print("close", e)

print("=" * 40)
if fails:
    print("E2E5 FAILURES:", len(fails))
    for f in fails:
        print(" -", f)
    sys.exit(1)
print("E2E5 ALL PASSED")
