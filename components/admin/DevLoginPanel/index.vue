<script setup lang="ts">
const emit = defineEmits<{
  (e: 'autofill'): void;
}>();
</script>

<template>
  <div class="mt-6 p-4 rounded-[var(--cms-radius-nav)] bg-[var(--cms-cyan-bg)] border border-[var(--cms-cyan-border)] text-left space-y-3">
    <div class="flex items-center justify-between gap-2">
      <AdminUiCmsBadge tone="cyan" dot>
        Local development
      </AdminUiCmsBadge>
      <span class="text-[12px] leading-[16px] font-medium text-[var(--cms-cyan-fg)]">Browser storage</span>
    </div>

    <p class="cms-supporting-text">
      No Supabase credentials required while developing locally. Demo credentials are
      <code class="px-1.5 py-0.5 rounded bg-[var(--cms-code-bg)] text-[var(--cms-text-primary)] font-mono text-[12px]">admin</code> /
      <code class="px-1.5 py-0.5 rounded bg-[var(--cms-code-bg)] text-[var(--cms-text-primary)] font-mono text-[12px]">admin</code>.
    </p>

    <button
      type="button"
      class="cms-btn cms-btn-secondary w-full"
      @click="emit('autofill')"
    >
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4 text-[var(--cms-primary-text)]" aria-hidden="true">
        <path stroke-linecap="round" stroke-linejoin="round" d="M15.75 5.25a3 3 0 0 1 3 3m3 0a6 6 0 0 1-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1 1 21.75 8.25Z" />
      </svg>
      <span>Autofill demo credentials</span>
    </button>
  </div>
</template>
