<script setup lang="ts">
defineProps<{ title: string; description: string }>()
defineEmits<{ retry: [] }>()
</script>

<template>
  <div class="empty-state">
    <span class="empty-icon">⌁</span>
    <h3>{{ title }}</h3>
    <p>{{ description }}</p>
    <button class="button secondary" type="button" @click="$emit('retry')">重新尝试</button>
  </div>
</template>
