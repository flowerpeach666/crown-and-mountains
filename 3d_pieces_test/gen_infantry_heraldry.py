# -*- coding: utf-8 -*-
"""
《王冠与山河》3D 棋子 · 单兵种风格样张（步兵）

按 DECISIONS.md（2026-12-17 画风选择）走：
  A. 手绘纹章化：立起来的纹章盾 + 小旗，墨线勾边
  B. 羊皮纸六角底座：水彩国色晕染 + 墨线双框 + 楷体「步」字牌
  C. 纸绘材质：水彩噪声、纸纹、暗化边缘，全部烘成贴图

输出：
  textures/base.png / shield.png / flag.png
  models/infantry_heraldry.glb（glTF 2.0，内嵌贴图）

运行：python gen_infantry_heraldry.py   （需要 numpy + Pillow）
"""
import io
import json
import math
import pathlib
import struct

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = pathlib.Path(__file__).resolve().parent
TEX = ROOT / "textures"
MODELS = ROOT / "models"
TEX.mkdir(exist_ok=True)
MODELS.mkdir(exist_ok=True)

FACTION = (200, 85, 61)          # 游戏国色 #c8553d（水彩赭红）
INK = (43, 28, 17)               # 墨褐
PAPER = (233, 217, 181)          # 暖羊皮纸
FONT_KAI = r"C:\Windows\Fonts\STKAITI.TTF"


# ============================================================ texture utils
def value_noise(w, h, cell, seed):
    rng = np.random.default_rng(seed)
    gw = max(2, int(round(w / cell)) + 1)
    gh = max(2, int(round(h / cell)) + 1)
    grid = (rng.random((gh, gw)) * 255).astype(np.uint8)
    im = Image.fromarray(grid, "L").resize((w, h), Image.BICUBIC)
    return np.asarray(im, dtype=np.float32) / 255.0


def fbm(w, h, cell, seed, octaves=4):
    out = np.zeros((h, w), np.float32)
    amp, norm, c = 1.0, 0.0, float(cell)
    for i in range(octaves):
        out += amp * value_noise(w, h, max(2.0, c), seed + i * 101)
        norm += amp
        amp *= 0.55
        c = max(2.0, c * 0.5)
    return out / norm


def paper_rgb(w, h, seed):
    base = np.array(PAPER, dtype=np.float32) / 255.0
    n1 = fbm(w, h, 180, seed, 4)
    n2 = fbm(w, h, 6, seed + 7, 2)
    n3 = fbm(w, h, 24, seed + 13, 2)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    dx = (xx - w / 2) / (w * 0.56)
    dy = (yy - h / 2) / (h * 0.56)
    r = np.sqrt(dx * dx + dy * dy)
    vig = np.clip(r - 0.55, 0, 1)
    tone = (0.93 + 0.11 * n1) * (0.97 + 0.06 * n2) * (0.985 + 0.03 * n3) * (1.0 - 0.16 * vig)
    rgb = base[None, None, :] * tone[..., None]
    # sparse fibre specks
    rng = np.random.default_rng(seed + 31)
    dots = np.zeros((h, w), np.float32)
    ys = rng.integers(0, h, size=w * 3)
    xs = rng.integers(0, w, size=w * 3)
    dots[ys, xs] = rng.random(w * 3).astype(np.float32) * 0.6
    dots = np.asarray(Image.fromarray((dots * 255).astype(np.uint8), "L").filter(ImageFilter.GaussianBlur(0.7)),
                      dtype=np.float32) / 255.0
    rgb *= (1.0 - 0.22 * dots[..., None])
    return np.clip(rgb, 0, 1)


def apply_wash(rgb, mask_pil, color_rgb, seed, strength=0.86):
    w, h = mask_pil.size
    m = np.asarray(mask_pil, dtype=np.float32) / 255.0
    blur = np.asarray(mask_pil.filter(ImageFilter.GaussianBlur(14)), dtype=np.float32) / 255.0
    edge = np.clip((1.0 - blur) * 2.0, 0, 1) * m
    mott = fbm(w, h, 70, seed, 4)
    blotch = fbm(w, h, 24, seed + 33, 3)
    c = np.array(color_rgb, dtype=np.float32) / 255.0
    tone = (0.70 + 0.30 * mott) * (0.88 + 0.16 * blotch)
    wash = c[None, None, :] * tone[..., None]
    wash = wash * (1.0 - 0.36 * edge[..., None])
    a = strength * m
    return rgb * (1.0 - a[..., None]) + wash * a[..., None]


def draw_jitter(draw, pts, width, color=INK, alpha=235, jitter=1.4, passes=2, seed=0, closed=True):
    rng = np.random.default_rng(seed)
    for p in range(passes):
        pp = []
        for x, y in pts:
            pp.append((int(round(x + rng.normal(0, jitter))), int(round(y + rng.normal(0, jitter)))))
        if closed:
            pp.append(pp[0])
        ww = max(1, int(round(width * (1.0 - 0.32 * p))))
        draw.line(pp, fill=color + (int(alpha * (1.0 - 0.28 * p)),), width=ww, joint="curve")


def draw_glyph(draw, ch, cx, cy, size, fill=INK, alpha=255):
    font = ImageFont.truetype(FONT_KAI, size)
    draw.text((cx, cy), ch, font=font, fill=fill + (alpha,), anchor="mm")


def save_tex(rgb, name):
    img = Image.fromarray((np.clip(rgb, 0, 1) * 255).astype(np.uint8), "RGB")
    img.save(TEX / name, optimize=True)
    return name


# ============================================================ base texture
RTEX = 1.85            # UV half-span for the hex top (world units)
RTOP = 1.60            # hex top radius in geometry


def base_uv(x, z):
    return ((x / RTEX + 1.0) * 0.5, (z / RTEX + 1.0) * 0.5)


def make_base_texture():
    W = H = 1024
    cx = cy = 512
    rpx = RTOP / RTEX * 512
    rgb = paper_rgb(W, H, 101)
    # 平顶六角（平边朝前后），与几何的 30° 旋转一致
    pts = []
    for k in range(6):
        th = math.radians(30 + 60 * k)
        pts.append((cx - rpx * math.sin(th), cy - rpx * math.cos(th)))
    mask = Image.new("L", (W, H), 0)
    ImageDraw.Draw(mask).polygon([(int(x), int(y)) for x, y in pts], fill=255)
    rgb = apply_wash(rgb, mask, FACTION, 202, strength=0.90)
    img = Image.fromarray((np.clip(rgb, 0, 1) * 255).astype(np.uint8), "RGB").convert("RGBA")
    ink = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    dr = ImageDraw.Draw(ink)

    def scale_pts(f):
        return [(cx + (x - cx) * f, cy + (y - cy) * f) for x, y in pts]

    draw_jitter(dr, scale_pts((rpx - 7) / rpx), 11, alpha=238, jitter=1.2, passes=2, seed=1)
    inner = scale_pts((rpx - 40) / rpx)
    draw_jitter(dr, inner, 3, alpha=150, jitter=1.0, passes=1, seed=2)
    for x, y in inner:
        dr.ellipse([x - 4, y - 4, x + 4, y + 4], fill=INK + (170,))

    # 前沿字牌「步」
    cy2 = int(cy + 0.64 * rpx)
    box = [cx - 165, cy2 - 56, cx + 165, cy2 + 56]
    dr.rounded_rectangle(box, radius=16, fill=(238, 226, 196, 238), outline=INK + (238,), width=6)
    dr.rounded_rectangle([box[0] + 9, box[1] + 9, box[2] - 9, box[3] - 9], radius=10,
                         outline=INK + (120,), width=2)
    draw_glyph(dr, "步", cx, cy2 - 3, 94)

    img = Image.alpha_composite(img, ink).convert("RGB")
    # aged edges
    arr = np.asarray(img, dtype=np.float32) / 255.0
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    r = np.sqrt(((xx - W / 2) / (W * 0.62)) ** 2 + ((yy - H / 2) / (H * 0.62)) ** 2)
    arr *= (1.0 - 0.18 * np.clip(r - 0.62, 0, 1))[..., None]
    img = Image.fromarray((np.clip(arr, 0, 1) * 255).astype(np.uint8), "RGB")
    img.save(TEX / "base.png", optimize=True)
    print("tex base.png", img.size)


# ============================================================ shield texture
SH_X0, SH_X1 = -0.95, 0.95
SH_Y0, SH_Y1 = 0.32, 2.45


def shield_uv(x, y):
    return ((x - SH_X0) / (SH_X1 - SH_X0), (SH_Y1 - y) / (SH_Y1 - SH_Y0))


def shield_outline():
    right = [(0.0, 2.28), (0.60, 2.24), (0.74, 2.12), (0.80, 1.88), (0.80, 1.64),
             (0.75, 1.35), (0.65, 1.08), (0.49, 0.82), (0.27, 0.56), (0.0, 0.34)]
    left = [(-x, y) for x, y in reversed(right[1:-1])]
    return right + left


def make_shield_texture():
    W, H = 1024, 1152
    sx = W / (SH_X1 - SH_X0)
    sy = H / (SH_Y1 - SH_Y0)

    def P(x, y):
        return ((x - SH_X0) * sx, (SH_Y1 - y) * sy)

    rgb = paper_rgb(W, H, 303)
    pts2 = shield_outline()
    pts = [P(x, y) for x, y in pts2]
    mask = Image.new("L", (W, H), 0)
    ImageDraw.Draw(mask).polygon([(int(x), int(y)) for x, y in pts], fill=255)
    rgb = apply_wash(rgb, mask, FACTION, 404, strength=0.90)
    # 圆形浅色底 + 交叉矛纹章
    img = Image.fromarray((np.clip(rgb, 0, 1) * 255).astype(np.uint8), "RGB").convert("RGBA")
    ink = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    dr = ImageDraw.Draw(ink)

    cc = (0.0, 1.46)
    cr = 0.44
    cpx, cpy = P(*cc)
    dr.ellipse([cpx - cr * sx, cpy - cr * sy, cpx + cr * sx, cpy + cr * sy],
               fill=(240, 229, 201, 180), outline=INK + (200,), width=5)

    shaft_col = (156, 108, 52, 245)  # 旧铜/木杆色
    shafts = [((-0.50, 0.96), (0.56, 1.98)), ((0.50, 0.96), (-0.56, 1.98))]
    for k, (a, b) in enumerate(shafts):
        pa, pb = P(*a), P(*b)
        # 墨线外描边 + 杆芯
        dr.line([pa, pb], fill=INK + (225,), width=23)
        dr.line([pa, pb], fill=shaft_col, width=13)
        # 矛头
        dx, dy = pb[0] - pa[0], pb[1] - pa[1]
        L = math.hypot(dx, dy)
        ux, uy = dx / L, dy / L
        nx, ny = -uy, ux
        tip = (pb[0] + ux * 62, pb[1] + uy * 62)
        b1 = (pb[0] + nx * 26, pb[1] + ny * 26)
        b2 = (pb[0] - nx * 26, pb[1] - ny * 26)
        dr.polygon([tip, b1, b2], fill=INK + (235,))
        tip2 = (pb[0] + ux * 50, pb[1] + uy * 50)
        b1i = (pb[0] + nx * 17, pb[1] + ny * 17)
        b2i = (pb[0] - nx * 17, pb[1] - ny * 17)
        dr.polygon([tip2, b1i, b2i], fill=(201, 154, 82, 250))

    # 盾面墨线双框
    cen = (0.0, 1.38)

    def scaled_poly(f):
        return [P(cen[0] + (x - cen[0]) * f, cen[1] + (y - cen[1]) * f) for x, y in pts2]

    draw_jitter(dr, scaled_poly(1.0), 15, alpha=240, jitter=1.4, passes=2, seed=11)
    draw_jitter(dr, scaled_poly(0.915), 4, alpha=170, jitter=1.2, passes=1, seed=12)
    # 底部小菱形饰
    bx, by = P(0.0, 0.62)
    dr.polygon([(bx, by - 22), (bx + 18, by), (bx, by + 22), (bx - 18, by)], outline=INK + (220,), width=4)

    img = Image.alpha_composite(img, ink).convert("RGB")
    arr = np.asarray(img, dtype=np.float32) / 255.0
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    r = np.sqrt(((xx - W / 2) / (W * 0.60)) ** 2 + ((yy - H / 2) / (H * 0.60)) ** 2)
    arr *= (1.0 - 0.16 * np.clip(r - 0.62, 0, 1))[..., None]
    img = Image.fromarray((np.clip(arr, 0, 1) * 255).astype(np.uint8), "RGB")
    img.save(TEX / "shield.png", optimize=True)
    print("tex shield.png", img.size)


# ============================================================ flag texture
FL_X0, FL_X1 = 0.0, 1.32
FL_Y0, FL_Y1 = -0.31, 0.31


def flag_uv(x, y):
    return ((x - FL_X0) / (FL_X1 - FL_X0), (FL_Y1 - y) / (FL_Y1 - FL_Y0))


def make_flag_texture():
    W, H = 1024, 512
    sx = W / (FL_X1 - FL_X0)
    sy = H / (FL_Y1 - FL_Y0)

    def P(x, y):
        return (x * sx, (FL_Y1 - y) * sy)

    rgb = paper_rgb(W, H, 505)
    poly = [(0.0, 0.29), (1.30, 0.29), (1.02, 0.0), (1.30, -0.29), (0.0, -0.29)]
    pts = [P(x, y) for x, y in poly]
    mask = Image.new("L", (W, H), 0)
    ImageDraw.Draw(mask).polygon([(int(x), int(y)) for x, y in pts], fill=255)
    rgb = apply_wash(rgb, mask, FACTION, 606, strength=0.92)
    img = Image.fromarray((np.clip(rgb, 0, 1) * 255).astype(np.uint8), "RGB").convert("RGBA")
    ink = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    dr = ImageDraw.Draw(ink)

    draw_jitter(dr, pts, 12, alpha=238, jitter=1.4, passes=2, seed=21)

    # 圆牌 + 楷体「步」
    cx, cy = P(0.54, 0.0)
    rr = 0.165 * sy
    dr.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=(240, 229, 201, 228),
               outline=INK + (235,), width=6)
    dr.ellipse([cx - rr + 12, cy - rr + 12, cx + rr - 12, cy + rr - 12],
               outline=INK + (120,), width=2)
    # 用统一 px 字体（纹理 sy≈sx）
    font = ImageFont.truetype(FONT_KAI, 200)
    dr.text((cx, cy - 4), "步", font=font, fill=INK + (245,), anchor="mm")

    # 杆侧两道捆扎墨线
    for xoff in (0.035, 0.075):
        a = P(xoff, 0.29)
        b = P(xoff, -0.29)
        dr.line([a, b], fill=INK + (150,), width=3)

    # 小摆尾纹
    for k in range(3):
        x = 0.86 + 0.06 * k
        y = -0.16 + 0.12 * k
        a = P(x, y)
        b = P(x + 0.12, y + 0.06)
        dr.line([a, b], fill=(240, 229, 201, 120), width=3)

    img = Image.alpha_composite(img, ink).convert("RGB")
    img.save(TEX / "flag.png", optimize=True)
    print("tex flag.png", img.size)


# ============================================================ geometry primitives
def _orient(V, F, center=None):
    V = np.asarray(V, float)
    F = np.asarray(F, int)
    if center is None:
        center = V.mean(axis=0)
    c = np.asarray(center, float)
    out = F.copy()
    for i in range(out.shape[0]):
        a, b, d = V[out[i, 0]], V[out[i, 1]], V[out[i, 2]]
        n = np.cross(b - a, d - a)
        if np.dot(n, (a + b + d) / 3.0 - c) < 0:
            out[i] = [out[i, 0], out[i, 2], out[i, 1]]
    return V, out


def rod(p1, p2, r1, r2, seg=10, cap=True, rot=0.0, ref=None):
    p1 = np.asarray(p1, float)
    p2 = np.asarray(p2, float)
    axis = p2 - p1
    L = np.linalg.norm(axis)
    if L < 1e-9:
        raise ValueError("rod: zero length")
    w = axis / L
    if ref is None:
        ref = np.array([0.0, 1.0, 0.0]) if abs(w[1]) < 0.95 else np.array([1.0, 0.0, 0.0])
    u = np.cross(w, ref)
    if np.linalg.norm(u) < 1e-6:
        u = np.cross(w, np.array([0.0, 0.0, 1.0]))
    u = u / np.linalg.norm(u)
    v = np.cross(w, u)
    V = []
    for i in range(seg):
        th = 2 * math.pi * i / seg + rot
        d = math.cos(th) * u + math.sin(th) * v
        V.append(p1 + d * r1)
        V.append(p2 + d * r2)
    F = []
    for i in range(seg):
        j = (i + 1) % seg
        a1, a2, b1, b2 = 2 * i, 2 * i + 1, 2 * j, 2 * j + 1
        F += [[a1, a2, b1], [a2, b2, b1]]
    if cap:
        c1 = len(V)
        V.append(p1)
        c2 = len(V)
        V.append(p2)
        for i in range(seg):
            j = (i + 1) % seg
            F += [[c1, 2 * i, 2 * j], [c2, 2 * j + 1, 2 * i + 1]]
    return _orient(V, F, (p1 + p2) / 2.0)


def sphere(center, radius, seg=12, rings=8, scale=(1, 1, 1)):
    V = []
    for i in range(rings + 1):
        phi = math.pi * i / rings
        y = math.cos(phi) * radius
        r = math.sin(phi) * radius
        for j in range(seg):
            th = 2 * math.pi * j / seg
            V.append([r * math.cos(th) * scale[0], y * scale[1], r * math.sin(th) * scale[2]])
    F = []
    for i in range(rings):
        for j in range(seg):
            a = i * seg + j
            b = i * seg + (j + 1) % seg
            c = (i + 1) * seg + j
            d = (i + 1) * seg + (j + 1) % seg
            F += [[a, c, b], [b, c, d]]
    V = np.asarray(V, float) + np.asarray(center, float)
    return _orient(V, F, center)


def box(center, size, rot=None):
    hx, hy, hz = size[0] / 2.0, size[1] / 2.0, size[2] / 2.0
    V = np.array([
        [-hx, -hy, -hz], [hx, -hy, -hz], [hx, hy, -hz], [-hx, hy, -hz],
        [-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz],
    ], float)
    F = [
        [0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6],
        [0, 4, 5], [0, 5, 1], [3, 2, 6], [3, 6, 7],
        [0, 3, 7], [0, 7, 4], [1, 5, 6], [1, 6, 2],
    ]
    if rot is not None:
        V = V @ np.asarray(rot, float).T
    V = V + np.asarray(center, float)
    return _orient(V, F, center)


def rot_y(deg):
    a = math.radians(deg)
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]], float)


class Mesh:
    def __init__(self):
        self.parts = {}  # mat -> [pos, nor, uv]

    def add(self, mat, primitive, UV=None):
        V, F = primitive
        V = np.asarray(V, float)
        F = np.asarray(F, int)
        tri = V[F]
        n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
        ln = np.linalg.norm(n, axis=1, keepdims=True)
        keep = ln[:, 0] > 1e-12
        tri = tri[keep]
        n = n[keep]
        ln = ln[keep]
        n = n / ln
        pos = tri.reshape(-1, 3)
        nor = np.repeat(n, 3, axis=0)
        if UV is None:
            uvarr = np.zeros((pos.shape[0], 2), float)
        else:
            uvarr = np.asarray(UV, float)[F][keep].reshape(-1, 2)
        buf = self.parts.setdefault(mat, [np.zeros((0, 3)), np.zeros((0, 3)), np.zeros((0, 2))])
        buf[0] = np.vstack([buf[0], pos])
        buf[1] = np.vstack([buf[1], nor])
        buf[2] = np.vstack([buf[2], uvarr])

    def tris(self):
        return sum(int(p[0].shape[0]) // 3 for p in self.parts.values())


# ============================================================ build infantry sample
def add_base(m):
    rot = math.radians(30)  # 平边朝前
    m.add("Ink", rod((0, 0.0, 0), (0, 0.07, 0), 1.74, 1.73, 6, rot=rot, ref=np.array([1.0, 0, 0])))
    m.add("PaperSide", rod((0, 0.07, 0), (0, 0.24, 0), 1.67, 1.65, 6, rot=rot, ref=np.array([1.0, 0, 0])))
    V = [(0.0, 0.246, 0.0)]
    UV = [base_uv(0.0, 0.0)]
    for k in range(6):
        th = math.radians(30 + 60 * k)
        x = -RTOP * math.sin(th)
        z = -RTOP * math.cos(th)
        V.append((x, 0.246, z))
        UV.append(base_uv(x, z))
    V = np.array(V, float)
    UV = np.array(UV, float)
    F = []
    for k in range(6):
        F.append([0, 1 + k, 1 + (k + 1) % 6])
    m.add("BasePaint", (V, F), UV)
    # 底座侧壁压一圈细青铜线
    m.add("Bronze", rod((0, 0.066, 0), (0, 0.086, 0), 1.695, 1.69, 6, rot=rot, ref=np.array([1.0, 0, 0])))


def add_shield(m):
    pts = shield_outline()
    c = (0.0, 1.38)
    zf, zb = 0.28, 0.16
    n = len(pts)
    # front (textured)
    V = [(c[0], c[1], zf)]
    UV = [shield_uv(*c)]
    for x, y in pts:
        V.append((x, y, zf))
        UV.append(shield_uv(x, y))
    F = []
    for i in range(n):
        a, b = 1 + i, 1 + (i + 1) % n
        p0, p1, p2 = np.array(V[0]), np.array(V[a]), np.array(V[b])
        if np.cross(p1 - p0, p2 - p0)[2] < 0:
            a, b = b, a
        F.append([0, a, b])
    m.add("ShieldPaint", (np.array(V), np.array(F)), np.array(UV))

    # ink silhouette (slightly larger, just behind front)
    s, zs = 1.06, zf - 0.006
    Vs = [(c[0], c[1], zs)]
    for x, y in pts:
        Vs.append((c[0] + (x - c[0]) * s, c[1] + (y - c[1]) * s, zs))
    Fs = []
    for i in range(n):
        a, b = 1 + i, 1 + (i + 1) % n
        p0, p1, p2 = np.array(Vs[0]), np.array(Vs[a]), np.array(Vs[b])
        if np.cross(p1 - p0, p2 - p0)[2] < 0:
            a, b = b, a
        Fs.append([0, a, b])
    m.add("Ink", (np.array(Vs), np.array(Fs)))

    # side walls
    Vw = []
    for x, y in pts:
        Vw.append((x, y, zf))
        Vw.append((x, y, zb))
    Fw = []
    for i in range(n):
        j = (i + 1) % n
        a, b, c2, d = 2 * i, 2 * i + 1, 2 * j, 2 * j + 1
        Fw += [[a, c2, b], [c2, d, b]]
    Vw, Fw = _orient(np.array(Vw), np.array(Fw), (0, 1.38, (zf + zb) / 2))
    m.add("Ink", (Vw, Fw))

    # back
    Vb = [(c[0], c[1], zb)]
    for x, y in pts:
        Vb.append((x, y, zb))
    Fb = []
    for i in range(n):
        a, b = 1 + i, 1 + (i + 1) % n
        p0, p1, p2 = np.array(Vb[0]), np.array(Vb[a]), np.array(Vb[b])
        if np.cross(p1 - p0, p2 - p0)[2] > 0:
            a, b = b, a
        Fb.append([0, a, b])
    m.add("ShieldBack", (np.array(Vb), np.array(Fb)))

    # pedestal / clamp
    m.add("Ink", box((0, 0.30, 0.21), (0.60, 0.115, 0.32)))
    m.add("Bronze", box((0, 0.362, 0.21), (0.50, 0.03, 0.26)))


def add_flag(m):
    ox, oy, oz = 0.0, 2.50, -0.16

    def wave(x, y):
        return 0.055 * math.sin(x * 5.2 + 0.4) * (0.35 + 0.65 * min(1.0, x / 1.30)) + 0.012 * math.sin(y * 8.0 + x * 2.0)

    def P(x, y, zoff):
        return (ox + x, oy + y, oz + wave(x, y) + zoff)

    def build_sheet(zoff, want_nz):
        V, UV, F = [], [], []
        x1, yb, yt = 1.02, -0.29, 0.29
        nx, ny = 8, 3

        def push_tri(tri):
            pts = [P(x, y, zoff) for x, y in tri]
            nz = np.cross(np.array(pts[1]) - np.array(pts[0]), np.array(pts[2]) - np.array(pts[0]))[2]
            if nz * want_nz < 0:
                pts = [pts[0], pts[2], pts[1]]
                tri = [tri[0], tri[2], tri[1]]
            i0 = len(V)
            for (x, y), p in zip(tri, pts):
                V.append(p)
                UV.append(flag_uv(x, y))
            F.append([i0, i0 + 1, i0 + 2])

        for ix in range(nx):
            xa = x1 * ix / nx
            xb = x1 * (ix + 1) / nx
            for iy in range(ny):
                ya = yb + (yt - yb) * iy / ny
                yd = yb + (yt - yb) * (iy + 1) / ny
                push_tri([(xa, ya), (xb, ya), (xb, yd)])
                push_tri([(xa, ya), (xb, yd), (xa, yd)])
        push_tri([(1.02, 0.29), (1.30, 0.29), (1.02, 0.0)])
        push_tri([(1.02, 0.0), (1.30, -0.29), (1.02, -0.29)])
        return np.array(V), np.array(F), np.array(UV)

    V, F, UV = build_sheet(0.0, +1)
    m.add("FlagPaint", (V, F), UV)
    V, F, UV = build_sheet(-0.02, -1)
    m.add("FlagPaint", (V, F), UV)

    # pole + finial + bands
    m.add("Wood", rod((0, 0.246, oz), (0, 3.00, oz), 0.048, 0.036, 10))
    m.add("Ink", rod((0, 0.246, oz), (0, 0.34, oz), 0.062, 0.058, 10))
    m.add("Bronze", sphere((0, 3.04, oz), 0.085, 12, 8))
    m.add("Bronze", rod((0, 2.80, oz), (0, 2.83, oz), 0.052, 0.052, 10))
    m.add("Bronze", rod((0, 2.21, oz), (0, 2.24, oz), 0.052, 0.052, 10))


def build_infantry_heraldry():
    m = Mesh()
    add_base(m)
    add_shield(m)
    add_flag(m)
    return m


# ============================================================ GLB export
def srgb_to_linear(c):
    c = c / 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


MATS = {
    "Ink":          {"rgb": INK,                "metal": 0.00, "rough": 0.95},
    "PaperSide":    {"rgb": (198, 178, 140),    "metal": 0.00, "rough": 0.96},
    "Wood":         {"rgb": (74, 47, 27),       "metal": 0.00, "rough": 0.86},
    "Bronze":       {"rgb": (168, 123, 64),     "metal": 0.55, "rough": 0.52},
    "ShieldBack":   {"rgb": (146, 124, 92),     "metal": 0.00, "rough": 0.95},
    "BasePaint":    {"tex": "base.png",         "metal": 0.00, "rough": 0.94},
    "ShieldPaint":  {"tex": "shield.png",       "metal": 0.00, "rough": 0.92},
    "FlagPaint":    {"tex": "flag.png",         "metal": 0.00, "rough": 0.95},
}
MAT_ORDER = list(MATS.keys())
MAT_INDEX = {k: i for i, k in enumerate(MAT_ORDER)}


def export_glb(name, mesh):
    views, accessors, primitives, chunks = [], [], [], []
    offset = 0

    def append_bytes(raw, target=None):
        nonlocal offset
        pad = (-len(raw)) % 4
        view = {"buffer": 0, "byteOffset": offset, "byteLength": len(raw)}
        if target is not None:
            view["target"] = target
        views.append(view)
        chunks.append(raw + b"\x00" * pad)
        offset += len(raw) + pad
        return len(views) - 1

    images, textures, tex_index = [], [], {}
    for mat in MAT_ORDER:
        spec = MATS[mat]
        if "tex" in spec:
            data = (TEX / spec["tex"]).read_bytes()
            view = append_bytes(data)
            images.append({"bufferView": view, "mimeType": "image/png"})
            textures.append({"sampler": 0, "source": len(images) - 1})
            tex_index[mat] = len(textures) - 1

    for mat in MAT_ORDER:
        if mat not in mesh.parts:
            continue
        pos, nor, uv = mesh.parts[mat]
        if pos.shape[0] == 0:
            continue
        vp = append_bytes(pos.astype("<f4").tobytes(), 34962)
        accessors.append({
            "bufferView": vp, "componentType": 5126, "count": int(pos.shape[0]), "type": "VEC3",
            "min": [float(x) for x in pos.min(axis=0)], "max": [float(x) for x in pos.max(axis=0)],
        })
        at = {"POSITION": len(accessors) - 1}
        vn = append_bytes(nor.astype("<f4").tobytes(), 34962)
        accessors.append({"bufferView": vn, "componentType": 5126, "count": int(nor.shape[0]), "type": "VEC3"})
        at["NORMAL"] = len(accessors) - 1
        if "tex" in MATS[mat]:
            vu = append_bytes(uv.astype("<f4").tobytes(), 34962)
            accessors.append({"bufferView": vu, "componentType": 5126, "count": int(uv.shape[0]), "type": "VEC2"})
            at["TEXCOORD_0"] = len(accessors) - 1
        primitives.append({"attributes": at, "material": MAT_INDEX[mat], "mode": 4})

    materials = []
    for mat in MAT_ORDER:
        spec = MATS[mat]
        if "tex" in spec:
            factor = [1.0, 1.0, 1.0, 1.0]
        else:
            factor = [srgb_to_linear(c) for c in spec["rgb"]] + [1.0]
        pbr = {"baseColorFactor": factor, "metallicFactor": spec["metal"], "roughnessFactor": spec["rough"]}
        if mat in tex_index:
            pbr["baseColorTexture"] = {"index": tex_index[mat]}
        materials.append({"name": mat, "pbrMetallicRoughness": pbr, "doubleSided": False})

    gltf = {
        "asset": {"version": "2.0", "generator": "crown-and-rivers heraldic infantry sample (numpy+Pillow)"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"mesh": 0, "name": name}],
        "meshes": [{"name": name, "primitives": primitives}],
        "materials": materials,
        "accessors": accessors,
        "bufferViews": views,
        "buffers": [{"byteLength": offset}],
    }
    if images:
        gltf["images"] = images
        gltf["textures"] = textures
        gltf["samplers"] = [{"magFilter": 9729, "minFilter": 9987, "wrapS": 33071, "wrapT": 33071}]

    bin_blob = b"".join(chunks)
    json_bytes = json.dumps(gltf, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    json_bytes += b" " * ((-len(json_bytes)) % 4)
    bin_blob += b"\x00" * ((-len(bin_blob)) % 4)
    total = 12 + 8 + len(json_bytes) + 8 + len(bin_blob)

    out = bytearray()
    out += struct.pack("<III", 0x46546C67, 2, total)
    out += struct.pack("<II", len(json_bytes), 0x4E4F534A)
    out += json_bytes
    out += struct.pack("<II", len(bin_blob), 0x004E4942)
    out += bin_blob

    path = MODELS / (name + ".glb")
    path.write_bytes(bytes(out))
    return path


def main():
    make_base_texture()
    make_shield_texture()
    make_flag_texture()
    mesh = build_infantry_heraldry()
    path = export_glb("infantry_heraldry", mesh)
    print("OK %s  tris=%d  size=%.1f KB" % (path.name, mesh.tris(), path.stat().st_size / 1024.0))


if __name__ == "__main__":
    main()
