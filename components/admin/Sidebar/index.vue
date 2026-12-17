<script setup lang="ts">
import { watch, onBeforeUnmount, useTemplateRef } from 'vue';
import type { AdminTabType } from '../../../types/cms';

export type TabType = AdminTabType;

const {
  activeTab,
  mobileOpen = false,
} = defineProps<{
  activeTab: TabType;
  mobileOpen?: boolean;
}>();

const emit = defineEmits<{
  (e: 'tabSelect', tab: TabType): void;
  (e: 'close'): void;
}>();

interface NavItem {
  id: TabType;
  label: string;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const navGroups: NavGroup[] = [
  {
    label: 'Overview',
    items: [{ id: 'dashboard', label: 'Dashboard' }],
  },
  {
    label: 'Manage',
    items: [
      { id: 'profile', label: 'Profile' },
      { id: 'socials', label: 'Social links' },
      { id: 'links', label: 'Links' },
      { id: 'settings', label: 'Settings' },
    ],
  },
];

const closeButtonRef = useTemplateRef<HTMLButtonElement>('closeBtn');
let previousFocusedEl: HTMLElement | null = null;

const handleKeyDown = (e: KeyboardEvent) => {
  if (mobileOpen && e.key === 'Escape') {
    e.preventDefault();
    emit('close');
  }
};

watch(
  () => mobileOpen,
  (isOpen) => {
    if (typeof window === 'undefined') return;
    if (isOpen) {
      previousFocusedEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      window.addEventListener('keydown', handleKeyDown);
      requestAnimationFrame(() => closeButtonRef.value?.focus());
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
  <aside
    aria-label="Primary CMS navigation"
    :class="[
      'fixed top-0 left-0 h-full w-[240px] z-50 lg:static lg:z-auto lg:h-full lg:min-h-0 lg:overflow-hidden bg-[var(--cms-sidebar)] border-r border-[var(--cms-border-subtle)] flex flex-col overscroll-contain transition-transform duration-200 ease-out',
      mobileOpen ? 'translate-x-0 shadow-[var(--cms-shadow-overlay)]' : '-translate-x-full lg:translate-x-0'
    ]"
  >
    <!-- Brand Header -->
    <div class="h-[60px] px-4 border-b border-[var(--cms-border-subtle)] flex items-center justify-between shrink-0">
      <div class="flex items-center gap-2.5 min-w-0">
        <div class="w-8 h-8 rounded-[var(--cms-radius-nav)] bg-[var(--cms-blue-bg)] border border-[var(--cms-blue-border)] text-[var(--cms-primary)] flex items-center justify-center shrink-0">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="w-[18px] h-[18px]" aria-hidden="true">
            <rect x="3" y="3" width="7" height="7" rx="1.5" />
            <rect x="14" y="3" width="7" height="7" rx="1.5" />
            <rect x="3" y="14" width="7" height="7" rx="1.5" />
            <rect x="14" y="14" width="7" height="7" rx="1.5" />
          </svg>
        </div>
        <div class="min-w-0">
          <div class="text-[14px] leading-[20px] font-medium text-[var(--cms-text-primary)] truncate" translate="no">
            Muffyn Space
          </div>
          <div class="text-[12px] leading-[16px] font-light text-[var(--cms-text-secondary)]">
            Admin CMS
          </div>
        </div>
      </div>

      <!-- Mobile Drawer Close Button Only -->
      <button
        ref="closeBtn"
        type="button"
        class="cms-mobile-only lg:hidden cms-btn cms-btn-subtle cms-btn-icon"
        aria-label="Close navigation menu"
        @click="emit('close')"
      >
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-5 h-5" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" />
        </svg>
      </button>
    </div>

    <!-- Navigation Groups (Explicit Full-Width Vertical Rows) -->
    <nav class="flex-1 min-h-0 overflow-y-auto cms-scrollbar px-3 py-5 flex flex-col gap-6">
      <div v-for="group in navGroups" :key="group.label" class="flex flex-col gap-2">
        <div class="px-3 text-[12px] leading-[16px] font-medium text-[var(--cms-text-subtle)]">
          {{ group.label }}
        </div>

        <ul class="flex flex-col gap-1 m-0 p-0 list-none">
          <li v-for="item in group.items" :key="item.id" class="w-full">
            <button
              type="button"
              :aria-current="activeTab === item.id ? 'page' : undefined"
              :class="[
                'w-full min-h-[40px] px-3 py-2 rounded-[6px] flex items-center gap-3 text-left text-[14px] leading-[20px] transition-colors relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cms-focus)]',
                activeTab === item.id
                  ? 'bg-[var(--cms-blue-bg)] text-[var(--cms-blue-fg)] font-medium'
                  : 'text-[var(--cms-text-secondary)] font-normal hover:bg-[var(--cms-surface-hovered)] hover:text-[var(--cms-text-primary)]'
              ]"
              @click="emit('tabSelect', item.id)"
            >
              <span
                v-if="activeTab === item.id"
                aria-hidden="true"
                class="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[var(--cms-primary)]"
              />

              <span class="shrink-0 flex items-center justify-center" aria-hidden="true">
                <!-- Dashboard -->
                <svg v-if="item.id === 'dashboard'" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-[18px] h-[18px]">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M3.75 6A2.25 2.25 0 0 1 6 3.75h2.25A2.25 2.25 0 0 1 10.5 6v2.25a2.25 2.25 0 0 1-2.25 2.25H6a2.25 2.25 0 0 1-2.25-2.25V6ZM3.75 15.75A2.25 2.25 0 0 1 6 13.5h2.25a2.25 2.25 0 0 1 2.25 2.25V18a2.25 2.25 0 0 1-2.25 2.25H6A2.25 2.25 0 0 1 3.75 18v-2.25ZM13.5 6a2.25 2.25 0 0 1 2.25-2.25H18A2.25 2.25 0 0 1 20.25 6v2.25A2.25 2.25 0 0 1 18 10.5h-2.25a2.25 2.25 0 0 1-2.25-2.25V6ZM13.5 15.75a2.25 2.25 0 0 1 2.25-2.25H18a2.25 2.25 0 0 1 2.25 2.25V18a2.25 2.25 0 0 1-2.25 2.25h-2.25A2.25 2.25 0 0 1 13.5 18v-2.25Z" />
                </svg>
                <!-- Profile -->
                <svg v-else-if="item.id === 'profile'" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-[18px] h-[18px]">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z" />
                </svg>
                <!-- Social links -->
                <svg v-else-if="item.id === 'socials'" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-[18px] h-[18px]">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M7.217 10.907a2.25 2.25 0 1 0 0 2.186m0-2.186c.18.324.283.696.283 1.093s-.103.77-.283 1.093m0-2.186 9.566-5.314m-9.566 7.5 9.566 5.314m0 0a2.25 2.25 0 1 0 3.935 2.186 2.25 2.25 0 0 0-3.935-2.186Zm0-12.814a2.25 2.25 0 1 0 3.933-2.185 2.25 2.25 0 0 0-3.933 2.185Z" />
                </svg>
                <!-- Links -->
                <svg v-else-if="item.id === 'links'" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-[18px] h-[18px]">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M13.19 8.688a4.5 4.5 0 0 1 1.242 7.244l-4.5 4.5a4.5 4.5 0 0 1-6.364-6.364l1.757-1.757m13.35-.622 1.757-1.757a4.5 4.5 0 0 0-6.364-6.364l-4.5 4.5a4.5 4.5 0 0 0 1.242 7.244" />
                </svg>
                <!-- Settings -->
                <svg v-else xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-[18px] h-[18px]">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.43l-1.003.828c-.293.241-.438.613-.43.992a7.723 7.723 0 0 1 0 .255c-.008.378.137.75.43.991l1.004.827c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.47 6.47 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.019-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.43l1.004-.827c.292-.24.437-.613.43-.991a6.932 6.932 0 0 1 0-.255c.007-.38-.138-.751-.43-.992l-1.004-.827a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.086.22-.128.332-.183.582-.495.645-.869L9.594 3.94ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
                </svg>
              </span>

              <span class="truncate">{{ item.label }}</span>
            </button>
          </li>
        </ul>
      </div>
    </nav>
  </aside>
</template>
