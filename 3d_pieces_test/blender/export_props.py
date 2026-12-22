# -*- coding: utf-8 -*-
"""把 build_props.py 里的 17 个地物逐件导出成 GLB（合并为单物体、应用倒角、Ground/Faction 材质改名供运行时换色）。
用法：
  & "C:\\Program Files\\Blender Foundation\\Blender 4.5\\blender.exe" --background --factory-startup --python export_props.py
输出：3d_pieces_test/models/props/<key>.glb
"""
import bpy, os, io, time

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "build_props.py")
OUT = os.path.join(os.path.dirname(HERE), "models", "props")
os.makedirs(OUT, exist_ok=True)

src = io.open(SRC, encoding="utf-8").read()
idx = src.rindex("render_models()")
src = src[:idx]
ns = {"__file__": SRC, "__name__": "build_props_lib"}
exec(compile(src, SRC, "exec"), ns)
MODELS = ns["MODELS"]
reset = ns["reset"]
fix_normals_all = ns["fix_normals_all"]

t0 = time.time()
for key, label, fn in MODELS:
    reset()
    fn(0, 0)
    fix_normals_all()

    # mine / iron 原本建的底座删掉后，整体下沉 0.105 落回地表
    if key in ("mine", "iron"):
        for ob in bpy.data.objects:
            if ob.type == "MESH":
                ob.location.z -= 0.105

    for m in bpy.data.materials:
        if m.name == "faction":
            m.name = "Faction"

    mesh_obs = [o for o in bpy.data.objects if o.type == "MESH"]
    for o in bpy.data.objects:
        o.select_set(False)
    for o in mesh_obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = mesh_obs[0]
    bpy.ops.object.convert(target="MESH")
    bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = key
    tris = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    ob.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, key + ".glb"), export_format="GLB", use_selection=True)
    sz = os.path.getsize(os.path.join(OUT, key + ".glb"))
    print("[EXPORT] %-14s tris=%6d glb=%7d bytes" % (key, tris, sz))

print("[EXPORT] done in %.1fs" % (time.time() - t0))
