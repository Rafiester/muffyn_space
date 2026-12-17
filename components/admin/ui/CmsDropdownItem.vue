<script setup lang="ts">
import { inject } from 'vue';
import { CMS_DROPDOWN_KEY } from '../../../lib/cmsOverlay';

const {
  label = '',
  description = '',
  selected = false,
  destructive = false,
  disabled = false,
  closeOnSelect = true,
} = defineProps<{
  label?: string;
  description?: string;
  selected?: boolean;
  destructive?: boolean;
  disabled?: boolean;
  closeOnSelect?: boolean;
}>();

const emit = defineEmits<{
  (e: 'select'): void;
}>();

const dropdown = inject(CMS_DROPDOWN_KEY, null);

const handleClick = () => {
  if (disabled) return;
  emit('select');
  if (closeOnSelect) {
    dropdown?.close(true);
  }
};
</script>

<template>
  <button
    type="button"
    role="menuitem"
    :disabled="disabled"
    :class="[
      'w-full min-h-[36px] max-sm:min-h-[44px] px-3 py-2 rounded-[6px] flex items-center justify-between gap-2 text-left text-[14px] leading-[20px] font-normal transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cms-focus)]',
      disabled
        ? 'opacity-45 cursor-not-allowed text-[var(--cms-text-subtle)]'
        : destructive
          ? 'text-[var(--cms-rose-fg)] hover:bg-[var(--cms-rose-bg)] focus-visible:bg-[var(--cms-rose-bg)]'
          : selected
            ? 'bg-[var(--cms-blue-bg)] text-[var(--cms-blue-fg)] font-medium'
            : 'text-[var(--cms-text-primary)] hover:bg-[var(--cms-surface-hovered)] focus-visible:bg-[var(--cms-surface-hovered)]'
    ]"
    @click="handleClick"
  >
    <span class="flex items-center gap-2 min-w-0 flex-1">
      <span v-if="$slots.icon" class="shrink-0 flex items-center justify-center" aria-hidden="true">
        <slot name="icon" />
      </span>
      <span class="min-w-0 flex-1">
        <span class="block truncate">
          <slot>{{ label }}</slot>
        </span>
        <span
          v-if="description"
          class="block text-[12px] leading-[16px] font-light text-[var(--cms-text-secondary)] truncate mt-0.5"
        >
          {{ description }}
        </span>
      </span>
    </span>

    <svg
      v-if="selected"
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      stroke-width="2.2"
      stroke="currentColor"
      class="w-4 h-4 shrink-0 text-[var(--cms-blue-fg)]"
      aria-hidden="true"
    >
      <path stroke-linecap="round" stroke-linejoin="round" d="m4.5 12.75 6 6 9-13.5" />
    </svg>
  </button>
</template>
