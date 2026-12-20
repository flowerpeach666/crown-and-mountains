# -*- coding: utf-8 -*-
"""用本机 Edge（Playwright）给 viewer_compare.html 截四张验证图。
运行： python shot_compare.py
"""
import functools
import http.server
import json
import pathlib
import socketserver
import threading

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent
PORT = 8791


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
        page.goto("http://127.0.0.1:%d/viewer_compare.html" % PORT)
        try:
            page.wait_for_function("window.__COMPARE_READY__ && window.__COMPARE_READY__()", timeout=90000)
        except Exception as e:
            logs.append("[wait-failed] %s" % e)
        page.wait_for_timeout(1200)
        stats = page.evaluate("window.__COMPARE_STATS__ ? window.__COMPARE_STATS__() : null")
        print("STATS", json.dumps(stats, ensure_ascii=False))
        page.screenshot(path=str(out / "compare_infantry_all.png"))
        for view, btn, fname in (
            ("helm", "#viewHelm", "compare_infantry_helm.png"),
            ("low", "#viewLow", "compare_infantry_low.png"),
            ("cloak", "#viewCloak", "compare_infantry_cloak.png"),
        ):
            page.click(btn)
            page.wait_for_timeout(700)
            page.screenshot(path=str(out / fname))
        browser.close()
    httpd.shutdown()
    print("LOGS:")
    for line in logs[-30:]:
        print(" ", line)


if __name__ == "__main__":
    main()
