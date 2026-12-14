# M01 · 双人集成复核

2026-12-14（上海时间）。M02 集成起点 `c5a839f` 包含 M01 `b8348e2`。M02 的 [12 月 13 日验证](../../M02/2026-12-13/README.md)已复跑两位成员的测试。本页记录 M01 侧使用 macOS arm64、Node.js 24.21.0、npm 11.19.0、本机 Chrome 的独立复验。

| 检查 | 实际结果 |
| --- | --- |
| `npm ci`、`npm run typecheck`、`npm run lint`、`npm run format:check` | 通过 |
| `npm test` | 7 个测试文件，16 项通过 |
| `PLAYWRIGHT_CHANNEL=chrome npm run test:e2e` | 5 项通过，M01 契约回归 |
| `PLAYWRIGHT_CHANNEL=chrome npm run test:e2e:m02` | 8 项通过，覆盖正式 F1–F4、角色守卫、失败重试、会话与手机布局 |
| `npm run build`、`npm audit` | 构建通过，依赖审计 0 项 |
| `npm start`，独立 SQLite 和上传目录 | 生产深链接返回 HTML，未知 API 返回 JSON 404；390px 的探索页刷新正常 |
| 服务重启 | 原会话、收藏、当日晚餐及上传 WebP 可读取；访客无权读取待审图片 |
| `docker compose config --quiet` | Compose 配置解析通过；当前未启动 Docker 守护进程 |

复核了探索与抽签的完整候选、账号隔离、普通学生后台跳转、投稿退回到上架以及第五人评分后的榜单更新。线上地址、镜像实跑及双人面对面彩排依课程进度另行登记。

## 测试截图回归

原正式浏览器脚本在执行时覆盖了 6 张已经入库的历史截图。调整为 Playwright 当前用例的 `test.info().outputPath(...)`，复跑正式 8 条浏览器用例全部通过。原 6 张截图与集成归档逐字节一致，`test-results` 中另有 6 张新截图。

[人工步骤](../../../../deliverables/人工运行与验收.md) · [验收矩阵](../../../README.md) · [部署交接](../../../../deploy/README.md)
