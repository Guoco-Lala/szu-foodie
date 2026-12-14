<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { getSubmission, submitDish, uploadImage, type DishDraft } from '../api/catalog'
import { errorMessage } from '../api/request'
import EmptyState from '../components/EmptyState.vue'
import { useSessionStore } from '../stores/session'
import { useSubmissionDrafts } from '../stores/submissionDrafts'
const route = useRoute()
const editId = route.query.edit ? Number(route.query.edit) : undefined
const drafts = useSubmissionDrafts()
const draftKey = `${useSessionStore().viewer?.id}:${editId ?? 'new'}`
const saved = drafts.read(draftKey)
const draft = ref<DishDraft>({
  name: '',
  campus: '粤海',
  cafeteria: '',
  floor: '',
  window: '',
  priceFen: 0,
  tags: [],
  mealSlots: ['LUNCH', 'DINNER'],
  imageId: 0,
  description: '',
})
const priceYuan = ref('')
const tagsText = ref('')
const imageUrl = ref('')
const file = ref<File>()
const error = ref('')
const isSaving = ref(false)
const isLoading = ref(Boolean(editId))
const submitted = ref(false)
const loadError = ref('')
let previewUrl = ''
if (saved) {
  draft.value = saved.draft
  priceYuan.value = saved.priceYuan
  tagsText.value = saved.tagsText
  file.value = saved.file
  imageUrl.value = saved.imageUrl
  if (saved.file) {
    previewUrl = URL.createObjectURL(saved.file)
    imageUrl.value = previewUrl
  }
  isLoading.value = false
}
function previewImage(event: Event) {
  const selected = (event.target as HTMLInputElement).files?.[0]
  if (!selected) return
  if (!['image/jpeg', 'image/png'].includes(selected.type) || selected.size > 10 * 1024 * 1024) {
    error.value = '请选择 10MB 以内的 JPG 或 PNG 图片。'
    return
  }
  if (previewUrl) URL.revokeObjectURL(previewUrl)
  file.value = selected
  previewUrl = URL.createObjectURL(selected)
  imageUrl.value = previewUrl
  error.value = ''
}
async function load() {
  if (!editId) return
  isLoading.value = true
  loadError.value = ''
  try {
    const item = await getSubmission(editId)
    if (item.status !== 'REJECTED') {
      loadError.value = '只有被驳回的投稿可以修改重交。'
      return
    }
    draft.value = { ...item, imageId: item.imageId ?? 0 }
    priceYuan.value = (item.priceFen / 100).toFixed(2)
    tagsText.value = item.tags.join('、')
    imageUrl.value = item.imageUrl ?? ''
  } catch (cause) {
    loadError.value = errorMessage(cause)
  } finally {
    isLoading.value = false
  }
}
async function submit() {
  if (isSaving.value) return
  if (!draft.value.mealSlots.length) {
    error.value = '请至少选择一个供应餐次。'
    return
  }
  if (!file.value && !draft.value.imageId) {
    error.value = '请上传一张菜品照片。'
    return
  }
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
    await submitDish({ ...draft.value, priceFen, tags }, editId)
    submitted.value = true
  } catch (cause) {
    error.value = errorMessage(cause)
  } finally {
    isSaving.value = false
  }
}
onMounted(() => {
  if (!saved) void load()
})
onBeforeUnmount(() => {
  if (submitted.value) drafts.remove(draftKey)
  else if (
    !isLoading.value &&
    !loadError.value &&
    (useSessionStore().viewer || route.path === '/login')
  )
    drafts.save(draftKey, {
      draft: { ...draft.value },
      priceYuan: priceYuan.value,
      tagsText: tagsText.value,
      imageUrl: draft.value.imageId ? `/api/v1/images/${draft.value.imageId}` : '',
      file: file.value,
    })
  if (previewUrl) URL.revokeObjectURL(previewUrl)
})
</script>
<template>
  <div class="page-shell">
    <section class="page-hero compact">
      <div class="container page-hero-inner">
        <h1>{{ editId ? '修改这道好菜' : '投稿一道好菜' }}</h1>
        <p>你的一次分享，可能会成为同学下一餐的答案。</p>
      </div>
    </section>
    <section class="section container publish-layout">
      <div v-if="submitted" class="success-panel">
        <span>✓</span>
        <h2>投稿已送达。</h2>
        <p>审核通过后，它会出现在公开目录和适合餐次的抽签候选里。</p>
        <RouterLink class="button primary" to="/profile/submissions">查看我的投稿</RouterLink>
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
              >校区 *<input v-model="draft.campus" type="text" required maxlength="60" /></label
            ><label
              >所在食堂 *<input
                v-model="draft.cafeteria"
                type="text"
                required
                maxlength="60"
                placeholder="例如：示例一食堂" /></label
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
              >菜品照片 *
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
        <div class="form-actions">
          <RouterLink class="button secondary" to="/profile/submissions">返回投稿记录</RouterLink
          ><button class="button primary" type="submit" :disabled="isSaving">
            {{ isSaving ? '正在提交…' : editId ? '重新提交审核' : '提交审核' }} <span>↗</span>
          </button>
        </div>
      </form>
      <aside class="publish-aside">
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
