# -*- coding: utf-8 -*-
"""给 UI 设计系统样张页截屏（Edge headless CDP）。不影响游戏本体。"""
import os
import sys
import time
import base64

sys.path.insert(0, r"D:\game\ui_design_system\vendor")
sys.path.insert(0, r"D:\game\tests")
from cdp import Browser  # noqa: E402

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "shots")
os.makedirs(OUT, exist_ok=True)
URL = "file:///D:/game/ui_design_system/styleguide.html"
SECTIONS = ["s01", "s02", "s04", "s05", "s06", "s07", "s08", "s10", "s11"]


def main():
    b = Browser(port=9345, profile=r"D:\game\ui_design_system\edge-profile", size=(1600, 1000))
    try:
        b.navigate(URL, wait=1.5)
        b.send("Emulation.setDeviceMetricsOverride",
               {"width": 1600, "height": 1000, "deviceScaleFactor": 1, "mobile": False})
        time.sleep(0.5)
        print("inner:", b.eval("window.innerWidth"), b.eval("window.innerHeight"))
        b.screenshot(os.path.join(OUT, "sg_top.png"))
        print("shot: sg_top.png")
        h = b.eval("document.documentElement.scrollHeight")
        print("scrollHeight:", h)
        for sec in SECTIONS:
            b.eval("document.getElementById('%s').scrollIntoView({block:'start'})" % sec)
            time.sleep(0.35)
            path = os.path.join(OUT, "sg_%s.png" % sec)
            b.screenshot(path)
            print("shot:", path)
        # 全页长图
        b.eval("window.scrollTo(0,0)")
        b.send("Emulation.setDeviceMetricsOverride",
               {"width": 1600, "height": int(h), "deviceScaleFactor": 1, "mobile": False})
        time.sleep(0.6)
        res = b.send("Page.captureScreenshot", {"format": "png", "captureBeyondViewport": True})
        with open(os.path.join(OUT, "sg_full.png"), "wb") as f:
            f.write(base64.b64decode(res["data"]))
        print("shot: sg_full.png")
        print("console:", b.console[:10])
    finally:
        b.close()


if __name__ == "__main__":
    main()
