# -*- coding: utf-8 -*-
"""地物库试做：书院 / 关隘 / 矿场 / 铁矿（Blender 4.5 LTS，Workbench 预览）
用法：
  & "C:\\Program Files\\Blender Foundation\\Blender 4.5\\blender.exe" --background --factory-startup --python build_props.py
输出：../shots/props_<name>.png 与 props_lineup.png
"""
import bpy, math, os
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), "shots")
TAU = math.pi * 2

PAL = {
    "ivory":   ("#e6d9bd", 0.75, 0.0),
    "wood":    ("#7a5c38", 0.80, 0.0),
    "woodD":   ("#5c4328", 0.85, 0.0),
    "stone":   ("#b7ad98", 0.85, 0.0),
    "stoneD":  ("#8d8472", 0.90, 0.0),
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
    "soil":    ("#6d5b3f", 0.92, 0.0),
    "soilD":   ("#52422d", 0.92, 0.0),
    "grass":   ("#7f9860", 0.92, 0.0),
    "grassD":  ("#5d7f55", 0.92, 0.0),
    "roofR":   ("#a85b3c", 0.70, 0.0),
    "straw":   ("#cfb266", 0.80, 0.0),
    "strawD":  ("#b99a54", 0.82, 0.0),
    "salt":    ("#f0ebdd", 0.55, 0.0),
    "water":   ("#6fa3bf", 0.25, 0.0),
    "crop1":   ("#d9b65d", 0.80, 0.0),
    "crop2":   ("#aab260", 0.82, 0.0),
    "crop3":   ("#c9a34d", 0.80, 0.0),
    "flock":   ("#efe9da", 0.90, 0.0),
    "bark":    ("#5c4328", 0.88, 0.0),
    "pine":    ("#4f6b45", 0.85, 0.0),
    "horse":   ("#7b5638", 0.80, 0.0),
    "ember":   ("#ff7a3a", 0.40, 0.0),
    "leather": ("#7a4a35", 0.80, 0.0),
    "sheepface": ("#d4b99c", 0.85, 0.0),
    "sheepleg":  ("#c2a88c", 0.85, 0.0),
    "muzzle":    ("#9c7a55", 0.80, 0.0),
    "manehair":  ("#3a2c22", 0.90, 0.0),
    "horse2":    ("#6f4a2e", 0.80, 0.0),
    "steel":     ("#a3acb2", 0.35, 0.70),
    "steelD":    ("#737c82", 0.45, 0.55),
    "rope":      ("#b58a4a", 0.85, 0.0),
    "path":      ("#b39566", 0.92, 0.0),
    "horse3":    ("#8f5a34", 0.80, 0.0),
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


def slab(prefix, w, d, ox, oy, top_m="stone"):
    """不再生成底座台：地物直接立在地表上，返回地面高度 0。"""
    return 0.0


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


def roof_hip(name, cx, cy, z0, w, d, h, m, ridge_half, up=0.06, rx=0.42, ry=0.42, bevel_w=0.006):
    """四坡顶：四角起翘的檐口 + 正脊。"""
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


def lathe(name, profile, m, center, seg=24, pleat_from=1e9, pleat_amp=0.0, pleat_n=6, smooth=True):
    """profile: [(r, z), ...] 由下到上；z>=pleat_from 的环带按 cos(n*theta) 加褶。"""
    verts = []
    faces = []
    n = len(profile)
    for (r, z) in profile:
        for k in range(seg):
            th = TAU * k / seg
            rr = r
            if z >= pleat_from and r > 0:
                rr = r * (1.0 + pleat_amp * math.cos(pleat_n * th))
            verts.append((center[0] + rr * math.cos(th), center[1] + rr * math.sin(th), center[2] + z))
    for i in range(n - 1):
        for k in range(seg):
            a_ = i * seg + k
            b_ = i * seg + (k + 1) % seg
            faces.append((a_, b_, b_ + seg, a_ + seg))
    faces.append(tuple(range(seg - 1, -1, -1)))
    faces.append(tuple((n - 1) * seg + k for k in range(seg)))
    return add_mesh(name, verts, faces, m, smooth=smooth, bevel_w=0.0)


# 扎口麻袋剖面（r, z）：平底 -> 鼓肚（重心偏下）-> 肩 -> 收束的袋颈（扎绳处）-> 绳上方外翻的褶口 -> 袋口内壁
SACK_PROFILE = [
    (0.070, 0.000), (0.084, 0.012), (0.091, 0.045), (0.088, 0.085), (0.076, 0.125),
    (0.058, 0.158), (0.045, 0.178), (0.041, 0.192),
    (0.036, 0.198), (0.050, 0.214), (0.064, 0.236), (0.067, 0.252),
    (0.058, 0.257), (0.048, 0.240), (0.038, 0.212), (0.034, 0.202),
]


def sack(name, x, y, z, s=1.0, m="straw"):
    """扎口麻袋：鼓肚、收束的袋颈、麻绳绕两圈并打结垂下两根绳尾、绳上方外翻的褶口。"""
    prof = [(r * s, zz * s) for (r, zz) in SACK_PROFILE]
    lathe(name + "_body", prof, m, (x, y, z), seg=24, pleat_from=0.198 * s, pleat_amp=0.085, pleat_n=6)
    add_cyl(name + "_rope1", 0.047 * s, 0.013 * s, (x, y, z + 0.187 * s), "rope", seg=20)
    add_cyl(name + "_rope2", 0.046 * s, 0.013 * s, (x, y, z + 0.199 * s), "rope", seg=20)
    add_sphere(name + "_knot", 0.018 * s, (x + 0.047 * s, y, z + 0.194 * s), "rope", seg=10, rings=8)
    add_box(name + "_tail1", (0.011 * s, 0.011 * s, 0.085 * s), (x + 0.056 * s, y + 0.012 * s, z + 0.150 * s), rot=(0.20, 0.14, 0), m="rope", bevel_w=0.002 * s)
    add_box(name + "_tail2", (0.011 * s, 0.011 * s, 0.068 * s), (x + 0.060 * s, y - 0.012 * s, z + 0.158 * s), rot=(-0.16, 0.10, 0), m="rope", bevel_w=0.002 * s)


def add_pennant(name, x, y, z_top, h, size, m="faction", pole_m="dark"):
    """旗杆 + 金顶球 + 燕尾旗（XZ 平面，向 +X 展开）"""
    add_cyl(name + "_pole", 0.012 * size, h, (x, y, z_top - h / 2.0), pole_m, seg=10)
    add_sphere(name + "_finial", 0.022 * size, (x, y, z_top + 0.012 * size), "gold", seg=12, rings=8)
    L = 0.46 * size
    H = 0.30 * size
    zt = z_top - 0.02 * size
    pts = [(0, zt), (L, zt - 0.09 * size), (L * 0.72, zt - 0.15 * size), (L, zt - 0.21 * size), (0, zt - 0.26 * size)]
    thick = 0.018 * size
    verts = [(x + px, y - thick, pz) for (px, pz) in pts] + [(x + px, y + thick, pz) for (px, pz) in pts]
    n = len(pts)
    faces = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, j, n + j, n + i))
    add_mesh(name + "_flag", verts, faces, m)


# =====================================================================
#  Ⅰ 书院
# =====================================================================
def build_shuyuan(ox=0.0, oy=0.0):
    add_box("sy_plat", (0.92, 0.62, 0.06), (ox, oy, 0.03), m="stone", bevel_w=0.012)
    add_box("sy_step1", (0.36, 0.12, 0.035), (ox, oy - 0.41, 0.0175), m="stone", bevel_w=0.008)
    add_box("sy_step2", (0.36, 0.08, 0.065), (ox, oy - 0.35, 0.0325), m="stone", bevel_w=0.008)
    z0 = 0.06
    add_box("sy_sill", (0.74, 0.40, 0.045), (ox, oy, z0 + 0.0225), m="woodD", bevel_w=0.008)
    add_box("sy_wall", (0.66, 0.34, 0.38), (ox, oy, z0 + 0.19), m="ivory", bevel_w=0.01)
    for sx in (-1, 1):
        for yy in (-0.175, 0.175):
            add_cyl("sy_col", 0.027, 0.44, (ox + sx * 0.335, oy + yy, z0 + 0.22), "woodD", seg=16)
        add_cyl("sy_colm", 0.024, 0.44, (ox + sx * 0.115, oy - 0.18, z0 + 0.22), "woodD", seg=16)
    add_box("sy_beam", (0.77, 0.43, 0.05), (ox, oy, z0 + 0.42), m="woodD", bevel_w=0.008)
    add_box("sy_door", (0.17, 0.02, 0.28), (ox, oy - 0.178, z0 + 0.17), m="dark", bevel_w=0.004)
    for sx in (-1, 1):
        add_box("sy_win", (0.16, 0.02, 0.16), (ox + sx * 0.215, oy - 0.178, z0 + 0.22), m="woodD", bevel_w=0.004)
        for k in (-1, 1):
            add_box("sy_bar", (0.012, 0.025, 0.16), (ox + sx * 0.215 + k * 0.045, oy - 0.181, z0 + 0.22), m="gold", bevel_w=0.002)
    add_box("sy_plaque", (0.20, 0.025, 0.055), (ox, oy - 0.189, z0 + 0.365), m="gold", bevel_w=0.006)
    roof_hip("sy_roof1", ox, oy, z0 + 0.435, 0.98, 0.66, 0.20, "tile", 0.26, up=0.06, bevel_w=0.006)
    add_box("sy_clere", (0.34, 0.20, 0.12), (ox, oy, z0 + 0.66), m="ivory", bevel_w=0.008)
    roof_hip("sy_roof2", ox, oy, z0 + 0.70, 0.54, 0.38, 0.16, "tile2", 0.12, up=0.045, bevel_w=0.005)
    add_box("sy_ridge", (0.30, 0.045, 0.05), (ox, oy, z0 + 0.875), m="gold", bevel_w=0.01)
    for sx in (-1, 1):
        add_sphere("sy_ridge_end", 0.026, (ox + sx * 0.135, oy, z0 + 0.905), "gold", seg=14, rings=8)
        add_cyl("sy_lamp_cap", 0.028, 0.028, (ox + sx * 0.25, oy - 0.245, z0 + 0.36), "gold", seg=12)
        add_sphere("sy_lamp", 0.038, (ox + sx * 0.25, oy - 0.245, z0 + 0.315), "lantern", seg=16, rings=10)
        add_cyl("sy_lamp_ring", 0.048, 0.012, (ox + sx * 0.25, oy - 0.245, z0 + 0.375), "red", seg=16) if False else None
    # 碑
    add_box("sy_stele", (0.09, 0.035, 0.20), (ox + 0.40, oy - 0.34, 0.10), m="stoneD", bevel_w=0.008)
    add_box("sy_stele_base", (0.15, 0.09, 0.04), (ox + 0.40, oy - 0.34, 0.02), m="stone", bevel_w=0.01)


# =====================================================================
#  Ⅱ 关隘
# =====================================================================
def build_pass(ox=0.0, oy=0.0):
    z0 = 0.0
    for sx in (-1, 1):
        add_box("pass_pier", (0.30, 0.36, 0.30), (ox + sx * 0.36, oy, z0 + 0.15), m="stoneD", bevel_w=0.012)
        for k in (-1, 0, 1):
            add_box("pass_crenel", (0.075, 0.10, 0.075), (ox + sx * 0.36 + k * 0.105, oy - 0.12, z0 + 0.3375), m="stone", bevel_w=0.008)
        # 箭窗
        add_box("pass_slit", (0.035, 0.02, 0.13), (ox + sx * 0.36, oy - 0.183, z0 + 0.19), m="dark", bevel_w=0.003)
    add_box("pass_lintel", (0.46, 0.36, 0.10), (ox, oy, z0 + 0.29), m="stoneD", bevel_w=0.01)
    add_box("pass_gate", (0.38, 0.30, 0.30), (ox, oy, z0 + 0.15), m="dark", bevel_w=0.0)
    # 门洞石券
    add_torus = None
    # 城楼
    gz = z0 + 0.34
    add_box("pass_hall", (0.60, 0.30, 0.24), (ox, oy, gz + 0.12), m="ivory", bevel_w=0.01)
    for sx in (-0.24, -0.08, 0.08, 0.24):
        add_cyl("pass_col", 0.021, 0.27, (ox + sx, oy - 0.16, gz + 0.135), "woodD", seg=12)
    add_box("pass_band", (0.62, 0.32, 0.04), (ox, oy, gz + 0.265), m="woodD", bevel_w=0.008)
    for sx in (-1, 1):
        add_box("pass_win", (0.13, 0.02, 0.10), (ox + sx * 0.17, oy - 0.155, gz + 0.17), m="dark", bevel_w=0.004)
    add_box("pass_wdoor", (0.10, 0.02, 0.16), (ox, oy - 0.155, gz + 0.13), m="dark", bevel_w=0.004)
    roof_hip("pass_roof", ox, oy, gz + 0.30, 0.84, 0.48, 0.19, "tile", 0.23, up=0.055, bevel_w=0.006)
    add_box("pass_ridge", (0.50, 0.045, 0.045), (ox, oy, gz + 0.505), m="gold", bevel_w=0.008)
    for sx in (-1, 1):
        add_sphere("pass_ridge_end", 0.027, (ox + sx * 0.245, oy, gz + 0.535), "gold", seg=14, rings=8)
    # 两座角楼旗 + 城楼旗
    for sx in (-1, 1):
        add_box("pass_tower", (0.13, 0.13, 0.22), (ox + sx * 0.36, oy + 0.10, z0 + 0.44), m="stone", bevel_w=0.01)
        add_box("pass_tower_cap", (0.17, 0.17, 0.035), (ox + sx * 0.36, oy + 0.10, z0 + 0.5675), m="stoneD", bevel_w=0.008)
        add_pennant("pass_bf", ox + sx * 0.36, oy + 0.10, z0 + 0.92, 0.30, 0.55)
    add_pennant("pass_gf", ox + 0.10, oy + 0.02, gz + 0.78, 0.26, 0.62)
    # 门前石阶
    add_box("pass_step1", (0.40, 0.16, 0.05), (ox, oy - 0.26, 0.025), m="stone", bevel_w=0.008)
    add_box("pass_step2", (0.40, 0.16, 0.035), (ox, oy - 0.36, 0.0175), m="stoneD", bevel_w=0.008)


# =====================================================================
#  Ⅲ 矿场
# =====================================================================
def build_mine(ox=0.0, oy=0.0):
    # 矿石山体
    add_sphere("mine_rock1", 1.0, (ox + 0.02, oy + 0.12, 0.30), "grey", scale=(0.34, 0.30, 0.26), ico=2, smooth=False, rot=(0, 0, 0.3))
    add_sphere("mine_rock2", 1.0, (ox - 0.28, oy + 0.10, 0.21), "grey2", scale=(0.24, 0.22, 0.19), ico=2, smooth=False, rot=(0, 0, 1.1))
    add_sphere("mine_rock3", 1.0, (ox + 0.30, oy + 0.14, 0.20), "grey", scale=(0.22, 0.21, 0.17), ico=2, smooth=False, rot=(0, 0.4, 0.6))
    add_sphere("mine_rock4", 1.0, (ox + 0.06, oy + 0.30, 0.16), "grey2", scale=(0.22, 0.18, 0.14), ico=2, smooth=False, rot=(0, 0, 0.9))
    # 矿脉
    add_sphere("mine_ore1", 0.06, (ox - 0.18, oy + 0.02, 0.36), "rust", ico=1, smooth=False, scale=(1, 0.9, 0.8))
    add_sphere("mine_ore2", 0.05, (ox + 0.22, oy + 0.04, 0.30), "rust", ico=1, smooth=False, scale=(1, 1, 0.8))
    add_sphere("mine_ore3", 0.045, (ox + 0.02, oy + 0.26, 0.24), "rust", ico=1, smooth=False)
    # 坑口木架
    for sx in (-1, 1):
        add_box("mine_post", (0.055, 0.055, 0.42), (ox + sx * 0.16, oy - 0.225, 0.21), m="wood", bevel_w=0.008)
        add_box("mine_brace", (0.03, 0.03, 0.20), (ox + sx * 0.245, oy - 0.225, 0.36), rot=(0, sx * 0.72, 0), m="woodD", bevel_w=0.006)
    add_box("mine_lintel", (0.44, 0.075, 0.065), (ox, oy - 0.225, 0.445), m="woodD", bevel_w=0.008)
    add_box("mine_cap", (0.50, 0.10, 0.035), (ox, oy - 0.225, 0.4925), m="tile", bevel_w=0.008)
    add_box("mine_mouth", (0.27, 0.03, 0.36), (ox, oy - 0.20, 0.19), m="dark", bevel_w=0.0)
    # 轨道
    for sx in (-1, 1):
        add_box("mine_rail", (0.024, 0.46, 0.024), (ox + sx * 0.085, oy - 0.40, 0.030), m="dark", bevel_w=0.004)
    for k in range(6):
        add_box("mine_sleeper", (0.24, 0.04, 0.022), (ox, oy - 0.60 + k * 0.08, 0.016), m="wood", bevel_w=0.004)
    # 矿车
    cy = oy - 0.36
    add_box("cart_floor", (0.20, 0.25, 0.025), (ox, cy, 0.095), m="woodD", bevel_w=0.006)
    for sx in (-1, 1):
        add_box("cart_side", (0.022, 0.26, 0.16), (ox + sx * 0.105, cy, 0.17), m="woodD", bevel_w=0.005)
        add_cyl("cart_wheel", 0.046, 0.028, (ox + sx * 0.125, cy - 0.075, 0.075), "dark", seg=16, rot=(0, math.pi / 2, 0))
        add_cyl("cart_wheel2", 0.046, 0.028, (ox + sx * 0.125, cy + 0.075, 0.075), "dark", seg=16, rot=(0, math.pi / 2, 0))
    for sy in (-1, 1):
        add_box("cart_end", (0.22, 0.022, 0.16), (ox, cy + sy * 0.13, 0.17), m="woodD", bevel_w=0.005)
    add_sphere("cart_ore1", 0.045, (ox - 0.04, cy + 0.02, 0.22), "rust", ico=1, smooth=False)
    add_sphere("cart_ore2", 0.038, (ox + 0.045, cy - 0.05, 0.20), "rust", ico=1, smooth=False)
    add_sphere("cart_ore3", 0.030, (ox + 0.01, cy + 0.07, 0.205), "grey2", ico=1, smooth=False)
    # 灯杆
    add_cyl("mine_lamp_post", 0.018, 0.50, (ox + 0.37, oy - 0.24, 0.25), "woodD", seg=12)
    add_box("mine_lamp_arm", (0.16, 0.024, 0.024), (ox + 0.30, oy - 0.24, 0.49), m="woodD", bevel_w=0.004)
    add_sphere("mine_lamp", 0.045, (ox + 0.225, oy - 0.24, 0.435), "lantern", seg=16, rings=10, scale=(1, 1, 1.15))
    add_cyl("mine_lamp_cap", 0.040, 0.028, (ox + 0.225, oy - 0.24, 0.49), "gold", seg=12)
    # 镐（放在地上）
    ang = 0.5
    px, py = ox - 0.30, oy - 0.30
    add_box("mine_pick_handle", (0.30, 0.024, 0.024), (px, py, 0.036), rot=(0, 0, ang), m="wood", bevel_w=0.004)
    hx, hy = px - math.cos(ang) * 0.14, py - math.sin(ang) * 0.14
    add_box("mine_pick_head", (0.036, 0.14, 0.032), (hx, hy, 0.036), rot=(0, 0, ang), m="dark", bevel_w=0.005)
    # 碎石
    add_sphere("mine_rockbit1", 0.05, (ox - 0.38, oy - 0.14, 0.115), "grey", ico=1, smooth=False, scale=(1, 0.8, 0.7))
    add_sphere("mine_rockbit2", 0.04, (ox + 0.26, oy - 0.34, 0.105), "grey2", ico=1, smooth=False)


# =====================================================================
#  Ⅳ 铁矿（资源点）
# =====================================================================
def build_iron(ox=0.0, oy=0.0):
    add_sphere("iron_rock1", 1.0, (ox + 0.02, oy + 0.06, 0.30), "grey", scale=(0.33, 0.27, 0.24), ico=2, smooth=False, rot=(0, 0, 0.5))
    add_sphere("iron_rock2", 1.0, (ox + 0.30, oy + 0.02, 0.20), "grey2", scale=(0.21, 0.20, 0.17), ico=2, smooth=False, rot=(0, 0, 1.3))
    add_sphere("iron_rock3", 1.0, (ox - 0.28, oy + 0.10, 0.19), "grey", scale=(0.20, 0.19, 0.16), ico=2, smooth=False, rot=(0, 0.3, 0.8))
    add_sphere("iron_rock4", 1.0, (ox - 0.04, oy - 0.16, 0.13), "grey2", scale=(0.16, 0.13, 0.11), ico=2, smooth=False, rot=(0, 0, 2.0))
    # 铁矿石露头（锈红）
    ores = [(-0.14, -0.06, 0.36, 0.075), (0.14, 0.00, 0.35, 0.065), (0.24, -0.06, 0.27, 0.055),
            (-0.24, 0.02, 0.28, 0.06), (0.04, -0.14, 0.20, 0.06), (-0.04, 0.16, 0.40, 0.06)]
    for i, (dx, dy, dz, r) in enumerate(ores):
        add_sphere("iron_ore%d" % i, r, (ox + dx, oy + dy, dz), "rust", ico=1, smooth=False, scale=(1.0, 0.9, 0.75))
    # 木架（绞盘架）
    for sy in (-1, 1):
        add_box("iron_post", (0.05, 0.05, 0.44), (ox + 0.34, oy + sy * 0.14, 0.22), m="wood", bevel_w=0.008)
    add_box("iron_beam", (0.06, 0.40, 0.06), (ox + 0.34, oy, 0.455), m="woodD", bevel_w=0.008)
    add_box("iron_beam2", (0.05, 0.30, 0.045), (ox + 0.34, oy, 0.53), rot=(0.0, 0.0, 0.0), m="woodD", bevel_w=0.008)
    add_cyl("iron_rope", 0.012, 0.16, (ox + 0.34, oy, 0.43), "dark", seg=8)
    # 矿筐（装矿石）
    add_box("iron_crate", (0.20, 0.18, 0.13), (ox - 0.30, oy - 0.26, 0.145), m="woodD", bevel_w=0.008)
    for i, (dx, dy, dz, r) in enumerate([(-0.06, 0.02, 0.23, 0.05), (0.03, -0.03, 0.235, 0.048), (0.05, 0.05, 0.225, 0.04)]):
        add_sphere("iron_crate_ore%d" % i, r, (ox - 0.30 + dx, oy - 0.26 + dy, dz), "rust", ico=1, smooth=False, scale=(1, 0.9, 0.8))
    # 地上的矿块
    add_sphere("iron_piece1", 0.05, (ox - 0.10, oy - 0.30, 0.10), "rust", ico=1, smooth=False)
    add_sphere("iron_piece2", 0.04, (ox + 0.02, oy - 0.34, 0.095), "grey2", ico=1, smooth=False)



# =====================================================================
#  Ⅴ 农田
# =====================================================================
def blade_cluster(name, x, y, z, s=1.0, m="crop1", n=4, h=0.105, spread=0.045, seed=0):
    """细叶束：n 片窄叶从根部向外微微散开（麦子/稻秧）。"""
    for k in range(n):
        a = TAU * k / n + 0.45 * (seed % 5)
        lean = 0.22 + 0.10 * ((k + seed) % 3)
        hh = h * (0.8 + 0.3 * ((k * 7 + seed) % 5) / 4.0) * s
        px = x + math.cos(a) * 0.012 * s
        py = y + math.sin(a) * 0.012 * s
        add_box(name + "_b%d" % k, (0.015 * s, 0.010 * s, hh), (px, py, z + hh * 0.5),
                rot=(-lean * math.sin(a), lean * math.cos(a), a), m=m, bevel_w=0.0, seg=1)


def cabbage(name, x, y, z, s=1.0, m="crop2"):
    """方块卷心菜：圆角方块菜心 + 小顶球块 + 四片外翻叶，不用球体。"""
    add_box(name + "_core", (0.085 * s, 0.085 * s, 0.07 * s), (x, y, z + 0.040 * s), m=m, bevel_w=0.022 * s, seg=1)
    add_box(name + "_top", (0.052 * s, 0.052 * s, 0.03 * s), (x, y, z + 0.078 * s), m="grassD", bevel_w=0.012 * s, seg=1)
    for k in range(4):
        a = k * 1.5708 + 0.45
        add_box(name + "_leaf%d" % k, (0.055 * s, 0.032 * s, 0.026 * s),
                (x + math.cos(a) * 0.048 * s, y + math.sin(a) * 0.048 * s, z + 0.024 * s),
                rot=(0.28 * math.sin(a), 0.28 * math.cos(a), a), m="grassD", bevel_w=0.0, seg=1)


def build_farm(ox=0.0, oy=0.0):
    """精修农田：十字田埂、麦田（垄 + 麦穗丛）、菜畦（垄 + 菜球）、水田（田埂 + 水面 + 稻秧）、
    稻草人（草帽、袖子）、后栏栅、扎口粮袋两只、谷筐。无底座，直接贴地。"""
    z = 0.0
    # 十字田埂土路
    add_box("farm_path_x", (0.96, 0.055, 0.022), (ox, oy + 0.005, z + 0.012), m="path", bevel_w=0.006)
    add_box("farm_path_y", (0.055, 0.64, 0.022), (ox + 0.02, oy, z + 0.013), m="path", bevel_w=0.006)
    # 麦田（左后）：土床 + 4 条垄 + 麦穗
    add_box("farm_bedA", (0.46, 0.30, 0.028), (ox - 0.22, oy + 0.17, z + 0.014), m="soil", bevel_w=0.008)
    for r in range(4):
        ry = oy + 0.055 + r * 0.075
        add_box("farm_ridgeA%d" % r, (0.42, 0.042, 0.026), (ox - 0.22, ry, z + 0.036), m="soilD", bevel_w=0.008)
        for k in range(7):
            cx = ox - 0.40 + k * 0.06
            blade_cluster("farm_wheatA%d_%d" % (r, k), cx, ry, z + 0.046, 1.0, "crop1" if (r + k) % 2 else "crop3", 4, 0.105, 0.045, seed=r * 7 + k)
    # 菜畦（右前）：土床 + 3 条垄 + 菜球
    add_box("farm_bedB", (0.36, 0.27, 0.028), (ox + 0.25, oy - 0.155, z + 0.014), m="soil", bevel_w=0.008)
    for r in range(3):
        ry = oy - 0.26 + r * 0.085
        add_box("farm_ridgeB%d" % r, (0.32, 0.05, 0.026), (ox + 0.25, ry, z + 0.036), m="soilD", bevel_w=0.008)
        for k in range(5):
            cx = ox + 0.12 + k * 0.065
            cabbage("farm_cab%d_%d" % (r, k), cx, ry, z + 0.048, 1.0, "crop2" if (r + k) % 2 else "grassD")
    # 水田（左前）：水面 + 四边田埂 + 稻秧
    add_box("farm_paddy", (0.36, 0.24, 0.022), (ox - 0.24, oy - 0.17, z + 0.016), m="water", bevel_w=0.006)
    for k, (w_, d_, dx_, dy_) in enumerate(((0.40, 0.03, -0.24, -0.295), (0.40, 0.03, -0.24, -0.045), (0.03, 0.25, -0.435, -0.17), (0.03, 0.25, -0.045, -0.17))):
        add_box("farm_paddy_rim%d" % k, (w_, d_, 0.045), (ox + dx_, oy + dy_, z + 0.022), m="soilD", bevel_w=0.008)
    for r in range(3):
        ry = oy - 0.26 + r * 0.085
        for k in range(6):
            cx = ox - 0.39 + k * 0.06
            blade_cluster("farm_rice%d_%d" % (r, k), cx, ry, z + 0.022, 1.0, "crop2" if (r + k) % 2 else "grassD", 3, 0.085, 0.040, seed=r * 5 + k)
    # 稻草人
    sx, sy = ox - 0.03, oy + 0.25
    add_cyl("farm_sc_post", 0.016, 0.42, (sx, sy, z + 0.21), "woodD", seg=8)
    add_box("farm_sc_arm", (0.34, 0.03, 0.03), (sx, sy, z + 0.34), m="woodD", bevel_w=0.004)
    add_box("farm_sc_cloth", (0.24, 0.024, 0.20), (sx, sy, z + 0.245), m="faction", bevel_w=0.006)
    add_sphere("farm_sc_head", 0.052, (sx, sy, z + 0.435), "ivory", seg=14, rings=8)
    add_cyl("farm_sc_hat", 0.10, 0.03, (sx, sy, z + 0.492), "straw", seg=16)
    add_cone("farm_sc_hat2", 0.075, 0.006, 0.07, (sx, sy, z + 0.535), "straw", seg=16)
    for k in (-1, 1):
        add_box("farm_sc_sleeve%d" % k, (0.045, 0.02, 0.13), (sx + k * 0.12, sy, z + 0.31), rot=(0, k * 0.5, 0), m="straw", bevel_w=0.004)
    # 后栏栅（三柱两横）
    for k in (-1, 0, 1):
        add_box("farm_fpost%d" % k, (0.045, 0.045, 0.17), (ox + k * 0.40, oy + 0.325, z + 0.085), m="woodD", bevel_w=0.006)
    add_box("farm_frail", (0.86, 0.03, 0.035), (ox, oy + 0.325, z + 0.12), m="wood", bevel_w=0.006)
    add_box("farm_frail2", (0.86, 0.028, 0.03), (ox, oy + 0.325, z + 0.065), m="wood", bevel_w=0.006)
    # 扎口粮袋、谷筐
    sack("farm_sack1", ox + 0.40, oy + 0.20, z, 0.58, "straw")
    sack("farm_sack2", ox + 0.30, oy + 0.255, z, 0.52, "straw")
    add_cyl("farm_basket", 0.075, 0.10, (ox + 0.38, oy - 0.30, z + 0.05), "wood", seg=14)
    add_box("farm_basket_top", (0.125, 0.125, 0.035), (ox + 0.38, oy - 0.30, z + 0.108), m="crop1", bevel_w=0.012, seg=2)


# =====================================================================
#  Ⅵ 牧场
# =====================================================================
def sheep(name, x, y, z, s=1.0, ang=0.0):
    """方块风绵羊（Minecraft 的味道 + 更细的层叠羊毛、耳、眼、鼻、蹄）。朝向 +X。"""
    ca, sa = math.cos(ang), math.sin(ang)
    def P(dx, dy):
        return (x + (dx * ca - dy * sa) * s, y + (dx * sa + dy * ca) * s)
    def B(nm, size, dx, dy, dz, m, **kw):
        px, py = P(dx, dy)
        return add_box(name + "_" + nm, (size[0] * s, size[1] * s, size[2] * s), (px, py, z + dz * s), rot=(0, 0, ang), m=m, **kw)
    # 躯干 + 层叠羊毛（方块感，但不止一个盒子）
    B("body", (0.34, 0.20, 0.22), 0.0, 0.0, 0.24, "flock", bevel_w=0.014 * s)
    B("wool_top", (0.26, 0.16, 0.05), -0.01, 0.0, 0.365, "flock", bevel_w=0.012 * s)
    B("wool_back", (0.10, 0.18, 0.16), -0.19, 0.0, 0.25, "flock", bevel_w=0.012 * s)
    B("wool_l", (0.20, 0.04, 0.11), -0.02, 0.105, 0.20, "flock", bevel_w=0.010 * s)
    B("wool_r", (0.20, 0.04, 0.11), -0.02, -0.105, 0.20, "flock", bevel_w=0.010 * s)
    B("wool_front", (0.05, 0.15, 0.12), 0.165, 0.0, 0.27, "flock", bevel_w=0.010 * s)
    # 头部
    B("head", (0.14, 0.13, 0.14), 0.215, 0.0, 0.335, "sheepface", bevel_w=0.010 * s)
    B("muzzle", (0.06, 0.10, 0.09), 0.30, 0.0, 0.305, "sheepface", bevel_w=0.008 * s)
    B("nose", (0.02, 0.045, 0.032), 0.333, 0.0, 0.315, "dark", bevel_w=0.002 * s)
    B("wool_cap", (0.15, 0.145, 0.06), 0.205, 0.0, 0.415, "flock", bevel_w=0.012 * s)
    B("wool_cap2", (0.075, 0.10, 0.05), 0.245, 0.0, 0.455, "flock", bevel_w=0.010 * s)
    for k, dy in enumerate((0.088, -0.088)):
        B("ear%d" % k, (0.055, 0.035, 0.05), 0.20, dy, 0.385, "sheepface", bevel_w=0.004 * s)
    for k, dy in enumerate((0.062, -0.062)):
        B("eye%d" % k, (0.012, 0.02, 0.024), 0.287, dy, 0.355, "dark", bevel_w=0.001 * s)
    # 四条方腿 + 蹄
    for k, (dx, dy) in enumerate(((0.11, 0.068), (0.11, -0.068), (-0.12, 0.068), (-0.12, -0.068))):
        B("leg%d" % k, (0.055, 0.055, 0.16), dx, dy, 0.080, "sheepleg", bevel_w=0.005 * s)
        B("hoof%d" % k, (0.060, 0.060, 0.032), dx, dy, 0.016, "dark", bevel_w=0.003 * s)


def build_pasture(ox=0.0, oy=0.0):
    z = slab("past", 0.96, 0.66, ox, oy, "grass")
    fx, fy, r = ox - 0.04, oy - 0.02, 0.40
    for (px, py) in ((-r, -r), (0, -r), (r, -r), (-r, 0), (r, 0)):
        add_box("past_post", (0.045, 0.045, 0.20), (fx + px, fy + py, z + 0.10), m="woodD", bevel_w=0.006)
    add_box("past_rail_f", (0.80, 0.03, 0.035), (fx, fy - r, z + 0.13), m="wood", bevel_w=0.006)
    add_box("past_rail_l", (0.03, 0.80, 0.035), (fx - r, fy, z + 0.13), m="wood", bevel_w=0.006)
    add_box("past_rail_r", (0.03, 0.80, 0.035), (fx + r, fy, z + 0.13), m="wood", bevel_w=0.006)
    sheep("past_sheep1", fx - 0.16, fy + 0.10, z, 0.52, 0.4)
    sheep("past_sheep2", fx + 0.14, fy - 0.06, z, 0.46, 2.6)
    hx, hy = ox + 0.30, oy + 0.20
    add_box("past_shed", (0.26, 0.20, 0.18), (hx, hy, z + 0.09), m="ivory", bevel_w=0.008)
    roof_hip("past_roof", hx, hy, z + 0.18, 0.34, 0.28, 0.15, "roofR", 0.06, up=0.03, bevel_w=0.006)
    add_box("past_door", (0.08, 0.02, 0.11), (hx, hy - 0.102, z + 0.06), m="dark", bevel_w=0.002)
    add_box("past_trough", (0.20, 0.11, 0.07), (ox - 0.30, oy - 0.25, z + 0.035), m="woodD", bevel_w=0.008)
    add_box("past_trough_w", (0.17, 0.08, 0.012), (ox - 0.30, oy - 0.25, z + 0.068), m="water", bevel_w=0.002)


# =====================================================================
#  Ⅶ 林场
# =====================================================================
def pine(name, x, y, z, s=1.0):
    add_cyl(name + "_trunk", 0.035 * s, 0.20 * s, (x, y, z + 0.10 * s), "bark", seg=8)
    add_cone(name + "_c1", 0.20 * s, 0.09 * s, 0.24 * s, (x, y, z + 0.28 * s), "pine", seg=12)
    add_cone(name + "_c2", 0.155 * s, 0.06 * s, 0.22 * s, (x, y, z + 0.43 * s), "pine", seg=12)
    add_cone(name + "_c3", 0.105 * s, 0.008 * s, 0.20 * s, (x, y, z + 0.57 * s), "pine", seg=12)


def build_lumber(ox=0.0, oy=0.0):
    z = slab("lum", 0.96, 0.66, ox, oy, "grass")
    pine("lum_pine1", ox - 0.34, oy + 0.18, z, 1.15)
    pine("lum_pine2", ox - 0.10, oy + 0.24, z, 0.85)
    pine("lum_pine3", ox + 0.36, oy + 0.24, z, 1.0)
    for i, (dx, dz) in enumerate(((-0.16, 0.06), (0.0, 0.06), (0.16, 0.06), (-0.08, 0.17), (0.08, 0.17))):
        add_cyl("lum_log%d" % i, 0.06, 0.42, (ox - 0.06 + dx, oy - 0.10, z + dz), "wood", seg=14, rot=(0, math.pi / 2, 0.15 if i % 2 else 0.0))
    for k, (px, py) in enumerate(((ox - 0.34, oy - 0.24), (ox + 0.30, oy - 0.20))):
        add_cyl("lum_stump%d" % k, 0.065, 0.10, (px, py, z + 0.05), "woodD", seg=12)
        add_cyl("lum_stumptop%d" % k, 0.058, 0.012, (px, py, z + 0.106), "wood", seg=12)
    add_box("lum_axe_h", (0.26, 0.022, 0.022), (ox - 0.30, oy + 0.02, z + 0.035), rot=(0, 0, 0.5), m="wood", bevel_w=0.004)
    add_box("lum_axe_head", (0.035, 0.10, 0.07), (ox - 0.30 - math.cos(0.5) * 0.12, oy + 0.02 - math.sin(0.5) * 0.12, z + 0.055), rot=(0, 0, 0.5), m="dark", bevel_w=0.006)


# =====================================================================
#  Ⅷ 堡垒
# =====================================================================
def build_fort(ox=0.0, oy=0.0):
    z = slab("fort", 0.96, 0.66, ox, oy)
    add_cyl("fort_base", 0.35, 0.10, (ox, oy, z + 0.05), "stoneD", seg=12)
    add_cyl("fort_tower", 0.215, 0.48, (ox, oy, z + 0.34), "stone", seg=14)
    add_cyl("fort_ring", 0.265, 0.07, (ox, oy, z + 0.615), "stoneD", seg=14)
    for k in range(8):
        a = TAU * k / 8 + 0.2
        add_box("fort_crenel%d" % k, (0.085, 0.075, 0.075), (ox + math.cos(a) * 0.235, oy + math.sin(a) * 0.235, z + 0.69), rot=(0, 0, a + math.pi / 2), m="stone", bevel_w=0.008)
    add_box("fort_door", (0.16, 0.03, 0.24), (ox, oy - 0.216, z + 0.12), m="dark", bevel_w=0.004)
    add_box("fort_door_l", (0.035, 0.03, 0.26), (ox - 0.10, oy - 0.22, z + 0.13), m="woodD", bevel_w=0.006)
    add_box("fort_door_r", (0.035, 0.03, 0.26), (ox + 0.10, oy - 0.22, z + 0.13), m="woodD", bevel_w=0.006)
    add_box("fort_door_t", (0.24, 0.035, 0.04), (ox, oy - 0.22, z + 0.27), m="woodD", bevel_w=0.006)
    for k, (dx, dy) in enumerate(((-0.14, -0.19), (0.14, -0.19), (0, 0.215))):
        add_box("fort_slit%d" % k, (0.03, 0.02, 0.12), (ox + dx, oy + dy, z + 0.42), m="dark", bevel_w=0.002)
    add_cyl("fort_torch", 0.02, 0.10, (ox + 0.24, oy - 0.19, z + 0.34), "woodD", seg=8)
    add_sphere("fort_flame", 0.035, (ox + 0.24, oy - 0.19, z + 0.415), "ember", seg=12, rings=8)
    add_pennant("fort_flag", ox, oy, z + 1.06, 0.34, 0.62)
    add_box("fort_step", (0.34, 0.10, 0.035), (ox, oy - 0.30, z + 0.0175), m="stoneD", bevel_w=0.006)


# =====================================================================
#  Ⅸ 冶铁场
# =====================================================================
def build_ironworks(ox=0.0, oy=0.0):
    z = slab("iw", 0.96, 0.68, ox, oy)
    add_box("iw_furnace", (0.36, 0.34, 0.36), (ox - 0.14, oy + 0.06, z + 0.18), m="stoneD", bevel_w=0.014)
    add_box("iw_chimney", (0.13, 0.13, 0.34), (ox - 0.14, oy + 0.10, z + 0.53), m="stone", bevel_w=0.01)
    add_box("iw_chim_cap", (0.17, 0.17, 0.04), (ox - 0.14, oy + 0.10, z + 0.72), m="stoneD", bevel_w=0.008)
    add_box("iw_ember", (0.16, 0.03, 0.13), (ox - 0.14, oy - 0.115, z + 0.12), m="ember", bevel_w=0.004)
    add_box("iw_ember_arch", (0.22, 0.04, 0.045), (ox - 0.14, oy - 0.115, z + 0.215), m="stone", bevel_w=0.006)
    add_box("iw_trough", (0.20, 0.14, 0.10), (ox + 0.24, oy + 0.12, z + 0.05), m="stoneD", bevel_w=0.008)
    add_box("iw_trough_m", (0.16, 0.10, 0.02), (ox + 0.24, oy + 0.12, z + 0.105), m="ember", bevel_w=0.002)
    add_box("iw_anvil_b", (0.16, 0.14, 0.05), (ox + 0.22, oy - 0.18, z + 0.025), m="woodD", bevel_w=0.006)
    add_box("iw_anvil", (0.10, 0.16, 0.10), (ox + 0.22, oy - 0.18, z + 0.10), m="dark", bevel_w=0.008)
    add_box("iw_anvil_top", (0.24, 0.11, 0.045), (ox + 0.22, oy - 0.18, z + 0.17), m="dark", bevel_w=0.008)
    add_box("iw_bellows", (0.20, 0.12, 0.05), (ox + 0.02, oy + 0.26, z + 0.08), m="leather", rot=(0, 0.18, 0), bevel_w=0.01)
    add_box("iw_bellows_b", (0.20, 0.03, 0.035), (ox + 0.02, oy + 0.325, z + 0.075), m="wood", bevel_w=0.006)
    add_sphere("iw_coal1", 0.08, (ox - 0.34, oy - 0.16, z + 0.06), "dark", ico=1, smooth=False, scale=(1.2, 1, 0.7))
    add_sphere("iw_coal2", 0.055, (ox - 0.24, oy - 0.24, z + 0.055), "dark", ico=1, smooth=False, scale=(1, 1, 0.7))
    add_sphere("iw_coal3", 0.05, (ox - 0.40, oy - 0.26, z + 0.05), "dark", ico=1, smooth=False)
    add_box("iw_hammer_h", (0.26, 0.02, 0.02), (ox - 0.02, oy - 0.26, z + 0.03), rot=(0, 0, 0.35), m="wood", bevel_w=0.004)
    add_box("iw_hammer_head", (0.07, 0.07, 0.06), (ox - 0.15, oy - 0.31, z + 0.035), rot=(0, 0, 0.35), m="dark", bevel_w=0.006)


# =====================================================================
#  Ⅹ 军马场（小马 + 马厩）
# =====================================================================
def toy_horse(name, x, y, z, s=1.0, ang=0.0, col="horse", tack=True, armor=False):
    """方块风小马（按 Minecraft 马的骨架：长条躯干、前倾颈、长条鼻下倾的头、平贴鬃毛片、垂尾、四条方腿），
    再加密：胸/臀收口、腹、鼻头/嘴线/鼻孔、眼+高光+眉、双耳带耳内、鬃毛片+4 撮+额发、笼头、
    鞍垫/肚带/镫（tack）、三段尾、股/腿/蹄、后蹄白袜。朝向 +X。"""
    ca, sa = math.cos(ang), math.sin(ang)
    def P(dx, dy):
        return (x + (dx * ca - dy * sa) * s, y + (dx * sa + dy * ca) * s)
    def B(nm, size, dx, dy, dz, m, ry=0.0, **kw):
        px, py = P(dx, dy)
        return add_box(name + "_" + nm, (size[0] * s, size[1] * s, size[2] * s), (px, py, z + dz * s), rot=(0, ry, ang), m=m, **kw)
    # 躯干
    B("body", (0.52, 0.20, 0.26), 0.0, 0, 0.565, col, bevel_w=0.014 * s)
    B("chest", (0.10, 0.21, 0.27), 0.245, 0, 0.56, col, bevel_w=0.012 * s)
    B("rump", (0.10, 0.19, 0.25), -0.245, 0, 0.56, col, bevel_w=0.012 * s)
    B("belly", (0.36, 0.175, 0.10), -0.01, 0, 0.455, col, bevel_w=0.011 * s)
    # 颈（前倾）+ 头（长条、鼻端朝前下）
    B("neck", (0.16, 0.14, 0.40), 0.27, 0, 0.77, col, ry=0.35, bevel_w=0.013 * s)
    B("head", (0.32, 0.13, 0.16), 0.43, 0, 0.895, col, ry=0.40, bevel_w=0.013 * s)
    B("muzzle", (0.082, 0.112, 0.122), 0.565, 0, 0.843, "muzzle", ry=0.40, bevel_w=0.009 * s)
    B("nose", (0.022, 0.095, 0.058), 0.607, 0, 0.825, "dark", ry=0.40, bevel_w=0.003 * s)
    B("mouth", (0.045, 0.085, 0.014), 0.583, 0, 0.795, "dark", ry=0.40, bevel_w=0.002 * s)
    for k, dy in enumerate((0.028, -0.028)):
        B("nostril%d" % k, (0.02, 0.022, 0.028), 0.596, dy, 0.867, "dark", ry=0.40, bevel_w=0.002 * s)
    for k, dy in enumerate((0.068, -0.068)):
        B("eye%d" % k, (0.038, 0.014, 0.046), 0.452, dy, 0.912, "dark", ry=0.40, bevel_w=0.001 * s)
        B("glint%d" % k, (0.014, 0.008, 0.014), 0.443, dy * 1.05, 0.926, "flock", ry=0.40, bevel_w=0.001 * s)
        B("brow%d" % k, (0.055, 0.022, 0.016), 0.455, dy, 0.948, "manehair", ry=0.40, bevel_w=0.003 * s)
        B("ear%d" % k, (0.036, 0.036, 0.085), 0.345, dy * 0.66, 1.005, col, ry=0.12, bevel_w=0.004 * s)
        B("earin%d" % k, (0.018, 0.016, 0.052), 0.351, dy * 0.66, 1.008, "sheepleg", ry=0.12, bevel_w=0.002 * s)
    # 鬃毛片 + 4 撮 + 额发
    dxm = -0.014 if armor else 0.0
    B("mane", (0.055, 0.16, 0.42), 0.205 + dxm, 0, 0.79, "manehair", ry=0.35, bevel_w=0.008 * s)
    for k, t in enumerate((-0.16, -0.05, 0.06, 0.17)):
        B("tuft%d" % k, (0.06, 0.175, 0.06), 0.205 + dxm + t * 0.343, 0, 0.79 + t * 0.939, "manehair", ry=0.35, bevel_w=0.006 * s)
    B("forelock", (0.085, 0.12, 0.05), 0.385, 0, 1.0, "manehair", ry=0.30, bevel_w=0.006 * s)
    # 笼头
    B("noseband", (0.03, 0.128, 0.128), 0.545, 0, 0.868, "leather", ry=0.40, bevel_w=0.004 * s)
    for k, dy in enumerate((0.068, -0.068)):
        B("cheekstrap%d" % k, (0.26, 0.022, 0.03), 0.45, dy, 0.868, "leather", ry=0.40, bevel_w=0.003 * s)
    if armor:
        # 马铠（整片甲壳，不再是零碎贴片）：钢色甲壳包住躯干/胸/臀/颈，金边收口；
        # 头部用额甲 + 鼻梁条（不遮眼、不遮嘴），鬃毛留在甲外
        B("arm_body", (0.56, 0.218, 0.305), 0.0, 0, 0.565, "steelD", bevel_w=0.016 * s)
        B("arm_body_trim", (0.565, 0.222, 0.028), 0.0, 0, 0.428, "gold", bevel_w=0.006 * s)
        B("arm_chest", (0.085, 0.226, 0.31), 0.283, 0, 0.56, "steelD", bevel_w=0.014 * s)
        B("arm_rump", (0.085, 0.208, 0.285), -0.283, 0, 0.56, "steelD", bevel_w=0.014 * s)
        B("arm_neck", (0.178, 0.16, 0.42), 0.27, 0, 0.77, "steelD", ry=0.35, bevel_w=0.014 * s)
        B("arm_neck_trim", (0.182, 0.164, 0.026), 0.264, 0, 0.583, "gold", ry=0.35, bevel_w=0.006 * s)
        B("arm_brow", (0.20, 0.142, 0.032), 0.44, 0, 0.972, "steelD", ry=0.40, bevel_w=0.008 * s)
        B("arm_brow_trim", (0.024, 0.146, 0.034), 0.532, 0, 0.932, "gold", ry=0.40, bevel_w=0.004 * s)
        B("arm_nose", (0.14, 0.045, 0.03), 0.53, 0, 0.902, "steelD", ry=0.40, bevel_w=0.006 * s)
    if tack:
        B("saddlepad", (0.26, 0.224 if armor else 0.215, 0.05), 0.0, 0, 0.748 if armor else 0.715, "faction", bevel_w=0.008 * s)
        if not armor:
            B("girth", (0.05, 0.21, 0.27), -0.02, 0, 0.56, "leather", bevel_w=0.008 * s)
        for k, dy in enumerate((0.118 if armor else 0.105, -0.118 if armor else -0.105)):
            B("stirrupS%d" % k, (0.022, 0.016, 0.22), -0.02, dy, 0.47, "leather", bevel_w=0.004 * s)
            B("stirrup%d" % k, (0.034, 0.022, 0.045), -0.02, dy, 0.345, "gold", bevel_w=0.004 * s)
    # 尾
    B("dock", (0.06, 0.09, 0.16), -0.29, 0, 0.52, "manehair", ry=0.2, bevel_w=0.008 * s)
    B("tail", (0.06, 0.085, 0.32), -0.315, 0, 0.385, "manehair", ry=0.22, bevel_w=0.008 * s)
    B("tail_tip", (0.055, 0.075, 0.14), -0.345, 0, 0.21, "manehair", ry=0.12, bevel_w=0.008 * s)
    # 腿
    for k, (dx, dy) in enumerate(((0.17, 0.078), (0.17, -0.078), (-0.18, 0.078), (-0.18, -0.078))):
        B("thigh%d" % k, (0.10, 0.086, 0.20), dx, dy, 0.46, col, bevel_w=0.01 * s)
        B("leg%d" % k, (0.064, 0.064, 0.34), dx, dy, 0.20, col, bevel_w=0.008 * s)
        B("hoof%d" % k, (0.08, 0.08, 0.06), dx, dy, 0.03, "dark", bevel_w=0.004 * s)
        if k == 2:
            B("sock%d" % k, (0.068, 0.068, 0.10), dx, dy, 0.12, "flock", bevel_w=0.004 * s)


def build_horsefarm(ox=0.0, oy=0.0):
    z = slab("hf", 0.98, 0.72, ox, oy, "grass")
    hx, hy = ox - 0.24, oy + 0.22
    add_box("hf_stable", (0.36, 0.22, 0.20), (hx, hy, z + 0.10), m="wood", bevel_w=0.008)
    add_box("hf_stable_front", (0.30, 0.02, 0.14), (hx, hy - 0.115, z + 0.07), m="dark", bevel_w=0.002)
    roof_hip("hf_roof", hx, hy, z + 0.20, 0.44, 0.30, 0.15, "roofR", 0.09, up=0.03, bevel_w=0.006)
    for k in (-1, 1):
        add_box("hf_stall_side", (0.03, 0.03, 0.20), (hx + k * 0.19, hy - 0.14, z + 0.10), m="woodD", bevel_w=0.004)
    r = 0.44
    for (px, py) in ((-r, -r * 0.50), (-r * 0.32, -r * 0.95), (r * 0.32, -r * 0.95), (r, -r * 0.50), (r, r * 0.22)):
        add_box("hf_post", (0.045, 0.045, 0.19), (ox + px, oy + py, z + 0.095), m="woodD", bevel_w=0.006)
    add_box("hf_rail_f", (0.72, 0.03, 0.035), (ox, oy - r * 0.95, z + 0.125), m="wood", bevel_w=0.006)
    add_box("hf_rail_r", (0.03, 0.32, 0.035), (ox + r, oy - 0.06, z + 0.125), m="wood", bevel_w=0.006)
    toy_horse("hf_horse", ox - 0.16, oy - 0.12, z, 0.30, 0.12, tack=True, armor=True)
    add_cyl("hf_hay1", 0.080, 0.22, (ox - 0.36, oy + 0.02, z + 0.080), "straw", seg=14, rot=(0, math.pi / 2, 0.4))
    add_box("hf_trough", (0.20, 0.11, 0.07), (ox + 0.30, oy - 0.30, z + 0.035), m="woodD", bevel_w=0.008)
    add_box("hf_trough_w", (0.16, 0.08, 0.012), (ox + 0.30, oy - 0.30, z + 0.068), m="water", bevel_w=0.002)
    # 兵器架：两柱两横 + 三支长矛 + 圆盾 + 军旗
    rx, ry = ox + 0.30, oy + 0.20
    for k in (-1, 1):
        add_box("hf_rack_post", (0.045, 0.045, 0.46), (rx + k * 0.15, ry, z + 0.23), m="woodD", bevel_w=0.006)
    for kz in (0.16, 0.38):
        add_box("hf_rack_bar", (0.34, 0.04, 0.04), (rx, ry, z + kz), m="wood", bevel_w=0.006)
    for k, dx in enumerate((-0.08, 0.0, 0.08)):
        add_cyl("hf_spear_shaft%d" % k, 0.011, 0.52, (rx + dx, ry - 0.03, z + 0.34), "woodD", seg=8)
        add_cone("hf_spear_head%d" % k, 0.024, 0.002, 0.10, (rx + dx, ry - 0.03, z + 0.65), "steel", seg=8)
    add_cyl("hf_shield", 0.115, 0.03, (rx, ry - 0.10, z + 0.17), "wood", seg=18, rot=(math.radians(78), 0, 0.0))
    add_sphere("hf_shield_boss", 0.03, (rx, ry - 0.128, z + 0.185), "gold", seg=12, rings=8, scale=(1, 0.6, 1))
    add_pennant("hf_flag", rx - 0.15, ry + 0.02, z + 0.76, 0.30, 0.5)


# =====================================================================
#  Ⅺ 盐井
# =====================================================================
def build_saltwell(ox=0.0, oy=0.0):
    z = slab("sw", 0.96, 0.68, ox, oy)
    wx, wy = ox - 0.12, oy + 0.04
    add_cyl("sw_well", 0.17, 0.14, (wx, wy, z + 0.07), "stone", seg=16)
    add_cyl("sw_hole", 0.115, 0.012, (wx, wy, z + 0.142), "dark", seg=16)
    for k in (-1, 1):
        add_box("sw_post", (0.055, 0.055, 0.50), (wx + k * 0.22, wy, z + 0.25), m="wood", bevel_w=0.008)
    add_box("sw_beam", (0.56, 0.06, 0.06), (wx, wy, z + 0.52), m="woodD", bevel_w=0.008)
    add_box("sw_braceL", (0.03, 0.03, 0.20), (wx - 0.18, wy, z + 0.44), rot=(0, -0.6, 0), m="woodD", bevel_w=0.005)
    add_box("sw_braceR", (0.03, 0.03, 0.20), (wx + 0.18, wy, z + 0.44), rot=(0, 0.6, 0), m="woodD", bevel_w=0.005)
    add_cyl("sw_windlass", 0.04, 0.40, (wx, wy, z + 0.44), "woodD", seg=12, rot=(0, math.pi / 2, 0))
    add_box("sw_crank", (0.04, 0.16, 0.04), (wx + 0.22, wy, z + 0.405), m="dark", bevel_w=0.005)
    add_cyl("sw_rope", 0.012, 0.26, (wx, wy, z + 0.30), "dark", seg=8)
    add_cyl("sw_bucket", 0.062, 0.11, (wx, wy, z + 0.16), "wood", seg=14)
    add_cyl("sw_bucket_rim", 0.066, 0.018, (wx, wy, z + 0.218), "stoneD", seg=14)
    for k, (dx, dy) in enumerate(((0.30, 0.16), (0.34, 0.0), (0.20, -0.22))):
        sack("sw_sack%d" % k, ox + dx, oy + dy, z, 0.85, "salt")
    add_box("sw_pan", (0.30, 0.20, 0.035), (ox + 0.28, oy + 0.26, z + 0.0175), m="woodD", bevel_w=0.006)
    add_box("sw_pan_salt", (0.25, 0.15, 0.02), (ox + 0.28, oy + 0.26, z + 0.045), m="salt", bevel_w=0.006)


# =====================================================================
#  Ⅻ 官仓
# =====================================================================
def build_granary(ox=0.0, oy=0.0):
    z = slab("gr", 0.98, 0.68, ox, oy)
    for k, (dx, dy, s) in enumerate(((-0.26, 0.10, 1.0), (0.08, 0.14, 0.92))):
        gx, gy = ox + dx, oy + dy
        add_cyl("gr_silo%d" % k, 0.19 * s, 0.30 * s, (gx, gy, z + 0.15 * s), "ivory", seg=16)
        add_cyl("gr_band%d" % k, 0.196 * s, 0.03 * s, (gx, gy, z + 0.24 * s), "woodD", seg=16)
        add_cyl("gr_rim%d" % k, 0.20 * s, 0.04 * s, (gx, gy, z + 0.31 * s), "woodD", seg=16)
        add_cone("gr_roof%d" % k, 0.225 * s, 0.01, 0.17 * s, (gx, gy, z + 0.415 * s), "straw", seg=16)
        add_box("gr_door%d" % k, (0.09 * s, 0.02, 0.11 * s), (gx, gy - 0.19 * s, z + 0.055 * s), m="dark", bevel_w=0.002)
    for k, (dx, dy) in enumerate(((0.32, -0.14), (0.18, -0.26), (0.36, 0.04))):
        sack("gr_sack%d" % k, ox + dx, oy + dy, z, 0.76, "straw")
    add_box("gr_barn", (0.30, 0.20, 0.22), (ox - 0.02, oy - 0.20, z + 0.11), m="ivory", bevel_w=0.008)
    roof_hip("gr_barn_roof", ox - 0.02, oy - 0.20, z + 0.22, 0.38, 0.28, 0.14, "roofR", 0.07, up=0.03, bevel_w=0.006)
    add_box("gr_barn_door", (0.09, 0.02, 0.15), (ox - 0.02, oy - 0.302, z + 0.075), m="dark", bevel_w=0.002)
    add_pennant("gr_flag", ox + 0.08, oy + 0.14, z + 0.78, 0.40, 0.5)


# =====================================================================
#  ⅩⅢ 渡口
# =====================================================================
def build_ford(ox=0.0, oy=0.0):
    add_box("ford_water", (1.0, 0.62, 0.03), (ox, oy, 0.015), m="water", bevel_w=0.008)
    z = 0.03
    for k in range(5):
        add_box("ford_plank%d" % k, (0.26, 0.11, 0.035), (ox - 0.16, oy - 0.26 + k * 0.13, z + 0.055), m="wood", bevel_w=0.008)
    for py in (-0.22, 0.22):
        for px in (-0.26, -0.06):
            add_cyl("ford_pile", 0.035, 0.26, (ox + px, oy + py, z + 0.07), "woodD", seg=10)
    bx, by = ox + 0.28, oy - 0.02
    add_box("ford_boat_bottom", (0.34, 0.14, 0.035), (bx, by, z + 0.045), m="woodD", bevel_w=0.008)
    add_box("ford_boat_s1", (0.33, 0.02, 0.10), (bx, by - 0.07, z + 0.09), rot=(0.25, 0, 0), m="wood", bevel_w=0.006)
    add_box("ford_boat_s2", (0.33, 0.02, 0.10), (bx, by + 0.07, z + 0.09), rot=(-0.25, 0, 0), m="wood", bevel_w=0.006)
    add_box("ford_bench", (0.26, 0.08, 0.02), (bx, by, z + 0.12), m="woodD", bevel_w=0.004)
    add_cyl("ford_oar", 0.012, 0.36, (bx + 0.06, by + 0.16, z + 0.14), "wood", seg=8, rot=(0.9, 0.4, 0.3))
    for sy in (-1, 1):
        add_cyl("ford_moor", 0.03, 0.16, (ox + 0.46, oy + sy * 0.20, z + 0.08), "woodD", seg=10)
    for k in range(4):
        add_cyl("ford_reed%d" % k, 0.008, 0.22, (ox - 0.44 + k * 0.02, oy + 0.26 - k * 0.03, z + 0.11), "grassD", seg=6)


# =====================================================================
#  ⅩⅣ 牧马地（资源）
# =====================================================================
def build_horse(ox=0.0, oy=0.0):
    """牧马地（资源）：两匹野马（一深棕小马 + 一匹更大的栗色新马）、水塘、残栏、草丛、石块；没有建筑、没有鞍具。"""
    z = slab("hr", 0.98, 0.68, ox, oy, "grass")
    add_box("hr_pond", (0.28, 0.21, 0.022), (ox + 0.28, oy + 0.17, z + 0.012), m="water", bevel_w=0.008)
    for (px, py, sx_, sy_) in ((0.13, 0.17, 0.03, 0.23), (0.43, 0.17, 0.03, 0.23), (0.28, 0.055, 0.32, 0.03), (0.28, 0.285, 0.32, 0.03)):
        add_box("hr_pond_rim", (sx_, sy_, 0.035), (ox + px, oy + py, z + 0.02), m="stoneD", bevel_w=0.006)
    add_box("hr_fpost1", (0.05, 0.05, 0.22), (ox - 0.38, oy - 0.18, z + 0.11), m="woodD", bevel_w=0.006)
    add_box("hr_fpost2", (0.05, 0.05, 0.22), (ox + 0.06, oy - 0.25, z + 0.11), m="woodD", bevel_w=0.006)
    add_box("hr_frail", (0.46, 0.035, 0.04), (ox - 0.16, oy - 0.215, z + 0.16), rot=(0, 0, 0.15), m="wood", bevel_w=0.006)
    for k, (dx, dy) in enumerate(((-0.10, 0.31), (0.14, 0.33), (-0.42, 0.0), (0.42, -0.18), (0.30, 0.37), (-0.20, 0.34), (0.44, 0.06), (0.20, -0.34))):
        add_cone("hr_grass%d" % k, 0.045, 0.004, 0.13, (ox + dx, oy + dy, z + 0.065), "pine", seg=7)
    add_sphere("hr_rock1", 0.06, (ox - 0.42, oy + 0.30, z + 0.04), "grey", ico=1, smooth=False, scale=(1.2, 1.0, 0.7))
    add_sphere("hr_rock2", 0.05, (ox - 0.46, oy + 0.18, z + 0.035), "grey2", ico=1, smooth=False, scale=(1.1, 1.0, 0.7))
    add_sphere("hr_rock3", 0.05, (ox + 0.38, oy - 0.30, z + 0.035), "grey", ico=1, smooth=False, scale=(1.2, 0.9, 0.7))
    # 野马：一匹深棕小马 + 一匹更大的栗色新马，都无鞍
    toy_horse("hr_horse1", ox - 0.28, oy + 0.16, z, 0.30, 0.60, col="horse2", tack=False)
    toy_horse("hr_horse2", ox + 0.04, oy - 0.08, z, 0.38, -0.75, col="horse3", tack=False)


# =====================================================================
#  ⅩⅤ 盐场（资源）
# =====================================================================
def build_salt(ox=0.0, oy=0.0):
    z = slab("st", 0.96, 0.68, ox, oy)
    for k in range(4):
        px = ox + (-0.25 if k % 2 == 0 else 0.05)
        py = oy + (-0.18 if k < 2 else 0.12)
        add_box("st_rim%d" % k, (0.36, 0.05, 0.26), (px, py, z + 0.025), m="stoneD", bevel_w=0.008)
        add_box("st_salt%d" % k, (0.30, 0.03, 0.20), (px, py, z + 0.045), m="salt", bevel_w=0.006)
        add_box("st_div%d" % k, (0.02, 0.04, 0.22), (px + 0.17, py, z + 0.03), m="wood", bevel_w=0.002)
    add_cone("st_pile1", 0.15, 0.03, 0.20, (ox + 0.34, oy + 0.20, z + 0.10), "salt", seg=14)
    add_cone("st_pile2", 0.10, 0.02, 0.14, (ox + 0.22, oy + 0.25, z + 0.07), "salt", seg=12)
    add_box("st_rake_h", (0.34, 0.022, 0.022), (ox + 0.26, oy - 0.22, z + 0.035), rot=(0, 0, 0.6), m="wood", bevel_w=0.004)
    rx = ox + 0.26 + math.cos(0.6) * 0.16
    ry = oy - 0.22 + math.sin(0.6) * 0.16
    add_box("st_rake_bar", (0.05, 0.16, 0.022), (rx, ry, z + 0.035), rot=(0, 0, 0.6), m="woodD", bevel_w=0.004)
    for k in (-1, 0, 1):
        add_box("st_rake_t%d" % k, (0.016, 0.016, 0.05), (rx + k * 0.035, ry, z + 0.02), m="woodD", bevel_w=0.002)


# =====================================================================
#  ⅩⅥ 粮仓之地（资源）
# =====================================================================
def build_grain(ox=0.0, oy=0.0):
    z = slab("gn", 0.96, 0.66, ox, oy, "soil")
    for k, (dx, dy, s) in enumerate(((-0.26, 0.10, 1.0), (0.02, 0.16, 0.9), (0.28, 0.06, 0.8))):
        add_cyl("gn_rick%d" % k, 0.150 * s, 0.15 * s, (ox + dx, oy + dy, z + 0.075 * s), "strawD", seg=14)
        add_cyl("gn_rick_body%d" % k, 0.158 * s, 0.12 * s, (ox + dx, oy + dy, z + 0.21 * s), "straw", seg=14)
        add_cone("gn_rick_top%d" % k, 0.170 * s, 0.015, 0.20 * s, (ox + dx, oy + dy, z + 0.37 * s), "straw", seg=14)
        add_cyl("gn_rick_band%d" % k, 0.163 * s, 0.025 * s, (ox + dx, oy + dy, z + 0.21 * s), "faction", seg=14)
    cx, cy = ox - 0.16, oy - 0.24
    add_box("gn_cart_box", (0.26, 0.20, 0.10), (cx, cy, z + 0.12), m="wood", bevel_w=0.008)
    add_box("gn_cart_load", (0.22, 0.16, 0.06), (cx, cy, z + 0.19), m="straw", bevel_w=0.01)
    add_cyl("gn_cart_wheel", 0.08, 0.03, (cx + 0.16, cy, z + 0.08), "woodD", seg=14, rot=(0, math.pi / 2, 0))
    for k in (-1, 1):
        add_box("gn_cart_handle%d" % k, (0.26, 0.025, 0.025), (cx - 0.24, cy + k * 0.07, z + 0.14), rot=(0, -0.25, 0), m="woodD", bevel_w=0.004)


# =====================================================================
#  ⅩⅦ 文脉之地（资源）
# =====================================================================
def build_scholar(ox=0.0, oy=0.0):
    z = slab("sc", 0.96, 0.68, ox, oy)
    add_box("sc_terrace", (0.62, 0.46, 0.07), (ox, oy - 0.04, z + 0.035), m="stone", bevel_w=0.012)
    tz = z + 0.07
    for sx in (-1, 1):
        for sy in (-1, 1):
            add_cyl("sc_col", 0.028, 0.46, (ox + sx * 0.24, oy - 0.04 + sy * 0.17, tz + 0.23), "woodD", seg=14)
    add_box("sc_beam", (0.58, 0.42, 0.05), (ox, oy - 0.04, tz + 0.475), m="woodD", bevel_w=0.008)
    for sx in (-1, 1):
        add_box("sc_rail_side", (0.03, 0.36, 0.03), (ox + sx * 0.295, oy - 0.04, tz + 0.16), m="wood", bevel_w=0.006)
    for k in (-1, 0, 1):
        add_box("sc_rail_post", (0.035, 0.035, 0.20), (ox + k * 0.26, oy + 0.17, tz + 0.10), m="woodD", bevel_w=0.006)
    add_box("sc_rail_back", (0.56, 0.03, 0.03), (ox, oy + 0.17, tz + 0.16), m="wood", bevel_w=0.006)
    roof_hip("sc_roof", ox, oy - 0.04, tz + 0.50, 0.78, 0.60, 0.21, "tile2", 0.20, up=0.06, bevel_w=0.006)
    add_box("sc_ridge", (0.42, 0.045, 0.045), (ox, oy - 0.04, tz + 0.72), m="gold", bevel_w=0.008)
    for sx in (-1, 1):
        add_sphere("sc_ridge_end", 0.026, (ox + sx * 0.21, oy - 0.04, tz + 0.75), "gold", seg=14, rings=8)
    for k, sx in enumerate((-1, 1)):
        px, py = ox + sx * 0.30, oy - 0.305
        add_box("sc_stele_base%d" % k, (0.16, 0.10, 0.04), (px, py, z + 0.02), m="stoneD", bevel_w=0.008)
        add_box("sc_stele%d" % k, (0.12, 0.035, 0.24), (px, py, z + 0.16), m="stone", bevel_w=0.008)
        add_box("sc_stele_ins%d" % k, (0.06, 0.012, 0.16), (px, py - 0.024, z + 0.17), m="gold", bevel_w=0.003)
    px, py = ox + 0.38, oy - 0.30
    add_cyl("sc_lamp_base", 0.05, 0.06, (px, py, z + 0.03), "stone", seg=10)
    add_box("sc_lamp_post", (0.05, 0.05, 0.22), (px, py, z + 0.17), m="stoneD", bevel_w=0.006)
    add_box("sc_lamp_box", (0.11, 0.11, 0.11), (px, py, z + 0.31), m="stone", bevel_w=0.008)
    add_box("sc_lamp_glow", (0.06, 0.06, 0.06), (px, py, z + 0.31), m="lantern", bevel_w=0.004)
    add_cone("sc_lamp_roof", 0.10, 0.02, 0.08, (px, py, z + 0.41), "tile", seg=4)
    pine("sc_pine", ox - 0.40, oy + 0.25, z, 0.8)



MODELS = [
    ("farm", "农田", build_farm),
    ("pasture", "牧场", build_pasture),
    ("lumber", "林场", build_lumber),
    ("mine", "矿场", build_mine),
    ("fort", "堡垒", build_fort),
    ("ironworks", "冶铁场", build_ironworks),
    ("horsefarm", "军马场", build_horsefarm),
    ("saltwell", "盐井", build_saltwell),
    ("stategranary", "官仓", build_granary),
    ("shuyuan", "书院", build_shuyuan),
    ("pass", "关隘", build_pass),
    ("ford", "渡口", build_ford),
    ("iron", "铁矿", build_iron),
    ("horse", "牧马地", build_horse),
    ("salt", "盐场", build_salt),
    ("grain", "粮仓之地", build_grain),
    ("scholar", "文脉之地", build_scholar),
]


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _MATS.clear()


def setup_render(w=960, h=780):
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
        add_cam((0.0, 0.0, 0.42), (1.9, -2.7, 1.75), 2.0)
        sc.render.filepath = os.path.join(OUT, "props_%s.png" % key)
        bpy.ops.render.render(write_still=True)
        print("[PROPS] rendered", key, label)

    groups = (("improvements", MODELS[:10], 5), ("resources", MODELS[10:], 4))
    for tag, subset, per in groups:
        reset()
        rows = (len(subset) + per - 1) // per
        for i, (key, label, fn) in enumerate(subset):
            r = i // per
            c = i % per
            n_in_row = per if (i + per < len(subset)) or (len(subset) % per == 0) else len(subset) % per
            ox = (c - (n_in_row - 1) / 2.0) * 1.26
            oy = ((0.86 if r == 0 else -0.86) if rows > 1 else 0.0)
            fn(ox, oy)
        fix_normals_all()
        if rows == 1:
            sc = setup_render(1900, 720)
            add_ground()
            add_cam((0.0, 0.0, 0.38), (1.1, -9.2, 3.4), 7.2)
        else:
            sc = setup_render(1900, 1150)
            add_ground()
            add_cam((0.0, 0.0, 0.35), (2.4, -11.5, 6.2), 8.6)
        sc.render.filepath = os.path.join(OUT, "props_%s.png" % tag)
        bpy.ops.render.render(write_still=True)
        print("[PROPS] lineup", tag)


render_models()
