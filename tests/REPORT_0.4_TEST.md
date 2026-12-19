# 《王冠与山河》0.4 最终回归测试报告

## 检查时间与范围

- 检查时间：2026-12-17 13:05–13:10（UTC+8）；最终冻结版本全量复跑，耗时约 2.5 分钟（不含重复复跑开销）。
- 环境：工作目录 `D:\game`；Node 使用 `D:\deepseek\resources\runtime\primary-runtime\dependencies\node\bin\node.exe`；Python 为 `python`（`D:\python\python.exe`）并设置 `PYTHONIOENCODING=utf-8`；无头 Edge。
- 实际执行命令：

```powershell
$node = 'D:\deepseek\resources\runtime\primary-runtime\dependencies\node\bin\node.exe'
& $node tests\mechanics_test.js
& $node tests\core_test.js
& $node tests\map_probe.js medium

$env:PYTHONIOENCODING='utf-8'
python tests\e2e_ui.py
python tests\e2e_ui2.py
python tests\e2e_ui4.py
python tests\e2e_ui5.py
python tests\e2e_ui6.py
python tests\e2e_ui7.py
python tests\e2e_ui8.py
python tests\e2e_ui9.py
python tests\e2e_ui3.py
```

- 说明：未修改任何游戏代码或测试脚本。首次运行机制测试时为 172 项（当时为“军队成长”加入前的版本）；最终冻结后已复跑，以下均以最终版本结果为准。`e2e_ui`、`e2e_ui2`、`e2e_ui4`、`e2e_ui5` 也在最终冻结后复跑了一次，结果不变。

## 结果表

| 项目 | 通过 | 失败 | 耗时 | 末行 / 备注 |
|---|---:|---:|---:|---|
| `tests\mechanics_test.js` | 176 | 0 | 0.31 s | exit 0；`mechanics tests done, passed: 176`（最终复跑；先前 172 不计） |
| `tests\core_test.js` | 无逐项计数（exit 0） | 0 | 4.54 s | `core tests done in 4423 ms`；无断言/异常报错 |
| `tests\map_probe.js medium` | 无断言计数（exit 0） | 0 | 0.22 s | 38×25、N=950；landRatio 0.462；河 10.38 条；输出无 `undefined` |
| `tests\e2e_ui.py` | 43 | 0 | 30.48 s | `E2E ALL PASSED`（最终版本复跑） |
| `tests\e2e_ui2.py` | 42 | 0 | 28.63 s | `E2E2 ALL PASSED`（最终版本复跑） |
| `tests\e2e_ui4.py` | 33 | 0 | 13.11 s | `E2E4 ALL PASSED`（最终版本复跑） |
| `tests\e2e_ui5.py` | 21 | 0 | 11.09 s | `E2E5 ALL PASSED`（最终版本复跑） |
| `tests\e2e_ui6.py` | 12 | 0 | 9.82 s | `E2E6 ALL PASSED` |
| `tests\e2e_ui7.py` | 14 | 0 | 10.36 s | `E2E7 ALL PASSED` |
| `tests\e2e_ui8.py` | 10 | 0 | 8.06 s | `E2E8 ALL PASSED` |
| `tests\e2e_ui9.py` | 11 | 0 | 8.96 s | `E2E9 ALL PASSED` |
| `tests\e2e_ui3.py` | 26 | 0 | 21.55 s | `E2E3 ALL PASSED` |

**汇总：** Node 3 项全部 exit 0，其中机制测试 176 项通过；9 套 UI 回归共 **212 项 PASS、0 项 FAIL**，全部输出 `ALL PASSED`。可明确计数的断言合计 **388 项通过、0 项失败**。

## 失败项

无。

## 备注

- `core_test.js` 与 `map_probe.js` 不提供逐项 PASS 计数；按 exit 0、无失败/异常行记为通过、失败 0。
- `map_probe.js medium` 的 ASCII 地图已正确显示河格字形，无 `undefined`。
- 全部 E2E 均无 JS 运行时错误（各套末尾断言通过）。
- 测试临时目录：除 `tests\edge-cdp-play` 外，`tests\edge-*` 与 `tests\__pycache__` 已清理；`edge-cdp-play` 在清理时正被并发运行的 `tests\e2e_play_0.4.py`（PID 26024，13:10:12 启动）占用，故保留至该进程结束后删除，不影响本次回归结果。
