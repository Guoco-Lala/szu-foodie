# 深大食光代码开发规范

适用于 Vue 3、TypeScript、Vite 前端及 Express Mock API。两人从 S1 起按本规范开发和互审。[工程目录](../src/README.md) · [接口契约](contracts/README.md) · [验收用例](../tests/README.md)

## 1. 统一格式和命名

- 新文件采用 UTF-8、LF、两空格缩进和文件末尾换行。Prettier 统一单引号、无行尾分号、建议行宽 100。格式化只涉及本次修改的文件。
- Vue 组件及类型用 PascalCase，如 `DishCard.vue`、`MealChoice`。变量与函数用 camelCase，如 `dishId`、`confirmMeal`。布尔值写成 `isLoading`、`canReview`。组合式函数以 `use` 开头，如 `useMealDraw.ts`。
- 变量名写清单位和含义，如 `priceFen`、`timeoutMs`。注释解释业务理由，如为何五位不同用户评分才可上榜。新增依赖同步提交锁文件。
- 默认使用 `const`，需要重新赋值时用 `let`。优先提前返回处理异常。按业务意图拆分函数，避免为通过检查删除校验或隐藏分支。

## 2. TypeScript 与静态检查

开启 `strict: true`。外部 JSON、路由参数和异常先按未知输入校验，确认字段和类型后再使用。共享接口放在 `src/types`，组件私有类型就近定义。避免用类型断言、非空断言或关闭规则绕过错误。

M01 在 T01 中将以下规则加入支持 Vue 单文件组件和 TypeScript 的 ESLint 配置。Prettier 负责排版，ESLint 负责代码质量。

```json
{
  "@typescript-eslint/no-explicit-any": "error",
  "complexity": ["error", 10],
  "max-depth": ["error", 3]
}
```

示例：将抽签函数的空结果写入类型，随机数由调用方提供或使用默认值，便于单元测试验证首尾下标。

```ts
export function pickDishId(
  remainingIds: readonly number[],
  random: () => number = Math.random,
): number | undefined {
  if (remainingIds.length === 0) return undefined
  return remainingIds[Math.floor(random() * remainingIds.length)]
}
```

调用方传入本轮已去重的剩余 ID，随机值范围为 [0, 1)。抽中后由调用方移除该 ID，再次抽取时使用更新后的集合。单测分别传入返回 0 和 0.999999 的函数，并检查空列表与整轮无重复。

## 3. Vue 组件与状态

- 使用 `<script setup lang="ts">`。父组件通过类型明确的 `defineProps` 传值，子组件用 `defineEmits` 上报操作。菜品卡片发出收藏事件，由页面或 store 处理请求，避免直接修改 props。
- 页面临时表单和本轮候选用局部状态。会话、收藏、已确认餐食用 Pinia。派生值用 `computed`。切换账号时清除上一个用户的缓存。列表用稳定的菜品 ID 作为 key。
- 筛选条件快速变化时，取消旧请求或用请求序号忽略过期响应。通过 watcher 的清理回调或 `onUnmounted` 释放监听器、定时器和图表实例。
- 页面负责组合组件，纯业务逻辑放在对应功能目录，公共组件放在 `src/components/common`。探索页和抽签页复用筛选条件，候选范围覆盖完整结果集。
- 操作用 button，导航用链接，输入项有 label。保证键盘操作、焦点可见、图片替代文本和图表数值。手机与桌面分别检查加载、空结果、失败和重试状态。

## 4. 请求、服务与数据

- 页面经 `src/api` 的统一请求层访问接口。会话过期保留返回位置，权限不足给出提示，状态冲突重新读取数据。失败保留表单输入，提交期间禁用重复操作，结束时恢复按钮。
- 服务端依据会话检查角色、资源所有权和当前状态。参数化执行 SQL，多步关联写入使用事务。用唯一约束保证每人每菜一条评分、每人每日每餐一条选择。
- 按[数据模型](contracts/data-model.md)使用整数分、上海本地日期及规范枚举。排名用未舍入均分。修改字段先更新契约，再同步调用方、测试和样例。
- 评论按纯文本渲染。上传检查类型、大小和归属。客户端只放可公开配置，凭据留在服务端。本地环境文件忽略提交，示例文件仅写占位值。验证生产环境的 API 路径和深链接刷新。

## 5. 提交前检查与互审

以下是 S1 拟建立的 npm 脚本约定。仓库当前处于规划期，M01 与 M02 在工程初始化后将实际命令、依赖版本和结果登记到[工程入口](../src/README.md)。

| 拟用命令 | 检查内容 | 负责人 |
| --- | --- | --- |
| `npm run typecheck` | vue-tsc 检查前端，tsc 检查服务端，均读取项目配置 | M01 |
| `npm run lint`、`npm run format:check` | ESLint 零错误，逐项处理警告，Prettier 检查通过 | M01 |
| `npm run test` | Vitest 一次运行，验证正常、边界和异常分支 | 各自负责本人模块 |
| `npm run test:e2e` | Playwright 运行受影响流程，发布前运行 F1–F4 | M01 汇总，双方执行 |
| `npm run build` | 先通过类型检查，再构建生产版本，线上复核路由与接口 | M02 |

提交前检查差异，执行受影响用例。修复缺陷时先记录复现条件，再补能发现该缺陷的断言。例：第五人改分后应验证人数仍为五、均分更新、榜单同步。模拟外部依赖时保留被测逻辑。

分支采用 `feature/m01-s1-draw` 等名称。提交示例为 `feat(M01): 支持晚餐抽签与换一道`。PR 关联任务编号、执行结果和遗留项。按[分工表](tasks.md#跨模块工程任务)交叉复核。AI 建议重点检查输入校验是否丢失、权限与状态是否正确、测试能否发现真实回归。记录采纳或拒绝理由和验证证据。

## 参考范围

课程第 5 周响应式布局、第 7 周数据驱动、第 9 周类型契约与单元测试、第 10 周项目工程化（第 21、36 页）、第 12–14 周组件协作与复用。Vue 实现、格式选项、脚本名称及业务示例为本组约定。
