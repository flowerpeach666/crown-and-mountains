# -*- coding: utf-8 -*-
"""
《王冠与山河》3D 军团棋 · 单卡样张（2026-12-18 定稿方向）

一个棋子 = 一支军团 = 一张卡片，牌面由 army_card_render.py 按数据动态生成；
本脚本负责：六角底座贴图 + 卡牌贴图渲染 + 组装成 GLB（Mesa 不依赖，纯 numpy + Pillow）。

样张数据（取自游戏 START_TEMPLATES 的真实编制组成）：
  步弓队（步2 弓1）×2 + 骑战队（骑2 步1）×1 + 重甲队（甲2 弓1）×1
  → 归并后 3 行：步弓队×2（步4 弓2）、骑战队（骑2 步1）、重甲队（甲2 弓1）
  → 合计 4 编制 12 队：步5 弓3 骑2 甲2
  组织度 / 血量目前不是游戏字段，样张用示意值 82/100、92%；经验对应 army.exp（示意 12/100）。

输出：textures/{army_base,army_card}.png
      models/army_counter.glb（base + main_card 两个节点）
运行：python gen_army_counter.py
"""
import json
import math
import pathlib
import struct

import numpy as np
from PIL import Image, ImageDraw, ImageFont

import gen_infantry_heraldry as H
from army_card_render import render_army_card, FONT_KAI

ROOT = pathlib.Path(__file__).resolve().parent
TEX = ROOT / "textures"
MODELS = ROOT / "models"
TEX.mkdir(exist_ok=True)
MODELS.mkdir(exist_ok=True)

FACTION = H.FACTION          # #c8553d 赭红水彩
INK = H.INK


# ============================================================ base texture helpers
def glyph(dr, ch, cx, cy, size, fill=INK, alpha=255):
    font = ImageFont.truetype(FONT_KAI, size)
    dr.text((cx, cy), ch, font=font, fill=fill + (alpha,), anchor="mm")


def finish(img, name):
    w, h = img.size
    arr = np.asarray(img.convert("RGB"), dtype=np.float32) / 255.0
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    r = np.sqrt(((xx - w / 2) / (w * 0.60)) ** 2 + ((yy - h / 2) / (h * 0.60)) ** 2)
    arr *= (1.0 - 0.14 * np.clip(r - 0.64, 0, 1))[..., None]
    out = Image.fromarray((np.clip(arr, 0, 1) * 255).astype(np.uint8), "RGB")
    out.save(TEX / name, optimize=True)
    print("tex", name, out.size)


def make_army_base():
    W = Hh = 1024
    cx = cy = 512
    rpx = H.RTOP / H.RTEX * 512
    rgb = H.paper_rgb(W, Hh, 811)
    pts = []
    for k in range(6):
        th = math.radians(30 + 60 * k)
        pts.append((cx - rpx * math.sin(th), cy - rpx * math.cos(th)))
    mask = Image.new("L", (W, Hh), 0)
    ImageDraw.Draw(mask).polygon([(int(x), int(y)) for x, y in pts], fill=255)
    rgb = H.apply_wash(rgb, mask, FACTION, 812, strength=0.58)
    img = Image.fromarray((np.clip(rgb, 0, 1) * 255).astype(np.uint8), "RGB").convert("RGBA")
    ink = Image.new("RGBA", (W, Hh), (0, 0, 0, 0))
    dr = ImageDraw.Draw(ink)

    def sc(f):
        return [(cx + (x - cx) * f, cy + (y - cy) * f) for x, y in pts]

    H.draw_jitter(dr, sc((rpx - 7) / rpx), 11, alpha=238, jitter=1.2, passes=2, seed=41)
    inner = sc((rpx - 40) / rpx)
    H.draw_jitter(dr, inner, 3, alpha=150, jitter=1.0, passes=1, seed=42)
    for x, y in inner:
        dr.ellipse([x - 4, y - 4, x + 4, y + 4], fill=INK + (170,))

    cy2 = int(cy + 0.64 * rpx)
    box = [cx - 200, cy2 - 58, cx + 200, cy2 + 58]
    dr.rounded_rectangle(box, radius=16, fill=(238, 226, 196, 238), outline=INK + (238,), width=6)
    dr.rounded_rectangle([box[0] + 9, box[1] + 9, box[2] - 9, box[3] - 9], radius=10,
                         outline=INK + (120,), width=2)
    glyph(dr, "军团", cx, cy2 - 3, 76)

    img = Image.alpha_composite(img, ink)
    finish(img, "army_base.png")


# ============================================================ geometry
def base_uv(x, z):
    return H.base_uv(x, z)


def base_mesh():
    m = H.Mesh()
    rot = math.radians(30)
    m.add("Ink", H.rod((0, 0.0, 0), (0, 0.07, 0), 1.74, 1.73, 6, rot=rot, ref=np.array([1.0, 0, 0])))
    m.add("PaperSide", H.rod((0, 0.07, 0), (0, 0.24, 0), 1.67, 1.65, 6, rot=rot, ref=np.array([1.0, 0, 0])))
    V = [(0.0, 0.246, 0.0)]
    UV = [base_uv(0.0, 0.0)]
    for k in range(6):
        th = math.radians(30 + 60 * k)
        x = -H.RTOP * math.sin(th)
        z = -H.RTOP * math.cos(th)
        V.append((x, 0.246, z))
        UV.append(base_uv(x, z))
    F = []
    for k in range(6):
        F.append([0, 1 + k, 1 + (k + 1) % 6])
    m.add("ArmyBase", (np.array(V), np.array(F)), np.array(UV))
    m.add("Bronze", H.rod((0, 0.066, 0), (0, 0.086, 0), 1.695, 1.69, 6, rot=rot, ref=np.array([1.0, 0, 0])))
    m.add("Ink", H.box((0.0, 0.35, 0.30), (1.08, 0.20, 0.26)))
    m.add("Bronze", H.box((0.0, 0.455, 0.30), (1.02, 0.03, 0.20)))
    return m


def card_mesh(face_mat, w, h, t):
    """以自身中心为原点的立牌：正面贴图、墨线剪影、侧面墨、背面纸色。"""
    m = H.Mesh()
    zf, zb = t / 2.0, -t / 2.0

    V = [(-w / 2, -h / 2, zf), (w / 2, -h / 2, zf), (w / 2, h / 2, zf), (-w / 2, h / 2, zf)]
    UV = [(0, 1), (1, 1), (1, 0), (0, 0)]
    F = [[0, 1, 2], [0, 2, 3]]
    m.add(face_mat, (np.array(V, float), np.array(F)), np.array(UV, float))

    sw, sh = w + 0.06, h + 0.06
    zs = zf - 0.006
    V2 = [(-sw / 2, -sh / 2, zs), (sw / 2, -sh / 2, zs), (sw / 2, sh / 2, zs), (-sw / 2, sh / 2, zs)]
    m.add("Ink", (np.array(V2, float), np.array(F)))

    Vs = []
    for x, y in [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]:
        Vs.append((x, y, zf))
        Vs.append((x, y, zb))
    Fw = []
    for i in range(4):
        j = (i + 1) % 4
        a, b, c, d = 2 * i, 2 * i + 1, 2 * j, 2 * j + 1
        Fw += [[a, c, b], [c, d, b]]
    Vs, Fw = H._orient(np.array(Vs, float), np.array(Fw), (0, 0, 0))
    m.add("Ink", (Vs, Fw))

    Vb = [(w / 2, -h / 2, zb), (-w / 2, -h / 2, zb), (-w / 2, h / 2, zb), (w / 2, h / 2, zb)]
    m.add("CardBack", (np.array(Vb, float), np.array(F)))
    return m


# ============================================================ materials / exporter
def srgb_to_linear(c):
    c = c / 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


MATS = {
    "Ink":       {"rgb": INK,              "metal": 0.00, "rough": 0.95},
    "PaperSide": {"rgb": (198, 178, 140),  "metal": 0.00, "rough": 0.96},
    "Bronze":    {"rgb": (168, 123, 64),   "metal": 0.55, "rough": 0.52},
    "CardBack":  {"rgb": (158, 136, 102),  "metal": 0.00, "rough": 0.95},
    "ArmyBase":  {"tex": "army_base.png",  "metal": 0.00, "rough": 0.94},
    "ArmyCard":  {"tex": "army_card.png",  "metal": 0.00, "rough": 0.92},
}
MAT_ORDER = list(MATS.keys())
MAT_INDEX = {k: i for i, k in enumerate(MAT_ORDER)}


def export_scene(glb_name, objects):
    """objects: list of (node_name, Mesh, (tx, ty, tz))，每个对象一个独立 mesh 节点。"""
    views, accessors, chunks = [], [], []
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

    meshes, nodes = [], []
    for name, mesh, trans in objects:
        prims = []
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
            prims.append({"attributes": at, "material": MAT_INDEX[mat], "mode": 4})
        mesh_idx = len(meshes)
        meshes.append({"name": name, "primitives": prims})
        node = {"mesh": mesh_idx, "name": name}
        if any(abs(v) > 1e-9 for v in trans):
            node["translation"] = [float(v) for v in trans]
        nodes.append(node)

    materials = []
    for mat in MAT_ORDER:
        spec = MATS[mat]
        factor = [1.0, 1.0, 1.0, 1.0] if "tex" in spec else [srgb_to_linear(c) for c in spec["rgb"]] + [1.0]
        pbr = {"baseColorFactor": factor, "metallicFactor": spec["metal"], "roughnessFactor": spec["rough"]}
        if mat in tex_index:
            pbr["baseColorTexture"] = {"index": tex_index[mat]}
        materials.append({"name": mat, "pbrMetallicRoughness": pbr, "doubleSided": False})

    gltf = {
        "asset": {"version": "2.0", "generator": "crown-and-rivers army card sample (numpy+Pillow)"},
        "scene": 0,
        "scenes": [{"nodes": list(range(len(nodes)))}],
        "nodes": nodes,
        "meshes": meshes,
        "materials": materials,
        "accessors": accessors,
        "bufferViews": views,
        "buffers": [{"byteLength": offset}],
        "images": images,
        "textures": textures,
        "samplers": [{"magFilter": 9729, "minFilter": 9987, "wrapS": 33071, "wrapT": 33071}],
    }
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
    path = MODELS / (glb_name + ".glb")
    path.write_bytes(bytes(out))
    return path


# ============================================================ sample army + scene
SAMPLE_ARMY = {
    "name": "第一军团",
    "faction": "#c8553d",
    "divisions": [
        {"tpl": "mix"}, {"tpl": "mix"},
        {"tpl": "cav"}, {"tpl": "heavy"},
    ],
    "templates": {
        "mix":   {"name": "步弓队", "comp": {"infantry": 2, "archer": 1}},
        "cav":   {"name": "骑战队", "comp": {"cavalry": 2, "infantry": 1}},
        "heavy": {"name": "重甲队", "comp": {"heavy": 2, "archer": 1}},
    },
    "stats": {"org": 82, "org_max": 100, "hp": 92, "hp_max": 100, "exp": 12, "exp_max": 100},
}

CARD_W, CARD_H, CARD_T = 1.36, 1.95, 0.06   # 与贴图 768x1100 同比例（0.698）
CARD_Z = 0.30
CARD_BOTTOM = 0.42
MAIN_Y = CARD_BOTTOM + CARD_H / 2.0


def build_objects():
    objs = []
    objs.append(("base", base_mesh(), (0, 0, 0)))
    main = card_mesh("ArmyCard", CARD_W, CARD_H, CARD_T)
    objs.append(("main_card", main, (0, MAIN_Y, CARD_Z)))
    return objs


def main():
    make_army_base()
    info = render_army_card(SAMPLE_ARMY, TEX / "army_card.png")
    print("tex army_card.png", info["rows"], "rows", info["density"], "density")
    objs = build_objects()
    path = export_scene("army_counter", objs)
    tris = sum(mesh.tris() for _, mesh, _ in objs)
    print("OK %s  tris=%d  size=%.1f KB  nodes=%d" % (path.name, tris, path.stat().st_size / 1024.0, len(objs)))


if __name__ == "__main__":
    main()
