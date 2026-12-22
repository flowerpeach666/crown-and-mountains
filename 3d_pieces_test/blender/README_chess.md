# 兵棋五级造型（国际象棋蓝本 · Blender 4.5 LTS · v13 骑士定为 B′ 修长版）

按游戏里在用的“国际象棋蓝本”兵棋（`map_demos/army_tiers.html`、`addArmyPiece()`）重做的五枚精模。
**未改动游戏本体任何文件**（`map_demos/map3d_full.html`、`js/ui/map3d.js` 的 `addArmyPiece()` 原样保留）。

## v6（用户拍板）：骑士做成“板状棋子”

- 侧面轮廓从用户选定的参考图（`refs/knight_ref_5_smooth_pair.jpg`，象牙款）逐行描出，
  得到一条封闭的马形轮廓（93 个点：胸口、喉部深凹、短吻、圆额、头顶两只小耳 + V 形耳缝、光滑的背部弧线）。
- 沿厚度方向挤出成板：**左右两个侧面是平的**（x = ±0.118），只有轮廓边缘倒圆角
  （Bevel 圆角 0.036 + 5 段过渡 → 体素重构 0.0055 焊缝 → 平滑 1 次，去掉自交与毛刺）。
- 不点眼睛、不刻鬃毛、不画嘴；从侧面看就是参考图那匹马。
- 其余四枚沿用 v4：兵卒 1.18 / 主教 1.73 / 城堡 1.60（含旗）/ 国王 2.46（含旗）。


## v10：骑士改用专业马头模型（CC-BY-4.0）

程序化放样做不出马头的有机曲面（v6–v9 反复失败），改为采用 Khronos glTF-Sample-Assets 的
"A Beautiful Game" 国际象棋套件里的白骑士（6,435 顶点 / 11,184 三角面，Ed Mackey 转 glTF；
原模型 Moeen Sayed / Mujtaba Sayed 为 SideFX Karma 教程所作，ASWF 公开）。
- 只取白骑士网格，删掉原棋盘、其它棋子与贴图；
- 总高缩放到 1.47，底座直径扩到 0.86（与全套底座同宽）；
- 重着色：象牙主体（抛光 + 清漆）、底脚 FactionBase、底脚一道金线、领圈一道金环；
- 加 Subdivision Surface ×2（→ 272,176 三角面），去掉原低模的棱面；
- 文件：`refs/downloads/ABeautifulGame.glb`（原始套件，43 MB，含贴图）。

署名（CC-BY-4.0 要求）："A Beautiful Game" by Moeen Sayed & Mujtaba Sayed
(SideFX Karma tutorial, released via ASWF), glTF conversion by Ed Mackey,
KhronosGroup/glTF-Sample-Assets — https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/ABeautifulGame

## 材质与查看器

- 所有棋子统一加清漆层（象牙 Coat 0.28 / 金 Coat 0.20），象牙粗糙度 0.36→0.30、金 0.28→0.26；
- `viewer_chess.html` 用程序化棚拍渐变贴图生成 PMREM 环境反射（scene.environment），
  半球光 0.42→0.30，象牙和金饰开始有环境反光。

## 路线 2：从零雕刻（进行中）

ZSphere 式骨架 + Skin 修改器 + 细分 3 的原型脚本：`blender/skin_knight_proto.py`
（颈—头—下颌—双耳骨链，12,928 三角面）。目前只是光滑的“弯管”体块，需要继续塑形。


## v13：骑士最终版 = B′ 修长版 + 耳间国色顶饰

- 以方案 B（整体 0.88×）为基础；默认构建 B′：
  - 颈段纵向 +14%（z 0.405→0.880 之间拉伸，头型不变），马身高度 1.29 → 1.36；加顶饰后总高 1.384
  - 底座放大系数 1.21 → 1.10，底座直径 0.76 → 0.69
- 装饰：金笼头（鼻带 + 双颊带 + 双耳间顶饰托座）、底脚金线、国色细环、领圈金环
- 耳间顶饰：两耳间头顶最高点 (0, −0.055) 处，金色扁圆托座 + 国色圆钉（Faction 材质，随国色染色）
- 变体构建：环境变量 `CHESS_ONLY=knight`、`CHESS_KNIGHT_VARIANT=A|B|C|B2`，
  输出到 `models/chess/variants/knight_<V>.glb`；三版对比页 `viewer_knight_variants.html`
- 当前骑士：274,400 面 / 6,228 KB；五枚合计 310,192 面 / 7,174 KB


## v14：五级全插旗 + 骑士旗改插背部

- Ⅰ 兵卒、Ⅱ 骑士、Ⅲ 主教补上小旗（暗木旗杆 + 金顶球 + 燕尾旗，Faction 材质随国色染色），
  旗的尺寸随等级变大：兵卒 0.55×、骑士 0.78×、主教 0.72×、城堡 1.0×、国王 1.3×
- 骑士：去掉耳间国色顶饰；旗杆改插在**背部中间**（z≈0.75 马背最高处、y≈0.39），
  杆从背后竖直升起，不再插在头顶
- 当前各枚（含旗）高度：兵卒 1.42 / 骑士 1.525 / 主教 1.996 / 城堡 1.599 / 国王 2.463
- 面数：兵卒 5,700 · 骑士 273,652 · 主教 8,768 · 城堡 8,380 · 国王 13,560；合计 310,060 面 / 7.18 MB

## 一级一档：每 3 队升一级

| 等级 | 名称 | 编制 | GLB | 三角面 | 大小 |
|---|---|---|---:|---:|---:|
| Ⅰ | 兵卒 | 1–3 队 | `models/chess/pawn.glb` | 5,700 | 143 KB |
| Ⅱ | 骑士 | 4–6 队 | `models/chess/knight.glb` | 273,652 | 6,217 KB |
| Ⅲ | 主教 | 7–9 队 | `models/chess/bishop.glb` | 8,768 | 230 KB |
| Ⅳ | 城堡 | 10–12 队 | `models/chess/rook.glb` | 8,380 | 232 KB |
| Ⅴ | 国王 | 13+ 队 | `models/chess/king.glb` | 13,560 | 356 KB |
| | **合计** | | | **310,060** | **7.18 MB** |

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

## 2026-12-21 追加：拓荒队（settler）/ 工程队（engineer）

- 新增 `build_civilians.py`（复用 `build_chess.py` 的底座/材质/导出；`build_chess.py` 的 `main()` 已加 `__main__` 保护）：
  - `settler` = 四轮篷车 + 帆布拱棚 + 国色小旗，5,818 三角面，`assets/chess/settler.glb`。
  - `engineer` = 三脚吊架 + 滑轮吊石 + 大齿轮 + 国色小旗，3,424 三角面，`assets/chess/engineer.glb`。
- 游戏侧（0.7.19）：`tools/gen_chess_models_js.py` 改为 7 个模板；野战拓荒/工程队用各自模型并加头顶“垦/工”小徽；城上守军圆牌主字按驻军类型切换（兵/垦/工，混编加小徽）。
