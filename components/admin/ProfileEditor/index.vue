<script setup lang="ts">
import { shallowRef, watch, onBeforeUnmount, useTemplateRef } from 'vue';
import { useCmsTheme } from '../../../composables/useCmsTheme';
import { isSafeImageSrc, validateImageFile } from '../../../lib/validation';
import type { ProfileData } from '../../../types/cms';

defineProps<{
  profile: ProfileData;
}>();

const emit = defineEmits<{
  (e: 'change', key: keyof ProfileData, value: ProfileData[keyof ProfileData]): void;
  (e: 'notify', message: string, type: 'success' | 'error' | 'warning' | 'info'): void;
}>();

const { cmsTheme } = useCmsTheme();
const failedAvatar = shallowRef<string>();
const avatarInputRef = useTemplateRef<HTMLInputElement>('avatarInput');
const selectedFile = shallowRef<File | null>(null);
const showCropper = shallowRef(false);
const showPreview = shallowRef(false);
const showRemoveConfirm = shallowRef(false);
const uploadError = shallowRef<string | null>(null);

const handleFileInput = async (e: Event) => {
  const target = e.target as HTMLInputElement;
  const file = target.files?.[0];
  target.value = '';
  if (!file) return;

  uploadError.value = null;
  try {
    const check = await validateImageFile(file, { maxBytes: 1 * 1024 * 1024 });
    if (!check.valid) {
      const reason = check.reason || 'Invalid image file.';
      uploadError.value = reason;
      emit('notify', reason, 'error');
      return;
    }

    selectedFile.value = file;
    showCropper.value = true;
  } catch {
    const err = 'Could not validate selected image file.';
    uploadError.value = err;
    emit('notify', err, 'error');
  }
};

const handleCropSuccess = (result: { dataUrl?: string }) => {
  if (result.dataUrl) {
    emit('change', 'avatar', result.dataUrl);
  }
  showCropper.value = false;
  selectedFile.value = null;
};

const handleCropClose = () => {
  showCropper.value = false;
  selectedFile.value = null;
};

const confirmRemoveAvatar = () => {
  emit('change', 'avatar', '');
  showRemoveConfirm.value = false;
};

const handlePreviewEscape = (e: KeyboardEvent) => {
  if (showPreview.value && e.key === 'Escape') {
    e.preventDefault();
    showPreview.value = false;
  }
};

watch(showPreview, (open) => {
  if (typeof window === 'undefined') return;
  if (open) {
    window.addEventListener('keydown', handlePreviewEscape);
  } else {
    window.removeEventListener('keydown', handlePreviewEscape);
  }
});

onBeforeUnmount(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', handlePreviewEscape);
  }
});
</script>

<template>
  <div class="cms-profile-panels">
    <!-- Avatar Section -->
    <section class="cms-surface-card p-6">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5">
        <div>
          <h3 class="cms-card-title">Profile image</h3>
          <p class="cms-supporting-text mt-0.5">
            Displayed at the top of your public link-in-bio page.
          </p>
        </div>
        <AdminUiCmsBadge v-if="profile.avatar && profile.avatar !== failedAvatar && isSafeImageSrc(profile.avatar)" class="w-fit" tone="mint" dot>
          Image set
        </AdminUiCmsBadge>
        <AdminUiCmsBadge v-else class="w-fit" tone="neutral">
          No image
        </AdminUiCmsBadge>
      </div>

      <div class="flex flex-col sm:flex-row items-center sm:items-start gap-5">
        <div class="w-24 h-24 rounded-full overflow-hidden bg-[var(--cms-surface-subtle)] border border-[var(--cms-border-subtle)] flex items-center justify-center shrink-0">
          <img
            v-if="profile.avatar && profile.avatar !== failedAvatar && isSafeImageSrc(profile.avatar)"
            :src="profile.avatar"
            alt="Current profile avatar"
            @error="failedAvatar = profile.avatar"
            width="80"
            height="80"
            class="w-full h-full object-cover"
          />
          <svg v-else xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.6" stroke="currentColor" class="w-9 h-9 text-[var(--cms-text-subtle)]" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z" />
          </svg>
        </div>

        <div class="flex-1 w-full space-y-2.5 text-center sm:text-left">
          <div class="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2">
            <input
              id="profile-avatar-upload"
              ref="avatarInput"
              hidden
              type="file"
              accept="image/png,image/jpeg,image/webp"
              @change="handleFileInput"
            />
            <button
              type="button"
              class="cms-btn cms-btn-secondary w-full sm:w-auto"
              @click="avatarInputRef?.click()"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4 text-[var(--cms-primary-text)]" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" />
              </svg>
              <span>{{ profile.avatar ? 'Change image' : 'Upload image' }}</span>
            </button>

            <button
              v-if="profile.avatar && profile.avatar !== failedAvatar && isSafeImageSrc(profile.avatar)"
              type="button"
              class="cms-btn cms-btn-secondary w-full sm:w-auto"
              @click="showPreview = true"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z" />
                <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
              </svg>
              <span>Preview</span>
            </button>

            <button
              v-if="profile.avatar"
              type="button"
              class="cms-btn cms-btn-danger-subtle w-full sm:w-auto"
              @click="showRemoveConfirm = true"
            >
              Remove
            </button>
          </div>

          <p class="cms-helper-text">
            PNG, JPG, or WebP up to 1&nbsp;MB. Cropped to 1024×1024&nbsp;px.
          </p>

          <p v-if="uploadError" role="alert" class="text-[13px] leading-[20px] font-normal text-[var(--cms-rose-fg)]">
            {{ uploadError }}
          </p>
        </div>
      </div>
    </section>

    <!-- Identity Details Section -->
    <section class="cms-surface-card p-6">
      <div class="mb-5">
        <h3 class="cms-card-title">Profile details</h3>
        <p class="cms-supporting-text mt-0.5">
          Identity text displayed to visitors above your links.
        </p>
      </div>

      <div class="space-y-5 w-full min-w-0">
        <div>
          <label class="cms-label" for="display-name">Display name</label>
          <input
            id="display-name"
            name="display_name"
            type="text"
            autocomplete="off"
            :value="profile.name"
            class="cms-input"
            placeholder="Alex Rivera…"
            @input="(e) => emit('change', 'name', (e.target as HTMLInputElement).value)"
          />
          <p class="cms-helper-text mt-1.5">
            Shown as the main heading and used as fallback page title.
          </p>
        </div>

        <div>
          <label class="cms-label" for="display-title">Professional title</label>
          <input
            id="display-title"
            name="professional_title"
            type="text"
            autocomplete="off"
            :value="profile.title"
            class="cms-input"
            placeholder="Creative Technologist & Interface Designer…"
            @input="(e) => emit('change', 'title', (e.target as HTMLInputElement).value)"
          />
        </div>

        <div>
          <div class="flex items-center justify-between gap-2 mb-1.5">
            <label class="cms-label !mb-0" for="display-bio">Biography</label>
            <span class="cms-tabular cms-supporting-text">
              {{ (profile.bio || '').length }} characters
            </span>
          </div>
          <textarea
            id="display-bio"
            name="bio"
            rows="4"
            :value="profile.bio"
            class="cms-input resize-y min-h-[104px]"
            placeholder="Write a brief introduction about your work or interests…"
            @input="(e) => emit('change', 'bio', (e.target as HTMLTextAreaElement).value)"
          />
          <p class="cms-helper-text mt-1.5">
            Keep it concise (1–2 sentences) for comfortable mobile reading.
          </p>
        </div>
      </div>
    </section>

    <!-- Full Avatar Lightbox -->
    <Teleport to="body">
      <div
        v-if="showPreview && profile.avatar"
        class="cms-root fixed inset-0 z-[115] flex items-center justify-center p-4 overscroll-contain"
        :data-cms-theme="cmsTheme"
      >
        <div
          class="fixed inset-0 bg-[var(--cms-backdrop)] backdrop-blur-[1px]"
          aria-hidden="true"
          @click="showPreview = false"
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Profile image full preview"
          class="relative z-10 max-w-sm w-full bg-[var(--cms-surface-elevated)] border border-[var(--cms-border-subtle)] rounded-[var(--cms-radius-modal)] p-5 shadow-[var(--cms-shadow-modal)]"
        >
          <div class="flex items-center justify-between pb-3 mb-4 border-b border-[var(--cms-border-subtle)]">
            <span class="cms-card-title">Image preview</span>
            <button
              type="button"
              class="cms-btn cms-btn-subtle cms-btn-icon -mr-1.5"
              aria-label="Close image preview"
              @click="showPreview = false"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <img
            :src="profile.avatar"
            alt="Full size profile avatar"
            width="384"
            height="384"
            class="w-full aspect-square object-cover rounded-[var(--cms-radius-nav)] border border-[var(--cms-border-subtle)]"
          />
        </div>
      </div>
    </Teleport>

    <!-- Remove Photo Confirmation Dialog -->
    <AdminUiCmsDialog
      :open="showRemoveConfirm"
      title="Remove profile image?"
      description="Your profile image will be cleared from the draft. Save changes to update your public website."
      confirm-label="Remove image"
      cancel-label="Cancel"
      tone="danger"
      @confirm="confirmRemoveAvatar"
      @close="showRemoveConfirm = false"
    />

    <!-- Cropper Modal (Lazy-loaded on demand) -->
    <LazyAdminImageCropper
      v-if="showCropper && selectedFile"
      :file="selectedFile"
      title="Crop profile image"
      description="Drag to reposition and zoom. Outputs a square 1:1 avatar (up to 1024×1024)."
      :presets="['1:1']"
      initial-preset="1:1"
      :circular-guide="true"
      :max-out-width="1024"
      :max-out-height="1024"
      @apply="handleCropSuccess"
      @close="handleCropClose"
    />
  </div>
</template>
