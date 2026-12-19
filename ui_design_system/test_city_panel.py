# -*- coding: utf-8 -*-
import os
import sys
import time

sys.path.insert(0, r"D:\game\tests")
from cdp import Browser

OUT = os.path.dirname(os.path.abspath(__file__))
SHOTS = os.path.join(OUT, "shots")
URL = "file:///D:/game/ui_design_system/city_panel_draft_standalone.html"

b = Browser(port=9355, profile=os.path.join(OUT, "edge-profile-city"), size=(1600, 1000))
try:
    b.navigate(URL, wait=1.5)
    b.send("Emulation.setDeviceMetricsOverride",
           {"width": 1600, "height": 1000, "deviceScaleFactor": 1, "mobile": False})
    time.sleep(0.8)
    b.screenshot(os.path.join(SHOTS, "city_panel_draft.png"))
    print("initial:", b.eval("document.getElementById('govName').textContent"))

    b.click("#govPick")
    time.sleep(0.3)
    print("pop open:", b.eval("!document.getElementById('govPop').classList.contains('hidden')"))
    b.screenshot(os.path.join(SHOTS, "city_panel_pop.png"))

    b.click('.cp-opt[data-name="东郭晏懿"]')
    time.sleep(0.3)
    print("after pick:", b.eval("document.getElementById('govName').textContent"),
          "|", b.eval("document.getElementById('govHint').textContent"))
    print("slot:", b.eval("document.getElementById('govSeal').textContent"))

    b.click('.cp-bld[data-name="粮仓"]')
    time.sleep(0.3)
    print("queue:", b.eval("document.getElementById('queueNote').textContent"))
    b.screenshot(os.path.join(SHOTS, "city_panel_interact.png"))
    print("console:", b.console[:6])
finally:
    b.close()
