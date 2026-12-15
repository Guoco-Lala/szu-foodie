<script setup lang="ts">
import { computed } from 'vue'
import { cafeterias } from '../types/foodie'

const props = defineProps<{ options?: string[]; placeholder: string; required?: boolean }>()
const model = defineModel<string>({ required: true })
const choices = computed(() => {
  const extra = [...(props.options ?? []), model.value].filter(Boolean)
  return [...new Set([...cafeterias, ...extra])]
})
</script>

<template>
  <select v-model="model" :required="required">
    <option value="" :disabled="required">{{ placeholder }}</option>
    <option v-for="name in choices" :key="name" :value="name">{{ name }}</option>
  </select>
</template>
