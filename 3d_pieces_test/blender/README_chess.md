# 兵棋五级造型（国际象棋蓝本 · Blender 4.5 LTS · v7 骑士板状、更清晰）

按游戏里在用的“国际象棋蓝本”兵棋（`map_demos/army_tiers.html`、`addArmyPiece()`）重做的五枚精模。
**未改动游戏本体任何文件**（`map_demos/map3d_full.html`、`js/ui/map3d.js` 的 `addArmyPiece()` 原样保留）。

## v6（用户拍板）：骑士做成“板状棋子”

- 侧面轮廓从用户选定的参考图（`refs/knight_ref_5_smooth_pair.jpg`，象牙款）逐行描出，
  得到一条封闭的马形轮廓（93 个点：胸口、喉部深凹、短吻、圆额、头顶两只小耳 + V 形耳缝、光滑的背部弧线）。
- 沿厚度方向挤出成板：**左右两个侧面是平的**（x = ±0.118），只有轮廓边缘倒圆角
  （Bevel 圆角 0.036 + 5 段过渡 → 体素重构 0.0055 焊缝 → 平滑 1 次，去掉自交与毛刺）。
- 不点眼睛、不刻鬃毛、不画嘴；从侧面看就是参考图那匹马。
- 其余四枚沿用 v4：兵卒 1.18 / 主教 1.73 / 城堡 1.60（含旗）/ 国王 2.46（含旗）。

## 一级一档：每 3 队升一级

| 等级 | 名称 | 编制 | GLB | 三角面 | 大小 |
|---|---|---|---:|---:|---:|
| Ⅰ | 兵卒 | 1–3 队 | `models/chess/pawn.glb` | 5,392 | 134 KB |
| Ⅱ | 骑士 | 4–6 队 | `models/chess/knight.glb` | 130,284 | 3,110 KB |
| Ⅲ | 主教 | 7–9 队 | `models/chess/bishop.glb` | 8,460 | 222 KB |
| Ⅳ | 城堡 | 10–12 队 | `models/chess/rook.glb` | 8,380 | 232 KB |
| Ⅴ | 国王 | 13+ 队 | `models/chess/king.glb` | 13,560 | 356 KB |
| | **合计** | | | **166,076** | **4.05 MB** |

高度阶梯：兵卒 1.18 < 骑士 1.42 < 城堡 1.60（含旗） < 主教 1.73 < 国王 2.46（含旗）。

## 等级区分维度

| 维度 | Ⅰ 兵卒 | Ⅱ 骑士 | Ⅲ 主教 | Ⅳ 城堡 | Ⅴ 国王 |
|---|---|---|---|---|---|
| 底座 | 单层 | 单层 + 金领圈 | 两层 + 国色细环 + 金领圈 | 三层 + 金环 | 三层 + 双国色环 + 金环 |
| 金饰 | 仅底座一道金线 | + 金领圈 | + 双金箍 + 法冠金带 + 金球 | + 双金箍 + 旗杆金顶 | + 双金箍 + 金叶披肩 + 大金冠（尖顶金珠）+ 金球 |
| 国色 | 仅底盘 | 仅底盘 | + 领口细环 | + 塔身腰封 + 燕尾旗 | + 腰封 + 双尾长旗 |
| 独立装饰 | 无 | 马形板 + 双耳 | 法冠斜切口 + 金球 | 6 垛口 + 檐口 + 3 箭窗 + 旗 | 披肩金叶 + 六尖冠 + 金珠 + 长旗 |

材质：`Faction`（旗帜、环带、细环，查看器染国色）、`FactionBase`（底盘，染暗一档国色）、
`Ivory`、`IvoryD`、`Gold`、`Dark`。所有棋子 Y 上、正面 +Z、原点在底面中心、底面半径 0.43。纯色 PBR，无贴图。

## 产出与运行

| 文件 | 说明 |
|---|---|
| `build_chess.py` | 建模 + 导出脚本（v6） |
| `chess_{pawn,knight,bishop,rook,king}.blend` | Blender 源文件 |
| `../viewer_chess.html` | 五级展示页（五种国色、全景 / 两个近景；骑士默认以侧 3/4 展示） |
| `../shot_chess.py` | Playwright + Edge 无头截图（含靛蓝染色验证） |
| `../refs/*.jpg`、`../refs/knight_concept_ai_v1.png` | 实物参考图 + AI 概念图 |
| `../shots/chess_all.png`、`chess_low.png`、`chess_high.png`、`chess_all_blue.png`、`chess_knight_side.png`、`chess_knight_front.png` | 验证图 |

```powershell
& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" --background --factory-startup `
  --python "D:\game\3d_pieces_test\blender\build_chess.py"
```

打开：`http://127.0.0.1:8787/viewer_chess.html`（需在 `3d_pieces_test` 目录跑 `python -m http.server 8787`）。

## 验证

- Blender 4.5.10 LTS 无头构建：五枚全部导出成功（见上表）。
- Blender Workbench 正侧面渲染确认骑士轮廓与参考图一致（无自交黑斑）。
- Edge 无头加载 `viewer_chess.html`：`__CHESS_READY__()` 为真，三角面统计与上表一致（页面 166,066 为逐 primitive 统计）。

## 待定（下一步）

1. 接进游戏：`addArmyPiece()` 改为加载五个 GLB，分档改 1–3 / 4–6 / 7–9 / 10–12 / 13+；
   涉及 `map_demos/map3d_full.html` 与 `js/ui/map3d.js`，等确认再动。
2. 骑士的板厚（现在 ±0.118）、圆角大小（0.036）、耳形可再微调。
