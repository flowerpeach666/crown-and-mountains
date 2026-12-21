# -*- coding: utf-8 -*-
"""地物 GLB + 地表细节 3D 接入冒烟测试：打开单文件 -> 进游戏 -> 开 3D -> 等模型加载 -> 截图 + 控制台报错统计。"""
import sys, time, urllib.parse
sys.path.insert(0, 'tests')
from cdp import Browser

URL = 'file:///D:/game/' + urllib.parse.quote('王冠与山河.html')

def run():
    b = Browser(port=9431, profile=r'D:\game\tests\edge-props')
    try:
        b.navigate(URL, wait=2.0)
        b.eval("""(function(){var s=LC.Game.newGame('props-test'); LC.Game.beginGame(s,0); LC.state=s; LC.UI.afterNewGame(true); LC.UI.render(); return true;})()""")
        b.eval("(function(){var s=LC.state,c=s.civs[s.playerCiv]; for(var i=0;i<s.tiles.length;i++){c.seen[i]=1;c.visible[i]=1;} return true;})()")
        info = b.eval("""(function(){var s=LC.state; var imp=0,feat=0; s.tiles.forEach(function(t){ if(t.improvement) imp++; if(t.feature) feat++; }); return {imp:imp, feat:feat, tiles:s.tiles.length};})()""")
        print("tiles:", info)
        b.click('[data-action="toggle-3d"]')
        time.sleep(1.5)
        for i in range(40):
            r = b.eval("({tpl: !!window.__LCPropTpl, fail: !!window.__LCPropFail, loading: !!window.__LCPropLoading, chess: !!window.__LCChessTpl})")
            if r['tpl'] or r['fail']:
                break
            time.sleep(0.5)
        print("load state:", r)
        time.sleep(1.5)
        b.screenshot(r'D:\game\shots\game_single_props.png')
        errs = [c for c in b.console if ('Error' in c or 'EXCEPTION' in c or 'error' in c.lower())]
        print("console errors:", len(errs))
        for e in errs[:12]:
            print("  ", e[:200])
        print("OK" if (r['tpl'] and not r['fail']) else "CHECK FAILED")
    finally:
        b.close()

run()
