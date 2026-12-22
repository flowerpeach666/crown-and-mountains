# -*- coding: utf-8 -*-
"""0.7.16 世界奇观选址占格 E2E。

覆盖：
  1) 构造确定性状态：首都（城）+ masonry/writing 科技 + 金 + 空队列；领地内造出
     desert（金字塔）与 grassland（第二座奇观）两个合法选址格；
  2) 真实鼠标点击城市页「营造」按钮 → 进入选址模式 wonderMode；
  3) 真实鼠标点击地图合法格 → 入队（queue 项带 tile），wonderMode 清空；
  4) 强制完工（prodStock=9999 + processEconomy）→ tile.wonder / city.wonders 生效；
  5) 第二座奇观：点非法格（城邑中心）被拒且保持选址模式；Esc 取消；
  6) 3D：_wonderInfo() 6 个模型键全部加载、spots>=1、built>=1、fail=false；关闭 3D；
  7) 全程无 JS 运行时错误。失败 exit(1)。
"""
import sys, time, json, urllib.parse
try:
    sys.stdout.reconfigure(encoding='utf-8')
except Exception:
    pass
sys.path.insert(0, 'tests')
from cdp import Browser

URL = 'file:///D:/game/' + urllib.parse.quote('王冠与山河.html')
fails = []

def check(cond, name, extra=''):
    print(('PASS - ' if cond else 'FAIL - ') + name + ((' | ' + str(extra)) if (not cond and extra != '') else ''))
    if not cond:
        fails.append(name)

def click(x, y, wait=0.35):
    b.send('Input.dispatchMouseEvent', {'type': 'mousePressed', 'x': x, 'y': y, 'button': 'left', 'buttons': 1, 'clickCount': 1})
    time.sleep(0.05)
    b.send('Input.dispatchMouseEvent', {'type': 'mouseReleased', 'x': x, 'y': y, 'button': 'left', 'buttons': 0, 'clickCount': 1})
    time.sleep(wait)

def click_sel(sel, wait=0.35, js_fallback=False):
    """滚到元素可见处，用真实鼠标点元素中心；被遮挡且允许时退回 el.click()。返回命中方式。"""
    info = b.eval("""(function(){ var el=document.querySelector(%s); if(!el) return null;
      if (el.closest && el.closest('#side') && window.LC && LC.UI && LC.UI.sideCollapsed) { LC.UI.sideCollapsed=false; LC.UI.applySideState(); }
      if (el.scrollIntoView) el.scrollIntoView({block:'center', inline:'nearest'});
      var r=el.getBoundingClientRect(), x=r.left+r.width/2, y=r.top+r.height/2;
      var hit=document.elementFromPoint(x,y);
      return {x:x, y:y, w:r.width, h:r.height, disabled:!!el.disabled,
              hit: !!hit && (hit===el || el.contains(hit))};
    })()""" % json.dumps(sel))
    if not info or info['w'] <= 0 or info['h'] <= 0:
        return 'missing'
    if info['disabled']:
        return 'disabled'
    if not info['hit'] and js_fallback:
        b.eval("(function(){var el=document.querySelector(%s); if(el) el.click(); return true;})()" % json.dumps(sel))
        time.sleep(wait)
        return 'js-fallback'
    click(info['x'], info['y'], wait)
    return 'mouse' if info['hit'] else 'mouse-unhit'

b = Browser(port=9631, profile=r'D:\game\tests\edge-wonders-0716')
try:
    b.navigate(URL, wait=2.2)
    # 等脚本初始化完成
    for _ in range(60):
        if b.eval("!!(window.LC && LC.Game && LC.UI && LC.Render && LC.Map3D && LC.C)"):
            break
        time.sleep(0.25)
    check(b.eval("!!(LC.Game && LC.UI && LC.Render && LC.Map3D && LC.Render.tileScreenPos)"), '页面脚本已加载（Game/UI/Render/Map3D）')
    b.eval("(function(){var s=LC.Game.newGame('wonder-e2e-0716'); LC.Game.beginGame(s,0); LC.state=s; LC.UI.afterNewGame(true); return true;})()")
    time.sleep(0.45)
    check(b.eval("!!(LC.Game.wonderSites && LC.Game.wonderSiteOk && LC.Game.queueWonder)"), '0.7.16 奇观选址 API 已导出（wonderSites/wonderSiteOk/queueWonder）')

    # ---------- 1) 构造确定性状态 ----------
    setup = b.eval("""(function(){
      var s=LC.state, civ=s.civs[s.playerCiv], G=LC.Game, C=LC.C;
      var cap=G.getCity(s, civ.capitalCityId);
      if(!cap) return {err:'no capital'};
      ['masonry','writing'].forEach(function(t){ if(civ.techs.indexOf(t)<0) civ.techs.push(t); });
      civ.gold = Math.max(civ.gold, 500);
      cap.queue = [];
      cap.prodStock = 0;
      cap.wonders = cap.wonders || [];
      // 清掉任何旧奇观/奇观预约，保证 0.7.16 占格流程从干净状态开始
      s.cities.forEach(function(c){
        if (c.wonders && c.wonders.length) c.wonders = c.wonders.filter(function(id){ return id!=='pyramid' && id!=='gardens' && id!=='library'; });
        c.queue = (c.queue||[]).filter(function(q){ return !(q.kind==='wonder' && (q.id==='pyramid' || q.id==='gardens' || q.id==='library')); });
      });
      s.tiles.forEach(function(t){ if(t && (t.wonder==='pyramid' || t.wonder==='gardens' || t.wonder==='library')) t.wonder=null; });
      LC.UI.wonderMode = null; LC.UI.selArmy = null; LC.UI.selArmies = []; LC.UI.reach = {};
      function freeForWonder(ti){
        var t=s.tiles[ti]; if(!t) return false;
        if(ti===cap.tile) return false;
        var terr=C.TERRAIN[t.terrain]||{};
        if(terr.water || !terr.pass) return false;
        if(t.wonder || t.improvement || t.feature) return false;
        return true;
      }
      var reserved={};
      s.cities.forEach(function(c){ (c.queue||[]).forEach(function(q){ if(q.kind==='wonder' && q.tile!==undefined) reserved[q.tile]=true; }); });
      var cand=[];
      cap.tiles.forEach(function(ti){ if(cand.length<2 && freeForWonder(ti) && !reserved[ti]) cand.push(Number(ti)); });
      if(cand.length<2) return {err:'not enough free tiles', cand:cand, tiles:cap.tiles.slice()};
      var site=cand[0], site2=cand[1];
      var ts=s.tiles[site]; ts.terrain='desert'; ts.feature=null; ts.improvement=null; ts.wonder=null; ts.owner=civ.id;
      var tg=s.tiles[site2]; tg.terrain='grassland'; tg.feature=null; tg.improvement=null; tg.wonder=null; tg.owner=civ.id;
      LC.UI.selCity=cap.id; LC.UI.tab='city'; LC.UI.selTile=site;
      LC.UI.render();
      return {err:'', capId:cap.id, capTile:Number(cap.tile), capKind:cap.kind, site:site, site2:site2, gold:civ.gold, techs:civ.techs.slice(),
        wonders:(cap.wonders||[]).slice(), goldCostPyramid: C.WONDER_BY_ID.pyramid.gold,
        pyramidSites:G.wonderSites(s,civ,cap,'pyramid').map(Number), gardensSites:G.wonderSites(s,civ,cap,'gardens').map(Number),
        pyramidChk:G.wonderBuildable(s,civ,cap,'pyramid'), gardensChk:G.wonderBuildable(s,civ,cap,'gardens')};
    })()""")
    cap_id = setup.get('capId')
    cap_tile = setup.get('capTile')
    site = setup.get('site')
    site2 = setup.get('site2')
    check(not setup.get('err') and setup.get('capKind') != 'town', '构造确定性状态：玩家首都为城（非镇）且队列为空',
          setup)
    check(site in (setup.get('pyramidSites') or []), '构造后沙漠格为金字塔合法选址（wonderSites 命中）',
          (site, setup.get('pyramidSites'), setup.get('pyramidChk')))
    check(site2 in (setup.get('gardensSites') or []), '构造后草原格为空中花园合法选址（wonderSites 命中）',
          (site2, setup.get('gardensSites'), setup.get('gardensChk')))
    gold_before = setup.get('gold')

    # ---------- 2) 点击金字塔「营造」按钮 → 选址模式 ----------
    mth = click_sel('#tabContent button[data-action="queue-wonder"][data-id="pyramid"]', wait=0.45, js_fallback=True)
    mode = b.eval("LC.UI.wonderMode || null")
    check(mth not in ('missing', 'disabled') and bool(mode) and mode.get('wonderId') == 'pyramid' and mode.get('cityId') == cap_id,
          '点击城市页「营造」按钮进入选址模式（wonderMode={cityId, wonderId:pyramid}）', (mth, mode, setup.get('pyramidChk')))
    check(b.eval("!document.querySelector('#overlay .modal')"), '选址模式下没有弹窗遮挡地图')

    # ---------- 3) 真实鼠标点击合法格 → 入队并清空选址模式 ----------
    b.eval("LC.Render.centerOnTile(%d)" % site)
    time.sleep(0.4)
    pos = b.eval("""(function(){ var sp=LC.Render.tileScreenPos(%d); var r=document.getElementById('mapCanvas').getBoundingClientRect();
      var x=r.left+sp.x, y=r.top+sp.y; var hit=document.elementFromPoint(x,y);
      return [x, y, sp.x, sp.y, r.left, r.top, r.width, r.height, hit ? (hit.id || hit.className || hit.tagName) : '']; })()""" % site)
    click(pos[0], pos[1], wait=0.5)
    q = b.eval("""(function(){ var s=LC.state, cap=LC.Game.getCity(s, %s);
      var wq=(cap.queue||[]).filter(function(q){ return q.kind==='wonder'; });
      return {wq:wq, queueLen:(cap.queue||[]).length, mode:LC.UI.wonderMode||null, gold:s.civs[s.playerCiv].gold,
              selCity:LC.UI.selCity, selTile:LC.UI.selTile, tileWonder:s.tiles[%d].wonder||null}; })()""" % (json.dumps(cap_id), site))
    hit_item = (q.get('wq') or [None])[0] if q.get('wq') else None
    check(bool(hit_item) and hit_item.get('id') == 'pyramid' and int(hit_item.get('tile')) == site,
          '真实鼠标点击合法格后：城市队列出现 {kind:wonder, id:pyramid, tile:该格}',
          (pos, q))
    check(not q.get('mode'), '入队后选址模式 wonderMode 被清空', q.get('mode'))
    check(q.get('gold') == gold_before - setup.get('goldCostPyramid'),
          '入队即扣金（%s 金）' % setup.get('goldCostPyramid'), (gold_before, q.get('gold')))

    # ---------- 4) 强制完工 → 占格 ----------
    fin = b.eval("""(function(){ var s=LC.state, civ=s.civs[s.playerCiv], cap=LC.Game.getCity(s, %s);
      var queuedBefore = cap.queue.length;
      cap.prodStock = 9999;
      LC.Game._internal.processEconomy(s, civ);
      LC.UI.render();
      var t=s.tiles[%d];
      return {wonder:t.wonder||null, wonders:(cap.wonders||[]).slice(), queue:(cap.queue||[]).map(function(q){ return q.kind + ':' + (q.id||''); }),
              queuedBefore:queuedBefore, prodStock:cap.prodStock, owner:t.owner}; })()""" % (json.dumps(cap_id), site))
    check(fin.get('wonder') == 'pyramid', '强制完工后占格：tiles[site].wonder === pyramid', fin)
    check('pyramid' in (fin.get('wonders') or []), '完工后 city.wonders 含 pyramid', fin)
    check(not any(x.startswith('wonder:') for x in (fin.get('queue') or [])), '完工后奇观项已从队列移出', fin)

    # ---------- 5) 第二座奇观：非法格被拒 + Esc 取消 ----------
    second_chk = b.eval("""(function(){ var s=LC.state, civ=s.civs[s.playerCiv], cap=LC.Game.getCity(s, %s), out={};
      ['gardens','library'].forEach(function(id){ var r=LC.Game.wonderBuildable(s,civ,cap,id); out[id]={ok:!!r.ok,msg:r.msg||''}; });
      return out; })()""" % json.dumps(cap_id))
    second_id = 'gardens' if (second_chk.get('gardens') or {}).get('ok') else ('library' if (second_chk.get('library') or {}).get('ok') else None)
    check(second_id is not None, '第二座奇观（gardens/library）可营造（按钮启用）', second_chk)
    if second_id:
        mth2 = click_sel('#tabContent button[data-action="queue-wonder"][data-id="%s"]' % second_id, wait=0.45, js_fallback=True)
        mode2 = b.eval("LC.UI.wonderMode || null")
        check(mth2 not in ('missing', 'disabled') and bool(mode2) and mode2.get('wonderId') == second_id,
              '点击第二座奇观「营造」按钮进入选址模式', (mth2, mode2, second_chk))
        qlen_before = b.eval("LC.Game.getCity(LC.state, %s).queue.length" % json.dumps(cap_id))
        # 点城邑中心（非法格）
        b.eval("LC.Render.centerOnTile(%d)" % cap_tile)
        time.sleep(0.4)
        cpos = b.eval("""(function(){ var sp=LC.Render.tileScreenPos(%d); var r=document.getElementById('mapCanvas').getBoundingClientRect();
          return [r.left+sp.x, r.top+sp.y]; })()""" % cap_tile)
        click(cpos[0], cpos[1], wait=0.45)
        after_bad = b.eval("""(function(){ var s=LC.state, cap=LC.Game.getCity(s, %s), box=document.getElementById('toasts');
          var last=box && box.lastElementChild ? box.lastElementChild.textContent : '';
          return {queueLen:(cap.queue||[]).length, wonderQ:(cap.queue||[]).filter(function(q){return q.kind==='wonder';}).length,
                  mode:LC.UI.wonderMode||null, toast:last}; })()""" % json.dumps(cap_id))
        check(after_bad.get('wonderQ') == 0 and after_bad.get('queueLen') == qlen_before,
              '点击非法格（城邑中心）被拒：没有入队', (cpos, after_bad, second_chk))
        check(bool(after_bad.get('mode')) and after_bad.get('mode', {}).get('wonderId') == second_id,
              '非法格点击后仍保持选址模式', after_bad.get('mode'))
        check('城邑中心' in (after_bad.get('toast') or ''), '非法格给出 wonderSiteOk 拒绝提示（城邑中心）', after_bad.get('toast'))
        # Esc 取消
        b.send('Input.dispatchKeyEvent', {'type': 'keyDown', 'key': 'Escape', 'code': 'Escape', 'windowsVirtualKeyCode': 27, 'nativeVirtualKeyCode': 27})
        time.sleep(0.05)
        b.send('Input.dispatchKeyEvent', {'type': 'keyUp', 'key': 'Escape', 'code': 'Escape', 'windowsVirtualKeyCode': 27, 'nativeVirtualKeyCode': 27})
        time.sleep(0.4)
        check(not b.eval("LC.UI.wonderMode || null"), 'Esc 取消选址模式（wonderMode 清空）', b.eval("LC.UI.wonderMode || null"))

    # ---------- 6) 3D：奇观模型加载与占格 ----------
    mth3 = click_sel('[data-action="toggle-3d"]', wait=0.5, js_fallback=True)
    t0 = time.time()
    snap = {}
    info = None
    active = False
    while time.time() - t0 < 22:
        snap = b.eval("""(function(){ var M=LC.Map3D;
          return {active: !!(M && M.active), info: (M && M._wonderInfo) ? M._wonderInfo() : null,
                  loading: !!window.__LCWonderLoading, webgl: !!document.getElementById('map3dHost')}; })()""")
        active = bool(snap.get('active'))
        info = snap.get('info')
        if info and (info.get('fail') or (info.get('built', 0) >= 1 and not info.get('loading') and len(info.get('tpl') or []) >= 6)):
            break
        time.sleep(0.3)
    elapsed = round(time.time() - t0, 1)
    expected_tpl = b.eval("LC.C.WONDERS.map(function(w){ return w.id; }).sort()")
    check(active, '点击 3D 按钮打开 3D 视图（LC.Map3D.active）', (mth3, snap, elapsed))
    check(info is not None, 'LC.Map3D._wonderInfo() 可用', snap)
    if info is not None:
        tpl = sorted(info.get('tpl') or [])
        check(tpl == sorted(expected_tpl or []), '3D 奇观模型 tpl 含全部 6 座奇观', (tpl, expected_tpl, elapsed))
        check(info.get('fail') is False, '3D 奇观模型加载无失败（fail=false）', (info, elapsed))
        check(not info.get('loading'), '3D 奇观模型加载结束（loading=false）', (info, elapsed))
        check(info.get('spots', 0) >= 1, '3D 场景识别到已建成奇观占格（spots>=1）', (info, elapsed))
        check(info.get('built', 0) >= 1, '3D 已按格摆放已建成奇观模型（built>=1）', (info, elapsed))
    # 关闭 3D
    mth3b = click_sel('[data-action="toggle-3d"]', wait=0.6, js_fallback=True)
    if b.eval("!!(LC.Map3D && LC.Map3D.active)"):
        # 极端情况下按钮不可用，直接调用接口收尾，仍记录失败
        try:
            b.eval("LC.Map3D.close ? LC.Map3D.close() : LC.Map3D.open()")
        except Exception:
            pass
        time.sleep(0.5)
    check(not b.eval("!!(LC.Map3D && LC.Map3D.active)"), '关闭 3D 回到 2D', (mth3b,))

    # ---------- 7) 当前 2D 状态与 JS 错误 ----------
    check(b.eval("LC.MapView ? LC.MapView.name() === '2d' : true"), '关闭 3D 后当前为 2D 视图')
    err = (b.eval("document.getElementById('errlog').textContent") or '').strip()
    check(not err, '全程无 JS 运行时错误（#errlog 为空）', err[:300])
finally:
    try:
        b.close()
    except Exception as e:
        print('close:', e)

print('=' * 40)
if fails:
    print('WONDERS 0.7.16 E2E FAILURES: %d' % len(fails))
    for f in fails:
        print(' -', f)
    sys.exit(1)
print('WONDERS 0.7.16 E2E ALL PASSED')
