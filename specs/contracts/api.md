# HTTP API 契约

统一前缀 `/api/v1`。成功响应为 `{"data":{},"message":""}`，失败响应为 `{"code":"CONFLICT","message":"该申请已处理"}`。列表 `data` 含 `items, page, pageSize, total`，页码从 1 开始。演示服务使用同源会话 Cookie。服务端从会话识别用户，所有人只能访问授权范围内的数据。

| 接口 | 权限 | 约定 | 负责人 |
| --- | --- | --- | --- |
| POST /auth/register、POST /auth/login、POST /auth/logout、GET /me | 注册登录公开，其他需会话 | 注册仅创建学生，登录及本人查询返回 id、nickname、role | M02 |
| GET /dishes、GET /dishes/candidates、GET /dishes/cafeterias、GET /dishes/floors、GET /dishes/tags、GET /dishes/{id} | 公开 | 仅已通过，详情返回投稿昵称 ownerNickname 和最近一次投稿时间 submittedAt（历史缺失为 null）。食堂、楼层、标签接口分别返回已公开菜品的不同食堂、楼层和标签值，供下拉筛选使用。筛选见抽签契约，越界时返回最后一页，空结果返回第 1 页 | M02 |
| POST /images | 学生 | 表单上传图片，返回本人可绑定的 imageId，待审图片只允许本人和审核员访问 | M02 |
| POST /dishes、PUT /dishes/{id} | 学生 | 新增或原作者修订被驳回项，返回 id、status，保留原 id | M02 |
| GET /me/submissions | 学生 | 可按 status 筛选本人投稿，默认所有状态，含 reason 和原始投稿字段 | M02 |
| GET /me/favorites、PUT 或 DELETE /me/favorites/{id} | 学生 | 收藏列表和幂等增删，id 为菜品编号 | M02 |
| GET /dishes/candidates | 学生 | 同一条件下全量匹配的去重摘要，固定路径优先于动态 id | M02 |
| GET、PUT /me/choice/today | 学生 | 读取或更新今天的统一选餐记录，见[抽签详情](meal-draw.md) | M01 |
| GET /me/meals/today、PUT /me/meals/today/{meal} | 学生 | 兼容旧餐段接口 | M01 |
| GET /dishes/{id}/feedback | 公开 | 返回评分统计和当前会话的 myScore、liked、likeCount | M01 |
| PUT /dishes/{id}/rating、GET /me/ratings | 学生 | 提交整数 score，返回 myScore、average、count、distribution；本人评价按时间分页 | M01 |
| PUT 或 DELETE /dishes/{id}/like | 学生 | 幂等设置，返回 liked、likeCount | M01 |
| GET 或 POST /dishes/{id}/comments、DELETE /dishes/{id}/comments/{commentId} | 已公开菜品可读，写入需学生身份 | content 去空白后 1–500 字符，按时间和 id 倒序分页，仅作者可删除 | M01 |
| GET /rankings | 公开 | 食堂可选，真实评分至少五人，返回 items 和 cafeterias，全部达标条目含人数、均分和各星数量 | M01 |
| GET /admin/dishes、POST /admin/dishes/{id}/review | 管理员 | 按 status 查询。审核记录含 ownerNickname 与 submittedAt（最近一次学生投稿时间，历史缺失为 null，管理员操作不改写）。提交 decision 为 APPROVE 或 REJECT，驳回必填 reason（1–500 字符），附申请 version | M01 |
| GET、PUT 或 DELETE /admin/dishes/{id} | 管理员 | 读取完整菜品、编辑或删除，更新和删除必须提交当前 version，冲突返回 409 | M01 |

## 异常和同步

- 400 参数无效，返回对应字段提示。401 会话过期，登录后返回原页面。403 角色或所有权不符。404 资源不可见。409 重复菜品、审核已变化或候选已失效，刷新相应数据。服务异常保留输入并提示重试。
- 审核写入校验待审状态与申请版本。拒绝后本人重交必须递增版本并清除本轮旧理由。旧管理页无法批准重新提交的新版本。
- 更新评分按用户与菜品唯一键写入。排序用未舍入平均分降序、人数降序、菜品 ID 升序，最后再显示一位小数。未评分时 average 为 null。

接口响应样例、Cookie 工具、Vue 组件及完整联调边界见 [M01 交接](m01-integration.md)。

## M02 正式接口补充

2026-12-13 已在正式应用中接入。注册与登录请求均为 `{ "nickname": "学生甲", "password": "Foodie2026!" }`。昵称去空白后 2–30 字，密码 8–128 字，注册固定创建 STUDENT。Cookie 为 HttpOnly、SameSite=Lax，可按部署环境开启 Secure。

公开列表支持 `sort=default|priceAsc|priceDesc|newest`。默认按 ID 升序，最新收录按 ID 降序，价格同分按 ID 升序。筛选后排序，最后分页。`minFen`、`maxFen` 包含端点，同组 tags 任一匹配，各类条件同时满足。候选端点返回完整结果，不使用列表分页。现行页面使用统一候选池，旧客户端仍可按 meal 过滤。

`GET /me/submissions/{id}` 读取本人的完整投稿，用于被驳回后的编辑恢复。本人列表和单项均含 `reason,version` 及原始字段。

投稿 JSON 包含 `name,campus,cafeteria,floor,window,priceFen,tags,mealSlots,imageId,description`，修改增加原 `version`。`campus` 为旧接口兼容字段，投稿和编辑界面不再使用。新增默认粤海，编辑沿用原值。位置及名称为去空白后 1–60 字，价格为 0–1000000 整数分，标签最多 10 个且每个 1–20 字，介绍 1–1000 字。`mealSlots` 为旧客户端兼容字段。新投稿省略时加入通用候选，旧记录编辑时保留已有字段。重复位置与名称返回 409。新增和修订响应包含 `id,status,version`。

图片使用 multipart 字段 `image`，最多一张且不超过 10MB。服务端解码真实 JPG/PNG，校正方向、缩小至 1600px 范围并转 WebP。`GET /images/{id}` 在菜品通过后公开，待公开图片限上传者和管理员，API 响应使用 no-store。大小超限返回 413，无效格式返回 400。绑定投稿时再次核对图片归属。

示例及真实 HTTP 回归见 `tests/unit/m02.test.ts`。两个角色的正式表单流程见 `tests/e2e-m02/flows.spec.ts`。


### 菜品维护与会话恢复

管理员编辑沿用投稿内容字段，保留投稿人、审核状态、理由和既有评分、收藏及餐食记录，成功后版本加一。可保留原图（含无图），替换时仅允许绑定管理员自己上传的图片。删除必须附上 JSON `{"version":2}`，事务内删除菜品、关联互动和餐食记录，保留图片文件及已删除菜品编号。删除后公开详情返回 404。

投稿、管理员编辑、发现、抽签和榜单共用九个标准食堂选项。服务启动时将已有菜品归入标准分类。已知旧食堂别名继续适用于查询和写入，门店名存入窗口字段，无法确认食堂的历史菜品归入「其他」。新提交的食堂必须能对应标准选项。迁移保留菜品编号，修改位置时递增版本。同位置同名的旧记录用原窗口和菜品编号区分。

匿名访问 `GET /me?optional=true` 返回 `data: null`，用于客户端启动恢复会话。`GET /me` 及其他受保护接口的 401 语义照旧。同一昵称一分钟时间窗口内连续失败五次后返回 429，响应附带 `Retry-After`。登录节流依据 [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html#login-throttling)。

综合榜只统计评分记录，桌面两列显示最多十项，手机单列最多五项，可滚动查看后续名次。

学生登录后可请求 `GET /me/profile-counts`，返回本人投稿总数 submissions 和已公开菜品的评价总数 ratings。

### A02 账号管理（仅 ADMIN）

GET `/admin/accounts` 返回账号数组，含 id、nickname、role、hasPassword（0/1）、total、approved、untilMs（空为正常，0 为永久，否则为截止毫秒时间戳）、reason。统计现存投稿。POST `/admin/accounts/:id` 仅操作学生，示例 `{"action":"ban","days":7,"reason":"重复投稿"}`，days 为 1–3650 整数或 null（永久），理由选填，最多 200 字，会展示给本人。解封传 `{"action":"unban"}`，重置传 action=reset、adminPassword 和 password（12–128 字符），成功返回 null。封禁和重置撤销全部会话。被封账号正确验证密码后返回 403 ACCOUNT_BANNED。
