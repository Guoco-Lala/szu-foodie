<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useSessionStore } from '../stores/session'
import { useCatalogStore } from '../stores/catalog'
import { useTodayMeals } from '../features/draw/todayMeals'
import { getMyRatings } from '../api/feedback'
import { getSubmissions, type Submission } from '../api/catalog'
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
const submissions = ref<Submission[]>([])
const error = ref('')
const isLoading = ref(true)
async function loadRatings() {
  const result = await getMyRatings(ratingPage.value)
  ratings.value = result.items
  ratingTotal.value = result.total
  ratingPageSize.value = result.pageSize
}
async function load() {
  if (session.role !== 'STUDENT') {
    isLoading.value = false
    return
  }
  isLoading.value = true
  error.value = ''
  try {
    const result = await Promise.all([
      catalog.refreshFavorites(),
      records.refresh(),
      loadRatings(),
      getSubmissions(),
    ])
    submissionTotal.value = result[3].total
    submissions.value = result[3].items
  } catch (cause) {
    error.value = errorMessage(cause)
  } finally {
    isLoading.value = false
  }
}
async function changeRatingPage(delta: number) {
  ratingPage.value += delta
  try {
    await loadRatings()
  } catch (cause) {
    error.value = errorMessage(cause)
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
        <div class="profile-stats" v-if="session.role === 'STUDENT' && !isLoading && !error">
          <span
            ><b>{{ catalog.favorites.length }}</b
            >我的收藏</span
          ><span
            ><b>{{ submissionTotal }}</b
            >我的投稿</span
          ><span
            ><b>{{ ratingTotal }}</b
            >我的评价</span
          ><span
            ><b>{{ records.today?.choice ? 1 : 0 }}</b
            >今日餐单</span
          >
        </div>
      </div>
    </section>
    <section v-if="session.role === 'STUDENT'" class="section container profile-content">
      <nav class="profile-nav">
        <a href="#meals">今日餐单</a><a href="#favorites">我的收藏 {{ catalog.favorites.length }}</a
        ><RouterLink to="/profile/submissions">我的投稿</RouterLink><a href="#ratings">我的评价</a>
      </nav>
      <p v-if="isLoading" role="status">正在读取个人记录…</p>
      <div v-else-if="error" role="alert">
        <p>{{ error }}</p>
        <button class="button secondary" @click="load">重试读取</button>
      </div>
      <template v-else
        ><section id="meals">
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
              </template>
              <template v-else>
                <h3>尚未选择</h3>
                <RouterLink class="text-link" to="/today">去抽签 →</RouterLink>
              </template>
            </article>
          </div>
        </section>
        <section id="favorites" class="profile-block">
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
        <section id="ratings" class="profile-block">
          <div class="profile-section-heading">
            <h2>我的评价</h2>
            <span>{{ ratingTotal }} 条</span>
          </div>
          <p v-if="!ratings.length">还没有评价，吃过以后去详情页分享感受吧。</p>
          <ul v-else class="rating-records">
            <li v-for="rating in ratings" :key="rating.dish.id">
              <RouterLink :to="`/dishes/${rating.dish.id}`">{{ rating.dish.name }}</RouterLink><span
                >{{ rating.score }} 星</span
              ><time>{{ new Date(rating.updatedAt).toLocaleString('zh-CN') }}</time>
            </li>
          </ul>
          <div v-if="ratingTotal > ratingPageSize" class="pagination">
            <button :disabled="ratingPage === 1" @click="changeRatingPage(-1)">上一页评价</button
            ><span>{{ ratingPage }}</span
            ><button
              :disabled="ratingPage * ratingPageSize >= ratingTotal"
              @click="changeRatingPage(1)"
            >
              下一页评价
            </button>
          </div>
        </section>
        <section class="record-card accent profile-block">
          <h3>投稿进度</h3>
          <p>
            本页记录中有
            {{ submissions.filter((item) => item.status === 'PENDING').length }} 条待审核，{{
              submissions.filter((item) => item.status === 'REJECTED').length
            }}
            条需要修改。
          </p>
          <RouterLink class="text-link" to="/profile/submissions">查看完整投稿记录 →</RouterLink>
        </section></template
      >
    </section>
  </div>
</template>
