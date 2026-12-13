import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

const STORAGE_KEY = 'szu-foodie-session'

export const useSessionStore = defineStore('session', () => {
  const stored = localStorage.getItem(STORAGE_KEY)
  const nickname = ref(stored ? JSON.parse(stored).nickname as string : '')
  const role = ref<'STUDENT' | 'ADMIN'>(stored ? JSON.parse(stored).role as 'STUDENT' | 'ADMIN' : 'STUDENT')
  const isLoggedIn = computed(() => Boolean(nickname.value))

  function login(nextNickname: string, nextRole: 'STUDENT' | 'ADMIN' = 'STUDENT') {
    nickname.value = nextNickname.trim()
    role.value = nextRole
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ nickname: nickname.value, role: role.value }))
  }

  function logout() {
    nickname.value = ''
    role.value = 'STUDENT'
    localStorage.removeItem(STORAGE_KEY)
  }

  return { nickname, role, isLoggedIn, login, logout }
})
