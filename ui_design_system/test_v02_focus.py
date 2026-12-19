# -*- coding: utf-8 -*-
import os
import sys
import time

sys.path.insert(0, r"D:\game\tests")
from cdp import Browser

OUT = r"D:\game\ui_design_system\shots"
b = Browser(port=9363, profile=r"D:\game\ui_design_system\edge-profile-v02d", size=(1600, 1000))
try:
    b.navigate("file:///D:/game/index.html?autostart=1&seed=alpha&civ=0", wait=1.6)
    b.send("Emulation.setDeviceMetricsOverride", {"width": 1600, "height": 1000, "deviceScaleFactor": 1, "mobile": False})
    b.eval("(function(){ LC.UI.guideShown = true; LC.UI.render(); })()")
    time.sleep(0.5)
    b.click('[data-action="tab"][data-tab="focus"]')
    time.sleep(0.4)
    b.screenshot(os.path.join(OUT, "game_v02_focus2.png"))
    # 点一个可用节点 → 看 active 配色
    if b.eval("!!document.querySelector('.focustree .fnode.available')"):
        b.click('.focustree .fnode.available', 0)
        time.sleep(0.4)
    b.screenshot(os.path.join(OUT, "game_v02_focus3.png"))
    b.click('[data-action="tab"][data-tab="tech"]')
    time.sleep(0.4)
    if b.eval("!!document.querySelector('.tech-row.available')"):
        b.click('.tech-row.available', 0)
        time.sleep(0.3)
    b.screenshot(os.path.join(OUT, "game_v02_tech2.png"))
    print("console:", b.console[:6])
finally:
    b.close()
