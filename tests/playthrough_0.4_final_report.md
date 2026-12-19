# 0.4 第四版完整试玩记录（自捏君主 · 最终版）

脚本：`tests/e2e_play_0.4_final.py`；Edge 无头真实鼠标点击 + 逐步自动决策。开局自捏君主「照」（默认 36 点/2 正 1 负词条），走和平经营 + 建城 + 抢奇观路线。

开局：{'year': 1, 'civ': '山阳', 'ruler': '段照', 'age': 18, 'gold': 60, 'weather': '晴好'}

## 里程碑
- 第 2 年（turn 2）：城 1，人口 3，金 36，科技 0，国策 0，奇观 0，风味 无，天时 瑞雪，国君 段照（19岁 Lv.1），威望 5，存活 True
- 第 11 年（turn 11）：城 1，人口 5，金 2，科技 1，国策 3，奇观 0，风味 无，天时 晴好，国君 段照（28岁 Lv.1），威望 17，存活 True
- 第 21 年（turn 21）：城 1，人口 7，金 16，科技 4，国策 5，奇观 0，风味 无，天时 瑞雪，国君 段照（38岁 Lv.2），威望 15，存活 True
- 第 41 年（turn 41）：城 1，人口 16，金 23，科技 10，国策 10，奇观 0，风味 华夏 · 礼乐天下，天时 晴好，国君 段照（58岁 Lv.3），威望 45，存活 True
- 第 61 年（turn 61）：城 1，人口 16，金 37，科技 16，国策 16，奇观 0，风味 华夏 · 礼乐天下，天时 甘霖，国君 段勉崧（66岁 Lv.2），威望 76，存活 True
- 第 81 年（turn 81）：城 1，人口 16，金 20，科技 21，国策 21，奇观 0，风味 华夏 · 礼乐天下，天时 亢旱，国君 段平（32岁 Lv.2），威望 102，存活 True
- 第 101 年（turn 101）：城 1，人口 16，金 27，科技 23，国策 23，奇观 0，风味 华夏 · 礼乐天下，天时 大雾，国君 段平（52岁 Lv.3），威望 154，存活 True
- 第 121 年（turn 121）：城 1，人口 16，金 18，科技 23，国策 23，奇观 0，风味 华夏 · 礼乐天下，天时 晴好，国君 段平（72岁 Lv.3），威望 162，存活 True

## 终局
{'finished': True, 'turn': 121, 'year': 121, 'alive': True, 'cities': ['山阳(16)'], 'gold': 18, 'techs': 23, 'focusDone': 23, 'wonders': 0, 'flavor': '华夏 · 礼乐天下', 'ruler': '段平', 'rulerAge': 72, 'rulerLv': 3, 'rulerXp': 52, 'prestige': 162, 'weather': '晴好', 'seenWeather': ['clear', 'snow', 'rain', 'cold', 'drought', 'fog'], 'newTerrains': {'plateau': 31, 'river': 27, 'woodland': 35, 'marsh': 13}, 'orderDemo': {'army': 'army16', 'target': 5, 'start': 319, 'year': 8}, 'orderDone': {'tile': 5, 'order': None}, 'score': 724, 'evalTop': [{'civId': 4, 'name': '颍川', 'alive': True, 'score': 3229, 'cities': 8, 'pop': 128, 'techs': 23, 'focuses': 20, 'prestige': 188, 'ruler': '陈晟', 'color': '#8e5ea2'}, {'civId': 3, 'name': '琅琊', 'alive': True, 'score': 2218, 'cities': 5, 'pop': 78, 'techs': 23, 'focuses': 20, 'prestige': 121, 'ruler': '祁悌沐', 'color': '#6a994e'}, {'civId': 1, 'name': '扶摇', 'alive': True, 'score': 1723, 'cities': 5, 'pop': 75, 'techs': 23, 'focuses': 20, 'prestige': 160, 'ruler': '宇文霄霖', 'color': '#3f7cac'}, {'civId': 0, 'name': '山阳', 'alive': True, 'score': 724, 'cities': 1, 'pop': 16, 'techs': 23, 'focuses': 23, 'prestige': 162, 'ruler': '段平', 'color': '#c8553d'}, {'civId': 2, 'name': '武陵', 'alive': False, 'score': 0, 'cities': 0, 'pop': 0, 'techs': 19, 'focuses': 14, 'prestige': 99, 'ruler': '陆朗衍', 'color': '#d9a441'}]}

## 结语与发现
- 本局通过真实 UI 操作完成：开始界面「自捏君主」→ 逐年点选国策/科技/营造/奇观/征兵/培养/求贤 → 拓荒队建城 → 结束本年（确认弹窗/事件/结算弹窗）→ 120 年结算。
- 新版本功能体验：世界奇观已抢到 0 座；风味国策：华夏 · 礼乐天下；天气经历：clear、snow、rain、cold、drought、fog；新地形格数：{'plateau': 31, 'river': 27, 'woodland': 35, 'marsh': 13}；预设行军令演示：{'army': 'army16', 'target': 5, 'start': 319, 'year': 8} → {'tile': 5, 'order': None}。
- JS 运行时报错：无
- 截图：`shots/v04_final_play_start.png`、`shots/v04_final_play_y041.png`、`shots/v04_final_play_y081.png`、`shots/v04_final_play_y121.png`

## 同日最终版其他试玩（对照）
- 第 1 次（自捏君主「程照」，随机到汉中）：第 41 年 3 城、3 座世界奇观、科技 15、国策 10、威望 64；第 61 年缩至 2 城 2 奇观；第 75 年被 AI 灭国。该局实际建成了奇观、建了第二/第三城，体验了 6 种天气与华夏风味国策，无 JS 报错。详见 `playthrough_0.4_final_report_defeat.md`。
- 第 2 次：无头 Edge 的 WebSocket 连接中途断开（WinError 10053），不是游戏报错，未产生有效结果。
- 本报告为第 3 次（山阳，自捏「段照」）：存活到 121 年结算，1 城 16 人口、科技 23、国策 23（含「华夏·礼乐天下」全部节点）、奇观 0、威望 162、终局 724 分（全图第 4）；6 种天气全部经历；新地形见到高原 31、疏林 35、沼泽 13、河格 27；第 8 年给 army16 预设的行军令跨回合到达目标格 5 并自动清除；本局自动策略偏保守、随机到单城开局，没建出第二城也没抢到奇观（两个 FAIL 项即指此）。
- 试玩感受小结：新系统（自捏、成长、求贤、风味国策、天气、新地形、奇观、预设行军令）在真实 UI 流程里都能正常工作；AI 扩张很快（第 3 局邻国最高 3229 分、8 城），单城保守经营只能垫底，第一局建城抢奇观但军备不足会在 60～75 年被吞并——中后期如何平衡「建设/军备/扩张」是主要难点，也说明后期目标与防守提示还可加强。
