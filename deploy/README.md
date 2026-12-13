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

`.env` 由 `npm start` 加载。开发命令 `npm run dev:api` 使用终端环境变量。首次演示可启用 `SEED_DEMO=true`，仅在空数据库插入虚构数据。已有数据库会继续保留。演示账号为学生甲、学生乙、学生丙、学生丁、学生戊和管理员，密码均为 `Foodie2026!`。

| 环境变量 | 默认值及用途 |
| --- | --- |
| `API_HOST` | `127.0.0.1`，容器中设置为 `0.0.0.0` |
| `PORT` | `3001` |
| `SQLITE_PATH` | `mock-server/data/foodie.sqlite`，含用户、会话和业务记录 |
| `UPLOAD_DIR` | `mock-server/uploads`，与数据库配套保存 |
| `COOKIE_SECURE` | `false` 供本地 HTTP 使用，HTTPS 发布时设为 `true` |
| `SEED_DEMO` | 仅值为 `true` 时初始化空数据库 |
| `API_PORT` | Vite 开发代理的目标端口，默认 `3001` |

## Docker Compose

```powershell
docker compose up -d --build
docker compose ps
docker compose logs --tail 50 foodie
```

Compose 将服务绑定在宿主机 `127.0.0.1:3001`。发布到公网时用反向代理终止 HTTPS 并转发到该端口，随后设置 `COOKIE_SECURE=true` 重建服务。`foodie-data` 卷同时保存 SQLite 和上传图片。升级使用 `docker compose up -d --build`。备份时停止服务，再复制完整数据卷，包含 SQLite 的 WAL 文件及 uploads，恢复时一并还原。

Dockerfile 使用 Node 24 Debian、非 root 用户、健康检查和多阶段构建。运行镜像保留 tsx 及其依赖，因为服务端直接运行 TypeScript。当前执行环境没有 Docker，容器构建和反向代理配置待目标服务器验证。本地生产入口验证结果见[测试证据](../tests/evidence/M02/2026-12-13/README.md)。

## 发布后复验与版本登记

1. 记录 `git rev-parse HEAD`、域名、发布时间及部署人，检查 `/api/v1/health`。
2. 用独立学生与管理员会话复跑 F2，检查驳回、重交、审批和公开目录同步。
3. 在 1440×1000 和 390×844 下打开首页、探索、详情、投稿及个人中心，刷新深链接。
4. 上传图片、创建收藏和今日餐食，重启服务，确认记录与图片仍可读取。
5. 复跑 F1、F3、F4 和会话失效回跳，将线上证据加入测试目录，由 M01 复核。

演示食堂、窗口与用户均为虚构。`public/images/food.jpg` 是 Unsplash 示例餐食照片，首页与种子菜品共用，用于演示图片链路。素材登记见[复用说明](../specs/reuse.md)。
