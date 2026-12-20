# 兵棋五级造型（国际象棋蓝本 · Blender 4.5 LTS）

按游戏里在用的“国际象棋蓝本”兵棋（`map_demos/army_tiers.html`、`addArmyPiece()`）重做的五枚低精度精模。
**未改动游戏本体任何文件**（`map_demos/map3d_full.html`、`js/ui/map3d.js` 的 `addArmyPiece()` 原样保留）。

## 一级一档：每 3 队升一级

| 等级 | 名称 | 编制 | GLB | 三角面 | 大小 |
|---|---|---|---:|---:|---:|
| Ⅰ | 兵卒 | 1–3 队 | `models/chess/pawn.glb` | 2,760 | 52 KB |
| Ⅱ | 骑士 | 4–6 队 | `models/chess/knight.glb` | 3,480 | 67 KB |
| Ⅲ | 主教 | 7–9 队 | `models/chess/bishop.glb` | 3,292 | 64 KB |
| Ⅳ | 城堡 | 10–12 队 | `models/chess/rook.glb` | 2,520 | 52 KB |
| Ⅴ | 国王 | 13+ 队 | `models/chess/king.glb` | 4,032 | 78 KB |
| | **合计** | | | **16,084** | **313 KB** |

对比：旧版是代码里的 `BlockMesh` 棱柱拼装（每枚约两三百面、无独立文件）；
旧步兵试点 `infantry_hi.glb` 是 99,400 面 / 5.4 MB，本套是它的 1/6 面数、1/17 体积。纯色 PBR，无贴图。

## 造型

- 公共底座：国色 12 边形的圆底盘（`FactionBase`）→ 领圈（主教及以上金环）→ 象牙领圈 + 细环。
- 兵卒：细腰纺锤 + 颈环 + 圆头。
- 骑士：弯颈马头（一条从颈根弯向前下方的放样管，前厚后窄）、双耳、额前鬃毛、沿后颈的锯齿鬃毛、眼、鼻孔、嘴缝。
- 主教：修长棋身 + 法冠 + 斜切口 + 冠顶金球 + 金环。
- 城堡：塔身 + 4 个垛口 + 暗色内凹塔顶 + 旗杆 + 国色三角旗。
- 国王：高身 + 六尖金冠 + 金球 + 双金环 + 旗杆 + 国色双尾长旗。

材质名沿用旧约定：`Faction`（旗）、`FactionBase`（底座，查看器压暗后染国色），
新增 `Ivory` / `IvoryD` / `Gold` / `Dark`。所有棋子 Y 上、正面 +Z、原点在底面中心、底面半径约 0.43。

## 产出与运行

| 文件 | 说明 |
|---|---|
| `build_chess.py` | 建模 + 导出脚本（五个模型逐个重置场景后构建） |
| `chess_{pawn,knight,bishop,rook,king}.blend` | Blender 源文件 |
| `../viewer_chess.html` | 五级展示页（可换五种国色、两个近景预设） |
| `../shot_chess.py` | Playwright + Edge 无头截图（四张，含靛蓝染色验证） |
| `../shots/chess_all.png`、`chess_low.png`、`chess_high.png`、`chess_all_blue.png`、`chess_knight_side.png` | 验证图 |

```powershell
& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" --background --factory-startup `
  --python "D:\game\3d_pieces_test\blender\build_chess.py"
```

打开：`http://127.0.0.1:8787/viewer_chess.html`（需在 `3d_pieces_test` 目录跑 `python -m http.server 8787`）。

## 验证

- Blender 4.5.10 LTS 无头构建：五枚全部导出成功，三角面均在 2.5k–4.1k，合计 16,084。
- Edge 无头加载 `viewer_chess.html`：`__CHESS_READY__()` 为真，`__CHESS_STATS__()` 与上表一致；
  截图确认五枚造型、间距、国色染色（绛红 / 靛蓝）正常。

## 待定（下一步）

1. 把 `addArmyPiece()` 替换成加载这五个 GLB（或按军团编制选模型），需改 `map_demos/map3d_full.html` 并重新生成 `js/ui/map3d.js`，涉及游戏本体，等你点头再动。
2. 分档从旧的四档改成五档（1–3 / 4–6 / 7–9 / 10–12 / 13+），同样涉及游戏逻辑，等确认。
