# 工程入口

## 本地运行

使用 Node.js 24 和 npm，依赖由根目录锁文件固定。

```bash
npm ci
npx playwright install chromium
```

在两个终端分别运行以下命令。打开 [M01 本地预览](http://127.0.0.1:4310)，在「登录」选择虚构学生或管理员。Vite 将同源 `/api` 转发到 4311，刷新深链接时仍由前端入口接管。

```bash
npm run dev:fixtures
```

```bash
npm run dev:m01
```

默认每次启动使用独立内存数据。若要在本机重启后继续演示，先执行 `npm run seed:demo`，再用 `M01_FIXTURE_DB=mock-server/data/m01-demo.sqlite npm run dev:fixtures` 启动。该命令不会覆盖已有演示数据。Playwright 单独启动预览与 API，每条流程从相同的虚构基线开始。

`npm run dev:api` 启动独立 Mock 服务，默认监听 `127.0.0.1:3001` 并持久化到 `mock-server/data/foodie.sqlite`。可用 `API_HOST`、`PORT`、`SQLITE_PATH` 配置。正式入口通过 `createApp({ db, partnerRoutes })` 组合 M02 的会话、目录、图片、收藏和投稿路由；[联调契约](../specs/contracts/m01-integration.md)记录细节。

## 检查命令

| 命令 | 检查 |
| --- | --- |
| `npm run typecheck` | 前端、测试及服务端严格类型检查 |
| `npm run lint` | ESLint Vue、TypeScript、复杂度和最大嵌套 |
| `npm run format:check` | Prettier 检查工程文件 |
| `npm test` | Vitest 业务、接口、请求层及持久化用例 |
| `npm run test:e2e` | Playwright 浏览器流程；已有本机 Chrome 可用 `PLAYWRIGHT_CHANNEL=chrome npm run test:e2e` |
| `npm run build` | 类型检查及 M01 预览入口的生产模式构建，产物在 `dist/m01-preview` |
| `npm audit` | 检查锁文件中的依赖 |

## 目录与交接

| 路径 | 维护者 | 内容 |
| --- | --- | --- |
| `src/router`、`src/components/common`、`src/styles` | M02 | 正式导航、公共组件、响应式布局 |
| `src/api`、`src/types` | M01 维护公共部分 | 请求封装、响应解码及共享类型 |
| `src/features/catalog`、`account`、`submissions` | M02 | 目录、身份、投稿与个人中心 |
| `src/features/draw`、`reviews`、`rankings`、`moderation` | M01 | 抽签、互动、排名与审核 |
| `mock-server/` | M01 维护入口，双方实现各自业务 | 业务接口、数据库与会话工具 |
| `tests/harness/` | M01 | 本地契约预览、虚构账号、演示种子与验收夹具 |
| `tests/` | 各人负责本人用例 | 流程脚本、复现步骤与证据 |

接入 M02 正式入口后，由 M02 接管根命令 `dev` 和 `build`，并保留可单独复跑的 M01 预览和验收配置。预览允许快速切换虚构身份，只绑定本机地址，部署入口应使用正式会话路由。
