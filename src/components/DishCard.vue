<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router'
import { ref } from 'vue'
import type { DishSummary } from '../types/foodie'
import DishPhoto from './DishPhoto.vue'
import { useCatalogStore } from '../stores/catalog'
import { useSessionStore } from '../stores/session'
import { errorMessage } from '../api/request'
defineProps<{ dish: DishSummary; unpublished?: boolean }>()
const catalog = useCatalogStore()
const session = useSessionStore()
const router = useRouter()
const route = useRoute()
const error = ref('')
async function favorite(id: number) {
  if (!session.isLoggedIn) {
    await router.push({ path: '/login', query: { next: route.fullPath, favorite: id } })
    return
  }
  error.value = ''
  try {
    await catalog.toggleFavorite(id)
  } catch (cause) {
    error.value = errorMessage(cause)
  }
}
</script>
<template>
  <article class="dish-card">
    <DishPhoto v-if="unpublished" :src="dish.imageUrl" :alt="dish.name" />
    <RouterLink
      v-else
      class="dish-image-wrap"
      :to="`/dishes/${dish.id}`"
      :aria-label="`查看${dish.name}`"
    >
      <DishPhoto :src="dish.imageUrl" />
    </RouterLink>
    <div class="dish-card-body">
      <div class="dish-card-heading">
        <h3 v-if="unpublished">{{ dish.name }}</h3>
        <RouterLink v-else :to="`/dishes/${dish.id}`"
          ><h3>{{ dish.name }}</h3></RouterLink
        ><button
          v-if="!unpublished && session.role !== 'ADMIN'"
          class="heart-button"
          :class="{ active: catalog.isFavorite(dish.id) }"
          type="button"
          :disabled="catalog.pending.includes(dish.id)"
          :aria-label="`${catalog.isFavorite(dish.id) ? '取消收藏' : '收藏'}${dish.name}`"
          :aria-pressed="catalog.isFavorite(dish.id)"
          @click="favorite(dish.id)"
        >
          {{ catalog.isFavorite(dish.id) ? '♥' : '♡' }}
        </button>
      </div>
      <p class="dish-location">{{ dish.cafeteria }} · {{ dish.window }}</p>
      <div class="dish-card-foot">
        <span class="price">¥{{ (dish.priceFen / 100).toFixed(2) }}</span
        ><span class="dish-tag">{{ dish.tags.join(' · ') }}</span>
      </div>
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
      <slot />
    </div>
  </article>
</template>
