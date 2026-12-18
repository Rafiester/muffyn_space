<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  shallowRef,
  useId,
  useTemplateRef,
  watch,
} from 'vue';
import { useCmsTheme } from '../../../composables/useCmsTheme';
import { NO_LINK_ICON, resolveMasterLogo } from '../../../lib/logoRegistry';
import type { MasterLogo } from '../../../types/cms';
import UiSocialLogoIcon from '../../ui/SocialLogoIcon.vue';

let activeLogoSelectClose: (() => void) | null = null;

const {
  modelValue = '',
  customLogos = [],
  deletedLogoIds = [],
  allowNone = false,
  placeholder = 'Select logo',
  ariaLabel = 'Select logo',
  error = false,
  id,
} = defineProps<{
  modelValue?: string;
  customLogos?: readonly MasterLogo[];
  deletedLogoIds?: readonly string[];
  allowNone?: boolean;
  placeholder?: string;
  ariaLabel?: string;
  error?: boolean;
  id?: string;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
  (e: 'change', value: string): void;
}>();

const uid = useId();
const listboxId = `logo-select-listbox-${uid}`;
const { cmsTheme } = useCmsTheme();

const triggerRef = useTemplateRef<HTMLButtonElement>('trigger');
const panelRef = useTemplateRef<HTMLElement>('panel');
const searchInputRef = useTemplateRef<HTMLInputElement>('searchInput');

const isOpen = shallowRef(false);
const searchQuery = shallowRef('');
const panelStyle = shallowRef<Record<string, string>>({});

const deletedSet = computed(() => new Set(deletedLogoIds));

const availableLogos = computed<MasterLogo[]>(() =>
  customLogos.filter((logo) => !deletedSet.value.has(logo.id)),
);

const filteredLogos = computed<MasterLogo[]>(() => {
  const q = searchQuery.value.trim().toLowerCase();
  if (!q) return availableLogos.value;
  return availableLogos.value.filter(
    (logo) =>
      logo.name.toLowerCase().includes(q) ||
      logo.id.toLowerCase().includes(q),
  );
});

const isNoneSelected = computed(() => allowNone && modelValue === NO_LINK_ICON);

const resolvedSelected = computed(() => {
  if (!modelValue || modelValue === NO_LINK_ICON) return null;
  return resolveMasterLogo(modelValue, availableLogos.value, deletedLogoIds);
});

const selectedLabel = computed(() => {
  if (isNoneSelected.value) return 'No logo';
  if (!modelValue) return placeholder;
  return resolvedSelected.value?.name || 'Fallback icon';
});

const updatePosition = () => {
  if (typeof window === 'undefined' || !triggerRef.value) return;
  const rect = triggerRef.value.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const margin = 8;
  const width = Math.min(Math.max(rect.width, 220), vw - margin * 2);

  let left = rect.left;
  if (left + width > vw - margin) {
    left = Math.max(margin, vw - width - margin);
  }
  if (left < margin) left = margin;

  const spaceBelow = vh - rect.bottom - margin;
  const spaceAbove = rect.top - margin;
  const openAbove = spaceBelow < 220 && spaceAbove > spaceBelow;

  if (openAbove) {
    const maxHeight = Math.min(280, Math.max(160, spaceAbove - 4));
    panelStyle.value = {
      width: `${Math.round(width)}px`,
      maxHeight: `${Math.round(maxHeight)}px`,
      left: `${Math.round(left)}px`,
      bottom: `${Math.round(vh - rect.top + 4)}px`,
      top: 'auto',
    };
  } else {
    const maxHeight = Math.min(280, Math.max(160, spaceBelow - 4));
    panelStyle.value = {
      width: `${Math.round(width)}px`,
      maxHeight: `${Math.round(maxHeight)}px`,
      left: `${Math.round(left)}px`,
      top: `${Math.round(rect.bottom + 4)}px`,
      bottom: 'auto',
    };
  }
};

const closeDropdown = (restoreFocus = false) => {
  if (!isOpen.value) return;
  isOpen.value = false;
  if (activeLogoSelectClose === closeFromGuard) {
    activeLogoSelectClose = null;
  }
  if (restoreFocus) {
    nextTick(() => triggerRef.value?.focus());
  }
};

const closeFromGuard = () => closeDropdown(false);

const openDropdown = async () => {
  if (activeLogoSelectClose && activeLogoSelectClose !== closeFromGuard) {
    activeLogoSelectClose();
  }
  activeLogoSelectClose = closeFromGuard;
  searchQuery.value = '';
  isOpen.value = true;
  updatePosition();
  await nextTick();
  updatePosition();
  searchInputRef.value?.focus({ preventScroll: true });
};

const toggleDropdown = () => {
  if (isOpen.value) {
    closeDropdown(true);
  } else {
    void openDropdown();
  }
};

const selectOption = (value: string) => {
  emit('update:modelValue', value);
  emit('change', value);
  closeDropdown(true);
};

const handlePointerDown = (e: MouseEvent) => {
  if (!isOpen.value) return;
  const target = e.target as Node | null;
  if (!target) return;
  if (triggerRef.value?.contains(target) || panelRef.value?.contains(target)) {
    return;
  }
  closeDropdown(false);
};

const handleKeydown = (e: KeyboardEvent) => {
  if (!isOpen.value) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    closeDropdown(true);
  }
};

const handleViewportChange = () => {
  if (isOpen.value) updatePosition();
};

watch(isOpen, (open) => {
  if (typeof window === 'undefined') return;
  if (open) {
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeydown, true);
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('scroll', handleViewportChange, true);
  } else {
    window.removeEventListener('mousedown', handlePointerDown);
    window.removeEventListener('keydown', handleKeydown, true);
    window.removeEventListener('resize', handleViewportChange);
    window.removeEventListener('scroll', handleViewportChange, true);
  }
});

onBeforeUnmount(() => {
  if (activeLogoSelectClose === closeFromGuard) {
    activeLogoSelectClose = null;
  }
  if (typeof window !== 'undefined') {
    window.removeEventListener('mousedown', handlePointerDown);
    window.removeEventListener('keydown', handleKeydown, true);
    window.removeEventListener('resize', handleViewportChange);
    window.removeEventListener('scroll', handleViewportChange, true);
  }
});

defineExpose({
  focus: () => triggerRef.value?.focus(),
});
</script>

<template>
  <div class="inline-flex w-full min-w-0">
    <button
      :id="id"
      ref="trigger"
      type="button"
      :aria-label="ariaLabel"
      aria-haspopup="listbox"
      :aria-expanded="isOpen"
      :aria-controls="isOpen ? listboxId : undefined"
      :class="[
        'cms-input w-full !px-3 inline-flex items-center justify-between gap-2.5 text-left cursor-pointer transition-colors select-none',
        error ? 'cms-input-error' : '',
        isOpen ? '!border-[var(--cms-primary-border)] ring-2 ring-[var(--cms-focus)]' : '',
      ]"
      @click="toggleDropdown"
    >
      <span class="flex items-center gap-2.5 min-w-0 flex-1">
        <span class="w-5 h-5 inline-flex items-center justify-center shrink-0 overflow-hidden text-[var(--cms-text-primary)]">
          <svg
            v-if="isNoneSelected"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            stroke-width="1.8"
            stroke="currentColor"
            class="w-4 h-4 text-[var(--cms-text-subtle)]"
            aria-hidden="true"
          >
            <path stroke-linecap="round" stroke-linejoin="round" d="M5 12h14" />
          </svg>
          <UiSocialLogoIcon
            v-else-if="modelValue && modelValue !== NO_LINK_ICON"
            :icon="modelValue"
            :custom-logos="availableLogos"
            :deleted-logo-ids="deletedLogoIds"
            size-class="w-5 h-5"
            :stroke-width="1.8"
          />
          <svg
            v-else
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            stroke-width="1.6"
            stroke="currentColor"
            class="w-4 h-4 text-[var(--cms-text-subtle)]"
            aria-hidden="true"
          >
            <path stroke-linecap="round" stroke-linejoin="round" d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5H3.75A1.5 1.5 0 0 0 2.25 6v12a1.5 1.5 0 0 0 1.5 1.5Zm10.5-11.25h.008v.008h-.008V8.25Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z" />
          </svg>
        </span>

        <span
          :class="[
            'truncate text-[14px] leading-[20px]',
            !modelValue ? 'text-[var(--cms-text-subtle)]' : 'text-[var(--cms-text-primary)]',
          ]"
        >
          {{ selectedLabel }}
        </span>
      </span>

      <svg
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
        stroke-width="1.8"
        stroke="currentColor"
        :class="['w-4 h-4 shrink-0 text-[var(--cms-text-subtle)] transition-transform', isOpen ? 'rotate-180' : '']"
        aria-hidden="true"
      >
        <path stroke-linecap="round" stroke-linejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
      </svg>
    </button>

    <Teleport to="body">
      <div
        v-if="isOpen"
        :id="listboxId"
        ref="panel"
        role="listbox"
        :aria-label="ariaLabel"
        :data-cms-theme="cmsTheme"
        :style="panelStyle"
        class="cms-root fixed z-[130] flex flex-col bg-[var(--cms-surface-elevated)] border border-[var(--cms-border-subtle)] rounded-[var(--cms-radius-control)] shadow-[var(--cms-shadow-dropdown)] overflow-hidden"
      >
        <div class="p-2 border-b border-[var(--cms-border-subtle)] shrink-0">
          <div class="relative">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke-width="1.8"
              stroke="currentColor"
              class="w-3.5 h-3.5 text-[var(--cms-text-subtle)] pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            >
              <path stroke-linecap="round" stroke-linejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
            </svg>
            <input
              ref="searchInput"
              v-model="searchQuery"
              type="search"
              autocomplete="off"
              spellcheck="false"
              placeholder="Search logos..."
              aria-label="Search managed logos"
              class="cms-input !h-8 !pl-8 !pr-2.5 !text-[13px]"
              @keydown.enter.prevent="() => { if (filteredLogos.length > 0) selectOption(filteredLogos[0].id); }"
            />
          </div>
        </div>

        <div class="flex-1 min-h-0 overflow-y-auto cms-scrollbar p-1">
          <button
            v-if="allowNone && !searchQuery.trim()"
            type="button"
            role="option"
            :aria-selected="modelValue === NO_LINK_ICON"
            :class="[
              'w-full px-2.5 py-2 rounded-[6px] flex items-center gap-2.5 text-left text-[13px] leading-[18px] transition-colors',
              modelValue === NO_LINK_ICON
                ? 'bg-[var(--cms-primary-soft)] text-[var(--cms-primary-text)] font-medium'
                : 'text-[var(--cms-text-secondary)] hover:bg-[var(--cms-surface-subtle)] hover:text-[var(--cms-text-primary)]',
            ]"
            @click="selectOption(NO_LINK_ICON)"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4 shrink-0 text-[var(--cms-text-subtle)]" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M5 12h14" />
            </svg>
            <span class="truncate">No logo</span>
          </button>

          <button
            v-for="logo in filteredLogos"
            :key="logo.id"
            type="button"
            role="option"
            :aria-selected="modelValue === logo.id"
            :class="[
              'w-full px-2.5 py-2 rounded-[6px] flex items-center gap-2.5 text-left text-[13px] leading-[18px] transition-colors',
              modelValue === logo.id
                ? 'bg-[var(--cms-primary-soft)] text-[var(--cms-primary-text)] font-medium'
                : 'text-[var(--cms-text-primary)] hover:bg-[var(--cms-surface-subtle)]',
            ]"
            @click="selectOption(logo.id)"
          >
            <UiSocialLogoIcon
              :icon="logo.id"
              :custom-logos="availableLogos"
              :deleted-logo-ids="deletedLogoIds"
              size-class="w-5 h-5"
              :stroke-width="1.8"
            />
            <span class="truncate flex-1">{{ logo.name }}</span>
          </button>

          <div v-if="filteredLogos.length === 0" class="px-3 py-5 text-center text-[12px] text-[var(--cms-text-secondary)]">
            No matching logos. Manage logos in Settings → Logo.
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
