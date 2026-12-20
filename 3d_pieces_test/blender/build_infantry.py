# -*- coding: utf-8 -*-
"""
《王冠与山河》步兵 3D 棋子 —— Blender 4.5 LTS 高精度试点

用法（后台无头）:
  blender --background --factory-startup --python build_infantry.py

输出:
  models/infantry_hi.glb        精模（材质名与旧低模一致：Faction / FactionDark / FactionBase ...）
  blender/infantry_hi.blend     源文件（可继续手工精修）
  blender/tex/*.png             程序化生成的法线/链甲贴图

设计目标:
  * 与旧低模 infantry.glb 同比例、同坐标（Y 上，正面 +Z，底座外接半径 1.92，总高 3.08）。
  * 旧低模 1504 三角面 → 本模型约 3~5 万面，全部由细分曲面 / 旋转体 / 扫掠管构成。
  * 材质名沿用查看器约定：Faction / FactionDark / FactionBase 会被网页实时染色。
"""
import bpy
import math
import os
import random
import sys

import numpy as np
from mathutils import Vector, Euler

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
TEXDIR = os.path.join(HERE, "tex")
MODELS = os.path.join(ROOT, "models")
os.makedirs(TEXDIR, exist_ok=True)
os.makedirs(MODELS, exist_ok=True)

TAU = math.pi * 2.0
OBJS = []
TEX = {}
MAT_CACHE = {}

# =====================================================================
#  基础工具
# =====================================================================

def hex_lin(hx):
    hx = hx.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(hx[i:i + 2], 16) / 255.0
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return out


def fbm(w, h, octaves=4, base=8, seed=1, stretch=(1.0, 1.0)):
    """可平铺的分形噪声（双线性 + smoothstep），返回 0..1。stretch=(u 密度, v 密度)。"""
    rng = np.random.default_rng(seed)
    out = np.zeros((h, w), dtype=np.float32)
    amp = 0.5
    for o in range(octaves):
        gw = max(2, int(base * (2 ** o) * stretch[0]))
        gh = max(2, int(base * (2 ** o) * stretch[1]))
        g = rng.random((gh, gw)).astype(np.float32)
        xs = np.linspace(0, gw, w, endpoint=False, dtype=np.float32)
        ys = np.linspace(0, gh, h, endpoint=False, dtype=np.float32)
        x0 = np.floor(xs).astype(int) % gw
        x1 = (x0 + 1) % gw
        fx = xs - np.floor(xs)
        y0 = np.floor(ys).astype(int) % gh
        y1 = (y0 + 1) % gh
        fy = ys - np.floor(ys)
        fx = fx * fx * (3 - 2 * fx)
        fy = fy * fy * (3 - 2 * fy)
        a = g[np.ix_(y0, x0)]
        b = g[np.ix_(y0, x1)]
        c = g[np.ix_(y1, x0)]
        d = g[np.ix_(y1, x1)]
        top = a * (1 - fx)[None, :] + b * fx[None, :]
        bot = c * (1 - fx)[None, :] + d * fx[None, :]
        out += amp * (top * (1 - fy)[:, None] + bot * fy[:, None])
        amp *= 0.5
    out -= out.min()
    out /= max(out.max(), 1e-6)
    return out


def normal_rgb(h, strength):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    nx = -dx
    ny = -dy
    nz = np.ones_like(h)
    ln = np.sqrt(nx * nx + ny * ny + nz * nz)
    return np.stack([nx / ln * 0.5 + 0.5, ny / ln * 0.5 + 0.5, nz / ln * 0.5 + 0.5], -1).astype(np.float32)


def save_png(name, rgb):
    rgb = np.clip(rgb, 0, 1).astype(np.float32)
    h, w, _ = rgb.shape
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[:, :, :3] = rgb
    img = bpy.data.images.new(name, width=w, height=h, alpha=False)
    img.colorspace_settings.name = "Non-Color"
    img.pixels.foreach_set(rgba.reshape(-1))
    path = os.path.join(TEXDIR, name + ".png")
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)
    return path


def make_textures():
    N = 512
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float32) / N

    # 1) 麻布平纹（罩袍 / 盾面 / 罩衫）
    h = (0.55 * np.sin(TAU * 32 * xx) * np.sin(TAU * 32 * yy)
         + 0.20 * np.sin(TAU * 64 * xx + 0.7)
         + 0.35 * fbm(N, N, octaves=3, base=20, seed=3))
    TEX["weave"] = save_png("tex_weave_normal", normal_rgb(h, 2.6))

    # 2) 羊毛呢（披风 / 兜帽 / 羽饰）
    h = (fbm(N, N, octaves=5, base=9, seed=11, stretch=(1.6, 2.6))
         + 0.35 * fbm(N, N, octaves=3, base=42, seed=12, stretch=(1.0, 2.0)))
    TEX["wool"] = save_png("tex_wool_normal", normal_rgb(h, 5.0))

    # 3) 皮革（细皱纹 + 毛孔）
    f = fbm(N, N, octaves=4, base=11, seed=21)
    h = (1.0 - np.abs(2.0 * f - 1.0)) * 0.75 + 0.25 * fbm(N, N, octaves=3, base=48, seed=22)
    TEX["leather"] = save_png("tex_leather_normal", normal_rgb(h, 4.0))

    # 4) 木纹（沿 v 拉伸）
    h = (fbm(N, N, octaves=4, base=6, seed=31, stretch=(14.0, 1.6))
         + 0.30 * fbm(N, N, octaves=3, base=40, seed=32, stretch=(7.0, 1.0)))
    TEX["wood"] = save_png("tex_wood_normal", normal_rgb(h, 5.0))

    # 5) 金属（锤痕 + 细划痕）
    h = (fbm(N, N, octaves=3, base=7, seed=41, stretch=(1.0, 1.0))
         + 0.35 * fbm(N, N, octaves=3, base=14, seed=42, stretch=(9.0, 1.5)))
    TEX["metal"] = save_png("tex_metal_normal", normal_rgb(h, 2.6))

    # 6) 皮肤（细毛孔，很轻）
    h = fbm(N, N, octaves=3, base=44, seed=51)
    TEX["skin"] = save_png("tex_skin_normal", normal_rgb(h, 1.5))

    # 7) 锁子甲（颜色 + 法线：交错圆环）
    cells = 12
    px = xx * cells
    py = yy * cells
    dx_a = np.abs(px - np.round(px))
    dy_a = np.abs(py - np.round(py))
    da = np.sqrt(dx_a * dx_a + dy_a * dy_a)
    bx = px - 0.5
    by = py - 0.5
    dx_b = np.abs(bx - np.round(bx))
    dy_b = np.abs(by - np.round(by))
    db = np.sqrt(dx_b * dx_b + dy_b * dy_b)
    d = np.minimum(da, db)
    ring = np.exp(-((d - 0.30) / 0.085) ** 2)
    inner = np.exp(-(d / 0.17) ** 2)
    h = ring * 0.85 + 0.15 * inner
    TEX["mail_n"] = save_png("tex_mail_normal", normal_rgb(h, 7.0))
    col = 0.16 + 0.62 * ring + 0.10 * inner
    rgb = np.stack([col * 0.94, col * 0.97, col * 1.02], -1)
    TEX["mail_c"] = save_png("tex_mail_color", rgb)


# 名称 -> (hex, metallic, roughness, normal_tex, normal_strength, color_tex)
MATS = {
    "Faction":     ("#9e2b25", 0.00, 0.82, "weave", 1.0, None),
    "FactionDark": ("#5c1814", 0.00, 0.88, "wool", 1.1, None),
    "FactionBase": ("#5c1814", 0.00, 0.90, None, 0.0, None),
    "Bronze":      ("#c0913f", 0.85, 0.38, "metal", 1.0, None),
    "Steel":       ("#b3bcc7", 0.85, 0.34, "metal", 1.0, None),
    "Iron":        ("#3c414a", 0.55, 0.52, "metal", 1.0, None),
    "Leather":     ("#6b4527", 0.00, 0.82, "leather", 0.9, None),
    "LeatherDark": ("#3d2818", 0.00, 0.86, "leather", 0.9, None),
    "Wood":        ("#7d522e", 0.00, 0.78, "wood", 1.0, None),
    "Skin":        ("#cfa07c", 0.00, 0.68, "skin", 0.7, None),
    "Cloth":       ("#3d4654", 0.00, 0.92, "wool", 0.9, None),
    "String":      ("#d8cfb6", 0.00, 0.65, None, 0.0, None),
    "Hair":        ("#3a2a1c", 0.00, 0.78, "wool", 0.7, None),
    "Mail":        ("#9aa1aa", 0.80, 0.48, "mail_n", 1.2, "mail_c"),
    "Mouth":       ("#6b3b30", 0.00, 0.70, None, 0.0, None),
    "EyeWhite":    ("#e8e0d2", 0.00, 0.30, None, 0.0, None),
    "Eye":         ("#2a1c12", 0.00, 0.30, None, 0.0, None),
}


def get_mat(name):
    if name in MAT_CACHE:
        return MAT_CACHE[name]
    hexc, metal, rough, ntex, nstr, ctex = MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.use_backface_culling = False
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*hex_lin(hexc), 1.0)
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Roughness"].default_value = rough
    if ctex:
        img = bpy.data.images.load(TEX[ctex], check_existing=True)
        img.colorspace_settings.name = "sRGB"
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = img
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    if ntex:
        img = bpy.data.images.load(TEX[ntex], check_existing=True)
        img.colorspace_settings.name = "Non-Color"
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = img
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = nstr
        nt.links.new(tex.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    MAT_CACHE[name] = m
    return m


def add_subsurf(ob, levels):
    m = ob.modifiers.new("sub", "SUBSURF")
    m.levels = levels
    m.render_levels = levels
    return ob


def add_solidify(ob, t):
    m = ob.modifiers.new("sol", "SOLIDIFY")
    m.thickness = t
    m.offset = 0.0
    return ob


def make_obj(name, verts, faces, mat, uvs=None, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.update()
    if uvs is not None:
        layer = me.uv_layers.new(name="UVMap")
        flat = []
        for uv in uvs:
            flat.extend((uv[0], uv[1]))
        layer.data.foreach_set("uv", flat)
    for p in me.polygons:
        p.use_smooth = smooth
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    me.materials.append(get_mat(mat))
    OBJS.append(ob)
    return ob


# =====================================================================
#  几何生成器
# =====================================================================

def revolve(name, profile, mat, seg=40, ysc=1.0, xs=1.0, center=(0.0, 0.0),
            fold_amp=None, fold_n=9, fold_phase=0.0, hem_wave=0.0,
            u_rep=2.0, v_rep=1.0, cap_top=False, cap_bottom=False,
            smooth=True, subdiv=0, solidify=0.0):
    """profile: [(r, z), ...] 自下而上；绕 Z 轴旋转。"""
    n = len(profile)
    sv = [0.0]
    for i in range(1, n):
        dr = profile[i][0] - profile[i - 1][0]
        dz = profile[i][1] - profile[i - 1][1]
        sv.append(sv[-1] + math.hypot(dr, dz))
    verts = []
    for i, (r, z) in enumerate(profile):
        amp = fold_amp[i] if fold_amp else 0.0
        for j in range(seg):
            th = TAU * j / seg
            rr = r * (1.0 + amp * math.sin(fold_n * th + fold_phase + i * 0.35))
            zz = z + (hem_wave * math.sin(fold_n * th + fold_phase + 0.8) if i == n - 1 else 0.0)
            verts.append((center[0] + rr * math.cos(th) * xs, center[1] + rr * math.sin(th) * ysc, zz))
    faces, uvs = [], []
    for i in range(n - 1):
        for j in range(seg):
            j2 = (j + 1) % seg
            faces.append((i * seg + j, i * seg + j2, (i + 1) * seg + j2, (i + 1) * seg + j))
            u0 = j / seg * u_rep
            u1 = (j + 1) / seg * u_rep
            v0 = sv[i] * v_rep
            v1 = sv[i + 1] * v_rep
            uvs += [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
    if cap_bottom:
        c = len(verts)
        verts.append((center[0], center[1], profile[0][1]))
        for j in range(seg):
            j2 = (j + 1) % seg
            faces.append((c, j2, j))
            uvs += [(0.5, 0.5)] * 3
    if cap_top:
        c = len(verts)
        verts.append((center[0], center[1], profile[-1][1]))
        off = (n - 1) * seg
        for j in range(seg):
            j2 = (j + 1) % seg
            faces.append((c, off + j, off + j2))
            uvs += [(0.5, 0.5)] * 3
    ob = make_obj(name, verts, faces, mat, uvs, smooth=smooth)
    if solidify:
        add_solidify(ob, solidify)
    if subdiv:
        add_subsurf(ob, subdiv)
    return ob


def partial_revolve(name, rows, mat, th0, th1, seg=24, ysc=1.0,
                    fold_amp=None, fold_n=6, u_rep=2.0, v_rep=1.0,
                    smooth=True, solidify=0.0, subdiv=0):
    """绕 Z 的开弧旋转面（θ 从 th0 到 th1，含端点），用于护颊 / 锁甲帘。"""
    n = len(rows)
    sv = [0.0]
    for i in range(1, n):
        sv.append(sv[-1] + math.hypot(rows[i][0] - rows[i - 1][0], rows[i][1] - rows[i - 1][1]))
    verts = []
    for i, (r, z) in enumerate(rows):
        amp = fold_amp[i] if fold_amp else 0.0
        for j in range(seg + 1):
            th = th0 + (th1 - th0) * j / seg
            rr = r * (1.0 + amp * math.sin(fold_n * th))
            verts.append((rr * math.cos(th), rr * math.sin(th) * ysc, z))
    faces, uvs = [], []
    for i in range(n - 1):
        for j in range(seg):
            a = i * (seg + 1) + j
            b = a + 1
            c = b + (seg + 1)
            d = a + (seg + 1)
            faces.append((a, b, c, d))
            uvs += [(j / seg * u_rep, sv[i] * v_rep), ((j + 1) / seg * u_rep, sv[i] * v_rep),
                    ((j + 1) / seg * u_rep, sv[i + 1] * v_rep), (j / seg * u_rep, sv[i + 1] * v_rep)]
    ob = make_obj(name, verts, faces, mat, uvs, smooth=smooth)
    if solidify:
        add_solidify(ob, solidify)
    if subdiv:
        add_subsurf(ob, subdiv)
    return ob


def cr_path(ctrl, per=6):
    """Catmull-Rom 平滑折线。"""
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


def tube(name, pts, radii, mat, seg=12, up=(0, -1, 0), flat=(1.0, 1.0),
         u_rep=1.0, v_rep=1.0, caps=True, smooth=True, wrinkle=None, subdiv=0):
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
        frames.append((t, nrm.copy(), t.cross(nrm)))
    L = [0.0]
    for i in range(1, n):
        L.append(L[-1] + (pts[i] - pts[i - 1]).length)
    if isinstance(radii, (list, tuple)) and len(radii) != n:
        src = list(radii)
        m = len(src)
        res = []
        for i in range(n):
            t = i / max(n - 1, 1) * (m - 1)
            k = min(int(math.floor(t)), m - 2) if m > 1 else 0
            f = t - k
            res.append(src[k] * (1 - f) + src[k + 1] * f if m > 1 else src[0])
        radii = res
    verts = []
    for i in range(n):
        t, nv, bv = frames[i]
        r = radii[i] if isinstance(radii, (list, tuple)) else radii
        for j in range(seg):
            th = TAU * j / seg
            f = wrinkle(i / max(n - 1, 1), th) if wrinkle else 1.0
            off = nv * (math.cos(th) * r * flat[0] * f) + bv * (math.sin(th) * r * flat[1] * f)
            verts.append(pts[i] + off)
    faces, uvs = [], []
    for i in range(n - 1):
        for j in range(seg):
            j2 = (j + 1) % seg
            faces.append((i * seg + j, i * seg + j2, (i + 1) * seg + j2, (i + 1) * seg + j))
            uvs += [(j / seg * u_rep, L[i] * v_rep), ((j + 1) / seg * u_rep, L[i] * v_rep),
                    ((j + 1) / seg * u_rep, L[i + 1] * v_rep), (j / seg * u_rep, L[i + 1] * v_rep)]
    if caps:
        c0 = len(verts)
        verts.append(pts[0])
        for j in range(seg):
            j2 = (j + 1) % seg
            faces.append((c0, j2, j))
            uvs += [(0.5, 0.0)] * 3
        c1 = len(verts)
        verts.append(pts[-1])
        off = (n - 1) * seg
        for j in range(seg):
            j2 = (j + 1) % seg
            faces.append((c1, off + j, off + j2))
            uvs += [(0.5, L[-1] * v_rep)] * 3
    ob = make_obj(name, verts, faces, mat, uvs, smooth=smooth)
    if subdiv:
        add_subsurf(ob, subdiv)
    return ob


def ellipsoid(name, center, radii, mat, seg=32, rings=18, rot=None,
              u_rep=1.0, v_rep=1.0, smooth=True, subdiv=0):
    cx, cy, cz = center
    rx, ry, rz = radii
    R = Euler(rot, "XYZ").to_matrix() if rot else None
    verts, faces, uvs = [], [], []

    def loc(th, ph):
        v = Vector((rx * math.cos(ph) * math.cos(th), ry * math.cos(ph) * math.sin(th), rz * math.sin(ph)))
        return (R @ v if R else v) + Vector(center)

    # 纬圈（不含极点）
    for k in range(1, rings):
        ph = -math.pi / 2 + math.pi * k / rings
        for j in range(seg):
            verts.append(loc(TAU * j / seg, ph))
    top = len(verts)
    verts.append(loc(0, math.pi / 2))
    bot = len(verts)
    verts.append(loc(0, -math.pi / 2))
    for j in range(seg):
        j2 = (j + 1) % seg
        faces.append((top, j, j2))
        uvs += [(j / seg * u_rep, 1.0 * v_rep), ((j + 1) / seg * u_rep, 1.0 * v_rep),
                ((j + 0.5) / seg * u_rep, 0.95 * v_rep)]
    for k in range(rings - 2):
        for j in range(seg):
            j2 = (j + 1) % seg
            a = k * seg + j
            b = k * seg + j2
            c = (k + 1) * seg + j2
            d = (k + 1) * seg + j
            faces.append((a, b, c, d))
            v0 = (k + 1) / rings * v_rep
            v1 = (k + 2) / rings * v_rep
            uvs += [(j / seg * u_rep, v0), ((j + 1) / seg * u_rep, v0),
                    ((j + 1) / seg * u_rep, v1), (j / seg * u_rep, v1)]
    last = (rings - 2) * seg
    for j in range(seg):
        j2 = (j + 1) % seg
        faces.append((bot, last + j2, last + j))
        uvs += [(j / seg * u_rep, 0.0 * v_rep), ((j + 1) / seg * u_rep, 0.0 * v_rep),
                ((j + 0.5) / seg * u_rep, 0.05 * v_rep)]
    ob = make_obj(name, verts, faces, mat, uvs, smooth=smooth)
    if subdiv:
        add_subsurf(ob, subdiv)
    return ob


def dome(name, center, radii, mat, theta_max=math.radians(78), seg=32, rings=8,
         rot=None, solidify=0.0, subdiv=0, u_rep=1.0, v_rep=1.0):
    rx, ry, rz = radii
    R = Euler(rot, "XYZ").to_matrix() if rot else None

    def loc(th, ph):
        v = Vector((rx * math.sin(ph) * math.cos(th), ry * math.sin(ph) * math.sin(th), rz * math.cos(ph)))
        return (R @ v if R else v) + Vector(center)

    verts, faces, uvs = [], [], []
    for k in range(1, rings + 1):
        ph = theta_max * k / rings
        for j in range(seg):
            verts.append(loc(TAU * j / seg, ph))
    top = len(verts)
    verts.append(loc(0, 0))
    for j in range(seg):
        j2 = (j + 1) % seg
        faces.append((top, j2, j))
        uvs += [((j + 0.5) / seg * u_rep, 0.0), ((j + 1) / seg * u_rep, 1.0 / rings * v_rep),
                (j / seg * u_rep, 1.0 / rings * v_rep)]
    for k in range(rings - 1):
        for j in range(seg):
            j2 = (j + 1) % seg
            a = k * seg + j
            b = k * seg + j2
            c = (k + 1) * seg + j2
            d = (k + 1) * seg + j
            faces.append((a, b, c, d))
            v0 = (k + 1) / rings * v_rep
            v1 = (k + 2) / rings * v_rep
            uvs += [(j / seg * u_rep, v0), ((j + 1) / seg * u_rep, v0),
                    ((j + 1) / seg * u_rep, v1), (j / seg * u_rep, v1)]
    ob = make_obj(name, verts, faces, mat, uvs)
    if solidify:
        add_solidify(ob, solidify)
    if subdiv:
        add_subsurf(ob, subdiv)
    return ob


def torus(name, center, R, r, mat, seg=48, mseg=10, axis="Z", ysc=1.0):
    cx, cy, cz = center
    verts, faces, uvs = [], [], []
    for i in range(seg):
        u = TAU * i / seg
        for j in range(mseg):
            v = TAU * j / mseg
            rr = R + r * math.cos(v)
            if axis == "Z":
                p = (cx + rr * math.cos(u), cy + rr * math.sin(u) * ysc, cz + r * math.sin(v))
            elif axis == "Y":
                p = (cx + rr * math.cos(u), cy + r * math.sin(v), cz + rr * math.sin(u))
            else:
                p = (cx + r * math.sin(v), cy + rr * math.cos(u), cz + rr * math.sin(u) * ysc)
            verts.append(p)
    for i in range(seg):
        i2 = (i + 1) % seg
        for j in range(mseg):
            j2 = (j + 1) % mseg
            faces.append((i * mseg + j, i2 * mseg + j, i2 * mseg + j2, i * mseg + j2))
            uvs += [(i / seg * 2, j / mseg), ((i + 1) / seg * 2, j / mseg),
                    ((i + 1) / seg * 2, (j + 1) / mseg), (i / seg * 2, (j + 1) / mseg)]
    return make_obj(name, verts, faces, mat, uvs)


def box(name, center, size, mat, bevel=0.02, rot=(0, 0, 0), smooth=False, seg=2):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=center, rotation=rot)
    ob = bpy.context.object
    ob.name = name
    ob.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    ob.data.materials.append(get_mat(mat))
    if bevel > 0:
        m = ob.modifiers.new("bev", "BEVEL")
        m.width = bevel
        m.segments = seg
        m.limit_method = "ANGLE"
        m.angle_limit = math.radians(30)
    for p in ob.data.polygons:
        p.use_smooth = smooth
    OBJS.append(ob)
    return ob


def hex_prism(name, r0, r1, z0, z1, mat, bevel=0.02):
    ob = revolve(name, [(r0, z0), (r1, z1)], mat, seg=6, smooth=False, cap_top=True, cap_bottom=True)
    if bevel > 0:
        m = ob.modifiers.new("bev", "BEVEL")
        m.width = bevel
        m.segments = 2
        m.limit_method = "ANGLE"
        m.angle_limit = math.radians(20)
    return ob


def rivet(name, pos, r=0.016, mat="Bronze"):
    return ellipsoid(name, pos, (r, r, r), mat, seg=10, rings=6)


# =====================================================================
#  步兵各部件
# =====================================================================

def build_base():
    hex_prism("base_plinth", 1.94, 1.90, 0.00, 0.085, "Bronze", bevel=0.022)
    hex_prism("base_mid", 1.83, 1.79, 0.085, 0.335, "Iron", bevel=0.028)
    hex_prism("base_top", 1.635, 1.60, 0.335, 0.44, "FactionBase", bevel=0.02)
    # 顶面外圈细铜线
    torus("base_ring_out", (0, 0, 0.446), 1.50, 0.014, "Bronze", seg=6, mseg=8)
    # 兵站立的青铜圆台
    revolve("base_platform", [(0.62, 0.44), (0.615, 0.462), (0.59, 0.478), (0.56, 0.48)],
            "Bronze", seg=48, cap_top=True, smooth=True)
    revolve("base_platform_in", [(0.44, 0.482), (0.43, 0.492), (0.40, 0.496)],
            "Bronze", seg=48, cap_top=True, smooth=True)


def build_legs():
    for sx in (-1, 1):
        x = sx * 0.225
        # 裤腿
        pts = cr_path([(x, 0.01, 1.04), (sx * 0.235, -0.015, 0.88), (sx * 0.245, -0.03, 0.72),
                       (sx * 0.235, 0.015, 0.60)], per=3)
        rad = [0.185 - 0.05 * i / (len(pts) - 1) for i in range(len(pts))]

        def wr(t, th):
            return 1.0 + 0.05 * math.sin(6 * th + 9 * t) * math.sin(math.pi * min(1.0, t * 1.6))

        tube(f"leg_{sx}", pts, rad, "Cloth", seg=14, up=(0, -1, 0), wrinkle=wr, u_rep=2, v_rep=2.2)
        # 靴
        box(f"boot_sole_{sx}", (x, -0.07, 0.525), (0.31, 0.62, 0.085), "LeatherDark", bevel=0.038)
        box(f"boot_heel_{sx}", (x, 0.155, 0.55), (0.27, 0.20, 0.105), "LeatherDark", bevel=0.03)
        ellipsoid(f"boot_toe_{sx}", (x, -0.275, 0.585), (0.15, 0.125, 0.092), "Leather", seg=24, rings=12)
        ellipsoid(f"boot_vamp_{sx}", (x, -0.095, 0.60), (0.143, 0.205, 0.105), "Leather", seg=28, rings=14)
        # 靴筒
        tube(f"boot_shaft_{sx}", [(x, 0.045, 0.55), (x, 0.04, 0.66), (x, 0.035, 0.78)],
             [0.132, 0.125, 0.135], "LeatherDark", seg=18, up=(0, -1, 0), u_rep=2, v_rep=2.0)
        # 翻口
        revolve(f"boot_cuff_{sx}", [(0.142, 0.76), (0.165, 0.785), (0.16, 0.825), (0.148, 0.845)],
                "Leather", seg=24, center=(x, 0.035), fold_amp=[0.02, 0.03, 0.03, 0.02], fold_n=8,
                solidify=0.016, subdiv=1, smooth=True)
        # 靴筒皮带
        torus(f"boot_strap_{sx}", (x, 0.04, 0.665), 0.132, 0.020, "Leather", seg=24, mseg=8)
        box(f"boot_buckle_{sx}", (x + sx * 0.12, 0.02, 0.665), (0.03, 0.055, 0.055), "Bronze", bevel=0.01, rot=(0, 0, 0))
        # 脚背皮带（弧形）
        arc = cr_path([(x - 0.135, -0.10, 0.60), (x - 0.07, -0.11, 0.67), (x, -0.112, 0.695),
                       (x + 0.07, -0.11, 0.67), (x + 0.135, -0.10, 0.60)], per=3)
        tube(f"boot_instep_{sx}", arc, 0.020, "Leather", seg=8, up=(0, -1, 0), flat=(1.0, 0.55), u_rep=1, v_rep=2)
        box(f"boot_instep_buckle_{sx}", (x + sx * 0.045, -0.118, 0.69), (0.05, 0.018, 0.036), "Bronze",
            bevel=0.008)


def torso_profile():
    keys = [(1.18, 0.385), (1.30, 0.415), (1.42, 0.452), (1.55, 0.468), (1.64, 0.442),
            (1.70, 0.375), (1.74, 0.285), (1.765, 0.215)]
    prof = []
    steps = 26
    for i in range(steps + 1):
        t = i / steps
        z = 1.18 + (1.765 - 1.18) * t
        for k in range(len(keys) - 1):
            z0, r0 = keys[k]
            z1, r1 = keys[k + 1]
            if z <= z1 or k == len(keys) - 2:
                f = (z - z0) / (z1 - z0)
                f = max(0.0, min(1.0, f))
                r = r0 + (r1 - r0) * f
                break
        # 绗缝的横向鼓包
        ripple = 0.008 * math.sin(z * math.pi * 26) if 0.12 < t < 0.85 else 0.0
        prof.append((r + ripple, z))
    return prof


def build_torso():
    revolve("torso", torso_profile(), "Faction", seg=56, ysc=0.76, fold_amp=None, u_rep=3.0, v_rep=2.2,
            cap_top=True, smooth=True, subdiv=1)
    # 颈
    tube("neck", [(0, 0.02, 1.69), (0, 0.01, 1.78), (0, 0.005, 1.88)], [0.135, 0.122, 0.118],
         "Skin", seg=20, up=(0, -1, 0), u_rep=1, v_rep=1)


def build_skirt():
    # 罩袍下摆：腰 → 摆，带垂褶
    prof = [(0.385, 1.22), (0.40, 1.18), (0.425, 1.10), (0.46, 1.01), (0.50, 0.94), (0.525, 0.875)]
    amp = [0.005, 0.012, 0.025, 0.045, 0.062, 0.072]
    revolve("tunic_skirt", prof, "Faction", seg=64, ysc=0.80, fold_amp=amp, fold_n=9, fold_phase=0.4,
            hem_wave=0.022, u_rep=3.2, v_rep=2.0, solidify=0.022, subdiv=1, smooth=True)


def build_belt_and_gear():
    # 腰带（皮革）
    prof = [(0.432, 1.235), (0.447, 1.245), (0.447, 1.345), (0.432, 1.355)]
    revolve("belt", prof, "Leather", seg=56, ysc=0.78, u_rep=3.0, v_rep=2.0, solidify=0.014, smooth=True)
    # 带扣
    torus("buckle", (0, -0.352, 1.295), 0.062, 0.014, "Bronze", seg=28, mseg=8, axis="Y", ysc=1.0)
    box("buckle_prong", (0, -0.358, 1.295), (0.016, 0.02, 0.13), "Bronze", bevel=0.006)
    # 垂下的带尾 + 铜尾箍
    box("belt_tail", (0.07, -0.345, 1.165), (0.075, 0.02, 0.26), "Leather", bevel=0.008, rot=(0.08, 0, 0.12))
    box("belt_tail_chape", (0.085, -0.332, 1.045), (0.085, 0.028, 0.05), "Bronze", bevel=0.01, rot=(0.08, 0, 0.12))

    # 斜挎皮带（右肩 → 左腰）
    pts = cr_path([(-0.36, 0.03, 1.72), (-0.34, -0.235, 1.665), (-0.22, -0.335, 1.55),
                   (-0.06, -0.365, 1.41), (0.10, -0.345, 1.305), (0.28, -0.285, 1.245),
                   (0.42, -0.12, 1.235)], per=4)
    tube("baldric", pts, 0.052, "Leather", seg=10, up=(0, -1, 0), flat=(0.32, 1.0), u_rep=1, v_rep=2.5)
    box("baldric_buckle", (0.01, -0.385, 1.375), (0.085, 0.024, 0.105), "Bronze", bevel=0.012,
        rot=(0.15, 0, -0.22))

    # 右腰小包
    box("pouch", (-0.44, -0.25, 1.09), (0.20, 0.11, 0.23), "LeatherDark", bevel=0.035, rot=(0.05, 0.15, -0.25))
    box("pouch_flap", (-0.442, -0.262, 1.175), (0.215, 0.125, 0.085), "Leather", bevel=0.028, rot=(0.05, 0.15, -0.25))
    rivet("pouch_stud", (-0.425, -0.322, 1.15), 0.022, "Bronze")

    # 左腰匕首（带鞘）
    sheath = cr_path([(0.40, -0.235, 1.14), (0.44, -0.27, 1.02), (0.465, -0.285, 0.86), (0.47, -0.285, 0.79)], per=4)
    tube("dagger_sheath", sheath, 0.048, "LeatherDark", seg=12, up=(0, -1, 0), flat=(0.55, 1.0), u_rep=1, v_rep=2.5)
    ellipsoid("dagger_chape", (0.47, -0.285, 0.775), (0.03, 0.03, 0.05), "Bronze", seg=14, rings=8)
    box("dagger_guard", (0.398, -0.232, 1.155), (0.15, 0.05, 0.032), "Bronze", bevel=0.01, rot=(0.25, 0.1, 0.2))
    tube("dagger_grip", cr_path([(0.398, -0.232, 1.16), (0.39, -0.228, 1.21), (0.383, -0.222, 1.26)], per=3),
         [0.028, 0.027, 0.024], "Leather", seg=12, up=(0, -1, 0), u_rep=1, v_rep=3)
    ellipsoid("dagger_pommel", (0.382, -0.221, 1.275), (0.036, 0.032, 0.036), "Bronze", seg=14, rings=8)
    tube("dagger_hanger", cr_path([(0.335, -0.30, 1.30), (0.36, -0.27, 1.285), (0.385, -0.235, 1.265)], per=3),
         0.018, "Leather", seg=8, up=(0, -1, 0))


def build_cloak():
    cols, rows = 25, 16
    verts = []
    for i in range(rows):
        t = i / (rows - 1)
        z = 1.735 - t * 1.15
        halfw = 0.40 + 0.26 * (t ** 0.8)
        for j in range(cols):
            s = -1 + 2 * j / (cols - 1)
            x = s * halfw
            y = 0.15 + 0.25 * (t ** 0.7)
            # 贴着肩背的弧度：中间更靠后，两侧包向前
            y += -0.13 * (1 - t) ** 2 * (s * s)
            amp = 0.018 + 0.074 * t
            y += amp * math.sin(3.0 * math.pi * s + 0.7 * t + 0.3) + 0.4 * amp * math.sin(6.0 * math.pi * s - 1.1 * t)
            y += 0.22 * amp * math.sin(9.0 * math.pi * s + 1.7 * t)
            x += 0.022 * math.sin(2.4 * math.pi * s) * t
            z2 = z + (0.05 * math.sin(2.1 * math.pi * s + 0.4) + 0.03 * math.sin(3.4 * math.pi * s)) * t ** 1.5
            verts.append((x, y, z2))
    faces, uvs = [], []
    for i in range(rows - 1):
        for j in range(cols - 1):
            a = i * cols + j
            faces.append((a, a + 1, a + cols + 1, a + cols))
            u0, u1 = j / (cols - 1) * 2.4, (j + 1) / (cols - 1) * 2.4
            v0, v1 = i / (rows - 1) * 2.6, (i + 1) / (rows - 1) * 2.6
            uvs += [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
    ob = make_obj("cloak", verts, faces, "FactionDark", uvs)
    add_solidify(ob, 0.024)
    add_subsurf(ob, 1)

    # 披风领圈（垫肩布）
    revolve("cowl", [(0.415, 1.615), (0.385, 1.67), (0.345, 1.745), (0.275, 1.80)], "FactionDark",
            seg=48, ysc=0.82, fold_amp=[0.05, 0.055, 0.045, 0.02], fold_n=7, fold_phase=0.5,
            u_rep=2.6, v_rep=2.2, solidify=0.022, subdiv=1, smooth=True)

    # 胸前披风扣：左右圆盘 + 挂链
    for sx in (-1, 1):
        ellipsoid(f"clasp_{sx}", (sx * 0.345, -0.30, 1.70), (0.075, 0.028, 0.075), "Bronze", seg=20, rings=10,
                  rot=(0, 0, sx * -0.25))
        rivet(f"clasp_boss_{sx}", (sx * 0.345, -0.325, 1.70), 0.03, "Bronze")
    chain = cr_path([(-0.31, -0.31, 1.695), (-0.16, -0.365, 1.66), (0, -0.385, 1.635), (0.16, -0.365, 1.66),
                     (0.31, -0.31, 1.695)], per=4)
    tube("clasp_chain", chain, 0.017, "Bronze", seg=8, up=(0, -1, 0), flat=(1.0, 0.8), u_rep=1, v_rep=4)


def build_pauldrons():
    for sx in (-1, 1):
        cx = sx * 0.505
        dome(f"pauldron_{sx}", (cx, 0.0, 1.605), (0.225, 0.205, 0.175), "Steel",
             theta_max=math.radians(82), seg=32, rings=9, rot=(0, sx * math.radians(26), 0),
             solidify=0.022, subdiv=1, u_rep=2, v_rep=2)
        revolve(f"pauldron_lame_{sx}", [(0.205, 1.585), (0.245, 1.53), (0.228, 1.505)], "Steel",
                seg=32, center=(sx * 0.50, 0.0), ysc=0.92, solidify=0.02, subdiv=1, smooth=True,
                fold_amp=[0.008, 0.015, 0.02], fold_n=10)
        # 沿甲壳下缘的铜包边（与甲壳同一旋转，贴合边缘）
        Rm = Euler((0, sx * math.radians(26), 0), "XYZ").to_matrix()
        thm = math.radians(82)
        rim_pts = []
        for k in range(41):
            th = TAU * k / 40
            v = Vector((0.225 * math.sin(thm) * math.cos(th), 0.205 * math.sin(thm) * math.sin(th),
                        0.175 * math.cos(thm)))
            rim_pts.append(Rm @ v + Vector((cx, 0.0, 1.605)))
        tube(f"pauldron_rim_{sx}", rim_pts, 0.014, "Bronze", seg=8, up=(0, 0, 1), u_rep=2, v_rep=2, caps=False)
        # 铆钉（贴在甲壳前外侧）
        for k, (dx, dy, dz) in enumerate([(-0.03, -0.178, 0.062), (0.055, -0.158, 0.045),
                                          (0.02, -0.105, 0.128)]):
            rivet(f"pauldron_rivet_{sx}_{k}", (cx + sx * dx, dy, 1.605 + dz), 0.019, "Bronze")


def build_arms():
    # 右臂（-X）：持矛
    r_ctrl = [(-0.455, 0.00, 1.62), (-0.57, -0.05, 1.50), (-0.655, -0.11, 1.36),
              (-0.62, -0.25, 1.37), (-0.535, -0.375, 1.395)]
    r_pts = cr_path(r_ctrl, per=4)
    n = len(r_pts)
    r_rad = [0.17 - 0.075 * (i / (n - 1)) ** 0.9 for i in range(n)]

    def wr_r(t, th):
        return 1.0 + 0.045 * math.sin(5 * th + 6 * t) * math.sin(math.pi * min(1.0, (t - 0.12) * 2.2))

    tube("arm_R", r_pts, r_rad, "Faction", seg=16, up=(0, -1, 0), wrinkle=wr_r, u_rep=1.5, v_rep=2.2)
    # 左臂（+X）：持盾
    l_ctrl = [(0.455, 0.00, 1.62), (0.57, -0.05, 1.50), (0.655, -0.11, 1.36),
              (0.635, -0.21, 1.36), (0.60, -0.285, 1.36)]
    l_pts = cr_path(l_ctrl, per=4)
    l_rad = [0.17 - 0.075 * (i / (n - 1)) ** 0.9 for i in range(n)]
    tube("arm_L", l_pts, l_rad, "Faction", seg=16, up=(0, -1, 0), wrinkle=wr_r, u_rep=1.5, v_rep=2.2)
    # 皮护腕：取前臂段
    for tag, pts in (("R", r_pts), ("L", l_pts)):
        start = int(len(pts) * 0.52)
        sub = pts[start:]
        rad = [0.128 - 0.022 * (i / (len(sub) - 1)) for i in range(len(sub))]
        tube(f"bracer_{tag}", sub, rad, "Leather", seg=16, up=(0, -1, 0), u_rep=1.5, v_rep=2.4)
        # 护腕束带
        for k, frac in enumerate((0.2, 0.72)):
            idx = min(len(sub) - 2, max(1, int(frac * (len(sub) - 1))))
            c = sub[idx]
            t_dir = (sub[idx + 1] - sub[idx - 1]).normalized()
            ring_pts = []
            for a in range(17):
                th = TAU * a / 16
                # 以切向为轴的圆环（近似垂直前臂）
                ref = Vector((0, -1, 0))
                u = (ref - t_dir * ref.dot(t_dir)).normalized()
                v = t_dir.cross(u)
                rr = 0.132 - 0.02 * frac
                ring_pts.append(c + (u * math.cos(th) + v * math.sin(th)) * rr)
            # 闭合环：用首尾重合的 tube（caps 隐藏）
            tube(f"bracer_strap_{tag}_{k}", ring_pts, 0.016, "LeatherDark", seg=8, up=(0, 0, 1),
                 flat=(0.6, 1.0), u_rep=1, v_rep=2)
        # 护腕扣（外侧）
        tip = sub[len(sub) // 2]
        sx = -1 if tag == "R" else 1
        box(f"bracer_buckle_{tag}", (tip.x + sx * 0.125, tip.y - 0.01, tip.z + 0.01), (0.028, 0.055, 0.06),
            "Bronze", bevel=0.009)


def _rot_dir(d, ang):
    ca, sa = math.cos(ang), math.sin(ang)
    return Vector((d.x * ca - d.y * sa, d.x * sa + d.y * ca, 0.0))


def grip_fist(tag, G, shaft_r, palm_dir):
    """在竖直握柄上做一只握紧的手。palm_dir: 从握柄指向手掌的水平单位向量。"""
    G = Vector(G)
    pd = Vector((palm_dir[0], palm_dir[1], 0.0)).normalized()
    front = Vector((0, -1, 0))
    sign = -pd.x if abs(pd.x) > 0.5 else 0.0
    if sign == 0.0:
        sign = 1.0 if pd.cross(front).z > 0 else -1.0

    # 皮手套（比裸手更贴合盔甲兵的装束，也避免手指并拢时的“面团感”）
    glove = "Leather"
    palm_c = G + pd * 0.085
    ellipsoid(f"palm_{tag}", palm_c, (0.072, 0.060, 0.092), glove, seg=20, rings=12)
    # 手指（4 根，从掌侧绕过握柄前方到对侧）
    for k, dz in enumerate((0.060, 0.022, -0.016, -0.052)):
        fpts = []
        rad = []
        for s_i in range(6):
            s = s_i / 5.0
            ang = 0.30 - s * (math.pi + 0.10)
            r_ring = shaft_r + 0.017 + 0.004 * math.sin(math.pi * s)
            p = G + _rot_dir(pd, ang * sign) * r_ring + Vector((0, 0, dz - 0.006 * s))
            fpts.append(p)
            rad.append(0.0205 - 0.006 * s)
        tube(f"finger_{tag}_{k}", fpts, rad, glove, seg=8, up=pd, u_rep=1, v_rep=1)
        # 指节 + 钢护钉
        kc = G + pd * (shaft_r + 0.035) + Vector((0, 0, dz + 0.004))
        rivet(f"knuckle_{tag}_{k}", kc, 0.028, glove)
        rivet(f"knuckle_stud_{tag}_{k}", kc + pd * 0.020, 0.011, "Steel")
    # 拇指
    tp = [G + pd * 0.070 + front * 0.02 + Vector((0, 0, 0.058)),
          G + pd * 0.030 + front * 0.060 + Vector((0, 0, 0.075)),
          G - pd * 0.010 + front * 0.070 + Vector((0, 0, 0.070)),
          G - pd * 0.045 + front * 0.050 + Vector((0, 0, 0.060))]
    tube(f"thumb_{tag}", cr_path(tp, per=3), [0.026, 0.024, 0.020, 0.016], glove, seg=10, up=(0, 0, 1), u_rep=1, v_rep=1)


def build_hands():
    grip_fist("R", (-0.57, -0.44, 1.40), 0.041, (1.0, 0.03))
    grip_fist("L", (0.63, -0.335, 1.36), 0.030, (-1.0, 0.0))


# ------------------------------ 头部 ------------------------------

FACE_C = Vector((0.0, 0.005, 1.985))
FACE_R = (0.232, 0.245, 0.250)


def _g(a, s):
    return math.exp(-(a / s) ** 2)


def face_scale(lon, lat):
    f = 1.0
    f += 0.016 * _g(lat - 0.20, 0.11) * _g(lon, 0.60)                       # 眉骨
    f -= 0.034 * (_g(lon - 0.31, 0.125) + _g(lon + 0.31, 0.125)) * _g(lat - 0.10, 0.09)   # 眼窝
    f += 0.072 * _g(lon, 0.10) * _g(lat + 0.06, 0.20)                       # 鼻梁
    f += 0.020 * _g(lat + 0.21, 0.06) * _g(lon, 0.055)                      # 鼻尖
    f += 0.013 * (_g(lon - 0.125, 0.065) + _g(lon + 0.125, 0.065)) * _g(lat + 0.21, 0.06)  # 鼻翼
    f += 0.020 * (_g(lon - 0.55, 0.22) + _g(lon + 0.55, 0.22)) * _g(lat + 0.16, 0.16)      # 颧骨
    f -= 0.010 * _g(lat + 0.42, 0.032) * _g(lon, 0.34)                      # 嘴缝
    f += 0.010 * _g(lat + 0.375, 0.03) * _g(lon, 0.26)                      # 上唇
    f += 0.011 * _g(lat + 0.465, 0.035) * _g(lon, 0.22)                     # 下唇
    f += 0.024 * _g(lat + 0.68, 0.12) * _g(lon, 0.28)                       # 下巴
    f += 0.022 * _g(lat + 0.50, 0.22)                                       # 下颌加宽
    return f


def face_point(lon, lat, extra=0.0):
    f = face_scale(lon, lat)
    cl = math.cos(lat)
    x = FACE_R[0] * cl * math.sin(lon)
    y = -FACE_R[1] * cl * math.cos(lon)
    z = FACE_R[2] * math.sin(lat)
    p = FACE_C + Vector((x * f, y * f, z * f))
    if extra != 0.0:
        n = Vector((x * f / (FACE_R[0] ** 2), y * f / (FACE_R[1] ** 2), z * f / (FACE_R[2] ** 2)))
        if n.length > 1e-9:
            p = p + n.normalized() * extra
    return p


def build_head():
    # 头部：经纬网格 + 五官位移
    lon_seg, lat_rings = 72, 44
    verts, faces, uvs = [], [], []
    for k in range(1, lat_rings):
        lat = -math.pi / 2 + math.pi * k / lat_rings
        for j in range(lon_seg):
            lon = -math.pi + TAU * j / lon_seg
            verts.append(face_point(lon, lat))
    top = len(verts)
    verts.append(face_point(0, math.pi / 2))
    bot = len(verts)
    verts.append(face_point(0, -math.pi / 2))
    for j in range(lon_seg):
        j2 = (j + 1) % lon_seg
        faces.append((top, j, j2))
        uvs += [((j + 0.5) / lon_seg * 2, 1.0), (j / lon_seg * 2, 0.99), ((j + 1) / lon_seg * 2, 0.99)]
    for k in range(lat_rings - 2):
        for j in range(lon_seg):
            j2 = (j + 1) % lon_seg
            a = k * lon_seg + j
            b = k * lon_seg + j2
            c = (k + 1) * lon_seg + j2
            d = (k + 1) * lon_seg + j
            faces.append((a, b, c, d))
            v0 = (k + 1) / lat_rings * 2
            v1 = (k + 2) / lat_rings * 2
            uvs += [(j / lon_seg * 2, v0), ((j + 1) / lon_seg * 2, v0),
                    ((j + 1) / lon_seg * 2, v1), (j / lon_seg * 2, v1)]
    last = (lat_rings - 2) * lon_seg
    for j in range(lon_seg):
        j2 = (j + 1) % lon_seg
        faces.append((bot, last + j2, last + j))
        uvs += [((j + 0.5) / lon_seg * 2, 0.0), ((j + 1) / lon_seg * 2, 0.01), (j / lon_seg * 2, 0.01)]
    make_obj("head", verts, faces, "Skin", uvs, smooth=True)

    # 眼睛
    for sx in (-1, 1):
        lon = sx * 0.31
        lat = 0.10
        p = face_point(lon, lat, 0.0)
        n = (p - FACE_C).normalized()
        eye_c = p - n * 0.030
        ellipsoid(f"eye_white_{sx}", eye_c, (0.044, 0.040, 0.037), "EyeWhite", seg=20, rings=12)
        # 虹膜（朝前）
        ic = eye_c + Vector((0, -0.030, 0.0))
        ellipsoid(f"iris_{sx}", ic, (0.020, 0.011, 0.020), "Eye", seg=16, rings=8)
        # 上眼睑
        lid = []
        for s_i in range(7):
            s = -1 + 2 * s_i / 6
            lid.append(Vector((eye_c.x + s * 0.045, eye_c.y - 0.028, eye_c.z + 0.030 * math.sqrt(max(0.0, 1 - s * s)) + 0.004)))
        tube(f"eyelid_{sx}", lid, [0.007, 0.010, 0.011, 0.011, 0.010, 0.009, 0.007], "Skin", seg=8,
             up=(0, 0, 1), u_rep=1, v_rep=1)
        # 眉毛：内低外高
        bp = []
        for s_i in range(6):
            s = s_i / 5.0
            bp.append(face_point(sx * (0.13 + 0.44 * s), 0.215 + 0.075 * s, 0.014))
        tube(f"brow_{sx}", bp, [0.014, 0.016, 0.015, 0.012, 0.008, 0.004], "Hair", seg=8,
             up=(0, -1, 0), flat=(0.8, 1.0), u_rep=1, v_rep=1)
        # 耳朵
        ellipsoid(f"ear_{sx}", (sx * 0.228, 0.01, 2.0), (0.034, 0.055, 0.085), "Skin", seg=16, rings=10,
                  rot=(0, 0, sx * 0.15))

    # 嘴缝
    mp = []
    for s_i in range(9):
        s = -1 + 2 * s_i / 8
        mp.append(face_point(s * 0.27, -0.415 - 0.012 * s * s, 0.006))
    tube("mouth_line", mp, [0.003, 0.0045, 0.0055, 0.006, 0.006, 0.006, 0.0055, 0.0045, 0.003],
         "Mouth", seg=8, up=(0, -1, 0), flat=(0.6, 1.0), u_rep=1, v_rep=1)

    # 胡须：下颌胡 + 八字胡
    cols, rowsn = 25, 9
    bv, bf, bu = [], [], []
    for i in range(rowsn):
        lat = -0.50 - i / (rowsn - 1) * 0.55
        for j in range(cols):
            lon = -0.86 + 1.72 * j / (cols - 1)
            extra = 0.013 + 0.006 * math.sin(lon * 21) * math.cos(lat * 15)
            bv.append(face_point(lon, lat, extra))
    for i in range(rowsn - 1):
        for j in range(cols - 1):
            a = i * cols + j
            bf.append((a, a + 1, a + cols + 1, a + cols))
            bu += [(j / (cols - 1), i / (rowsn - 1)), ((j + 1) / (cols - 1), i / (rowsn - 1)),
                   ((j + 1) / (cols - 1), (i + 1) / (rowsn - 1)), (j / (cols - 1), (i + 1) / (rowsn - 1))]
    ob = make_obj("beard", bv, bf, "Hair", bu)
    add_solidify(ob, 0.012)
    for sx in (-1, 1):
        cp = []
        for s_i in range(5):
            s = s_i / 4.0
            cp.append(face_point(sx * (0.03 + 0.40 * s), -0.285 - 0.115 * (s ** 1.4), 0.013))
        tube(f"mustache_{sx}", cp, [0.017, 0.019, 0.017, 0.013, 0.007], "Hair", seg=8, up=(0, -1, 0),
             flat=(0.7, 1.0), u_rep=1, v_rep=1)


def build_helmet():
    # 盔体
    prof = [(0.305, 2.115), (0.314, 2.16), (0.307, 2.235), (0.288, 2.325), (0.258, 2.415),
            (0.218, 2.50), (0.172, 2.575), (0.122, 2.63), (0.066, 2.672), (0.0, 2.69)]
    revolve("helm_dome", prof, "Steel", seg=56, ysc=0.97, u_rep=3.0, v_rep=2.0, smooth=True)
    # 眉箍（青铜）
    torus("helm_browband", (0, 0, 2.16), 0.312, 0.026, "Bronze", seg=56, mseg=10, axis="Z", ysc=0.97)
    torus("helm_rim", (0, 0, 2.105), 0.302, 0.015, "Steel", seg=56, mseg=8, axis="Z", ysc=0.97)
    # 十字加固带（前后 / 左右）
    fb = [(0, -0.318, 2.16), (0, -0.305, 2.26), (0, -0.283, 2.37), (0, -0.245, 2.475), (0, -0.180, 2.575),
          (0, -0.02, 2.70), (0, 0.180, 2.575), (0, 0.245, 2.475), (0, 0.283, 2.37), (0, 0.305, 2.26), (0, 0.318, 2.16)]
    tube("helm_band_fb", cr_path(fb, per=3), 0.019, "Bronze", seg=8, up=(0, 0, 1), flat=(0.5, 1.0), u_rep=1, v_rep=2)
    lr = [(-0.318, 0, 2.16), (-0.305, 0, 2.26), (-0.283, 0, 2.37), (-0.245, 0, 2.475), (-0.180, 0, 2.575),
          (-0.02, 0, 2.70), (0.180, 0, 2.575), (0.245, 0, 2.475), (0.283, 0, 2.37), (0.305, 0, 2.26), (0.318, 0, 2.16)]
    tube("helm_band_lr", cr_path(lr, per=3), 0.019, "Bronze", seg=8, up=(0, 0, 1), flat=(0.5, 1.0), u_rep=1, v_rep=2)
    # 铆钉
    for k in range(10):
        a = TAU * k / 10 + 0.31
        rivet(f"helm_rivet_{k}", (0.305 * math.cos(a), 0.295 * math.sin(a), 2.16), 0.017, "Bronze")

    # 鼻梁护片
    nasal = [(0, -0.318, 2.185), (0, -0.332, 2.12), (0, -0.350, 2.05), (0, -0.368, 1.985)]
    tube("helm_nasal", cr_path(nasal, per=3), [0.030, 0.028, 0.027, 0.026], "Steel", seg=8, up=(0, -1, 0),
         flat=(0.42, 1.0), u_rep=1, v_rep=2)
    ellipsoid("helm_nasal_tip", (0, -0.372, 1.975), (0.024, 0.020, 0.036), "Steel", seg=14, rings=8)
    rivet("helm_nasal_rivet", (0, -0.345, 2.155), 0.013, "Bronze")

    # 护颊（左、右）
    rows = [(0.305, 2.155), (0.301, 2.07), (0.288, 1.99), (0.258, 1.915)]
    partial_revolve("cheek_L", rows, "Steel", math.radians(-54), math.radians(4), seg=18, ysc=0.96,
                    u_rep=1.2, v_rep=2.0, solidify=0.018, subdiv=1)
    partial_revolve("cheek_R", rows, "Steel", math.radians(-184), math.radians(-126), seg=18, ysc=0.96,
                    u_rep=1.2, v_rep=2.0, solidify=0.018, subdiv=1)
    # 护颊铜边（前缘细条）
    for tag, a in (("L", math.radians(-54)), ("R", math.radians(-126))):
        pts = [(r * math.cos(a), r * math.sin(a) * 0.96, z) for (r, z) in rows]
        tube(f"cheek_trim_{tag}", cr_path(pts, per=3), 0.012, "Bronze", seg=8, up=(0, 0, 1), u_rep=1, v_rep=2)

    # 锁甲护颈帘（从两侧绕到后脑）
    arows = [(0.309, 2.115), (0.318, 2.05), (0.326, 1.98), (0.334, 1.91), (0.345, 1.845), (0.36, 1.79)]
    partial_revolve("aventail", arows, "Mail", math.radians(-4), math.radians(186), seg=40, ysc=0.92,
                    fold_amp=[0.0, 0.0, 0.005, 0.01, 0.018, 0.022], fold_n=9, u_rep=7.0, v_rep=3.2,
                    solidify=0.012, subdiv=0)

    # 盔缨座
    comb = [(0, -0.165, 2.52), (0, -0.10, 2.63), (0, -0.02, 2.685), (0, 0.08, 2.65), (0, 0.165, 2.52)]
    tube("crest_holder", cr_path(comb, per=4), 0.032, "Bronze", seg=10, up=(0, 0, 1), flat=(0.7, 0.6), u_rep=1, v_rep=2)

    # 羽饰：18 缕马鬃，向后飘
    rng = random.Random(7)
    n_str = 18
    for k in range(n_str):
        u = k / (n_str - 1)
        base = Vector((rng.uniform(-0.035, 0.035), -0.095 + 0.19 * u, 2.665 + 0.02 * math.sin(math.pi * u)))
        height = 0.20 + rng.uniform(0, 0.06)
        sweep = 0.22 + 0.10 * math.sin(math.pi * u) + rng.uniform(0, 0.05)
        side = (0.02 + rng.uniform(0, 0.05)) * (1 if k % 2 else -1)
        ctrl = [base,
                base + Vector((side * 0.4, 0.015, height * 0.55)),
                base + Vector((side, 0.08, height)),
                base + Vector((side * 1.3, sweep * 0.55, height * 0.93)),
                base + Vector((side * 1.5, sweep, height * 0.62)),
                base + Vector((side * 1.6, sweep * 1.15, height * 0.32))]
        pts = cr_path(ctrl, per=4)
        rad = [0.024 - 0.018 * (i / (len(pts) - 1)) ** 0.8 for i in range(len(pts))]
        mat = "FactionDark" if k in (3, 9, 14) else "Faction"
        tube(f"plume_{k}", pts, rad, mat, seg=6, up=(0, 0, 1), u_rep=1, v_rep=2)


def build_spear():
    sx, sy = -0.57, -0.44
    # 杆
    tube("spear_shaft", cr_path([(sx, sy, 0.50), (sx, sy, 1.4), (sx, sy, 2.2), (sx, sy, 2.68)], per=2),
         [0.042, 0.040, 0.037, 0.036], "Wood", seg=14, up=(0, -1, 0), u_rep=1.0, v_rep=3.2)
    # 尾箍（青铜，落到底座台上）
    revolve("spear_butt", [(0.036, 0.44), (0.052, 0.47), (0.054, 0.54), (0.044, 0.56)], "Bronze",
            seg=16, center=(sx, sy), cap_top=True, smooth=True)
    # 握把缠皮
    revolve("spear_grip", [(0.043, 1.22), (0.047, 1.235), (0.046, 1.60), (0.042, 1.615)], "LeatherDark",
            seg=16, center=(sx, sy), fold_amp=[0.01, 0.03, 0.03, 0.01], fold_n=14, smooth=True, cap_top=True)
    for z in (1.225, 1.605):
        torus(f"spear_grip_ring_{z}", (sx, sy, z), 0.047, 0.012, "Bronze", seg=18, mseg=8)
    # 矛头套筒
    revolve("spear_socket", [(0.050, 2.655), (0.056, 2.685), (0.050, 2.76), (0.040, 2.80), (0.030, 2.82)],
            "Steel", seg=18, center=(sx, sy), smooth=True)
    torus("spear_socket_ring", (sx, sy, 2.675), 0.054, 0.011, "Bronze", seg=18, mseg=8)
    rivet("spear_socket_rivet", (sx, sy - 0.055, 2.70), 0.012, "Bronze")
    # 叶形矛刃（菱形截面）
    zs = [2.80, 2.84, 2.90, 2.97, 3.03, 3.08]
    ws = [0.030, 0.058, 0.082, 0.070, 0.040, 0.004]
    th = [0.030, 0.036, 0.034, 0.026, 0.016, 0.002]
    verts, faces = [], []
    for z, w, h in zip(zs, ws, th):
        base = len(verts)
        verts += [(sx + w, sy, z), (sx, sy - h / 2, z), (sx - w, sy, z), (sx, sy + h / 2, z)]
        if z != zs[0]:
            prev = base - 4
            for a in range(4):
                a2 = (a + 1) % 4
                faces.append((prev + a, prev + a2, base + a2, base + a))
    faces.append((len(verts) - 4, len(verts) - 3, len(verts) - 2, len(verts) - 1))
    faces.append((0, 3, 2, 1))
    make_obj("spear_blade", verts, faces, "Steel", smooth=False)


def build_shield():
    cx, cy, cz = 0.63, -0.40, 1.36
    R = 0.535

    def yf(r):
        return cy - (0.030 + 0.058 * (1.0 - (r / R) ** 2))

    # 正面（势力色盾面）
    seg = 64
    rings_r = [0.0, 0.06, 0.12, 0.18, 0.25, 0.32, 0.39, 0.45, 0.49, 0.515, 0.535]
    verts, faces, uvs = [], [], []
    center_idx = 0
    verts.append((cx, yf(0), cz))
    for rr in rings_r[1:]:
        for j in range(seg):
            th = TAU * j / seg
            verts.append((cx + rr * math.cos(th), yf(rr), cz + rr * math.sin(th)))
    for j in range(seg):
        j2 = (j + 1) % seg
        faces.append((center_idx, 1 + j2, 1 + j))
        uvs += [(0.5, 0.5), (0.5 + 0.5 * rings_r[1] / R * math.cos(TAU * j2 / seg), 0.5 + 0.5 * rings_r[1] / R * math.sin(TAU * j2 / seg)),
                (0.5 + 0.5 * rings_r[1] / R * math.cos(TAU * j / seg), 0.5 + 0.5 * rings_r[1] / R * math.sin(TAU * j / seg))]
    for k in range(len(rings_r) - 2):
        for j in range(seg):
            j2 = (j + 1) % seg
            a = 1 + k * seg + j
            b = 1 + k * seg + j2
            c = 1 + (k + 1) * seg + j2
            d = 1 + (k + 1) * seg + j
            faces.append((a, b, c, d))
            r0, r1 = rings_r[k + 1] / R, rings_r[k + 2] / R
            t0, t1 = TAU * j / seg, TAU * j2 / seg
            uvs += [(0.5 + 0.5 * r0 * math.cos(t0), 0.5 + 0.5 * r0 * math.sin(t0)),
                    (0.5 + 0.5 * r0 * math.cos(t1), 0.5 + 0.5 * r0 * math.sin(t1)),
                    (0.5 + 0.5 * r1 * math.cos(t1), 0.5 + 0.5 * r1 * math.sin(t1)),
                    (0.5 + 0.5 * r1 * math.cos(t0), 0.5 + 0.5 * r1 * math.sin(t0))]
    make_obj("shield_front", verts, faces, "Faction", [(u * 2.4, v * 2.4) for u, v in uvs], smooth=True)

    # 背面（木板）
    verts, faces, uvs = [], [], []
    verts.append((cx, yf(0) + 0.036, cz))
    for rr in rings_r[1:]:
        for j in range(seg):
            th = TAU * j / seg
            verts.append((cx + rr * math.cos(th), yf(rr) + 0.036, cz + rr * math.sin(th)))
    for j in range(seg):
        j2 = (j + 1) % seg
        faces.append((center_idx, 1 + j, 1 + j2))
        rb = rings_r[1]
        uvs += [(0.5, 0.5), (0.5 + 0.5 * rb / R * math.cos(TAU * j / seg), 0.5 + 0.5 * rb / R * math.sin(TAU * j / seg)),
                (0.5 + 0.5 * rb / R * math.cos(TAU * j2 / seg), 0.5 + 0.5 * rb / R * math.sin(TAU * j2 / seg))]
    for k in range(len(rings_r) - 2):
        for j in range(seg):
            j2 = (j + 1) % seg
            a = 1 + k * seg + j
            b = 1 + k * seg + j2
            c = 1 + (k + 1) * seg + j2
            d = 1 + (k + 1) * seg + j
            faces.append((a, d, c, b))
            r0, r1 = rings_r[k + 1] / R, rings_r[k + 2] / R
            t0, t1 = TAU * j / seg, TAU * j2 / seg
            uvs += [(0.5 + 0.5 * r0 * math.cos(t0), 0.5 + 0.5 * r0 * math.sin(t0)),
                    (0.5 + 0.5 * r1 * math.cos(t0), 0.5 + 0.5 * r1 * math.sin(t0)),
                    (0.5 + 0.5 * r1 * math.cos(t1), 0.5 + 0.5 * r1 * math.sin(t1)),
                    (0.5 + 0.5 * r0 * math.cos(t1), 0.5 + 0.5 * r0 * math.sin(t1))]
    make_obj("shield_back", verts, faces, "Wood", [(u * 3.0, v * 3.0) for u, v in uvs], smooth=True)

    # 铜包边
    torus("shield_rim", (cx, cy - 0.01, cz), R + 0.005, 0.030, "Bronze", seg=72, mseg=12, axis="Y")
    # 内圈装饰线
    torus("shield_inner_ring", (cx, cy - 0.086, cz), 0.40, 0.010, "Bronze", seg=72, mseg=8, axis="Y")
    # 盾脐 + 法兰
    ellipsoid("shield_boss", (cx, cy - 0.092, cz), (0.145, 0.088, 0.145), "Steel", seg=32, rings=16)
    torus("shield_boss_ring", (cx, cy - 0.096, cz), 0.155, 0.018, "Steel", seg=40, mseg=10, axis="Y")
    for k in range(8):
        a = TAU * k / 8 + 0.2
        rivet(f"shield_boss_rivet_{k}", (cx + 0.148 * math.cos(a), yf(0.148) - 0.012, cz + 0.148 * math.sin(a)),
              0.014, "Bronze")
    # 边缘铆钉
    for k in range(16):
        a = TAU * k / 16
        rr = R - 0.045
        rivet(f"shield_rim_rivet_{k}", (cx + rr * math.cos(a), yf(rr) - 0.016, cz + rr * math.sin(a)), 0.017, "Bronze")

    # 太阳芒纹章（8 道青铜浮雕）
    for k in range(8):
        ang = TAU * k / 8
        pts, rad = [], []
        for i in range(7):
            t = i / 6.0
            rr = 0.205 + t * 0.235
            pts.append((cx + rr * math.cos(ang), yf(rr) - 0.016, cz + rr * math.sin(ang)))
            rad.append(0.010 + 0.032 * math.sin(math.pi * t) ** 0.75)
        tube(f"shield_ray_{k}", pts, rad, "Bronze", seg=8, up=(0, -1, 0), flat=(0.3, 1.0), u_rep=1, v_rep=2)

    # 背面握持：竖向握把 + 前臂皮带环
    tube("shield_grip", [(cx, cy + 0.075, cz - 0.13), (cx, cy + 0.075, cz - 0.04), (cx, cy + 0.075, cz + 0.06),
                         (cx, cy + 0.075, cz + 0.15)], 0.030, "Wood", seg=10, up=(0, -1, 0), u_rep=1, v_rep=3)
    for dz in (-0.13, 0.15):
        box(f"shield_grip_cap_{dz}", (cx, cy + 0.075, cz + dz), (0.085, 0.075, 0.028), "Bronze", bevel=0.01)
    # 臂带：盾后一条皮革带（弧）
    strap = cr_path([(cx - 0.24, cy + 0.04, cz + 0.25), (cx - 0.05, cy + 0.13, cz + 0.30),
                     (cx + 0.16, cy + 0.10, cz + 0.30), (cx + 0.24, cy + 0.02, cz + 0.24)], per=3)
    tube("shield_armstrap", strap, 0.035, "Leather", seg=10, up=(0, -1, 0), flat=(0.32, 1.0), u_rep=1, v_rep=3)


def build():
    build_base()
    build_legs()
    build_torso()
    build_skirt()
    build_belt_and_gear()
    build_cloak()
    build_pauldrons()
    build_arms()
    build_hands()
    build_head()
    build_helmet()
    build_spear()
    build_shield()


def finalize():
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
    # 合并
    for ob in bpy.context.selected_objects:
        ob.select_set(False)
    for ob in OBJS:
        ob.select_set(True)
    body = next(ob for ob in OBJS if ob.name == "torso")
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.join()
    ob = bpy.context.object
    ob.name = "Infantry_Hi"
    ob.data.name = "Infantry_Hi"
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    # 统一法线朝向
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    me = ob.data
    tris = sum(len(p.vertices) - 2 for p in me.polygons)
    xs = [v.co.x for v in me.vertices]
    ys = [v.co.y for v in me.vertices]
    zs = [v.co.z for v in me.vertices]
    print("[HI] verts=%d polys=%d tris=%d mats=%d" % (len(me.vertices), len(me.polygons), tris, len(me.materials)))
    print("[HI] bounds x=[%.3f,%.3f] y=[%.3f,%.3f] z=[%.3f,%.3f]" % (min(xs), max(xs), min(ys), max(ys), min(zs), max(zs)))
    return ob, tris


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    make_textures()
    build()
    ob, tris = finalize()

    # 保存 .blend
    blend_path = os.path.join(HERE, "infantry_hi.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)

    # 导出 GLB
    glb_path = os.path.join(MODELS, "infantry_hi.glb")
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
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_animations=False,
        export_cameras=False,
        export_lights=False,
    )
    print("[HI] glb=%s size=%.1f KB" % (glb_path, os.path.getsize(glb_path) / 1024.0))
    print("[HI] blend=%s" % blend_path)
    print("[HI] DONE tris=%d" % tris)


main()
