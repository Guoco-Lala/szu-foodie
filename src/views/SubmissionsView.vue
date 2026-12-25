<script setup lang="ts">
import ListPagination, { pageSizes } from '../components/ListPagination.vue'
import { ref, watch } from 'vue'
import { getSubmissions, type Submission } from '../api/catalog'
import { errorMessage } from '../api/request'
import DishCard from '../components/DishCard.vue'
import EmptyState from '../components/EmptyState.vue'
const items = ref<Submission[]>([])
const page = ref(1)
const total = ref(0)
const pageSize = ref(pageSizes[0])
const refresh = ref(0)
const error = ref('')
const isLoading = ref(true)
const status = ref<Submission['status']>()
const statusLabels = { PENDING: '审核中', APPROVED: '已通过', REJECTED: '需修改' }
watch(
  [page, pageSize, refresh, status],
  async (_, __, cleanup) => {
    const controller = new AbortController()
    cleanup(() => controller.abort())
    isLoading.value = true
    error.value = ''
    try {
      const result = await getSubmissions(
        page.value,
        controller.signal,
        status.value,
        pageSize.value,
      )
      if (controller.signal.aborted) return
      items.value = result.items
      total.value = result.total
      page.value = Math.min(result.page, Math.max(1, Math.ceil(result.total / result.pageSize)))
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
    <div v-else class="dish-grid dish-grid--compact">
      <DishCard
        v-for="item in items"
        :key="item.id"
        class="submission-item"
        :dish="item"
        :unpublished="item.status !== 'APPROVED'"
      >
        <div class="submission-info">
          <span class="status" :class="item.status.toLowerCase()">{{
            statusLabels[item.status]
          }}</span>
          <span>第 {{ item.version }} 版</span>
          <time :datetime="item.updatedAt">{{
            new Date(item.updatedAt).toLocaleString('zh-CN')
          }}</time>
          <p v-if="item.reason" class="submission-reason">审核建议 {{ item.reason }}</p>
          <RouterLink
            v-if="item.status === 'REJECTED'"
            class="text-link"
            :to="{ path: '/publish', query: { edit: item.id } }"
            >修改并重交</RouterLink
          >
        </div>
      </DishCard>
    </div>
    <ListPagination
      v-if="!error"
      v-model:page="page"
      v-model:page-size="pageSize"
      :total="total"
      :loading="isLoading"
    />
  </section>
</template>
