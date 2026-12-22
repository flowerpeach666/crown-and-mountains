# -*- coding: utf-8 -*-
"""0.7.22 最小背景故事：标题页/暂停菜单“山河旧事”入口与弹窗内容。"""
import os, sys, time, urllib.parse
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


b = Browser(port=9639, profile=r'D:\game\tests\edge-story-0722')
try:
    b.navigate(SINGLE, wait=2.0)
    b.eval("LC.Indie.showTitle(); true")
    time.sleep(0.4)
    check(b.eval("!!document.querySelector('[data-action=\"indie-story\"]')"), '标题页有“山河旧事”入口')
    b.click('[data-action="indie-story"]')
    time.sleep(0.45)
    title = b.eval("(document.querySelector('.modal-title')||{}).textContent||''") or ''
    ch = b.eval("document.querySelectorAll('.story-wrap .story-chapter').length") or 0
    txt = b.eval("(document.querySelector('.story-wrap')||{}).innerText||''") or ''
    check(title == '山河旧事' and ch >= 4 and '大胤' in txt and '天命' in txt, '标题页打开“山河旧事”并显示四章背景', {'title': title, 'chapters': ch})
    b.click('.modal [data-close]')
    time.sleep(0.3)
    check(not b.eval("!!document.querySelector('.story-wrap')"), '关闭背景故事弹窗')

    # 局内暂停菜单入口（openPause 是 indie 对外 API）
    b.eval("(function(){var s=LC.Game.newGame('story-0722'); LC.Game.beginGame(s,0); LC.state=s; LC.UI.afterNewGame(true); LC.Indie.openPause(); return true;})()")
    time.sleep(0.35)
    has = b.eval("!!document.querySelector('.modal [data-action=\"indie-story\"]')")
    check(bool(has), '暂停菜单有“山河旧事”入口', has)
    b.click('.modal [data-action="indie-story"]')
    time.sleep(0.4)
    title2 = b.eval("(document.querySelector('.modal-title')||{}).textContent||''") or ''
    ch2 = b.eval("document.querySelectorAll('.story-wrap .story-chapter').length") or 0
    check(title2 == '山河旧事' and ch2 >= 4, '暂停菜单打开“山河旧事”', {'title': title2, 'chapters': ch2})
    err = b.eval("document.getElementById('errlog').textContent") or ''
    check(not err.strip(), '无 JS 运行时错误', err[:300])
    cons = [c for c in b.console if ('rror' in c or 'warn' in c)][:6]
    check(not cons, '控制台无异常/告警', cons)
finally:
    try:
        b.close()
    except Exception as e:
        print('close:', e)

print('=' * 40)
if fails:
    print('STORY 0.7.22 FAILURES:', len(fails), '|', '; '.join(fails))
    sys.exit(1)
print('STORY 0.7.22 E2E ALL PASSED')
