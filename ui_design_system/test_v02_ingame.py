# -*- coding: utf-8 -*-
import os
import sys
import time

sys.path.insert(0, r"D:\game\tests")
from cdp import Browser

OUT = r"D:\game\ui_design_system\shots"
b = Browser(port=9360, profile=r"D:\game\ui_design_system\edge-profile-v02", size=(1600, 1000))
try:
    b.send("Emulation.setDeviceMetricsOverride", {"width": 1600, "height": 1000, "deviceScaleFactor": 1, "mobile": False})
    b.navigate("file:///D:/game/index.html", wait=1.6)
    b.send("Emulation.setDeviceMetricsOverride", {"width": 1600, "height": 1000, "deviceScaleFactor": 1, "mobile": False})
    time.sleep(0.4)
    b.screenshot(os.path.join(OUT, "game_v02_title.png"))
    print("title visible:", b.eval("!document.getElementById('titleScreen').classList.contains('hidden')"))

    b.eval("document.querySelector('#titleScreen [data-action=\"indie-new\"]')?.click()")
    time.sleep(0.6)
    b.screenshot(os.path.join(OUT, "game_v02_intro.png"))
    print("intro visible:", b.eval("!document.getElementById('introScreen').classList.contains('hidden')"))

    b.eval("(window.LC && LC.Indie) ? LC.Indie.skipIntro() : null")
    time.sleep(1.6)
    b.screenshot(os.path.join(OUT, "game_v02_start.png"))
    print("start screen:", b.eval("!!document.querySelector('#overlay .start-screen')"))

    b.click(".nation-card", 0)
    time.sleep(0.8)
    if b.eval("!!document.querySelector('[data-action=\"guide-close\"]')"):
        b.click('[data-action="guide-close"]')
        time.sleep(0.5)
    time.sleep(0.5)
    print("state:", b.eval("!!window.LC.state"), "tabs:", b.eval("document.querySelectorAll('#tabs .tab').length"))
    b.screenshot(os.path.join(OUT, "game_v02_city.png"))
    print("console:", b.console[:10])
finally:
    b.close()
