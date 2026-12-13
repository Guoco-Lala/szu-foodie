<script setup lang="ts">
import { computed } from 'vue'
import { useCatalogStore } from '../stores/catalog'
import DishCard from '../components/DishCard.vue'

const catalog = useCatalogStore()
const featured = computed(() => catalog.dishes.slice(0, 3))
</script>

<template>
  <div>
    <section class="home-hero"><div class="container hero-grid"><div class="hero-copy"><p class="eyebrow">SHENZHEN UNIVERSITY · FOOD GUIDE</p><h1>今天，想吃点<br /><em>什么？</em></h1><p class="hero-intro">从校园里的每一道认真做好的菜开始，找到属于你的下一餐。</p><div class="hero-actions"><RouterLink class="button primary" to="/explore">开始探索 <span>↗</span></RouterLink><RouterLink class="quiet-link" to="/today">直接帮我选一份 <span>→</span></RouterLink></div></div><div class="hero-art"><div class="hero-photo"><img src="https://images.unsplash.com/photo-1515003197210-e0cd71810b5f?auto=format&fit=crop&w=1200&q=85" alt="校园餐桌上的丰盛菜品" /></div><div class="hero-sticker"><span>今日灵感</span><strong>一口热气，<br />刚好治愈。</strong></div><div class="hero-number">01 <span>/ 06</span></div></div></div></section>
    <section class="section intro-section"><div class="container intro-row"><div><p class="eyebrow">A LITTLE HELP FOR EVERY MEAL</p><h2>把“吃什么”<br />变成一件小事。</h2></div><p class="intro-text">筛选餐次、预算和口味，浏览同学们真实发现的校园菜品。收藏喜欢的味道，也可以把你私藏的窗口分享给更多人。</p></div></section>
    <section class="section featured-section"><div class="container"><div class="section-heading"><div><p class="eyebrow">TODAY'S PICKS</p><h2>今天值得被发现</h2></div><RouterLink class="text-link" to="/explore">查看全部菜品 <span>↗</span></RouterLink></div><div class="dish-grid home-dish-grid"><DishCard v-for="dish in featured" :key="dish.id" :dish="dish" @favorite="catalog.toggleFavorite" /></div></div></section>
    <section class="cta-band"><div class="container cta-inner"><div><p class="eyebrow">YOUR TABLE, YOUR STORY</p><h2>发现了一道好菜？<br /><em>投稿告诉大家。</em></h2></div><RouterLink class="button light" to="/publish">投稿新菜 <span>↗</span></RouterLink></div></section>
  </div>
</template>
