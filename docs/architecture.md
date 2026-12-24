# 工程结构

本仓库按源文件、工具、地图组件、可玩文件和验收记录分开管理。SC2EditorMCP 仅在开发时运行。游戏读取地图内的标准 Liberty 依赖和 Galaxy 脚本，单人运行无需其他服务。

使用 document.plan 校验实际安装的 CASC 依赖和地形材质，document.create 从空文档创建 128×128 地图。保存一份独立基础版后再铺路、布置场景、编写战斗和界面。所有文件操作限制在当前工程的新增输出中。

工程结构与 AI 开发手册参考 [tryking123/game](https://github.com/tryking123/game) 的分层思路。独立构建所用的 SC2Editor-MCP-Codex 来自 [VoVanRusLvSC2 / SC2EditorMCP](https://github.com/VoVanRusLvSC2/SC2EditorMCP)，版本 v1.22.0。工具由原作者维护，不随地图分发。

## 入口与分工

| 路径 | 作用 |
| --- | --- |
| src/foundation.json | 标准依赖、区域语言、地表、空白地图尺寸 |
| src/GameData.xml | 地图内机枪兵与武器基础参数。Liberty 原始标识为 GuassRifle，保持原拼写 |
| src/galaxy/01_state.galaxy | 全局状态、等级、复活装备、击杀奖励和攻防购买 |
| src/galaxy/02_battle.galaxy | 路线、波次、精英、寻路恢复与主动技 |
| src/galaxy/03_interface.galaxy | 按钮、快捷键、单人聊天指令和升级房交互 |
| src/galaxy/04_mission.galaxy | 地图初始化、秒计时、补给、复活与胜利 |
| tools/terrain.mjs | Agria 八种地表、浅起伏、双路、环境装饰与小地图 |
| tools/build.mjs | 从本项目的空白文档生成新组件，同步 F6 脚本、入口、本地化与地图包 |
| tools/verify.mjs | 解包比对所有组件、校验玩家设置、单位、触发器缩进及源码一致性 |

地形只参考用户提供的本地创意工坊项目 523905569 中两路由南往北合流、商店位置和波间节奏。道路坐标、物件、贴图分布和玩法脚本独立制作，未导入该项目的 VPK、模型、纹理或脚本。玩家使用机枪兵作为原创英雄「铁隼」的原生单位基础，未内置泰凯斯角色或合作任务资产。

## 已配置环境下重建

Node.js 24 加载 SC2EditorMCP v1.22.0 的已编译模块。默认在仓库同级目录的 `.local/SC2EditorMCP` 查找，也可设置 SC2_MCP_HOME。Windows 版所需的 `sc2-mcp-casc.exe` 和 `sc2-mcp-archive.exe` 均在工具的 `native/bin/windows-x64`。本次从固定版本源码构建，提交号 `5f71c4c72f966b2d15ffde4feac4b9c67f3f9e50`。运行地图本身无需这些开发工具。安装新软件前应先和用户确认安装目录。

在仓库根目录的 PowerShell 中，将 SC2_CASC_ROOT 设为现有游戏安装目录。以下名称均须为未使用的新名称。

```powershell
node tools/foundation.mjs check
node tools/foundation.mjs new EmptyNext
node tools/verify.mjs EmptyNext
node tools/build.mjs PlayNext EmptyNext
node tools/verify.mjs PlayNext
./tools/play.ps1 -Build PlayNext
```

只改玩法时可直接用 `node tools/build.mjs PlayNext`，默认复用仓库里本次新生成的 AOH_Foundation。若从编辑器另存了组件，想保持这些手工改动，可用 `node tools/foundation.mjs pack 新目录名` 直接封装 maps 下的新组件目录，要求 dist 没有同名包。verify 对玩法源码和组件做严格比对，手工修改需先同步。

避免在地图目录内保存额外的说明和临时文件。构建回读放在 .work 中，CASC 缓存和构建备份由 Git 忽略，不随地图分发。
