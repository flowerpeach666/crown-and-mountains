# 0.4 UI 真实试玩记录（自捏君主 · 鼠标操作）

脚本：`tests/e2e_play_0.4.py`，通过 Edge 无头真实点击：开始界面自捏君主（卢照/默认36点/默认词条）→ 逐年选国策、研科技、排营造、培养国君与朝臣、求贤、结束本年并处理确认/事件/结算弹窗 → 第 120 年结算。

开局：{'year': 1, 'turn': 1, 'civ': '漳南', 'ruler': '陈照', 'age': 18, 'gold': 60}

## 阶段性数据（每 20 年采样）
- 第 2 年（turn 2）：城 1，金 62，科技 0，国策 0，国君 陈照 19岁 Lv.1，威望 5，alive=True
- 第 21 年（turn 21）：城 1，金 33，科技 4，国策 5，国君 陈照 38岁 Lv.2，威望 15，alive=True
- 第 41 年（turn 41）：城 1，金 30，科技 9，国策 10，国君 陈照 58岁 Lv.3，威望 67，alive=True
- 第 61 年（turn 61）：城 1，金 59，科技 15，国策 16，国君 陈勉 64岁 Lv.2，威望 97，alive=True
- 第 81 年（turn 81）：城 1，金 34，科技 20，国策 20，国君 陈贞崧 73岁 Lv.2，威望 156，alive=True
- 第 101 年（turn 101）：城 1，金 43，科技 23，国策 20，国君 范徽 58岁 Lv.2，威望 168，alive=True
- 第 121 年（turn 121）：城 1，金 27，科技 23，国策 20，国君 裴肃 36岁 Lv.1，威望 199，alive=True

## 终局
{'finished': True, 'turn': 121, 'year': 121, 'alive': True, 'cities': 1, 'gold': 27, 'techs': 23, 'focusDone': 20, 'ruler': '裴肃', 'rulerAge': 36, 'rulerLv': 1, 'rulerXp': 96, 'rulerTraits': ['scholar', 'pious'], 'prestige': 199, 'score': 693}

JS 运行时报错：无
截图：`shots/v04_play_end.png`