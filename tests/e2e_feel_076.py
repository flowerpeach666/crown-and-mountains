# -*- coding: utf-8 -*-
"""0.7.6 手感包 UI 冒烟：选格容错、悬停预览、平滑缩放、快捷键、顶栏浮字、岁末摘要跳过、音效开关。"""
import sys, time, urllib.parse
sys.path.insert(0, 'tests')
from cdp import Browser

URL = 'file:///D:/game/' + urllib.parse.quote('王冠与山河.html')
fails = []
def check(cond, name, extra=''):
    print(('PASS - ' if cond else 'FAIL - ') + name + ((' | ' + str(extra)) if (not cond and extra) else ''))
    if not cond: fails.append(name)

b = Browser(port=9433, profile=r'D:\game\tests\edge-feel-076')
try:
    b.navigate(URL, wait=1.8)
    # 新局（跳过引导）
    b.eval("(function(){var s=LC.Game.newGame('feel-076-ui'); LC.Game.beginGame(s,0); LC.state=s; LC.UI.afterNewGame(true); LC.UI.render(); return true;})()")
    time.sleep(0.4)
    check(b.eval("!!LC.Render.pickTile && !!LC.Render.zoomAtSmooth && !!LC.Render.centerOnTileSmooth"), '手感 API 已导出（pickTile/zoomAtSmooth/centerOnTileSmooth）')

    # ---- 1) 选格容错：点偏 7px 仍能选中己方军队 ----
    pos = b.eval("""(function(){
      var s=LC.state, c=s.civs[s.playerCiv], G=LC.Game;
      var a=s.armies.filter(function(x){return x.owner===c.id && !x.settler;})[0] || s.armies.filter(function(x){return x.owner===c.id;})[0];
      var sp=LC.Render.tileScreenPos(a.tile); var r=document.getElementById('mapCanvas').getBoundingClientRect();
      return [r.left+sp.x+7, r.top+sp.y+7, a.id, a.tile, sp.x, sp.y];
    })()""")
    for typ in ('mousePressed', 'mouseReleased'):
        b.send('Input.dispatchMouseEvent', {'type': typ, 'x': pos[0], 'y': pos[1], 'button': 'left', 'clickCount': 1})
    time.sleep(0.35)
    sel = b.eval("LC.UI.selArmy ? LC.UI.selArmy : (LC.UI.selCity || null)")
    check(sel is not None and (sel == pos[2] or b.eval("LC.UI.selCity === LC.state.civs[LC.state.playerCiv].capitalCityId")), '点偏 7px 仍能选中（吸附到可操作格）', sel)

    # ---- 2) 悬停预览：可进军提示 + 路径；可进攻提示 ----
    hv = b.eval("""(function(){
      var s=LC.state,c=s.civs[s.playerCiv],G=LC.Game,UI=LC.UI;
      var a=UI.selArmy?G.getArmy(s,UI.selArmy):null;
      if(!a){ var o=s.armies.filter(function(x){return x.owner===c.id;})[0]; UI.selArmy=o.id; UI.refreshReach(); a=o; }
      var reach=G.reachableTiles(s,c.id,a);
      var mv=-1, atk=-1;
      Object.keys(reach).forEach(function(k){ if(reach[k].attack){ if(atk<0) atk=Number(k); } else if(mv<0) mv=Number(k); });
      return {mv:mv, atk:atk, army:a.tile};
    })()""")
    if hv['mv'] >= 0:
        mp = b.eval("(function(){var sp=LC.Render.tileScreenPos(%d); var r=document.getElementById('mapCanvas').getBoundingClientRect(); return [r.left+sp.x, r.top+sp.y];})()" % hv['mv'])
        b.send('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': mp[0], 'y': mp[1]})
        time.sleep(0.2)
        tip = b.eval("document.getElementById('hoverTip').textContent")
        check(('可进军' in (tip or '')), '悬停可达格显示可进军与耗行动力', tip)
        check(b.eval("!!(LC.Render._hovPath && LC.Render._hovPath.length > 1)"), '悬停可达格绘制路径预览')
    if hv['atk'] >= 0:
        ap = b.eval("(function(){var sp=LC.Render.tileScreenPos(%d); var r=document.getElementById('mapCanvas').getBoundingClientRect(); return [r.left+sp.x, r.top+sp.y];})()" % hv['atk'])
        b.send('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': ap[0], 'y': ap[1]})
        time.sleep(0.2)
        tip2 = b.eval("document.getElementById('hoverTip').textContent")
        check('可进攻' in (tip2 or '') and ('胜率' in (tip2 or '')), '悬停可攻击格显示可进攻与预计胜率', tip2)

    # ---- 3) 平滑缩放（滚轮以鼠标为锚点） ----
    z0 = b.eval("LC.Render.zoom")
    cpos = b.eval("(function(){var r=document.getElementById('mapCanvas').getBoundingClientRect(); return [r.left+r.width/2, r.top+r.height/2];})()")
    b.send('Input.dispatchMouseEvent', {'type': 'mouseWheel', 'x': cpos[0], 'y': cpos[1], 'deltaX': 0, 'deltaY': -240})
    time.sleep(0.35)
    z1 = b.eval("LC.Render.zoom")
    check(z1 > z0 + 0.05, '滚轮平滑放大生效', 'z %s -> %s' % (z0, z1))
    b.send('Input.dispatchMouseEvent', {'type': 'mouseWheel', 'x': cpos[0], 'y': cpos[1], 'deltaX': 0, 'deltaY': 480})
    time.sleep(0.35)
    # 重置视角
    b.click('[data-action="zoom-reset"]'); time.sleep(0.35)

    # ---- 4) 快捷键：1~9 切页签 ----
    b.eval("document.dispatchEvent(new KeyboardEvent('keydown', {key:'4', bubbles:true}))")
    time.sleep(0.2)
    check(b.eval("LC.UI.tab") == 'army', '数字键 4 切换到军团页')
    b.eval("document.dispatchEvent(new KeyboardEvent('keydown', {key:'1', bubbles:true}))")
    time.sleep(0.2)
    check(b.eval("LC.UI.tab") == 'city', '数字键 1 切换回城市页')

    # ---- 5) 空格结束本年 + 回车确认 + 顶栏浮字 ----
    b.eval("LC.UI.deselectArmy()")
    b.eval("document.dispatchEvent(new KeyboardEvent('keydown', {key:' ', code:'Space', bubbles:true}))")
    time.sleep(0.35)
    title1 = b.eval("document.querySelector('#overlay .modal .modal-title') ? document.querySelector('#overlay .modal .modal-title').textContent : ''")
    check(title1 in ('岁末结算', '还没行动完'), '空格触发结束本年（或未完成确认）', title1)
    if title1 == '还没行动完':
        b.eval("document.dispatchEvent(new KeyboardEvent('keydown', {key:'Enter', bubbles:true}))")
        time.sleep(0.35)
        title1 = b.eval("document.querySelector('#overlay .modal .modal-title') ? document.querySelector('#overlay .modal .modal-title').textContent : ''")
    ok_sum = (title1 == '岁末结算') or b.eval("!!document.querySelector('[data-action=\"summary-continue\"]')")
    check(ok_sum, '回车确认未完成提示后进入岁末结算', title1)
    if b.eval("!!document.querySelector('[data-action=\"summary-continue\"]')"):
        check(b.eval("!!document.querySelector('[data-change=\"skip-summary\"]')"), '岁末结算含“不再提示岁末摘要”开关')
        b.eval("document.dispatchEvent(new KeyboardEvent('keydown', {key:'Enter', bubbles:true}))")
        time.sleep(0.25)
        check(b.eval("document.getElementById('overlay').classList.contains('hidden') || !document.querySelector('#overlay .modal')"), '回车关闭岁末结算（进入下一年）')
        nfloat = b.eval("document.querySelectorAll('#topbar .float-num').length")
        check(nfloat > 0, '岁末结算关闭后顶栏出现数值浮字', nfloat)

    # ---- 6) 音效开关与合成音效 ----
    click_txt = b.eval("document.querySelector('[data-action=\"toggle-sfx\"]') ? document.querySelector('[data-action=\"toggle-sfx\"]').textContent : ''")
    check('音效' in (click_txt or ''), '顶栏有音效开关', click_txt)
    sfx0 = b.eval("LC.Indie.audio.settings.sfx")
    b.click('[data-action="toggle-sfx"]'); time.sleep(0.25)
    sfx1 = b.eval("LC.Indie.audio.settings.sfx")
    check(sfx1 == 0, '点击音效开关可静音', 'sfx %s -> %s' % (sfx0, sfx1))
    b.click('[data-action="toggle-sfx"]'); time.sleep(0.25)
    sfx2 = b.eval("LC.Indie.audio.settings.sfx")
    check(sfx2 > 0, '再次点击恢复音效', sfx2)
    names = b.eval("Object.keys(LC.Indie.audio.sfx).join(',')")
    for nm in ('move', 'battle', 'capture', 'war', 'event', 'victory', 'error', 'coin'):
        check(nm in (names or ''), '合成音效已注册：' + nm)
    err = (b.eval("document.getElementById('errlog').textContent") or '').strip()
    check(not err, '全程无 JS 错误', err[:200])
    print('FEEL UI SUMMARY: %d failures' % len(fails))
finally:
    b.close()
sys.exit(1 if fails else 0)
