# -*- coding: utf-8 -*-
"""
《王冠与山河》国际象棋版兵棋 —— 五级低精度精模（Blender 4.5 LTS）

用法（后台无头）:
  blender --background --factory-startup --python build_chess.py

输出:
  models/chess/{pawn,knight,bishop,rook,king}.glb   每枚 1.5k~4k 三角面
  blender/chess_{pawn,knight,bishop,rook,king}.blend

五级（每 3 队升一级）:
  Ⅰ 兵卒 1–3 队 / Ⅱ 骑士 4–6 队 / Ⅲ 主教 7–9 队 / Ⅳ 城堡 10–12 队 / Ⅴ 国王 13+ 队
材质沿用旧兵棋约定: Faction（旗帜）与 FactionBase（底座，会被查看器压暗染国色），
另加 Ivory / IvoryD / Gold / Dark。仅用纯色 PBR，不加贴图。
"""
import bpy
import math
import os
import sys

from mathutils import Vector, Euler

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, "models", "chess")
os.makedirs(OUT, exist_ok=True)

TAU = math.pi * 2.0
OBJS = []
MAT_CACHE = {}

MATS = {
    "Ivory":       ("#efe6cf", 0.00, 0.46),
    "IvoryD":      ("#c7b89d", 0.00, 0.55),
    "Gold":        ("#d8b35f", 0.85, 0.34),
    "Dark":        ("#292621", 0.00, 0.62),
    "Faction":     ("#9e2b25", 0.00, 0.80),
    "FactionBase": ("#5c1814", 0.00, 0.86),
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


def revolve(name, profile, mat, seg=24, cap_bottom=False, cap_top=False, smooth=True, center=(0.0, 0.0)):
    """绕 Z 轴的旋转体，profile: [(r, z), ...] 自下而上。"""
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
    cx, cy, cz = center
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


def torus(name, center, R, r, mat, seg=32, mseg=8):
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


def cr_path(ctrl, per=5):
    P = [Vector(p) for p in ctrl]
    P = [P[0]] + P + [P[-1]]
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for s in range(per):
            t = s / per
            t2 = t * t
            t3 = t2 * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2
                              + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    out.append(P[-2])
    return out


# =====================================================================
#  共用底座（国色底盘 + 象牙领圈 + 金属装饰环）
# =====================================================================

def base(gold_ring=False, tier=0):
    # 国色底盘（FactionBase 会被查看器压暗染色）
    revolve("base_plate", [(0.405, 0.0), (0.43, 0.03), (0.43, 0.075), (0.395, 0.105), (0.36, 0.115)],
            "FactionBase", seg=28, cap_bottom=True, cap_top=False)
    # 底圈：高级单位用金环，低级用象牙暗色环
    torus("base_ring", (0, 0, 0.118), 0.385, 0.021, "Gold" if gold_ring else "IvoryD", seg=36, mseg=8)
    # 象牙领圈
    revolve("collar", [(0.355, 0.10), (0.36, 0.145), (0.315, 0.19), (0.24, 0.225), (0.20, 0.24)],
            "Ivory", seg=28, cap_top=True)
    torus("collar_ring", (0, 0, 0.242), 0.20, 0.013, "Gold" if tier >= 2 else "IvoryD", seg=28, mseg=6)


# =====================================================================
#  Ⅰ 兵卒：细腰纺锤 + 圆头 + 颈环
# =====================================================================

def build_pawn():
    base(gold_ring=False, tier=0)
    revolve("pawn_body", [(0.195, 0.24), (0.185, 0.27), (0.15, 0.33), (0.112, 0.40), (0.095, 0.47),
                          (0.11, 0.53), (0.155, 0.575), (0.165, 0.60), (0.135, 0.635), (0.085, 0.66)],
            "Ivory", seg=24)
    torus("pawn_neck", (0, 0, 0.688), 0.082, 0.024, "IvoryD", seg=24, mseg=8)
    ellipsoid("pawn_head", (0, 0, 0.825), (0.135, 0.135, 0.14), "Ivory", seg=24, rings=12)


# =====================================================================
#  Ⅱ 骑士：马头（横向截面放样）+ 鬃毛 + 耳 + 眼 + 鼻
# =====================================================================

# 从颈根到鼻端的中心线 + 截面半厚（前→后）；前= -Y，上= +Z
KNIGHT_SPINE = [
    ((0, 0.055, 0.235), 0.195),
    ((0, 0.035, 0.310), 0.180),
    ((0, 0.005, 0.390), 0.160),
    ((0, -0.030, 0.470), 0.142),
    ((0, -0.070, 0.545), 0.128),
    ((0, -0.115, 0.605), 0.118),   # 耳根 / 头顶
    ((0, -0.190, 0.628), 0.120),   # 脸
    ((0, -0.275, 0.600), 0.108),   # 鼻梁
    ((0, -0.355, 0.545), 0.088),   # 吻部
    ((0, -0.425, 0.490), 0.070),
    ((0, -0.465, 0.450), 0.052),   # 鼻端
]


def _resample(vals, n):
    m = len(vals)
    out = []
    for i in range(n):
        t = i / max(n - 1, 1) * (m - 1)
        k = min(int(math.floor(t)), m - 2) if m > 1 else 0
        f = t - k
        out.append(vals[k] * (1 - f) + vals[k + 1] * f if m > 1 else vals[0])
    return out


def build_knight():
    base(gold_ring=True, tier=1)
    # 颈 + 马头：一条从底座弯向前下方的粗管，截面“前厚后窄”
    ctrl = [p for p, r in KNIGHT_SPINE]
    rad = [r for p, r in KNIGHT_SPINE]
    pts = cr_path(ctrl, per=3)
    radii = _resample(rad, len(pts))
    tube("knight_neck_head", pts, radii, "Ivory", seg=20, up=(0, -1, 0), caps=True)
    # 注：tube 的 flat 参数在 chess 脚本里固定为圆截面，这里用轻微压扁的第二个 tube 覆盖不了，
    # 直接给圆截面（宽度≈厚度），马头轮廓靠中心线弯曲来表现。

    # 耳朵（两根锥形管，立在头顶两侧）
    for sx in (-1, 1):
        tube(f"ear_{sx}", cr_path([(sx * 0.056, -0.108, 0.655), (sx * 0.064, -0.092, 0.73),
                                   (sx * 0.068, -0.080, 0.800)], per=2),
             [0.040, 0.032, 0.030, 0.022, 0.005], "Ivory", seg=10, up=(0, -1, 0))
    # 额前鬃毛一小撮
    tube("forelock", cr_path([(0, -0.095, 0.668), (0, -0.070, 0.735), (0, -0.050, 0.775)], per=2),
         [0.036, 0.032, 0.026, 0.018, 0.004], "IvoryD", seg=8, up=(0, -1, 0))

    # 鬃毛：从颈后一路排到头顶的锯齿薄片
    stations = [(0.215, 0.320, 0.075), (0.185, 0.400, 0.095), (0.135, 0.480, 0.075),
                (0.080, 0.560, 0.100), (0.015, 0.635, 0.085), (-0.060, 0.700, 0.070),
                (-0.140, 0.685, 0.055), (-0.220, 0.640, 0.035)]
    bverts = []
    for (y, z, w) in stations:
        inner = Vector((0, y - 0.015, z))
        outer = inner + Vector((0, 0.42, 0.90)).normalized() * w
        bverts += [inner, outer]
    bfaces = []
    for k in range(len(stations) - 1):
        a = k * 2
        bfaces.append((a, a + 1, a + 3, a + 2))
    mane = make_obj("mane", bverts, bfaces, "IvoryD")
    m = mane.modifiers.new("sol", "SOLIDIFY")
    m.thickness = 0.040
    m.offset = 0.0

    # 眼睛（贴在头部两侧）
    for sx in (-1, 1):
        ellipsoid(f"eye_{sx}", (sx * 0.092, -0.200, 0.628), (0.018, 0.028, 0.024), "Dark", seg=12, rings=6)
    # 鼻孔（鼻端前上侧）
    for sx in (-1, 1):
        ellipsoid(f"nostril_{sx}", (sx * 0.028, -0.500, 0.475), (0.013, 0.018, 0.012), "Dark", seg=10, rings=5)
    # 嘴缝
    tube("mouth", cr_path([(0.040, -0.466, 0.443), (0.0, -0.492, 0.437), (-0.040, -0.466, 0.443)], per=3),
         0.006, "Dark", seg=6, up=(0, 0, 1))


# =====================================================================
#  Ⅲ 主教：修长棋身 + 分瓣法冠 + 斜切口 + 金球
# =====================================================================

def build_bishop():
    base(gold_ring=True, tier=2)
    revolve("bishop_body", [(0.19, 0.24), (0.18, 0.27), (0.135, 0.34), (0.10, 0.44), (0.085, 0.54),
                            (0.10, 0.59), (0.135, 0.63), (0.15, 0.66), (0.12, 0.69), (0.09, 0.71)],
            "Ivory", seg=24)
    torus("bishop_ring", (0, 0, 0.645), 0.135, 0.021, "Gold", seg=28, mseg=8)
    # 法冠
    revolve("mitre", [(0.088, 0.72), (0.115, 0.77), (0.155, 0.83), (0.185, 0.90), (0.185, 0.955),
                      (0.16, 1.01), (0.115, 1.065), (0.06, 1.11), (0.0, 1.135)], "Ivory", seg=24)
    # 斜切口（经典主教棋的开口）
    box("mitre_slit", (0.0, -0.172, 0.935), (0.022, 0.036, 0.135), "Dark", rot=(0, 0.60, 0))
    # 冠顶金球
    torus("mitre_ball_ring", (0, 0, 1.14), 0.05, 0.014, "Gold", seg=20, mseg=6)
    ellipsoid("mitre_ball", (0, 0, 1.185), (0.058, 0.058, 0.058), "Gold", seg=20, rings=10)


# =====================================================================
#  Ⅳ 城堡：塔身 + 垛口 + 国色三角旗
# =====================================================================

def build_rook():
    base(gold_ring=True, tier=3)
    revolve("rook_body", [(0.195, 0.24), (0.205, 0.28), (0.185, 0.32), (0.165, 0.37), (0.165, 0.50),
                          (0.18, 0.565), (0.20, 0.62), (0.205, 0.675), (0.21, 0.70)],
            "Ivory", seg=28, cap_top=True)
    torus("rook_ring", (0, 0, 0.625), 0.20, 0.021, "Gold", seg=28, mseg=8)
    # 塔顶内凹（暗色圆盘）
    revolve("rook_hollow", [(0.16, 0.702), (0.155, 0.712)], "Dark", seg=24, cap_top=True)
    # 4 个垛口
    for k in range(4):
        a = math.radians(45 + 90 * k)
        box(f"crenel_{k}", (0.165 * math.cos(a), 0.165 * math.sin(a), 0.755), (0.105, 0.08, 0.10),
            "Ivory", rot=(0, 0, a))
    # 旗杆 + 国色三角旗
    tube("rook_pole", [(0, 0, 0.71), (0, 0, 0.90), (0, 0, 1.09)], [0.017, 0.015, 0.012], "Dark", seg=8,
         up=(0, -1, 0))
    flag = make_obj("rook_flag", [(0, -0.004, 1.085), (0.31, -0.004, 1.00), (0.27, -0.004, 0.965),
                                  (0, -0.004, 0.93)],
                    [(0, 1, 2, 3)], "Faction", smooth=False)
    m = flag.modifiers.new("sol", "SOLIDIFY")
    m.thickness = 0.010
    m.offset = 0.0


# =====================================================================
#  Ⅴ 国王：高身 + 六尖金冠 + 宝珠 + 长双尾旗
# =====================================================================

def build_king():
    base(gold_ring=True, tier=4)
    revolve("king_body", [(0.21, 0.24), (0.19, 0.28), (0.15, 0.35), (0.125, 0.45), (0.115, 0.56),
                          (0.13, 0.62), (0.16, 0.66), (0.17, 0.69), (0.14, 0.72), (0.125, 0.76),
                          (0.13, 0.86), (0.15, 0.91), (0.175, 0.95), (0.175, 0.985)],
            "Ivory", seg=28)
    torus("king_ring", (0, 0, 0.665), 0.165, 0.023, "Gold", seg=30, mseg=8)
    torus("king_ring2", (0, 0, 0.945), 0.178, 0.018, "Gold", seg=30, mseg=8)
    # 金冠（外翻冠口）
    revolve("crown", [(0.155, 0.985), (0.19, 1.015), (0.235, 1.07), (0.225, 1.10)], "Gold", seg=24,
            cap_top=False)
    # 冠顶板（稍低，让尖齿与宝珠露出）
    revolve("crown_floor", [(0.20, 1.045), (0.19, 1.055)], "Gold", seg=24, cap_top=True)
    # 六尖齿
    for k in range(6):
        a = TAU * k / 6 + 0.35
        bx, by = 0.205 * math.cos(a), 0.205 * math.sin(a)
        tx, ty = 0.215 * math.cos(a), 0.215 * math.sin(a)
        tube(f"crown_spike_{k}", [(bx, by, 1.065), ((bx + tx) / 2, (by + ty) / 2, 1.16), (tx, ty, 1.255)],
             [0.036, 0.026, 0.004], "Gold", seg=8, up=(0, 0, 1))
    # 宝珠
    ellipsoid("orb", (0, 0, 1.16), (0.062, 0.062, 0.062), "Gold", seg=20, rings=10)
    # 旗杆 + 长双尾旗
    tube("king_pole", [(0, 0, 1.08), (0, 0, 1.32), (0, 0, 1.58)], [0.016, 0.014, 0.012], "Dark", seg=8,
         up=(0, -1, 0))
    flag = make_obj("king_flag", [(0, -0.004, 1.575), (0.40, -0.004, 1.49), (0.33, -0.004, 1.45),
                                  (0.46, -0.004, 1.375), (0, -0.004, 1.35)],
                    [(0, 1, 2, 3, 4)], "Faction", smooth=False)
    m = flag.modifiers.new("sol", "SOLIDIFY")
    m.thickness = 0.010
    m.offset = 0.0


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
    active = OBJS[0]
    bpy.context.view_layer.objects.active = active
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
    tris = sum(len(p.vertices) - 2 for p in me.polygons)
    zs = [v.co.z for v in me.vertices]
    print("[CHESS] %s verts=%d tris=%d z=[%.3f,%.3f] mats=%d" % (name, len(me.vertices), tris, min(zs), max(zs), len(me.materials)))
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
        total.append((name, tris, kb))
    print("[CHESS] SUMMARY", total, "total_tris=", sum(t[1] for t in total))


main()
