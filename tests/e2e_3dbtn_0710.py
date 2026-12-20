# -*- coding: utf-8 -*-
"""0.7.10 回归：矮窗口下底部开局引导卡不再盖住地图左侧按钮列（3D 按钮可点、能进入 3D）。"""
import sys, time, urllib.parse
sys.path.insert(0, 'tests')
from cdp import Browser

URL = 'file:///D:/game/' + urllib.parse.quote('王冠与山河.html')
fails = []
def check(cond, name, extra=''):
    print(('PASS - ' if cond else 'FAIL - ') + name + ((' | ' + str(extra)) if (not cond and extra) else ''))
    if not cond: fails.append(name)

for (w, h, port, prof) in [(1024, 600, 9461, 'edge-3dbtn-1024'), (1280, 720, 9463, 'edge-3dbtn-1280'), (1600, 1000, 9462, 'edge-3dbtn-1600')]:
    b = Browser(port=port, profile=r'D:\game\tests' + '\\' + prof, size=(w, h))
    try:
        b.navigate(URL, wait=2.2)
        b.click('.nation-card'); time.sleep(0.9)
        if b.eval("!!document.querySelector('[data-action=\"guide-close\"]')"):
            b.click('[data-action="guide-close"]'); time.sleep(0.4)
        info = b.eval("""(function(){
          var el=document.querySelector('[data-action="toggle-3d"]'); if(!el) return {no:true};
          var r=el.getBoundingClientRect(); var top=document.elementFromPoint(r.left+r.width/2, r.top+r.height/2);
          var g=document.getElementById('guideCard'); var gr=g?g.getBoundingClientRect():null;
          return {win:[window.innerWidth,window.innerHeight], text:el.textContent,
                  topIsBtn: !!(top && top.getAttribute && top.getAttribute('data-action')==='toggle-3d'),
                  guideVisible: !!(gr && gr.width>0 && gr.height>0),
                  overlaps: !!(gr && gr.width>0 && !(gr.right<r.left || gr.left>r.right || gr.bottom<r.top || gr.top>r.bottom))};
        })()""")
        check(not info.get('no'), '%dx%d: 3D button exists' % (w, h), info)
        check(bool(info.get('guideVisible')), '%dx%d: opening guide card is visible (real overlap scenario)' % (w, h), info)
        check(bool(info.get('topIsBtn')), '%dx%d: 3D button is topmost at its centre (not covered)' % (w, h), info)
        check(not info.get('overlaps'), '%dx%d: guide card does not overlap the map button column' % (w, h), info)
        b.click('[data-action="toggle-3d"]'); time.sleep(3.2)
        st = b.eval("({active: !!(LC.Map3D && LC.Map3D.active), text: (document.querySelector('[data-action=\"toggle-3d\"]')||{}).textContent})")
        check(bool(st.get('active')), '%dx%d: clicking 3D enters the 3D map' % (w, h), st)
        check(st.get('text') == '2D', '%dx%d: button switches to 2D' % (w, h), st)
        err = b.eval("document.getElementById('errlog').textContent") or ''
        check(not err.strip(), '%dx%d: no JS errors' % (w, h), err[:200])
    finally:
        try: b.close()
        except Exception as e: print('close', e)

print('=' * 40)
if fails:
    print('3DBTN FAILURES:', len(fails))
    for f in fails: print(' -', f)
    sys.exit(1)
print('3DBTN ALL PASSED')
