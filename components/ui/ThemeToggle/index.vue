<script setup lang="ts">
import { themeOptions } from '../../../lib/themeCatalog';
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue';
import type { ThemeId } from '../../../types/cms';

defineProps<{
  currentTheme: ThemeId;
  accentColor?: string;
  electricAccentColor?: string;
}>();

const emit = defineEmits<{
  (e: 'themeChange', theme: ThemeId): void;
}>();

const isOpen = ref(false);
const switcherRef = useTemplateRef<HTMLElement>('switcher');

const toggleOpen = () => {
  isOpen.value = !isOpen.value;
};

const selectTheme = (t: ThemeId) => {
  emit('themeChange', t);
  isOpen.value = false;
};

const handleOutsidePointerDown = (event: PointerEvent) => {
  if (!isOpen.value) return;
  const target = event.target as Node | null;
  if (target && switcherRef.value?.contains(target)) return;
  isOpen.value = false;
};

onMounted(() => {
  document.addEventListener('pointerdown', handleOutsidePointerDown, true);
});

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', handleOutsidePointerDown, true);
});

const icons: Record<ThemeId, string> = {
  'clean-light': 'M3 3h18v7H3zM3 14h7v7H3zM14 14h7v7h-7z',
  'pitch-dark': 'M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z',
  retro: 'M3 3h18v18H3zM7 8h10M12 8v9',
  fluent: 'M12 2Q4 11 4 14a8 8 0 0 0 16 0Q20 11 12 2ZM8 14q0 3 3 4',
  solarized: 'M5 3h15v18H5zM3 7h4M3 12h4M3 17h4M11 8h5',
  electric: 'M13 2L3 14h9l-1 8 10-12h-9l1-8z',
};
</script>

<script lang="ts">
export default {
  inheritAttrs: false
}
</script>

<template>
  <div
    ref="switcher"
    @keydown.esc="isOpen = false"
    class="theme-switcher fixed bottom-6 right-6 z-[9999] flex flex-col items-end gap-3"
  >
    
    <!-- Expanded panel -->
    <Transition
      enter-active-class="transition-all duration-300 ease-out"
      enter-from-class="opacity-0 translate-y-4 scale-95"
      enter-to-class="opacity-100 translate-y-0 scale-100"
      leave-active-class="transition-all duration-200 ease-in"
      leave-from-class="opacity-100 translate-y-0 scale-100"
      leave-to-class="opacity-0 translate-y-4 scale-95"
    >
      <div 
        v-if="isOpen"
        :class="[
          'relative z-10 pointer-events-auto flex flex-col gap-1 p-2 min-w-[180px] max-h-[70dvh] overflow-y-auto transition-all duration-300',
          currentTheme === 'retro'
            ? 'bg-[#f5f5f3] border border-black'
            : currentTheme === 'fluent'
              ? 'bg-[#081433]/90 border border-white/30 shadow-[0_8px_32px_0_rgba(0,0,0,0.3)] rounded-2xl backdrop-blur-xl'
              : currentTheme === 'pitch-dark'
                ? 'bg-[#0a0a0a] border border-[#222222] shadow-[0_4px_20px_rgba(255,255,255,0.05)] rounded-2xl'
                : currentTheme === 'solarized'
                  ? 'bg-[#fffdf4] border border-[#bccbb5] shadow-lg rounded-lg'
                  : currentTheme === 'electric'
                    ? 'bg-zinc-950 border rounded-2xl theme-electric-panel'
                    : 'bg-white/95 border border-slate-200 shadow-2xl rounded-2xl backdrop-blur-xl'
        ]"
      >
        <span 
          :class="[
            'text-[9px] font-bold uppercase tracking-widest px-2.5 pt-1.5 pb-1 select-none',
            'text-[var(--text-body)]'
          ]"
        >
          Select theme
        </span>

        <button
          v-for="opt in themeOptions"
          :key="opt.id"
          type="button"
          :aria-pressed="currentTheme === opt.id"
          @click="selectTheme(opt.id)"
          :class="[
            'flex items-center gap-2.5 px-3 py-2 text-xs font-semibold select-none transition-all duration-150 w-full text-left',
            currentTheme === opt.id
              ? (currentTheme === 'retro'
                  ? 'theme-retro-btn-active font-bold border-2 border-black'
                  : currentTheme === 'electric'
                    ? 'theme-electric-btn-active border rounded-xl'
                    : currentTheme === 'solarized'
                      ? 'theme-accent-btn-active border rounded-md'
                      : 'theme-accent-btn-active border rounded-xl')
              : (currentTheme === 'retro'
                  ? 'hover:bg-black/10 text-black font-medium'
                  : currentTheme === 'fluent'
                    ? 'hover:bg-white/10 text-white/75 hover:text-white rounded-xl'
                    : currentTheme === 'solarized'
                      ? 'hover:bg-[#e5eddf] text-[#183426] rounded-md'
                      : currentTheme === 'electric'
                        ? 'theme-electric-btn-hover text-zinc-300 rounded-xl'
                        : currentTheme === 'pitch-dark'
                          ? 'hover:bg-white/10 text-zinc-400 hover:text-white rounded-xl'
                          : 'hover:bg-slate-100 text-slate-600 hover:text-slate-950 rounded-xl')
          ]"
        >
          <svg 
            xmlns="http://www.w3.org/2000/svg" 
            width="16" height="16" 
            viewBox="0 0 24 24" 
            fill="none" 
            stroke="currentColor" 
            stroke-width="2" 
            stroke-linecap="round" 
            stroke-linejoin="round" 
            class="w-4 h-4 flex-shrink-0"
          >
            <path :d="icons[opt.id]" />
          </svg>
          <span :class="currentTheme === 'retro' ? 'font-bold' : 'font-sans'">{{ opt.name }}</span>
        </button>
      </div>
    </Transition>

    <!-- Trigger Button -->
    <button
      type="button"
      @click="toggleOpen"
      :aria-expanded="isOpen"
      aria-label="Toggle theme selector panel"
      :class="[
        'w-12 h-12 flex items-center justify-center transition-all duration-300 group',
        currentTheme === 'retro'
          ? 'theme-retro-trigger border border-black'
          : currentTheme === 'fluent'
            ? 'backdrop-blur-md rounded-full hover:scale-105'
            : currentTheme === 'solarized'
              ? 'theme-accent-trigger rounded-md hover:scale-105'
              : currentTheme === 'electric'
                ? 'bg-zinc-950 border rounded-full hover:scale-110 theme-electric-trigger'
                : 'theme-accent-trigger rounded-full shadow-lg hover:scale-110'
      ]"
    >
      <svg 
        xmlns="http://www.w3.org/2000/svg" 
        width="20" height="20" 
        viewBox="0 0 24 24" 
        fill="none" 
        stroke="currentColor" 
        stroke-width="2" 
        stroke-linecap="round" 
        stroke-linejoin="round"
        :class="[
          'transition-transform duration-300',
          isOpen ? 'rotate-[-30deg]' : 'rotate-0'
        ]"
      >
        <path d="M18.37 2.63 14 7l-1.59-1.59a2 2 0 0 0-2.82 0L8 7l9 9 1.59-1.59a2 2 0 0 0 0-2.82L17 10l4.37-4.37a2.12 2.12 0 1 0-3-3Z"/>
        <path d="M9 8c-2 3-4 3.5-7 4l8 10c2-1 6-5 6-7"/>
        <path d="M14.5 17.5 4.5 15"/>
      </svg>
    </button>
  </div>
</template>

<style scoped>
.theme-accent-btn-active {
  background-color: var(--accent-subtle);
  color: var(--accent-text);
  border-color: var(--accent-border);
}
.theme-accent-trigger {
  background-color: var(--accent-base);
  color: var(--accent-on-solid);
  border: 1.5px solid var(--accent-solid-border);
}
.theme-accent-trigger:hover {
  background-color: var(--accent-hover);
}
.theme-retro-btn-active,
.theme-retro-trigger {
  background-color: var(--accent-base);
  color: var(--accent-on-solid);
}
.theme-electric-panel {
  border-color: var(--accent-focus, #63B7B7) !important;
  box-shadow: 0 0 15px var(--accent-glow, rgba(99, 183, 183, 0.25)) !important;
}
.theme-electric-btn-active {
  background-color: var(--accent-subtle, rgba(99, 183, 183, 0.2)) !important;
  color: var(--accent-text, #63B7B7) !important;
  border-color: var(--accent-border, rgba(99, 183, 183, 0.35)) !important;
}
.theme-electric-btn-hover:hover {
  background-color: var(--accent-subtle, rgba(99, 183, 183, 0.12)) !important;
  color: var(--accent-text, #63B7B7) !important;
}
.theme-electric-trigger {
  border-color: var(--accent-focus, #63B7B7) !important;
  color: var(--accent-text, #63B7B7) !important;
  box-shadow: 0 0 15px var(--accent-glow, rgba(99, 183, 183, 0.25)) !important;
}
.theme-electric-trigger:hover {
  box-shadow: 0 0 24px var(--accent-glow, rgba(99, 183, 183, 0.45)) !important;
}
</style>
