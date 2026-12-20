# -*- coding: utf-8 -*-
"""
《王冠与山河》国际象棋版兵棋 —— 五级重制 v4（Blender 4.5 LTS）

v4（用户拍板：全部打回重做、不限制面数、要求照真实 Staunton 棋子、五级明显区分）:
  * 骑士：侧面轮廓逐行取自真实 Staunton 骑士照片（refs/knight_ref_1_grooved_wood.jpg），
          按“前薄后厚”的非对称超椭圆截面放样，再加细分平滑；
          圆眼 + 眼圈、眉骨、腮盘、鼻梁脊、外翻鼻孔、嘴缝、每侧 8 道弧形鬃毛刻线、双后掠尖耳。
  * 全体按 Staunton 比例拉高：兵卒 1.18 / 骑士 1.44 / 主教 1.73 / 城堡 1.58(含旗) / 国王 2.42(含旗)
  * 城堡、国王、主教、兵卒 重新做了更修长的车削线与装饰；等级在身高、底座层数、金饰、国色、旗
    五个维度同时拉开。
五级（每 3 队升一级）: Ⅰ 1–3 / Ⅱ 4–6 / Ⅲ 7–9 / Ⅳ 10–12 / Ⅴ 13+
材质: Faction（旗 / 环带 / 细环）、FactionBase（底盘）、Ivory、IvoryD、Gold、Dark。
"""
import bpy
import math
import os

from mathutils import Vector, Euler

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, "models", "chess")
os.makedirs(OUT, exist_ok=True)

TAU = math.pi * 2.0
OBJS = []
MAT_CACHE = {}

MATS = {
    "Ivory":       ("#f1e8d2", 0.00, 0.36),
    "IvoryD":      ("#bfae90", 0.00, 0.50),
    "Gold":        ("#d6ad55", 0.88, 0.28),
    "Dark":        ("#2a2620", 0.00, 0.60),
    "Faction":     ("#9e2b25", 0.00, 0.72),
    "FactionBase": ("#5a1713", 0.00, 0.80),
}


def hex_lin(hx):
    hx = hx.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(hx[i:i + 2], 16) / 255.0
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return out


def get_mat(name):
    if name in MAT_CACHE:
        return MAT_CACHE[name]
    hexc, metal, rough = MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.use_backface_culling = False
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*hex_lin(hexc), 1.0)
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Roughness"].default_value = rough
    MAT_CACHE[name] = m
    return m


def make_obj(name, verts, faces, mat, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.update()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    me.materials.append(get_mat(mat))
    OBJS.append(ob)
    return ob


def add_subsurf(ob, levels=1):
    m = ob.modifiers.new("sub", "SUBSURF")
    m.levels = levels
    m.render_levels = levels
    return ob


def revolve(name, profile, mat, seg=40, cap_bottom=False, cap_top=False, smooth=True, center=(0.0, 0.0)):
    n = len(profile)
    verts = []
    for (r, z) in profile:
        for j in range(seg):
            th = TAU * j / seg
            verts.append((center[0] + r * math.cos(th), center[1] + r * math.sin(th), z))
    faces = []
    for i in range(n - 1):
        for j in range(seg):
            j2 = (j + 1) % seg
            faces.append((i * seg + j, i * seg + j2, (i + 1) * seg + j2, (i + 1) * seg + j))
    if cap_bottom:
        c = len(verts)
        verts.append((center[0], center[1], profile[0][1]))
        for j in range(seg):
            faces.append((c, (j + 1) % seg, j))
    if cap_top:
        c = len(verts)
        verts.append((center[0], center[1], profile[-1][1]))
        off = (n - 1) * seg
        for j in range(seg):
            faces.append((c, off + j, off + (j + 1) % seg))
    return make_obj(name, verts, faces, mat, smooth=smooth)


def ellipsoid(name, center, radii, mat, seg=20, rings=10, rot=None):
    if rot is None:
        rot = (0, 0, 0)
    rx, ry, rz = radii
    R = Euler(rot, "XYZ").to_matrix()
    verts = []

    def loc(th, ph):
        v = Vector((rx * math.cos(ph) * math.cos(th), ry * math.cos(ph) * math.sin(th), rz * math.sin(ph)))
        return (R @ v) + Vector(center)

    for k in range(1, rings):
        ph = -math.pi / 2 + math.pi * k / rings
        for j in range(seg):
            verts.append(loc(TAU * j / seg, ph))
    top = len(verts)
    verts.append(loc(0, math.pi / 2))
    bot = len(verts)
    verts.append(loc(0, -math.pi / 2))
    faces = []
    for j in range(seg):
        faces.append((top, j, (j + 1) % seg))
    for k in range(rings - 2):
        for j in range(seg):
            j2 = (j + 1) % seg
            a = k * seg + j
            b = k * seg + j2
            c = (k + 1) * seg + j2
            d = (k + 1) * seg + j
            faces.append((a, b, c, d))
    last = (rings - 2) * seg
    for j in range(seg):
        faces.append((bot, last + (j + 1) % seg, last + j))
    return make_obj(name, verts, faces, mat)


def torus(name, center, R, r, mat, seg=40, mseg=8):
    cx, cy, cz = center
    verts = []
    for i in range(seg):
        u = TAU * i / seg
        for j in range(mseg):
            v = TAU * j / mseg
            rr = R + r * math.cos(v)
            verts.append((cx + rr * math.cos(u), cy + rr * math.sin(u), cz + r * math.sin(v)))
    faces = []
    for i in range(seg):
        i2 = (i + 1) % seg
        for j in range(mseg):
            j2 = (j + 1) % mseg
            faces.append((i * mseg + j, i2 * mseg + j, i2 * mseg + j2, i * mseg + j2))
    return make_obj(name, verts, faces, mat)


def tube(name, pts, radii, mat, seg=10, up=(0, 0, 1), caps=True):
    pts = [Vector(p) for p in pts]
    n = len(pts)
    tang = []
    for i in range(n):
        if i == 0:
            t = pts[1] - pts[0]
        elif i == n - 1:
            t = pts[-1] - pts[-2]
        else:
            t = pts[i + 1] - pts[i - 1]
        tang.append(t.normalized() if t.length > 1e-9 else Vector((0, 0, 1)))
    nrm = Vector(up)
    nrm = nrm - tang[0] * nrm.dot(tang[0])
    if nrm.length < 1e-5:
        nrm = tang[0].orthogonal()
    nrm.normalize()
    frames = []
    for i in range(n):
        t = tang[i]
        nrm = nrm - t * nrm.dot(t)
        if nrm.length < 1e-5:
            nrm = t.orthogonal()
        nrm.normalize()
        frames.append((nrm.copy(), t.cross(nrm)))
    if isinstance(radii, (list, tuple)) and len(radii) != n:
        src = list(radii)
        m = len(src)
        res = []
        for i in range(n):
            tt = i / max(n - 1, 1) * (m - 1)
            k = min(int(math.floor(tt)), m - 2) if m > 1 else 0
            f = tt - k
            res.append(src[k] * (1 - f) + src[k + 1] * f if m > 1 else src[0])
        radii = res
    verts = []
    for i in range(n):
        nv, bv = frames[i]
        r = radii[i] if isinstance(radii, (list, tuple)) else radii
        for j in range(seg):
            th = TAU * j / seg
            verts.append(pts[i] + nv * (math.cos(th) * r) + bv * (math.sin(th) * r))
    faces = []
    for i in range(n - 1):
        for j in range(seg):
            j2 = (j + 1) % seg
            faces.append((i * seg + j, i * seg + j2, (i + 1) * seg + j2, (i + 1) * seg + j))
    if caps:
        c0 = len(verts)
        verts.append(pts[0])
        for j in range(seg):
            faces.append((c0, (j + 1) % seg, j))
        c1 = len(verts)
        verts.append(pts[-1])
        off = (n - 1) * seg
        for j in range(seg):
            faces.append((c1, off + j, off + (j + 1) % seg))
    return make_obj(name, verts, faces, mat)


def box(name, center, size, mat, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=center, rotation=rot)
    ob = bpy.context.object
    ob.name = name
    ob.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    ob.data.materials.append(get_mat(mat))
    for p in ob.data.polygons:
        p.use_smooth = False
    OBJS.append(ob)
    return ob


def flag(name, pts, mat="Faction", thick=0.012):
    verts = [(x, -thick / 2, z) for (x, z) in pts]
    n = len(pts)
    faces = [tuple(range(n)), tuple(reversed(range(n)))]
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, j, n + j, n + i))
    verts += [(x, thick / 2, z) for (x, z) in pts]
    return make_obj(name, verts, faces, mat, smooth=False)


# =====================================================================
#  阶梯式底座（与 v3 相同）
# =====================================================================

def base(tier=0):
    single = tier <= 1
    seg = 36
    revolve("base_foot", [(0.405, 0.000), (0.430, 0.020), (0.430, 0.050), (0.405, 0.070), (0.385, 0.080)],
            "FactionBase", seg=seg, cap_bottom=True, cap_top=True)
    torus("base_goldline", (0, 0, 0.082), 0.398, 0.016 if tier <= 1 else 0.019, "Gold",
          seg=40 if tier <= 1 else 48, mseg=8)
    revolve("base_lower", [(0.385, 0.078), (0.398, 0.100), (0.398, 0.132), (0.378, 0.155), (0.356, 0.170)],
            "Ivory", seg=seg, cap_top=True)
    if single:
        revolve("collar", [(0.352, 0.168), (0.357, 0.186), (0.334, 0.206), (0.294, 0.222), (0.246, 0.235)],
                "Ivory", seg=seg, cap_top=True)
        torus("collar_ring", (0, 0, 0.240), 0.232, 0.014, "Gold" if tier == 1 else "IvoryD",
              seg=36, mseg=8 if tier == 1 else 6)
    else:
        torus("base_groove", (0, 0, 0.172), 0.352, 0.015, "IvoryD", seg=40, mseg=6)
        revolve("base_upper", [(0.340, 0.168), (0.351, 0.188), (0.347, 0.216), (0.322, 0.238),
                               (0.276, 0.254), (0.232, 0.264)],
                "Ivory", seg=seg, cap_top=True)
        torus("collar_color", (0, 0, 0.266), 0.228, 0.012, "Faction", seg=40, mseg=8)
        torus("collar_ring", (0, 0, 0.269), 0.222, 0.015, "Gold", seg=40, mseg=8)
        if tier >= 3:
            revolve("base_top", [(0.214, 0.270), (0.226, 0.288), (0.219, 0.306), (0.196, 0.320),
                                 (0.162, 0.328)],
                    "Ivory", seg=seg, cap_top=True)
            torus("base_top_gold", (0, 0, 0.330), 0.158, 0.013, "Gold", seg=40, mseg=8)
            if tier >= 4:
                torus("base_top_color", (0, 0, 0.301), 0.222, 0.010, "Faction", seg=40, mseg=8)


# =====================================================================
#  Ⅰ 兵卒（1.18）：最素
# =====================================================================

def build_pawn():
    base(tier=0)
    revolve("pawn_body", [(0.180, 0.245), (0.177, 0.275), (0.150, 0.345), (0.112, 0.445), (0.088, 0.545),
                          (0.079, 0.625), (0.084, 0.690), (0.101, 0.740), (0.128, 0.785), (0.146, 0.815),
                          (0.151, 0.840), (0.136, 0.862), (0.096, 0.886), (0.072, 0.902)],
            "Ivory", seg=36)
    torus("pawn_ring_dark", (0, 0, 0.818), 0.144, 0.015, "IvoryD", seg=36, mseg=8)
    torus("pawn_neck", (0, 0, 0.916), 0.070, 0.022, "IvoryD", seg=36, mseg=8)
    ellipsoid("pawn_head", (0, 0, 1.045), (0.128, 0.128, 0.137), "Ivory", seg=36, rings=18)


# =====================================================================
#  Ⅱ 骑士（1.44）：真实 Staunton 侧面轮廓 + 非对称截面放样（前薄后厚）
#    KNIGHT_PROFILE: (z, y_front, y_back)  —— 逐行取自参考照片
# =====================================================================

KNIGHT_PROFILE = [
    (0.240, -0.318, 0.255),
    (0.250, -0.320, 0.258),
    (0.269, -0.336, 0.271),
    (0.289, -0.362, 0.290),
    (0.308, -0.379, 0.303),
    (0.328, -0.390, 0.311),
    (0.347, -0.399, 0.319),
    (0.367, -0.405, 0.326),
    (0.386, -0.405, 0.332),
    (0.406, -0.399, 0.338),
    (0.425, -0.385, 0.343),
    (0.444, -0.370, 0.347),
    (0.464, -0.354, 0.350),
    (0.483, -0.340, 0.353),
    (0.503, -0.325, 0.356),
    (0.522, -0.309, 0.359),
    (0.542, -0.293, 0.362),
    (0.561, -0.278, 0.365),
    (0.581, -0.264, 0.367),
    (0.600, -0.248, 0.369),
    (0.620, -0.233, 0.370),
    (0.639, -0.218, 0.372),
    (0.659, -0.203, 0.373),
    (0.678, -0.187, 0.373),
    (0.698, -0.172, 0.373),
    (0.717, -0.157, 0.373),
    (0.737, -0.142, 0.373),
    (0.756, -0.136, 0.373),   # 喉部最凹
    (0.775, -0.266, 0.373),   # 下颌底
    (0.795, -0.380, 0.373),
    (0.814, -0.392, 0.373),
    (0.834, -0.398, 0.373),
    (0.853, -0.399, 0.373),
    (0.873, -0.399, 0.373),
    (0.892, -0.397, 0.371),
    (0.912, -0.396, 0.368),
    (0.931, -0.392, 0.365),
    (0.951, -0.370, 0.362),
    (0.970, -0.335, 0.359),
    (0.990, -0.307, 0.355),
    (1.009, -0.283, 0.352),
    (1.029, -0.264, 0.348),
    (1.048, -0.246, 0.340),
    (1.068, -0.231, 0.333),
    (1.087, -0.219, 0.325),
    (1.106, -0.210, 0.313),
    (1.126, -0.201, 0.302),
    (1.145, -0.193, 0.290),
    (1.165, -0.188, 0.276),
    (1.184, -0.184, 0.260),
    (1.204, -0.180, 0.243),
    (1.223, -0.178, 0.224),
    (1.243, -0.178, 0.202),
    (1.262, -0.142, 0.179),
]
EAR_ROWS = [  # (z, y_front, y_back, half_thickness_x)
    (1.282, -0.048, 0.158, 0.042),
    (1.301, -0.032, 0.138, 0.040),
    (1.321, -0.035, 0.116, 0.037),
    (1.340, -0.039, 0.093, 0.033),
    (1.360, -0.044, 0.068, 0.028),
    (1.379, -0.048, 0.044, 0.022),
    (1.399, -0.054, 0.020, 0.016),
    (1.418, -0.055, 0.002, 0.010),
    (1.438, -0.057, -0.006, 0.003),
]
# 截面半宽（前、后）：前薄（吻 / 额）后厚（颊 / 颈）
KNIGHT_W = [
    (0.240, 0.150, 0.160),
    (0.300, 0.150, 0.158),
    (0.380, 0.150, 0.152),
    (0.500, 0.142, 0.140),
    (0.620, 0.130, 0.124),
    (0.700, 0.118, 0.118),
    (0.780, 0.100, 0.120),
    (0.860, 0.080, 0.128),
    (0.950, 0.082, 0.128),
    (1.030, 0.080, 0.122),
    (1.120, 0.076, 0.110),
    (1.200, 0.066, 0.088),
    (1.262, 0.050, 0.062),
]
K_ET, K_EX = 0.72, 0.80


def _sp(v, e):
    return (1.0 if v >= 0 else -1.0) * (abs(v) ** e)


def _sp_inv(v, e):
    return (1.0 if v >= 0 else -1.0) * (abs(v) ** (1.0 / e))


def _smooth01(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def _interp_table(tab, z, ncols):
    if z <= tab[0][0]:
        return tab[0][1:1 + ncols]
    for i in range(len(tab) - 1):
        z0 = tab[i][0]
        z1 = tab[i + 1][0]
        if z <= z1:
            t = (z - z0) / (z1 - z0)
            return tuple(tab[i][1 + k] + (tab[i + 1][1 + k] - tab[i][1 + k]) * t for k in range(ncols))
    return tab[-1][1:1 + ncols]


def kprof(z):
    return _interp_table(KNIGHT_PROFILE, z, 2)


def kw(z):
    return _interp_table(KNIGHT_W, z, 2)


def _kwidth(t, wf, wb):
    return wf + (wb - wf) * _smooth01((t - 0.15) / 0.40)


def kbody_pt(z, t, side=1, inset=1.0):
    yf, yb = kprof(z)
    wf, wb = kw(z)
    y = yf + (yb - yf) * t
    s = _sp_inv(2.0 * t - 1.0, K_ET)
    s = max(-0.9999, min(0.9999, s))
    c = math.sqrt(max(0.0, 1.0 - s * s))
    x = _kwidth(t, wf, wb) * _sp(c, K_EX) * inset
    return Vector((side * x, y, z))


def build_knight():
    base(tier=1)
    seg = 48
    # ---------- 主体放样
    verts = []
    for (z, yf, yb) in KNIGHT_PROFILE:
        wf, wb = kw(z)
        for j in range(seg):
            ph = TAU * j / seg
            t = 0.5 + 0.5 * _sp(math.sin(ph), K_ET)
            x = _kwidth(t, wf, wb) * _sp(math.cos(ph), K_EX)
            y = yf + (yb - yf) * t
            verts.append((x, y, z))
    faces = []
    ns = len(KNIGHT_PROFILE)
    for i in range(ns - 1):
        for j in range(seg):
            j2 = (j + 1) % seg
            faces.append((i * seg + j, i * seg + j2, (i + 1) * seg + j2, (i + 1) * seg + j))
    c0 = len(verts)
    verts.append((0, (KNIGHT_PROFILE[0][1] + KNIGHT_PROFILE[0][2]) / 2.0, KNIGHT_PROFILE[0][0]))
    for j in range(seg):
        faces.append((c0, (j + 1) % seg, j))
    c1 = len(verts)
    verts.append((0, (KNIGHT_PROFILE[-1][1] + KNIGHT_PROFILE[-1][2]) / 2.0, KNIGHT_PROFILE[-1][0]))
    off = (ns - 1) * seg
    for j in range(seg):
        faces.append((c1, off + j, off + (j + 1) % seg))
    body = make_obj("knight_body", verts, faces, "Ivory")
    add_subsurf(body, 1)

    # ---------- 双耳（后掠尖耳，取自照片顶部轮廓）
    for sx in (-1, 1):
        ev, ef = [], []
        eseg = 20
        for (z, yf, yb, th) in EAR_ROWS:
            yc = (yf + yb) / 2.0
            d = (yb - yf) / 2.0
            for j in range(eseg):
                ph = TAU * j / eseg
                ev.append((sx * 0.040 + th * _sp(math.cos(ph), 0.85), yc + d * _sp(math.sin(ph), 0.85), z))
        for i in range(len(EAR_ROWS) - 1):
            for j in range(eseg):
                j2 = (j + 1) % eseg
                ef.append((i * eseg + j, i * eseg + j2, (i + 1) * eseg + j2, (i + 1) * eseg + j))
        # 底 / 顶封口
        c0 = len(ev)
        ev.append((sx * 0.040, (EAR_ROWS[0][1] + EAR_ROWS[0][2]) / 2.0, EAR_ROWS[0][0]))
        for j in range(eseg):
            ef.append((c0, (j + 1) % eseg, j))
        c1 = len(ev)
        ev.append((sx * 0.040, (EAR_ROWS[-1][1] + EAR_ROWS[-1][2]) / 2.0, EAR_ROWS[-1][0]))
        off = (len(EAR_ROWS) - 1) * eseg
        for j in range(eseg):
            ef.append((c1, off + j, off + (j + 1) % eseg))
        ear = make_obj("ear_%d" % sx, ev, ef, "Ivory")
        add_subsurf(ear, 1)

    # ---------- 眼（眼圈 + 深色眼珠）
    for sx in (-1, 1):
        ep = kbody_pt(0.995, 0.40, sx, 1.0)
        ellipsoid("eye_ring_%d" % sx, (ep.x * 0.975, ep.y, ep.z), (0.014, 0.031, 0.029), "Ivory", seg=20, rings=10)
        ellipsoid("eye_%d" % sx, (ep.x * 0.975 + sx * 0.011, ep.y, ep.z), (0.010, 0.019, 0.019), "Dark",
                  seg=18, rings=9)
        # 眉骨脊
        brow = [kbody_pt(1.060, 0.225, sx, 0.995), kbody_pt(1.035, 0.300, sx, 0.995),
                kbody_pt(1.010, 0.375, sx, 0.995)]
        tube("brow_%d" % sx, brow, [0.009, 0.015, 0.013, 0.008, 0.004], "Ivory", seg=8, up=(0, 0, 1))

    # ---------- 鼻梁脊（沿前缘中线）
    nr = []
    for z in (0.880, 0.910, 0.945, 0.985, 1.025, 1.065, 1.105, 1.145, 1.185, 1.220):
        yf, yb = kprof(z)
        nr.append(Vector((0, yf + 0.002, z)))
    tube("nasal_ridge", nr, [0.008, 0.012, 0.014, 0.014, 0.013, 0.012, 0.011, 0.010, 0.008, 0.006],
         "Ivory", seg=10, up=(0, -1, 0))

    # ---------- 腮盘
    for sx in (-1, 1):
        cp = kbody_pt(0.900, 0.335, sx, 0.985)
        ellipsoid("cheek_%d" % sx, (cp.x * 0.985, cp.y, cp.z), (0.013, 0.068, 0.078), "Ivory", seg=24, rings=12)

    # ---------- 鼻孔 + 嘴缝
    for sx in (-1, 1):
        np_ = kbody_pt(0.862, 0.050, sx, 0.98)
        ellipsoid("nostril_rim_%d" % sx, (np_.x * 0.94, np_.y, np_.z), (0.010, 0.026, 0.020), "Ivory", seg=16, rings=8)
        ellipsoid("nostril_%d" % sx, (np_.x * 0.99, np_.y - 0.002, np_.z), (0.007, 0.018, 0.012), "Dark",
                  seg=14, rings=7)
        mp = [kbody_pt(0.806, 0.030, sx, 0.995), kbody_pt(0.796, 0.090, sx, 0.995),
              kbody_pt(0.786, 0.185, sx, 0.995), kbody_pt(0.779, 0.300, sx, 0.995)]
        tube("mouth_%d" % sx, mp, 0.0065, "Dark", seg=8, up=(0, 0, 1))

    # ---------- 鬃毛刻线：每侧 8 道弧形刻线（沿颈背到耳后）
    zs = [0.540, 0.620, 0.700, 0.780, 0.860, 0.940, 1.020, 1.100, 1.180, 1.250]
    for sx in (-1, 1):
        for k in range(8):
            pts = []
            for z in zs:
                t = 0.600 + 0.040 * k + 0.024 * math.sin(math.pi * (z - 0.540) / 0.710)
                pts.append(kbody_pt(z, min(t, 0.965), sx, 0.988))
            tube("mane_%d_%d" % (sx, k), pts, 0.0072, "IvoryD", seg=6, up=(0, 0, 1))


# =====================================================================
#  Ⅲ 主教（1.73）：细高棋身 + 瘦长法冠
# =====================================================================

def build_bishop():
    base(tier=2)
    revolve("bishop_body", [(0.180, 0.272), (0.170, 0.302), (0.130, 0.385), (0.094, 0.505), (0.076, 0.625),
                            (0.072, 0.705), (0.080, 0.765), (0.104, 0.805), (0.130, 0.842), (0.146, 0.872),
                            (0.150, 0.897), (0.132, 0.927), (0.096, 0.952), (0.086, 0.975)],
            "Ivory", seg=40)
    torus("bishop_ring_gold", (0, 0, 0.840), 0.133, 0.015, "Gold", seg=40, mseg=8)
    torus("bishop_ring_dark", (0, 0, 0.910), 0.143, 0.011, "IvoryD", seg=36, mseg=6)
    revolve("mitre", [(0.086, 0.985), (0.105, 1.050), (0.135, 1.130), (0.160, 1.220), (0.172, 1.310),
                      (0.170, 1.380), (0.152, 1.450), (0.118, 1.520), (0.072, 1.580), (0.0, 1.630)],
            "Ivory", seg=40)
    torus("mitre_band", (0, 0, 1.000), 0.093, 0.013, "Gold", seg=32, mseg=8)
    torus("mitre_band2", (0, 0, 1.330), 0.171, 0.011, "Gold", seg=40, mseg=6)
    box("mitre_slit", (0.0, -0.158, 1.300), (0.022, 0.040, 0.200), "Dark", rot=(0, 0.60, 0))
    torus("mitre_ball_ring", (0, 0, 1.632), 0.040, 0.011, "Gold", seg=24, mseg=6)
    ellipsoid("mitre_ball", (0, 0, 1.682), (0.052, 0.052, 0.052), "Gold", seg=28, rings=14)


# =====================================================================
#  Ⅳ 城堡（主体 1.38，含旗 1.58）
# =====================================================================

def build_rook():
    base(tier=3)
    revolve("rook_body", [(0.205, 0.334), (0.214, 0.368), (0.200, 0.410), (0.186, 0.460), (0.176, 0.560),
                          (0.172, 0.700), (0.172, 0.800), (0.178, 0.860), (0.192, 0.900), (0.220, 0.925),
                          (0.234, 0.945), (0.238, 0.965), (0.232, 0.985), (0.224, 0.995)],
            "Ivory", seg=40, cap_top=True)
    torus("rook_ring_gold_lo", (0, 0, 0.500), 0.182, 0.014, "Gold", seg=40, mseg=8)
    torus("rook_band_color", (0, 0, 0.660), 0.176, 0.022, "Faction", seg=40, mseg=10)
    torus("rook_ring_gold_hi", (0, 0, 0.888), 0.196, 0.014, "Gold", seg=40, mseg=8)
    revolve("rook_hollow", [(0.196, 0.997), (0.190, 1.010)], "Dark", seg=32, cap_top=True)
    for k in range(6):
        a = TAU * k / 6 + math.radians(30)
        box("crenel_%d" % k, (0.186 * math.cos(a), 0.186 * math.sin(a), 1.058), (0.108, 0.085, 0.118),
            "Ivory", rot=(0, 0, a + math.pi / 2))
    for k, a in enumerate((math.radians(-90), math.radians(30), math.radians(150))):
        box("arrow_slit_%d" % k, (0.176 * math.cos(a), 0.176 * math.sin(a), 0.760), (0.034, 0.030, 0.180),
            "Dark", rot=(0, 0, a))
    tube("rook_pole", [(0, 0, 1.005), (0, 0, 1.300), (0, 0, 1.560)], [0.016, 0.013, 0.010], "Dark", seg=10,
         up=(0, -1, 0))
    ellipsoid("rook_finial", (0, 0, 1.575), (0.024, 0.024, 0.024), "Gold", seg=20, rings=10)
    flag("rook_flag", [(0.0, 1.550), (0.40, 1.455), (0.315, 1.405), (0.415, 1.350), (0.34, 1.335),
                       (0.28, 1.295), (0.0, 1.265)], "Faction")


# =====================================================================
#  Ⅴ 国王（主体 1.80，含旗 2.42）
# =====================================================================

def build_king():
    base(tier=4)
    revolve("king_body", [(0.200, 0.334), (0.184, 0.370), (0.150, 0.450), (0.120, 0.560), (0.106, 0.680),
                          (0.102, 0.780), (0.112, 0.860), (0.132, 0.920), (0.145, 0.955), (0.125, 0.990),
                          (0.106, 1.030), (0.102, 1.120), (0.108, 1.220), (0.124, 1.300), (0.140, 1.370),
                          (0.148, 1.410), (0.150, 1.440)],
            "Ivory", seg=40)
    torus("king_ring_gold_lo", (0, 0, 0.955), 0.148, 0.014, "Gold", seg=40, mseg=8)
    torus("king_band_color", (0, 0, 0.660), 0.106, 0.016, "Faction", seg=40, mseg=10)
    torus("king_ring_dark", (0, 0, 1.090), 0.104, 0.010, "IvoryD", seg=36, mseg=6)
    torus("king_ring_gold_hi", (0, 0, 1.300), 0.128, 0.013, "Gold", seg=40, mseg=8)
    # 金披肩领饰：8 片下垂金叶
    for k in range(8):
        a = TAU * k / 8 + 0.2
        ellipsoid("mantle_%d" % k, (0.166 * math.cos(a), 0.166 * math.sin(a), 1.392), (0.062, 0.034, 0.013),
                  "Gold", seg=16, rings=8, rot=(0, 0.38, a))
    # 金冠
    revolve("crown", [(0.146, 1.440), (0.185, 1.475), (0.245, 1.560), (0.238, 1.605)], "Gold", seg=40)
    revolve("crown_floor", [(0.200, 1.520), (0.190, 1.537)], "Gold", seg=40, cap_top=True)
    for k in range(6):
        a = TAU * k / 6 + 0.35
        bx, by = 0.207 * math.cos(a), 0.207 * math.sin(a)
        tx, ty = 0.214 * math.cos(a), 0.214 * math.sin(a)
        tube("crown_spike_%d" % k, [(bx, by, 1.545), ((bx + tx) / 2, (by + ty) / 2, 1.690), (tx, ty, 1.815)],
             [0.034, 0.023, 0.004], "Gold", seg=10, up=(0, 0, 1))
        ellipsoid("crown_pearl_%d" % k, (tx, ty, 1.830), (0.017, 0.017, 0.017), "Gold", seg=14, rings=7)
    ellipsoid("orb", (0, 0, 1.625), (0.062, 0.062, 0.062), "Gold", seg=28, rings=14)
    tube("king_pole", [(0, 0, 1.560), (0, 0, 2.000), (0, 0, 2.430)], [0.015, 0.013, 0.009], "Dark", seg=10,
         up=(0, -1, 0))
    ellipsoid("king_flag_finial", (0, 0, 2.443), (0.020, 0.020, 0.020), "Gold", seg=16, rings=8)
    flag("king_flag", [(0.0, 2.420), (0.52, 2.300), (0.41, 2.250), (0.57, 2.135), (0.36, 2.140),
                       (0.29, 2.100), (0.0, 2.075)], "Faction")


BUILDERS = [
    ("pawn", build_pawn),
    ("knight", build_knight),
    ("bishop", build_bishop),
    ("rook", build_rook),
    ("king", build_king),
]


def finalize(name):
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    for ob in list(OBJS):
        if ob.modifiers:
            ev = ob.evaluated_get(deps)
            newme = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=deps)
            old = ob.data
            ob.modifiers.clear()
            ob.data = newme
            if old.users == 0:
                bpy.data.meshes.remove(old)
    bpy.context.view_layer.update()
    for ob in bpy.context.selected_objects:
        ob.select_set(False)
    for ob in OBJS:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = OBJS[0]
    bpy.ops.object.join()
    ob = bpy.context.object
    ob.name = "Chess_" + name.capitalize()
    ob.data.name = ob.name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    me = ob.data
    try:
        me.set_sharp_from_angle(angle=math.radians(34.0))
    except Exception as e:
        print("[CHESS] sharp-from-angle unavailable:", e)
    tris = sum(len(p.vertices) - 2 for p in me.polygons)
    zs = [v.co.z for v in me.vertices]
    print("[CHESS] %s verts=%d tris=%d z=[%.3f,%.3f] mats=%d" % (
        name, len(me.vertices), tris, min(zs), max(zs), len(me.materials)))
    return ob, tris


def main():
    total = []
    for name, fn in BUILDERS:
        OBJS.clear()
        MAT_CACHE.clear()
        bpy.ops.wm.read_factory_settings(use_empty=True)
        fn()
        ob, tris = finalize(name)
        blend_path = os.path.join(HERE, "chess_%s.blend" % name)
        bpy.ops.wm.save_as_mainfile(filepath=blend_path)
        glb_path = os.path.join(OUT, name + ".glb")
        for o in bpy.context.selected_objects:
            o.select_set(False)
        ob.select_set(True)
        bpy.context.view_layer.objects.active = ob
        bpy.ops.export_scene.gltf(
            filepath=glb_path,
            export_format="GLB",
            use_selection=True,
            export_apply=True,
            export_yup=True,
            export_texcoords=False,
            export_normals=True,
            export_materials="EXPORT",
            export_animations=False,
            export_cameras=False,
            export_lights=False,
        )
        kb = os.path.getsize(glb_path) / 1024.0
        print("[CHESS] %s glb=%.1f KB" % (name, kb))
        total.append((name, tris, round(kb, 1)))
    print("[CHESS] SUMMARY", total, "total_tris=", sum(t[1] for t in total))


main()
