<script setup lang="ts">
withDefaults(
  defineProps<{
    src?: string | null
    alt?: string
    eager?: boolean
    placeholder?: boolean
  }>(),
  { alt: '', placeholder: true },
)
</script>

<template>
  <div class="dish-photo">
    <img v-if="src" :src="src" :alt="alt" :loading="eager ? 'eager' : 'lazy'" />
    <span v-else-if="placeholder" aria-hidden="true">食</span>
  </div>
</template>

<style scoped>
.dish-photo {
  display: grid;
  place-items: center;
  position: relative;
  width: var(--dish-photo-width, 100%);
  min-width: 0;
  aspect-ratio: 1;
  background: transparent;
}
.dish-photo img {
  display: block;
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  object-fit: contain;
}
.dish-photo span {
  color: var(--ink-soft, #486581);
  font: 1.25rem serif;
}
</style>
