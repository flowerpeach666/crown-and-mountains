# CURRENT · 当前状态（新会话先看这一页）

> 更新时间：2026-12-30
> 本页只写“现在在哪”，历史细节看 HANDOFF.md 最新一条，决策看 DECISIONS.md，bug 台账看 BUGS.md，协作规则看 WORKFLOW.md。

## 0.7.32 改了什么（2026-12-29～30）

1. **国界修复**：3D 国界删掉「内湖整块并给相邻多数国家」的 `effOwner` 并湖逻辑、并取消"邻居未探明就跳边"的过滤——3D 国界与 2D 领土（只认 `t.owner`）同源；修掉 2D/3D 国界范围不一致与野外幽灵紫色国界。
2. **编制工坊独立入口**：顶栏新增「编制」图标（`i-quill`，`U.TAB_LIST` 加 `tpl`）；新增 `U.tplHTML()` 页（新建/编辑/删除编制），军团页底部原「军团编制」块改为「打开编制工坊 →」按钮；`tpl-new/tpl-edit` 都切到 `tpl` 页。
3. **战略点与战略资源合并**：新增 `featureRevealed(st,civ,feature)`（导出 `G.featureRevealed/resourceRevealed/featureResource`）；铁→铁器、马→骑术、盐→铸币、粮→农耕术、文脉→文字（`FEATURES.scholar.revealTech='writing'`）研究前不显示资源点徽记/提示/3D 模型且不给加成；发现并领有才给基础加成（原战略点 mods + 地块产出 + 资源等级产出），专属改良更多。`civMods`、`cityYields`、2D `drawFeature`/`tileTip`、3D prop 模型与 3D 内 2D 小图均已接 `featureRevealed`。
4. **访问统计**：`index.html` `</head>` 前加百度统计 script（`hm.baidu.com/hm.js?71eae5e9850215ad187a7c076c6d58ce`，siteId 23825575）；GitHub Pages 同链接已更新（0.7.32 commit 76802cc；百度统计版 06c9a35）。
5. **验证**：mechanics 507 通过（新增 2 条 0.7.32 断言）；规则包 0.7.24～0.7.31 全过；全量 38 套 UI **38/38 全过**（修 5 条过时断言：ui3 支线节点 11/6、late_073 65%、culture_053 3 奇观、fog 阈值、ui7 百度统计白名单；garrison 测试隐藏 outliner）；border_0732_test 5 过；b008（0.7.31b 后）V2/V3 仍 XFAIL；50 局套件 v0.7.32 **44/50 存活**（0.7.31 为 46/50）。

## 当前基线

- **版本：0.7.32**（0.7.31b 平衡温和档 + 0.7.32 国界修复 / 独立编制页 / 战略点+战略资源合并 / 百度统计）
- **git**：最新见 `git log`（0.7.31b→a050aec、3D 镜头跟随修复→95574d6、0.7.32→见最新提交）；不再有未提交改动。
- **唯一可玩包**：`王冠与山河.html`（单文件，约 13.7 MB，已由 `python tools\build_single.py` 重建为 0.7.32）
- 0.7.32 已打快照/zip：`王冠与山河_0.7.32.html`、`王冠与山河_0.7.32_可玩版.zip`（17.5MB）、`王冠与山河_0.7.32_完整包.zip`（21.4MB）
- 源码入口：`index.html`（3D 需要 `map_demos/`；单文件已内嵌）

**B-008 新策略试验（2026-12-30，测试侧）**：按用户策略改 vdom/vuni bot——爆铺→五建筑→弓骑队（6弓+6骑）→工程队改良→再打。跑 `b008_victory_200` 仍 XFAIL（V2 5城101师0都；V3 8城138师1都）。瓶颈：马（6骑×2马/队，收入只有 0.3/城/年）；加了马够才用弓骑队闸门+爆铺优先牧马地，未变结果。详见 BUGS.md B-008。后来又按「1 晚战滚雪球 + 2 单点突破 16 队守 + 3 务实主力队（4重3步4弓1骑）」合改（maxCities10 / warStart75 / blitzWarDiv150 / blitzStickyGoal true / garrisonDiv16）：V2 2 城 32 师、V3 198 亡国，更差，未提交为正式版本。

## 0.7.27–0.7.31 改了什么（Phase 0–5 玩法计划收口，2026-12-28）

1. **Phase 1 镇做深（0.7.27）**：镇专精两级——`townSpecLevel/townSpecEffect/townSpecDesc`、`G.upgradeTownSpec` 升 Lv.2（人口 ≥4，60 + 人口×6 金）；Lv.2 数值：农本 粮 +6/增长 +45%、矿冶 折金 175%、商埠 折金 190%/增长 −20%/城防 −20%、军镇 城防 +55%/年 +4 人力（Lv.1 维持原值）。升格为城可选保留「专精底色」（价格 ×1.5）：农本 粮 +8%/增长 +6%、矿冶 生产 +8%、商埠 金 +8%/城防 −5%、军镇 城防 +12%/城人力 +15%；普通升格仍清空专精。`cityYields`/城防已接入（`cityRetainedSpecEffect`）；A4 对账仍一致。
2. **Phase 2 AI 对等参与（0.7.27）**：`ai.js` 新增 `aiFleetTurn`（AI 港口+航海术造 1–2 艘战船并驶到敌港旁执行封锁，rule 与玩家同一套：每港 −8% 贸易额、上限 −24%）、`aiStances`（按邻接敌情自动切换稳守/反击/伏击与阵型；弱者稳守+方圆阵，强者反击/伏击）；AI 按局势选战争目标（失原始首都→夺都；军力 < 对方 1.25 倍→索贡；否则拓土）；AI 战败求和可割让被压近的非都城（`peaceOffers` 增加 `cedeCityId/cedeCityName`，`answerPeaceOffer` 应用 `cedeCity`，`overlays.showPeaceOffer` 显示割城）。
3. **Phase 4 后期国策扩充（0.7.30）**：`FOCUS_BY_ID` 54→79 节点，`FOCUS_BRANCHES` 7→9 分支：变法（r4–r6）/纵横（d4–d6）/货殖（t4–t6）各扩到 6 层；内政/军事/文教/霸业各加 tier 9–10 两个终章节点（g9,g10,m9,m10,c9,c10,e9,e10，minYear 101）；新增「官制·铨选」（og1–og4）与「海权·远洋」（ma1–ma4）两条第 81 年起开放的分支；3 个节点 +1 政策卡槽（g10,c10,og3），6 个节点 `grantPolicy` 免费授予并启用政策卡（e10 reform_policy、r6 law_policy、d6 envoy_policy、t6 maritime_policy、og4 law_policy、ma4 maritime_policy）；`focusState/startFocus` 支持 `minYear`，`completeFocus` 支持 `grantPolicy`。
4. **Phase 3 朝堂内政（0.7.29）**：新增三派（军功/世家/寒门，按朝臣最高属性归类：武略→军功、治国→世家、其余→寒门；要职权重更高；`FACTIONS/factions/charFaction/dominantFaction`）；某派权重 ≥50% 占上风：军功 攻 +3%/防 +2%、世家 金 +3%/生产 +2%、寒门 科研 +3%/文化 +2%；同派好感 +0.25/年、别派 −0.35/年，`getMods` 接入；朝堂页新增派系卡/大臣主张；国君 ≥50 岁且无储君 →「储位未定」事件（`crisis_succession`，三选一，触发一次）。
5. **Phase 5 省级工程与文脉事件链（0.7.31）**：`PROVINCE_PROJECTS/buildProvinceProject`（`31_province.js`）——省水利（70 金，全省粮 +6%/增长 +4%）、省仓（60 金，本省军粮分担 +8%、全省腐败增长 −0.2/年）；新增事件链 scholar_book → `chain_scholar_2` 文脉之争 → `chain_scholar_3` 学统既立。
6. **版本（0.7.31）**：`C.VERSION = '0.7.31'`，标题/制作/开始页版本回退值同步。
7. **验证（0.7.31）**：机制测试 `mechanics` **506 通过**；规则包 0.7.24～0.7.31 共 8 组（42/42/23/20/10/16/13/12 条）通过；UI e2e：`e2e_rulepack_0724`、`e2e_province_071`、`e2e_diplomacy_072`、`e2e_war061`、`e2e_culture_053`、`e2e_ui` 全过（`e2e_ui` 国策支线按钮断言改 9）；`gen_game_js --check` 一致；新增测试文件 `tests/rule_pack_0727…0731_test.js` 与 `tests/e2e_rulepack_0724.py`。**50 局套件与 200 年多种子重跑此前未跑，由子智能体（suite50）补测中，结果以最终落盘为准。**
8. **Phase 0 干净基线（a8823a4 worktree）**：b008 跑了 155s；3 条负向控制全过；`V2_domination` 201 年未胜（7 城 137 师、0 敌原始首都）、`V3_unification` 年 103 因 AI「玄鸟」文化胜利结束（rivalVictory culture，hold 5/5，不是被灭）；suite_50 补测中。B-008 保持 OPEN（详见 BUGS.md）。

## 0.7.23 改了什么（2026-12-23～12-28）

1. **地图优先布局（`e1106cd`）**：右侧抽屉默认收起（按需展开）；抽屉去掉 9 页签导航行，顶部只留页名 + ×；系统入口为顶栏 6 图标（朝堂/国策/科技/外交/军团/国史）+「更多」（城市/省份/纪事）+ 资源账；概览/小地图贴边；顶栏两行（主行 + 工具行）；`#tabs` 已移除，旧 `data-action`/`data-tab` 保留并经 `U.openTab` 路由；2D 滚轮 A-2 光标优先。
2. **玩法可读性（纯呈现）**：`U.yearItems/U.yearAdvice` 至多 3 条「本年要点」，顶栏「本年」、概览顶部、结束确认、岁末摘要同源；结束确认先建议后其余提醒，威胁优先于闲置军团；`U.jumpToCheck` 直达页/选城/选军；战前评估补全各项乘数（补给/组织/士气/天气/战线/堡垒/水师/阵型/地形契合）并可对账；阵型进胜率预估；换将/换编制/换阵型差额模拟（只预估不改结算）；教程/指引/帮助合为《治国手册》三页签；奇观/政策卡/未解锁编制按条件折叠（`details.fold`，按钮全保留）；外交/商贸按国合并、战略物资摘要+展开；朝堂 `U.charRole` 统一在岗显示，`aiCourt` 候选排除 `governsProv`（一键委任不再误调总督）；联动写进决定点（神庙信仰、科技解锁/资源显形、奇观计文化胜利/工师、伟人里程碑）。
3. **地形契合（规则，0.7.23 新机制）**：`31_province.js` 新增 `terrainFitInfo/terrainFitTemplate/terrainFitShareOfComp`；将才取武略/智谋/勇武最高两项（并列都按主）定倾向：武略→丘陵/关隘/高原/森林，智谋→森林/丘陵/湿地/疏林，勇武→平原/草原/荒漠/沙漠平原；主属性每点 +1%、第二属性每点 +0.5%，乘编制适性占比（步→森林/丘陵/沼泽/疏林；弓→森林/丘陵/高原/疏林；骑→平原/草原/荒漠/沙漠平原；重→关隘/丘陵/高原；按兵种数量计），有任意带攻防修正的作战特质再 +2 个百分点，总封顶 +12%，攻防同加；野战/攻城攻守同规则，AI 同用；只改攻防战力，不动行军力/补给/阵型战术；战前、军团页、城市征募三处显示。
4. **文案/事件重写（另一会话，已并入 `5b6ed85`）**：`js/core/content.js` 事件/科技/国策等描述改写，`chronicle.js` 史评改「史官记」，`overlays.js` 终局/亡国旁白；工具 `tools/rewrite_events_apply.py`、`notes/_events_orig.json`、`notes/rewrite_events.json`、`tests/e2e_copy_rewrite.py`。
5. **版本号与文案统一（未提交）**：`C.VERSION` 0.7.22→0.7.23（标题页/制作人员/开始页版本回退值同步）；标题页副标题改「五国并立 · 二百年推演 · 一屏天下」；开始页副标题改「版本 0.7.23」；教程/引导/帮助按现 UI 与现规则改（顶栏图标+更多菜单+抽屉、五纪元、生产队列按权重分摊、本年要点、前 15 年）。
6. **B-008 七城策略自动试玩（只改测试侧）**：`tests/play_074_victory.py` vdom/vuni 改 maxCities 4→7、去掉 maxDiv 与每城 hardCap、`hubRecruit:False`、`queueRecruit:True`、`coreFirst:True`；先爆铺 7 城→每城粮仓/工坊/市集/兵营/城墙→全面爆兵，宣战推迟到 7 城 + 五建筑完成。结果：vdom 第 25 年 7 城、第 40 年核心 7/7，终局 2 城 43 师、无胜利；vuni 第 25 年 7 城、第 35 年核心 7/7，终局 10 城 308 师、无胜利；**B-008 仍 OPEN**。

## 验证结果（2026-12-23～28，0.7.23）

- 机制测试：`node tests\mechanics_test.js` → **506 通过**（新增 5 条地形契合断言）。
- UI 回归（本轮复跑通过）：`e2e_ui`、`e2e_ui2`、`e2e_ui4`、`e2e_ui5`、`e2e_ui6`、`e2e_ui7`、`e2e_ui8`、`e2e_ui10`、`e2e_feel_076`、`e2e_tutorial_060`、`e2e_ux_055`、`e2e_wonders_0716`、`e2e_culture_053`、`e2e_onboard_063`、`e2e_resources_060`、`e2e_diplomacy_072`、`e2e_trade_052`、`e2e_war061`、`e2e_ui_eu_layout_0722`（子agent 自测与主会话复跑）。**全量 38 套与 50 局平衡本轮未重跑。**
- `e2e_ui7`「历代国君显示史评」已随文案统一改为「史官记」通过。
- B-008：`node tests\b008_victory_200.js` 3 条负例通过；V2/V3 为 TODO/XFAIL。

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
- **B-008**：**OPEN**。2026-12-28 在 a8823a4 干净 worktree 复跑 b008（155s）：`V2_domination` 201 年未胜（7 城 137 师、0 敌原始首都）、`V3_unification` 年 103 因 AI「玄鸟」文化胜利结束（rivalVictory culture，hold 5/5，不是被灭）；3 条负向控制 3/3 过；suite_50 补测中。0.7.23 已按用户口径把测试 bot 改为「爆铺 7 城→每城粮仓/工坊/市集/兵营/城墙→全面爆兵」（去 maxDiv/每城 hardCap、关 hubRecruit、开 queueRecruit、宣战推迟到 7 城+五建筑）；vdom 终局 2 城 43 师、vuni 终局 10 城 308 师，200 年仍未达统治/一统。卡点：AI 滚到 200～339 师、主力 MP 3 对首步 4～5、新兵分散、占而不守。需产品拍板：AI 兵力/经济上限、玩家扩军上限或 ZoC/重甲移动规则；未改规则、未降胜利条件。
- **B-009**：FIXED（0.7.22 已清理历史 `_tmp_diag*` 与本轮 Edge 临时 profile；`tests/edge-*` 为可重建运行产物）。
- **M6（部分完成）**：0.7.23 已去抽屉 9 页签行、顶栏改两行、纪事并入国史；单行顶栏、工具入菜单、全屏大页未做（需迁移旧测试）。
- **地形契合平衡未验证**：同时作用于 AI，需多种子/50 局验证胜利可达性；全量 38 套 UI 本轮未重跑。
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

## 下一步

1. **0.7.27–0.7.31 收尾**：改动在 a8823a4 之后的工作区未提交（提交信息由 lead 补，不 push）；50 局套件与 200 年多种子重跑由子智能体 suite50 补测中，以最终落盘为准。
2. **B-008 待拍板**：七城策略已证明 bot 能滚起来，但 200 年仍未达统治/一统（2026-12-28 干净基线 V2 7 城 137 师未胜、V3 年 103 因 AI「玄鸟」文化胜利提前结束）；是给 AI 设兵力/经济上限、提高玩家扩军上限，还是调 ZoC/重甲移动？未改规则、未降胜利条件。
3. **地形契合平衡验证**：同时作用于 AI，需重跑多种子/50 局与全量 38 套 UI；若影响胜利可达性再定是否回调系数（并入 suite50 补测）。
4. **下一规则分支候选**（用户拍板后才动）：防守方战术选择、补给线路（路/桥/渡口/港口/省仓）、地方兵源粮秣、战争目标与和约、水师封锁、朝堂跨岗代价（其中多项已在 0.7.27–0.7.31 落地）。
5. 可选：单行顶栏/全屏大页/合并纪事页签（需迁移旧测试）；手机真机手测；B-002/B-003 手点确认；剧情人物线扩写。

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


---

## 0.8.0（2026-12-30）自捏词条抽卡 + 战线和约

- **自捏君主词条抽卡**（0.8.0 基础版）：词条池扩到 正面 24 / 负面 12（新增 14 正 + 6 负，全是 MOD_KEYS 内修正）；稀有度 白/蓝/紫/橙，权重 60/25/12/3；开局正抽 6 选 2（保底 ≥1 蓝+）、负抽 4 选 1，重抽 2 次；`G.rollCustomRulerTraits` / `G.rerollCustomRulerTraits` / `G.customRulerInfo(st)`；`applyCustomRuler` 只收本次候选（无抽卡记录时回退旧全池校验）。UI：自捏界面改稀有度配色卡片 + 重抽按钮（`ui.js` `showCustomRuler`/`cr-pick`/`custom-reroll`，CSS 追加到 `ui-v02.css`）。
- **词条事件全覆盖**：`TRAIT_EVENTS` 新增 28 条（沉稳/机敏/勤勉/公正/怯懦/体弱/暴烈/多疑 + 20 个新词条），自捏 36 个词条各 1 条 `trait_<id>`（`when.rulerTrait`），`EVENTS` 共 124 条。
- **战线和约**：`js/core/game_parts/32_frontier.js`；导出 `frontierBuildLine` / `frontierOurSide` / `frontierCessionCandidates` / `tryFrontierPeace`。玩家点选 2~4 支有兵军团（相邻格距≤2 成线，空 1 格补中间格），两端沿本行水平延伸到国界/海山/地图边止；从都城 BFS（不穿线）定「我方一侧」；可割城 = 我方一侧 ∧ 与我国土连通 ∧ 距线 ≤5 格，按人口取 ≤3 城，都城可割，割到 0 城灭国；接受门槛 我军力 ≥ 对方 1.2 倍 或 对方厌战 ≥60 或 稳定 <25；过户走 `cedeCity` + 原都省民怨 +20/其余 +12 + `setPeace`（停战 5 年）。UI：外交页交战国行「以战线为界」按钮 → 选军团 → 预览 → 签和约。
- **测试**：新增 `tests/trait_roll_test.js`（19 条）、`tests/frontier_peace_test.js`（55 条）；`mechanics_test.js` 507 通过；`border_0732_test.js` 5 通过；`rule_pack_0731_test.js` 12 通过。
- 0.8.x 后续：开局特质 20 条事件、时代评定 22 个特质事件、更大池子/权重调优。


---

## 0.8.1（2026-12-30）词条升级：开局特质 20 条 + 时代评定特质 22 条 事件

- `TRAIT_EVENTS` 追加 42 条：`ot_*` 20 条（`when.openingTrait`，覆盖 `OPENING_TRAITS` 白/蓝/紫/金 20 个）+ `et_*` 22 条（`when.rulerTrait`，覆盖时代评定 22 个 `mt_*`：立法者/征服者/…/世界大战的胜败者）。
- `EVENTS` 由 124 → **166 条**；新增 `tests/trait_events_upgrade_test.js`（8 条断言全过）。
- 回归：`trait_roll_test.js` ALL PASS、`mechanics_test.js` 507、`frontier_peace_test.js` 55。
- 自玩：`playthrough_0.5_strategies.js` suite-02 / suite-05 / suite-07 各 200 年 5 策略跑通。


---

## 0.9.0（2026-12-30）抽屉 2.0 + 视觉 tokens + 两个新 lens + 战前评估 2.0

- **抽屉 2.0**（ui.js + ui-v02.css）：sideHead 加「上下文头 + 状态 chips」（城：城防/人口/驻军/民怨…；军：师数/行军力/组织度/士气/补给；全局页：金/人力/稳定/军力/科研）；正文顶部加「结论卡 `.side-tip`」（取 yearAdvice/yearItems 第一句）+「分段导航 `.side-seg`」（点药丸滚到对应 .sub-title）；侧栏底部固定 `.side-foot`（本年要点/结束本年/收起）；收起态 outliner 加 4 个速览 chip（金/人力/稳定/军力 → 展开并跳页）；键盘：0 → 第 10 页、[ ] 切分段、Esc 收抽屉（无选中军团时）。
- **视觉 tokens**：新 `css/tokens.css`（与现有变量不冲突的 `--bg-0/1`、`--tok-gold*`、`--ok/warn/bad/info`、`--rar-*`、`--fs-12..26`、`--r-card/btn/chip`、`--sh-1`、`--sp-4..24`、`--t-fast/med/slow`、prefers-reduced-motion、`.tabular-nums`）；index.html 第 7 行引入（最先加载，避免覆盖旧 `--gold/--panel`）。
- **地图 lens**（map_modes.js + render.js + map3d.js 小补丁）：`MM.MODES` 5 → **7**：新增 `supply 后勤`（我军军团所在格按 armySupplyInfo.level 绿/黄/红 + 周围一圈淡色 + 本国城补给半径底色）与 `threat 威胁`（我国前线格橙、交战敌野战军团格深红+「敌」字、腹地淡色）。2D/小地图/3D 均支持；3D 只叠前线/敌军（跳过 calm），opacity 按 mode 调。
- **战前评估 2.0**（overlays.js）：顶部大号胜率主卡（≥70 绿/40-70 金/<40 红 + 一句结论 + 破城伤害）+ 攻守两栏对照拆解 + 「若换阵型 / 换将 / 换编制」对比表（3 阵型全量重算、最佳高亮并给「采用」按钮，复用 attack-form）；保留原 3 个 attack-confirm / 再想想 / 战前布阵按钮与 grid2 两张卡结构。
- **测试**：新增 e2e 断言更新（mapmodes 5→7：e2e_mapmodes_0722.py、e2e_mapmodes3d_0722.py、e2e_ui_eu_layout_0722.py）；`e2e_mapmodes_0722.py` ALL PASSED、`e2e_mapmodes3d_0722.py` ALL PASSED、`e2e_ui4.py` ALL PASSED、`e2e_ui_eu_layout_0722.py` ALL PASSED；node 回归：trait_roll 19、events 8、frontier 55、mechanics 507 全过。
- 自玩：playthrough_0.5_strategies.js suite-01 / suite-04 / suite-06 各 200 年 × 5 策略（见 HANDOFF 记录）。
- 未做/后续：顶栏资源 chips 直接切 lens、`.side-fold` 折叠态记忆、3D 里 supply 的 zone 底色可再调淡。


---

## 0.9.1（2026-12-30）省制深化（民怨叛乱）+ 国策/科技/时代评定卡片化 + 资源账 2.0

- **省民怨 → 叛乱**（新 `js/core/game_parts/33_rebellion.js`，岁末 `processProvinces` 之后调 `processProvinceRebellion`，导出同名函数）：省 `unrest >= 70` 时每年 `p = min(0.25, (unrest-65)*0.012)` 叛乱：稳定 -5、省内城池人口 -5%（至少 1，同步 maxHp -10/人）、金 -10%、unrest -25、`civ.rebellions+1`、日志【叛乱】、玩家国 notify。unrest<70 不触发。测试 `tests/rebellion_test.js`（95→约 21/100、70→约 5.3%、90→约 26%、unrest 10 → 0 次）。
- **国策页卡片化**（ui.js `U.focusHTML` + `U.focusCardsHTML`）：保留 `.focustree .fnode` 原交互，下方加「当前分支」节点卡（状态：未启/进行中 x/cost/已成/互斥/前置未完成、简述、成本、效果、进度条、title 完整说明、点击 `focus`）。
- **科技页时间线**：`U.techHTML` 改为 `.tl-eras` 五纪元分列卡（`.tech-row.tl-card` 保留原类/`data-action="research"`/状态类），显示成本、进度条、完成 ✓、可研究高亮。
- **时代评定三选一卡**：`ui.js` 末尾以 `Object.defineProperty` 包装 `U.showEraChoice`（原在 overlays.js）：左君王特质 3 候选 + 右国家精神 3 候选（稀有度配色 `rar-white/blue/purple/gold`、负面 `rar-neg`），点选 `era-pick` → 「受命于天 · 确认评定」`era-confirm` → `G.resolveEraChoice(s, trait, spirit)` 原参数不变。
- **资源账 2.0**：`U.showResourceLedger` 顶部加「供需条 · 每回合」：金（civIncome 的 goldGross/upkeep/gold + 贸易）+ 铁/马/盐/粮/丝/茶/酒（strategicSummary 的 prod/use/net/stock/cap/shortage），产/耗双条 + 净值色 chip + 缺货红框「⚠ 缺口」；旧表格/买卖/比例下拉全保留。
- **测试**：rebellion_test ALL PASS；trait_roll 19、trait_events 8、frontier 55、mechanics 507 全过；浏览器（子智能体）冒烟：国策 .fcard=11、科技 5 纪元 31 张卡、资源账 8 行、时代评定 6 卡选满后 resolveEraChoice 写入 eraChoices[0]、无 console 报错。
- 自玩：playthrough_0.5_strategies suite-01/04/06（见 HANDOFF）。


---

## 1.0.0（2026-12-30）附庸/朝贡 + 多条款和约

- 新 `js/core/game_parts/44_vassal.js`：`tryVassalize(st, overlordId, targetId)`（须交战；门槛 军力≥1.8 倍，或仅余 1 城且≥1.3 倍，或稳定<20 且≥1.3 倍；成功即 setPeace + `target.overlord=overlordId` + `overlord.vassals` 去重 + 关系 ≥60/≥40 + 日志【附庸】）、`processVassalTribute(st)`（岁末：附庸纳金 8% 给宗主，gold≥12 时至少 1 金；记 `tributePaidTotal`；已亡附庸清出名单；日志【朝贡】/notify）、`isVassalOf / vassalOf`。
- `tryGrandPeace(st, civId, targetId, armyIds, opts)`：先走 `tryFrontierPeace` 以战线割城；`opts.indemnity` → 再索赔款（≤300，对方 gold 25%+10 取 5 整，封顶 gold）；`opts.vassalize` 且 adv≥1.8 → 附庸。返回 `{ok,msg,cities,indemnity}`。
- 岁末管线 `endTurn`：`processProvinceRebellion(st)` 后接 `processVassalTribute(st)`。
- UI：外交页交战国行加「**招为附庸**」按钮（`data-action="vassalize"`）→ `G.tryVassalize` → `U.after` + 重绘。
- 平衡：原「≤1 城即附庸」改为「≤1 城且军力≥1.3 倍」，避免开局 AI 全是 1 城时宣战即可附庸。
- 测试：`tests/vassal_test.js` 76 条 ALL PASS；rebellion、frontier 55、trait_roll 19、trait_events 8、mechanics 507、border 5、rule_pack 12 全过。
- 自玩：playthrough_0.5_strategies suite-03 / suite-06 / suite-09 各 200 年 × 5 策略。


---

## 1.0.1（2026-12-30）海战/水师 + AI 议价卡 + 全款和约 UI

- **海战/水师**（新 `js/core/game_parts/55_naval.js`）：水师军团 = `army.fleet===true`；`fleetNavalPower(st,fleet)` = Σ 舰种 atk×艘数×strength/100 × 组织度系数(0.75+0.25·org/100)；`navalPower(st,civ)` 汇总；`resolveNavalBattles(st)` 岁末在 `processVassalTribute` 之后调用（写入 `st.lastNavalBattles`）：交战双方水师格距≤1 时开战，随机乘 0.85~1.15，差≤5% 判平（各损 10%）；胜者 prestige+3，败者损 30%~50% 编队（整队 splice，归零且无 cargo 则 removeArmy），日志【海战】+ notify。导出 `resolveNavalBattles / navalPower / fleetNavalPower / isNavalFleet`；测试 `tests/naval_test.js` 50 条 ALL PASS。
- **AI 议价卡**（ui.js `U._bargainCard`，外交页交战国行 `.bargain-card` 折叠 details）：头行 我军力/对方 adv · 对方厌战 · 对方稳定 · 已战年数 · 对方城数；逐条 ✓/✗：白和（对方军力<我方 0.7 必收 / 满 8 年 35% / 稳定<25 50% / 厌战≥50 15%+…）、索赔款（pdo.indemnity）、索割城（pdo.cession）、招为附庸（adv≥1.8 或 ≤1 城且≥1.3 或 稳定<20 且≥1.3）、以战线为界（adv≥1.2 或 厌战≥60 或 稳定<25）。外交列表里对宗主/附庸加金色「附庸」标签。
- **全款和约 UI**：`U.showFrontierPeace` 模态框加复选框 `#fpIndemnity`「同时索赔款」；`frontier-confirm` 勾选时改调 `G.tryGrandPeace(s, civ.id, target, ids, {indemnity:true})`（core：战线割城 + 赔款 25%+10 取 5 整、封顶 300）。
- 回归：mechanics 507、trait_roll 19、events 8、frontier 55、rebellion、vassal 76、naval 50、border 5、rule_pack 12 全过；trait_roll/frontier 子智能体确认 ALL PASS；bargain-ui 用 CDP headless 冒烟（议价卡出现、默认收起、展开含 6 行、#fpIndemnity 存在、无报错）。
- 自玩：playthrough_0.5_strategies suite-01 / suite-05 / suite-09 各 200 年 × 5 策略。
- 至此 ROADMAP 0.8 → 1.0 主线全部落地（0.8.0 词条抽卡+战线和约；0.8.1 词条事件升级；0.9.0 抽屉2.0+tokens+2 lens+战前评估2.0；0.9.1 省叛乱+国策/科技/时代卡+资源账2.0；1.0.0 附庸朝贡+多条款和约；1.0.1 海战+议价卡+全款和约 UI）。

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
