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

# v9\uff1a\u4e09\u89c6\u56fe\u91cd\u505a\u9a91\u58eb\u2014\u2014\u4f53\u5757\u653e\u6837\uff08\u4fa7\u9762\u8f6e\u5ed3 + \u6b63\u89c6\u5bbd\u5ea6\uff09+ \u53f6\u5f62\u8033 + \u523b\u90a3\u773c/\u9f3b/\u5634
KNIGHT_PROFILE = [
    (0.240, -0.252, 0.247), (0.270, -0.253, 0.249), (0.300, -0.249, 0.250),
    (0.330, -0.243, 0.247), (0.360, -0.243, 0.249), (0.390, -0.249, 0.251),
    (0.420, -0.259, 0.249), (0.450, -0.265, 0.241), (0.480, -0.266, 0.225),
    (0.510, -0.266, 0.214), (0.540, -0.266, 0.209), (0.570, -0.264, 0.205),
    (0.600, -0.255, 0.203), (0.630, -0.239, 0.204), (0.660, -0.220, 0.207),
    (0.690, -0.200, 0.210), (0.720, -0.181, 0.215), (0.750, -0.163, 0.221),
    (0.780, -0.146, 0.226), (0.810, -0.131, 0.232), (0.840, -0.116, 0.237),
    (0.870, -0.116, 0.243), (0.900, -0.190, 0.247), (0.930, -0.235, 0.252),
    (0.960, -0.242, 0.257), (0.990, -0.250, 0.260), (1.020, -0.252, 0.260),
    (1.050, -0.252, 0.258), (1.080, -0.248, 0.252), (1.110, -0.239, 0.247),
    (1.140, -0.224, 0.240), (1.170, -0.201, 0.231), (1.200, -0.177, 0.218),
    (1.230, -0.154, 0.205), (1.260, -0.135, 0.189), (1.290, -0.106, 0.168),
    (1.320, -0.083, 0.145), (1.348, -0.055, 0.105),
]
K_WIDTHS = [
    (0.240, 0.185, 0.185), (0.450, 0.172, 0.172), (0.600, 0.145, 0.148),
    (0.750, 0.122, 0.134), (0.900, 0.102, 0.128), (1.020, 0.100, 0.126),
    (1.150, 0.112, 0.122), (1.250, 0.100, 0.106), (1.300, 0.082, 0.090),
    (1.348, 0.040, 0.055),
]
K_ET, K_EX = 0.88, 0.88


def _sp(v, e):
    return (1.0 if v >= 0 else -1.0) * (abs(v) ** e)


def _interp3(tab, z):
    if z <= tab[0][0]:
        return tab[0][1], tab[0][2]
    for i in range(len(tab) - 1):
        z0, a0, b0 = tab[i]
        z1, a1, b1 = tab[i + 1]
        if z <= z1:
            t = (z - z0) / (z1 - z0)
            return a0 + (a1 - a0) * t, b0 + (b1 - b0) * t
    return tab[-1][1], tab[-1][2]


def _k_surface(z, t, side=1):
    yf, yb = _interp3([(p[0], p[1], p[2]) for p in KNIGHT_PROFILE], z)
    wf, wb = _interp3(K_WIDTHS, z)
    y = yf + (yb - yf) * t
    s = max(-0.999, min(0.999, _sp(2.0 * t - 1.0, 1.0 / K_ET)))
    c = (1.0 - s * s) ** 0.5
    w = wf + (wb - wf) * (t * t * (3 - 2 * t))
    return Vector((side * w * _sp(c, K_EX), y, z))


def _k_ear(sx):
    # \u53f6\u5f62\u8033\uff1a\u6cbf\u9ad8\u5ea6\u4e00\u7cfb\u5217\u692d\u5706\uff0c\u5411\u4e0a\u6536\u5c16\u3001\u7565\u5411\u524d\u503e
    secs = [
        (1.285, 0.050, 0.066, 0.052, 0.036),
        (1.330, 0.047, 0.060, 0.056, 0.034),
        (1.380, 0.038, 0.048, 0.060, 0.024),
        (1.430, 0.026, 0.032, 0.062, 0.010),
        (1.470, 0.010, 0.014, 0.064, -0.002),
        (1.488, 0.003, 0.004, 0.0645, -0.008),
    ]
    seg = 24
    verts = []
    for (z, rx, ry, cx, cy) in secs:
        for j in range(seg):
            a = TAU * j / seg
            verts.append((sx * (cx + rx * math.cos(a)), cy + ry * math.sin(a), z))
    faces = []
    for i in range(len(secs) - 1):
        for j in range(seg):
            j2 = (j + 1) % seg
            faces.append((i * seg + j, i * seg + j2, (i + 1) * seg + j2, (i + 1) * seg + j))
    # caps
    c0 = len(verts); verts.append((sx * secs[0][3], secs[0][4], secs[0][0]))
    for j in range(seg):
        faces.append((c0, (j + 1) % seg, j))
    off = (len(secs) - 1) * seg
    c1 = len(verts); verts.append((sx * secs[-1][3], secs[-1][4], secs[-1][0]))
    for j in range(seg):
        faces.append((c1, off + j, off + (j + 1) % seg))
    return make_obj("knight_ear_%d" % sx, verts, faces, "Ivory")


def build_knight():
    base(tier=1)
    seg = 56
    verts = []
    for (z, yf, yb) in KNIGHT_PROFILE:
        wf, wb = _interp3(K_WIDTHS, z)
        for j in range(seg):
            ph = TAU * j / seg
            t = 0.5 + 0.5 * _sp(math.sin(ph), K_ET)
            w = wf + (wb - wf) * (t * t * (3 - 2 * t))
            verts.append((w * _sp(math.cos(ph), K_EX), yf + (yb - yf) * t, z))
    faces = []
    ns = len(KNIGHT_PROFILE)
    for i in range(ns - 1):
        for j in range(seg):
            j2 = (j + 1) % seg
            faces.append((i * seg + j, i * seg + j2, (i + 1) * seg + j2, (i + 1) * seg + j))
    c0 = len(verts); verts.append((0, (KNIGHT_PROFILE[0][1] + KNIGHT_PROFILE[0][2]) / 2.0, KNIGHT_PROFILE[0][0]))
    for j in range(seg):
        faces.append((c0, (j + 1) % seg, j))
    c1 = len(verts); verts.append((0, (KNIGHT_PROFILE[-1][1] + KNIGHT_PROFILE[-1][2]) / 2.0, KNIGHT_PROFILE[-1][0]))
    off = (ns - 1) * seg
    for j in range(seg):
        faces.append((c1, off + j, off + (j + 1) % seg))
    parts = [make_obj("knight_body", verts, faces, "Ivory")]
    parts.append(_k_ear(1))
    parts.append(_k_ear(-1))
    # 颊/下颌体块（避免“管子头”）、眉骨（只做体量，不加刻线）
    for sx in (-1, 1):
        parts.append(ellipsoid("cheek_%d" % sx, (sx * 0.075, -0.045, 1.045), (0.040, 0.095, 0.080), "Ivory", seg=24, rings=14))
        parts.append(ellipsoid("brow_%d" % sx, (sx * 0.084, -0.105, 1.195), (0.022, 0.055, 0.028), "Ivory", seg=20, rings=12))
    parts.append(ellipsoid("chin", (0.0, -0.225, 0.955), (0.052, 0.045, 0.030), "Ivory", seg=24, rings=12))

    # \u5408\u5e76 -> \u4f53\u7d20\u91cd\u6784\uff08\u4e00\u4f53\u6210\u5f62\uff09
    bpy.context.view_layer.update()
    for o in bpy.context.selected_objects:
        o.select_set(False)
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    body = bpy.context.object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    rm = body.modifiers.new("remesh", "REMESH")
    rm.mode = "VOXEL"
    rm.voxel_size = 0.0055
    rm.use_smooth_shade = True
    sm = body.modifiers.new("smooth", "SMOOTH")
    sm.factor = 0.5
    sm.iterations = 1
    for o in parts:
        if o in OBJS:
            OBJS.remove(o)
    if body not in OBJS:
        OBJS.append(body)

    # ---------- \u773c\uff1a\u94ed\u9274\u5f62\u7684\u6d45\u77b3\u5b54\uff08IvoryD\uff09+ \u77b3\u4ec1\u5c0f\u9ed1\u70b9 + \u4e0a\u773c\u7751\u6893
    for sx in (-1, 1):
        ep = _k_surface(1.172, 0.33, sx)
        cx, cy, cz = ep.x, ep.y, ep.z
        ellipsoid("eye_socket_%d" % sx, (cx * 0.995, cy, cz), (0.007, 0.034, 0.023), "IvoryD", seg=16, rings=8)
        ellipsoid("eye_pupil_%d" % sx, (cx * 1.003, cy - 0.004, cz - 0.001), (0.005, 0.011, 0.013), "Dark", seg=12, rings=8)
        lid = [Vector((cx - 0.004, cy - 0.036, cz + 0.014)), Vector((cx + sx * 0.006, cy - 0.004, cz + 0.028)),
               Vector((cx - 0.004, cy + 0.030, cz + 0.020))]
        tube("eye_lid_%d" % sx, lid, [0.005, 0.010, 0.008, 0.004], "Ivory", seg=8, up=(0, 0, 1))

    # ---------- \u9f3b\u5b54
    for sx in (-1, 1):
        np_ = _k_surface(1.026, 0.055, sx)
        ellipsoid("nostril_rim_%d" % sx, (np_.x * 0.92, np_.y - 0.002, np_.z), (0.010, 0.026, 0.018), "Ivory", seg=16, rings=8)
        ellipsoid("nostril_%d" % sx, (np_.x * 1.0, np_.y - 0.004, np_.z), (0.008, 0.022, 0.014), "Dark", seg=14, rings=8)

    # ---------- \u5634\u7f1d
    for sx in (-1, 1):
        mp = [_k_surface(0.960, 0.012, sx), _k_surface(0.952, 0.048, sx), _k_surface(0.944, 0.085, sx)]
        tube("mouth_%d" % sx, mp, [0.004, 0.005, 0.003], "Dark", seg=8, up=(0, 0, 1))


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
