"""Minimal Chrome DevTools Protocol helper for UI tests (Edge headless)."""
import base64
import json
import os
import re
import subprocess
import time
import urllib.request

import websocket

EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"


class Browser:
    def __init__(self, port=9333, profile=r"D:\game\tests\edge-cdp", size=(1600, 1000)):
        self.port = port
        self.profile = profile
        self.proc = subprocess.Popen([
            EDGE, "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
            "--remote-debugging-port=%d" % port, "--user-data-dir=" + profile,
            "--window-size=%d,%d" % size, "--hide-scrollbars", "--allow-file-access-from-files",
            "about:blank",
        ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        ws_url = None
        for _ in range(80):
            time.sleep(0.25)
            try:
                with urllib.request.urlopen("http://127.0.0.1:%d/json/list" % port, timeout=1) as r:
                    targets = json.loads(r.read().decode("utf-8"))
                pages = [t for t in targets if t.get("type") == "page"]
                if pages:
                    ws_url = pages[0]["webSocketDebuggerUrl"]
                    break
            except Exception:
                pass
        if not ws_url:
            raise RuntimeError("could not connect to Edge remote debugging")
        self.ws = websocket.create_connection(ws_url, timeout=30)
        self.mid = 0
        self.console = []

    def send(self, method, params=None):
        self.mid += 1
        mid = self.mid
        self.ws.send(json.dumps({"id": mid, "method": method, "params": params or {}}))
        while True:
            raw = self.ws.recv()
            if not raw:
                raise RuntimeError("websocket closed")
            msg = json.loads(raw)
            if msg.get("id") == mid:
                if "error" in msg:
                    raise RuntimeError("%s: %s" % (method, msg["error"]))
                return msg.get("result", {})
            if msg.get("method") == "Runtime.consoleAPICalled":
                try:
                    self.console.append(" ".join(str(a.get("value", a.get("description", ""))) for a in msg["params"].get("args", [])))
                except Exception:
                    pass
            if msg.get("method") == "Runtime.exceptionThrown":
                d = msg["params"].get("exceptionDetails", {})
                self.console.append("EXCEPTION: " + str(d.get("text")) + " " + str(d.get("exception", {}).get("description", "")))

    def eval(self, expr, await_promise=True):
        res = self.send("Runtime.evaluate", {
            "expression": expr, "returnByValue": True, "awaitPromise": await_promise, "userGesture": True,
        })
        if "exceptionDetails" in res:
            d = res["exceptionDetails"]
            raise RuntimeError("JS exception: %s %s" % (d.get("text"), d.get("exception", {}).get("description", "")))
        return res.get("result", {}).get("value")

    def navigate(self, url, wait=1.6):
        self.send("Page.enable")
        self.send("Runtime.enable")
        self.send("Page.navigate", {"url": url})
        time.sleep(wait)
        self._pass_crown_menu()

    def _pass_crown_menu(self, timeout=8.0):
        """UI v0.2：页面若先停在主菜单/开场过场，自动点「开始新局」并跳过过场，回到选国界面。"""
        t0 = time.time()
        while time.time() - t0 < timeout:
            try:
                st = self.eval(
                    "(function(){var d=document;"
                    "var t=d.getElementById('titleScreen');"
                    "if(t&&!t.classList.contains('hidden')) return 'title';"
                    "var it=d.getElementById('introScreen');"
                    "if(it&&!it.classList.contains('hidden')) return 'intro';"
                    "if(d.querySelector('#overlay .start-screen')||(window.LC&&window.LC.state)) return 'ready';"
                    "return 'wait';})()"
                )
            except Exception:
                st = "wait"
            if st == "title":
                try:
                    self.eval("(function(){var b=document.querySelector('#titleScreen [data-action=\"indie-new\"]'); if(b) b.click(); return true;})()")
                except Exception:
                    pass
                time.sleep(0.35)
            elif st == "intro":
                try:
                    self.eval("(window.LC && LC.Indie && LC.Indie.skipIntro) ? LC.Indie.skipIntro() : null")
                except Exception:
                    pass
                time.sleep(0.5)
            elif st == "ready":
                time.sleep(0.2)
                return
            else:
                time.sleep(0.15)

    def screenshot(self, path):
        res = self.send("Page.captureScreenshot", {"format": "png", "captureBeyondViewport": False})
        with open(path, "wb") as f:
            f.write(base64.b64decode(res["data"]))

    def click(self, selector, index=0):
        """Clicks via real mouse events at element center (works for SVG too)."""
        # 0.7.23 A：抽屉页签行已移除。旧脚本点页签时改走 LC.UI.openTab（等价于顶栏图标/更多菜单跳页）。
        m = re.search(r'data-tab=["\']([a-z]+)["\']', selector)
        if m and ('data-action="tab"' in selector or selector.lstrip().startswith('#tabs')):
            ok = self.eval("(function(){ if (window.LC && LC.UI && LC.UI.openTab) { LC.UI.openTab(%s); return true; } return false; })()" % json.dumps(m.group(1)))
            if ok:
                time.sleep(0.25)
                return
        js = """(function(){var els=document.querySelectorAll(%s);var el=els[%d];if(!el)return null;if(el.closest&&el.closest('#side')&&window.LC&&LC.UI&&LC.UI.sideCollapsed){LC.UI.sideCollapsed=false;LC.UI.applySideState();}el.scrollIntoView({block:'center',inline:'nearest'});var r=el.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];})()""" % (json.dumps(selector), index)
        pos = self.eval(js)
        if not pos:
            raise RuntimeError("element not found: " + selector)
        for typ in ("mousePressed", "mouseReleased"):
            self.send("Input.dispatchMouseEvent", {"type": typ, "x": pos[0], "y": pos[1], "button": "left", "clickCount": 1})
        time.sleep(0.25)

    def end_turn(self, wait=0.05):
        """Click 结束本年; if the '尚未行动完' confirmation pops up, confirm it."""
        self.click("#endTurn")
        time.sleep(0.3)
        if self.eval("!!document.querySelector('[data-action=\"end-turn-confirm\"]')"):
            self.click('[data-action="end-turn-confirm"]')
        time.sleep(wait)

    def close(self):
        try:
            self.send("Browser.close")
        except Exception:
            pass
        try:
            self.ws.close()
        except Exception:
            pass
        try:
            self.proc.terminate()
            self.proc.wait(timeout=6)
        except Exception:
            try:
                self.proc.kill()
            except Exception:
                pass
