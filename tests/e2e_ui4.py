# -*- coding: utf-8 -*-
"""UI 端到端测试（四）：0.2 战争与地图——战前评估/确认开战/战报/缩放/地图尺度/显式会合。"""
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


b = Browser(port=9341, profile=r"D:\game\tests\edge-cdp4")
try:
    # ---------- 地图尺度选择 ----------
    b.navigate(BASE)
    time.sleep(0.5)
    check(b.eval("document.querySelectorAll('[data-action=\"set-size\"]').length") == 4, "开始界面 4 个地图尺度按钮（标准/大型/超大/模拟地球预留）")
    check(b.eval("document.querySelectorAll('[data-action=\"set-size\"]:not([disabled])').length") == 3, "可选尺度只有 3 档（标准/大型/超大）")
    check(b.eval("!!document.querySelector('[data-action=\"set-size\"][data-size=\"earth\"]') && document.querySelector('[data-action=\"set-size\"][data-size=\"earth\"]').disabled"), "模拟地球为禁用预留按钮")
    b.click('[data-action="set-size"][data-size="xlarge"]')
    for _ in range(40):
        time.sleep(0.4)
        if b.eval("!!(LC.UI.preview && LC.UI.preview.cols === 198 && LC.UI.preview.rows === 129)"): break
    check(b.eval("LC.UI.preview.cols === 198 && LC.UI.preview.rows === 129"), "超大地图 198×129 生成（标准×3）", b.eval("LC.UI.preview.cols + 'x' + LC.UI.preview.rows"))
    b.click('[data-action="set-size"][data-size="large"]')
    for _ in range(30):
        time.sleep(0.3)
        if b.eval("!!(LC.UI.preview && LC.UI.preview.cols === 99 && LC.UI.preview.rows === 65)"): break
    check(b.eval("LC.UI.preview.cols === 99 && LC.UI.preview.rows === 65"), "大型地图 99×65 生成（标准×1.5）", b.eval("LC.UI.preview.cols + 'x' + LC.UI.preview.rows"))
    b.click('[data-action="set-size"][data-size="standard"]'); time.sleep(0.5)
    check(b.eval("LC.UI.preview.cols === 66 && LC.UI.preview.rows === 43"), "标准地图 66×43 生成", b.eval("LC.UI.preview.cols + 'x' + LC.UI.preview.rows"))
    # 用种子固定后从开始界面开局
    b.eval("document.getElementById('seedInput').value='mech-050-bridge'")
    b.click('[data-action="gen-world"]'); time.sleep(0.5)
    check(b.eval("!!document.querySelector('.start-screen')"), "换种子后仍在开始界面")
    b.click(".nation-card", 0); time.sleep(0.5)
    if b.eval("!!document.querySelector('[data-action=\"guide-close\"]')"):
        b.click('[data-action="guide-close"]'); time.sleep(0.3)
    check(b.eval("LC.state && LC.state.cols === 66 && LC.state.rows === 43"), "开局使用所选地图尺度（标准 66×43）")
    check(b.eval("Object.keys(LC.state.riverEdges).length > 0"), "地图含河流")
    check(b.eval("LC.state.strategic.length > 0 && LC.state.tiles.some(function(t){return t.terrain==='pass'})"), "地图含关隘与战略点")
    check(b.eval("LC.state.tiles.some(function(t){return t.feature==='ford'})"), "地图含渡口")

    # ---------- 缩放按钮 ----------
    b.click('[data-action="zoom-in"]'); time.sleep(0.25)
    z1 = b.eval("LC.Render.zoom")
    check(z1 > 1.01, "放大按钮生效", str(z1))
    b.click('[data-action="zoom-out"]'); time.sleep(0.25)
    check(b.eval("LC.Render.zoom") < z1, "缩小按钮生效")
    b.click('[data-action="zoom-reset"]'); time.sleep(0.25)
    check(abs(b.eval("LC.Render.zoom") - 1) < 1e-6, "全图按钮复位缩放")

    # ---------- 布置一场攻城：宣战 + 把主力放到敌都旁 ----------
    setup = b.eval("""(function(){
      var s=LC.state, G=LC.Game, M=LC.Map, C=LC.C;
      var civ=s.civs[s.playerCiv];
      var enemy=s.civs.filter(function(c){return c.alive && c.id!==civ.id;})[0];
      var ec=G.getCity(s, enemy.capitalCityId);
      G.declareWar(s, civ.id, enemy.id);
      var army=s.armies.filter(function(a){return a.owner===civ.id && !a.settler;})[0];
      var rings=M.neighborsOfTile(s, ec.tile).filter(function(t){
        var tr=C.TERRAIN[s.tiles[t].terrain];
        if(!tr.pass || G.cityCenterAt(s,t)) return false;
        if(s.armies.some(function(a){return a.tile===t;})) return false;
        var ow=s.tiles[t].owner;
        if(!(ow===null || ow===civ.id || ow===enemy.id)) return false;
        return isFinite(G.stepMoveCost(s,t,ec.tile));
      });
      if(!rings.length) return {error:'no ring'};
      var tpls=civ.templates.filter(function(id){return G.templateAvailable(s,civ,s.templates[id]);});
      army.divisions=[]; for(var i=0;i<8;i++) army.divisions.push({tpl:tpls[0], strength:100});
      army.tile=rings[0]; army.mp=G.maxArmyMP(s,army);
      if (G.updateFog) G.updateFog(s);
      LC.UI.selArmy=army.id; LC.UI.selTile=rings[0]; LC.UI.selCity=null; LC.UI.tab='army';
      LC.UI.refreshReach(); LC.UI.render(); LC.UI.validateSelection(); LC.UI.refreshReach(); LC.UI.render();
      var reach=G.reachableTiles(s,civ.id,army);
      return {army:army.id, target:ec.tile, ring:rings[0], enemy:enemy.id, cityHp:ec.hp, cityMax:ec.maxHp,
              attackReach: !!(reach[ec.tile]&&reach[ec.tile].attack), name:ec.name};
    })()""")
    print("setup:", setup)
    check(setup and not setup.get("error"), "成功布置攻城局面", str(setup))
    check(setup and setup.get("attackReach") is True, "目标城在可达格并标记为可进攻")
    hp0 = setup["cityHp"]

    # ---------- 点击红格 → 战前评估弹窗（不立即开战）----------
    b.eval("LC.UI.handleMapClick(%d)" % setup["target"]); time.sleep(0.45)
    check(b.eval("!!document.querySelector('.modal') && document.querySelector('.modal-title').textContent.indexOf('战前评估') >= 0"), "点击目标先弹出战前评估")
    check(b.eval("document.querySelectorAll('.modal [data-action=\"attack-confirm\"]').length") == 3, "评估中列出三种战术")
    check(b.eval("document.querySelectorAll('.modal .grid2 .card').length") == 2, "评估中分列攻守战力拆解")
    check(b.eval("(document.querySelector('.modal-body').textContent||'').indexOf('兵种克制') >= 0 && (document.querySelector('.modal-body').textContent||'').indexOf('基础战力') >= 0"), "评估逐项列出国策/主将/克制等来源")
    check(b.eval("LC.state.civs[LC.state.playerCiv].wars.length") >= 1, "已处于战争状态")
    hp_before_cancel = b.eval("LC.Game.getCity(LC.state, LC.state.cities.filter(function(c){return c.tile===%d})[0].id).hp" % setup["target"])
    check(hp_before_cancel == hp0, "弹出评估时尚未开战（城防未变）")
    shot(b, "v02_attack_preview.png")

    # 取消
    b.click('[data-action="attack-cancel"]', 0); time.sleep(0.3)
    check(b.eval("document.getElementById('overlay').classList.contains('hidden')"), "「再想想」关闭评估弹窗")
    check(b.eval("LC.state.armies.some(function(a){return a.id==='%s' && a.tile===%d && a.mp>0})" % (setup["army"], setup["ring"])), "取消后军队仍在原地、未耗行军力")

    # 再次评估并开战
    b.eval("LC.UI.handleMapClick(%d)" % setup["target"]); time.sleep(0.4)
    # 选一个可用的战术按钮（突击）
    b.click('.modal [data-action="attack-confirm"][data-tactic="assault"]'); time.sleep(0.6)
    check(b.eval("document.querySelector('.modal-title') && document.querySelector('.modal-title').textContent === '战报'"), "确认后弹出战报", b.eval("document.querySelector('.modal-title') && document.querySelector('.modal-title').textContent"))
    body = b.eval("document.querySelector('.modal-body').textContent") or ""
    check("攻城" in body or "陷城" in body, "战报包含攻城结果")
    check("攻城明细" in body or "城防" in body, "战报显示战力与城防明细")
    shot(b, "v02_battle_report.png")
    b.click('.modal [data-action="modal-close"]'); time.sleep(0.45)
    if b.eval("!!document.querySelector('[data-action=\"ceremony-close\"]')"):
        b.click('[data-action="ceremony-close"]'); time.sleep(0.45)
    check(b.eval("document.getElementById('overlay').classList.contains('hidden')"), "战报关闭后回到游戏")
    check(b.eval("document.getElementById('errlog').textContent").strip() == "", "战前评估/战报流程无 JS 错误", b.eval("document.getElementById('errlog').textContent")[:300])

    # ---------- 显式会合 ----------
    merge_setup = b.eval("""(function(){
      var s=LC.state, G=LC.Game, M=LC.Map, C=LC.C;
      var civ=s.civs[s.playerCiv];
      var army=s.armies.filter(function(a){return a.owner===civ.id && !a.settler && a.divisions.length>0;})[0];
      if(!army) return {error:'no army'};
      army.mp = G.maxArmyMP(s, army);
      var nb=M.neighborsOfTile(s, army.tile).filter(function(t){
        return C.TERRAIN[s.tiles[t].terrain].pass && !G.cityCenterAt(s,t) && !s.armies.some(function(a){return a.tile===t;}) && isFinite(G.stepMoveCost(s,army.tile,t));
      });
      if(!nb.length) return {error:'no adjacent empty tile', tile:army.tile};
      var a2=G._internal.newArmy(s, civ.id, nb[0]);
      a2.divisions.push({tpl:civ.templates[0], strength:100});
      LC.UI.selArmy=army.id; LC.UI.selTile=army.tile; LC.UI.selCity=null; LC.UI.tab='army'; LC.UI.refreshReach(); LC.UI.render();
      return {army:army.id, a2:a2.id, divs:army.divisions.length, hasBtn: !!document.querySelector('[data-action=\"army-merge\"]')};
    })()""")
    print("merge setup:", merge_setup)
    check(merge_setup and not merge_setup.get("error"), "布置相邻友军", str(merge_setup))
    if merge_setup and not merge_setup.get("error"):
        check(merge_setup.get("hasBtn") is True, "军团页出现显式「与此军会合」按钮")
        b.click('[data-action="army-merge"]'); time.sleep(0.45)
        check(b.eval("!LC.state.armies.some(function(a){return a.id==='%s'})" % merge_setup["a2"]), "会合后小军团并入")
        check(b.eval("LC.state.armies.some(function(a){return a.id==='%s' && a.divisions.length===%d})" % (merge_setup["army"], merge_setup["divs"] + 1)), "会合后主力多出一队")
        check(b.eval("LC.UI.selArmy") == merge_setup["army"], "会合后选中项切到合并后的军团")

    # ---------- 终局无错误 ----------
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
    print("E2E4 FAILURES:", len(fails))
    for f in fails:
        print(" -", f)
    sys.exit(1)
print("E2E4 ALL PASSED")
