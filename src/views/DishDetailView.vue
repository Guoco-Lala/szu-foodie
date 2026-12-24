<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getDish, type DishDetail } from '../api/catalog'
import { errorMessage } from '../api/request'
import { useCatalogStore } from '../stores/catalog'
import { useSessionStore } from '../stores/session'
import DishPhoto from '../components/DishPhoto.vue'
import DishFeedback from '../features/reviews/DishFeedback.vue'
import EmptyState from '../components/EmptyState.vue'
import { localTimestamp } from '../features/presentation'
const route = useRoute()
const router = useRouter()
const fromToday = window.history.state?.back?.split(/[?#]/)[0] === '/today'
const fromRankings = window.history.state?.back?.split(/[?#]/)[0] === '/rankings'
const catalog = useCatalogStore()
const session = useSessionStore()
const dish = ref<DishDetail>()
const error = ref('')
const favoriteError = ref('')
const isLoading = ref(true)
const refresh = ref(0)
watch(
  [() => route.params.id, refresh],
  async (_, __, cleanup) => {
    const controller = new AbortController()
    cleanup(() => controller.abort())
    dish.value = undefined
    isLoading.value = true
    error.value = ''
    try {
      dish.value = await getDish(Number(route.params.id), controller.signal)
    } catch (cause) {
      if (!controller.signal.aborted) error.value = errorMessage(cause)
    } finally {
      if (!controller.signal.aborted) isLoading.value = false
    }
  },
  { immediate: true },
)
async function favorite(id: number) {
  if (!session.isLoggedIn) {
    await router.push({ path: '/login', query: { next: route.fullPath, favorite: id } })
    return
  }
  favoriteError.value = ''
  try {
    await catalog.toggleFavorite(id)
  } catch (cause) {
    favoriteError.value = errorMessage(cause)
  }
}
</script>
<template>
  <div class="detail-page">
    <div class="container">
      <button v-if="fromToday" class="text-button back-link" type="button" @click="router.back()">
        ← 返回今天吃什么
      </button>
      <button
        v-else-if="fromRankings"
        class="text-button back-link"
        type="button"
        @click="router.back()"
      >
        ← 返回美食榜
      </button>
      <RouterLink v-else class="back-link" to="/explore">← 返回菜品目录</RouterLink>
      <p v-if="isLoading" role="status">正在读取菜品…</p>
      <EmptyState
        v-else-if="error"
        title="菜品加载失败"
        :description="error"
        @retry="refresh += 1"
      /><template v-else-if="dish"
        ><div class="detail-grid">
          <DishPhoto :src="dish.imageUrl" :alt="dish.name" eager />
          <div class="detail-copy">
            <p class="dish-location">{{ dish.cafeteria }} · {{ dish.window }}</p>
            <h1>{{ dish.name }}</h1>
            <div class="dish-byline">
              <span
                >投稿人 <strong>{{ dish.ownerNickname }}</strong></span
              >
              <span
                >投稿时间
                <time v-if="dish.submittedAt" :datetime="dish.submittedAt">{{
                  localTimestamp(dish.submittedAt)
                }}</time><template v-else>未记录</template></span
              >
            </div>
            <p class="detail-description">{{ dish.description }}</p>
            <div class="detail-meta">
              <div>
                <span>价格</span><strong>¥{{ (dish.priceFen / 100).toFixed(2) }}</strong>
              </div>
              <div>
                <span>位置</span><strong>{{ dish.floor }} · {{ dish.window }}</strong>
              </div>
            </div>
            <div class="detail-tags">
              <span v-for="tag in dish.tags" :key="tag">{{ tag }}</span>
            </div>
            <div class="detail-actions">
              <button
                v-if="session.role !== 'ADMIN'"
                class="button primary"
                type="button"
                :disabled="catalog.pending.includes(dish.id)"
                @click="favorite(dish.id)"
              >
                {{ catalog.isFavorite(dish.id) ? '取消收藏' : '收藏这道菜' }} <span>♡</span></button
              ><RouterLink
                v-if="session.role !== 'ADMIN'"
                class="button secondary"
                :to="{ path: '/today', query: { q: dish.name } }"
                >去抽签页</RouterLink
              >
            </div>
            <p v-if="favoriteError" class="form-error" role="alert">{{ favoriteError }}</p>
          </div>
        </div>
        <section class="detail-notice">
          <p>每一道公开菜品都经过审核。价格和窗口信息来自投稿，实际供应以窗口为准。</p>
        </section>
        <DishFeedback :dish-id="dish.id" :viewer="session.viewer"
      /></template>
    </div>
  </div>
</template>
