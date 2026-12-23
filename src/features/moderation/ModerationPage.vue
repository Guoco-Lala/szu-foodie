<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import DishPhoto from '../../components/DishPhoto.vue'
import { deleteManagedDish, getReviewDishes, reviewDish } from '../../api/moderation'
import { ApiError, errorMessage } from '../../api/request'
import {
  dishStatuses,
  type DishStatus,
  type Page,
  type ReviewDecision,
  type ReviewDish,
} from '../../types/foodie'
import { localTimestamp, money } from '../presentation'
import '../m01.css'

const statusLabels: Record<DishStatus, string> = {
  PENDING: '待审核',
  APPROVED: '已通过',
  REJECTED: '已驳回',
}
defineProps<{ reviewOnly?: boolean }>()
const route = useRoute()
const status = ref<DishStatus>(
  dishStatuses.find((entry) => entry === route.query.status) ?? 'PENDING',
)
const preview = ref<HTMLDialogElement>()
const pageNumber = ref(1)
const applications = ref<Page<ReviewDish>>()
const selectedId = ref<number>()
const refresh = ref(0)
const isLoading = ref(true)
const isSaving = ref(false)
const loadError = ref('')
const reviewError = ref('')
const notice = ref('')
const reason = ref('')
const hasConflict = ref(false)
const selected = computed(() => applications.value?.items.find(({ id }) => id === selectedId.value))
const reasonLength = computed(() => [...reason.value.trim()].length)
const hasValidReason = computed(() => reasonLength.value > 0 && reasonLength.value <= 500)

function selectDish(id: number | undefined) {
  selectedId.value = id
  reason.value = ''
  reviewError.value = ''
  hasConflict.value = false
}

function selectStatus(value: DishStatus) {
  if (status.value === value) return
  status.value = value
  pageNumber.value = 1
  notice.value = ''
  selectDish(undefined)
}

watch(
  [status, pageNumber, refresh],
  async (_, __, onCleanup) => {
    const controller = new AbortController()
    const { signal } = controller
    onCleanup(() => controller.abort())
    isLoading.value = true
    loadError.value = ''
    try {
      const data = await getReviewDishes(status.value, pageNumber.value, signal)
      if (signal.aborted) return
      if (!data.items.length && pageNumber.value > 1) {
        pageNumber.value -= 1
        return
      }
      applications.value = data
      if (!data.items.some(({ id }) => id === selectedId.value)) selectDish(data.items[0]?.id)
      hasConflict.value = false
    } catch (error) {
      if (!signal.aborted) loadError.value = errorMessage(error)
    } finally {
      if (!signal.aborted) isLoading.value = false
    }
  },
  { immediate: true },
)

function reviewDecision(
  dish: ReviewDish,
  decision: ReviewDecision['decision'],
): ReviewDecision | undefined {
  if (decision === 'REJECT') {
    if (hasValidReason.value)
      return { decision, version: dish.version, reason: reason.value.trim() }
  } else if (window.confirm(`通过「${dish.name}」后将公开展示。确定通过？`)) {
    return { decision, version: dish.version }
  }
}

async function saveReview(decision: ReviewDecision['decision']) {
  const dish = selected.value
  if (!dish || isSaving.value || isLoading.value || hasConflict.value) return
  const body = reviewDecision(dish, decision)
  if (!body) return
  isSaving.value = true
  reviewError.value = ''
  notice.value = ''
  try {
    const result = await reviewDish(dish.id, body)
    notice.value = `「${result.name}」${statusLabels[result.status]}。`
    refresh.value += 1
  } catch (error) {
    reviewError.value = errorMessage(error)
    hasConflict.value = error instanceof ApiError && error.status === 409
  } finally {
    isSaving.value = false
  }
}

async function removeSelected() {
  const dish = selected.value
  if (!dish || isSaving.value || hasConflict.value) return
  const confirmed = window.confirm(
    `永久删除「${dish.name}」？关联的评分、评论、点赞、收藏和抽签记录也会删除。`,
  )
  if (!confirmed) return
  isSaving.value = true
  reviewError.value = ''
  notice.value = ''
  try {
    await deleteManagedDish(dish.id, dish.version)
    notice.value = `已删除「${dish.name}」。`
    refresh.value += 1
  } catch (error) {
    reviewError.value = errorMessage(error)
    hasConflict.value = error instanceof ApiError && [404, 409].includes(error.status)
  } finally {
    isSaving.value = false
  }
}

function reload() {
  reviewError.value = ''
  refresh.value += 1
}
</script>

<template>
  <div class="m01-page">
    <header class="m01-heading">
      <h1>菜品审核</h1>
      <p>审核学生投稿，或编辑和删除已有菜品。</p>
    </header>
    <div class="m01-actions m01-review-tabs" role="group" aria-label="审核状态">
      <button
        v-for="entry in dishStatuses"
        :key="entry"
        type="button"
        :aria-pressed="status === entry"
        :disabled="isSaving"
        @click="selectStatus(entry)"
      >
        {{ statusLabels[entry] }}
      </button>
    </div>
    <p v-if="notice" role="status" class="m01-success">{{ notice }}</p>
    <section v-if="isLoading || loadError || !applications?.items.length" class="m01-card">
      <p v-if="isLoading" role="status">正在读取投稿…</p>
      <div v-else-if="loadError">
        <p role="alert" class="m01-error">{{ loadError }}</p>
        <button type="button" @click="reload">重试列表</button>
      </div>
      <p v-else>暂无{{ statusLabels[status] }}的投稿。</p>
    </section>
    <div v-else class="m01-review-grid">
      <section class="m01-card">
        <div class="m01-section-title">
          <h2>{{ statusLabels[status] }}的投稿</h2>
          <span>{{ applications.total }} 条</span>
        </div>
        <ul class="m01-review-list">
          <li v-for="dish in applications.items" :key="dish.id">
            <button
              type="button"
              :aria-pressed="selectedId === dish.id"
              :disabled="isSaving"
              @click="selectDish(dish.id)"
            >
              <strong>{{ dish.name }}</strong><small
                >{{ dish.cafeteria }} · {{ dish.window }}</small
              >
              <small class="review-byline"
                ><span>{{ dish.ownerNickname }}</span
                ><time v-if="dish.submittedAt" :datetime="dish.submittedAt">{{
                  localTimestamp(dish.submittedAt)
                }}</time
                ><span v-else>投稿时间未记录</span></small
              >
            </button>
          </li>
        </ul>
        <div v-if="applications.total > applications.pageSize" class="m01-actions">
          <button type="button" :disabled="pageNumber === 1 || isSaving" @click="pageNumber -= 1">
            上一页
          </button>
          <span>第 {{ pageNumber }} 页</span>
          <button
            type="button"
            :disabled="pageNumber * applications.pageSize >= applications.total || isSaving"
            @click="pageNumber += 1"
          >
            下一页
          </button>
        </div>
      </section>
      <article v-if="selected" class="m01-card">
        <div class="m01-section-title">
          <h2>{{ selected.name }}</h2>
          <span class="m01-tag">{{ statusLabels[selected.status] }}</span>
        </div>
        <div class="review-summary">
          <button
            v-if="selected.imageUrl"
            type="button"
            class="review-zoom"
            aria-label="放大菜品照片"
            aria-haspopup="dialog"
            @click="preview?.showModal()"
          >
            <DishPhoto
              class="m01-review-photo"
              :src="selected.imageUrl"
              :alt="selected.name"
              eager
            />
          </button>
          <dialog
            ref="preview"
            class="review-preview"
            aria-label="菜品大图"
            @click.self="preview?.close()"
          >
            <button type="button" aria-label="缩小菜品照片" @click="preview?.close()">
              <img v-if="selected.imageUrl" :src="selected.imageUrl" :alt="selected.name" />
            </button>
          </dialog>
          <div>
            <div class="review-meta">
              投稿人 <strong>{{ selected.ownerNickname }}</strong>
            </div>
            <div class="review-meta">
              投稿时间
              <time v-if="selected.submittedAt" :datetime="selected.submittedAt">{{
                localTimestamp(selected.submittedAt)
              }}</time><span v-else>未记录</span>
            </div>
            <p>{{ selected.description || '投稿未附菜品说明。' }}</p>
          </div>
        </div>
        <dl class="m01-review-info">
          <div>
            <dt>窗口</dt>
            <dd>
              {{ selected.cafeteria }} · {{ selected.floor }} ·
              {{ selected.window }}
            </dd>
          </div>
          <div>
            <dt>价格</dt>
            <dd>{{ money(selected.priceFen) }}</dd>
          </div>
          <div>
            <dt>口味</dt>
            <dd>{{ selected.tags.join('、') || '未标注' }}</dd>
          </div>
          <div>
            <dt>版本与更新时间</dt>
            <dd>第 {{ selected.version }} 版 · {{ localTimestamp(selected.updatedAt) }}</dd>
          </div>
          <div v-if="selected.reason">
            <dt>驳回原因</dt>
            <dd>{{ selected.reason }}</dd>
          </div>
        </dl>
        <form
          v-if="selected.status === 'PENDING'"
          class="m01-review-form"
          @submit.prevent="saveReview('REJECT')"
        >
          <label
            >驳回原因<textarea
              v-model="reason"
              rows="3"
              placeholder="填写需要投稿人补充或更正的内容"
              :disabled="isSaving || hasConflict"
            />
          </label>
          <small>{{ reasonLength }} / 500</small>
          <div v-if="!hasConflict" class="m01-actions">
            <button
              class="m01-primary"
              type="button"
              :disabled="isSaving"
              @click="saveReview('APPROVE')"
            >
              通过投稿
            </button>
            <button type="submit" :disabled="!hasValidReason || isSaving">驳回投稿</button>
          </div>
        </form>
        <p v-if="reviewError" role="alert" class="m01-error">{{ reviewError }}</p>
        <button v-if="hasConflict" type="button" @click="reload">刷新审核资料</button>
        <div v-else-if="!reviewOnly" class="m01-actions moderation-tools">
          <RouterLink
            v-if="!isSaving"
            class="button secondary small"
            :to="`/admin/dishes/${selected.id}/edit`"
            >编辑菜品</RouterLink
          >
          <button type="button" :disabled="isSaving" @click="removeSelected">删除菜品</button>
        </div>
      </article>
    </div>
  </div>
</template>
