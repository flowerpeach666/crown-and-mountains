# -*- coding: utf-8 -*-
"""0.7.22 B-007 2D 四模式回归（index.html）：关系 / 省份 / 资源 / 军团 + 默认政治像素不变
- 左栏 #mapModes 单选高亮、#mapWrap[data-mapmode]、#modeTag、#mapLegend 内容；
- LC.Render._modeInfo() 计数：fills/hatch/markers/wash/ownBorder；
- 切回政治后，同一批格子的 canvas 像素与切换前一致（宽容 2）；
- 模式栏折叠记忆（localStorage['mock_mapmodes_collapsed']）；
- 模式偏好跨刷新记忆（localStorage['wgsh_map_mode']）；
- LC.MapModes._selftest() 通过（页面内）；跟随 helper 在无 3D 时不抛错。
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


def mode_info(b):
    return b.eval("""(function(){
      var on=document.querySelectorAll('#mapModes .mm.on');
      var tag=document.getElementById('modeTag'), leg=document.getElementById('mapLegend');
      var mi=(LC.Render && LC.Render._modeInfo) ? LC.Render._modeInfo() : {};
      return {mode:LC.UI.mapMode, onCount:on.length, onMode:on[0]?on[0].getAttribute('data-mode'):null,
        wrap:(document.getElementById('mapWrap')||{}).getAttribute?document.getElementById('mapWrap').getAttribute('data-mapmode'):null,
        tagText:tag?tag.textContent:'', tagShow:!!(tag && tag.classList.contains('show') && getComputedStyle(tag).display!=='none'),
        legendText:leg?leg.textContent:'', legendSpans:leg?leg.querySelectorAll('span').length:0,
        mi:mi, err:(document.getElementById('errlog').textContent||'').trim()};
    })()""")


def sample_pixels(b):
    return b.eval("""(function(){
      var s=LC.state, R=LC.Render, c=document.getElementById('mapCanvas'), g=c.getContext('2d');
      var dpr=Math.min(2, window.devicePixelRatio||1), out=[];
      for (var i=0;i<s.tiles.length && out.length<10;i++){
        var t=s.tiles[i]; if(!t || t.owner!==s.playerCiv) continue;
        var ter=LC.C.TERRAIN[t.terrain]; if(!ter || ter.water) continue;
        if (LC.Game.cityCenterAt && LC.Game.cityCenterAt(s,i)) continue;
        var sp=R.tileScreenPos(i); if(!sp) continue;
        if (sp.x<50||sp.y<50||sp.x>R.W-50||sp.y>R.H-50) continue;
        var d=g.getImageData(Math.round(sp.x*dpr), Math.round(sp.y*dpr), 1,1).data;
        out.push([i,d[0],d[1],d[2]]);
      }
      return out;})()""")


b = Browser(port=9662, profile=os.path.join(HERE, 'edge-eu-modes-0722'))
try:
    b.navigate(BASE + '?autostart=1&seed=eu-modes-0722&civ=0', wait=2.0)
    b.eval("(function(){ if (LC.UI && LC.UI.closeOverlay) LC.UI.closeOverlay(); return true; })()")
    time.sleep(0.3)
    # 测试可重复：清掉同 profile 残留的视图偏好，强制从政治模式开始
    b.eval("""(function(){
      try { localStorage.removeItem('wgsh_map_mode'); localStorage.removeItem('mock_mapmodes_collapsed'); } catch(e){}
      LC.UI._mapModesCollapsed = false; LC.UI.setMapMode('political');
      return true; })()""")
    time.sleep(0.3)

    prep = b.eval("""(function(){
      var s=LC.state, G=LC.Game, C=LC.C, civ=s.civs[s.playerCiv];
      for (var i=0;i<s.tiles.length;i++){ civ.seen[i]=1; civ.visible[i]=1; }
      var provs=G.provinceListOfCiv(s,civ.id); if (provs[0]) provs[0].corruption=60;
      ['iron','riding','currency','agriculture'].forEach(function(t){ if(civ.techs.indexOf(t)<0) civ.techs.push(t); });
      var found=false;
      for (var j=0;j<s.tiles.length;j++){ var t=s.tiles[j]; if (t.feature==='iron'||t.feature==='horse'||t.feature==='salt'||t.feature==='grain'||t.feature==='scholar'){ found=true; break; } }
      if (!found) {
        for (var k=0;k<s.tiles.length;k++){ var tk=s.tiles[k]; if (tk.owner===civ.id && !G.cityCenterAt(s,k) && !C.TERRAIN[tk.terrain].water) { tk.feature='iron'; tk.grade='rich'; s.strategic=s.strategic||[]; if(s.strategic.indexOf(k)<0) s.strategic.push(k); break; } }
      }
      if (G.updateFog) G.updateFog(s);
      for (var m=0;m<s.tiles.length;m++){ civ.seen[m]=1; civ.visible[m]=1; }
      LC.UI.tab='city'; LC.UI.selCity=civ.capitalCityId; LC.UI.selArmy=null; LC.UI.render();
      return {prov:provs[0]?provs[0].id:'', featResource:(s.strategic||[]).length, armies:s.armies.filter(function(a){return a.owner===civ.id;}).length};
    })()""")
    check(prep['featResource'] >= 1 and prep['armies'] >= 1, '测试数据准备：有资源点/己方军团', prep)
    time.sleep(0.5)

    base0 = mode_info(b)
    check(base0['mode'] == 'political' and base0['mi'].get('mode') == 'political' and base0['mi'].get('fills') == 0, '初始为政治模式（无模式着色）', base0['mi'])
    px0 = sample_pixels(b)
    check(len(px0) >= 2, '采样到政治模式基线像素', len(px0))

    # ---- 关系 ----
    b.click('#mapModes .mm[data-mode="relations"]')
    time.sleep(0.45)
    ri = mode_info(b)
    check(ri['mode'] == 'relations' and ri['onCount'] == 1 and ri['onMode'] == 'relations', '关系模式：单选高亮', ri)
    check(ri['wrap'] == 'relations', '#mapWrap[data-mapmode=relations]', ri['wrap'])
    check(ri['tagShow'] and '关系' in ri['tagText'], '#modeTag 显示「当前模式 · 关系」', ri['tagText'])
    check(('亲密' in ri['legendText']) and ('敌对' in ri['legendText']) and ri['legendSpans'] >= 6, '关系图例 6 档 + 我国描金', ri['legendText'][:120])
    check(ri['mi'].get('mode') == 'relations' and ri['mi'].get('fills', 0) > 0 and ri['mi'].get('ownBorder', 0) > 0, '2D 关系着色计数 fills/ownBorder > 0', ri['mi'])
    check(not ri['err'], '关系模式无 JS 错误', ri['err'][:200])
    b.screenshot(os.path.join(SHOTS, 'eu_mode_2d_relations.png'))

    # ---- 省份 ----
    b.click('#mapModes .mm[data-mode="provinces"]')
    time.sleep(0.45)
    pi = mode_info(b)
    check(pi['mode'] == 'provinces' and pi['onMode'] == 'provinces' and pi['wrap'] == 'provinces', '省份模式：状态/属性正确', pi['mi'])
    check('民怨' in pi['legendText'] and '腐败' in pi['legendText'], '省份图例含民怨五档与腐败斜纹', pi['legendText'][:140])
    check(pi['mi'].get('fills', 0) > 0 and pi['mi'].get('hatch', 0) > 0, '2D 省份着色 fills/hatch > 0', pi['mi'])
    check(pi['tagShow'] and '省份' in pi['tagText'], '#modeTag 显示省份', pi['tagText'])
    check(not pi['err'], '省份模式无 JS 错误', pi['err'][:200])
    b.screenshot(os.path.join(SHOTS, 'eu_mode_2d_provinces.png'))

    # ---- 资源 ----
    b.click('#mapModes .mm[data-mode="resources"]')
    time.sleep(0.45)
    si = mode_info(b)
    check(si['mode'] == 'resources' and si['onMode'] == 'resources', '资源模式：状态正确', si)
    check(('铁' in si['legendText']) and ('文脉' in si['legendText']) and ('已改良' in si['legendText']), '资源图例含铁/文脉/已改良', si['legendText'][:160])
    check(si['mi'].get('markers', 0) > 0 and si['mi'].get('wash', 0) > 0, '2D 资源标记/压灰计数 > 0', si['mi'])
    check(si['tagShow'] and '资源' in si['tagText'], '#modeTag 显示资源', si['tagText'])
    check(not si['err'], '资源模式无 JS 错误', si['err'][:200])
    b.screenshot(os.path.join(SHOTS, 'eu_mode_2d_resources.png'))

    # ---- 军团 ----
    b.click('#mapModes .mm[data-mode="armies"]')
    time.sleep(0.45)
    ai = mode_info(b)
    check(ai['mode'] == 'armies' and ai['onMode'] == 'armies', '军团模式：状态正确', ai)
    check(('可行动' in ai['legendText']) and ('敌军' in ai['legendText']) and ('叛军' in ai['legendText']), '军团图例含行动状态/敌军/叛军', ai['legendText'][:160])
    check(ai['mi'].get('markers', 0) > 0 and ai['mi'].get('wash', 0) > 0, '2D 军团模式标记/压灰计数 > 0', ai['mi'])
    check(ai['tagShow'] and '军团' in ai['tagText'], '#modeTag 显示军团', ai['tagText'])
    check(not ai['err'], '军团模式无 JS 错误', ai['err'][:200])
    b.screenshot(os.path.join(SHOTS, 'eu_mode_2d_armies.png'))

    # ---- 回政治：像素与基线一致 ----
    b.click('#mapModes .mm[data-mode="political"]')
    time.sleep(0.5)
    po = mode_info(b)
    check(po['mode'] == 'political' and po['mi'].get('fills') == 0 and po['mi'].get('wash') == 0 and po['mi'].get('markers') == 0, '切回政治：模式计数归零', po['mi'])
    check(po['tagShow'] is False, '政治模式隐藏 #modeTag', po['tagShow'])
    check(po['legendSpans'] >= 9 and '可移动' in po['legendText'], '政治图例恢复 >= 9 span', po['legendSpans'])
    px1 = sample_pixels(b)
    same = len(px0) == len(px1)
    if same:
        for a, c in zip(px0, px1):
            if a[0] != c[0] or any(abs(a[k] - c[k]) > 2 for k in (1, 2, 3)):
                same = False
                break
    check(same, '政治模式 2D 像素与切换前一致（宽容 2）', {'n0': len(px0), 'n1': len(px1), 'p0': px0[:2], 'p1': px1[:2]})

    # ---- 模式栏折叠 + 记忆 ----
    b.click('#mapModes .mm-toggle')
    time.sleep(0.25)
    col = b.eval("""(function(){var m=document.getElementById('mapModes'); var b0=m.querySelector('.mm'); var r=b0.getBoundingClientRect();
      return {cls:m.classList.contains('collapsed'), w:Math.round(r.width), ls:localStorage.getItem('mock_mapmodes_collapsed'), modes:m.querySelectorAll('.mm').length, on:m.querySelectorAll('.mm.on').length};})()""")
    check(col['cls'] and col['w'] <= 40 and col['ls'] == '1' and col['modes'] == 5 and col['on'] == 1, '模式栏折叠为 36px 图标并记忆', col)
    b.click('#mapModes .mm-toggle')
    time.sleep(0.25)
    col2 = b.eval("({cls:document.getElementById('mapModes').classList.contains('collapsed'), ls:localStorage.getItem('mock_mapmodes_collapsed')})")
    check((not col2['cls']) and col2['ls'] == '0', '模式栏展开并记忆 0', col2)

    # ---- API 自检 + 跟随 helper 安全 ----
    api = b.eval("""(function(){
      var r=LC.MapModes._selftest();
      LC.UI._followAfterMove(LC.UI.selArmy || 'no-such-army');
      LC.UI._followAfterMove('no-such-army');
      return {ok:r.ok, checks:r.checks.length, failed:r.checks.filter(function(c){return !c.ok;}).map(function(c){return c.name;}),
        fi:LC.UI._followInfo(), err:(document.getElementById('errlog').textContent||'').trim()};})()""")
    check(api['ok'] and not api['failed'], '页面内 LC.MapModes._selftest() 通过', api)
    check(isinstance(api['fi'], dict) and 'followMove' in api['fi'] and 'followReady' in api['fi'], 'LC.UI._followInfo() 结构', api['fi'])
    check(not api['err'], '跟随 helper 在无 3D 接口时不抛错', api['err'][:200])

    # ---- M5 UI 侧挂接：给 Map3D.followTile 打桩，真实 handleMapClick 移动后应被调用 ----
    fo = b.eval("""(function(){
      var M3 = LC.Map3D = LC.Map3D || {};
      var oldA = M3.active, oldF = M3.followTile, oldR = M3.refreshIfNeeded;
      M3.__old = {active:oldA, followTile:oldF, refreshIfNeeded:oldR, hadActive:('active' in M3)};
      window.__followCalls = [];
      M3.followTile = function (tile) { window.__followCalls.push(tile); };
      M3.active = true; M3.refreshIfNeeded = null;
      var s=LC.state, c=s.civs[s.playerCiv], G=LC.Game;
      var a=s.armies.filter(function(x){return x.owner===c.id && !x.settler;})[0];
      if(!a) return {ok:false, why:'no army'};
      LC.UI.followMove = true;
      LC.UI.selArmy=a.id; LC.UI.selCity=null; LC.UI.selTile=a.tile; LC.UI.tab='army'; LC.UI.refreshReach(); LC.UI.render();
      var reach=G.reachableTiles(s,c.id,a);
      var idx=-1; Object.keys(reach).forEach(function(k){ if(idx<0 && !reach[k].attack && Number(k)!==a.tile && LC.Game.hasSeen(s,c.id,Number(k))) idx=Number(k); });
      if(idx<0) return {ok:false, why:'no reachable'};
      var oldTile=a.tile;
      LC.UI.handleMapClick(idx);
      var mv=G.getArmy(s,a.id);
      return {ok:true, army:a.id, from:oldTile, idx:idx, moved:mv?mv.tile:null};
    })()""")
    check(fo.get('ok'), '跟随挂接前置：找到可移动目标并执行 handleMapClick', fo)
    time.sleep(0.35)
    fc = b.eval("(function(){var calls=window.__followCalls||[]; var M3=LC.Map3D, o=M3.__old||{}; M3.followTile=o.followTile; M3.active=o.active; M3.refreshIfNeeded=o.refreshIfNeeded; delete M3.__old; return {calls:calls, selArmy:LC.UI.selArmy};})()")
    check(bool(fo.get('ok')) and bool(fc.get('calls')) and fc['calls'][0] == fo.get('moved'), '单军团移动后调用 LC.Map3D.followTile(新格)', {'fo': fo, 'fc': fc})
    b.eval("(function(){LC.UI.followMove = true; return true;})()")

    # ---- 模式偏好跨刷新记忆 ----
    b.click('#mapModes .mm[data-mode="resources"]')
    time.sleep(0.3)
    b.navigate(BASE + '?autostart=1&seed=eu-modes-0722&civ=0', wait=2.0)
    b.eval("(function(){ if (LC.UI && LC.UI.closeOverlay) LC.UI.closeOverlay(); return true; })()")
    time.sleep(0.35)
    per = b.eval("""(function(){var on=document.querySelector('#mapModes .mm.on'); var leg=document.getElementById('mapLegend');
      return {saved:localStorage.getItem('wgsh_map_mode'), mode:LC.UI.mapMode, on:on?on.getAttribute('data-mode'):null, wrap:document.getElementById('mapWrap').getAttribute('data-mapmode'), legend:(leg?leg.textContent:'').indexOf('铁')>=0};})()""")
    check(per['saved'] == 'resources' and per['mode'] == 'resources' and per['on'] == 'resources' and per['wrap'] == 'resources' and per['legend'], '模式偏好跨刷新记忆并应用到图例', per)
    b.click('#mapModes .mm[data-mode="political"]')
    time.sleep(0.3)
    b.eval("(function(){try{localStorage.removeItem('wgsh_map_mode');}catch(e){} return true;})()")
    err = b.eval("(document.getElementById('errlog').textContent||'').trim()")
    check(not err, '模式测试全程无 JS 错误', err[:300])
finally:
    try:
        b.close()
    except Exception as e:
        print('close', e)

print('=' * 40)
if fails:
    print('EU MAPMODES FAILURES:', len(fails))
    for f in fails:
        print(' -', f)
    sys.exit(1)
print('EU MAPMODES ALL PASSED')
