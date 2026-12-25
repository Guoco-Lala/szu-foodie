<script lang="ts">
export const pageSizes = [4, 8, 12, 16, 20]
</script>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ total: number; loading?: boolean }>()
const page = defineModel<number>('page', { required: true })
const pageSize = defineModel<number>('pageSize', { required: true })
const last = computed(() => Math.ceil(props.total / pageSize.value))
const numbers = computed(() => {
  const visible = [1]
  for (let n = Math.max(2, page.value - 1); n <= Math.min(last.value - 1, page.value + 1); n++) {
    visible.push(n)
  }
  if (last.value > 1) visible.push(last.value)
  return visible
})
</script>

<template>
  <nav v-if="total > pageSizes[0]" class="list-pager" aria-label="列表分页">
    <div class="pages">
      <button v-if="page > 1" type="button" :disabled="loading" aria-label="上一页" @click="page--">
        &lt; 上一页
      </button>
      <template v-for="(n, i) in numbers" :key="n">
        <span v-if="i && n - numbers[i - 1] > 1" aria-hidden="true">…</span>
        <button
          type="button"
          :disabled="loading"
          :aria-label="`第 ${n} 页`"
          :aria-current="n === page ? 'page' : undefined"
          @click="page = n"
        >
          {{ n }}
        </button>
      </template>
      <button
        v-if="page < last"
        type="button"
        :disabled="loading"
        aria-label="下一页"
        @click="page++"
      >
        下一页 &gt;
      </button>
    </div>
    <label>
      <select
        v-model.number="pageSize"
        aria-label="每页条数"
        :disabled="loading"
        @change="page = 1"
      >
        <option v-for="size in pageSizes" :key="size" :value="size">{{ size }}</option>
      </select>
      项/页
    </label>
  </nav>
</template>

<style scoped>
.list-pager,
.pages,
label {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
}
.list-pager {
  margin-top: 28px;
  gap: 12px;
  flex-wrap: wrap;
  font-size: 14px;
  color: var(--ink);
}
.pages {
  flex-wrap: wrap;
}
button,
select {
  min-width: 32px;
  min-height: 34px;
  border-radius: 0;
  cursor: pointer;
}
button {
  border: 0;
  padding: 0 6px;
  color: #137767;
  background: transparent;
  white-space: nowrap;
}
button:hover {
  background: #e4f4f0;
}
button[aria-current] {
  color: var(--paper);
  background: #137767;
}
select {
  border: 1px solid var(--line);
  background: var(--paper);
  color: inherit;
  padding: 0 8px;
}
@media (max-width: 480px) {
  .pages {
    gap: 2px;
  }
  button {
    min-width: 28px;
    padding: 0 3px;
    min-height: 38px;
  }
  .list-pager {
    font-size: 13px;
    gap: 8px;
  }
}
</style>
