<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useSessionStore } from '../stores/session'
import { useCatalogStore } from '../stores/catalog'
import { useTodayMeals } from '../features/draw/todayMeals'
import { getMyRatings, getProfileCounts } from '../api/feedback'

import { errorMessage } from '../api/request'
import type { MyRating } from '../types/foodie'
import DishCard from '../components/DishCard.vue'
const session = useSessionStore()
const catalog = useCatalogStore()
const records = useTodayMeals()
const ratings = ref<MyRating[]>([])
const ratingPage = ref(1)
const ratingTotal = ref(0)
const ratingPageSize = ref(20)
const submissionTotal = ref(0)
const SubmissionsView = defineAsyncComponent(() => import('./SubmissionsView.vue'))
const route = useRoute()
const tabs = computed(() => [
  { id: 'favorites', label: '我的收藏', count: catalog.favorites.length },
  { id: 'submissions', label: '我的投稿', count: submissionTotal.value },
  { id: 'ratings', label: '我的评价', count: ratingTotal.value },
  { id: 'meals', label: '今日餐单', count: records.today?.choice ? 1 : 0 },
])
const active = computed(() => tabs.value.find((t) => '#' + t.id === route.hash)?.id ?? 'favorites')
const loadingRatings = ref(false)
const ratingsError = ref('')
const loadedRatings = ref(false)
watch(
  active,
  (tab) => {
    if (tab === 'ratings' && session.role === 'STUDENT' && !loadedRatings.value) void loadRatings()
  },
  { immediate: true },
)
const error = ref('')
const isLoading = ref(true)
async function loadRatings(page = 1) {
  if (loadingRatings.value) return
  loadingRatings.value = true
  ratingsError.value = ''
  try {
    const result = await getMyRatings(page)
    ratings.value = result.items
    ratingTotal.value = result.total
    ratingPageSize.value = result.pageSize
    ratingPage.value = result.page
    loadedRatings.value = true
  } catch (cause) {
    ratingsError.value = errorMessage(cause)
  } finally {
    loadingRatings.value = false
  }
}
async function load() {
  if (session.role !== 'STUDENT') {
    isLoading.value = false
    return
  }
  isLoading.value = true
  error.value = ''
  try {
    const [counts] = await Promise.all([getProfileCounts(), records.refresh()])
    submissionTotal.value = counts.submissions
    if (!loadedRatings.value) ratingTotal.value = counts.ratings
  } catch (cause) {
    error.value = errorMessage(cause)
  } finally {
    isLoading.value = false
  }
}
onMounted(load)
</script>
<template>
  <div class="profile-page">
    <section class="profile-header">
      <div class="container profile-header-inner">
        <div class="avatar">{{ session.nickname.slice(0, 1) }}</div>
        <div>
          <h1>{{ session.nickname }}的食光</h1>
          <p>记录喜欢的味道，也记录每一次选择。</p>
        </div>
        <RouterLink v-if="session.role === 'STUDENT'" class="button light small" to="/publish"
          >投稿一道菜 <span>↗</span></RouterLink
        ><RouterLink v-else class="button light" to="/admin/reviews">进入审核台</RouterLink>
        <nav class="profile-stats" aria-label="个人记录" v-if="session.role === 'STUDENT'">
          <RouterLink
            v-for="tab in tabs"
            :key="tab.id"
            :to="{ path: '/profile', hash: '#' + tab.id }"
            :aria-current="active === tab.id ? 'page' : undefined"
            :class="{ selected: active === tab.id }"
            :aria-label="tab.label"
          >
            <b>{{ isLoading || error ? '–' : tab.count }}</b>{{ tab.label }}</RouterLink
          >
        </nav>
      </div>
    </section>
    <section v-if="session.role === 'STUDENT'" class="section container profile-content">
      <p v-if="isLoading" role="status">正在读取个人记录…</p>
      <div v-else-if="error" role="alert">
        <p>{{ error }}</p>
        <button class="button secondary" @click="load">重试读取</button>
      </div>
      <template v-else
        ><section v-if="active === 'meals'" id="meals">
          <div class="profile-section-heading">
            <h2>今日餐单</h2>
            <span>{{ records.today?.date }}</span>
          </div>
          <div class="profile-columns meal-records">
            <article class="record-card">
              <template v-if="records.today?.choice">
                <h3>{{ records.today.choice.dish.name }}</h3>
                <p>{{ records.today.choice.dish.cafeteria }}</p>
                <RouterLink class="text-link" :to="`/dishes/${records.today.choice.dish.id}`">
                  查看菜品 →
                </RouterLink>
                <RouterLink class="text-link" to="/today">重新抽签 →</RouterLink></template
              >
              <template v-else>
                <h3>尚未选择</h3>
                <RouterLink class="text-link" to="/today">去抽签 →</RouterLink>
              </template>
            </article>
          </div>
        </section>
        <section v-if="active === 'favorites'" id="favorites">
          <div class="profile-section-heading">
            <h2>我的收藏</h2>
            <RouterLink class="text-link" to="/explore">去发现更多 ↗</RouterLink>
          </div>
          <div v-if="catalog.favorites.length" class="dish-grid">
            <DishCard v-for="dish in catalog.favorites" :key="dish.id" :dish="dish" />
          </div>
          <div v-else class="profile-empty">
            <h3>还没有收藏</h3>
            <p>看到喜欢的菜，点一下卡片上的心形标记吧。</p>
            <RouterLink class="button secondary" to="/explore">去逛逛</RouterLink>
          </div>
        </section>
        <section v-if="active === 'ratings'" id="ratings">
          <div class="profile-section-heading">
            <h2>我的评价</h2>
            <span>{{ ratingTotal }} 条</span>
          </div>
          <p v-if="loadingRatings" role="status">正在读取评价…</p>
          <p v-else-if="ratingsError" role="alert">
            {{ ratingsError }} <button @click="loadRatings(ratingPage)">重试</button>
          </p>
          <p v-else-if="!ratings.length">还没有评价，吃过以后去详情页分享感受吧。</p>
          <ul v-else class="rating-records">
            <li v-for="rating in ratings" :key="rating.dish.id">
              <RouterLink :to="`/dishes/${rating.dish.id}`">{{ rating.dish.name }}</RouterLink><span
                >{{ rating.score }} 星</span
              ><time>{{ new Date(rating.updatedAt).toLocaleString('zh-CN') }}</time>
            </li>
          </ul>
          <div v-if="ratingTotal > ratingPageSize" class="pagination">
            <button :disabled="ratingPage === 1" @click="loadRatings(ratingPage - 1)">
              上一页评价</button
            ><span>{{ ratingPage }}</span
            ><button
              :disabled="ratingPage * ratingPageSize >= ratingTotal"
              @click="loadRatings(ratingPage + 1)"
            >
              下一页评价
            </button>
          </div>
        </section>
        <KeepAlive><SubmissionsView v-if="active === 'submissions'" /></KeepAlive
      ></template>
    </section>
  </div>
</template>
