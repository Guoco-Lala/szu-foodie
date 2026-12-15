<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { getDishes } from '../api/catalog'
import { errorMessage } from '../api/request'
import { useSessionStore } from '../stores/session'
import type { DishSummary } from '../types/foodie'
import DishCard from '../components/DishCard.vue'
const session = useSessionStore()
const featured = ref<DishSummary[]>([])
const error = ref('')
async function load() {
  error.value = ''
  try {
    const { items } = await getDishes({}, undefined, 1, undefined, 'newest')
    featured.value = [
      ...items.filter((dish) => dish.imageUrl),
      ...items.filter((dish) => !dish.imageUrl),
    ].slice(0, 3)
  } catch (cause) {
    error.value = errorMessage(cause)
  }
}
onMounted(load)
</script>

<template>
  <div>
    <section class="home-hero">
      <div class="container hero-grid">
        <div class="hero-copy">
          <h1>今天，想吃点<br /><em>什么？</em></h1>
          <p class="hero-intro">从校园里的每一道认真做好的菜开始，找到属于你的下一餐。</p>
          <div class="hero-actions">
            <RouterLink class="button primary" to="/explore">开始探索 <span>↗</span></RouterLink
            ><RouterLink v-if="session.role !== 'ADMIN'" class="quiet-link" to="/today"
              >直接帮我选一份 <span>→</span></RouterLink
            >
          </div>
        </div>
        <div class="hero-art">
          <div class="hero-photo"><img src="/images/food.jpg" alt="校园餐桌上的丰盛菜品" /></div>
        </div>
      </div>
    </section>
    <section class="section intro-section">
      <div class="container intro-row">
        <div>
          <h2>把“吃什么”<br />变成一件小事。</h2>
        </div>
        <p class="intro-text">
          筛选餐次、预算和口味，浏览同学们真实发现的校园菜品。收藏喜欢的味道，也可以把你私藏的窗口分享给更多人。
        </p>
      </div>
    </section>
    <section class="section featured-section">
      <div class="container">
        <div class="section-heading">
          <div>
            <h2>今天值得被发现</h2>
          </div>
          <RouterLink class="text-link" to="/explore">查看全部菜品 <span>↗</span></RouterLink>
        </div>
        <p v-if="error" role="alert">
          {{ error }} <button class="text-button" @click="load">重试</button>
        </p>
        <div class="dish-grid home-dish-grid">
          <DishCard v-for="dish in featured" :key="dish.id" :dish="dish" />
        </div>
      </div>
    </section>
    <section v-if="session.role !== 'ADMIN'" class="cta-band">
      <div class="container cta-inner">
        <div>
          <h2>发现了一道好菜？<br /><em>投稿告诉大家。</em></h2>
        </div>
        <RouterLink class="button light" to="/publish">投稿新菜 <span>↗</span></RouterLink>
      </div>
    </section>
  </div>
</template>
