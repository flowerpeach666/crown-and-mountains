# -*- coding: utf-8 -*-
"""打开 map_demos/map3d_full.html（kingdom 演示）-> 城市近景 -> 截图，检查地物 GLB 与地表细节。"""
import sys, time, urllib.parse
sys.path.insert(0, 'tests')
from cdp import Browser

URL = 'file:///D:/game/map_demos/map3d_full.html?scenario=kingdom&seed=great-realm&size=colossal&view=city'

def run():
    b = Browser(port=9433, profile=r'D:\game\tests\edge-props-demo')
    try:
        b.navigate(URL, wait=3.0)
        for i in range(40):
            r = b.eval("({tpl: !!window.__LCPropTpl, fail: !!window.__LCPropFail, loading: !!window.__LCPropLoading, chess: !!window.__LCChessTpl, view: (document.querySelector('[data-view=city]')||{}).className||''})")
            if r['tpl'] or r['fail']:
                break
            time.sleep(0.5)
        print("state:", r)
        time.sleep(2.5)
        b.screenshot(r'D:\game\shots\demo_props_city.png')
        errs = [c for c in b.console if ('Error' in c or 'EXCEPTION' in c or 'error' in c.lower())]
        print("console errors:", len(errs))
        for e in errs[:10]:
            print("  ", e[:200])
    finally:
        b.close()

run()
