# -*- coding: utf-8 -*-
"""把 index.html + css/style.css + 全部 js 内联成单个可分享的 HTML。
用法：python tools/build_single.py
产物：根目录 王冠与山河.html（双击即玩，可直接发给别人或上传静态托管）"""
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def read(rel):
    with open(os.path.join(ROOT, rel), encoding="utf-8") as f:
        return f.read()


def main():
    html = read("index.html")
    def css_repl(m):
        css = read(m.group(1))
        return "<style>\n/* " + m.group(1) + " */\n" + css + "\n</style>"
    html, ncss = re.subn(r'<link rel="stylesheet" href="([^"]+)">', css_repl, html)
    if ncss == 0:
        raise SystemExit("没有找到外链样式，构建中止")
    pat = re.compile(r'<script src="([^"]+)"></script>')

    def repl(m):
        rel = m.group(1)
        js = read(rel)
        if "</script" in js.lower():
            raise SystemExit("脚本中含 </script> 字面量，无法安全内联：" + rel)
        return "<script>\n/* " + rel + " */\n" + js + "\n</script>"

    html, n = pat.subn(repl, html)
    if n == 0:
        raise SystemExit("没有找到外链脚本，构建中止")
    out = os.path.join(ROOT, "王冠与山河.html")
    with open(out, "w", encoding="utf-8", newline="\n") as f:
        f.write(html)
    print("built:", out)
    print("inline scripts:", n, "| size KB:", round(len(html.encode("utf-8")) / 1024, 1))


if __name__ == "__main__":
    main()
