# -*- coding: utf-8 -*-
"""把 3d_pieces_test/models/props/*.glb base64 嵌成 map_demos/prop_models.js（游戏 file:// 直开不能 fetch 外部模型）。
用法：python tools/gen_prop_models_js.py"""
import base64, io, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = os.path.join(ROOT, "3d_pieces_test", "models", "props")
out = os.path.join(ROOT, "map_demos", "prop_models.js")
keys = ["farm", "pasture", "lumber", "mine", "fort", "ironworks", "horsefarm", "saltwell",
        "stategranary", "shuyuan", "pass", "ford", "iron", "horse", "salt", "grain", "scholar"]
parts = ["/* 生成物：17 个地物 GLB（Blender 导出）base64 内嵌，由 tools/gen_prop_models_js.py 生成 */\n",
         "window.LCPropModels = {\n"]
total = 0
for i, k in enumerate(keys):
    p = os.path.join(src, k + ".glb")
    if not os.path.exists(p):
        raise SystemExit("missing " + p)
    b = open(p, "rb").read()
    total += len(b)
    s = base64.b64encode(b).decode("ascii")
    parts.append('  %s: "%s"%s\n' % (k, s, "," if i < len(keys) - 1 else ""))
parts.append("};\n")
io.open(out, "w", encoding="utf-8", newline="\n").write("".join(parts))
print("written", out, "| glb total", total, "bytes | js", os.path.getsize(out))
