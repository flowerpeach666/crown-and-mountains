# -*- coding: utf-8 -*-
"""把设计系统资产拼成游戏用皮肤：css/ui-v02.css"""
import os

ROOT = r"D:\game"
SRC = os.path.join(ROOT, "ui_design_system")
parts = [
    ("tokens.css", "UI v0.2 tokens"),
    ("ornaments.css", "ornaments"),
    ("ui-kit.css", "UI v0.2 kit"),
    ("game_skin_block.css", "game adaptation"),
    ("indie_feel.css", "indie overlays"),
]
out = []
for name, label in parts:
    css = open(os.path.join(SRC, name), encoding="utf-8").read()
    out.append("/* ========== %s (%s) ========== */\n%s" % (name, label, css))
dst = os.path.join(ROOT, "css", "ui-v02.css")
open(dst, "w", encoding="utf-8", newline="\n").write("\n".join(out))
print("wrote", dst, os.path.getsize(dst), "bytes")
