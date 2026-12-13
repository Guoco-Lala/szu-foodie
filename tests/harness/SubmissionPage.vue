<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { z } from 'zod'
import { errorMessage, request } from '../../src/api/request'
import { pageSchema } from '../../src/api/schemas'

const versionedDish = z.object({ id: z.number(), status: z.string(), version: z.number() })
const submission = ref<z.infer<typeof versionedDish>>()
const reason = ref('')
const window = ref('')
const error = ref('')
const busy = ref(false)
onMounted(async () => {
  try {
    const data = await request(
      '/me/submissions',
      pageSchema(
        versionedDish.extend({
          reason: z.string().nullable(),
          window: z.string(),
        }),
      ),
    )
    const dish = data.items[0]
    if (!dish) return
    submission.value = dish
    reason.value = dish.reason ?? ''
    window.value = dish.window
  } catch (cause) {
    error.value = errorMessage(cause)
  }
})

async function resubmit() {
  if (busy.value || !window.value.trim()) return
  busy.value = true
  error.value = ''
  try {
    submission.value = await request('/fixture/resubmit', versionedDish, {
      method: 'PUT',
      body: { window: window.value },
    })
    reason.value = ''
  } catch (cause) {
    error.value = errorMessage(cause)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <main class="m01-page">
    <h1>投稿重交测试</h1>
    <section class="m01-card">
      <p v-if="reason">{{ reason }}</p>
      <p v-if="error" class="m01-error" role="alert">{{ error }}</p>
      <p v-if="submission?.status === 'PENDING'" role="status">
        已提交第 {{ submission.version }} 版
      </p>
      <form
        v-else-if="submission?.status === 'REJECTED'"
        class="m01-stack"
        @submit.prevent="resubmit"
      >
        <label>投稿窗口<input v-model="window" :disabled="busy" /></label>
        <button type="submit" :disabled="busy || !window.trim()">重交测试投稿</button>
      </form>
    </section>
  </main>
</template>
