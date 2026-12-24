# 工程入口

## 正式应用本地运行

使用 Node.js 24 和 npm。在根目录运行 `npm ci`，再在两个终端执行以下命令。

macOS 或 Linux 的 API 终端使用 `SEED_DEMO=true npm run dev:api`。Windows PowerShell 使用以下命令。

```powershell
$env:SEED_DEMO='true'
npm run dev:api
```

```powershell
npm run dev
```

打开 <http://127.0.0.1:5173>。演示账号为学生甲、学生乙、学生丙、学生丁、学生戊和管理员，密码 `Foodie2026!`。API 在 3001，Vite 同源代理 `/api`。数据保存在 `mock-server/data/foodie.sqlite`，图片保存在 `mock-server/uploads`，首次启动填充空库，重启保留业务数据。

`npm run build` 生成 `dist`，`npm start` 启动同时提供前端与 API 的生产入口。完整的手动启动和 F1–F4 验收见[人工运行指南](../deliverables/人工运行与验收.md)。环境、容器、持久化和上线复验见[部署交接](../deploy/README.md)。

## 检查命令

| 命令 | 内容 |
| --- | --- |
| `npm run typecheck` | vue-tsc 与服务端 tsc 严格类型检查 |
| `npm run lint` | Vue、TypeScript、复杂度与嵌套检查 |
| `npm run format:check` | Prettier 检查 |
| `npm test` | 业务、真实 HTTP、会话和持久化回归 |
| `npm run test:e2e` | M01 的 5 条契约预览流程 |
| `npm run test:e2e:m02` | 正式应用完整流程与手机适配 |
| `npm run build` | 类型检查及正式前端构建 |
| `npm audit` | 依赖审计 |

首次浏览器测试可运行 `npx playwright install chromium`。已有 Edge 时，PowerShell 使用 `$env:PLAYWRIGHT_CHANNEL='msedge'` 后执行两套浏览器命令。测试服务自动使用独立端口和临时数据库，结束后清理。浏览器截图输出到 `test-results`。正式应用测试使用 5178/3008，M01 预览使用 4310/4311。两套脚本顺序执行。

## 目录与交接

| 路径 | 维护者及职责 |
| --- | --- |
| `main.ts`、`router.ts`、`App.vue`、`styles.css` | M02，正式入口、布局、登录回跳和角色守卫 |
| `components/` | M02，菜品卡片、筛选适配、失败重试与空状态 |
| `views/` | M02，首页、发现、详情、用户、投稿与个人中心，组合 M01 组件 |
| `stores/` | M02，会话、账号作用域收藏、内存投稿草稿 |
| `api/catalog.ts` | M02，目录、图片、收藏和投稿的类型化请求 |
| `api/request.ts`、`api/schemas.ts`、`types/foodie.ts` | M01，共享请求、解码和类型 |
| `features/draw`、`reviews`、`rankings`、`moderation` | M01，抽签、互动、榜单和审核 |
| `mock-server/auth.ts`、`catalog.ts`、`submissions.ts`、`images.ts` | M02，正式业务接口 |
| `mock-server/partner.ts`、`demo.ts` | M02，路由组合和演示初始化 |
| `tests/e2e-m02/`、`tests/unit/m02.test.ts` | M02，正式流程与接口回归 |
| `tests/harness/`、`tests/e2e/` | M01，独立契约预览与流程验证 |

探索和抽签共用 `DishFilters`、`filterQuery` 及 `DrawFilters`，前者经 `FilterPanel` 包装；预算、楼层和口味标签通过下拉选择，选项来自公开菜品的食堂/楼层/标签接口。服务器共用 `matchingDishes`，分页只作用于探索结果。抽签页隐藏候选清单，开始抽签与「更多筛选」同排；结果和今日已选可进入详情，返回时保留当前筛选、结果和剩余候选。路由懒加载，ECharts 跟随榜单加载。401 清理会话与账号缓存并保存完整返回位置。投稿草稿按用户 ID 和投稿 ID 放在当前标签页内存中，重新登录同一账号可继续，刷新页面后需重新填写。

## M01 独立预览

两个终端分别运行 `npm run dev:fixtures` 与 `npm run dev:m01`，打开 <http://127.0.0.1:4310>。`npm run build:m01` 单独构建其预览。该入口提供虚构身份切换，用于契约回归。正式部署使用根目录 `build` 和 `start`。历史夹具与正式账户库使用各自路径。
