# 0.4.3 真实 UI 自动试玩记录（自捏君主 · 0.4.3 重跑）

脚本：`tests/e2e_play_0.4_fix1.py`（0.4.3 策略：补授官/按队数守军）；Edge 无头真实鼠标点击 + 逐步自动决策。开局自捏君主「照」（默认 36 点/2 正 1 负词条），走和平经营 + 建城 + 抢奇观路线。

开局：{'year': 1, 'seed': '青芜-7361', 'civ': '河内', 'ruler': '范照', 'age': 18, 'gold': 80, 'weather': '晴好'}

## 里程碑
- 第 2 年（turn 2）：城 1，人口 3，金 58，科技 0，国策 0，奇观 0，风味 无，天时 亢旱，国君 范照（19岁 Lv.1），威望 5，存活 True
- 第 11 年（turn 11）：城 1，人口 5，金 58，科技 1，国策 3，奇观 0，风味 无，天时 晴好，国君 范照（28岁 Lv.1），威望 8，存活 True
- 第 21 年（turn 21）：城 3，人口 14，金 39，科技 5，国策 5，奇观 0，风味 华夏 · 礼乐天下，天时 瑞雪，国君 范照（38岁 Lv.2），威望 18，存活 True
- 第 41 年（turn 41）：城 4，人口 43，金 258，科技 16，国策 10，奇观 2，风味 华夏 · 礼乐天下，天时 晴好，国君 范勤（50岁 Lv.3），威望 118，存活 True
- 第 61 年（turn 61）：城 3，人口 39，金 915，科技 23，国策 16，奇观 1，风味 华夏 · 礼乐天下，天时 晴好，国君 范勤（70岁 Lv.3），威望 165，存活 True
- 第 81 年（turn 81）：城 2，人口 24，金 861，科技 23，国策 21，奇观 1，风味 华夏 · 礼乐天下，天时 瑞雪，国君 范策（39岁 Lv.10），威望 201，存活 True
- 第 101 年（turn 101）：城 2，人口 25，金 879，科技 23，国策 23，奇观 1，风味 华夏 · 礼乐天下，天时 亢旱，国君 范策（59岁 Lv.10），威望 266，存活 True
- 第 121 年（turn 121）：城 1，人口 16，金 716，科技 23，国策 23，奇观 0，风味 华夏 · 礼乐天下，天时 瑞雪，国君 范瑛（58岁 Lv.10），威望 276，存活 True

## 终局
{'finished': True, 'turn': 121, 'year': 121, 'alive': True, 'cities': ['并安(16)'], 'gold': 716, 'techs': 23, 'focusDone': 23, 'wonders': 0, 'flavor': '华夏 · 礼乐天下', 'ruler': '范瑛', 'rulerAge': 58, 'rulerLv': 10, 'rulerXp': 100, 'prestige': 276, 'weather': '瑞雪', 'seenWeather': ['clear', 'drought', 'rain', 'fog', 'snow', 'cold'], 'newTerrains': {'river': 48, 'plateau': 20, 'woodland': 19, 'marsh': 9}, 'orderDemo': {'army': 'army16', 'target': 6, 'start': 507, 'year': 8}, 'orderDone': {'tile': 357, 'order': None}, 'score': 812, 'evalTop': [{'civId': 1, 'name': '龙城', 'alive': True, 'score': 1322, 'cities': 8, 'pop': 117, 'techs': 23, 'focuses': 20, 'prestige': 204, 'ruler': '南宫肃勤', 'color': '#3f7cac'}, {'civId': 3, 'name': '大夔', 'alive': True, 'score': 937, 'cities': 5, 'pop': 79, 'techs': 23, 'focuses': 20, 'prestige': 120, 'ruler': '乐修霄', 'color': '#6a994e'}, {'civId': 0, 'name': '河内', 'alive': True, 'score': 812, 'cities': 1, 'pop': 16, 'techs': 23, 'focuses': 23, 'prestige': 276, 'ruler': '范瑛', 'color': '#c8553d'}, {'civId': 4, 'name': '琅琊', 'alive': True, 'score': 707, 'cities': 2, 'pop': 32, 'techs': 23, 'focuses': 20, 'prestige': 123, 'ruler': '许瑄璆', 'color': '#8e5ea2'}, {'civId': 2, 'name': '南离', 'alive': True, 'score': 691, 'cities': 2, 'pop': 32, 'techs': 23, 'focuses': 20, 'prestige': 107, 'ruler': '陆珂彻', 'color': '#d9a441'}]}

## 结语与发现
- 本局通过真实 UI 操作完成：开始界面「自捏君主」→ 逐年点选国策/科技/营造/奇观/征兵/培养/求贤 → 拓荒队建城 → 结束本年（确认弹窗/事件/结算弹窗）→ 120 年结算。
- 新版本功能体验：世界奇观已抢到 0 座；风味国策：华夏 · 礼乐天下；天气经历：clear、drought、rain、fog、snow、cold；新地形格数：{'river': 48, 'plateau': 20, 'woodland': 19, 'marsh': 9}；预设行军令演示：{'army': 'army16', 'target': 6, 'start': 507, 'year': 8} → {'tile': 357, 'order': None}。
- JS 运行时报错：无
- 截图：`shots/v04_fix1_play_start.png`、`shots/v04_fix1_play_y041.png`、`shots/v04_fix1_play_y081.png`、`shots/v04_fix1_play_y121.png`