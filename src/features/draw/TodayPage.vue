<script setup lang="ts">
import { computed, nextTick, ref, toRef, watch } from 'vue'
import { RouterLink } from 'vue-router'
import DishPhoto from '../../components/DishPhoto.vue'
import type { DishFilters, DishSummary } from '../../types/foodie'
import { money } from '../presentation'
import DrawFilters from './DrawFilters.vue'
import { useMealDraw } from './useMealDraw'
import { useTodayMeals } from './todayMeals'
import '../m01.css'

const props = defineProps<{ viewerId: number; initialFilters?: DishFilters }>()
const emit = defineEmits<{ scopeChange: [filters: DishFilters] }>()
const filters = ref<DishFilters>({ ...props.initialFilters })
const records = useTodayMeals()
const drawButton = ref<HTMLButtonElement>()
const resultPanel = ref<HTMLElement>()
const {
  candidates,
  selectedIds,
  round,
  result,
  rangeError,
  queryError,
  recordError,
  saveError,
  isLoading,
  isReading,
  isSaving,
  needsReplacement,
  hasConflict,
  savedDishId,
  refreshQuery,
  refreshRecord,
  nextDish,
  toggleCandidate,
  selectBatch,
  clearResult,
  saveChoice,
  reloadAfterConflict,
} = useMealDraw(filters, toRef(props, 'viewerId'))

const alreadySaved = computed(
  () => result.value?.id === savedDishId.value && savedDishId.value !== undefined,
)

watch(filters, (value) => emit('scopeChange', value), { deep: true, immediate: true })

function onToggle(id: number, event: Event) {
  if (event.target instanceof HTMLInputElement) toggleCandidate(id, event.target.checked)
}

function context(dish: DishSummary) {
  return [dish.cafeteria, dish.floor, dish.window].join(' · ')
}

const quickDraw = ref(false)
function switchPool(favoritesOnly: boolean) {
  if (Boolean(filters.value.favoritesOnly) !== favoritesOnly)
    filters.value = { ...filters.value, favoritesOnly }
}
async function startDraw() {
  quickDraw.value = Boolean(result.value)
  nextDish()
  await nextTick()
  resultPanel.value?.focus({ preventScroll: true })
  resultPanel.value?.scrollIntoView({ block: 'center' })
}

async function restartDraw() {
  clearResult()
  await nextTick()
  drawButton.value?.focus()
}

const matchedFilters = computed(() => {
  const { q, minFen, maxFen, tags, favoritesOnly } = filters.value
  const matched = [filters.value.cafeteria, filters.value.floor]
  if (q) matched.push(`关键词 ${q}`)
  if (minFen !== undefined) matched.push(`最低 ${money(minFen)}`)
  if (maxFen !== undefined) matched.push(`最高 ${money(maxFen)}`)
  if (tags?.length) matched.push(...tags.filter((tag) => result.value?.tags.includes(tag)))
  if (favoritesOnly) matched.push('我的收藏')
  return matched.filter((item): item is string => Boolean(item))
})
</script>

<template>
  <div class="m01-page">
    <header class="m01-heading">
      <h1>今天吃什么</h1>
      <p>选好范围，抽一道今天想吃的菜。</p>
    </header>

    <div class="m01-draw-grid">
      <aside class="m01-card m01-filter">
        <div class="meal-pool" role="group" aria-label="抽签池">
          <button
            type="button"
            :disabled="isSaving"
            :aria-pressed="!filters.favoritesOnly"
            @click="switchPool(false)"
          >
            全部菜品
          </button>
          <button
            type="button"
            :disabled="isSaving"
            :aria-pressed="!!filters.favoritesOnly"
            @click="switchPool(true)"
          >
            我的收藏
          </button>
        </div>
        <details open>
          <summary>菜品偏好</summary>
          <fieldset :disabled="isSaving">
            <legend class="m01-sr">筛选条件</legend>
            <slot
              name="filters"
              :model-value="filters"
              :update="(value: DishFilters) => (filters = value)"
            >
              <DrawFilters v-model="filters" />
            </slot>
          </fieldset>
        </details>
      </aside>

      <div class="m01-stack">
        <section class="m01-card" aria-labelledby="candidates-label">
          <div class="m01-section-title">
            <h2 id="candidates-label">候选菜品</h2>
            <span v-if="!isLoading && candidates.length" class="m01-tag"
              >已选 {{ selectedIds.size }} / {{ candidates.length }} 道</span
            >
          </div>
          <p v-if="rangeError" class="m01-error" role="alert">{{ rangeError }}</p>
          <p v-else-if="isLoading" role="status">正在查找符合条件的菜品…</p>
          <div v-else-if="queryError" class="m01-stack">
            <p class="m01-error" role="alert">{{ queryError }}</p>
            <button type="button" @click="refreshQuery += 1">重试候选查询</button>
          </div>
          <template v-else-if="!candidates.length">
            <p>当前没有符合条件的菜品。试着调整预算或口味。</p>
            <RouterLink v-if="filters.favoritesOnly" to="/explore">去发现菜品 →</RouterLink>
          </template>
          <template v-else>
            <div class="m01-actions batch-actions">
              <label class="m01-check"
                ><input
                  type="checkbox"
                  :checked="selectedIds.size === candidates.length"
                  :indeterminate="selectedIds.size > 0 && selectedIds.size < candidates.length"
                  :disabled="isSaving"
                  @change="selectBatch(false)"
                />全选</label
              >
              <button type="button" :disabled="isSaving" @click="selectBatch(true)">反选</button>
            </div>
            <ul class="m01-candidates">
              <li v-for="dish in candidates" :key="dish.id">
                <label class="m01-check">
                  <input
                    type="checkbox"
                    :checked="selectedIds.has(dish.id)"
                    :disabled="isSaving"
                    @change="onToggle(dish.id, $event)"
                  />
                  <span
                    ><strong>{{ dish.name }}</strong
                    ><small>{{ dish.window }}</small></span
                  >
                  <b>{{ money(dish.priceFen) }}</b>
                </label>
              </li>
            </ul>
            <p v-if="!selectedIds.size" role="status">请勾选至少一道菜。</p>
          </template>
          <button
            v-if="!result"
            ref="drawButton"
            class="m01-primary"
            type="button"
            :disabled="!selectedIds.size || isLoading || isSaving"
            @click="startDraw"
          >
            开始抽签
          </button>
        </section>

        <section
          v-if="result"
          :key="result.id"
          :class="{ quick: quickDraw }"
          ref="resultPanel"
          tabindex="-1"
          class="m01-card m01-result"
          aria-labelledby="result-label"
        >
          <div class="m01-section-title">
            <div class="cloche" aria-hidden="true">
              <div class="plate">
                <i></i><i></i><i></i>
                <div class="lid"></div>
              </div>
            </div>
            <h2 id="result-label">抽签结果</h2>
          </div>
          <DishPhoto
            v-if="result.imageUrl"
            class="m01-result-photo"
            :src="result.imageUrl"
            :alt="result.name"
            eager
          />
          <div class="m01-result-name" aria-live="polite">
            <h3>{{ result.name }}</h3>
            <b>{{ money(result.priceFen) }}</b>
          </div>
          <p>{{ context(result) }}</p>
          <ul class="m01-tags" aria-label="匹配条件">
            <li v-for="tag in matchedFilters" :key="tag">{{ tag }}</li>
          </ul>
          <p v-if="!round.remaining.length">本轮候选已抽完。</p>
          <p v-if="saveError" class="m01-error" role="alert">{{ saveError }}</p>
          <p v-if="alreadySaved" class="m01-success" role="status">已保存今天的选择。</p>
          <div v-if="needsReplacement" class="m01-notice" role="status">
            <p>今天已选「{{ records.today?.choice?.dish.name }}」。要换成这道菜吗？</p>
            <div class="m01-actions">
              <button class="m01-primary" type="button" @click="saveChoice(true)">确认替换</button>
              <button type="button" @click="needsReplacement = false">取消替换</button>
            </div>
          </div>
          <div class="m01-actions">
            <button
              v-if="hasConflict"
              class="m01-primary"
              type="button"
              @click="reloadAfterConflict"
            >
              重新加载候选与记录
            </button>
            <button
              v-else
              class="m01-primary"
              type="button"
              :disabled="
                !records.today || isReading || isSaving || alreadySaved || needsReplacement
              "
              @click="saveChoice()"
            >
              {{ isSaving ? '正在保存…' : '就吃这个' }}
            </button>
            <button
              v-if="round.remaining.length"
              type="button"
              :disabled="isSaving"
              @click="startDraw"
            >
              换一道
            </button>
            <button v-else type="button" :disabled="isSaving" @click="restartDraw">重新开始</button>
            <RouterLink :to="`/dishes/${result.id}`">查看详情</RouterLink>
          </div>
        </section>

        <section class="m01-card" aria-labelledby="records-label">
          <div class="m01-section-title">
            <h2 id="records-label">今日已选</h2>
            <span>{{ records.today?.date }}</span>
          </div>
          <p v-if="isReading" role="status">正在读取今日记录…</p>
          <div v-else-if="recordError">
            <p class="m01-error" role="alert">{{ recordError }}</p>
            <button type="button" :disabled="isSaving" @click="refreshRecord += 1">
              重试读取今日记录
            </button>
          </div>
          <p v-else>{{ records.today?.choice?.dish.name ?? '尚未选择' }}</p>
        </section>
      </div>
    </div>
    <p class="m01-footnote">实际供应以食堂窗口为准。</p>
  </div>
</template>
