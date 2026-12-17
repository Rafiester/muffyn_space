<script setup lang="ts">
import { watch, nextTick, onBeforeUnmount, useTemplateRef, useId } from 'vue';
import { useCmsTheme } from '../../../composables/useCmsTheme';

const {
  open,
  title,
  description = '',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'default',
  maxWidthClass = 'max-w-md',
  hideFooter = false,
} = defineProps<{
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'default' | 'danger' | 'info';
  maxWidthClass?: string;
  hideFooter?: boolean;
}>();

const emit = defineEmits<{
  (e: 'confirm'): void;
  (e: 'close'): void;
}>();

const titleId = useId();
const { cmsTheme } = useCmsTheme();
const dialogRef = useTemplateRef<HTMLElement>('dialog');
const cancelBtnRef = useTemplateRef<HTMLButtonElement>('cancelBtn');
let previousFocusedEl: HTMLElement | null = null;

const handleKeyDown = (e: KeyboardEvent) => {
  if (!open) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    emit('close');
  }
};

watch(
  () => open,
  async (isOpen) => {
    if (typeof window === 'undefined') return;
    if (isOpen) {
      previousFocusedEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      window.addEventListener('keydown', handleKeyDown);
      await nextTick();
      if (cancelBtnRef.value) {
        cancelBtnRef.value.focus();
      } else {
        dialogRef.value?.focus();
      }
    } else {
      window.removeEventListener('keydown', handleKeyDown);
      previousFocusedEl?.focus();
      previousFocusedEl = null;
    }
  },
  { immediate: true }
);

onBeforeUnmount(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', handleKeyDown);
  }
});
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="cms-root fixed inset-0 z-[110] flex items-center justify-center p-4 overscroll-contain"
      :data-cms-theme="cmsTheme"
    >
      <!-- Backdrop -->
      <div
        class="fixed inset-0 bg-[var(--cms-backdrop)] backdrop-blur-[1px] transition-opacity duration-150"
        aria-hidden="true"
        @click="emit('close')"
      />

      <!-- Modal Surface -->
      <div
        ref="dialog"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="titleId"
        tabindex="-1"
        :class="[
          'relative z-10 w-full bg-[var(--cms-surface-elevated)] border border-[var(--cms-border-subtle)] rounded-[var(--cms-radius-modal)] shadow-[var(--cms-shadow-modal)] p-6 flex flex-col max-h-[90dvh] overflow-y-auto cms-scrollbar focus:outline-none',
          maxWidthClass
        ]"
      >
        <div class="flex items-start justify-between gap-4">
          <div class="flex items-start gap-3 min-w-0">
            <span
              v-if="tone !== 'default'"
              :class="[
                'w-9 h-9 rounded-[var(--cms-radius-nav)] flex items-center justify-center shrink-0 mt-0.5',
                tone === 'danger'
                  ? 'bg-[var(--cms-rose-bg)] text-[var(--cms-rose-fg)]'
                  : 'bg-[var(--cms-blue-bg)] text-[var(--cms-blue-fg)]'
              ]"
              aria-hidden="true"
            >
              <svg v-if="tone === 'danger'" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" class="w-5 h-5">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
              </svg>
              <svg v-else xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" class="w-5 h-5">
                <path stroke-linecap="round" stroke-linejoin="round" d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z" />
              </svg>
            </span>
            <div class="min-w-0">
              <h2 :id="titleId" class="cms-section-title">
                {{ title }}
              </h2>
              <p v-if="description" class="cms-body-text mt-1.5">
                {{ description }}
              </p>
            </div>
          </div>

          <button
            type="button"
            class="p-1.5 -mr-1.5 -mt-1.5 rounded-[var(--cms-radius-control)] text-[var(--cms-text-subtle)] hover:text-[var(--cms-text-primary)] hover:bg-[var(--cms-surface-hovered)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cms-focus)] shrink-0"
            aria-label="Close dialog"
            @click="emit('close')"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" class="w-4 h-4" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div v-if="$slots.default" class="mt-4">
          <slot />
        </div>

        <div v-if="!hideFooter" class="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <button
            ref="cancelBtn"
            type="button"
            class="cms-btn cms-btn-secondary w-full sm:w-auto"
            @click="emit('close')"
          >
            {{ cancelLabel }}
          </button>
          <button
            type="button"
            :class="[
              'cms-btn w-full sm:w-auto',
              tone === 'danger' ? 'cms-btn-danger' : 'cms-btn-primary'
            ]"
            @click="emit('confirm')"
          >
            {{ confirmLabel }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
