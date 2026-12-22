# -*- coding: utf-8 -*-
"""0.7.20 生产队列分配 UI：默认均分、＋/－ 微调、0=暂停、均分复位、每项独立进度条。"""
import os, sys, time, json, urllib.parse
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from cdp import Browser  # noqa: E402

SINGLE = 'file:///D:/game/' + urllib.parse.quote('王冠与山河.html')
fails = []


def check(cond, name, extra=''):
    if cond:
        print('PASS -', name, flush=True)
    else:
        print('FAIL -', name, extra, flush=True)
        fails.append(name)


b = Browser(port=9636, profile=r'D:\game\tests\edge-prodalloc-0720')
try:
    b.navigate(SINGLE, wait=1.8)
    setup = b.eval("""(function(){
      var s=LC.Game.newGame('prodalloc-0720'); LC.Game.beginGame(s,0); LC.state=s; LC.UI.afterNewGame(true);
      var p=s.civs[s.playerCiv], c=LC.Game.getCity(s, p.capitalCityId);
      c.queue.length=0; c.prodStock=0; p.gold=500;
      LC.Game.queueSettler(s,p,c.id); LC.Game.queueSettler(s,p,c.id);
      LC.UI.selCity=c.id; LC.UI.render();
      return {cid:c.id};
    })()""")
    time.sleep(0.3)
    rows0 = b.eval("""Array.from(document.querySelectorAll('[data-action="queue-weight-inc"]')).map(function(b){return b.closest('.queue-row').innerText.replace(/\\s+/g,' ');})""") or []
    check(len(rows0) == 2, '队列两行都出现分配控件', rows0)
    check(all('分配 50%' in t for t in rows0), '默认两行各 50%（均分）', rows0)
    check(b.eval("!!document.querySelector('[data-action=queue-equalize]')"), '队列标题有“均分”按钮')
    w0 = b.eval("LC.Game.getCity(LC.state, LC.UI.selCity).queue.map(function(q){return q.weight;})")
    check(w0 == [1, 1], '初始权重 [1,1]', w0)

    b.click('[data-action="queue-weight-inc"][data-i="0"]')
    w1 = b.eval("LC.Game.getCity(LC.state, LC.UI.selCity).queue.map(function(q){return q.weight;})")
    rows1 = b.eval("""Array.from(document.querySelectorAll('[data-action="queue-weight-inc"]')).map(function(b){return b.closest('.queue-row').innerText.replace(/\\s+/g,' ');})""") or []
    check(w1 == [2, 1], '＋ 第一项后权重 [2,1]', w1)
    check(len(rows1) == 2 and '67%' in rows1[0] and '33%' in rows1[1], '比例重算为 67% / 33%', rows1)

    b.click('[data-action="queue-weight-dec"][data-i="1"]')
    w2 = b.eval("LC.Game.getCity(LC.state, LC.UI.selCity).queue.map(function(q){return q.weight;})")
    rows2 = b.eval("""Array.from(document.querySelectorAll('[data-action="queue-weight-inc"]')).map(function(b){return b.closest('.queue-row').innerText.replace(/\\s+/g,' ');})""") or []
    check(w2 == [2, 0], '－ 第二项到 0（暂停）', w2)
    check(len(rows2) == 2 and '暂停' in rows2[1] and '100%' in rows2[0], '暂停项显示“暂停”，另一项 100%', rows2)

    b.click('[data-action="queue-equalize"]')
    w3 = b.eval("LC.Game.getCity(LC.state, LC.UI.selCity).queue.map(function(q){return q.weight;})")
    rows3 = b.eval("""Array.from(document.querySelectorAll('[data-action="queue-weight-inc"]')).map(function(b){return b.closest('.queue-row').innerText.replace(/\\s+/g,' ');})""") or []
    check(w3 == [1, 1] and all('分配 50%' in t for t in rows3), '“均分”把权重复位为 [1,1] 且各 50%', 'w3=%s rows3=%s' % (w3, rows3))

    # 让两项各自积累进度，确认两行都显示各自进度而不是“排队中”
    prog = b.eval("""(function(){
      var s=LC.state, p=s.civs[s.playerCiv], c=LC.Game.getCity(s, LC.UI.selCity);
      c.queue.forEach(function(q){ q.cost=99999; q.progress=0; }); c.prodStock=0;
      LC.Game._internal.processEconomy(s,p); LC.UI.render();
      return c.queue.map(function(q){return q.progress||0;});
    })()""")
    rows4 = b.eval("""Array.from(document.querySelectorAll('[data-action="queue-weight-inc"]')).map(function(b){return b.closest('.queue-row').innerText.replace(/\\s+/g,' ');})""") or []
    check(len(prog or []) == 2 and prog[0] > 0 and prog[1] > 0, '两项同时积累进度', prog)
    check(len(rows4) == 2 and all(('进度' in t and '分配 50%' in t) for t in rows4), '两行都显示各自进度与“分配 50%”', rows4)

    b.screenshot(r'D:\game\shots\prodalloc_0720.png')
    err = b.eval("document.getElementById('errlog').textContent") or ''
    check(not err.strip(), '无 JS 运行时错误', err[:300])
    cons = [c for c in b.console if ('rror' in c or 'warn' in c)][:6]
    check(not cons, '控制台无异常/告警', cons)
finally:
    try:
        b.close()
    except Exception as e:
        print('close:', e)

print('========================================')
if fails:
    print('PRODALLOC 0.7.20 FAILURES:', len(fails), '|', '; '.join(fails))
    sys.exit(1)
print('PRODALLOC 0.7.20 E2E ALL PASSED')
