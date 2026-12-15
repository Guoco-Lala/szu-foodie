<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { getSubmission, submitDish, uploadImage, type DishDraft } from '../api/catalog'
import { editManagedDish, getManagedDish } from '../api/moderation'
import { ApiError, errorMessage } from '../api/request'
import CafeteriaSelect from '../components/CafeteriaSelect.vue'
import { legacyDishLocation } from '../types/cafeterias'
import type { DishStatus } from '../types/foodie'
import EmptyState from '../components/EmptyState.vue'
import { useSessionStore } from '../stores/session'
import { useSubmissionDrafts, type SubmissionDraftState } from '../stores/submissionDrafts'
const route = useRoute()
const isAdminEdit = route.meta.role === 'ADMIN'
const editId = Number(isAdminEdit ? route.params.id : route.query.edit) || undefined
const drafts = useSubmissionDrafts()
const draftKey = `${useSessionStore().viewer?.id}:${isAdminEdit ? 'admin:' : ''}${editId ?? 'new'}`
const draft = ref<DishDraft>({
  name: '',
  cafeteria: '',
  floor: '',
  window: '',
  priceFen: 0,
  tags: [],
  mealSlots: ['LUNCH', 'DINNER'],
  imageId: 0,
  description: '',
})
const priceYuan = ref<string | number>('')
const tagsText = ref('')
const file = ref<File>()
const previewUrl = ref('')
const imageUrl = computed(
  () => previewUrl.value || (draft.value.imageId ? `/api/v1/images/${draft.value.imageId}` : ''),
)
const backLink = computed(() =>
  isAdminEdit
    ? { path: '/admin/reviews', query: { status: adminStatus.value } }
    : { path: '/profile/submissions' },
)
const error = ref('')
const draftWarning = ref('')
const isSaving = ref(false)
const isLoading = ref(true)
const submitted = ref(false)
const loadError = ref('')
const adminStatus = ref<DishStatus>()

function restoreDraft(saved: SubmissionDraftState) {
  const { cafeteria, window } = saved.draft
  draft.value = cafeteria
    ? { ...saved.draft, ...legacyDishLocation(cafeteria, window) }
    : saved.draft
  priceYuan.value = saved.priceYuan
  tagsText.value = saved.tagsText
  file.value = saved.file
  if (saved.file) previewUrl.value = URL.createObjectURL(saved.file)
}

function previewImage(event: Event) {
  const selected = (event.target as HTMLInputElement).files?.[0]
  if (!selected) return
  if (!['image/jpeg', 'image/png'].includes(selected.type) || selected.size > 10 * 1024 * 1024) {
    error.value = '请选择 10MB 以内的 JPG 或 PNG 图片。'
    return
  }
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
  file.value = selected
  previewUrl.value = URL.createObjectURL(selected)
  error.value = ''
}
async function fetchEditableDish(id: number) {
  if (isAdminEdit) return getManagedDish(id)
  const item = await getSubmission(id)
  if (item.status !== 'REJECTED')
    throw new ApiError(409, 'NOT_EDITABLE', '只有被驳回的投稿可以修改重交。')
  return item
}

async function load() {
  isLoading.value = true
  loadError.value = ''
  if (isAdminEdit && !editId) {
    loadError.value = '请选择有效的菜品。'
    isLoading.value = false
    return
  }
  try {
    const saved = await drafts.read(draftKey).catch(() => undefined)
    if (!editId) {
      if (saved) restoreDraft(saved)
      return
    }
    const item = await fetchEditableDish(editId)
    adminStatus.value = item.status
    if (saved?.draft.version === item.version) {
      restoreDraft(saved)
      return
    }
    draft.value = { ...item, imageId: item.imageId ?? 0 }
    priceYuan.value = (item.priceFen / 100).toFixed(2)
    tagsText.value = item.tags.join('、')
  } catch (cause) {
    loadError.value = errorMessage(cause)
  } finally {
    isLoading.value = false
  }
}
function validateDraft() {
  if (!draft.value.mealSlots.length) return '请至少选择一个供应餐次。'
  if (!isAdminEdit && !file.value && !draft.value.imageId) return '请上传一张菜品照片。'
  return ''
}

async function submit() {
  if (isSaving.value) return
  error.value = validateDraft()
  if (error.value) return
  isSaving.value = true
  error.value = ''
  try {
    if (file.value) {
      draft.value.imageId = (await uploadImage(file.value)).imageId
      file.value = undefined
    }
    const priceFen = Math.round(Number(priceYuan.value) * 100)
    const tags = tagsText.value
      .split(/[,，、]/)
      .map((tag) => tag.trim())
      .filter(Boolean)
    const { name, cafeteria, floor, window, mealSlots, imageId, description, version } = draft.value
    const fields = {
      name,
      cafeteria,
      floor,
      window,
      mealSlots,
      imageId,
      description,
      version,
      priceFen,
      tags,
    }
    if (isAdminEdit && editId) {
      await editManagedDish(editId, { ...fields, imageId: fields.imageId || null })
    } else {
      await submitDish(fields, editId)
    }
    submitted.value = true
    await drafts.remove(draftKey).catch(() => undefined)
  } catch (cause) {
    error.value = errorMessage(cause)
  } finally {
    isSaving.value = false
  }
}
onMounted(load)
watch(
  [draft, priceYuan, tagsText, file],
  () => {
    if (isLoading.value || submitted.value || loadError.value) return
    const snapshot = {
      draft: { ...draft.value, mealSlots: [...draft.value.mealSlots], tags: [...draft.value.tags] },
      priceYuan: priceYuan.value,
      tagsText: tagsText.value,
      file: file.value,
    }
    void drafts.save(draftKey, snapshot).catch(() => {
      draftWarning.value = '浏览器无法保存这份草稿，刷新前请先提交。'
    })
  },
  { deep: true, flush: 'sync' },
)
onBeforeUnmount(() => {
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
})
</script>
<template>
  <div class="page-shell">
    <section class="page-hero compact">
      <div class="container page-hero-inner">
        <h1>{{ isAdminEdit ? '编辑菜品' : editId ? '修改这道好菜' : '投稿一道好菜' }}</h1>
        <p v-if="!isAdminEdit">你的一次分享，可能会成为同学下一餐的答案。</p>
      </div>
    </section>
    <section class="section container publish-layout">
      <div v-if="submitted" class="success-panel">
        <span>✓</span>
        <h2>{{ isAdminEdit ? '菜品已更新。' : '投稿已送达。' }}</h2>
        <p v-if="!isAdminEdit">审核通过后，它会出现在公开目录和适合餐次的抽签候选里。</p>
        <RouterLink class="button primary" :to="backLink">{{
          isAdminEdit ? '返回菜品审核' : '查看我的投稿'
        }}</RouterLink>
      </div>
      <div v-else-if="isLoading" role="status">正在恢复投稿信息…</div>
      <EmptyState
        v-else-if="loadError"
        title="投稿信息加载失败"
        :description="loadError"
        @retry="load"
      />
      <form v-else class="publish-form" @submit.prevent="submit">
        <fieldset :disabled="isSaving">
          <div class="form-heading">
            <h2>填写菜品信息</h2>
            <span>请核对位置、餐次与照片</span>
          </div>
          <div class="form-grid">
            <label
              >菜品名称 *<input
                v-model="draft.name"
                type="text"
                required
                maxlength="60"
                placeholder="例如：港式滑蛋饭" /></label
            ><label
              >所在食堂 *<CafeteriaSelect
                v-model="draft.cafeteria"
                placeholder="请选择食堂"
                required /></label
            ><label
              >楼层 *<input
                v-model="draft.floor"
                type="text"
                required
                maxlength="60"
                placeholder="例如：1 层" /></label
            ><label
              >窗口 *<input
                v-model="draft.window"
                type="text"
                required
                maxlength="60"
                placeholder="例如：8 号窗口" /></label
            ><label
              >价格（元） *<input
                v-model="priceYuan"
                type="number"
                required
                min="0"
                max="10000"
                step="0.01"
                placeholder="18.00" /></label
            ><label class="wide"
              >标签<input v-model="tagsText" type="text" maxlength="200" placeholder="清淡、微辣"
            /></label>
            <div class="wide meal-options">
              <span>供应餐次 *</span
              ><label><input v-model="draft.mealSlots" type="checkbox" value="LUNCH" />午餐</label
              ><label><input v-model="draft.mealSlots" type="checkbox" value="DINNER" />晚餐</label>
            </div>
            <label class="wide"
              >菜品介绍 *<textarea
                v-model="draft.description"
                required
                maxlength="1000"
                rows="4"
                placeholder="说说它为什么值得被发现…"
              ></textarea></label
            ><label class="wide upload-label"
              >菜品照片{{ isAdminEdit ? '' : ' *' }}
              <div class="upload-box">
                <img v-if="imageUrl" :src="imageUrl" alt="待上传菜品预览" /><span v-else
                  >＋<small>点击上传图片<br />JPG / PNG，10MB 以内</small></span
                ><input
                  type="file"
                  aria-label="菜品照片"
                  accept="image/png,image/jpeg"
                  @change="previewImage"
                /></div
            ></label>
          </div>
        </fieldset>
        <p v-if="error" class="form-error" role="alert">{{ error }}</p>
        <p v-if="draftWarning" role="status">{{ draftWarning }}</p>
        <div class="form-actions">
          <RouterLink class="button secondary" to="/profile/submissions">返回投稿记录</RouterLink
          ><button class="button primary" type="submit" :disabled="isSaving">
            {{
              isSaving
                ? '正在提交…'
                : isAdminEdit
                  ? '保存修改'
                  : editId
                    ? '重新提交审核'
                    : '提交审核'
            }}
            <span>↗</span>
          </button>
        </div>
      </form>
      <aside v-if="!isAdminEdit" class="publish-aside">
        <h3>分享之前</h3>
        <p class="aside-tip">
          使用你有权上传的照片，写清食堂、楼层和窗口。菜名和完整位置共同用于重复检测。
        </p>
        <p class="aside-tip">
          投稿被驳回时，按理由修改后重新提交。失败会保留当前输入和已上传照片。
        </p>
      </aside>
    </section>
  </div>
</template>
