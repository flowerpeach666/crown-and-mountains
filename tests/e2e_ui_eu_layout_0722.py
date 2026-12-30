# -*- coding: utf-8 -*-
"""0.7.22 新 UI 布局（EU4 骨架，M1+M2）回归：index.html
- 顶栏：7 个图标导航（6 个 goto-tab + 资源账）+ 旧按钮全部可见可点；
- 左侧 #mapModes 5 项/折叠记忆；#mapLegend 政治图例 >= 9 span；
- #mapCtrls 旧 6 按钮保持、toggle-3d 文本仍为 3D；
- 侧栏可收起 -> #outliner 概览显示真实数据 -> 可展开回来；
- 城市 : .cp-stats / .cp-tabs 锚点子页签（不隐藏内容）；军团 .unit-panel 头部 3 格；
- 跟随按钮在 2D 隐藏，toggle 动作更新 LC.UI.followMove 与 localStorage；
- 1024x600 矮窗：toggle-3d 仍最上层且不被引导卡盖住。
"""
import json
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from cdp import Browser  # noqa: E402

BASE = 'file:///D:/game/index.html'
SHOTS = os.path.join(HERE, '..', 'shots')
os.makedirs(SHOTS, exist_ok=True)
fails = []


def check(cond, name, extra=''):
    print(('PASS - ' if cond else 'FAIL - ') + name + ('' if cond else (' | ' + str(extra))), flush=True)
    if not cond:
        fails.append(name)


# ---------------- 1600x1000 主流程 ----------------
b = Browser(port=9661, profile=os.path.join(HERE, 'edge-eu-layout-0722'))
try:
    b.navigate(BASE + '?autostart=1&seed=eu-layout-0722&civ=0', wait=2.0)
    b.eval("(function(){ if (LC.UI && LC.UI.closeOverlay) LC.UI.closeOverlay(); return true; })()")
    time.sleep(0.35)

    info = b.eval("""(function(){
      var q=function(s){return document.querySelectorAll(s).length};
      var leg=document.getElementById('mapLegend');
      var on=document.querySelector('#mapModes .mm.on');
      var vis=['help','tutorial-open','toggle-sfx','top-more','res-ledger','save','load','open-menu'].map(function(a){
        var el=document.querySelector('#topbar [data-action="'+a+'"]');
        if(!el) return [a,false,false];
        var r=el.getBoundingClientRect();
        if(!(r.width>0 && r.height>0)) return [a,false,false];
        var top=document.elementFromPoint(r.left+r.width/2, r.top+r.height/2);
        var hit=!!(top && top.closest && top.closest('[data-action]') && top.closest('[data-action]').getAttribute('data-action')===a);
        return [a,true,hit];
      });
      var ctrls=['zoom-in','zoom-out','zoom-reset','toggle-res','toggle-3d'].map(function(a){
        var el=document.querySelector('#mapCtrls [data-action="'+a+'"]');
        if(!el) return [a,false];
        var r=el.getBoundingClientRect();
        return [a, r.width>0 && r.height>0];
      });
      // toggle-garrison 只在 3D 显示（旧 CSS 规则），这里只要求在 DOM 中存在
      ctrls.push(['toggle-garrison-dom', !!document.querySelector('#mapCtrls [data-action="toggle-garrison"]')]);
      var fb=document.querySelector('[data-action="toggle-follow"]');
      var fbDisp=getComputedStyle(fb).display;
      return {
        err:(document.getElementById('errlog').textContent||'').trim(),
        tabs:q('#tabs .tab'), moreBtn:q('#topbar [data-action="pages-menu"]'), modes:q('#mapModes .mm'), on:q('#mapModes .mm.on'),
        onMode: on ? on.getAttribute('data-mode') : null,
        legendSpans: leg ? leg.querySelectorAll('span').length : -1,
        legendText: leg ? leg.textContent : '',
        navIcons:q('#topbar .navgroup [data-action="goto-tab"]'),
        sideToggle:q('#topbar [data-action="toggle-side"]'),
        vis:vis, ctrls:ctrls, ctrlCount:q('#mapCtrls .mapbtn'),
        toggle3dText:(document.querySelector('[data-action="toggle-3d"]')||{}).textContent,
        followDisplay:fbDisp, followMove: LC.UI.followMove,
        mapMode: LC.UI.mapMode,
        mmSelftest: !!(LC.MapModes && LC.MapModes._selftest && LC.MapModes._selftest().ok),
        renderMode: (LC.Render && LC.Render._modeInfo) ? LC.Render._modeInfo().mode : null
      };
    })()""")
    check(not info['err'], '页面无 JS 错误', info['err'][:300])
    check(info['tabs'] == 0 and info['moreBtn'] == 1, '抽屉不再有 9 页签行；顶栏「更多」菜单在位', (info['tabs'], info['moreBtn']))
    check(info['modes'] == 5 and info['on'] == 1 and info['onMode'] == 'political', '地图模式栏 5 项且默认政治唯一高亮', info)
    check(info['legendSpans'] >= 14 and '可移动' in info['legendText'], '政治图例保持 >= 14 个 span', info['legendSpans'])
    check(info['navIcons'] == 7, '顶栏 7 个 goto-tab 图标导航', info['navIcons'])
    check(info['sideToggle'] >= 1, '顶栏有概览/侧栏开关', info['sideToggle'])
    badvis = [v[0] for v in info['vis'] if not (v[1] and v[2])]
    check(not badvis, '顶栏旧按钮全部可见且中心可点', badvis)
    badct = [c[0] for c in info['ctrls'] if not c[1]]
    check(not badct, '#mapCtrls 旧 6 按钮仍在', badct)
    check(info['toggle3dText'] == '3D', 'toggle-3d 文本仍为 3D', info['toggle3dText'])
    check(info['followDisplay'] == 'none', '2D 下跟随按钮隐藏', info['followDisplay'])
    check(info['followMove'] is True, 'followMove 默认开', info['followMove'])
    check(info['mmSelftest'], 'LC.MapModes._selftest() 通过')
    check(info['renderMode'] == 'political', 'LC.Render 当前为 political', info['renderMode'])

    # ---- 0.7.23 大地图主界面：默认地图全宽、抽屉收起、概览显示 ----
    d0 = b.eval("({side:!!LC.UI.sideCollapsed, sideDisp:getComputedStyle(document.getElementById('side')).display, outDisp:getComputedStyle(document.getElementById('outliner')).display, mw:LC.Render.W})")
    check(d0['side'] is True and d0['sideDisp'] == 'none' and d0['outDisp'] == 'block', '默认：右侧抽屉收起，概览显示（地图为视觉中心）', d0)

    # ---- goto-tab：不复制 [data-action="tab"]，但功能等价 ----
    b.click('[data-action="goto-tab"][data-tab="tech"]')
    time.sleep(0.3)
    r = b.eval("({tab:LC.UI.tab, head:(document.querySelector('#sideHead .side-title')||{}).textContent||'', onTitle:(document.querySelector('#topbar .navgroup .iconbtn.on')||{}).title||''})")
    check(r['tab'] == 'tech' and r['head'].startswith('科技') and r['onTitle'].startswith('科技'), '顶栏图标导航切到科技页并高亮', r)
    b.click('[data-action="goto-tab"][data-tab="annals"]')
    time.sleep(0.3)
    check(b.eval("LC.UI.tab") == 'annals', '顶栏图标导航切到国史页')
    b.click('[data-action="pages-menu"]')
    time.sleep(0.25)
    b.click('#pagesMenu [data-action="open-tab"][data-tab="city"]')
    time.sleep(0.3)
    check(b.eval("LC.UI.tab") == 'city', '「更多」菜单切回城市页')

    # ---- 跟随开关（JS click，2D 下按钮不可见） ----
    f0 = b.eval("(function(){var el=document.querySelector('[data-action=\"toggle-follow\"]'); el.click(); return {f:LC.UI.followMove, ls:localStorage.getItem('wgsh_follow_move'), txt:el.textContent};})()")
    check(f0['f'] is False and f0['ls'] == '0' and f0['txt'] == '跟随', '跟随开关 -> 关（记忆 0）', f0)
    f1 = b.eval("(function(){var el=document.querySelector('[data-action=\"toggle-follow\"]'); el.click(); return {f:LC.UI.followMove, ls:localStorage.getItem('wgsh_follow_move'), txt:el.textContent};})()")
    check(f1['f'] is True and f1['ls'] == '1' and f1['txt'] == '跟随✓', '跟随开关 -> 开（记忆 1）', f1)

    # ---- 侧栏收起 -> 概览大纲 ----
    rw0 = b.eval("LC.Render.W")
    b.click('#sideToggle')
    time.sleep(0.6)
    o = b.eval("""(function(){
      var s=LC.state, c=s.civs[s.playerCiv], cap=LC.Game.getCity(s, c.capitalCityId);
      var side=document.getElementById('side'), out=document.getElementById('outliner');
      return {sc:LC.UI.sideCollapsed, sideDisp:getComputedStyle(side).display, outDisp:getComputedStyle(out).display,
        secs:out.querySelectorAll('.ol-sec').length, rows:out.querySelectorAll('.ol-row').length,
        txt:out.textContent, cap: cap?cap.name:'', civ:c.name, rw:LC.Render.W};
    })()""")
    check(o['sc'] is True and o['sideDisp'] == 'none', '侧栏收起（#side 隐藏）', o)
    check(o['outDisp'] == 'block' and o['secs'] >= 5 and o['rows'] >= 2, '收起后 #outliner 显示 5 个区块与真实行', {'secs': o['secs'], 'rows': o['rows']})
    check(o['civ'] in o['txt'] and '研究' in o['txt'] and '国策' in o['txt'] and ('军团' in o['txt']), '#outliner 含本国/军团/研究/国策', o['txt'][:200])
    check(o['rw'] == rw0, '抽屉收起后地图宽度不变（覆盖式抽屉，不再挤压地图）', (rw0, o['rw']))
    b.click('#outliner [data-action="toggle-side"]')
    time.sleep(0.5)
    o2 = b.eval("({sc:LC.UI.sideCollapsed, sideDisp:getComputedStyle(document.getElementById('side')).display, outDisp:getComputedStyle(document.getElementById('outliner')).display, rw:LC.Render.W})")
    check(o2['sc'] is False and o2['sideDisp'] != 'none' and o2['outDisp'] == 'none', '点大纲 » 展开侧栏并隐藏大纲', o2)
    check(o2['rw'] <= rw0 + 2, '展开侧栏后地图宽度还原', (rw0, o2['rw']))

    # ---- 城市：cp-stats / cp-tabs 锚点（不隐藏内容） ----
    b.eval("""(function(){var s=LC.state,c=s.civs[s.playerCiv]; LC.UI.tab='city'; LC.UI.selCity=c.capitalCityId; LC.UI.selArmy=null; LC.UI.render(); return true;})()""")
    time.sleep(0.4)
    c0 = b.eval("""(function(){var tc=document.getElementById('tabContent'); tc.scrollTop=0;
      return {tabs:document.querySelectorAll('#tabContent [data-action="city-sub"]').length,
        cpStats:document.querySelectorAll('#tabContent .cp-stats').length,
        hasDef:(tc.textContent||'').indexOf('城防')>=0,
        hasBuild:!!document.getElementById('cpBuild'), hasRecruit:!!document.getElementById('cpRecruit'),
        hasProv:!!document.getElementById('cpProv'), sideHead:!!document.querySelector('#sideHead .side-title'), tabsInTabs:document.querySelectorAll('#tabs .tab').length,
        scrollable: tc.scrollHeight > tc.clientHeight + 50};})()""")
    check(c0['tabs'] == 4 and c0['cpStats'] >= 1, '城市面板有 cp-tabs 4 项与 cp-stats', c0)
    check(c0['hasDef'] and c0['hasBuild'] and c0['hasRecruit'] and c0['hasProv'], '城市内容区块/锚点齐全（内容未隐藏）', c0)
    check(c0['sideHead'] and c0['tabsInTabs'] == 0, '城市面板仍在抽屉内（细页头在位、无页签行）', c0)
    b.click('[data-action="city-sub"][data-sub="build"]')
    time.sleep(0.8)
    c1 = b.eval("""(function(){var tc=document.getElementById('tabContent'); var on=document.querySelector('#tabContent .cp-tab.on');
      return {top:Math.round(tc.scrollTop), on: on?on.getAttribute('data-sub'):null, btnVisible:!!document.querySelector('#tabContent [data-action="queue-building"]')};})()""")
    check(c1['top'] > 40 and c1['on'] == 'build', '点子页签「建筑」平滑滚到营造队列', c1)
    check(c1['btnVisible'], '营造按钮仍在 DOM/可见（未隐藏）')
    b.click('[data-action="city-sub"][data-sub="overview"]')
    time.sleep(0.8)
    c2 = b.eval("({top:Math.round(document.getElementById('tabContent').scrollTop), on:(document.querySelector('#tabContent .cp-tab.on')||{}).getAttribute?document.querySelector('#tabContent .cp-tab.on').getAttribute('data-sub'):null})")
    check(c2['top'] < 20, '点子页签「概览」回到顶部', c2)

    # ---- 军团抽屉头：.unit-panel + 兵力/行军/士气 ----
    b.eval("""(function(){var s=LC.state,c=s.civs[s.playerCiv]; var a=s.armies.filter(function(x){return x.owner===c.id;})[0];
      LC.UI.selArmy=a.id; LC.UI.selTile=a.tile; LC.UI.selCity=null; LC.UI.tab='army'; LC.UI.refreshReach(); LC.UI.render(); return true;})()""")
    time.sleep(0.4)
    a0 = b.eval("""(function(){var tc=document.getElementById('tabContent'); var up=document.querySelector('#tabContent .unit-panel');
      return {panel:!!up, stats: up?up.querySelectorAll('.unit-stats .stat').length:0, txt: up?up.textContent:''};})()""")
    check(a0['panel'] and a0['stats'] == 3 and ('兵力' in a0['txt']) and ('行军' in a0['txt']) and ('士气' in a0['txt']), '军团抽屉头 3 格（兵力/行军/士气）', {'panel': a0['panel'], 'stats': a0['stats'], 'txt': a0['txt'][:80]})

    # 还原城市页截图
    b.eval("""(function(){var s=LC.state,c=s.civs[s.playerCiv]; LC.UI.tab='city'; LC.UI.selCity=c.capitalCityId; LC.UI.selArmy=null; LC.UI.render(); return true;})()""")
    time.sleep(0.4)
    b.screenshot(os.path.join(SHOTS, 'eu_layout_1600x1000.png'))
    err = b.eval("(document.getElementById('errlog').textContent||'').trim()")
    check(not err, '1600x1000 主流程无 JS 错误', err[:300])
finally:
    try:
        b.close()
    except Exception as e:
        print('close', e)

# ---------------- 1024x600 矮窗：3D 按钮不被引导卡盖住 ----------------
b2 = Browser(port=9663, profile=os.path.join(HERE, 'edge-eu-layout-1024-0722'), size=(1024, 600))
try:
    b2.navigate(BASE, wait=2.0)
    b2.click('.nation-card')
    time.sleep(1.0)
    if b2.eval("!!document.querySelector('[data-action=\"guide-close\"]')"):
        b2.click('[data-action="guide-close"]')
        time.sleep(0.45)
    g = b2.eval("""(function(){
      var el=document.querySelector('[data-action="toggle-3d"]');
      var r=el.getBoundingClientRect();
      var top=document.elementFromPoint(r.left+r.width/2, r.top+r.height/2);
      var gc=document.getElementById('guideCard'); var gr=gc?gc.getBoundingClientRect():null;
      var mm=document.getElementById('mapModes'); var mr=mm?mm.getBoundingClientRect():null;
      return {win:[window.innerWidth,window.innerHeight],
        topIsBtn: !!(top && top.closest && top.closest('[data-action]') && top.closest('[data-action]').getAttribute('data-action')==='toggle-3d'),
        guideVisible: !!(gr && gr.width>0 && gr.height>0),
        overlap: !!(gr && gr.width>0 && !(gr.right<r.left || gr.left>r.right || gr.bottom<r.top || gr.top>r.bottom)),
        modesVisible: !!(mr && mr.width>0 && mr.height>0),
        modeCount: document.querySelectorAll('#mapModes .mm').length,
        tabs: document.querySelectorAll('#tabs .tab').length,
        moreBtn: document.querySelectorAll('#topbar [data-action="pages-menu"]').length,
        navVisible: (function(){var n=document.querySelector('#topbar .navgroup'); if(!n) return false; var q=n.getBoundingClientRect(); return q.width>0&&q.height>0;})()
      };})()""")
    check(g['topIsBtn'], '1024x600：3D 按钮中心仍是按钮本身（未被新面板盖住）', g)
    check(not g['overlap'], '1024x600：引导卡不与 3D 按钮重叠', g)
    check(g['modesVisible'] and g['modeCount'] == 5, '1024x600：地图模式栏可见 5 项', g)
    check(g['navVisible'] and g['tabs'] == 0 and g['moreBtn'] == 1, '1024x600：顶栏图标与「更多」可见、抽屉无页签行', g)
    err2 = b2.eval("(document.getElementById('errlog').textContent||'').trim()")
    check(not err2, '1024x600：无 JS 错误', err2[:300])
    b2.screenshot(os.path.join(SHOTS, 'eu_layout_1024x600.png'))
finally:
    try:
        b2.close()
    except Exception as e:
        print('close', e)

print('=' * 40)
if fails:
    print('EU LAYOUT FAILURES:', len(fails))
    for f in fails:
        print(' -', f)
    sys.exit(1)
print('EU LAYOUT ALL PASSED')
