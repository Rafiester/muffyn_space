<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, shallowRef, useId, useTemplateRef, watch } from 'vue';
import {
  getAllMasterLogos,
  NO_LINK_ICON,
  resolveMasterLogo,
} from '../../../lib/logoRegistry';
import {
  buildPublicPdfPath,
  documentStore,
  formatPdfDate,
  formatPdfSize,
  isInternalPdfPath,
  isSafePdfStorageUrl,
  validatePdfFile,
  type LinkDocumentMeta,
} from '../../../lib/pdfDocument';
import { validateLinkFields } from '../../../lib/validation';
import type { DraftPdfEntry } from '../../../composables/useProfileData';
import type { LinkItem, MasterLogo } from '../../../types/cms';
import UiSocialLogoIcon from '../../ui/SocialLogoIcon.vue';
import type { CmsSelectOption } from '../ui/CmsSelect.vue';

const {
  link,
  idx,
  total,
  customLogos = [],
  savedDocument = null,
  draftPdf = null,
  expanded = false,
  isReorderMode = false,
  isHighlighted = false,
  forceValidation = false,
} = defineProps<{
  link: LinkItem;
  idx: number;
  total: number;
  customLogos?: readonly MasterLogo[];
  savedDocument?: LinkDocumentMeta | null;
  draftPdf?: DraftPdfEntry | null;
  expanded?: boolean;
  isReorderMode?: boolean;
  isHighlighted?: boolean;
  forceValidation?: boolean;
}>();

const emit = defineEmits<{
  (e: 'toggleExpand', id: string): void;
  (e: 'linkChange', index: number, key: keyof LinkItem, value: LinkItem[keyof LinkItem]): void;
  (e: 'moveLink', index: number, direction: -1 | 1): void;
  (e: 'deleteLink', index: number): void;
  (e: 'pdfSelect', index: number, linkId: string, file: File): void;
  (e: 'pdfRemove', index: number, linkId: string): void;
  (e: 'manageLogos'): void;
  (e: 'notify', message: string, type: 'success' | 'error' | 'warning' | 'info'): void;
}>();

const uid = useId();
const panelId = `link-editor-panel-${uid}`;
const cardRef = useTemplateRef<HTMLElement>('card');
const titleInputRef = useTemplateRef<HTMLInputElement>('titleInput');
const urlInputRef = useTemplateRef<HTMLInputElement>('urlInput');
const pdfInputRef = useTemplateRef<HTMLInputElement>('pdfInput');

const titleTouched = shallowRef(false);
const urlTouched = shallowRef(false);
const pdfError = shallowRef('');
const isPdfMode = shallowRef(Boolean(draftPdf || savedDocument || isInternalPdfPath(link.url)));
const stashedExternalUrl = shallowRef(!isInternalPdfPath(link.url) ? link.url : '');
const stashedPdfUrl = shallowRef(isInternalPdfPath(link.url) ? link.url : '');
let tempPreviewUrl: string | null = null;

const logoOptions = computed<CmsSelectOption[]>(() => [
  { value: NO_LINK_ICON, label: 'No icon' },
  ...getAllMasterLogos(customLogos).map((logo) => ({
    value: logo.id,
    label: logo.name,
  })),
]);

const isNoIcon = computed(() => !link.icon || link.icon === NO_LINK_ICON);
const resolvedLogo = computed(() =>
  isNoIcon.value ? null : resolveMasterLogo(link.icon, customLogos)
);
const selectorLogoValue = computed(() => {
  if (isNoIcon.value) return NO_LINK_ICON;
  return resolvedLogo.value?.id || '';
});

const TITLE_RECOMMENDED_CHARS = 35;
const DESCRIPTION_RECOMMENDED_CHARS = 75;

const titleLength = computed(() => link.title.length);
const descriptionLength = computed(() => link.description.length);

const isPublished = computed(() => link.is_active !== false);
const activeDocumentMeta = computed<LinkDocumentMeta | null>(
  () => draftPdf?.meta || savedDocument || null,
);
const displayTitle = computed(() => link.title.trim() || 'Untitled link');
const displayUrl = computed(() => {
  if (isPdfMode.value && activeDocumentMeta.value) {
    return `${activeDocumentMeta.value.filename} · ${formatPdfSize(activeDocumentMeta.value.sizeBytes)}`;
  }
  return link.url.trim() || (isPdfMode.value ? 'No PDF uploaded' : 'No destination URL');
});

const validation = computed(() =>
  validateLinkFields(link, {
    isPdf: isPdfMode.value,
    hasAttachedPdf: Boolean(activeDocumentMeta.value),
  }),
);

watch(
  () => [Boolean(draftPdf), Boolean(savedDocument), isInternalPdfPath(link.url)] as const,
  ([hasDraft, hasSaved, hasPdfUrl]) => {
    if (hasDraft || hasSaved || hasPdfUrl) {
      isPdfMode.value = true;
      if (hasPdfUrl) stashedPdfUrl.value = link.url;
    } else if (!link.url.trim() && !stashedExternalUrl.value) {
      // Keep current toggle when intentionally toggled by user
    }
  },
);

const togglePdfMode = () => {
  pdfError.value = '';
  const next = !isPdfMode.value;
  isPdfMode.value = next;

  if (next) {
    if (!isInternalPdfPath(link.url)) {
      stashedExternalUrl.value = link.url;
    }
    const restoredPdfUrl =
      stashedPdfUrl.value ||
      (activeDocumentMeta.value ? buildPublicPdfPath(activeDocumentMeta.value.filename) : '');
    emit('linkChange', idx, 'url', restoredPdfUrl);
  } else {
    if (isInternalPdfPath(link.url)) {
      stashedPdfUrl.value = link.url;
    }
    emit('linkChange', idx, 'url', stashedExternalUrl.value);
  }
};

const handlePdfFileInput = async (e: Event) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;

  pdfError.value = '';
  const check = await validatePdfFile(file);
  if (!check.valid) {
    const reason = check.reason || 'Invalid PDF file.';
    pdfError.value = reason;
    emit('notify', reason, 'error');
    return;
  }

  isPdfMode.value = true;
  emit('pdfSelect', idx, link.id, file);
};

const handleRemovePdf = () => {
  pdfError.value = '';
  stashedPdfUrl.value = '';
  emit('pdfRemove', idx, link.id);
};

const handlePreviewPdf = async () => {
  if (typeof window === 'undefined') return;
  if (draftPdf?.file) {
    if (tempPreviewUrl) URL.revokeObjectURL(tempPreviewUrl);
    tempPreviewUrl = URL.createObjectURL(draftPdf.file);
    window.open(tempPreviewUrl, '_blank', 'noopener,noreferrer');
    return;
  }

  if (savedDocument) {
    if (savedDocument.storageUrl.startsWith('pdf:')) {
      try {
        const blob = await documentStore(savedDocument.storageUrl, 'read');
        if (blob) {
          if (tempPreviewUrl) URL.revokeObjectURL(tempPreviewUrl);
          tempPreviewUrl = URL.createObjectURL(blob);
          window.open(tempPreviewUrl, '_blank', 'noopener,noreferrer');
          return;
        }
      } catch {
        emit('notify', 'Could not open local PDF preview.', 'error');
        return;
      }
    } else if (isSafePdfStorageUrl(savedDocument.storageUrl)) {
      window.open(buildPublicPdfPath(savedDocument.filename), '_blank', 'noopener,noreferrer');
      return;
    }
  }
  emit('notify', 'Upload a PDF document first to preview it.', 'info');
};

onBeforeUnmount(() => {
  if (tempPreviewUrl) {
    URL.revokeObjectURL(tempPreviewUrl);
    tempPreviewUrl = null;
  }
});

const visibleTitleError = computed(() =>
  forceValidation || titleTouched.value ? validation.value.titleError : null
);

const visibleUrlError = computed(() => {
  if (forceValidation || urlTouched.value) {
    return validation.value.urlError;
  }
  // Show protocol syntax errors immediately when user has typed a non-empty URL
  return link.url.trim() ? validation.value.urlError : null;
});

const hasVisibleError = computed(() =>
  Boolean(visibleTitleError.value || visibleUrlError.value)
);

const scrollAndFocus = async (field: 'title' | 'url' = 'title') => {
  await nextTick();
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  cardRef.value?.scrollIntoView({
    behavior: reducedMotion ? 'auto' : 'smooth',
    block: 'center',
  });

  requestAnimationFrame(() => {
    const targetInput = field === 'url' ? urlInputRef.value : titleInputRef.value;
    targetInput?.focus({ preventScroll: true });
  });
};

defineExpose({
  scrollAndFocus,
});

const onLogoSelectChange = (value: string) => {
  emit('linkChange', idx, 'icon', value || NO_LINK_ICON);
};

const handleSummaryClick = () => {
  if (isReorderMode) return;
  emit('toggleExpand', link.id);
};
</script>

<template>
  <article
    ref="card"
    :class="[
      'cms-surface-card rounded-[10px] scroll-mt-4 scroll-mb-6 transition-[border-color,background-color,box-shadow] duration-200',
      isHighlighted
        ? 'border-[var(--cms-focus)] ring-2 ring-[var(--cms-focus-ring-soft)]'
        : expanded
          ? 'border-[var(--cms-border-default)]'
          : '',
      isReorderMode ? 'cursor-grab active:cursor-grabbing' : ''
    ]"
  >
    <!-- Compact Summary Row -->
    <div class="min-h-[76px] px-4 sm:px-5 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 sm:gap-4">
      <!-- Left + Center Clickable Summary Button -->
      <button
        type="button"
        :disabled="isReorderMode"
        :aria-expanded="!isReorderMode && expanded"
        :aria-controls="panelId"
        class="flex-1 min-w-0 flex items-center gap-3.5 text-left rounded-[6px] -m-1.5 p-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cms-focus)] disabled:cursor-grab"
        @click="handleSummaryClick"
      >
        <!-- Reorder Drag Handle -->
        <span
          v-if="isReorderMode"
          class="text-[var(--cms-text-subtle)] shrink-0 flex items-center"
          aria-hidden="true"
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-5 h-5">
            <path stroke-linecap="round" stroke-linejoin="round" d="M3.75 9h16.5m-16.5 6.75h16.5" />
          </svg>
        </span>

        <!-- Link Icon Thumbnail (40px) -->
        <span
          :class="[
            'w-10 h-10 rounded-[8px] bg-[var(--cms-surface-subtle)] border border-[var(--cms-border-subtle)] flex items-center justify-center shrink-0 overflow-hidden transition-opacity text-[var(--cms-text-secondary)]',
            !isPublished ? 'opacity-60' : ''
          ]"
          aria-hidden="true"
        >
          <svg
            v-if="isNoIcon"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            stroke-width="1.8"
            stroke="currentColor"
            class="w-[18px] h-[18px] text-[var(--cms-text-subtle)] opacity-60"
          >
            <path stroke-linecap="round" stroke-linejoin="round" d="M5 12h14" />
          </svg>
          <UiSocialLogoIcon
            v-else
            :icon="link.icon"
            :custom-logos="customLogos"
            size-class="w-5 h-5"
            :stroke-width="1.8"
          />
        </span>

        <!-- Title & URL Summary -->
        <span :class="['flex-1 min-w-0 block', !isPublished ? 'opacity-70' : '']">
          <span class="flex items-center gap-2 min-w-0">
            <span
              :class="[
                'text-[14px] sm:text-[15px] leading-[22px] font-medium truncate',
                link.title.trim() ? 'text-[var(--cms-text-primary)]' : 'text-[var(--cms-text-subtle)]'
              ]"
            >
              {{ displayTitle }}
            </span>
            <AdminUiCmsBadge v-if="hasVisibleError" tone="rose" class="shrink-0">
              Incomplete
            </AdminUiCmsBadge>
          </span>
          <span class="block text-[13px] leading-[20px] font-light text-[var(--cms-text-secondary)] truncate">
            {{ displayUrl }}
          </span>
        </span>
      </button>

      <!-- Right Controls (Reorder Mode vs Normal Mode) -->
      <div
        v-if="isReorderMode"
        class="flex items-center gap-1.5 shrink-0 max-sm:w-full max-sm:justify-end max-sm:pt-2 max-sm:border-t max-sm:border-[var(--cms-border-subtle)]"
      >
        <AdminUiCmsTooltip text="Move up" :disabled="idx === 0">
          <template #default="{ tooltipId }">
            <button
              type="button"
              :disabled="idx === 0"
              class="cms-btn cms-btn-secondary cms-btn-icon"
              aria-label="Move link up"
              :aria-describedby="tooltipId"
              @click="emit('moveLink', idx, -1)"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="m4.5 15.75 7.5-7.5 7.5 7.5" />
              </svg>
            </button>
          </template>
        </AdminUiCmsTooltip>

        <AdminUiCmsTooltip text="Move down" :disabled="idx === total - 1">
          <template #default="{ tooltipId }">
            <button
              type="button"
              :disabled="idx === total - 1"
              class="cms-btn cms-btn-secondary cms-btn-icon"
              aria-label="Move link down"
              :aria-describedby="tooltipId"
              @click="emit('moveLink', idx, 1)"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
              </svg>
            </button>
          </template>
        </AdminUiCmsTooltip>
      </div>

      <div
        v-else
        class="flex items-center gap-3 shrink-0 max-sm:w-full max-sm:justify-between max-sm:pt-2.5 max-sm:border-t max-sm:border-[var(--cms-border-subtle)]"
      >
        <div class="flex items-center gap-3">
          <!-- Featured Star Button -->
          <AdminUiCmsTooltip :text="link.featured ? 'Remove from featured' : 'Mark as featured'">
            <template #default="{ tooltipId }">
              <button
                type="button"
                :aria-pressed="link.featured"
                :aria-label="link.featured ? 'Remove from featured' : 'Mark as featured'"
                :aria-describedby="tooltipId"
                :class="[
                  'w-9 h-9 rounded-[6px] inline-flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cms-focus)]',
                  link.featured
                    ? 'bg-[var(--cms-peach-bg)] text-[var(--cms-peach-fg)] hover:brightness-95'
                    : 'bg-transparent text-[var(--cms-text-subtle)] hover:bg-[var(--cms-surface-hovered)] hover:text-[var(--cms-text-primary)]'
                ]"
                @click="emit('linkChange', idx, 'featured', !link.featured)"
              >
                <svg
                  v-if="link.featured"
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  class="w-[18px] h-[18px]"
                  aria-hidden="true"
                >
                  <path fill-rule="evenodd" d="M10.788 3.21c.448-1.077 1.976-1.077 2.424 0l2.082 5.006 5.404.434c1.164.093 1.636 1.545.749 2.305l-4.117 3.527 1.257 5.273c.271 1.136-.964 2.033-1.96 1.425L12 18.354 7.373 21.18c-.996.608-2.231-.29-1.96-1.425l1.257-5.273-4.117-3.527c-.887-.76-.415-2.212.749-2.305l5.404-.434 2.082-5.005Z" clip-rule="evenodd" />
                </svg>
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
                  <path stroke-linecap="round" stroke-linejoin="round" d="M11.48 3.499a.562.562 0 0 1 1.04 0l2.125 5.111a.563.563 0 0 0 .475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 0 0-.182.557l1.285 5.385a.562.562 0 0 1-.84.61l-4.725-2.885a.562.562 0 0 0-.586 0L6.982 20.54a.562.562 0 0 1-.84-.61l1.285-5.386a.562.562 0 0 0-.182-.557l-4.204-3.602a.562.562 0 0 1 .321-.988l5.518-.442a.563.563 0 0 0 .475-.345L11.48 3.5Z" />
                </svg>
              </button>
            </template>
          </AdminUiCmsTooltip>

          <!-- Single Active Toggle Switch -->
          <AdminUiCmsTooltip :text="isPublished ? 'Active on public page' : 'Inactive (hidden)'">
            <template #default="{ tooltipId }">
              <button
                type="button"
                role="switch"
                :aria-checked="isPublished"
                :aria-label="`${displayTitle} active status`"
                :aria-describedby="tooltipId"
                class="inline-flex items-center gap-2 h-9 px-1.5 rounded-[6px] hover:bg-[var(--cms-surface-hovered)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cms-focus)] transition-colors"
                @click="emit('linkChange', idx, 'is_active', !isPublished)"
              >
                <span
                  :class="[
                    'w-8 h-[18px] rounded-full p-0.5 transition-colors flex items-center shrink-0',
                    isPublished ? 'bg-[var(--cms-switch-active)]' : 'bg-[var(--cms-border-default)]'
                  ]"
                  aria-hidden="true"
                >
                  <span
                    :class="[
                      'w-3.5 h-3.5 rounded-full bg-white shadow-sm transition-transform',
                      isPublished ? 'translate-x-3.5' : 'translate-x-0'
                    ]"
                  />
                </span>
                <span class="hidden md:inline text-[13px] leading-[18px] font-normal text-[var(--cms-text-secondary)]">
                  {{ isPublished ? 'Active' : 'Hidden' }}
                </span>
              </button>
            </template>
          </AdminUiCmsTooltip>
        </div>

        <div class="flex items-center gap-1.5">
          <!-- Three-Dot More Actions Menu -->
          <AdminUiCmsDropdownMenu align="right" :min-width="180" :menu-label="`Actions for ${displayTitle}`">
            <template #trigger="{ open, toggle, menuId }">
              <button
                type="button"
                class="cms-btn cms-btn-subtle cms-btn-icon"
                aria-label="More link actions"
                aria-haspopup="menu"
                :aria-expanded="open"
                :aria-controls="menuId"
                @click="toggle"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-[18px] h-[18px]" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M12 6.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5ZM12 12.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5ZM12 18.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5Z" />
                </svg>
              </button>
            </template>

            <AdminUiCmsDropdownItem
              :label="expanded ? 'Collapse editor' : 'Edit link'"
              @select="emit('toggleExpand', link.id)"
            >
              <template #icon>
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4">
                  <path stroke-linecap="round" stroke-linejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L6.832 19.82a4.5 4.5 0 0 1-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 0 1 1.13-1.897L16.863 4.487Zm0 0L19.5 7.125" />
                </svg>
              </template>
            </AdminUiCmsDropdownItem>

            <AdminUiCmsDropdownItem
              label="Move up"
              :disabled="idx === 0"
              @select="emit('moveLink', idx, -1)"
            >
              <template #icon>
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4">
                  <path stroke-linecap="round" stroke-linejoin="round" d="m4.5 15.75 7.5-7.5 7.5 7.5" />
                </svg>
              </template>
            </AdminUiCmsDropdownItem>

            <AdminUiCmsDropdownItem
              label="Move down"
              :disabled="idx === total - 1"
              @select="emit('moveLink', idx, 1)"
            >
              <template #icon>
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4">
                  <path stroke-linecap="round" stroke-linejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
                </svg>
              </template>
            </AdminUiCmsDropdownItem>

            <div class="my-1 border-t border-[var(--cms-border-subtle)]" role="separator" />

            <AdminUiCmsDropdownItem
              label="Delete link"
              destructive
              @select="emit('deleteLink', idx)"
            >
              <template #icon>
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4">
                  <path stroke-linecap="round" stroke-linejoin="round" d="m14.74 9-.34 9m-4.72 0-.34-9m9.96-3.243a3.003 3.003 0 0 0-3-2.731H12h-1.682a3.003 3.003 0 0 0-3 2.731M19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H8.25A2.25 2.25 0 0 1 6 18.75V14m12-6.875h-12" />
                </svg>
              </template>
            </AdminUiCmsDropdownItem>
          </AdminUiCmsDropdownMenu>

          <!-- Expand / Collapse Chevron Button -->
          <button
            type="button"
            class="cms-btn cms-btn-subtle cms-btn-icon"
            :aria-expanded="expanded"
            :aria-controls="panelId"
            :aria-label="expanded ? 'Collapse link editor' : 'Expand link editor'"
            @click="emit('toggleExpand', link.id)"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke-width="2"
              stroke="currentColor"
              :class="[
                'w-[18px] h-[18px] transition-transform duration-150',
                expanded ? 'rotate-180 text-[var(--cms-primary-text)]' : 'text-[var(--cms-text-subtle)]'
              ]"
              aria-hidden="true"
            >
              <path stroke-linecap="round" stroke-linejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
            </svg>
          </button>
        </div>
      </div>
    </div>

    <!-- Expanded Inline Editor -->
    <div
      v-if="expanded && !isReorderMode"
      :id="panelId"
      class="px-4 sm:px-5 py-5 border-t border-[var(--cms-border-subtle)] bg-[var(--cms-surface)] rounded-b-[10px]"
    >
      <div class="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
        <!-- Link Title -->
        <div class="md:col-span-6">
          <div class="flex items-center justify-between gap-2 mb-1.5">
            <label :for="`link-title-${link.id}`" class="cms-label !mb-0">
              Link title <span class="text-[var(--cms-rose-fg)]" aria-hidden="true">*</span>
            </label>
            <span
              :class="[
                'cms-tabular text-[12px] leading-[16px]',
                titleLength > TITLE_RECOMMENDED_CHARS
                  ? 'text-[var(--cms-yellow-fg)] font-medium'
                  : 'text-[var(--cms-text-subtle)]'
              ]"
            >
              {{ titleLength }} / {{ TITLE_RECOMMENDED_CHARS }} recommended
            </span>
          </div>
          <input
            :id="`link-title-${link.id}`"
            ref="titleInput"
            :name="`link_title_${link.id}`"
            type="text"
            autocomplete="off"
            required
            :value="link.title"
            :class="['cms-input', visibleTitleError ? 'cms-input-error' : '']"
            placeholder="Enter a title"
            @blur="titleTouched = true"
            @input="(e) => emit('linkChange', idx, 'title', (e.target as HTMLInputElement).value)"
          />
          <p v-if="visibleTitleError" role="alert" class="text-[13px] leading-[20px] font-normal text-[var(--cms-rose-fg)] mt-1">
            {{ visibleTitleError }}
          </p>
          <p v-else class="cms-helper-text mt-1">
            Recommended to keep titles on one line on desktop.
          </p>
        </div>

        <!-- Destination URL or Upload PDF -->
        <div class="md:col-span-6 space-y-2">
          <div class="flex items-center justify-between gap-2">
            <label :for="isPdfMode ? `link-pdf-${link.id}` : `link-url-${link.id}`" class="cms-label !mb-0">
              {{ isPdfMode ? 'PDF document' : 'Destination URL' }}
              <span class="text-[var(--cms-rose-fg)]" aria-hidden="true">*</span>
            </label>

            <button
              type="button"
              role="switch"
              :aria-checked="isPdfMode"
              :aria-label="`Upload PDF for ${displayTitle}`"
              class="inline-flex items-center gap-2 text-[12px] leading-[16px] font-medium text-[var(--cms-text-secondary)] hover:text-[var(--cms-text-primary)] rounded-[6px] px-1.5 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cms-focus)]"
              @click="togglePdfMode"
            >
              <span>Upload PDF</span>
              <span
                :class="[
                  'w-7 h-4 rounded-full p-0.5 transition-colors flex items-center shrink-0',
                  isPdfMode ? 'bg-[var(--cms-switch-active)]' : 'bg-[var(--cms-border-default)]'
                ]"
                aria-hidden="true"
              >
                <span
                  :class="[
                    'w-3 h-3 rounded-full bg-white shadow-sm transition-transform',
                    isPdfMode ? 'translate-x-3' : 'translate-x-0'
                  ]"
                />
              </span>
            </button>
          </div>

          <div v-if="!isPdfMode">
            <input
              :id="`link-url-${link.id}`"
              ref="urlInput"
              :name="`link_url_${link.id}`"
              type="url"
              spellcheck="false"
              autocomplete="off"
              required
              :value="link.url"
              :class="['cms-input', visibleUrlError ? 'cms-input-error' : '']"
              placeholder="https://example.com"
              @blur="urlTouched = true"
              @input="(e) => {
                const val = (e.target as HTMLInputElement).value;
                stashedExternalUrl = val;
                emit('linkChange', idx, 'url', val);
              }"
            />
          </div>

          <div
            v-else
            class="rounded-[var(--cms-radius-control)] border border-[var(--cms-border-subtle)] bg-[var(--cms-canvas)] p-3 space-y-2.5"
          >
            <input
              :id="`link-pdf-${link.id}`"
              ref="pdfInput"
              hidden
              type="file"
              accept="application/pdf,.pdf"
              @change="handlePdfFileInput"
            />

            <div v-if="activeDocumentMeta" class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <div class="flex items-center gap-1.5 text-[13px] leading-[18px] font-medium text-[var(--cms-text-primary)]">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4 text-[var(--cms-primary-text)] shrink-0" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
                  </svg>
                  <span class="truncate">{{ activeDocumentMeta.filename }}</span>
                </div>
                <p class="text-[12px] leading-[16px] text-[var(--cms-text-secondary)] mt-0.5 cms-tabular">
                  {{ formatPdfSize(activeDocumentMeta.sizeBytes) }} • {{ formatPdfDate(activeDocumentMeta.uploadedAt) }}
                  <span v-if="draftPdf"> (Pending save)</span>
                </p>
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <button
                type="button"
                class="cms-btn cms-btn-secondary cms-btn-sm"
                @click="pdfInputRef?.click()"
              >
                {{ activeDocumentMeta ? 'Replace PDF' : 'Upload PDF' }}
              </button>

              <button
                v-if="activeDocumentMeta"
                type="button"
                class="cms-btn cms-btn-secondary cms-btn-sm"
                @click="handlePreviewPdf"
              >
                Preview
              </button>

              <button
                v-if="activeDocumentMeta"
                type="button"
                class="cms-btn cms-btn-danger-subtle cms-btn-sm"
                @click="handleRemovePdf"
              >
                Remove
              </button>
            </div>

            <p class="cms-helper-text !mt-1">
              PDF up to 5 MB. Published at <code class="font-mono text-[11px]">/file/{{ activeDocumentMeta?.filename || 'cv-rafi-DDMMYYYY.pdf' }}</code>.
            </p>
          </div>

          <p v-if="pdfError || visibleUrlError" role="alert" class="text-[13px] leading-[20px] font-normal text-[var(--cms-rose-fg)] mt-1">
            {{ pdfError || visibleUrlError }}
          </p>
        </div>

        <!-- Description -->
        <div class="md:col-span-6">
          <div class="flex items-center justify-between gap-2 mb-1.5">
            <label :for="`link-desc-${link.id}`" class="cms-label !mb-0">Description</label>
            <span
              :class="[
                'cms-tabular text-[12px] leading-[16px]',
                descriptionLength > DESCRIPTION_RECOMMENDED_CHARS
                  ? 'text-[var(--cms-yellow-fg)] font-medium'
                  : 'text-[var(--cms-text-subtle)]'
              ]"
            >
              {{ descriptionLength }} / {{ DESCRIPTION_RECOMMENDED_CHARS }} recommended
            </span>
          </div>
          <input
            :id="`link-desc-${link.id}`"
            :name="`link_desc_${link.id}`"
            type="text"
            autocomplete="off"
            :value="link.description"
            class="cms-input"
            placeholder="Add a short description"
            @input="(e) => emit('linkChange', idx, 'description', (e.target as HTMLInputElement).value)"
          />
          <p class="cms-helper-text mt-1">
            Recommended to keep descriptions on one line on desktop.
          </p>
        </div>

        <!-- Unified Master Logo Selector -->
        <div class="md:col-span-6">
          <label :for="`link-icon-preset-${link.id}`" class="cms-label">Link logo</label>
          <AdminUiCmsSelect
            :id="`link-icon-preset-${link.id}`"
            :model-value="selectorLogoValue"
            :options="logoOptions"
            placeholder="Select logo"
            :aria-label="`Link logo for ${displayTitle}`"
            @change="onLogoSelectChange"
          >
            <template v-if="!isNoIcon && selectorLogoValue" #trigger-icon>
              <UiSocialLogoIcon
                :icon="selectorLogoValue"
                :custom-logos="customLogos"
                size-class="w-5 h-5"
                :stroke-width="1.8"
              />
            </template>

            <template #option-icon="{ option }">
              <svg
                v-if="option.value === NO_LINK_ICON"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                stroke-width="1.8"
                stroke="currentColor"
                class="w-5 h-5 text-[var(--cms-text-subtle)] shrink-0"
                aria-hidden="true"
              >
                <path stroke-linecap="round" stroke-linejoin="round" d="M5 12h14" />
              </svg>
              <UiSocialLogoIcon
                v-else
                :icon="option.value"
                :custom-logos="customLogos"
                size-class="w-5 h-5"
                :stroke-width="1.8"
              />
            </template>
          </AdminUiCmsSelect>

          <p class="cms-helper-text mt-1.5">
            Manage available logos in
            <button
              type="button"
              class="cms-btn-link !p-0 !min-h-0 !text-[13px] inline font-medium"
              @click="emit('manageLogos')"
            >
              Logo
            </button>.
          </p>
        </div>
      </div>
    </div>
  </article>
</template>
