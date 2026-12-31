# -*- coding: utf-8 -*-
"""画「战线和约 · 划界示意」草图 -> 战线和约_示意草图.png"""
import math
from PIL import Image, ImageDraw, ImageFont

R = 30
W = 3 ** 0.5 * R
H = 2 * R
OX, OY = 40, 96
COLS, ROWS = 13, 10


def ctr(q, r):
    return (OX + W * (q + 0.5) + (W / 2 if r % 2 else 0), OY + R + r * 1.5 * R)


def hexpts(cx, cy):
    pts = []
    for k in range(6):
        a = math.radians(60 * k - 30)
        pts.append((cx + R * math.cos(a), cy + R * math.sin(a)))
    return pts


img = Image.new('RGB', (1620, 760), 'white')
d = ImageDraw.Draw(img)
F = lambda s: ImageFont.truetype('C:/Windows/Fonts/msyh.ttc', s)

col_ours = (207, 227, 255)
col_cede = (255, 227, 179)
col_foe = (255, 208, 208)
edge = (120, 130, 150)

# 1) 画格子
for r in range(ROWS):
    for q in range(COLS):
        cx, cy = ctr(q, r)
        fill = col_ours if r <= 4 else (col_cede if r <= 6 else col_foe)
        d.polygon(hexpts(cx, cy), fill=fill, outline=edge)

# 2) 区名（全部格子画完后再写字，避免被后面的格子盖掉）
def zone_text(q, r, txt, color, font):
    cx, cy = ctr(q, r)
    d.text((cx, cy), txt, font=font, fill=color, anchor='mm')

zone_text(9, 1, '我 方 领 土', (40, 80, 160), F(18))
zone_text(2, 9, '敌方领土（线那边 · 不动）', (150, 40, 40), F(15))
zone_text(7, 5, '推进区（将划入）', (150, 90, 0), F(14))

# 3) 旧国界（r4/r5 之间）灰色虚线
y_old = OY + R + 4 * 1.5 * R + R * 0.75
for x in range(int(OX), int(OX + COLS * W + W), 14):
    d.line([(x, y_old), (x + 7, y_old)], fill=(110, 110, 110), width=2)
d.text((OX + 4, y_old - 17), '原国界（开战前）', font=F(13), fill=(90, 90, 90))

# 4) 城
def mark_city(q, r, label, color, big=False):
    cx, cy = ctr(q, r)
    rr = 11 if big else 8
    d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=color, outline=(60, 60, 60))
    d.text((cx, cy - 20), label, font=F(13), fill=(50, 50, 50), anchor='mm')

mark_city(5, 1, '★ 我都城（BFS 起点）', (60, 120, 230), big=True)
mark_city(3, 5, '◆ 敌城A → 划入', (245, 150, 40))
mark_city(10, 5, '◆ 敌城B → 划入', (245, 150, 40))
mark_city(6, 8, '♛ 敌都城（线那边，不割）', (200, 60, 60), big=True)
mark_city(10, 8, '◆ 敌城C（不割）', (200, 60, 60))

# 5) 三个军团同一行相邻
army_q = [4, 5, 6]
army_r = 6
for i, q in enumerate(army_q):
    cx, cy = ctr(q, army_r)
    d.ellipse([cx - 16, cy - 16, cx + 16, cy + 16], fill=(255, 200, 40), outline=(120, 80, 0), width=2)
    d.text((cx, cy), '军%d' % (i + 1), font=F(14), fill=(40, 30, 0), anchor='mm')

# 6) 战线：内段实线，两端水平延伸虚线
cy_line = ctr(0, army_r)[1]
x1 = ctr(army_q[0], army_r)[0]
x3 = ctr(army_q[-1], army_r)[0]
xL = OX - 10
xR = OX + COLS * W + W + 10
for (xa, xb) in [(xL, x1 - 16), (x3 + 16, xR)]:
    x = xa
    while x < xb:
        d.line([(x, cy_line), (min(x + 12, xb), cy_line)], fill=(200, 120, 0), width=6)
        x += 20
d.line([(x1, cy_line), (x3, cy_line)], fill=(200, 120, 0), width=7)
d.polygon([(xL, cy_line), (xL + 12, cy_line - 7), (xL + 12, cy_line + 7)], fill=(200, 120, 0))
d.polygon([(xR, cy_line), (xR - 12, cy_line - 7), (xR - 12, cy_line + 7)], fill=(200, 120, 0))
d.text((xL + 6, cy_line + 14), '← 沿同一行水平延伸到国界 / 地图边止', font=F(13), fill=(150, 90, 0))
d.text((OX + 7 * W, cy_line - 26), '战线 = 军1—军2—军3 连成折线 + 两端同行水平延伸', font=F(13), fill=(140, 80, 0))

# 7) 图例（左下）
lx, ly = OX, OY + ROWS * 1.5 * R + R + 18
d.rectangle([lx, ly, lx + 20, ly + 16], fill=col_ours, outline=edge)
d.text((lx + 26, ly - 2), '我方领土', font=F(13), fill=(30, 30, 30))
lx += 110
d.rectangle([lx, ly, lx + 20, ly + 16], fill=col_cede, outline=edge)
d.text((lx + 26, ly - 2), '敌方领土·线的我方一侧（和谈后划归我）', font=F(13), fill=(30, 30, 30))
lx += 330
d.rectangle([lx, ly, lx + 20, ly + 16], fill=col_foe, outline=edge)
d.text((lx + 26, ly - 2), '敌方领土·线那边（不动）', font=F(13), fill=(30, 30, 30))

# 8) 右侧说明
px = OX + COLS * W + W + 46
py = 56
d.text((px, py), '怎么连成线（5 步）', font=F(24), fill=(30, 30, 30))
py += 46
lines = [
    ('① 取点', '玩家手动点选 2~4 支有兵野战军团（图中军1~军3），'),
    ('', '只取它们所在格；驻军/工程队/拓荒队不算。'),
    ('② 串折线', '相邻格直接连；中间空 1 格用那格补上；空多格沿'),
    ('', '最短格路把点串起来。'),
    ('③ 水平延伸', '六边形 odd-r：同一行 r 的相邻格就是水平。左端沿本'),
    ('', '行一路向左（q 递减）、右端一路向右（q 递增），直到：'),
    ('', '踏入我国土（到国界）／海、山（不可通行）／地图边 → 停。'),
    ('', '（军团不横排时也同理：两端各自沿所在行水平走。）'),
    ('④ 定我方一侧', '把线当墙，从我都城 ★ 只走陆地做 BFS（不穿线、不'),
    ('', '穿海山）→ 能走到的格 = 我方一侧（即图中整片橙色），'),
    ('', '线本身也算我方。'),
    ('⑤ 划界', '我方一侧的敌城（含都城）连同辖格过户给我；线那边'),
    ('', '的红区不动；对方至少留 1 城，否则直接灭国。'),
    ('', '之后 rebuildProvinces + 停战 5 年（10 年内再宣 = 背盟）。'),
]
for a, b in lines:
    if a:
        d.text((px, py), a, font=F(15), fill=(20, 70, 160))
        d.text((px + 128, py), b, font=F(14), fill=(40, 40, 40))
    else:
        d.text((px + 128, py), b, font=F(14), fill=(40, 40, 40))
    py += 25

py += 10
d.rectangle([px, py, px + 640, py + 94], outline=(150, 150, 150))
d.text((px + 8, py + 6), '示意设定：我方在北（蓝）、敌方在南（红）；军1~军3 已推进到原国界以南。', font=F(14), fill=(30, 30, 30))
d.text((px + 8, py + 32), '和谈后：蓝 + 橙 = 新国界（橙区里的敌城A、B 归我）；红区仍归对方。', font=F(14), fill=(30, 30, 30))
d.text((px + 8, py + 58), '三个参数：只割与我国土连通的不另设距离；都城可割但对方留≥1城；线由玩家点选军团。', font=F(13), fill=(30, 30, 30))

img.save(r'D:\game\战线和约_示意草图.png')
print('saved')
