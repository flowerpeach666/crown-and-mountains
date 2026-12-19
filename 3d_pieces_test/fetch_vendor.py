# -*- coding: utf-8 -*-
"""下载 Three.js 本地依赖（仅首次运行需要联网）。"""
import pathlib
import urllib.request

BASE = pathlib.Path(__file__).resolve().parent / "vendor"
FILES = {
    "three.min.js": "https://unpkg.com/three@0.128.0/build/three.min.js",
    "GLTFLoader.js": "https://unpkg.com/three@0.128.0/examples/js/loaders/GLTFLoader.js",
    "OrbitControls.js": "https://unpkg.com/three@0.128.0/examples/js/controls/OrbitControls.js",
}


def main():
    BASE.mkdir(parents=True, exist_ok=True)
    for name, url in FILES.items():
        target = BASE / name
        if target.exists() and target.stat().st_size > 1024:
            print("SKIP", name, target.stat().st_size)
            continue
        try:
            data = urllib.request.urlopen(url, timeout=30).read()
            target.write_bytes(data)
            print("OK", name, len(data))
        except Exception as exc:  # noqa: BLE001
            print("FAIL", name, type(exc).__name__, exc)


if __name__ == "__main__":
    main()
