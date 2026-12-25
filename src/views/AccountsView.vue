<script setup lang="ts">
import { computed, nextTick, ref, onMounted, onUnmounted, watch } from 'vue'
import { z } from 'zod'
import { request, errorMessage } from '../api/request'
const schema = z.object({
  id: z.number(),
  nickname: z.string(),
  role: z.enum(['ADMIN', 'STUDENT']),
  hasPassword: z.number(),
  total: z.number(),
  approved: z.number(),
  untilMs: z.number().nullable(),
  reason: z.string().nullable(),
})
type Account = z.infer<typeof schema>
type Action = 'ban' | 'unban' | 'reset'
const labels = { ban: '封禁', unban: '解封', reset: '重置密码' }
const accounts = ref<Account[]>([])
const query = ref(''),
  filter = ref(''),
  page = ref(1),
  busy = ref(false),
  notice = ref(''),
  error = ref('')
const dialog = ref<HTMLDialogElement>(),
  target = ref<Account>(),
  action = ref<Action>('ban')
const days = ref(1),
  reason = ref(''),
  password = ref(''),
  adminPassword = ref('')
const now = ref(Date.now())
const banned = (a: Account) => a.untilMs !== null && (a.untilMs === 0 || a.untilMs > now.value)
const matches = computed(() =>
  accounts.value.filter((a) => {
    const q = query.value.trim().toLowerCase()
    return (
      (a.nickname.toLowerCase().includes(q) || String(a.id) === q) &&
      (!filter.value || filter.value === (banned(a) ? '封禁' : '正常'))
    )
  }),
)
const pages = computed(() => Math.max(1, Math.ceil(matches.value.length / 10)))
watch([filter, query], () => (page.value = 1))
watch(pages, (n) => (page.value = Math.min(page.value, n)))
let timer: number
onMounted(() => {
  void load()
  timer = window.setInterval(() => (now.value = Date.now()), 10000)
})
onUnmounted(() => window.clearInterval(timer))
async function load() {
  busy.value = true
  error.value = ''
  try {
    accounts.value = await request('/admin/accounts', schema.array())
    now.value = Date.now()
  } catch (e) {
    error.value = '列表刷新失败。' + errorMessage(e)
  } finally {
    busy.value = false
  }
}
async function open(a: Account, mode: Action) {
  target.value = a
  action.value = mode
  days.value = 1
  reason.value = ''
  error.value = notice.value = ''
  await nextTick()
  dialog.value?.showModal()
}
function clear() {
  target.value = undefined
  password.value = adminPassword.value = ''
  error.value = ''
}
async function submit() {
  const a = target.value
  if (!a || busy.value) return
  busy.value = true
  const mode = action.value
  const payload =
    mode === 'ban'
      ? { days: days.value === 0 ? null : days.value, reason: reason.value }
      : mode === 'reset'
        ? { password: password.value, adminPassword: adminPassword.value }
        : {}
  try {
    await request('/admin/accounts/' + a.id, z.null(), {
      method: 'POST',
      body: { action: mode, ...payload },
    })
    notice.value = a.nickname + ' · ' + labels[mode] + '成功'
    dialog.value?.close()
    clear()
    await load()
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <section class="container accounts">
    <h1>账号管理</h1>
    <p>投稿与通过数按当前保留的菜品统计。密码仅显示设置状态。</p>
    <div class="tools">
      <input
        v-model="query"
        type="search"
        placeholder="搜索昵称或完整 ID"
        aria-label="搜索昵称或完整 ID"
      />
      <select v-model="filter" aria-label="账号状态">
        <option value="">全部状态</option>
        <option>正常</option>
        <option>封禁</option>
      </select>
      <button :disabled="busy" @click="load">刷新</button>
      <span role="status">{{ busy ? '处理中…' : '共 ' + matches.length + ' 个账号' }}</span>
    </div>
    <p v-if="notice" role="status">{{ notice }}</p>
    <p v-if="error && !target" role="alert">{{ error }}</p>
    <div class="row head">
      <span>账号 / ID</span><span>密码</span><span>投稿 / 通过</span><span>账号状态</span
      ><span>操作</span>
    </div>
    <article v-for="a in matches.slice((page - 1) * 10, page * 10)" :key="a.id" class="row">
      <div>
        <strong>{{ a.nickname }}</strong><small
          >#{{ a.id }} · {{ a.role === 'ADMIN' ? '管理员' : '学生' }}</small
        >
      </div>
      <div><b>密码 </b>{{ a.hasPassword ? '已设置' : '未设置' }}</div>
      <div><b>投稿 / 通过 </b>{{ a.total }} / {{ a.approved }}</div>
      <div v-if="banned(a)" class="warn">
        {{ a.untilMs ? '封禁至 ' + new Date(a.untilMs).toLocaleString('zh-CN') : '永久封禁'
        }}<small>{{ a.reason || '未填写理由' }}</small>
      </div>
      <div v-else class="ok">正常</div>
      <div v-if="a.role === 'STUDENT'" class="tools">
        <button
          :disabled="busy"
          :class="{ warn: !banned(a) }"
          @click="open(a, banned(a) ? 'unban' : 'ban')"
        >
          {{ banned(a) ? '解封' : '封禁' }}
        </button>
        <button v-if="a.hasPassword" :disabled="busy" @click="open(a, 'reset')">重置密码</button>
      </div>
      <span v-else>受保护</span>
    </article>
    <p v-if="!matches.length && !busy && !error">没有符合条件的账号。</p>
    <footer v-if="pages > 1" class="tools">
      <button :disabled="page === 1" @click="page--">上一页</button>{{ page }} / {{ pages
      }}<button :disabled="page === pages" @click="page++">下一页</button>
    </footer>
    <dialog
      ref="dialog"
      aria-labelledby="title"
      @cancel.prevent="!busy && dialog?.close()"
      @close="clear"
    >
      <form v-if="target" @submit.prevent="submit">
        <h2 id="title">{{ labels[action] }} · {{ target.nickname }} #{{ target.id }}</h2>
        <template v-if="action === 'ban'">
          <label
            >封禁时长<select v-model="days">
              <option v-for="n in [1, 3, 7, 14, 30, 90, 180, 365, 0]" :key="n" :value="n">
                {{ n ? n + ' 天' : '永久' }}
              </option>
            </select></label
          >
          <label
            >封禁理由（选填，本人可见）<textarea v-model="reason" rows="3" maxlength="200" />
          </label>
        </template>
        <template v-if="action === 'reset'">
          <label
            >管理员当前密码<input
              v-model="adminPassword"
              type="password"
              autocomplete="current-password"
              required
              maxlength="128"
          /></label>
          <label
            >学生新密码（至少 12 位）<input
              v-model="password"
              type="password"
              autocomplete="new-password"
              required
              minlength="12"
              maxlength="128"
          /></label>
        </template>
        <p>
          {{
            action === 'unban'
              ? '解封后，该账号可以重新登录。'
              : '操作后，该账号在所有设备上的登录都会失效。'
          }}
        </p>
        <p v-if="error" role="alert">{{ error }}</p>
        <div class="tools">
          <button type="button" :disabled="busy" @click="dialog?.close()">取消</button
          ><button class="confirm" :disabled="busy">确认{{ labels[action] }}</button>
        </div>
      </form>
    </dialog>
  </section>
</template>
<style scoped>
.accounts {
  padding-block: var(--page-title-top) 80px;
  color: var(--ink);
  overflow-wrap: anywhere;
}
h1 {
  font-size: 32px;
  margin: 0;
}
p,
small {
  color: var(--muted);
}
small {
  display: block;
  margin-top: 5px;
}
.tools {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.accounts > p {
  margin: 0.5rem 0 0;
  line-height: 1.6;
}
.accounts > .tools {
  margin: var(--page-title-bottom) 0 24px;
}
button,
input,
select,
textarea {
  border: 1px solid var(--line);
  background: white;
  color: inherit;
  padding: 9px 13px;
  max-width: 100%;
}
button:hover,
.confirm {
  background: var(--ink);
  color: white;
}
button:disabled {
  opacity: 0.55;
  cursor: default;
}
.row {
  display: grid;
  grid-template-columns: 1.3fr 0.8fr 1fr 1.6fr 205px;
  align-items: center;
  padding: 18px;
  gap: 14px;
  background: var(--paper);
  border: 1px solid var(--line);
  border-top: 0;
  font-size: 15px;
}
.head {
  border-top: 1px solid var(--line);
  font-weight: 600;
}
b {
  display: none;
}
.ok {
  color: #126959;
}
.warn,
[role='alert'] {
  color: #a33223;
}
dialog {
  border: 0;
  color: inherit;
  padding: 26px;
  width: min(430px, 92vw);
}
dialog::backdrop {
  background: #102a4366;
}
form,
label {
  display: grid;
  gap: 12px;
}
h2 {
  margin: 0 0 10px;
  font-size: 21px;
}
@media (max-width: 850px) {
  .row {
    grid-template-columns: 1fr 1fr;
    border: 1px solid var(--line);
    margin: 12px 0;
  }
  .head {
    display: none;
  }
  b {
    display: block;
    font-weight: 400;
    color: var(--muted);
  }
  .row > :first-child,
  .row > .tools {
    grid-column: 1/-1;
  }
}
</style>
