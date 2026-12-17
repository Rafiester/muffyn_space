<script setup lang="ts">
const emit = defineEmits<{
  (e: 'autofill'): void;
}>();
</script>

<template>
  <div class="mt-8 pt-6 border-t border-white/[0.04] text-center flex flex-col items-center gap-2">
    <button
      type="button"
      class="px-3 py-1.5 bg-white/[0.02] hover:bg-white/[0.06] border border-white/[0.06] hover:border-white/[0.1] text-slate-300 rounded-xl text-[10px] font-bold transition-all flex items-center gap-1.5"
      @click="emit('autofill')"
    >
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" class="w-3.5 h-3.5 text-[#e8736e]">
        <path stroke-linecap="round" stroke-linejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z" />
      </svg>
      <span>Autofill Demo Admin</span>
    </button>
    <span class="text-[9px] text-slate-500 font-medium">
      Local dev credentials: username <b>admin</b> / password <b>admin</b>
    </span>
  </div>
</template>
