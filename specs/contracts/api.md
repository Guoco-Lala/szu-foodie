# HTTP API 契约

统一前缀 `/api/v1`。成功响应为 `{"data":{},"message":""}`，失败响应为 `{"code":"CONFLICT","message":"该申请已处理"}`。列表 `data` 含 `items, page, pageSize, total`，页码从 1 开始。演示服务使用同源会话 Cookie。服务端从会话识别用户，所有人只能访问授权范围内的数据。

| 接口 | 权限 | 约定 | 负责人 |
| --- | --- | --- | --- |
| POST /auth/register、POST /auth/login、POST /auth/logout、GET /me | 注册登录公开，其他需会话 | 注册仅创建学生，登录及本人查询返回 id、nickname、role | M02 |
| GET /dishes、GET /dishes/{id} | 公开 | 仅已通过，筛选见抽签契约，列表可加 page、pageSize、sort | M02 |
| POST /images | 学生 | 表单上传图片，返回本人可绑定的 imageId，待审图片只允许本人和审核员访问 | M02 |
| POST /dishes、PUT /dishes/{id} | 学生 | 新增或原作者修订被驳回项，返回 id、status，保留原 id | M02 |
| GET /me/submissions | 学生 | 本人所有状态，含 reason 和原始投稿字段 | M02 |
| GET /me/favorites、PUT 或 DELETE /me/favorites/{id} | 学生 | 收藏列表和幂等增删，id 为菜品编号 | M02 |
| GET /dishes/candidates | 学生 | 同一条件下全量匹配的去重摘要，固定路径优先于动态 id | M02 |
| GET /me/meals/today、PUT /me/meals/today/{meal} | 学生 | 当日两餐和单餐确认，见[抽签详情](meal-draw.md) | M01 |
| GET /dishes/{id}/feedback | 公开 | 返回评分统计和当前会话的 myScore、liked、likeCount | M01 |
| PUT /dishes/{id}/rating、GET /me/ratings | 学生 | 提交整数 score，返回 myScore、average、count、distribution；本人评价按时间分页 | M01 |
| PUT 或 DELETE /dishes/{id}/like | 学生 | 幂等设置，返回 liked、likeCount | M01 |
| GET 或 POST /dishes/{id}/comments、DELETE /dishes/{id}/comments/{commentId} | 已公开菜品可读，写入需学生身份 | content 去空白后 1–500 字符，按时间和 id 倒序分页，仅作者可删除 | M01 |
| GET /rankings | 公开 | 食堂可选，至少五人评分，返回 items 和 cafeterias，前十条目含人数、均分、各星数量 | M01 |
| GET /admin/dishes、POST /admin/dishes/{id}/review | 管理员 | 按 status 查询。提交 decision 为 APPROVE 或 REJECT，驳回必填 reason（1–500 字符），附申请 version | M01 |

## 异常和同步

- 400 参数无效，返回对应字段提示。401 会话过期，登录后返回原页面。403 角色或所有权不符。404 资源不可见。409 重复菜品、审核已变化或候选已失效，刷新相应数据。服务异常保留输入并提示重试。
- 审核写入校验待审状态与申请版本。拒绝后本人重交必须递增版本并清除本轮旧理由。旧管理页无法批准重新提交的新版本。
- 更新评分按用户与菜品唯一键写入。排序用未舍入平均分降序、人数降序、菜品 ID 升序，最后再显示一位小数。未评分时 average 为 null。

接口响应样例、Cookie 工具、Vue 组件及完整联调边界见 [M01 交接](m01-integration.md)。
