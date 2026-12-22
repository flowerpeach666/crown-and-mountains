# 《王冠与山河》新 UI 布局接入 + B-007 地图模式 实施方案

> 性质：**只读分析与实施规划**。本轮不改任何游戏源码、测试、发布文件；只新增本文件。
> 基线：`js/core/content.js` `C.VERSION === '0.7.21'`（L1555），工作区 `D:\game`。
> 参考样稿：`ui_design_system/mock_eu4.html`（2612 行，53 个 `stage`）、`mock_eu4_gallery.html`、`gen_mock_modes.py`、`mock_map_{relation,province,resource,army}.png`、`ui_design_system/README.md`。
> 本方案分两件事推进、不混做：**A. 新布局接入（视觉/结构，保留现有功能）**、**B. B-007 四种地图模式与 3D 镜头跟随**。B 依赖 A 的左侧模式栏壳，但 A 的每一步都可单独验收。

---

## 0. 结论摘要（TL;DR）

1. **样稿骨架**是“全屏地图 + 单行顶栏（品牌/资源/7 个图标导航/年份+结束本年+菜单）+ 左侧地图模式栏（可折叠，5 项：政治/资源/关系/省份/军团）+ 左下提示 + 右下小地图 + 右侧 236px 概览大纲 + 选中城市/军团时右侧 420px 抽屉”。现有本体是“2–3 行顶栏 + 永久 468px 右侧栏（9 个页签）+ 左侧文字按钮列（`#mapCtrls`）”。**保留现有 9 页签、`#tabContent`、全部 `data-action`，把样稿当作“外观与新增面板”接入**，比整体照搬 DOM 风险低得多。
2. **B-007 经核实未实现**：全仓 `grep mapMode/mapmode` 只在 `ui_design_system/` 样稿里出现；`js/ui/render.js` 2D 只画地形 + 国色（L993–1016）；`js/ui/map3d.js` 没有任何模式着色；无镜头跟随。3D 里 `territory overlay` 网格当前被 `if (false && terPos.length)` 关掉（map3d.js L2827），所以政治模式 3D = 地形 + 国界丝带（L2844–2861）。
3. **推荐路线**：`M0 基线 → M1 视觉壳/图标导航/模式栏空壳（不碰玩法）→ M2 抽屉与大纲 → M3 B-007 的 2D 四模式 → M4 B-007 的 3D 四模式 → M5 3D 镜头跟随 + 验收/文档`。**全屏页、单行顶栏折叠菜单、合并纪事页签、城市子页签真正隐藏内容**等“完全对齐样稿”的动作全部放到 M6（延后，需迁移测试），不混进 M1–M5。
4. **关键坑（必须写进实施约定）**：
   - `js/ui/map3d.js` 是**生成物**：源在 `map_demos/map3d_full.html` + `tools/gen_map3d_demo.py`。3D 改动只改这两处再 `python tools/gen_map3d_demo.py`，不要手改 `map3d.js`。
   - `css/ui-v02.css` 是 `ui_design_system/assemble_skin.py` 的拼装产物，但**当前已与拼装源漂移**（`#mapCtrls` z-index `4→65`、B-013 守军牌开关规则只存在于 `css/ui-v02.css`；脚本一跑就会丢）。新布局 CSS 放**新文件 `css/ui-eu4.css`**，不要直接跑 `assemble_skin.py`。
   - 大量 E2E 测的是**单文件** `王冠与山河.html`（如 e2e_feel、e2e_3dbtn、e2e_garrison、e2e_3dfix、e2e_onboard_063、e2e_resources_060 等），另一些测 `index.html`（e2e_ui、e2e_ui2–ui10、e2e_play_0.4*）。每步必须按“生成 → 打包单文件 → 跑测”的顺序，否则测到旧包；`e2e_ui7` 还断言单文件里没有任何外链 `script[src]`/`link[rel=stylesheet]`（build_single 必须内联新 CSS/JS）。
   - 当前没有 `?selftest=1` 探针（全仓 grep 无）。本项目基线闸门 = `node tests/mechanics_test.js`（0.7.20 记录 498 项）+ `python tests/run_ui_suite_060.py`（0.7.21 套件 **33 套**）。
   - 现有测试强依赖：`#tabs .tab` 恰好 9 个、`#tabContent` 文本、`#topbar` 内帮助/教程/音效/资源/更多按钮**必须可见可点**、`#mapLegend span` ≥ 9、`#endTurn`、`#mapCanvas` 真实鼠标点击、`#guideCard` 与 `#mapCtrls` 位置关系。详见 §4。

---

## 1. 样稿实际包含什么，与现有 UI 的对应

### 1.1 样稿清单（53 个 stage，按类归并）

| 类别 | stage | 说明 |
|---|---|---|
| 主界面 | 1、49 | 同一套壳；49 是 2D 政治图（`.stage.maptype2d`） |
| 城市抽屉 | 2（概览）、32（建筑）、51（招募）、52（镇） | 右侧 420px `.city-panel`；`.tabs` 子页签：概览/建筑/招募/省务 |
| 单位抽屉 | 3（工程队）、4（拓荒队）、13（军团）、33（水师） | 右侧 `.unit-panel` |
| 全屏大页 | 6 科技、7 朝堂、8 国策、9 外交、10 军团、11 国史（含纪事）、12 省份、19 玩法说明、50 国策·文化政策信仰、53 朝堂·朝臣战俘 | `.page` 覆盖地图；`data-nav` 控制顶栏图标 `.on` |
| 地图模式 | 24 关系、25 省份、26 资源、27 军团 | `.stage[data-mapmode="…"]` + `.mode-tag` + `.legend` |
| 模态 | 5 宣战、14 事件、15 时代评定、16 岁末结算、17 功业评定、18 菜单、28 战前评估、29 会战、30 战报、31 胜利、34 资源账、35 还没行动完、36 宣战通报、37 求和、38 索贡、39 时代推进、40 国亡、41 自捏君主、42 新手教程、43 执掌国政、44 引导卡示例、45 编辑编制、46 事件结果、47 制作人员、48 设置 | 统一 `.modal-wrap > .modal > .modal-top/.modal-body/.modal-actions` |
| 开局 | 20 标题、21 新局选国、22 过场、23 读档 | `.title-*`、`.start-wrap/.start-grid/.ncard`、`.start2*` 等 |
| 交互演示 | 末段 `<script>` | 克隆 `data-clone`、`data-nav` 高亮、`data-mapmode` 单选高亮、`data-guide` 高亮、模式栏折叠写入 `localStorage['mock_mapmodes_collapsed']`（L2576–2598）、模式单选只改 `.on`（L2600–2608） |

样稿的“数据”全是写死的演示值（辽西/桓璃/30 岁、金 80 +2.4 等）；接入时必须从 `LC.state` 取真实值并做空值保护。样稿不含逻辑（除上述高亮/折叠演示）。

### 1.2 主界面壳：精确元素 → 数据来源 → 现有对应

**顶栏**（样稿 L469–500，约 50px 单行）：

| 样稿元素 | 样稿内容 | 真实数据 | 现有实现 | 接入决定 |
|---|---|---|---|---|
| `.topbar > .brand` | `.crest`（国名首字/徽）、`.bname`（辽西）、`.bsub`（桓氏·桓璃·30 岁） | `civ.name`、`civ.dynasty`、`G.getRuler`、`ruler.age` | `#topbar .tb-row .brand`（`brand-crest` + `.logo` + `.sub`）、`.tb-civ` | M1 保留 `.brand/.logo/.sub/.tb-civ`，在 ui-eu4.css 里按样稿重排视觉；不删旧节点 |
| `.resgroup > .res`（`.ic/.rl/b/em`） | 金/人力/研点/文化/信仰/稳定/威望/下一目标/天时（9 项，`title` 带说明；研点 title 写研究进度） | `civ.gold/manpower/sciPool/culture/faith/stability/prestige`、`G.civIncome`、`civ.research+techProgress`、`G.eraState(s)`、`s.weather` | `U.renderTop` L332–354 的 `g1`/`g2`/`moreChips`（`.chip`，含 研点/研究、时代、奇观目标、大战、军力、水师、明年、分数） | M1：给 chip 加图标（可选）与样稿 token；**不删任何 chip**，因为 e2e 断言 `#topbar` 含“天时/水师/大战/战略物资” |
| `.navgroup > .iconbtn` ×7 | 朝堂/国策/科技/外交/军团/国史/资源账（`title` 用“页名：说明”，样稿 JS 以 `title.split('：')[0]` 定高亮） | 现有 9 页签中的 7 个入口 + `res-ledger` 动作 | `#tabs` 里的 9 个 `.tab`（在侧栏，不在顶栏） | M1：新增 7 个图标快捷入口；前 6 个用**新动作 `data-action="goto-tab" data-tab="court|focus|tech|diplo|army|annals"`**（避免复制 `[data-action="tab"]` 改变现有测试 `querySelector` 命中顺序）；资源账用已有 `data-action="res-ledger"`；`on` 状态由 `U.tab` 决定（renderTop 缓存要纳入 `U.tab`） |
| `.time > .year b/i` | 第 1 年 / 回合 1 / 200 · 年代 开篇 | `s.year`、`s.turn`、`C.MAX_TURNS`、`G.eraState(s).name` | 现有 `.sub`（第 N 年 · 第 N 回合）与 g2 的时代 chip | M1：可把“第 N 年 · 回合 n · 年代”做成 `.year`，但 `.sub` 仍保留（测试不查它，但别删） |
| `.endturn` | 结束本年 | — | `#endTurn[data-action="end-turn"]` | 保留 id/action，只改样式（`ui-v02.css` L1085 已有切角金键，样式二选一，M1 统一） |
| 末尾 `.iconbtn`（`#i-menu`） | 菜单 | — | `.tb-menu` 里的 `open-menu` 文字按钮 + 其它 8 个文字按钮（音效/教程/指引/帮助/存档/读档/导出/导入） | **不能折进弹层/隐藏**：`e2e_feel_076` 查 `[data-action="toggle-sfx"]` 文本含“音效”；`e2e_ui2`/`e2e_ux_055`/`e2e_tutorial_060` 真实点击 `#topbar [data-action="help"]`、`#topbar [data-action="tutorial-open"]`；`e2e_onboard_063` 引导卡指向 `[data-action="save"]`。M1 仅把它们重排到第二行工具条；折进菜单留到 M6 改测试后 |
| 无 | — | — | `#topbar` 第 3 行 `.tb-row-strat`（战略物资；测试 `e2e_resources_060` 查 `#topbar` 文本含“战略物资/铁/马/盐/粮”+ `[data-action="res-ledger"]`） | 保留整行与文案，只换皮 |

**左侧地图模式栏**（样稿 L502–509 + CSS L84–110；折叠 L2576–2598）：

- `.mapmodes[data-modebar]`：`.mm-toggle`（`.mm-tlabel`“地图模式”/`.mm-arrow`）、`.mm` 共 5 个：`政治 #i-flag`、`资源 #i-gem`、`关系 #i-env`、`省份 #i-map`、`军团 #i-sword`；选中 `.mm.on`；折叠时加 `.collapsed`（`.mm` 宽 112→36，隐藏 `span` 与 `.mm-tlabel`，箭头 `«`↔`»`）；折叠状态记 `localStorage['mock_mapmodes_collapsed']`。
- 现有对应：**无**。现有 `#mapCtrls`（index.html L26–33）是文字按钮：`zoom-in/zoom-out/zoom-reset/toggle-res/toggle-3d/toggle-garrison`；其中 `toggle-garrison` 仅在 `body.mode3d` 显示（ui-v02.css L1250–1251）。
- 接入：新增 `<aside id="mapModes" class="mapmodes">`；**`#mapCtrls` 保持不动**（含 id、按钮顺序、左上 12/42 位置、z-index 65）——`e2e_3dbtn_0710` 三种视口断言 `toggle-3d` 按钮中心最上层且不被 `#guideCard` 覆盖；`e2e_ui10` 查 `#mapCtrls [data-action="toggle-res"]`。把 `#mapModes` 放在 `left: 64px; top: 42px`（按钮列右侧）而不是样稿的 12px，是**为保测试的刻意偏差**；M6 再讨论是否合并成一列（需改 e2e_3dbtn_0710 的坐标假设或 guide.css 偏移）。

**缩放列**（样稿 L510–515）：`.zoom > .mm` ×4（放大/缩小/全图/3D）。现有 `#mapCtrls` 一一对应 `zoom-in/zoom-out/zoom-reset/toggle-3d` 外加 `toggle-res/toggle-garrison`。M1 可把 `#mapCtrls` 的按钮外观改成方形图标（加 `.ic` SVG、`title`），但**注意** `e2e_3dbtn_0710`/`e2e_3dctl_0711`/`e2e_wonders_0716`/`e2e_map063` 断言 3D 按钮 `textContent == '2D' / '3D'` → `toggle-3d` 必须继续显示文本 `3D/2D`，不能只放图标。

**左下提示**（样稿 L517–518）：`.advisor`（顾问条）+ `.hint`（操作提示）。现有 `#selHint`（文本由 `U.renderHint()` L419–438 生成，位于左上）与 `#guideCard`（guide.css：fixed left 18 bottom 18）。接入：M1 只给 `#selHint` 换样稿 `.advisor` 皮（仍用原 id，**不移动到底左**，避免与 guideCard 抢位置/挡按钮）；`.hint` 可选加静态页脚（pointer-events:none）。

**小地图**（样稿 L545 + CSS L124–133）：`.minimap` 右下 208×122、金色描边、内框；现有 `#miniMap`（`<canvas>`，220×150，CSS 右上 10/10；e2e 不测位置）由 `R.drawMini`（render.js L1209）绘制。M1 只改外观（边框/角标）；M2 若要学样稿移到右下，会与 `#mapLegend`（右下 8）重叠，需要同时把图例挪走 → 放到 M6。

**右侧大纲**（样稿 L520–543 + CSS L136–151）：`.outliner > .out-head（概览 »）`、`.ol-sec > .ol-title + .ol-row（label + span 值）`、空态 `.ol-empty`；区块：城市（城数）、军团（军力/行动力）、进行中（营造队列）、研究（进度）、国策（进度）。**现有无对应**；数据可全部从 state 派生：
- 城市：`civ.cities.length`，都城名取 `G.getCity(s, civ.capitalCityId)`；
- 军团：`s.armies.filter(owner===civ.id)` → `G.armyName`、`mp + '/' + G.maxArmyMP`；
- 进行中：`civ.cities` 各城 `city.queue`（`name`、`progress/cost`）——0.7.20 起是逐项 `progress/weight`；或显示 `queue.length` 与首项；
- 研究：`civ.research`、`C.TECH_BY_ID`、`civ.techProgress`；
- 国策：`civ.focus`、`C.FOCUS_BY_ID`、`civ.focusProgress`。
接入：新增 `#outliner`，由新函数 `U.renderOutliner()` 在 `U.render()` 末尾调用（带字符串缓存）。**可见性**：默认隐藏；`#side` 收起时显示（见 §2 M2）。样稿是“默认显示、选城时隐藏”，但那会动 `#tabs/#tabContent` 可见性 → 断测试，所以 M2 采用“抽屉常开、可收起 → 收起显示大纲”，M6 再决定是否翻转默认。

**选中城市/军团时的抽屉**（样稿 L549–655、L1202–1240）：`.city-panel` / `.unit-panel` 固定 right 0 top 50 bottom 152 width 420，`overflow-y:auto`。现有对应是 `#side`（468px，常驻）里的 `U.cityHTML()`（ui.js L600）与 `U.armyHTML()`（L998），内容一次性长滚动。→ M2 不加第二个面板；把 `#side` 按抽屉外观重排（宽度 468→420 可选，CSS 变量统一），按页签展示现有内容。城市子页签（概览/建筑/招募/省务）用**锚点滚动**实现（全部区块仍在 DOM、仍可见 → 测试不受影响），不隐藏内容。

### 1.3 城市/军团抽屉内容：样稿 class → 现有渲染函数

样稿城市抽屉（stage2，L605–652）：

| 样稿 | 现有 `cityHTML` | 差异/缺口 |
|---|---|---|
| `.cp-head > .cp-crest + .cp-name + .cp-sub + .cp-close` | `cp-head`（L636–638）已有 `.cp-crest`(SVG 盾徽) `.cname` `.cp-seal` `.cp-meta`；无 `.cp-close` | 保留 `.cname`（e2e_ui L84 断言）；`.cp-close` 可加 `data-action="city-list"`（已有动作） |
| `.cp-stats > .stat > .lab/.val/.bar`（城防 130/130、人口 3/16、稳定 102%，各带 bar） | `.cp-gauges > .cp-gauge > .cp-g-lab/.cp-g-row/.cp-g-num/.cp-g-max/.cp-g-bar/.cp-g-sub`（L642–646） | **加并列类名**：`.cp-gauges.cp-stats`、`.cp-gauge.stat`、`.cp-g-lab.lab`、`.cp-g-row.val`（或只改 CSS 映射），旧类名不动；e2e_ui3 断言城市内容含“城防” |
| `.tabs > span（概览/建筑/招募/省务）` | 无（内容全展开） | M2 新增 `.cp-tabs.tabs` + `data-action="city-sub" data-sub="…"` 锚点跳转（概览顶部/省务卡/征募块/建筑块），**不隐藏**；注意现有 `#tabs` 是 id，不冲突；现有全局 `.tab` 类也不冲突 |
| `.yields`（产出行） | `.cp-yields > .cp-yield`（L726–732，五印） | 现有已比样稿细；保留 |
| `.actions > .btn.gold/.btn` | 没有集中动作条；按钮分散在各卡 | M2 可选加 `.cp-actions` 聚合按钮（复用同 action），不删原按钮 |
| `.qlist > .qhead/.qrow/.qbar/.qrow span`（建造队列） | `sub-title`（营造队列）+ `.queue-row`（L755–773，含 +/− 权重） | **保留现有队列行**（e2e_ui/e2e_prodalloc_0720 依赖 `cancel-queue`/`queue-weight-*`/“均分”/分配 %）；M2 只给 `.queue-row`/`.tpl-card` 套样稿 `.qrow/.tpl` 外观 |
| `.fold`（详情折叠） | 无 | 可选装饰性标题；不得用 `display:none` 包住现有元素 |
| 招募页（stage51）：`.qlist/.tpl` 步弓队/步卒队/骑战队/重甲队 + 拓荒队/工程队 + 舰船 | `sub-title 征募军团` + `.tpl-card`（各模板 `queue-division`）+ 拓荒/工程 `queue-settler/queue-engineer` + 水师卡（L776–812） | 数据一致；保留所有 `data-action` 与禁用原因文字 |
| 建筑页（stage32）：可建/未解锁列表 | `.bldg-row` + `queue-building` + 奇观 `.bldg-row`/`queue-wonder`（L815–844） | 保留类名/动作（e2e_ui、e2e_ui10、e2e_wonders_0716） |
| 镇（stage52）：专精四选一、升格为城 | `town-spec` 按钮 + `upgrade-town`（L736–752） | 一致；e2e_ui5 断言文本“镇 · 次级聚落” |
| 省份卡（样稿在独立全屏页） | 城页内“省 · 地方大政”卡（L678–723）+ 省份页签 `U.provHTML`（L459–505） | 保留；样稿的 `.statgrid/.krow/.drow` 仅作样式 |

样稿军团/单位抽屉（stage13/3/4/33）：

| 样稿 | 现有 `armyHTML` | 说明 |
|---|---|---|
| `.cp-head` 军徽+名+地形/格 | `.card` 内 `card-title`（L1027） | M2 可加 `.cp-head/.unit-panel` 外观；选中态仍由 `[data-action="army-select"]` 列表进入（e2e_ui2） |
| `.cp-stats` 兵力/行军/士气（+bar） | 文本行 `位于… 行军力 x/y`、`statline` 攻击/防御/部队、组织度/士气（L1033–1040） | 数据齐全：`divisions.length`、`mp/maxArmyMP`、`army.morale`；M2 只做样式/结构皮，值仍从原变量输出 |
| `.actions` 拆分/会合/登船 | 拆分 `army-split`、会合 `army-merge`、登船 `fleet-embark`（各自在下方卡片） | 保留原动作 |
| `.qlist` 部队/主将明细 | 部队列表（L1130+）、主将 `<select data-change="army-leader">` | 保留 `data-change="army-leader"`（e2e_ui2） |
| 工程队/拓荒队操作 | `build-road/build-bridge/build-improvement`、`found-city/found-town`（L1074–1113） | 保留全部；`e2e_ui5` 查 `[data-action="found-town"]:not([disabled])` |
| `.fold` | 无 | 可选 |

### 1.4 全屏大页（stage6–12、19、50、53）

样稿把科技/朝堂/国策/外交/军团/国史/省份做成 `.page`（`position:absolute; top:50px; bottom:0; z-index:14`，覆盖地图）并加 `.page-head/.page-title/.page-sub/.page-close`，内容用 `.page-body.cols2/.cols3/.cols-army` + `.panel/.ptitle/.krow/.drow/.trow/.tpl/.tree/.fnode/.era/.tcard/.statgrid` 等。

现有对应：`#tabContent` 里各 `U.*HTML()` 函数输出（`renderTabBody` L440–453）。类名不同，但数据全部已有。**建议**：M1–M5 不引入 `.page` 全屏覆盖（`#tabContent` 仍在侧栏）；M2 用 `page-head` 风格美化各页 `card-title` 区；M6 才做“切换页签时侧栏变全屏页”，届时 `#tabContent` 结构要保住，e2e 里 `#tabContent` 文本断言不受影响，但真实鼠标点击地图的测试需要逐一确认（e2e_ui、e2e_ui10、e2e_mapview_0715、e2e_feel_076 等在页签与地图间切换）。

**样稿有而现有实现更强的部分（必须保留现有）**：
- 国策树：现有 SVG `.focustree .fnode` + 7 条支线 `focus-branch`（e2e_ui、e2e_ui10、e2e_ui2）；样稿只是文字卡片树。
- 奇观、政策卡、宗教、伟人、朝臣任务、战俘、察举、镇/专精、水师、行省（总督/税率/军粮/肃贪/并省/拆省/全省征募）、生产队列权重、贸易细则（关税/禁运/倾销/垄断/商路）——样稿只展示了一部分或没有。
- 结论：**样稿只借“壳与组件样式”，不替换逻辑与信息架构**。

### 1.5 模态（`.modal-wrap`）

样稿：`.modal-wrap > .modal(.wide/.wider) > .modal-top（金线）+ .modal-body > h3/.msub/p/.mrow/.opt/.subline/.pickgrid/.pick/.rankrow/... + .modal-actions > .btn/.btn.red`。
现有：`U.showModal`（overlays.js L21–33）输出 `.modal(.wide/.narrow) > .modal-x + .modal-head(.modal-title/.modal-sub) + .modal-body + .modal-actions`，测试断言 `.modal-title` 文案、"`.modal-actions .btn.gold`"回车主按钮（ui.js L2141）和 `.choice-btn`（e2e_ui4 等）。
接入：**保留 `.modal-head/.modal-title/.modal-sub/.modal-body/.modal-actions/.choice-btn`**；M1/M2 只在 `showModal` 里补一个装饰 `<div class="modal-top"></div>`，CSS 把 `.modal-title` 按样稿 h3 衬线样式、`.modal` 按样稿金边/圆角 2–6px 重画。`.btn.red` 可加 CSS 别名（`.btn.danger, .btn.red`），但新代码继续用 `danger`。

### 1.6 开局/标题（stage20–23）

样稿：`.title-bg/.title-wrap/.title-big/.title-sub/.title-menu/.title-btn.primary/.title-foot`；`.start-wrap/.start-title/.start-sub/.start-row/.seedbox/.seg/.start-grid/.ncard/.nname/.nhouse/.../.start-foot`；`.start2*` 世界地图选国（`.nlist/.nitem/.swatch/.ndetail/.nd-ccta`）；`.savelist/.saveitem`。
现有：indie.js 的 `#titleScreen/.scr-title`（主菜单，cdp.py `_pass_crown_menu` 依赖 `#titleScreen [data-action="indie-new"]`）、overlays.js `U.renderStart()` 的 `.start-screen/.seed-row/.nation-grid/.nation-card/.nation-name/...`（e2e_ui 断言 5 张 `.nation-card`、`.start-screen`、`[data-action="gen-world"]`）。**不在 M1–M5 改开局结构**；只允许 CSS 换皮；M6 若换样稿 start2，需同步改 cdp.py 与 e2e_ui/ui2/ui4/ui6/ui9。

### 1.7 地图模式样稿的精确规则（gen_mock_modes.py + stage24–27）

| 模式 | 样稿 legend | 样稿着色实现（`gen_mock_modes.py`） |
|---|---|---|
| 关系 | 亲密 ≥60 `#3f7f6e`；友善 30–59 `#5f8f5a`；温和 10–29 `#8a9a4e`；中立 −9–9 `#8a8578`；冷淡 −29–−10 `#b07a3f`；敌对 ≤−30 `#a8453a`；我国描金 `#d9c48a`；每国挂关系小牌（L155–162） | 按国（seed 0..4）整体上色；我国金边加粗；borders 用色板 |
| 省份 | 民怨 5 档 `#3f6b52/#5f7f4a/#9a9a4a/#b07a3a/#a8453a`（0–19/20–39/40–59/60–79/80–100）；腐败 ≥20% 斜纹（越密越重，L216–240：省 1 轻、省 2 重）；省城金圈 `#e2c88a`；外国只留国界 | 本国民怨上色；异省边界金线；腐败斜纹 alpha 120/70、spacing 16/26 |
| 资源 | 铁 `#9aa7b0`、马 `#b07f64`、盐 `#d8d8cf`、粮 `#c9b25a`、丝 `#a88cc4`、茶 `#6fa07a`、酒 `#a45d5d`；已改良外圈亮边 `#e9e2d0`；底图压灰；空心=未开发（L272–291） | 圆点+胶囊名/量；improved 加白圈 |
| 军团 | 可行动 金 `#e0b96a`；已行动 灰 `#8b948f`；敌军 红 `#c0563f`；他国 橙 `#c98a45`；叛军/流寇 暗红 `#8f3a33`；方/菱=工程队/拓荒队（L315–338） | 底图压灰；圆/方/菱 + 单字 + 顶部行动力胶囊 |

样稿 CSS 用 `stage[data-mapmode]` 直接换整张 `mock_map_*.png` 底图（L387–394），**不是实时算法**；接入必须按 §3 用真实状态画。

### 1.8 数据缺口/差异（样稿 vs 实际 state）

| 项 | 样稿 | 实际 | 处理 |
|---|---|---|---|
| 关系档位阈值 | 冷淡 −29–−10、敌对 ≤−30 | `REL_TIERS`（40_characters_diplomacy.js L308–315）：close≥60, friendly≥30, warm≥10, neutral≥−10, cold≥−40, hostile<−40 | 以 `G.relationTier()` 为准（实际：close ≥60；friendly 30≤rel<60；warm 10≤rel<30；neutral −10≤rel<10；cold −40≤rel<−10；hostile rel<−40）。图例标注同样口径，避免与外交页等级不一致 |
| 资源点种类 | 7 种（铁马盐粮丝茶酒） | 地图 feature：`iron/horse/salt/grain/scholar`（content.js L66–74）；`silk/tea/wine` 只按城市产出 0.2/年（10_strategic.js L55–64），**无地块点** | 地图模式画 5 种 feature（含样稿没有的“文脉” `#8bb7de`）；图例对丝/茶/酒只作文字注记“城市物产，见资源账”，不画假点 |
| “已改良” | 任意改良/资源点已开发 | `t.improvement`（按格一种）+ `C.IMPROVEMENTS[imp].feature === t.feature` 才专属；资源等级 `G.resourcePointGrade(t)` yields 1/2/3/5 | 外圈亮边 = `t.improvement && imp.feature === t.feature`；数量标签 = grade.yield + (imp.res[rid]||0)；科技未揭示（`C.RESOURCES[rid].revealTech`）显示“?”圆环 |
| 省份范围 | 每国 3 省 | 省 = 一座省城（非镇）+ 若干镇；`G.provinceIdOfTile` 仅对 `t.cityId` 存在且城有 `provinceId` 的格有效（31_province.js L60–63）；无城领土格按“未编省”灰处理 | 无省格不强行上色；图例注明“灰=未编省/他国” |
| 军团“军力” | 未展示数值 | `G.armyPower(st,a,'atk'|'def')`、`divisions.length`、`mp`、`morale`、`org` | 军团模式主色=行动状态/归属；徽标保持队数；tooltip/3D 标记附 `Math.round(armyPower(atk)+armyPower(def))` |
| 城市/单位抽屉 | 有 `.cp-close`、子页签 | 无关闭键（靠切页签）；无子页签 | M2 加关闭键（复用 `city-list`）与锚点子页签；不隐藏内容 |
| 单行顶栏 | 单行 50px | 2–3 行 + 9 个文字菜单 | 结构保留到 M6；M1 只做样式/图标 |

---

## 2. 分步接入方案（第②档：换布局、保留现有功能）

### 2.0 通用原则（每步都适用）

1. **只加不删**：现有 `id` 与 `data-action`/`data-change`/`data-id`/`data-tab` 全部保留；新增面板用新 id；旧类名保留，可并列新类名。
2. **测试目标默认可见**：`#tabs`（9 个 `.tab`）、`#tabContent` 各功能按钮、`#topbar` 的 `help/tutorial-open/toggle-sfx/save/load/help/res-ledger/res-toggle/top-more`、`#endTurn`、`#mapCtrls [data-action="zoom-in|zoom-out|zoom-reset|toggle-res|toggle-3d|toggle-garrison"]`、`#mapLegend`、`#mapCanvas`、`#guideCard`。
3. **不要把 `[data-action="tab"]` 复制到顶栏**：新增快捷入口用 `data-action="goto-tab"`；避免改变 `b.click('[data-action="tab"][data-tab="…"]')`（`querySelectorAll(...)[0]`）命中的元素和引导高亮目标。
4. **样式隔离**：新样式写 `css/ui-eu4.css`，只覆盖明确列出的旧选择器；样稿里的通用名（`.btn/.bar/.panel/.stat/.tree/.tabs/.chip/.card` 等）先**改成作用域内选择器**（如 `#mapModes .mm`、`#outliner .ol-row`、`.cp-stats .stat`、`.cp-tabs`）再落，避免全局覆盖旧组件导致 e2e 的可点击区域/颜色断言变化。
5. **JS 渲染**：新 UI 仍走 `U.render()` → `renderTop/renderTabs/renderTabBody/renderHint`，新模式栏 `U.renderMapModes()`、大纲 `U.renderOutliner()`、图例 `U.renderLegend()`；每块独立字符串缓存。
6. **构建链**（每次改完）：
   ```powershell
   python tools\gen_map3d_demo.py     # 仅当改了 map_demos/map3d_full.html 或生成器
   python tools\gen_game_js.py --check # 不改规则时应通过
   python tools\build_single.py       # 单文件测试入口
   & $node tests\mechanics_test.js    # 期望 498 通过（无规则改动时应不变）
   python tests\run_ui_suite_060.py   # 期望 33/33
   ```
   Node 路径见 README：`D:\deepseek\resources\runtime\primary-runtime\dependencies\node\bin\node.exe`。

### 2.1 M0 — 基线与护栏（不改产品代码，先拿绿）

- 跑 `python tools\gen_game_js.py --check`、`python tests\run_ui_suite_060.py`、`node tests\mechanics_test.js`，记录结果与耗时。
- 建议顺手加一个只读校验（可放 M0 或 M5）：`tools/gen_map3d_demo.py --check`（当前只有生成模式，L623 无条件写文件；仿 `gen_game_js.py` 增加 `--check` 比较输出文本，不一致退出 1），并在 `WORKFLOW.md` 写进构建链。**这能防“源码与 map3d.js 不同步”这类历史事故。**
- 备份当前 `css/ui-v02.css`（或提交/打 tag）；记录与 `assemble_skin.py` 的 3 处漂移（`#mapCtrls` z-index=65、B-013 守则、`/* ===== name (label) ===== */` 头注释差异），决定 ui-v02.css 为现役真源，不再运行 `assemble_skin.py`（除非先回灌三处并加 `--check`）。
- 基线截图：1600×1000、1280×720、1024×600 三档主界面/城市/3D（可用 `tests/cdp.py` 写只读截图脚本，存 `shots/`）。

### 2.2 M1 — 视觉壳与图标导航（不动数据/地图逻辑）

**文件**：`index.html`、新增 `css/ui-eu4.css`、`js/ui/ui.js`（仅 `init/renderTop/handleAction` 小改）。

**index.html**
- `<head>` 在 `feel.css` 之后加 `<link rel="stylesheet" href="css/ui-eu4.css">`（`build_single.py` 会按 link 顺序内联）。
- `<body>` 内加一份隐藏 SVG sprite（照搬样稿 L437–459 的 `<symbol id="i-coin|i-man|i-flask|i-quill|i-cross|i-scale|i-star|i-terrain|i-flag|i-gem|i-env|i-sword|i-tree|i-scroll|i-menu|i-plus|i-minus|i-fit|i-crown|i-map">`），供 `U.renderTop`、模式栏、控件使用。样稿的全局规则 `svg{fill:none;stroke:currentColor;stroke-width:1.6;...}` 不会随 sprite 搬过来，需在 ui-eu4.css 写 `svg.ic{fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}`（属性会继承进 `<use>` 的 shadow 内容；落代码时在真实页面复验一次）。
- `#mapWrap` 内、`#mapCtrls` 之后加：
  ```html
  <aside id="mapModes" class="mapmodes" aria-label="地图模式"></aside>
  <aside id="outliner" class="outliner" aria-label="概览"></aside>
  <div id="modeTag" class="mode-tag"></div>
  ```
  位置约定（ui-eu4.css）：`#mapModes{left:64px;top:42px}`（避开 `#mapCtrls` 与 `#guideCard`）、`#modeTag` 放在 `#mapModes` 右侧或下方窄条、`#outliner{right:10px;top:172px;width:236px;display:none}`（M2 再启用）。
- 保留 `#mapCtrls` 的原 6 个按钮与 id/action；`toggle-3d` 文本仍为 `3D/2D`。
- 不改 `#tabs/#tabContent/#side/#miniMap/#mapLegend/#selHint/#guideCard/#overlay` 的 id 与相对 DOM。

**ui.js**
- 新增 `U._navTab = function(){ return {court:'court',focus:'focus',tech:'tech',diplo:'diplo',army:'army',annals:'annals'}[U.tab] ? U.tab : ''; }`（或直接比较 `U.tab`）。
- `renderTop`（L312）：在 `.tb-row`（第一行）的 `.tb-civ` 之后插入 `navHtml`：6 个 `<button type="button" class="iconbtn" data-action="goto-tab" data-tab="court|focus|tech|diplo|army|annals" title="朝堂：…">` + 1 个 `<button type="button" class="iconbtn" data-action="res-ledger" title="资源账：…">`；`class` 中按 `U.tab` 加 `on`。**把 `U.tab` 纳入 `_topHtmlCache` 比较自然满足（HTML 串会变）**。`title` 冒号用全角“：”，与样稿选择器 `split('：')[0]` 一致。
- `handleAction`（L1648）新增：
  ```js
  case 'goto-tab': U.tab = el.dataset.tab; U._tabScroll = 0; U.tplEdit = null; U._tabFadePending = true; U.render(); break;
  ```
  并在 `init` 里给 `.navgroup` 外层的点击委托不动（全局委托已覆盖）。
- 新增 `U.renderMapModes()`（M1 只画 5 个 `.mm` 按钮 + 折叠键，`.on` 由 `U.mapMode || 'political'` 决定；M3 才接 `setMapMode`）。`U.mapMode` 初值 `'political'`；折叠状态读/写 `localStorage['mock_mapmodes_collapsed']`；`handleAction` 加 `case 'mapmodes-toggle': U.mapModesCollapsed = !U.mapModesCollapsed; ...`。**M1 的 `.mm` 按钮先不带 `data-action`（或带 `data-action="map-mode"` 但不染色、仅切 `.on`）；M3 起再启用完整切换**。
- `renderMapModes` 的最终模板（M1 阶段可先不带 `data-action="map-mode"`，到 M3 再启用完整切换）：
  ```html
  <button type="button" class="mm-toggle" data-action="mapmodes-toggle" title="折叠地图模式栏"><span class="mm-tlabel">地图模式</span><span class="mm-arrow">«</span></button>
  <button type="button" class="mm on" data-action="map-mode" data-mode="political" title="政治：国界与归属"><svg class="ic"><use href="#i-flag"></use></svg><span>政治</span></button>
  ```
- `U.render`（L285）末尾调用 `U.renderMapModes(); U.renderOutliner();`（M2 起）；`U.resetForNewGame`（L2078）重置 `U.mapModesCollapsed` 不必重置（纯 UI 偏好）。

**css/ui-eu4.css（新建）**
- 顶部仅声明新 token（不改 `--dk-*`，不改 `--panel` 等旧变量名，避免旧样式串色）：
  ```css
  :root{
    --eu-bg:#04070a; --eu-panel:rgba(11,15,17,.86); --eu-panel-2:rgba(11,15,17,.72);
    --eu-line:rgba(196,166,106,.26); --eu-line-soft:rgba(196,166,106,.15); --eu-line-strong:rgba(196,166,106,.8);
    --eu-gold:#c6a15b; --eu-gold-hi:#e6d3a0; --eu-text:#d6d0c0; --eu-dim:#8b948f; --eu-green:#7dbb70;
    --eu-red:#c0584b; --eu-on:rgba(46,36,18,.88);
  }
  ```
  与现有 token 的关系（只做对照，不覆盖）：`--dk-bg-2 #0e1c25 ≈ --eu-panel`、`--dk-bronze-500 #9b7a41 ≈ --eu-gold`、`--dk-gold-200 #f0d492 ≈ --eu-gold-hi`、`--dk-text-1 #f0e9d8 ≈ --eu-text`、`--dk-text-3 #83959a ≈ --eu-dim`、`--dk-ok #8cbd6f ≈ --eu-green`、`--dk-bad #d5604a ≈ --eu-red`。
- 从样稿移植（建议原样复制后**限定作用域**）：`.topbar` 视觉映射到 `#topbar`（背景/边框/阴影）、`.iconbtn/.navgroup/.iconbtn.on`、`.brand/.crest`（新 class 可只用于 nav 区）、模式栏全部 `.mapmodes/.mm/.mm-toggle/.mm-tlabel/.mm-arrow/.collapsed`、`.mode-tag`、`.outliner/.out-head/.ol-sec/.ol-title/.ol-row/.ol-empty`、`.cp-stats/.stat/.lab/.val/.bar`（**作用域到 `.cp-stats` 内**，避免覆盖全局 `.bar`）、`.tabs`（改名为 `.cp-tabs`，避免与现有 `#tabs` 混淆）、`.tpl/.tpl-n/.tpl-m`（作用域 `.cp-tabs, #tabContent` 或新加 wrapper class）。
- 明确**不改**：`#tabs .tab`（数量/文本/类）、`#tabContent` 的 `.card/.tpl-card/.bldg-row/.queue-row/.char-row/.tech-row/.civ-row/.log-entry` 结构、`#endTurn` id、`.tb-row` 结构（M1 只加 nav 与样式）。
- 顶栏图标行换皮时的尺寸：`#topbar` 保持 2 行资源行不折行；在 1024×600 下用 `flex-wrap` 允许菜单换行（现状允许）。

**M1 验证**
- `python tools\build_single.py` → 单文件大小记录（基线约 13MB）。
- `node tests\mechanics_test.js`（应仍 498）。
- `python tests\run_ui_suite_060.py`（应 33/33；无规则改动，重点看 e2e_ui/ui2/ui3/ui6/ui7/ui8/ui9/ux_055/onboard_063/tutorial_060/resources_060/feel_076/3dbtn_0710/3dctl_0711/3dfix_0721）。
- 新增只读布局测试 `tests/e2e_ui_eu_layout_0722.py`（或并入后续）断言：`#mapModes .mm` 数量=5、`.mm-toggle` 可点且折叠类切换、localStorage 记忆、6 个 `goto-tab` 图标点击后 `LC.UI.tab` 正确、顶栏所有旧按钮仍可见可点、`#mapCtrls` 各按钮仍存在、无 JS 错；三档视口（1600×1000/1280×720/1024×600）截图到 `shots/eu_*`。

### 2.3 M2 — 右侧抽屉外观 + 概览大纲 + 城市卡适配

**文件**：`index.html`（无或仅 outliner 容器）、`css/ui-eu4.css`、`js/ui/ui.js`。

**大纲**
- `U.renderOutliner()`：拼 `#outliner` 的 `.out-head/.ol-sec/.ol-title/.ol-row`；缓存 `_outlinerHtmlCache`；无 state 时清空。数据见 §1.2。每节标题带 `data-action="goto-tab"`（城市→city、军团→army、研究→tech、国策→focus）可选；`.ol-row` 点击不绑行为（避免误操作）。
- 可见性：新增顶部/侧栏按钮 `data-action="toggle-side"`（放 `#tabs` 最右侧或顶栏工具行；文本“概览/侧栏”），切换 `U.sideCollapsed`（localStorage `wgsh_side_collapsed`），给 `#side` 加 `.collapsed`（宽度 0，`display:none` 或 `width:0;overflow:hidden`），`#outliner` 的 `style.display` 由 `U.renderOutliner` 按状态设置。**默认 `#side` 常开**（保测试）；收起后 `#outliner` 显示，`#mapWrap` 自动变宽（ResizeObserver 会触发 `R.resize`）。
- `handleAction`: `case 'toggle-side': ...`；`U.render()` 中调用。

**抽屉外观（不换数据逻辑）**
- `ui-eu4.css`：`#side` 由 468→420（可选；与 `@media (max-width:1080px)` 统一），`.cp-head` 的 `.cname` 字号 32→26（样稿）、`.cp-gauges.cp-stats` 样式用样稿 `.stat/.lab/.val/.bar`；`#tabContent` 内边距/分隔线按样稿。
- `cityHTML`（ui.js L633–646）：给 `.cp-gauges` 加并列 `cp-stats`，给 `.cp-gauge` 加 `stat`、`.cp-g-lab` 加 `lab`、`.cp-g-row` 加 `val`、`.cp-g-bar` 加 `bar`（**只加类不改文本/结构**；e2e_ui3 的“城防”文本不变）。在 `.cp-owner-toppad` 已有 `city-list` 返回按钮处补一个 `.cp-close`（`data-action="city-list"`，可选）。
- 城市子页签（anchor）：在 `cp-gauges` 之后插入 `<div class="cp-tabs tabs" role="tablist">`，4 个 `<button type="button" class="tab-btn" data-action="city-sub" data-sub="overview|build|recruit|prov">概览/建筑/招募/省务</button>`（**不要用 `.tab` 类**，以免任何 `#tabs .tab` 或 `.tab` 查询误命中？`#tabs .tab` 是 id 限定，安全；但为可读性用 `.cp-tab`）。为四个区块加锚点 id：概览=header/gauges/yields（顶部）、`#cpBuild`（“营造队列/营造建筑”标题处）、`#cpRecruit`（“征募军团” sub-title 处）、`#cpProv`（省卡处；无省时回退到概览）。`data-action="city-sub"` → `U.citySub(el.dataset.sub)`：在 `#tabContent` 内找目标 offsetTop 并 `scrollTo({top: target.offsetTop - 8, behavior:'smooth'})`，设 `.on`。**所有内容保持展开可见**（e2e_ui 在切到 city 后立刻点 `queue-building`、`queue-division`、`cancel-queue`；e2e_ui10 点 `queue-wonder`；e2e_province_071 改 `prov-tax` 等——都要求元素在 DOM 可见，锚点不破坏）。
- `armyHTML`（ui.js L1022 起）：把选中军团的 `.card` 起始加 `unit-panel` 类（`<div class="card unit-panel">`），在内部把顶行换成 `.cp-head` 风格（可加 `.cp-stats` 三个 mini gauge 由现有 `army.divisions.length`、`army.mp/maxMp`、`morale` 输出；原文本行保留）。**所有 action 与 select 的 data-change 原样保留**。
- 顶栏菜单文字按钮分两行：M1 已做则不动。

**M2 验证**
- 全量 33 套 UI 套件 + 机制 498；重点：e2e_ui（城页按钮）、e2e_ui2（army-select/army-leader/assign-governor）、e2e_ui5（镇、朝臣任务、水师）、e2e_province_071、e2e_prodalloc_0720（队列权重）、e2e_ui10（奇观/资源/行军令）。
- 新测试断言：`#outliner` 在 `#side` 收起后可见且包含都城名/研究名/国策名；城市锚点页签点击使 `#tabContent.scrollTop` 改变且 `.on` 切换；`#tabs .tab` 仍 9；截图。

### 2.4 M3 — B-007：2D 四模式（数据层 + 模式栏 + 图例 + 2D 着色 + 小地图）

**新增文件** `js/ui/map_modes.js`（在 `index.html` 的 `ui.js` 之前引入；`build_single.py` 自动内联；`package_release.py` 打包整个 `js/`）。
模块 API（挂在 `LC.MapModes`，不依赖 `LC.UI`，可在 Node 里用 `globalThis` 冒烟）：
```
MM.MODES            // [{id:'political'|'resources'|'relations'|'provinces'|'armies', label, icon, title}]
MM.REL_COLORS       // tierId → hex
MM.UNREST_BANDS     // [{max:19,color,label},…]
MM.CORRUPTION_HATCH // [{min:20,spacing,alpha},{min:40,...},{min:70,...}]
MM.RES_COLORS       // rid → hex
MM.ARMY_COLORS      // state → hex
MM.armyState(st,a)  // 'ready'|'spent'|'enemy'|'foreign'|'rebel'
MM.relationTierOf(st, ownerId) // {rel, tier:{id,name}}
MM.provinceOfTile(st,t) // {prov, detail}|null （仅本国/外国，自己判 own）
MM.resourceOfTile(st,t) // {feature, rid, name, color, yield, improved, revealed, reason}
MM.tileFill(st, idx, mode) // 2D 填色用：{hex, alpha}|null（关系/省份；资源/军团返回 null）
MM.washColor = '#2f3a3c'
MM.legendHTML(mode) // 字符串：<span><i style="background:..."></i>标签</span> 结构，政治模式交给 U 的原图例函数
```

**ui.js**
- `U.mapMode` 初值：`localStorage['wgsh_map_mode']` 合法值否则 `'political'`（`U.init` 时读）。
- `U.renderMapModes()` 给每个 `.mm` 加 `data-action="map-mode" data-mode="…"`，按 `U.mapMode` 加 `.on`；`U.setMapMode(mode, {silent})`：校验 → 保存 → 重画模式栏/图例/`#modeTag` → `#mapWrap.dataset.mapmode = mode`、`document.body.dataset.mapmode = mode` → `U.renderLegend()` → `LC.Render.schedule()` → `if (LC.Map3D && LC.Map3D.active && LC.Map3D.setMapMode) LC.Map3D.setMapMode(mode)`（M4 接上）。**不加任何 `data-mapmode` 到 `.app-frame` 以外的元素以免 CSS 冲突。**
- `U.renderLegend()`：把 `U.init` L2176–2186 的原地形图例逻辑抽成 `U.legendPoliticalHTML()`；非政治模式用 `MM.legendHTML(mode)`；输出进 `#mapLegend`。政治图例保持现有 14 个 `<span>`（地形 11 + 可移动/可进攻/可建城 3）→ `e2e_ui` 的 `#mapLegend span ≥ 9` 不变。
- `U.renderHint()`（L419）可附加当前模式提示（不改 action/测试关键文本：“点击军队 → 金边格移动…”仍在）。
- `handleAction`: `case 'map-mode': U.setMapMode(el.dataset.mode); break;`。
- `U.init` 中 `U.renderMapModes()`、`U.renderLegend()`（在 state 为空时安全）。
- `U.render()` 里在 `U.renderTabs()` 后调用 `U.renderMapModes()`、`U.renderLegend()`（如果模式或 state 改变影响统计；图例主要依赖 mode，可只在 setMapMode/init 时刷新，但资源/关系图例固定，故只在 setMapMode 刷新即可，减少 DOM 重建）。

**render.js（2D）**
- `R.draw()`（L977）：开头取 `var mode = (LC.UI && LC.UI.mapMode) || 'political'; var MM = LC.MapModes;`。
- 第 1 段“地形与领地”循环（L993–1016）：把 `if (t.owner !== null) { …国色 + 斜纹 + 国色边… }` 包在 `if (mode === 'political')` 内；非政治模式只画地形色 + 细格线。
- 在其后新增 `R.drawModeFills(ctx, st, S, mode)`（同文件内函数，使用 `centerOf/hexPath/rgba`）：
  - relations：对每个 `t.owner !== null` 且可见/已探明格 → `MM.relationTierOf` 取色，`hexPath` 填 `rgba(hex,.52)`；本国格改填金色 `rgba(224,185,106,.22)`，并在与“非本国/无主”相邻的边上描 2px 金线（用 `M.neighborsOfTile` 找邻格，或简化为对每格描金 → 太重，建议按边）。
  - provinces：仅 `t.cityId` 且 `G.provinceIdOfTile(st,i)` 有效：
    - 本国省：`unrest` 档色填 `alpha .62`；`corruption ≥ 20` 时 `ctx.save(); hexPath(clip)` 画斜线（spacing/alpha 按 `MM.CORRUPTION_HATCH` 三档，用 `lineWidth = Math.max(1.2/R.zoom, S*0.03)`）；省城格画金圈（`arc` 或选 `drawCity` 时套金环）。
    - 他国省/未编省：填灰 `rgba(47,58,60,.45)`。
    - 省界：现有 L1027–1045 的金色省界改为仅 `mode==='provinces'` 时画（更粗更亮）；政治模式保留现有（现状一直画——为不改视觉基线，可用原强度）。其他模式跳过该块。
  - resources / armies：不填格，统一在标记层做“压灰”：在填充循环之后追加一层 `fill rgba(47,58,60,.42)` 对可见陆地格（或仅对 owned+terrain 全部陆地）— 注意 2D 迷雾在最后画（`drawFogAtmosphere` L1199），所以未探明仍会被纸色盖住，不影响雾测。
- 标记层（放在 `drawRoadsAndBridges` 之后、城市之前，或 `drawCities` 之后；**不要改现有 `R.showRes` 逻辑**，`toggle-res` 测试只在政治模式点）：
  - `mode==='resources'`：遍历 `st.tiles`，`MM.resourceOfTile` 有结果则 `drawModeResourceMarker(ctx, st, t, c, S)`：外圈（颜色 `MM.RES_COLORS[rid]`，`improved` 加白圈 `#e9e2d0`；未揭示画空心+“?”）；内圆填深色或浅色；字形 `C.FEATURES[t.feature].glyph`；下方胶囊 `名称 数量`（数量=grade.yield+impBonus；小地图/低 zoom 可省略胶囊）。隐藏条件：`G.hasSeen(s,civ.id,i)` 为 false 不画；资源未揭示（`!revealed`）画 “?”。
  - `mode==='armies'`：在 `drawArmy` 里读 `LC.UI.mapMode`：当 `=== 'armies'` 时把 `col`/`ready` 替换为 `MM.armyState(st, army)` 对应颜色：
    - own & mp>0 → `#e0b96a` 环+光晕；own & mp<=0 → `#8b948f`；他国交战 → `#c0563f`；他国非交战 → `#c98a45`；`owner===-1` → `#8f3a33`；
    - 形状：普通军团圆；`army.engineer` 方；`army.settler` 菱（仅 army 模式；其他模式保持现状减少回归面）；水师仍圆 + “舰/运/师”字；
    - 徽标数字仍为 `divisions.length`；`title` 悬停（`R.tileTip` / `_hovExtra`）在 army 模式附 `G.armyPower` 数值（atk+def，四舍五入）。
  - `mode==='relations'`/`provinces`：可选在 `R.tileTip` 增加模式专属行（关系值/档位；省名/发展/腐败/民怨）。
- 小地图 `R.drawMini`（L1209）：在每个 tile 的填色处按 mode 走同样 helper（政治=`civ.color` 现状；关系=`MM` 关系色；省份=本国省民怨档色/他国灰；资源/军团=统一灰底 + 小点：资源点用 feature 色、军团用 armyState 色）。政治分支必须与现状逐像素一致（`e2e_fog_079` 像素断言依赖小地图/主图三档迷雾）。
- **诊断接口**（新测试依赖）：`R._modeInfo = function(){ return {mode, fills, hatch, resources, wash, legend}; }`，在 `R.drawModeFills` 中计数；`MM._selftest()` 纯函数断言（阈值边界）。
- 3D 未接的 M3 阶段：`LC.Map3D.setMapMode` 若尚未存在则忽略；3D 仍保持政治外观。

**M3 验证**
- 新增 `tests/e2e_mapmodes_0722.py`（index.html + 单文件各一套或参数化）：
  - 点击 `#mapModes .mm[data-mode=relations|provinces|resources|armies]`：`LC.UI.mapMode`、`.mm.on` 唯一、`#mapWrap[data-mapmode]`、`#modeTag` 文本、`#mapLegend` 文本（含“亲密/民怨/铁/可行动”等）；
  - `LC.Render._modeInfo()` 对应计数 > 0（如 relations fills>0、provinces hatch>0（首都省可能 corruption=0 → 测试时先 `prov.corruption=60` 再 render）、resources markers>0（先 `G.updateFog` 补 seen）、armies wash>0）；
  - 模式切换后 `LC.Render.schedule` 生效（截图/像素：可读 `R.ctx.getImageData` 采样一个已知格中心色相变化，或仅靠 `_modeInfo` + 截图；若采样注意 fog 与 2D 滤镜，建议在 `?autostart=1` + 关雾数据（补 seen/visible）后采样）；
  - 刷新后 mode 记忆（localStorage）；新局后仍在；
  - 现有 `e2e_ui` 等 33 套全绿；`e2e_fog_079` 与 `e2e_ui.py` 必须复跑（默认政治模式像素不变）。
- `python tools\build_single.py`；`node tests\mechanics_test.js`（498）。

### 2.5 M4 — B-007：3D 四模式

**只改**：`map_demos/map3d_full.html`（引擎部分，与 demo 页共用时注意 demo 是独立可开的；新增功能需在 demo 无 `LC.UI` 时安全降级）+ `tools/gen_map3d_demo.py`（注入/补丁）→ 生成 `js/ui/map3d.js`。不改 `js/core/*`（不需要新规则 API）。

**3D 结构（生成物内）**
1. 在 `group` 组装完成后新增 `var __modeGroup = new THREE.Group(); __modeGroup.name='modeOverlay'; group.add(__modeGroup); var __modeMarkers = new THREE.Group(); scene.add(__modeMarkers);`（marker 放 scene 便于 billboard/不随 group 的 LOD 隐藏）。
2. 复用样稿现成的地形贴合写入方式：`subOverlay(ctr, cs[k], cs[k+1], 2, col)`（map3d.js L1932–1949）把六角拆成 12 个三角、顶点高度取 `terrainY(x,z)+0.055`；模式覆盖层用同样做法，y 偏移 **+0.070**（在国界丝带 y=+0.11/0.125 之下、地形之上），材质：
   ```js
   new THREE.MeshBasicMaterial({ vertexColors:true, transparent:true, opacity:0.55,
     depthWrite:false, side:THREE.DoubleSide, toneMapped:false, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2 })
   ```
   `renderOrder = 7`。颜色用 `LC.MapModes.tileFill(st, idx, mode)`（hex→lin，alpha 用材质整体 opacity 或每顶点 alpha 分组；不同 alpha 可用多材质/多 mesh 分组，简单做法：固定 opacity 0.55，按档位只变色）。**未探明格（`__tileSeen` 为 false）不加入覆盖层**；已探明无视野格允许上色但 3D 的 seen-only 暖灰罩（`__fMesh`，renderOrder 6，y+0.12）在视觉上压住——考虑把模式覆盖层 `renderOrder=7` 会盖过雾罩，需改为 fog 罩 `renderOrder=8` 或模式覆盖层只对 `__tileVisible` 的地块上色（推荐：只对可见格上色，seeing-only 用低 opacity 或不上色；测试里先全图 seen/visible）。**规则：模式覆盖只画 `__tileVisible(t.i)` 为真的格；未探明/无视野不泄露。**
3. 底图“压灰”：
   - 首选：`terrainMesh.material.color.setRGB(.62,.62,.62)` + `treesMesh/propsMesh` 等标准材质同步乘灰（记原值，政治模式还原）；比叠半透明灰层省三角、无层级问题。**不要改 vertexColors**（顶点色乘材质 color 即压暗）。
   - 或叠灰层：对可见陆地格画同款 fan，统一 `rgba(47,58,60,.42)`，位于模式色块下方（y+0.065, renderOrder 5）。二者选一（建议材质乘灰 + 资源/军团模式才用；关系/省份模式不需要压灰）。
4. 国界/省界与模式的关系：
   - 现有国界丝带网格（`ownBorderBlackPos/Col`、`ownBorderColorPos/Col`，L2848–2861）修改 `map3d_full.html` 给它们命名引用（如 `__ownBorderBlackMesh`、`__ownBorderColorMesh`；同样把 `borderPos` 的城市界 `LineSegments` 命名 `__cityBorderMesh`），供 applyMode 切换可见性：政治=显示；关系=隐藏原国色界，改画“我国金边/他国关系色细边”（用同款 `addFlatBorderRibbon` 在 applyMode 内重算并加入 __modeGroup）；省份=隐藏原国色界，改画金色省界（相邻格 `LC.Game.provinceIdOfTile` 不同且同属本国 → 金丝带）；资源/军团=隐藏原国色界，只留地形（军团保留城市模型）。
   - 若不想改原引擎的可见性：至少把原国界 opacity 降低 0.35；不推荐（关系色会与国色混）。
5. 军团模式（3D）：
   - 在可见格上为每个军团所在格画状态环（`RingGeometry(0.86,1.0,6)` 旋转到水平，`MeshBasicMaterial({color, transparent, opacity:.95, depthWrite:false, depthTest:false, side:DoubleSide})`，position `terrainY+0.11`，`renderOrder=9`，与既有 `__hlGroup`（可达高亮）区分；敌军/他国环在城池上时取代 garrison 的视觉高亮色）。叛军/流寇暗红。
   - 材料级着色（推荐做，在 `buildChessGroup` L1149 补丁）：`inst.userData.__chessMats = []` 保存每个 mesh 的 `{mesh, srcName:'Faction', srcMat, mult}`；`applyMode('armies')` 时对每个 inst 根据 `inst.userData.chessTile` → 找到该格军团 `MM.armyState` → 色值 → `chessMatFor(srcMat, stateHex, mult)` 替换材质；切回其他模式恢复原国色材质。**`chessMatFor` 有按 `name|hex|mult` 缓存（L1141–1148），不会泄漏材质；原材质从 `chessMatCache` 或存 `orig` 引用取回。** 低模回退（bmArmies）与守军圆牌是烘焙网格/贴图，不改材质，仅靠状态环 + 标签；可在圆形守军牌外加一圈状态环。
   - 军团上方标签：沿用 `unitLabelGroup` 的样式再生成小号战力标签（可选；M4 不做也行）。
6. 资源模式（3D）：
   - 每个 `feature` 可见格放一个 `THREE.Sprite`（`makeCanvasTex` L1482 + `addFarSprite` L1488 的既有模式，但存到 `__modeMarkers` 便于替换）：圆环色 `MM.RES_COLORS[rid]` + 字形（`C.FEATURES[t.feature].glyph`）+ 数量（yield）；已改良加白色外圈（在同一个 canvas 纹理上画双圈）；科技未揭示画 “?”。
   - 也可选择直接高亮已有的 `LCProps` 资源模型（`propGroup` Faction/材质），但为统一可读性建议 sprite + 可选在原模型位置叠圈。
   - 图例与 2D 同源（`MM`）。
7. 省份模式（3D）：
   - 本国省按民怨档色上色（同 2D）；腐败≥20%：二选一——(a) 在覆盖层用同一几何加一个 `CanvasTexture` 斜纹材质（世界坐标 → UV `(x+z)*k`，密度按档位生成 3 张缓存纹理），(b) 简化为加深覆盖色 alpha 与档位成正比。**推荐 (a) 但可先做 (b) 作为 M4-1**，视觉可与样稿对齐后再升级。
   - 省城金圈（`G.getProvince(st,pid).capitalCityId` → city.tile 的环）；省界金丝带（见上）。
8. 关系模式（3D）：
   - 按 `MM.relationTierOf` 给国格上色；我国金边（同款丝带）；他国关系色细边；可选在城市标签上显示“国名 + 关系值”的 canvas sprite（样稿的 pill；M4 可选，M5 润色）。
9. 接入与切换（不重建场景）：
   - 在 `M3.open` 尾部（`animate()` 前）调用 `LC.Map3D._applyMode(MM 当前模式)`；`M3.setMapMode = function(mode){ M3._pendingMode = mode; if (M3._applyMode) M3._applyMode(mode); }`；`M3._applyMode` 清空/重建 `__modeGroup` 与 `__modeMarkers`（dispose 旧 geometry/material/texture 防泄漏）、切换国界网格可见性、压灰、军团环与棋子材质。
   - **不要把 mode 放进 `M3._sig`**（否则每次切模式触发 `M3.refreshIfNeeded` 全场景关闭重开，数百 ms~秒级且重置相机）；改由 `setMapMode` 增量更新。`M3.open` 结束处从 `LC.UI.mapMode` 读取当前模式（面板在 3D 中切模式时 `LC.UI` 已更新）。`M3._sig` 仍需包含（现有已含）：军团位置/归属、城市、tile owner/improvement/road/cityId/wonder；**不新增规则字段**。
   - 诊断：`M3._modeInfo = function(){ return {mode, overlayTiles, hatchTiles, markers, armyRings, wash, pendingMode}; }`，`M3._pendingMode` 在 open 前保存。
   - 拾取隔离：新网格只在 `scene`/`group` 不在 `terrainMesh`/`chessGroup`/`garrisonGroup`/`propGroup` 的 raycast 目标集合里；`__tileFromEvent` 只测 `terrainMesh`、`chessGroup`、`garrisonGroup`（L3552–3560）→ 不抢点击。**不要把 mode 网格 add 到 `chessGroup`/`garrisonGroup`**。
   - 性能：覆盖层 ~2.8k 格 × 12 tris（中等地图），低于现有地形/植被；只在 mode 切换重建。markers 仅 feature/army 数量级（几十~百）。
10. 生成器注意：
   - `tools/gen_map3d_demo.py` 的 `rep()` 是 `assert old in body` 的精确字符串替换（L23–25）；改 `map3d_full.html` 时必须保证现有锚点字符串（如 `controls.enableDamping = true;...`、`region.forEach(function (t) {...isSeaTile`、`var mtTiles = ...`、`LC.Map3D._focusTile` 注入块尾部等）不被无意破坏，否则生成报错。建议新逻辑**只加在 `pick`/`fog` 之后的统一注入块**与少量可定位小补丁里，减少锚点冲突。
   - 生成后跑 `git diff -- js/ui/map3d.js` 检查；将来 `--check` 校验。

**M4 验证**
- `python tools\gen_map3d_demo.py`；`python tools\build_single.py`；机制 498。
- 新增 3D 段到 `e2e_mapmodes_0722.py`：进 3D（按钮/滚轮两种）→ 点 `#mapModes .mm[data-mode=…]`（面板在 3D 中须可见且可点：z-index、不被 host 覆盖）→ 断言 `LC.Map3D._modeInfo()`（overlayTiles>0、markers>0、armyRings>0 等）、`#modeTag`、无 JS 错、控制台无 warn/error；切回 political 后 overlayTiles=0、棋子材质恢复。
- 复跑：`e2e_3dctl_0711`、`e2e_3dclick_0713`、`e2e_chess_077`、`e2e_garrison_0718`、`e2e_civilians_0719`、`e2e_3dfix_0721`、`e2e_props.py`、`e2e_map063.py`、`e2e_mapview_0715`、`e2e_wonders_0716`、`e2e_fog_079`。
- 截图：四模式 2D/3D 各 1 张（`shots/eu_mode_*.png`），用于与样稿对照。

### 2.6 M5 — 3D 镜头跟随行军 + 体检/文档

**设计**：有开关，**默认开启，但只在 3D 激活时生效**（2D 保持现状以免动 e2e_ui/feel/3dctl 的相机/坐标假设）。按钮 `data-action="toggle-follow"`（`#mapCtrls` 尾部，`body.mode3d` 时显示，文案“跟随”/“跟随✓”，`.on` 态），持久化 `wgsh_follow_move`；`U._followInfo()` 诊断。

**3D 侧（生成物注入）**
- 在 open 闭包内：
  ```js
  var __followTween = null;
  function focusTileCam(idx, opts) {
    var t = st.tiles[idx]; if (!t) return;
    var c = centerOf(t);
    var target = new THREE.Vector3(c.x, Math.max(0.5, terrainY(c.x, c.z) + 0.4), c.z);
    var off = camera.position.clone().sub(controls.target); // 保持用户当前缩放/极角/方位
    __followTween = { t0: performance.now(), dur: (opts && opts.dur) || 450, target: target, off: off, fromT: controls.target.clone() };
    LC.Map3D._focusInfoData = { tile: idx, target: target.toArray(), t0: __followTween.t0 };
  }
  LC.Map3D._applyFollow = focusTileCam;
  ```
  在 `animate()` 中（`camTween` 之前或之后）处理 `__followTween`：按已耗时插值 `controls.target.lerpVectors(fromT, target, k)`，`camera.position.copy(controls.target).add(off)`，`lookAt/update`；完成清空。**与用户拖拽冲突处理**：`userDragging` 为 true 时取消 `__followTween`（不追着用户的手抢镜头）。`camTween`（切视角/进 3D 动画）进行中则延后/清掉 follow，避免两套相机动画打架。
- 场景重建（`refreshIfNeeded`，L3820）会 close→open：`M3.followTile = function(idx, opts){ M3._pendingFollowTile = {idx, t: performance.now()}; if (M3.active && M3._applyFollow) M3._applyFollow(idx, opts); }`。open 末尾：
  ```js
  if (LC.Map3D._pendingFollowTile && performance.now() - LC.Map3D._pendingFollowTile.t < 1500) {
    var pf = LC.Map3D._pendingFollowTile.idx; LC.Map3D._pendingFollowTile = null;
    focusTileCam(pf, {dur: 450});
  }
  ```
  `_keepCam` 会保存重建前的相机；重建后若统一延迟 0ms 再 focus 即可。**若 UI 侧在 `U.render()` 后立刻调用 `followTile`，需考虑 `refreshIfNeeded` 的 `setTimeout(0)`**：推荐 UI 在 `U.render()` 之后用 `setTimeout(..., 30)` 调 `LC.Map3D.followTile`，或由 M4 的 refresh 尾钩子消费 pending（上面写法已覆盖）。
- 诊断：`M3._focusInfo = function(){ return LC.Map3D._focusInfoData || null; }`（含 tile 与目标世界坐标/相机 target），`_getCam` 现有（L3670）。

**2D 侧（不改默认行为，仅提供 API 备用）**
- `R.followTile(idx)` = `R.centerOnTileSmooth(idx)`（L344）已有；M5 不默认在 2D 触发。

**UI 挂接点（ui.js）**
- `U.followMove` 初值：localStorage 无值→`true`；`handleAction` 加 `case 'toggle-follow'`（切换+持久化+按钮 `.on`/文本+toast+`U.render()` 注意 renderTop 不涉及该按钮）。
- 统一 helper：`U.followArmy = function(armyId){ if (!U.followMove) return; var s=st(); if(!s) return; var a=G.getArmy(s,armyId); if(!a) return; if(LC.Map3D && LC.Map3D.active && LC.Map3D.followTile) LC.Map3D.followTile(a.tile); };`（2D 可留空或按设置）。
- 调用点（当前行号）：
  1. 单军团移动：`handleMapClick`（ui.js L233–262）——在 `res.ok` 分支、`U.render()` 之后（L254 之后；若 `res.mergedInto` 用合并后的军团 id）；用 `setTimeout(function(){ U.followArmy(U.selArmy||armyId); }, 40)` 避开 `refreshIfNeeded` 的 0ms 重建。
  2. 多军团移动：L197–213 `moved` 计数后，对最后选中军团（或第一个移动成功的 id）follow；多选时只跟随 `U.selArmy`。
  3. 预设行军令即时前进：L215–231 `G.processMoveOrders(s, oa.id)` 之后、`U.render()` 前，follow `oa.id`（若仍存在）。
  4. 结束本年自动行军：`U.endTurn`（L2023）在 `G.endTurn(s)`（L2032）前记录 `followId=U.selArmy` 与其 `tile`；结束后若 `G.getArmy(s, followId)` 存在且 tile 改变 → 在 `U.render()`（L2050）后用 30–50ms 延迟 `LC.Map3D.followTile(newTile)`（此时年年末摘要弹窗会盖住，但镜头已对准；可接受；若想避免可等摘要关闭后，M5 只做基础版）。
  5. 战斗/攻城后移动（`attack-confirm` → `U.onAttackConfirm`）若也需跟随：用同样 helper 在战报关闭后执行（可选；不影响验收主路径）。
- **不要**在选中/切页签时 follow（避免 e2e_3dctl 的“点圆牌选中→拖镜头/旋转”被自动镜头改掉）。

**M5 验证**
- 新增 `tests/e2e_follow_0722.py`（单文件）：新局→开 3D（`toggle-3d`）→ 选一支军团（用 `LC.Map3D._chessInfo()` 的 screen 坐标真实点击，或 3D 守军牌）→ 锁定一个可达格→真实点击移动→等待 600ms → 断言 `LC.UI.selArmy` 的 tile 变化且 `LC.Map3D._getCam().t` 更接近该 tile 世界中心（`_focusInfo().tile===newTile`）、`_pickAt(画面中心)` 指向目标附近；关掉跟随后再移动，相机不动（对照）；无 JS 错。
- 复跑 3D 全套（同 M4 列表）+ `e2e_3dbtn_0710` 三视口（新增的“跟随”按钮在 3D 才显示，非 3D 不占位；`toggle-3d` 按钮位置不变）。
- 若默认开启导致任一旧测相机断言失败：把 `U.followMove` 默认改 `false`（按钮可开），记录在 HANDOFF/CURRENT。
- 收尾：更新 `CURRENT.md/BUGS.md(B-007 状态)/HANDOFF.md`、版本号策略（建议合计一个功能版本，如 0.7.22，按 WORKFLOW 打包）；`node tests\mechanics_test.js`、`python tests\run_ui_suite_060.py` 全绿；截图入 `shots/`。

### 2.7 M6（可选，延后；需先改测试，不在本轮范围）

- 顶栏压成样稿单行、把 `help/tutorial-open/toggle-sfx/save/load/export/import` 收进菜单弹层（需改 e2e_feel_076、e2e_ui2、e2e_ux_055、e2e_tutorial_060、e2e_onboard_063 的可见性假设）。
- 用样稿顶栏 7 图标替代 `#tabs` 的 6 个入口并合并“纪事→国史”（需改 e2e_ui/ui3/ui6/ui7/late_073 的 9 页签断言和 `data-tab="log"` 点击）。
- 页签切到全屏 `.page` 模式（需复查所有“点页签→点地图/点 canvas 坐标”的测试）。
- 城市子页签改为真正隐藏/切换内容（需把 e2e_ui/ui10/province/prodalloc 等对默认隐藏区块的操作改为先点子页签）。
- 大纲默认显示、`#side` 默认收起（需给测试提供打开抽屉的稳定入口；或保留 `?tab=` 直开）。
- 小地图移右下、图例移左下、`.advisor/.hint` 落地（需复查 e2e_3dbtn_0710 的 guide.css 避让与所有截图）。
- 开局/标题/选国/读档换成样稿的 start2/savelist（需同步 `tests/cdp.py` 与多套 e2e）。
- 抽屉宽 420、`.btn/.bar/.chip` 全局换成样稿尺寸（会动全站视觉，最后做）。

---

## 3. B-007 数据定义与 2D/3D 着色细节

### 3.1 模式注册表与状态

```
LC.UI.mapMode ∈ { 'political', 'resources', 'relations', 'provinces', 'armies' }，默认 'political'
localStorage: 'wgsh_map_mode'（可选记忆）、'wgsh_mapmodes_collapsed'（或兼容样稿键 'mock_mapmodes_collapsed'）、'wgsh_sidebar_collapsed'、'wgsh_follow_move'
DOM 状态: #mapWrap[data-mapmode="<id>"]、body[data-mapmode]；#mapModes .mm.on 唯一；#modeTag 文本 "当前模式 · <label>"
UI 入口: #mapModes（按钮 data-action="map-mode" data-mode="<id>"；折叠 data-action="mapmodes-toggle"）
配色与规则单一真源: js/ui/map_modes.js（LC.MapModes），2D/3D/图例/小地图共用
```
样稿的 5 项顺序：政治、资源、关系、省份、军团（与 `mock_eu4.html` L504–508 一致）。**不新增第六种模式**。

### 3.2 关系模式（relations）

- **取数**：`rel = s.civs[s.playerCiv].rel[t.owner] || 0`；档位用 `G.relationTier(rel)`（与外交页、`relationTier` 规则统一）。`G.isWar(s, player, owner)` 为真时以 hostile 色为底并可在徽标加“战”字（不改配色表）。
- **色表**（`MM.REL_COLORS`，沿用样稿色相）：`close #3f7f6e`、`friendly #5f8f5a`、`warm #8a9a4e`、`neutral #8a8578`、`cold #b07a3f`、`hostile #a8453a`。
- **阈值（以游戏为准）**：close ≥60；friendly 30～59；warm 10～29；neutral −10～9；cold −40～−10；hostile < −40。图例写实际阈值（样稿写的 −30 切分是演示值，接入时按 `REL_TIERS` 显示，避免与 `relLabel`/外交等级不一致；若用户坚持样稿切分，需同时改 `REL_TIERS`，这属于规则改动，不在本方案范围）。
- **我国**：`owner === playerCiv` → 填色改为淡金 `#e0b96a @ .22` 或保留国色但**描金边**（2D 边描 `rgba(224,185,106,.9)`；3D 金丝带）。首选“淡金填充 + 金边”，政治辨识度最高。
- **无主格/海洋**：不上关系色；陆地无主格可用中性灰 `#6b6b60 @ .35`（可选）。
- **迷雾**：2D 交给 `drawFogAtmosphere`；3D 只对 `__tileVisible` 上色。
- **2D**：`R.drawModeFills` 中按 `t.owner` 填 `rgba(color, .52)`；我国格填淡金并描金边（邻格非我国/无主时画边）。国家名称/关系小牌（样稿的 `辽西 我国 / 13.7·温和`）：M3 可选在 `drawCity` 名称牌下方追一行关系小字（不强制）。
- **3D**：`__modeGroup` 用 `subOverlay` 做地形贴合 fan（+0.070），仅可见格；我国金丝带、其他国界按关系色细丝带（可选）；隐藏原国色国界；海洋不覆盖。`_modeInfo.overlayTiles` 计数。

### 3.3 省份模式（provinces）

- **取数**：`pid = G.provinceIdOfTile(s, i)`（`t.cityId` → city → `city.provinceId`）；`prov = G.getProvince(s,pid)`（导出于 99_finish_export.js L60）；`pd = G.provinceDetail(s, prov)`（L61）→ `unrest`(0–100 取整)、`corruption`(0–100 取整)、`owner`、`capitalCityId`、`development/adminLevel`。
- **着色**（`MM.UNREST_BANDS`，样稿 5 档）：
  | 民怨 | 色 |
  |---|---|
  | 0–19 | `#3f6b52` |
  | 20–39 | `#5f7f4a` |
  | 40–59 | `#9a9a4a` |
  | 60–79 | `#b07a3a` |
  | 80–100 | `#a8453a` |
  档位计算：`Math.min(4, Math.floor(unrest/20))`（100 → 4）。
- **腐败斜纹**（`MM.CORRUPTION_HATCH`）：仅本国省且 `corruption ≥ 20`。建议三档：20–39 → spacing≈18px、alpha .35；40–69 → spacing≈12px、alpha .5；≥70 → spacing≈8px、alpha .65（2D 相对屏幕像素 `spacing/R.zoom` 以保持视觉密度；样稿 16/26 与 alpha 120/70 可作起点）。3D：(a) 斜纹纹理（推荐最终）或 (b) 覆盖色按档位加深（M4-1 简化）。
- **省界**：相邻**同国异省**格之间画金线（2D 沿用 render.js L1027–1045 的省界算法，只在本模式/政治模式画；3D 用金丝带 `rgba(232,206,150,.92)`）。2D 样稿线宽 4（相对大图）；接入用 `Math.max(1.8/R.zoom, S*0.06)` 左右。
- **省城**：金圈（2D：在省城格画 `arc` 金环；3D：省城格水平金环 mesh）。`provinceDetail.capitalCityId` → `G.getCity` → tile。
- **外国/未编省**：2D 填暗灰 `rgba(47,58,60,.5)`；3D 不填色或统一压灰（推荐 3D 外国不上色，只保留边界/地形；样式与样稿“外国压灰只留国界”一致可加 uniform 灰层）。**本国无省格**按未编省处理（浅灰）。
- **图例**：民怨 5 色 + 斜纹说明 + 省城/省界说明。

### 3.4 资源模式（resources）

- **取数**：`t.feature`（`C.FEATURES[id]`）；`rid = C.RESOURCE_FEATURE_RES[t.feature] || null`（content.js L190；scholar 无）；`revealed = !rid || !C.RESOURCES[rid].revealTech || (civ.techs||[]).indexOf(revealTech)>=0`；`grade = G.resourcePointGrade(t)`（10_strategic.js L17）；`imp = t.improvement && C.IMPROVEMENTS[t.improvement]`；`improved = !!(imp && imp.feature === t.feature)`；`yield = grade.yield + ((rid && imp && imp.res && imp.res[rid]) || 0)`；归属 `t.owner`（非本国是否显示等级：可显示颜色/等级，但 UI 别泄露战争迷雾——已由 seen/visible 控制）。
- **色表**（`MM.RES_COLORS`，样稿色 + 实际存在项）：
  | feature | 资源 rid | 色 | 字形 | 备注 |
  |---|---|---|---|---|
  | iron | iron | `#9aa7b0` | 铁 | 科技 `iron` 揭示 |
  | horse | horse | `#b07f64` | 马 | 科技 `riding` |
  | salt | salt | `#d8d8cf` | 盐 | 科技 `currency` |
  | grain | grain | `#c9b25a` | 粮 | 科技 `agriculture` |
  | scholar | — | `#8bb7de` | 文 | 实际存在（样稿未列），永远显示 |
  （`silk #d9a0b8 / tea #8fb56e / wine #b8657a` 只有城市产出，无地图点；图例可附一行“城市奢侈品：每城 0.2/年，见资源账”，不在地图上画假点。）
- **视觉编码**：底图压灰；节点：外圈=色、内=深色/已改良亮色；**已改良**加白色外圈（`#e9e2d0`）；**未揭示**（科技缺）空心 + “?”；标签 `名称 + 数量`（数量=上面的 yield）。本国/他国可选：外圈实线=本国，虚线=他国（用 `setLineDash`）；保留现有 `R.showRes` 政治模式的资源/改良图标逻辑不动。
- **2D**：标记层绘制（见 §2.4），压灰在填充层；标记放在道路之后、城市之前（或城市之后但不要遮住点击——2D 命中按格中心，不依赖图标）。
- **3D**：底图压灰（材质乘灰）+ 每个 feature 可见格放彩色 sprite 标记（环+字形+数量；白圈=已改良；?=未揭示），或用 `LCProps` 模型叠色环；`_modeInfo.markers` 计数。

### 3.5 军团／军力模式（armies）

- **分类**（`MM.armyState`）：
  ```
  owner === -1                                 → 'rebel'   #8f3a33
  owner === player && mp > 0                   → 'ready'   #e0b96a
  owner === player && mp <= 0                  → 'spent'   #8b948f
  G.isWar(st, player, owner)                   → 'enemy'   #c0563f
  else                                         → 'foreign' #c98a45
  ```
- **形状**：普通军团/水师 = 圆；`army.engineer` = 方；`army.settler` = 菱（2D 仅在 army 模式改形状；3D 状态环统一圆，模型本身用兵棋/工程车/篷车已有造型区分）。字形保持现状（队数 / 工 / 垦 / 寇 / 舰/运/师）。
- **军力数值**：徽标仍显示队数；悬停 `R.tileTip` / 3D `_armyInfo` 附带 `Math.round(G.armyPower(st,a,'atk') + G.armyPower(st,a,'def'))` 与 `mp/max`；可选在 2D 徽标下方画小号战力数字（低 zoom 不画）。不额外做“军力热图”（避免和四大模式语义混淆）。
- **2D**：`drawArmy` 内读模式（见 §2.4）：改 `col`、ready 环/光晕颜色、方/菱；底图压灰在填充层完成。
- **3D**：底图压灰（材质乘灰）；每个军团所在格（含城内守军）状态环；棋子 GLB 的 `Faction/FactionBase` 材质按状态色替换（`buildChessGroup` 记录原件、applyMode 切换、切回恢复）；低模回退网格不改色，用状态环+（可选）`unitLabel` 提示； garrison 圆牌保持原票面（红/金环即可）。`_modeInfo.armyRings`、`armyTinted` 计数。
- **图例**：可行动/已行动/敌军/他国/叛军 + 方菱说明（与样稿一致）。

### 3.6 2D 接入点（render.js，一行一改）

| 位置（0.7.21 行号） | 改动 |
|---|---|
| `R.draw` L989 后 | 取 `mode`、`MM`；可选统计变量 |
| L993–1016 地形+领地循环 | 国色填充/斜纹/国色边 → `if (mode==='political')`（政治基线零变化） |
| 循环后 | `R.drawModeFills(ctx,st,S,mode)`（关系/省份填色、腐败斜纹、省界加强、资源/军团压灰） |
| L1027–1045 省界 | `mode==='provinces'` 用加强画法；`mode==='political'` 保持现状；其余跳过 |
| L1069–1079 资源/改良图标 | 保持仅 `R.showRes!==false` 行为；资源模式标记另画（避免和 `toggle-res` 语义冲突） |
| `drawRoadsAndBridges`（L1129）之后、城市（L1154）之前 | `R.drawModeMarkers(ctx,st,S,mode)`（资源节点；可选关系/省份标签） |
| `drawArmy` L648–706 | `mode==='armies'` 时颜色取 `MM.armyState`、形状方/菱、光晕色；否则原逻辑 |
| 城市绘制 L603–646（可选） | 省份模式省城金圈；关系模式名称牌下加关系值 |
| `R.drawMini` L1234–1247 | 按 mode 走同源色（政治=现状逐像素一致） |
| 新增 | `R._modeInfo()`、`R.drawModeFills`、`R.drawModeMarkers`（模块内函数） |

### 3.7 3D 实现路径对比与选择

| 路径 | 做法 | 优点 | 代价/风险 | 结论 |
|---|---|---|---|---|
| A. 地形顶点重着色 | 在 `map3d_full.html` 主地形循环（map3d.js L1837–1847 的 `bmTer.tri(..., tint(col,m))`）把模式色混入顶点色 | 视觉一体化、无叠层透明排序问题 | 切模式要重建全场景（几何+模型挂载，虽模型有缓存仍慢），相机/选中/动画状态要小心保留；改 terrain 构建也会影响政治基线 | 不采用（除非未来做静态导出图） |
| B. 半透明六边形覆盖层 | 独立 `__modeGroup`，复用 `subOverlay` 思路把每格拆 12 三角贴地（terrainY+0.07），`MeshBasicMaterial` 顶点色、透明、`depthWrite:false`、`toneMapped:false`、`renderOrder` | 切模式只重建覆盖层；不碰原地形/拾取/模型；高度贴合（子分保证不悬空）；可按模式用不同 y/order | 透明排序、覆盖雾罩顺序需处理；顶点数 ×12 | **采用** |
| C. 给地形赋贴图/UV 映射 | 需要给地形网格加世界 UV 并把“模式颜色图”烘成纹理 | 单 drawcall | terrain 网格当前无 tile UV，改造成本高，且与顶点色地形冲突 | 不采用 |

**其他层级**：底图压灰用材质乘色（`terrainMesh` 等 `material.color.setRGB`，记录原值）或低 y 统一灰层；国界/省界复用 `addFlatBorderRibbon`（L1979）生成贴地丝带；资源/军团用 Sprite/环（贴地或 billboard）；一切模式网格只放进 `__modeGroup/__modeMarkers`，**不加入 raycast 目标**。

3D 相关代码位置（当前 map3d.js，均应在 `map3d_full.html`/生成器做对应修改）：
- `centerOf` L65、`cornerOf` L66、`terrainY` L1624、`subOverlay` L1932、`addFlatBorderRibbon` L1979、国界网格 L2848–2861、`makeCanvasTex/addFarSprite` L1482–1509、`buildChessGroup` L1149–1179（Faction 材质替换 L1162–1163）、`chessMatFor` L1141、`__ring/__selRing` 圆环 L3694–3705、`animate()` L3430、`refreshIfNeeded` L3820、`_sig` L3807、`M3.close/toggle` L3805–3806。

### 3.8 小地图（2D miniMap）

- `R.drawMini` 的逐格填充（L1236–1248）按 mode：
  - political：现状（地形色→势力色覆盖→迷雾）。
  - relations/provinces：同主图档色（外国灰）；丢失省/外国按规则。
  - resources/armies：统一灰底 + 资源点/军团状态小点（每 tile 画 2–3px 点）。
- 保持 `e2e_fog_079` 的政治/迷雾基线：政治分支代码不动。

### 3.9 镜头跟随：挂接点清单

| 事件 | 位置（0.7.21） | 做法 |
|---|---|---|
| 单军团移动成功 | `U.handleMapClick` L244–256 | `res.ok` 后、render/checkStates 后延迟 30–50ms `followArmy(合并后/原 id)` |
| 多军团移动 | 同函数 L197–213 | `moved>0` 后 follow `U.selArmy`（首个移动者） |
| 预设行军令即时前进 | 同函数 L215–231 | `processMoveOrders` 后 follow `oa.id` |
| 结束本年自动行军 | `U.endTurn` L2023–2052 + `G.endTurn`（80_events_victory_turn.js L291–304，内部 `processMoveOrders` L304） | `G.endTurn` 前后对比被跟随军团 tile，变了→render 后延迟 follow |
| 3D 内跟随实现 | map3d 生成物（`animate()` L3430 闭包） | `M3.followTile(idx)` → 保存当前相机偏移、目标点 lerp 到新格（保留用户缩放/角度），用户拖拽或 `camTween` 时让位 |
| 场景重建后保持跟随 | `M3.refreshIfNeeded` L3820 / open 尾 L3801 | `_pendingFollowTile` 在重建后消费；`_keepCam` 保留相机 |
| 2D（可选/不默认） | `R.centerOnTileSmooth` L344 / `R.centerOnBaseSmooth` | helper 预留，默认不触发 |
| 开关/持久化/诊断 | ui.js `U.followMove`（localStorage `wgsh_follow_move`）；`[data-action="toggle-follow"]`（3D 显示）；`M3._focusInfo()` | — |

**默认值风险**：跟随只在“移动成功”触发；旧测中 3D 移动后没有相机断言（e2e_3dclick 只查 tile/ids；e2e_garrison 用 `_garrisonInfo().visible` 不查屏幕位置；e2e_3dctl 移动前只做拖拽/旋转），所以默认开启可行；若出现任一回退，立即改为默认关（按钮可开）。

### 3.10 持久化与重置

- `U.mapMode`：页面载入从 `wgsh_map_mode` 读（非法值回落 political）；新局/读档不重置（地图模式是视图偏好）。`U.resetForNewGame` 不碰它；`U.init` 里第一次 `setMapMode(saved, {silent:true})`。
- 侧栏折叠 `wgsh_sidebar_collapsed`、模式栏 `mock_mapmodes_collapsed`（沿用样稿键）、跟随 `wgsh_follow_move`：全部 try/catch（file:// 下 localStorage 可能抛错，工程内已有同样处理惯例）。
- 3D 开启时模式立即生效（open 后读 `LC.UI.mapMode`）；关闭 3D 回 2D 保留模式。

### 3.11 验证探针（新增测试依赖）

- `LC.MapModes._selftest()`（纯函数；Node 可跑：阈值边界/色表/资源映射/armyState）。
- `LC.UI._modeInfo()` → `{mode, legendCount, collapsed}`。
- `LC.Render._modeInfo()` → `{mode, fills, hatch, markers, wash}`（在 `R.draw` 里计数，便于 E2E 不靠像素）。
- `LC.Map3D._modeInfo()` → `{mode, overlayTiles, hatchTiles, markers, armyRings, armyTinted, pending}`。
- `LC.Map3D._focusInfo()` → `{tile, target, t0}`；`LC.Map3D._getCam()`（已有）。
- 建议 E2E 截图对比：四模式 × {2D, 3D}。

---

## 4. 可能冲突的测试清单与缓解

> 测试入口分两类：`index.html`（e2e_ui、e2e_ui2–ui9、e2e_ui10、e2e_play_0.4*）与单文件 `王冠与山河.html`（3dbtn、3dctl、3dclick、3dfix、garrison、chess、civilians、fog、mapview、map063、props、wonders、province、feel、onboard、tutorial、resources、trade、culture、great、victory、ux_055、war061、late_073、diplomacy_072、era_063、prodalloc、e2e_3dfix…）。**改完源码后必须先 `build_single.py`，否则单文件测试跑到旧包**（这是历史事故源）。

| 测试 | 依赖（关键选择器/行为） | 风险点 | 缓解 |
|---|---|---|---|
| `e2e_ui.py` | `.start-screen/.nation-card`×5、指引 `.modal-title=执掌国政`、`#tabs .tab` 数量=9、`#mapLegend span`≥9、`.cname`、`.focustree .fnode.available`、`queue-building/queue-division/cancel-queue`、`tpl-new/tpl-inc/tpl-save`、`.char-row`、`.civ-row`=4、`gift`、真实点击 canvas 选军/移动、空格结束、`.log-entry` | 删/藏页签、移动/隐藏这些按钮、改 `#mapCanvas` 外层布局导致拾取坐标漂移、城市子页签隐藏内容 | M1–M5 不改 `#tabs/#tabContent` 结构、不隐藏内容；子页签用锚点；运行后复跑 |
| `e2e_ui2.py` | `[data-action=army-select]`、`[data-change=army-leader]`、`[data-change=assign-governor]`、`#topbar [data-action=help]`、`.modal-title=玩法说明`、`.focustree`、存档/读档/回主菜单 | 顶栏按钮被折叠/隐藏：`b.click` 走真实坐标，隐藏元素点击 (0,0) 无效 | 顶栏旧按钮始终可见；新导航不替换它们 |
| `e2e_ui3.py` | 页签遍历：`.focustree .fnode`、`.char-row`、`.tech-row`、`.civ-row`、`.log-entry`、城市“城防”、`LC.UI.selCity` | 城市城市子页签若用 display:none 隐藏内容 | 子页签只滚动不隐藏 |
| `e2e_ui5.py` | `found-town`、`#tabContent` 含“镇 · 次级聚落”/“朝臣任务”/“当前合计”、`#topbar` 含“水师” | 同左；改 cityHTML 结构时丢文案 | 保留所有文案与动作；只在类名/布局上包皮 |
| `e2e_ui6.py` | 重开新局、`#tabs .tab`=9、无 `.nation-card`、读档遮罩 | 修改主菜单/开局结构 | M1–M5 不动开局；cdp `_pass_crown_menu` 依赖 `#titleScreen [data-action="indie-new"]` 保留 |
| `e2e_ui7.py` | 页签=9、`annals` 页文本、灭国典礼 `.modal-title`；后半段切到单文件：`!!LC.state`、页签=9、**`!document.querySelector('script[src]') && !link[rel=stylesheet]`（零外链）**、可结束本年；**若 M6 合并纪事→国史会破坏** | 页签合并；新加 CSS/JS 若没被 build_single 内联会直接失败 | 不合并；`log` 仍为第 9 个页签；每次改 `index.html` 的 link/script 后必须 `build_single.py` |
| `e2e_ui8.py` | 结束本年确认 `.modal-title=还没行动完`、跳国策页 `LC.UI.tab`、朝堂/科技文本 | `.modal-head` 结构若被样稿 `h3` 替换 | 保留 `.modal-title` |
| `e2e_ui9.py` | `.cr-stat`、`.modal-title=自捏君主`、朝堂文本 | 无直接影响 | 保留 |
| `e2e_ui10.py` | `#topbar` 含“天时”；`#tabContent` 含“世界奇观”；`[data-action=queue-wonder][data-id=pyramid]:not([disabled])`；`[data-action=army-order]`；`#mapCtrls [data-action=toggle-res]`；页面坐标点格 | 顶栏删天时 chip；`#mapCtrls` 被移走/改名；在城市页子页签隐藏奇观 | 保留；`#mapCtrls` 原样；子页签不隐藏 |
| `e2e_ux_055.py` | `[data-action=top-more]`、`.tb-more` display 切换、`#topbar [data-action=help]` | 重构 `renderTop` 时删 `top-more`/`.tb-more`（`e2e_ux_055` 用 `getComputedStyle` 查 `.tb-more`） | 保留 `top-more` 与 `.tb-more`（即使隐藏也保持 display 切换逻辑） |
| `e2e_feel_076.py` | `LC.Render.pickTile/zoomAtSmooth/centerOnTileSmooth`、`#topbar .float-num`、`[data-action=toggle-sfx]` 文本含“音效”、数字键 1–9、空格/回车、`#overlay .modal .modal-title`、`summary-continue`、`[data-change=skip-summary]` | 浮字 span 靠 `floatSpan` 在 chip 内（L332–354）——改 chip 结构时别丢 `.float-num`；顶栏按钮隐藏 | 保留 `floatSpan` 调用与 chip 内结构；按钮可见 |
| `e2e_onboard_063.py` | `#guideCard .guide-title/.guide-step`、步骤 target 选择器（content.js L1460–1492：`[data-action=queue-building/research/focus/queue-division]`、`#mapCanvas`、`[data-action=res-ledger]`、`#endTurn`、`[data-action=tab][data-tab=diplo]`、`[data-action=save]`）、`.modal` 等 | 新增导航若复制 `[data-action=tab]` 会改变引导高亮目标；隐藏 `res-ledger` | 导航用 `goto-tab`；所有 target 元素保持可见 |
| `e2e_tutorial_060.py` | `#topbar [data-action=tutorial-open]`、`.modal-title=新手教程` | 顶栏按钮隐藏 | 保留可见 |
| `e2e_resources_060.py` | `#topbar` 文本含“战略物资/铁/马/盐/粮”、`[data-action=res-ledger]`、`.modal-title=资源账`、城市/省面板 | 折掉战略物资行、改资源账按钮 | 保留 |
| `e2e_late_073.py` | `#tabs [data-tab=prov]`、页签=9、`#tabContent` 含“省份 · 地方大政”、`prov-governor/prov-tax` | 合并/改页签 id | 不动 |
| `e2e_province_071.py` | `[data-change=prov-view/tax/grain/governor/recruit/merge]`、`[data-action=prov-anti-corrupt/prov-split]` | 省卡被塞进隐藏子页签 | 不隐藏；仅样式 |
| `e2e_prodalloc_0720.py` | `queue-weight-inc/dec`、`cancel-queue`、`queue-equalize`、百分比文本 | 城市子页签 | 同上 |
| `e2e_3dbtn_0710.py` | 三视口：`[data-action=toggle-3d]` 中心 `elementFromPoint` 命中自身、`#guideCard` 可见且不与按钮矩形重叠、点击后 `LC.Map3D.active` 且文本“2D” | 新 `#mapModes` 或移动 `#mapCtrls`/改 guide.css 会破；把 3D 按钮改成纯图标也会破 `textContent=='2D'` | 新面板放按钮列右侧并确保 z-index 低于 `#mapCtrls` 或不覆盖；`#mapCtrls` 位置与顺序不动；3D 按钮保留文字；guide.css 的 `@media (max-height:640px)` 避让不改；新增“跟随”按钮放列尾且在非 3D 隐藏 |
| `e2e_3dctl_0711.py` | `LC.Map3D.active`、`body.mode3d`、`#guideCard` display none、`_fogInfo`、`_garrisonInfo`、`_hlInfo`、`_getCam`、左键拖/右键拖/Shift+左键拖/滚轮、`_focusTile/_focusZoom` | 3D 面板遮挡拖拽区域；改为 overlay 时影响 `_fogInfo`/高亮顺序；跟随默认开可能移动相机（本测在移动前无 follow 触发）；新 HUD 元素抢 pointer | 面板放边缘、host 仍全屏；mode 网格不进 raycast；`_hlGroup`、fog 变量不动；follow 只在 move 成功触发；复跑 |
| `e2e_3dclick_0713.py` | 守军圆牌屏幕点、`_hlInfo`、`_pickAt`、真实鼠标移动后 tile 变化 | 3D host 上方新 HUD 盖住采样区域（x 60..w-350）；覆盖层加入 raycast 目标会抢点击 | `#mapModes` 在左侧 64..176 会盖住 x<176 的地图区 → 该测试点通常在中部 620/430 且 `_hlInfo` 用 host 命中；**需注意 `elementFromPoint` 在 (x,y) 若落在面板上会失败**：该测试只在 x=60..w-350 扫描且要求 `elementFromPoint(x,y)===host`，面板不透明区会被跳过（循环会找下一个点）；不影响通过，但若面板过大可能找不到点 → 保持面板窄（112px）且在 3D 下可折叠 |
| `e2e_garrison_0718.py` | `_garrisonInfo().visible/count/tile/x/y`、`_chessInfo().spots=0`（城内不显示兵棋）、圆牌点选、移出城后 spots≥1、low-poly 回退 | 3D 状态环/覆盖层不能改 `garrisonGroup` 或 garrison 计数；灰洗不能改变 `garrisonInfo` | 新网格独立分组；不改 `garrisonGroup` 结构；复跑 |
| `e2e_chess_077.py` / `e2e_civilians_0719.py` | `_chessInfo()` 的模板 keys、spots、screen、kinds、legacyShown；`_armyInfo` | 改 `buildChessGroup` 记录材质（不改 children 数量/tile userData）；替换材质须保留 `material.name`（Faction/FactionBase） | 只在 inst.userData 存原件、applyMode 换材质；不要增删 chessGroup children；保留 `kind` 与 `_chessInfo` 字段 |
| `e2e_fog_079.py` | `LC.Render._fogDebug`、未探明亮度、褪色色度、`.mapLegend span`、`#topbar .float-num` 等 | 政治基线主图/小地图像素被改（压灰层默认开启、国色绘制顺序变） | 默认政治分支与现状一致；模式压灰只在非政治模式；复跑 |
| `e2e_mapview_0715.py` | `LC.MapView.views['2d'|'3d']`、`name()==='2d'`、`pick` 分发 | 新增 `LC.MapModes` 不纳入 MapView；overlay 不参与 pick | 保持 `MapView` 不变 |
| `e2e_map063.py` | 3D `#map3dHost.shadowRoot`、`#app canvas` 指针事件、`toggle-3d` 后 active/关闭 | 3D host 内新增 canvas/sprite 无影响；HUD 不遮中心点 | 保持 host 全屏、z-index=2；中心点不被新面板覆盖 |
| `e2e_wonders_0716.py` | `_wonderInfo`、`queue-wonder`、3D active、`toggle-3d` | 3D 覆盖层与奇观 GLB 材质冲突（不改 prop/wonder 材质） | 只改军团棋子 Faction 材质；不碰 wonder/prop |
| `e2e_props.py` | 3D `prop` 加载/道具计数（需看具体探针） | 底图压灰改 `propsMesh.material.color` 可能影响道具外观断言（若有） | 压灰只改 `terrainMesh/sea` 或不改材质、改用叠加灰层；复跑 e2e_props |
| `run_ui_suite_060.py` | 33 个脚本，单文件/多文件混合 | 混跑时有的读旧包/新包不一致 | 先 build 再 `python tests\run_ui_suite_060.py`；日志保留 |
| 构建链 | `gen_map3d_demo.py` 会覆盖 `js/ui/map3d.js`；`assemble_skin.py` 会覆盖 `css/ui-v02.css` 并丢 3 处修改 | 误跑脚本导致回归 | 3D 只改 `map3d_full.html`+生成器；新 CSS 用 `css/ui-eu4.css`；不跑 assemble_skin（或将 3 处先回灌再加 `--check`） |

**选择器顺序（DOM order）特别注意**：
- `b.click(sel)` 与 `querySelector` 都取 `querySelectorAll(sel)[0]`；若顶栏新增与 `#tabs` 相同选择器的元素，会把点击目标换到顶栏（行为相同但若日后顶栏折叠/响应式隐藏就断）。→ 新导航用 `goto-tab`；不要复制 `data-action="tab"`；`res-ledger` 若在 navgroup 重复，确保其在所有视口可见，且测试只关心“点击打开资源账”。
- 重复 `id` 绝不出现：新面板 id 唯一（`mapModes/modeTag/outliner` 都不存在）。
- 不要用 `data-clone` 动态复制整块顶栏（样稿的做法）；改为同一渲染函数输出一份。

---

## 5. 里程碑顺序与每步验证

| 里程碑 | 内容 | 文件 | 验收命令 / 期望 | 新增测试 |
|---|---|---|---|---|
| **M0** | 基线、构建/生成校验、漂移记录 | 无（可选 `tools/gen_map3d_demo.py --check`） | `gen_game_js.py --check` → matches；`node tests/mechanics_test.js` → 498；`python tests/run_ui_suite_060.py` → 33/33 | 基线截图 |
| **M1** | `css/ui-eu4.css` tokens、SVG sprite、顶栏图标快捷（goto-tab）、`#mapModes` 空壳与折叠、`#modeTag`、控件图标外观（3D 文本保留） | `index.html`、`css/ui-eu4.css`(新)、`js/ui/ui.js`（`renderTop`/`handleAction`/`init`/`render`） | `python tools/build_single.py`；mechanics 498；suite 33/33；新增布局断言 | `tests/e2e_ui_eu_layout_0722.py`（部分） |
| **M2** | 大纲 `#outliner`（真实数据）、侧栏收起/展开、抽屉外观重排、城市 `.cp-stats` 别名 + 关闭键、城市锚点子页签、军团抽屉头 | `css/ui-eu4.css`、`js/ui/ui.js`（`cityHTML`、`armyHTML`、`renderOutliner`、`render`、`handleAction`） | 全量 suite 33/33；mechanics 498；大纲/子页签断言 | 扩展 `e2e_ui_eu_layout_0722.py` |
| **M3** | B-007 2D：`map_modes.js`、模式栏点击、图例、2D 四模式（含小地图）、`R._modeInfo` | `js/ui/map_modes.js`(新)、`index.html`（script 标签）、`js/ui/ui.js`（`setMapMode/renderLegend/renderMapModes/handleAction`）、`js/ui/render.js` | build_single；suite 33/33；新增 2D 模式测试；截图 4 张 | `tests/e2e_mapmodes_0722.py`（2D 段）+ 可选 `tests/map_modes_test.js`（Node 纯函数） |
| **M4** | B-007 3D：覆盖层/灰洗/国界切换/资源标记/军团状态环+材质；生成器 `--check` 建议；`M3._modeInfo` | `map_demos/map3d_full.html`、`tools/gen_map3d_demo.py` → `js/ui/map3d.js`（生成）、`css/ui-eu4.css`（模式面板在 3D 下可见） | `python tools/gen_map3d_demo.py`；`build_single.py`；mechanics 498；suite 33/33；3D 模式探针；3D 专项复跑 | 扩展 `e2e_mapmodes_0722.py`（3D 段） |
| **M5** | 3D 镜头跟随（默认 3D 开启、开关、`followTile`、重建后消费、挂接 4 处移动路径）、诊断 `_focusInfo`、文档/版本/打包 | `tools/gen_map3d_demo.py` → `map3d.js`、`js/ui/ui.js`（handleMapClick/endTurn/handleAction/helper）、`css/ui-eu4.css`（按钮）、文档 | 新增跟随测试 + 3D 专项 + 全套 33/33 + mechanics 498 + 截图；`package_release.py <版本>` 后跑单文件专项 | `tests/e2e_follow_0722.py` |
| **M6**（延后） | 单行顶栏/折叠菜单、全屏页、合并纪事、城市子页签真切换、大纲默认、小地图右下、start2/savelist | 多文件 + 测试迁移 | 先改测试预期，再全量回归 | 迁移说明 |

**每步统一的“完成定义”**（对齐 WORKFLOW.md §9）：源码改完 + 生成/打包 + 指定包上验证（写清 index 或单文件）+ 相关回归通过 + `CURRENT.md/BUGS.md/HANDOFF.md` 更新（M3/M4 记 B-007 分项状态，M5 才可标 FIXED）+ 截图证据（四模式 2D/3D、三视口布局）。

**建议新增测试文件**（按 M 阶段拆或合并，加入 `run_ui_suite_060.py`）：
1. `tests/e2e_ui_eu_layout_0722.py`（index.html）：模式栏 5 项/折叠记忆/goto-tab/大纲/侧栏折叠/顶栏按钮可见/三视口截图/无 JS 错。
2. `tests/e2e_mapmodes_0722.py`（index.html + 单文件两段或参数化）：四模式 UI、图例、`_modeInfo`（2D/3D）、切回政治恢复、无 JS 错、控制台无异常、截图。
3. `tests/e2e_follow_0722.py`（单文件）：3D 跟随后画面中心=目标格附近、对照关闭、重建后仍生效。
4. `tests/map_modes_test.js`（可选纯函数）：关系阈值边界、民怨档位、腐败斜纹档位、资源揭示/改良、armyState 分类。
5. 可选：`tests/e2e_ui_eu_smoke_0722.py` 通过 `headless` 截图做视觉对比（非像素门禁，留档用）。

---

## 6. 风险、未决点与需拍板

1. **是否允许在 M1 就改变全局配色**（蓝青金属 → 样稿墨绿黑金）？方案默认：**新增面板用 `--eu-*` 新色，旧组件先不动，M2 只覆盖顶栏/侧栏/面板背景，避免一次性大面积色差与截图断言（fog/像素测试）**。若要“一眼变样”，可接受 M2 末做一轮全局 token 覆盖（改 `--dk-bg-*` 等），但需重跑 `e2e_fog_079` 等像素测试。
2. **关系阈值**：采用样稿的 −30 切分还是游戏 `REL_TIERS` 的 −40？建议统一用游戏现有 `relationTier`（改规则不在本方案）；若用户明确要样稿切分，需把 `REL_TIERS` 与 `ui.js relLabel` 一起改并补机制测试。
3. **资源模式图例的 丝/茶/酒**：实际无地图点。建议图例只列 5 个真实 feature + 一行“城市奢侈品”说明；如坚持 7 个色块，需在图例标明“城市产出，不占格”。
4. **3D 军团着色深度**：状态环（低风险）与 GLB 材质换色（中风险，改 `buildChessGroup`）是否都在 M4 做？建议 M4 先做“状态环 + 灰洗 + 标记”，GLB 材质换色作为 M4-2 小步（独立回归 `e2e_chess_077/e2e_civilians_0719/e2e_garrison_0718`）。
5. **跟随开关默认值**：建议默认开（仅 3D 生效）；若任何旧测受影响则改默认关，由按钮开启。2D 是否需要跟随（重设用户平移）建议留到 M6 再定。
6. **`#side` 宽度 468 → 420、小地图/图例位置**：会改截图与部分真实鼠标测试的落点；建议 M2 仅改宽度（可回退），位置交换留 M6。
7. **构建门禁**：建议把 `gen_map3d_demo.py --check`、`build_single.py` 后的“单文件 VERSION 与 `C.VERSION` 一致”检查写进 WORKFLOW（当前无此类自动化）。
8. **`assemble_skin.py` 漂移**：要么把现役 `css/ui-v02.css` 的三处差异回灌 `ui_design_system/*` 并加 `--check`，要么明确 `assemble_skin.py` 退场、`css/ui-v02.css` 为唯一真源。不先处理这一点，任何“重新拼皮肤”都会静默丢失 B-013 守则。

---

### 附：本方案引用的关键位置索引（0.7.21 行号，改后请以函数名/文本锚点定位）

- 入口/脚本/CSS：`index.html` L7–10（样式）、L20（topbar）、L22–38（mapWrap/mapCtrls/selhint/legend/toasts/hoverTip）、L39–42（side/tabs/tabContent）、L51–71（脚本顺序）。
- UI 路由：`js/ui/ui.js` L11（TAB_LIST）、L163–282（handleMapClick：多军 L197–213 / 行军令 L215–231 / 单军 L233–262）、L285–310（render）、L312–406（renderTop）、L408–417（renderTabs）、L419–438（renderHint）、L459–505（provHTML）、L600–846（cityHTML）、L998–1200+（armyHTML）、L1648+（handleAction，toggle-3d L1652、zoom L1692–1695、pick-city L1812、army-select L1840）、L2023–2053（endTurn）、L2104–2186（init/键盘/图例）。
- 2D 地图：`js/ui/render.js` L29–124（init/MapView/输入）、L199–297（布局/缩放/auto3DCheck）、L314–348（相机缓动/centerOnTileSmooth）、L603–706（drawCity/drawArmy）、L977–1207（R.draw：L993–1016 领地、L1027–1045 省界、L1069–1079 资源、L1129 道路、L1154 城市、L1174–1188 军队、L1199 雾）、L1209–1271（drawMini）。
- 3D：`js/ui/map3d.js`（生成物）L1–160（open/渲染器/雾 helper）、L1141–1188（chessMatFor/buildChessGroup/attachChessModels）、L1482–1509（canvas 纹理/sprite）、L1777–1853（地形构建）、L1925–1950（territory overlay 算法）、L1976–2055（国界丝带）、L2827–2861（overlay 禁用/国界网格）、L2900–2966（setView/labels）、L3430–3522（animate）、L3543–3668（拾取/MapView）、L3670–3692（_getCam/close/active）、L3707–3753（高亮）、L3756–3767（_focusTile）、L3801–3838（open 尾/close/toggle/_sig/refreshIfNeeded）。
- 3D 生成链：`tools/gen_map3d_demo.py` L1–20（说明/读源）、L22–25（rep assert）、L27–136（接入/输入补丁）、L138–383（pick 注入块）、L385–557（迷雾注入）、L563–583（head 模板）、L584–622（tail/_sig/refresh）。
- 数据：`js/core/content.js` L66–74（FEATURES）、L172–195（RESOURCES/GRADES/INIT）、L1460–1492（ONBOARD）、L1555（VERSION）。
- 规则：`js/core/game_parts/10_strategic.js` L17（resourcePointGrade）、L30（strategicProduction）、L134（strategicSummary）；`31_province.js` L2–8、L60–63（provinceIdOfTile）、L82–88（provinceDetail）、L90（processProvinces）；`40_characters_diplomacy.js` L308–321（REL_TIERS/relationTier）；`70_movement.js` L96（moveArmy）、L177（processMoveOrders）；`80_events_victory_turn.js` L291–304（endTurn 调 processMoveOrders）；`90_score_newgame.js` L70–87（civ 字段）、L124–166（newGame）；`99_finish_export.js` L10–82（导出面）。
- 样式：`css/style.css` L62–187（旧骨架）、L398–401（mode3d 规则）；`css/ui-v02.css` L8/118（tokens）、L1014–1263（现役适配块，含 L1150 `#mapCtrls`、L1250–1251 守军牌开关）；`css/guide.css` L2/L20（guideCard 与矮窗避让）。
- 测试辅助：`tests/cdp.py` L73–112（主菜单/过场自动通过）、L119–127（真实点击；隐藏元素会点到 (0,0)）、L129–135（end_turn）；`tests/run_ui_suite_060.py` L4–10（33 套）。
