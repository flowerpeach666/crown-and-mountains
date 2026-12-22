# -*- coding: utf-8 -*-
"""一次 Blender 进程里渲染全部 6 座奇观（逐个 reset；单座出错不影响后续）。"""
import sys, os, importlib, time, traceback
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, "wonders"))
import wonder_lib as L

KEYS = ["pyramid", "gardens", "great_wall", "library", "canal", "lighthouse"]
for key in KEYS:
    t0 = time.time()
    try:
        L.reset()
        mod = importlib.import_module("w_" + key)
        mod.build(0.0, 0.0)
        tris = L.render(key)
        print("[ALL] OK %s tris=%d %.1fs" % (key, tris, time.time() - t0))
    except Exception:
        print("[ALL] FAIL %s" % key)
        traceback.print_exc()
print("[ALL] done")
