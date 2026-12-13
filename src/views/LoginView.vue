<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useSessionStore } from '../stores/session'

const route = useRoute()
const router = useRouter()
const session = useSessionStore()
const nickname = ref('')
const isRegister = ref(false)
const error = ref('')

function submit() {
  if (nickname.value.trim().length < 2) { error.value = '请输入至少 2 个字符的昵称'; return }
  session.login(nickname.value)
  router.push(typeof route.query.redirect === 'string' ? route.query.redirect : '/profile')
}
</script>

<template>
  <div class="auth-page"><div class="auth-art"><div class="auth-art-copy"><span class="footer-logo">食</span><p>这一餐，<br />从一个好选择开始。</p></div></div><div class="auth-form-wrap"><div class="auth-form"><RouterLink class="back-link" to="/">← 返回首页</RouterLink><p class="eyebrow">WELCOME TO SZU FOODIE</p><h1>{{ isRegister ? '创建你的食光账号' : '欢迎回来' }}</h1><p class="auth-lead">{{ isRegister ? '留下一个昵称，就可以收藏和投稿。' : '登录后查看你的收藏、投稿和今日餐单。' }}</p><form @submit.prevent="submit"><label>昵称<input v-model="nickname" type="text" placeholder="例如：小陈同学" autocomplete="nickname" /></label><p v-if="error" class="form-error">{{ error }}</p><button class="button primary full" type="submit">{{ isRegister ? '创建账号' : '登录' }} <span>↗</span></button></form><button class="switch-auth" type="button" @click="isRegister = !isRegister">{{ isRegister ? '已经有账号？去登录' : '第一次来？创建账号' }}</button><p class="demo-note">演示环境无需密码，昵称会保存在本机。</p></div></div></div>
</template>
