# 步兵棋子精模试点（Blender 4.5 LTS）

《王冠与山河》3D 兵棋棋子精度试点的第一件成品：用 Blender 后台脚本重建的**步兵**。
旧低模 `models/infantry.glb` 保持原样，精模输出为 `models/infantry_hi.glb`，并排对比页为
`../viewer_compare.html`。**未改动游戏本体任何文件。**

## 一、环境与导出链路（已实测）

| 项 | 值 |
|---|---|
| Blender | 4.5.10 LTS，路径 `C:\Program Files\Blender Foundation\Blender 4.5\blender.exe` |
| 安装方式 | `winget install BlenderFoundation.Blender.LTS.4.5` |
| 无头运行 | `blender --background --factory-startup --python build_infantry.py` |
| 导出 | 内置 glTF 2.0 插件 `bpy.ops.export_scene.gltf(export_format="GLB", export_yup=True)` |
| 运行 | Three.js r128 + `GLTFLoader.js`（沿用 `../vendor/`），无需新依赖 |

```powershell
& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" --background --factory-startup `
  --python "D:\game\3d_pieces_test\blender\build_infantry.py"
cd D:\game\3d_pieces_test; python shot_compare.py     # Edge 无头截图四张
```

## 二、产出文件

| 文件 | 说明 |
|---|---|
| `../models/infantry_hi.glb` | 精模，约 5.4 MB，99,400 三角面，16 个材质 primitive |
| `infantry_hi.blend` | Blender 源文件（单对象 `Infantry_Hi`，可继续手工精修） |
| `tex/*.png` | 8 张 512px 程序化贴图：麻布、羊毛、皮革、木纹、金属、皮肤法线；锁子甲颜色 + 法线 |
| `build_infantry.py` | 全部建模代码（几何 + 贴图生成 + 合并 + 导出） |
| `../viewer_compare.html` | 新旧并排对比页（同一相机、同一势力色、四个视角预设） |
| `../shot_compare.py` | Playwright + 本机 Edge 无头截图脚本 |
| `../shots/compare_infantry_*.png` | 全景 / 头盔特写 / 盾牌腰腿 / 背面披风 四张验证图 |

## 三、与旧低模的对照

| 指标 | 旧低模 `infantry.glb` | 精模 `infantry_hi.glb` |
|---|---:|---:|
| 三角面 | 1,504 | 99,400（× 66.1） |
| GLB 大小 | 113 KB | 5.41 MiB |
| 材质 | 13 个纯色 PBR，无贴图 | 16 个材质 + 8 张程序化法线/链甲贴图 |
| 包围盒 | 外接半径 1.92，高 3.08 | 完全一致：x ±1.926，z 0.000–3.080 |
| 坐标/朝向 | Y 上，正面 +Z | 一致（Blender 中 -Y 为正面，导出自动转 +Z） |
| 势力色接口 | `Faction` / `FactionDark` / `FactionBase` | 同名保留，查看器染色逻辑不用改 |

### 新增的细节

- **头盔**：锤纹钢盔体、青铜眉箍、前后 + 左右十字加固带、10 颗铆钉、鼻梁护片、左右护颊（带铜边）、
  环绕后脑的锁子甲护颈帘（环状贴图）、18 缕马鬃盔缨（3 缕暗色做层次）。
- **面部与头部**：五官位移网格（眉骨、眼窝、鼻梁鼻翼、颧骨、唇、下巴、下颌），眼球 + 虹膜 + 上眼睑 + 眉毛、
  八字胡 + 下颌胡、耳廓。
- **躯干**：绗缝鼓包的罩衫躯干、褶皱下摆（9 道垂褶 + 波浪摆边）、皮腰带与铜扣、垂带尾、
  右肩到左腰的斜挎皮带与扣、右腰皮包与铜钉、左腰带鞘匕首（护手、握柄、铜首、吊带）。
- **披风**：参数化垂坠布面（三组褶皱调和 + 下摆起伏），双层厚度 + 细分；披风领圈、胸前左右铜扣与挂链。
- **肩甲**：外倾的甲壳、沿甲壳下缘的铜包边、下层甲片、3 颗铜铆钉。
- **手臂与手**：带褶皱的袖子、弧形皮护腕 + 两道束带 + 铜扣、握拳皮手套（四指绕握柄 + 拇指 + 钢指节钉）。
- **腿与靴**：布裤腿、圆头皮靴（鞋底/鞋跟/鞋头/鞋面分件）、靴筒、翻口、束带与铜扣、脚背皮带。
- **长矛**：锥度木杆（木纹法线）、铜尾箍、缠皮握把 + 两道铜环、矛头套筒 + 铜环 + 铆钉、菱形截面叶形矛刃（尖端 z = 3.08）。
- **圆盾**：浅碟盾面（麻布法线）、铜包边、内圈铜线、钢盾脐 + 法兰 + 8 铆钉、盾缘 16 铆钉、
  8 道青铜太阳芒纹章、背面木板（木纹）、竖握把 + 铜帽、前臂皮带。
- **底座**：三层六角台带倒角、顶面铜线、站立的铜圆台（两层台阶）。

## 四、验证与已知边界

- `shot_compare.py` 用本机 Edge 无头（SwiftShader 软件渲染）跑通，`__COMPARE_READY__()` 为真，
  `__COMPARE_STATS__()` 返回 `oldTris=1504, newTris=99400`，四张截图已生成；仅剩一条无关的 favicon 404（已加空 favicon 去掉）。
- 无头环境帧率不代表真机 GPU；**99k 面对大量棋子同时显示仍偏重**。
- 本文件只做“精度上限”的验证，未做减面/LOD、未做骨骼动画、未接入主游戏 `js/ui/map3d.js`。

## 五、下一步建议（待确认后再做）

1. **减面到游戏可用档**：对 GLB 做 Decimate（坍缩）到 8k–15k 面，同时把当前程序化法线保留为烘焙贴图；
   目标单件 GLB ≤ 1 MB。
2. **LOD 档位**：LOD0（特写，~30k）/ LOD1（常规，~10k）/ LOD2（远景，沿用旧低模 1.5k）——正好复用现有低模当远景。
3. **同管线铺开到弓手、骑兵、重甲**：复用 `build_infantry.py` 的辅助函数（revolve / tube / dome / ellipsoid /
   grip_fist / 贴图生成），只换部件组合。
4. 决定前可先看 `viewer_compare.html` 的四个视角、五种势力色，确认风格方向是否满意。
