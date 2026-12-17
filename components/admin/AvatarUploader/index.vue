<script setup lang="ts">
import { shallowRef, watch, onMounted, onBeforeUnmount, useTemplateRef } from 'vue';
import { useCmsTheme } from '../../../composables/useCmsTheme';

const props = defineProps<{
  file: File;
}>();

const emit = defineEmits<{
  (e: 'crop', base64: string): void;
  (e: 'close'): void;
}>();

const { cmsTheme } = useCmsTheme();
const previewCanvas = useTemplateRef<HTMLCanvasElement>('previewCanvas');
const closeBtnRef = useTemplateRef<HTMLButtonElement>('closeBtn');
const imageElement = shallowRef<HTMLImageElement | null>(null);
const errorMessage = shallowRef('');
const rendering = shallowRef(false);

const zoom = shallowRef<number>(1.0);
const offsetX = shallowRef<number>(0);
const offsetY = shallowRef<number>(0);

const canvasWidth = 240;
const canvasHeight = 240;

const drawPreview = () => {
  const canvas = previewCanvas.value;
  const img = imageElement.value;
  if (!canvas || !img) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, canvasWidth, canvasHeight);

  const sourceMinSize = Math.min(img.width, img.height);
  const cropSize = sourceMinSize / zoom.value;
  const maxOffsetX = (img.width - cropSize) / 2;
  const maxOffsetY = (img.height - cropSize) / 2;
  const centerX = (img.width - cropSize) / 2;
  const centerY = (img.height - cropSize) / 2;
  const actualOffsetX = centerX + (offsetX.value / 100) * maxOffsetX;
  const actualOffsetY = centerY + (offsetY.value / 100) * maxOffsetY;

  ctx.save();
  ctx.beginPath();
  ctx.arc(canvasWidth / 2, canvasHeight / 2, canvasWidth / 2 - 4, 0, Math.PI * 2);
  ctx.clip();

  ctx.drawImage(
    img,
    Math.max(0, Math.min(actualOffsetX, img.width - cropSize)),
    Math.max(0, Math.min(actualOffsetY, img.height - cropSize)),
    cropSize,
    cropSize,
    0,
    0,
    canvasWidth,
    canvasHeight
  );

  ctx.restore();

  ctx.strokeStyle = cmsTheme.value === 'dark' ? '#579DFF' : '#0C66E4';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(canvasWidth / 2, canvasHeight / 2, canvasWidth / 2 - 4, 0, Math.PI * 2);
  ctx.stroke();
};

watch([zoom, offsetX, offsetY], () => {
  drawPreview();
});

const loadImage = () => {
  errorMessage.value = '';
  const reader = new FileReader();
  reader.onload = (event) => {
    const src = event.target?.result;
    if (typeof src !== 'string') {
      errorMessage.value = 'Could not read image preview.';
      return;
    }

    const img = new Image();
    img.onload = () => {
      imageElement.value = img;
      requestAnimationFrame(drawPreview);
    };
    img.onerror = () => {
      errorMessage.value = 'Unable to decode selected image.';
    };
    img.src = src;
  };
  reader.onerror = () => {
    errorMessage.value = 'Failed to load selected file.';
  };
  reader.readAsDataURL(props.file);
};

const handleSaveCrop = () => {
  const img = imageElement.value;
  if (!img) return;

  rendering.value = true;
  errorMessage.value = '';

  try {
    const outputCanvas = document.createElement('canvas');
    outputCanvas.width = 1024;
    outputCanvas.height = 1024;
    const ctx = outputCanvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize image canvas context');

    const sourceMinSize = Math.min(img.width, img.height);
    const cropSize = sourceMinSize / zoom.value;
    const maxOffsetX = (img.width - cropSize) / 2;
    const maxOffsetY = (img.height - cropSize) / 2;
    const centerX = (img.width - cropSize) / 2;
    const centerY = (img.height - cropSize) / 2;
    const actualOffsetX = centerX + (offsetX.value / 100) * maxOffsetX;
    const actualOffsetY = centerY + (offsetY.value / 100) * maxOffsetY;

    ctx.drawImage(
      img,
      Math.max(0, Math.min(actualOffsetX, img.width - cropSize)),
      Math.max(0, Math.min(actualOffsetY, img.height - cropSize)),
      cropSize,
      cropSize,
      0,
      0,
      1024,
      1024
    );

    const base64 = outputCanvas.toDataURL('image/jpeg', 0.9);
    emit('crop', base64);
  } catch (err: unknown) {
    console.error(err);
    errorMessage.value = 'Failed to generate cropped image. Please try another photo.';
  } finally {
    rendering.value = false;
  }
};

const resetAdjustments = () => {
  zoom.value = 1.0;
  offsetX.value = 0;
  offsetY.value = 0;
};

const handleKeyDown = (e: KeyboardEvent) => {
  if (e.key === 'Escape') {
    e.preventDefault();
    emit('close');
  }
};

onMounted(() => {
  loadImage();
  window.addEventListener('keydown', handleKeyDown);
  closeBtnRef.value?.focus();
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeyDown);
});
</script>

<template>
  <Teleport to="body">
    <div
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
        aria-labelledby="cropper-dialog-title"
        class="relative z-10 w-full max-w-md bg-[var(--cms-surface-elevated)] border border-[var(--cms-border-subtle)] rounded-[var(--cms-radius-modal)] shadow-[var(--cms-shadow-modal)] p-6 flex flex-col max-h-[90dvh] overflow-y-auto cms-scrollbar"
      >
        <!-- Header -->
        <div class="flex items-start justify-between gap-4 pb-4 border-b border-[var(--cms-border-subtle)]">
          <div>
            <h2 id="cropper-dialog-title" class="cms-section-title">
              Crop profile image
            </h2>
            <p class="cms-supporting-text mt-0.5">
              Adjust zoom and framing. Saved as a 1024×1024 avatar.
            </p>
          </div>
          <button
            ref="closeBtn"
            type="button"
            class="cms-btn cms-btn-subtle cms-btn-icon -mr-1.5 -mt-1.5"
            aria-label="Close cropper"
            @click="emit('close')"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <!-- Canvas Preview -->
        <div class="my-5 flex flex-col items-center">
          <div class="p-3 rounded-[var(--cms-radius-card)] bg-[var(--cms-canvas)] border border-[var(--cms-border-subtle)] flex items-center justify-center">
            <canvas
              ref="previewCanvas"
              :width="canvasWidth"
              :height="canvasHeight"
              class="rounded-full max-w-full"
            />
          </div>
        </div>

        <!-- Error Message -->
        <div
          v-if="errorMessage"
          role="alert"
          class="mb-4 p-3 rounded-[var(--cms-radius-nav)] bg-[var(--cms-rose-bg)] border border-[var(--cms-rose-border)] text-[13px] leading-[20px] font-normal text-[var(--cms-rose-fg)]"
        >
          {{ errorMessage }}
        </div>

        <!-- Controls -->
        <div class="space-y-4">
          <div>
            <div class="flex items-center justify-between mb-1.5">
              <label for="crop-zoom" class="cms-label !mb-0">Zoom</label>
              <AdminUiCmsBadge tone="blue" class="cms-tabular">
                {{ zoom.toFixed(1) }}×
              </AdminUiCmsBadge>
            </div>
            <input
              id="crop-zoom"
              v-model.number="zoom"
              type="range"
              min="1.0"
              max="3.0"
              step="0.1"
              class="cms-range"
            />
          </div>

          <div>
            <div class="flex items-center justify-between mb-1.5">
              <label for="crop-offset-x" class="cms-label !mb-0">Horizontal position</label>
              <span class="cms-tabular cms-supporting-text">{{ offsetX }}%</span>
            </div>
            <input
              id="crop-offset-x"
              v-model.number="offsetX"
              type="range"
              min="-100"
              max="100"
              step="1"
              class="cms-range"
            />
          </div>

          <div>
            <div class="flex items-center justify-between mb-1.5">
              <label for="crop-offset-y" class="cms-label !mb-0">Vertical position</label>
              <span class="cms-tabular cms-supporting-text">{{ offsetY }}%</span>
            </div>
            <input
              id="crop-offset-y"
              v-model.number="offsetY"
              type="range"
              min="-100"
              max="100"
              step="1"
              class="cms-range"
            />
          </div>
        </div>

        <!-- Footer -->
        <div class="mt-6 pt-4 border-t border-[var(--cms-border-subtle)] flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2">
          <button
            type="button"
            class="cms-btn cms-btn-subtle cms-btn-sm w-full sm:w-auto"
            @click="resetAdjustments"
          >
            Reset framing
          </button>

          <div class="flex flex-col-reverse sm:flex-row gap-2">
            <button
              type="button"
              class="cms-btn cms-btn-secondary w-full sm:w-auto"
              @click="emit('close')"
            >
              Cancel
            </button>
            <button
              type="button"
              :disabled="rendering || !imageElement"
              class="cms-btn cms-btn-primary w-full sm:w-auto"
              @click="handleSaveCrop"
            >
              {{ rendering ? 'Processing…' : 'Apply crop' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped src="./AvatarUploader.css"></style>
