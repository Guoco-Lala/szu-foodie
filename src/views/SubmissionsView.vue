<script setup lang="ts">
import { ref, watch } from 'vue'
import { getSubmissions, type Submission } from '../api/catalog'
import { errorMessage } from '../api/request'
import DishPhoto from '../components/DishPhoto.vue'
import EmptyState from '../components/EmptyState.vue'
const items = ref<Submission[]>([])
const page = ref(1)
const total = ref(0)
const pageSize = ref(20)
const refresh = ref(0)
const error = ref('')
const isLoading = ref(true)
const status = ref<Submission['status']>()
const statusLabels = { PENDING: '审核中', APPROVED: '已通过', REJECTED: '需修改' }
watch(
  [page, refresh, status],
  async (_, __, cleanup) => {
    const controller = new AbortController()
    cleanup(() => controller.abort())
    isLoading.value = true
    error.value = ''
    try {
      const result = await getSubmissions(page.value, controller.signal, status.value)
      if (controller.signal.aborted) return
      items.value = result.items
      total.value = result.total
      pageSize.value = result.pageSize
    } catch (cause) {
      if (!controller.signal.aborted) error.value = errorMessage(cause)
    } finally {
      if (!controller.signal.aborted) isLoading.value = false
    }
  },
  { immediate: true },
)
</script>
<template>
  <section id="submissions" class="submissions-content">
    <div class="section-heading">
      <h2>{{ total }} 条投稿记录</h2>
      <label
        >投稿状态
        <select v-model="status" @change="page = 1">
          <option :value="undefined">全部</option>
          <option v-for="(label, key) in statusLabels" :key="key" :value="key">{{ label }}</option>
        </select></label
      >
    </div>
    <p v-if="isLoading" role="status">正在读取投稿…</p>
    <EmptyState
      v-else-if="error"
      title="投稿记录加载失败"
      :description="error"
      @retry="refresh += 1"
    />
    <p v-else-if="!items.length">
      {{ status ? '暂无符合该状态的投稿。' : '还没有投稿，分享一道你喜欢的校园菜品吧。' }}
    </p>
    <div v-else class="submission-list">
      <article v-for="item in items" :key="item.id" class="submission-item">
        <DishPhoto :src="item.imageUrl" :alt="item.name" />
        <div class="submission-info">
          <div class="submission-title">
            <h3>{{ item.name }}</h3>
            <span class="status" :class="item.status.toLowerCase()">{{
              statusLabels[item.status]
            }}</span>
          </div>
          <p>{{ item.cafeteria }} · {{ item.window }} · ¥{{ (item.priceFen / 100).toFixed(2) }}</p>
          <small
            >第 {{ item.version }} 版 ·
            {{ new Date(item.updatedAt).toLocaleString('zh-CN') }}</small
          >
          <p v-if="item.reason" class="submission-reason">审核建议 {{ item.reason }}</p>
        </div>
        <RouterLink
          v-if="item.status === 'REJECTED'"
          class="button secondary small"
          :to="{ path: '/publish', query: { edit: item.id } }"
          >修改并重交</RouterLink
        ><RouterLink
          v-else-if="item.status === 'APPROVED'"
          class="text-link"
          :to="`/dishes/${item.id}`"
          >查看菜品 →</RouterLink
        >
      </article>
    </div>
    <div v-if="total > pageSize" class="pagination">
      <button :disabled="page === 1 || isLoading" @click="page -= 1">上一页</button
      ><span>第 {{ page }} 页</span
      ><button :disabled="page * pageSize >= total || isLoading" @click="page += 1">下一页</button>
    </div>
  </section>
</template>
