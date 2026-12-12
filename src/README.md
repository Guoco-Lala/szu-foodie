# 工程入口

此目录预留给 Vue 应用。当前提交为文档初始化，首阶段按[总任务表](../specs/tasks.md)建立可运行工程。

| 计划路径 | 维护者 | 内容 |
| --- | --- | --- |
| `src/router`、`src/components/common`、`src/styles` | M02 | 导航、公共组件、响应式布局 |
| `src/api`、`src/types` | M01 维护公共部分 | 各人按业务添加请求方法与类型 |
| `src/features/catalog`、`account`、`submissions` | M02 | 目录、身份、投稿与个人中心 |
| `src/features/draw`、`reviews`、`rankings`、`moderation` | M01 | 抽签、互动、排名与审核 |
| `mock-server/` | M01 维护入口，双方实现各自业务 | 接口、持久化和演示数据 |
| `tests/` | 各人负责本人用例 | 流程脚本、复现步骤与证据 |

S1 集成后在这里登记 Node 与包管理器版本、安装、初始化数据、启动、类型与格式检查、单元测试、脚本测试、构建及环境变量示例。验证过的命令同步到根 README。
