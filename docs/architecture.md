# 工程结构

本仓库按源文件、工具、地图组件、可玩文件和验收记录分开管理。SC2EditorMCP 仅在开发时运行。游戏读取地图内的标准 Liberty 依赖和 Galaxy 脚本，单人运行无需其他服务。

使用 document.plan 校验实际安装的 CASC 依赖和地形材质，document.create 从空文档创建 128×128 地图。保存一份独立基础版后再铺路、布置场景、编写战斗和界面。所有文件操作限制在当前工程的新增输出中。

工程结构与 AI 开发手册参考 [tryking123/game](https://github.com/tryking123/game) 的分层思路。独立构建所用的 SC2Editor-MCP-Codex 来自 [VoVanRusLvSC2 / SC2EditorMCP](https://github.com/VoVanRusLvSC2/SC2EditorMCP)，版本 v1.22.0。工具由原作者维护，不随地图分发。
