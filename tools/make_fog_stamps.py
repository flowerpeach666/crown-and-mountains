# -*- coding: utf-8 -*-
"""把 AI 生成的古地图手绘插画（白底）裁切/缩成迷雾装饰图章（白底保留，游戏里用 multiply 混合叠到羊皮纸上）。
源图（dashscope qwen-image-3.0-pro，generated/images/）：
  compass  image-22ab7276.png   罗盘
  ship     image-804bf2e4.png   帆船
  serpent  image-e7fc4404.png   海怪（龙形海蛇）
  mountains image-984bdfca.png  山峦
  trees    image-76dcfdbb.png   树林
  banner_red  image-427a9656.png
  banner_blue image-36051c82.png
  banner_gold image-174aa020.png
输出：assets/fog/stamps/<name>.jpg（长边 480/420/360/320；质量 86）+ assets/fog/stamps/meta.json（尺寸 + 旗面文字区归一化坐标）
用法：python tools/make_fog_stamps.py
"""
import os, json
from PIL import Image
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'generated', 'images')
OUT = os.path.join(ROOT, 'assets', 'fog', 'stamps')
os.makedirs(OUT, exist_ok=True)

ITEMS = [
    ('compass', 'image-22ab7276.png', 520),
    ('ship', 'image-804bf2e4.png', 520),
    ('serpent', 'image-e7fc4404.png', 520),
    ('mountains', 'image-984bdfca.png', 460),
    ('trees', 'image-76dcfdbb.png', 380),
    ('banner_red', 'image-427a9656.png', 340),
    ('banner_blue', 'image-36051c82.png', 340),
    ('banner_gold', 'image-174aa020.png', 340),
]

meta = {}
# 旗面（布）中心：源图 1024 坐标里量出的布面范围 -> 归一到裁切后图章
BANNER_TC = {
    # red: 布面约 (330,150)-(905,560)，裁切框 (190,106,914,928)
    'banner_red': [round((617 - 190) / (914 - 190), 3), round((355 - 106) / (928 - 106), 3)],
    # blue: 布面约 (170,140)-(950,640)，裁切框 (108,97,956,961)
    'banner_blue': [round((560 - 108) / (956 - 108), 3), round((390 - 97) / (961 - 97), 3)],
    # gold: 布面约 (200,120)-(950,650)，裁切框 (146,89,947,935)
    'banner_gold': [round((575 - 146) / (947 - 146), 3), round((385 - 89) / (935 - 89), 3)],
}
for name, fn, target in ITEMS:
    im = Image.open(os.path.join(SRC, fn)).convert('RGB')
    a = np.array(im).astype(np.int16)
    mn = a.min(2)
    mask = mn < 240
    ys, xs = np.where(mask)
    x0, x1, y0, y1 = int(xs.min()), int(xs.max()) + 1, int(ys.min()), int(ys.max()) + 1
    pad = 10
    x0, y0 = max(0, x0 - pad), max(0, y0 - pad)
    x1, y1 = min(im.width, x1 + pad), min(im.height, y1 + pad)
    crop = im.crop((x0, y0, x1, y1))
    s = target / float(max(crop.width, crop.height))
    nw, nh = max(1, int(round(crop.width * s))), max(1, int(round(crop.height * s)))
    out = crop.resize((nw, nh), Image.LANCZOS)
    outp = os.path.join(OUT, name + '.jpg')
    out.save(outp, 'JPEG', quality=86, optimize=True, progressive=True)
    m = {'w': nw, 'h': nh}
    if name in BANNER_TC:
        # 旗面文字区（按源图人工量出的归一化中心；tf=字号相对图章长边）
        m['tc'] = BANNER_TC[name]
        m['tf'] = 0.17
    meta[name] = m
    print(name, os.path.getsize(outp), 'bytes', nw, 'x', nh, 'from bbox', (x0, y0, x1, y1), m.get('text', ''))

with open(os.path.join(OUT, 'meta.json'), 'w', encoding='utf-8') as f:
    json.dump(meta, f, ensure_ascii=False, indent=1)
print('meta written')
