# UI v0.2 接入与验收记录（2026-12-18 晚）

> 验收对象：上一会话已接入游戏本体的 UI v0.2（深青灰金属 + 鎏金 + 暗红牌匾 + Art Deco 角花；大地图羊皮纸另做）。
> 本次只做验收、文档与打包；不改变玩法数值与 0.5.5 内容。`C.VERSION` 仍为 **0.5.5**。

## 一、已接入内容

- `css/ui-v02.css`：由 `ui_design_system/assemble_skin.py` 把 `tokens.css + ornaments.css + ui-kit.css + game_skin_block.css + indie_feel.css` 拼成；`index.html` 在 `css/style.css` 之后引入。
- `index.html`：柜体外框 `#appFrame`、地图内框 `#mapWrap .map-frame`、`js/ui/indie.js`。
- `js/ui/ui.js`：`renderTop` 分组顶栏与切角「结束本年」、城市页盾徽/城名印/三仪表/产出五印；保留 `cname` 兼容旧测试。
- `js/ui/indie.js`：主菜单、三段过场、设置（音量/动效/全屏）、暂停、制作人员、WebAudio 合成音效。
- `js/ui/main.js`：boot 先进入主菜单；`?autostart=1` / `?loadauto=1` 直进。
- `tools/build_single.py` 支持多张样式表内联；`tests/cdp.py` 自动通过主菜单/过场，旧测试可继续运行。
- 备份：`ui_design_system/backup_before_v02/`。旧 `css/style.css` 未清理，新规范由 `css/ui-v02.css` 覆盖。
- 未接：战略资源条（0.6 方向）；`ui_design_system/resources_draft*` 仍是样稿。

## 二、验收结果

- `tests/mechanics_test.js`：**319 项全过**（`tests/REPORT_UI_V02_MECH.log`）。
- `STRESS=1`：**320 项全过**（30 种子 × 120 回合，captures=142）。
- `core_test.js`、`map_probe.js medium/huge` 通过。
- UI E2E 10 套：**10/10 通过**（`tests/REPORT_UI_V02_E2E.log`）。
- 专项 UI：`e2e_ux_055`、`e2e_great_054`、`e2e_culture_053`、`e2e_trade_052`、`e2e_victory_051` 全过；UI v0.2 自测 `test_v02_title/ingame/tabs/focus` 全过（`tests/REPORT_UI_V02_SPECIAL.log`）。
- 固定 50 局套件：**43/50 存活**（龟缩 4/10、均衡 10/10、征服 9/10、爆铺 10/10、文化 10/10；UI 改动不影响规则）。
- 单文件：**722,757 bytes（约 705.8KB）**，整合了 UI v0.2；重建后 `e2e_ui7` 通过（包含在 10 套 E2E 中）。

## 三、五局真实 UI 试玩（UI v0.2）

> 新主菜单的「开始新局」会生成随机世界；实际世界种子如下（日志中的 `START`）。均走真实界面开局、策略循环、岁末与结算。

| 局 | 策略 | 实际世界种子/国 | 结果 | 分/名次 | 开局引导 |
|---|---|---|---|---|---|
| A | 均衡 | 青芜-3771 / 济北 | 121 年存活 | 1335 / #1 高分「盛世 · 列国第一」 | 5/5 已奖励 |
| B | 爆铺 | 云梦-1880 / 青冥 | 121 年存活 | 1368 / #1 高分「盛世 · 列国第一」 | 5/5 已奖励 |
| C | 文化 | 长河-3079 / 西凉 | 121 年存活 | 1017 / #1 高分「盛世 · 列国第一」 | 5/5 已奖励 |
| D | 征服 | 长河-2541 / 北朔 | 121 年存活 | 758 / #3 功业评定 | 5/5 已奖励 |
| E | 龟缩 | 沧澜-6865 / 青冥 | 121 年存活 | 457 / #4 功业评定 | 5/5 已奖励 |

- 五局均存活 121 年，均领取 30 金 + 5 威望的开局任务奖励；没有出现 UI 阻塞、脚本异常或控制台错误导致的失败。
- 记录：`tests/play_0.5.5_ui_v02_results.json`；分场日志 `tests/play_055_[A-E]_ui02.log`；截图 `shots/play055_*`（本轮 UI v0.2 五局）。
- 备注：由于主菜单新开局随机生成世界，`play_055_ui.py` 传入的 URL 固定种子这次未生效；本轮结果是 5 局随机世界的真实试玩。后续若需固定种子回归，可在开始界面明确填入种子后再开局。

## 四、收口

- 本轮更新了 `HANDOFF.md`、`README.md`、`DECISIONS.md`、`CODE_MAP.md`、`0.5.5改动记录.md`，并把 `ui_design_system/README.md` 与 `美术成果总览.md` 的“游戏本体未改动”旧说明改为已接入状态。
- 重打两个「原型0.5」zip：可玩版包含 `css/ui-v02.css`、`js/ui/indie.js` 与新版单文件；完整包额外包含 `ui_design_system/` 设计规范、样稿、备份与验收记录。
- 后续建议：先做真人试玩反馈与 0.5 数值平衡；战略资源条等 0.6 内容仍按原计划另开批次。
