# 《王冠与山河》0.4 最终全量回归报告

## 检查时间与范围

- 检查时间：2026-12-17 13:24–13:27（UTC+8）。
- 环境：工作目录 `D:\game`；Node 为 `D:\deepseek\resources\runtime\primary-runtime\dependencies\node\bin\node.exe`；Python 为 `D:\python\python.exe`；`PYTHONIOENCODING=utf-8`；无头 Edge。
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

- 未修改任何代码或 README；仅写入本报告并清理测试临时目录。

## 结果表

| 项目 | 通过 | 失败 | 耗时 | 输出摘要 |
|---|---:|---:|---:|---|
| `tests\mechanics_test.js` | 206 | 0 | 0.42 s | exit 0；`mechanics tests done, passed: 206` |
| `tests\core_test.js` | 无逐项计数（exit 0） | 0 | 3.16 s | `core tests done in 2992 ms`；无失败/异常行 |
| `tests\map_probe.js medium` | 无断言计数（exit 0） | 0 | 0.23 s | 38×25、N=950；输出无 `undefined` |
| `tests\e2e_ui.py` | 43 | 0 | 32.74 s | `E2E ALL PASSED` |
| `tests\e2e_ui2.py` | 42 | 0 | 28.86 s | `E2E2 ALL PASSED` |
| `tests\e2e_ui3.py` | 27 | 0 | 19.95 s | `E2E3 ALL PASSED` |
| `tests\e2e_ui4.py` | 33 | 0 | 13.11 s | `E2E4 ALL PASSED` |
| `tests\e2e_ui5.py` | 21 | 0 | 11.09 s | `E2E5 ALL PASSED` |
| `tests\e2e_ui6.py` | 12 | 0 | 9.77 s | `E2E6 ALL PASSED` |
| `tests\e2e_ui7.py` | 14 | 0 | 10.34 s | `E2E7 ALL PASSED`（含重建后的单文件 HTML 验证） |
| `tests\e2e_ui8.py` | 10 | 0 | 8.02 s | `E2E8 ALL PASSED` |
| `tests\e2e_ui9.py` | 11 | 0 | 9.00 s | `E2E9 ALL PASSED` |
| `tests\e2e_ui10.py` | 15 | 0 | 7.09 s | `E2E10 ALL PASSED` |

**汇总：** Node 3/3 项通过（exit 0）；UI 10/10 套通过，共 **228 项 PASS、0 项 FAIL**，全部为 `ALL PASSED`。可明确计数的断言合计 **434 项通过、0 项失败**。

## 失败项

无。

## 备注

- `core_test.js` 与 `map_probe.js` 不输出逐项 PASS 计数，按 exit 0 且无失败/异常行记为通过。
- `map_probe.js medium` 摘要：landRatio 0.465（0.393–0.557），河流 10.35 条，关隘 5.08，渡口 7.08，战略点 25.98；`undefined` 出现次数为 0。
- 所有 E2E 末尾均通过“全程无 JS 运行时错误”类断言。
- 测试临时目录 `tests\edge-*` 与 `tests\__pycache__` 已全部清理，无残留。
