<script setup lang="ts">
import { shallowRef, computed, watch, onMounted, onUnmounted, useId, useTemplateRef } from 'vue';
import { useCmsTheme } from '../../../composables/useCmsTheme';
import {
  computePopoverPosition,
  registerOpenOverlay,
  unregisterOverlay,
  type PopoverPositionStyle,
} from '../../../lib/cmsOverlay';
import {
  ensureAllPreviewFontsLoaded,
  ensurePublicFontLoaded,
  normalizePublicFont,
  PUBLIC_FONT_OPTIONS,
} from '../../../lib/publicFonts';
import {
  DEFAULT_PUBLIC_ACCENT,
  isSafeImageSrc,
  normalizeHexColor,
  validateImageFile,
} from '../../../lib/validation';
import type { CmsSettings, LinkItem, MasterLogo, SettingsSubTab, SocialsMap, ThemeId } from '../../../types/cms';
import type { CmsSelectOption } from '../ui/CmsSelect.vue';

const {
  settings,
  customLogos = [],
  socials = {},
  links = [],
  activeTab = 'general',
} = defineProps<{
  settings: CmsSettings;
  customLogos?: readonly MasterLogo[];
  socials?: SocialsMap;
  links?: readonly LinkItem[];
  activeTab?: SettingsSubTab;
}>();

const emit = defineEmits<{
  (e: 'change', key: keyof CmsSettings, value: string): void;
  (e: 'tabChange', tab: SettingsSubTab): void;
  (e: 'addLogo', payload: { name: string; image: string }): void;
  (e: 'updateLogo', payload: { id: string; name: string; image: string }): void;
  (e: 'deleteLogo', id: string): void;
  (e: 'notify', message: string, type: 'success' | 'error' | 'warning' | 'info'): void;
}>();

const settingsTabs: { id: SettingsSubTab; label: string }[] = [
  { id: 'general', label: 'General' },
  { id: 'appearance', label: 'Appearance' },
  { id: 'master-logo', label: 'Master Logo' },
];

const tabButtonRefs = new Map<SettingsSubTab, HTMLButtonElement>();
const setTabRef = (id: SettingsSubTab, el: unknown) => {
  if (el instanceof HTMLButtonElement) {
    tabButtonRefs.set(id, el);
  } else {
    tabButtonRefs.delete(id);
  }
};

const handleTabKeydown = (e: KeyboardEvent, currentIdx: number) => {
  let nextIdx = -1;
  if (e.key === 'ArrowRight') {
    nextIdx = (currentIdx + 1) % settingsTabs.length;
  } else if (e.key === 'ArrowLeft') {
    nextIdx = (currentIdx - 1 + settingsTabs.length) % settingsTabs.length;
  } else if (e.key === 'Home') {
    nextIdx = 0;
  } else if (e.key === 'End') {
    nextIdx = settingsTabs.length - 1;
  }
  if (nextIdx >= 0) {
    e.preventDefault();
    const nextTab = settingsTabs[nextIdx].id;
    emit('tabChange', nextTab);
    tabButtonRefs.get(nextTab)?.focus();
  }
};

interface ThemeOption {
  id: ThemeId;
  name: string;
  tag: string;
  bg: string;
  card: string;
  border: string;
  titleColor: string;
  bodyColor: string;
  accent: string;
  mono?: boolean;
  square?: boolean;
}

const themeOptions: ThemeOption[] = [
  {
    id: 'clean-light',
    name: 'Clean Light',
    tag: 'Minimalist',
    bg: '#FFFFFF',
    card: '#FFFFFF',
    border: '1px solid #E5E7EB',
    titleColor: '#000000',
    bodyColor: '#4B5563',
    accent: DEFAULT_PUBLIC_ACCENT,
  },
  {
    id: 'pitch-dark',
    name: 'Pitch Dark',
    tag: 'High contrast',
    bg: '#000000',
    card: '#0A0A0A',
    border: '1px solid #262626',
    titleColor: '#FFFFFF',
    bodyColor: '#9CA3AF',
    accent: DEFAULT_PUBLIC_ACCENT,
  },
  {
    id: 'retro',
    name: '90s Retro',
    tag: 'Brutalist',
    bg: '#FDE047',
    card: '#FFFFFF',
    border: '2px solid #000000',
    titleColor: '#000000',
    bodyColor: '#000000',
    accent: '#EC4899',
    mono: true,
    square: true,
  },
  {
    id: 'fluent',
    name: 'Fluent Glass',
    tag: 'Translucent',
    bg: 'radial-gradient(circle at 15% 15%, #312E81 0%, #0D061F 60%, #4C1D95 100%)',
    card: 'rgba(255, 255, 255, 0.08)',
    border: '1px solid rgba(255, 255, 255, 0.22)',
    titleColor: '#FFFFFF',
    bodyColor: '#CBD5E1',
    accent: '#EC4899',
  },
  {
    id: 'solarized',
    name: 'Solarized Dark',
    tag: 'Monospace',
    bg: '#002B36',
    card: '#073642',
    border: '1px solid #586E75',
    titleColor: '#93A1A1',
    bodyColor: '#839496',
    accent: '#2AA198',
    mono: true,
  },
  {
    id: 'electric',
    name: 'Electric Border',
    tag: 'Custom accent',
    bg: '#030712',
    card: '#090D16',
    border: `1.5px solid ${DEFAULT_PUBLIC_ACCENT}`,
    titleColor: '#FFFFFF',
    bodyColor: '#9CA3AF',
    accent: DEFAULT_PUBLIC_ACCENT,
  },
];

const { cmsTheme } = useCmsTheme();
const pickerOverlayId = `cms-color-picker-${useId()}`;
const swatchTriggerRef = useTemplateRef<HTMLButtonElement>('swatchTrigger');
const pickerPanelRef = useTemplateRef<HTMLDivElement>('pickerPanel');

const showRemoveConfirm = shallowRef(false);
const faviconError = shallowRef('');
const showPicker = shallowRef(false);
const currentHue = shallowRef(240);
const pickerStyle = shallowRef<PopoverPositionStyle>({
  position: 'fixed',
  top: '0px',
  left: '0px',
  minWidth: '256px',
  maxWidth: '280px',
  maxHeight: '260px',
});

const presetColors = [
  '#63b7b7',
  '#10b981',
  '#6366f1',
  '#f43f5e',
  '#06b6d4',
  '#f97316',
  '#eab308',
  '#a855f7',
  '#ec4899',
  '#3b82f6',
  '#14b8a6',
  '#ef4444',
];

const effectiveElectricAccent = computed(() =>
  normalizeHexColor(settings.electricAccentColor, DEFAULT_PUBLIC_ACCENT),
);

watch(
  () => settings.active_theme,
  (nextTheme) => {
    if (nextTheme !== 'electric') {
      closePicker();
    }
  },
);

const selectedFontId = computed(() => normalizePublicFont(settings.fontFamily));

const fontSelectOptions = computed<CmsSelectOption[]>(() =>
  PUBLIC_FONT_OPTIONS.map((font) => ({
    value: font.id,
    label: font.label,
    fontFamily: font.family ?? undefined,
  }))
);

const isValidHexColor = computed(() => {
  const val = (settings.electricAccentColor || '').trim();
  if (!val) return true;
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(val);
});

const updatePickerPosition = () => {
  const triggerEl = swatchTriggerRef.value;
  if (!triggerEl) return;
  pickerStyle.value = computePopoverPosition(triggerEl, {
    align: 'left',
    gap: 6,
    minWidth: 256,
    estimatedHeight: 200,
    matchTriggerWidth: false,
  });
};

const closePicker = (restoreFocus = false) => {
  if (!showPicker.value) return;
  showPicker.value = false;
  unregisterOverlay(pickerOverlayId);
  if (restoreFocus) {
    swatchTriggerRef.value?.focus();
  }
};

const togglePicker = () => {
  if (showPicker.value) {
    closePicker(true);
    return;
  }
  registerOpenOverlay(pickerOverlayId, () => closePicker(false));
  updatePickerPosition();
  showPicker.value = true;
};

const handleFileInput = async (e: Event) => {
  const target = e.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) return;

  faviconError.value = '';
  const check = await validateImageFile(file, { maxBytes: 1 * 1024 * 1024, allowIco: true });
  if (!check.valid) {
    const reason = check.reason || 'Invalid favicon file.';
    faviconError.value = reason;
    emit('notify', reason, 'error');
    target.value = '';
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    if (typeof reader.result === 'string') {
      emit('change', 'faviconUrl', reader.result);
    }
  };
  reader.onerror = () => {
    const err = 'Could not read selected favicon file.';
    faviconError.value = err;
    emit('notify', err, 'error');
  };
  reader.readAsDataURL(file);
  target.value = '';
};

const confirmRemoveFavicon = () => {
  emit('change', 'faviconUrl', '');
  showRemoveConfirm.value = false;
};

const handleOutsideClick = (e: MouseEvent) => {
  const target = e.target as Node;
  if (
    swatchTriggerRef.value?.contains(target) ||
    pickerPanelRef.value?.contains(target)
  ) {
    return;
  }
  closePicker(false);
};

const handleKeyDown = (e: KeyboardEvent) => {
  if (showPicker.value && e.key === 'Escape') {
    e.preventDefault();
    closePicker(true);
  }
};

const handleReposition = () => {
  if (showPicker.value) {
    updatePickerPosition();
  }
};

function hslToHex(h: number, s: number, l: number) {
  l /= 100;
  const a = (s * Math.min(l, 1 - l)) / 100;
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

const handleHueSlider = (e: Event) => {
  const hue = parseInt((e.target as HTMLInputElement).value, 10);
  currentHue.value = hue;
  emit('change', 'electricAccentColor', hslToHex(hue, 85, 55));
};

watch(selectedFontId, (fontId) => {
  ensurePublicFontLoaded(fontId);
});

watch(showPicker, (open) => {
  if (typeof window === 'undefined') return;
  if (open) {
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
  } else {
    document.removeEventListener('mousedown', handleOutsideClick);
    document.removeEventListener('keydown', handleKeyDown);
    window.removeEventListener('resize', handleReposition);
    window.removeEventListener('scroll', handleReposition, true);
  }
});

onMounted(() => {
  ensurePublicFontLoaded(selectedFontId.value);
  if (settings.electricAccentColor && /^#[0-9a-fA-F]{6}$/.test(settings.electricAccentColor)) {
    const hex = settings.electricAccentColor;
    const r = parseInt(hex.slice(1, 3), 16) / 255;
    const g = parseInt(hex.slice(3, 5), 16) / 255;
    const b = parseInt(hex.slice(5, 7), 16) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0;
    if (max !== min) {
      const d = max - min;
      switch (max) {
        case r:
          h = (g - b) / d + (g < b ? 6 : 0);
          break;
        case g:
          h = (b - r) / d + 2;
          break;
        case b:
          h = (r - g) / d + 4;
          break;
      }
      h /= 6;
    }
    currentHue.value = Math.round(h * 360);
  }
});

onUnmounted(() => {
  unregisterOverlay(pickerOverlayId);
  if (typeof window !== 'undefined') {
    document.removeEventListener('mousedown', handleOutsideClick);
    document.removeEventListener('keydown', handleKeyDown);
    window.removeEventListener('resize', handleReposition);
    window.removeEventListener('scroll', handleReposition, true);
  }
});
</script>

<template>
  <div>
    <!-- Horizontal Settings Tabs (Atlassian Pattern) -->
    <div
      role="tablist"
      aria-label="Settings sections"
      class="flex items-center gap-1.5 border-b border-[var(--cms-border-subtle)] mb-6 overflow-x-auto cms-scrollbar"
    >
      <button
        v-for="(tab, idx) in settingsTabs"
        :key="tab.id"
        :id="`settings-tab-${tab.id}`"
        :ref="(el) => setTabRef(tab.id, el)"
        type="button"
        role="tab"
        :aria-selected="activeTab === tab.id"
        :aria-controls="`settings-panel-${tab.id}`"
        :tabindex="activeTab === tab.id ? 0 : -1"
        :class="[
          'relative min-h-[42px] px-4 py-2.5 text-[14px] leading-[20px] font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--cms-focus)]',
          activeTab === tab.id
            ? 'text-[var(--cms-primary)]'
            : 'text-[var(--cms-text-secondary)] hover:text-[var(--cms-text-primary)]'
        ]"
        @click="emit('tabChange', tab.id)"
        @keydown="(e) => handleTabKeydown(e, idx)"
      >
        <span>{{ tab.label }}</span>
        <span
          v-if="activeTab === tab.id"
          aria-hidden="true"
          class="absolute left-0 right-0 bottom-0 h-[2.5px] bg-[var(--cms-primary)] rounded-t-full"
        />
      </button>
    </div>

    <!-- GENERAL TAB: Search Metadata + Site Favicon -->
    <div
      v-show="activeTab === 'general'"
      id="settings-panel-general"
      role="tabpanel"
      aria-labelledby="settings-tab-general"
      class="space-y-6"
    >
      <!-- SEO Metadata Section (Vertically Stacked Full-Width) -->
      <section class="cms-surface-card p-6 space-y-5">
        <div>
          <h2 class="cms-section-title">Search engine metadata</h2>
          <p class="cms-supporting-text mt-0.5">
            Controls the HTML title and description shown in browser tabs and search results.
          </p>
        </div>

        <div class="space-y-5 w-full min-w-0">
          <div>
            <div class="flex items-center justify-between gap-2 mb-1.5">
              <label class="cms-label !mb-0" for="meta-title">Meta title</label>
              <span class="cms-tabular cms-supporting-text">
                {{ (settings.meta_title || '').length }} / 60 recommended
              </span>
            </div>
            <input
              id="meta-title"
              name="meta_title"
              type="text"
              autocomplete="off"
              :value="settings.meta_title || ''"
              class="cms-input"
              placeholder="Alex Rivera | Portfolio…"
              @input="(e) => emit('change', 'meta_title', (e.target as HTMLInputElement).value)"
            />
          </div>

          <div>
            <div class="flex items-center justify-between gap-2 mb-1.5">
              <label class="cms-label !mb-0" for="meta-description">Meta description</label>
              <span class="cms-tabular cms-supporting-text">
                {{ (settings.meta_description || '').length }} / 160 recommended
              </span>
            </div>
            <textarea
              id="meta-description"
              name="meta_description"
              rows="3"
              :value="settings.meta_description || ''"
              class="cms-input resize-y min-h-[96px]"
              placeholder="Short summary of your links, portfolio, and projects…"
              @input="(e) => emit('change', 'meta_description', (e.target as HTMLTextAreaElement).value)"
            />
          </div>

          <!-- Full-Width Search Preview Box -->
          <div class="w-full p-4 sm:p-5 rounded-[8px] bg-[var(--cms-canvas)] border border-[var(--cms-border-subtle)] space-y-1.5">
            <div class="text-[12px] leading-[16px] font-medium text-[var(--cms-text-subtle)] mb-2">
              Search snippet preview
            </div>
            <div class="max-w-2xl space-y-1">
              <div class="text-[15px] leading-[22px] font-medium text-[var(--cms-primary)] break-words">
                {{ settings.meta_title || 'Alex Rivera | Creative Technologist' }}
              </div>
              <div class="text-[12px] leading-[16px] font-normal text-[var(--cms-mint-fg)] truncate">
                https://muffyn.space/
              </div>
              <p class="cms-supporting-text line-clamp-3">
                {{ settings.meta_description || 'Personal link-in-bio profile and curated links.' }}
              </p>
            </div>
          </div>
        </div>
      </section>

      <!-- Favicon Settings Section -->
      <section class="cms-surface-card p-6">
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5">
          <div>
            <h2 class="cms-section-title">Site favicon</h2>
            <p class="cms-supporting-text mt-0.5">
              Icon displayed in browser tabs and bookmarks. Transparent PNG and ICO files are preserved directly.
            </p>
          </div>
          <AdminUiCmsBadge v-if="settings.faviconUrl && isSafeImageSrc(settings.faviconUrl)" tone="mint" dot>
            Custom icon
          </AdminUiCmsBadge>
          <AdminUiCmsBadge v-else tone="neutral">
            Default icon
          </AdminUiCmsBadge>
        </div>

        <div class="flex flex-col sm:flex-row items-center sm:items-start gap-5">
          <div class="w-16 h-16 rounded-[var(--cms-radius-nav)] bg-[var(--cms-canvas)] border border-[var(--cms-border-subtle)] flex items-center justify-center overflow-hidden p-2 shrink-0">
            <img
              v-if="settings.faviconUrl && isSafeImageSrc(settings.faviconUrl)"
              :src="settings.faviconUrl"
              alt="Custom favicon preview"
              width="48"
              height="48"
              class="w-full h-full object-contain"
            />
            <svg v-else xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.6" stroke="currentColor" class="w-7 h-7 text-[var(--cms-text-subtle)]" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 21a9.004 9.004 0 0 0 8.716-6.747M12 21a9.004 9.004 0 0 1-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 0 1 7.843 4.582M12 3a8.997 8.997 0 0 0-7.843 4.582" />
            </svg>
          </div>

          <div class="flex-1 w-full space-y-2.5 text-center sm:text-left">
            <div class="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2">
              <label for="favicon-upload" class="cms-btn cms-btn-secondary w-full sm:w-auto">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4 text-[var(--cms-primary)]" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" />
                </svg>
                <span>{{ settings.faviconUrl ? 'Change image' : 'Upload image' }}</span>
                <input
                  id="favicon-upload"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,.ico"
                  class="sr-only"
                  @change="handleFileInput"
                />
              </label>

              <button
                v-if="settings.faviconUrl"
                type="button"
                class="cms-btn cms-btn-danger-subtle w-full sm:w-auto"
                @click="showRemoveConfirm = true"
              >
                Remove favicon
              </button>
            </div>

            <p class="cms-helper-text">
              Supports PNG, ICO, JPG, or WebP up to 1&nbsp;MB (square 32×32 or 64×64 recommended).
            </p>

            <p v-if="faviconError" role="alert" class="text-[13px] leading-[20px] font-normal text-[var(--cms-rose-fg)]">
              {{ faviconError }}
            </p>
          </div>
        </div>
      </section>
    </div>

    <!-- APPEARANCE TAB: Theme Selector Cards + Electric Accent -->
    <div
      v-show="activeTab === 'appearance'"
      id="settings-panel-appearance"
      role="tabpanel"
      aria-labelledby="settings-tab-appearance"
      class="space-y-6"
    >
      <section class="cms-surface-card p-6 space-y-6">
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 class="cms-section-title">Public theme</h2>
            <p class="cms-supporting-text mt-0.5">
              Default theme applied for visitors on your public website. Changing this setting does not affect the CMS.
            </p>
          </div>
          <AdminUiCmsBadge tone="lavender">
            6 themes available
          </AdminUiCmsBadge>
        </div>

        <!-- Selectable Visual Preview Cards -->
        <div
          role="radiogroup"
          aria-label="Public website themes"
          class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
        >
          <button
            v-for="item in themeOptions"
            :key="item.id"
            type="button"
            role="radio"
            :aria-checked="settings.active_theme === item.id"
            :class="[
              'group text-left rounded-[var(--cms-radius-nav)] border p-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cms-focus)]',
              settings.active_theme === item.id
                ? 'border-[var(--cms-primary)] bg-[var(--cms-blue-bg)]/45 ring-1 ring-[var(--cms-primary)]'
                : 'border-[var(--cms-border-subtle)] bg-[var(--cms-surface)] hover:border-[var(--cms-border-default)] hover:bg-[var(--cms-canvas)]'
            ]"
            @click="emit('change', 'active_theme', item.id)"
          >
            <!-- Contained Theme Preview Thumbnail -->
            <div
              class="h-24 p-3 rounded-[var(--cms-radius-control)] border border-black/10 flex flex-col justify-between overflow-hidden"
              :style="{
                background: item.bg,
                borderRadius: item.square ? '0px' : '6px'
              }"
            >
              <div class="flex items-center justify-between">
                <span
                  class="text-[12px] font-semibold leading-none truncate"
                  :style="{
                    color: item.titleColor,
                    fontFamily: item.mono ? 'ui-monospace, SFMono-Regular, Menlo, monospace' : 'inherit'
                  }"
                >
                  Alex Rivera
                </span>
                <span
                  class="w-2.5 h-2.5 rounded-full shrink-0"
                  :style="{
                    backgroundColor: item.id === 'electric' ? effectiveElectricAccent : item.accent,
                    borderRadius: item.square ? '0px' : '9999px'
                  }"
                />
              </div>

              <div class="space-y-1.5">
                <div
                  class="h-5 px-2 flex items-center"
                  :style="{
                    background: item.card,
                    border: item.id === 'electric'
                      ? `1.5px solid ${effectiveElectricAccent}`
                      : item.border,
                    borderRadius: item.square ? '0px' : '5px'
                  }"
                >
                  <span class="h-1.5 w-16 rounded-full opacity-75" :style="{ backgroundColor: item.bodyColor }" />
                </div>
                <div
                  class="h-4 px-2 flex items-center opacity-85"
                  :style="{
                    background: item.card,
                    border: item.id === 'electric'
                      ? `1px solid ${effectiveElectricAccent}`
                      : item.border,
                    borderRadius: item.square ? '0px' : '5px'
                  }"
                >
                  <span class="h-1.5 w-10 rounded-full opacity-60" :style="{ backgroundColor: item.bodyColor }" />
                </div>
              </div>
            </div>

            <!-- Label Footer -->
            <div class="mt-3 flex items-center justify-between gap-2">
              <div class="min-w-0">
                <div class="cms-card-title !text-[14px] !leading-[20px] truncate">
                  {{ item.name }}
                </div>
                <div class="cms-supporting-text !text-[12px] !leading-[16px]">
                  {{ item.tag }}
                </div>
              </div>

              <AdminUiCmsBadge v-if="settings.active_theme === item.id" tone="blue" dot>
                Selected
              </AdminUiCmsBadge>
            </div>
          </button>
        </div>

        <!-- Electric Theme Accent Configurator (Full-width Divider + Compact Controls) -->
        <div
          v-if="settings.active_theme === 'electric'"
          class="pt-5 border-t border-[var(--cms-border-subtle)]"
        >
          <div class="max-w-md">
            <label class="cms-label" for="electric-accent">Electric border accent color</label>
            <p class="cms-helper-text mb-3">
              Choose the glowing border color used by cards in the Electric theme.
            </p>

            <div class="flex items-center gap-2.5">
              <AdminUiCmsTooltip text="Open color presets">
                <template #default="{ tooltipId }">
                  <button
                    ref="swatchTrigger"
                    type="button"
                    class="w-10 h-10 max-sm:w-11 max-sm:h-11 rounded-[var(--cms-radius-control)] border border-[var(--cms-border-default)] shrink-0 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cms-focus)]"
                    :style="{ backgroundColor: effectiveElectricAccent }"
                    aria-label="Open accent color presets"
                    :aria-expanded="showPicker"
                    :aria-describedby="tooltipId"
                    @click="togglePicker"
                  />
                </template>
              </AdminUiCmsTooltip>

              <div class="relative flex-1">
                <input
                  id="electric-accent"
                  name="electric_accent_color"
                  type="text"
                  spellcheck="false"
                  autocomplete="off"
                  :value="settings.electricAccentColor || ''"
                  :class="['cms-input pr-12 font-mono', !isValidHexColor ? 'cms-input-error' : '']"
                  placeholder="#63B7B7"
                  @input="(e) => emit('change', 'electricAccentColor', (e.target as HTMLInputElement).value)"
                />
                <span class="absolute right-3 top-1/2 -translate-y-1/2 text-[12px] font-medium text-[var(--cms-text-subtle)] font-mono pointer-events-none">
                  HEX
                </span>
              </div>
            </div>

            <p v-if="!isValidHexColor" role="alert" class="text-[13px] leading-[20px] font-normal text-[var(--cms-rose-fg)] mt-1.5">
              Enter a valid 3- or 6-digit HEX color (for example <code class="font-mono text-[12px]">#63B7B7</code>).
            </p>
          </div>

          <!-- Teleported Viewport-Safe Color Popover -->
          <Teleport to="body">
            <div v-if="showPicker" class="cms-root" :data-cms-theme="cmsTheme">
              <div
                ref="pickerPanel"
                role="dialog"
                aria-label="Accent color palette"
                :style="pickerStyle"
                class="cms-dropdown-surface z-[130] !p-4 space-y-4 overflow-y-auto overscroll-contain"
              >
                <div>
                  <div class="text-[12px] leading-[16px] font-medium text-[var(--cms-text-secondary)] mb-2">
                    Presets
                  </div>
                  <div class="grid grid-cols-6 gap-2">
                    <button
                      v-for="color in presetColors"
                      :key="color"
                      type="button"
                      class="w-7 h-7 rounded-[var(--cms-radius-control)] border transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cms-focus)] flex items-center justify-center"
                      :style="{
                        backgroundColor: color,
                        borderColor: effectiveElectricAccent.toLowerCase() === color ? 'var(--cms-text-primary)' : 'rgba(128,128,128,0.28)'
                      }"
                      :aria-label="`Select color ${color}`"
                      @click="emit('change', 'electricAccentColor', color)"
                    >
                      <span
                        v-if="effectiveElectricAccent.toLowerCase() === color"
                        class="w-2 h-2 rounded-full bg-white shadow"
                      />
                    </button>
                  </div>
                </div>

                <div class="pt-3 border-t border-[var(--cms-border-subtle)]">
                  <label for="electric-hue" class="block text-[12px] leading-[16px] font-medium text-[var(--cms-text-secondary)] mb-2">
                    Custom hue
                  </label>
                  <input
                    id="electric-hue"
                    type="range"
                    min="0"
                    max="360"
                    :value="currentHue"
                    class="w-full hue-slider rounded-full h-2.5 outline-none appearance-none cursor-pointer border border-[var(--cms-border-subtle)]"
                    @input="handleHueSlider"
                  />
                </div>
              </div>
            </div>
          </Teleport>
        </div>
      </section>

      <!-- Typography Section -->
      <section class="cms-surface-card p-6 space-y-5">
        <div>
          <h2 class="cms-section-title">Typography</h2>
          <p class="cms-supporting-text mt-0.5">
            Choose the font used throughout your public space.
          </p>
        </div>

        <div class="max-w-md">
          <label class="cms-label" for="public-font-family">Font family</label>
          <AdminUiCmsSelect
            id="public-font-family"
            :model-value="selectedFontId"
            :options="fontSelectOptions"
            aria-label="Font family"
            @open="ensureAllPreviewFontsLoaded"
            @change="(val) => emit('change', 'fontFamily', val)"
          />
          <p class="cms-helper-text mt-1.5">
            This setting only affects your public website.
          </p>
        </div>
      </section>
    </div>

    <!-- MASTER LOGO TAB: Centralized Platform Logo Registry -->
    <div
      v-show="activeTab === 'master-logo'"
      id="settings-panel-master-logo"
      role="tabpanel"
      aria-labelledby="settings-tab-master-logo"
    >
      <AdminMasterLogoManager
        :custom-logos="customLogos"
        :socials="socials"
        :links="links"
        @add-logo="(payload) => emit('addLogo', payload)"
        @update-logo="(payload) => emit('updateLogo', payload)"
        @delete-logo="(id) => emit('deleteLogo', id)"
        @notify="(msg, type) => emit('notify', msg, type)"
      />
    </div>

    <AdminUiCmsDialog
      :open="showRemoveConfirm"
      title="Remove custom favicon?"
      description="Your site will fall back to the default avatar or browser icon after saving."
      confirm-label="Remove favicon"
      cancel-label="Cancel"
      tone="danger"
      @confirm="confirmRemoveFavicon"
      @close="showRemoveConfirm = false"
    />
  </div>
</template>

<style scoped>
.hue-slider {
  background: linear-gradient(
    to right,
    #ff0000 0%,
    #ffff00 17%,
    #00ff00 33%,
    #00ffff 50%,
    #0000ff 67%,
    #ff00ff 83%,
    #ff0000 100%
  );
}

.hue-slider::-webkit-slider-thumb {
  appearance: none;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #ffffff;
  border: 2px solid #172b4d;
  box-shadow: 0 1px 3px rgba(9, 30, 66, 0.3);
  cursor: pointer;
}

.hue-slider::-moz-range-thumb {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #ffffff;
  border: 2px solid #172b4d;
  box-shadow: 0 1px 3px rgba(9, 30, 66, 0.3);
  cursor: pointer;
}
</style>
