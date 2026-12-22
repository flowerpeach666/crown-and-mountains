# -*- coding: utf-8 -*-
"""奇观建模公共库（Blender 4.5 LTS，Workbench 预览）。
给 wonders/w_<key>.py 用：from wonder_lib import *
坐标：x 右、y 前（-y 朝镜头）、z 上；地面 z=0；模型脚踩 z=0；正面朝 -y。
尺寸：脚在 ±0.60 以内；高度 0.5~1.1。
风格：暖米色 ivory + 赤陶 roofT + 石材 stone/stoneD + 金 gold 点缀 + 少量蓝釉 holy。
"""
import bpy, bmesh, math, os
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
SHOTDIR = os.path.join(os.path.dirname(HERE), "shots", "wonders2")
TAU = math.pi * 2

PAL = {
    "ivory":   ("#e6d8bd", 0.75, 0.0),
    "ivoryD":  ("#cfc0a0", 0.82, 0.0),
    "ivoryL":  ("#f2e8d2", 0.72, 0.0),
    "wood":    ("#7a5c38", 0.80, 0.0),
    "woodD":   ("#5c4328", 0.85, 0.0),
    "stone":   ("#b7ad98", 0.85, 0.0),
    "stoneD":  ("#8d8472", 0.90, 0.0),
    "stoneL":  ("#d2cab7", 0.85, 0.0),
    "dark":    ("#3b352c", 0.90, 0.0),
    "tile":    ("#49697b", 0.65, 0.0),
    "tile2":   ("#587b8c", 0.60, 0.0),
    "gold":    ("#c9a25a", 0.35, 0.80),
    "goldD":   ("#9c7a42", 0.42, 0.70),
    "rust":    ("#9b5b42", 0.80, 0.25),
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
    "grass":   ("#7f9860", 0.92, 0.0),
    "red":     ("#b5483c", 0.70, 0.0),
    "blue":    ("#3f6f9a", 0.70, 0.0),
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


def _bevel_bm(bm, width, seg=2):
    if width <= 0:
        return
    bm.normal_update()
    edges = []
    for e in bm.edges:
        if len(e.link_faces) == 2:
            try:
                if e.calc_face_angle(0.0) > math.radians(40):
                    edges.append(e)
            except Exception:
                pass
    if edges:
        try:
            bmesh.ops.bevel(bm, geom=edges, offset=width, offset_type='OFFSET', segments=seg, profile=0.5, affect='EDGES', clamp_overlap=True)
        except Exception:
            pass


def bevel(ob, width, seg=2):
    """直接 bmesh 倒角（不挂修改器）。"""
    if width > 0 and ob.type == "MESH":
        me = ob.data
        bm = bmesh.new()
        bm.from_mesh(me)
        _bevel_bm(bm, width, seg)
        bm.to_mesh(me)
        bm.free()
        me.update()


def _obj(name, verts, faces, m, loc=(0, 0, 0), rot=(0, 0, 0), smooth=False, bevel_w=0.0, seg=2):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    if bevel_w > 0:
        bm = bmesh.new()
        bm.from_mesh(me)
        _bevel_bm(bm, bevel_w, seg)
        bm.to_mesh(me)
        bm.free()
        me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    ob.location = loc
    ob.rotation_euler = rot
    me.materials.append(mat(m))
    if smooth:
        for po in me.polygons:
            po.use_smooth = True
        try:
            me.set_sharp_from_angle(angle=math.radians(40))
        except Exception:
            pass
    return ob


_BOX_V = [(-.5, -.5, -.5), (.5, -.5, -.5), (.5, .5, -.5), (-.5, .5, -.5),
          (-.5, -.5, .5), (.5, -.5, .5), (.5, .5, .5), (-.5, .5, .5)]
_BOX_F = [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]


def box(name, size, loc, rot=(0, 0, 0), m="wood", bevel_w=0.010, seg=2):
    v = [(x * size[0], y * size[1], z * size[2]) for (x, y, z) in _BOX_V]
    return _obj(name, v, list(_BOX_F), m, loc, rot, False, bevel_w, seg)


def _cone_vf(r1, r2, h, seg):
    verts = []
    faces = []
    for zz, rr in ((-h / 2.0, r1), (h / 2.0, r2)):
        for k in range(seg):
            th = TAU * k / seg
            verts.append((rr * math.cos(th), rr * math.sin(th), zz))
    for k in range(seg):
        j = (k + 1) % seg
        faces.append((k, j, seg + j, seg + k))
    cb = len(verts)
    verts.append((0.0, 0.0, -h / 2.0))
    ct = len(verts)
    verts.append((0.0, 0.0, h / 2.0))
    for k in range(seg):
        j = (k + 1) % seg
        faces.append((cb, j, k))
        faces.append((ct, seg + k, seg + j))
    return verts, faces


def cyl(name, r, h, loc, m, seg=24, rot=(0, 0, 0), smooth=True, bevel_w=0.0):
    v, f = _cone_vf(r, r, h, seg)
    return _obj(name, v, f, m, loc, rot, smooth, bevel_w, 2)


def cone(name, r1, r2, h, loc, m, seg=16, rot=(0, 0, 0), smooth=True):
    v, f = _cone_vf(r1, r2, h, seg)
    return _obj(name, v, f, m, loc, rot, smooth, 0.0, 2)


def _uv_vf(seg, rings, r):
    verts = [(0.0, 0.0, r)]
    faces = []
    for i in range(1, rings):
        ph = math.pi * i / rings
        zz = r * math.cos(ph)
        rr = r * math.sin(ph)
        for k in range(seg):
            th = TAU * k / seg
            verts.append((rr * math.cos(th), rr * math.sin(th), zz))
    verts.append((0.0, 0.0, -r))
    for k in range(seg):
        j = (k + 1) % seg
        faces.append((0, 1 + k, 1 + j))
    for i in range(rings - 2):
        a0 = 1 + i * seg
        a1 = a0 + seg
        for k in range(seg):
            j = (k + 1) % seg
            faces.append((a0 + k, a1 + k, a1 + j, a0 + j))
    last = 1 + (rings - 2) * seg
    b = len(verts) - 1
    for k in range(seg):
        j = (k + 1) % seg
        faces.append((b, last + j, last + k))
    return verts, faces


def sphere(name, r, loc, m, scale=(1, 1, 1), seg=24, rings=16, smooth=True, ico=None, rot=(0, 0, 0)):
    if ico:
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=ico, radius=1.0)
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        bm.free()
        for v in me.vertices:
            v.co.x *= r * scale[0]
            v.co.y *= r * scale[1]
            v.co.z *= r * scale[2]
        me.update()
        ob = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(ob)
        ob.location = loc
        ob.rotation_euler = rot
        me.materials.append(mat(m))
        if smooth:
            for po in me.polygons:
                po.use_smooth = True
        return ob
    v, f = _uv_vf(seg, rings, r)
    v = [(x * scale[0], y * scale[1], z * scale[2]) for (x, y, z) in v]
    return _obj(name, v, f, m, loc, rot, smooth, 0.0, 2)


def torus(name, R, r, loc, rot=(0, 0, 0), m="gold", maj=24, minr=10):
    verts = []
    faces = []
    for i in range(maj):
        a_ = TAU * i / maj
        ca, sa = math.cos(a_), math.sin(a_)
        for k in range(minr):
            b_ = TAU * k / minr
            rr = R + r * math.cos(b_)
            verts.append((rr * ca, rr * sa, r * math.sin(b_)))
    for i in range(maj):
        i2 = (i + 1) % maj
        for k in range(minr):
            k2 = (k + 1) % minr
            faces.append((i * minr + k, i2 * minr + k, i2 * minr + k2, i * minr + k2))
    return _obj(name, verts, faces, m, loc, rot, True, 0.0, 2)


def mesh(name, verts, faces, m, smooth=False, bevel_w=0.0):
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


def lathe(name, profile, m, center, seg=32, smooth=True, mod=None):
    """profile [(r,z),...]，绕 z 轴旋转；mod(theta,z)->半径系数（可做凹槽/褶皱）。"""
    verts = []
    faces = []
    n = len(profile)
    for (r, zz) in profile:
        for k in range(seg):
            th = TAU * k / seg
            rr = r if mod is None else r * mod(th, zz)
            verts.append((center[0] + rr * math.cos(th), center[1] + rr * math.sin(th), center[2] + zz))
    for i in range(n - 1):
        for k in range(seg):
            a_ = i * seg + k
            b_ = i * seg + (k + 1) % seg
            faces.append((a_, b_, b_ + seg, a_ + seg))
    faces.append(tuple(range(seg - 1, -1, -1)))
    faces.append(tuple((n - 1) * seg + k for k in range(seg)))
    return mesh(name, verts, faces, m, smooth=smooth)


def roof_hip(name, cx, cy, z0, w, d, h, m, ridge_half, up=0.06, bevel_w=0.006, ridge=True, ridge_m="gold", finial=True, eave_m=None):
    """四坡屋顶（檐口略低、四角上翘），可加屋脊/正吻/檐口瓦当。"""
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
    ob = mesh(name + "_roof", verts, faces, m, smooth=False, bevel_w=bevel_w)
    if ridge:
        box(name + "_ridge", (ridge_half * 2 + 0.05, 0.036, 0.034), (cx, cy, zt + 0.012), m=ridge_m, bevel_w=0.008)
        if finial:
            for sx in (-1, 1):
                sphere(name + "_ridge_end", 0.022, (cx + sx * (ridge_half + 0.02), cy, zt + 0.036), ridge_m, ico=1)
    if eave_m:
        # 檐口滴水（前一排瓦当）
        nb = max(3, int(w / 0.070))
        for k in range(nb):
            xx = cx - w / 2.0 + (k + 0.5) * w / nb
            cyl(name + "_tile", 0.016, 0.012, (xx, cy - d / 2.0 - 0.002, z0 + 0.004), eave_m, seg=10, rot=(math.pi / 2, 0, 0))
    return ob


def roof_gable(name, cx, cy, z0, w, d, h, m, rot=0.0, over=0.03, bevel_w=0.005, ridge_m=None):
    """双坡悬山屋顶（长边沿 x，屋脊沿 x）。"""
    hw, hd = w / 2.0 + over, d / 2.0 + over
    verts = [(-hw, -hd, 0), (hw, -hd, 0), (hw, hd, 0), (-hw, hd, 0), (-hw, 0, h), (hw, 0, h)]
    faces = [(0, 1, 5, 4), (3, 4, 5, 2), (0, 3, 2, 1)]
    cs, sn = math.cos(rot), math.sin(rot)
    vv = [(cx + v[0] * cs - v[1] * sn, cy + v[0] * sn + v[1] * cs, z0 + v[2]) for v in verts]
    ob = mesh(name, vv, faces, m, smooth=False, bevel_w=bevel_w)
    if ridge_m:
        box(name + "_ridge", (hw * 2 + 0.02, 0.028, 0.022), (cx, cy, z0 + h + 0.010), rot=(0, 0, rot), m=ridge_m, bevel_w=0.005)
    return ob


def fluted_column(name, x, y, z, h, r=0.030, m="ivory", flutes=12, capital="ionic", base=True, fd=0.11):
    """带凹槽的爱奥尼/多立克柱：柱础 + 收分柱身 + 柱头。"""
    if base:
        box(name + "_plinth", (r * 2.7, r * 2.7, h * 0.05), (x, y, z + h * 0.025), m="stoneL", bevel_w=0.003)
        cyl(name + "_basering", r * 1.42, h * 0.035, (x, y, z + h * 0.0675), m, seg=24, bevel_w=0.002)
        torus(name + "_torus", r * 1.22, r * 0.22, (x, y, z + h * 0.095), m=m, maj=20, minr=8)
    z0 = z + h * (0.11 if base else 0.0)
    hh = h * (0.78 if base else 0.86)
    seg = max(24, flutes * 2)
    n = 6
    prof = []
    for i in range(n):
        t = i / float(n - 1)
        prof.append((r * (1.0 - 0.12 * t), z0 + hh * t))

    def mod(th, zz):
        return 1.0 - fd * (0.5 + 0.5 * math.cos(flutes * th))

    lathe(name + "_shaft", prof, m, (x, y, 0.0), seg=seg, smooth=True, mod=mod)
    # 柱头
    zt = z0 + hh
    if capital == "ionic":
        cyl(name + "_echinus", r * 1.22, h * 0.035, (x, y, zt + h * 0.018), m, seg=24, bevel_w=0.002)
        box(name + "_abacus", (r * 3.0, r * 3.0, h * 0.05), (x, y, zt + h * 0.060), m=m, bevel_w=0.004)
        for sx in (-1, 1):
            torus(name + "_volute", r * 0.62, r * 0.20, (x + sx * r * 1.28, y - r * 0.85, zt + h * 0.030), rot=(math.pi / 2, 0, 0), m=m, maj=18, minr=8)
            sphere(name + "_volute_eye", r * 0.26, (x + sx * r * 1.28, y - r * 0.85, zt + h * 0.030), "gold", ico=1)
    elif capital == "doric":
        cyl(name + "_echinus", r * 1.45, h * 0.045, (x, y, zt + h * 0.022), m, seg=24, bevel_w=0.002)
        box(name + "_abacus", (r * 3.2, r * 3.2, h * 0.055), (x, y, zt + h * 0.070), m=m, bevel_w=0.005)
    else:
        box(name + "_abacus", (r * 2.9, r * 2.9, h * 0.045), (x, y, zt + h * 0.022), m=m, bevel_w=0.004)
    return z + h


def baluster(name, x, y, z, h, m="ivory"):
    prof = [(0.012, 0.0), (0.010, h * 0.10), (0.013, h * 0.28), (0.009, h * 0.48), (0.014, h * 0.66), (0.010, h * 0.82), (0.012, h * 0.90), (0.0, h)]
    lathe(name, prof, m, (x, y, z), seg=10, smooth=True)


def balustrade_x(name, x0, x1, y, z, h=0.08, spacing=0.050, m="ivory", base_rail=True):
    L = x1 - x0
    n = max(1, int(L / spacing))
    step = L / n
    if base_rail:
        box(name + "_base", (L + 0.02, 0.030, h * 0.10), ((x0 + x1) / 2.0, y, z + h * 0.05), m="stoneL", bevel_w=0.003)
    for i in range(n + 1):
        baluster(name + "_b%d" % i, x0 + i * step, y, z + h * 0.10, h * 0.78, m)
    box(name + "_rail", (L + 0.03, 0.036, h * 0.12), ((x0 + x1) / 2.0, y, z + h * 0.94), m=m, bevel_w=0.004)


def balustrade_y(name, y0, y1, x, z, h=0.08, spacing=0.050, m="ivory", base_rail=True):
    L = y1 - y0
    n = max(1, int(L / spacing))
    step = L / n
    if base_rail:
        box(name + "_base", (0.030, L + 0.02, h * 0.10), (x, (y0 + y1) / 2.0, z + h * 0.05), m="stoneL", bevel_w=0.003)
    for i in range(n + 1):
        baluster(name + "_b%d" % i, x, y0 + i * step, z + h * 0.10, h * 0.78, m)
    box(name + "_rail", (0.036, L + 0.03, h * 0.12), (x, (y0 + y1) / 2.0, z + h * 0.94), m=m, bevel_w=0.004)


def rail_ring(name, cx, cy, z, R, count, h=0.07, m="ivory"):
    cyl(name + "_base", R + 0.01, h * 0.10, (cx, cy, z + h * 0.05), "stoneL", seg=max(24, count * 2))
    for k in range(count):
        a_ = TAU * k / count
        baluster(name + "_b%d" % k, cx + math.cos(a_) * R, cy + math.sin(a_) * R, z + h * 0.10, h * 0.78, m)
    cyl(name + "_rail", R + 0.008, h * 0.12, (cx, cy, z + h * 0.94), m, seg=max(24, count * 2))


def arch_face(name, x, y, z0, w, h, m_wall="ivory", ring_m="stone", hole_m="dark", depth=0.045, face="-y"):
    """墙面拱龛/拱门窗：暗洞（矩形+半圆）+ 拱券环 + 拱心石。face='-y' 在 y 面朝 -y；face='+y' 反之。"""
    sgn = -1.0 if face == "-y" else 1.0
    r = w * 0.5
    hh = h - r
    box(name + "_hole", (w, depth, hh), (x, y, z0 + hh / 2.0), m=hole_m, bevel_w=0.0)
    cyl(name + "_hole_arch", r, depth, (x, y, z0 + hh), m=hole_m, seg=24, rot=(math.pi / 2, 0, 0), smooth=True)
    # 两侧门柱与券环（贴墙面）
    yy = y + sgn * (depth / 2.0 + 0.004)
    torus(name + "_ring", r + w * 0.09, w * 0.075, (x, yy, z0 + hh), rot=(math.pi / 2, 0, 0), m=ring_m, maj=24, minr=8)
    for sx in (-1, 1):
        box(name + "_jamb", (w * 0.16, depth + 0.012, hh + 0.004), (x + sx * (r + w * 0.06), y, z0 + hh / 2.0), m=ring_m, bevel_w=0.003)
    # 拱心石
    box(name + "_keystone", (w * 0.20, depth + 0.020, w * 0.22), (x, yy, z0 + h - w * 0.02), m=ring_m, bevel_w=0.004)
    return yy


def ashlar_y(name, x0, x1, y, z0, z1, course=0.045, block=0.075, m="stoneD", proud=0.005):
    """在 x-z 竖直墙面（法向 y）上贴石缝：横缝 + 错缝竖缝。"""
    n = max(1, int((z1 - z0) / course))
    for i in range(n + 1):
        zz = z0 + i * course
        box(name + "_h%d" % i, (x1 - x0, proud * 2, 0.0045), ((x0 + x1) / 2.0, y, zz), m=m, bevel_w=0.0)
    for i in range(n):
        zz = z0 + (i + 0.5) * course
        nb = max(1, int((x1 - x0) / block))
        off = (i % 2) * 0.5
        for k in range(nb + 1):
            xx = x0 + (k + off) * (x1 - x0) / nb
            if xx > x1 or xx < x0:
                continue
            box(name + "_v%d_%d" % (i, k), (0.0045, proud * 2, course), (xx, y, zz), m=m, bevel_w=0.0)


def ashlar_x(name, y0, y1, x, z0, z1, course=0.045, block=0.075, m="stoneD", proud=0.005):
    n = max(1, int((z1 - z0) / course))
    for i in range(n + 1):
        zz = z0 + i * course
        box(name + "_h%d" % i, (proud * 2, y1 - y0, 0.0045), (x, (y0 + y1) / 2.0, zz), m=m, bevel_w=0.0)
    for i in range(n):
        zz = z0 + (i + 0.5) * course
        nb = max(1, int((y1 - y0) / block))
        off = (i % 2) * 0.5
        for k in range(nb + 1):
            yy = y0 + (k + off) * (y1 - y0) / nb
            if yy > y1 or yy < y0:
                continue
            box(name + "_v%d_%d" % (i, k), (proud * 2, 0.0045, course), (x, yy, zz), m=m, bevel_w=0.0)


def crenels_x(name, x0, x1, y, z, depth=0.036, w=0.048, h=0.044, gap=0.030, m="ivory"):
    L = x1 - x0
    n = max(1, int(L / (w + gap)))
    step = L / n
    for i in range(n):
        box(name + "_%d" % i, (w, depth, h), (x0 + (i + 0.5) * step, y, z + h / 2.0), m=m, bevel_w=0.003)


def crenels_y(name, y0, y1, x, z, depth=0.036, w=0.048, h=0.044, gap=0.030, m="ivory"):
    L = y1 - y0
    n = max(1, int(L / (w + gap)))
    step = L / n
    for i in range(n):
        box(name + "_%d" % i, (depth, w, h), (x, y0 + (i + 0.5) * step, z + h / 2.0), m=m, bevel_w=0.003)


def stairs_y(name, cx, y_front, z_top, width, n, depth, m="stoneL", rail=False, rail_m="ivory"):
    """从前方 y_front 向后(+y)逐级升到 z_top 的台阶。"""
    rise = z_top / float(n)
    for i in range(n):
        zc = z_top - rise * (i + 0.5)
        box(name + "_%d" % i, (width, depth, rise), (cx, y_front + depth * (i + 0.5), zc), m=m, bevel_w=0.003)
    if rail:
        for sx in (-1, 1):
            for i in range(0, n, 3):
                xx = cx + sx * (width / 2.0 + 0.018)
                yy = y_front + depth * (i + 0.5)
                zz = z_top - rise * i
                box(name + "_post", (0.030, 0.030, 0.070), (xx, yy, zz + 0.035), m=rail_m, bevel_w=0.004)


def banner(name, x, y, z_base, h, w, m="faction", trim="gold", swallow=True):
    """竖挂旗：旗杆 + 金顶 + 旗面（可选燕尾）+ 上下镶边。尺寸由 h/w 控制，别太大。"""
    cyl(name + "_pole", 0.010, h + 0.06, (x, y, z_base + (h + 0.06) / 2.0), "woodD", seg=10)
    sphere(name + "_finial", 0.018, (x, y, z_base + h + 0.075), "gold", seg=12, rings=8)
    # 旗面在 x=const 的竖直平面，向 +x 展开
    za, zb = z_base + h - 0.02, z_base + h - 0.02 - w * 1.55
    verts = [(x + 0.006, y, za), (x + 0.006 + w, y, za), (x + 0.006 + w, y, zb), (x + 0.006 + w * 0.55, y, zb - (w * 0.35 if swallow else 0)), (x + 0.006, y, zb)]
    mesh(name + "_flag", verts, [(0, 1, 2, 3, 4)], m)
    # 镶边
    box(name + "_trim", (w, 0.010, 0.016), (x + 0.006 + w / 2.0, y, za - 0.008), m=trim, bevel_w=0.002)
    return verts


def leaf_blade(name, x, y, z, ang, elev, L, w, m, droop=0.25):
    """单片叶：从 (x,y,z) 向 ang 方位、elev 仰角伸出，L 长、w 宽，末端下垂。"""
    ca, sa = math.cos(ang), math.sin(ang)
    pts = []
    for t in (0.0, 0.35, 0.7, 1.0):
        pts.append((x + ca * L * t, y + sa * L * t, z + math.sin(elev) * L * t - droop * L * t * t))
    leaf_strip(name, pts, [w * 0.45, w, w * 0.8, w * 0.10], m, thick=max(0.0012, w * 0.11))


def palm(name, x, y, z, s=1.0, lean=0.12, frond=11):
    """棕榈：微弯分节树干 + 羽状叶（叶轴 + 两侧小叶片）。"""
    return None  # 用户要求：全部去树
    nseg = 6
    for i in range(nseg):
        t0, t1 = i / float(nseg), (i + 1) / float(nseg)
        tt = (t0 + t1) / 2.0
        xx = x + lean * s * tt * tt
        zz = z + 0.20 * s * tt
        cyl(name + "_trunk%d" % i, 0.018 * s * (1.0 - 0.45 * tt), 0.20 * s / nseg * 1.06, (xx, y, zz), "woodD" if i % 2 else "wood", seg=10)
        cyl(name + "_ring%d" % i, 0.0185 * s * (1.0 - 0.42 * tt), 0.006 * s, (xx, y, zz - 0.004 * s), "woodD", seg=10)
    tx, tz = x + lean * s, z + 0.20 * s
    sphere(name + "_crown", 0.022 * s, (tx, y, tz), "woodD", ico=1)
    for k in range(frond):
        a_ = TAU * k / frond + 0.27
        L = (0.165 + (k % 2) * 0.030 + (k % 3) * 0.010) * s
        ca, sa = math.cos(a_), math.sin(a_)
        pts = [(tx, y, tz + 0.004 * s),
               (tx + ca * L * 0.28, y + sa * L * 0.28, tz + 0.050 * s),
               (tx + ca * L * 0.58, y + sa * L * 0.58, tz + 0.062 * s),
               (tx + ca * L * 0.84, y + sa * L * 0.84, tz + 0.030 * s),
               (tx + ca * L, y + sa * L, tz - 0.045 * s)]
        wds = [0.008 * s, 0.010 * s, 0.009 * s, 0.007 * s, 0.002 * s]
        leaf_strip(name + "_frond%d" % k, pts, wds, "leafD" if k % 2 else "leaf", thick=0.004 * s)
        for q in range(1, 6):
            t = q / 6.0
            bx = tx + ca * L * t
            by = y + sa * L * t
            bz = tz + (0.050 * math.sin(t * 3.0) + 0.055 * t - 0.08 * t * t) * s
            side = -1 if q % 2 else 1
            la = a_ + side * (0.95 - 0.10 * q)
            ll = L * (0.34 - 0.035 * q)
            leaf_blade(name + "_lf%d_%d" % (k, q), bx, by, bz, la, -0.10 - 0.05 * q, ll, ll * 0.22, ("leafL", "leafD", "leaf")[(k + q) % 3], droop=0.55)


def leaf_strip(name, pts, widths, m, thick=0.005):
    """沿折线生成有厚度的扁叶片（真双面实体，避免单面背面剔除）。"""
    # 以 +z 为主的粗略法向：取水平垂直向量
    n = len(pts)
    left, right = [], []
    for i in range(n):
        p = pts[i]
        q = pts[min(n - 1, i + 1)] if i < n - 1 else pts[i - 1]
        tx, ty, tz = q[0] - p[0], q[1] - p[1], q[2] - p[2]
        L = math.hypot(tx, ty) or 1e-6
        nx, ny = -ty / L, tx / L
        w = widths[i]
        left.append((p[0] + nx * w, p[1] + ny * w, p[2]))
        right.append((p[0] - nx * w, p[1] - ny * w, p[2]))
    verts = []
    for i in range(n):
        verts.append((left[i][0], left[i][1], left[i][2] + thick * 0.5))
        verts.append((right[i][0], right[i][1], right[i][2] + thick * 0.5))
        verts.append((left[i][0], left[i][1], left[i][2] - thick * 0.5))
        verts.append((right[i][0], right[i][1], right[i][2] - thick * 0.5))
    faces = []
    for i in range(n - 1):
        a0, b0, c0, d0 = i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 3
        a1, b1, c1, d1 = (i + 1) * 4, (i + 1) * 4 + 1, (i + 1) * 4 + 2, (i + 1) * 4 + 3
        faces += [(a0, b0, b1, a1), (c0, d0, d1, c1), (a0, a1, c1, c0), (b0, d0, d1, b1)]
    return mesh(name, verts, faces, m, smooth=False)


def cypress(name, x, y, z, s=1.0, m="leafD"):
    """柏树：窄长褶皱树冠 + 表面细叶尖（不是圆球）。"""
    return None  # 用户要求：全部去树
    cyl(name + "_trunk", 0.014 * s, 0.09 * s, (x, y, z + 0.045 * s), "woodD", seg=8)
    prof = [(0.066 * s, 0.02 * s), (0.085 * s, 0.08 * s), (0.082 * s, 0.16 * s), (0.072 * s, 0.25 * s), (0.056 * s, 0.33 * s), (0.034 * s, 0.39 * s), (0.014 * s, 0.43 * s), (0.0, 0.45 * s)]
    lathe(name + "_crown", prof, m, (x, y, z), seg=36, smooth=True,
          mod=lambda th, zz: 1.0 + 0.075 * math.cos(11 * th + zz * 30.0))
    for k in range(26):
        th = TAU * k / 26.0 + 0.2
        hh = (0.06 + 0.36 * ((k * 7) % 11) / 10.0) * s
        rr = (0.088 - 0.075 * (hh / (0.45 * s))) * s
        leaf_blade(name + "_tip%d" % k, x + math.cos(th) * rr * 0.86, y + math.sin(th) * rr * 0.86, z + hh, th, -0.55, 0.050 * s, 0.014 * s, "leaf" if k % 2 else "leafL", droop=0.15)


def broadleaf(name, x, y, z, s=1.0, m="leaf"):
    """阔叶树：主干 + 分叉枝 + 成簇的真实叶片（无球团）。"""
    return None  # 用户要求：全部去树
    from mathutils import Vector as _V
    cone(name + "_trunk", 0.019 * s, 0.012 * s, 0.17 * s, (x, y, z + 0.085 * s), "woodD", seg=10, smooth=False)
    cone(name + "_trunk2", 0.014 * s, 0.008 * s, 0.10 * s, (x + 0.006 * s, y, z + 0.21 * s), "wood", seg=8, smooth=False)
    anchors = [(x + 0.006 * s, y, z + 0.265 * s)]
    for k in range(5):
        ang = TAU * k / 5.0 + 0.35
        Lb = (0.105 + (k % 2) * 0.022) * s
        ex, ey, ez = x + math.cos(ang) * Lb * 0.95, y + math.sin(ang) * Lb * 0.85, z + 0.225 * s + (k % 3) * 0.022 * s
        bx, by, bz = x + math.cos(ang) * Lb * 0.35, y + math.sin(ang) * Lb * 0.32, z + 0.165 * s
        dx, dy, dz = ex - bx, ey - by, ez - bz
        Ld = math.sqrt(dx * dx + dy * dy + dz * dz) or 1e-6
        rot = _V((dx, dy, dz)).to_track_quat('Z', 'Y').to_euler()
        cyl(name + "_br%d" % k, 0.008 * s, Ld, ((bx + ex) / 2.0, (by + ey) / 2.0, (bz + ez) / 2.0), "wood", seg=8, rot=rot)
        anchors.append((ex, ey, ez))
        anchors.append((x + math.cos(ang + 0.5) * Lb * 0.65, y + math.sin(ang + 0.5) * Lb * 0.6, z + 0.265 * s + (k % 2) * 0.03 * s))
    for ai, (ax, ay, az) in enumerate(anchors):
        for k in range(13):
            a_ = TAU * k / 13.0 + ai * 0.63
            el = -0.30 + 0.95 * ((k * 5 + ai * 3) % 7) / 6.0
            Lb = (0.042 + 0.030 * ((k * 2 + ai) % 4) / 3.0) * s
            wb = Lb * (0.36 + 0.10 * ((k + ai) % 3) / 2.0)
            leaf_blade(name + "_lf%d_%d" % (ai, k), ax, ay, az, a_, el, Lb, wb,
                       (m, "leafD", "leafL")[(ai + k) % 3], droop=0.35)


def bush(name, x, y, z, s=1.0, m="leaf"):
    """灌木：从中心放射的叶片簇（无球团）。"""
    return None  # 用户要求：全部去树
    for k in range(26):
        a_ = TAU * k / 26.0 + (k // 5) * 0.35
        ring = 1.0 - 0.30 * ((k // 5) % 3)
        el = 0.25 + (1.05 - 0.30 * (k % 4)) * 0.62
        Lb = (0.050 + 0.026 * (k % 3) / 2.0) * s * ring
        rr0 = 0.012 * s * (1.0 - 0.2 * ((k // 5) % 2))
        leaf_blade(name + "_lf%d" % k, x + math.cos(a_) * rr0, y + math.sin(a_) * rr0, z + 0.006 * s,
                   a_ + (0.35 if k % 2 else -0.35), el, Lb, Lb * 0.40,
                   (m, "leafD", "leafL", "leaf")[k % 4], droop=0.30)


def brazier(name, x, y, z, s=1.0):
    cyl(name + "_ped", 0.026 * s, 0.070 * s, (x, y, z + 0.035 * s), "stoneD", seg=14, bevel_w=0.003)
    box(name + "_pbase", (0.075 * s, 0.075 * s, 0.015 * s), (x, y, z + 0.0075 * s), m="stone", bevel_w=0.004)
    torus(name + "_ring", 0.036 * s, 0.010 * s, (x, y, z + 0.078 * s), m="bronze", maj=18, minr=6)
    cone(name + "_bowl", 0.020 * s, 0.046 * s, 0.050 * s, (x, y, z + 0.100 * s), "bronze", seg=16)
    for k in range(5):
        a_ = TAU * k / 5.0 + 0.3
        sphere(name + "_flame%d" % k, (0.014 + 0.004 * (k % 2)) * s, (x + math.cos(a_) * 0.012 * s, y + math.sin(a_) * 0.012 * s, z + 0.140 * s + 0.008 * (k % 2) * s), "lantern" if k % 2 else "ember" if False else "lantern", ico=1)
    sphere(name + "_core", 0.026 * s, (x, y, z + 0.135 * s), "lantern", ico=1)


def person(name, x, y, z, s=1.0, robe="ivory", hat="wood", bronze=False):
    """小人（比例尺，高约 0.12*s）。"""
    m = "bronze" if bronze else robe
    prof = [(0.016 * s, 0.0), (0.020 * s, 0.030 * s), (0.017 * s, 0.062 * s), (0.013 * s, 0.080 * s), (0.0, 0.085 * s)]
    lathe(name + "_robe", prof, m, (x, y, z), seg=14, smooth=True)
    sphere(name + "_torso", 0.016 * s, (x, y, z + 0.090 * s), m, scale=(1.0, 0.75, 1.1), ico=1)
    sphere(name + "_head", 0.0115 * s, (x, y, z + 0.112 * s), "bronze" if bronze else "ivoryL", ico=1)
    for sx in (-1, 1):
        cyl(name + "_arm", 0.005 * s, 0.042 * s, (x + sx * 0.017 * s, y - 0.010 * s, z + 0.088 * s), m, seg=8, rot=(0.7, 0, sx * 0.5))
    if hat and not bronze:
        cone(name + "_hat", 0.020 * s, 0.006 * s, 0.030 * s, (x, y, z + 0.127 * s), hat, seg=12)


def lantern_post(name, x, y, z, h=0.18, s=1.0, m="woodD"):
    cyl(name + "_post", 0.008 * s, h, (x, y, z + h / 2.0), m, seg=10)
    box(name + "_base", (0.030 * s, 0.030 * s, 0.014 * s), (x, y, z + 0.007 * s), m="stone", bevel_w=0.003)
    box(name + "_arm", (0.050 * s, 0.010 * s, 0.010 * s), (x + 0.020 * s, y, z + h - 0.010 * s), m=m, bevel_w=0.002)
    cyl(name + "_lampcap", 0.018 * s, 0.010 * s, (x + 0.044 * s, y, z + h - 0.030 * s), m, seg=12)
    sphere(name + "_lamp", 0.017 * s, (x + 0.044 * s, y, z + h - 0.052 * s), "lantern", seg=16, rings=10)
    torus(name + "_lampring", 0.018 * s, 0.004 * s, (x + 0.044 * s, y, z + h - 0.036 * s), m=m, maj=14, minr=5)


def fix_normals_all():
    for ob in list(bpy.data.objects):
        if ob.type != "MESH":
            continue
        try:
            bm = bmesh.new()
            bm.from_mesh(ob.data)
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            bm.to_mesh(ob.data)
            bm.free()
            ob.data.update()
        except Exception:
            pass


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _MATS.clear()
    for old in list(bpy.data.materials):
        try:
            bpy.data.materials.remove(old)
        except Exception:
            pass


def stats():
    tris = 0
    for ob in bpy.data.objects:
        if ob.type == "MESH":
            tris += sum(max(0, len(p.vertices) - 2) for p in ob.data.polygons)
    return tris


def setup_render(w=1100, h=940, exposure=0.85):
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_WORKBENCH"
    sh = sc.display.shading
    sh.light = "STUDIO"
    sh.color_type = "MATERIAL"
    sh.show_shadows = True
    try:
        sh.shadow_intensity = 0.32
    except Exception:
        pass
    sh.show_cavity = True
    try:
        sh.cavity_type = "BOTH"
        sh.curvature_ridge_factor = 1.15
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
        sc.view_settings.exposure = exposure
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


def render(key, ortho=2.0, target=(0.0, 0.0, 0.45), cam=(2.2, -3.3, 2.05), angle=None):
    """固定正交感预览：ortho/target/cam 可调；angle 给定则按极角自动摆机位。"""
    os.makedirs(SHOTDIR, exist_ok=True)
    fix_normals_all()
    sc = setup_render()
    add_ground()
    if angle is not None:
        az, pol, dist = angle
        cam = (target[0] + math.sin(az) * math.sin(pol) * dist, target[1] - math.cos(az) * math.sin(pol) * dist, target[2] + math.cos(pol) * dist)
    add_cam(target, cam, ortho)
    tris = stats()
    sc.render.filepath = os.path.join(SHOTDIR, "w_%s.png" % key)
    bpy.ops.render.render(write_still=True)
    print("[WONDER] %s tris=%d -> %s" % (key, tris, sc.render.filepath))
    return tris
