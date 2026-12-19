# -*- coding: utf-8 -*-
"""生成四角 Art Deco 角花 SVG（data URI），写入 ornaments.css。"""
import os
import urllib.parse

BASE = os.path.dirname(os.path.abspath(__file__))

TPL = (
    '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">'
    '<g transform="rotate({rot} 32 32)" fill="none" stroke-linecap="square">'
    '<path d="M2 64 V10 Q2 2 10 2 H64" stroke="#e6c07c" stroke-width="1.7"/>'
    '<path d="M8 64 V16 Q8 8 16 8 H64" stroke="#cfa966" stroke-width="1" opacity=".75"/>'
    '<path d="M13 36 V13 H36" stroke="#cfa966" stroke-width="1" opacity=".32"/>'
    '<path d="M18 12.5 L23.5 18 L18 23.5 L12.5 18 Z" fill="#f3d999" stroke="#cfa966" stroke-width=".9"/>'
    '<circle cx="11" cy="11" r="1.2" fill="#f3d999" stroke="none"/>'
    '</g></svg>'
)

ROTS = {"tl": 0, "tr": 90, "br": 180, "bl": 270}


def main():
    lines = [
        "/* 由 gen_ornaments.py 生成：四角 Art Deco 角花（SVG data URI）。",
        "   改角花造型改 gen_ornaments.py 后重跑，不要手改本文件。 */",
        ":root {",
    ]
    for key, rot in ROTS.items():
        uri = urllib.parse.quote(TPL.format(rot=rot), safe="")
        lines.append('  --dk-orn-%s: url("data:image/svg+xml,%s");' % (key, uri))
    lines.append("}")
    out = os.path.join(BASE, "ornaments.css")
    with open(out, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(lines) + "\n")
    print("wrote", out, os.path.getsize(out), "bytes")


if __name__ == "__main__":
    main()
