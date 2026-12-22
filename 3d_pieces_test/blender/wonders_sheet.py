# -*- coding: utf-8 -*-
"""把 6 张奇观预览拼成一张 2x3 总览图：shots/wonders2/wonders_lineup.png"""
import os
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(os.path.dirname(HERE), "shots", "wonders2")
OUT = os.path.join(SRC, "wonders_lineup.png")
KEYS = [("pyramid", "大金字塔"), ("gardens", "空中花园"), ("great_wall", "万里长城"),
        ("library", "皇家图书馆"), ("canal", "大运河"), ("lighthouse", "大灯塔")]
CELL_W, CELL_H = 760, 650
PAD = 26
TOP = 96
TITLE = "世界奇观 · Blender 建模预览"


def font(sz):
    for p in (r"C:\Windows\Fonts\msyh.ttc", r"C:\Windows\Fonts\msyhbd.ttc", r"C:\Windows\Fonts\simhei.ttf"):
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, sz)
            except Exception:
                pass
    return ImageFont.load_default()


imgs = []
for k, label in KEYS:
    p = os.path.join(SRC, "w_%s.png" % k)
    if not os.path.exists(p):
        raise SystemExit("missing " + p)
    imgs.append((Image.open(p).convert("RGB"), label))

W = PAD + 3 * (CELL_W + PAD)
H = TOP + 2 * (CELL_H + 70) + PAD
sheet = Image.new("RGB", (W, H), (28, 30, 32))
d = ImageDraw.Draw(sheet)
d.text((PAD, 26), TITLE, font=font(38), fill=(238, 226, 200))
for i, (im, label) in enumerate(imgs):
    r, c = divmod(i, 3)
    x = PAD + c * (CELL_W + PAD)
    y = TOP + r * (CELL_H + 70)
    tw, th = im.size
    sc = min(CELL_W / tw, CELL_H / th)
    nw, nh = int(tw * sc), int(th * sc)
    im2 = im.resize((nw, nh), Image.LANCZOS)
    sheet.paste(im2, (x + (CELL_W - nw) // 2, y + (CELL_H - nh) // 2))
    d.text((x + CELL_W // 2 - 4 * len(label), y + CELL_H + 14), label, font=font(34), fill=(236, 226, 205))
sheet.save(OUT)
print("written", OUT, sheet.size)
