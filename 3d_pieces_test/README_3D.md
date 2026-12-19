# 王冠与山河 · 3D 兵棋棋子（试点）

《王冠与山河》四兵种的 3D 棋子低模：步兵、弓手、骑兵、重甲步卒。
每个棋子 = 六角棋格底座 + 兵种立像，导出为 glTF 2.0 二进制（`.glb`），
附一个可旋转、可换势力色、可单件查看的本地网页查看器。

> 这是独立试点目录，**没有改动游戏本体的任何文件**。模型由 `gen_pieces.py` 程序化生成，
> 不依赖 Blender / Node，只用到 Python 3 + numpy。

## 打开方式

双击 `play_3d.bat`：启动本地 HTTP 服务（127.0.0.1:8787）并自动打开浏览器。

也可以手动：

```
cd D:\game\3d_pieces_test
python -m http.server 8787 --bind 127.0.0.1
```

然后访问 <http://127.0.0.1:8787/viewer.html>。

直接双击 `viewer.html` 打不开模型：`file://` 页面不允许 fetch 本地 `.glb`，请走上面的本地服务。
查看器的 Three.js 已放在 `vendor/`，下载完成后离线可用；`fetch_vendor.py` 仅在需要重新获取依赖时联网。

## 查看器操作

- 鼠标左键拖拽旋转、滚轮缩放、右键平移。
- 底部按钮切换：全部 / 步兵 / 弓手 / 骑兵 / 重甲步卒；也可用 URL 参数直接进单件，如 `viewer.html?piece=cavalry`。
- 势力色五选一（绛红、靛蓝、松绿、紫棠、赭金），实时改棋子的罩袍、盾面、马衣、披风和底座顶面。
- 自动旋转、复位视角。
- 每个棋子下有名称标签；左下角显示当前兵种说明。

## 模型规格

| 兵种 | 文件 | 三角面 | GLB 大小 | 总高（含底座） | 造型要点 |
|---|---|---:|---:|---:|---|
| 步兵 | `models/infantry.glb` | 1504 | 约 113 KB | 3.08 | 长矛、圆盾、尖顶盔、披风 |
| 弓手 | `models/archer.glb` | 1416 | 约 107 KB | 2.73 | 反曲弓、箭袋、尖兜帽 |
| 骑兵 | `models/cavalry.glb` | 2688 | 约 197 KB | 4.32 | 战马、马衣、骑枪、枪旗、圆盾 |
| 重甲步卒 | `models/heavy.glb` | 1532 | 约 114 KB | 3.40 | 桶盔、全身甲、塔盾、长戟 |

- 坐标：Y 轴向上，单位为模型单位；六角底座外接半径约 1.92，原图高度见上表。
- 材质为 PBR 纯色（无贴图）；材质名固定，方便外部程序检索：
  - `Faction` / `FactionDark` / `FactionBase`：势力色（罩袍盾面 / 披风兜帽 / 底座顶面），默认绛红。
  - `Bronze`、`Steel`、`Iron`、`Leather`、`LeatherDark`、`Wood`、`Skin`、`Horse`、`HorseDark`、`Cloth`、`String`。
- 顶点法线为平面法线（低模硬边风格），非索引三角面，无骨骼、无动画。

## 目录

```
3d_pieces_test/
├─ play_3d.bat         启动本地服务 + 打开查看器
├─ viewer.html         查看器（Three.js r128，本地依赖）
├─ viewer_heraldry.html 水彩纹章风格样张查看器（步兵）
├─ viewer_army.html    军团棋查看器（单卡：整支军团配置 + 状态条）
├─ gen_pieces.py       棋子建模 + GLB 导出（numpy）
├─ gen_infantry_heraldry.py  A/B/C 纹章样张建模 + 贴图生成 + GLB 导出
├─ gen_army_counter.py 军团棋（单卡）建模 + 组装 GLB
├─ army_card_render.py 军团牌动态渲染器（按军团数据排版出牌面 PNG）
├─ gen_army_variants.py 7 个军团牌变体（空编 / 满编 / 溢出 / 长名等）与联系表
├─ fetch_vendor.py     重新下载 Three.js 依赖（可选）
├─ vendor/             three.min.js / GLTFLoader.js / OrbitControls.js
├─ textures/           纹章样张 + 军团棋贴图（variants/ 为 7 个动态牌面变体）
├─ models/             四个 .glb + infantry_heraldry.glb + army_counter.glb
├─ shots/              验证截图
└─ README_3D.md
```

## 水彩纹章样张（步兵 · A/B/C 方向）

按 DECISIONS.md（2026-12-17 画风选择：大地图羊皮纸手绘风、UI 深青灰古铜金、两者分开）做的单兵种样张：

- **A 纹章盾旗**：立体纹章盾（交叉矛盾徽）+ 燕尾小旗（楷体「步」），水墨褐粗描边；
- **B 羊皮纸六角底座**：水彩赭红（游戏国色 `#c8553d`）+ 墨线双框 + 前沿「步」字牌，平边朝前；
- **C 纸绘材质**：水彩晕染噪声、纸纹、边缘积色全部烘成贴图，内嵌进 GLB。

打开：`play_3d.bat` 后访问 <http://127.0.0.1:8787/viewer_heraldry.html>
（或从四兵种页右上角「水彩纹章样张 →」进入）。底栏可切换「UI 青灰底 / 地图羊皮纸底」看两种环境下的效果。

规格：`models/infantry_heraldry.glb`，620 三角面，约 1.4 MB（含三张 1K 级贴图）；贴图源在 `textures/`。
重新生成：`python gen_infantry_heraldry.py`（需要 numpy + Pillow + 系统楷体 STKAITI.TTF）。
当前只烘了游戏默认国色赭红一份，换国色需改脚本里的 `FACTION` 后重跑；其余三个兵种尚未做纹章样张。

## 军团棋 · 单卡样张（2026-12-18 定稿方向）

一个棋子 = **一支军团** = **一张卡片**；取代了之前的「叠牌 + 展开」版本。对应游戏里 `army → divisions(编制) → 兵种队伍` 的三层结构。

- **牌面**：国色条 + 「第一军团」；「下辖 4 编制 · 12 队」；编制按模板归并成行——步弓队 ×2（步4 弓2）、骑战队（骑2 步1）、重甲队（甲2 弓1）；合计 步5 弓3 骑2 甲2 / 共 12 队。牌面由 `army_card_render.py` 按数据动态渲染。
- **三条状态条**：组织度 82/100、血量 92%、经验 12/100（带 25/50/75 刻度）。
  - **数据说明**：现有游戏 army 数据只有等级、经验（0~100）、行军力、队数；**组织度与血量目前没有对应字段**，样张里是示意值。接游戏前需要先定这两条从哪来（例如组织度=士气/补给，血量=当前兵力占比）。
- **底座**：羊皮纸六角 + 水彩国色 + 墨线 + 前沿「军团」字牌，画风沿用当前定稿。
- **编制组成**取自 `game.js` 的 `START_TEMPLATES`，不是瞎编的。

打开：`play_3d.bat` 后访问 <http://127.0.0.1:8787/viewer_army.html>；`?theme=paper` 切羊皮纸底。

规格：`models/army_counter.glb`，2 个节点（base / main_card），116 三角面，约 1.1 MB（内嵌 army_base / army_card 两张贴图）。
重新生成：`python gen_army_counter.py`。尚未接入游戏。

## 动态牌面规则（方向 B）

渲染器：`army_card_render.py`，入口 `render_army_card(army, out_png=None, faction=None)`，返回排版信息
（`rows / groups / density / truncated / path`）。牌面固定 768×1100（与 3D 卡 1.36×1.95 同比例）。

**输入数据契约**（对齐游戏 army 结构；`divisions[j].tpl` 对应 `templates[tpl]`）：

```
army = {
  "name": "第一军团",
  "faction": "#c8553d",                      # 可选国色，缺省赭红
  "divisions": [{"tpl": "mix"}, {"tpl": "mix"}, {"tpl": "cav"}, {"tpl": "heavy"}],
  "templates": {
    "mix": {"name": "步弓队", "comp": {"infantry": 2, "archer": 1}},
    ...
  },
  "stats": {"org": 82, "org_max": 100, "hp": 92, "hp_max": 100,
            "exp": 12, "exp_max": 100},       # 缺省/None 显示“—”
}
```

**排版规则**：

1. **归并**：同一 `tpl` 的多个编制合成一行；名字后加「×N」；右侧配比 = 单模板配比 × N（该组队数）。行序按首次出现顺序。
2. **行数密度**：1–4 行标准档（行高 96，名字 56px）；5–6 行紧凑档（70 / 46px）；7–8 行高密档（52 / 36px）。
3. **超出上限**：最多 8 行；模板种类 >8 时显示前 7 行 + 第 8 行「…另有 N 类编制」。合计行始终统计全部（含折叠组）。游戏内一国最多 8 种模板，正常不会触发。
4. **名字太长**：名字栏固定 312px；从该档字号起每次缩 2px，到下限仍放不下就截尾加「…」。军团名标题在 660px 内从 94px 缩到 60px，再放不下就截尾加「…」。
5. **配比显示**：≤2 种兵种用「圆章+×数量」；≥3 种、或 2 种的徽记排不下时改文字「步2 弓1 骑1 甲1」（右对齐，字号自适应）。顺序固定 步/弓/骑/甲。
6. **空编军团**：0 个编制 → 画一行「（空编）」，标题下写「尚无编制」。
7. **状态条**：组织度 `org/org_max`、血量 `hp/hp_max` 百分比、经验 `exp/exp_max`；缺数据画「—」、条为空；数值 clamp 0..1；带 25/50/75 刻度。

**验证用例**（`python gen_army_variants.py` → `textures/variants/v*.png`，联系表 `shots/army_cards_variants.png`）：

- v1 单一编制（1 行）｜v2 标准四编制（归并 3 行）｜v3 12 编制 / 4 类模板｜v4 8 类满编（高密档，3–4 兵种文字配比）
- v5 超长军团名 + 9 字模板名（标题与行名截断）｜v6 空编 + 状态条缺数据｜v7 10 类模板（溢出折叠）

已知取舍：牌面高度固定，行数少时下部留白（合计/状态条贴底）；当前是 3D 样张用的单张烘图，游戏里若实时换数据可再决定是运行时生成贴图还是切换预渲染图集。

## 重新生成 / 改模型

```
python gen_pieces.py
```

改造型就改 `gen_pieces.py` 里的 `build_infantry` / `build_archer` / `build_cavalry` / `build_heavy`：
模型由 `rod`（任意轴向圆台）、`sphere`（可缩放椭球）、`box`（可旋转长方体）三种基本体拼出来，
`base()` 是公共六角底座，`head()` / `arm()` / `torso()` / `legs()` 是共用部件。

## 已知局限

- 偏“桌面棋子 / 低模样板”的卡通比例，不是写实雕刻级模型；
- 静态姿势，无绑定、无动画、无 UV 与贴图；
- 目前只生成四个陆军兵种和六角底座，战船、运输船、城镇等未包含；
- 尚未接入游戏本体（游戏仍是 2D Canvas 版本），本轮只做独立模型与预览。
