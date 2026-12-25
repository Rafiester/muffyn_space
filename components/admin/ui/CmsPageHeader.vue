<script setup lang="ts">
defineProps<{
  title: string;
  description?: string;
}>();
</script>

<template>
  <div class="cms-heading flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 mb-6">
    <div class="min-w-0">
      <div class="flex flex-wrap items-center gap-2.5">
        <h1 class="cms-page-title">
          {{ title }}
        </h1>
        <slot name="badge" />
      </div>
      <p v-if="description" class="cms-body-text mt-1">
        {{ description }}
      </p>
    </div>

    <div v-if="$slots.actions" class="flex flex-wrap items-center gap-2 shrink-0">
      <slot name="actions" />
    </div>
  </div>
</template>
