# -*- coding: utf-8 -*-
"""《王冠与山河》DTO 2025-12-21 新增：拓荒队（settler）/ 工程队（engineer）两枚非战斗兵棋。
复用 build_chess.py 的底座、材质、导出规范（Blender 4.5 LTS）。
运行：blender --background --factory-startup --python build_civilians.py
输出：assets/chess/{settler,engineer}.glb（游戏内嵌）与 3d_pieces_test/models/chess/*.glb（源）
"""
import bpy, math, os, sys
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_chess as B  # 已给 main() 加 __main__ 保护

B.MATS["Wood"] = ("#7d5a37", 0.0, 0.62)
B.MATS["Canvas"] = ("#e2d6b8", 0.0, 0.72)
TAU = math.pi * 2.0


def cyl(name, radius, depth, center, mat, axis="z", seg=24):
    rot = (0, 0, 0)
    if axis == "x":
        rot = (0, math.pi / 2, 0)
    elif axis == "y":
        rot = (math.pi / 2, 0, 0)
    bpy.ops.mesh.primitive_cylinder_add(vertices=seg, radius=radius, depth=depth, location=center, rotation=rot)
    ob = bpy.context.object
    ob.name = name
    ob.data.materials.append(B.get_mat(mat))
    for p in ob.data.polygons:
        p.use_smooth = True
    B.OBJS.append(ob)
    return ob


def wheel(name, center, radius=0.13, thick=0.032):
    """竖立的木轮：轮圈（圆环）+ 六根辐条 + 金轮毂；轮面在 XZ 平面。"""
    o = B.torus(name + "_rim", center, radius - 0.022, 0.022, "Dark", seg=26, mseg=8)
    # make_obj 的物体原点在世界原点，直接改 rotation_euler 会把整个轮圈绕世界原点甩走；改为绕轮心转网格。
    o.data.transform(Matrix.Translation(Vector(center)) @ Matrix.Rotation(math.pi / 2, 4, "X") @ Matrix.Translation(-Vector(center)))
    for i in range(6):
        a = math.pi * i / 6.0
        B.box(name + "_spoke%d" % i, center, (radius * 2.0 - 0.035, thick * 0.62, 0.018), "Wood", rot=(0, a, 0))
    B.ellipsoid(name + "_hub", (center[0], center[1], center[2]), (0.038, 0.03, 0.038), "Gold", seg=14, rings=8)


def arch_canopy(name, xh, yr, z0, z1, mat, n=14):
    """沿 X 轴拉伸的弧形帆布车棚。"""
    m = n + 1
    verts = []
    for sx in (-xh, xh):
        for i in range(m):
            a = math.pi * i / n
            verts.append((sx, -math.cos(a) * yr, z0 + math.sin(a) * (z1 - z0)))
    faces = [tuple(range(m)), tuple(range(m, 2 * m))[::-1]]
    for i in range(n):
        faces.append((i, i + 1, m + i + 1, m + i))
    return B.make_obj(name, verts, faces, mat, smooth=True)


def canopy_ribs(name, xh, yr, z0, z1, mat):
    for k, x in enumerate((-xh * 0.70, 0.0, xh * 0.70)):
        pts = []
        for i in range(17):
            a = math.pi * i / 16
            pts.append((x, -math.cos(a) * (yr + 0.004), z0 + math.sin(a) * (z1 - z0) + 0.004))
        B.tube(name + "_%d" % k, pts, [0.0095] * len(pts), mat, seg=6, up=(1, 0, 0))


# ---------------------------------------------------------------- 拓荒队：篷车
def build_settler():
    B.base(tier=0)
    for ix in (-0.17, 0.17):
        for side in (-1, 1):
            wheel("set_w%s%s" % ("a" if ix < 0 else "b", "l" if side < 0 else "r"),
                  (ix, side * 0.19, 0.37), 0.13)
    # 车板 + 金边
    B.box("set_bed", (0.0, 0.0, 0.55), (0.52, 0.31, 0.10), "Wood")
    B.box("set_bed_trim", (0.0, 0.0, 0.615), (0.535, 0.325, 0.026), "IvoryD")
    # 车前辕杆
    B.box("set_tongue", (0.34, 0.0, 0.55), (0.18, 0.038, 0.038), "Dark")
    # 帆布棚 + 木箍
    arch_canopy("set_canopy", 0.26, 0.175, 0.63, 0.93, "Canvas", n=14)
    canopy_ribs("set_rib", 0.26, 0.175, 0.63, 0.93, "Wood")
    # 车尾小旗（国色）
    B.add_flag("set_flag", -0.25, 0.0, 0.84, 1.22, scale=0.55)


# ---------------------------------------------------------------- 工程队：三脚吊架 + 齿轮
def build_engineer():
    B.base(tier=0)
    # 三脚架
    for k, ang in enumerate((math.radians(90), math.radians(210), math.radians(330))):
        x, y = math.cos(ang) * 0.27, math.sin(ang) * 0.27
        B.tube("eng_leg%d" % k, [(x, y, 0.24), (x * 0.45, y * 0.45, 0.70), (0.0, 0.0, 1.14)],
               [0.030, 0.026, 0.020], "Wood", seg=8, up=(0, 0, 1))
    # 顶部横梁 + 金箍
    B.box("eng_beam", (0.16, 0.0, 1.12), (0.46, 0.055, 0.055), "Wood")
    B.box("eng_beam_cap", (-0.045, 0.0, 1.12), (0.050, 0.075, 0.075), "Gold")
    # 滑轮 + 轴
    p = B.torus("eng_pulley", (0.35, 0.0, 1.06), 0.055, 0.018, "Gold", seg=22, mseg=8)
    p.data.transform(Matrix.Translation(Vector((0.35, 0.0, 1.06))) @ Matrix.Rotation(math.pi / 2, 4, "X") @ Matrix.Translation(-Vector((0.35, 0.0, 1.06))))
    B.box("eng_axle", (0.35, 0.0, 1.06), (0.024, 0.078, 0.024), "Dark")
    # 吊绳 + 吊着的石块
    B.tube("eng_rope", [(0.385, 0.0, 1.06), (0.385, 0.0, 0.72), (0.385, 0.0, 0.585)],
           [0.008, 0.008, 0.008], "Dark", seg=6, up=(0, 0, 1))
    B.box("eng_load", (0.385, 0.0, 0.505), (0.15, 0.14, 0.15), "IvoryD")
    B.box("eng_load_band", (0.385, 0.0, 0.505), (0.158, 0.148, 0.032), "Gold")
    # 侧面大齿轮（金）+ 轴心
    cx, cz, R = -0.20, 0.45, 0.15
    cyl("eng_cog", R, 0.04, (cx, -0.02, cz), "Gold", axis="y", seg=28)
    for i in range(10):
        a = TAU * i / 10
        B.box("eng_tooth%d" % i, (cx + math.cos(a) * (R + 0.020), -0.02, cz + math.sin(a) * (R + 0.020)),
              (0.055, 0.05, 0.040), "Gold", rot=(0, -a, 0))
    B.ellipsoid("eng_cog_hub", (cx, -0.045, cz), (0.046, 0.022, 0.046), "Dark", seg=16, rings=8)
    # 顶部小旗（国色）
    B.add_flag("eng_flag", -0.04, 0.0, 1.15, 1.45, scale=0.50)


def shoot(out_path):
    """Workbench 预览（只用于验收，不参与 GLB 导出）。"""
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_WORKBENCH"
    sh = sc.display.shading
    sh.light = "STUDIO"
    sh.color_type = "MATERIAL"
    sh.show_shadows = True
    try:
        sh.show_cavity = True
        sh.cavity_type = "BOTH"
        sh.background_type = "VIEWPORT"
        sh.background_color = (0.11, 0.13, 0.15)
    except Exception:
        pass
    cam_data = bpy.data.cameras.new("cam")
    cam = bpy.data.objects.new("cam", cam_data)
    sc.collection.objects.link(cam)
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = 2.35
    cam.location = Vector((2.4, -3.4, 2.1))
    cam.rotation_euler = (Vector((0.0, 0.0, 0.68)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    sc.camera = cam
    sc.render.resolution_x = 640
    sc.render.resolution_y = 640
    sc.render.image_settings.file_format = "PNG"
    sc.render.filepath = out_path
    bpy.ops.render.render(write_still=True)


BUILDERS = [("settler", build_settler), ("engineer", build_engineer)]


def main():
    shots = os.path.normpath(os.path.join(HERE, "..", "..", "shots"))
    for name, fn in BUILDERS:
        B.OBJS.clear()
        B.MAT_CACHE.clear()
        bpy.ops.wm.read_factory_settings(use_empty=True)
        fn()
        ob, tris = B.finalize(name)
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "chess_%s.blend" % name))
        for outdir in (os.path.join(B.ROOT, "assets", "chess"), os.path.join(B.ROOT, "models", "chess")):
            os.makedirs(outdir, exist_ok=True)
            bpy.ops.object.select_all(action="DESELECT")
            ob.select_set(True)
            bpy.context.view_layer.objects.active = ob
            bpy.ops.export_scene.gltf(
                filepath=os.path.join(outdir, name + ".glb"),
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
            kb = os.path.getsize(os.path.join(outdir, name + ".glb")) / 1024.0
            print("[CIV] %s -> %s glb=%.1f KB tris=%d" % (name, outdir, kb, tris), flush=True)
        os.makedirs(shots, exist_ok=True)
        try:
            shoot(os.path.join(shots, "civ_%s.png" % name))
            print("[CIV] preview", os.path.join(shots, "civ_%s.png" % name), flush=True)
        except Exception as e:
            print("[CIV] preview failed:", e, flush=True)


if __name__ == "__main__":
    main()
