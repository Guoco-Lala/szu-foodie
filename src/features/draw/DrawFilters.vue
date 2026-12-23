<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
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

const expanded = ref(false)
const chips = computed(() => {
  const { q, cafeteria, floor, minFen, maxFen } = props.modelValue
  return [
    { key: 'q', label: q },
    { key: 'cafeteria', label: cafeteria },
    { key: 'floor', label: floor && '楼层 ' + floor },
    { key: 'minFen', label: minFen !== undefined ? '最低 ¥' + minFen / 100 : '' },
    { key: 'maxFen', label: maxFen !== undefined ? '最高 ¥' + maxFen / 100 : '' },
  ] as const
})
function removeTag(tag: string) {
  update(
    'tags',
    props.modelValue.tags?.filter((t) => t !== tag),
  )
}
function text(event: Event, key: 'q' | 'floor') {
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
      >关键词<input
        :value="modelValue.q"
        placeholder="搜索菜名"
        @keydown.enter="($event.target as HTMLInputElement).blur()"
        @change="text($event, 'q')"
    /></label>
    <label
      >食堂<CafeteriaSelect
        :model-value="modelValue.cafeteria ?? ''"
        :options="cafeteriaOptions"
        placeholder="全部食堂"
        @update:model-value="update('cafeteria', $event)"
    /></label>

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
    <label v-if="showFavorites" class="m01-check"
      ><input
        type="checkbox"
        :checked="modelValue.favoritesOnly"
        @change="favorites"
      />仅收藏</label
    >
    <button
      type="button"
      class="more-filters"
      :aria-expanded="expanded"
      @click="expanded = !expanded"
    >
      更多筛选 {{ expanded ? '⌃' : '⌄' }}
    </button>
    <div v-if="expanded" class="extra-filters">
      <label>楼层<input :value="modelValue.floor" @change="text($event, 'floor')" /></label>
      <label
        >口味标签<input
          :value="modelValue.tags?.join('、')"
          placeholder="例如 微辣、清淡"
          @change="tags"
      /></label>
    </div>
  </div>
  <div class="filter-chips">
    <template v-for="chip in chips" :key="chip.key"
      ><button type="button" v-if="chip.label" @click="update(chip.key, undefined)">
        {{ chip.label }} ×
      </button></template
    >
    <button type="button" v-for="(tag, i) in modelValue.tags" :key="i" @click="removeTag(tag)">
      {{ tag }} ×
    </button>
  </div>
</template>
<style scoped>
.extra-filters {
  display: grid;
  grid-column: 1/-1;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.m01-fields label {
  min-width: 0;
}
.filter-chips {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.filter-chips:not(:empty) {
  margin-top: 12px;
}
.filter-chips button,
.more-filters {
  background: #edf7f2;
  border: none;
  color: #146757;
  border-radius: 10px;
  padding: 9px 12px;
  overflow-wrap: anywhere;
  cursor: pointer;
}
.more-filters {
  align-self: end;
  min-height: 40px;
}
</style>
