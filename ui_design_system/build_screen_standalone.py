# -*- coding: utf-8 -*-
"""把 screen_draft.html 打成单文件（CSS 内联 + 图片 base64）。"""
import base64
import os
import re

BASE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(BASE, "screen_draft.html")
OUT = os.path.join(BASE, "screen_draft_standalone.html")


def main():
    html = open(SRC, encoding="utf-8").read()

    def css_repl(m):
        href = m.group(1)
        css = open(os.path.join(BASE, href), encoding="utf-8").read()
        return "<style>\n/* ===== %s ===== */\n%s\n</style>" % (href, css)

    html = re.sub(r'<link rel="stylesheet" href="([^"]+)">', css_repl, html)

    def img_repl(m):
        src = m.group(1)
        path = os.path.join(BASE, src)
        ext = os.path.splitext(path)[1].lower().lstrip(".")
        mime = "image/jpeg" if ext in ("jpg", "jpeg") else "image/png"
        data = base64.b64encode(open(path, "rb").read()).decode("ascii")
        return 'src="data:%s;base64,%s"' % (mime, data)

    html = re.sub(r'src="(assets/[^"]+)"', img_repl, html)
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write(html)
    print("wrote", OUT, os.path.getsize(OUT), "bytes")


if __name__ == "__main__":
    main()
