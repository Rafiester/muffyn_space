<script setup lang="ts">
import { computed } from 'vue';

export type CmsBadgeTone =
  | 'blue'
  | 'lavender'
  | 'mint'
  | 'peach'
  | 'yellow'
  | 'rose'
  | 'cyan'
  | 'neutral';

const { tone = 'neutral', dot = false } = defineProps<{
  tone?: CmsBadgeTone;
  dot?: boolean;
}>();

const toneClasses = computed(() => {
  switch (tone) {
    case 'blue':
      return 'bg-[var(--cms-blue-bg)] text-[var(--cms-blue-fg)] border-[var(--cms-blue-border)]';
    case 'lavender':
      return 'bg-[var(--cms-lavender-bg)] text-[var(--cms-lavender-fg)] border-[var(--cms-lavender-border)]';
    case 'mint':
      return 'bg-[var(--cms-mint-bg)] text-[var(--cms-mint-fg)] border-[var(--cms-mint-border)]';
    case 'peach':
      return 'bg-[var(--cms-peach-bg)] text-[var(--cms-peach-fg)] border-[var(--cms-peach-border)]';
    case 'yellow':
      return 'bg-[var(--cms-yellow-bg)] text-[var(--cms-yellow-fg)] border-[var(--cms-yellow-border)]';
    case 'rose':
      return 'bg-[var(--cms-rose-bg)] text-[var(--cms-rose-fg)] border-[var(--cms-rose-border)]';
    case 'cyan':
      return 'bg-[var(--cms-cyan-bg)] text-[var(--cms-cyan-fg)] border-[var(--cms-cyan-border)]';
    default:
      return 'bg-[var(--cms-surface-subtle)] text-[var(--cms-text-secondary)] border-[var(--cms-border-subtle)]';
  }
});
</script>

<template>
  <span
    :class="[
      'inline-flex items-center gap-1.5 px-2 py-0.5 text-[12px] leading-[16px] font-medium border rounded-[var(--cms-radius-badge)] whitespace-nowrap',
      toneClasses
    ]"
  >
    <span
      v-if="dot"
      aria-hidden="true"
      class="w-1.5 h-1.5 rounded-full bg-current opacity-85 shrink-0"
    />
    <slot />
  </span>
</template>
