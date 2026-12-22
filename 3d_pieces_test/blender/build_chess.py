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

from mathutils import Vector, Euler, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, "models", "chess")
os.makedirs(OUT, exist_ok=True)

TAU = math.pi * 2.0
OBJS = []
MAT_CACHE = {}

MATS = {
    "Ivory":       ("#f1e8d2", 0.00, 0.30),
    "IvoryD":      ("#bfae90", 0.00, 0.50),
    "Gold":        ("#d6ad55", 0.90, 0.26),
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
    if name in ("Ivory", "IvoryD"):
        bsdf.inputs["Coat Weight"].default_value = 0.28
        bsdf.inputs["Coat Roughness"].default_value = 0.06
    elif name == "Gold":
        bsdf.inputs["Coat Weight"].default_value = 0.20
        bsdf.inputs["Coat Roughness"].default_value = 0.05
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
    # 正反两面都封上（旧版把两块面都放在正面，背面是敞开的 → 看起来不完整）
    n = len(pts)
    verts = [(x, -thick / 2, z) for (x, z) in pts] + [(x, thick / 2, z) for (x, z) in pts]
    faces = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, j, n + j, n + i))
    return make_obj(name, verts, faces, mat, smooth=False)


# 标准燕尾旗：上下两条斜边 + 尾部一个干净的 V 形缺口（去掉旧版尾巴下方那道多余折角）
ROOK_FLAG = [(0.0, 1.550), (0.415, 1.470), (0.300, 1.405), (0.415, 1.335), (0.0, 1.290)]


def add_flag(name, cx, cy, z_base, z_top, scale=1.0, pole_r=(0.013, 0.009)):
    """小旗：旗杆（暗木）+ 金顶球 + 燕尾旗（Faction），旗面在 XZ 平面、朝 +X 展开。"""
    tube(name + "_pole", [(cx, cy, z_base), (cx, cy, (z_base + z_top) / 2.0), (cx, cy, z_top)],
         [pole_r[0], (pole_r[0] + pole_r[1]) / 2.0, pole_r[1]], "Dark", seg=10, up=(0, -1, 0))
    ellipsoid(name + "_finial", (cx, cy, z_top + 0.014 * scale),
              (0.022 * scale, 0.022 * scale, 0.022 * scale), "Gold", seg=16, rings=8)
    pts = [(cx + x * scale, z_top - (1.550 - z) * scale) for (x, z) in ROOK_FLAG]
    fo = flag(name + "_flag", pts, "Faction")
    for v in fo.data.vertices:
        v.co.y += cy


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
    add_flag("pawn", 0.0, 0.0, 1.060, 1.400, 0.55, pole_r=(0.012, 0.008))


# =====================================================================
#  Ⅱ 骑士（1.44）：真实 Staunton 侧面轮廓 + 非对称截面放样（前薄后厚）
#    KNIGHT_PROFILE: (z, y_front, y_back)  —— 逐行取自参考照片
# =====================================================================

# v10：骑士改用 ABeautifulGame 的马头（Khronos glTF-Sample-Assets，CC-BY-4.0）
# 原模型：Moeen Sayed / Mujtaba Sayed（SideFX 教程），ASWF 公开，Ed Mackey 转 glTF。
# 处理：只保留白骑士，统一到总高 1.47，底座直径扩到 0.86，象牙/底脚国色/金环重着色。
KNIGHT_ASSET = os.path.join(os.path.dirname(HERE), "refs", "downloads", "ABeautifulGame.glb")


def _ring_radius(me, z, dz=0.02):
    r = 0.0
    for v in me.vertices:
        if abs(v.co.z - z) < dz:
            r = max(r, math.hypot(v.co.x, v.co.y))
    return r


KNIGHT_VARIANTS = {
    "A": dict(scale=0.92, kmul=1.21),   # 整体 0.92：高约 1.35、底座约 0.79
    "B": dict(scale=0.88, kmul=1.21),   # 整体 0.88：高约 1.29、底座约 0.76
    "C": dict(scale=1.00, kmul=1.08),   # 高 1.47、底座约 0.77（只收底座）
    "B2": dict(scale=0.88, kmul=1.10, neck=0.14),  # B + 颈段拉长 14%（高约 1.36）+ 底座系数降到 1.10（直径约 0.69）
}


def _ering(name, z, cyy, rx, ry, tr, seg=72):
    pts = []
    for j in range(seg + 1):
        a = TAU * j / seg
        pts.append((rx * math.cos(a), cyy + ry * math.sin(a), z))
    return tube(name, pts, tr, "Gold", seg=8, up=(0, 0, 1), caps=True)


def build_knight():
    variant = os.environ.get("CHESS_KNIGHT_VARIANT", "").strip().upper()
    cfg = KNIGHT_VARIANTS.get(variant, KNIGHT_VARIANTS["B2"])
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=KNIGHT_ASSET)
    new_objs = [o for o in bpy.data.objects if o not in before]
    ob = None
    for o in new_objs:
        if o.type == "MESH" and o.name.startswith("Knight_W1"):
            ob = o
            break
    for o in new_objs:
        if o is not ob:
            bpy.data.objects.remove(o, do_unlink=True)
    if ob is None:
        raise RuntimeError("Knight_W1 not found in asset")
    mw = ob.matrix_world.copy()
    ob.parent = None
    ob.matrix_world = Matrix.Identity(4)
    me = ob.data
    co = [mw @ v.co for v in me.vertices]
    zmin = min(p.z for p in co); zmax = max(p.z for p in co)
    bot = [p for p in co if p.z < zmin + 0.002]
    cx = (min(p.x for p in bot) + max(p.x for p in bot)) / 2
    cy = (min(p.y for p in bot) + max(p.y for p in bot)) / 2
    H = 1.47 * cfg["scale"]
    s = H / (zmax - zmin)
    k = cfg["kmul"]
    z_lo = (0.033 - zmin) * s
    z_hi = (0.051 - zmin) * s
    for v, w in zip(me.vertices, co):
        zz = w.z - zmin
        tt = min(1.0, max(0.0, (zz - z_lo) / (z_hi - z_lo)))
        tt = tt * tt * (3 - 2 * tt)
        f = k + (1.0 - k) * tt
        v.co = ((w.x - cx) * s * f, (w.y - cy) * s * f, zz * s)
    me.update()
    ivory = get_mat("Ivory"); fb = get_mat("FactionBase"); gold = get_mat("Gold")
    me.materials.clear()
    me.materials.append(ivory); me.materials.append(fb); me.materials.append(gold)
    foot_top = (0.0215 - zmin) * s
    for p in me.polygons:
        zc = sum(me.vertices[i].co.z for i in p.vertices) / len(p.vertices)
        p.material_index = 1 if zc < foot_top else 0
        p.use_smooth = True
    ob.select_set(False)
    sub = ob.modifiers.new("subsurf", "SUBSURF")
    sub.levels = 2
    sub.render_levels = 2
    sub.quality = 3

    q = H / 1.47

    def slice_r(z, dz=0.010):
        rs = [math.hypot(v.co.x, v.co.y) for v in me.vertices if abs(v.co.z - z) < dz]
        return max(rs) if rs else 0.0

    # ---- 底座：底脚金线 + 国色细环 + 领圈金环
    zf = 0.086 * q
    torus("knight_foot_goldline", (0, 0, zf), slice_r(zf, 0.014) + 0.003, 0.014 * q, "Gold", seg=64, mseg=8)
    zfr = 0.352 * q
    torus("knight_base_faction_ring", (0, 0, zfr), slice_r(zfr, 0.012) + 0.003, 0.011 * q, "Faction", seg=64, mseg=8)
    zcol = 0.440 * q
    torus("knight_collar_ring", (0, 0, zcol), slice_r(zcol, 0.010) + 0.001, 0.013 * q, "Gold", seg=64, mseg=8)

    # ---- 金笼头：鼻带 + 额带 + 双颊带
    _ering("knight_noseband", 1.030 * q, -0.420 * q, 0.086 * q, 0.106 * q, 0.011 * q)

    path_yz = [(-0.405, 1.050), (-0.330, 1.100), (-0.255, 1.160), (-0.185, 1.225), (-0.120, 1.285), (-0.062, 1.335)]

    def side_x(yq, zq):
        best = 0.0
        for v in me.vertices:
            if abs(v.co.y - yq) < 0.035 and abs(v.co.z - zq) < 0.030 and v.co.y < 0.05:
                if abs(v.co.x) > best:
                    best = abs(v.co.x)
        return best

    for sx in (-1, 1):
        pts = []
        for (yy, zz) in path_yz:
            xs = side_x(yy * q, zz * q)
            if xs < 0.02:
                xs = 0.11 * q
            pts.append((sx * (xs + 0.005 * q), yy * q, zz * q))
        tube("knight_cheekband_%d" % sx, pts, 0.0095 * q, "Gold", seg=10, up=(0, 0, 1), caps=True)
        ex, ey, ez = pts[-1]
        ellipsoid("knight_cheekstud_%d" % sx, (ex, ey, ez), (0.016 * q, 0.016 * q, 0.016 * q), "Gold", seg=16, rings=8)
    # ---- 背部中间插旗（杆从马背最高处后方立起）
    add_flag("knight", 0.0, 0.386, 0.720, 1.430, 0.78, pole_r=(0.015, 0.010))
    OBJS.append(ob)
    # ---- 颈段纵向拉长（只动底座以上、头以下的脖子；头型不变）
    nt = cfg.get("neck", 0.0)
    if nt:
        z0 = 0.46 * q
        z1 = 1.00 * q
        for o in OBJS:
            if o.type != "MESH":
                continue
            for v in o.data.vertices:
                z = v.co.z
                if z > z0:
                    if z < z1:
                        v.co.z = z0 + (z - z0) * (1.0 + nt)
                    else:
                        v.co.z = z0 + (z1 - z0) * (1.0 + nt) + (z - z1)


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
    add_flag("bishop", 0.0, 0.0, 1.690, 1.970, 0.72, pole_r=(0.014, 0.009))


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
    only = os.environ.get("CHESS_ONLY", "").strip()
    variant = os.environ.get("CHESS_KNIGHT_VARIANT", "").strip().upper()
    for name, fn in BUILDERS:
        if only and name != only:
            continue
        out_name = name + ("_" + variant if (name == "knight" and variant) else "")
        OBJS.clear()
        MAT_CACHE.clear()
        bpy.ops.wm.read_factory_settings(use_empty=True)
        fn()
        ob, tris = finalize(out_name)
        blend_path = os.path.join(HERE, "chess_%s.blend" % out_name)
        bpy.ops.wm.save_as_mainfile(filepath=blend_path)
        if name == "knight" and variant:
            vdir = os.path.join(OUT, "variants")
            os.makedirs(vdir, exist_ok=True)
            glb_path = os.path.join(vdir, "knight_%s.glb" % variant)
        else:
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
        print("[CHESS] %s glb=%.1f KB" % (out_name, kb))
        total.append((out_name, tris, round(kb, 1)))
    print("[CHESS] SUMMARY", total, "total_tris=", sum(t[1] for t in total))


if __name__ == "__main__":
    main()
