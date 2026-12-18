<script setup lang="ts">
import { themeOptions } from '../../../lib/themeCatalog';
import ThemePreview from './ThemePreview.vue';
import { shallowRef, computed, watch, onMounted, useTemplateRef } from 'vue';
import {
  DEFAULT_ACCENT_COLOR,
  derivePublicAccentTokens,
  parseHexColor,
} from '../../../lib/accentColor';
import {
  FIELD_NOTES_DEFAULTS,
  normalizeFieldNotes,
  type FieldNotesColors,
} from '../../../lib/fieldNotes';
import {
  ensureAllPreviewFontsLoaded,
  ensurePublicFontLoaded,
  normalizePublicFont,
  PUBLIC_FONT_OPTIONS,
} from '../../../lib/publicFonts';
import {
  DEFAULT_OG_IMAGE_PATH,
  normalizeSiteOrigin,
  normalizeTwitterUsername,
  resolveSeoDescription,
  resolveSocialDescription,
  resolveSocialTitle,
  validateTwitterUsername,
} from '../../../lib/seo';
import { isSafeImageSrc, sanitizeSvgContent, validateImageFile } from '../../../lib/validation';
import type { CmsSettings, LinkItem, MasterLogo, SettingsSubTab, SocialsMap, ProfileData } from '../../../types/cms';
import type { CmsSelectOption } from '../ui/CmsSelect.vue';

const {
  settings,
  profile,
  draftWallpaper,
  customLogos = [],
  socials = {},
  links = [],
  activeTab = 'general',
} = defineProps<{
  settings: CmsSettings;
  profile: ProfileData;
  draftWallpaper?: Blob;
  customLogos?: readonly MasterLogo[];
  socials?: SocialsMap;
  links?: readonly LinkItem[];
  activeTab?: SettingsSubTab;
}>();

const emit = defineEmits<{
  (e: 'change', key: keyof CmsSettings, value: CmsSettings[keyof CmsSettings]): void;
  (e: 'glass', value: ProfileData['liquidGlass'], blob?: Blob): void;
  (e: 'processing', value: boolean): void;
  (e: 'tabChange', tab: SettingsSubTab): void;
  (e: 'addLogo', payload: { name: string; image: string }): void;
  (e: 'updateLogo', payload: { id: string; name: string; image?: string }): void;
  (e: 'deleteLogo', id: string): void;
  (e: 'notify', message: string, type: 'success' | 'error' | 'warning' | 'info'): void;
}>();

const settingsTabs: { id: SettingsSubTab; label: string }[] = [
  { id: 'general', label: 'General' },
  { id: 'appearance', label: 'Themes' },
  { id: 'master-logo', label: 'Logo' },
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

const runtimeConfig = useRuntimeConfig();
const faviconInputRef = useTemplateRef<HTMLInputElement>('faviconInput');
const socialImageInputRef = useTemplateRef<HTMLInputElement>('socialImageInput');
const showRemoveConfirm = shallowRef(false);
const showRemoveSocialImageConfirm = shallowRef(false);
const pendingSocialCropFile = shallowRef<File | null>(null);
const showSocialCropper = shallowRef(false);
const faviconError = shallowRef('');
const socialImageError = shallowRef('');
const socialImageDimensionNote = shallowRef('');
const lastValidAccent = shallowRef<string>(DEFAULT_ACCENT_COLOR);

const siteDomain = computed(() => {
  try {
    return new URL(normalizeSiteOrigin(String(runtimeConfig.public.siteUrl || ''))).hostname;
  } catch {
    return 'docs.muffyn.web.id';
  }
});

const draftSeoProfile = computed<ProfileData>(() => ({
  ...profile,
  meta_title: settings.meta_title,
  meta_description: settings.meta_description,
  socialTitle: settings.socialTitle,
  socialDescription: settings.socialDescription,
  socialImageUrl: settings.socialImageUrl,
  socialImageAlt: settings.socialImageAlt,
  socialImageWidth: settings.socialImageWidth,
  socialImageHeight: settings.socialImageHeight,
  twitterUsername: settings.twitterUsername,
}));

const metaDescriptionLength = computed(() => (settings.meta_description || '').length);
const metaDescriptionStatus = computed<'neutral' | 'warning' | 'optimal'>(() => {
  const len = metaDescriptionLength.value;
  if (len === 0) return 'neutral';
  if (len >= 120 && len <= 160) return 'optimal';
  return 'warning';
});
const metaDescriptionGuidance = computed(() => {
  const len = metaDescriptionLength.value;
  if (len === 0) {
    return 'Recommended 120–160 characters. Leave empty to use your profile biography.';
  }
  if (len < 120) {
    return `Too short (${len} characters). Aim for 120–160 characters for stronger search snippets.`;
  }
  if (len > 160) {
    return `Exceeds 160 characters (${len} characters) and may be truncated in search results.`;
  }
  return `Optimal length (${len} / 160 characters).`;
});

const twitterUsernameCheck = computed(() => validateTwitterUsername(settings.twitterUsername));
const handleTwitterBlur = () => {
  const raw = (settings.twitterUsername || '').trim();
  if (!raw) {
    if (settings.twitterUsername) {
      emit('change', 'twitterUsername', '');
    }
    return;
  }
  const check = validateTwitterUsername(raw);
  if (check.valid && check.normalized && check.normalized !== settings.twitterUsername) {
    emit('change', 'twitterUsername', check.normalized);
  } else if (!check.valid) {
    const bare = normalizeTwitterUsername(raw);
    if (bare !== settings.twitterUsername) {
      emit('change', 'twitterUsername', bare);
    }
  }
};

const socialPreviewTitle = computed(() => resolveSocialTitle(draftSeoProfile.value));
const socialPreviewDescription = computed(() => resolveSocialDescription(draftSeoProfile.value));
const socialPreviewImage = computed(() => {
  if (settings.socialImageUrl && isSafeImageSrc(settings.socialImageUrl)) {
    return settings.socialImageUrl;
  }
  const avatar = (profile.avatar || '').trim();
  if (avatar && (avatar.startsWith('https://') || avatar.startsWith('http://'))) {
    return avatar;
  }
  return DEFAULT_OG_IMAGE_PATH;
});
const socialPreviewDescFallback = computed(() => resolveSeoDescription(draftSeoProfile.value));

const rawAccentValue = computed(() => settings.accentColor ?? '');

watch(
  rawAccentValue,
  (val) => {
    const parsed = parseHexColor(val);
    if (parsed) {
      lastValidAccent.value = parsed;
    } else if (!val.trim()) {
      lastValidAccent.value = DEFAULT_ACCENT_COLOR;
    }
  },
  { immediate: true },
);

const effectiveAccentColor = computed(() => lastValidAccent.value);

const isValidHexColor = computed(() => {
  const val = rawAccentValue.value.trim();
  if (!val) return true;
  return parseHexColor(val) !== null;
});

const isDefaultAccent = computed(() => {
  const parsed = parseHexColor(rawAccentValue.value);
  return effectiveAccentColor.value === DEFAULT_ACCENT_COLOR && (!rawAccentValue.value.trim() || parsed === DEFAULT_ACCENT_COLOR);
});

const handleColorPickerInput = (e: Event) => {
  const val = (e.target as HTMLInputElement).value;
  const normalized = parseHexColor(val);
  if (normalized) {
    emit('change', 'accentColor', normalized);
  }
};

const handleHexInput = (e: Event) => {
  const val = (e.target as HTMLInputElement).value;
  emit('change', 'accentColor', val);
};

const handleHexPaste = (e: ClipboardEvent) => {
  const pasted = e.clipboardData?.getData('text') ?? '';
  const normalized = parseHexColor(pasted);
  if (normalized) {
    e.preventDefault();
    emit('change', 'accentColor', normalized);
  }
};

const handleHexBlur = () => {
  const trimmed = rawAccentValue.value.trim();
  if (!trimmed) {
    emit('change', 'accentColor', DEFAULT_ACCENT_COLOR);
    return;
  }
  const normalized = parseHexColor(trimmed);
  if (normalized && normalized !== rawAccentValue.value) {
    emit('change', 'accentColor', normalized);
  }
};

const resetAccentToDefault = () => {
  emit('change', 'accentColor', DEFAULT_ACCENT_COLOR);
};

const selectedFontId = computed(() => normalizePublicFont(settings.fontFamily));

const fontSelectOptions = computed<CmsSelectOption[]>(() =>
  PUBLIC_FONT_OPTIONS.map((font) => ({
    value: font.id,
    label: font.label,
    fontFamily: font.family ?? undefined,
  }))
);

const handleFileInput = async (e: Event) => {
  const target = e.target as HTMLInputElement;
  const file = target.files?.[0];
  target.value = '';
  if (!file) return;

  faviconError.value = '';
  try {
    const check = await validateImageFile(file, {
      maxBytes: 1 * 1024 * 1024,
      allowIco: true,
      allowSvg: true,
    });
    if (!check.valid) {
      const reason = check.reason || 'Invalid favicon file.';
      faviconError.value = reason;
      emit('notify', reason, 'error');
      return;
    }

    const isSvg =
      (file.type || '').toLowerCase() === 'image/svg+xml' ||
      file.name.toLowerCase().endsWith('.svg');

    if (isSvg) {
      const sanitized = sanitizeSvgContent(await file.text());
      if (!sanitized.valid || !sanitized.dataUri) {
        const reason = sanitized.reason || 'Invalid SVG favicon file.';
        faviconError.value = reason;
        emit('notify', reason, 'error');
        return;
      }
      emit('change', 'faviconUrl', sanitized.dataUri);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && isSafeImageSrc(reader.result)) {
        emit('change', 'faviconUrl', reader.result);
      } else {
        const err = 'Unsupported favicon image data format.';
        faviconError.value = err;
        emit('notify', err, 'error');
      }
    };
    reader.onerror = () => {
      const err = 'Could not read selected favicon file.';
      faviconError.value = err;
      emit('notify', err, 'error');
    };
    reader.readAsDataURL(file);
  } catch {
    const err = 'Could not validate selected favicon file.';
    faviconError.value = err;
    emit('notify', err, 'error');
  }
};

const confirmRemoveFavicon = () => {
  emit('change', 'faviconUrl', '');
  showRemoveConfirm.value = false;
};

const handleSocialImageInput = async (e: Event) => {
  const target = e.target as HTMLInputElement;
  const file = target.files?.[0];
  target.value = '';
  if (!file) return;

  socialImageError.value = '';
  socialImageDimensionNote.value = '';
  try {
    const check = await validateImageFile(file, {
      maxBytes: 2 * 1024 * 1024,
      allowWebp: false,
      maxDimension: 4096,
    });
    if (!check.valid) {
      const reason = check.reason || 'Invalid social preview image.';
      socialImageError.value = reason;
      emit('notify', reason, 'error');
      return;
    }

    pendingSocialCropFile.value = file;
    showSocialCropper.value = true;
  } catch {
    const err = 'Could not validate selected social preview image.';
    socialImageError.value = err;
    emit('notify', err, 'error');
  }
};

const handleSocialCropApply = (result: { dataUrl?: string; width: number; height: number }) => {
  showSocialCropper.value = false;
  pendingSocialCropFile.value = null;
  if (!result.dataUrl || !isSafeImageSrc(result.dataUrl)) {
    const err = 'Unsupported social image data format.';
    socialImageError.value = err;
    emit('notify', err, 'error');
    return;
  }
  socialImageError.value = '';
  if (result.width < 600 || result.height < 315) {
    socialImageDimensionNote.value = `Cropped image is ${result.width}×${result.height} px; 1200 × 630 px is recommended for large preview cards.`;
  } else {
    socialImageDimensionNote.value = '';
  }
  emit('change', 'socialImageUrl', result.dataUrl);
  emit('change', 'socialImageWidth', result.width);
  emit('change', 'socialImageHeight', result.height);
};

const handleSocialCropClose = () => {
  showSocialCropper.value = false;
  pendingSocialCropFile.value = null;
};

const confirmRemoveSocialImage = () => {
  socialImageError.value = '';
  socialImageDimensionNote.value = '';
  emit('change', 'socialImageUrl', '');
  emit('change', 'socialImageWidth', undefined);
  emit('change', 'socialImageHeight', undefined);
  showRemoveSocialImageConfirm.value = false;
};

const fieldNotesColors = computed<FieldNotesColors>(() => normalizeFieldNotes(settings.fieldNotes));
const fieldNotesHexDrafts = shallowRef<FieldNotesColors>({ ...fieldNotesColors.value });
const fieldNotesErrors = shallowRef<Record<keyof FieldNotesColors, boolean>>({
  backgroundColor: false,
  titleColor: false,
  descriptionColor: false,
});

watch(
  fieldNotesColors,
  (next) => {
    fieldNotesHexDrafts.value = { ...next };
    fieldNotesErrors.value = { backgroundColor: false, titleColor: false, descriptionColor: false };
  },
  { immediate: true },
);

const fieldNotesColorFields: ReadonlyArray<{
  key: keyof FieldNotesColors;
  id: string;
  label: string;
  defaultHex: string;
}> = [
  { key: 'backgroundColor', id: 'field-notes-bg-color', label: 'Background color', defaultHex: FIELD_NOTES_DEFAULTS.backgroundColor },
  { key: 'titleColor', id: 'field-notes-title-color', label: 'Title color', defaultHex: FIELD_NOTES_DEFAULTS.titleColor },
  { key: 'descriptionColor', id: 'field-notes-desc-color', label: 'Description color', defaultHex: FIELD_NOTES_DEFAULTS.descriptionColor },
];

const updateFieldNotesColor = (key: keyof FieldNotesColors, hex: string) => {
  const next = {
    ...fieldNotesColors.value,
    [key]: hex,
  };
  emit('change', 'fieldNotes', next);
};

const handleFieldNotesPickerInput = (key: keyof FieldNotesColors, e: Event) => {
  const val = (e.target as HTMLInputElement).value;
  const parsed = parseHexColor(val);
  if (parsed) {
    fieldNotesErrors.value = { ...fieldNotesErrors.value, [key]: false };
    updateFieldNotesColor(key, parsed);
  }
};

const handleFieldNotesHexInput = (key: keyof FieldNotesColors, e: Event) => {
  const raw = (e.target as HTMLInputElement).value.trim();
  fieldNotesHexDrafts.value = { ...fieldNotesHexDrafts.value, [key]: raw };
  if (!raw) {
    fieldNotesErrors.value = { ...fieldNotesErrors.value, [key]: false };
    return;
  }
  const parsed = parseHexColor(raw);
  if (parsed) {
    fieldNotesErrors.value = { ...fieldNotesErrors.value, [key]: false };
    updateFieldNotesColor(key, parsed);
  } else {
    fieldNotesErrors.value = { ...fieldNotesErrors.value, [key]: true };
  }
};

const handleFieldNotesHexBlur = (key: keyof FieldNotesColors) => {
  const raw = (fieldNotesHexDrafts.value[key] || '').trim();
  if (!raw) {
    fieldNotesErrors.value = { ...fieldNotesErrors.value, [key]: false };
    updateFieldNotesColor(key, FIELD_NOTES_DEFAULTS[key]);
    return;
  }
  const parsed = parseHexColor(raw);
  if (parsed) {
    fieldNotesErrors.value = { ...fieldNotesErrors.value, [key]: false };
    updateFieldNotesColor(key, parsed);
  } else {
    fieldNotesErrors.value = { ...fieldNotesErrors.value, [key]: false };
    fieldNotesHexDrafts.value = { ...fieldNotesHexDrafts.value, [key]: fieldNotesColors.value[key] };
  }
};

const resetFieldNotesColor = (key: keyof FieldNotesColors) => {
  fieldNotesErrors.value = { ...fieldNotesErrors.value, [key]: false };
  updateFieldNotesColor(key, FIELD_NOTES_DEFAULTS[key]);
};

const resetAllFieldNotesColors = () => {
  fieldNotesErrors.value = { backgroundColor: false, titleColor: false, descriptionColor: false };
  emit('change', 'fieldNotes', { ...FIELD_NOTES_DEFAULTS });
};

watch(selectedFontId, (fontId) => {
  ensurePublicFontLoaded(fontId);
});

onMounted(() => {
  ensurePublicFontLoaded(selectedFontId.value);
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
            ? 'text-[var(--cms-primary-text)]'
            : 'text-[var(--cms-text-secondary)] hover:text-[var(--cms-text-primary)]'
        ]"
        @click="emit('tabChange', tab.id)"
        @keydown="(e) => handleTabKeydown(e, idx)"
      >
        <span>{{ tab.label }}</span>
        <span
          v-if="activeTab === tab.id"
          aria-hidden="true"
          class="absolute left-0 right-0 bottom-0 h-[2.5px] bg-[var(--cms-focus)] rounded-t-full"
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
            <p
              :class="[
                'mt-1.5 text-[12px] leading-[18px]',
                metaDescriptionStatus === 'warning'
                  ? 'text-[var(--cms-yellow-fg)]'
                  : metaDescriptionStatus === 'optimal'
                    ? 'text-[var(--cms-mint-fg)]'
                    : 'cms-helper-text',
              ]"
            >
              {{ metaDescriptionGuidance }}
            </p>
          </div>

          <!-- Full-Width Search Preview Box -->
          <div class="w-full p-4 sm:p-5 rounded-[8px] bg-[var(--cms-canvas)] border border-[var(--cms-border-subtle)] space-y-1.5">
            <div class="text-[12px] leading-[16px] font-medium text-[var(--cms-text-subtle)] mb-2">
              Search snippet preview
            </div>
            <div class="max-w-2xl space-y-1">
              <div class="search-snippet-title text-[15px] leading-[22px] font-medium break-words">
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

      <!-- Social Sharing Section -->
      <section class="cms-surface-card p-6 space-y-5">
        <div>
          <h2 class="cms-section-title">Social sharing</h2>
          <p class="cms-supporting-text mt-0.5">
            Customize how your website appears when shared on social platforms.
          </p>
        </div>

        <div class="space-y-5 w-full min-w-0">
          <div>
            <div class="flex items-center justify-between gap-2 mb-1.5">
              <label class="cms-label !mb-0" for="social-title">Social title</label>
              <span class="cms-tabular cms-supporting-text">
                {{ (settings.socialTitle || '').length }} / 60 recommended
              </span>
            </div>
            <input
              id="social-title"
              name="social_title"
              type="text"
              autocomplete="off"
              :value="settings.socialTitle || ''"
              class="cms-input"
              placeholder="Use meta title"
              @input="(e) => emit('change', 'socialTitle', (e.target as HTMLInputElement).value)"
            />
          </div>

          <div>
            <div class="flex items-center justify-between gap-2 mb-1.5">
              <label class="cms-label !mb-0" for="social-description">Social description</label>
              <span class="cms-tabular cms-supporting-text">
                {{ (settings.socialDescription || '').length }} / 160 recommended
              </span>
            </div>
            <textarea
              id="social-description"
              name="social_description"
              rows="3"
              :value="settings.socialDescription || ''"
              class="cms-input resize-y min-h-[92px]"
              placeholder="Use meta description"
              @input="(e) => emit('change', 'socialDescription', (e.target as HTMLTextAreaElement).value)"
            />
            <p class="cms-helper-text mt-1.5">
              Leave empty to use your SEO meta description ({{ socialPreviewDescFallback.length }} characters).
            </p>
          </div>

          <div>
            <label class="cms-label" for="social-twitter-username">Twitter / X username</label>
            <input
              id="social-twitter-username"
              name="twitter_username"
              type="text"
              autocomplete="off"
              spellcheck="false"
              maxlength="16"
              :value="settings.twitterUsername || ''"
              :class="['cms-input', !twitterUsernameCheck.valid ? 'cms-input-error' : '']"
              placeholder="@username"
              :aria-invalid="!twitterUsernameCheck.valid"
              @input="(e) => emit('change', 'twitterUsername', (e.target as HTMLInputElement).value)"
              @blur="handleTwitterBlur"
            />
            <p v-if="!twitterUsernameCheck.valid" role="alert" class="text-[13px] leading-[20px] font-normal text-[var(--cms-rose-fg)] mt-1.5">
              {{ twitterUsernameCheck.reason }}
            </p>
            <p v-else class="cms-helper-text mt-1.5">
              Optional. Enter with or without <code class="font-mono text-[11px]">@</code> to emit <code class="font-mono text-[11px]">twitter:site</code> attribution.
            </p>
          </div>

          <!-- Social Preview Image -->
          <div class="space-y-3">
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <label class="cms-label !mb-0" for="social-image-upload-btn">Social preview image</label>
              <AdminUiCmsBadge v-if="settings.socialImageUrl && isSafeImageSrc(settings.socialImageUrl)" tone="mint" dot>
                Custom image
              </AdminUiCmsBadge>
              <AdminUiCmsBadge v-else tone="neutral">
                Default fallback
              </AdminUiCmsBadge>
            </div>

            <div class="flex flex-col sm:flex-row items-start gap-5">
              <div class="w-full sm:w-[220px] aspect-[1200/630] rounded-[var(--cms-radius-nav)] bg-[var(--cms-canvas)] border border-[var(--cms-border-subtle)] overflow-hidden shrink-0">
                <img
                  :src="socialPreviewImage"
                  alt="Social sharing preview image"
                  width="220"
                  height="116"
                  class="w-full h-full object-cover"
                />
              </div>

              <div class="flex-1 w-full space-y-2.5">
                <div class="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2">
                  <input
                    id="social-image-upload"
                    ref="socialImageInput"
                    hidden
                    type="file"
                    accept="image/png,image/jpeg"
                    @change="handleSocialImageInput"
                  />
                  <button
                    id="social-image-upload-btn"
                    type="button"
                    class="cms-btn cms-btn-secondary w-full sm:w-auto"
                    @click="socialImageInputRef?.click()"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4 text-[var(--cms-primary-text)]" aria-hidden="true">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" />
                    </svg>
                    <span>{{ settings.socialImageUrl ? 'Change image' : 'Upload image' }}</span>
                  </button>

                  <button
                    v-if="settings.socialImageUrl"
                    type="button"
                    class="cms-btn cms-btn-danger-subtle w-full sm:w-auto"
                    @click="showRemoveSocialImageConfirm = true"
                  >
                    Remove image
                  </button>
                </div>

                <p class="cms-helper-text">
                  Recommended size 1200 × 630 px. PNG or JPG up to 2&nbsp;MB.
                </p>

                <p v-if="socialImageDimensionNote" class="text-[13px] leading-[20px] font-normal text-[var(--cms-yellow-fg)]">
                  {{ socialImageDimensionNote }}
                </p>

                <p v-if="socialImageError" role="alert" class="text-[13px] leading-[20px] font-normal text-[var(--cms-rose-fg)]">
                  {{ socialImageError }}
                </p>
              </div>
            </div>
          </div>

          <!-- Lightweight Social Sharing Preview -->
          <div class="w-full p-4 sm:p-5 rounded-[8px] bg-[var(--cms-canvas)] border border-[var(--cms-border-subtle)] space-y-3">
            <div class="text-[12px] leading-[16px] font-medium text-[var(--cms-text-subtle)]">
              Social sharing preview
            </div>

            <div class="max-w-md rounded-[8px] overflow-hidden bg-[var(--cms-surface)] border border-[var(--cms-border-subtle)]">
              <div class="aspect-[1200/630] w-full bg-[var(--cms-surface-subtle)] border-b border-[var(--cms-border-subtle)] overflow-hidden">
                <img
                  :src="socialPreviewImage"
                  alt="Social card preview"
                  width="448"
                  height="235"
                  class="w-full h-full object-cover"
                />
              </div>
              <div class="p-3.5 space-y-1">
                <div class="text-[11px] leading-[16px] font-medium uppercase tracking-wider text-[var(--cms-text-subtle)] truncate">
                  {{ siteDomain }}
                </div>
                <div class="text-[14px] leading-[20px] font-medium text-[var(--cms-text-primary)] line-clamp-2 break-words">
                  {{ socialPreviewTitle }}
                </div>
                <p class="cms-supporting-text line-clamp-2 break-words">
                  {{ socialPreviewDescription }}
                </p>
              </div>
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
          <AdminUiCmsBadge v-if="settings.faviconUrl && isSafeImageSrc(settings.faviconUrl, { allowSvg: true })" tone="mint" dot>
            Custom icon
          </AdminUiCmsBadge>
          <AdminUiCmsBadge v-else tone="neutral">
            Default icon
          </AdminUiCmsBadge>
        </div>

        <div class="flex flex-col sm:flex-row items-center sm:items-start gap-5">
          <div class="w-16 h-16 rounded-[var(--cms-radius-nav)] bg-[var(--cms-canvas)] border border-[var(--cms-border-subtle)] flex items-center justify-center overflow-hidden p-2 shrink-0">
            <img
              v-if="settings.faviconUrl && isSafeImageSrc(settings.faviconUrl, { allowSvg: true })"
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
              <input
                id="favicon-upload"
                ref="faviconInput"
                hidden
                type="file"
                accept="image/png,image/jpeg,image/webp,.ico,.svg,image/svg+xml"
                @change="handleFileInput"
              />
              <button
                type="button"
                class="cms-btn cms-btn-secondary w-full sm:w-auto"
                @click="faviconInputRef?.click()"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4 text-[var(--cms-primary-text)]" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" />
                </svg>
                <span>{{ settings.faviconUrl ? 'Change image' : 'Upload image' }}</span>
              </button>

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
              Supports PNG, SVG, ICO, JPG, or WebP up to 1&nbsp;MB (SVG vector quality is preserved).
            </p>

            <p v-if="faviconError" role="alert" class="text-[13px] leading-[20px] font-normal text-[var(--cms-rose-fg)]">
              {{ faviconError }}
            </p>
          </div>
        </div>
      </section>
    </div>

    <!-- APPEARANCE TAB: Theme Selector Cards + Typography & Accent -->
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

        <!-- Selectable Visual Preview Cards (all 6 reflect live Global Accent Color) -->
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
                ? 'border-[var(--cms-focus)] bg-[var(--cms-blue-bg)]/45 ring-1 ring-[var(--cms-focus)]'
                : 'border-[var(--cms-border-subtle)] bg-[var(--cms-surface)] hover:border-[var(--cms-border-default)] hover:bg-[var(--cms-canvas)]'
            ]"
            @click="emit('change', 'active_theme', item.id)"
          >
            <!-- Contained Theme Preview Thumbnail -->
            <ThemePreview
              :profile-name="profile.name"
              :theme="item.id"
              :clean-light-layout="settings.cleanLightLayout || 'bento'"
              :field-notes="fieldNotesColors"
              :style="derivePublicAccentTokens(effectiveAccentColor, item.id)"
            />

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

        <!-- Bento Layout Style (visible for Soft Bento and Midnight Bento) -->
        <div
          v-if="settings.active_theme === 'clean-light' || settings.active_theme === 'pitch-dark'"
          class="pt-5 border-t border-[var(--cms-border-subtle)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <div>
            <div class="cms-label !mb-0.5">Layout Style</div>
            <p class="cms-supporting-text">
              Choose how links are arranged for all visitors in Soft Bento and Midnight Bento.
            </p>
          </div>

          <div
            role="radiogroup"
            aria-label="Layout Style"
            class="inline-flex items-center p-1 rounded-[var(--cms-radius-control)] bg-[var(--cms-surface-subtle)] border border-[var(--cms-border-subtle)] shrink-0 self-start sm:self-auto"
          >
            <button
              v-for="option in ([
                { id: 'bento', label: 'Bento Grid' },
                { id: 'list', label: 'Classic List' },
              ] as const)"
              :key="option.id"
              type="button"
              role="radio"
              :aria-checked="(settings.cleanLightLayout || 'bento') === option.id"
              :class="[
                'inline-flex items-center gap-2 min-h-[32px] max-sm:min-h-[38px] px-3 py-1.5 rounded-[5px] text-[13px] leading-[18px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cms-focus)]',
                (settings.cleanLightLayout || 'bento') === option.id
                  ? 'bg-[var(--cms-surface)] text-[var(--cms-primary-text)] shadow-sm ring-1 ring-[var(--cms-border-subtle)]'
                  : 'text-[var(--cms-text-secondary)] hover:text-[var(--cms-text-primary)]'
              ]"
              @click="emit('change', 'cleanLightLayout', option.id)"
            >
              <svg
                v-if="option.id === 'bento'"
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
                class="w-4 h-4 shrink-0"
                aria-hidden="true"
              >
                <rect x="3" y="3" width="7" height="7" rx="1" />
                <rect x="14" y="3" width="7" height="7" rx="1" />
                <rect x="3" y="14" width="7" height="7" rx="1" />
                <rect x="14" y="14" width="7" height="7" rx="1" />
              </svg>
              <svg
                v-else
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
                class="w-4 h-4 shrink-0"
                aria-hidden="true"
              >
                <path d="M4 6h.01M4 12h.01M4 18h.01M9 6h11M9 12h11M9 18h11" />
              </svg>
              <span>{{ option.label }}</span>
            </button>
          </div>
        </div>
      </section>

      <LazyAdminGlassEditor
        v-if="activeTab === 'appearance' && settings.active_theme === 'fluent'"
        :profile="profile"
        :links="links"
        :logos="customLogos"
        :draft="draftWallpaper"
        :accent="effectiveAccentColor"
        @change="(value, blob) => emit('glass', value, blob)"
        @processing="emit('processing', $event)"
      />

      <!-- Field Notes Colors Section (visible only when Field Notes is active) -->
      <section
        v-if="activeTab === 'appearance' && settings.active_theme === 'solarized'"
        class="cms-surface-card p-6 space-y-5"
      >
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 class="cms-section-title">Colors</h2>
            <p class="cms-supporting-text mt-0.5">
              Customize the paper background, title, and description colors for Field Notes.
            </p>
          </div>
          <button
            type="button"
            class="cms-btn cms-btn-secondary cms-btn-sm"
            @click="resetAllFieldNotesColors"
          >
            Reset All Colors
          </button>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div v-for="field in fieldNotesColorFields" :key="field.key" class="min-w-0">
            <label class="cms-label" :for="field.id">{{ field.label }}</label>
            <div class="flex items-center gap-2">
              <label
                class="relative w-10 h-10 max-sm:w-11 max-sm:h-11 rounded-[var(--cms-radius-control)] border border-[var(--cms-border-default)] shrink-0 shadow-sm cursor-pointer overflow-hidden focus-within:ring-2 focus-within:ring-[var(--cms-focus)] focus-within:ring-offset-1"
                :style="{ backgroundColor: fieldNotesColors[field.key] }"
                :title="`Pick ${field.label.toLowerCase()}`"
              >
                <input
                  type="color"
                  :value="fieldNotesColors[field.key]"
                  :aria-label="`Pick ${field.label.toLowerCase()}`"
                  class="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  @input="(e) => handleFieldNotesPickerInput(field.key, e)"
                />
              </label>

              <div class="relative flex-1 min-w-0">
                <input
                  :id="field.id"
                  type="text"
                  spellcheck="false"
                  autocomplete="off"
                  maxlength="7"
                  :value="fieldNotesHexDrafts[field.key]"
                  :class="['cms-input pr-11 font-mono uppercase', fieldNotesErrors[field.key] ? 'cms-input-error' : '']"
                  :placeholder="field.defaultHex"
                  :aria-invalid="fieldNotesErrors[field.key]"
                  @input="(e) => handleFieldNotesHexInput(field.key, e)"
                  @blur="handleFieldNotesHexBlur(field.key)"
                />
                <span class="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-medium text-[var(--cms-text-subtle)] font-mono pointer-events-none select-none">
                  HEX
                </span>
              </div>

              <button
                type="button"
                class="cms-btn cms-btn-secondary cms-btn-sm shrink-0"
                @click="resetFieldNotesColor(field.key)"
              >
                Reset
              </button>
            </div>

            <p v-if="fieldNotesErrors[field.key]" role="alert" class="text-[12px] leading-[18px] text-[var(--cms-rose-fg)] mt-1.5">
              Enter a valid 3- or 6-digit HEX color.
            </p>
          </div>
        </div>
      </section>

      <!-- Typography & Accent Section (2-Column Balanced Grid) -->
      <section class="cms-surface-card p-6 space-y-5">
        <div>
          <h2 class="cms-section-title">Typography &amp; accent</h2>
          <p class="cms-supporting-text mt-0.5">
            Customize your public font and the accent color used across your space and CMS.
          </p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          <!-- Left Column: Font Family -->
          <div class="min-w-0">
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
              Applies to your public website.
            </p>
          </div>

          <!-- Right Column: Global Accent Color -->
          <div class="min-w-0">
            <label class="cms-label" for="global-accent-color">Accent color</label>
            <div class="flex items-center gap-2.5">
              <label
                class="relative w-10 h-10 max-sm:w-11 max-sm:h-11 rounded-[var(--cms-radius-control)] border border-[var(--cms-border-default)] shrink-0 shadow-sm cursor-pointer overflow-hidden focus-within:ring-2 focus-within:ring-[var(--cms-focus)] focus-within:ring-offset-1"
                :style="{ backgroundColor: effectiveAccentColor }"
                title="Pick accent color"
              >
                <input
                  type="color"
                  :value="effectiveAccentColor"
                  aria-label="Pick accent color"
                  class="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  @input="handleColorPickerInput"
                />
              </label>

              <div class="relative flex-1 min-w-0">
                <input
                  id="global-accent-color"
                  name="accent_color"
                  type="text"
                  spellcheck="false"
                  autocomplete="off"
                  maxlength="7"
                  :value="rawAccentValue"
                  :class="['cms-input pr-11 font-mono uppercase', !isValidHexColor ? 'cms-input-error' : '']"
                  placeholder="#63B7B7"
                  :aria-invalid="!isValidHexColor"
                  @input="handleHexInput"
                  @paste="handleHexPaste"
                  @blur="handleHexBlur"
                />
                <span class="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-medium text-[var(--cms-text-subtle)] font-mono pointer-events-none select-none">
                  HEX
                </span>
              </div>

              <button
                type="button"
                class="cms-btn cms-btn-secondary shrink-0 !min-h-[40px] max-sm:!min-h-[44px] px-3"
                :disabled="isDefaultAccent"
                @click="resetAccentToDefault"
              >
                Reset
              </button>
            </div>

            <p v-if="!isValidHexColor" role="alert" class="text-[13px] leading-[20px] font-normal text-[var(--cms-rose-fg)] mt-1.5">
              Enter a valid 3- or 6-digit HEX color (for example <code class="font-mono text-[12px]">#63B7B7</code>).
            </p>
            <p class="cms-helper-text mt-1.5">
              Applies to all public themes and your CMS.
            </p>
          </div>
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
      description="Your site will fall back to the default Muffyn Space icons after saving."
      confirm-label="Remove favicon"
      cancel-label="Cancel"
      tone="danger"
      @confirm="confirmRemoveFavicon"
      @close="showRemoveConfirm = false"
    />

    <AdminUiCmsDialog
      :open="showRemoveSocialImageConfirm"
      title="Remove social preview image?"
      description="Shared links will fall back to your public profile image or default social preview card after saving."
      confirm-label="Remove image"
      cancel-label="Cancel"
      tone="danger"
      @confirm="confirmRemoveSocialImage"
      @close="showRemoveSocialImageConfirm = false"
    />

    <LazyAdminImageCropper
      v-if="showSocialCropper && pendingSocialCropFile"
      :file="pendingSocialCropFile"
      title="Crop social sharing image"
      description="Frame your 1200:630 Open Graph preview image (up to 1200×630 px)."
      :presets="['1200:630']"
      initial-preset="1200:630"
      :max-out-width="1200"
      :max-out-height="630"
      :preserve-png="true"
      @apply="handleSocialCropApply"
      @close="handleSocialCropClose"
    />
  </div>
</template>

<style scoped>
.search-snippet-title {
  color: #1A0DAB;
}

:global([data-cms-theme="dark"]) .search-snippet-title {
  color: #8AB4F8;
}
</style>
