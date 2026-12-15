<script setup lang="ts">
import type { DishFilters } from '../types/foodie'
import DrawFilters from '../features/draw/DrawFilters.vue'
defineProps<{ modelValue: DishFilters; showFavorites: boolean }>()
defineEmits<{ 'update:modelValue': [value: DishFilters] }>()
</script>
<template>
  <div class="common-filters">
    <DrawFilters
      :model-value="modelValue"
      :show-favorites="showFavorites"
      @update:model-value="$emit('update:modelValue', $event)"
    />
  </div>
</template>
