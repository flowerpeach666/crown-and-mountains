# -*- coding: utf-8 -*-
import os
import sys
import time

sys.path.insert(0, r"D:\game\tests")
from cdp import Browser

OUT = r"D:\game\ui_design_system\shots"
b = Browser(port=9362, profile=r"D:\game\ui_design_system\edge-profile-v02c", size=(1600, 1000))
try:
    b.send("Page.enable"); b.send("Runtime.enable")
    b.send("Emulation.setDeviceMetricsOverride", {"width": 1600, "height": 1000, "deviceScaleFactor": 1, "mobile": False})
    b.send("Page.navigate", {"url": "file:///D:/game/index.html"})
    time.sleep(2.0)
    b.screenshot(os.path.join(OUT, "game_v02_title.png"))
    b.click('#titleScreen [data-action="indie-new"]')
    time.sleep(0.8)
    b.eval("(window.LC && LC.Indie) ? LC.Indie.openSettings() : null")
    time.sleep(0.4)
    b.screenshot(os.path.join(OUT, "game_v02_settings.png"))
    b.eval("(window.LC && LC.Indie) ? LC.Indie.skipIntro() : null")
    time.sleep(1.6)
    if b.eval("!!document.querySelector('[data-action=\"indie-settings\"]')"):
        b.eval("document.querySelector('#crownLayer [data-close]').click()")
    time.sleep(0.3)
    b.click(".nation-card", 0)
    time.sleep(0.8)
    if b.eval("!!document.querySelector('[data-action=\"guide-close\"]')"):
        b.click('[data-action="guide-close"]')
        time.sleep(0.5)
    for tab in ["focus", "army", "court", "tech", "diplo", "annals", "log"]:
        b.click('[data-action="tab"][data-tab="%s"]' % tab)
        time.sleep(0.5)
        b.screenshot(os.path.join(OUT, "game_v02_%s.png" % tab))
        print("tab", tab, "console:", len(b.console))
    b.click('#topbar [data-action="open-menu"]')
    time.sleep(0.4)
    b.screenshot(os.path.join(OUT, "game_v02_pause.png"))
    print("console:", b.console[:10])
finally:
    b.close()
