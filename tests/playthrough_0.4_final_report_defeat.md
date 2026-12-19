# 0.4 第四版完整试玩记录（自捏君主 · 最终版）

脚本：`tests/e2e_play_0.4_final.py`；Edge 无头真实鼠标点击 + 逐步自动决策。开局自捏君主「照」（默认 36 点/2 正 1 负词条），走和平经营 + 建城 + 抢奇观路线。

开局：{'year': 1, 'civ': '汉中', 'ruler': '程照', 'age': 18, 'gold': 60, 'weather': '晴好'}

## 里程碑
- 第 2 年（turn 2）：城 1，人口 3，金 61，科技 0，国策 0，奇观 0，风味 无，天时 晴好，国君 程照（19岁 Lv.1），威望 5，存活 True
- 第 11 年（turn 11）：城 1，人口 5，金 42，科技 1，国策 3，奇观 0，风味 无，天时 晴好，国君 程照（28岁 Lv.1），威望 12，存活 True
- 第 21 年（turn 21）：城 2，人口 12，金 51，科技 5，国策 5，奇观 0，风味 华夏 · 礼乐天下，天时 晴好，国君 程照（38岁 Lv.2），威望 13，存活 True
- 第 41 年（turn 41）：城 3，人口 36，金 166，科技 15，国策 10，奇观 3，风味 华夏 · 礼乐天下，天时 晴好，国君 程武瑄（54岁 Lv.3），威望 64，存活 True
- 第 61 年（turn 61）：城 2，人口 31，金 341，科技 23，国策 16，奇观 2，风味 华夏 · 礼乐天下，天时 大雾，国君 程武瑄（74岁 Lv.3），威望 118，存活 True

## 终局
{'finished': False, 'turn': 75, 'year': 75, 'alive': False, 'cities': [], 'gold': 108, 'techs': 23, 'focusDone': 19, 'wonders': 0, 'flavor': '华夏 · 礼乐天下', 'ruler': '程珩璜', 'rulerAge': 34, 'rulerLv': 9, 'rulerXp': 38, 'prestige': 121, 'weather': '甘霖', 'seenWeather': ['clear', 'rain', 'cold', 'snow', 'fog', 'drought'], 'newTerrains': {'woodland': 36, 'plateau': 15, 'marsh': 22, 'river': 14}, 'orderDemo': {'army': 'army17', 'target': 206, 'start': 783, 'year': 8}, 'orderDone': 'disbanded', 'score': 555, 'evalTop': [{'civId': 1, 'name': '武陵', 'alive': True, 'score': 1666, 'cities': 8, 'pop': 107, 'techs': 23, 'focuses': 19, 'prestige': 122, 'ruler': '百里顺', 'color': '#3f7cac'}, {'civId': 3, 'name': '南诏', 'alive': True, 'score': 1423, 'cities': 7, 'pop': 100, 'techs': 23, 'focuses': 19, 'prestige': 134, 'ruler': '虞承旻', 'color': '#6a994e'}, {'civId': 4, 'name': '大雍', 'alive': True, 'score': 1238, 'cities': 7, 'pop': 101, 'techs': 23, 'focuses': 19, 'prestige': 157, 'ruler': '公孙籍', 'color': '#8e5ea2'}, {'civId': 2, 'name': '云梁', 'alive': True, 'score': 1195, 'cities': 8, 'pop': 113, 'techs': 23, 'focuses': 19, 'prestige': 54, 'ruler': '范和崧', 'color': '#d9a441'}, {'civId': 0, 'name': '汉中', 'alive': False, 'score': 0, 'cities': 0, 'pop': 0, 'techs': 23, 'focuses': 19, 'prestige': 121, 'ruler': '程珩璜', 'color': '#c8553d'}]}

## 结语与发现
- 本局通过真实 UI 操作完成：开始界面「自捏君主」→ 逐年点选国策/科技/营造/奇观/征兵/培养/求贤 → 拓荒队建城 → 结束本年（确认弹窗/事件/结算弹窗）→ 120 年结算。
- 新版本功能体验：世界奇观已抢到 0 座；风味国策：华夏 · 礼乐天下；天气经历：clear、rain、cold、snow、fog、drought；新地形格数：{'woodland': 36, 'plateau': 15, 'marsh': 22, 'river': 14}；预设行军令演示：{'army': 'army17', 'target': 206, 'start': 783, 'year': 8} → disbanded。
- JS 运行时报错：无
- 截图：`shots/v04_final_play_start.png`、`shots/v04_final_play_y041.png`、`shots/v04_final_play_y081.png`、`shots/v04_final_play_y121.png`