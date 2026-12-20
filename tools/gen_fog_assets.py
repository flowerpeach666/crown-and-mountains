# -*- coding: utf-8 -*-
"""把迷雾素材嵌成 js/ui/fog_assets.js（window.LCFogAssets = { parchment, stamps, meta }）。
素材来源：
  assets/fog/parchment.jpg      ← tools/make_fog_parchment.py（AI 羊皮纸底纹③ 无缝化）
  assets/fog/stamps/*.jpg + meta.json ← tools/make_fog_stamps.py（AI 古地图手绘插画：罗盘/帆船/海怪/山/树/旗）
用法：python tools/gen_fog_assets.py
"""
import base64
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
stamps_dir = os.path.join(ROOT, 'assets', 'fog', 'stamps')
meta = json.load(open(os.path.join(stamps_dir, 'meta.json'), encoding='utf-8'))
stamps = {}
for name in meta:
    p = os.path.join(stamps_dir, name + '.jpg')
    data = open(p, 'rb').read()
    stamps[name] = 'data:image/jpeg;base64,' + base64.b64encode(data).decode('ascii')
parch = open(os.path.join(ROOT, 'assets', 'fog', 'parchment.jpg'), 'rb').read()
out = ("/* 生成物：迷雾素材（羊皮纸底纹 + 古地图手绘插画图章）。源 assets/fog/，"
       "由 tools/gen_fog_assets.py 嵌入；勿手改 */\n"
       "window.LCFogAssets = {\n"
       "  parchment: 'data:image/jpeg;base64," + base64.b64encode(parch).decode('ascii') + "',\n"
       "  stamps: " + json.dumps(stamps, ensure_ascii=False) + ",\n"
       "  meta: " + json.dumps(meta, ensure_ascii=False) + "\n"
       "};\n")
dst = os.path.join(ROOT, 'js', 'ui', 'fog_assets.js')
with open(dst, 'w', encoding='utf-8', newline='\n') as f:
    f.write(out)
print('written', dst, len(out), 'bytes; stamps', len(stamps), '; jpeg total', sum(len(open(os.path.join(stamps_dir, n + '.jpg'), 'rb').read()) for n in meta) + len(parch))
