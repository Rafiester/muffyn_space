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
import { useIconLibrary } from '../../../composables/useIconLibrary';
import {
  deriveBundledIconName,
  deriveUploadDisplayName,
  isBundledIconId,
  type IconFilterCategory,
  type IconPickerItem,
} from '../../../lib/iconLibrary';
import { searchIconItems } from '../../../lib/iconSearch';
import { NO_LINK_ICON, resolveMasterLogo } from '../../../lib/logoRegistry';
import { isSafeImageSrc, validateImageFile } from '../../../lib/validation';
import type { MasterLogo } from '../../../types/cms';
import UiSocialLogoIcon from '../../ui/SocialLogoIcon.vue';

// Module-level guard so only one IconPicker popup is open at a time.
let activeCloseCallback: (() => void) | null = null;

const {
  modelValue = '',
  customLogos = [],
  deletedLogoIds = [],
  allowNone = false,
  placeholder = 'Select icon',
  ariaLabel = 'Select icon',
  error = false,
  compact = false,
  id,
} = defineProps<{
  modelValue?: string;
  customLogos?: readonly MasterLogo[];
  deletedLogoIds?: readonly string[];
  allowNone?: boolean;
  placeholder?: string;
  ariaLabel?: string;
  error?: boolean;
  compact?: boolean;
  id?: string;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
  (e: 'change', value: string, item?: IconPickerItem): void;
  (e: 'uploadIcon', payload: { name: string; image: string }, onCreated: (id: string) => void): void;
}>();

const uid = useId();
const popoverId = `icon-picker-popover-${uid}`;
const { cmsTheme } = useCmsTheme();
const { ensureLoaded, buildMergedItems, loading, error: loadError } = useIconLibrary();

const triggerRef = useTemplateRef<HTMLButtonElement>('trigger');
const popoverRef = useTemplateRef<HTMLElement>('popover');
const searchInputRef = useTemplateRef<HTMLInputElement>('searchInput');
const fileInputRef = useTemplateRef<HTMLInputElement>('fileInput');
const uploadNameInputRef = useTemplateRef<HTMLInputElement>('uploadNameInput');
const gridRef = useTemplateRef<HTMLElement>('grid');

const isOpen = shallowRef(false);
const searchQuery = shallowRef('');
const activeCategory = shallowRef<IconFilterCategory>('all');
const focusedIndex = shallowRef(0);

// Inline custom upload state
const pendingUploadImage = shallowRef('');
const pendingUploadName = shallowRef('');
const uploadError = shallowRef('');

// Fixed viewport coordinates to prevent clipping by parent containers or save bars
const popupStyle = shallowRef<Record<string, string>>({});

const CATEGORIES: ReadonlyArray<{ id: IconFilterCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'social', label: 'Social' },
  { id: 'general', label: 'General' },
  { id: 'variants', label: 'Variants' },
  { id: 'uploaded', label: 'Uploaded' },
];

const isNoIcon = computed(() => !modelValue || modelValue === NO_LINK_ICON);

const resolvedSelected = computed(() => {
  if (isNoIcon.value) return null;
  return resolveMasterLogo(modelValue, customLogos, deletedLogoIds);
});

const selectedLabel = computed(() => {
  if (allowNone && modelValue === NO_LINK_ICON) return 'No icon';
  if (!modelValue) return placeholder;
  if (resolvedSelected.value) return resolvedSelected.value.name;
  if (isBundledIconId(modelValue)) return deriveBundledIconName(modelValue);
  return 'Fallback icon';
});

const mergedItems = computed<IconPickerItem[]>(() =>
  buildMergedItems(customLogos, deletedLogoIds),
);

const categoryFilteredItems = computed<IconPickerItem[]>(() => {
  const cat = activeCategory.value;
  if (cat === 'all') return mergedItems.value;
  return mergedItems.value.filter((item) => item.filterCategories.includes(cat));
});

const filteredItems = computed<IconPickerItem[]>(() =>
  searchIconItems(categoryFilteredItems.value, searchQuery.value),
);

const resultCountLabel = computed(() => {
  const count = filteredItems.value.length;
  if (loading.value && count === 0) return 'Loading icons…';
  if (count === 1) return '1 icon';
  return `${count} icons`;
});

const updatePosition = () => {
  if (typeof window === 'undefined' || !triggerRef.value) return;
  const rect = triggerRef.value.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const margin = 8;
  const desiredWidth = Math.min(404, vw - margin * 2);
  const desiredMaxHeight = Math.min(440, vh - margin * 2);

  let left = rect.left;
  if (left + desiredWidth > vw - margin) {
    left = Math.max(margin, vw - desiredWidth - margin);
  }
  if (left < margin) left = margin;

  const spaceBelow = vh - rect.bottom - margin;
  const spaceAbove = rect.top - margin;
  const openAbove = spaceBelow < 320 && spaceAbove > spaceBelow;

  if (openAbove) {
    const maxHeight = Math.min(desiredMaxHeight, Math.max(220, spaceAbove - 6));
    popupStyle.value = {
      width: `${desiredWidth}px`,
      maxHeight: `${maxHeight}px`,
      left: `${Math.round(left)}px`,
      bottom: `${Math.round(vh - rect.top + 6)}px`,
      top: 'auto',
    };
  } else {
    const maxHeight = Math.min(desiredMaxHeight, Math.max(220, spaceBelow - 6));
    popupStyle.value = {
      width: `${desiredWidth}px`,
      maxHeight: `${maxHeight}px`,
      left: `${Math.round(left)}px`,
      top: `${Math.round(rect.bottom + 6)}px`,
      bottom: 'auto',
    };
  }
};

const closePopup = (restoreFocus = false) => {
  if (!isOpen.value) return;
  isOpen.value = false;
  pendingUploadImage.value = '';
  pendingUploadName.value = '';
  uploadError.value = '';
  if (activeCloseCallback === closeFromOutsideGuard) {
    activeCloseCallback = null;
  }
  if (restoreFocus) {
    nextTick(() => triggerRef.value?.focus());
  }
};

const closeFromOutsideGuard = () => closePopup(false);

const openPopup = async () => {
  if (activeCloseCallback && activeCloseCallback !== closeFromOutsideGuard) {
    activeCloseCallback();
  }
  activeCloseCallback = closeFromOutsideGuard;

  searchQuery.value = '';
  uploadError.value = '';
  pendingUploadImage.value = '';
  pendingUploadName.value = '';
  isOpen.value = true;
  updatePosition();

  // Trigger lazy manifest fetch (cached across all picker instances)
  void ensureLoaded();

  await nextTick();
  updatePosition();
  searchInputRef.value?.focus({ preventScroll: true });
};

const togglePopup = () => {
  if (isOpen.value) {
    closePopup(true);
  } else {
    void openPopup();
  }
};

const selectItem = (item: IconPickerItem) => {
  emit('update:modelValue', item.id);
  emit('change', item.id, item);
  closePopup(true);
};

const selectNoIcon = () => {
  emit('update:modelValue', NO_LINK_ICON);
  emit('change', NO_LINK_ICON);
  closePopup(true);
};

const getGridColumnCount = (): number => {
  if (!gridRef.value) return 6;
  const cols = window.getComputedStyle(gridRef.value).gridTemplateColumns.split(' ').filter(Boolean).length;
  return cols > 0 ? cols : 6;
};

const focusGridCell = async (index: number) => {
  const total = filteredItems.value.length;
  if (total === 0) return;
  const clamped = Math.max(0, Math.min(total - 1, index));
  focusedIndex.value = clamped;
  await nextTick();
  const btn = gridRef.value?.querySelector<HTMLButtonElement>(`[data-icon-idx="${clamped}"]`);
  btn?.focus();
};

const onSearchKeydown = (e: KeyboardEvent) => {
  if (e.key === 'ArrowDown' && filteredItems.value.length > 0) {
    e.preventDefault();
    void focusGridCell(0);
  } else if (e.key === 'Enter' && filteredItems.value.length > 0) {
    e.preventDefault();
    selectItem(filteredItems.value[0]);
  }
};

const onGridKeydown = (e: KeyboardEvent, index: number) => {
  const cols = getGridColumnCount();
  const total = filteredItems.value.length;
  if (total === 0) return;

  switch (e.key) {
    case 'ArrowRight':
      e.preventDefault();
      void focusGridCell(index + 1);
      break;
    case 'ArrowLeft':
      e.preventDefault();
      void focusGridCell(index - 1);
      break;
    case 'ArrowDown':
      e.preventDefault();
      void focusGridCell(Math.min(total - 1, index + cols));
      break;
    case 'ArrowUp':
      e.preventDefault();
      if (index - cols < 0) {
        searchInputRef.value?.focus();
      } else {
        void focusGridCell(index - cols);
      }
      break;
    case 'Home':
      e.preventDefault();
      void focusGridCell(0);
      break;
    case 'End':
      e.preventDefault();
      void focusGridCell(total - 1);
      break;
    case 'Enter':
    case ' ':
      e.preventDefault();
      selectItem(filteredItems.value[index]);
      break;
  }
};

const triggerUpload = () => {
  uploadError.value = '';
  fileInputRef.value?.click();
};

const handleFileSelected = async (e: Event) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;

  uploadError.value = '';
  try {
    const check = await validateImageFile(file, {
      maxBytes: 100 * 1024,
      minDimension: 8,
      maxDimension: 2048,
    });
    if (!check.valid) {
      uploadError.value = check.reason || 'Invalid image file.';
      return;
    }

    const dataUri = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string' && isSafeImageSrc(reader.result)) {
          resolve(reader.result);
        } else {
          reject(new Error('Unsupported image data format.'));
        }
      };
      reader.onerror = () => reject(new Error('Could not read selected image file.'));
      reader.readAsDataURL(file);
    });

    pendingUploadImage.value = dataUri;
    pendingUploadName.value = deriveUploadDisplayName(file.name);
    await nextTick();
    updatePosition();
    uploadNameInputRef.value?.focus();
    uploadNameInputRef.value?.select();
  } catch (err) {
    uploadError.value = err instanceof Error ? err.message : 'Could not load image file.';
  }
};

const cancelPendingUpload = () => {
  pendingUploadImage.value = '';
  pendingUploadName.value = '';
  uploadError.value = '';
  nextTick(() => {
    updatePosition();
    searchInputRef.value?.focus();
  });
};

const confirmPendingUpload = () => {
  const name = pendingUploadName.value.trim();
  const image = pendingUploadImage.value;
  if (!image || !isSafeImageSrc(image)) {
    uploadError.value = 'Please select a valid image file.';
    return;
  }
  if (!name) {
    uploadError.value = 'Display name is required.';
    uploadNameInputRef.value?.focus();
    return;
  }

  let selected = false;
  emit('uploadIcon', { name, image }, (newId: string) => {
    selected = true;
    emit('update:modelValue', newId);
    emit('change', newId, {
      id: newId,
      name,
      category: 'uploaded',
      filterCategories: ['uploaded'],
      source: 'custom',
      image,
      keywords: [name.toLowerCase(), 'uploaded', 'custom'],
    });
  });

  if (selected) {
    closePopup(true);
  } else {
    cancelPendingUpload();
  }
};

const handleWindowPointerDown = (e: MouseEvent) => {
  if (!isOpen.value) return;
  const target = e.target as Node | null;
  if (!target) return;
  if (triggerRef.value?.contains(target) || popoverRef.value?.contains(target)) {
    return;
  }
  closePopup(false);
};

const handleWindowKeydown = (e: KeyboardEvent) => {
  if (!isOpen.value) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    if (pendingUploadImage.value) {
      cancelPendingUpload();
    } else {
      closePopup(true);
    }
  }
};

const handleWindowScrollOrResize = () => {
  if (isOpen.value) {
    updatePosition();
  }
};

watch(isOpen, (open) => {
  if (typeof window === 'undefined') return;
  if (open) {
    window.addEventListener('mousedown', handleWindowPointerDown);
    window.addEventListener('keydown', handleWindowKeydown, true);
    window.addEventListener('resize', handleWindowScrollOrResize);
    window.addEventListener('scroll', handleWindowScrollOrResize, true);
  } else {
    window.removeEventListener('mousedown', handleWindowPointerDown);
    window.removeEventListener('keydown', handleWindowKeydown, true);
    window.removeEventListener('resize', handleWindowScrollOrResize);
    window.removeEventListener('scroll', handleWindowScrollOrResize, true);
  }
});

watch(filteredItems, () => {
  focusedIndex.value = 0;
});

onBeforeUnmount(() => {
  if (activeCloseCallback === closeFromOutsideGuard) {
    activeCloseCallback = null;
  }
  if (typeof window !== 'undefined') {
    window.removeEventListener('mousedown', handleWindowPointerDown);
    window.removeEventListener('keydown', handleWindowKeydown, true);
    window.removeEventListener('resize', handleWindowScrollOrResize);
    window.removeEventListener('scroll', handleWindowScrollOrResize, true);
  }
});

defineExpose({
  focus: () => triggerRef.value?.focus(),
  open: () => void openPopup(),
  close: () => closePopup(false),
});
</script>

<template>
  <div class="inline-flex min-w-0" :class="compact ? 'w-auto' : 'w-full'">
    <button
      :id="id"
      ref="trigger"
      type="button"
      :aria-label="ariaLabel"
      aria-haspopup="dialog"
      :aria-expanded="isOpen"
      :aria-controls="isOpen ? popoverId : undefined"
      :title="selectedLabel"
      :class="[
        'cms-input inline-flex items-center justify-between gap-2.5 text-left cursor-pointer transition-colors select-none',
        compact ? 'w-auto !px-2.5 !min-w-[82px]' : 'w-full !px-3',
        error ? 'cms-input-error' : '',
        isOpen ? '!border-[var(--cms-primary-border)] ring-2 ring-[var(--cms-focus)]' : '',
      ]"
      @click="togglePopup"
    >
      <span class="flex items-center gap-2.5 min-w-0 flex-1">
        <span class="w-6 h-6 rounded-[6px] bg-[var(--cms-surface-subtle)] border border-[var(--cms-border-subtle)] inline-flex items-center justify-center shrink-0 overflow-hidden text-[var(--cms-text-primary)]">
          <svg
            v-if="allowNone && modelValue === NO_LINK_ICON"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            stroke-width="1.8"
            stroke="currentColor"
            class="w-3.5 h-3.5 text-[var(--cms-text-subtle)]"
            aria-hidden="true"
          >
            <path stroke-linecap="round" stroke-linejoin="round" d="M5 12h14" />
          </svg>
          <UiSocialLogoIcon
            v-else-if="modelValue && modelValue !== NO_LINK_ICON"
            :icon="modelValue"
            :custom-logos="customLogos"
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
          v-if="!compact"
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
        :id="popoverId"
        ref="popover"
        role="dialog"
        aria-label="Select icon"
        :data-cms-theme="cmsTheme"
        :style="popupStyle"
        class="cms-root fixed z-[130] flex flex-col bg-[var(--cms-surface-elevated)] border border-[var(--cms-border-subtle)] rounded-[var(--cms-radius-modal)] shadow-[var(--cms-shadow-modal)] overflow-hidden"
      >
        <!-- Header -->
        <div class="px-3.5 py-2.5 border-b border-[var(--cms-border-subtle)] flex items-center justify-between gap-2 shrink-0">
          <h3 class="text-[14px] leading-[20px] font-semibold text-[var(--cms-text-primary)]">
            Select icon
          </h3>

          <div class="flex items-center gap-1">
            <input
              ref="fileInput"
              hidden
              type="file"
              accept="image/png,image/jpeg,image/webp"
              @change="handleFileSelected"
            />
            <AdminUiCmsTooltip text="Upload custom icon">
              <template #default="{ tooltipId }">
                <button
                  type="button"
                  class="cms-btn cms-btn-subtle cms-btn-icon !w-8 !h-8"
                  aria-label="Upload custom icon"
                  :aria-describedby="tooltipId"
                  @click="triggerUpload"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4 text-[var(--cms-primary-text)]" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" />
                  </svg>
                </button>
              </template>
            </AdminUiCmsTooltip>

            <button
              type="button"
              class="cms-btn cms-btn-subtle cms-btn-icon !w-8 !h-8"
              aria-label="Close icon picker"
              @click="closePopup(true)"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <!-- Inline Upload Name Confirmation -->
        <div
          v-if="pendingUploadImage"
          class="px-3.5 py-3 bg-[var(--cms-canvas)] border-b border-[var(--cms-border-subtle)] space-y-2.5 shrink-0"
        >
          <div class="flex items-center gap-2.5">
            <div class="w-10 h-10 rounded-[8px] bg-[var(--cms-surface-elevated)] border border-[var(--cms-border-subtle)] flex items-center justify-center p-1 shrink-0 overflow-hidden">
              <img :src="pendingUploadImage" alt="Uploaded icon preview" class="w-full h-full object-contain" />
            </div>
            <div class="flex-1 min-w-0">
              <label class="sr-only" :for="`icon-upload-name-${uid}`">Icon display name</label>
              <input
                :id="`icon-upload-name-${uid}`"
                ref="uploadNameInput"
                v-model="pendingUploadName"
                type="text"
                autocomplete="off"
                placeholder="Display name"
                class="cms-input !h-9 !text-[13px]"
                @keydown.enter.prevent="confirmPendingUpload"
              />
            </div>
          </div>
          <div class="flex items-center justify-end gap-2">
            <button type="button" class="cms-btn cms-btn-secondary !h-8 !px-3 !text-[13px]" @click="cancelPendingUpload">
              Cancel
            </button>
            <button type="button" class="cms-btn cms-btn-primary !h-8 !px-3 !text-[13px]" @click="confirmPendingUpload">
              Use icon
            </button>
          </div>
        </div>

        <!-- Upload error notice -->
        <p
          v-if="uploadError"
          role="alert"
          class="px-3.5 py-2 text-[12px] leading-[16px] text-[var(--cms-rose-fg)] bg-[var(--cms-rose-bg)] border-b border-[var(--cms-border-subtle)] shrink-0"
        >
          {{ uploadError }}
        </p>

        <!-- Search + Category Filters -->
        <div class="px-3.5 pt-3 pb-2.5 space-y-2.5 border-b border-[var(--cms-border-subtle)] shrink-0">
          <div class="relative">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke-width="1.8"
              stroke="currentColor"
              class="w-4 h-4 text-[var(--cms-text-subtle)] pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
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
              placeholder="Search icons (e.g. github pink, yt, doc)..."
              aria-label="Search icons"
              class="cms-input !h-9 !pl-9 !pr-3 !text-[13px]"
              @keydown="onSearchKeydown"
            />
          </div>

          <div class="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5" role="tablist" aria-label="Icon categories">
            <button
              v-for="cat in CATEGORIES"
              :key="cat.id"
              type="button"
              role="tab"
              :aria-selected="activeCategory === cat.id"
              :class="[
                'px-2.5 py-1 rounded-[6px] text-[12px] leading-[16px] font-medium whitespace-nowrap transition-colors shrink-0',
                activeCategory === cat.id
                  ? 'bg-[var(--cms-primary-soft)] text-[var(--cms-primary-text)]'
                  : 'text-[var(--cms-text-secondary)] hover:bg-[var(--cms-surface-subtle)] hover:text-[var(--cms-text-primary)]',
              ]"
              @click="activeCategory = cat.id"
            >
              {{ cat.label }}
            </button>
          </div>
        </div>

        <!-- Scrollable Icon Grid -->
        <div class="flex-1 min-h-0 overflow-y-auto cms-scrollbar p-3">
          <div v-if="loadError" class="py-8 px-3 text-center text-[13px] text-[var(--cms-rose-fg)]">
            {{ loadError }}
          </div>

          <div v-else-if="loading && filteredItems.length === 0" class="py-10 text-center text-[13px] text-[var(--cms-text-secondary)]">
            Loading icon library…
          </div>

          <div v-else-if="filteredItems.length === 0" class="py-10 px-3 text-center space-y-2">
            <p class="text-[13px] font-medium text-[var(--cms-text-primary)]">
              No icons match “{{ searchQuery }}”
            </p>
            <p class="text-[12px] text-[var(--cms-text-secondary)]">
              Try another keyword or upload a custom icon above.
            </p>
            <button
              v-if="searchQuery"
              type="button"
              class="cms-btn cms-btn-secondary !h-8 !px-3 !text-[12px] mt-1"
              @click="searchQuery = ''; searchInputRef?.focus()"
            >
              Clear search
            </button>
          </div>

          <div
            v-else
            ref="grid"
            class="grid grid-cols-5 sm:grid-cols-6 gap-1.5"
            role="listbox"
            aria-label="Available icons"
          >
            <button
              v-for="(item, idx) in filteredItems"
              :key="item.id"
              :data-icon-idx="idx"
              type="button"
              role="option"
              :tabindex="idx === focusedIndex ? 0 : -1"
              :aria-selected="modelValue === item.id"
              :aria-label="item.name"
              :title="item.name"
              :class="[
                'aspect-square rounded-[8px] flex items-center justify-center p-1.5 border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cms-focus)]',
                modelValue === item.id
                  ? 'bg-[var(--cms-primary-soft)] border-[var(--cms-primary-border)] text-[var(--cms-primary-text)]'
                  : 'bg-transparent border-transparent hover:bg-[var(--cms-surface-subtle)] hover:border-[var(--cms-border-subtle)] text-[var(--cms-text-primary)]',
              ]"
              @click="selectItem(item)"
              @keydown="(e) => onGridKeydown(e, idx)"
            >
              <img
                v-if="item.image && isSafeImageSrc(item.image)"
                :src="item.image"
                :alt="item.name"
                loading="lazy"
                decoding="async"
                class="w-8 h-8 sm:w-[34px] sm:h-[34px] object-contain pointer-events-none select-none"
              />
              <UiSocialLogoIcon
                v-else
                :icon="item.id"
                :custom-logos="customLogos"
                :deleted-logo-ids="deletedLogoIds"
                size-class="w-7 h-7"
                :stroke-width="1.8"
              />
            </button>
          </div>
        </div>

        <!-- Footer: Result count + optional Clear ("No icon") -->
        <div class="px-3.5 py-2 bg-[var(--cms-canvas)] border-t border-[var(--cms-border-subtle)] flex items-center justify-between gap-2 shrink-0">
          <span class="cms-tabular text-[12px] leading-[16px] text-[var(--cms-text-secondary)]">
            {{ resultCountLabel }}
          </span>

          <button
            v-if="allowNone"
            type="button"
            :class="[
              'text-[12px] leading-[16px] font-medium px-2 py-0.5 rounded-[5px] transition-colors',
              modelValue === NO_LINK_ICON
                ? 'bg-[var(--cms-primary-soft)] text-[var(--cms-primary-text)]'
                : 'text-[var(--cms-text-secondary)] hover:text-[var(--cms-text-primary)] hover:bg-[var(--cms-surface-subtle)]',
            ]"
            @click="selectNoIcon"
          >
            No icon
          </button>
        </div>
      </div>
    </Teleport>
  </div>
</template>
