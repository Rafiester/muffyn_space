<script setup lang="ts">
import { useCmsTheme } from '../../../composables/useCmsTheme';
import type { AdminTabType, SettingsSubTab } from '../../../types/cms';

const {
  activeTab,
  settingsTab = 'general',
  mobileOpen = false,
} = defineProps<{
  activeTab: AdminTabType;
  settingsTab?: SettingsSubTab;
  mobileOpen?: boolean;
}>();

const emit = defineEmits<{
  (e: 'toggleMobile'): void;
  (e: 'navigateSettings'): void;
  (e: 'logout'): void;
}>();

const { cmsTheme, toggleCmsTheme } = useCmsTheme();

const sectionLabels: Record<AdminTabType, string> = {
  dashboard: 'Dashboard',
  profile: 'Profile Header',
  links: 'Links',
  settings: 'Settings',
};
</script>

<template>
  <header class="cms-top h-[60px] shrink-0 bg-[var(--cms-header)] border-b border-[var(--cms-border-subtle)] cms-page-px flex items-center justify-between gap-3">
    <!-- Left: Single Mobile Hamburger + Breadcrumb -->
    <div class="flex items-center gap-2.5 min-w-0">
      <button
        type="button"
        class="cms-mobile-only lg:hidden cms-btn cms-btn-subtle cms-btn-icon -ml-1.5"
        aria-label="Open navigation menu"
        :aria-expanded="mobileOpen"
        @click="emit('toggleMobile')"
      >
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-5 h-5" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
        </svg>
      </button>

      <nav aria-label="Breadcrumb" class="flex items-center gap-2 text-[14px] leading-[20px] min-w-0">
        <span class="font-medium text-[var(--cms-text-primary)] truncate hidden sm:inline" translate="no">
          Muffyn Space
        </span>
        <span class="text-[var(--cms-border-default)] hidden sm:inline select-none" aria-hidden="true">/</span>
        <span
          :class="[
            'truncate',
            activeTab === 'settings' && settingsTab !== 'general'
              ? 'font-medium text-[var(--cms-text-primary)]'
              : 'font-normal text-[var(--cms-text-secondary)]'
          ]"
        >
          {{ sectionLabels[activeTab] }}
        </span>
        <template v-if="activeTab === 'settings' && settingsTab === 'appearance'">
          <span class="hidden sm:inline text-[var(--cms-border-default)] select-none" aria-hidden="true">/</span>
          <span class="hidden sm:inline font-normal text-[var(--cms-text-secondary)] truncate">
            Themes
          </span>
        </template>
        <template v-else-if="activeTab === 'settings' && settingsTab === 'master-logo'">
          <span class="hidden sm:inline text-[var(--cms-border-default)] select-none" aria-hidden="true">/</span>
          <span class="hidden sm:inline font-normal text-[var(--cms-text-secondary)] truncate">
            Logo
          </span>
        </template>
      </nav>
    </div>

    <!-- Right: Visit Space + CMS Theme Toggle + Muffyn Account Dropdown -->
    <div class="flex items-center gap-3 sm:gap-4 shrink-0">
      <!-- Visit Space Pastel Secondary Action -->
      <a
        href="/"
        target="_blank"
        rel="noopener noreferrer"
        class="cms-visit-btn max-sm:!px-2.5"
        aria-label="Visit Space"
      >
        <span class="hidden sm:inline">Visit Space</span>
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4 shrink-0" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M13.5 6H5.25A2.25 2.25 0 0 0 3 8.25v10.5A2.25 2.25 0 0 0 5.25 21h10.5A2.25 2.25 0 0 0 18 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
        </svg>
      </a>

      <!-- Independent CMS Light/Dark Switch -->
      <AdminUiCmsTooltip
        :text="cmsTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'"
        placement="bottom"
      >
        <template #default="{ tooltipId }">
          <button
            type="button"
            class="cms-btn cms-btn-subtle cms-btn-icon"
            :aria-label="cmsTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'"
            :aria-pressed="cmsTheme === 'dark'"
            :aria-describedby="tooltipId"
            @click="toggleCmsTheme"
          >
            <!-- Sun icon (shown in dark mode to switch to light) -->
            <svg
              v-if="cmsTheme === 'dark'"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke-width="1.8"
              stroke="currentColor"
              class="w-[18px] h-[18px]"
              aria-hidden="true"
            >
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 3v2.25m6.364.386-1.591 1.591M21 12h-2.25m-.386 6.364-1.591-1.591M12 18.75V21m-4.773-4.227-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0Z" />
            </svg>
            <!-- Moon icon (shown in light mode to switch to dark) -->
            <svg
              v-else
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke-width="1.8"
              stroke="currentColor"
              class="w-[18px] h-[18px]"
              aria-hidden="true"
            >
              <path stroke-linecap="round" stroke-linejoin="round" d="M21.752 15.002A9.72 9.72 0 0 1 18 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 0 0 3 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 0 0 9.002-5.998Z" />
            </svg>
          </button>
        </template>
      </AdminUiCmsTooltip>

      <!-- Muffyn Account Dropdown -->
      <AdminUiCmsDropdownMenu align="right" :min-width="210" menu-label="Muffyn account menu">
        <template #trigger="{ open, toggle, menuId }">
          <button
            type="button"
            class="inline-flex items-center gap-2 h-9 pl-1 pr-2 rounded-[6px] border border-transparent bg-transparent hover:bg-[var(--cms-surface-hovered)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cms-focus)] transition-colors"
            aria-label="Muffyn account menu"
            aria-haspopup="menu"
            :aria-expanded="open"
            :aria-controls="menuId"
            @click="toggle"
          >
            <span class="w-8 h-8 rounded-full bg-[var(--cms-blue-bg)] border border-[var(--cms-blue-border)] text-[var(--cms-blue-fg)] text-[14px] leading-none font-medium flex items-center justify-center shrink-0">
              M
            </span>
            <span class="hidden sm:inline text-[14px] leading-[20px] font-medium text-[var(--cms-text-primary)]" translate="no">
              Muffyn
            </span>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke-width="2"
              stroke="currentColor"
              :class="[
                'w-4 h-4 text-[var(--cms-text-subtle)] transition-transform duration-150',
                open ? 'rotate-180 text-[var(--cms-primary-text)]' : ''
              ]"
              aria-hidden="true"
            >
              <path stroke-linecap="round" stroke-linejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
            </svg>
          </button>
        </template>

        <div class="px-3 py-2 border-b border-[var(--cms-border-subtle)] mb-1">
          <div class="text-[14px] leading-[20px] font-medium text-[var(--cms-text-primary)]" translate="no">
            Muffyn
          </div>
          <div class="text-[12px] leading-[16px] font-light text-[var(--cms-text-secondary)] mt-0.5">
            Workspace owner
          </div>
        </div>

        <AdminUiCmsDropdownItem
          label="Settings"
          @select="emit('navigateSettings')"
        >
          <template #icon>
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4">
              <path stroke-linecap="round" stroke-linejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.43l-1.003.828c-.293.241-.438.613-.43.992a7.723 7.723 0 0 1 0 .255c-.008.378.137.75.43.991l1.004.827c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.47 6.47 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.019-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.43l1.004-.827c.292-.24.437-.613.43-.991a6.932 6.932 0 0 1 0-.255c.007-.38-.138-.751-.43-.992l-1.004-.827a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.086.22-.128.332-.183.582-.495.645-.869L9.594 3.94ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
            </svg>
          </template>
        </AdminUiCmsDropdownItem>

        <AdminUiCmsDropdownItem
          label="Sign out"
          destructive
          @select="emit('logout')"
        >
          <template #icon>
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4">
              <path stroke-linecap="round" stroke-linejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0 0 13.5 3h-6a2.25 2.25 0 0 0-2.25 2.25v13.5A2.25 2.25 0 0 0 7.5 21h6a2.25 2.25 0 0 0 2.25-2.25V15M12 9l-3 3m0 0 3 3m-3-3h12" />
            </svg>
          </template>
        </AdminUiCmsDropdownItem>
      </AdminUiCmsDropdownMenu>
    </div>
  </header>
</template>
