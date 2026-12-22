# -*- coding: utf-8 -*-
"""渲染单座奇观：blender --background --factory-startup --python render_wonder_one.py -- <key>
key ∈ pyramid / gardens / great_wall / library / canal / lighthouse
读取 wonders/w_<key>.py 里的 build(ox=0.0, oy=0.0)，输出 shots/wonders2/w_<key>.png
"""
import sys, os, importlib
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, "wonders"))
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else ["pyramid"]
key = argv[0]
import wonder_lib as L
mod = importlib.import_module("w_" + key)
L.reset()
mod.build(0.0, 0.0)
tris = L.render(key)
print("[ONE] %s ok tris=%d" % (key, tris))
