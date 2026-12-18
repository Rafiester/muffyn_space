<script setup lang="ts">
// Nuxt 3 entry configuration (route pages own their document title, description, and social metadata)
useHead({
  htmlAttrs: {
    lang: 'en',
    class: 'h-full antialiased'
  },
  bodyAttrs: {
    class: 'min-h-full flex flex-col'
  }
});
</script>

<template>
  <NuxtPage />
</template>
