# -*- coding: utf-8 -*-
"""把 styleguide.html 里的外链 CSS 内联，生成可双击直接打开的单文件样张。"""
import os
import re

BASE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(BASE, "styleguide.html")
OUT = os.path.join(BASE, "styleguide_standalone.html")


def main():
    with open(SRC, encoding="utf-8") as f:
        html = f.read()

    def repl(m):
        href = m.group(1)
        with open(os.path.join(BASE, href), encoding="utf-8") as cf:
            css = cf.read()
        return "<style>\n/* ===== %s ===== */\n%s\n</style>" % (href, css)

    out, n = re.subn(r'<link rel="stylesheet" href="([^"]+)">', repl, html)
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write(out)
    print("links inlined:", n, "->", OUT, len(out), "bytes")


if __name__ == "__main__":
    main()
