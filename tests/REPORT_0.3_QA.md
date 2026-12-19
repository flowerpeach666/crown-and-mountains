# 《王冠与山河》0.3 轻量测试巡检报告

## 检查时间与范围

- 检查时间：2026-12-16 23:16–23:17（UTC+8）。
- 工作目录：`D:\game`；Node 使用任务指定的 `D:\deepseek\resources\runtime\primary-runtime\dependencies\node\bin\node.exe`，Python 为 `D:\python\python.exe`，Edge 位于标准安装位置。
- 实际执行的命令：

```powershell
$node = 'D:\deepseek\resources\runtime\primary-runtime\dependencies\node\bin\node.exe'
& $node tests\mechanics_test.js
& $node tests\core_test.js
& $node tests\map_probe.js medium
$env:PYTHONIOENCODING='utf-8'; python tests\e2e_ui8.py
```

- 未运行 STRESS、其他 e2e 脚本（包括按要求跳过的 `e2e_ui3.py`），因此本报告只对上述四项负责。
- 未修改游戏代码、测试脚本或 README；仅写入本报告，并清理了测试生成的 `tests\edge-cdp8` 与 `tests\__pycache__`。

## 结果表

| 检查项 | 命令 | 通过数 | 失败数 | 耗时 | 关键输出 / 摘要 |
|---|---|---:|---:|---:|---|
| 机制测试 | `& $node tests\mechanics_test.js` | 155 | 0 | 0.36 s | exit 0；末行 `mechanics tests done, passed: 155` |
| 核心自动推演 | `& $node tests\core_test.js` | 未输出断言数 | 0 | 4.07 s | exit 0；末行 `core tests done in 3923 ms`；无失败/断言报错 |
| 地图生成统计（medium） | `& $node tests\map_probe.js medium` | 无断言计数 | 0 | 0.29 s | exit 0；`medium 38x25 N=950`；landRatio 0.462（0.398–0.546）；河流 10.38 条；关隘 5.08；渡口 7.83；战略点 26.65 |
| 轻量 UI 检查 | `$env:PYTHONIOENCODING='utf-8'; python tests\e2e_ui8.py` | 10 | 0 | 8.18 s | exit 0；末行 `E2E8 ALL PASSED`；无 JS 运行时错误 |

有明确计数的断言共 165 项通过、0 项失败；四项命令均返回 exit 0。

## 失败项或异常

- 功能测试失败项：无。四项命令全部 exit 0，未发现断言失败、异常或 JS 运行时错误。
- 非阻断诊断异常：`map_probe.js medium` 的 ASCII 地图输出中有 4 行出现 `undefined`。已在 Node 中复核原因：脚本 `mapc` 未包含 0.3 新增的 `river` 地形（[tests/map_probe.js](map_probe.js#L26)）；`probe-1` 地图含 15 个河格，未映射地形仅为 `river`。这是地图探测脚本的显示遗漏，不影响脚本退出码，也不是游戏运行失败。

## README/文档不一致或风险观察（最多 5 条，均本轮验证）

1. **打包与版本信息仍停留在 0.2。** [README.md](../README.md#L9) 与 [README.md](../README.md#L120) 写的是 `王冠与山河_原型0.2_可玩版.zip`，工作目录实际只有 `王冠与山河_原型0.3_可玩版.zip` 与 `王冠与山河_原型0.3_完整包.zip`；文末 [README.md](../README.md#L172) 署“原型 0.2”，而 [README.md](../README.md#L149) 称当前包为“0.3 第三版”。同一处附近的单文件体积说明（[README.md](../README.md#L49)）写“约 390KB”，实测 `王冠与山河.html` 为 430,326 字节（约 420.2 KiB）。
2. **地图尺度前后冲突。** [README.md](../README.md#L15) 与 [README.md](../README.md#L91) 仍写 22×15 / 30×20 / 38×25；[README.md](../README.md#L58) 写 28×19 / 38×25 / 48×32，与实际 `M.SIZES`（[js/core/map.js](../js/core/map.js#L12)）一致。前两处属于旧值。
3. **内容规模与界面计数有过时值。** [README.md](../README.md#L76) 写“科技 21 项”，[README.md](../README.md#L92) 与实测均为 23 项（`C.TECHS.length = 23`）。[README.md](../README.md#L108) 写“七页签侧栏”，但 [README.md](../README.md#L45) 已称国史为第八页签，实际 `ui.js` 的 tabs 数组为 8 项（城市、国策、军团、朝堂、科技、外交、国史、纪事，[js/ui/ui.js](../js/ui/ui.js#L226)）。其余本轮核对值与 README 一致：事件 51（ID 无重复）、建筑 13、特质 16、官职 2、国策节点 24（4 分支）、开局朝臣 5 人、子嗣 1～3 人、机制测试 155 项、`e2e_ui8.py` 存在。
4. **“当前阶段与可选后续”混入已落地内容。** [README.md](../README.md#L157) 仍写“本包已完成 0.2 三轮”，[README.md](../README.md#L160) 把“运输船/舰队会战”列为可选补强；但 [README.md](../README.md#L53) 的 0.3 更新说明已将其列为已完成功能。（其中“AI 建港口/水师”的限制是否仍成立，本轮未单独验证。）
5. **测试全通过声明的复核范围有限。** [README.md](../README.md#L67) 声称 `e2e_ui`、`ui2`～`ui8` 全部通过；本轮只复跑了 `ui8`。`e2e_ui.py`、`e2e_ui2.py`、`e2e_ui3.py`、`e2e_ui4.py`、`e2e_ui5.py`、`e2e_ui6.py`、`e2e_ui7.py`、`e2e_ui8.py` 均存在，但其余脚本本轮未执行，不能据此独立确认“全部通过”。

## 对下一步的建议

1. 集中修订 README 的当前状态信息：分发包名、文末版本、地图尺度、科技/页签数量、单文件体积、可选后续清单；旧版本段落明确标注“历史说明”。
2. 在 `tests/map_probe.js` 的 ASCII 地形映射中补上 `river` 字形，避免继续输出 `undefined`；可顺手加入地图统计的轻量断言。
3. 下次回归时补跑其余 e2e（至少在时间允许时跑 `ui`、`ui2`、`ui4`～`ui7`），并记录每项通过数；可让 `core_test.js` 输出断言计数，便于报告量化。
