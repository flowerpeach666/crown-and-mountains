# CURRENT · 当前状态（新会话先看这一页）

> 更新时间：2026-12-21
> 本页只写“现在在哪”，历史细节看 HANDOFF.md 最新一条，决策看 DECISIONS.md，bug 台账看 BUGS.md，协作规则看 WORKFLOW.md。

## 当前基线

- **版本：0.7.22**（新 UI 布局 + B-007 地图模式/跟随 + 大陆架与移动适配 + 背景故事）
- **git**：0.7.16～0.7.22 批次已提交（`git log -1`）；0.7.22 之后工作区应保持干净（大件仅本地）
- **唯一可玩包**：`王冠与山河_0.7.22.html`（单文件 13.19 MiB）
- 完整包：`王冠与山河_0.7.22_可玩版.zip`（约 16.5 MB）/ `王冠与山河_0.7.22_完整包.zip`（约 20.0 MB）
- 源码入口：`index.html`（3D 需要 `map_demos/`，其中新增 `wonder_models.js`；单文件已内嵌）

## 0.7.22 改了什么（新 UI 壳 / B-007 / 大陆架 / 移动适配 / 背景故事）

按用户“清单全部完成”要求，本轮把 0.7.22 做成一个整包批次（详细分步方案见 `notes/ui_mock_integration_plan.md`）：

1. **EU4 骨架新 UI（M1–M3，保留旧功能）**：新增 `css/ui-eu4.css` 与 `js/ui/map_modes.js`；`index.html` 加 SVG sprite、`#mapModes`、`#modeTag`、`#outliner`、`跟随` 按钮；`ui.js` 加顶栏图标导航（goto-tab）、地图模式栏/图例/概览大纲/侧栏折叠/城市子页签锚点（cp-tabs）/军团单位抽屉；`render.js` 增加 2D 四模式着色、小地图随模式换色。**保留 9 个旧页签与全部旧 action/id**；顶栏仍为多行、全屏大页/合并纪事等 M6 延后。
2. **B-007 地图模式**：`LC.MapModes` 提供关系（六档，按 relationTier 阈值）、省份（民怨五档+腐败斜纹）、资源（铁/马/盐/粮/文脉）、军团（可行动/已行动/敌军/他国/叛军）数据；2D 在 `render.js` 按模式填色/标记（政治模式路径保留）；3D 在 `map_demos/map3d_full.html` 新增 `__modeGroup/__modeMarkers`，关系/省份用贴地六角覆盖层，资源用 Sprite 标记，军团用状态环+兵棋 Faction/FactionBase 材质换色；只对 `__tileVisible` 格上色，切模式不重建场景。
3. **3D 镜头跟随**：`LC.Map3D.followTile(tile)` 保持用户当前角度/缩放，将目标点缓动到军团新格（`_focusInfo()` 诊断）；UI 在单军/多军/行军令/岁末自动行军移动后调用，可由 3D 左侧“跟随”开关关闭。场景重建后 1.6s 内消费待跟随目标。
4. **大陆架与移动适配**：`render.js` 的 `shelfColorFor` 给离陆 1/2 格的海洋加两级大陆架色带（已探明无视野格保持原色，避免破坏迷雾褪色）；`css/ui-extra.css` 与 `ui.js` 做手机基础适配：≤860px 初始侧栏收起、模式栏折叠、点选城市/驻军自动展开侧栏，顶栏换行压缩、地图触控、横屏隐藏战略物资行保住地图高度。
5. **背景故事（最小版）**：新增 `js/ui/story.js`（大胤倾颓/列国并立/天命与王冠/远航与新知 四章）与 `css/ui-extra.css` 样式；标题页与暂停菜单加“山河旧事”入口。后续人物/事件线仍可按用户方向扩写。
6. **测试与截图**：新增 `e2e_ui_eu_layout_0722.py`、`e2e_mapmodes_0722.py`（2D，加载 index.html）、`e2e_mapmodes3d_0722.py`（3D 四模式+真实点击跟随）、`e2e_story_0722.py`、`e2e_shelf_mobile_0722.py`。截图见 `shots/eu_layout_*`、`eu_mode_2d_*`、`mapmodes3d_0722.png`、`shelf_0722.png`、`mobile_portrait_0722.png`、`mobile_landscape_0722.png`。
7. **B-008 自动试玩 bot**：`tests/play_074_victory.py` 已由子代理按 `notes/b008_balance_analysis.md` 做 bot 军事指挥修正（ready 门槛、路径目标、守军/回援、vuni 灭国链等）；200 年 Node 回归与机制断言结果见下方验证（以最终落盘为准）。游戏规则/AI 未改。
8. **文档**：README 刷新当前版本/阶段与分发说明；`CURRENT.md`、`HANDOFF.md`、`CODE_MAP.md`、`BUGS.md` 对应更新（`css/ui-v02.css` 与新 CSS 分离，未跑 `assemble_skin.py`）。

## 0.7.21 改了什么（B-011 / B-012 / B-013）

1. **B-011 3D 按钮镜头**：`ui.js` 的 `toggle-3d` 在打开 3D 前把 2D 视野中心格写进 `LC.Map3D._focusTile`（缩放也带上）；取不到合法格时退回自己都城。保留测试用 `_keepCam` 机位不被覆盖。
2. **B-012 同格合并**：`70_movement.js` 的 `mergeIntoHost` / `mergeArmies` 允许同格（`host.tile === other.tile`）——同格免费且不需行军力，相邻仍需 1 行军力；军团页同时列出同格与相邻友军（同格优先），标题/提示/会合消息已改。
3. **B-013 守军牌开关**：`map3d_full.html` 的 `garrisonCardsOn` 控制圆牌显隐，新增 `LC.Map3D.toggleGarrisonCards()` / `_garrisonCardsOn()`；`index.html` 左侧新增“守军牌”按钮（仅 3D 显示，`css/ui-v02.css`），`ui.js` 加 `toggle-garrison` 动作。关闭圆牌后可点选城后被挡住的野战部队。
4. **测试**：新增 `tests/e2e_3dfix_0721.py`（三项回归）；机制测试 +3 条（同格免费、相邻仍 1 行军力），共 **501**；套件 **33 套**。实拍 `shots/3dfix_0721.png`。

## 0.7.20 改了什么（生产队列按项目分配）

用户确认：分配比例针对的是**营造队列里排队的每一个项目**，不是“军事/建筑/奇观”等大类。默认均分，玩家可微调。

1. **队列项字段**：每项新增 `weight`（默认 1 = 均分；0 = 暂停；范围 0～9，实际按权重占比分产能）与 `progress`（已投入的生产力）。新入队项目默认 `weight=1 / progress=0`（`pushQueueItem`）；旧档由 `migrateState` 补齐。
2. **每年分配**：`processCity` 把当年产能（`prodStock + y.prod`）按各队列项权重分给**所有**项目，各自累计 `progress`；某项目完工后，未用完的份额在同一年继续按剩余项目权重分配（可一年多项目同时推进/完工）。全部权重为 0 时，产能留在 `prodStock`；队列为空时照旧存 `prodStock`。不再只灌队首。
3. **取消**：取消队列项时，已投入的 `progress` 退回城市 `prodStock`；金/人力/资源仍按旧规则退一半。
4. **界面**：城市页营造队列每行显示各自的进度条、进度值与“分配 X%”；每行有“－ / ＋”按钮（可到 0 = 暂停），标题有“均分”按钮；城市列表摘要改为首项进度 + 队列项数。切换/调整随时可做，不用等结算。
5. **AI**：走同一套，默认均分（新队列项 weight=1）。
6. **测试**：`mechanics_test.js` 增补 11 条（默认均分、权重 1:3、权重上限 9、均分复位、零权重暂停、全零留存量、完工份额同年再分配、取消退回投入、新项默认值、旧档迁移；实际共 498 通过）；新增 `tests/e2e_prodalloc_0720.py`（真实鼠标点 ＋/－/均分，验证百分比与每项独立进度）。实拍 `shots/prodalloc_0720.png`。

## 0.7.19 改了什么（拓荒队/工程队 3D 独立造型 + 标识）

按用户确认的顺序先做这一项（生产力分配、UI 样图接入排在后面）：

1. **两枚新棋子模型**：`assets/chess/settler.glb`（篷车：四轮木车 + 帆布拱棚 + 国色小旗）与 `assets/chess/engineer.glb`（三脚吊架 + 滑轮吊石 + 大齿轮 + 国色小旗）。与五级国际象棋战斗兵棋分开；源脚本 `3d_pieces_test/blender/build_civilians.py`（复用 `build_chess.py` 的底座/材质/导出；`build_chess.py` 的 `main()` 加了 `__main__` 保护）。`tools/gen_chess_models_js.py` 模板从 5 个扩为 7 个（pawn/knight/bishop/rook/king/settler/engineer）。
2. **3D 野战区分**：野战军团按 `settler/engineer` 选择对应模型（`armyEntries` 带 `kind`，`chessSpots` 带 `kind`，`buildChessGroup` 用 `sp.kind`）；战斗军团照旧按队数用五级兵棋。两枚头顶各有圆形“垦/工”小徽（`unitLabelGroup`；GLB 加载中/失败的低模回退下也能分辨）。2D 原有“垦/工”标记不变。
3. **城上守军圆牌跟着区分**：有战斗部队主字“兵”；无战兵只有拓荒主字“垦”；只有工程主字“工”；混编时圆牌左右加对应小徽；数字仍是城内全部部队数。圆牌高度从 +1.55 降到 +1.20，减少悬浮过高挡住城后野战部队。
4. **测试**：新增 `tests/e2e_civilians_0719.py`（7 个模板、settler/engineer 模型类型、头顶垦/工小徽、圆牌垦/工主字、真实鼠标点棋子/圆牌选中）；`e2e_chess_077.py` 改为期待 7 个模板；套件 31 套。实拍 `shots/civilians_0719.png`、模型预览 `shots/civ_settler.png` / `shots/civ_engineer.png`。

## 0.7.18 改了什么（城上守军圆牌）

用户要求：城内有驻军时，不再把兵棋摆到城外，而是在城上方浮一枚**像硬币一样有厚度的圆形守军牌**（一城一张、点一下选中城内守军、牌面不写国名城名），数字表示城内驻军队数。

1. **城内驻军不再画兵棋**：`map3d_full.html` 的军团遍历里，位于城中心的军团进入 `garrisonEntries`（按城汇总），不再生成 chessSpots / 低模兵 / 远处标记；城外野战军团照旧用兵棋。圆牌一城一张，数字=城内全部军团队数（战兵按部队数，拓荒队/工程兵各 +1）。
2. **圆牌本体**：`garrisonFaceTex` 用 canvas 画票面（国色外圈 + 金边 + “兵”字 + 队数；贴图旋转 90° 让字在圆柱端面转正），`buildGarrisonCards` 用 `CylinderGeometry(0.38, 0.38, 0.11)` 生成有厚度的硬币，悬浮在城中心上方 1.55；每帧面向镜头、轻微浮动；选中的守军所在城圆牌放大 1.14。截图 `shots/garrison_coin_probe.png`（全图）与 `shots/garrison_coin_crop.png`（裁剪）。
3. **点击选中**：3D 拾取新增圆牌命中，按距离与兵棋/地形比远近取最近（`__garrisonHit`）；`pickMeta` 识别圆牌点击，`handleMapClick(idx, {garrison:true})` 直接选中该城第一支己方军团（优先非拓荒）并切到军团页，不触发移动/进攻；军团页“本国军团”列表仍可选同城其他军团。敌方圆牌按普通点格处理。
4. **测试适配**：新增 `tests/e2e_garrison_0718.py`（同城两支军团→一张牌数字 2→点牌选中→点目标出城后数字变 1、出城后恢复兵棋；`LCChessModels=null` 低模场景圆牌照常可点可移动）；`e2e_3dclick_0713.py` / `e2e_3dctl_0711.py` 改为用圆牌选中；`e2e_chess_077.py` 把测试军团移到野外格继续测试兵棋；`e2e_3dmove_0717.py` 被新测试取代。

**联动说明**：一城确实可能同时有多支军团——新征募部队自动并入当地驻军，但「拆分部队」会在同城拆出第二支；野战军直接移进有友军的城格会被拦，两支相邻时才能在军团页点「与此军会合」。**同格拆出的军团目前没有直接合并入口**（会合要求相邻），记在 B-012。

## 0.7.17 改了什么（3D 点棋移动修复）

用户反馈“滚轮进 3D → 点棋子 → 点目标格”还是不动。本轮按这条路径修了三处：

1. **兵棋模型加载中/失败时的低模棋子也能点**：低模/GLB 加载窗口里，城外展示的低模棋子原本没有“展示位→军团真实格”的映射，点中等于点了展示格（没有军团）；现在按棋子屏幕段（底座到顶）吸附回军团真实格。发生在 `gen_map3d_demo.py` 注入的 `__tileFromEvent`，位置数据在 `map3d_full.html` 的 `armyEntries`（新增 `a.px/py/pz`）。
2. **选中军团后，目标格优先**：点到的格子若在 `LC.UI.reach` 里，优先按“走到这一格”处理，不再被 18px 棋子吸附抢走；点到自己的展示棋子压着的可达格时，也按目标格处理（不再映射回城里的自己）。顺带修了“点展示格但原地不动”。
3. **未探明格不再画金边**：`U.refreshReach` 过滤 `G.hasSeen` 为假的格，2D/3D 金边都不再出现在未探明区域、也不会点了弹“尚未探明”。

新增回归 `tests/e2e_3dmove_0717.py`（已加入 `run_ui_suite_060.py`）：按“2D 滚轮进 3D → 点兵棋 → 点展示格目标”和“兵棋 GLB 不可用（低模回退）→ 点低模棋子 → 点目标格”两条路径做真实鼠标点击，并检查金边可达格全部已探明。

**仍未修（同一类问题）**：点「3D」按钮进入 3D 时，默认视角仍对着地图正中（`raised`），自己的都城/兵棋可能在屏幕外；滚轮进入（用户当前路径）不受影响。记在下面“仍然打开的问题”。

## 0.7.16 改了什么（奇观要条件、要占格）

1. **规则层**
   - `content.js` 的 6 座奇观各加 `site` 选址条件：大金字塔=荒漠/沙漠平原；空中花园=草原/平原；万里长城=丘陵；皇家图书馆=草原/平原/丘陵；大运河=临河（相邻河流格）；大灯塔=临海（相邻浅海/深海）。原有科技/城条件、全图唯一、金+生产不变。
   - 合法选址 = 本城领地内、本国领地、陆地、非城邑中心、无改良/资源/奇观、未被其他奇观营造预约，并满足地形/邻接条件。
   - 新增 `wonderTileReserved / wonderSiteOk / wonderSites / pickWonderSite`；`queueWonder(st,civ,cityId,wonderId,tile)` 第 5 参数可选（省略时自动选合法格），队列项带 `tile`；开工后该格被预约。
   - 完工时再次校验选址（不合法则中止并退预付款），写入 `tiles[tile].wonder = w.id`，同时保留 `city.wonders`（加成/胜利/全图唯一继续沿用）。
   - 联动：建城/建镇（`canFoundCity`）不能落在奇观格/预约格；工程队修路/改良（`buildRoad / buildImprovement`）同样被拦；AI 自动为奇观挑合法格；旧档由 `migrateState` 给已有奇观补格（合法空位 → 任意空领地格 → 城中心兜底）。
2. **UI**
   - 城市页奇观行显示选址条件；点「营造」不再直接入队，而是进入选址模式（`U.wonderMode`），2D 地图金框标出合法格；点合法格确认入队，点非法格提示并留在选址模式；Esc/右键（2D 与 3D）取消。
   - 2D 地图在奇观所占格画徽记（未见格不画）。
3. **3D**
   - 6 座奇观 Blender 模型导出为降面游戏版（2.2 万～2.8 万三角面；高模在 `3d_pieces_test/models/wonders_hires/`），由 `tools/gen_wonder_models_js.py` 压成 gzip+base64 写入 `map_demos/wonder_models.js`（约 3.19MB，`window.LCWonderModelsGz`）。
   - `map3d_full.html` 新增 `loadWonderModels / buildWonderGroup / attachWonderModels`：`DecompressionStream` 解压 → GLTFLoader.parse → 按 `tile.wonder` 摆到格上，`faction` 材质按国色；没有已建成奇观时不加载 6 个 GLB；未探明格不建模型；`gen_map3d_demo.py` 的 `_sig` 已含 `t.wonder`，建成/易主后场景会重建。
   - 新增导出脚本 `3d_pieces_test/blender/export_wonders.py`（`-- --game` 导出降面游戏版，默认导出高模）。
4. **测试**
   - 新增 `tests/e2e_wonders_0716.py`（真实鼠标：点营造→进入选址→点合法格→入队→完工占格→非法格拒绝→Esc 取消→3D 加载 6 模型；已加入 `run_ui_suite_060.py`，套件 29 套）。
   - `tests/mechanics_test.js` 增补选址/占格/预约/迁移/建镇守卫等断言。
   - `tests/e2e_ui10.py` 适配新流程（先造合法格，再点营造→点格）。

## 验证结果（2026-12-22，0.7.22 最终单文件）

- 机制测试：`node tests\mechanics_test.js` → **501 通过**。
- 全量 UI 套件：**38/38 通过**（新增 `e2e_ui_eu_layout_0722.py`、`e2e_mapmodes_0722.py`、`e2e_mapmodes3d_0722.py`、`e2e_story_0722.py`、`e2e_shelf_mobile_0722.py`）。
- 新测试覆盖：新 UI 壳/9 页签/旧按钮可见；2D 四模式与图例/折叠/偏好记忆；3D 四模式的覆盖层/资源标记/军团染色/政治还原与真实点击镜头跟随；标题/暂停菜单背景故事；大陆架分层；手机竖屏 390×844、横屏 844×390 基础适配。
- 版本/引用校验：单文件 = VERSION 0.7.22；`?` 等旧测试与 `e2e_3dclick_0713` 单跑/整套均通过；`e2e_fog_079` 因新 UI 取样集变化将褪色阈值从 55%+2 调至 65%+2（实测淡出 27 对可见 44，仍明显更灰）。
- 实拍：`shots/eu_layout_1600x1000.png`、`eu_layout_1024x600.png`、`eu_mode_2d_{relations,provinces,resources,armies}.png`、`mapmodes3d_0722.png`、`shelf_0722.png`、`mobile_portrait_0722.png`、`mobile_landscape_0722.png`。
- B-008：`tests/b008_victory_200.js` 的 3 条负例全过；`vdom/suite-08`、`vuni/suite-03` 到 201 年均**未**达成 domination/unification（按 TODO/XFAIL 记录）；`B008_REQUIRE_VICTORY=1` 实测退出码 1。**B-008 保持 OPEN**（详见 BUGS 与 notes 报告）。
- 0.7.21 阶段验证：机制 501、UI 33/33；0.7.20：机制 498、UI 32/32。

## 仍然打开的问题

- **B-001 3D 点棋移动**：VERIFIED（0.7.17 修了低模棋子点不中、展示格目标被映射回自身、18px 吸附抢目标格三处；用户确认“修好了”）。
- **B-002 / B-003**：脚本回归通过，待用户手点确认。
- **B-011 / B-012 / B-013**：FIXED（0.7.21）。
- **B-006**：FIXED（0.7.22 README/当前阶段/分发说明更新）。
- **B-007**：FIXED（0.7.22 2D+3D 四模式、镜头跟随；新测试通过）。
- **B-008**：**OPEN**。已按 `notes/b008_balance_analysis.md` 修自动试玩 bot（ready 门槛、路径目标、守军/回援、vuni 串行灭国等）并加 `tests/b008_victory_200.js` 与严格退出开关；但 201 年终局 vdom 仍无 domination、vuni 仍无 unification。当前真实卡点：AI 百年后滚出 100～300 个满编师，玩家 bot/测试上限 26 师；重甲混编 MP 3 对城/关隘首步耗 4～5 仍会站桩；vuni 灭国链过长。下一步需产品决定：是否加 AI 兵力/经济上限、是否提高玩家扩军上限、是否调 ZoC/重甲移动；仅继续修 bot 已不足以在 200 年内通关。未伪造通过与胜利条件不变。
- **B-009**：FIXED（0.7.22 已清理历史 `_tmp_diag*` 与本轮 Edge 临时 profile；`tests/edge-*` 为可重建运行产物）。
- **M6（未做，按方案延后）**：顶栏压成样稿单行、把帮助/存档等收进菜单、全屏大页与合并纪事页签；需要先迁移旧测试。目前 9 页签与旧 action 全保留。
- **移动真机**：只做了 Chromium 390×844 / 844×390 的视口验证与截图，未在用户小米 Android 真机上实点；如需可继续手测。
- 大件资产：`.gitignore` 已忽略 `3d_pieces_test/{assets,models/wonders*,blender/wonders,*.blend*}`、`ui_design_system/`、`notes/*.log`；运行时用 `assets/chess` 与 `map_demos/*_models.js`。历史已提交的 .blend 不追溯移除。
- 0.7.16 新特性备注：
  - 旧档迁移在没有合法空地时，会把奇观落到任意空领地格或城中心（只为兼容，不再符合新选址条件）。
  - `DecompressionStream` 需要较新浏览器（Edge/Chrome 80+、Safari 16.4+）；更旧的内嵌 WebView 会静默不显示 3D 奇观模型（2D 徽记仍显示）。
  - 单文件从 ~10MB 增至约 12.7MiB（奇观模型 gzip 内嵌 3.19MB）。
- 0.7.18 守军圆牌备注：一城一张，数字包含城内战兵部队数与拓荒/工程队（各 +1）；点牌选中城内第一支非拓荒军团，其他军团在军团页列表里选；同城拆出的军团已可在 0.7.21 后免费合并（B-012 FIXED）。

## 屎山风险（2026-12-21 只读审查结论）

**结论：中等，局部中高。** 核心规则链比外界印象健康：`game_parts` 13 片 → `gen_game_js.py` → `game.js`，有 `--check` 且当前一致；状态对象单一、确定性 RNG、核心不碰 DOM、机制测试较扎实。真正的风险在 3D 生成链、UI 巨型函数、单文件素材体积、奇观双份状态。

**本轮已修（审查发现的实际问题）：**
- `canFoundCity` 漏拦奇观格/奇观预约格，建镇可占奇观格导致 `tile.wonder` 与 `city.wonders` 错位 → 已加守卫并补 4 条测试。
- 3D 奇观循环漏迷雾过滤，未探明格的奇观可能露出 → 已加 `__tileSeen`。
- 没有已建成奇观时也会加载全部 6 个奇观 GLB → 已加“无奇观不加载”守卫。

**仍待改善（按优先级）：**
1. **3D 生成链没有校验门**：`gen_map3d_demo.py` 无 `--check`，`build_single.py` 总覆盖；曾出现源码有守卫而 `map3d.js`/单文件未同步（本轮已重建同步）。建议加 `--check` 和构建门禁，并修 `gen_wonder_models_js.py` 的 gzip `mtime` 让产物可复现。
2. **UI 巨型函数**：`ui.js` 2135 行，`handleAction` 269 行、`cityHTML` 241 行、`armyHTML` 200 行，约 483 处内联 HTML 拼接；`render.js` 的 `R.draw` 231 行。新功能必须同时改多个文件，是回归高发区。建议按 feature 拆子函数，不换框架。
3. **奇观双份状态**：`tile.wonder`（占格/3D）与 `city.wonders`（拥有/唯一/加成）靠完工逻辑同时写；建议收口成 `placeWonder(st, city, tile, wid)` 并在迁移里做一致性修复。
4. **3D 加载器三套同构**（chess/prop/wonder）且奇观一建成会加载全部 6 个模型（解压后约 8.6MB）；建议只加载已出现的奇观 ID，并给 `DecompressionStream` 缺失一个可见提示/降级。
5. **边界模糊**：`LC.Game` 约 213 个导出、`_internal` 25 项（AI 和 9 个测试脚本直接用）；建议把 AI 真正用到的少数内部函数升为正式 API。

**不必过度重构：** `game_parts → game.js` 链、单一 `st`、`LC` 命名空间与程序式 Canvas 渲染、`LC.Game` 的薄导出面都可保留；先做 1、2 两项收益最大。

## 下一步三件事

1. 用户手点 0.7.22 单文件：新 UI 壳/概览/地图模式栏、2D/3D 四模式切换与跟随、生产队列分配、同格合并、守军牌开关、大陆架、手机竖屏/横屏、标题/暂停菜单“山河旧事”；B-002/B-003 也可顺手确认。
2. **B-008 待拍板**：是给 AI 设兵力/经济上限，还是提高玩家/自动试玩扩军上限，或调整 ZoC/重甲移动？当前自动试玩 200 年仍通关失败，未改游戏规则。
3. 可选 M6（单行顶栏/全屏大页/合并纪事，需要改测试）；之后可继续扩写剧情人物线。0.7.16～0.7.22 已提交。

## 常用命令（Workdir = D:\game）

```powershell
# 规则核心（改 js/core/game_parts/*.js 后必须跑）
python tools\gen_game_js.py

# 3D 模块（改 map_demos/map3d_full.html 或生成器后）
python tools\gen_map3d_demo.py

# 奇观模型（改了 GLB 后）
python tools\gen_wonder_models_js.py

# 构建 / 打包
python tools\build_single.py
python tools\package_release.py 0.7.18

# 测试（Node 在 D:\deepseek\resources\runtime\primary-runtime\dependencies\node\bin\node.exe）
node tests\mechanics_test.js
python tests\run_ui_suite_060.py
python tests\e2e_wonders_0716.py
python tests\e2e_garrison_0718.py

# 模型导出（Blender）
& 'C:\Program Files\Blender Foundation\Blender 4.5\blender.exe' --background --factory-startup --python 3d_pieces_test\blender\export_wonders.py -- --game
```

测试会生成 `tests/edge-*` 临时目录；跑完清掉 `tests/edge-*` 和 `tests/__pycache__`。UI 测试打开的是 `D:\game\王冠与山河.html`（根目录单文件）。

## 文件所有权（当前）

- 奇观规则/UI/渲染/3D 接入：本轮会话（`session-827c350d`）
- 2D/3D 输入：`js/ui/mapview.js`、`render.js` 的 view2d、`gen_map3d_demo.py` 的 view3d
- 3D 场景/道具/战雾渲染：`map_demos/map3d_full.html`
- 建模/Blender：`3d_pieces_test/blender/*`、`3d_pieces_test/models/*`（奇观高模源在 `models/wonders_hires/`）
