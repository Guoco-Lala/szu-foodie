<script setup lang="ts">
import type { Dish } from '../types'

defineProps<{ dish: Dish }>()
const emit = defineEmits<{ favorite: [id: number] }>()
</script>

<template>
  <article class="dish-card">
    <RouterLink class="dish-image-wrap" :to="`/dishes/${dish.id}`">
      <img :src="dish.image" :alt="dish.name" loading="lazy" />
      <span class="meal-note">{{ dish.mealSlots.join(' · ') }}</span>
    </RouterLink>
    <div class="dish-card-body">
      <div class="dish-card-heading">
        <RouterLink :to="`/dishes/${dish.id}`"><h3>{{ dish.name }}</h3></RouterLink>
        <button class="heart-button" :class="{ active: dish.isFavorite }" type="button" :aria-label="dish.isFavorite ? '取消收藏' : '收藏菜品'" @click="emit('favorite', dish.id)">
          {{ dish.isFavorite ? '♥' : '♡' }}
        </button>
      </div>
      <p class="dish-location">{{ dish.cafeteria }} · {{ dish.window }}</p>
      <div class="dish-card-foot"><span class="price">¥{{ (dish.priceFen / 100).toFixed(1) }}</span><span class="rating">★ {{ dish.rating.toFixed(1) }} <small>({{ dish.ratingCount }})</small></span></div>
    </div>
  </article>
</template>
