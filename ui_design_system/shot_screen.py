# -*- coding: utf-8 -*-
"""给“真实画面排版稿”截图。可带参数：页面文件名 与 输出文件名。"""
import os
import sys
import time

sys.path.insert(0, r"D:\game\tests")
from cdp import Browser  # noqa: E402

OUT = os.path.dirname(os.path.abspath(__file__))
PAGE = sys.argv[1] if len(sys.argv) > 1 else "screen_draft.html"
NAME = sys.argv[2] if len(sys.argv) > 2 else "screen_draft.png"
URL = "file:///" + os.path.join(OUT, PAGE).replace("\\", "/")
SHOT = os.path.join(OUT, "shots", NAME)

b = Browser(port=9351, profile=os.path.join(OUT, "edge-profile-screen"), size=(1600, 1000))
try:
    b.navigate(URL, wait=1.2)
    b.send("Emulation.setDeviceMetricsOverride",
           {"width": 1600, "height": 1000, "deviceScaleFactor": 1, "mobile": False})
    time.sleep(0.8)
    print("inner:", b.eval("window.innerWidth"), b.eval("window.innerHeight"))
    print("overflowX:", b.eval("document.documentElement.scrollWidth"),
          "scrollH:", b.eval("document.documentElement.scrollHeight"))
    b.screenshot(SHOT)
    print("shot:", SHOT)
finally:
    b.close()
