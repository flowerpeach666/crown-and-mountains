# 兵棋五级造型（国际象棋蓝本 · Blender 4.5 LTS · v4 重制）

按游戏里在用的“国际象棋蓝本”兵棋（`map_demos/army_tiers.html`、`addArmyPiece()`）重做的五枚精模。
**未改动游戏本体任何文件**（`map_demos/map3d_full.html`、`js/ui/map3d.js` 的 `addArmyPiece()` 原样保留）。

## v4 重制（用户拍板：全部打回、不限面数、照真实 Staunton 棋子、五级明显区分）

1. **骑士按真实 Staunton 骑士照片逐行取轮廓**（`../refs/knight_ref_1_grooved_wood.jpg`）：
   - 侧面轮廓的每一行 `(z, y_front, y_back)` 直接从照片量出来，比例照搬：
     大后掠颈背、前探马头、深喉凹、圆腮、宽额与短吻；
   - 截面不是圆，而是“前薄后厚”的非对称超椭圆（吻部窄、颈/颊宽），加一级细分曲面平滑；
   - 细节：圆眼圈 + 深色眼珠、眉骨脊、腮盘、鼻梁脊、外翻鼻孔、嘴缝、
     每侧 8 道沿颈背到耳后的弧形鬃毛刻线、并按照片顶部轮廓做的双后掠尖耳。
2. **全部按 Staunton 比例拉高**（更瘦长），身高阶梯：
   兵卒 1.18 < 骑士 1.44 < 城堡 1.60（含旗） < 主教 1.73 < 国王 2.46（含旗）。
3. **其余四枚重做**：更修长的车削线、更多台阶与收口；金饰 / 国色 / 旗随等级加码。

## 一级一档：每 3 队升一级

| 等级 | 名称 | 编制 | GLB | 三角面 | 大小 |
|---|---|---|---:|---:|---:|
| Ⅰ | 兵卒 | 1–3 队 | `models/chess/pawn.glb` | 5,392 | 134 KB |
| Ⅱ | 骑士 | 4–6 队 | `models/chess/knight.glb` | 31,672 | 639 KB |
| Ⅲ | 主教 | 7–9 队 | `models/chess/bishop.glb` | 8,460 | 222 KB |
| Ⅳ | 城堡 | 10–12 队 | `models/chess/rook.glb` | 8,375 | 232 KB |
| Ⅴ | 国王 | 13+ 队 | `models/chess/king.glb` | 13,555 | 356 KB |
| | **合计** | | | **67,454** | **1,583 KB** |

（骑士占了大头：照片轮廓 53 个截面 × 48 段 + 细分 + 细节。用户已明确不限面数。）

## 等级区分维度（五档同时拉开）

| 维度 | Ⅰ 兵卒 | Ⅱ 骑士 | Ⅲ 主教 | Ⅳ 城堡 | Ⅴ 国王 |
|---|---|---|---|---|---|
| 底座 | 单层 | 单层 + 金领圈 | 两层 + 国色细环 + 金领圈 | 三层 + 金环 | 三层 + 双国色环 + 金环 |
| 身高 | 1.18 | 1.44 | 1.73 | 1.12 主体 + 旗 1.60 | 1.83 冠顶 + 旗 2.46 |
| 金饰 | 仅底座一道金线 | + 金领圈 | + 双金箍 + 法冠金带 + 金球 | + 双金箍 + 旗杆金顶 | + 双金箍 + 金叶披肩 + 大金冠（尖顶金珠）+ 金球 |
| 国色 | 仅底盘 | 仅底盘 | + 领口细环 | + 塔身腰封 + 燕尾旗 | + 腰封 + 双尾长旗 |
| 独立装饰 | 无 | 马头（眼/鼻/嘴/鬃/耳） | 法冠斜切口 + 金球 | 6 垛口 + 檐口 + 3 箭窗 + 旗 | 披肩金叶 + 六尖冠 + 金珠 + 长旗 |

材质：`Faction`（旗帜、环带、细环，查看器染国色）、`FactionBase`（底盘，染暗一档国色）、
`Ivory`、`IvoryD`、`Gold`、`Dark`。所有棋子 Y 上、正面 +Z、原点在底面中心、底面半径 0.43。纯色 PBR，无贴图。

## 产出与运行

| 文件 | 说明 |
|---|---|
| `build_chess.py` | 建模 + 导出脚本（v4） |
| `chess_{pawn,knight,bishop,rook,king}.blend` | Blender 源文件 |
| `../viewer_chess.html` | 五级展示页（五种国色、全景 / 两个近景） |
| `../shot_chess.py` | Playwright + Edge 无头截图（含靛蓝染色验证） |
| `../refs/*.jpg` | 网上找的 Staunton 骑士实物参考图（4 张） |
| `../shots/chess_all.png`、`chess_low.png`、`chess_high.png`、`chess_all_blue.png`、`chess_knight_side.png`、`chess_knight_front.png` | 验证图 |

```powershell
& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" --background --factory-startup `
  --python "D:\game\3d_pieces_test\blender\build_chess.py"
```

打开：`http://127.0.0.1:8787/viewer_chess.html`（需在 `3d_pieces_test` 目录跑 `python -m http.server 8787`）。

## 验证

- Blender 4.5.10 LTS 无头构建：五枚全部导出成功（见上表）；`set_sharp_from_angle(34°)` 生效。
- Edge 无头加载 `viewer_chess.html`：`__CHESS_READY__()` 为真，三角面统计与上表一致（页面 67,454 为逐 primitive 统计）；
  侧视截图 `chess_knight_side.png` 与参考照片 `refs/knight_ref_1_grooved_wood.jpg` 对照确认轮廓一致。

## 待定（下一步）

1. 接进游戏：`addArmyPiece()` 改为加载五个 GLB，分档改 1–3 / 4–6 / 7–9 / 10–12 / 13+；
   涉及 `map_demos/map3d_full.html` 与 `js/ui/map3d.js`，等确认再动。
2. 若觉得骑士 31.7k 面偏重，可把细分关掉 / 截面段数 48→24，约降到 9k 面而轮廓不变。
