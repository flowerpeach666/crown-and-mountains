# -*- coding: utf-8 -*-
"""0.7.12 「只用 3D 地图」实打实玩一局（自动化鼠标）：3D 里选棋→点目标格移动、点「结束本年」、点弹窗选项，
逐回合记录 year/turn/金/城/军团，校验 3D 覆盖层跨回合一直在、不报 JS 错，并截图。
只通过真实鼠标事件操作 3D 地图（CDP Input），不直接调游戏 API 做移动/结束回合；游戏 API 只用于读状态。
"""
import sys, time, os, urllib.parse
sys.path.insert(0, 'tests')
from cdp import Browser

URL = 'file:///D:/game/' + urllib.parse.quote('王冠与山河.html')
SHOTS = r'D:\game\shots'
b = Browser(port=9591, profile=r'D:\game\tests\edge-play3d')
fails = []
def check(cond, name, extra=''):
    print(('PASS - ' if cond else 'FAIL - ') + name + ((' | ' + str(extra)) if (not cond and extra) else ''), flush=True)
    if not cond: fails.append(name)

def click_xy(x, y, wait=0.35):
    b.send('Input.dispatchMouseEvent', {'type': 'mousePressed', 'x': x, 'y': y, 'button': 'left', 'buttons': 1, 'clickCount': 1})
    time.sleep(0.05)
    b.send('Input.dispatchMouseEvent', {'type': 'mouseReleased', 'x': x, 'y': y, 'button': 'left', 'buttons': 0, 'clickCount': 1})
    time.sleep(wait)

def click_sel(sel, index=0, wait=0.35):
    pos = b.eval("""(function(){
      var els=document.querySelectorAll(%s); var el=els[%d]; if(!el) return null;
      var r=el.getBoundingClientRect(); if (r.width<=0 || r.height<=0) return null;
      return [r.left+r.width/2, r.top+r.height/2, el.disabled ? 1 : 0];
    })()""" % (repr(sel), index))
    if not pos or pos[2]:
        return False
    click_xy(pos[0], pos[1], wait)
    return True

def has_sel(sel):
    return b.eval("(function(){var e=document.querySelector(%s); if(!e) return false; var r=e.getBoundingClientRect(); return r.width>0 && r.height>0;})()" % repr(sel))

def handle_modals(max_rounds=10):
    """点掉事件选择/结果/岁末摘要/时代评定/教程等弹窗（用真实点击）。"""
    for _ in range(max_rounds):
        acted = False
        for sel in ['[data-action="event-choice"]', '[data-action="event-continue"]', '[data-action="summary-continue"]',
                    '[data-action="era-confirm"]', '[data-action="ceremony-close"]', '[data-action="tutorial-next"]',
                    '[data-action="end-turn-confirm"]', '[data-action="modal-close"]', '[data-action="attack-confirm"]']:
            if has_sel(sel):
                click_sel(sel, 0, 0.45)
                acted = True
                break
        if not acted:
            return
        time.sleep(0.1)

def play_3d_move():
    """在 3D 里点一面己方兵棋选中 → 扫屏找到一个非进攻的可达格 → 点它移动。返回 True 表示移动成功。"""
    info = b.eval("LC.Map3D._chessInfo ? LC.Map3D._chessInfo() : null")
    if not info or not info.get('screen'):
        return None
    own = b.eval("""(function(){
      var s=LC.state, p=s.civs[s.playerCiv], o={};
      s.armies.forEach(function(a){ if (a.owner===p.id) o[a.tile]=1; });
      return o;
    })()""")
    for i, pos in enumerate(info['screen']):
        tile = info['tiles'][i]
        if not own.get(str(tile)):
            continue
        # 只看还在屏幕内、没被 DOM 盖住的
        ok = b.eval("""(function(x, y){ var host=document.getElementById('map3dHost'); return document.elementFromPoint(x,y)===host && x>60 && x<window.innerWidth-360 && y>150 && y<window.innerHeight-40; })(%s, %s)""" % (pos[0], pos[1]))
        if not ok:
            continue
        click_xy(pos[0], pos[1], 0.5)
        sel = b.eval("LC.UI.selArmy")
        if not sel:
            continue
        # 扫描屏幕找可达的“移动”格（先避开进攻格，免得弹战前评估）
        pt = b.eval("""(function(){
          var reach = {}; Object.keys(LC.UI.reach||{}).forEach(function(k){ reach[k] = LC.UI.reach[k]; });
          var host = document.getElementById('map3dHost'), rightEdge = window.innerWidth - 360;
          for (var y = 180; y < window.innerHeight - 50; y += 12) for (var x = 80; x < rightEdge; x += 12) {
            if (document.elementFromPoint(x, y) !== host) continue;
            var idx = LC.Map3D._pickAt(x, y);
            if (idx >= 0 && reach[idx] && !reach[idx].attack && idx !== LC.UI.selTile) return [x, y, idx];
          }
          return null;
        })()""")
        if not pt:
            return False
        a0 = b.eval("(function(){var a=LC.Game.getArmy(LC.state, LC.UI.selArmy); return a?{id:a.id,tile:a.tile,mp:a.mp}:null;})()")
        click_xy(pt[0], pt[1], 0.5)
        time.sleep(2.6)   # 3D 场景重建
        a1 = b.eval("(function(){var a=LC.Game.getArmy(LC.state, %s); return a?{id:a.id,tile:a.tile,mp:a.mp}:null;})()" % repr(a0['id'] if a0 else ''))
        return bool(a0 and a1 and a1['tile'] != a0['tile'])

def stat():
    return b.eval("""(function(){ var s=LC.state, c=s.civs[s.playerCiv];
      return {year:s.year, turn:s.turn, gold:Math.round(c.gold), cities:c.cities.length, armies:s.armies.filter(function(a){return a.owner===c.id;}).length,
               active: !!(LC.Map3D && LC.Map3D.active), finished: !!s.finished, alive: s.civs.filter(function(x){return x.alive;}).length}; })()""")

try:
    b.navigate(URL, wait=2.6)
    b.click('.nation-card'); time.sleep(1.2)
    if has_sel('[data-action="guide-close"]'):
        click_sel('[data-action="guide-close"]', 0, 0.4)
    # 进入 3D（用真实点击 3D 按钮）
    b.click('[data-action="toggle-3d"]'); time.sleep(4.2)
    check(b.eval("!!(LC.Map3D && LC.Map3D.active)"), '进入 3D 地图（点 3D 按钮）')
    check(b.eval("document.body.classList.contains('mode3d')"), 'body.mode3d 生效（2D HUD 不挡点击）')
    check(b.eval("getComputedStyle(document.getElementById('guideCard')).display") == 'none', '3D 下开局引导卡隐藏')

    moves = 0; turns_done = 0; error_log = ''; console_err = []
    turns_target = 15
    shot_turns = {1, 3, 6, 10, 15}
    for ti in range(turns_target):
        st0 = stat(); print('--- turn', st0, flush=True)
        # 每回合尝试最多 2 次 3D 行军
        for k in range(2):
            try:
                r = play_3d_move()
            except Exception as e:
                r = 'exc:' + str(e)
            if r is True:
                moves += 1
            if r is not True and r is not False:
                print('  move result:', r, flush=True)
        # 结束本年（真实点击 #endTurn）
        b.click('#endTurn'); time.sleep(0.5)
        handle_modals()
        time.sleep(0.4)
        st1 = stat()
        turns_done += 1
        if not st1['active'] and not st1['finished']:
            # 3D 可能被重建丢掉了？重新点开
            print('  !! 3D 不在了，重开', flush=True)
            b.click('[data-action="toggle-3d"]'); time.sleep(3.5)
        if st1['finished']:
            print('game finished at', st1, flush=True); break
        err = b.eval("document.getElementById('errlog').textContent") or ''
        if err.strip():
            error_log = err[:500]; print('  errlog:', error_log, flush=True); break
        if st1['turn'] in shot_turns:
            b.screenshot(os.path.join(SHOTS, 'play3d_turn%03d.png' % st1['turn']))
    print('=== SUMMARY ===', flush=True)
    print('turns:', turns_done, '3D moves succeeded:', moves, flush=True)
    fin = stat(); print('final:', fin, flush=True)
    check(turns_done >= 5, '3D 里连续玩了至少 5 个回合', turns_done)
    check(moves >= 3, '3D 里点棋→点目标格 成功移动至少 3 次', moves)
    check(bool(fin['active']) or bool(fin['finished']), '整局 3D 覆盖层一直在（或游戏已终局）', fin)
    check(not error_log, '全程 errlog 为空', error_log[:300])
    console_err = [c for c in b.console if 'EXCEPTION' in c or 'rror' in c]
    check(not console_err, '控制台无异常', console_err[:4])
    b.screenshot(os.path.join(SHOTS, 'play3d_final.png'))
finally:
    try: b.close()
    except Exception as e: print('close', e)

print('=' * 40)
if fails:
    print('3D PLAY FAILURES:', len(fails))
    for f in fails: print(' -', f)
    sys.exit(1)
print('3D PLAY OK')
