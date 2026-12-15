<script setup lang="ts">
import { onMounted, ref } from 'vue'
import CafeteriaSelect from '../../components/CafeteriaSelect.vue'
import { getCafeterias } from '../../api/catalog'
import type { DishFilters } from '../../types/foodie'

const props = defineProps<{ modelValue: DishFilters; showFavorites?: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [value: DishFilters] }>()

function update<K extends keyof DishFilters>(key: K, value: DishFilters[K]) {
  emit('update:modelValue', { ...props.modelValue, [key]: value })
}

const cafeteriaOptions = ref<string[]>([])
onMounted(async () => {
  cafeteriaOptions.value = await getCafeterias().catch(() => [])
})

function text(event: Event, key: 'q' | 'campus' | 'floor') {
  if (event.target instanceof HTMLInputElement) update(key, event.target.value)
}

function tags(event: Event) {
  if (!(event.target instanceof HTMLInputElement)) return
  update(
    'tags',
    event.target.value
      .split(/[,，、]/)
      .map((tag) => tag.trim())
      .filter(Boolean),
  )
}

function favorites(event: Event) {
  if (event.target instanceof HTMLInputElement) update('favoritesOnly', event.target.checked)
}

function price(event: Event, key: 'minFen' | 'maxFen') {
  const input = event.target
  if (!(input instanceof HTMLInputElement) || !input.validity.valid) return
  update(key, input.value === '' ? undefined : Math.round(input.valueAsNumber * 100))
}
</script>

<template>
  <div class="m01-fields">
    <label
      >关键词<input :value="modelValue.q" placeholder="菜名" @change="text($event, 'q')"
    /></label>
    <label>校区<input :value="modelValue.campus" @change="text($event, 'campus')" /></label>
    <label
      >食堂<CafeteriaSelect
        :model-value="modelValue.cafeteria ?? ''"
        :options="cafeteriaOptions"
        placeholder="全部食堂"
        @update:model-value="update('cafeteria', $event)"
    /></label>
    <label>楼层<input :value="modelValue.floor" @change="text($event, 'floor')" /></label>
    <label
      >最低预算（元）<input
        type="number"
        min="0"
        step="0.01"
        :value="modelValue.minFen === undefined ? '' : modelValue.minFen / 100"
        @change="price($event, 'minFen')"
    /></label>
    <label
      >最高预算（元）<input
        type="number"
        min="0"
        step="0.01"
        :value="modelValue.maxFen === undefined ? '' : modelValue.maxFen / 100"
        @change="price($event, 'maxFen')"
    /></label>
    <label class="m01-wide"
      >口味标签<input
        :value="modelValue.tags?.join('、')"
        placeholder="例如 微辣、清淡"
        @change="tags"
    /></label>
    <label v-if="showFavorites" class="m01-check m01-wide"
      ><input
        type="checkbox"
        :checked="modelValue.favoritesOnly"
        @change="favorites"
      />仅收藏</label
    >
  </div>
</template>
