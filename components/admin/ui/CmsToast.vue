<script setup lang="ts">
import { useCmsTheme } from '../../../composables/useCmsTheme';

export interface CmsToastMessage {
  message: string;
  type: 'success' | 'error' | 'warning' | 'info';
}

defineProps<{
  toast: CmsToastMessage | null;
}>();

const emit = defineEmits<{
  (e: 'dismiss'): void;
}>();

const { cmsTheme } = useCmsTheme();

const toneMap = {
  success: {
    container: 'bg-[var(--cms-surface-elevated)] border-[var(--cms-mint-border)]',
    accent: 'bg-[var(--cms-mint-bg)] text-[var(--cms-mint-fg)]',
    title: 'Saved',
  },
  error: {
    container: 'bg-[var(--cms-surface-elevated)] border-[var(--cms-rose-border)]',
    accent: 'bg-[var(--cms-rose-bg)] text-[var(--cms-rose-fg)]',
    title: 'Action required',
  },
  warning: {
    container: 'bg-[var(--cms-surface-elevated)] border-[var(--cms-yellow-border)]',
    accent: 'bg-[var(--cms-yellow-bg)] text-[var(--cms-yellow-fg)]',
    title: 'Notice',
  },
  info: {
    container: 'bg-[var(--cms-surface-elevated)] border-[var(--cms-blue-border)]',
    accent: 'bg-[var(--cms-blue-bg)] text-[var(--cms-blue-fg)]',
    title: 'Information',
  },
} as const;
</script>

<template>
  <Teleport to="body">
    <div
      class="cms-root fixed bottom-5 right-5 left-5 sm:left-auto sm:w-full sm:max-w-sm z-[120] pointer-events-none"
      :data-cms-theme="cmsTheme"
      aria-live="polite"
      aria-atomic="true"
    >
      <Transition
        enter-active-class="transition-[opacity,transform] duration-200 ease-out"
        enter-from-class="opacity-0 translate-y-2"
        enter-to-class="opacity-100 translate-y-0"
        leave-active-class="transition-[opacity,transform] duration-150 ease-in"
        leave-from-class="opacity-100 translate-y-0"
        leave-to-class="opacity-0 translate-y-2"
      >
        <div
          v-if="toast"
          :role="toast.type === 'error' ? 'alert' : 'status'"
          :class="[
            'pointer-events-auto flex items-start gap-3 p-3.5 rounded-[var(--cms-radius-modal)] border shadow-[var(--cms-shadow-overlay)]',
            toneMap[toast.type].container
          ]"
        >
          <span
            :class="[
              'w-8 h-8 rounded-[var(--cms-radius-control)] flex items-center justify-center shrink-0',
              toneMap[toast.type].accent
            ]"
            aria-hidden="true"
          >
            <svg v-if="toast.type === 'success'" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" class="w-4 h-4">
              <path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
            </svg>
            <svg v-else-if="toast.type === 'error'" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" class="w-4 h-4">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z" />
            </svg>
            <svg v-else-if="toast.type === 'warning'" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" class="w-4 h-4">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
            </svg>
            <svg v-else xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" class="w-4 h-4">
              <path stroke-linecap="round" stroke-linejoin="round" d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z" />
            </svg>
          </span>

          <div class="flex-1 min-w-0">
            <div class="text-[14px] leading-[20px] font-medium text-[var(--cms-text-primary)]">
              {{ toneMap[toast.type].title }}
            </div>
            <p class="cms-supporting-text mt-0.5 break-words">
              {{ toast.message }}
            </p>
          </div>

          <button
            type="button"
            class="p-1 rounded-[var(--cms-radius-control)] text-[var(--cms-text-subtle)] hover:text-[var(--cms-text-primary)] hover:bg-[var(--cms-surface-hovered)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cms-focus)] shrink-0"
            aria-label="Dismiss notification"
            @click="emit('dismiss')"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" class="w-4 h-4" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </Transition>
    </div>
  </Teleport>
</template>
