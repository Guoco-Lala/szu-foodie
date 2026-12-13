<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useCatalogStore } from '../stores/catalog'

const route = useRoute()
const catalog = useCatalogStore()
const meal = ref(typeof route.query.meal === 'string' && ['午餐', '晚餐'].includes(route.query.meal) ? route.query.meal : '晚餐')
const maxPrice = ref(Number(route.query.maxPrice) || 30)
const picked = ref<number | null>(null)
const confirmed = ref(false)
const candidates = computed(() => catalog.dishes.filter((dish) => dish.mealSlots.includes(meal.value as '午餐' | '晚餐') && dish.priceFen <= maxPrice.value * 100))
function draw() { picked.value = candidates.value[Math.floor(Math.random() * candidates.value.length)]?.id ?? null; confirmed.value = false }
</script>

<template>
  <div class="today-page"><div class="container today-inner"><div class="today-copy"><p class="eyebrow">A LITTLE HELP FOR LUNCH</p><h1>今天吃什么，<br /><em>交给我们。</em></h1><p>把餐次和预算交给筛选器，剩下的就交给一点点随机和好运。</p><div class="today-controls"><div><span>餐次</span><div class="segmented"><button v-for="option in ['午餐', '晚餐']" :key="option" type="button" :class="{ selected: meal === option }" @click="meal = option">{{ option }}</button></div></div><label>预算上限 <strong>¥{{ maxPrice }}</strong><input v-model="maxPrice" type="range" min="6" max="30" /></label></div><button class="button primary draw-button" type="button" :disabled="!candidates.length" @click="draw">{{ picked ? '换一道' : '开始抽签' }} <span>↗</span></button><p class="candidate-note">当前有 {{ candidates.length }} 道菜符合条件</p></div><div class="draw-result" :class="{ filled: picked }"><template v-if="picked"><img :src="catalog.getDish(picked)?.image" :alt="catalog.getDish(picked)?.name" /><div class="result-overlay"><p class="eyebrow">YOUR NEXT MEAL</p><h2>{{ catalog.getDish(picked)?.name }}</h2><span>¥{{ ((catalog.getDish(picked)?.priceFen ?? 0) / 100).toFixed(1) }} · {{ catalog.getDish(picked)?.cafeteria }}</span><button class="button light" type="button" @click="confirmed = true">{{ confirmed ? '已加入今日餐单 ✓' : '确认这一份' }}</button></div></template><div v-else class="draw-placeholder"><span>✦</span><p>准备好了吗？<br />让随机给你一点灵感。</p></div></div></div></div>
</template>
