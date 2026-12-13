<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { submissions } from '../data/dishes'

const router = useRouter()
const name = ref('')
const cafeteria = ref('荔山餐厅')
const price = ref('')
const tags = ref('')
const description = ref('')
const image = ref('')
const error = ref('')
const submitted = ref(false)

function previewImage(event: Event) { const file = (event.target as HTMLInputElement).files?.[0]; if (file) image.value = URL.createObjectURL(file) }
function submit() {
  if (!name.value.trim() || !price.value || !description.value.trim()) { error.value = '请补充菜名、价格和一句介绍'; return }
  const duplicate = submissions.some((item) => item.name.trim() === name.value.trim() && item.cafeteria === cafeteria.value)
  if (duplicate) { error.value = '这道菜已经在你的投稿记录里，请检查是否重复提交'; return }
  submitted.value = true
}
</script>

<template>
  <div class="page-shell"><section class="page-hero compact"><div class="container page-hero-inner"><p class="eyebrow">SHARE A DISH</p><h1>投稿一道好菜</h1><p>你的一次分享，可能会成为同学下一餐的答案。</p></div></section><section class="section container publish-layout"><div v-if="submitted" class="success-panel"><span>✓</span><p class="eyebrow">SUBMITTED</p><h2>投稿已送达。</h2><p>我们会在审核后通知你。审核通过后，它会出现在公开菜品目录里。</p><div><RouterLink class="button primary" to="/profile/submissions">查看我的投稿</RouterLink><button class="button secondary" type="button" @click="router.push('/explore')">先去逛逛</button></div></div><form v-else class="publish-form" @submit.prevent="submit"><div class="form-heading"><div><p class="eyebrow">DISH DETAILS</p><h2>填写菜品信息</h2></div><span>所有带 * 的字段都需要填写</span></div><div class="form-grid"><label>菜品名称 *<input v-model="name" type="text" placeholder="例如：港式滑蛋饭" /></label><label>所在食堂 *<select v-model="cafeteria"><option>荔山餐厅</option><option>风味餐厅</option><option>南区餐厅</option></select></label><label>价格（元） *<input v-model="price" type="number" min="0" step="0.5" placeholder="18.0" /></label><label>标签<input v-model="tags" type="text" placeholder="荤食、米饭、招牌" /></label><label class="wide">一句话介绍 *<textarea v-model="description" rows="4" placeholder="说说它为什么值得被发现…"></textarea></label><label class="wide upload-label">菜品照片<div class="upload-box"><img v-if="image" :src="image" alt="待上传菜品预览" /><span v-else>＋<small>点击上传图片<br />支持 JPG / PNG，10MB 以内</small></span><input type="file" accept="image/png,image/jpeg" @change="previewImage" /></div></label></div><p v-if="error" class="form-error">{{ error }}</p><div class="form-actions"><RouterLink class="button secondary" to="/profile">取消</RouterLink><button class="button primary" type="submit">提交审核 <span>↗</span></button></div></form><aside class="publish-aside"><p class="eyebrow">HOW IT WORKS</p><h3>三步，让好菜被看见</h3><ol><li><strong>01</strong><span>补充菜品信息和照片</span></li><li><strong>02</strong><span>审核员核对位置与内容</span></li><li><strong>03</strong><span>通过后出现在公开目录</span></li></ol><p class="aside-tip">投稿被驳回时，你可以保留原内容，按理由修改后重新提交。</p></aside></section></div>
</template>
