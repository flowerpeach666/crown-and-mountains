# CURRENT · 当前状态（新会话先看这一页）

> 更新时间：2026-12-21
> 本页只写“现在在哪”，历史细节看 HANDOFF.md 最新一条，决策看 DECISIONS.md，bug 台账看 BUGS.md，协作规则看 WORKFLOW.md。

## 当前基线

- **版本：0.7.15**（0.7.13 基线 + 0.7.14 B-001 修复 + 0.7.15 MapView 统一输入）
- **git**：0.7.13/0.7.14/0.7.15 + 道具 WIP + 文档合并提交（HEAD 不再是 0.7.12；提交号见 `git log -1`）
- **唯一可玩包**：`王冠与山河_0.7.15.html`（单文件）
- 完整包：`王冠与山河_0.7.15_可玩版.zip` / `王冠与山河_0.7.15_完整包.zip`
- 源码入口：`index.html`（需要 `map_demos/` 才能用 3D；0.7.13 起可玩版 zip 已包含 `map_demos/`）

## 0.7.15 改了什么（MapView 统一输入）

1. **新增 `js/ui/mapview.js`**：window 捕获阶段唯一一套 pointerdown/move/up/cancel 监听；按当前激活视图（3D 开→`3d`，否则 `2d`）分发；点选统一调用 `LC.UI.handleMapClick`。
2. **2D 视图**（`js/ui/render.js` 的 `R.view2d`）：提供 surfaceHit/pick/down/move/up；删掉旧的 canvas click/mousedown 与 window mousemove/mouseup。2D 拖拽/框选/滚轮仍留在 2D 内部。
3. **3D 视图**（`tools/gen_map3d_demo.py` → `js/ui/map3d.js` 的 `view3d`）：提供 surfaceHit/pick/down/move/up；旧的 canvas pointerdown/move/up 点选监听删除；悬停环/路径在视图 move 里；OrbitControls 相机监听保留。
4. **修 0.7.14 的阻尼修复被覆盖**：demo 原下一行 `enableDamping = true` 会把注入的 `false` 改回 true → 生成器现在连原行一起改为 `false`（生成物两处都是 false）。这是 B-001 真正生效的修复点。
5. **测试**：新增 `tests/e2e_mapview_0715.py`（套件 28 套）；`tests/e2e_3dctl_0711.py` 首次镜头固定对准军团（B-010 加固）。

## 0.7.14 / 0.7.13 摘要（历史）

- **0.7.14**：B-001 根因=OrbitControls 阻尼滑行；注入 `enableDamping=false`（后被原行覆盖，0.7.15 才真正生效）；`ui.js` 点不可达格 toast；`_hlInfo.onTop`；`e2e_3dclick_0713.py`。
- **0.7.13**：合并未提交的 3D 交互修复（点击容错 16px、3D 下停 2D 悬停、hoverTip 隐藏、高亮置顶）+ 3D 道具 17 个地物 GLB（`map_demos/prop_models.js`）+ 打包补 `map_demos/`；新建 CURRENT/BUGS/WORKFLOW。

## 验证结果（2026-12-21，0.7.15）

- 机制测试：`node tests\mechanics_test.js` → 457 通过。
- 全量 UI 套件：**28/28 通过**（含 `e2e_3dclick_0713.py`、`e2e_mapview_0715.py`、`e2e_3dctl_0711.py`）。
- `tests/e2e_props.py`：通过（地物 GLB 加载，console error 0）。
- 版本/引用校验：单文件 = VERSION 0.7.15、含 LCPropModels 与 mapview；可玩版/完整包的 `index.html` 静态引用全部存在。

## 仍然打开的问题

- **B-001**：FIXED（0.7.15 修正后脚本回归通过；待用户手点确认）。
- **B-002 / B-003**：待人工确认。
- **B-006** README 等旧文档版本号未清理；**B-007** 3D 地图模式/镜头跟随未做；**B-008** 平衡（统治/一统自动试玩未通关）；**B-009** 临时文件残留；**B-010** 已修（测试加固）。
- 未入库：`3d_pieces_test/blender`（374MB，含 .blend/.blend1 大文件）、`ui_design_system` 样稿（44MB）等；按需单独处理。

## 下一步三件事

1. 用户用 `王冠与山河_0.7.15.html` 手点确认 B-001/B-002/B-003。
2. 确认后把 BUGS 状态改成 VERIFIED。
3. 3D 地图模式着色（关系/省份/资源/军团）与镜头跟随另开工作流；不要和 MapView 一起改。

## 文件所有权（当前）

- 2D/3D 输入：`js/ui/mapview.js`、`js/ui/render.js` 的 view2d、`tools/gen_map3d_demo.py` 的 view3d — 总控会话
- 3D 场景/道具/战雾渲染：`map_demos/map3d_full.html` — 3D 会话（当前空闲）
- 建模/Blender：`3d_pieces_test/blender/*`、`3d_pieces_test/models/*` — 建模会话 session-795e641a
- 3D 交互 bug：B-001 归 session-b4d31cb2（已修待用户确认）

## 常用命令（Workdir = D:\game）

```powershell
# 规则核心（改 js/core/game_parts/*.js 后必须跑）
python tools\gen_game_js.py

# 3D 模块（改 map_demos/map3d_full.html 或生成器后）
python tools\gen_map3d_demo.py

# 构建
python tools\build_single.py
python tools\package_release.py 0.7.15

# 测试（Node 在 D:\deepseek\resources\runtime\primary-runtime\dependencies\node\bin\node.exe）
node tests\mechanics_test.js
python tests\run_ui_suite_060.py
python tests\e2e_mapview_0715.py
python tests\e2e_3dclick_0713.py
```

测试会生成 `tests/edge-*` 临时目录；跑完清掉 `tests/edge-*` 和 `tests/__pycache__`。UI 测试打开的是 `D:\game\王冠与山河.html`（根目录单文件），不是版本快照。
