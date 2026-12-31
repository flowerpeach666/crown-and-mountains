# -*- coding: utf-8 -*-
"""城市详情页美术 prototype：生成深靛皮革纹理（base64 内联）+ css/city-art.css"""
import io, base64, random, math
from PIL import Image, ImageFilter

W = H = 192
rnd = random.Random(20261231)
img = Image.new('RGB', (W, H))
px = img.load()
for y in range(H):
    for x in range(W):
        # 深靛渐变 + 细微编织纹 + 噪点
        t = y / H
        r = 14 + 10 * (1 - t); g = 28 + 16 * (1 - t); b = 44 + 20 * (1 - t)
        weave = 4 if (x % 4 == 0 or y % 4 == 0) else 0
        n = rnd.gauss(0, 4.2)
        px[x, y] = (max(0, min(255, int(r - weave + n))), max(0, min(255, int(g - weave + n))), max(0, min(255, int(b - weave + n))))
img = img.filter(ImageFilter.GaussianBlur(0.35))
# 稀疏金色微尘
pix = img.load()
for _ in range(140):
    x, y = rnd.randrange(W), rnd.randrange(H)
    r0, g0, b0 = pix[x, y]
    pix[x, y] = (min(255, r0 + 26), min(255, g0 + 20), min(255, b0 + 4))
buf = io.BytesIO(); img.save(buf, 'PNG', optimize=True)
b64 = base64.b64encode(buf.getvalue()).decode('ascii')
print('texture bytes', len(buf.getvalue()))

css = r'''/* 1.1 城市详情页 · 深靛 + 旧金 美术层（prototype） */
.cp-art{--ca-gold:#d6b06a;--ca-gold2:#f0d492;--ca-ink:#0b1622;--ca-line:rgba(214,176,106,.34)}
.cp-art .cp-head{position:relative;display:flex;align-items:center;gap:14px;padding:18px 18px 16px;border:1px solid var(--ca-line);border-radius:12px;
 background-image:linear-gradient(160deg,rgba(26,48,70,.96) 0%,rgba(14,28,44,.97) 60%,rgba(9,18,30,.98) 100%),url("__TEX__");
 background-size:cover,192px 192px;background-blend-mode:normal,overlay;
 box-shadow:0 10px 26px rgba(0,0,0,.5),inset 0 1px 0 rgba(240,212,146,.18);overflow:hidden}
.cp-art .cp-head::before{content:"";position:absolute;inset:6px;border:1px solid rgba(214,176,106,.22);border-radius:8px;pointer-events:none}
.cp-art .cp-head::after{content:"";position:absolute;left:0;right:0;top:0;height:2px;background:linear-gradient(90deg,transparent,rgba(240,212,146,.9),transparent)}
.cp-art .cp-crest{width:68px;height:68px;flex:0 0 68px;display:flex;align-items:center;justify-content:center;border-radius:50%;
 background:radial-gradient(circle at 35% 30%,#24405f,#0a1420 72%);border:1px solid rgba(214,176,106,.55);
 box-shadow:0 0 0 3px rgba(10,20,32,.85),0 0 0 4px rgba(214,176,106,.38),0 6px 16px rgba(0,0,0,.55)}
.cp-art .cp-crest svg{width:56px;height:56px;display:block}
.cp-art .cp-title{min-width:0}
.cp-art .cp-name-row{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}
.cp-art .cname{margin:0;font-family:Georgia,"Times New Roman","Noto Serif SC","Songti SC",SimSun,serif;font-size:30px;line-height:1.12;letter-spacing:.07em;
 color:#f4dfab;text-shadow:0 1px 0 rgba(0,0,0,.65),0 0 20px rgba(240,212,146,.2);font-weight:700}
.cp-art .cp-seal{font-size:11px;letter-spacing:.3em;padding:3px 8px 3px 11px;border:1px solid rgba(214,176,106,.6);border-radius:2px;color:#e2c07a;background:rgba(214,176,106,.08);font-family:Georgia,"Times New Roman",serif}
.cp-art .cp-meta{font-size:12.5px;letter-spacing:.05em;color:#9fb4c8;margin-top:5px}
.cp-art .cp-tabs{display:flex;gap:4px;margin:12px 0 10px;border-bottom:1px solid rgba(214,176,106,.24)}
.cp-art .cp-tab{background:none;border:none;border-bottom:2px solid transparent;color:#9db2c4;padding:7px 14px;font-size:13.5px;letter-spacing:.14em;cursor:pointer;font-family:inherit}
.cp-art .cp-tab.on{color:#f0d492;border-bottom-color:#d6b06a;text-shadow:0 0 12px rgba(240,212,146,.35)}
.cp-art .cp-tab:hover{color:#e6cf9a}
.cp-art .cp-gauges.cp-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:4px 0 10px}
.cp-art .cp-gauge{position:relative;padding:11px 12px 10px;border-radius:10px;border:1px solid var(--ca-line);background:linear-gradient(180deg,rgba(26,48,68,.93),rgba(12,24,36,.95));
 box-shadow:inset 0 1px 0 rgba(240,212,146,.1),0 4px 12px rgba(0,0,0,.38)}
.cp-art .cp-g-lab{font-size:11px;letter-spacing:.22em;color:#c9b276}
.cp-art .cp-g-row{display:flex;align-items:baseline;gap:3px;margin:2px 0 4px}
.cp-art .cp-g-num{font-family:Georgia,"Times New Roman",serif;font-size:26px;color:#f2e6c4;line-height:1}
.cp-art .cp-g-max{font-size:12px;color:#8ea3b6}
.cp-art .cp-g-bar{height:6px;border-radius:3px;background:rgba(0,0,0,.55);box-shadow:inset 0 1px 2px rgba(0,0,0,.75);overflow:hidden}
.cp-art .cp-g-bar i{display:block;height:100%;background:linear-gradient(90deg,#8a6a2a,#e9c97c 70%,#f7e3ad);border-radius:3px}
.cp-art .cp-g-bar.blue i{background:linear-gradient(90deg,#28506e,#6aa7dc 70%,#a9d2f2)}
.cp-art .cp-g-bar.green i{background:linear-gradient(90deg,#2c5f47,#4fb37a 70%,#9fe0b6)}
.cp-art .cp-g-bar.red i{background:linear-gradient(90deg,#6e2f27,#c65a4a 70%,#f0a08f)}
.cp-art .cp-g-sub{display:block;margin-top:5px;font-size:11.5px;color:#8ea3b6}
.cp-art .cp-yields{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;margin:10px 0 6px}
.cp-art .cp-yield{display:flex;flex-direction:column;align-items:center;gap:2px;padding:9px 4px 7px;border-radius:10px;border:1px solid rgba(214,176,106,.24);
 background:linear-gradient(180deg,rgba(20,38,54,.92),rgba(10,20,30,.92));box-shadow:inset 0 1px 0 rgba(240,212,146,.08)}
.cp-art .cp-yseal{font-size:11px;color:#c9b276;width:22px;height:22px;line-height:22px;text-align:center;border:1px solid rgba(214,176,106,.45);border-radius:50%;background:rgba(214,176,106,.08)}
.cp-art .cp-yield b{font-family:Georgia,"Times New Roman",serif;font-size:15px}
.cp-art .cp-yield span:last-child{font-size:11px;color:#8ea3b6}
.cp-art .cp-meta2{font-size:12px;color:#8ea3b6;margin:2px 0 8px;letter-spacing:.03em}
.cp-art .cp-meta2 b{color:#e6cf9a;font-weight:600}
.cp-art .cp-meta2 .sep{opacity:.4;margin:0 4px}
.cp-art .card{position:relative;border:1px solid rgba(214,176,106,.26);border-radius:10px;
 background:linear-gradient(180deg,rgba(22,42,60,.93),rgba(11,22,34,.95));box-shadow:inset 0 1px 0 rgba(240,212,146,.08),0 4px 12px rgba(0,0,0,.3);padding:12px 13px;margin-top:10px}
.cp-art .card-title,.cp-art .sub-title{font-family:Georgia,"Times New Roman","Noto Serif SC","Songti SC",SimSun,serif;color:#e9d5a6;letter-spacing:.08em}
.cp-art .sub-title{font-size:15px;margin:14px 0 8px;padding-bottom:5px;border-bottom:1px solid rgba(214,176,106,.22);display:flex;align-items:center;gap:8px}
.cp-art .sub-title::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,rgba(214,176,106,.35),transparent)}
.cp-art .btn{background:linear-gradient(180deg,#e6c780,#b8904a);color:#1a1206;border:1px solid #f0d492;border-radius:6px;font-weight:600;letter-spacing:.04em;
 box-shadow:0 2px 0 rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.35)}
.cp-art .btn.ghost{background:rgba(214,176,106,.06);color:#e6cf9a;border:1px solid rgba(214,176,106,.45);box-shadow:none}
.cp-art .btn.danger{background:linear-gradient(180deg,#c65a4a,#8e3a2d);color:#fff;border-color:#e08b7d}
.cp-art select,.cp-art input[type=number],.cp-art input[type=text]{background:#0c1a28;color:#e6d6ae;border:1px solid rgba(214,176,106,.35);border-radius:5px;padding:3px 6px}
.cp-art .tag{letter-spacing:.08em}
'''
css = css.replace('__TEX__', 'data:image/png;base64,' + b64)
io.open(r'D:\game\css\city-art.css', 'w', encoding='utf-8').write(css)
print('css written', len(css))
