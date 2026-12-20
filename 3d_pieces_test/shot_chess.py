# -*- coding: utf-8 -*-
"""用本机 Edge（Playwright）给 viewer_chess.html 截图验证。
运行： python shot_chess.py
"""
import functools
import http.server
import json
import pathlib
import socketserver
import threading

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent
PORT = 8792


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def main():
    handler = functools.partial(Quiet, directory=str(ROOT))
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.ThreadingTCPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    out = ROOT / "shots"
    out.mkdir(exist_ok=True)
    logs = []
    with sync_playwright() as p:
        browser = p.chromium.launch(
            channel="msedge",
            headless=True,
            args=[
                "--use-angle=swiftshader",
                "--enable-unsafe-swiftshader",
                "--ignore-gpu-blocklist",
                "--hide-scrollbars",
            ],
        )
        page = browser.new_page(viewport={"width": 1600, "height": 1000}, device_scale_factor=1)
        page.on("console", lambda m: logs.append("[%s] %s" % (m.type, m.text)))
        page.on("pageerror", lambda e: logs.append("[pageerror] %s" % e))
        page.goto("http://127.0.0.1:%d/viewer_chess.html" % PORT)
        try:
            page.wait_for_function("window.__CHESS_READY__ && window.__CHESS_READY__()", timeout=90000)
        except Exception as e:
            logs.append("[wait-failed] %s" % e)
        page.wait_for_timeout(1500)
        stats = page.evaluate("window.__CHESS_STATS__ ? window.__CHESS_STATS__() : null")
        print("STATS", json.dumps(stats, ensure_ascii=False))
        page.screenshot(path=str(out / "chess_all.png"))
        for btn, fname in (
            ("#viewLow", "chess_low.png"),
            ("#viewHigh", "chess_high.png"),
        ):
            page.click(btn)
            page.wait_for_timeout(700)
            page.screenshot(path=str(out / fname))
        # 换靛蓝拍一张，验证染色
        page.click('[data-view="all"]')
        page.wait_for_timeout(500)
        page.click('.swatch[data-color="#2f5f94"]')
        page.wait_for_timeout(400)
        page.screenshot(path=str(out / "chess_all_blue.png"))
        browser.close()
    httpd.shutdown()
    print("LOGS:")
    for line in logs[-20:]:
        print(" ", line)


if __name__ == "__main__":
    main()
