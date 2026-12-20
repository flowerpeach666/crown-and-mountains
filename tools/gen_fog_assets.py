# -*- coding: utf-8 -*-
"""把 assets/fog/parchment.jpg 嵌成 js/ui/fog_assets.js（window.LCFogAssets = { parchment: dataURL }）。
用法：python tools/gen_fog_assets.py
前置：python tools/make_fog_parchment.py 生成 assets/fog/parchment.jpg（无缝、暖象牙）
"""
import base64
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = os.path.join(ROOT, 'assets', 'fog', 'parchment.jpg')
dst = os.path.join(ROOT, 'js', 'ui', 'fog_assets.js')
data = open(src, 'rb').read()
b64 = base64.b64encode(data).decode('ascii')
out = ("/* 生成物：迷雾羊皮纸底纹。来源 assets/fog/parchment.jpg（tools/make_fog_parchment.py 处理），"
       "由 tools/gen_fog_assets.py 嵌入；勿手改 */\n"
       "window.LCFogAssets = {\n  parchment: 'data:image/jpeg;base64," + b64 + "'\n};\n")
with open(dst, 'w', encoding='utf-8', newline='\n') as f:
    f.write(out)
print('written', dst, len(out), 'bytes; jpeg', len(data), 'bytes')
