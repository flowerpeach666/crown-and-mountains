# B-008 统治/一统 200 年自动试玩分析（只读）

- 分析对象：`D:\game`，源码版本 `0.7.21`（`js/core/content.js:1555`）。
- 范围：只读分析；未编辑 `js/`、`tests/`、`CURRENT.md` 或发布文件。
- 复现辅助文件全部放在 `notes/`：`b008_node_diag.js`、`b008_connectivity_probe.js` 与对应 `.log`。
- 结论分量：以下 Node 数据来自真实游戏核心（`js/core/*`）与 `tests/play_074_victory.py` 内嵌的同一份 `PLAY_JS` bot；不是另写一套简化规则。Node 推演不经过 UI 层，不作为最终真实 UI 验收的替代。

## 1. 结论摘要

1. **胜利判定本身没有发现错误**。`checkVictory` 正确检查一统（其他文明全灭）和统治（所有原始首都当前归玩家），且每回合 `endTurn` 都会调用。
2. **当前版本复现到 B-008**：
   - 统治 `vdom` / `suite-08`：33 年主动向四国宣战，之后 **0 次玩家攻城、0 次玩家陷城、0 个敌国原始首都**；约 100 年丢掉本国原始首都，**110 年亡国**。同期 AI 对玩家城发动 **88 次攻城**。
   - 一统 `vuni` / `suite-03`：36 年宣战，41 年首次攻城，累计 **27 次玩家攻城、5 次玩家陷城**；但 201 年终局只有本国原始首都，**敌国原始首都 0 个，无胜利**。最后阶段 26 个师被拆成 14 支军团，主力只有 13 个师（50%），`ready=false`，目标城距主力 1 格、路径耗 2、城防 260/260，却不再攻城。
3. **“城防太高 / 打不动城”不是主因**：同一 bot 的 vuni 在无任何数值修改的情况下完成了 27 次攻城、5 次陷城；`previewAttack` 出现过 817 对 48、1097 对 69 的压倒优势。攻城伤害与占城流程能正常工作。
4. **“AI 不扩张”在当前数据中不成立**：AI 能攻下玩家原始首都并灭掉 vdom 玩家；固定 50 局和旧记录里 AI 也持续扩张。B-008 的主因是**自动试玩 bot 的军事指挥**，不是 AI 完全不进攻。
5. 已存在的 0.7.5 真实 UI 结果（`tests/play_victory_075_results.json`）同样记录 V2/V3 到 201 年无胜利，与 B-008 一致；但其中 V3 记为 0 陷城，而当前 0.7.21 核心下 V3 已能攻陷 5 座城市，终局仍未保有敌国原始首都，说明版本迭代已改变失败形态，**仍未达到胜利**。

## 2. 可复现命令与脚本

### 2.1 仓库现有相关入口

| 入口 | 用途 | 关键限制 |
|---|---|---|
| `tests/play_074_victory.py` | 五种胜利各一局、真实 UI、200 年；`V2_domination` = `vdom`/`suite-08`，`V3_unification` = `vuni`/`suite-03`（`tests/play_074_victory.py:38-44`） | 默认输出 `tests/play_0.7.2_ui_results.json`；为不改 `tests/`，用 `PLAY_074_OUT` 指向 `notes/`。会同时写 `shots/` 截图。 |
| `tests/suite_50.js` | 10 个种子 × 5 种策略，200 年规则层 | 策略没有 `vdom`/`vuni`；只验证存活/分数，不验证统治/一统。 |
| `tests/playthrough_0.5_strategies.js` | Node 五策略，200 年 | 同上，不含统治/一统全力冲刺。 |
| `tests/mechanics_test.js` 的 `STRESS=1` | 30 个种子 × 120 回合异常压力 | **只有 120 年**，且自动玩家偏防守，不作为 B-008 的 200 年通关证据。 |
| `tests/e2e_victory_051.py` | 构造式验证胜利弹窗 | 只验证结算弹窗，不验证 200 年可达性。 |

真实 UI 复现命令（不覆盖 `tests/` 结果文件）：

```powershell
$env:PLAY_074_OUT = '..\notes\b008_play074_results.json'
python tests\play_074_victory.py V2_domination V3_unification
```

补充：本次实际尝试了该命令，但真实 UI 单局耗时很长、在本次分析窗口内未结束，已中止，因此**不把未完成的 UI 输出当作证据**。下面的结论使用仓库现有 0.7.5 UI 结果 + 当前 0.7.21 Node 规则层完整 200 年复跑。

### 2.2 本次实际执行的 200 年复跑

Node 位置（PATH 中没有）：

```powershell
$node = 'D:\deepseek\resources\runtime\primary-runtime\dependencies\node\bin\node.exe'
& $node notes\b008_node_diag.js vdom suite-08
& $node notes\b008_node_diag.js vuni suite-03
& $node notes\b008_connectivity_probe.js suite-08 suite-03
```

`notes/b008_node_diag.js` 的做法：

- 直接加载 `js/core/{rng,content,map,game,chronicle,ai}.js`；
- 从 `tests/play_074_victory.py` 的 `PLAY_JS` 原样取出 bot，在 Node 中执行；
- 使用同一 `RULER_CFG`（自捏“照”）和 `vdom`/`vuni` 配置（`tests/play_074_victory.py:33-34`）；
- 模拟真实 UI 中 `handle_modals` 的处理：时代选择取首项、事件取 `__bestEventChoice`、战时征召、回绝索贡/求和；
- 因为 `addLog` 在 800 条后会 `splice(0,300)`（`js/core/game_parts/00_core.js:42-44`），脚本用 `WeakSet` 按日志对象计数，避免终局日志截断造成“0 次攻城”的假数据。

实际产物：

- `notes/b008_node_vdom.log`
- `notes/b008_node_vuni.log`
- 反事实实验：`notes/b008_node_vdom_fix1.log`、`notes/b008_node_vuni_fix1.log`、`notes/b008_node_vdom_fix2.log`、`notes/b008_node_vuni_fix2.log`

陆地连通性检查（只读）：

```text
suite-08: 66x43，5/5 个原始首都与玩家所在地块属同一陆地连通分量
suite-03: 66x43，5/5 个原始首都与玩家所在地块属同一陆地连通分量
```

即：至少这两个固定种子下，统治/一统不是被“原始首都在不可达孤岛”直接卡死。

## 3. 统治/一统判定条件（源码）

### 3.1 数据与优先级

- `js/core/content.js:1433`：`VICTORY_ORDER = ['unification', 'domination', 'highScore', 'economic', 'culture']`
- `js/core/content.js:1434-1436`：
  - `unification`（一统）：`enabled: true`，desc = “灭尽列国，天下混一。”
  - `domination`（统治）：`enabled: true`，desc = “控制所有国家的原始首都。”
- `js/core/content.js:1556`：`MAX_TURNS: 200`；`endTurn` 在 `st.turn > C.MAX_TURNS` 时置 `finished=true`（`js/core/game_parts/80_events_victory_turn.js:333-338`）。

### 3.2 原始首都记录

- 新局时记录：`js/core/game_parts/90_score_newgame.js:151-154`

```js
st.originalCapitals = st.civs.map(function (c) {
  var cap = getCity(st, c.capitalCityId);
  return { cityId: c.capitalCityId, civId: c.id, name: cap ? cap.name : '' };
});
```

- `ensureOriginalCapitals`（`80_events_victory_turn.js:87-95`）只在数组为空时重建，不随首都迁移改写 id。
- 也就是说：记录的是**开局原始都城 cityId**，不是“当前 AI 的实际首都”。`captureCity` 在原始都城被攻陷后会把 `defCiv.capitalCityId` 改到其他城（`60_battle.js:312-317`），但不会改 `st.originalCapitals`。

### 3.3 判定函数

`js/core/game_parts/80_events_victory_turn.js:96-137`：

```js
function allOriginalCapitalsOwned(st, civ) {
  var caps = ensureOriginalCapitals(st);
  if (!caps.length) return false;
  for (var i = 0; i < caps.length; i++) {
    var c = getCity(st, caps[i].cityId);
    if (!c || c.owner !== civ.id) return false;
  }
  return true;
}

function checkVictory(st, atEnd) {
  ...
  var others = st.civs.some(function (c) { return c.id !== civ.id && c.alive; });
  if (!others) achieve('unification');
  if (allOriginalCapitalsOwned(st, civ)) achieve('domination');
  if (atEnd && ...) { ... achieve('highScore'); }
  ...
}
```

调用点：`js/core/game_parts/80_events_victory_turn.js:344`（每个 `endTurn` 末尾，`atEnd` 只在 200 年结算时为 true）。

注意两点，均符合当前 BUGS 描述：

- 一统看 `alive`，不是只看“占首都”；只要还有任何敌国文明存活（哪怕只剩海外一城），一统就不会触发。
- 统治看**当前所有原始首都的 owner**，包括玩家自己的原始首都；如果自己的原始首都丢了，统治也不会触发。bot 在 vdom 约 100 年丢掉首都后，即使再抢回其他原始首都也不满足。
- 同回合多胜利会按 `VICTORY_ORDER` 全部入队（`80_events_victory_turn.js:128-136`），优先级不会吞掉统一/统治。

## 4. 实际数据

### 4.1 基线 vdom（命令 `node notes\b008_node_diag.js vdom suite-08`）

| 指标 | 结果 |
|---|---|
| 首战 | 33 年主动对四国宣战（`firstWarYear=33`） |
| 40 年 | 4 城、20 师、7 支军团；主力 14 师，`ready=false`；目标 16 格、路径耗 87 |
| 60 年 | 4 城、26 师、4 支军团；主力 21 师，`ready=true`；目标路径耗 68；目标城防 260/260 |
| 80 年 | 4 城、26 师、3 支军团；主力 24 师；目标路径耗 31 |
| 100 年 | 1 城，`capsMine=0`（本国原始首都已丢），26 师；目标路径耗 87 |
| 110 年 | 0 城、0 师、`alive=false`，**亡国** |
| 玩家累计 | **playerSieges=0、playerCaptures=0、capsOwned=0** |
| AI 对玩家 | **aiSiegesOnPlayer=88**；全局陷城 6 次 |
| 典型资源 | 约 70 年时金 1525、人力 865；105 年时金 1586、人力 2465，但 `maxDiv=26` 已满，未转化为有效攻势 |

解读：

- 不是“没有兵”：26 师、大量金/人力闲置，`maxDiv=26` 被 bot 自己限死。
- 不是“没有宣战”：33 年已经对四国开战。
- 主力的 `mainMp` 长期为 **2**。目标路径耗在 **31～87** 之间波动（40 年 87、60 年 68、80 年降到 31、100 年又回到 87），意味着按每年 2 点行军力，主力需要几十年才能摸到目标；这期间老家被 AI 围攻。
- bot 的 `allInArmy` 把全部主力拉去远征，没有留守；vdom 最终在 110 年被灭。

### 4.2 基线 vuni（命令 `node notes\b008_node_diag.js vuni suite-03`）

| 指标 | 结果 |
|---|---|
| 首战/首次攻城 | 36 年宣战；41 年首次攻城 |
| 早期 | 41-44 年攻下第一座城（非原始首都）；累计 5 次陷城发生在 44、51、74、115、125 年 |
| 60 年 | 5 城、26 师、2 支军团；主力 25 师；目标距 3 格、路径耗 16，但首步耗 **4 > 主力 MP 2** |
| 80 年 | 5 城、26 师被拆成 12 支军团；主力 15 师，`ready=false`（15/26 < 75%） |
| 100 年 | 5 城，26 师、1 支军团，主力 26 师；目标城防 320/320 |
| 170 年 | 4 城、26 师、1 支军团；目标“文津”，距 1 格、路径耗 2、首步耗 2、城防 260/260；`ready=true` |
| 175-201 年 | 兵力分散成 14 支军团；主力从 10 师到 13 师，`ready=false`；目标仍是同一座城，200 年城防恢复为 260/260，**最后 30 年无玩家攻城** |
| 201 年终局 | 4 城、26 师、14 支军团；`capsMine=1`（本国原始首都仍在），**capsOwned=0**（没有任何敌国原始首都） |
| 玩家累计 | **playerSieges=27、playerCaptures=5**；全局陷城 10、AI 对玩家攻城 35 |
| 资源 | 终局金 1594、人力 3000，`maxDiv=26` 已满 |

解读：

- **攻城/占城流程是通的**：41 年首次攻城时日志为
  `【攻城】济北（稳守）强攻玄鸟的并堡城：攻方 817 对守方 48 ... 城防 -53 ...`，随后 44 年拿下并堡城；累计 5 次陷城。
- 失败集中在三个 bot 行为：
  1. **75% 集中度门槛会卡死**：26 师被拆成 14 支军团后，主力 13 师不满足 75%，`allInMilitary` 直接不再推进/攻城，直到 201 年；虽然目标就在 1 格外且路径耗 2。
  2. **移动力陷阱**：主力长期 `mainMp=2`，而目标首步消耗多次达到 3～4（基线的 60 年为 4；fix2 在 95 年也是 4）。`botStepToward` 只有 `path.cost <= army.mp` 时才能完成进攻；当首步消耗 4 > MP 2 时，它原地不动，靠 `stuck>=3` 才换目标，浪费多年。
  3. **目标/收尾不围绕胜利条件**：`vuni` 的 `targetCapitals=false`，只按城市距离选最近城；结果拿了 5 座非原始首都，却没有把“消灭任意一国”或“逐个拿原始首都”作为目标。对一统来说，拿非首都城若不灭国，就不直接推进胜利。
- **没有守成**：`vuni` 在最后阶段已经丢了先前拿下的城市（城数从 5 降到 4）；本次另一个组合实验（下节）明确看到第 70 年拿下玄鸟原始首都、第 95 年又被夺回。

### 4.3 反事实实验（只改 Node 内存中的 bot，不写回 `tests/`）

`notes/b008_node_diag.js` 支持在内存中为 bot 打补丁（不写回 `tests/`）：

```powershell
$env:B008_VARIANT='fix1'       # 集中度 75%->40%，取消“未 ready 即不移动/不攻击”，目标按真实路径耗排序
$env:B008_ATTACK='0.5'         # 仅 fix2 使用
$env:B008_MAXDIV='36'          # 仅 fix2 使用
$env:B008_VUNI_CAPS='1'        # 仅 fix2 使用，vuni 也优先原始首都
```

| 实验 | vdom | vuni |
|---|---|---|
| 基线 | 110 年亡国；0 攻城/0 陷城 | 201 年存活；27 攻城/5 陷城；敌国原始首都 0 |
| fix1（放宽集中度 + 路径耗排序） | 201 年存活、4 城；10 攻城/2 陷城；仍 0 敌国原始首都；主力 11/26，`ready=false` | 201 年存活；28 攻城/5 陷城；仅 highScore；敌国原始首都 0 |
| fix2（fix1 + `attackThreshold 0.5` + `maxDiv 36`） | **变差**：201 年仅剩 2 城，`capsMine=0`（自己原始首都丢了），4 攻城/1 陷城，AI 对玩家 66 次攻城 | 部分跑至 165 年停止：第 70 年曾 `capsOwned=1`（占玄鸟原始首都），第 95 年 `capsOwned=0` 被夺回；165 年时 5 城、36 师分成 19 支军团、主力 18/36、无目标、无胜利，至少证明“能打下来但守不住” |

结论：**只放宽集中度/目标排序，或有兵就堆、就降低攻城门槛，不会自动变成胜利**；它们能增加攻城次数，但没有解决“守不住、走不到、兵分散”三个问题。fix2 的 vdom 反而更差，说明不宜先做“增兵 + 降门槛”这种直球调整。

## 5. 具体可实施的修改建议

### 5.1 必做：先修自动试玩 bot（B-008 直接相关）

位置均在 `tests/play_074_victory.py`（属于测试 bot，不是游戏规则）。这些建议的目标是让“200 年自动试玩”成为可信的胜利可达性证据。

| 优先级 | 位置/字段 | 当前值 | 建议值/行为 | 预期效果 | 风险 |
|---|---|---|---|---|---|
| P0 | `tests/play_074_victory.py:585-602`，`allInMilitary` 的 `window.__armyReady` | 主力 `>= minDivToWar(12)` 且 `>= totalDiv*0.75`；`:602` 未 ready 直接 return | 新增 `readyRatio: 0.40`；`minDivToWar` 仍 12；**ready 仅用于主动宣战/是否发起决战的判断，不再阻止已到城下的攻城**；或改为用 `previewAttack(targetCity).winProb >= p.attackThreshold` 做局部判定 | 消除 175-201 年主力 13/26、目标 1 格却不再攻城的冻结；fix1 已证明会显著增加攻城次数 | 中：兵力不足时强攻会送兵；需配合守军和撤退条件 |
| P0 | `tests/play_074_victory.py:572-579`，`botPickTarget` | 先按“是否原始首都”排，再按 `M.tileDist` 排；`:565-568` 目标一直锁到 city 失效；`:609` 只在移动失败 3 次后跳 | 排序键改为 `G.findPath(st, civ, main.tile, c.tile, {}).cost`；同时要求“连续 3 年路径耗不下降或城防上升”就释放目标；`vuni` 设 `targetCapitals:true`，或按“先灭最弱一国”串行打 | 避免 vdom 对路径耗 68～87 的远城远征；让 vuni 从“最近非首都”转向“原始首都/灭国”；预计减少约 20 年的空转 | 中：每回合寻路次数增加（可缓存）；打首都可能更深，需要补给/守军 |
| P0 | 同文件，新增 `garrisonDiv` / 撤离规则 | 当前没有 garrison 字段；`allInMilitary` 把所有战兵都往主力拉，老家空 | 新增 `garrisonDiv: 4`（原始首都至少留 4 师；已占的**敌国原始首都**至少留 3-4 师，守军不计入主力）；`homeDefenseRadius: 3`，敌军团入半径 3 时优先回援 | vdom 不应再在第 100 年丢本国原始首都；vuni 拿下的玄鸟原始首都可保持；统治要求“所有原始首都**同时**归玩家”，没有守军就保不住 | 中：主力从 26 降到 20-22 师，单次攻城力下降；需要重新验证 `attackThreshold` |
| P0 | 同文件 `pickTpl`（`:72-84`） | `conquest` 评分 = `(atk*1.15+def)/cost`，不看移动 | 增加移动权重，例如 `* (d.move >= 3 ? 1.15 : 0.85)`；或要求主力的重甲占比不超过 30%，保留轻步/弓/骑 | 主力 MP 从 2 提升到 3-4，减少 60 年“首步耗 4 > MP 2”的原地卡死；fix1 中已多次出现该卡点 | 中：单位性价比下降，战斗损失增加；需要 AI/玩家 50 局回归 |
| P1 | 同文件 `vuni` profile（`:34`） | `targetCapitals: false` | 改 `true`；或新增 `focusCiv`，选定一个敌国后按“原始首都→其余城市”顺序清完，再换下一国 | 把 5 次陷城从“非首都刷城”转为“灭国链”；一统需要在 200 年内至少完整消灭 4 国 | 低-中：如果首个目标国首都太远，可能拖慢；需与路径耗排序一起上 |
| P1 | 同文件 `attackThreshold`（`:27,34`） | `0.62` | 先保持 `0.62`；仅当“主力 >= 18 师且目标城防 <= 40%”时降到 `0.52-0.55` | 避免 fix2 的“0.5 全局阈值”导致主力被消耗、老家被拆；在城防残血时提高收尾效率 | 中：门槛调低会增加失败攻城和损失 |
| P1 | 同文件 `maxDiv`（`:33,34`） | `26` | **先不要单纯上调**。fix2 已证明 36 + 0.5 阈值让 vdom 更差；等守军、移动、目标排序稳定后再试 30 | 当前 26 师且 1500+ 金/3000 人力闲置，确有增产空间，但不是首要矛盾 | 中：更多新兵会以 1 师小军团出现，进一步稀释“75% 集中度”，反而更容易卡死 |

### 5.2 游戏规则/数值层面的备选（P2，需谨慎）

以下不是本次失败的第一原因，但能消除“贴着城却走不进去”的硬卡点。**每次只改一项，并跑 `mechanics_test`、50 局套件、真实 UI 五局回归**。

| 位置/字段 | 当前值 | 建议值 | 预期效果 | 风险 |
|---|---|---|---|---|
| `js/core/game_parts/31_province.js:263-274`，ZoC 进入格消耗 | 邻近敌方野战军团时 `c += 2` | `c += 1` | 让 2 点 MP 的重甲混编至少有机会踏入丘陵/森林 + ZoC 的格；减少“1 格外永久站桩” | 中高：所有文明（含 AI）机动性提高，战争节奏变快，需回归 50 局 |
| `js/core/content.js:34`，`heavy.move` | `2` | `3` | 重甲不再必然拖成 MP 2；直接缓解“首步耗 3～4 > MP 2”的攻城卡死 | 中高：重甲定位/强度变化，AI 也会更强 |
| `js/core/game_parts/30_war.js:44-54`，`maxArmyMP` | `slowest + round(cavShare*2)`（纯重甲=2） | 保留现公式，但为陆军设置最低 `3`（或 4） | 低门槛缓解全军 MP 2 的极端情况；注意：本次观测有首步耗 4，**最低 3 仍不够** | 中：改变所有军团的机动力 |
| `js/core/game_parts/50_admin.js:580`，城市年恢复 | `city.hp + 10` | `+6`（或 `+5`） | 一座 260 HP 首都需要 6 次成功攻城，年恢复 10 会拉长围城；降低恢复可减少拉锯 | 中高：AI 攻城也变快，玩家生存更差；当前数据已显示 vdom 会被 AI 灭，不建议先动 |

**不建议**先做的事：

- 不要把 AI 调弱（例如降 `AI_BASE_MODS`、降 AI 宣战率）来让 bot 赢；vdom 的 AI 已经能攻下玩家首都，问题在 bot 自身。
- 不要放宽 `domination`/`unification` 判定或改成“占多数原始首都”；`BUGS.md:65` 的目标是验证既有胜利路径可达，不是降低胜利条件。
- 不要在未修 bot 前只提高 `maxDiv` 或只降低 `attackThreshold`；fix2 的 vdom 结果已显示会恶化。

### 5.3 AI 行为（非 B-008 第一优先级，但可同步做）

当前 `js/core/ai.js:268-269` 已修正早期“把己方城中心当占位”的 bug；`aiArmyTurn` 也能执行攻城（vdom 中 AI 对玩家城 88 次攻城，最终灭掉玩家）。如果后续还观察到 AI 自己“宣而不打”，再检查：

- `js/core/ai.js:306`：AI 只尝试最近的 6 个敌城；可改为“路径耗排序后遍历全部交战敌城”，并给原始首都/残血城加权。
- AI 拿下城后没有守军概念（`aiArmyTurn` 会把军团拉向最大主力）；可给新占城留 2-3 师驻军，避免被反抢。
- 这两个改动会增强 AI，**不应在 B-008 的 bot 修复中同时上**，否则难以归因。

## 6. 需要补的测试

### 6.1 必须补的 200 年胜利可达性测试

建议新增一个 Node 规则层测试（不必每次跑真实 UI，但使用与 `play_074` 相同的 bot 逻辑，最好把 `PLAY_JS` 抽成共享模块，避免 Python/Node 两份漂移）：

1. `vdom/suite-08`：断言 200 年内 `victories.domination.year <= 200`，且 `originalCapitals` 全部为玩家所有；当前应失败。
2. `vuni/suite-03`：断言 200 年内 `victories.unification.year <= 200`，且 `st.civs.every(c => c.id === player || !c.alive)`；当前应失败。
3. 每个断言失败时输出：年份、玩家城数、总师数、最大军团师数、`ready`、最近目标名/距离/首步消耗、各原始首都 owner/hp、玩家累计攻城/陷城，方便回看卡点。
4. 多随机种子：至少 `suite-03`、`suite-08`、`suite-01`、`six-1` 各跑一次，防止只修一个种子。

### 6.2 针对根因的回归断言

- **集中度冻结**：构造“26 师、14 支军团、主力 13 师、目标相邻”的状态，修复后断言 bot 仍能发起一次攻城（不再因为 75% 门槛返回）。
- **移动力**：构造“主力 MP 2、目标相邻、首步耗 3/4”的状态，断言 bot 要么找到 ≤MP 的替代推进/目标切换，要么不会连续 3 年原地空转。
- **占都保持**：玩家攻下敌国原始首都后，断言 5 回合后原始首都仍归玩家（验证守军规则）。
- **统治/一统语义**：保持 `e2e_victory_051.py` 的构造式检查；补一个“4 个敌国原始首都只占 3 个时 `checkVictory` 不触发”的负例，以及“还有 1 个敌国 alive 时一统不触发”的负例。

### 6.3 真实 UI 层

- `tests/play_074_victory.py` 目前的 `run_session` 只记录 `final`/弹窗，不会因为 V2/V3 没赢而失败；建议在 200 年循环结束后增加断言：V2 必须有 `victories.domination`，V3 必须有 `victories.unification`。
- 给 `tests/suite_50.js` 汇总增加“胜利类型”列（当前只看存活/分数），否则 B-008 在 50 局里不可见。

## 7. 复现摘要（可直接抄）

```powershell
# 当前核心的 200 年统治/一统基线（本次实际执行）
$node = 'D:\deepseek\resources\runtime\primary-runtime\dependencies\node\bin\node.exe'
& $node notes\b008_node_diag.js vdom suite-08
& $node notes\b008_node_diag.js vuni suite-03

# 陆地连通性只读检查
& $node notes\b008_connectivity_probe.js suite-08 suite-03

# 反事实 bot 实验（不写回 tests/）
$env:B008_VARIANT='fix1'; & $node notes\b008_node_diag.js vdom suite-08
$env:B008_VARIANT='fix1'; & $node notes\b008_node_diag.js vuni suite-03
$env:B008_VARIANT='fix1'; $env:B008_ATTACK='0.5'; $env:B008_MAXDIV='36'
& $node notes\b008_node_diag.js vdom suite-08

# 真实 UI（需要 Edge，输出重定向到 notes，避免修改 tests 结果文件）
$env:PLAY_074_OUT='..\notes\b008_play074_results.json'
python tests\play_074_victory.py V2_domination V3_unification
```

最终判断：**B-008 当前仍是真实问题，但根因已从“统治/一统结算或城防数值”缩小到自动试玩 bot 的军事指挥（集中度门槛、目标及路径、移动力、守军/回援、一统收尾）**。先按 5.1 修 bot 并补 6.1/6.2 的测试，再决定是否动 5.2 的全局规则参数。

## 8. 实施结果（2026-12-22，第二轮：B-008 自动试玩 bot）

### 8.1 改动范围与内容

- 只改测试侧：`tests/play_074_victory.py`、新增 `tests/b008_victory_200.js`、本报告。
- 未改 `js/` 游戏规则或 AI，未改 `王冠与山河.html` / zip / `CURRENT.md` 等发布文件，未提交 git。
- 保留 `maxDiv: 26` 与 `attackThreshold: 0.62`；没有用提高兵力上限或放宽攻城门槛冒充通关。
- `tests/play_074_victory.py` 的 `PLAY_JS` 现有改动：
  - ready 门槛只影响主动宣战，不再阻断到城下的攻城；到城下由 `previewAttack` 胜率判断；
  - 目标按真实 `findPath` 耗排序，避开单步 > MP 的死路；城市连续恢复或移动停滞时释放目标并加冷却；
  - `vuni` 优先原始首都，并按最弱敌国串行作战；外交只逐个宣战当前目标；
  - 本都/已占原始首都留 4 师守军，敌军进入半径 3 时主力回援；守军超编时拆出快速野战军，避免新兵把驻军越堆越大；
  - 征募提高轻步/弓/骑权重、压低重甲权重；主力城外时为就近城征募；
  - 主力与野战军过度分散时暂缓推进、先集结；城市路径被敌军堵住时先清拦路军团。
  - 曾尝试“攒 40 马后补 8 个纯轻骑编制”的提升 MP 方案；实际运行中战前马力被骑兵维护费耗尽，导致 `vuni` 长期停在 16 师未宣战，因此当前 profile 已关闭 `lightCav`（代码保留，默认 `False`）。
- `tests/play_074_victory.py` 增加 `B008_STRICT=1`：V2/V3 任一无对应胜利或胜利年份 >200 时，在写出结果文件后 `sys.exit(1)`。
- `PLAY_074_OUT` 重定向保持原样，可指向 `notes/`。

### 8.2 两个 200 年结果（当前 bot，Node 规则层）

复跑命令：

```powershell
$node = 'D:\deepseek\resources\runtime\primary-runtime\dependencies\node\bin\node.exe'
& $node notes\b008_node_diag.js vdom suite-08
& $node notes\b008_node_diag.js vuni suite-03
```

结果（日志：`notes/b008_node_vdom_final.log`、`notes/b008_node_vuni_final.log`）：

| 局 | 201 年终局 | 胜利 | 关键数据 |
|---|---|---|---|
| vdom / suite-08 | 存活，5 城、25 师、5 支军团、主力 15 师、MP 3 | **无 domination；仅 highScore** | 玩家 39 次攻城、6 次陷城；`capsOwned=0`（没有任何敌国原始首都）；`mainPower=1235`；敌方最大军团 `336 师 / atk 22545` |
| vuni / suite-03 | 存活，4 城、26 师、2 支军团、主力 22 师、MP 3 | **无 unification，也无其他胜利** | 玩家仅 1 次攻城、0 次陷城；`capsOwned=0`；`mainPower=46`（部队损耗严重）；敌方最大军团 `327 师 / atk 22165` |

同配置的 `tests/b008_victory_200.js` 独立复跑同样得到 V2/V3 到 201 年无胜利（V3 终局编制数量有小幅波动，不影响结论）。

结论：**当前版本仍没有在 200 年内达成统治/一统，B-008 仍未关闭。**

最后卡点（真实、已复现）：

1. **AI 兵力滚雪球**：约 100 年后 AI 常把 100～300 个满编师堆在首都/主力军团；玩家受测试 profile 的 `maxDiv=26` 和产能限制，终局仅 25～26 师，正面攻城胜率长期不足。
2. **移动力 3 对首步消耗 4～5**：重甲/混编主力仍是 MP 3；敌军 ZoC + 丘陵/森林/河线使目标城首步消耗 4～5，`findPath` 的正常路径可达但没有任何“每步 ≤ MP”的路径，bot 会在城下/关隘前反复 `step0`。`lightCav` 方案试图用纯骑提升 MP，但战前马匹维护导致攒不起来，已关闭。
3. **占而不守/守而不够**：vdom 能反复攻下非首都城（6 次），但原首都守军规模不足，没把“占下”变成“同时持有所有原始首都”；vuni 进入战争更晚，主力在第一次攻城后损耗到 `mainPower=46`，之后再无有效攻势。
4. **vuni 灭国链过长**：当前最弱敌国串行策略能把战线收窄（终局只与 1 国交战），但单国仍有大量满编师；在 200 年内连续消灭 4 国没有足够兵力/输出。

### 8.3 新增回归测试与严格模式

- 新增：`tests/b008_victory_200.js`
  - 直接加载 `js/core/*`，从 `tests/play_074_victory.py` 读取最新 profile 与 `PLAY_JS`，运行 V2/V3 各 200 年。
  - 负例（真实断言，必须通过）：
    - 只占 3/4 敌国原始首都时，`checkVictory` 不返回 `domination`；
    - 仍有敌国 `alive` 时（即使所有城市易主），不返回 `unification`。
  - 正向断言：V2 的 `domination` 年份 ≤200；V3 的 `unification` 年份 ≤200。
  - 当前已知失败按约定写成 `TODO/XFAIL B-008`；默认退出码 0，`B008_REQUIRE_VICTORY=1` 时退出码 1。
- 运行命令与结果：

```powershell
$node = 'D:\deepseek\resources\runtime\primary-runtime\dependencies\node\bin\node.exe'
& $node tests\b008_victory_200.js
# 3 条负例 PASS；V2/V3 均 TODO/XFAIL（201 年无胜利）；exit 0
$env:B008_REQUIRE_VICTORY='1'; & $node tests\b008_victory_200.js
# 实测 exit 1（严格模式，用于阻断 CI）
```

本次输出摘要：

```text
PASS: negative: owning only 3/4 enemy original capitals does not trigger domination
PASS: negative: an alive enemy blocks unification at game start
PASS: negative: one enemy civ still alive blocks unification even after all cities change owner
TODO/XFAIL B-008: V2_domination: no domination victory by year 201 | V3_unification: no unification victory by year 201
Known blocker: AI field armies grow to 100-300 full-strength divisions; the 26-division bot cannot hold captured capitals or defeat those stacks within 200 years.
```

`python -m py_compile tests/play_074_victory.py` 与 `node --check tests/b008_victory_200.js` 均通过；`B008_REQUIRE_VICTORY=1` 已实测 exit 1。真实 UI 的 `B008_STRICT=1` 断言已加入，但本轮没有重新跑完耗时的 Edge 五局，未把它谎报为通过。

### 8.4 结论

本轮已把 P0/P1 的 bot 行为（ready 分离、目标/路径、守军/回援、征募速度、vuni 串行灭国、集结与拦路清除）落到 `tests/play_074_victory.py`，并加了可执行的 Node 回归与严格退出开关。但**仅改自动测试 bot 不足以在现有 AI 兵力规模下达成 V2/V3 胜利**；要真正关闭 B-008，下一步必须在“允许调整 AI 兵力/经济上限”或“允许玩家 bot 显著扩军/改游戏规则”之间做产品决策。当前状态应保持 OPEN，而不是降低胜利条件或削弱 AI 来伪造通过。
