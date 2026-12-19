# -*- coding: utf-8 -*-
"""0.6.3-fix 开局步进引导（ONBOARD）回归：11 步动作走通 + 完成 + 重看 + 跳过。"""
import sys, time, urllib.parse
sys.path.insert(0, 'tests')
from cdp import Browser

URL = 'file:///D:/game/' + urllib.parse.quote('王冠与山河.html')
fails = []


def check(cond, name):
    print(('PASS - ' if cond else 'FAIL - ') + name)
    if not cond:
        fails.append(name)


def card(b):
    return b.eval("(function(){var h=document.getElementById('guideCard'); if(!h) return null; var t=h.querySelector('.guide-title'); var s=h.querySelector('.guide-step'); return {title:t?t.textContent:'', step:s?s.textContent:'', display:h.style.display};})()")


def wait_title(b, part, tries=25, dt=0.15):
    c = None
    for _ in range(tries):
        c = card(b)
        if c and part in (c.get('title') or ''):
            return c
        time.sleep(dt)
    return c


b = Browser(port=9427, profile=r'D:\game\tests\edge-onboard-063')
try:
    b.navigate(URL, wait=2.0)
    b.eval("(function(){var G=LC.Game,s=G.newGame('onboard-063'); G.beginGame(s,0); LC.state=s; LC.UI.afterNewGame(true); LC.UI.render(); return true;})()")
    c = wait_title(b, '欢迎')
    check(c is not None and '欢迎' in c['title'], 'new game shows welcome guide card')

    b.click('[data-action="guide-next"]'); time.sleep(0.15)
    c = wait_title(b, '建一座建筑')
    check('建一座建筑' in c['title'], 'step: build a building shown')
    okb = b.eval("(function(){var x=[].slice.call(document.querySelectorAll('[data-action=queue-building]')).filter(function(e){return !e.disabled;})[0]; if(x){x.click(); return true;} return false;})()")
    check(okb, 'clicked an enabled building button')

    c = wait_title(b, '选一项科研')
    check('选一项科研' in c['title'], 'step: research shown after building queued')
    b.click('[data-action="tab"][data-tab="tech"]'); time.sleep(0.15)
    okr = b.eval("(function(){var x=document.querySelector('[data-action=research]'); if(x){x.click(); return true;} return false;})()")
    check(okr, 'clicked a research node')

    c = wait_title(b, '推行国策')
    check('推行国策' in c['title'], 'step: focus shown after research started')
    b.click('[data-action="tab"][data-tab="focus"]'); time.sleep(0.15)
    okf = b.eval("(function(){var xs=[].slice.call(document.querySelectorAll('[data-action=focus]')); var x=xs.filter(function(e){return e.classList.contains('available')||e.classList.contains('open')||e.classList.contains('can')||!e.classList.contains('locked');})[0]||xs[0]; if(!x) return false; x.dispatchEvent(new MouseEvent('click',{bubbles:true})); return true;})()")
    check(okf, 'clicked a focus node')

    c = wait_title(b, '征募一队兵')
    check('征募一队兵' in c['title'], 'step: recruit shown after focus started')
    b.click('[data-action="tab"][data-tab="city"]'); time.sleep(0.15)
    okq = b.eval("(function(){var x=[].slice.call(document.querySelectorAll('[data-action=queue-division]')).filter(function(e){return !e.disabled;})[0]; if(x){x.click(); return true;} return false;})()")
    check(okq, 'clicked an enabled recruit button')

    c = wait_title(b, '选中你的军团')
    check('选中你的军团' in c['title'], 'step: select army shown after recruit')
    oks = b.eval("(function(){var s=LC.state, a=s.armies.filter(function(x){return x.owner===s.playerCiv && !x.settler && !x.engineer && x.divisions.length;})[0]; if(!a) return false; LC.UI.handleMapClick(a.tile); return true;})()")
    check(oks, 'selected the player army via map click')

    c = wait_title(b, '移动军团')
    check('移动军团' in c['title'], 'step: move army shown after selecting')
    okm = b.eval("(function(){var r=LC.UI.reach||{}; for(var k in r){ if(r[k] && !r[k].attack){ LC.UI.handleMapClick(Number(k)); return true; } } return false;})()")
    check(okm, 'moved the army onto a reachable tile')

    c = wait_title(b, '调军粮比例')
    check('调军粮比例' in c['title'], 'step: grain ratio shown after moving')
    b.click('[data-action="res-ledger"]'); time.sleep(0.2)
    okg = b.eval("(function(){var el=document.querySelector('[data-change=grain-ratio]'); if(!el) return false; var cur=Number(el.value); var vals=[].slice.call(el.options).map(function(o){return o.value;}); var nv=vals.filter(function(v){return Number(v)!==cur;})[0]; if(nv===undefined) return false; el.value=nv; el.dispatchEvent(new Event('change',{bubbles:true})); return true;})()")
    check(okg, 'changed grain ratio in the ledger')
    time.sleep(0.2)
    b.eval("LC.UI.closeOverlay(); LC.UI.render(); true")

    c = wait_title(b, '结束本年')
    check('结束本年' in c['title'], 'step: end turn shown after grain ratio changed')
    b.click('#endTurn'); time.sleep(0.3)
    b.eval("(function(){var m=document.querySelector('[data-action=end-turn-confirm]'); if(!m) return false; m.click(); return true;})()")
    time.sleep(0.8)
    b.eval("(function(){var s=LC.state; var n=0; while(s.pendingEvent && n++<10){ LC.Game.resolveEventChoice(s, s.civs[s.playerCiv], 0); } LC.UI.closeOverlay(); LC.UI.render(); return true;})()")
    time.sleep(0.2)

    c = wait_title(b, '看看外交')
    check('看看外交' in c['title'], 'step: diplomacy shown after ending the turn')
    b.click('[data-action="tab"][data-tab="diplo"]'); time.sleep(0.15)

    c = wait_title(b, '手动存一次档')
    check('手动存一次档' in c['title'], 'step: save shown after opening diplomacy')
    b.click('[data-action="save"]'); time.sleep(0.2)

    c = wait_title(b, '引导完成')
    check('引导完成' in c['title'], 'step: finish shown after manual save')
    b.click('[data-action="guide-next"]'); time.sleep(0.2)
    c = card(b)
    check(c is not None and c['display'] == 'none', 'guide card hides after finishing')
    done = b.eval("LC.state.onboard.done === true")
    check(done is True, 'state.onboard.done is persisted in state')

    # 重看 + 跳过
    b.eval("LC.UI.showGuide(); true"); time.sleep(0.3)
    rep = b.eval("(function(){var x=document.querySelector('[data-action=guide-replay]'); if(!x) return false; x.click(); return true;})()")
    check(rep, 'replay button exists in guide modal and is clickable')
    time.sleep(0.3)
    c = wait_title(b, '欢迎')
    check(c is not None and '欢迎' in c['title'], 'replay restarts the guide at step 1')
    b.eval("(function(){var x=document.querySelector('[data-action=guide-skip]'); if(!x) return false; x.click(); return true;})()")
    time.sleep(0.2)
    c = card(b)
    check(c is not None and c['display'] == 'none' and b.eval("LC.state.onboard.skipped === true") is True, 'skip hides the guide and persists skipped flag')
finally:
    b.close()

print('ONBOARD UI SUMMARY: %d failures' % len(fails))
sys.exit(1 if fails else 0)
