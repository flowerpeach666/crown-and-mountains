# -*- coding: utf-8 -*-
"""世界奇观（6 座）Blender 4.5 LTS 程序化建模 + Workbench 预览。
用法：
  & "C:\\Program Files\\Blender Foundation\\Blender 4.5\\blender.exe" --background --factory-startup --python build_wonders.py
预览输出 ../shots/wonders_<key>.png
坐标系：x 右、y 前（-y 朝镜头）、z 上；地面 z=0；模型脚踩 z=0。
风格与 build_props.py 一致：低面数 + 倒角 + 平涂材质（ivory / stone / roofT / gold ...）。
"""
import bpy, math, os
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), "shots")
TAU = math.pi * 2

PAL = {
    "ivory":   ("#e6d8bd", 0.75, 0.0),
    "ivoryD":  ("#cfc0a0", 0.82, 0.0),
    "wood":    ("#7a5c38", 0.80, 0.0),
    "woodD":   ("#5c4328", 0.85, 0.0),
    "stone":   ("#b7ad98", 0.85, 0.0),
    "stoneD":  ("#8d8472", 0.90, 0.0),
    "stoneL":  ("#d2cab7", 0.85, 0.0),
    "dark":    ("#3b352c", 0.90, 0.0),
    "tile":    ("#49697b", 0.65, 0.0),
    "tile2":   ("#587b8c", 0.60, 0.0),
    "gold":    ("#c9a25a", 0.35, 0.80),
    "rust":    ("#9b5b42", 0.80, 0.25),
    "grey":    ("#665e53", 0.90, 0.0),
    "grey2":   ("#796f61", 0.90, 0.0),
    "faction": ("#a8322a", 0.60, 0.0),
    "lantern": ("#ffb347", 0.50, 0.0),
    "ground":  ("#1c2226", 0.95, 0.0),
    "roofT":   ("#c2573a", 0.72, 0.0),
    "roofD":   ("#b34a30", 0.74, 0.0),
    "roofB":   ("#9a5a3a", 0.76, 0.0),
    "sand":    ("#e2cf9f", 0.85, 0.0),
    "sandD":   ("#ccb586", 0.86, 0.0),
    "sandL":   ("#efe0b8", 0.85, 0.0),
    "brick":   ("#c58a68", 0.85, 0.0),
    "brickD":  ("#a06749", 0.86, 0.0),
    "holy":    ("#4a83b4", 0.55, 0.0),
    "holyD":   ("#35658c", 0.55, 0.0),
    "glass":   ("#a9d6e8", 0.20, 0.0),
    "leaf":    ("#5f8f4e", 0.85, 0.0),
    "leafD":   ("#44703a", 0.85, 0.0),
    "leafL":   ("#86b064", 0.85, 0.0),
    "rope":    ("#b58a4a", 0.85, 0.0),
    "bronze":  ("#8f7a4a", 0.45, 0.65),
    "straw":   ("#cfb266", 0.80, 0.0),
    "water":   ("#6fa3bf", 0.25, 0.0),
    "waterL":  ("#9cc6d8", 0.30, 0.0),
    "steel":   ("#a3acb2", 0.35, 0.70),
    "path":    ("#b39566", 0.92, 0.0),
}
_MATS = {}


def hex_lin(hx):
    hx = hx.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(hx[i:i + 2], 16) / 255.0
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return out


def mat(name):
    if name in _MATS:
        return _MATS[name]
    hx, rough, metal = PAL[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bs = m.node_tree.nodes.get("Principled BSDF")
    lin = hex_lin(hx)
    bs.inputs["Base Color"].default_value = (lin[0], lin[1], lin[2], 1.0)
    bs.inputs["Roughness"].default_value = rough
    bs.inputs["Metallic"].default_value = metal
    c = int(hx.lstrip("#"), 16)
    m.diffuse_color = (((c >> 16) & 255) / 255.0, ((c >> 8) & 255) / 255.0, (c & 255) / 255.0, 1.0)
    _MATS[name] = m
    return m


def setmat(ob, name):
    ob.data.materials.clear()
    ob.data.materials.append(mat(name))


def bevel(ob, width, seg=2):
    if width > 0:
        b = ob.modifiers.new("bev", "BEVEL")
        b.width = width
        b.segments = seg
        b.limit_method = "ANGLE"
        b.angle_limit = math.radians(40)


def add_box(name, size, loc, rot=(0, 0, 0), m="wood", bevel_w=0.012, seg=2):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    ob = bpy.context.object
    ob.name = name
    ob.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    setmat(ob, m)
    bevel(ob, bevel_w, seg)
    return ob


def add_cyl(name, r, h, loc, m, seg=20, rot=(0, 0, 0), smooth=True, bevel_w=0.0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=seg, radius=r, depth=h, location=loc, rotation=rot)
    ob = bpy.context.object
    ob.name = name
    setmat(ob, m)
    if smooth:
        for p in ob.data.polygons:
            p.use_smooth = True
        try:
            ob.data.set_sharp_from_angle(angle=math.radians(40))
        except Exception:
            pass
    if bevel_w > 0:
        bevel(ob, bevel_w, 2)
    return ob


def add_sphere(name, r, loc, m, scale=(1, 1, 1), seg=20, rings=12, smooth=True, ico=None, rot=(0, 0, 0)):
    if ico:
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=ico, radius=r, location=loc, rotation=rot)
    else:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=r, location=loc, rotation=rot)
    ob = bpy.context.object
    ob.name = name
    ob.scale = scale
    setmat(ob, m)
    for p in ob.data.polygons:
        p.use_smooth = smooth
    return ob


def add_cone(name, r1, r2, h, loc, m, seg=14, rot=(0, 0, 0), smooth=True):
    bpy.ops.mesh.primitive_cone_add(vertices=seg, radius1=r1, radius2=r2, depth=h, location=loc, rotation=rot)
    ob = bpy.context.object
    ob.name = name
    setmat(ob, m)
    if smooth:
        for p in ob.data.polygons:
            p.use_smooth = True
        try:
            ob.data.set_sharp_from_angle(angle=math.radians(40))
        except Exception:
            pass
    return ob


def add_torus(name, R, r, loc, rot=(0, 0, 0), m="gold", maj=18, minr=8):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=maj, minor_segments=minr, location=loc, rotation=rot)
    ob = bpy.context.object
    ob.name = name
    setmat(ob, m)
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob


def add_mesh(name, verts, faces, m, smooth=False, bevel_w=0.0):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    for p in me.polygons:
        p.use_smooth = smooth
    setmat(ob, m)
    if bevel_w > 0:
        bevel(ob, bevel_w, 2)
    return ob


def roof_hip(name, cx, cy, z0, w, d, h, m, ridge_half, up=0.06, bevel_w=0.006):
    ex, ey = w / 2.0, d / 2.0
    zt = z0 + h
    A = (ex + cx, ey + cy, z0 + up)
    B = (-ex + cx, ey + cy, z0 + up)
    C = (-ex + cx, -ey + cy, z0 + up)
    D = (ex + cx, -ey + cy, z0 + up)
    L = (cx - ridge_half, cy, zt)
    R = (cx + ridge_half, cy, zt)
    verts = [A, B, C, D, L, R]
    faces = [(0, 1, 4, 5), (2, 3, 5, 4), (0, 3, 5), (1, 2, 4)]
    return add_mesh(name, verts, faces, m, smooth=False, bevel_w=bevel_w)


def lathe(name, profile, m, center, seg=24, smooth=True):
    verts = []
    faces = []
    n = len(profile)
    for (r, z) in profile:
        for k in range(seg):
            th = TAU * k / seg
            verts.append((center[0] + r * math.cos(th), center[1] + r * math.sin(th), center[2] + z))
    for i in range(n - 1):
        for k in range(seg):
            a_ = i * seg + k
            b_ = i * seg + (k + 1) % seg
            faces.append((a_, b_, b_ + seg, a_ + seg))
    faces.append(tuple(range(seg - 1, -1, -1)))
    faces.append(tuple((n - 1) * seg + k for k in range(seg)))
    return add_mesh(name, verts, faces, m, smooth=smooth, bevel_w=0.0)


def fix_normals_all():
    for ob in list(bpy.data.objects):
        if ob.type != "MESH":
            continue
        bpy.context.view_layer.objects.active = ob
        ob.select_set(True)
        try:
            bpy.ops.object.mode_set(mode="EDIT")
            bpy.ops.mesh.select_all(action="SELECT")
            bpy.ops.mesh.normals_make_consistent(inside=False)
            bpy.ops.object.mode_set(mode="OBJECT")
        except Exception:
            pass
        ob.select_set(False)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _MATS.clear()


# ===================== 通用小件 =====================
def column(name, x, y, z, h, r=0.030, m="ivory"):
    add_box(name + "_plinth", (r * 2.6, r * 2.6, h * 0.055), (x, y, z + h * 0.0275), m="stoneD", bevel_w=0.005)
    add_cyl(name + "_shaft", r, h * 0.80, (x, y, z + h * 0.055 + h * 0.40), m, seg=16, smooth=True)
    add_cyl(name + "_echinus", r * 1.30, h * 0.04, (x, y, z + h * 0.875), m, seg=16, smooth=True)
    add_box(name + "_abacus", (r * 3.0, r * 3.0, h * 0.05), (x, y, z + h * 0.945), m=m, bevel_w=0.004)


def crenels_x(name, x0, x1, y, z, depth=0.035, w=0.050, h=0.045, gap=0.030, m="ivory"):
    L = x1 - x0
    n = max(1, int(L / (w + gap)))
    step = L / n
    for i in range(n):
        add_box(name + "_%d" % i, (w, depth, h), (x0 + (i + 0.5) * step, y, z + h / 2.0), m=m, bevel_w=0.004)


def crenels_y(name, y0, y1, x, z, depth=0.035, w=0.050, h=0.045, gap=0.030, m="ivory"):
    L = y1 - y0
    n = max(1, int(L / (w + gap)))
    step = L / n
    for i in range(n):
        add_box(name + "_%d" % i, (depth, w, h), (x, y0 + (i + 0.5) * step, z + h / 2.0), m=m, bevel_w=0.004)


def arch_niche(name, x, y, z, w=0.10, h=0.10, ring_m="stone", hole_m="dark"):
    r = w * 0.42
    add_box(name + "_hole", (w * 0.84, 0.035, h * 0.62), (x, y, z + h * 0.31), m=hole_m, bevel_w=0.0)
    add_cyl(name + "_hole2", r, 0.035, (x, y, z + h * 0.62), m=hole_m, seg=16, rot=(math.pi / 2, 0, 0), smooth=True)
    add_torus(name + "_ring", r + 0.016, 0.013, (x, y, z + h * 0.62), rot=(math.pi / 2, 0, 0), m=ring_m, maj=16, minr=6)


def bush(name, x, y, z, s=1.0, m="leaf"):
    add_sphere(name + "_a", 0.068 * s, (x, y, z + 0.052 * s), m, ico=1, smooth=True)
    add_sphere(name + "_b", 0.050 * s, (x - 0.045 * s, y + 0.010 * s, z + 0.036 * s), "leafD", ico=1, smooth=True)
    add_sphere(name + "_c", 0.046 * s, (x + 0.045 * s, y - 0.008 * s, z + 0.038 * s), "leafL", ico=1, smooth=True)


def tree(name, x, y, z, s=1.0, m="leaf"):
    add_cyl(name + "_trunk", 0.014 * s, 0.15 * s, (x, y, z + 0.075 * s), "wood", seg=10)
    add_sphere(name + "_c1", 0.085 * s, (x, y, z + 0.21 * s), m, ico=1, smooth=True)
    add_sphere(name + "_c2", 0.060 * s, (x + 0.055 * s, y + 0.020 * s, z + 0.175 * s), "leafD", ico=1, smooth=True)
    add_sphere(name + "_c3", 0.055 * s, (x - 0.055 * s, y - 0.018 * s, z + 0.185 * s), "leafL", ico=1, smooth=True)


def vine(name, x, y, z, h, s=1.0, m="leafD"):
    add_box(name + "_a", (0.016 * s, 0.012 * s, h), (x, y, z - h / 2.0), m=m, bevel_w=0.003)
    add_sphere(name + "_b", 0.014 * s, (x, y, z - h), m, ico=1, smooth=True)


def brazier(name, x, y, z, s=1.0):
    add_cyl(name + "_ped", 0.032 * s, 0.10 * s, (x, y, z + 0.05 * s), "stoneD", seg=12)
    add_cone(name + "_bowl", 0.030 * s, 0.070 * s, 0.050 * s, (x, y, z + 0.125 * s), "bronze", seg=14)
    add_sphere(name + "_fire", 0.032 * s, (x, y, z + 0.165 * s), "lantern", ico=1, smooth=True)


def pennant(name, x, y, z_base, h, size, m="faction"):
    add_cyl(name + "_pole", 0.010 * size, h, (x, y, z_base + h / 2.0), "woodD", seg=8)
    add_sphere(name + "_finial", 0.018 * size, (x, y, z_base + h + 0.012 * size), "gold", seg=10, rings=6)
    L = 0.42 * size
    H = 0.26 * size
    zt = z_base + h - 0.02 * size
    pts = [(0, zt), (L, zt - 0.08 * size), (L * 0.72, zt - 0.13 * size), (L, zt - 0.19 * size), (0, zt - 0.24 * size)]
    th = 0.014 * size
    verts = [(x + px, y - th, pz) for (px, pz) in pts] + [(x + px, y + th, pz) for (px, pz) in pts]
    n = len(pts)
    faces = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, j, n + j, n + i))
    add_mesh(name + "_flag", verts, faces, m)


def steps_y(name, cx, y_front, z_top, width, n, rise, depth, m="stone"):
    """台阶：从 y_front 往 +y 方向逐级升高到 z_top（前方最低）。"""
    for i in range(n):
        zc = z_top - rise * (i + 0.5)
        add_box(name + "_%d" % i, (width, depth, rise), (cx, y_front + depth * (i + 0.5), zc), m=m, bevel_w=0.004)


# =====================================================================
# 1 大金字塔
# =====================================================================
def small_pyr(prefix, ox, oy, base, height, courses, z0=0.055):
    for i in range(courses):
        t = i / float(courses - 1)
        w = base * (1 - t) + base * 0.10 * t
        h = height / courses
        mm = "sandL" if i % 2 == 0 else "sand"
        add_box(prefix + "_%d" % i, (w, w, h), (ox, oy, z0 + h * (i + 0.5)), m=mm, bevel_w=0.003)
    add_cone(prefix + "_cap", base * 0.045, 0.0, height * 0.10, (ox, oy, z0 + height + height * 0.05), "gold", seg=4,
             rot=(0, 0, math.pi / 4), smooth=False)


def build_pyramid(ox=0.0, oy=0.0):
    # 沙地基座
    add_box("pyr_sand1", (1.36, 1.20, 0.030), (ox, oy, 0.015), m="sandD", bevel_w=0.03)
    add_box("pyr_sand2", (1.22, 1.06, 0.022), (ox, oy, 0.041), m="sand", bevel_w=0.025)
    # 主塔：22 层石砌，逐层收分
    n = 22
    base = 0.98
    top_w = 0.095
    z0 = 0.055
    total_h = 0.60
    h = total_h / n
    for i in range(n):
        t = i / float(n - 1)
        w = base * (1 - t) + top_w * t
        mm = "sandL" if i % 2 == 0 else "sand"
        add_box("pyr_c%02d" % i, (w, w, h), (ox, oy, z0 + h * (i + 0.5)), m=mm, bevel_w=0.003)
    # 塔尖（金字塔形小尖顶，贴金）
    add_box("pyr_capcol", (0.075, 0.075, 0.018), (ox, oy, z0 + total_h + 0.009), m="gold", bevel_w=0.004)
    add_cone("pyr_cap", 0.052, 0.0, 0.085, (ox, oy, z0 + total_h + 0.018 + 0.0425), "gold", seg=4, rot=(0, 0, math.pi / 4), smooth=False)
    # 北面入口（黑洞 + 石楣 + 两侧门柱）
    iw = base * (1 - 4.0 / (n - 1)) + top_w * (4.0 / (n - 1))
    ey = oy - iw / 2.0 + 0.003
    ez = z0 + h * 4.0
    add_box("pyr_door", (0.070, 0.028, 0.072), (ox, ey, ez + 0.036), m="dark", bevel_w=0.0)
    add_box("pyr_door_lint", (0.105, 0.040, 0.022), (ox, ey - 0.006, ez + 0.084), m="sandD", bevel_w=0.003)
    for sx in (-1, 1):
        add_box("pyr_door_jamb", (0.018, 0.034, 0.075), (ox + sx * 0.046, ey - 0.003, ez + 0.037), m="sandD", bevel_w=0.003)
    # 顶部平台边缘残石（风化感）
    for (dx, dy) in ((-0.062, 0.0), (0.060, 0.010), (0.0, 0.062), (0.006, -0.060)):
        add_box("pyr_ruin", (0.030, 0.030, 0.014), (ox + dx, oy + dy, z0 + total_h - 0.002), m="sandD", bevel_w=0.003)
    # 三座小金字塔（王后金字塔）
    small_pyr("pyr_q1", ox + 0.315, oy + 0.300, 0.300, 0.225, 9)
    small_pyr("pyr_q2", ox - 0.320, oy + 0.310, 0.225, 0.170, 7)
    small_pyr("pyr_q3", ox + 0.395, oy + 0.010, 0.150, 0.115, 5)
    # 祭庙（左前）：台基 + 双排柱 + 檐部 + 小像
    tx, ty = ox - 0.315, oy - 0.385
    add_box("pyr_temple_base", (0.40, 0.22, 0.040), (tx, ty, 0.020 + 0.055), m="sandL", bevel_w=0.008)
    steps_y("pyr_temple_step", tx, ty - 0.150, 0.095, 0.30, 3, 0.018, 0.026, m="sand")
    for sx in (-1, 1):
        for sy in (-1, 1):
            column("pyr_tcol", tx + sx * 0.115, ty + sy * 0.058, 0.095, 0.115, 0.018, "sandL")
    add_box("pyr_temple_lintel", (0.34, 0.19, 0.028), (tx, ty, 0.222), m="sandD", bevel_w=0.005)
    add_box("pyr_temple_roof", (0.36, 0.21, 0.022), (tx, ty, 0.247), m="sandL", bevel_w=0.005)
    add_box("pyr_temple_door", (0.070, 0.022, 0.085), (tx, ty + 0.098, 0.145), m="dark", bevel_w=0.0)
    for sx in (-1, 1):
        add_box("pyr_temple_wall", (0.022, 0.19, 0.105), (tx + sx * 0.168, ty, 0.147), m="sandL", bevel_w=0.005)
    add_sphere("pyr_seated_statue_torso", 0.040, (tx, ty - 0.02, 0.135), "sandD", scale=(1.0, 0.8, 1.1), ico=1)
    add_box("pyr_seated_statue_legs", (0.085, 0.075, 0.035), (tx, ty - 0.085, 0.113), m="sandD", bevel_w=0.008)
    add_sphere("pyr_seated_statue_head", 0.024, (tx, ty - 0.02, 0.190), "sandD", ico=1)
    # 神道（堤道）：从祭庙向前
    add_box("pyr_causeway", (0.085, 0.230, 0.030), (tx, ty - 0.215, 0.070), m="sandL", bevel_w=0.006)
    for sx in (-1, 1):
        add_box("pyr_causeway_wall", (0.016, 0.230, 0.045), (tx + sx * 0.050, ty - 0.215, 0.080), m="sandD", bevel_w=0.004)
        add_cyl("pyr_obelisk", 0.012, 0.120, (tx + sx * 0.070, ty - 0.095, 0.120), "sandL", seg=8)
        add_cone("pyr_obelisk_tip", 0.017, 0.0, 0.030, (tx + sx * 0.070, ty - 0.095, 0.195), "gold", seg=4, rot=(0, 0, math.pi / 4), smooth=False)
    # 狮身人面像（右前，面向 -y）
    sx0, sy0 = ox + 0.305, oy - 0.390
    add_box("pyr_sphinx_plinth", (0.26, 0.17, 0.022), (sx0, sy0, 0.055 + 0.011), m="sandD", bevel_w=0.010)
    add_box("pyr_sphinx_body", (0.115, 0.165, 0.060), (sx0, sy0 + 0.015, 0.105), m="sandL", bevel_w=0.012)
    add_box("pyr_sphinx_chest", (0.100, 0.070, 0.085), (sx0, sy0 - 0.050, 0.120), m="sandL", bevel_w=0.012)
    for sx in (-1, 1):
        add_box("pyr_sphinx_paw", (0.036, 0.075, 0.032), (sx0 + sx * 0.034, sy0 - 0.105, 0.084), m="sandL", bevel_w=0.010)
    add_sphere("pyr_sphinx_head", 0.040, (sx0, sy0 - 0.055, 0.195), "sandL", scale=(0.95, 0.9, 1.0), ico=1)
    add_box("pyr_sphinx_headdress", (0.105, 0.045, 0.075), (sx0, sy0 - 0.024, 0.190), m="sandD", bevel_w=0.012)
    add_box("pyr_sphinx_face", (0.050, 0.030, 0.048), (sx0, sy0 - 0.088, 0.192), m="sandD", bevel_w=0.008)
    # 零散石块 / 棕榈两株
    for (rx, ry, rw) in ((-0.10, -0.50, 0.05), (0.12, -0.52, 0.04), (-0.48, -0.28, 0.045)):
        add_box("pyr_rubble", (rw, rw * 0.8, 0.026), (ox + rx, oy + ry, 0.052), m="sandD", bevel_w=0.006, rot=(0, 0, 0.3))
    for (px, py) in ((ox - 0.47, oy - 0.44), (ox + 0.47, oy - 0.30)):
        add_cyl("pyr_palm_trunk", 0.014, 0.170, (px, py, 0.11), "wood", seg=8)
        for k in range(6):
            th = k * TAU / 6.0
            add_sphere("pyr_palm_leaf", 0.045, (px + math.cos(th) * 0.045, py + math.sin(th) * 0.045, 0.215), "leafD" if k % 2 else "leaf", scale=(1.5, 0.7, 0.35), rot=(0, 0, th), ico=1)


# =====================================================================
# 2 空中花园
# =====================================================================
def build_gardens(ox=0.0, oy=0.0):
    # 基座 + 台阶
    add_box("gar_base", (1.16, 0.98, 0.070), (ox, oy, 0.035), m="stone", bevel_w=0.016)
    add_box("gar_base_top", (1.10, 0.92, 0.020), (ox, oy, 0.080), m="stoneL", bevel_w=0.012)
    steps_y("gar_frontstep", ox, oy - 0.600, 0.070, 0.42, 4, 0.0175, 0.030, m="sandL")
    # 四层露台
    tiers = [(1.02, 0.82), (0.86, 0.68), (0.68, 0.54), (0.50, 0.40)]
    z = 0.090
    th = 0.150
    for ti, (w, d) in enumerate(tiers):
        # 墙体
        add_box("gar_tier%d_wall" % ti, (w, d, th), (ox, oy, z + th / 2.0), m="ivory" if ti % 2 == 0 else "ivoryD", bevel_w=0.012)
        # 腰线
        add_box("gar_tier%d_band" % ti, (w + 0.016, d + 0.016, 0.018), (ox, oy, z + th - 0.016), m="brick", bevel_w=0.004)
        # 正面拱龛
        na = 6 - ti
        span = w * 0.78
        for k in range(na):
            ax = ox + (k - (na - 1) / 2.0) * span / max(1, na - 1) if na > 1 else ox
            if abs(ax - ox) < 0.085:
                continue
            arch_niche("gar_arch%d_%d" % (ti, k), ax, oy - d / 2.0 - 0.004, z + 0.012, 0.075 - ti * 0.006, 0.095 - ti * 0.008, "gold")
        # 顶面草地（中间留出楼梯井）
        gz = z + th
        steps_y("gar_stair%d" % ti, ox, oy - d / 2.0 - 0.055, gz, 0.150, 5, th / 5.0, 0.032, m="sand")
        for sx in (-1, 1):
            gw = w * 0.44
            gcx = ox + sx * (gw / 2.0 + 0.085)
            add_box("gar_grass%d" % ti, (gw, d * 0.88, 0.014), (gcx, oy, gz + 0.007), m="grass" if False else "leafD", bevel_w=0.004)
            add_box("gar_grassL%d" % ti, (gw * 0.92, d * 0.80, 0.012), (gcx, oy, gz + 0.018), m="leaf", bevel_w=0.012)
        # 垂藤（沿正面檐口）
        nv = int(w / 0.085)
        for k in range(nv):
            vx = ox + (k + 0.5) * w / nv - w / 2.0
            if abs(vx - ox) < 0.10:
                continue
            hh = 0.055 + ((k * 7 + ti * 3) % 5) * 0.014
            vine("gar_vine%d_%d" % (ti, k), vx, oy - d / 2.0 - 0.008, gz + 0.004, hh, 1.0, "leafD" if k % 2 else "leaf")
        # 树与灌木（避开楼梯与中央水槽）
        nt = 6 - ti
        for k in range(nt):
            tx = ox + ((k / float(max(1, nt - 1))) - 0.5) * w * 0.74 if nt > 1 else ox
            if abs(tx - ox) < 0.12:
                continue
            tz = gz + 0.022
            if k % 2 == 0:
                tree("gar_tree%d_%d" % (ti, k), tx, oy + (0.10 if ti < 2 else 0.02), tz, 0.85 - ti * 0.08)
            else:
                bush("gar_bush%d_%d" % (ti, k), tx, oy - d * 0.20, tz, 1.1 - ti * 0.1)
        # 中央水槽 + 前缘落水
        if ti < 3:
            add_box("gar_water%d" % ti, (0.048, d * 0.78, 0.012), (ox + 0.190, oy, gz + 0.030), m="water", bevel_w=0.002)
            add_box("gar_fall%d" % ti, (0.040, 0.010, th * 0.92), (ox + 0.190, oy - d / 2.0 - 0.010, gz - th * 0.46), m="waterL", bevel_w=0.0)
        z += th
    # 顶层平台：水池 + 亭子 + 后殿
    tz = z
    add_box("gar_pool", (0.30, 0.20, 0.020), (ox, oy - 0.02, tz + 0.012), m="water", bevel_w=0.004)
    add_box("gar_pool_rim", (0.34, 0.24, 0.012), (ox, oy - 0.02, tz + 0.004), m="stoneL", bevel_w=0.004)
    for sx in (-1, 1):
        for sy in (-1, 1):
            column("gar_pav_col", ox + sx * 0.125, oy - 0.02 + sy * 0.075, tz + 0.02, 0.135, 0.016)
    add_box("gar_pav_ent", (0.33, 0.22, 0.024), (ox, oy - 0.02, tz + 0.168), m="brick", bevel_w=0.004)
    roof_hip("gar_pav_roof", ox, oy - 0.02, tz + 0.180, 0.38, 0.27, 0.110, "tile", 0.090, up=0.045, bevel_w=0.005)
    add_box("gar_pav_ridge", (0.19, 0.030, 0.020), (ox, oy - 0.02, tz + 0.292), m="gold", bevel_w=0.004)
    add_sphere("gar_pav_finial", 0.020, (ox, oy - 0.02, tz + 0.315), "gold", seg=12, rings=8)
    # 后殿（蓝釉墙面）
    add_box("gar_palace", (0.32, 0.13, 0.150), (ox, oy + 0.215, tz + 0.060), m="holy", bevel_w=0.008)
    add_box("gar_palace_band", (0.335, 0.145, 0.022), (ox, oy + 0.215, tz + 0.130), m="gold", bevel_w=0.004)
    add_box("gar_palace_door", (0.070, 0.020, 0.090), (ox, oy + 0.148, tz + 0.060), m="dark", bevel_w=0.0)
    roof_hip("gar_palace_roof", ox, oy + 0.215, tz + 0.150, 0.36, 0.17, 0.080, "roofB", 0.10, up=0.030, bevel_w=0.005)
    for sx in (-1, 1):
        add_cyl("gar_rosette", 0.016, 0.012, (ox + sx * 0.11, oy + 0.146, tz + 0.100), "gold", seg=10, rot=(math.pi / 2, 0, 0))
    # 前门楼：两座蓝釉塔 + 拱门 + 雉堞
    gy = oy - 0.560
    for sx in (-1, 1):
        add_box("gar_gate_tower", (0.150, 0.120, 0.290), (ox + sx * 0.335, gy, 0.070 + 0.145), m="holy", bevel_w=0.010)
        add_box("gar_gate_band", (0.162, 0.132, 0.022), (ox + sx * 0.335, gy, 0.070 + 0.250), m="gold", bevel_w=0.004)
        crenels_x("gar_gate_cren", ox + sx * 0.335 - 0.060, ox + sx * 0.335 + 0.060, gy, 0.070 + 0.290, 0.110, 0.032, 0.040, 0.024, m="holy")
        for k in (-1, 0, 1):
            add_box("gar_gate_relief", (0.028, 0.016, 0.055), (ox + sx * 0.335 + k * 0.040, gy - 0.062, 0.070 + 0.150), m="gold", bevel_w=0.004)
    add_box("gar_gate_wall", (0.52, 0.090, 0.170), (ox, gy, 0.070 + 0.085), m="holyD", bevel_w=0.008)
    arch_niche("gar_gate_arch", ox, gy - 0.048, 0.070, 0.190, 0.165, "gold")
    crenels_x("gar_gate_top", ox - 0.24, ox + 0.24, gy, 0.070 + 0.170, 0.090, 0.040, 0.036, 0.028, m="holy")
    for sx in (-1, 1):
        add_box("gar_gate_step", (0.26, 0.10, 0.026), (ox + sx * 0.20, gy - 0.095, 0.043), m="sandL", bevel_w=0.006)


# =====================================================================
# 3 万里长城
# =====================================================================
def build_greatwall(ox=0.0, oy=0.0):
    y0 = oy
    # 基础石条 + 墙体
    add_box("gw_foot", (1.12, 0.30, 0.045), (ox, y0, 0.0225), m="stoneD", bevel_w=0.012)
    add_box("gw_base", (1.06, 0.215, 0.070), (ox, y0, 0.045 + 0.035), m="stone", bevel_w=0.010)
    wz0 = 0.115
    wh = 0.170
    add_box("gw_body", (1.06, 0.180, wh), (ox, y0, wz0 + wh / 2.0), m="ivory", bevel_w=0.012)
    # 砖缝腰线
    for k in range(4):
        add_box("gw_course%d" % k, (1.062, 0.184, 0.006), (ox, y0, wz0 + 0.020 + k * 0.042), m="ivoryD", bevel_w=0.001)
    top = wz0 + wh
    # 走道
    add_box("gw_walk", (1.045, 0.130, 0.014), (ox, y0, top + 0.007), m="sandL", bevel_w=0.004)
    # 外侧（-y）垛墙 + 垛口
    add_box("gw_par_f", (1.06, 0.036, 0.062), (ox, y0 - 0.072, top + 0.031), m="ivory", bevel_w=0.006)
    crenels_x("gw_cren", ox - 0.515, ox + 0.515, y0 - 0.072, top + 0.062, 0.036, 0.048, 0.046, 0.032, m="ivory")
    # 内侧（+y）女墙（低）
    add_box("gw_par_b", (1.06, 0.030, 0.038), (ox, y0 + 0.075, top + 0.019), m="ivory", bevel_w=0.006)
    for k in range(7):
        crenels_x("gw_cren_b%d" % k, ox - 0.51 + k * 0.145, ox - 0.51 + k * 0.145 + 0.060, y0 + 0.075, top + 0.038, 0.024, 0.050, 0.030, 0.001, m="ivory")
    # 城南侧上墙台阶（左侧）
    steps_y("gw_stairs", ox - 0.30, y0 - 0.30, top + 0.010, 0.14, 8, (top + 0.010) / 8.0, 0.036, m="sand")
    # 敌楼（两座）：墩台 + 楼身 + 角石 + 箭窗 + 拱门
    for name, tx in (("A", ox - 0.335), ("B", ox + 0.275)):
        ty = y0
        add_box("gw_tw%s_plinth" % name, (0.335, 0.325, 0.050), (tx, ty, 0.045 + 0.025), m="stoneD", bevel_w=0.012)
        bz = 0.085
        bh = 0.330
        add_box("gw_tw%s_body" % name, (0.270, 0.265, bh), (tx, ty, bz + bh / 2.0), m="ivory", bevel_w=0.012)
        # 四角角石
        for sx in (-1, 1):
            for sy in (-1, 1):
                for k in range(5):
                    add_box("gw_tw%s_quoin" % name, (0.045 if k % 2 == 0 else 0.030, 0.045 if k % 2 == 0 else 0.030, 0.040),
                            (tx + sx * 0.125, ty + sy * 0.122, bz + 0.030 + k * 0.062), m="ivoryD", bevel_w=0.006)
        # 腰线
        add_box("gw_tw%s_band" % name, (0.286, 0.281, 0.018), (tx, ty, bz + bh - 0.030), m="stone", bevel_w=0.004)
        # 拱门（南北向穿城）
        for sy in (-1, 1):
            arch_niche("gw_tw%s_gate%s" % (name, "f" if sy < 0 else "b"), tx, ty + sy * 0.133, 0.090, 0.115, 0.155, "stone")
        # 箭窗
        for sx in (-1, 1):
            for kz in (bz + 0.17, bz + 0.255):
                add_box("gw_tw%s_slit" % name, (0.016, 0.050, 0.070), (tx + sx * 0.137, ty, kz), m="dark", bevel_w=0.0)
                add_box("gw_tw%s_slitframe" % name, (0.010, 0.064, 0.086), (tx + sx * 0.132, ty, kz), m="stone", bevel_w=0.002)
        # 顶面走道 + 四周垛口
        ttop = bz + bh
        add_box("gw_tw%s_top" % name, (0.250, 0.245, 0.012), (tx, ty, ttop + 0.006), m="sandL", bevel_w=0.003)
        crenels_x("gw_tw%s_cf" % name, tx - 0.120, tx + 0.120, ty - 0.112, ttop + 0.012, 0.036, 0.040, 0.040, 0.028, m="ivory")
        crenels_x("gw_tw%s_cb" % name, tx - 0.120, tx + 0.120, ty + 0.112, ttop + 0.012, 0.036, 0.040, 0.040, 0.028, m="ivory")
        crenels_y("gw_tw%s_cl" % name, ty - 0.120, ty + 0.120, tx - 0.112, ttop + 0.012, 0.036, 0.040, 0.040, 0.028, m="ivory")
        crenels_y("gw_tw%s_cr" % name, ty - 0.120, ty + 0.120, tx + 0.112, ttop + 0.012, 0.036, 0.040, 0.040, 0.028, m="ivory")
        # 楼顶小亭（红瓦）
        pz = ttop + 0.012
        for sx in (-1, 1):
            for sy in (-1, 1):
                column("gw_tw%s_pcol" % name, tx + sx * 0.070, ty + sy * 0.065, pz, 0.130, 0.017)
        add_box("gw_tw%s_pent" % name, (0.235, 0.220, 0.026), (tx, ty, pz + 0.130 + 0.013), m="woodD", bevel_w=0.005)
        roof_hip("gw_tw%s_proof" % name, tx, ty, pz + 0.143, 0.270, 0.250, 0.105, "roofT", 0.085, up=0.040, bevel_w=0.005)
        add_box("gw_tw%s_pridge" % name, (0.170, 0.030, 0.020), (tx, ty, pz + 0.258), m="gold", bevel_w=0.004)
        add_sphere("gw_tw%s_pfinial" % name, 0.020, (tx, ty, pz + 0.280), "gold", seg=10, rings=6)
        pennant("gw_tw%s_flag" % name, tx - 0.10, ty, pz + 0.140, 0.22, 1.0, "faction")
    # 右端小烽燧
    tx = ox + 0.495
    add_box("gw_beacon_base", (0.180, 0.180, 0.045), (tx, y0, 0.045 + 0.0225), m="stoneD", bevel_w=0.008)
    add_box("gw_beacon_body", (0.150, 0.150, 0.200), (tx, y0, 0.090 + 0.10), m="ivory", bevel_w=0.010)
    crenels_x("gw_beacon_cf", tx - 0.060, tx + 0.060, y0 - 0.062, 0.290, 0.030, 0.034, 0.035, 0.024, m="ivory")
    crenels_y("gw_beacon_cl", y0 - 0.060, y0 + 0.060, tx - 0.062, 0.290, 0.030, 0.034, 0.035, 0.024, m="ivory")
    crenels_y("gw_beacon_cr", y0 - 0.060, y0 + 0.060, tx + 0.062, 0.290, 0.030, 0.034, 0.035, 0.024, m="ivory")
    add_cyl("gw_beacon_fire", 0.045, 0.020, (tx, y0, 0.320), "lantern", seg=12)
    # 两端松树 + 碎石
    for (px, py, ps) in ((ox - 0.50, y0 + 0.24, 1.05), (ox - 0.40, y0 + 0.30, 0.85), (ox + 0.42, y0 - 0.28, 0.95)):
        add_cyl("gw_pine_trunk", 0.016, 0.10 * ps, (px, py, 0.05 * ps), "woodD", seg=8)
        add_cone("gw_pine_c1", 0.085 * ps, 0.0, 0.14 * ps, (px, py, 0.145 * ps), "leafD", seg=8)
        add_cone("gw_pine_c2", 0.062 * ps, 0.0, 0.12 * ps, (px, py, 0.235 * ps), "leaf", seg=8)
    for (rx, ry) in ((-0.16, 0.230), (0.14, 0.232), (0.44, 0.220)):
        add_box("gw_rubble", (0.060, 0.045, 0.030), (ox + rx, oy + ry, 0.060), m="stone", bevel_w=0.008, rot=(0, 0, 0.4))


# =====================================================================
# 4 皇家图书馆
# =====================================================================
def build_library(ox=0.0, oy=0.0):
    # 台基 + 前阶
    add_box("lib_podium", (1.02, 0.72, 0.100), (ox, oy + 0.03, 0.050), m="stone", bevel_w=0.016)
    add_box("lib_podium_top", (0.98, 0.68, 0.022), (ox, oy + 0.03, 0.111), m="stoneL", bevel_w=0.010)
    steps_y("lib_steps", ox, oy - 0.500, 0.100, 0.80, 5, 0.020, 0.030, m="stoneL")
    pz = 0.122
    # 前院（铺地、火盆、雕像、旗）
    add_box("lib_forecourt", (1.05, 0.24, 0.018), (ox, oy - 0.520, 0.011), m="stoneL", bevel_w=0.008)
    for sx in (-1, 1):
        brazier("lib_brazier", ox + sx * 0.430, oy - 0.500, 0.020, 1.15)
        pennant("lib_pennant", ox + sx * 0.520, oy - 0.430, 0.020, 0.26, 1.0, "faction")
    # 学者铜像（右前）
    stx, sty = ox + 0.330, oy - 0.455
    add_box("lib_statue_plinth", (0.115, 0.115, 0.110), (stx, sty, 0.020 + 0.055), m="stoneD", bevel_w=0.010)
    add_box("lib_statue_plinth2", (0.135, 0.135, 0.022), (stx, sty, 0.020 + 0.120), m="stone", bevel_w=0.006)
    add_cone("lib_statue_robe", 0.045, 0.030, 0.115, (stx, sty, 0.142 + 0.060), "bronze", seg=14)
    add_sphere("lib_statue_torso", 0.038, (stx, sty, 0.142 + 0.135), "bronze", scale=(1.0, 0.82, 1.15), ico=1)
    add_sphere("lib_statue_head", 0.023, (stx, sty, 0.142 + 0.190), "bronze", ico=1)
    add_cyl("lib_statue_arm", 0.011, 0.060, (stx - 0.040, sty - 0.015, 0.142 + 0.130), "bronze", seg=8, rot=(0.4, 0.0, 0.5))
    add_box("lib_statue_scroll", (0.060, 0.030, 0.020), (stx - 0.070, sty - 0.035, 0.142 + 0.160), m="gold", bevel_w=0.004, rot=(0, 0.2, 0.4))
    # 主殿墙身
    hx, hy = ox, oy + 0.070
    add_box("lib_hall", (0.760, 0.360, 0.300), (hx, hy, pz + 0.150), m="ivory", bevel_w=0.012)
    # 墙身壁柱与高窗
    for k in range(7):
        wx = hx - 0.330 + k * 0.110
        add_box("lib_pilaster", (0.032, 0.028, 0.290), (wx, hy - 0.186, pz + 0.150), m="ivoryD", bevel_w=0.005)
        if k % 2 == 0:
            add_box("lib_win", (0.044, 0.020, 0.130), (wx + 0.055, hy - 0.188, pz + 0.175), m="dark", bevel_w=0.0)
            add_box("lib_win_arch", (0.052, 0.026, 0.020), (wx + 0.055, hy - 0.190, pz + 0.245), m="stone", bevel_w=0.003)
    # 主殿屋顶（四坡瓦顶 + 屋脊）
    rz = pz + 0.300
    roof_hip("lib_roof", hx, hy, rz, 0.840, 0.440, 0.165, "roofT", 0.250, up=0.050, bevel_w=0.006)
    add_box("lib_ridge", (0.560, 0.045, 0.030), (hx, hy, rz + 0.180), m="gold", bevel_w=0.006)
    for sx in (-1, 1):
        add_sphere("lib_ridge_end", 0.026, (hx + sx * 0.290, hy, rz + 0.205), "gold", seg=12, rings=8)
    # 前柱廊：8 柱 + 柱础 + 檐部
    py = oy - 0.235
    for k in range(8):
        cx = ox - 0.385 + k * 0.110
        column("lib_col%d" % k, cx, py, pz, 0.295, 0.031, "ivory")
    add_box("lib_architrave", (0.880, 0.150, 0.050), (ox, py, pz + 0.295 + 0.025), m="ivoryD", bevel_w=0.008)
    add_box("lib_frieze", (0.860, 0.120, 0.036), (ox, py - 0.010, pz + 0.345 + 0.018), m="ivory", bevel_w=0.006)
    # 檐口
    add_box("lib_cornice", (0.930, 0.200, 0.026), (ox, py, pz + 0.381 + 0.013), m="stone", bevel_w=0.008)
    # 山花（三角楣）：前三角 + 后三角 + 斜坡
    bx = 0.470
    by0, by1 = py - 0.075, py + 0.085
    zt = pz + 0.394
    za = zt + 0.150
    verts = [(-bx, by0, zt), (bx, by0, zt), (0.0, by0, za), (-bx, by1, zt), (bx, by1, zt), (0.0, by1, za)]
    faces = [(0, 1, 2), (3, 5, 4), (0, 2, 5, 3), (1, 4, 5, 2), (0, 3, 4, 1)]
    add_mesh("lib_pediment", [(ox + v[0], oy + v[1], v[2]) for v in verts], faces, "ivory", bevel_w=0.006)
    # 山花内金饰（小三角 + 圆徽）
    verts2 = [(-bx * 0.62, by0 - 0.006, zt + 0.014), (bx * 0.62, by0 - 0.006, zt + 0.014), (0.0, by0 - 0.006, zt + 0.118)]
    add_mesh("lib_tympanum", [(ox + v[0], oy + v[1], v[2]) for v in verts2], [(0, 1, 2)], "gold", bevel_w=0.0)
    add_cyl("lib_tympanum_disc", 0.042, 0.016, (ox, oy + py - 0.085 - 0.006, zt + 0.055), "holy", seg=20, rot=(math.pi / 2, 0, 0))
    add_cyl("lib_tympanum_disc2", 0.026, 0.020, (ox, oy + py - 0.085 - 0.008, zt + 0.055), "gold", seg=16, rot=(math.pi / 2, 0, 0))
    # 山花顶饰（两端卷叶 + 中央立饰）
    for sx in (-1, 1):
        add_sphere("lib_acrot", 0.024, (ox + sx * bx, oy + by0 + 0.010, zt + 0.006), "gold", ico=1)
    add_cyl("lib_top_finial", 0.014, 0.070, (ox, oy + (by0 + by1) / 2.0, za + 0.035), "gold", seg=10)
    add_sphere("lib_top_finial2", 0.026, (ox, oy + (by0 + by1) / 2.0, za + 0.082), "gold", ico=1)
    # 大门（柱廊后、主殿正面）
    dy = hy - 0.180
    add_box("lib_portal", (0.180, 0.030, 0.230), (ox, dy - 0.004, pz + 0.115), m="ivoryD", bevel_w=0.008)
    add_box("lib_door", (0.120, 0.022, 0.185), (ox, dy - 0.018, pz + 0.093), m="dark", bevel_w=0.0)
    add_cyl("lib_door_arch", 0.060, 0.030, (ox, dy - 0.018, pz + 0.185), "dark", seg=16, rot=(math.pi / 2, 0, 0))
    add_torus("lib_door_ring", 0.078, 0.014, (ox, dy - 0.022, pz + 0.180), rot=(math.pi / 2, 0, 0), m="gold", maj=18, minr=6)
    add_box("lib_plaque", (0.150, 0.022, 0.036), (ox, dy - 0.020, pz + 0.255), m="gold", bevel_w=0.004)
    for sx in (-1, 1):
        add_box("lib_door_col", (0.028, 0.045, 0.200), (ox + sx * 0.082, dy - 0.014, pz + 0.100), m="stone", bevel_w=0.004)
        add_cyl("lib_lantern", 0.024, 0.030, (ox + sx * 0.175, py + 0.004, pz + 0.250), "lantern", seg=12)
        add_cyl("lib_lantern_cap", 0.032, 0.014, (ox + sx * 0.175, py + 0.004, pz + 0.275), "gold", seg=12)
    # 侧翼（两座）
    for sx in (-1, 1):
        wx, wy = ox + sx * 0.455, oy + 0.075
        add_box("lib_wing", (0.210, 0.330, 0.210), (wx, wy, pz + 0.105), m="ivory", bevel_w=0.010)
        add_box("lib_wing_band", (0.222, 0.342, 0.020), (wx, wy, pz + 0.205), m="ivoryD", bevel_w=0.004)
        for sy in (-1, 1):
            add_box("lib_wing_win", (0.070, 0.018, 0.100), (wx, wy + sy * 0.168, pz + 0.115), m="dark", bevel_w=0.0)
            add_box("lib_wing_winf", (0.086, 0.012, 0.116), (wx, wy + sy * 0.166, pz + 0.115), m="stone", bevel_w=0.003)
        roof_hip("lib_wing_roof", wx, wy, pz + 0.215, 0.245, 0.380, 0.105, "roofT", 0.090, up=0.035, bevel_w=0.005)
    # 后部圆厅 + 穹顶
    dy2 = oy + 0.265
    add_cyl("lib_drum", 0.135, 0.150, (ox, dy2, pz + 0.360), "ivoryD", seg=24, smooth=False)
    add_cyl("lib_drum_band", 0.146, 0.020, (ox, dy2, pz + 0.435), "stone", seg=24, smooth=False)
    for k in range(8):
        a_ = k * TAU / 8.0 + 0.2
        add_box("lib_drum_win", (0.036, 0.018, 0.070), (ox + math.cos(a_) * 0.136, dy2 + math.sin(a_) * 0.136, pz + 0.380), m="dark", bevel_w=0.0, rot=(0, 0, a_ + math.pi / 2))
    # 穹顶（半步球 + 灯亭）
    prof = [(0.142, 0.0), (0.140, 0.030), (0.128, 0.062), (0.104, 0.088), (0.066, 0.104), (0.024, 0.112), (0.0, 0.114)]
    lathe("lib_dome", prof, "tile", (ox, dy2, pz + 0.445), seg=28)
    add_cyl("lib_lantern_base", 0.036, 0.020, (ox, dy2, pz + 0.565), "ivory", seg=14)
    add_cyl("lib_lantern_body", 0.022, 0.040, (ox, dy2, pz + 0.595), "lantern", seg=12)
    add_cone("lib_lantern_roof", 0.034, 0.0, 0.040, (ox, dy2, pz + 0.635), "gold", seg=12)
    add_sphere("lib_lantern_finial", 0.014, (ox, dy2, pz + 0.665), "gold", seg=10, rings=6)
    # 庭院盆栽树两株
    for sx in (-1, 1):
        tree("lib_pot_tree", ox + sx * 0.400, oy - 0.430, 0.060, 2.0)


# =====================================================================
# 5 大运河
# =====================================================================
def build_canal(ox=0.0, oy=0.0):
    waterZ = 0.060
    # 两岸堤（石砌护岸 + 石条压顶）
    for sy in (-1, 1):
        add_box("can_bank%d" % sy, (1.14, 0.340, 0.045), (ox, oy + sy * 0.270, 0.0225), m="path", bevel_w=0.012)
        # 护岸墙（贴水侧）
        add_box("can_quay%d" % sy, (1.14, 0.055, 0.080), (ox, oy + sy * 0.115, 0.040), m="stone", bevel_w=0.008)
        for k in range(12):
            wb = 0.086 if k % 2 == 0 else 0.070
            add_box("can_qblock%d_%d" % (sy, k), (wb, 0.070, 0.052), (ox - 0.520 + k * 0.095, oy + sy * 0.118, 0.036), m="stoneD" if k % 3 == 0 else "stoneL", bevel_w=0.006)
        # 压顶石
        add_box("can_coping%d" % sy, (1.15, 0.075, 0.022), (ox, oy + sy * 0.160, 0.086), m="sandL", bevel_w=0.005)
        # 系船柱
        for k in range(4):
            bx = ox - 0.44 + k * 0.29
            add_cyl("can_bollard%d_%d" % (sy, k), 0.018, 0.065, (bx, oy + sy * 0.190, 0.100), "woodD", seg=10)
            add_cyl("can_bollard_cap%d_%d" % (sy, k), 0.024, 0.014, (bx, oy + sy * 0.190, 0.135), "wood", seg=10)
            add_torus("can_rope%d_%d" % (sy, k), 0.026, 0.008, (bx, oy + sy * 0.190, 0.112), rot=(0, 0, 0), m="rope", maj=12, minr=5)
        # 岸树（2 株/岸）
        for k, tx in enumerate((-0.42, 0.40)):
            px = ox + tx
            py = oy + sy * 0.285
            add_cyl("can_willow_trunk", 0.016, 0.160, (px, py, 0.045 + 0.08), "woodD", seg=10)
            for q in range(5):
                a_ = q * TAU / 5.0
                add_sphere("can_willow_leaf", 0.072, (px + math.cos(a_) * 0.055, py + math.sin(a_) * 0.050, 0.225 + (q % 2) * 0.020), "leaf" if q % 2 == 0 else "leafD", scale=(0.9, 0.9, 0.8), ico=1)
            for q in range(7):
                a_ = q * TAU / 7.0 + 0.3
                add_box("can_willow_hang", (0.012, 0.012, 0.090 + (q % 3) * 0.020), (px + math.cos(a_) * 0.095, py + math.sin(a_) * 0.085, 0.185), m="leafD" if q % 2 else "leaf", bevel_w=0.002)
    # 水面
    add_box("can_water", (1.14, 0.235, 0.022), (ox, oy, waterZ), m="water", bevel_w=0.0)
    for k in range(7):
        wx = ox - 0.50 + k * 0.165
        add_box("can_ripple%d" % k, (0.090, 0.008, 0.002), (wx, oy - 0.045 + (k % 3) * 0.040, waterZ + 0.012), m="waterL", bevel_w=0.0)
    # 石拱桥（跨运河，位于 x=0）
    bx0 = ox
    bw = 0.190
    bw2 = bw / 2.0
    add_box("can_bridge_deck", (bw, 0.640, 0.036), (bx0, oy, 0.170), m="stoneL", bevel_w=0.006)
    for sx in (-1, 1):
        crenels_y("can_bridge_par%d" % sx, oy - 0.310, oy + 0.310, bx0 + sx * 0.082, 0.188, 0.026, 0.050, 0.040, 0.024, m="ivory")
        add_box("can_bridge_parbase%d" % sx, (0.028, 0.620, 0.050), (bx0 + sx * 0.082, oy, 0.188 + 0.025), m="ivory", bevel_w=0.004)
        # 拱券（半环）：桥侧面
        add_torus("can_bridge_arch%d" % sx, 0.105, 0.024, (bx0 + sx * 0.072, oy, 0.070), rot=(0, math.pi / 2, 0), m="stone", maj=22, minr=8)
        # 桥堍（两岸桥台）
        for sy in (-1, 1):
            add_box("can_abut%d%d" % (sx, sy), (0.185, 0.200, 0.140), (bx0 + sx * 0.004, oy + sy * 0.205, 0.070), m="stoneD", bevel_w=0.008)
    # 桥面石板缝 + 路灯
    for k in range(5):
        add_box("can_deck_joint", (0.180, 0.006, 0.004), (bx0, oy - 0.240 + k * 0.120, 0.190), m="stone", bevel_w=0.0)
    for sx in (-1, 1):
        for sy in (-1, 1):
            lx = bx0 + sx * 0.082
            ly = oy + sy * 0.295
            add_cyl("can_lamp_post", 0.012, 0.140, (lx, ly, 0.200 + 0.070), "woodD", seg=10)
            add_box("can_lamp_arm", (0.070, 0.014, 0.014), (lx - sx * 0.030, ly, 0.342), m="woodD", bevel_w=0.002)
            add_cyl("can_lamp", 0.026, 0.040, (lx - sx * 0.060, ly, 0.315), "lantern", seg=12)
            add_cone("can_lamp_cap", 0.034, 0.0, 0.024, (lx - sx * 0.060, ly, 0.348), "woodD", seg=12)
    # 水闸（左侧 x=-0.36）：闸墙 + 两扇开启的木闸门 + 绞盘
    gx = ox - 0.370
    for sy in (-1, 1):
        add_box("can_lock_wall%d" % sy, (0.120, 0.060, 0.110), (gx, oy + sy * 0.130, 0.055), m="stoneD", bevel_w=0.008)
        add_box("can_lock_wallcap%d" % sy, (0.140, 0.075, 0.022), (gx, oy + sy * 0.130, 0.120), m="stoneL", bevel_w=0.004)
        # 闸门叶（半开，绕铰链转）
        gx2 = gx - 0.020
        add_box("can_gate_leaf%d" % sy, (0.028, 0.120, 0.150), (gx2 + sy * 0.050, oy + sy * 0.045, 0.085), rot=(0, 0, sy * -0.55), m="wood", bevel_w=0.006)
        for kz in (0.030, 0.085, 0.140):
            add_box("can_gate_band%d%d" % (sy, int(kz * 100)), (0.038, 0.090, 0.014), (gx2 + sy * 0.050, oy + sy * 0.045, 0.085 + kz - 0.060), rot=(0, 0, sy * -0.55), m="steel", bevel_w=0.003)
    # 绞盘
    wx2, wy2 = gx + 0.070, oy + 0.150
    add_box("can_winch_frame1", (0.030, 0.030, 0.170), (wx2, wy2 - 0.045, 0.085), m="woodD", bevel_w=0.005)
    add_box("can_winch_frame2", (0.030, 0.030, 0.170), (wx2, wy2 + 0.045, 0.085), m="woodD", bevel_w=0.005)
    add_cyl("can_winch_drum", 0.042, 0.100, (wx2, wy2, 0.165), "wood", seg=14, rot=(math.pi / 2, 0, 0))
    add_cyl("can_winch_axle", 0.012, 0.200, (wx2, wy2 + 0.060, 0.165), "steel", seg=10, rot=(math.pi / 2, 0, 0))
    for q in range(4):
        a_ = q * math.pi / 2.0 + 0.4
        add_box("can_winch_spoke", (0.110, 0.012, 0.012), (wx2 - 0.085, wy2 - 0.060 + 0.060 + math.cos(a_) * 0.0, 0.165 + 0.0), rot=(0, 0, 0), m="woodD", bevel_w=0.002) if False else None
    add_cyl("can_winch_wheel", 0.060, 0.014, (wx2, wy2 - 0.095, 0.165), "woodD", seg=16, rot=(0, math.pi / 2, 0))
    for q in range(4):
        a_ = q * math.pi / 2.0 + 0.3
        add_box("can_winch_spoke%d" % q, (0.120, 0.012, 0.014), (wx2, wy2 - 0.095, 0.165), rot=(0, a_, 0), m="wood", bevel_w=0.002)
    add_cyl("can_winch_rope", 0.008, 0.240, (wx2, wy2 - 0.150, 0.165), "rope", seg=8, rot=(0.35, 0, 0))
    # 船 1（运粮船，载货）
    b1x, b1y = ox + 0.230, oy + 0.020
    add_box("can_boat1_hull", (0.300, 0.110, 0.050), (b1x, b1y, waterZ + 0.022), m="woodD", bevel_w=0.020)
    add_box("can_boat1_deck", (0.270, 0.090, 0.020), (b1x, b1y, waterZ + 0.056), m="wood", bevel_w=0.010)
    add_cyl("can_boat1_bow", 0.035, 0.090, (b1x + 0.160, b1y, waterZ + 0.030), "woodD", seg=10, rot=(0, 0, math.pi / 2))
    add_cyl("can_boat1_stern", 0.035, 0.070, (b1x - 0.160, b1y, waterZ + 0.030), "woodD", seg=10, rot=(0, 0, math.pi / 2))
    # 船篷（半圆筒）
    add_cyl("can_boat1_canopy", 0.048, 0.150, (b1x - 0.020, b1y, waterZ + 0.072), "straw", seg=16, rot=(0, math.pi / 2, 0), smooth=True, bevel_w=0.008)
    for k in range(3):
        add_cyl("can_boat1_hoop", 0.052, 0.010, (b1x - 0.070 + k * 0.050, b1y, waterZ + 0.072), "wood", seg=16, rot=(0, math.pi / 2, 0))
    add_cyl("can_boat1_mast", 0.012, 0.230, (b1x + 0.095, b1y, waterZ + 0.150), "woodD", seg=8)
    add_box("can_boat1_yard", (0.014, 0.150, 0.012), (b1x + 0.095, b1y, waterZ + 0.215), m="woodD", bevel_w=0.002)
    # 船 2（小舟，载人和灯）
    b2x, b2y = ox - 0.140, oy - 0.020
    add_box("can_boat2_hull", (0.210, 0.080, 0.040), (b2x, b2y, waterZ + 0.020), m="wood", bevel_w=0.016)
    add_cyl("can_boat2_bow", 0.026, 0.070, (b2x + 0.115, b2y, waterZ + 0.026), "wood", seg=10, rot=(0, 0, math.pi / 2))
    add_cyl("can_boat2_stern", 0.026, 0.060, (b2x - 0.115, b2y, waterZ + 0.026), "wood", seg=10, rot=(0, 0, math.pi / 2))
    add_cyl("can_boat2_canopy", 0.036, 0.090, (b2x - 0.010, b2y, waterZ + 0.055), "straw", seg=14, rot=(0, math.pi / 2, 0), bevel_w=0.006)
    add_cyl("can_boat2_oar", 0.008, 0.200, (b2x - 0.080, b2y + 0.030, waterZ + 0.085), "woodD", seg=8, rot=(0.25, 0.4, 0.55))
    add_cyl("can_boat2_lantern", 0.020, 0.030, (b2x + 0.075, b2y, waterZ + 0.085), "lantern", seg=12)
    add_cone("can_boat2_lantern_cap", 0.026, 0.0, 0.018, (b2x + 0.075, b2y, waterZ + 0.108), "woodD", seg=12)
    for k in range(2):
        add_box("can_boat1_sack%d" % k, (0.055, 0.050, 0.040), (b1x + 0.130, b1y + (k - 0.5) * 0.050, waterZ + 0.085), m="straw", bevel_w=0.012)


# =====================================================================
# 6 大灯塔
# =====================================================================
def build_lighthouse(ox=0.0, oy=0.0):
    # 礁石基座
    for (dx, dy, rr, mm) in ((0.30, -0.26, 0.10, "stoneD"), (-0.34, 0.18, 0.11, "stone"), (0.16, 0.34, 0.09, "stoneD"), (-0.20, -0.34, 0.08, "stone")):
        add_sphere("lh_rock", rr, (ox + dx, oy + dy, 0.020), mm, scale=(1.25, 1.05, 0.55), ico=1, smooth=True)
    add_box("lh_platform", (0.760, 0.760, 0.060), (ox, oy, 0.030 + 0.030), m="stoneD", bevel_w=0.016)
    add_box("lh_platform2", (0.700, 0.700, 0.075), (ox, oy, 0.090 + 0.0375), m="stone", bevel_w=0.014)
    steps_y("lh_steps", ox, oy - 0.430, 0.160, 0.26, 4, 0.032, 0.034, m="stoneL")
    pz = 0.160
    # 方形台基城墙 + 垛口 + 四角堡
    half = 0.330
    add_box("lh_wall_f", (0.660, 0.055, 0.130), (ox, oy - half, pz + 0.065), m="ivory", bevel_w=0.010)
    add_box("lh_wall_b", (0.660, 0.055, 0.130), (ox, oy + half, pz + 0.065), m="ivory", bevel_w=0.010)
    add_box("lh_wall_l", (0.055, 0.660, 0.130), (ox - half, oy, pz + 0.065), m="ivory", bevel_w=0.010)
    add_box("lh_wall_r", (0.055, 0.660, 0.130), (ox + half, oy, pz + 0.065), m="ivory", bevel_w=0.010)
    crenels_x("lh_cf", ox - half, ox + half, oy - half, pz + 0.130, 0.045, 0.050, 0.040, 0.030, m="ivory")
    crenels_x("lh_cb", ox - half, ox + half, oy + half, pz + 0.130, 0.045, 0.050, 0.040, 0.030, m="ivory")
    crenels_y("lh_cl", oy - half, oy + half, ox - half, pz + 0.130, 0.045, 0.050, 0.040, 0.030, m="ivory")
    crenels_y("lh_cr", oy - half, oy + half, ox + half, pz + 0.130, 0.045, 0.050, 0.040, 0.030, m="ivory")
    for sx in (-1, 1):
        for sy in (-1, 1):
            bx, by = ox + sx * 0.330, oy + sy * 0.330
            add_box("lh_bastion", (0.170, 0.170, 0.250), (bx, by, pz + 0.125), m="ivoryD", bevel_w=0.012)
            add_box("lh_bastion_band", (0.184, 0.184, 0.020), (bx, by, pz + 0.232), m="stone", bevel_w=0.004)
            crenels_x("lh_bcf%d%d" % (sx, sy), bx - 0.075, bx + 0.075, by - 0.075, pz + 0.250, 0.030, 0.030, 0.032, 0.022, m="ivory")
            crenels_y("lh_bcl%d%d" % (sx, sy), by - 0.075, by + 0.075, bx - 0.075, pz + 0.250, 0.030, 0.030, 0.032, 0.022, m="ivory")
            crenels_y("lh_bcr%d%d" % (sx, sy), by - 0.075, by + 0.075, bx + 0.075, pz + 0.250, 0.030, 0.030, 0.032, 0.022, m="ivory")
            add_box("lh_bwin", (0.020, 0.036, 0.060), (bx - sx * 0.086, by, pz + 0.160), m="dark", bevel_w=0.0)
    # 城门（南面缺口）
    arch_niche("lh_gate", ox, oy - half - 0.018, pz, 0.150, 0.130, "gold")
    add_box("lh_gate_lintel", (0.220, 0.070, 0.030), (ox, oy - half - 0.020, pz + 0.150), m="stone", bevel_w=0.005)
    for sx in (-1, 1):
        add_box("lh_gate_post", (0.045, 0.070, 0.145), (ox + sx * 0.092, oy - half - 0.018, pz + 0.0725), m="ivoryD", bevel_w=0.006)
    # 塔身第一段（八角，向上收分）
    t0 = pz + 0.080
    h1 = 0.340
    add_cone("lh_stage1", 0.215, 0.180, h1, (ox, oy, t0 + h1 / 2.0), "ivory", seg=8, smooth=False)
    # 八角棱线（8 根角柱）
    for k in range(8):
        a_ = k * TAU / 8.0 + math.pi / 8.0
        for zz, rr in ((t0 + 0.02, 0.226), (t0 + h1 * 0.5, 0.210), (t0 + h1 - 0.02, 0.196)):
            add_box("lh_rib", (0.030, 0.030, h1 * 0.44), (ox + math.cos(a_) * rr, oy + math.sin(a_) * rr, zz), m="ivoryD", bevel_w=0.004, rot=(0, 0, a_))
    # 腰线（八角环）
    for zz, rr in ((t0 + 0.010, 0.236), (t0 + h1 * 0.50, 0.222), (t0 + h1 - 0.010, 0.208)):
        add_cyl("lh_band", rr, 0.022, (ox, oy, zz), "stone", seg=8, smooth=False)
    # 第一段拱窗（正面与两侧）
    for a_, zz in ((math.pi / 2 - 0.0, t0 + 0.150), (math.pi / 2 - 0.0, t0 + 0.255), (0.0, t0 + 0.200), (math.pi, t0 + 0.200)):
        rr = 0.203 - (zz - t0) * 0.085
        wx = ox + math.cos(a_) * rr
        wy = oy + math.sin(a_) * rr
        arch_niche("lh_win", wx, wy, zz - 0.070, 0.066, 0.090, "gold", hole_m="dark")
    # 第一段顶部观景廊
    g1 = t0 + h1
    add_cyl("lh_gallery1", 0.250, 0.026, (ox, oy, g1 + 0.013), "stoneL", seg=24, smooth=False)
    add_cyl("lh_rail1", 0.252, 0.030, (ox, oy, g1 + 0.075), "ivory", seg=24, smooth=False)
    for k in range(20):
        a_ = k * TAU / 20.0
        add_cyl("lh_baluster1", 0.011, 0.046, (ox + math.cos(a_) * 0.243, oy + math.sin(a_) * 0.243, g1 + 0.050), "ivory", seg=8)
    # 第二段（八角）
    t1 = g1 + 0.026
    h2 = 0.210
    add_cone("lh_stage2", 0.165, 0.140, h2, (ox, oy, t1 + h2 / 2.0), "ivoryD", seg=8, smooth=False)
    for zz, rr in ((t1 + 0.010, 0.180), (t1 + h2 - 0.010, 0.160)):
        add_cyl("lh_band2", rr, 0.018, (ox, oy, zz), "stone", seg=8, smooth=False)
    for a_ in (math.pi / 2, 0.0, math.pi, math.pi * 1.5):
        rr = 0.153
        arch_niche("lh_win2", ox + math.cos(a_) * rr, oy + math.sin(a_) * rr, t1 + 0.075, 0.056, 0.080, "gold", hole_m="dark")
    g2 = t1 + h2
    add_cyl("lh_gallery2", 0.200, 0.022, (ox, oy, g2 + 0.011), "stoneL", seg=24, smooth=False)
    add_cyl("lh_rail2", 0.202, 0.024, (ox, oy, g2 + 0.062), "ivory", seg=24, smooth=False)
    for k in range(16):
        a_ = k * TAU / 16.0
        add_cyl("lh_baluster2", 0.009, 0.038, (ox + math.cos(a_) * 0.195, oy + math.sin(a_) * 0.195, g2 + 0.042), "ivory", seg=8)
    # 第三段：灯亭（8 柱 + 发光灯芯 + 穹顶）
    t2 = g2 + 0.022
    add_cyl("lh_lantern_base", 0.105, 0.026, (ox, oy, t2 + 0.013), "stone", seg=16, smooth=False)
    for k in range(8):
        a_ = k * TAU / 8.0
        add_cyl("lh_lantern_col", 0.016, 0.125, (ox + math.cos(a_) * 0.090, oy + math.sin(a_) * 0.090, t2 + 0.026 + 0.0625), "ivory", seg=10)
    add_cyl("lh_lantern_core", 0.058, 0.105, (ox, oy, t2 + 0.026 + 0.058), "lantern", seg=16, smooth=False)
    for k in range(8):
        a_ = k * TAU / 8.0
        add_box("lh_lantern_mullion", (0.010, 0.010, 0.115), (ox + math.cos(a_) * 0.062, oy + math.sin(a_) * 0.062, t2 + 0.085), m="woodD", bevel_w=0.0, rot=(0, 0, a_))
    add_cyl("lh_lantern_ent", 0.115, 0.026, (ox, oy, t2 + 0.026 + 0.125 + 0.013), "ivory", seg=16, smooth=False)
    dz = t2 + 0.026 + 0.125 + 0.026
    prof = [(0.108, 0.0), (0.105, 0.022), (0.094, 0.048), (0.072, 0.070), (0.044, 0.085), (0.018, 0.093), (0.0, 0.095)]
    lathe("lh_dome", prof, "roofT", (ox, oy, dz), seg=24)
    add_cyl("lh_finial_base", 0.030, 0.020, (ox, oy, dz + 0.105), "gold", seg=12)
    add_sphere("lh_finial", 0.024, (ox, oy, dz + 0.135), "gold", seg=12, rings=8)
    # 塔顶立像（扬手擎灯）
    sz = dz + 0.145
    add_cone("lh_statue_robe", 0.040, 0.024, 0.110, (ox, oy, sz + 0.055), "bronze", seg=14)
    add_sphere("lh_statue_torso", 0.032, (ox, oy, sz + 0.125), "bronze", scale=(1.0, 0.85, 1.15), ico=1)
    add_sphere("lh_statue_head", 0.020, (ox - 0.004, oy, sz + 0.172), "bronze", ico=1)
    add_cyl("lh_statue_arm", 0.010, 0.075, (ox + 0.040, oy, sz + 0.150), "bronze", seg=8, rot=(0, 0.35, 0.0))
    add_sphere("lh_statue_torch", 0.018, (ox + 0.075, oy, sz + 0.190), "lantern", ico=1)
    # 火盆 + 锚 + 铺地石
    for (px, py) in ((ox - 0.24, oy - 0.24), (ox + 0.24, oy - 0.24)):
        brazier("lh_brazier", px, py, 0.160, 0.8)
    add_torus("lh_anchor", 0.030, 0.010, (ox + 0.36, oy - 0.36, 0.085), rot=(math.pi / 2, 0, 0.5), m="steel", maj=14, minr=6)
    add_cyl("lh_anchor_shank", 0.010, 0.090, (ox + 0.36, oy - 0.36, 0.110), "steel", seg=8, rot=(0, 0.5, 0.3))


MODELS = [
    ("pyramid", "大金字塔", build_pyramid),
    ("gardens", "空中花园", build_gardens),
    ("great_wall", "万里长城", build_greatwall),
    ("library", "皇家图书馆", build_library),
    ("canal", "大运河", build_canal),
    ("lighthouse", "大灯塔", build_lighthouse),
]


def setup_render(w=1000, h=860):
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_WORKBENCH"
    sh = sc.display.shading
    sh.light = "STUDIO"
    sh.color_type = "MATERIAL"
    sh.show_shadows = True
    try:
        sh.shadow_intensity = 0.35
    except Exception:
        pass
    sh.show_cavity = True
    try:
        sh.cavity_type = "BOTH"
        sh.curvature_ridge_factor = 1.1
        sh.curvature_valley_factor = 1.0
    except Exception:
        pass
    sc.render.resolution_x = w
    sc.render.resolution_y = h
    sc.render.film_transparent = False
    sc.world = bpy.data.worlds.new("w")
    sc.world.color = (0.10, 0.12, 0.135)
    try:
        sc.view_settings.view_transform = "Standard"
        sc.view_settings.look = "None"
        sc.view_settings.exposure = 0.85
    except Exception:
        pass
    return sc


def add_cam(target, pos, ortho):
    cam_data = bpy.data.cameras.new("cam")
    cam = bpy.data.objects.new("cam", cam_data)
    bpy.context.collection.objects.link(cam)
    bpy.context.scene.camera = cam
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = ortho
    cam.location = pos
    tgt = bpy.data.objects.new("tgt", None)
    bpy.context.collection.objects.link(tgt)
    tgt.location = target
    con = cam.constraints.new("TRACK_TO")
    con.target = tgt
    con.track_axis = "TRACK_NEGATIVE_Z"
    con.up_axis = "UP_Y"
    return cam


def add_ground():
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, -0.002))
    g = bpy.context.object
    g.name = "ground"
    setmat(g, "ground")


def render_models():
    os.makedirs(OUT, exist_ok=True)
    for key, label, fn in MODELS:
        reset()
        fn(0, 0)
        fix_normals_all()
        sc = setup_render()
        add_ground()
        add_cam((0.0, 0.0, 0.42), (2.2, -3.3, 2.05), 2.05)
        sc.render.filepath = os.path.join(OUT, "wonders_%s.png" % key)
        bpy.ops.render.render(write_still=True)
        print("[WONDER] rendered", key, label)


render_models()
