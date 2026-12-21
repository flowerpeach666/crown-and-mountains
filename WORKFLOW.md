# WORKFLOW · 会话协作与验收规则

> 目的：让每个新会话都能接着做，不再出现“两个会话改同一文件、测的包和玩的包不是同一个”。

## 1. 开工先读什么

新会话第一句：**先读 `CURRENT.md`、`BUGS.md`、`HANDOFF.md` 最新一条；需要时再看 `DECISIONS.md`、`CODE_MAP.md`。**

- `CURRENT.md`：现在唯一可玩包、版本、打开的问题、下一步三件事、文件所有权。
- `BUGS.md`：bug 台账（现象、复现、状态、归属、回归）。
- `HANDOFF.md`：只追加本批记录（做过什么、怎么验证、还剩什么）。
- `DECISIONS.md`：只记以后不能改回去的决定。

## 2. 会话怎么开

- **一个工作流一个会话**（如“3D 交互修 bug”“建模”“UI 改版”），不按每个小 bug 开新会话。
- 上下文没满就继续用原会话；上下文太长或换工作流时才新开，并在新会话开头指路 `CURRENT.md`。
- 新会话开场先写明：负责哪个 BUG / 哪批文件 / 只做哪一类事。

## 3. 并行与文件所有权（最重要）

- **同一批文件同一时间只有一个写入者。** 并行工作用 git worktree/分支，或者明确分工不碰同一文件。
- 共享文件（`map_demos/map3d_full.html`、`tools/gen_map3d_demo.py`、`js/ui/map3d.js`、`js/ui/render.js`）由 `CURRENT.md` 里标明的 owner 改。
- 美术线只交模型/素材（如 `3d_pieces_test/models/props/*.glb`）；逻辑线只负责接入（如 `map_demos/prop_models.js`、`map3d_full.html`）。**接缝（兵棋点选、高亮、道具摆放）归一个 owner。**
- 派生子智能体时：写入路径必须互不重叠，父子不得同时改同一文件；子智能体结果落盘，父会话整合。

## 4. 每一轮的节奏

1. 从 `BUGS.md` 取最优先的 1 条（或 1 个功能），写清“做什么、改哪些文件、怎么验收”。
2. 只做这一类，不顺手加功能。
3. 改完 → 构建 → 跑相关回归 → 验证 → 更新 `BUGS.md` / `HANDOFF.md`。
4. 稳定后再开下一类。

## 5. 验收口径（不许含糊）

- **脚本验证 ≠ 真人试玩。** 说“验证过”必须写清楚：哪个包、跑了哪些脚本/点了哪些操作、结果是什么。
- UI/交互类改动，除脚本外要按真人方式点一遍：按住后带 1～5px 移动、点在模型像素本身、目标格不在屏幕中心等情况。
- 构建验证和源码验证分开写；不要拿旧包或工作区包冒充干净包。
- 每次修复都在 `BUGS.md` 写回归测试名（并尽量加入 `tests/run_ui_suite_060.py`）。

## 6. 报 bug 的模板（给用户）

- 版本/文件：`王冠与山河_0.7.13.html`
- 种子 / 开局：
- 操作：点了什么、顺序是什么
- 实际：看到什么
- 期望：应该怎样
- 截图 / 控制台报错（有就贴）

用户只描述现象即可；不用懂代码。会话负责定位根因。

## 7. 构建与发布流程

```powershell
# 改规则（js/core/game_parts/*.js）
python tools\gen_game_js.py

# 改 3D（map_demos/map3d_full.html 或生成器）
python tools\gen_map3d_demo.py

# 版本号在 js/core/content.js 的 VERSION
python tools\build_single.py
python tools\package_release.py <版本号>
```

- 单文件 `王冠与山河.html` 是所有 UI 测试的入口；`王冠与山河_<版本>.html` 是快照。
- `tools/package_release.py` 打出的可玩版 zip 必须包含 `map_demos/`（index.html 的 3D 依赖）。
- 发布前至少跑：`tests/mechanics_test.js` + 与改动相关的 e2e（3D 改动跑 `e2e_3dctl_0711.py`、`e2e_chess_077.py`、`e2e_fog_079.py`、`e2e_3dbtn_0710.py`、`e2e_props.py`）。
- 打包后清 `tests/edge-*`、`tests/__pycache__`；更新 `CURRENT.md`、`BUGS.md`、`HANDOFF.md`。

## 8. 文档纪律

- 写中文用 UTF-8；改文档优先用编辑工具或 Python `io`，不用 PowerShell 直接重写中文。
- `HANDOFF.md` 每次只追加一条在顶部；`DECISIONS.md` 只记真正定下的决定；`CURRENT.md` 保持一页，过时内容及时删。
- 未验证的东西标“待验证”，不要写成已完成。

## 9. 每一步的「完成」定义

代码改完 + 在指定包上验证 + 回归通过 + `BUGS.md` / `CURRENT.md` 更新 + 交接写清楚。缺一项都不算完成。
