# -*- coding: utf-8 -*-
import os
import sys
import time

sys.path.insert(0, r"D:\game\tests")
from cdp import Browser

OUT = r"D:\game\ui_design_system\shots"
b = Browser(port=9361, profile=r"D:\game\ui_design_system\edge-profile-v02b", size=(1600, 1000))
try:
    b.send("Page.enable"); b.send("Runtime.enable")
    b.send("Emulation.setDeviceMetricsOverride", {"width": 1600, "height": 1000, "deviceScaleFactor": 1, "mobile": False})
    b.send("Page.navigate", {"url": "file:///D:/game/index.html"})
    time.sleep(2.2)
    print("title visible:", b.eval("!document.getElementById('titleScreen').classList.contains('hidden')"))
    b.screenshot(os.path.join(OUT, "game_v02_title.png"))

    b.click('#titleScreen [data-action="indie-new"]')
    time.sleep(0.9)
    print("intro visible:", b.eval("!document.getElementById('introScreen').classList.contains('hidden')"))
    b.screenshot(os.path.join(OUT, "game_v02_intro.png"))

    # 过场里点击一次 → 下一张；再等自动
    b.eval("(window.LC && LC.Indie) ? LC.Indie.skipIntro() : null")
    time.sleep(1.6)
    b.screenshot(os.path.join(OUT, "game_v02_start.png"))
    print("start screen:", b.eval("!!document.querySelector('#overlay .start-screen')"))
    print("start-foot buttons:", b.eval("Array.from(document.querySelectorAll('.start-foot button')).map(function(b){return b.textContent;}).join('|')"))
    print("console:", b.console[:8])
finally:
    b.close()
