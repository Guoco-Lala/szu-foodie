# 深大食光 · SZU Foodie

**Web 编程期末大作业 · 题目Ⅰ完整型 · 两人组**

午饭还没决定？在「今天吃什么」里限定食堂、预算和口味，从符合条件的菜品中抽一道。吃完可以留下评分和评论，也可以提交新菜品，让同学在审核通过后搜到它。

本仓库只围绕校园菜品展开。学生使用桌面或手机浏览器选餐、评价和投稿，管理员核对菜品信息。所有模块共用同一份菜品目录。

**当前进度**　M02 正式入口已集成 M01 抽签、评价、榜单与审核，账号、发现、投稿和个人中心已完成本地联调。M01 与 M02 的正式集成版经过两侧本地复跑，线上发布待安排。[M01 集成复核](tests/evidence/M01/2026-12-14-integration/README.md) · [M02 验收证据](tests/evidence/M02/2026-12-13/README.md)

**开发周**　2026 年 12 月 13–19 日开发上线，20–21 日复验与彩排，暂定 22 日左右汇报。[每日分工](specs/one-week-plan.md) · [代码开发规范](specs/coding-standards.md)

## 团队分工

| 成员与个人清单 | 业务模块 | 跨模块工程任务 | 审查范围 |
| --- | --- | --- | --- |
| [M01 · Guoco-Lala](成员任务/01_抽签互动与审核.md) | 今天吃什么、评价互动、榜单、审核 | 统一请求层、测试设施 | M02 的用户与菜品流程、路由、组件及线上发布 |
| [M02 · kartwatt-cpu](成员任务/02_发现投稿与个人中心.md) | 用户与个人中心、菜品发现、投稿维护 | 路由骨架、设计系统、构建部署 | M01 的抽签、评价、榜单、审核、请求封装及测试脚本 |

查看[跨模块工程任务与验收方法](specs/tasks.md#跨模块工程任务)，确认本人交付内容与同伴复核方式。

第一次参与时，先看[项目提案](specs/proposal.md)和[总任务表](specs/tasks.md)，再打开自己的清单。每人负责本人功能的页面、接口、测试和说明，另一人复核。当前进度以总任务表和验收记录为准。

## 三条答辩主线

1. **决定今天吃什么**　选择食堂和预算 → 查看候选范围 → 抽签 → 确认 → 个人中心查看今天的选择。
2. **让同学发现一道新菜**　投稿 → 驳回补充 → 重新提交 → 审核通过 → 搜索和抽签均可选中。
3. **让一次评价改变榜单**　第五位学生评分 → 菜品上榜 → 学生改分 → 名次或平均分更新，评分人数保持为五。

## 文档导航

| 需要做的事 | 入口 |
| --- | --- |
| 确定范围、优先级与项目来源 | [需求](specs/proposal.md) · [复用说明](specs/reuse.md) |
| 查页面、技术栈和数据流 | [系统设计](specs/design.md) · [工程目录](src/README.md) |
| 排期、分支与交接 | [一周计划](specs/one-week-plan.md) · [任务表](specs/tasks.md) · [GitHub Issues](https://github.com/Guoco-Lala/szu-foodie/issues) |
| 对齐字段与交互 | [接口目录](specs/contracts/README.md) · [抽签规则](specs/contracts/meal-draw.md) |
| 记录决策与 AI 协作 | [ADR](specs/decisions/README.md) · [ACU](specs/acu/README.md) · [协作约定](AGENTS.md) |
| 验证和交付 | [测试矩阵](tests/README.md) · [报告与答辩](deliverables/README.md) |

## 本地预览

使用 Node.js 24，运行 `npm ci`。macOS 和 Linux 两个终端分别执行 `SEED_DEMO=true npm run dev:api` 和 `npm run dev`，打开 <http://127.0.0.1:5173>。演示账号学生甲、学生乙、管理员，密码均为 `Foodie2026!`。[macOS 与 Windows 完整运行步骤及 F1–F4](deliverables/人工运行与验收.md) · [工程入口](src/README.md)

生产构建使用 `npm run build`，启动使用 `npm start`，默认端口 3001。[部署文件与复验步骤](deploy/README.md) · [八章项目文档](deliverables/项目文档.md) · [M02 个人报告草稿](deliverables/个人报告-M02.md) · [设计系统](specs/design-system.md)

## 首次协作

取得仓库访问权限后克隆仓库。以下示例为 M02 开始第一阶段的操作，M01 使用自己的成员编号与任务名。

```bash
git clone https://github.com/Guoco-Lala/szu-foodie.git
cd szu-foodie
git switch -c feature/m02-s1-catalog
```

完成一项可复核的改动后，在个人日志记录测试与交接，更新总表中本人负责的行，提交并推送分支，向 `main` 发起 Pull Request。引用对应 Issue，附实际结果，请对方复核。检查与测试命令见[工程入口](src/README.md)。

### 红黑榜课程演示

在空库中执行 `npm run seed:food`，随后执行 `npm start`。可在 .env 中指定全新的 SQLITE_PATH 和 UPLOAD_DIR，已有用户或菜品时命令会退出。该命令包含原有演示种子。线上已有数据，无需重复执行。

数据和图片来自「深大考试君」《深大美食红黑榜》第 01、17、18 期，原文链接见菜品介绍。合并凯风四楼刀削面及南区三楼咖喱蛋包饭的同价投稿，按地点区分肠粉，略过无菜名的合集。每道菜使用一张代表图，区间价格按起价显示。25 道菜由学生甲乙交替投稿。5 个模拟账号提供 125 条星级评分和 25 条整理评论，供课程演示使用，会计入榜单。星级为模拟值，不能代表实际消费体验。
