# HANDOFF · 《王冠与山河》交接总览

> 新会话/新对接人先读本文件 + `CODE_MAP.md` + `DECISIONS.md`。本文件是“现在在哪、下一步做什么、环境怎么跑”的唯一入口；每次批次结束由对接人更新。

## 2026-12-30 0.7.32 国界修复 / 编制工坊 / 战略点+战略资源合并 / 百度统计
- **版本**：`C.VERSION='0.7.32'`（indie/overlays 的 fallback 同步 0.7.32）；基线 0.7.31b 平衡温和档（a050aec，AI 兵力上限 60 等）+ 3D 镜头跟随修复（95574d6）。
- **国界修复**：`map_demos/map3d_full.html` 删除「内湖并给相邻多数国家」`effOwner` 并湖块（2D 没有这套）并去掉 `!__tileSeen(nb)` 跳边（生成器里的 rep 同步删）；3D 国界=2D 领土同源。
- **编制工坊**：`ui.js` `U.TAB_LIST` 加 `['tpl','编制']`，顶栏 navDefs 加 `i-quill`；新增 `U.tplHTML()`；军团页底「军团编制」块换成「打开编制工坊 →」；`tpl-new/tpl-edit` 的 `U.tab` 由 `army`→`tpl`。培训文案改「编制」页。
- **战略点+战略资源合并**：`10_strategic.js` 新增 `featureRevealed(st,civ,feature)`（`featureResource`/`resourceRevealed` 兜底，`FEATURES.scholar.revealTech='writing'`）；`civMods` 的 `FEATURES.mods`、`cityYields` 的 `tileYield`、2D `drawFeature`/`tileTip`、3D `prop` 与 `drawStrategyMap` 全部加“未研究对应科技不显示不给”的 gate；`99_finish_export` 导出 `featureRevealed/resourceRevealed/featureResource`。对应：铁→铁器、马→骑术、盐→铸币、粮→农耕术、文脉→文字。
- **百度统计**：`index.html` `</head>` 前插 `hm.baidu.com/hm.js?71eae5e9850215ad187a7c076c6d58ce`（siteId 23825575，王冠与山河 - flowerpeach666.github.io）；已上传 GitHub Pages（0.7.32 commit 76802cc；百度统计版 06c9a35）；百度统计主页已见 PV1/UV1。
- **验证**：mechanics 507；rule_pack 0.7.24~0.7.31 全过；e2e_mapmodes3d_0722 17 项全过；编制页/编辑器冒烟。
- **验证（收尾补跑）**：全量 38 套 UI **38/38 全过**（修 5 条过时断言：ui3 支线节点 11/6、late_073 65%、culture_053 3 奇观、fog 阈值、ui7 百度统计白名单；garrison 测试隐藏 outliner）；b008 0.7.31b 后 V2/V3 仍 XFAIL（201 年未胜）；50 局套件 v0.7.32 **44/50 存活**（0.7.31 为 46/50）。0.7.32 已打快照/zip（`王冠与山河_0.7.32.html` / `_可玩版.zip` 17.5MB / `_完整包.zip` 21.4MB）。

## 2026-12-28 0.7.27–0.7.31（Phase 0–5 玩法计划收口，VERSION 0.7.31）
- **版本/提交**：`C.VERSION = '0.7.31'`（标题/制作/开始页版本回退值同步）；唯一可玩包 `王冠与山河.html`（单文件，约 13.7 MB / 13724 KB，已由 `python tools\build_single.py` 重建）。上次 git 提交 `a8823a4`（0.7.26 规则包）；0.7.27–0.7.31 改动**待提交**，提交信息由 lead 补；未打新快照/zip。
- **Phase 1 镇做深**：镇专精两级——`townSpecLevel/townSpecEffect/townSpecDesc/cityRetainedSpecEffect`、`G.upgradeTownSpec`（人口≥4，60+人口×6 金）；Lv.2：农本 粮+6/增长+45%；矿冶 折金 175%；商埠 折金 190%/增长-20%/城防-20%；军镇 城防+55%/年+4 人力（Lv.1 维持原值）。升格为城可选保留「专精底色」（价格×1.5：农本 粮+8%/增长+6%、矿冶 生产+8%、商埠 金+8%/城防-5%、军镇 城防+12%/城人力+15%）；普通升格仍清空专精。`cityYields`/城防已接入，A4 对账仍一致。
- **Phase 2 AI 对等参与**：`ai.js` 新增 `aiFleetTurn`（AI 港口+航海术造 1–2 艘战船并驶到敌港旁执行封锁，与玩家同规则：每港 -8% 贸易额、上限 -24%）、`aiStances`（按邻接敌情自动切换稳守/反击/伏击与阵型；弱者稳守+方圆阵，强者反击/伏击）；AI 按局势选战争目标（失原始首都→夺都；军力 < 对方 1.25 倍→索贡；否则拓土）；AI 战败求和可割让被压近的非都城（`peaceOffers` 增加 `cedeCityId/cedeCityName`，`answerPeaceOffer` 应用 `cedeCity`，`overlays.showPeaceOffer` 显示割城）。
- **Phase 4 后期国策扩充**：`FOCUS_BY_ID` 54→79 节点、`FOCUS_BRANCHES` 7→9 分支：变法(r4–r6)/纵横(d4–d6)/货殖(t4–t6) 各扩到 6 层；内政/军事/文教/霸业各加 tier 9–10 两个终章节点（g9,g10,m9,m10,c9,c10,e9,e10，minYear 101）；新增「官制·铨选」(og1–og4) 与「海权·远洋」(ma1–ma4) 两条第 81 年起开放的分支；3 个节点 +1 政策卡槽（g10,c10,og3），6 个节点 `grantPolicy` 免费授予并启用政策卡（e10 reform_policy、r6 law_policy、d6 envoy_policy、t6 maritime_policy、og4 law_policy、ma4 maritime_policy）；`focusState/startFocus` 支持 `minYear`，`completeFocus` 支持 `grantPolicy`。
- **Phase 3 朝堂内政**：`FACTIONS/factions/charFaction/dominantFaction` 三派（军功/世家/寒门，按朝臣最高属性归类：武略→军功、治国→世家、其余→寒门；要职权重更高）；某派权重 ≥50% 占上风：军功 攻+3%/防+2%、世家 金+3%/生产+2%、寒门 科研+3%/文化+2%；同派好感 +0.25/年、别派 -0.35/年，`getMods` 接入；朝堂页新增派系卡/大臣主张；国君 ≥50 岁且无储君 →「储位未定」事件（`crisis_succession`，三选一，触发一次）。
- **Phase 5 省级工程与文脉事件链**：`PROVINCE_PROJECTS/buildProvinceProject`——省水利（70 金，全省粮+6%/增长+4%）、省仓（60 金，本省军粮分担+8%、全省腐败增长-0.2/年）；新增事件链 scholar_book → `chain_scholar_2` 文脉之争 → `chain_scholar_3` 学统既立。
- **验证**：mechanics **506 通过**；规则包 0.7.24～0.7.31 共 8 组（42/42/23/20/10/16/13/12 条）通过；UI e2e：`e2e_rulepack_0724`、`e2e_province_071`、`e2e_diplomacy_072`、`e2e_war061`、`e2e_culture_053`、`e2e_ui` 全过（`e2e_ui` 国策支线按钮断言改 9）；`gen_game_js --check` 一致；新增测试文件 `tests/rule_pack_0727…0731_test.js` 与 `tests/e2e_rulepack_0724.py`。
- **Phase 0 干净基线（a8823a4 worktree）**：b008 155s；3 条负向控制 3/3 过；`V2_domination` 201 年未胜（7 城 137 师、0 敌原始首都）、`V3_unification` 年 103 因 AI「玄鸟」文化胜利提前结束（rivalVictory culture，hold 5/5，不是被灭）。**50 局套件与 200 年多种子重跑此前未跑，suite50 补测中，以最终落盘为准；B-008 保持 OPEN。**
- **子智能体**：balance / balance2（Phase 0 干净基线 b008）；suite50（50 局套件补测中）；docs（本轮文档刷新）。

## 2026-12-28 0.7.23 玩法可读性 / 地形契合 / 文案事件重写 / 七城 bot（VERSION 0.7.23）
- **版本/提交**：git `5b6ed85`（玩法可读性 + 地形契合 + 文案事件重写）；其前 `e1106cd`（大地图按需抽屉、去页签行、2D 滚轮锚点）。`C.VERSION` 由 0.7.22 改为 0.7.23（与标题页/制作人员/开始页版本回退值、教程/帮助文案一并统一）——**这批文案与文档改动在工作区，未提交**。单文件 `王冠与山河.html` 已重建（约 13.3 MiB）；0.7.23 未重新打快照/zip（0.7.22 快照/zip 仍是旧版）。
- **玩法可读性（纯呈现）**：`ui.js` 新增 `U.yearItems/U.yearAdvice/U.adviceButtonsHTML/U.showYearAdvice/U._armyOpportunity`，顶栏「本年」、概览顶部、结束确认（`showEndTurnConfirm`）、岁末摘要（`overlays.showSummary` 下一年要点）同源，至多 3 条、可一键直达（`advice-jump` → `jumpToCheck`）；结束确认先建议后其余提醒，威胁优先于闲置军团，闲置军团提示「无战事不必为走完行军力而移动」。战前评估拆解补全（基础、克制、全局修正、主将分项、骑军地形、渡河、夹击、等级、补给、组织、士气、天气、战线、堡垒、水师、地形契合、战术/阵型/攻城术）并可对账；阵型按野战主力阶段进胜率预估（`previewAttack(...,formationId)`）。`30_war.js` 新增 `estimateArmyVariant`（副本，不动真实部队），`powerDetail` 第 6 参 / `previewAttack` 第 7 参支持换将/换编制；战前与军团页给出换将/换编制/换阵型差额。教程/指引/帮助合为《治国手册》三页签（`overlays.showManualShell/showManual`，旧 action 保留）；奇观/政策卡/未解锁编制按条件 `details.fold` 折叠（按钮全保留）；外交/商贸按国合并（`details.civ-trade`）、战略物资摘要+展开；`U.charRole` 统一在岗显示（含省总督），`aiCourt` 候选排除 `governsProv`（一键委任不再误调总督）；神庙信仰/科技解锁与显形/奇观计文化胜利与工师/伟人里程碑写进决定点。
- **地形契合（规则，本版唯一新增规则）**：`js/core/game_parts/31_province.js` 新增 `TERRAIN_FIT_STATS/TERRAIN_FIT_UNITS/terrainFitShareOfComp/terrainFitInfo/terrainFitTemplate`；`powerDetail` 返回 `terrainFitPct/terrainFit` 并乘入总战力。将才取武略/智谋/勇武最高两项（并列都按主）定倾向：武略→丘陵/关隘/高原/森林，智谋→森林/丘陵/湿地/疏林，勇武→平原/草原/荒漠/沙漠平原；匹配当前地形的主属性每点 +1%、第二属性每点 +0.5%（并列按主），乘编制适性占比（按兵种数量；步→森林/丘陵/沼泽/疏林，弓→森林/丘陵/高原/疏林，骑→平原/草原/荒漠/沙漠平原，重→关隘/丘陵/高原），有任意带攻防修正的作战特质再 +2 个百分点（只计一次），总封顶 +12%，攻防同加；野战/攻城攻守同规则，AI 同用；只改攻防战力，不动行军力/补给/阵型战术。`99_finish_export` 导出新接口；`70_movement.detailForUI` 增字段；战前拆解/军团页组合卡/城市征募三处显示；手册已补。
- **文案/事件重写（另一会话）**：`js/core/content.js`（事件/科技/国策等描述全量重写）、`chronicle.js`（史评改「史官记」）、`40_characters_diplomacy.js`、`overlays.js` 部分旁白；新增 `tools/rewrite_events_apply.py`、`notes/_events_orig.json`、`notes/rewrite_events.json`、`tests/e2e_copy_rewrite.py`（均已并入 `5b6ed85`）。
- **版本/文案统一（未提交）**：`content.js` VERSION=0.7.23；`indie.js` 标题副标题「六国并立·百年推演」→「五国并立·二百年推演·一屏天下」、版本回退值 0.7.23；`overlays.js` 开始页副标题「原型 0.5·战争与微操」→「版本 0.7.23」、帮助/指南按现 UI 与规则改（战前评估项、五时代名、开局前 15 年）；`content.js` TUTORIAL/ONBOARD 过时文案改（顶栏图标+更多菜单+抽屉、五纪元、生产队列按权重分摊、本年要点）；`ui.js` 城市页「开局引导 · 前五回合」→「前 15 年」；`e2e_ux_055.py`、`e2e_ui7.py` 断言同步（「史官曰」→「史官记」）。
- **B-008 七城策略（只改测试侧，仍 OPEN）**：`tests/play_074_victory.py` vdom/vuni：maxCities 4→7、删除 maxDiv 与 hardCapPerCity、`hubRecruit:False`、`queueRecruit:True`、`coreFirst:True`；城市回合改「先爆铺 7 城 → 每城粮仓/工坊/市集/兵营/城墙 → 全面爆兵」；宣战延后到 7 城+五建筑完成。`notes/b008_node_diag.js` 增 coreDone/coreCities 与玩家宣战记录及 env 开关；`tests/b008_victory_200.js` 清理跨局残留。Node 200 年结果：vdom 第 25 年 7 城、第 40 年核心 7/7、终局 2 城 43 师（4 支军团、主力 36 师）、无胜利；vuni 第 25 年 7 城、第 35 年核心 7/7、终局 10 城 308 师（84 支军团、主力 117 师）、无胜利；两局均能滚起来但未通关，卡点仍是 AI 200～339 师、主力 MP 3 对首步 4～5、新兵分散、占而不守。规则/AI/胜利条件未动。
- **验证**：机制测试 **506 通过**（新增 5 条地形契合断言）；本轮复跑通过 UI：`e2e_ui`、`e2e_ui2`、`e2e_ui4`、`e2e_ui5`、`e2e_ui6`、`e2e_ui7`、`e2e_ui8`、`e2e_ui10`、`e2e_feel_076`、`e2e_tutorial_060`、`e2e_ux_055`、`e2e_wonders_0716`、`e2e_culture_053`、`e2e_onboard_063`、`e2e_resources_060`、`e2e_diplomacy_072`、`e2e_trade_052`、`e2e_war061`、`e2e_ui_eu_layout_0722`（部分为子agent自测）。**全量 38 套与 50 局平衡未在 0.7.23 重跑**；地形契合同时作用于 AI，需后续验证平衡。
- **遗留**：B-008 待产品拍板（AI 兵力/经济上限、玩家扩军上限、ZoC/重甲移动）；地形契合平衡待验证；单行顶栏/全屏大页/合并纪事页签（M6 其余部分）未做；B-002/B-003 待手点；真机手机验证待做；版本统一+文档改动待用户确认后提交。

## 2026-12-22 0.7.22 新 UI / B-007 / 大陆架 / 移动适配 / 背景故事（VERSION 0.7.22）
- **新 UI（M1–M3）**：`css/ui-eu4.css`、`js/ui/map_modes.js`、`index.html`（SVG sprite、`#mapModes`、`#modeTag`、`#outliner`、`跟随`）、`ui.js`（goto-tab、地图模式、图例、概览、侧栏折叠、city-sub 锚点、unit-panel）、`render.js`（2D 四模式、小地图随模式）、`overlays.js`（modal-top）。保留 9 个旧页签/旧 action；M6（单行顶栏、全屏页、合并纪事）延后。方案文档 `notes/ui_mock_integration_plan.md`。
- **B-007 3D**：`map_demos/map3d_full.html` + `tools/gen_map3d_demo.py` → `map3d.js`：`__modeGroup/__modeMarkers`（关系/省份贴地六角层，资源 Sprite，军团状态环+兵棋 Faction 材质染色）；`LC.Map3D.setMapMode` / `_modeInfo` / `_modeDiag`；`LC.Map3D.followTile` / `_focusInfo`（`__pendingFollowTile` 重建后消费）；只对 `__tileVisible` 上色，不重建场景。3D 色由 `LC.MapModes` 供数。
- **大陆架/移动**：`render.js` 的 `shelfColorFor`（离陆 1/2 格色带，已探明无视野格跳过）+ `_shelfInfo`；`css/ui-extra.css` + `ui.js` 手机适配（≤860px 默认侧栏收起、模式栏折叠、选城/驻军自动展开、触控/换行/横屏压缩）。
- **背景故事**：`js/ui/story.js` 四章世界观，标题页与暂停菜单“山河旧事”入口（indie.js）。
- **测试**：新增 `e2e_ui_eu_layout_0722.py`、`e2e_mapmodes_0722.py`、`e2e_mapmodes3d_0722.py`、`e2e_story_0722.py`、`e2e_shelf_mobile_0722.py`；**UI 38/38、机制 501**。实拍见 CURRENT。
- **B-008**：bot 修正在 `tests/play_074_victory.py`（子代理实施），未改游戏规则/AI；新增 `tests/b008_victory_200.js`（3 负例过，V2/V3 为 TODO/XFAIL，200 年未胜）；B-008 保持 OPEN，需产品决定是否加 AI/玩家兵力上限或调 ZoC/重甲移动。
- **打包**：`VERSION 0.7.22`；根目录单文件与 0.7.22 两个 zip。
- **遗留**：M6 延后；B-002/B-003 待用户手点；真机手机验证待做；大件资产未入库、git 未提交（本轮清单末尾统一处理）。

## 2026-12-21 0.7.21 B-011 / B-012 / B-013（VERSION 0.7.21，session-827c350d）
- **B-011**：`js/ui/ui.js` 的 `toggle-3d` 打开前将 2D 当前视野中心格（`LC.Render.tileFromPixel`）写入 `LC.Map3D._focusTile/_focusZoom`，取不到则退回自己都城；若测试/调用方已设 `_keepCam` 则不覆盖（e2e 机位保留）。
- **B-012**：`70_movement.js` 的 `mergeIntoHost/mergeArmies` 支持同格合并（免费、不耗行军力）；相邻仍要求 1 行军力。`ui.js` 军团页列出同格优先的会合列表，文案更新（overlays/ui/README）。
- **B-013**：`map3d_full.html` 新增 `garrisonCardsOn`、`LC.Map3D.toggleGarrisonCards()`、`_garrisonCardsOn()`；圆牌显隐受开关控制；`index.html` 加“守军牌”按钮（仅 3D 显示，`css/ui-v02.css`），`ui.js` 加 `toggle-garrison` 动作。关闭后城后被挡部队可点。
- **测试**：新增 `e2e_3dfix_0721.py`；机制 501，UI 套件 33/33。实拍 `shots/3dfix_0721.png`。
- **打包**：`VERSION 0.7.21`；单文件 13.12 MB；可玩版 zip 约 16.4MB、完整包约 19.9MB。
- **下一步**：实施 `notes/ui_mock_integration_plan.md` 的 M1～M5（新 UI 布局、B-007 2D/3D 四模式、镜头跟随）。

## 2026-12-21 0.7.20 生产队列按项目分配（VERSION 0.7.20，session-827c350d）
- **用户确认规则**：分配对象是营造队列里排队的每个项目（不是军事/建筑/奇观等大类）；默认均分、可微调；零权重=暂停；取消时已投入生产力退回城市生产池；AI 走同一套默认均分；随时可调。
- **实现**：`50_admin.js` 新增 `pushQueueItem`（weight 默认 1/progress 默认 0）、`setQueueWeight`/`equalizeQueueWeights`（权重 0～9）；重写 `processCity` 的生产分配——`prodStock + y.prod` 按队列各项权重分给所有项目，各记 `progress`；某项完工后未用完份额同年继续按剩余项权重分；全部权重 0 则留 `prodStock`。取消队列项时把 `progress` 退回 `prodStock`（金/人力/资源仍退半）。`99_finish_export.js` 导出新接口；`90_score_newgame.js` 旧档补 weight/progress。
- **UI**：`ui.js` 城市页营造队列每行显示进度条/进度/分配%、＋/－（0=暂停）、标题“均分”；城市列表摘要改为首项进度+项数。
- **测试**：机制 498（新增 11 条）；新增 `e2e_prodalloc_0720.py`；UI 套件 32/32。实拍 `shots/prodalloc_0720.png`。
- **打包**：`VERSION 0.7.20`；单文件 13.11 MiB；可玩版 zip 约 16.4MB、完整包约 19.9MB。
- **仍未做**：B-011/B-012/B-013 已另开 0.7.21 改动（见最新条）；B-007 地图模式/镜头跟随、mock_eu4 新布局接入、大陆架/手机适配、最小背景故事、B-008 平衡、文档收尾仍在清单里。git 未提交。

## 2026-12-21 0.7.19 拓荒队/工程队 3D 独立造型与标识（VERSION 0.7.19，session-827c350d）
- **用户确认顺序**：先做拓荒队/工程队 3D 独立造型（顺带圆牌区分）→ 再做生产力分配 → 最后接 UI 新布局。本轮只做第一项。
- **模型**：`3d_pieces_test/blender/build_civilians.py`（复用 `build_chess.py` 底座/材质；`build_chess.py` 的 `main()` 加 `__main__` 保护）；导出 `assets/chess/settler.glb`（篷车，5,818 面）与 `engineer.glb`（三脚吊架+滑轮+齿轮，3,424 面），另存 `3d_pieces_test/models/chess/`。`tools/gen_chess_models_js.py` 改为 7 个键并重建 `map_demos/chess_models.js`。
- **3D**：`map3d_full.html`：`CHESS_KEYS` 加 settler/engineer；野战军团按 `a.settler/a.engineer` 设 `chessSpots.kind`，`buildChessGroup` 用 `tpl[sp.kind]`；新增头顶“垦/工”圆形小徽（`unitLabelGroup`，GLB 失败也可见）与 `_unitLabelInfo()` 测试钩子。城内守军圆牌主字按混编切换（有战兵=兵 / 无战兵有拓荒=垦 / 只有工程=工，混编时左右加小徽），`_garrisonInfo()` 增 icon/mil/settlers/engineers；圆牌高度 +1.55→+1.20 以减少遮挡。
- **测试**：新增 `e2e_civilians_0719.py`；`e2e_chess_077.py` 期待 7 模板；套件 31 套（结果见 CURRENT）。机制 487。
- **实拍**：`shots/civilians_0719.png`（城上垦牌 + 野战篷车/吊架/兵棋）；模型预览 `shots/civ_settler.png`、`shots/civ_engineer.png`。
- **下一步**：项 2 生产力分配（上次给了 A 每城比例条 / B 多队列并行 / C 全国统一分配；A 为推荐，细节待定）；项 3 新 UI 布局接入。未做，未提交 git。
- **打包**：`VERSION 0.7.19`；单文件 13.11 MiB；可玩版 zip 约 16.4MB、完整包约 19.9MB（根目录）。

## 2026-12-21 0.7.18 城上守军圆牌（VERSION 0.7.18，session-827c350d）
- **用户确认**：0.7.17 点棋移动修复“修好了”。新需求：城内有守军时不再把兵棋摆到城外，而在城上方浮一枚**像硬币一样有厚度的圆形守军牌**；一城一张、点一下选中、票面不写国名城名。
- **实现**：`map_demos/map3d_full.html`：城内军团（`LC.Game.cityCenterAt`）改入 `garrisonEntries`（按城汇总，不再生成 chessSpots/低模兵/远处标记）；`garrisonFaceTex` canvas 票面（国色圈+金边+“兵”+队数，贴图旋转 90° 转正）、`buildGarrisonCards` 用 `CylinderGeometry(0.38,0.38,0.11)` 悬在城中心上方 1.55，billboard + 轻微浮動、选中放大 1.14；`_garrisonInfo()` 测试钩子。城外野战军团仍用兵棋。
- **点击链路**：`tools/gen_map3d_demo.py` 的 `__garrisonHit`（按距离与兵棋/地形比远近，避免抢前面兵棋的点击）、`__tileFromEvent`、`pickMeta`；`js/ui/mapview.js` 左键点击读取 `pickMeta`；`js/ui/ui.js` 的 `handleMapClick(idx, {garrison:true})` 直接选中城内第一支己方军团（优先非拓荒）并切军团页，不触发移动/进攻；敌城圆牌按普通点格处理。
- **测试**：新增 `tests/e2e_garrison_0718.py`（同城两军→一张牌数字 2→点牌选中→点目标出城→圆牌数字变 1、出城后恢复兵棋；`LCChessModels=null` 低模场景圆牌照常可点可移动），取代 `e2e_3dmove_0717.py`；`e2e_3dclick_0713.py`/`e2e_3dctl_0711.py` 改为点圆牌选中；`e2e_chess_077.py` 把测试军移到野外格继续测兵棋。机制 487；UI 套件结果见 CURRENT。
- **未修**：B-011（3D 按钮默认镜头不看自己都城，滚轮进入不受影响）；B-012（同城拆分军团没有同格合并入口）。
- **打包**：`VERSION 0.7.18`；单文件/快照/可玩版/完整包见根目录（可玩版约 16.1MB、完整包约 19.6MB）。

## 2026-12-21 0.7.17 3D 点棋移动再修（VERSION 0.7.17，session-827c350d）
- **用户反馈**：0.7.16 后“滚轮放大进 3D → 点棋子 → 点目标格”仍然不动；确认是滚轮进入、先点棋子再点想去的格子。
- **定位到的三处**（详见 `CURRENT.md`）：① 低模/GLB 加载窗口里的低模棋子没有“展示位→真实格”映射，点中的是展示格（没有军团）；② 选中军团后，18px 棋子吸附会把点到的金边目标格抢成棋子真实格；③ 选中军团的展示棋子压在可达格上时，点那格会映射回军团自身格；④ 金边可达格会画到未探明格，点了弹“尚未探明”。
- **修复**：`tools/gen_map3d_demo.py` 的 `__tileFromEvent`：选中军团时 `LC.UI.reach` 内的地形目标优先；点到自己展示棋子压着的可达格按目标格处理；低模军团按 `armyEntries` 的屏幕段（底座→顶）18px 内吸附回真实格。`map_demos/map3d_full.html` 在 armyEntries 上记 `a.px/py/pz`；新增 `_projTile/_armyInfo` 测试钩子。`js/ui/ui.js` 的 `U.refreshReach` 过滤未探明格。
- **测试**：新增 `tests/e2e_3dmove_0717.py`（真实鼠标：滚轮进 3D → 点兵棋 → 点展示格目标；以及 `LCChessModels=null` 低模回退 → 点低模棋子 → 点目标格；并检查可达格全部已探明），已加入 `run_ui_suite_060.py`（套件 30 套）。机制 487。
- **仍未修**：`B-011` 点「3D」按钮进入时镜头仍对着地图中心，自己都城可能在屏幕外；滚轮进入不受影响。待用户确认 0.7.17 是否解决其点棋移动问题；仍不行就按用户的实际目标格/操作录屏继续查。
- **打包**：`VERSION 0.7.17`；单文件、快照与可玩版/完整包见根目录（体积以打包输出为准）。

## 2026-12-21 0.7.16 世界奇观选址占格 + 3D 奇观落地（VERSION 0.7.16，session-827c350d）
- **规则**：世界奇观必须在本城领地内选一个合法陆地空格并占住它（除原有科技/城条件/全图唯一/金+生产外，还要满足地形或邻接条件：金字塔荒漠/沙漠平原、空中花园草原/平原、长城丘陵、图书馆草原/平原/丘陵、运河临河、灯塔临海）。新增 `wonderSiteOk / wonderSites / pickWonderSite`，`queueWonder(..., tile)` 支持指定格；队列项带 `tile`，预约格不可再被别的奇观/改良/道路/建城建镇占用；完工再次校验并写 `tiles[t].wonder`，失败退预付款；`city.wonders` 保留用于加成/唯一性/易主。旧档由 `migrateState` 补格（合法空位→任意空领地格→城中心兜底）。AI 自动选合法格。`canFoundCity` 补奇观/预约格守卫（审查发现的漏口）。
- **UI/2D**：城市页显示选址条件；点「营造」进入选址模式（`U.wonderMode`），金框标合法格，点格入队；非法格提示并留在模式；Esc/右键取消（3D 右键也取消）；`render.js` 画占格徽记；`e2e_ui10.py` 适配新流程。
- **3D**：6 座奇观 Blender 模型（源脚本 `3d_pieces_test/blender/wonders/w_*.py`）→ `export_wonders.py -- --game` 合并降面（2.2万~2.8万面，`models/wonders`）+ 高模 `models/wonders_hires` → `tools/gen_wonder_models_js.py` gzip+base64 → `map_demos/wonder_models.js`（3.19MB，`LCWonderModelsGz`）→ `map3d_full.html` 的 `loadWonderModels/buildWonderGroup`（DecompressionStream 解压；按 `tile.wonder` 摆放，`faction` 材质按国色；无奇观不加载；未探明不建）；`gen_map3d_demo.py` 的 `_sig` 含 `t.wonder`；测试钩子 `LC.Map3D._wonderInfo()`。
- **测试**：机制 **487 通过**（新增选址/占格/预约/迁移/建镇守卫）；UI 套件 **29/29 通过**（新增 `e2e_wonders_0716.py` 30 条断言，独立连跑 2 次通过）；3D 探针 6 模板/1 个模型加载无报错，截图 `shots/wonder3d_0716.png`。
- **审查结论**：屎山风险中（局部中高）——核心链健康，风险在 3D 生成链无 `--check`、UI 巨型函数（handleAction 269 行/cityHTML 241 行/armyHTML 200 行）、13MB 单文件素材、奇观双份状态、约 213 个导出/25 个 `_internal`。本轮已修建镇占奇观格、3D 奇观漏迷雾、无奇观仍加载 6 模型三个实际问题；建议下一步给 3D 生成链加校验门、按需拆 UI 函数。详见 CURRENT.md。
- **未做**：git 提交（等用户指示）；`gen_map3d_demo.py --check`；只加载已建成奇观的模型；`DecompressionStream` 缺失提示；`gzip mtime=0`。
- **打包**：`VERSION 0.7.16`；单文件 `王冠与山河.html` 约 13,040 KB（12.73MiB）；`王冠与山河_0.7.16.html` 快照；可玩版 zip 约 16.1MB / 完整包 zip 约 19.6MB。

## 2026-12-21 0.7.15 2D/3D 统一输入（MapView）+ 修 0.7.14 阻尼修复被覆盖（VERSION 0.7.15）
- **MapView**：新增 `js/ui/mapview.js`——window 捕获阶段唯一一套 pointerdown/move/up/cancel 监听，按当前激活视图（3D 开→`3d`，否则 `2d`）分发；点选统一调用 `LC.UI.handleMapClick`。`js/ui/render.js` 只保留 `R.view2d`（surfaceHit/pick/down/move/up，clickSlop=4），删掉 canvas click/mousedown 与 window mousemove/mouseup；`tools/gen_map3d_demo.py` 注入改为注册 `view3d`（clickSlop=16，pick=`__tileFromEvent`，move=悬停环/路径），删掉 canvas pointerdown/move/up；OrbitControls 内部相机监听保留。`index.html` 在 render.js 前加载 mapview.js。
- **修 0.7.14 阻尼修复被覆盖**：生成器注入的 `controls.enableDamping = false` 之后，demo 原下一行仍是 `controls.enableDamping = true; controls.dampingFactor = 0.08;` → 0.7.14 的关阻尼实际没生效。0.7.15 生成器把原行也改为 `false`（生成物两处均 false）。
- **测试**：新增 `tests/e2e_mapview_0715.py`（加入 `run_ui_suite_060.py`，28 套）；`tests/e2e_3dctl_0711.py` 进 3D 前设 `LC.Map3D._focusTile = 首个己方军团格`、`_focusZoom=2.6`（B-010 偶发“兵棋不可点”加固，复跑 2 次通过）。
- **验证**：机制 457；UI 套件 28 套见 `CURRENT.md`；`e2e_props.py` 通过。
- **git**：0.7.13 + 0.7.14 + 0.7.15 + 道具 WIP + 文档合并为一个提交（HEAD 不再是 6763f09）；提交不含 3d_pieces_test/blender 的 .blend 大文件与 ui_design_system 样稿。

## 2026-12-21 0.7.14 B-001 根因确认并修复（3D 点兵棋后军团无法移动）（VERSION 0.7.14，session-b4d31cb2）
- **根因**：`map3d_full.html` 的 OrbitControls 开着 `enableDamping=true`（dampingFactor 0.08）。点棋子/点目标格时手带 2~5px 移动 → OrbitControls 当平移拖拽；松手后镜头继续惯性滑行；下一击时鼠标下的格子已经变了，`__tileFromEvent` 拾到邻格（不在 `reach`）→ `handleMapClick` 静默走“选新格”清掉 `selArmy` → 看起来“点了棋子点了目标，军团不动”。证据：点击落点被拾到邻格 `selTile=1375`（不可达），悬停同一坐标拾到的是可达格；关掉阻尼后同一套动作连过 3 次。
- **修复**：`tools/gen_map3d_demo.py` 注入 `controls.enableDamping=false`（松手即停）。同批（0.7.13/0.7.14）：`ui.js` 选中军团后点不可达已探明格 → toast“目标格超出该军团行军范围：金边格可移动，红格可进攻”再改选；`_hlInfo` 增 `onTop`；点击容错 16px；高亮/选中环/路径 `depthTest:false` 置顶；3D 下停掉 2D 悬停并隐藏 `hoverTip`。
- **新增测试**：`tests/e2e_3dclick_0713.py`（已登记进 `run_ui_suite_060.py`，27 套）：2D 滚轮放大自动进 3D → 点棋选中 → 高亮 onTop → 3D 移动鼠标 `hoverTip` display:none → 4px 手抖点击仍选中 → 悬停金格出路径线 → 移过去点击 → 军团 tile 改变。修复前稳定失败在最后一步（点击落邻格、selArmy 被清空），修复后连跑 3 遍通过。
- **验证**：`e2e_3dclick_0713.py` ×3 全过；`e2e_3dctl_0711.py` 全过；全套 27 套 26 过，唯一失败是 `e2e_ui.py`（2D）偶发一次“点击地图军队被选中 None”，单独连跑 3 遍全过（与 3D 无关，疑似种子/时序，未改该测试）；`mechanics_test.js` 457 项通过。
- **打包**：`VERSION 0.7.14`；`王冠与山河.html` 9,987,110 字节；`王冠与山河_0.7.14.html` 快照；`王冠与山河_0.7.14_可玩版.zip` 9.38MB / `_完整包.zip` 12.96MB（根目录单文件 ~9.75MB 为界面数据；含 LCPropModels）。
- **待用户**：在 0.7.14 单文件上手点确认 B-001/B-002/B-003。移动军团仍是“点棋子选中 → 点金边格”；按住拖=平移镜头。
- **git**：0.7.13/0.7.14 未提交（含另一会话道具 WIP/文档），由总控合入。

## 2026-12-21 0.7.13 基线收口（VERSION 0.7.13，工作区未提交）
- **合并两批未提交内容**：① 3D 交互修复尝试——`tools/gen_map3d_demo.py` 点击容错 6→16px；`js/ui/render.js` 3D active 时跳过 2D 悬停/mouseup；`css/style.css` 3D 下隐藏 hoverTip；高亮/选中环 `depthTest:false` + `renderOrder` 置顶。② 3D 道具 WIP——`map_demos/prop_models.js`（17 个地物 GLB base64、`LCPropModels`）、`index.html` 引脚本、`map_demos/map3d_full.html` 加载/摆放；`3d_pieces_test/blender/*` 与 `3d_pieces_test/models/props/*` 为建模源（另一会话仍在改）。
- **新文档**：`CURRENT.md`（唯一可玩包、未决问题、下一步三件事、文件所有权）、`BUGS.md`（B-001～B-009）、`WORKFLOW.md`（会话/并行/验收/发布规则）。
- **打包**：`tools/package_release.py` 的可玩版列表加入 `map_demos/`（修 0.7.12 可玩版 zip 的 index.html 缺 3D 依赖）；CURRENT/BUGS 进可玩版，WORKFLOW 进完整包。
- **验证（`王冠与山河.html`，0.7.13）**：机制 457 通过；`e2e_chess_077`、`e2e_fog_079`、`e2e_3dbtn_0710`、`e2e_props`、`e2e_ui7`、`e2e_map063` 通过；`e2e_3dctl_0711` 首跑因兵棋不可点 4 项失败、复跑 24 项全过（偶发，待加固）。
- **未修**：3D 点棋无法移动（`BUGS.md` B-001，由 `session-b4d31cb2` 继续）；README 等旧文档版本号未清；3D 地图模式未做。
- **git**：HEAD 仍为 `6763f09`（0.7.12）；本版改动尚未提交。

## 2026-12-20 0.7.12 3D 真迷雾 / 3D 操作反馈 / 左键旋转 / 2D 装饰留白（VERSION 0.7.12）
- **3D 操作**（`tools/gen_map3d_demo.py` → `js/ui/map3d.js`）：左键拖 = 平移；**Shift（或 Alt）+ 左键拖 = 旋转/俯仰**；滚轮 = 缩放；**右键不参与镜头**（右键单击仍下令/取消）。做法：`controls.mouseButtons = { LEFT: PAN, MIDDLE: DOLLY, RIGHT: -1 }`，在 `window` 捕获阶段按 shiftKey/altKey 把 LEFT 临时切成 ROTATE（必须挂在 window；挂 canvas 上会晚于 OrbitControls 自己注册的监听）。
- **3D 选棋/移动修复**：`__tileFromEvent` 在射线没打中棋子时按**屏幕 18px 吸附到兵棋真实格**（原来会落到棋子“错开显示”的那格 → 选不中军团）。实测：点棋 → `LC.UI.selArmy` 有值 → 点可达格 → 军团 tile 变了。
- **3D 里的操作反馈**（对应 2D 的金边格/金框/虚线路径）：可达格高亮（金=可移动、红=可进攻六角填充+描边）、选中环、悬停路径线；每 120ms 检查 `LC.UI` 状态重建；`LC.Map3D._hlInfo()` 测试接口（reach 子对象数 / selVisible / pathVisible）。
- **3D 真迷雾**（不再用“盖板”）：未探明格**不建**地形色/水色/河/岸壁/山/树/草/农田/改良/道路/资源/归属/国界/省界/河流边线与瀑布，只在地形主循环里生成**羊皮纸浮雕**（同高度、纸色明暗+淡格线）→ 没有悬空平板、不漏山；已探明无视野 = **贴地形的暖灰薄罩**（0.38，顶点 terrainY+0.12，不再悬空）；`_fogInfo = {on, unseen, seenOnly, top:0.12}`。跳过未探明的循环共 19 处（生成器里逐个注入 `if (!__tileSeen(t.i)) return;`）。
- **2D HUD 不挡 3D 点击**：`css/style.css` 加 `body.mode3d #selHint, #mapLegend, #hoverTip { pointer-events:none }`（仍显示）、`body.mode3d #guideCard { display:none }`（步骤指向 2D 元素）；`body.mode3d` 由 Map3D 打开/关闭时加/去。
- **2D 迷雾装饰减量放大留白**（`js/ui/render.js`）：尺寸 compass 10 / ship 11.5 / serpent 12 / mountains 9 / trees 5（×S），旗幡 box 8.4×S；数量：罗盘 1、帆船 1~2、海怪 0~1、山 1~2、树 1~2、波纹 2~3、旗 3~5（原来 2/4/2/2/3/3/7）；`pick` 加最小间距（distQR 4~9）避免堆在一起。
- **测试**：`tests/e2e_3dctl_0711.py` 重写为 24 项（按钮进 3D、body.mode3d、引导卡隐藏、fog 信息、点棋选中+可达高亮+选中环、左键平移/右键不动/Shift+左键旋转/滚轮缩放、关 3D、2D 滚轮 ≥2.75 自动进 3D、关后不弹回、缩到 <2.1 再放大可再进、无 JS 错）；新增 `tests/play_3d_0712.py`：**只用 3D 地图真实鼠标玩 15 回合**（点棋→扫屏点可达格→点结束本年→点弹窗），成功移动 13 次，3D 全程开着、无 JS 错、截图 `shots/play3d_turn*.png`。这是 0.7.12 开发里**实玩发现并修掉的 4 个 bug**：① 底部图例/引导卡挡住 3D 点击 ② 点兵棋选中错开显示格（屏幕吸附修） ③ 右键旋转与浏览器右键冲突 ④ 3D 里选中军团看不到可达格。
- 截图：`shots/fog4_start.png`（2D 装饰放大减密）、`shots/fog5_3d_reach.png`（3D 纸面浮雕+可达格高亮）、`shots/fog5_3d_path.png`（3D 悬停路径）、`shots/play3d_turn001..015.png`。
- 已知限制：3D 镜头不自动跟随行军的军团（军团走出屏幕要左键拖地图过去）；3D 地图模式着色（关系/省份/资源/军团）仍未接。

## 2026-12-20 0.7.11 3D 操作/3D 雾 + 2D 迷雾图章升级（VERSION 0.7.11）
- **3D 操作**（`tools/gen_map3d_demo.py`，生成到 `js/ui/map3d.js`）：OrbitControls 键位改成 **左键拖 = 平移地图（抓手）**、**右键拖 = 旋转/俯仰**、滚轮 = 缩放、单击（位移 ≤6px）= 选格、右键单击 = 下令（沿用原逻辑）；`touches: ONE=平移、TWO=旋转+缩放`；`screenSpacePanning=true`。
- **主 2D 地图放大自动进 3D**（`js/ui/render.js`）：`auto3DCheck()` 在缓动缩放（`animateCam` 结束）与 `R.zoomAt` 后触发；条件 `LC.state` 存在、`LC.Map3D.open` 可用、`R.zoom >= 2.75`；进入前把当前视野中心格/缩放写进 `LC.Map3D._focusTile/_focusZoom`，生成器在场景就绪后 `tweenCamera` 对准该格；`R._noAuto3D` 防回弹（关掉 3D 后立刻再放大不重进，需先缩到 <2.2 才复位）。按钮写回「2D」。
- **3D 雾**（生成器注入的 `__fMesh` 重写）：旧版是贴着地形 +0.10 的黑色薄片（0.94/0.28）→ 山从黑雾里冒出来。现在：未探明 = 羊皮纸色/羊皮纸贴图（`LCFogAssets.parchment` → `THREE.TextureLoader`，UV 世界重复）0.98 不透明的**整块平面**，统一抬高到 `__fMaxY + 2.4`（全场最高地形 + 2.4，彻底不漏山）；已探明无视野 = 暖灰 `0x9a9180` 0.42 半透明平面；`LC.Map3D._fogInfo` 增加 `top`。
- **2D 迷雾升级**（`js/ui/render.js`）：装饰换成 AI 生成古地图手绘插画（白底 JPEG 图章，`globalCompositeOperation='multiply'` 叠到羊皮纸上）：罗盘、三桅帆船、海怪（龙形海蛇）、山峦、树林、三色空白旗幡（红/蓝/金）；旗面国名仍用 canvas 文字画（图章 meta 里带旗面文字区 `tc`/`tf`，工具 `tools/make_fog_stamps.py` 量出）。国名继续从 `C.NAMES.stateNames` 随机挑（4~8 面）。未探明边缘加 `ctx.filter='blur(...)'` 的墨晕外扩，打散硬六边形边。素材：`assets/fog/stamps/*.jpg`（8 张，约 284KB）+ `fog_assets.js`（380KB，含 `stamps`/`meta`，由 `tools/gen_fog_assets.py` 嵌入）；AI 源图在 `generated/images/`（compass 22ab7276 / ship 804bf2e4 / serpent e7fc4404 / mountains 984bdfca / trees 76dcfdbb / banner_red 427a9656 / banner_blue 36051c82 / banner_gold 174aa020）。
- **测试**：新增 `tests/e2e_3dctl_0711.py`（14 项：主 2D 滚轮 ≥2.75× 自动进 3D、按钮变 2D、`_fogInfo` 开启且 `top>2`、左键拖只平移不缩放、右键拖旋转不缩放、滚轮缩放、关 3D 后放大不立刻弹回、缩到 <2.1 再放大重新自动进 3D、无 JS 错）；套件 26 套。`tests/e2e_fog_079.py` 仍过（未探明亮度/褪色色度断言）。
- 截图：`shots/fog2_start.png` / `fog2_explored.png` / `fog2_zoom.png`（2D 图章版）、`shots/fog3_3d.png`（3D 羊皮纸雾）。
- 提交注意：工作区 `map_demos/map3d_full.html` 有另一会话未提交的道具模型 WIP；本版提交的 `js/ui/map3d.js` 是用 **HEAD 的 map3d_full.html + 新生成器**生成的干净版本（用 `git hash-object` + `update-index --cacheinfo` 单独暂存），工作区那份 WIP 不动。

## 2026-12-20 0.7.10 修矮窗口下 3D 按钮被引导卡盖住（VERSION 0.7.10）
- 现象（用户反馈"进入不了 3D 地图"）：视口高度约 ≲530 CSS px（如 1366×768 笔记本 125% 缩放、1080p 150% 再加浏览器边框）时，左下角「开局引导」卡向上长到盖住地图左侧按钮列（`#mapCtrls`：+ - 全图 资源 **3D**），点 3D 实际点到引导卡（`elementFromPoint` = `SPAN.guide-step`）→ `LC.Map3D.active` 仍 false。复现：1024×600 窗口；1366×768 / 1280×720 / 1600×1000 修复前正常。
- 修：`css/ui-v02.css` + `css/style.css` 的 `#mapCtrls` z-index 4→65（抬到引导卡 z60 之上兜底）；`css/guide.css` `#guideCard` 加 `max-height: calc(100vh - 24px)`、`.guide-card` 加 `max-height:100%; overflow-y:auto`；新增 `@media (max-height: 640px) { #guideCard { left: 78px; max-width: min(420px, calc(100vw - 110px)); } }` 让引导卡右移避开按钮列。修复后 1024×600 elementFromPoint = `BUTTON.mapbtn[toggle-3d]`，点击进入 3D、按钮变 2D。
- 测试：新增 `tests/e2e_3dbtn_0710.py`（1024×600 / 1280×720 / 1600×1000 三种窗口 × 7 项：3D 按钮存在、引导卡可见、按钮中心点是最上层、引导卡不与按钮列重叠、点击进入 3D、按钮变 2D、无 JS 错误），加入 `run_ui_suite_060.py`（25 套）。
- 3D 近景雾（`map3d.js` `__fMesh`）与道具模型仍未动（归另一会话）。

## 2026-12-20 0.7.9 迷雾重做：羊皮纸未探明 + 手绘国旗/古地图装饰 + 已探明褪色（VERSION 0.7.9）
- **配色**（用户选定）：底纹用 AI 生成第③张“暖象牙”，`generated/images/image-1ceaa42e.png`（dashscope qwen-image-3.0-pro），经 `tools/make_fog_parchment.py` 做无缝融合（上下接缝 6.21→0.9）、轻提对比 1.35、压暗到均值约 (231,220,196)，输出 `assets/fog/parchment.jpg`（768²，39KB）；`tools/gen_fog_assets.py` 嵌成 `js/ui/fog_assets.js`（`window.LCFogAssets.parchment`，base64，52KB）。index.html 在 render.js 前引入 `fog_assets.js`。
- **三档迷雾**（`js/ui/render.js`，画在所有地形/道路/城市/军队之后、弹回屏幕变换之前 `drawFogAtmosphere`）：
  - 未探明：整半径 S+0.8 的六边形合并 Path2D 一次性填羊皮纸（盖住格缝，修掉旧版 S-0.5 缝隙漏出亮线）；淡格线（rgba(96,74,44,0.15)）；装饰裁剪在未探明区域：罗盘×1-2、帆船、山峦、树林、水波、以及**平涂手绘小旗**（旗面写国名，从 `C.NAMES.stateNames` 52 个国名池按地图种子随机挑 4~8 个，纯装饰、不代表真实位置）；装饰位置按 `st.seed` 确定性生成（`fogDecoEnsure` 缓存）。
  - 已探明无视野：`globalCompositeOperation='saturation'` 去饱和 + 暖褐罩 rgba(160,118,66,0.27) + 半透明纸纹（贴未探明边界的格子纸纹更浓 → 柔边）；不再叠黑。
  - 视野内：原色；视野内但贴着未探明/褪色格的格子罩半透明纸色（软边，最多 0.42）。
  - 旧版纯黑雾 `rgba(7,11,15,0.94/0.28)` 已删除；小地图 `R.drawMini` 也按 seen/visible 三档渲染（未探明=纸色、褪色=降饱和+蒙纸罩、隐藏未探明的城点）。
  - 调试接口 `LC.Render._fogDebug()`（测试用：asset/pattern/flags/items）。
- **测试**：新增 `tests/e2e_fog_079.py`（14 项：底纹加载/pattern、≥4 国旗且名字来自国名池、≥8 装饰、未探明像素中位亮度>170 且 p20>90、可见格色度、褪色格色度≤可见 55%、褪色亮度≥80、无 JS 错误），已加入 `run_ui_suite_060.py`（24 套）。
- **截图**：`shots/fog_start.png`（开局整屏羊皮纸+国旗/罗盘/帆船）、`shots/fog_explored.png`（模拟探索半径 13）、`shots/fog_explored_zoom.png`（2.2 倍）。
- **未做/说明**：3D 近景的雾（`map3d.js` 的 `__fMesh`，颜色 `#070b0f` 0.94/0.28）尚未同步 → 因另一会话在改 3D 道具模型（`map3d_full.html`/`map3d.js` 未提交），等那边落定再改：未探明→羊皮纸色(≈#e7dcc0, 0.96)，已探明无视野→暖灰半透明罩。2D 主画面已全部生效。

## 2026-12-20 0.7.8 地图尺度重做（VERSION 0.7.8）
- **修的 bug**：① `SIZES` 原有 6 档且互相矛盾（超大 60×40 比标准 66×43 还小、大战略 80×56 不是标准的 1.5 倍，UI 按钮顺序也乱）→ 只留 3 档 + 预留槽；② `resolveSize` 把自定义尺寸硬截到 96×64，任何大于标准的档位都会被静默裁掉 → 上限改为 512×512；③ `siteScore` 对每个候选格扫描全图（O(n²)），198×129 时开局会卡很久 → 改为只取六角距离 ≤2 的 19 格，按格号升序求和（结果与旧版逐位一致，不改变既有种子的地图）。
- **新尺寸表**（按边长等比，`js/core/map.js` `SIZES`）：
  - `standard`：标准 66×43
  - `large`：大型 99×65（标准 ×1.5；43×1.5=64.5 四舍五入为 65）
  - `xlarge`：超大 198×129（标准 ×3，地块数 25,542）
  - `earth`：模拟地球 · 预留（`reserved:true`, cols/rows=0），开局界面显示为禁用按钮；`resolveSize` 遇到预留/未知键退回标准。
- **模拟地球预留端口**（`js/core/map.js`）：`LC.Map.EARTH_PORT`、`LC.Map.setEarthProvider(fn)`、`LC.Map.generateEarth(seed, opts)`；`generate(seed, {world:'earth'})` 或 `{size:'earth'}` 时先调 provider，返回同结构世界对象即采用，返回 null/抛错/未注册则回退程序化生成（earth 尺寸走标准 66×43）。
- 实测：Node newGame 标准 55ms / 大型 96ms / 超大 442ms；超大单回合 endTurn 约 5~10ms；浏览器超大预览 ~0.7s、开局 ~1.2s、2D 绘制 ~94ms、3D 打开 ~2.1s，无 JS 错误。
- 测试更新：`mechanics_test.js` 尺寸段改为检查新尺寸表/预留槽/端口（并保留 multi 大陆测试，改用 standard）；`e2e_ui4.py` 改为 3 个可选按钮 + 1 个禁用预留按钮，验证 198×129、99×65、66×43；`e2e_map063.py`、`map_probe*.js`、`probe_3d_fog_perf.py`、`diag_ai_wars.js`、`playthrough_0.4.js` 的旧尺寸键同步更新。机制 **457** 通过；`e2e_ui4.py`、`e2e_map063.py` 通过。
- `e2e_ui.py` 加固（0.7.8 顺带）：该测试每次用随机种子，开局军队可能落在顶栏遮挡区/地图边缘导致「真实点击选军团」偶发失败（一次跑出 3 项 FAIL、重跑通过）；在取坐标前先调用 `LC.Render.centerOnTile(a.tile)` 把目标军团居中，复跑通过。
- 回归结果（0.7.8 最终）：机制 **457** 通过；`e2e_ui4.py`（尺寸按钮/新尺寸/预留 earth）、`e2e_map063.py`（3D+拾取）、UI 全套 **23/23** 通过；打包 0.7.8（可玩版 / 完整包），单文件因并行的道具模型内联增大到 ~9MB。
- **河流阈值随尺寸修正**（`js/core/map.js` `carveRivers`）：旧 `MIN_FLOW=max(5, round(n/380))`、`GREAT_FLOW=max(22, MIN_FLOW*5)` 按面积放大，大图上大河绝迹；改为按相对标准图的边长倍率 `lin = sqrt(n / (66×43))` 做次线性缩放：`MIN_FLOW = max(5, round(7 × lin^0.75))`、`GREAT_FLOW = max(22, round(35 × lin^0.5))`（标准 lin=1 → 仍为 7/35，标准图与既有种子不变）。10 种子探针均值（小河等级边/大河等级边=整格河格）：标准 122.7 / 8、大型 161.3 / 9.1（每 10 个种子都有 ≥1）、超大 396.7 / 21.2（均有 ≥4）；改前旧公式为 标准 8 / 大型 4.6 / 超大 5.8（密度骤降）。
- 注意：工作区同时有并行的 3D 道具模型改动（`map_demos/prop_models.js`、`map_demos/map3d_full.html`、`js/ui/map3d.js`、`index.html` 新增脚本引用等），本次提交不含这些文件。

## 2026-12-20 0.7.7 3D 兵棋修 4 个 Bug + 回归测试（VERSION 0.7.7）
- 背景：0.7.6 测试发现 3D 兵棋 4 个 Bug；本轮全修（源在 `map_demos/map3d_full.html`，重新生成 `js/ui/map3d.js`；拾取块在 `tools/gen_map3d_demo.py`）。
- **修复 1（点击兵棋选不中军团）**：兵棋实例写入 `userData.chessTile = 军团真实格`（`buildChessGroup`；`chessSpots` 增加 `tile`/`dispTile`）。拾取 `__tileFromEvent` 先对 `chessGroup` 做 raycast（递归），命中就映射回真实格；再与地形 raycast 比距离取近者。射线落空时的屏幕吸附也先扫兵棋（`sp.x, sp.y+0.7, sp.z` 投影，22px）再扫格子。左键选中/右键下令/悬停高亮都走同一映射。
- **修复 2（点高子穿到后方地面）**：同一次 raycast 同时测兵棋模型（整棵 GLTF 场景）与地形，取距离更近者，点王/象上半截不再落到后方地形。
- **修复 3（加载失败无权且不回退）**：`loadChessModels` 失败时回调 `cb(false)` 并把 `__LCChessCbs` 清空；不再用 `__LCChessFail` 永久锁死，每次重开 3D 重置并重试。旧版低模兵棋（`bmArmies`）改为**始终构建**，`animate` 里 `chessActive && !__LCChessFail` 才隐藏旧版（`setLodMesh(armiesMesh, 0)`）；GLB 加载中/失败时显示旧版，不黑屏。
- **修复 4（同格多军团重叠）**：`pickArmyDisplayTile(tileIdx, used)` 增加占用表，城内多个军团优先各挑空闲邻格；渲染循环按展示格计数，同格多枚兵棋/旧模型在格内环形错开（2 个 ±0.30，3+ 个 0.34 半径）。
- 新增测试接口（3D 模块内）：`LC.Map3D._pickAt(clientX, clientY)`、`LC.Map3D._chessInfo()`（active/fail/loading/tpl/spots/groups/samePos/disp/tiles/tiers/screen/screenHigh/legacyShown）。
- 新回归 `tests/e2e_chess_077.py`（端口 9437，22 项：模板 5 级加载、展示位/实例数、旧版隐藏、同格多军团不同展示格且 samePos=0、点种子中段/高处都映射回真实格、邻格军团、真实鼠标点击选中城内/邻格军团、缺 GLTFLoader 失败回退旧版并可重试、无 JS 错误/告警）；已加入 `tests/run_ui_suite_060.py`（23 套）。
- 回归：`e2e_chess_077.py` 22/22、`e2e_map063.py`、`e2e_feel_076.py`、机制 448；UI 全套见下。
- 同批纳入仓库（此前未跟踪）：`assets/chess/*.glb`、`map_demos/chess_models.js`、`map_demos/vendor/GLTFLoader.js`、`tools/gen_chess_models_js.py`、`map_demos/map3d_full.html`、`map_demos/README_MAP_DEMOS.md`；`3d_pieces_test/blender/build_props.py` 仍留作未跟踪。

## 2026-12-20 0.7.6 手感包：选格容错/悬停预览/平滑镜头/快捷键/浮字/摘要跳过/音效（VERSION 0.7.6）
- 纯呈现层改动（不改规则/数值/存档结构）：
  - **选格容错**（`js/ui/render.js`）：`tileFromPixel` 容差 1.02S→1.28S；新增 `R.pickTile`（优先可操作格：可达格/城市/己方军队；否则 15 CSS px 内吸附最近可操作格），2D 点击改走 `pickTile`；3D 射线未命中地形时按屏幕距离 22px 内吸附最近格（`map3d.js` 末段 + `gen_map3d_demo.py` 同步）。
  - **悬停预览**：选中军团悬停可达格 → 提示「➜ 可进军 · 耗行军力 N」并在地图上画虚线路径；悬停可攻击格 → 「⚔ 可进攻 · 预计胜率 XX%（攻城/野战）· 点击后选战术」（对 steady/assault/flank 取最高胜率）。`computeHoverPreview`/`clearHoverPreview`，绘制在道路层之前。
  - **平滑镜头**：滚轮以鼠标为锚点缓动缩放（140ms easeOutCubic，`zoomAtSmooth`），缩放按钮走 `zoomBySmooth`，全图走 `resetViewSmooth`；拖拽惯性（95% 衰减/帧，速度 >0.12px/ms 启动）；小地图点击/城市列表/军团列表选中平滑居中（`centerOnBaseSmooth`/`centerOnTileSmooth`，220ms）。同步版 `zoomAt/zoomBy/resetView/centerOnTile` 保留给测试。
  - **快捷键**（`ui.js` keydown）：空格=结束本年（走 `endTurnChecks` 同点击按钮）；Enter=点弹窗主按钮（`.modal-actions .btn.gold`）；Esc 保持（关弹窗/取消选中）；1~9=切页签；输入框/标题页/过场/暂停层的弹窗自动忽略。
  - **顶栏浮字**：`endTurn` 前后快照算金/人力/研点/文化/信仰/威望/稳定/分数差值；岁末摘要点「进入下一年」或自动跳过时在对应 chip 上飘 `+N`（`floatSpan`，CSS 1.2s，`_floatOnce` 渲染后清空）。`endTurn` 按钮加 `feel-pulse` 空闲呼吸与「(空格)」提示。
  - **岁末摘要可跳过**：摘要弹窗 actions 左侧加「不再提示岁末摘要」复选框（`data-change="skip-summary"` → `U.skipSummary` + localStorage `wgs_skip_summary`）；勾选后 `U.afterYearSummary` 跳过摘要（完成的年份仍弹）。新增 `U.sfxForLog` 按当年纪事关键词给战斗/陷城/外交/奇观音效。
  - **音效**（`indie.js` CrownAudio 扩充）：新增合成音 `move/battle/capture/war/event/victory/error/coin`；顶栏新增「音效 开/关」按钮（`toggle-sfx`，0↔70 并持久化到 `crown_settings`）；升级为「音效」开关，设置面板原有音量/动效滑杆不变。
  - **主动效**（新文件 `css/feel.css`，index.html 引入）：按钮/页签/地图按钮按压态与过渡、弹窗入场（160ms）、页签切换淡入（`_tabFadePending`）、悬停提示过渡、浮字动画、`.skip-sum` 样式；`body.no-motion`（设置：减弱动效）与 `prefers-reduced-motion` 下全部关闭。
  - **测试**：新增 `tests/e2e_feel_076.py`（17 项：API 导出、偏 7px 点选、悬停可进军/路径、悬停可进攻/胜率、滚轮平滑缩放、数字键切页签、空格结束本年、回车确认、摘要开关、浮字、音效开关、8 个音效注册、无 JS 错误），加入 `run_ui_suite_060.py` → **22 套全过**；`e2e_map063.py` 3D 开关/拾取仍过（3D 近景里含用户同时在做的国际象棋兵棋 GLB，重新生成 map3d.js 后保留）；mechanics **448** 通过。
  - 注意：工作区有并行的 3D 兵棋改动（未跟踪 `map_demos/chess_models.js`、`map_demos/vendor/GLTFLoader.js`、`tools/gen_chess_models_js.py`、`assets/`、`3d_pieces_test/blender/build_props.py`，以及 `map_demos/map3d_full.html`、`README_MAP_DEMOS.md`、`index.html` 中新增的脚本引用）；单文件因此变大到 ~3.5MB。

## 2026-12-20 0.7.5 AI 强化（难度）/ 经济胜利 40% / 军事 bot v3（VERSION 0.7.5）
- **平衡（AI 强化，打破“200 年玩家稳赢”）**：
  - `AI_BASE_MODS = { goldPct: 0.14, prodPct: 0.14, sciPct: 0.14, foodPct: 0.06, growthPct: 0.04, manpowerPct: 0.08, armyAtkPct: 0.03, armyDefPct: 0.04 }`；
  - 新增 `AI_ERA_SCALE`（每 40 年一档，最多 4 档）：金/产/科研 +0.03/档、粮 +0.02、增长 +0.015、人力 +0.03、攻防 +0.015；`00_core.js` `getMods` 对非玩家国按 `st.year` 叠加；
  - **AI 时代评定**：`80_events_victory_turn.js` `processEraTurn` 时代末给每个 AI 国 roll 三选一并只取正面特质+精神（`civ.eraDone` 去重），补齐玩家专有的时代加成；
  - **AI 威望漂移**：`50_admin.js` `processEconomy` 对非玩家国每年 `+(0.25 + 0.10*era) * max(1, 城数)` 威望（补玩家独有事件收益——原先玩家 1275 威望 vs AI 200~640 是分值差距主因）；
  - AI 扩城上限 5→6（宣战前选地系数 0.36→0.40）、抢奇观概率 0.16→0.24。
  - 对照（Node 200 年）：six-1 最强 AI 1811→约 2400~2590；均衡 2585 #1（领先 AI 约 +180）、爆铺 3170 #1（+780）、文化 2042 #4（-391）、军事征服 1862 #5（-722，0.7.5 早期更强档曾 170 年亡国，回调后存活）、龟缩 956 #5；全部存活。suite-01：均衡 #2（差 7 分）、爆铺 #1（+155）、文化 #3、征服 #5、龟缩 #5。
  - 更狠一档（AI 基础 18% + culturePct/growth 时代档 + 7 城 + 0.30 奇观）实测 AI 冲到 2600-2700，但压掉了胜利可达性（`play_victory_075_results.json`：V4 终局份额 44.3%/顺差 -4.4 无经济胜利；V5 认可 51.6%/份额 21% 无文化胜利），故回调为现档。
- **经济胜利门槛**：默认份额 45%→40%（`ECONOMIC_VICTORY.sharePct = 40`，可调 40～60 不变）；中等 AI 下全力商贸终局 44.3%（差 0.7 个点），改 40 后 V4 第 90 年「商路帝国」；文案/帮助同步。
- **军事 bot v3**（`tests/play_074_victory.py`）：26 师主力、余部向主力集结合并；可达格按胜率选战术（steed/assault/flank 取最高）；目标锁定（卡住 3 年换目标 + 20 年冷却）；ZoC/地形绕行（可达格按“到目标真实路径代价”选）；`attackThreshold 0.62`、`minDivToWar 12`，就绪后才宣战并宣全部列国（打通第三国过境）。
  - 调试：bot 能开战、行军、发起野战/攻城（previewAttack 87% 等并 moveArmy 成功），但 200 年内仍未拿下任何 AI 原始首都（常停在距首都 2～4 格：ZoC/河流/他国领土）。**统治/一统仍未实机成功**，结算逻辑仍只由构造测试覆盖。
- **实测记录**：
  - V4 经济（veco, suite-01，中等 AI + 40%）：第 90 年「商路帝国」；201 年「盛世 · 列国第一」3063 #1（`_tmp_v4.json` 已删，结果见日志）；
  - V5 文化（vcul, suite-02，中等 AI）：第 108 年「文明灯塔」；201 年「功业评定」2533 #2（`play_victory_075b_results.json`）；
  - V1 高分（强 AI 档）：201 年盛世 #1 3341；138 年商路帝国（`play_victory_075_results.json`）；
  - V2 统治 / V3 一统（强 AI 档）：201 年功业评定，未获胜利（`play_victory_075_results.json`）。
- **测试**：mechanics 448（新增第 41 节 AI 强化 5 项）；UI 21 套全过（中等 AI 档，21/21）；STRESS 449 通过；50 局套装本版未重跑（早期更强档那次崩了、中途改代码作废）。

## 2026-12-20 0.7.4 胜利结算修复 / 胜利门槛调整 / 五种胜利全力冲刺（VERSION 0.7.4）
- **修复（结算）**：
  - `checkVictory` 同回合达成多个胜利时原先只把优先级最高的一个推进 `victoryQueue` → 现按 `VICTORY_ORDER` 把每个新胜利都入队。
  - `ui.js` 的 `continue-sandbox` 关弹窗后补调 `U.checkStates()`，让队列里下一个胜利弹窗接着弹（原来要等下一次操作）。
- **数值（修“过早”）**：
  - 经济胜利：`ECONOMIC_VICTORY = { sharePct: 45, holdYears: 5, minSurplus: 8, minRoutes: 4, minYear: 81 }`；`economicConditionsMet` 增「活跃商路 ≥4」「顺差 >8（默认，可调）」「第 81 年起（发展时代）才结算」；`setEconomicRule` 份额可调 40～60、顺差档位 `[0,2,5,8,10,20]`。
  - 文化胜利：`CULTURE_VICTORY = { cityPct: 60, sharePct: 25, holdYears: 5, minWonders: 2, minYear: 81 }`；须 60% 城市认可 + 文化影响力份额 ≥25% + 奇观 ≥2 + 保持 5 年，且第 81 年起才结算；`updateCultureState` 同步。
  - 验证（Node 诊断）：balanced 文化胜利 27→93 年；wide 经济胜利 26→36 年（再被 81 年门槛推到第 81 年）；UI 全力局：经济 104 年、文化 85 年。
  - UI 文案/帮助/教程同步（`ui.js`、`overlays.js`、`content.js`）。
- **五种胜利全力冲刺实测**（新增 `tests/play_074_victory.py`，每局 200 年，真实 UI；结果 `tests/play_victory_074_results.json`）：
  - V1 高分（vhigh, six-1）：201 年「盛世 · 列国第一」score 3566 #1；118 年另弹出「商路帝国」（economic）→ `victories {economic:118, highScore:201}`。
  - V4 经济（veco, suite-01）：104 年「商路帝国」；201 年盛世 #1，score 3069 → `{economic:104, highScore:201}`。
  - V5 文化（vcul, suite-02）：85 年「文明灯塔」；201 年盛世 #1，score 2714 → `{culture:85, highScore:201}`。
  - V2 统治（vdom, suite-08）：201 年功业评定，score 1332 #5，无胜利；bot 200 年没占下任何原始首都（0 野战胜 / 0 陷城，有 64 兵、四面交战）。
  - V3 一统（vuni, suite-03）：201 年功业评定，score 1674 #2，无胜利；0 陷城（第一轮 bot 107 年亡国，修征募/集结后存活但未攻城）。
  - 5 局全部 0 JS 错误。
  - **结论**：高分/经济/文化三条胜利路径已在真实 UI 中实机跑通并确认弹窗与最终结算；统治/一统仍只有构造式测试（`e2e_victory_051.py`）验证弹窗，实机全力冲尚未成功——卡在测试 bot 的军事指挥（ZoC、寻路、集结），不是结算报错，待后续重写军事 bot。
- **测试**：mechanics 442（新增第 40 节：多胜利同回合入队 / 第 81 年门槛）；UI 21 套全过；STRESS 443 通过。
- 附：`ai.js` `LC.AI` 增导出 `armyTurn`（供测试脚本复用行军逻辑）。

## 2026-12-20 0.7.3 后期内容 / 胜利可达 / 省制显性化（VERSION 0.7.3）
- **科技树**：新增第五纪元 8 项后期科技（交子纸币、天文历法、火炮、常备新军、农书水利、成文法典、名窑工艺、医典本草），成本倍率 ×15（约 2400～2850）；`ERA_NAMES` 增「第五纪元 · 鼎盛」；科技页循环 1～5 纪元。
- **国策树**：四主支线加第 8 层（g8 政通人和 / m8 天下强军 / c8 万世文教 / e8 四海一家，12 年），三条支线各加第 3 层（r3 令行禁止 / d3 纵横天下 / t3 百业俱兴，6 年）；`FOCUS_TIER_COSTS[8]=12`。
- **奢侈品与商贸**：新增丝绸 / 茶叶 / 美酒（`kind:'luxury'`，价 26/22/24，上限 50，每城基础产出 0.2，初始 4），`RESOURCE_ORDER` 7 项，可出售/预售、进资源台账；贸易金系数 0.14→0.24；`tradePower` 更看财富（金/150 上限 10）、城 1.8、科技 0.25、港口 1.8；经济胜利默认份额 55%→45%，`setEconomicRule` 允许 40～60，UI 循环 40→60。
- **文化传播**：`00_core.js` 新增 `cultureSpreadTable`：每城 `cultureAccept`（本土 15 分 + 全局文化〔份额×0.45 + 奇观×2.5 + 政策卡×0.5〕+ 渠道〔通商 10 / 同盟 12 / 姻亲 8 / 同教 8 / 邻近 6 / 交战 −20〕；外来超过本土 4 分即改认）；`cultureSummary` 增 `acceptCities / acceptPct / cultureCities`；`CULTURE_VICTORY = { cityPct: 60, holdYears: 5, minWonders: 2 }`；`cultureConditionsMet / updateCultureState` 改用认可率；文化胜利文案、帮助、教程同步。
- **省制显性化**：新增「省份」页签（9 个页签，顺序：城市/省份/国策/军团/朝堂/科技/外交/国史/纪事），`U.provHTML`：全国各省汇总 + 发展/行政/腐败/民怨/税率/军粮/产出修正、总督下拉、税率下拉、肃贪、并省、拆省、查看省城。
- **AI 开战倾向**：`ai.js` 年代权重 0.55/1.0/1.35→0.85/1.4/2.0，距离 7→10，军力门槛 1.08×+4→0.92×+2，宣战概率基数 0.065→0.11。
- **测试**：mechanics 435（新增第 39 节 14 项 + 调整旧断言）；STRESS 436；UI 21/21（新增 `e2e_late_073.py`，改 e2e_ui2/3/6/7 的页签/节点数断言）；真实 UI 10 局并行（200 年）：10/10 存活到 201 年、0 JS 错误；**文化胜利 4 局**（均衡 six-1/suite-05、文化 suite-02/suite-07），**经济胜利 2 局**（爆铺 suite-01/suite-06）；分数 2569 / 3074 / 2288 / 1941 / 1018 / 2652 / 3203 / 2427 / 1851 / 884；结果 `tests/play_0.7.3_ui_results.json`。
- **50 局套件**：**50/50 存活到 201 年**（`tests/suite_50_v0.7.3.md`；AI 开战倾向上升：军事征服被宣战 2.4→3.1 次/局、被攻城 6.3→17.2；龟缩被宣战 0.8→1.5）。

## 2026-12-20 0.7.1 省制篇 + 0.7.2 外交与大战篇（VERSION 0.7.2，0.7 全三段完成）
- **0.7.1 省制篇**：
  - 数据：`prov` 增加 `governorId / development / adminLevel / corruption / unrest / taxRate(0.8/1.0/1.2) / grainRatio(null=随全国)`；`ensureProvinceState`；`rebuildProvinces` 按省城保留原有经营数据。
  - 规则：`provinceEffective`（发展 +0~50%、腐败 −0~35%、民怨 −0~40%、税率）；`cityYields` 接入省修正与省军粮比例；`processProvinces` 岁末更新（发展度/行政等级 1~5/腐败/民怨；民怨满 100 在省城郊生成叛军并回落 45）；总督（`assignChar` 增 `type:'province'`、`ch.governsProv`）；`setProvinceGovernor / setProvinceTax / setProvinceGrain / cleanProvinceCorruption(25金-25) / queueProvinceDivision / mergeProvinces / splitProvince`。
  - UI：城市页「省 · 地方大政」卡片（选省、总督、税率、省军粮、肃贪、全省征募、并省、拆省）；AI：`aiCourt` 余下朝臣外放省总督，`run` 里自主肃贪/减税。
- **0.7.2 外交与大战篇**：
  - 关系等级 `relationTier`：亲密(≥60)/友善(≥30)/温和(≥10)/中立/冷淡/敌对；UI `relLabel` 同步。
  - 同盟 `civ.allies`：`formAlliance`（平均关系≥50、AI 同意率、AI 每国最多 2 盟）、`breakAlliance`、`areAllies`、`allianceWillingness`；`declareWar` 禁止直接宣盟友，**被宣战方盟友自动参战（共同防御，一级）**；AI 不向盟友宣战、AI 之间会主动结盟。
  - 世界大战：`WORLD_WAR_YEAR=101`；`checkWorldWar`（5 国俱在、每国都与别国交战、战争图连通=同一场多方大战；二染色分阵营）；`processWorldWar`（仅剩 ≤1 个存活参战国 或 参战国间已无战争 → 结束；一方阵营全灭 → 另一方存活者胜，否则评分第一胜；**所有存活参战国**分胜负给固定词条：胜者 `sp_ww_winner`「世界大战的胜利者」负面精神（金收-8%、防御-6%，国策 m6 可消解转 sp_veterans）+ `mt_ww_winner`；败者 `sp_ww_loser`「世界大战的战败者」负面精神 + `mt_ww_loser`）。固定词条 `fixed:true` 不进随机时代评定池。顶栏 chip；爆发/结束走 `eraEvents` 弹窗。
  - AI 固定：`AI_FIXED_SPIRITS`（军国/重商/尚学/农本/营造，按 `civ.id` 给，仅非玩家国）＋ `AI_BASE_MODS`（金收/生产/科研各 +6%）。
- **测试**：mechanics 417（新增第 37 节省制、第 38 节外交/大战/AI）；STRESS 418 通过；UI 20/20（新增 `e2e_province_071.py`、`e2e_diplomacy_072.py`）；50 局 0.7.2 套件 **49/50 存活**（军事征服 suite-09 第 76 年亡，`tests/suite_50_v0.7.2.md`）；**真实 UI 10 局并行全过**（5 策略 × 2 种子，200 年全程，10/10 存活到 201 年，每局 5 次时代评定，0 JS 错误；`tests/play_0.7.2_ui_results.json`，日志 `tests/P072_*.log`）：均衡 2339 / 2407、爆铺 2724 / 2900、文化 2002 / 2103、征服 1718 / 1632、龟缩 906 / 919（#5）。
- **备注**：自然自动对局未触发世界大战（条件严格：5 国俱在且连通交战），机制由 mechanics 第 38 节与 `e2e_diplomacy_072.py` 构造验证；省制总督深度操作自动试玩脚本未介入（10 局里玩家国未任命总督）。
- 版本 VERSION 0.7.2；单文件 1599KB；发布包 `王冠与山河_0.7.2_可玩版.zip` / `王冠与山河_0.7.2_完整包.zip`。

## 2026-12-20 0.7.0 时代篇（五时代 / 危机 / 时代评定 / 国策消解反转 / 200 年曲线）
- **200 年五时代**：`C.MAX_TURNS=200`、`C.ERA_LENGTH=40`、`C.ERA_STAGES` = 开篇/启蒙/发展/争霸/终章（纯时间制，`advanceEra`/`eraIndexForYear`）；高分胜利文案、`LATE_EVENTS`（+60 年，141–150 触发）、AI 宣战年代分层（≤50 / ≤120 / 之后）同步。
- **危机**：`C.ERA_CRISES` 10 个（每时代 2 个：第 20 年时代中段、第 40 年时代末），由 `processEraTurn(st)` 岁末触发（覆盖当回合随机事件，设置 `st.pendingEvent` 走原事件弹窗）；普通事件池过滤 `crisis`。
- **时代评定**：每时代末 `st.pendingEraChoice = { era, options:{eraName, traits[3], spirits[3]} }`（2 正 1 负，君特/国精池分开、各 20 条：13 正 7 负）；`G.eraChoiceInfo / G.resolveEraChoice`；UI `U.showEraChoice`（三+三选择，`era-pick`/`era-confirm`）；君主特质进 `C.TRAITS`（不进随机池），国家精神 `civ.spirits`（上限 4，满了替换最旧）在 getMods 生效；国策页显示国家精神。
- **国策消解/反转**：7 个负面精神挂 `counter`（g2/m2/t2/c3b/m3b/g4/m4）与 `flip` 正面；`completeFocus` 调 `resolveSpiritsByFocus` 消解并转正。
- **曲线**：科技原始成本 ×1.35（生效成本 printing 2280 / engineering 440），国策成本不动（38 节点总 176 年量级适合 200 年）。
- **测试**：mechanics 388；新增 `tests/e2e_era_063.py`（并入 UI 套件，18 套）；`e2e_victory_051` 修正 121→201；UI 18/18；50 局 200 年套件 `tests/suite_50_v0.6.3-200y.*` **50/50 存活**（龟缩 10/10 均分 791.3 仍 #5；均衡 1837.1、征服 1206.6 均 3.4、爆铺 2163.8 #1、文化 1563.3 #1.2）；50 局套件 `suite_50.js` 每 seed 超时 300s→900s（200 年单局变长导致老超时）。
- **排期（用户拍板）**：0.7 拆三段——0.7.0 时代篇（本批，做 ② 消解反转 + ⑤ 曲线平衡）、0.7.1 省制篇（原 0.7 省制）、0.7.2 外交与大战篇（友善/同盟/自动共同防御 + 100 年后世界大战 + 固定精神/特质 + AI 固定特质/基础数值校准）。

## 2026-12-19 第四批：开局步进引导（ONBOARD，前 10 个动作 / 12 步）
- **数据**：`content.js` 新增 `ONBOARD`（欢迎 + 建建筑 + 选科研 + 推国策 + 征募 + 选中军团 + 移动军团 + 调军粮比例 + 结束本年 + 打开外交 + 手动存档 + 完成）；现有 14 节 `TUTORIAL` 文字教程保留作手册。
- **引擎**（`ui.js`）：`U.guideTick / U.guideInitBase / U.guideStepDone / U.guideState`，每次 `U.render()` 末尾按状态判定当前步骤是否完成（看队列/科研/国策/选中军团/军团是否移动/军粮比例/回合数/是否在外交页/是否点过存档），完成自动下一步。不改规则层；唯一埋点是 `case 'save'` 设 `U._guideSaved` 后 tick。
- **状态**：`st.onboard = { step, done, skipped }`；newGame 初始化（自动开始）；旧档 `migrateState` 默认 `done+skipped`（不弹）；读档续进度。`guide-next` 推进手动步骤、`guide-skip` 跳过、`guide-replay` 重开（入口在「指引」弹窗的「开始步进引导」）。
- **UI**：`index.html` 加 `#guideCard` + `css/guide.css`；底部左侧提示卡（`引导 n/12` 标题+说明+👉提示+跳过；手动步带按钮）；当前步骤的 tab 或目标元素（`target`/`tab` 选择器）加 `.guide-hl` 脉冲高亮。
- **测试**：新增 `tests/e2e_onboard_063.py`（24 项，覆盖 10 个动作全部走通 + 完成 + 重看 + 跳过），已加入 `run_ui_suite_060.py`（16→17 套）；mechanics 仍 378。

## 2026-12-19 第三批：删实时指挥 + 修 0.6 已知问题 + 平衡（VERSION 仍 0.6.3）
- **实时指挥彻底删除**（用户拍板 A）：战前评估只剩自动结算（三阶段/阵型保留）；删 `js/ui/livebattle.js`、`tools/gen_livebattle.py`、`tests/e2e_livebattle_062.py`、`tests/play_062_ui.py`、`game_parts` 的 liveBattleSetup/applyLiveBattleResult 与导出、overlays/ui 的 `attack-live` 入口、index.html 引用、mechanics 第 33 节 8 项。three.min.js 仍留给 3D 地图（`battle_demo2/vendor/three.min.js`），单文件 1597.9→1529.8KB（省的是 livebattle.js 约 68KB，不是 1.4MB）。
- **AI 经营**：`ai.js` 新增 `aiManageStrategic`（库存 >75% 上限卖至 60%、军粮比例按余粮/军需调 0.1 步进）、`aiEngineerTurn`（工程队修冶铁场/军马场/盐井/官仓/书院）+ 和平时征募工程队；`run()` 工程队走专门分支。
- **地图**：`world:'multi'` 摆动海峡带内强制压低成海，尝试 48→64；`riverCellFords(tiles, cols, rows, chains)` 沿河顺序每 ≤5 格一个渡口、每条链至少 1 个。
- **省**：`rebuildProvinces(st)`，`captureCity`/`upgradeTown`/旧档迁移时重建（城易主后省归属不再错位）。
- **平衡**：`score` 加 安定×0.5 + 城墙城数×10；岁末赏赉门槛 800→1500（帮助文案、测试同步）。
- **3D**：`gen_map3d_demo.py` 注入浅迷雾（未探明 0.94 / 已探明无视野 0.28 黑罩；非玩家城/军团/标签仅视野内显示）；`_sig` 只含 3D 实际字段并合并同帧重建。探针 `tests/probe_3d_fog_perf.py`：80×56 重建 372ms、rAF 41 帧/2s（≈16fps，无头软件渲染）。
- **验证**：mechanics 378；STRESS 379（30×120，captures=7）；UI 16 套 16/16；e2e_map063 0 failures；3D 探针 0 failures；50 局套件 **50/50 存活**（之前 49/50）：龟缩 10/10 均分 429（仍 #5 垫底——单城不打奇观是策略自身）、均衡 1322.8、征服 920.8、爆铺 1557.5、文化 1139.9；单文件 1529.8KB，发布包重打。
- **遗留/未做**：龟缩路线名次仍垫底（要解决需真正的“高筑城”玩法，而非数值微调）；3D 无头帧率约 16fps 为软件渲染值，真机 GPU 待测。

## 2026-12-19 工程维护（第二批：git / 拆分 game.js / UI 局部刷新与缓存 / 清旧包）
- **git 基线**：首次启用 git（`main`），`.gitignore` 排除 `backups/`、各类 `shots/`、`generated/`、`王冠与山河*.html/.zip`；基线提交 `c2842e8`（411 文件）。git.exe 在 `C:\Program Files\Git\cmd\git.exe`（winget 装的，PATH 尚未刷新）。
- **清旧包**：删除 0.4.2/0.6.0/0.6.2 单文件快照与 0.6.2、原型 0.5 完整/可玩包，释放 341.2MB；只留 0.6.3 三件发布物。
- **UI 局部刷新**：`U.render` 顶栏/页签/当前面板各自比较 HTML 串，相同不重写 DOM（`U._topHtmlCache/_tabsHtmlCache/_tabHtmlCache`，`resetForNewGame` 清缓存）。
- **渲染内缓存**：`civIncome` 先算一次 `getMods` 传给各城 `cityYields(…, modsOverride)`；`armySupplyInfo` 单遍扫 `st.cities` 按归属过滤。规则行为不变。
- **game.js 拆分**：源码拆为 `js/core/game_parts/` 12 个分片（00_core、10_strategic、20_cities_trade、30_war、31_province、40_characters_diplomacy、50_admin、60_battle、70_movement、80_events_victory_turn、90_score_newgame、95_livebattle_tail，仍共享同一 IIFE 闭包）；`js/core/game.js` 改为 `python tools/gen_game_js.py` 拼装的生成物（支持 `--check` 校验）。index.html/tests/build_single 仍加载 `game.js`。**改规则请改分片并重跑生成器**。
- **验证**：mechanics 386 全过；STRESS 30×120 通过（387）；UI 16 套套件 16/16 通过；0.6.1/0.6.0 教程/0.6.2/0.6.3 四套专项 0 failures；单文件重建 1597.9KB，发布包重打；core_test、map_probe medium 通过。

## 2026-12-19 代码维护（不改版本号，VERSION 仍 0.6.3）
- 备份：`backups/code_backup_0.6.3_20261219_205820.zip`（228 文件，3.63MB；含 js/css/tools/tests/文档/单文件/battle_demo2/map_demos 源文件，不含 shots）。
- 存档迁移统一入口：`game.js` 新增 `migrateState(st)`（导出 `G.migrateState`），`main.js` 的 `loadStateObject` 读档前调用；旧档缺字段（省数据/区域天气/战略点/军粮/贸易/伟人宗教/组织度士气等）一次性补齐并重建迷雾与省。机制测试新增第 35 节 10 项。
- `ai.js` 流寇/海寇共用的城市出发 BFS 抽为 `reachFromCities(st)`。
- 验证：mechanics 386 全过；core_test、map_probe medium 通过；e2e_ui7/e2e_ui6/e2e_map063/e2e_livebattle_062 通过；单文件重建 1597KB，发布包重新打包。
- 未做（待用户定）：git 基线、拆 game.js、UI 局部刷新/性能缓存、清理旧快照与旧包。

## 现在是什么状态（2026-12-19 晚）
- **0.6 全四批已完成（2026-12-19）**：0.6.0 战略资源 → 0.6.1 战争经营层 B 档 → 0.6.2 实时战场接入主游戏 → 0.6.3 地图/天气/3D。每批均有 50 局套件与固定种子真实 UI 五局；当前单文件 `王冠与山河.html`（VERSION 0.6.3，约 1.56MB），发布包 `王冠与山河_0.6.3_可玩版.zip` / `王冠与山河_0.6.3_完整包.zip`。详见 `0.6.0改动记录.md`、`0.6.1改动记录.md`、`0.6.2改动记录.md`、`0.6.3改动记录.md`、`0.6完整计划.md`。
- **0.6.3 验收**：默认 66×43 + 80×56 可选；单主大陆+离岸岛屿+内海（多大陆可选 world:'multi'）；`lake` 湖泊地形（淡水，水师可入湖，不做盐湖）+ 河流重写（填洼→流向→汇流→按流量定宽）；浅迷雾（玩家+AI 同规则）；区域天气三带 + 多年气候周期；2D 羊皮纸滤镜 + 3D 近景（demo 原样全量搬入：`js/ui/map3d.js` 由 `tools/gen_map3d_demo.py` 从 `map_demos/map3d_full.html` 生成；左键选中/右键下令）；省数据结构+省界金线显示。机制 376、UI 套件 17 套、50 局 49/50、五局全存活。
- **0.6.2 已知问题（可放进 0.6.3 修）**：AI 不用资源贸易/军粮比例/专属改良；实时战场仅玩家主动野战、每方只用前 8 个师、组织度士气补给未进战场、地形为河/丘/林近似；龟缩路线长期垫底；教程为章节文字；试玩脚本的 `?seed=` 曾不生效（已改为 `LC.UI.showStart(seed)` 固定种子，五局并行脚本 `tests/run_play_parallel.py`）。
- 以下为 0.5.5 验收状态（历史基线）：
- 最新可玩版本：**0.5.5 + UI v0.2**——**0.5 大版本全部完成**（0.5.0 → 0.5.5；`C.VERSION 0.5.5`），UI v0.2 已接入并验收（深青灰金属 + 鎏金 + 暗红牌匾 + Art Deco 角花；羊皮纸地图另做）。改动见 `UI_v0.2接入与验收记录.md`、`0.5.5改动记录.md`、`0.5.4改动记录.md`、`0.5.3改动记录.md`、`0.5.2改动记录.md`、`0.5.1改动记录.md`、`0.5.0-fix1改动记录.md`、`0.5.0-fix2改动记录.md`、`0.5.0-fix3改动记录.md`；计划见 `0.5完整计划.md`。
- 已交付文件（在 `D:\game`）：
  - `王冠与山河.html`（单文件，722,757 bytes，约 705.8KB；含 UI v0.2）
  - `王冠与山河_原型0.5_可玩版.zip`、`王冠与山河_原型0.5_完整包.zip`（本轮重打）
  - `更新报告_0.1-0.4.md`、`0.4反馈修复记录.md`、`0.4.3改动记录.md`、`0.4.4改动记录.md`、`0.5改动清单.md`、`0.5.0改动记录.md`、`0.5.0-fix1改动记录.md`、`0.5.0-fix2改动记录.md`、`0.5.0-fix3改动记录.md`、`0.5.1改动记录.md`、`0.5.2改动记录.md`、`0.5.3改动记录.md`、`0.5.4改动记录.md`、`0.5.5改动记录.md`、`UI_v0.2接入与验收记录.md`、`真人试玩_说明与反馈表.md`
- 质量状态（UI v0.2 验收，2026-12-18）：
  - `mechanics_test.js` **319 项全过**；`STRESS=1` **320 项全过**（30 种子 × 120 回合无异常，captures=142）；`core_test.js`、`map_probe.js medium/huge` 通过。
  - UI E2E 10 套全过（`tests/REPORT_UI_V02_E2E.log`）；`e2e_ux_055`、`e2e_great_054`、`e2e_culture_053`、`e2e_trade_052`、`e2e_victory_051` 全过；`ui_design_system/test_v02_title/ingame/tabs/focus.py` 全过（`tests/REPORT_UI_V02_SPECIAL.log`）。
  - 固定 50 局套件（`tests/suite_50_v0.5.5.md/.json`）：**43/50 存活**（龟缩 4/10、均衡 10/10、征服 9/10、爆铺 10/10、文化 10/10；UI 改动不影响规则）。
  - UI v0.2 真实 UI 五局（`tests/play_0.5.5_ui_v02_results.json`）：A 青芜-3771/济北 1335 #1 高分、B 云梦-1880/青冥 1368 #1 高分、C 长河-3079/西凉 1017 #1 高分、D 长河-2541/北朔 758 #3、E 沧澜-6865/青冥 457 #4；五局均存活 121 年，均完成五项开局引导并领取奖励。
- UI v0.2 接入（详见 `UI_v0.2接入与验收记录.md`）：`index.html` 引入 `css/ui-v02.css` 与 `js/ui/indie.js`；`js/ui/ui.js` 改分组顶栏/城市页头部，`js/ui/main.js` 先走主菜单；`tools/build_single.py` 支持多张样式表；`tests/cdp.py` 自动过主菜单/过场；备份 `ui_design_system/backup_before_v02/`。旧 `css/style.css` 未清理，新规范由 `ui-v02.css` 覆盖。
- 0.5.5 改动（详见 `0.5.5改动记录.md`）：玩法说明补全；顶栏「更多」折叠；前五回合五项任务引导（奖励 30 金+5 威望）；文化/信仰/地形 tooltip；`e2e_ux_055.py`。
- 已知后续项（不阻塞 0.5）：经济/文化胜利自然达成偏难；龟缩存活 4/10；自动路线伟人偏多；地图生成/大陆架/生产力分配与 0.6 战略资源仍延后；旧 `css/style.css` 清理列入后续。
- 0.5.4 改动（详见 `0.5.4改动记录.md`）：文豪/工师/大商/名将四位伟人（独特特质 + 5 年冷却主动能力，可拜将/任官/外放，会老死/被俘）；5 个教派择一、7 座神庙产信仰、40 信仰换 5 年神眷、传教依赖商路/姻亲/文化优势；AI 择教与祈请神眷；同教商路 +10%。
- 0.5.3 改动（详见 `0.5.3改动记录.md`）：文化加速国策（25 文化/年）、12 张文化政策卡（8 槽，国策「礼乐制度」+2 至 10 槽）、文化胜利（影响力份额 40% + 2 奇观 + 5 年）；国策主支线扩至 7 层并加 3 条支线、更多互斥；开局随机 10 个白/蓝/紫/金词条并取 2 正 1 负；8 个词条触发事件。
- 0.5.2 改动（详见 `0.5.2改动记录.md`）：商路/贸易协定、愿签意愿、关税、禁运、倾销/垄断商战、AI 主动签约与战争禁运；外交页商贸面板；贸易金并入年度收入；经济胜利三阈值（55% / 5 年 / 顺差>0，份额可调 50～60、保持可调 5～10、顺差下限可调）；战争/禁运断贸并按条件清零保持年数。
- 0.5.1 改动（详见 `0.5.1改动记录.md`）：统治/一统/120 年高分胜利与胜利弹窗/继续沙盒；时代阶段开拓→争霸→一统→盛世、顶栏下一目标、阶段事件；80 年后 10 个后期危机事件；奇观争夺世界消息、文化替代/夺回/超越目标；科技与国策成本曲线后移；终局编年史＋史评；经济/文化胜利接口（经济已由 0.5.2 接入）。
- 0.5.0-fix3 修复（详见 `0.5.0-fix3改动记录.md`）：赠礼改为双边加关系；奇观先建成者独占并中止其他城队列/退预付款；战损累计满 100 点折 1 队减员；新增沙漠平原地形并禁普通牧场，牧马地/军马场不落沙漠；牧场改 +1 生产；关隘优先连通不同区域；水师分列战船/运输船并拉开数值；矿冶 140%、商埠 160% 但增长/城防 -15%，军镇城防实际生效。
- 0.5.0-fix2 修复（详见 `0.5.0-fix2改动记录.md`）：工程队不再误显示拓荒队的绿色可建城高亮；驰道改在高亮后绘制、加粗描边，孤立路段显示「道」标记；资源点与对应特殊改良徽记去重（五类）；工程队面板架桥显示实际 10/25 金与营造术要求；zip 改名为「原型0.5」。
- 0.5.0-fix1 修复（详见 `0.5.0-fix1改动记录.md`）：50 局套件补上宣战通报/索贡/求和弹窗应答与紧急征召；分数说明统一从 `C.SCORE_FORMULA_TEXT` 读取；开始/帮助副标题改 0.5；科技全部研完时顶栏/科技页/岁末摘要显示「科技已尽」；真实 UI 五局试玩见 `tests/play_0.5.0_ui_report.md`。
- 0.5.0 改动（详见 `0.5.0改动记录.md`）：宣战预警（边报 1~2 年）/宣战通报弹窗/大国索贡（交贡或拒绝）/防御提示（结束本年确认列「敌军逼近/城防薄弱」）/求和提案（玩家决定，可能带赔款）/紧急征召（3 年冷却）/一键委任（朝堂页）；战斗微操中档（三阵型＋野战三阶段逐阶段下令：稳守/突击/包抄/撤退；攻城单指令＋阵型主力系数）；外交三小改（停战冷却 5 回合、宣战代价 威望-5 稳定-2、背盟 -15）；天气预告（顶栏「明年」）；大河桥分级（小 10 金 / 大河 25 金且需营造术 / 耗工程队行动力）＋航海涉渡大河（+2 行动力）。
  - 未做/简化：AI「每 N 年最多吃几城」未做；地图上标边境/薄弱城未做（只在确认清单）；索贡只对玩家；微操只到野战逐阶段；架桥 UI 的 25 金/营造术提示由 0.5.0-fix2 补齐。
- 0.4.4 改动（用户 11 条反馈，做了 10 条；详见 `0.4.4改动记录.md`）：
  - Bug：生产队列回退显示（队首真实进度/其余排队中）；朝臣合计「++」双加号；海战战力恒 0（战船/运输船纳入战力构成，运输船与战船数值可见）；自捏君主家庭年龄（君主 18 岁→君后 16~22、子女 1~2）。
  - 小功能：小地图改清晰直绘；拓荒队占 1 运输位登船（可跨海建城）；超大图 60×40 + 山脉噪声按图幅归一化；5 种战略资源特殊改良（冶铁场/军马场/盐井/官仓/书院，仅限对应资源点）；军团页「本国军团」列表（可行动优先、点击选中）+ 地图上己方 mp>0 单位金色圆环高亮。
  - 未做：**第 6 条战斗微操（中档：布阵+每阶段下令）留到下一批（0.5）**。
  - 固定 50 局套件（`tests/suite_50.js` → `tests/suite_50_v0.4.4.md`）：**39/50 存活**（龟缩 6/10、均衡 8/10、征服 8/10、爆铺 10/10、文化 7/10；0.4.3 为 38/50，差异来自随机数流分叉）。
- 0.4.3 六局试玩（`tests/playthrough_0.4.3_six_report.md`）：
  - 第 1 局 Edge 真实 UI（补强后的自动策略）：seed 青芜-7361（河内），**存活 121 年、812 分第 3**，1 城 16 口、23/23、0 奇观（41 年曾 4 城 2 奇观，中后期被 AI 夺走）。
  - 第 2–6 局 Node `six-1`：龟缩 **77 年被赤雁所灭**；均衡 740（第 5）；征服 631（第 5）；爆铺 961（第 4，3 城 48 口 32 队 899 金）；文化 809（第 5，1 城 3 奇观）。
  - 稳健性：另 4 个种子 × 5 策略 **20/20 存活**（合计 24/25）；均衡/文化/爆铺都拿过第 1。
  - **固定 50 局套件**（`tests/suite_50.js` → `tests/suite_50_v0.4.3.md/.json`，10 种子 × 5 策略）：**存活 38/50**；各策略存活：龟缩 **2/10**、均衡 10/10、征服 9/10、爆铺 10/10、文化 7/10。龟缩在 8 个种子 37～107 年间被灭 → AI 真打后单城死守非常脆，急需 0.5 A（预警/防守/紧急征召）。均衡 10/10 且平均名次 1.7，爆铺 10/10 平均名次 1.8。
- 历史可玩文件：`王冠与山河_0.4.2.html`（0.4 第四版 + 13 条修复的单文件快照，SHA256 DCA67E6B…D946，= `tests/snap_0.4.2.html`），供用户回玩 0.4.2。
- 0.4.2 六局试玩（上一批，`tests/playthrough_0.5_six_report.md`）：UI 旧策略 33 年亡；Node 五策略全存活（龟缩 733 / 均衡 1325 / 征服 1833 / 爆铺 2460 / 文化 860）。0.4.2 快照复现（`tests/playthrough_0.4_fix1_recheck_run2.md`，seed 赤霄-9534）53 年亡 → 已定性为旧自动策略太弱（不授官、守军按军团数），0.4.3 已补强脚本。
- 诊断报告：`tests/diag_ai_wars.md`（AI 宣而不打的根因与修复对照）。
- 早期报告：`tests/REPORT_0.4_TEST.md`、`tests/REPORT_0.4_FINAL.md`（修复前）；`tests/REPORT_0.3_QA.md`。

## 版本内容速览（开发/对接时不用重读全部历史）
- 0.1：原型（5 国、120 年、城市/科技/国策/朝堂/继承/事件/评分）。
- 0.2：A 战争与地图（战前评估、三阶段会战、克制、河/关隘/战略点、缩放小地图）；B 内政与朝堂（工程队、镇/专精/升格、朝臣任务、港口水师、海寇）；C 叙事（国史页、史评、国殇典礼、亡国者列传）。
- 0.3：真实水师（战船/运输船/登船登陆/海战）、航海术/远洋术、河格、回合结束确认、地图放大（28×19/38×25/48×32）、小地图色块、联姻、夹击、新手引导、两职、事件 51。
- 0.4：自捏君主（36 点、2 正 1 负）、朝臣/国君经验与培养、察举求贤、军队成长（Lv.1～5）、人口文教产出、6 奇观、3 风味国策、6 天气、3 新地形（沼泽/疏林/高原）、视觉强化、预设行军令、事件 59。
- 13 条反馈修复（详见 `0.4反馈修复记录.md`）：勇武加入领军攻防；小地图重做（离屏平滑、220×150）；主地图斜纹+粗国界；女公子→千金/女儿；关系显示 1 位小数；朝臣卡片重排；行军令立刻用余下行动力并后续每年自动前进、到达提示；培养按钮写明置灰原因；AI 扩张上限降为 5 城、概率下调；开局金 80、城市金收 3+人口×0.3、拓荒队 18金/26生产；可培养人才纳入回合确认待办；16 特质加强并补文案。
- 0.4.4（详见 `0.4.4改动记录.md`）：生产队列显示、双加号、海战战力（舰船纳入 powerDetail/compOf）、自捏家庭年龄、小地图清晰直绘、拓荒队占 1 运输位跨海登船、超大图 60×40＋山脉噪声归一化、5 种资源点特殊改良、本国军团列表＋可行动单位地图金环；战斗微操留 0.5。
- 0.4.3（详见 `0.4.3改动记录.md`）：计分改权重（城市递减、奇观 30、科技 6、国策 5、威望 0.9、文化开方 ×4、金 0.005）；军饷超 20 队后每队 +0.8%（封顶 ×2）；国库 >800 岁末赏赉折威望（100 金=1）；AI 行军修 pathStep 己方城挡路、findPath maxStep/assumeWar、宣战可达性；自动试玩脚本守军按队数并补授官。

## 0.5 计划（2026-12-18 已定稿，`0.5完整计划.md`；0.5.5 已完成（0.5 大版本完成），下一阶段待定）
- 批次：0.5.0 战争可读性与微操（已完成）→ 0.5.1 胜利与时代目标 → 0.5.2 商贸商战+经济胜利 → 0.5.3 文化国策深度+随机词条 → 0.5.4 伟人+轻量宗教 → 0.5.5 收尾 UX。0.6 留：世界地图/资源系统/前线大改/深度天气。
- 已确认参数：经济胜利＝贸易份额 50%～60% + 保持 5～10 年 + 顺差为正，三者做成可调。
- 当前进度：**0.5.5 已交付，UI v0.2 已接入并验收（C.VERSION 0.5.5），0.5 大版本完成**；下一步待用户定 0.6 或真人试玩反馈。地图生成/大陆架/生产力分配仍待排期；B 局围城日志仍待完整复核。0.5.1 的 50 局套件龟缩存活为 3/10，修复批 3 当时为 8/10。

## 工作模式（用户确认的 A 模式）
- **用户只在这一条主会话（对接会话）里提需求清单**；对接人是唯一窗口，不用用户开多个会话。
- 对接人负责：分诊 → 拆批 → 派子智能体 → 做核心/跨文件改动 → 整合 → 跑测试 → 更新 `HANDOFF.md`/`DECISIONS.md` → 打包 → 向用户一次汇报。
- 子智能体（`subagent`，新上下文，不用 `subagent_fork`；同一任务反复做用 `send_message` 续用）负责：独立、只读少量文件、可落盘的任务（事件文案、测试回归、文档、资料、独立小模块）。每个任务必须写明工作目录、可写范围、验收；结果用文件落盘，最终只回一行。
- **并发上限**：当前系统并发上限为 8。用户已同意放宽到 **4～5 个**；但平时按默认 **≤3 个**，真正互相独立且写入范围不重叠时才临时到 **4～5 个**；同一文件（`game.js`/`content.js`/`ui.js`）同一时间只能一个人改；跨文件核心与整合不外包。
- 成本参考：2026-12-16 谷时（DeepSeek-V4.1-Flash High）两个轻量辅助合计约 ¥0.2，一次完成无返工；长主会话每轮重发全部历史越往后越贵。
- 主会话变长（变慢/变贵/健忘）时：对接人先把当前状态写进本文件，然后**用户开一个新的“对接会话”**并贴开场提示（见文末）。不是每个问题都换会话，而是每隔一长段换一次交接。

## 环境与常用命令（工作目录 D:\game）
- Node：`D:\deepseek\resources\runtime\primary-runtime\dependencies\node\bin\node.exe`（PATH 里没有）。
- Edge 无头 CDP 测试：`python tests\e2e_ui*.py`（需要 `$env:PYTHONIOENCODING='utf-8'`；`tests/cdp.py` 的 `Browser.end_turn()` 处理回合确认弹窗）。测试会生成 `tests/edge-*` 与 `__pycache__`，跑完要清理（qa-runner 已自动清）。
- 机制/核心/地图测试：
  ```powershell
  $node = 'D:\deepseek\resources\runtime\primary-runtime\dependencies\node\bin\node.exe'
  & $node tests\mechanics_test.js      # 期望 passed: 319
  & $node tests\core_test.js
  & $node tests\map_probe.js medium
  ```
- 单文件重建：`python tools\build_single.py` → `王冠与山河.html`。UI/JS 改了以后必须重建，并跑 `python tests\e2e_ui7.py`（它会验证单文件可独立运行）。
- 试玩脚本：`python tests\play_055_ui.py`（0.5.5 单文件真实 UI 五局，含开局任务/全系统策略）；`python tests\play_054_ui.py`（0.5.4 宗教/伟人 UI 五局）；`python tests\play_053_ui.py`（0.5.3 文化 UI 五局）；`python tests\play_052_ui.py`（0.5.2 商贸 UI 五局）；`python tests\play_051_ui.py`（0.5.1）；`python tests\play_050_ui.py`（0.5.0）；`python tests\e2e_play_0.4_fix1.py`（旧版真实 UI 试玩）；`& $node tests\playthrough_0.5_strategies.js six-1`（Node 规则层五策略，含 0.5.2 贸易）；`& $node tests\suite_50.js v0.5.5`（固定 50 局）；`tests\diag_ai_wars.md` 为 AI 战争诊断。
- 参考打包命令（PowerShell，中文文件名没问题）：
  ```powershell
  Compress-Archive -Path @('index.html','play.bat','README.md','0.5改动清单.md','0.4反馈修复记录.md','0.4.3改动记录.md','0.4.4改动记录.md','0.5.0改动记录.md','0.5.0-fix1改动记录.md','0.5.0-fix2改动记录.md','0.5.0-fix3改动记录.md','0.5.1改动记录.md','0.5.2改动记录.md','0.5.3改动记录.md','0.5.4改动记录.md','0.5.5改动记录.md','真人试玩_说明与反馈表.md','更新报告_0.1-0.4.md','css','js','王冠与山河.html') -DestinationPath '王冠与山河_原型0.5_可玩版.zip' -Force
  Compress-Archive -Path @('index.html','play.bat','README.md','ROADMAP_0.3.md','ROADMAP_0.4.md','0.5改动清单.md','0.4反馈修复记录.md','0.4.3改动记录.md','0.4.4改动记录.md','0.5.0改动记录.md','0.5.0-fix1改动记录.md','0.5.0-fix2改动记录.md','0.5.0-fix3改动记录.md','0.5.1改动记录.md','0.5.2改动记录.md','0.5.3改动记录.md','0.5.4改动记录.md','0.5.5改动记录.md','真人试玩_说明与反馈表.md','更新报告_0.1-0.4.md','css','js','tools','content_drafts','王冠与山河.html','tests','shots') -DestinationPath '王冠与山河_原型0.5_完整包.zip' -Force
  ```
- 可用子智能体（目前存在、可用 `send_message` 续）：`event-writer`（事件写作/并入 content.js）、`qa-runner`（测试回归/小修文档/报告）。

## 待办 / 下一步
1. **真人试玩**：把 `王冠与山河.html` / 0.5.5 可玩包 + `真人试玩_说明与反馈表.md` 发给真人；收回反馈后按频次回填。
2. **下一步**：待用户决定先做 0.6 战略资源方向还是先按真人试玩回填平衡（经济/文化胜利可达性、龟缩存活、伟人数量）；UI v0.2 已接入，旧 `css/style.css` 清理、地图生成/大陆架/生产力分配仍待排期；B 局围城日志仍待完整复核。
3. **画面重做**：用户已选方向——**大地图用样张 1（羊皮纸手绘风），UI 边框用样张 2（深青灰金属+古铜金边）的风格，并且大地图与其余 UI 分开设计**。样张在 `generated/images/`：样张1 `image-da255a86.jpg`、样张2 `image-99bb4614.jpg`、样张3 `image-0559c759.jpg`（图中文字是 AI 乱码，只做风格参考）。下一步可先出“分开设计”的两张样张（整屏合成 + 地图/UI 组件规范），再按“地图层（Canvas 2D 引画/晕渲/边界，约 1～2 周）→ UI 换皮（约 1～2 周）→ 整合动效”实施；WebGL 2.5D 留作后续选项。尚未开工。**（2026-12-18）UI 侧已在 `ui_design_system/` 独立出稿：v0.2 设计系统 + 整屏排版稿 + 主菜单/过场/音效样稿 + 城市面板稿 + 战略资源稿；游戏本体尚未换皮。**
4. 其它未做（0.4 范围外）：联机（需后端另立项）、河格全图化、AI 主动建港口/水师/工程队、后期数值与目标平衡（科技/国策约 100 年点满）。
5. 可选基础工程：启用 Git（目前没有提交历史，建议每可玩版本提交一次）。
6. **0.6 已定稿（2026-12-19，用户逐条拍板）**：0.6A 战略资源（铁/马＝战略，盐＝经济，粮＝人口+军粮+余粮；贸易卖库存/卖产出；资源点底子+专属改良叠加）→ 0.6B1 战争经营层 B 档（组织度/士气+补给+ZoC+战线+框选）→ 0.6B2 battle_demo2 手动指挥进实时战场（自动结算沿用现有）→ 0.6C 地图/天气（66×43 默认+80×56 可选；单主大陆+内海+离岸岛屿/海峡/大陆架，多大陆可选；淡水/海水+湖泊+河流重做；浅迷雾双方受限；区域天气+多年周期按纬度/气候带；2D 羊皮纸远景+3D 近景双模式+3D 全量拾取）。0.6 预留省数据结构+省界显示，省制玩法放 0.7。新手教程 0.6 内做。详见 `0.6完整计划.md` 与 `DECISIONS.md`「0.6 定稿」；设计文档 `ui_design_system/战略资源系统_0.6设计.md`。每版本真实 UI 试玩 5 局并修 bug。

## 不要踩的坑
- 不要一次性把主会话塞满日志/全文；子智能体用文件落盘 + 一行回传；主会话用 grep/read 片段而不是通读几千行文件。
- 不要两个写入者同时改同一个文件（尤其 content.js/game.js）；派单前写清可写范围。
- 改完 JS/CSS 后要重建单文件 + 跑测试 + 清理 `tests/edge-*`、`__pycache__`，再打包。
- 试玩/测试里别把“AI 占位/偶发失败”直接当游戏 bug；先看 `errlog`、报告与失败项。
- 中文文档修改用 write/edit（或 Python），不要用 PowerShell 5.1 的 Get-Content/Set-Content 直接读写中文文件（会乱码/损坏）。
- 交互铁律：用户的问句先回答并给选项，等确认再动手；只做当轮明确要求的动作。

## 新对接会话开场提示（复制给新会话）
> 你是《王冠与山河》（D:\game）的**唯一对接会话**。先读 `HANDOFF.md`、`CODE_MAP.md`、`DECISIONS.md`，需要时再看 `0.5改动清单.md`、`README.md`、`更新报告_0.1-0.4.md`；不要通读全部历史。你负责分诊、拆批、派子智能体（新上下文、产物落盘、只回一行；默认最多 3 个并发，独立任务可到 5 个）、做核心跨文件改动与最终验收；同文件同一时间只有一个写入者。每批结束跑测试、更新 `HANDOFF.md` 与 `DECISIONS.md`、重建单文件并打包。本会话的任务：<填当前任务>。先用自己的话复述你理解的项目现状与本次范围，再开始。交互规则：我的问句先回答并给选项，等我确认后再动手。回答尽量简短、结论优先。


---

## 0.8.0 交接（2026-12-30）

- 版本 `C.VERSION = 0.8.0`；单文件 `王冠与山河.html` 已重打（23 scripts，~13.7MB）。
- 新文件：`js/core/game_parts/32_frontier.js`（战线和约）、`tests/trait_roll_test.js`、`tests/frontier_peace_test.js`。
- 改动：`js/core/content.js`（VERSION、20 个新词条、TRAIT_EVENTS 28 条）、`js/core/game_parts/00_core.js`（词条池 24/12、稀有度、roll/reroll、apply 候选校验）、`js/core/game_parts/99_finish_export.js`（导出 4 个 frontier 函数 + 2 个 roll 函数）、`js/ui/ui.js`（自捏抽卡卡片/重抽；外交「以战线为界」）、`css/ui-v02.css`（.cr-card 等）。
- 回归命令：`node tests/trait_roll_test.js`、`node tests/frontier_peace_test.js`、`node tests/mechanics_test.js`、`node tests/border_0732_test.js`；浏览器端套件 `python tests/run_ui_suite_060.py`。
- 自玩（0.8.0）：`node tests/playthrough_0.5_strategies.js suite-01/suite-03/suite-08` 各 200 年 5 策略跑通无报错。
- 未提交 git（工作区改动待用户决定）；0.8.x 计划见 ROADMAP_0.8.md §5；0.9 计划见 ROADMAP_0.9_系统深化与UI升级.md。


---

## 0.8.1 交接（2026-12-30）
- VERSION 0.8.1；content.js 追加 42 条词条事件（ot_ 20 / et_ 22），EVENTS=166；新增 tests/trait_events_upgrade_test.js。
- 单文件已重打。


---

## 0.9.0 交接（2026-12-30）
- VERSION 0.9.0；新 `css/tokens.css`；`mm.MODES` 7 个（+supply/threat）；`ui.js` 抽屉 2.0（side-chips/side-tip/side-seg/side-foot/ol-quick + 键盘 0/[ ]/Esc）；`overlays.js` 战前评估 2.0；`map3d.js` 接 supply/threat。
- 单文件重打（23 scripts，~13.8MB）。e2e：mapmodes/mapmodes3d/ui4/eu_layout 全 PASS。


---

## 0.9.1 交接（2026-12-30）
- VERSION 0.9.1；新 33_rebellion.js（processProvinceRebellion，岁末管线）；ui.js 国策卡片/科技时间线/时代评定三选一（包装 U.showEraChoice）/资源账 2.0；tests/rebellion_test.js。
- gen_game_js 已重建（15 parts）；单文件重打。


---

## 1.0.0 交接（2026-12-30）
- VERSION 1.0.0；新 44_vassal.js（tryVassalize/processVassalTribute/isVassalOf/vassalOf/tryGrandPeace）；ui.js 外交页「招为附庸」；tests/vassal_test.js（76 条）。
- 19 个 game_parts → game.js；单文件重打。
- 未做：海战/水师、AI 议价卡 UI、frontier-grand 的 UI 按钮（core 已导出 tryGrandPeace）。


---

## 1.0.1 交接（2026-12-30）
- VERSION 1.0.1；新 55_naval.js（resolveNavalBattles/navalPower/fleetNavalPower/isNavalFleet；岁末挂载）；ui.js 议价卡 .bargain-card + #fpIndemnity 全款和约 + 附庸标签；tests/naval_test.js。
- 单文件重打；全部 node 回归绿；自玩 3×5 策略 finished。

---

## 1.1（2026-12-31）命名中性化 + 城市详情页美术 prototype
- content.js：国名 51 个改中性意译（成周→月湖、汝阴→云岭、颍川→白谷、玄梁→霜港、山阳→霜谷…）；cityPre/citySuf 换新词根（长度不变 72/58，保 RNG 稳定）；建筑 13、镇专精 4、官职（大司马→元帅、丞相→首相、令长→市长）、9 个科技名已换；姓氏/名字池各混入 20/46 个西式名（池长不变 50/120）。
- 新 css/city-art.css（由 tools/gen_city_art.py 生成：内联 49KB 深靛编织纹理 + 深靛旧金组件样式）：城市页包 .cp-art；cp-head 徽章纹章（中性星形盾徽）、衬线金字标题、金线分隔、刻痕条仪表盘、金质按钮/下拉；index.html 引入；ui.js renderTabBody city 包 .cp-art。
- 规则/UI 测试全绿（mechanics 507、trait_roll、trait_events、frontier 55、rebellion、vassal、naval）。截图 shots/city_art_proto.png / city_art_proto2.png。
- 对照表：命名对照表_1.1.md。版本号仍 1.0.1（prototype）。


---

## 1.1.0（2026-12-31）去中式（命名 + 文案）+ 深靛旧金美术铺满全站

- **命名中性化**（content.js，id 全不变、五个名字池长度不变 72/58/50/120/51 保 RNG）：国名 51、cityPre/citySuf 词根、建筑 13、镇专精、官职（大司马→元帅、丞相→首相、令长→市长）、9 科技、姓氏混 20 西式 + 名字混 46 西式；对照表 `命名对照表_1.1.md`。
- **文案去中式**（content.js，374 条规则 / 937 处）：诏书→布告、朝堂→宫廷、朝臣→官员、郡县→各地、太守→行政官、百姓→民众、宗庙→神殿、社稷→国家、朕/寡人→我 等；TRAITS 名：虔敬→虔诚、营造之君→建设之君、好学士→博学之君、善贾之君→商才之君、纵横之君→外交之君、万人敌→绝世名将、陶朱之才→商界奇才、王佐→辅政、圣王之资→贤明之资、暴君之相→暴虐之相、天命所归→众望所归；国策风味线：法家·变法→法理·变法、纵横·邦交→外交·邦交、货殖·商工→商贸·商工、官制·铨选→官制·选任、FLAVOR：罗马/埃及/华夏→内海·环海帝国 / 河洲·河谷的赠礼 / 礼乐·天下秩序。`id`/key 全部未动。
- **美术铺满**：`U.renderTabBody` 统一把 10 个抽屉页包 `.cp-art`；`css/city-art.css` 追加 447 行 / 216 条规则，用 `#tabContent .cp-art …` 压过 ui-eu4 的 ID 选择器：卡/按钮/标签/进度条/国策卡 `.fcard`/科技时间线 `.tl-*`/时代评定 `.era-*`（全局，弹窗在 overlay 里）/外交 `.civ-row/.bargain-card`/朝堂 `.char-row`/编制 `.tpl-*`/史册 `.log-entry/.rank-row`/队列 `.queue-row/.bldg-row` + `.modal` 容器换深靛渐变+金边、`.modal-title` 烫金衬线。抽屉底栏撤销；地方长官改为「官员名册」卡（治/智/武/魅 chips，点卡任命，`.gov-native` 隐藏 select 保旧逻辑）。
- 验证：headless Edge 10 个 tab 仍渲染、卡计算值 `rgb(14,30,48)` 深靛渐变、era 弹窗深靛、console 0 error；`e2e_ui8.py`、`e2e_ui_eu_layout_0722.py` PASS；node 回归全过（mechanics 507、trait_roll、trait_events、frontier 55、rebellion、vassal、naval）。
- 截图：`shots/city_art_proto2.png`（城市页）、`art_roll_after_focus.png`、`art_roll_after_tech.png`、`art_roll_after_diplo.png`、`art_roll_after_era.png`、`art_roll_after_modal.png` 等。

---

## 1.1.1（2026-12-31）西式姓只配西式名
- `00_core.js` `uniqueFullName`：姓在西式姓池（新增 `C.NAMES.westSurnames`）→ 名只从 `C.NAMES.westGiven` 取；中式姓 → 名从 `C.NAMES.given` 剔除西式名后的中文名取；不再中西混搭。旧五个名字池长度未动（50/120/72/58/51）。
- 探针（6 局全人物 271 人）：西式 104 / 中式 167，0 混搭。
- 回归全过：mechanics 507、trait_roll、trait_events、frontier 55、rebellion、vassal、naval、border 5、rule_pack 12。版本 1.1.1，单文件已重打。
