# -*- coding: utf-8 -*-
"""三版骑士并排截图：python shot_variants.py -> shots/knight_variants.png"""
import functools
import http.server
import pathlib
import socketserver
import threading

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent
PORT = 8793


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
            args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader",
                  "--ignore-gpu-blocklist", "--hide-scrollbars"],
        )
        page = browser.new_page(viewport={"width": 1600, "height": 1000}, device_scale_factor=1)
        page.on("console", lambda m: logs.append("[%s] %s" % (m.type, m.text)))
        page.on("pageerror", lambda e: logs.append("[pageerror] %s" % e))
        page.goto("http://127.0.0.1:%d/viewer_knight_variants.html" % PORT)
        try:
            page.wait_for_function("window.__VAR_READY__ && window.__VAR_READY__()", timeout=120000)
        except Exception as e:
            logs.append("[wait-failed] %s" % e)
        page.wait_for_timeout(2500)
        page.screenshot(path=str(out / "knight_variants_b2.png"))
        browser.close()
    httpd.shutdown()
    print("LOGS:")
    for line in logs[-12:]:
        print(" ", line)
    print("saved", out / "knight_variants_b2.png")


if __name__ == "__main__":
    main()
