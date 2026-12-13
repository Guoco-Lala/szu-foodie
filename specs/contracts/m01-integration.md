# M01 接口与组件交接

基于 [HTTP API](api.md) 和 [抽签契约](meal-draw.md)。M01 预览使用虚构夹具验证以下边界，M02 正式入口接入后按[测试矩阵](../../tests/README.md)进行双人复跑。

## T01 · 服务入口与统一请求

- `openDatabase(path)` 负责初始化 `users`、`sessions`、`dishes`、`dish_meals`、`images`、`favorites` 以及 M01 的业务表。M02 的 Express Router 使用同一个 `db` 传入 `createApp({ db, partnerRoutes })`，路由路径相对 `/api/v1`。
- M02 登录校验完成后调用 `createSession(db, res, userId, secure)`，返回 `{id,nickname,role}`。退出使用 `revokeSession(db, req, res, secure)`。Cookie 名为 `szu_session`，HTTP-only，生产 HTTPS 传入 `true`。服务端使用 `requireViewer(db, req, role)` 做授权，客户端请求默认携带同源 Cookie。
- 前端调用 `request(path, decoder, options)`，统一校验成功响应和业务数据。JSON 自动序列化，上传可传 `FormData`。`ApiError` 提供 `status`、`code`、`message`；查询用 `AbortSignal` 终止过期请求。
- 应用入口使用 `setUnauthorizedHandler` 清空会话及账号缓存，把原路径放入登录回跳参数。会话启动探测可传 `handleUnauthorized: false`。登录后的回跳只接受应用内部路径。404、409、网络错误保留当前页面供调整和重试。
- `dishSummary(db, row)` 将数据库行转成共享摘要。图片使用 `imageId` 和同源 `imageUrl`，两者没有值时为 `null`。完整共享字段见 `src/types/foodie.ts`。建议在 M02 正式 Router 使用 `send`、`bodyRecord` 和参数校验助手。

```ts
import { z } from 'zod'
import { errorMessage, request } from './api/request'
import { dishSchema, pageSchema } from './api/schemas'

const dishes = await request('/dishes?page=1', pageSchema(dishSchema), { signal })
const submissionResponse = z.object({ id: z.number().int().positive(), status: z.literal('PENDING') })

async function submitDish(draft: unknown) {
  try {
    const result = await request('/dishes', submissionResponse, { method: 'POST', body: draft })
    return { result }
  } catch (error) {
    return { error: errorMessage(error) }
  }
}
```

使用端在成功后清理表单，在错误时保留表单并恢复提交按钮。待审图片需要 `/images/:id` 按所有者和审核角色鉴权，食堂与餐次字段须沿用共享枚举与整数分。

## T04 · 候选与个人中心

- 将 `TodayPage.vue` 接到学生路由 `/today`，传入 `viewerId`、由 `readFilterQuery` 解析的 `initialFilters` 以及有效的 `initialMeal`。用 `filters` 插槽的 `modelValue` 与 `update` 绑定 M02 公共筛选组件。监听 `scopeChange` 并用 `filterQuery` 更新回跳参数。
- `GET /dishes/candidates` 返回 `{ items: DishSummary[], total }`。筛选范围覆盖全量已批准菜品，使用当前账号的收藏，无分页。M02 探索提供 `?meal=DINNER&cafeteria=示例一食堂&minFen=1000&maxFen=2000` 等同条件入口。
- 个人中心可调用 `getTodayMeals()`，或从 `useTodayMeals()` 的 `today` 读取和用 `refresh()` 刷新。退出或账号变化时调用 `reset()`。

```json
{"data":{"date":"2026-12-13","LUNCH":null,"DINNER":null},"message":""}
```

确认时传回该 `date` 及 `dishId`。确认成功响应的 `data` 含 `date, meal, dish, confirmedAt`。跨日与候选失效返回 409，保留原餐食，抽签页提供重新加载。两个餐次均独立保存。

## T05 · 详情互动与本人评价

- 将 `DishFeedback.vue` 放入 M02 详情页，传入 `dishId` 与当前 `viewer`。匿名和管理员可以查看已公开反馈，学生可提交评分、点赞和评论。
- `getMyRatings(page, signal)` 返回 `Page<MyRating>`。每个评价含 `dish, score, updatedAt`。列表空时 `items: []`。调取时保留当前学生会话。
- 榜单入口为 `/rankings`，无角色限制。榜单接口返回 `{items, cafeterias}`，排序详情见 [HTTP API](api.md)。

## T06 · 投稿和审核

- 将 `ModerationPage.vue` 接到仅管理员的 `/admin/reviews`。路由守卫和 API 各自校验角色。
- 投稿 `PENDING`，同一份记录使用 `version`。管理员驳回保存理由；原作者修订时保留 ID，原子递增版本、清空理由和审核人，状态恢复 `PENDING`。已通过后目录、详情与适用餐次的候选使用相同的公开判断。
- 旧管理员页面发出的审核请求会收到 409。重新加载后显示新的窗口、图及版本，经管理员重新核对再提交。
- M02 对接检查顺序为搜索与候选一致性、仅收藏跨账号、回跳与权限、投稿重交与图片、共用双端样式、独立会话线上深链接及审批同步。

## 验收入口

F1 与 F3 在 M01 预览完成功能自测。F2 契约探针使用 M02 申请端的固定样例和真实 M01 审核 UI，用于验证状态、版本和公开范围。M02 的正式表单、图片、目录、收藏与线上服务接入后，按真实入口复跑 F1–F4，并记下版本、账号角色、设备与结果。
