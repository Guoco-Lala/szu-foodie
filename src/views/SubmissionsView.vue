<script setup lang="ts">
import { ref } from 'vue'
import { submissions } from '../data/dishes'
const items = ref(submissions.map((item) => ({ ...item })))
function resubmit(id: number) { const item = items.value.find((submission) => submission.id === id); if (item) { item.status = 'PENDING'; item.reason = undefined; item.updatedAt = '2026-12-13 11:28' } }
</script>

<template>
  <div class="page-shell"><section class="page-hero compact"><div class="container page-hero-inner"><p class="eyebrow">MY CONTRIBUTIONS</p><h1>我的投稿</h1><p>把校园里的好味道，交给更多人发现。</p></div></section><section class="section container submissions-content"><div class="section-heading"><div><p class="eyebrow">{{ items.length }} SUBMISSIONS</p><h2>投稿记录</h2></div><RouterLink class="button primary" to="/publish">新增投稿 <span>↗</span></RouterLink></div><div class="submission-list"><article v-for="item in items" :key="item.id" class="submission-item"><img :src="item.image" :alt="item.name" /><div class="submission-info"><div class="submission-title"><h3>{{ item.name }}</h3><span class="status" :class="item.status.toLowerCase()">{{ item.status === 'PENDING' ? '审核中' : item.status === 'REJECTED' ? '需修改' : '已通过' }}</span></div><p>{{ item.cafeteria }} · ¥{{ (item.priceFen / 100).toFixed(1) }} · {{ item.tags.join(' / ') }}</p><small>最近更新 {{ item.updatedAt }}</small><p v-if="item.reason" class="submission-reason">审核建议：{{ item.reason }}</p></div><button v-if="item.status === 'REJECTED'" class="button secondary small" type="button" @click="resubmit(item.id)">修改并重交</button><span v-else class="submission-arrow">→</span></article></div></section></div>
</template>
