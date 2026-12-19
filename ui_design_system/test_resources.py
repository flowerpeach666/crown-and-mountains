# -*- coding: utf-8 -*-
import os
import sys
import time

sys.path.insert(0, r"D:\game\tests")
from cdp import Browser

OUT = os.path.dirname(os.path.abspath(__file__))
SHOTS = os.path.join(OUT, "shots")
URL = "file:///D:/game/ui_design_system/resources_draft_standalone.html"

b = Browser(port=9356, profile=os.path.join(OUT, "edge-profile-res"), size=(1600, 1000))
try:
    b.navigate(URL, wait=1.5)
    b.send("Emulation.setDeviceMetricsOverride",
           {"width": 1600, "height": 1000, "deviceScaleFactor": 1, "mobile": False})
    time.sleep(0.7)
    print("drawer hidden initially:", b.eval("document.getElementById('stratDrawer').classList.contains('hidden')"))
    b.click("#stratToggle")
    time.sleep(0.4)
    print("drawer open:", b.eval("!document.getElementById('stratDrawer').classList.contains('hidden')"),
          "| aria:", b.eval("document.getElementById('stratToggle').getAttribute('aria-expanded')"),
          "| arrow:", b.eval("document.getElementById('stratArrow').textContent"))
    b.screenshot(os.path.join(SHOTS, "resources_expanded.png"))

    b.click("#stratLedgerBtn")
    time.sleep(0.4)
    print("ledger open:", b.eval("!document.getElementById('ledgerModal').classList.contains('hidden')"))
    b.screenshot(os.path.join(SHOTS, "resources_ledger.png"))

    b.click("#ledgerModal [data-close]")
    time.sleep(0.3)
    print("ledger closed:", b.eval("document.getElementById('ledgerModal').classList.contains('hidden')"))
    print("console:", b.console[:6])
finally:
    b.close()
