# 《王冠与山河》0.4 修复后全量回归报告（FIX1）

## 检查时间与范围

- 检查时间：2026-12-17 15:00–15:03（UTC+8）。
- 环境：工作目录 `D:\game`；Node 为 `D:\deepseek\resources\runtime\primary-runtime\dependencies\node\bin\node.exe`；Python 为 `D:\python\python.exe`；`PYTHONIOENCODING=utf-8`；无头 Edge。
- 说明：本轮为“修复用户 13 条反馈”后的冻结版本全量回归；未修改代码、README 或测试脚本，仅写入本报告并清理临时目录。
- 实际执行命令：

```powershell
$node = 'D:\deepseek\resources\runtime\primary-runtime\dependencies\node\bin\node.exe'
& $node tests\mechanics_test.js
& $node tests\core_test.js
& $node tests\map_probe.js medium

$env:PYTHONIOENCODING='utf-8'
python tests\e2e_ui.py
python tests\e2e_ui2.py
python tests\e2e_ui3.py
python tests\e2e_ui4.py
python tests\e2e_ui5.py
python tests\e2e_ui6.py
python tests\e2e_ui7.py
python tests\e2e_ui8.py
python tests\e2e_ui9.py
python tests\e2e_ui10.py
```

## 结果表

| 项目 | 通过 | 失败 | 耗时 | 输出摘要 |
|---|---:|---:|---:|---|
| `tests\mechanics_test.js` | 206 | 0 | 0.44 s | exit 0；`mechanics tests done, passed: 206` |
| `tests\core_test.js` | 无逐项计数（exit 0） | 0 | 2.86 s | `core tests done in 2740 ms`；无失败/异常行 |
| `tests\map_probe.js medium` | 无断言计数（exit 0） | 0 | 0.22 s | 38×25、N=950；输出无 `undefined` |
| `tests\e2e_ui.py` | 43 | 0 | 32.30 s | `E2E ALL PASSED` |
| `tests\e2e_ui2.py` | 42 | 0 | 29.64 s | `E2E2 ALL PASSED` |
| `tests\e2e_ui3.py` | 29 | 0 | 23.55 s | `E2E3 ALL PASSED` |
| `tests\e2e_ui4.py` | 33 | 0 | 13.48 s | `E2E4 ALL PASSED` |
| `tests\e2e_ui5.py` | 21 | 0 | 11.65 s | `E2E5 ALL PASSED` |
| `tests\e2e_ui6.py` | 12 | 0 | 9.81 s | `E2E6 ALL PASSED` |
| `tests\e2e_ui7.py` | 14 | 0 | 10.41 s | `E2E7 ALL PASSED`（重建后的单文件验证） |
| `tests\e2e_ui8.py` | 10 | 0 | 8.12 s | `E2E8 ALL PASSED` |
| `tests\e2e_ui9.py` | 11 | 0 | 9.13 s | `E2E9 ALL PASSED` |
| `tests\e2e_ui10.py` | 15 | 0 | 7.21 s | `E2E10 ALL PASSED` |

**汇总：** Node 3/3 项通过（exit 0）；UI 10/10 套通过，共 **230 项 PASS、0 项 FAIL**，全部输出 `ALL PASSED`。可明确计数的断言合计 **436 项通过、0 项失败**。

## 失败项

无。

## 备注

- `core_test.js` 与 `map_probe.js` 不提供逐项 PASS 计数；按 exit 0、无失败/异常行记为通过。
- `map_probe.js medium` 摘要：landRatio 0.465（0.393–0.557）；河流 10.35 条；关隘 5.08；渡口 7.08；战略点 25.98；`undefined` 出现次数为 0。
- 所有 E2E 均通过“全程无 JS 运行时错误”类断言。
- `tests\edge-*` 与 `tests\__pycache__` 已全部清理，无残留。
