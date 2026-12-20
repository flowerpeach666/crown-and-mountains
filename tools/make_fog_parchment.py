# -*- coding: utf-8 -*-
"""把 AI 生成的羊皮纸原图处理成可无缝平铺的迷雾底纹。
用法：python tools/make_fog_parchment.py [源图] [输出]
源图默认 generated/images/image-1ceaa42e.png（第③张“暖象牙”，dashscope qwen-image-3.0-pro）；
输出 assets/fog/parchment.jpg（768×768，无缝平铺，暖象牙略压暗 + 轻提对比让纸纹可见）。
"""
import os, sys
from PIL import Image, ImageFilter
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'generated', 'images', 'image-1ceaa42e.png')
out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT, 'assets', 'fog', 'parchment.jpg')

im = Image.open(src).convert('RGB')
a = np.array(im).astype(np.float32)
H, W, _ = a.shape

def seam_metric(arr):
    c = np.abs(arr[:, 0, :] - arr[:, -1, :]).mean()
    r = np.abs(arr[0, :, :] - arr[-1, :, :]).mean()
    return round(float(c), 2), round(float(r), 2)

print('src seam (col,row):', seam_metric(a))

def feathered_seam(arr, axis, band=40, blur=9):
    """把 arr 沿 axis 滚动半周（原接缝移到中间），再在接缝带用模糊版羽化融合。"""
    rolled = np.roll(arr, arr.shape[axis] // 2, axis=axis)
    n = arr.shape[axis]
    c = n // 2
    img = Image.fromarray(np.clip(rolled, 0, 255).astype(np.uint8))
    blurred = np.array(img.filter(ImageFilter.GaussianBlur(radius=blur))).astype(np.float32)
    w = np.zeros(n, dtype=np.float32)
    for i in range(max(0, c - band), min(n, c + band)):
        t = 1 - abs(i - c) / float(band)
        w[i] = t * t * (3 - 2 * t)  # smoothstep 权重：接缝中心=1
    ww = (w[:, None, None] if axis == 0 else w[None, :, None])
    return rolled * (1 - ww) + blurred * ww

a = feathered_seam(a, 0, band=48, blur=10)   # 纵向接缝（原图上下渐变）
a = feathered_seam(a, 1, band=32, blur=8)    # 横向接缝
print('after seam blending:', seam_metric(a))

# 轻提对比（纸纹更可见），暖象牙略压暗（避免大面积太刺眼）
mean = a.reshape(-1, 3).mean(0)
a = (a - mean) * 1.35 + mean
a = a * np.array([0.95, 0.94, 0.91], dtype=np.float32)

img = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).resize((768, 768), Image.LANCZOS)
os.makedirs(os.path.dirname(out), exist_ok=True)
img.save(out, 'JPEG', quality=88, optimize=True, progressive=True)
arr = np.array(img).astype(np.float32)
print('out:', out, 'size', os.path.getsize(out), 'bytes, mean', tuple(round(float(v)) for v in arr.reshape(-1, 3).mean(0)),
      'std', round(float(arr.std()), 2), 'seam', seam_metric(arr))
# 3x3 平铺预览（验证无接缝）
t = Image.new('RGB', (768 * 3, 768 * 3))
for i in range(3):
    for j in range(3):
        t.paste(img, (i * 768, j * 768))
os.makedirs(os.path.join(ROOT, 'shots'), exist_ok=True)
prev = os.path.join(ROOT, 'shots', '_fog_tile_preview.png')
t.resize((1500, 1500), Image.LANCZOS).save(prev)
print('preview:', prev)
