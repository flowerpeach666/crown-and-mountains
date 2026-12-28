# CODE_MAP · 代码地图（改哪里看这里）

> 用于新会话快速定位；除非要改核心，不必通读 `game.js` 等大文件。改完任何 JS/CSS 记得重建单文件并跑测试（见 HANDOFF）。

## 0.7.27–0.7.31 新接口速查（2026-12-28，VERSION 0.7.31）
- 镇专精/保留底色（`js/core/game_parts/31_province.js`；升格入口在 `70_movement.js`；`99_finish_export.js` 导出）：`townSpecLevel(city)`（1/2 级）、`townSpecEffect(city)`（Lv.2：农本 粮+6/增长+45%；矿冶 折金 175%；商埠 折金 190%/增长-20%/城防-20%；军镇 城防+55%/年+4 人力）、`townSpecDesc(city)`、`cityRetainedSpecEffect(city)`（升格保留的专精底色：农本 粮+8%/增长+6%、矿冶 生产+8%、商埠 金+8%/城防-5%、军镇 城防+12%/城人力+15%）、`upgradeTownSpec(st, civ, cityId)`（人口≥4，60+人口×6 金）；`upgradeTown(st, civ, cityId, {keepSpec:true})` 价格 ×1.5，普通升格仍清空专精。
- AI 对等（`js/core/ai.js`）：`aiFleetTurn(st, civ, army)`（AI 港口+航海术造 1–2 艘战船并驶到敌港旁封锁；与玩家同规则：每港 -8%、上限 -24%，见 `30_war.js` 的 `fleetBlockadeInfo`）；`aiStances(st, civ)`（按邻接敌情自动切换稳守/反击/伏击与阵型；弱者稳守+方圆阵，强者反击/伏击）；`LC.AI` 导出 `stances/fleetTurn`。战争目标按局势（失原始首都→夺都；军力 < 对方 1.25 倍→索贡；否则拓土）；和约割城：`st.peaceOffers` 增加 `cedeCityId/cedeCityName`，`answerPeaceOffer` 应用 `cedeCity`，`overlays.showPeaceOffer` 显示割城。
- 后期国策（`js/core/content.js`）：`FOCUS_EXTRA_NODES`（g9,g10,m9,m10,c9,c10,e9,e10 终章 `minYear:101`；r4–r6/d4–d6/t4–t6 扩到 6 层；3 个节点 +1 政策卡槽：g10,c10,og3；6 个节点 `grantPolicy`：e10 reform_policy、r6 law_policy、d6 envoy_policy、t6 maritime_policy、og4 law_policy、ma4 maritime_policy）、`FOCUS_NEW_BRANCHES`（官制·铨选 og1–og4、海权·远洋 ma1–ma4，`minYear:81`）；`FOCUS_BY_ID` 54→79 节点、`FOCUS_BRANCHES` 7→9 分支；`focusState/startFocus` 支持 `minYear`（`50_admin.js`），`completeFocus` 支持 `grantPolicy`（`40_characters_diplomacy.js`）。
- 朝堂派系/继承危机（`js/core/game_parts/40_characters_diplomacy.js`，`00_core.js` 的 `getMods` 接入）：`FACTIONS/FACTION_ORDER/charFaction(ch)/factions(st,civ)/dominantFaction(st,civ)`（军功 military / 世家 gentry / 寒门 common；权重 ≥50% 占上风：军功 攻+3%/防+2%、世家 金+3%/生产+2%、寒门 科研+3%/文化+2%；同派好感 +0.25/年、别派 -0.35/年）；`crisis_succession`（国君≥50 岁且无储君，三选一，触发一次；事件表在 `80_events_victory_turn.js`）；朝堂页派系卡/大臣主张（`ui.js`）。
- 省级工程（`js/core/game_parts/31_province.js`）：`PROVINCE_PROJECTS`（water 省水利 70 金：全省粮+6%/增长+4%；silo 省仓 60 金：本省军粮分担+8%、全省腐败增长 -0.2/年）、`buildProvinceProject(st, civId, provId, pid)`；`20_cities_trade.js` 的 `cityYields` 接 water（粮 ×1.06、增长 +0.04），`31_province.js` 的省军粮/腐败接 silo（+0.08 / -0.2）。
- 事件链（`js/core/game_parts/80_events_victory_turn.js`）：`scholar_book` → `chain_scholar_2` 文脉之争 → `chain_scholar_3` 学统既立（事件表 `next/delay:2`）；`crisis_succession`。
- 版本/测试：`content.js` `VERSION: '0.7.31'`（标题/制作/开始页版本回退值同步）；`gen_game_js --check` 一致。`tests/rule_pack_0724_test.js`～`rule_pack_0731_test.js`（8 组）、`tests/e2e_rulepack_0724.py`；e2e 复核 `e2e_province_071`、`e2e_diplomacy_072`、`e2e_war061`、`e2e_culture_053`、`e2e_ui`（国策支线按钮断言改 9）。

## 0.7.23 玩法可读性 / 地形契合 / 七城 bot / 文案统一（2026-12-23～28）
- `js/ui/ui.js`：`U.charRole`（统一在岗显示，含 `governsProv` 总督）；`U._armyOpportunity`、`U.yearItems`、`U.yearAdvice`（至多 3 条）、`U.adviceButtonsHTML`、`U.showYearAdvice`；`renderTop` 顶栏「本年」chip（`advice-chip`/`advice-open`）；`renderOutliner` 顶部「本年要点」（`.ol-adv`）；`endTurnChecks` 改为 `return U.yearItems()`；`showEndTurnConfirm`/`jumpToCheck` 重写（先建议后其余、直达页/城/军、`religion` 滚到 `#cpRelig`）；`handleAction` 增 `advice-open`/`advice-jump`；朝堂/城市外放下拉用 `U.charRole`，总督任职时下拉加只读 `__provgovernor` 项；军团页组合收益卡加「地形契合」行与 `terrainHint`；征募卡加适性地形；`techActionText`（科技行写解锁与资源显形）；奇观/政策卡/未解锁编制按条件 `details.fold` 折叠；外交商贸按国 `details.civ-trade`；城市页引导卡标题「前 15 年」；`U.openTab` 为页跳转统一入口（`#tabs` 已无，旧 `data-tab` 仍可用）。
- `js/ui/overlays.js`：`manualTabsHTML/showManualShell/showManual`（治国手册三页签：guide/tutorial/rules，旧 `showGuide/showTutorial/showHelp` 共用壳与关闭逻辑 `closeHelp/closeManual`、`_manualFromStart`）；`showSummary` 末尾「下一年要点」；战前评估 `breakdownHTML` 增 `terrainFit` 行与全部乘数；`pvRow`/`multTxt`；战前差额模拟 `simRow/simGroup`（换主将/换编制/换阵型，`previewAttack` 第 6 参 formationId、第 7 参 opts）；开始页副标题改版本号、帮助文本按现 UI/规则改。
- `js/core/game_parts/30_war.js`：新增 `estimateArmyVariant(army, opts)`（副本，不改真实部队；opts: `leaderId` 含 null / `templateId`）。
- `js/core/game_parts/31_province.js`：新增 `TERRAIN_FIT_STATS/TERRAIN_FIT_UNITS/terrainFitShareOfComp/terrainFitInfo/terrainFitTemplate`；`powerDetail(st, army, mode, tileIdx, enemyComp, opts)` 接受 opts、乘入 `(1 + terrainFitPct)`、返回 `terrainFitPct/terrainFit`；此前已返回 `baseRaw/leader*Part/*Mult/weather*` 等。
- `js/core/game_parts/70_movement.js`：`detailForUI` 增 `terrainFitPct/terrainFit/baseRaw/leader*/supply*/orgMult/moraleMult/weather*/frontMult/fortMult/navyMult` 等；`previewAttack(st, civId, armyId, targetIdx, tacticId, formationId, opts)`：formationId 按野战主力阶段系数（`fm.atk[1]`/`fm.def[1]`）估算、opts 用副本重算攻城/野战。
- `js/core/game_parts/99_finish_export.js`：导出 `terrainFitInfo/terrainFitTemplate/terrainFitShareOfComp/TERRAIN_FIT_STATS/TERRAIN_FIT_UNITS`。
- `js/core/ai.js`：`aiCourt` 候选过滤加 `!c.governsProv`（官职/主将/令长/任务四处），一键委任不会把在任省总督调走。
- `js/core/content.js`：`VERSION: '0.7.23'`；另一会话重写事件/科技/国策等描述；本版更新 TUTORIAL/ONBOARD 过时文案（顶栏图标+更多菜单+抽屉、五纪元、生产队列按权重分摊、本年要点、前 15 年）。
- `js/ui/indie.js`：标题副标题「五国并立 · 二百年推演 · 一屏天下」，版本回退值 0.7.23。
- `css/ui-eu4.css`：新增 `.advice-chip`、`.ol-advice/.ol-adv`、`.advice-list/.advice-btn`、`.manual-tabs/.manual-tab`、`.sim-row/.sim-group`、`details.fold`、`.civ-group/.civ-trade`、`.strat-sum/.tb-strat-detail` 等样式。
- 生成/重建：改 `game_parts` 后 `python tools\gen_game_js.py` → `js/core/game.js`；改 UI/内容后 `python tools\build_single.py` → `王冠与山河.html`（0.7.23 未重新打 zip/快照）。
- 测试：`tests/mechanics_test.js` 新增 5 条地形契合断言（共 **506**）；`tests/play_074_victory.py`（vdom/vuni 七城策略：maxCities 7、无 maxDiv/hardCap、`hubRecruit:False`、`queueRecruit:True`、`coreFirst:True`）、`notes/b008_node_diag.js`（coreDone/coreCities/宣战记录/env）、`tests/b008_victory_200.js`；`tests/e2e_ui7.py`（史官记）、`tests/e2e_ux_055.py`（前 15 年）断言同步。差额模拟/治国手册未加独立 e2e，已由临时 CDP 探针验证。
- 已知：全量 38 套 UI 与 50 局平衡未在 0.7.23 重跑；地形契合同时作用于 AI，需补平衡验证。

## 0.7.22 新 UI / B-007 / 大陆架 / 移动适配 / 背景故事（2026-12-22）
- `css/ui-eu4.css`（新 UI 壳）、`css/ui-extra.css`（背景故事样式 + 手机适配）；`index.html`（SVG sprite、ui-eu4/ui-extra、map_modes.js/story.js、`#mapModes`/`#modeTag`/`#outliner`、跟随按钮、`#mapCtrls` 保留）。
- `js/ui/map_modes.js`（`LC.MapModes` 数据/配色/图例/`_selftest()`）；`ui.js`：模式栏/图例/`setMapMode`、`renderOutliner`、`goto-tab`、`map-mode`、`mapmodes-toggle`、`toggle-side`、`toggle-follow`、`city-sub`、`followArmy/_followAfterMove`，手机默认侧栏（≤860px）；`render.js`：2D 四模式、小地图随模式、`shelfColorFor`/`_shelfInfo`；`overlays.js`：`modal-top`。
- `map_demos/map3d_full.html` + `tools/gen_map3d_demo.py`：3D 模式覆盖层/资源 Sprite/军团环与棋子材质染色（需 `armyEntries/chessSpots.armyId`）、`LC.Map3D.setMapMode`、`_modeInfo/_modeDiag`、`followTile/_focusInfo`；`js/ui/map3d.js` 为生成物。
- `js/ui/story.js` + `indie.js`（标题/暂停菜单“山河旧事”入口与 `storyHtml`）。
- 测试：`e2e_ui_eu_layout_0722.py`、`e2e_mapmodes_0722.py`、`e2e_mapmodes3d_0722.py`、`e2e_story_0722.py`、`e2e_shelf_mobile_0722.py`；`e2e_fog_079.py` 阈值因新 UI 取样集调整到 65%+2。
- B-008：`tests/play_074_victory.py` 的 bot 修正与新增回归（以 notes/b008 报告为准）。

## 0.7.21 B-011 / B-012 / B-013（2026-12-21）
- `js/ui/ui.js`：`case 'toggle-3d'` 打开 3D 前对准 2D 视野中心（尊重 `_keepCam`）；`case 'toggle-garrison'`；军团页会合列表（同格优先，`mergeable`）。
- `js/core/game_parts/70_movement.js`：`mergeIntoHost`/`mergeArmies` 同格免费合并、相邻仍 1 行军力。
- `map_demos/map3d_full.html`（生成 `js/ui/map3d.js`）：`garrisonCardsOn`、`LC.Map3D.toggleGarrisonCards`、`_garrisonCardsOn`；animate 中圆牌显隐加开关条件。
- `index.html`：`#mapCtrls` 新增 `toggle-garrison` 按钮（仅 3D 显示）；`css/ui-v02.css` 末尾两条显示规则。
- 测试：`tests/e2e_3dfix_0721.py`（套件 33 套）；`mechanics_test.js` 同格/相邻合并断言（501）。

## 0.7.20 生产队列按项目分配（2026-12-21）
- `js/core/game_parts/50_admin.js`：新增 `pushQueueItem`（weight=1/progress=0）；7 处入队改用；`setQueueWeight` / `equalizeQueueWeights`（0～9）；`cancelQueue` 把进度退回 `prodStock`；`processCity` 改为按队列各项权重分产能、逐项记 `progress`、完工份额同年继续分给剩余项。
- `js/core/game_parts/99_finish_export.js`：导出 `setQueueWeight` / `equalizeQueueWeights`；`90_score_newgame.js`：旧档补队列项 `weight/progress`。
- `js/ui/ui.js`：城市页营造队列每行进度条/分配%/＋－/取消，标题“均分”；摘要与 action case（queue-weight-dec/inc、queue-equalize）。
- 测试：`tests/mechanics_test.js`（+11 条，共 498）；`tests/e2e_prodalloc_0720.py`（套件 32 套）。

## 0.7.19 拓荒队/工程队独立造型与标识（2026-12-21）
- 模型：`3d_pieces_test/blender/build_civilians.py`（复用 `build_chess.py`；main 加 `__main__` 保护）→ `assets/chess/settler.glb`、`engineer.glb`；`tools/gen_chess_models_js.py` 7 键 → `map_demos/chess_models.js`。
- `map_demos/map3d_full.html`：`CHESS_KEYS` 7 项；野战 `armyEntries` 带 `settler/engineer`，`chessSpots.kind` 选模板；头顶“垦/工”小徽 `unitLabelGroup`（`_unitLabelInfo()`）；`buildGarrisonCards` 圆牌主字（icon）按 mil/settlers/engineers 切换、混编加小徽，高度 +1.20。
- `tools/gen_map3d_demo.py`：`_chessInfo` 增 `kinds`。
- 测试：`e2e_civilians_0719.py`（套件 31 套）；`e2e_chess_077.py` 改为 7 模板。

## 0.7.18 城上守军圆牌（2026-12-21）
- `map_demos/map3d_full.html`：城内军团不再进入兵棋/低模展示，按城汇总到 `garrisonEntries`；`garrisonFaceTex`（canvas：国色外圈+金边+“兵”+队数，贴图旋转 90°）、`buildGarrisonCards`（`CylinderGeometry(0.38,0.38,0.11)` 有厚度的硬币，悬浮城上 1.55，billboard/浮動/选中放大）；`animate()` 每帧摆正圆牌；`_garrisonInfo()` 测试钩子。城外野战军团仍渲染兵棋/低模兵。
- `tools/gen_map3d_demo.py`：`__garrisonHit`（按距离与兵棋/地形比远近）+ `__tileFromEvent` 圆牌命中 + `view3d.pickMeta`（标记圆牌点击）；军团循环的迷雾注入锚点跟随 0.7.18 改动。
- `js/ui/mapview.js`：左键点击先读 `view.pickMeta`，圆牌点击带 `{garrison:true}` 调 `handleMapClick`。
- `js/ui/ui.js`：`handleMapClick(idx, opts)` 的圆牌分支直接选中城内第一支己方军团（优先非拓荒）并切军团页，不走移动/进攻；`U.refreshReach` 继续过滤未探明格。
- 测试：新增 `tests/e2e_garrison_0718.py`（取代 `e2e_3dmove_0717.py`）；`e2e_3dclick_0713.py`/`e2e_3dctl_0711.py` 改用圆牌选中；`e2e_chess_077.py` 把测试军移到野地继续测兵棋。未修：B-011（3D 按钮默认镜头）、B-012（同城拆分军团无同格合并）。

## 0.7.17 3D 点棋移动修复（2026-12-21）
- `tools/gen_map3d_demo.py` 的 `pick`（`__tileFromEvent`）：选中军团且 `LC.UI.reach[terTile]` 时地形目标优先；自己展示棋子压着的可达格按目标格；兵棋 GLB 不可用/加载中时按 `armyEntries` 的展示位屏幕段（`a.px/py/pz`）18px 吸附回真实格。
- `map_demos/map3d_full.html`：`armyEntries` 渲染时记 `a.px/py/pz`；测试钩子 `LC.Map3D._projTile(ti,dy)`、`LC.Map3D._armyInfo()`。
- `js/ui/ui.js`：`U.refreshReach` 过滤 `G.hasSeen` 为假的格（2D/3D 金边共用 `U.reach`）。
- 测试：`tests/e2e_3dmove_0717.py`（套件 30 套）。
- 已知未修：`B-011`（3D 按钮默认镜头不看自己都城）。

## 0.7.16 奇观选址占格（2026-12-21）
- 规则：`js/core/content.js` 的 `WONDERS[].site`（pyramid 荒漠/沙漠平原；gardens 草原/平原；great_wall 丘陵；library 草原/平原/丘陵；canal 邻 river；lighthouse 邻 coast/ocean）。
- `js/core/game_parts/50_admin.js`：`wonderTileReserved/wonderSiteOk/wonderSites/pickWonderSite`；`queueWonder(..., tile)` 可选第 5 参数；队列项带 `tile`；完工时 `tiles[tile].wonder = w.id` 并再校验选址；`wonderBuildable` 增加“城内要有合法空位”。
- 占格联动：`70_movement.js` 的 `buildRoad/buildImprovement` 拒绝奇观格/预约格；`ai.js` 为 AI 自动选合法格；`90_score_newgame.js` 的 `migrateState` 给旧档奇观补格（合法位→任意空领地格→城中心兜底）。
- UI：`js/ui/ui.js` 的 `startWonderPlacement/cancelWonderMode`，点“营造”进入选址模式（`U.wonderMode`），`handleMapClick` 顶部消费该模式；Esc/右键取消。`render.js` 画金框与占格徽记；`mapview.js` 3D 右键取消选址。
- 3D：`3d_pieces_test/models/wonders/*.glb`（降面游戏版 2.2万~2.8万面；高模在 `wonders_hires/`）；`tools/gen_wonder_models_js.py` 生成 `map_demos/wonder_models.js`（gzip+base64，`window.LCWonderModelsGz`）；`map3d_full.html` 的 `loadWonderModels/buildWonderGroup/attachWonderModels`（`DecompressionStream` 解压 → GLTFLoader.parse → 按 `tile.wonder` 摆到格上，`faction` 材质按国色）；`_wonderInfo()` 为测试钩子；`gen_map3d_demo.py` 的 `_sig` 加 `t.wonder`。
- 模型导出：`3d_pieces_test/blender/export_wonders.py`（`-- --game` 合并网格+transform_apply+Decimate 到 `GAME_TARGETS` 面数后写 `models/wonders`；不带 `--game` 写 `models/wonders_hires`）。
- 测试：`tests/e2e_wonders_0716.py`（进 UI 套件）；`tests/mechanics_test.js` 增 26 条选址/占格/预约/迁移断言。

## 0.7.15 MapView / 输入统一（2026-12-21）
- `js/ui/mapview.js`：`LC.MapView.register(name, view)` / `name()` / `view()` / `pick(clientX, clientY)`；window 捕获阶段的 pointerdown/move/up/cancel 唯一路由；2D/3D 共用 `LC.UI.handleMapClick`；同一时刻只激活当前视图。
- `js/ui/render.js`：`R.view2d`（surfaceHit / pick / down / move / up，clickSlop=4）；删掉 canvas click/mousedown 与 window mousemove/mouseup；保留 canvas wheel / contextmenu / mouseleave 与 minimap。
- `tools/gen_map3d_demo.py`：注册 `view3d`（clickSlop=16；surfaceHit = `document.elementFromPoint === host`；pick = `__tileFromEvent`；move = 悬停环/路径）；删掉 canvas pointerdown/move/up；`enableDamping` 原行也改 false（两处都 false）。
- `index.html`：`js/ui/mapview.js` 在 `render.js` 前加载（在 fog_assets 之后）。
- 测试：`tests/e2e_mapview_0715.py`（套件 28 套）；`tests/e2e_3dctl_0711.py` 进 3D 前设 `_focusTile` 聚焦军团。

## 0.7.14 B-001 修复（2026-12-21）
- `tools/gen_map3d_demo.py`：controls 块加 `controls.enableDamping = false`；`_hlInfo()` 增 `onTop`。
- `js/ui/ui.js`：handleMapClick 选中军团后点不可达已探明格 toast。
- `tests/e2e_3dclick_0713.py`（新，套件第 27 套）；`js/ui/map3d.js` 由生成器产出。

## 0.7.13 基线收口（2026-12-21）
- 新文档：`CURRENT.md`（当前状态）、`BUGS.md`（bug 台账）、`WORKFLOW.md`（会话/并行/验收规则）。
- 3D 道具：`map_demos/prop_models.js`（17 个地物 GLB base64 → `window.LCPropModels`；由 `tools/gen_prop_models_js.py` 生成，源在 `3d_pieces_test/models/props/*.glb`）；`map3d_full.html` 的 `loadPropModels/buildPropGroup` 摆放；`index.html` 在 map3d.js 前引 `prop_models.js`。
- 3D 交互修复（未提交 0.7.13）：`tools/gen_map3d_demo.py` 点击容错 16px、高亮 depthTest:false + renderOrder；`js/ui/render.js` 3D active 时停 2D 悬停；`css/style.css` `body.mode3d #hoverTip{display:none}`。
- `tools/package_release.py`：可玩版/完整包加入 `map_demos/`；可玩版加入 CURRENT/BUGS，完整包加入 WORKFLOW。
- 构建：`gen_game_js.py` → `gen_map3d_demo.py` → `build_single.py` → `package_release.py 0.7.13`。

## 顶层文件
| 路径 | 作用 |
|---|---|
| `index.html` | 页面骨架：`#topbar`、`#mapCanvas`、`#miniMap`（220×150）、`#mapCtrls`（＋/－/全图/资源）、`#tabs`、`#tabContent`、`#overlay`、`#toasts`、`#errlog`；脚本加载顺序：rng → content → map → game → chronicle → ai → ui → overlays → render → main |
| `css/style.css` | 全部样式：顶栏、侧栏、页签、`.char-block` 朝臣卡、`#miniMap`、模态、按钮等 |
| `js/core/rng.js` | 确定性随机（`LC.Rng`：`rand/randInt/chance/pick/shuffle/hashStr/randRange`） |
| `js/core/content.js` | 全部静态内容表（`LC.C`）与 `deriveTemplate`：TERRAIN、WEATHERS、WONDERS、TRAITS、OFFICES、TASKS、TOWN_SPECS、IMPROVEMENTS、BUILDINGS、TECHS、FOCUS_BRANCHES、FLAVOR_FOCUS、COUNTER、TACTICS、UNIT_TYPES（含 warship/transport）、FEATURES、EVENTS（59）、STAT_KEYS（martial/prowess/intrigue/stewardship/charisma）、`SCORE_FORMULA_TEXT`（分数说明单一来源） |
| `js/core/map.js` | `LC.Map`：六角坐标、`SIZES`（28×19 / 38×25 / 48×32 / **60×40 huge（0.4.4）**）、`generate`（`buildAttempt`、`applyNewTerrains`、`carvePasses`、`carveRivers`→河格/riverChains、`placeFords`、`riverCellFords`、`placeFeatures`、`analyzeMap`；山脊噪声按图幅归一化） |
| `js/core/game.js` | 规则核心生成物（约 4300 行，由 `game_parts` 拼装，**勿手改**）：详见下表；读档补齐走 `G.migrateState` |
| `js/core/game_parts/*.js` | 规则核心的 12 个分片（00_core / 10_strategic / 20_cities_trade / 30_war / 31_province / 40_characters_diplomacy / 50_admin / 60_battle / 70_movement / 80_events_victory_turn / 90_score_newgame / 99_finish_export），按文件名顺序拼进同一个 IIFE 闭包；改规则改这里 |
| `tools/gen_game_js.py` | 把 `game_parts/*.js` 拼成 `js/core/game.js`；`--check` 校验生成物与分片一致 |
| `js/core/chronicle.js` | `LC.Chronicle`：`rulerEulogy` 史评、`currentReview`、`onCivDestroyed`（写入 `st.epitaphs`、`st.ceremony`） |
| `js/core/ai.js` | AI：`aiChooseQueue`（含拓荒上限 5、争奇观 16%）、`aiCourt`（官职→军团→令长→朝臣任务）、`aiDiplomacy`（0.4.3 起宣战前 `warReachable` 检查）、`pathStep`/`armyPath`（0.4.3 己方城中心可通行、`maxStep` 绕行）、`reachFromCities`（城市出发陆军可达 BFS，流寇/海寇共用）、`spawnBandit`、`spawnPirate`（海寇舰队）、`bandits` |
| `js/ui/ui.js` | `LC.UI`：顶栏、八页签、地图点击、全部按钮 action/change、朝堂/军团/城市/国策/科技/外交/国史/纪事面板、结束本年确认、自捏君主、行军令等 |
| `js/ui/overlays.js` | 开始界面（地图尺度/自捏/国家卡）、玩法说明/指引、战前评估（`showAttackPreview/onAttackConfirm`）、战报（`showBattleResult`）、事件、岁末结算（`showSummary`，含 notices）、功业评定、亡国、国殇典礼、`checkStates` |
| `js/ui/render.js` | `LC.Render`：Canvas 相机（缩放/平移/`tileScreenPos`）、`draw`（地形底、斜纹+国界、细节、战略点徽记、改良、河流、道路桥、可达高亮、城市、军队、行军令虚线、小地图）、`drawMini`（离屏平滑）、`tileTip` |
| `js/ui/main.js` | 启动、存档（localStorage）、导出/导入、`loadStateObject`、URL 参数（autostart/loadauto） |
| `tools/build_single.py` | 把 CSS/JS 内联生成 `王冠与山河.html`（单文件） |
| `content_drafts/events_0.4.js` | 8 个事件草案（已并入 content.js，保留作存档） |
| `generated/images/` | 画风样张（image-da255a86 样张1 羊皮纸、image-99bb4614 样张2 暗色油画立体、image-0559c759 样张3 军事 UI） |

## game.js 关键函数索引
- 基础：`nid/getChar/getCiv/getCity/getArmy/getTemplate`、`makeChar/charStats`、`getRuler/getHeir/getCourtiers/getChildren`、`modsZero/addMods/getMods`。
- 人物成长（0.4）：`customRulerInfo/applyCustomRuler`、`gainCharXp`、`trainChar`、`talentChance`、`seekTalent`、`gainArmyXp`；年增长在 `processCharacters`。
- 经济：`cityYields`（含天气/人口文教加成/奇观加成由 getMods）、`civIncome`、`processCity`、`processEconomy`、`taskYield`、`townConv`、`cityHasCoast`。
- 建筑/生产：`queueBuilding/queueDivision/queueSettler/queueEngineer/queueShip/queueTransport/queueWonder`、`wonderBuildable`、`completeProduction`、`spawnFleetShip`、`spawnDivisionAt`、`cancelQueue`。
- 国策/科技：`startFocus/focusState/completeFocus`、`flavorUnlocked/activeFlavorBranch/flavorBranchesFor/checkFlavorUnlocks`（风味国策，FLAVOR_FOCUS 也进 `C.FOCUS_BY_ID`）、`startResearch/completeTech/allocateResearch`。
- 外交/事件：`declareWar/sendGift/tryPeace/setPeace/isWar`、`marriageTie`、`resolveEventChoice`、`eventText`、`choiceChance`、`applyEffects`。
- 战斗/军团：`powerDetail`（base/modPart/leaderPart(武略+勇武+特质)/cavMult/riverMult/flankMult/levelPct/counterAvg；天气与奇观在此或 getMods 生效）、`armyPower`、`previewAttack`、`autoTactic`、`fieldBattle`、`assaultCity`、`captureCity`、`destroyCiv`、`retreatArmy`、`captureLeader`。
- 移动/水师：`tileAllowed(st,civId,t,fleet)`、`stepMoveCost(st,from,to,civId,fleet)`、`findPath`（`opts.maxStep` 单步上限、`opts.assumeWar` 宣战前把他国领土视为可通行）、`reachableTiles`、`moveArmy`、`mergeArmies/mergeIntoHost`、`embarkArmy/disembarkFleet/fleetCapacity`、`processMoveOrders(st, onlyId)`（预设行军令，endTurn 重置 MP 后执行；设置时可只推进该军）。
- 城市/镇：`canFoundCity(st,civId,tileIdx,opts)`、`foundCity(st,civ,army,opts)`、`createCity`、`claimTiles`、`specializeTown/upgradeTown`。
- 回合/结算：`endTurn`（顺序：各经济→人物→resetMP→processMoveOrders→AI.run→AI.bandits→checkFlavorUnlocks→事件→turn++/year++→weather=rollWeather→resetMP→finished）、`rollWeather`、`score/evaluate`、`newGame`、`beginGame`。
- 0.4.3 计分/金去处：`civIncome` 军饷超 20 队每队 +0.8%（封顶 ×2，返回 `upkeepMult`/`fieldDivs`）；`processEconomy` 国库 >800 岁末赏赉，超出部分每 100 金折 1 威望；`score` 城市前 3 城 8/城之后 4/城、科技 6、国策 5、奇观 30、威望 0.9、文化 4×√存量、金 0.005。
- 0.4.4：`ALL_UNIT_ORDER`/`compOf`/`addComp`/`powerDetail` 纳入 warship/transport（海战战力不再 0）；`embarkArmy` 拓荒队占 1 运输位（`cargo.settler`）、`disembarkFleet` 生成拓荒队；`improvementAllowed(tile, impId)` 支持 `imp.feature`（5 种特殊资源改良：冶铁场/军马场/盐井/官仓/书院）；`applyCustomRuler` 重排君后/子女年龄；`resolveSize` 上限 72×48。
- `LC.Game._internal` 暴露测试用的内部函数（`newArmy/processEconomy/destroyCiv/removeChar` 等）。

## 工程维护（2026-12-19）
- git 基线已启用（`main` 分支）；`.gitignore` 排除 `backups/`、各类 `shots/`、`generated/` 与 `王冠与山河*.html/.zip` 发布产物。
- 规则核心拆分：`js/core/game_parts/*.js`（12 片）→ `python tools/gen_game_js.py` → `js/core/game.js`；构建/测试/页面仍加载 `game.js`。改规则勿手改 `game.js`，改分片后重跑生成器（可 `python tools/gen_game_js.py --check` 校验）。
- UI 局部刷新：`U.render` 顶栏/页签/面板分别缓存 HTML 串，未变不重写 DOM（`U._topHtmlCache/_tabsHtmlCache/_tabHtmlCache`）；`resetForNewGame` 清缓存。
- 渲染内缓存：`civIncome` 先算一次 `getMods` 传给各城 `cityYields(…, modsOverride)`；`armySupplyInfo` 单遍扫 `st.cities` 按归属过滤。

## 0.7.12 3D 真迷雾/操作反馈（2026-12-20）
- `tools/gen_map3d_demo.py`：键位（LEFT=PAN、RIGHT=-1、window 捕获 Shift/Alt→ROTATE）；`__tileFromEvent` 兵棋 18px 屏幕吸附；`__hlGroup/__selRing/__pathLine` 可达格高亮/选中环/悬停路径 + `_hlInfo/_updatePath`；19 处构建循环注入 `__tileSeen` 跳过；主地形循环未探明 → 羊皮纸浮雕（`hexLin('#e3d8bd')`+`gridEdges`）；fog 只剩贴地形暖灰薄罩；`body.mode3d` 加/去。
- `css/style.css`：`body.mode3d #selHint/#mapLegend/#hoverTip{pointer-events:none}`、`body.mode3d #guideCard{display:none!important}`。
- `js/ui/render.js`：`FOG_STAMP_SIZE` 放大、装饰数量减、`pick(arr,minD)` 最小间距、旗幡 box 8.4S。
- 测试：`tests/e2e_3dctl_0711.py`（24 项，重写）；`tests/play_3d_0712.py`（只用 3D 真实鼠标玩 15 回合）。

## 0.7.11 3D 操作/3D 雾 + 2D 迷雾图章（2026-12-20）
- `tools/gen_map3d_demo.py`：注入 OrbitControls 键位（LEFT=PAN/RIGHT=ROTATE/MIDDLE=DOLLY、touches、screenSpacePanning）；重写 fog 注入（`__fTri/__fMeshFrom`，未探明羊皮纸贴图 0.98 @`__fMaxY+2.4`、已探明无视野暖灰 0.42、`_fogInfo.top`）；`_focusTile/_focusZoom` 聚焦块；生成 `js/ui/map3d.js`。
- `js/ui/render.js`：`auto3DCheck()`（在 `animateCam` 收尾与 `R.zoomAt` 调用；`R._noAuto3D` 2.2 复位；写 `LC.Map3D._focusTile/_focusZoom`）；迷雾装饰换图章（`fogStampImg/fogStamp/fogFlag`，`FOG.stamps` 缓存，`FOG_STAMP_SIZE`，`FOG_BANNERS`）；未探明边缘 blur 墨晕（halo Path2D）。
- `tools/make_fog_stamps.py`（AI 源图 → `assets/fog/stamps/*.jpg` + meta.json，含旗面文字区 tc/tf）、`tools/gen_fog_assets.py`（嵌入 stamps/meta，380KB）。
- `tests/e2e_3dctl_0711.py`（14 项）入 `run_ui_suite_060.py`（26 套）。

## 0.7.10 引导卡/地图按钮层级（2026-12-20）
- `css/ui-v02.css`、`css/style.css`：`#mapCtrls` z-index 4→65（高于 `#guideCard` z60）。
- `css/guide.css`：`#guideCard` max-height `calc(100vh - 24px)`、`.guide-card` `max-height:100%; overflow-y:auto`、`@media (max-height:640px)` 引导卡 `left:78px` 限宽。
- `tests/e2e_3dbtn_0710.py`（矮窗口 3D 按钮可点可进 3D；3 尺寸 × 7 项）；`tests/run_ui_suite_060.py` 25 套。

## 0.7.9 迷雾（2026-12-20）
- `js/ui/render.js`：`drawFogAtmosphere(ctx, st, S, pcivF)`（画在 R.draw 末尾、世界变换 restore 前）：未探明=羊皮纸 pattern + 淡格线 + 装饰（`fogDecoEnsure`/`fogFlag`/`fogCompass`/`fogShip`/`fogMtn`/`fogTrees`/`fogWaves`，位置按 `st.seed` 确定性）；已探明无视野= saturation 去饱和 + 暖褐罩 + 纸纹；视野边缘=半透明纸罩软边；`R._fogDebug()` 测试接口；`R.drawMini` 三档迷雾（未探明纸色、褪色降饱和蒙纸、隐藏未探明城点）。旧黑雾块已删（仅留 `var pcivF`）。
- `js/ui/fog_assets.js`（生成物，52KB：`window.LCFogAssets.parchment` base64，~39KB JPEG）+ `assets/fog/parchment.jpg`（768²，无缝，暖象牙）。
- 工具：`tools/make_fog_parchment.py`（接缝羽化 + 提对比 + 压暗，源 `generated/images/image-1ceaa42e.png`）；`tools/gen_fog_assets.py`（嵌 base64）。
- `index.html`：render.js 前加 `<script src="js/ui/fog_assets.js"></script>`（提交时只暂存本行，不提交另一会话的 prop_models 行）。
- 测试：`tests/e2e_fog_079.py`（14 项）；`tests/run_ui_suite_060.py` 加第 24 套。截图 `shots/fog_start.png` / `fog_explored.png` / `fog_explored_zoom.png`。
- 未做：`map3d.js` 的 `__fMesh` 3D 雾仍为黑色（等道具模型那边落定后同步）。

## 0.7.8 地图尺度（2026-12-20）
- `js/core/map.js`：`SIZES`（standard 66×43 / large 99×65 / xlarge 198×129 / earth 预留）、`resolveSize`（上限 512×512，预留/未知键退回标准）、`EARTH_PORT`/`setEarthProvider`/`generateEarth`、`generate()` 的 earth 分支，导出 `LC.Map.EARTH_PORT / setEarthProvider / generateEarth`；`carveRivers` 的河阈值改为按标准图边长倍率次线性缩放（`7×lin^0.75` / `35×lin^0.5`，`lin=sqrt(n/2838)`）。
- `js/core/game_parts/90_score_newgame.js`：`siteScore` 只算半径 2 的 19 格（格号升序累加）。
- `js/ui/overlays.js`：开局界面尺度按钮渲染（预留槽为禁用按钮 + 提示）；`js/ui/ui.js`：`set-size` 拒绝预留/未知尺寸并 toast。
- 测试：`mechanics_test.js` 尺寸/端口断言（457 项）；`e2e_ui4.py` 尺寸按钮与 198×129/99×65/66×43 断言；`e2e_map063.py` 改 large 99×65；`map_probe.js`/`map_probe_063.js`/`probe_3d_fog_perf.py`/`diag_ai_wars.js`/`playthrough_0.4.js` 同步。

## 0.7.7 3D 兵棋修复（2026-12-20）
- 源：`map_demos/map3d_full.html`（兵棋加载/回退/错开/chessTile/重建逻辑）→ `python tools/gen_map3d_demo.py` → `js/ui/map3d.js`；拾取块与测试接口在 `tools/gen_map3d_demo.py`（`__tileFromEvent` 兵棋 raycast、`LC.Map3D._pickAt`、`LC.Map3D._chessInfo`）。
- 关键函数：`loadChessModels(cb)`（失败回调/重试）、`buildChessGroup()`（`userData.chessTile`、`chessActive`）、`attachChessModels()`、`pickArmyDisplayTile(tileIdx, used)`、armyEntries 渲染 IIFE（同格环形偏移）、`animate()` 的 `__armyLod`（旧版回退显隐）。
- 测试：`tests/e2e_chess_077.py`（22 项）加入 `tests/run_ui_suite_060.py`（23 套）；`tests/e2e_feel_076.py`、`tests/e2e_map063.py`。
- 新增入库资源：`assets/chess/{pawn,knight,bishop,rook,king}.glb`、`map_demos/chess_models.js`、`map_demos/vendor/GLTFLoader.js`、`tools/gen_chess_models_js.py`、`map_demos/map3d_full.html`、`map_demos/README_MAP_DEMOS.md`。

## 0.7.6 手感包（2026-12-20）
- `css/feel.css`（新增，index.html 引入）：按压态、弹窗/页签动效、`.float-num` 浮字、`.tip-pv` 悬停预览、`.skip-sum`、减弱动效。
- `js/ui/render.js`：`R.tileFromPixel`（容差 1.28S）、`R.isActionableTile`、`R.pickTile`（点击/15px 吸附）、`computeHoverPreview`/`clearHoverPreview`（提示+路径），`R.zoomAtSmooth/zoomBySmooth/resetViewSmooth/centerOnBaseSmooth/centerOnTileSmooth`、`startInertia`/`animateCam`/`nowMs`（相机平滑与拖拽惯性），`R.draw` 增加悬停路径段。
- `js/ui/ui.js`：`U.TAB_LIST`/`U.skipSummary`/`U.sfx`/`floatSpan`；`renderTop` 浮字与音效开关按钮、`feel-pulse` endTurn；`render` 页签淡入；`handleAction` 增 `toggle-sfx`、平滑缩放、`pick-city`/`army-select` 居中、`tab` 淡入标记；`handleMapClick` 音效；`endTurn` 快照差值 + `afterYearSummary` + `sfxForLog`；`init` keydown（Space/Enter/1-9/Esc）；`handleChange` skip-summary。
- `js/ui/overlays.js`：`showSummary` 加「不再提示岁末摘要」、`onSummaryContinue` 设浮字并播确认音、`showEvent/showEraChoice/showFinal/onAttackConfirm` 音效。
- `js/ui/indie.js`：`CrownAudio.sfx` 增 `move/battle/capture/war/event/victory/error/coin`。
- `js/ui/map3d.js`（就地补丁）& `tools/gen_map3d_demo.py`：`__tileFromEvent` 落空时 22px 屏幕吸附。**勿直接 `git checkout` map3d.js**：含用户并行的国际象棋兵棋 GLB 代码（由 map3d_full.html + gen_map3d_demo.py 生成）。
- 测试：`tests/e2e_feel_076.py`（17 项，端口 9433，profile `tests/edge-feel-076`），`tests/run_ui_suite_060.py` 增至 22 套。

## 0.7.5 AI 强化 / 经济胜利 40% / 军事 bot v3（2026-12-20）
- 平衡：`content.js` `AI_BASE_MODS`（14% 金/产/科研 + 粮/增长/人力/军工）、新增 `AI_ERA_SCALE` 并导出；`00_core.js` `getMods` 对非玩家国按 `st.year` 叠时代档；`80_events_victory_turn.js` `processEraTurn` 增 AI 时代评定（`civ.eraDone`，只取正面）；`50_admin.js` `processEconomy` 增 AI 威望漂移 `(0.25+0.10*era)*max(1,城数)`；`ai.js` 扩城 5→6、概率系数 0.36→0.40、奇观概率 0.16→0.24、`LC.AI.armyTurn` 导出。
- 经济胜利：`content.js` `ECONOMIC_VICTORY.sharePct = 40`；`content.js`/`overlays.js` 文案同步（≥40%）。
- 测试：`mechanics_test.js` 第 41 节（AI 强化 5 项）；`tests/play_074_victory.py` 军事 bot v3（`botStepToward/botAttackBest/botPickTarget/allInMilitary`；`maxDiv 26`、`minDivToWar 12`、`attackThreshold 0.62`；DBG074 调试）；结果 `tests/play_victory_075_results.json`（强 AI 档 5 局）、`tests/play_victory_075b_results.json`（中等 AI 档 V4/V5）、`_tmp_v4.json`。

## 0.7.4 胜利结算修复 / 门槛调整（2026-12-20）
- 结算：`80_events_victory_turn.js` `checkVictory` 按 `C.VICTORY_ORDER` 把 `newly` 全部 push 进 `victoryQueue`；`ui.js` `continue-sandbox` 后 `U.checkStates()`。
- 门槛：`content.js` `ECONOMIC_VICTORY = { sharePct:45, holdYears:5, minSurplus:8, minRoutes:4, minYear:81 }`、`CULTURE_VICTORY = { cityPct:60, sharePct:25, holdYears:5, minWonders:2, minYear:81 }` 及 VICTORY_TYPES 描述；`20_cities_trade.js` `economicConditionsMet` 增 routes/minYear；`00_core.js` `cultureConditionsMet / updateCultureState` 增 share/minYear；`ui.js` 文化卡/商贸卡文案、顺差档位 `[0,2,5,8,10,20]`；`overlays.js` 帮助文案。
- 附：`ai.js` `LC.AI.armyTurn = aiArmyTurn`（测试脚本复用的 AI 行军接口）。
- 测试：`mechanics_test.js` 第 40 节 + 第 27/28/39 节年份调整；`e2e_culture_053.py`/`e2e_trade_052.py` 构造年份改 120；新 `tests/play_074_victory.py`（5 种胜利全力冲刺，结果 `tests/play_victory_074_results.json`）。

## 0.7.3 后期内容 / 胜利可达 / 省制显性化（2026-12-20）
- 科技：`content.js` `TECHS` 增 8 项 `era:5`（`papermoney/astronomy/cannon/standing_army/agronomy/code_law/porcelain/medicine`）；成本倍率 `t.era===5 ? 15.0`；`ERA_NAMES[5]`；`ui.js` `techHTML` 纪元循环 1..5。
- 国策：`content.js` `FOCUS_BRANCHES` 增 `g8/m8/c8/e8`（tier 8，12 年）与 `r3/d3/t3`（tier 3，6 年）；`FOCUS_TIER_COSTS[8] = 12`。
- 奢侈品：`content.js` `RESOURCES` 增 `silk/tea/wine`（`kind:'luxury'`）、`RESOURCE_ORDER` 7 项、`RESOURCE_INIT` 初始 4；`10_strategic.js` `strategicProduction` 城市基础产出各 0.2、`sources/out/use/short` 动态按 `RESOURCE_ORDER` 初始化、`settleStrategic` 日志加三项。
- 商贸加强：`20_cities_trade.js` `tradeInfo` 金系数 0.24、`tradeWillingness` 同步；`tradePower` 公式上调；`setEconomicRule` 份额下限 40；`content.js` `ECONOMIC_VICTORY.sharePct = 45`；`ui.js` 份额循环 40→60。
- 文化传播：`00_core.js` `cultureSpreadTable / cultureSummary(acceptCities/acceptPct/cultureCities) / cultureConditionsMet / cultureHoldReady / updateCultureState`；`CULTURE_VICTORY = { cityPct:60, holdYears:5, minWonders:2 }`；`99_finish_export.js` 导出 `cultureSpreadTable/cultureConditionsMet/cultureHoldReady`；`ui.js` 国策页文化卡显示认可率与传播规则；`overlays.js`、`content.js` 帮助/教程文案更新。
- 省制页签：`ui.js` `tabs` 增 `['prov','省份']`、`renderTabBody` `case 'prov'`、新增 `U.provHTML`（总督/税率/军粮/肃贪/并省/拆省/查看省城）；`e2e_late_073.py` 覆盖；e2e_ui2/3/6/7 页签/节点数断言改为 9。
- AI 开战：`ai.js` 年代权重 0.85/1.4/2.0、距离 10、军力门槛 0.92×+2、概率 0.11。
- 测试：`mechanics_test.js` 第 39 节 + 调整旧断言；`tests/play_0.7.3_ui_results.json`。

## 0.7.1 省制 / 0.7.2 外交与大战（2026-12-20）
- 省制：`game_parts/31_province.js`（`ensureProvinceState / getProvince / provinceOfCity / provinceGovernor / provinceEffective / provinceDetail / processProvinces / setProvinceGovernor / setProvinceTax / setProvinceGrain / cleanProvinceCorruption / queueProvinceDivision / mergeProvinces / splitProvince / provinceListOfCiv`；`newProvinceObject` 字段 `governorId/development/adminLevel/corruption/unrest/taxRate/grainRatio`）；`20_cities_trade.js` 的 `cityYields` 乘省修正、省军粮覆盖；`80_events_victory_turn.js` `endTurn` 调 `processProvinces`；`40_characters_diplomacy.js` `assignChar` 支持 `type:'province'`、`unassignChar` 清 `ch.governsProv`；`ai.js` `aiCourt` 外放闲臣为省总督、`run` 内肃贪与减税；`ui.js` `cityHTML` 的「省 · 地方大政」卡 + `data-change`（`prov-view/prov-governor/prov-tax/prov-grain/prov-recruit/prov-merge`）与 `data-action`（`prov-anti-corrupt/prov-split`）；`99_finish_export.js` 导出全部省接口。
- 外交/大战：`40_characters_diplomacy.js` 的 `relationTier / ensureAllianceState / areAllies / allianceWillingness / formAlliance / breakAlliance`（在 `isWar` 前）、`declareWar` 的共同防御与盟友限制；`game_parts/42_worldwar.js`（`WORLD_WAR_YEAR / ensureWorldWarState / pushCivSpirit / giveRulerTrait / checkWorldWar / processWorldWar`）；`80_events_victory_turn.js` `endTurn` 调 `processWorldWar` + `checkWorldWar`；`content.js` 固定词条 `sp_ww_winner / sp_ww_loser / mt_ww_winner / mt_ww_loser`、`AI_FIXED_SPIRITS`、`AI_BASE_MODS`，`rollEraChoice` 过滤 `fixed`；`00_core.js` `getMods` 对非玩家国加 AI 固定精神与基础修正；`ui.js` 顶栏大战 chip、外交页「结盟/解除同盟」按钮与 `relLabel` 新等级、`form-alliance/break-alliance` action；`overlays.js` 世界大战弹窗文案；`game_parts/90_score_newgame.js` `civ.allies`、migrateState 补 `allies`。
- 测试：`mechanics_test.js` 第 37 节（省制）、第 38 节（外交/同盟/共同防御/世界大战/AI 固定）；`e2e_province_071.py`、`e2e_diplomacy_072.py`（已进 `run_ui_suite_060.py`，20 套）；真实 UI 试玩 `tests/play_073_ui.py`（10 局并行，200 年）+ `tests/run_play_parallel.py`。

## 0.7.0 时代系统（2026-12-20）
- `content.js`：`ERA_LENGTH/ERA_COUNT`、`ERA_STAGES`（5 时代，各 40 年）、`ERA_MONARCH_TRAITS`（20 条，注册进 `TRAITS` 供显示/生效但不进随机池）、`ERA_SPIRITS`（20 条，7 负带 `counter`/`flip`）、`ERA_SPIRIT_BY_ID`、`ERA_CRISES`（10 个危机事件，`crisis:true`，并进 `EVENTS`）、`MAX_TURNS=200`；科技原始成本 ×1.35（`TECHS.forEach` 内 era 倍率前已乘）。
- `game_parts/80_events_victory_turn.js`：`eraIndexForYear/advanceEra/eraState`（纯时间）、`ensureEraState/processEraTurn/rollEraChoice/eraChoiceInfo/resolveEraChoice/resolveSpiritsByFocus`；`endTurn` 在 `turn/year++` 后调 `processEraTurn`；`maybeEvent` 过滤 `crisis`；`resolveEraChoice` 上限 4 条（`shift` 最旧）。
- `game_parts/40_characters_diplomacy.js`：`completeFocus` 末尾调 `resolveSpiritsByFocus`（完成 `counter` 国策 → 负面消解并转 `flip`）。
- `game_parts/00_core.js`：`getMods` 末尾累加 `civ.spirits`。
- `game_parts/90_score_newgame.js`：`newGame` 初始化 `eraChoices/pendingEraChoice/crisisDone`、`civ.spirits`；`migrateState` 补默认。
- `ai.js`：宣战年代分层改 ≤50 / ≤120 / 之后。
- `ui.js`：`focusHTML` 显示国家精神；`handleAction` 的 `era-pick/era-confirm`；`overlays.js`：`checkStates` 命中 `pendingEraChoice` → `showEraChoice`（6 张卡选择，`data-action="era-pick"` + `era-confirm`）。
- 测试：`tests/e2e_era_063.py`（已进 `run_ui_suite_060.py`，18 套）；`tests/mechanics_test.js` 第 36 节；`tests/playthrough_0.5_strategies.js` 每回合自动结算 `pendingEraChoice`；`tests/suite_50.js` timeout 900s、文案 201 年。

## 新手引导（0.6.3-fix）
- 数据：`js/core/content.js` 的 `ONBOARD`（12 步：欢迎 + 建建筑 + 选科研 + 推国策 + 征募 + 选军团 + 移动 + 调军粮比例 + 结束本年 + 外交 + 存档 + 完成；`manual:true` 的步带按钮，其余按状态自动判定）；`TUTORIAL` 14 节文字教程保留作手册。
- 引擎：`js/ui/ui.js` 的 `U.guideTick / U.guideInitBase / U.guideStepDone / U.guideState`（`U.render()` 末尾调用）；动作：`guide-next` / `guide-skip` / `guide-replay`；状态存 `st.onboard = {step, done, skipped}`（`newGame` 初始化；`migrateState` 旧档默认 done+skipped）。
- UI：`index.html` 的 `#guideCard` + `css/guide.css`（提示卡 + `.guide-hl` 脉冲高亮）；入口：新局自动出现、「指引」弹窗「开始步进引导」重看；测试：`tests/e2e_onboard_063.py`。

## UI 关键定位（ui.js）
- 顶部渲染/页签：`U.render`（顶栏含 天时、水师）、`U.tabHTML` 或按 tab 分支；`#tabContent`。
- 面板：`U.cityHTML`（含镇面板/水师卡/工程队/征募/世界奇观/建筑/地方治理）、`U.focusHTML`+`U.focusSvg`（常规 4 支 + 已解锁风味支线 + 条件提示）、`U.armyHTML`（军团成长、预设行军令、水师/工程队/拓荒队分支、登船/登陆/会合）、`U.courtHTML`（国君卡、官职、朝臣任务、察举求贤卡、朝臣卡 `.char-row.char-block`、战俘）、`U.techHTML`、`U.diploHTML`（关系显示 1 位小数、联姻/赠礼/宣战/议和）、`U.annalsHTML`、`U.logHTML`。
- 交互：`U.handleMapClick`（选军/可达移动/红格→战前评估/行军令选目标立即前进）、`U.handleAction`（全部 data-action 的 switch）、`U.handleChange`（授职/研究/编制/国君成长等）。
- 回合流程：`U.endTurnChecks`（国策、科研、余行动力军团、空闲城市、可培养人才）、`U.showEndTurnConfirm`、`U.jumpToCheck`、`U.endTurn`。
- 自捏君主：`U.showCustomRuler`、`U.updateCustomSum`、action `custom-ruler/custom-start/custom-cancel`。
- 其他：`U.showGuide`/`U.showHelp` 在 overlays.js；`U.showAttackPreview` 等也在 overlays.js。

- 0.5.0 战争/微操：`FIELD_STAGES` + `fieldBattleInit/DoStage/Conclude`（自动 `fieldBattle` 保留）+ `beginPlayerFieldBattle/playerFieldBattleNext/fieldBattleRetreat`（交互野战）；`C.FORMATIONS/FORMATION_BY_ID`（锋矢/方圆/鹤翼）；`declareWar` 停战冷却/威望稳定代价/warAlerts；`setPeace` 写 truceUntil/lastPeaceYear；`answerPeaceOffer`、`demandTribute/answerTribute`；`warThreats`；`emergencyLevy`；`LC.AI.courtFor`（aiCourt 导出，一键委任）；`endTurn` 预骰 `nextWeather`；`buildBridge` 分级（10/25 金 + 营造术、耗 mp）与 `stepMoveCost` 航海涉渡大河。UI：overlays 的 `showWarAlert/showPeaceOffer/showTributeDemand/showBattleStage/onBattleOrder/finishBattle`、`pendingFormation/battleSession`；ui 的 `attack-form/battle-order/war-levy/war-diplo/peace-*/tribute-*/auto-assign` action 与顶栏「明年」天时。
- 0.5.1 胜利/时代：`C.VICTORY_TYPES`/`VICTORY_ORDER`、`C.ERA_STAGES`；`st.originalCapitals/victories/victoryQueue/eraStage/eraEvents/autoEndDone/wonderGoals`；`checkVictory(st, atEnd)`（一统/统治/120 年高分＋`registerVictoryCheck` 接口）、`advanceEra`、`eraState`、`noteWonderLost/checkWonderGoals/activeWonderGoals`；`chronicle.js` 的 `endSummary`；overlays 的 `checkStates/showEraEvent/showFinal(title, victoryType)`；顶栏时代/下一目标/奇观目标；10 个 `late_*` 事件与科技/国策成本曲线。
- 0.5.2 商贸：`ensureTrade/tradeInfo/worldTrade/tradeSummary/tradeWillingness/signTradePair/proposeTrade/cancelTrade/setTariff/setEmbargo/tradeDump/tradeMonopoly/economicRule/setEconomicRule/updateTradeState/aiTrade`；`C.ECONOMIC_VICTORY`；`st.economicRule`；`civ.tradeAgreements/tradeTariffs/tradeEmbargo/tradeDump/tradeMonopoly/tradeVictoryHold`；贸易金在 `civIncome` 计入；AI 贸易在 `ai.js` 回合循环调用 `G.aiTrade`；外交页 `U.diploHTML` 商贸面板与 `trade-*` action。
- 0.5.3 文化：`C.POLICY_CARDS/POLICY_BY_ID/OPENING_TRAITS/OPENING_BY_ID/QUALITY_NAMES/CULTURE_VICTORY/FOCUS_RUSH_COST`；`rushFocus/policySlots/buyPolicy/togglePolicy/rollOpeningTraits/cultureInfluence/worldCulture/cultureSummary/updateCultureState`；`civ.policyOwned/policies/openingTraits/openingTraitRoll/cultureEarned/cultureVictoryHold`；`getMods` 加政策卡与天命词条；`eventEligible` 的 `rulerTrait/openingTrait`；8 个 `trait_*` 事件；国策树 7 层+3 支线+互斥；国策页文化/政策卡/词条/文化加速 UI。
- 0.5.4 伟人/宗教：`C.GREAT_PEOPLE/GREAT` 特质、`C.RELIGIONS/RELIGION_IDS`；`checkGreatPeople/awardGreatPerson/useGreatAbility/chooseReligion/buyFavor/sendMission/aiReligion`；`civ.greatPeople/greatMilestones/battleWins/religion/faith/favorUntil`；`getMods` 加伟人特质、教派常驻与神眷；`civIncome.faith` 与神庙、同教商路 +10%；朝堂伟人卡/能力按钮、国策页信仰教派卡。
- 0.5.5 收尾/UX：`tutorialTasks/checkTutorial`、`st.tutorialReward`；城市页任务卡；顶栏 `U.topMore` + `top-more` 折叠（`.tb-more`）；文化/信仰提示、地块 `TERRAIN_COMBAT_NOTE`；`overlays.showHelp` 补全 0.5.1～0.5.4 内容。
- UI v0.2：`css/ui-v02.css`（tokens/ornaments/ui-kit/game_skin_block/indie_feel 拼装）；`js/ui/indie.js`（主菜单/过场/设置/暂停/合成音效）；`index.html` 的 `#appFrame`、`#mapWrap .map-frame`；`js/ui/ui.js` 分组顶栏与 `cp-*` 城市头；`js/ui/main.js` 先走主菜单；`tools/build_single.py` 多样式内联；`tests/cdp.py` 自动过主菜单/过场；备份 `ui_design_system/backup_before_v02/`；验收 `UI_v0.2接入与验收记录.md`。
- 0.5.0-fix3：`sendGift` 双边加关系；`completeProduction` 奇观先建成者独占并取消他城队列/退预付款；`applyLossesR` 按整队扣战损（内部导出供测试）；`content.js` 新增 `desert_plains`、牧场改 +1 生产、镇专精数值；`map.js` 沙漠平原生成、`carvePasses` 区域连通优化、牧马地不落沙漠；`cityDefense` 纳入军镇/商埠修正；UI 水师分列战船/运输船、图例与沙漠平原细节；`render.js` 水师标记按编成分「舰/运/师」。

## 测试与命令
- 机制：`tests/mechanics_test.js`（当前 386 项，第 35 节为存档迁移；含 section 14 战争与地图、15/16 镇/任务/联姻、17 自捏/成长/求贤/文教/军队成长、18 奇观、19 风味国策、20 行军令、21 天气/新地形、22 0.4.3 计分/军饷/赏赉/findPath 选项、23 0.4.4 自捏家庭年龄/水师战力/拓荒队登船/超大图/资源特殊改良、24 0.5.0 阵型/分阶段野战/外交三小改/索贡/紧急征召/威胁/天气预告/桥分级与涉渡、25 0.5.0-fix3 赠礼/奇观竞造/整队战损/沙漠平原/牧场/镇专精、26 0.5.1 胜利/时代/后期事件/曲线/奇观目标/编年史、27 0.5.2 商贸/关税/禁运/商战/经济胜利、28 0.5.3 国策树/政策卡/开局词条/文化加速/文化胜利、29 0.5.4 伟人/宗教/神眷/传教、30 0.5.5 开局导入/一次性奖励；`STRESS=1` 加 30 种子压测，320 项）。
- 核心：`tests/core_test.js`；地图：`tests/map_probe.js medium`。
- UI E2E（CDP，`tests/cdp.py`）：`e2e_ui.py`（基础/朝堂/事件/结局等 43 项）、`ui2`（外交/国策/继承/结局 42 项）、`ui3`（长局 45 回合后遍历页签）、`ui4`（地图尺度/缩放/战前评估/战报/会合 33 项）、`ui5`（工程队/镇/任务/水师 21 项）、`ui6`（重开/读档遮罩 12 项）、`ui7`（国史/国殇/单文件 14 项）、`ui8`（回合确认/科研提示/属性显示 10 项）、`ui9`（自捏/培养/求贤 11 项）、`ui10`（天时/奇观/风味国策/行军令/资源开关 15 项）。
- 试玩脚本：`tests/e2e_play_0.4.py`（旧版自动试玩）、`tests/e2e_play_0.4_final.py`（最终版自捏+建城+抢奇观，Edge 真实点击；端口 9351/profile edge-cdp-play3）、`tests/playthrough_0.4.js`（Node 自动推演）。
- 固定 50 局套件：`tests/suite_50.js`（10 个固定种子 × 5 策略，逐种子调用 `playthrough_0.5_strategies.js`；`node tests\suite_50.js [tag]`，输出 `tests/suite_50_<tag>.md/.json`；0.4.3 结果见 `tests/suite_50_v0.4.3.md`、0.4.4 结果见 `tests/suite_50_v0.4.4.md`、0.5.0-fix1、fix2、fix3 结果分别见 `tests/suite_50_v0.5.0-fix1.md`、`tests/suite_50_v0.5.0-fix2.md`、`tests/suite_50_v0.5.0-fix3.md`、0.5.1 结果见 `tests/suite_50_v0.5.1.md`、0.5.2 结果见 `tests/suite_50_v0.5.2.md`、0.5.3 结果见 `tests/suite_50_v0.5.3.md`、0.5.4 结果见 `tests/suite_50_v0.5.4.md`、0.5.5 结果见 `tests/suite_50_v0.5.5.md`）。`playthrough_0.5_strategies.js` 的 `respondDiplomacy()` 会按策略回应宣战通报/索贡/求和，0.5.2 起玩家侧也会用贸易，0.5.3 起也会买政策卡/文化加速，0.5.4 起也会择教/请神眷/用伟人能力；旧 `tests/suite_50_v0.5.0.md` 的 50/50 因未回应弹窗已作废。`render.js` 的 fix2 规则：工程队不显示绿色建城格、孤立驰道画「道」标记、匹配的特殊改良徽记覆盖资源徽记。
- 0.5.1 真实 UI 五局：`tests/play_051_ui.py`（结果 `tests/play_0.5.1_ui_results.json`，截图 `shots/play051_*`）；额外 `tests/e2e_victory_051.py`（三种胜利弹窗/继续沙盒）。
- 0.5.2 真实 UI 五局：`tests/play_052_ui.py`（结果 `tests/play_0.5.2_ui_results.json`，截图 `shots/play052_*`，五局含签约/关税/商战动作）；额外 `tests/e2e_trade_052.py`（商贸面板、操作、经济胜利弹窗）。
- 0.5.3 真实 UI 五局：`tests/play_053_ui.py`（结果 `tests/play_0.5.3_ui_results.json`，截图 `shots/play053_*`，五局含政策卡/文化加速）；额外 `tests/e2e_culture_053.py`（文化面板、政策卡、加速、文化胜利弹窗）。
- 0.5.4 真实 UI 五局：`tests/play_054_ui.py`（结果 `tests/play_0.5.4_ui_results.json`，截图 `shots/play054_*`，五局含宗教/神眷/传教/伟人能力）；额外 `tests/e2e_great_054.py`（宗教与伟人 UI）。
- 0.5.5 真实 UI 五局：`tests/play_055_ui.py`（结果 `tests/play_0.5.5_ui_results.json`（旧 UI）；UI v0.2 五局见 `tests/play_0.5.5_ui_v02_results.json`，截图 `shots/play055_*`，五局含开局任务/全系统）；额外 `tests/e2e_ux_055.py`（开局引导、顶栏更多、帮助）。
- 0.5.0 单文件真实 UI 五局：`tests/play_050_ui.py`（Edge CDP；报告 `tests/play_0.5.0_ui_report.md`，结果 `tests/play_0.5.0_ui_results.json`，截图 `shots/play050_*`）。
- 修复后试玩：`tests/e2e_play_0.4_fix1.py`（同一 UI 脚本、端口 9361/profile edge-cdp-fix1，输出 `tests/playthrough_0.4_fix1_report.md`）；`tests/playthrough_0.5_strategies.js`（Node 规则层五策略，用法 `node tests\playthrough_0.5_strategies.js [seed]`，输出 `tests/playthrough_0.5_results.json`）；汇总报告 `tests/playthrough_0.5_six_report.md`（0.4.2）/ `tests/playthrough_0.4.3_six_report.md`（0.4.3）；AI 战争诊断 `tests/diag_ai_wars.js` + `tests/diag_ai_wars.md`；0.4.2 快照复现 `tests/e2e_play_0.4_fix1_run2.py` + `tests/playthrough_0.4_fix1_recheck_run2.md` + `tests/snap_0.4.2.html`。
- 报告：`tests/REPORT_0.4_FIX1.md`（最新修复后回归：13/13、230 UI 断言）；`tests/playthrough_0.4_final_report.md`、`tests/REPORT_0.4_FINAL.md`、`tests/REPORT_0.3_QA.md` 等历史报告。
- 每次 E2E 后清 `tests/edge-*`、`tests/__pycache__`；重建单文件后再跑 `e2e_ui7.py`。

## 常见修改入口
- 改数值/内容 → `content.js`；改战斗/经济/移动规则 → `js/core/game_parts/*.js`（改完跑 `python tools/gen_game_js.py` 重新生成 `js/core/game.js`）；改地图生成 → `map.js`；改按钮/界面 → `ui.js`/`overlays.js`；改画法 → `render.js`（+ `style.css`、`index.html`）；改 AI → `ai.js`；改测试 → `tests/`；改存档结构 → `game.js` 的 `newGame`/状态初始化 + `main.js` 的 `loadStateObject`；旧档缺字段统一补在 `game.js` 的 `migrateState(st)`（读档前由 `loadStateObject` 调用）。

## 0.6 关键定位
- **0.6.0 战略资源**：`content.js` 的 `RESOURCES/RESOURCE_ORDER/RESOURCE_GRADES/RESOURCE_FEATURE_RES/RESOURCE_RECRUIT_COST/RESOURCE_UPKEEP/ARMY_GRAIN_UPKEEP/GRAIN_RATIO_*/RESOURCE_INIT/IMPROVEMENTS.*.res`；`map.js` `placeFeatures` 掷 `tile.grade`；`game.js` `ensureStrategic/strategicProduction/strategicUpkeep/strategicSummary/settleStrategic/sellStrategic/sellStrategicOutput/setGrainRatio/resourcePrice/recruitResourceNeed`，`cityYields` 粮转军粮、`queueDivision` 扣料/`cancelQueue` 退半、`getMods` 缺口修正、`processEconomy` 岁末结算；`ui.js` 顶栏战略物资行、`U.showResourceLedger`（资源账弹窗）、征募卡需求、地块资源点信息、`res-*` action、`grain-ratio` change；`content.js` `TUTORIAL`（14 节，含战略资源、战争经营）；`overlays.js` `tutorialAllHTML/showTutorial/renderTutorial`；`indie.js` 主菜单「新手教程」。
- **0.6.1 战争经营层**：`game.js` `ensureWarState/armySupplyInfo/tileOnFrontline/frontTiles/armyBattleShock/processArmyWarState`；`newArmy` 初始 `org/morale`；`powerDetail` 返回 `supply/supplyMult/orgMult/moraleMult/frontBonus/org/morale`；`stepMoveCost` ZoC +2；`fieldBattleConclude/assaultCity` 调用 `armyBattleShock`；`endTurn` 调 `processArmyWarState`。UI：`ui.js` `U.selArmies/U.setBoxSelection`、多选移动、军团页「战争经营」行；`render.js` Shift 框选（`R.box`）、战线/ZoC 绘制、多选高亮。
- **0.6.2 实时战场（已下线）**：2026-12-19 第三批彻底删除（`livebattle.js`、`gen_livebattle.py`、`game_parts` 的 `liveBattleSetup/applyLiveBattleResult`、`overlays` 的 `attack-live`/`startLiveBattle`、`ui.js` 的 `attack-live` case、`e2e_livebattle_062.py`、`play_062_ui.py`）；战前评估只剩自动结算（三阶段/阵型）。`battle_demo2/vendor/three.min.js` 仍保留供 3D 地图引用。
- 测试：`tests/mechanics_test.js` 第 31 节（0.6A，24 项）、第 32 节（0.6.1，9 项）、第 34 节（0.6.3，15 项）、第 35 节（存档迁移，10 项）；`tests/e2e_resources_060.py`、`tests/e2e_tutorial_060.py`、`tests/e2e_war061.py`、`tests/e2e_map063.py`；`tests/play_060_ui.py`、`tests/play_061_ui.py`、`tests/play_063_ui.py`；`tests/run_ui_suite_060.py`、`tests/run_play_parallel.py`、`tests/probe_3d_fog_perf.py`（3D 迷雾一致性 + 80×56 帧率/重建耗时）。
- **0.6.3 地图/天气/迷雾/3D**：`map.js` `SIZES.standard/grand`、`buildAttempt(…, world)`（multi 海峡）、`applyWorldFeatures`（离岸岛屿/内海）、`carveRivers`（填洼→流向→汇流→河宽+成湖）、`resolveSize` 默认 standard；`content.js` `TERRAIN.lake`；`game.js` `tileZone/zoneName/weatherAtTile/weatherOfCiv/climateNext/rollZoneWeather`（区域天气）、`updateFog/canSee/hasSeen`（迷雾，newGame/endTurn/移动后刷新）、`attachProvince/provinceIdOfTile`（省数据）、湖/河判定（`tileAllowed/stepMoveCost` 水师入湖、河格桥 `tile.bridge`、航海术涉渡河格、城旁淡水 +8% 增长）、`cityHasCoast` 收紧；`ai.js` 迷雾目标门槛；`render.js` 迷雾覆盖/敌军可见性/省界金线/tileTip 未探明/3D 不改；`canvas` 滤镜；`ui.js` `toggle-3d`、`previewSize` 默认 standard、迷雾下 handleMapClick 拒绝未探明 + 移动后 updateFog；`overlays.js` 尺寸默认 standard；`map3d.js`（由 `tools/gen_map3d_demo.py` 从 `map_demos/map3d_full.html` 生成：原样搬入 demo 渲染管线 + Shadow DOM 挂载 + 拾取/右键指令 + `LC.Map3D.open/close/toggle/refreshIfNeeded`）；`ui.js` `U.render` 末尾调 `refreshIfNeeded`；`index.html` 另引入 `map_demos/vendor/OrbitControls.js`、`map_demos/improvement_models.js`。对比探针 `tests/_probe_m3demo.py`（截图 `shots/m3_port_main.png` / `shots/m3_demo_ref.png`）。
- 2026-12-19 第三批修复：3D 浅迷雾（`gen_map3d_demo.py` 注入，未探明 0.94 / 已探明无视野 0.28 黑罩，非玩家城/军团只在视野内显示）；`refreshIfNeeded` 的签名只含 3D 实际用到的字段并合并同帧重建；`map.js` multi 强制海峡带 + 尝试 64、`riverCellFords(tiles, cols, rows, chains)` 沿河顺序每 ≤5 格一个渡口（每链至少 1）；`31_province.js` `rebuildProvinces(st)` 在 `captureCity`/`upgradeTown`/迁移时重建；`ai.js` `aiManageStrategic`（卖余量+调军粮比例）、`aiEngineerTurn` + `queueEngineer` 征募；`score` 加安定×0.5+城墙×10；赏赉门槛 1500。
