# -*- coding: utf-8 -*-
"""
《王冠与山河》3D 兵棋棋子 —— 程序化低模生成器

纯 Python（numpy）从零构建四个兵种的棋格 3D 棋子，导出为 .glb（glTF 2.0 二进制）。
不依赖 Blender / Node。所有材质按名称共享，其中 Faction / FactionDark 为「势力色」，
网页查看器里可实时改色、切换五国配色。

运行：  python gen_pieces.py
输出：  models/{infantry,archer,cavalry,heavy}.glb
"""
import json
import math
import pathlib
import struct

import numpy as np

ROOT = pathlib.Path(__file__).resolve().parent
OUT_DIR = ROOT / "models"
OUT_DIR.mkdir(exist_ok=True)


# ---------------------------------------------------------------- materials
def _srgb_to_linear(c):
    c = c / 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_rgba(hx):
    hx = hx.lstrip("#")
    return [_srgb_to_linear(int(hx[i:i + 2], 16)) for i in (0, 2, 4)] + [1.0]


# name -> (hex, metallic, roughness)
MATERIALS = {
    "Faction":     ("#9e2b25", 0.00, 0.82),   # 势力色：罩袍、盾面、马衣（查看器可改）
    "FactionDark": ("#5c1814", 0.00, 0.88),   # 势力暗色：披风、兜帽、羽饰
    "FactionBase": ("#5c1814", 0.00, 0.90),   # 势力色·底座顶面（查看器里压暗）
    "Bronze":      ("#c0913f", 0.85, 0.38),   # 青铜：镶边、盾缘
    "Steel":       ("#b3bcc7", 0.85, 0.34),   # 钢：盔、甲、刃
    "Iron":        ("#3c414a", 0.55, 0.52),   # 铁：底座中层、重甲腿
    "Leather":     ("#6b4527", 0.00, 0.85),   # 皮革
    "LeatherDark": ("#3d2818", 0.00, 0.90),   # 深皮革：靴、缰绳
    "Wood":        ("#7d522e", 0.00, 0.78),   # 木：杆、弓
    "Skin":        ("#d9aa85", 0.00, 0.70),   # 肤
    "Horse":       ("#6a4529", 0.00, 0.82),   # 马身
    "HorseDark":   ("#2c1d13", 0.00, 0.88),   # 鬃、尾、蹄
    "Cloth":       ("#3d4654", 0.00, 0.92),   # 深色布：裤
    "String":      ("#d8cfb6", 0.00, 0.65),   # 弓弦
}

MAT_ORDER = list(MATERIALS.keys())
MAT_INDEX = {k: i for i, k in enumerate(MAT_ORDER)}


# ---------------------------------------------------------------- math helpers
def rot_x(deg):
    a = math.radians(deg)
    c, s = math.cos(a), math.sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]], float)


def rot_y(deg):
    a = math.radians(deg)
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]], float)


def rot_z(deg):
    a = math.radians(deg)
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]], float)


# ---------------------------------------------------------------- primitives
def _orient(V, F, center=None):
    """把三角面绕序统一为朝向 center（对凸体成立）。"""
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


def rod(p1, p2, r1, r2, seg=10, cap=True, ref=None):
    """沿任意轴的圆台/圆柱：p1 半径 r1，p2 半径 r2。"""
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
        th = 2 * math.pi * i / seg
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
    """经纬球（可三轴缩放成椭球）。"""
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
    """长方体，可带 3x3 旋转矩阵。"""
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


# ---------------------------------------------------------------- mesh accumulator
class Mesh:
    def __init__(self):
        self.parts = {}  # material -> (positions, normals), non-indexed triangles

    def add(self, mat, primitive):
        if mat not in MATERIALS:
            raise KeyError("unknown material: %s" % mat)
        V, F = primitive
        V = np.asarray(V, float)
        F = np.asarray(F, int)
        tri = V[F]  # (M, 3, 3)
        n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
        ln = np.linalg.norm(n, axis=1, keepdims=True)
        keep = ln[:, 0] > 1e-12
        tri = tri[keep]
        n = n[keep]
        ln = ln[keep]
        n = n / ln
        pos = tri.reshape(-1, 3)
        nor = np.repeat(n, 3, axis=0)
        buf = self.parts.setdefault(mat, [np.zeros((0, 3)), np.zeros((0, 3))])
        buf[0] = np.vstack([buf[0], pos])
        buf[1] = np.vstack([buf[1], nor])

    def triangle_count(self):
        return sum(int(p[0].shape[0]) // 3 for p in self.parts.values())

    def bounds(self):
        allpos = np.vstack([p[0] for p in self.parts.values() if p[0].shape[0]])
        return allpos.min(axis=0), allpos.max(axis=0)


# ---------------------------------------------------------------- shared sculpt helpers
def base(m):
    """六角棋格底座：青铜描边 + 铁质中层 + 势力色顶面。"""
    m.add("Bronze", rod((0, 0.00, 0), (0, 0.10, 0), 1.92, 1.90, 6))
    m.add("Iron",   rod((0, 0.10, 0), (0, 0.36, 0), 1.80, 1.77, 6))
    m.add("FactionBase", rod((0, 0.36, 0), (0, 0.44, 0), 1.62, 1.59, 6))
    # 顶面中心一圈青铜环（仅作装饰）
    m.add("Bronze", rod((0, 0.44, 0), (0, 0.47, 0), 0.55, 0.52, 12))


def legs(m, x=0.22, top=1.05, color="Cloth", thick=0.15, foot=True):
    for sx in (-1, 1):
        m.add(color, rod((sx * x, 0.46, 0), (sx * x, top, 0), thick, thick * 0.86, 10))
        if foot:
            m.add("LeatherDark", box((sx * x, 0.52, 0.10), (0.30, 0.18, 0.52)))


def torso(m, y0=1.15, y1=1.70, r0=0.38, r1=0.44, mat="Faction", seg=12, belt="Bronze"):
    m.add(mat, rod((0, y0, 0), (0, y1, 0), r0, r1, seg))
    if belt:
        m.add(belt, rod((0, y0 + 0.02, 0), (0, y0 + 0.13, 0), r0 + 0.025, r0 + 0.02, seg))


def arm(m, side, shoulder, elbow, hand, sleeve="Faction", forearm="Faction", hand_r=0.12):
    m.add(sleeve, rod(shoulder, elbow, 0.145, 0.115, 8))
    m.add(forearm, rod(elbow, hand, 0.11, 0.095, 8))
    m.add("Skin", sphere(hand, hand_r, 8, 5))


def head(m, y=1.95, r=0.23, style="classic", crest=True, crest_mat="Faction", helmet="Steel"):
    """style: classic(尖顶盔+冠缨) / greathelm(桶盔+眼缝) / hood(尖兜帽)。"""
    m.add("Skin", rod((0, y - 0.34, 0), (0, y - 0.04, 0), r * 0.56, r * 0.66, 8))
    m.add("Skin", sphere((0, y, 0), r, 12, 8))
    if style == "classic":
        m.add(helmet, rod((0, y - 0.02, 0), (0, y + r * 1.15, 0), r * 1.18, r * 1.10, 12))
        m.add(helmet, rod((0, y + r * 1.15, 0), (0, y + r * 2.10, 0), r * 1.08, r * 0.08, 12))
        m.add(helmet, box((0, y - 0.07, r * 1.14), (r * 0.30, r * 0.85, 0.05)))
        if crest:
            m.add(crest_mat, sphere((0, y + r * 2.15, 0), r * 1.05, 10, 6, scale=(0.22, 0.80, 1.0)))
    elif style == "greathelm":
        m.add(helmet, rod((0, y - 0.13, 0), (0, y + r * 1.50, 0), r * 1.24, r * 1.18, 12))
        m.add(helmet, rod((0, y + r * 1.50, 0), (0, y + r * 1.78, 0), r * 1.16, r * 0.90, 12))
        m.add("Iron", box((0, y + 0.08, r * 1.17), (r * 1.30, r * 0.16, 0.06)))
        m.add("Iron", box((0, y - 0.03, r * 1.19), (r * 0.16, r * 0.70, 0.06)))
        if crest:
            m.add(crest_mat, rod((0, y + r * 1.75, 0), (0, y + r * 2.45, 0), r * 0.34, r * 0.04, 8))
    elif style == "hood":
        m.add("FactionDark", rod((0, y - 0.04, -0.03), (0, y + r * 1.35, -0.05), r * 1.15, r * 0.62, 10))
        m.add("FactionDark", rod((0, y + r * 1.35, -0.05), (0.04, y + r * 2.20, -0.14), r * 0.60, r * 0.05, 10))
        if crest:
            m.add(crest_mat, rod((0.08, y + r * 1.1, -0.10), (0.30, y + r * 2.4, -0.30), r * 0.22, 0.005, 5))
    else:
        raise ValueError(style)


# ---------------------------------------------------------------- four pieces
def build_infantry():
    m = Mesh()
    base(m)
    legs(m, x=0.22, top=1.06, thick=0.15)
    # 罩袍下摆 + 躯干
    m.add("Faction", rod((0, 0.92, 0), (0, 1.20, 0), 0.46, 0.38, 12))
    torso(m, 1.16, 1.70, 0.38, 0.44)
    # 披风（身后）
    m.add("FactionDark", box((0, 1.30, -0.40), (0.80, 1.18, 0.07), rot=rot_x(-10)))
    # 肩甲
    for sx in (-1, 1):
        m.add("Steel", sphere((sx * 0.46, 1.67, 0), 0.175, 10, 6, scale=(1.0, 0.72, 1.0)))
    # 右臂持矛（右手在 -x 侧），左臂持圆盾
    arm(m, -1, (-0.46, 1.62, 0), (-0.60, 1.28, 0.12), (-0.56, 1.42, 0.42))
    arm(m, 1, (0.46, 1.62, 0), (0.60, 1.32, 0.10), (0.58, 1.36, 0.28))
    # 长矛
    m.add("Wood", rod((-0.56, 0.46, 0.44), (-0.56, 2.72, 0.44), 0.035, 0.035, 8))
    m.add("Steel", rod((-0.56, 2.72, 0.44), (-0.56, 3.08, 0.44), 0.10, 0.01, 8))
    # 圆盾：青铜外沿 + 势力色盾面 + 钢盾脐
    m.add("Bronze", rod((0.60, 1.38, 0.30), (0.60, 1.38, 0.40), 0.50, 0.48, 12))
    m.add("Faction", rod((0.60, 1.38, 0.40), (0.60, 1.38, 0.46), 0.44, 0.42, 12))
    m.add("Steel", sphere((0.60, 1.38, 0.47), 0.13, 10, 6, scale=(1, 1, 0.55)))
    head(m, y=1.95, r=0.235, style="classic")
    return m


def build_archer():
    m = Mesh()
    base(m)
    legs(m, x=0.20, top=1.03, thick=0.13)
    m.add("Faction", rod((0, 0.92, 0), (0, 1.16, 0), 0.44, 0.35, 12))
    torso(m, 1.14, 1.64, 0.34, 0.39)
    # 斜挎皮带
    m.add("Leather", box((0, 1.40, 0.335), (0.09, 0.72, 0.07), rot=rot_z(28)))
    head(m, y=1.90, r=0.22, style="hood", crest_mat="Faction")
    # 双臂：右手拉弦于胸前，左手前伸持弓
    arm(m, -1, (-0.40, 1.58, 0), (-0.55, 1.35, 0.15), (-0.36, 1.38, 0.38))
    arm(m, 1, (0.40, 1.58, 0), (0.58, 1.26, 0.15), (0.62, 1.38, 0.42))
    # 弓：竖向弧线（12 段木条）+ 弓弦
    pts = []
    for k in range(13):
        t = math.radians(-68 + 136 * k / 12.0)
        pts.append((0.62 + 0.26 * math.cos(t), 1.38 + 0.80 * math.sin(t), 0.42))
    for a, b in zip(pts[:-1], pts[1:]):
        m.add("Wood", rod(a, b, 0.036, 0.031, 6))
    m.add("String", rod(pts[0], pts[-1], 0.014, 0.014, 5))
    # 箭袋（背后）
    m.add("Leather", rod((0.14, 1.50, -0.28), (0.42, 2.26, -0.58), 0.12, 0.15, 10))
    for k in range(3):
        off = -0.06 + 0.06 * k
        p1 = (0.38 + off, 2.32, -0.60 + off * 0.4)
        p2 = (p1[0] + 0.10, p1[1] + 0.32, p1[2] - 0.05)
        m.add("Wood", rod(p1, p2, 0.014, 0.012, 5))
        m.add("Faction", rod((p1[0] + 0.06, p1[1] + 0.20, p1[2] - 0.03),
                             (p2[0] + 0.02, p2[1] + 0.08, p2[2] - 0.01), 0.045, 0.02, 4))
    # 匕首
    m.add("LeatherDark", rod((-0.34, 1.02, 0.30), (-0.32, 1.34, 0.30), 0.055, 0.04, 6))
    return m


def build_heavy():
    m = Mesh()
    base(m)
    legs(m, x=0.24, top=1.02, thick=0.185, color="Iron")
    # 甲裙
    m.add("Steel", rod((0, 0.88, 0), (0, 1.12, 0), 0.54, 0.50, 10))
    torso(m, 1.08, 1.80, 0.50, 0.57, mat="Steel", seg=14, belt="Bronze")
    # 罩袍胸片与背片
    m.add("Faction", box((0, 1.42, 0.565), (0.36, 0.86, 0.05), rot=rot_x(-4)))
    m.add("Faction", box((0, 1.42, -0.565), (0.36, 0.86, 0.05), rot=rot_x(4)))
    # 大肩甲
    for sx in (-1, 1):
        m.add("Steel", sphere((sx * 0.62, 1.76, 0), 0.27, 12, 7, scale=(1.0, 0.78, 1.0)))
    # 披风
    m.add("FactionDark", box((0, 1.30, -0.56), (0.98, 1.32, 0.08), rot=rot_x(-8)))
    # 右臂持长戟，左臂持大盾
    arm(m, -1, (-0.60, 1.68, 0), (-0.74, 1.44, 0.12), (-0.62, 1.76, 0.40), sleeve="Steel", forearm="Steel", hand_r=0.13)
    arm(m, 1, (0.60, 1.66, 0), (0.72, 1.32, 0.16), (0.70, 1.50, 0.40), sleeve="Steel", forearm="Steel", hand_r=0.13)
    # 长戟：杆 + 斧刃 + 背锤 + 矛尖
    m.add("Wood", rod((-0.62, 0.44, 0.42), (-0.62, 3.02, 0.42), 0.045, 0.045, 8))
    m.add("Steel", box((-0.88, 2.80, 0.42), (0.52, 0.44, 0.06)))
    m.add("Steel", box((-0.41, 2.84, 0.42), (0.17, 0.20, 0.11)))
    m.add("Steel", rod((-0.62, 3.02, 0.42), (-0.62, 3.40, 0.42), 0.09, 0.01, 8))
    # 塔盾：青铜包边 + 势力色盾面 + 钢盾脐
    m.add("Bronze", box((0.74, 1.48, 0.38), (1.06, 1.58, 0.07), rot=rot_y(-10)))
    m.add("Faction", box((0.74, 1.48, 0.45), (0.92, 1.44, 0.07), rot=rot_y(-10)))
    m.add("Steel", sphere((0.74, 1.52, 0.52), 0.17, 10, 6, scale=(1, 1, 0.55)))
    m.add("Bronze", box((0.74, 1.48, 0.50), (0.94, 0.10, 0.04), rot=rot_y(-10)))
    head(m, y=2.02, r=0.24, style="greathelm")
    return m


def build_cavalry():
    m = Mesh()
    base(m)
    # 四条马腿 + 蹄
    for sx in (-1, 1):
        for sz in (-1, 1):
            hip = (sx * 0.28, 1.25, 0.50 * sz)
            knee = (sx * 0.30, 0.86, 0.52 * sz + 0.04 * sz)
            ankle = (sx * 0.30, 0.50, 0.52 * sz)
            m.add("Horse", rod(hip, knee, 0.135, 0.10, 8))
            m.add("Horse", rod(knee, ankle, 0.10, 0.085, 8))
            m.add("HorseDark", box((ankle[0], 0.47, ankle[2] + 0.03), (0.22, 0.14, 0.30)))
    # 马身、胸、臀
    m.add("Horse", sphere((0, 1.44, 0), 0.50, 14, 8, scale=(0.82, 0.78, 1.72)))
    m.add("Horse", sphere((0, 1.47, 0.62), 0.34, 12, 7, scale=(0.90, 1.00, 1.00)))
    m.add("Horse", sphere((0, 1.44, -0.68), 0.36, 12, 7, scale=(0.90, 1.00, 1.00)))
    # 颈、头、口鼻、耳
    m.add("Horse", rod((0, 1.64, 0.62), (0, 2.27, 0.92), 0.30, 0.20, 10))
    m.add("Horse", sphere((0, 2.35, 1.04), 0.22, 12, 7, scale=(0.72, 1.00, 1.50)))
    m.add("HorseDark", sphere((0, 2.29, 1.31), 0.12, 8, 5, scale=(0.90, 0.80, 1.00)))
    for sx in (-1, 1):
        m.add("Horse", rod((sx * 0.12, 2.48, 0.95), (sx * 0.14, 2.68, 0.92), 0.055, 0.008, 6))
    # 鬃毛
    for i in range(4):
        t = i / 3.0
        m.add("HorseDark", box((0, 1.90 + 0.42 * t, 0.66 + 0.24 * t), (0.12, 0.28, 0.15)))
    # 尾
    m.add("HorseDark", rod((0, 1.37, -0.95), (0, 0.76, -1.26), 0.11, 0.03, 8))
    # 马衣
    m.add("Faction", box((0, 1.80, -0.02), (0.92, 0.10, 0.92)))
    for sx in (-1, 1):
        m.add("Faction", box((sx * 0.47, 1.57, -0.02), (0.06, 0.52, 0.86)))
    # 骑手双腿
    for sx in (-1, 1):
        m.add("Cloth", rod((sx * 0.25, 1.82, 0.05), (sx * 0.55, 1.57, 0.28), 0.15, 0.13, 8))
        m.add("Cloth", rod((sx * 0.55, 1.57, 0.28), (sx * 0.53, 1.17, 0.30), 0.13, 0.11, 8))
        m.add("LeatherDark", box((sx * 0.53, 1.10, 0.34), (0.22, 0.20, 0.40)))
    # 骑手躯干
    m.add("Faction", rod((0, 1.80, 0), (0, 2.36, 0), 0.32, 0.38, 12))
    m.add("Leather", rod((0, 1.82, 0), (0, 1.92, 0), 0.35, 0.35, 12))
    for sx in (-1, 1):
        m.add("Steel", sphere((sx * 0.40, 2.30, 0), 0.15, 10, 6, scale=(1.0, 0.75, 1.0)))
    head(m, y=2.64, r=0.21, style="classic")
    # 双臂
    arm(m, -1, (-0.40, 2.28, 0.0), (-0.55, 2.02, 0.28), (-0.48, 2.12, 0.52))
    arm(m, 1, (0.40, 2.28, 0.0), (0.55, 1.97, 0.30), (0.42, 2.07, 0.55))
    # 骑枪 + 枪旗
    m.add("Wood", rod((-0.48, 1.92, 0.50), (-0.42, 3.92, 1.30), 0.045, 0.035, 8))
    m.add("Steel", rod((-0.42, 3.92, 1.30), (-0.41, 4.32, 1.48), 0.10, 0.008, 8))
    m.add("Faction", box((-0.30, 3.72, 1.12), (0.42, 0.24, 0.04), rot=rot_y(24)))
    # 左臂圆盾
    m.add("Bronze", rod((0.58, 2.14, 0.50), (0.58, 2.14, 0.56), 0.36, 0.35, 12))
    m.add("Faction", rod((0.58, 2.14, 0.56), (0.58, 2.14, 0.60), 0.31, 0.30, 12))
    m.add("Steel", sphere((0.58, 2.14, 0.62), 0.09, 8, 5, scale=(1, 1, 0.5)))
    # 缰绳
    m.add("LeatherDark", rod((0.42, 2.07, 0.55), (0.10, 2.34, 1.22), 0.018, 0.018, 5))
    return m


BUILDERS = [
    ("infantry", "步兵", build_infantry),
    ("archer", "弓手", build_archer),
    ("cavalry", "骑兵", build_cavalry),
    ("heavy", "重甲步卒", build_heavy),
]


# ---------------------------------------------------------------- GLB writer
def export_glb(name, mesh):
    views, accessors, primitives, chunks = [], [], [], []
    offset = 0

    def push_view(arr, target):
        nonlocal offset
        raw = arr.astype("<f4").tobytes()
        pad = (-len(raw)) % 4
        views.append({"buffer": 0, "byteOffset": offset, "byteLength": len(raw), "target": target})
        chunks.append(raw + b"\x00" * pad)
        offset += len(raw) + pad
        return len(views) - 1

    for mat in MAT_ORDER:
        if mat not in mesh.parts:
            continue
        pos, nor = mesh.parts[mat]
        if pos.shape[0] == 0:
            continue
        v_pos = push_view(pos, 34962)
        accessors.append({
            "bufferView": v_pos, "componentType": 5126, "count": int(pos.shape[0]), "type": "VEC3",
            "min": [float(x) for x in pos.min(axis=0)], "max": [float(x) for x in pos.max(axis=0)],
        })
        v_nor = push_view(nor, 34962)
        accessors.append({
            "bufferView": v_nor, "componentType": 5126, "count": int(nor.shape[0]), "type": "VEC3",
        })
        primitives.append({
            "attributes": {"POSITION": len(accessors) - 2, "NORMAL": len(accessors) - 1},
            "material": MAT_INDEX[mat], "mode": 4,
        })

    materials = []
    for mat in MAT_ORDER:
        hx, metal, rough = MATERIALS[mat]
        materials.append({
            "name": mat,
            "pbrMetallicRoughness": {
                "baseColorFactor": hex_rgba(hx),
                "metallicFactor": metal,
                "roughnessFactor": rough,
            },
            "doubleSided": False,
        })

    gltf = {
        "asset": {"version": "2.0", "generator": "crown-and-rivers procedural pieces (numpy)"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"mesh": 0, "name": name}],
        "meshes": [{"name": name, "primitives": primitives}],
        "materials": materials,
        "accessors": accessors,
        "bufferViews": views,
        "buffers": [{"byteLength": offset}],
    }
    bin_blob = b"".join(chunks)
    gltf["buffers"][0]["byteLength"] = len(bin_blob)

    json_bytes = json.dumps(gltf, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    json_pad = (-len(json_bytes)) % 4
    json_bytes += b" " * json_pad
    bin_pad = (-len(bin_blob)) % 4
    bin_blob += b"\x00" * bin_pad

    total = 12 + 8 + len(json_bytes) + 8 + len(bin_blob)
    out = bytearray()
    out += struct.pack("<III", 0x46546C67, 2, total)
    out += struct.pack("<II", len(json_bytes), 0x4E4F534A)
    out += json_bytes
    out += struct.pack("<II", len(bin_blob), 0x004E4942)
    out += bin_blob

    path = OUT_DIR / (name + ".glb")
    path.write_bytes(bytes(out))
    lo, hi = mesh.bounds()
    return path, len(out), mesh.triangle_count(), lo, hi


def main():
    report = []
    for name, label, builder in BUILDERS:
        mesh = builder()
        path, size, tris, lo, hi = export_glb(name, mesh)
        report.append((name, label, tris, size, lo, hi))
        print("OK %-9s %-6s tris=%-5d size=%6.1f KB  y=[%.2f, %.2f]  x=[%.2f, %.2f]  z=[%.2f, %.2f]" % (
            name, label, tris, size / 1024.0, lo[1], hi[1], lo[0], hi[0], lo[2], hi[2]))
    return report


if __name__ == "__main__":
    main()
