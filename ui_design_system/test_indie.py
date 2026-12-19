# -*- coding: utf-8 -*-
"""冒烟：主菜单 → 过场 → 游戏 → 岁末转场 → 暂停 / 设置，并截图。"""
import os
import sys
import time

sys.path.insert(0, r"D:\game\tests")
from cdp import Browser  # noqa: E402

OUT = os.path.dirname(os.path.abspath(__file__))
SHOTS = os.path.join(OUT, "shots")
URL = "file:///D:/game/ui_design_system/indie_proto_standalone.html"


def shot(b, name):
    b.screenshot(os.path.join(SHOTS, name))
    print("shot:", name)


b = Browser(port=9352, profile=os.path.join(OUT, "edge-profile-indie"), size=(1600, 1000))
try:
    b.navigate(URL, wait=1.5)
    b.send("Emulation.setDeviceMetricsOverride",
           {"width": 1600, "height": 1000, "deviceScaleFactor": 1, "mobile": False})
    time.sleep(0.8)
    print("title visible:", b.eval("!document.getElementById('titleScreen').classList.contains('hidden')"))
    shot(b, "indie_title.png")

    # 开始新局
    b.click('.menu-item[data-act="new"]')
    time.sleep(0.9)
    print("intro visible:", b.eval("!document.getElementById('introScreen').classList.contains('hidden')"))
    shot(b, "indie_intro.png")

    # 点三次过场
    for i in range(3):
        b.click("#introScreen")
        time.sleep(0.5)
    time.sleep(2.6)
    print("game visible:", b.eval("!document.querySelector('.app-frame').classList.contains('hidden')"))
    shot(b, "indie_game.png")

    # 结束本年 → 岁末幕布
    b.click(".endturn")
    time.sleep(1.0)
    shot(b, "indie_yearend.png")
    time.sleep(2.4)
    print("year after:", b.eval("window.__INDIE__.state.year"), b.eval("window.__INDIE__.state.turn"))
    shot(b, "indie_year2.png")

    # 暂停菜单（顶栏「菜单」按钮）
    b.click('.tb-menu .btn.ghost.sm')
    time.sleep(0.4)
    print("pause visible:", b.eval("!document.getElementById('pauseModal').classList.contains('hidden')"))
    shot(b, "indie_pause.png")

    # 设置
    b.click("#btnPauseSettings")
    time.sleep(0.4)
    print("settings visible:", b.eval("!document.getElementById('settingsModal').classList.contains('hidden')"))
    shot(b, "indie_settings.png")

    # 改音量 + 动效
    b.eval("(function(){var e=document.getElementById('volBgm');e.value=25;e.dispatchEvent(new Event('input',{bubbles:true}));return e.value;})()")
    b.eval("document.querySelector('.seg-btn[data-motion=\"reduced\"]').click()")
    time.sleep(0.2)
    print("no-motion:", b.eval("document.body.classList.contains('no-motion')"))
    print("bgm saved:", b.eval("CrownAudio.settings.bgm"))
    print("console:", b.console[:8])
finally:
    b.close()
