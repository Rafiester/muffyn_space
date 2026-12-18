<script setup lang="ts">
import { shallowRef, watch, nextTick, onBeforeUnmount, useId, useTemplateRef } from 'vue';
import { useCmsTheme } from '../../../composables/useCmsTheme';
import { isBundledIconId, resolveBundledIconPath, type IconPickerItem } from '../../../lib/iconLibrary';
import { isSafeImageSrc } from '../../../lib/validation';

import type { MasterLogo } from '../../../types/cms';

const {
  open,
  logo = null,
  customLogos = [],
  deletedLogoIds = [],
} = defineProps<{
  open: boolean;
  logo?: MasterLogo | null;
  customLogos?: readonly MasterLogo[];
  deletedLogoIds?: readonly string[];
}>();

const emit = defineEmits<{
  (e: 'save', payload: { id?: string; name: string; image?: string }): void;
  (e: 'close'): void;
}>();

const titleId = useId();
const { cmsTheme } = useCmsTheme();
const nameInputRef = useTemplateRef<HTMLInputElement>('nameInput');

const platformName = shallowRef('');
const selectedIconId = shallowRef('');
const imageData = shallowRef('');
const nameError = shallowRef('');
const imageError = shallowRef('');
const submitting = shallowRef(false);

let previousFocusedEl: HTMLElement | null = null;

const resetForm = () => {
  platformName.value = logo?.name || '';
  selectedIconId.value = logo?.id || '';
  imageData.value = logo?.image && isSafeImageSrc(logo.image) ? logo.image : '';
  nameError.value = '';
  imageError.value = '';
  submitting.value = false;
};

const handleKeyDown = (e: KeyboardEvent) => {
  if (!open) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    emit('close');
  }
};

watch(
  () => [open, logo] as const,
  async ([isOpen]) => {
    if (typeof window === 'undefined') return;
    if (isOpen) {
      previousFocusedEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      resetForm();
      window.addEventListener('keydown', handleKeyDown);
      await nextTick();
      nameInputRef.value?.focus();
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

const handlePickerChange = (iconId: string, item?: IconPickerItem) => {
  imageError.value = '';
  selectedIconId.value = iconId;
  if (item?.image && isSafeImageSrc(item.image)) {
    imageData.value = item.image;
  } else if (isBundledIconId(iconId)) {
    imageData.value = resolveBundledIconPath(iconId) || '';
  } else {
    imageData.value = '';
  }
  if (!platformName.value.trim() && item?.name) {
    platformName.value = item.name;
  }
};

const handlePickerUpload = (
  payload: { name: string; image: string },
  onCreated: (id: string) => void,
) => {
  imageError.value = '';
  imageData.value = payload.image;
  if (!platformName.value.trim()) {
    platformName.value = payload.name;
  }
  const previewId = logo?.id || 'pending-upload';
  selectedIconId.value = previewId;
  onCreated(previewId);
};

const handleSubmit = () => {
  if (submitting.value) return;

  const trimmedName = platformName.value.trim();
  nameError.value = '';
  imageError.value = '';

  if (!trimmedName) {
    nameError.value = 'Platform name is required.';
  }

  const hasBuiltinVector = Boolean(logo?.id && logo.source === 'builtin' && !imageData.value);
  if (!hasBuiltinVector && (!imageData.value || !isSafeImageSrc(imageData.value))) {
    imageError.value = 'Please choose an icon or upload a valid image (PNG, JPG, or WebP up to 100 KB).';
  }

  if (nameError.value || imageError.value) {
    if (nameError.value) {
      nameInputRef.value?.focus();
    }
    return;
  }

  submitting.value = true;
  emit('save', {
    id: logo?.id,
    name: trimmedName,
    ...(imageData.value ? { image: imageData.value } : {}),
  });
};
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="cms-root fixed inset-0 z-[115] flex items-center justify-center p-4 overscroll-contain"
      :data-cms-theme="cmsTheme"
    >
      <div
        class="fixed inset-0 bg-[var(--cms-backdrop)] backdrop-blur-[1px]"
        aria-hidden="true"
        @click="emit('close')"
      />

      <div
        role="dialog"
        aria-modal="true"
        :aria-labelledby="titleId"
        class="relative z-10 w-full max-w-md bg-[var(--cms-surface-elevated)] border border-[var(--cms-border-subtle)] rounded-[var(--cms-radius-modal)] shadow-[var(--cms-shadow-modal)] overflow-hidden"
      >
        <form @submit.prevent="handleSubmit">
          <!-- Header -->
          <div class="px-6 pt-5 pb-4 border-b border-[var(--cms-border-subtle)] flex items-center justify-between gap-3">
            <h2 :id="titleId" class="cms-section-title">
              {{ logo ? 'Edit logo' : 'Add logo' }}
            </h2>
            <button
              type="button"
              class="cms-btn cms-btn-subtle cms-btn-icon -mr-1.5"
              aria-label="Close modal"
              @click="emit('close')"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <!-- Body -->
          <div class="p-6 space-y-5">
            <div>
              <label for="master-logo-name" class="cms-label">
                Platform name <span class="text-[var(--cms-rose-fg)]" aria-hidden="true">*</span>
              </label>
              <input
                id="master-logo-name"
                ref="nameInput"
                v-model="platformName"
                type="text"
                autocomplete="off"
                placeholder="e.g. Instagram, TikTok, WhatsApp"
                :class="['cms-input', nameError ? 'cms-input-error' : '']"
                @input="nameError = ''"
              />
              <p v-if="nameError" role="alert" class="text-[13px] leading-[20px] font-normal text-[var(--cms-rose-fg)] mt-1.5">
                {{ nameError }}
              </p>
            </div>

            <div>
              <label for="master-logo-picker" class="cms-label">
                Logo image <span class="text-[var(--cms-rose-fg)]" aria-hidden="true">*</span>
              </label>

              <div class="w-full space-y-1.5 mt-1.5">
                <AdminUiIconPicker
                  id="master-logo-picker"
                  :model-value="selectedIconId"
                  :custom-logos="customLogos"
                  :deleted-logo-ids="deletedLogoIds"
                  placeholder="Select or upload icon"
                  aria-label="Choose logo image"
                  :error="Boolean(imageError)"
                  @change="handlePickerChange"
                  @upload-icon="handlePickerUpload"
                />
                <p class="text-[12px] leading-[16px] text-[var(--cms-text-secondary)]">
                  Select or upload an icon · PNG, JPG, WebP · Max 100 KB
                </p>
              </div>

              <p v-if="imageError" role="alert" class="text-[13px] leading-[20px] font-normal text-[var(--cms-rose-fg)] mt-2">
                {{ imageError }}
              </p>
            </div>
          </div>

          <!-- Footer -->
          <div class="px-6 py-4 bg-[var(--cms-canvas)] border-t border-[var(--cms-border-subtle)] flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <button
              type="button"
              class="cms-btn cms-btn-secondary w-full sm:w-auto"
              @click="emit('close')"
            >
              Cancel
            </button>
            <button
              type="submit"
              :disabled="submitting"
              class="cms-btn cms-btn-primary w-full sm:w-auto"
            >
              {{ logo ? 'Save logo' : 'Add logo' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </Teleport>
</template>
