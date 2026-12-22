# -*- coding: utf-8 -*-
"""把 3d_pieces_test/models/wonders/*.glb 压缩为 gzip+base64 内嵌到 map_demos/wonder_models.js。
GLB 源由 3d_pieces_test/blender/export_wonders.py -- --game 生成（降面游戏版）。
用法：python tools/gen_wonder_models_js.py
"""
import base64, gzip, io, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "3d_pieces_test", "models", "wonders")
OUT = os.path.join(ROOT, "map_demos", "wonder_models.js")
KEYS = ["pyramid", "gardens", "great_wall", "library", "canal", "lighthouse"]

parts = ["/* 生成物：6 座奇观 GLB（gzip+base64，由 tools/gen_wonder_models_js.py 生成；游戏版已降面） */\n",
         "window.LCWonderModelsGz = {\n"]
total = gz_total = 0
for i, k in enumerate(KEYS):
    p = os.path.join(SRC, k + ".glb")
    if not os.path.exists(p):
        raise SystemExit("missing " + p)
    b = open(p, "rb").read()
    z = gzip.compress(b, 9)
    total += len(b); gz_total += len(z)
    parts.append('  %s: "%s"%s\n' % (k, base64.b64encode(z).decode("ascii"), "," if i < len(KEYS) - 1 else ""))
parts.append("};\n")
io.open(OUT, "w", encoding="utf-8", newline="\n").write("".join(parts))
print("written", OUT, "| glb", total, "bytes | gzip", gz_total, "bytes | js", os.path.getsize(OUT))
