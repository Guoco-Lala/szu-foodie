# 构建与部署交接

2026-12-13，M02，分支 `feature/m02-s1-catalog`。按本次交付约定提交代码和部署文件，线上发布稍后处理。线上 URL、域名、HTTPS 证书与发布版本待登记。

## 本地生产入口

需要 Node.js 24 和 npm。在仓库根目录执行以下命令。

```powershell
npm ci
Copy-Item .env.example .env
npm run build
npm start
```

打开 <http://127.0.0.1:3001>。同一个 Express 进程提供 `dist`、`/api/v1` 和图片。直接打开 `/explore`、`/dishes/101`、`/profile` 后刷新，均由 SPA 入口接管。未知 API 返回 JSON 404。

`.env` 由 `npm start` 加载。开发命令 `npm run dev:api` 使用终端环境变量。首次演示可启用 `SEED_DEMO=true`，空数据库会插入虚构账号和示例菜品，已有演示库会补齐原始示例。空库演示数据包括五名虚构学生与三道榜单样例。`SEED_DEMO=true` 时还会把 `public/images/demo/` 下的示例菜品照片复制到上传目录，并按菜品分别绑定；旧演示库中原有的共享图或无图示例也会补齐。真实投稿以及被编辑过的菜品不会被覆盖。学生甲至学生戊的本地演示密码为 `Foodie2026!`。本地 HTTP 演示的管理员仍可用相同的演示密码。公网发布前在平台私密变量中设置 `ADMIN_PASSWORD`。HTTPS 或生产模式启动时，未配置独立密码的旧演示管理员会停用，已有管理员会话同步失效。

| 环境变量 | 默认值及用途 |
| --- | --- |
| `API_HOST` | `127.0.0.1`，容器中设置为 `0.0.0.0` |
| `PORT` | `3001` |
| `SQLITE_PATH` | `mock-server/data/foodie.sqlite`，含用户、会话和业务记录 |
| `UPLOAD_DIR` | `mock-server/uploads`，与数据库配套保存 |
| `COOKIE_SECURE` | `false` 供本地 HTTP 使用，HTTPS 发布时设为 `true` |
| `SEED_DEMO` | 为 `true` 时初始化空数据库，并补齐仍为原始示例的菜品数据与图片 |
| `ADMIN_PASSWORD` | 创建或更新管理员账号的独立密码，12–128 字符，由部署环境保管 |
| `REFRESH_DEMO_CATALOG` | 设为 `true` 时在已有演示库补齐原始示例及图片，无需开启空库初始化 |
| `SHOW_RANKING_DEMO` | 默认开启红黑榜导入菜品的独立演示榜。设置为 `false` 可隐藏演示分数 |
| `API_PORT` | Vite 开发代理的目标端口，默认 `3001` |

## Docker Compose

```powershell
docker compose up -d --build
docker compose ps
docker compose logs --tail 50 foodie
```

Compose 将服务绑定在宿主机 `127.0.0.1:3001`。发布到公网时用反向代理终止 HTTPS 并转发到该端口，随后设置 `COOKIE_SECURE=true` 和 `ADMIN_PASSWORD` 重建服务。`foodie-data` 卷同时保存 SQLite 和上传图片。升级使用 `docker compose up -d --build`。备份时停止服务，再复制完整数据卷，包含 SQLite 的 WAL 文件及 uploads，恢复时一并还原。

Dockerfile 使用 Node 24 Debian、非 root 用户、健康检查和多阶段构建。运行镜像保留 tsx 及其依赖，因为服务端直接运行 TypeScript。当前执行环境没有 Docker，容器构建和反向代理配置待目标服务器验证。本地生产入口验证结果见[测试证据](../tests/evidence/M02/2026-12-13/README.md)。

## 发布后复验与版本登记

1. 记录 `git rev-parse HEAD`、域名、发布时间及部署人，检查 `/api/v1/health`。
2. 用独立学生与管理员会话复跑 F2，检查驳回、重交、审批和公开目录同步。
3. 在 1440×1000 和 390×844 下打开首页、探索、详情、投稿及个人中心，刷新深链接。
4. 上传图片、创建收藏和今日餐食，重启服务，确认记录与图片仍可读取。
5. 复跑 F1、F3、F4 和会话失效回跳，将线上证据加入测试目录，由 M01 复核。

演示菜品的窗口、账号和评分均为虚构，食堂名称来自项目选项。`public/images/food.jpg` 是 Unsplash 首页示例照；`public/images/demo/101.jpg` 至 `108.jpg` 是 Wikimedia Commons 上的菜品照片，用于给原始示例菜品配图，作者、许可与修改说明见[复用说明](../specs/reuse.md)。首页推荐优先展示已有照片的最近投稿，真实投稿无图时仍使用占位。图片绑定以原始演示菜品仍保持原名称、介绍、版本和食堂为前提；真实投稿、被编辑过或已删除的菜品不会被覆盖或重建。
