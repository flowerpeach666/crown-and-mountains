# -*- coding: utf-8 -*-
"""\u628a assets/chess/*.glb base64 \u5d4c\u5165 map_demos/chess_models.js\uff08\u6e38\u620f\u76f4\u5f00 file:// \u4e0d\u80fd fetch \u5916\u90e8\u6a21\u578b\uff09\u3002
\u7528\u6cd5\uff1apython tools/gen_chess_models_js.py"""
import base64, io, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = os.path.join(ROOT, "assets", "chess")
out = os.path.join(ROOT, "map_demos", "chess_models.js")
keys = ["pawn", "knight", "bishop", "rook", "king", "settler", "engineer"]
parts = ["/* \u751f\u6210\u7269\uff1a\u5175\u68cb\u4e94\u7ea7 + \u62d3\u8352\u961f/\u5de5\u7a0b\u961f GLB\uff08\u6e38\u620f\u7248\uff09base64 \u5d4c\u5165\uff0c\u7531 tools/gen_chess_models_js.py \u751f\u6210 */\n", "window.LCChessModels = {\n"]
for i, k in enumerate(keys):
    b = open(os.path.join(src, k + ".glb"), "rb").read()
    s = base64.b64encode(b).decode("ascii")
    parts.append('  %s: "%s"%s\n' % (k, s, "," if i < len(keys) - 1 else ""))
parts.append("};\n")
io.open(out, "w", encoding="utf-8", newline="\n").write("".join(parts))
print("written", out)
