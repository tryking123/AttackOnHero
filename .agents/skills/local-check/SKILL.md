---
name: local-check
description: 检查 Attack On Hero 本地交付物、编辑器重开和单人试玩状态。
---
1. 记录工具版本和当前 Git 状态。检查 SC2EditorMCP 的 document.capabilities 与 map.capabilities。
2. 建图时保留无玩法基础版，验证空文档，再独立生成玩法版。确认玩家槽、地图尺寸、依赖顺序、入口、中文文本。
3. 对照 MapScript 和 Triggers 的自定义脚本。用 map.export 打包并回读，记录文件哈希。不要把离线脚本检查当作引擎编译。
4. 用标准编辑器打开独立文件，关闭后重开并查看错误。只在新副本试保存。按 Ctrl+F9 本地测试，观察初始化、两路推进、击杀奖励、升级房、技能、第五波及胜负，记录实际到达的波次。
5. 缺少组件、编辑器加载失败及未通关均单列。禁止通过改包伪造验收或影响既有项目。
