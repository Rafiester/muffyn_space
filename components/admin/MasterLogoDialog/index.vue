<script setup lang="ts">
import { shallowRef, watch, nextTick, onBeforeUnmount, useId, useTemplateRef } from 'vue';
import { useCmsTheme } from '../../../composables/useCmsTheme';
import { isSafeImageSrc, validateImageFile } from '../../../lib/validation';
import UiSocialLogoIcon from '../../ui/SocialLogoIcon.vue';

import type { MasterLogo } from '../../../types/cms';

const {
  open,
  logo = null,
} = defineProps<{
  open: boolean;
  logo?: MasterLogo | null;
}>();

const emit = defineEmits<{
  (e: 'save', payload: { id?: string; name: string; image?: string }): void;
  (e: 'close'): void;
}>();

const titleId = useId();
const { cmsTheme } = useCmsTheme();
const nameInputRef = useTemplateRef<HTMLInputElement>('nameInput');
const fileInputRef = useTemplateRef<HTMLInputElement>('fileInput');

const platformName = shallowRef('');
const imageData = shallowRef('');
const nameError = shallowRef('');
const imageError = shallowRef('');
const submitting = shallowRef(false);

let previousFocusedEl: HTMLElement | null = null;

const resetForm = () => {
  platformName.value = logo?.name || '';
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

const handleFileSelected = async (e: Event) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;

  imageError.value = '';
  try {
    const check = await validateImageFile(file, {
      maxBytes: 100 * 1024,
      minDimension: 8,
      maxDimension: 2048,
    });

    if (!check.valid) {
      imageError.value = check.reason || 'Invalid image file.';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && isSafeImageSrc(reader.result)) {
        imageData.value = reader.result;
      } else {
        imageError.value = 'Unsupported image data format.';
      }
    };
    reader.onerror = () => {
      imageError.value = 'Could not read selected image file.';
    };
    reader.readAsDataURL(file);
  } catch {
    imageError.value = 'Could not validate selected image file.';
  }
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
    imageError.value = 'Please upload a valid logo image (PNG, JPG, or WebP up to 100 KB).';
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
              <label for="master-logo-file" class="cms-label">
                Logo image <span class="text-[var(--cms-rose-fg)]" aria-hidden="true">*</span>
              </label>

              <div class="flex items-center gap-4 mt-2">
                <div class="w-16 h-16 rounded-[8px] bg-[var(--cms-canvas)] border border-[var(--cms-border-subtle)] flex items-center justify-center p-2 shrink-0 overflow-hidden">
                  <img
                    v-if="imageData && isSafeImageSrc(imageData)"
                    :src="imageData"
                    alt="Selected logo preview"
                    class="w-full h-full object-contain"
                  />
                  <UiSocialLogoIcon
                    v-else-if="logo?.id && logo.source === 'builtin'"
                    :icon="logo.id"
                    :custom-logos="[logo]"
                    size-class="w-8 h-8 text-[var(--cms-text-primary)]"
                    :stroke-width="1.8"
                  />
                  <svg v-else xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.6" stroke="currentColor" class="w-7 h-7 text-[var(--cms-text-subtle)]" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5H3.75A1.5 1.5 0 0 0 2.25 6v12a1.5 1.5 0 0 0 1.5 1.5Zm10.5-11.25h.008v.008h-.008V8.25Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z" />
                  </svg>
                </div>

                <div class="flex-1 min-w-0 space-y-2">
                  <input
                    id="master-logo-file"
                    ref="fileInput"
                    hidden
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    @change="handleFileSelected"
                  />
                  <button
                    type="button"
                    class="cms-btn cms-btn-secondary"
                    @click="fileInputRef?.click()"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4 text-[var(--cms-primary-text)]" aria-hidden="true">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" />
                    </svg>
                    <span>{{ imageData || (logo?.source === 'builtin') ? 'Replace image' : 'Upload image' }}</span>
                  </button>
                  <p class="cms-helper-text">
                    PNG, JPG, or WebP up to 100&nbsp;KB. A square image works best.
                  </p>
                </div>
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
