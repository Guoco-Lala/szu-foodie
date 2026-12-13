<script setup lang="ts">
import { computed } from 'vue'
import { useSessionStore } from '../stores/session'
import { useCatalogStore } from '../stores/catalog'
import DishCard from '../components/DishCard.vue'

const session = useSessionStore()
const catalog = useCatalogStore()
const favoriteDishes = computed(() => catalog.dishes.filter((dish) => dish.isFavorite))
</script>

<template>
  <div class="profile-page"><section class="profile-header"><div class="container profile-header-inner"><div class="avatar">{{ session.nickname.slice(0, 1).toUpperCase() }}</div><div><p class="eyebrow">MY FOOD JOURNAL</p><h1>{{ session.nickname }}的食光</h1><p>记录喜欢的味道，也记录每一次选择。</p></div><RouterLink class="button light small" to="/publish">投稿一道菜 <span>↗</span></RouterLink></div></section><section class="section container profile-content"><div class="profile-nav"><RouterLink class="active" to="/profile">总览</RouterLink><RouterLink to="/profile/submissions">我的投稿 <span>2</span></RouterLink><button type="button" @click="catalog.filters.favoritesOnly = true; $router.push('/explore')">我的收藏 <span>{{ favoriteDishes.length }}</span></button></div><div class="profile-main"><div class="profile-section-heading"><div><p class="eyebrow">SAVED FOR LATER</p><h2>我的收藏</h2></div><RouterLink class="text-link" to="/explore">去发现更多 <span>↗</span></RouterLink></div><div v-if="favoriteDishes.length" class="dish-grid"><DishCard v-for="dish in favoriteDishes" :key="dish.id" :dish="dish" @favorite="catalog.toggleFavorite" /></div><div v-else class="profile-empty"><span>♡</span><h3>还没有收藏</h3><p>看到喜欢的菜，点一下卡片上的心形标记吧。</p><RouterLink class="button secondary" to="/explore">去逛逛</RouterLink></div><div class="profile-columns"><div class="record-card"><p class="eyebrow">TODAY</p><h3>今日餐单</h3><p>午餐和晚餐的选择会显示在这里。</p><RouterLink class="text-link" to="/today">去选一餐 <span>→</span></RouterLink></div><div class="record-card accent"><p class="eyebrow">CONTRIBUTION</p><h3>投稿进度</h3><div class="progress-row"><span>待审核</span><strong>1</strong></div><div class="progress-row"><span>需修改</span><strong>1</strong></div><RouterLink class="text-link" to="/profile/submissions">查看投稿 <span>→</span></RouterLink></div></div></div></section></div>
</template>
