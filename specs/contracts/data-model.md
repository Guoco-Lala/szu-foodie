# 数据模型草案

| 对象 | 关键字段 | 约束 |
| --- | --- | --- |
| User | id、nickname、role | STUDENT 或 ADMIN，管理账号由演示环境初始化，密码仅保存安全哈希 |
| Dish | id、name、campus、cafeteria、floor、window、priceFen、tags、mealSlots、imageId、description | 金额为非负整数分。保留旧校区与餐段字段用于兼容，页面使用统一候选池。校区、食堂、楼层、窗口、菜名联合去重 |
| Dish 审核字段 | ownerId、status、version、reason、reviewerId、submittedAt、updatedAt | PENDING → APPROVED 或 REJECTED，REJECTED 可由提交者修改后回到 PENDING |
| Image | id、ownerId、storageKey、mimeType | 直接归属菜品投稿，检查上传者、格式和大小，审核后可公开 |
| Rating | userId、dishId、score、updatedAt | 每人每菜一条，score 为 1–5 的整数 |
| Comment | id、userId、dishId、content、createdAt、deletedAt | 软删除后从公开结果排除 |
| Favorite、Like | userId、dishId | 两张独立关系表，各自联合唯一。收藏决定个人范围，点赞表达认可 |
| DailyChoice | userId、localDate、dishId、confirmedAt | 学生和上海日期联合唯一，每天保存一道；首次确认前可回显当日最近的旧餐段记录 |
| MealChoice | userId、localDate、meal、dishId、confirmedAt | 用户、上海日期和餐次联合唯一，仅确认时写入 |

公开目录、榜单和候选查询只读取 APPROVED。星级分布由有效评分聚合，榜单按[API](api.md)给出的稳定顺序计算。日期采用 Asia/Shanghai，时间戳用带时区的 ISO 8601 表示。
