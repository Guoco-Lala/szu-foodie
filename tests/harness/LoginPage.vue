<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { errorMessage } from '../../src/api/request'
import { useTodayMeals } from '../../src/features/draw/todayMeals'
import { login, viewer } from './session'

const route = useRoute()
const router = useRouter()
const records = useTodayMeals()
const isLoading = ref(false)
const error = ref('')
const profiles = ['学生甲', '学生乙', '学生丙', '学生丁', '学生戊', '管理员']

async function signIn(id: number) {
  if (isLoading.value) return
  isLoading.value = true
  error.value = ''
  try {
    records.reset()
    await login(id)
    const next = route.query.next
    const home = viewer.value?.role === 'ADMIN' ? '/admin/reviews' : '/today'
    const returnPath = typeof next === 'string' && next.startsWith('/') && !next.startsWith('//')
    await router.replace(returnPath ? next : home)
  } catch (cause) {
    error.value = errorMessage(cause)
  } finally {
    isLoading.value = false
  }
}
</script>

<template>
  <main class="m01-page">
    <header class="m01-heading">
      <h1>演示身份</h1>
      <p>选择虚构账号，进入 M01 本地验证环境。</p>
    </header>
    <section class="m01-card m01-stack">
      <p v-if="error" class="m01-error" role="alert">{{ error }}</p>
      <div class="m01-actions">
        <button
          v-for="(name, index) in profiles"
          :key="name"
          type="button"
          :disabled="isLoading"
          @click="signIn(index + 1)"
        >
          {{ name }}
        </button>
      </div>
    </section>
  </main>
</template>
