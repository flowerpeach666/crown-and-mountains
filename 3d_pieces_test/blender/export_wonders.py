# -*- coding: utf-8 -*-
"""导出奇观 GLB。
用法：
  blender --background --factory-startup --python export_wonders.py -- [key ...]                 # 原始高模 → models/wonders_hires
  blender --background --factory-startup --python export_wonders.py -- --game [key ...]         # 合并+降面后的游戏版 → models/wonders
游戏版目标面数见 GAME_TARGETS（源模型 9万~23万三角面；游戏版按地图尺度降面，原文脚本仍是高模源）。
"""
import sys, os, importlib, bpy
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, 'wonders'))
raw = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
GAME = '--game' in raw
KEYS = [a for a in raw if not a.startswith('--')] or ['pyramid', 'gardens', 'great_wall', 'library', 'canal', 'lighthouse']
GAME_TARGETS = {'pyramid': 25000, 'gardens': 28000, 'great_wall': 22000, 'library': 28000, 'canal': 24000, 'lighthouse': 24000}
OUT = os.path.normpath(os.path.join(HERE, '..', 'models', 'wonders' if GAME else 'wonders_hires'))
os.makedirs(OUT, exist_ok=True)
import wonder_lib as L

def join_and_decimate(target):
    bpy.ops.object.select_all(action='DESELECT')
    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    # 先把每个对象的旋转/位移烘进网格，再合并：否则合并后的网格仍带活跃对象的局部变换，
    # 导出的包围盒会歪（地面不再是 y=0），在 Three.js 里摆放会偏。
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if len(meshes) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    tris = sum(max(0, len(p.vertices) - 2) for p in ob.data.polygons)
    if target and tris > target:
        mod = ob.modifiers.new('dec', 'DECIMATE')
        mod.decimate_type = 'COLLAPSE'
        mod.ratio = float(target) / float(tris)
        mod.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=mod.name)
        tris = sum(max(0, len(p.vertices) - 2) for p in ob.data.polygons)
    return tris

for key in KEYS:
    mod = importlib.import_module('w_' + key)
    L.reset()
    mod.build(0.0, 0.0)
    L.fix_normals_all()
    tris = L.stats()
    if GAME:
        tris = join_and_decimate(GAME_TARGETS.get(key, 25000))
    path = os.path.join(OUT, key + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_apply=True)
    print('[EXPORT]', 'game' if GAME else 'hires', key, 'tris', tris, 'bytes', os.path.getsize(path), flush=True)
