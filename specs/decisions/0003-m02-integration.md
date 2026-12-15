# ADR 0003 · 正式入口、共享筛选和图片发布

日期 2026-12-13。M02 实现，待成员本人和 M01 复核。关联 T02、T03、T07、T08、T10。

## 背景与备选方案

main 初始只有规划，M02 建立初稿后发现 M01 的 `feature/m01-s1-draw` 已有真实请求层和测试。可继续独立接口，或在 M02 分支集成 M01 并复用。独立接口需要额外维持会话、候选和审核字段兼容，正式流程也难以覆盖对方模块。

## 决策及比较依据

在 M02 功能分支集成 M01 `b8348e2`，统一使用已有 request、DishSummary、DishFilters 和 TodayPage。保留 M01 预览入口，根 dev/build 指向正式产品。探索使用 FilterPanel 包装 DrawFilters，通过 filterQuery 传递条件。服务端 matchingDishes 共用于列表与候选，先获得完整匹配集，列表随后分页，满足跨页等概率抽签。

图片可直接接受扩展名，也可解码后重编码。采用 sharp 解码 JPG/PNG、限定像素数和体积，生成随机 WebP 文件名，数据库登记 owner_id。只通过 API 检查可见性后读取图片，审核通过的菜品引用才可公开。

前端和 API 采用同源 Express 发布。拆分域名需要额外配置跨域会话。同源方案能沿用 SameSite 会话及 `/api` 请求地址。Docker 持久化同一个数据卷中的数据库与图片。运行 tsx，保留运行所需工具依赖。

## 后果与验证

模块所有权按成员清单保留，功能集成需要 M01 复核。所有演示菜品暂共用一张示例图。当前交付代码和部署文件，线上发布稍后处理。真实 HTTP 回归检查完整候选、图片私有权限、重复和版本重交，正式浏览器验证 F1–F4。结果见[证据](../../tests/evidence/M02/2026-12-13/README.md)。

> 2026-12-15 补充：演示菜品不再共用一张示例图。`SEED_DEMO=true` / `REFRESH_DEMO_CATALOG=true` 时，`refreshDemoCatalog` 会把仍保持原始示例名称、介绍、版本和食堂的菜品分别绑定到 `public/images/demo/101.jpg`–`108.jpg`（复制到上传目录）；真实投稿和被编辑过的菜品不覆盖。实现见 `mock-server/demo.ts`，素材作者与许可见 `specs/reuse.md`；上文作为当时的决策记录保留。
