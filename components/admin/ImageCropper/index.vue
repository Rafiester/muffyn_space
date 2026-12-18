<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef, useId, useTemplateRef, watch } from 'vue';
import { useCmsTheme } from '../../../composables/useCmsTheme';
import {
  computeCropFrame,
  resolveCropOutputMime,
  resolvePresetAspectRatio,
  type CropAspectPresetId,
} from '../../../lib/imageCrop';

export interface CropApplyResult {
  dataUrl?: string;
  blob?: Blob;
  width: number;
  height: number;
  mimeType: string;
}

const PRESET_LABELS: Record<CropAspectPresetId, string> = {
  '1:1': '1:1',
  '1200:630': '1200:630',
  free: 'Freeform',
  '16:9': '16:9',
  '9:16': '9:16',
};

const props = withDefaults(
  defineProps<{
    file: File;
    title?: string;
    description?: string;
    presets?: readonly CropAspectPresetId[];
    initialPreset?: CropAspectPresetId;
    circularGuide?: boolean;
    allowKeepOriginal?: boolean;
    maxOutWidth: number;
    maxOutHeight: number;
    preferWebp?: boolean;
    preservePng?: boolean;
    outputMode?: 'dataUrl' | 'blob';
  }>(),
  {
    title: 'Crop image',
    description: 'Drag to reposition and adjust zoom before applying.',
    presets: () => ['1:1'],
    initialPreset: undefined,
    circularGuide: false,
    allowKeepOriginal: false,
    preferWebp: false,
    preservePng: false,
    outputMode: 'dataUrl',
  },
);

const emit = defineEmits<{
  (e: 'apply', result: CropApplyResult): void;
  (e: 'keep-original'): void;
  (e: 'close'): void;
}>();

const titleId = useId();
const zoomId = useId();
const { cmsTheme } = useCmsTheme();
const previewCanvas = useTemplateRef<HTMLCanvasElement>('previewCanvas');
const closeBtnRef = useTemplateRef<HTMLButtonElement>('closeBtn');
const imageElement = shallowRef<HTMLImageElement | null>(null);
const errorMessage = shallowRef('');
const rendering = shallowRef(false);
const activeObjectUrl = shallowRef<string | null>(null);

const activePreset = shallowRef<CropAspectPresetId>(
  props.initialPreset && props.presets.includes(props.initialPreset)
    ? props.initialPreset
    : props.presets[0] || '1:1',
);
const zoom = shallowRef<number>(1.0);
const offsetX = shallowRef<number>(0);
const offsetY = shallowRef<number>(0);

const activeDragPointerId = shallowRef<number | null>(null);
let dragLastX = 0;
let dragLastY = 0;

const naturalSize = computed(() => ({
  width: imageElement.value?.naturalWidth || imageElement.value?.width || 1,
  height: imageElement.value?.naturalHeight || imageElement.value?.height || 1,
}));

const activeAspectRatio = computed(() =>
  resolvePresetAspectRatio(activePreset.value, naturalSize.value.width, naturalSize.value.height),
);

const previewSize = computed(() => {
  const maxW = props.circularGuide ? 256 : 360;
  const maxH = props.circularGuide ? 256 : 240;
  const ratio = activeAspectRatio.value;
  if (ratio >= maxW / maxH) {
    const w = maxW;
    const h = Math.max(96, Math.round(maxW / ratio));
    return { width: w, height: h };
  }
  const h = maxH;
  const w = Math.max(96, Math.round(maxH * ratio));
  return { width: w, height: h };
});

const frameMetrics = computed(() =>
  computeCropFrame({
    imageWidth: naturalSize.value.width,
    imageHeight: naturalSize.value.height,
    aspectRatio: activeAspectRatio.value,
    zoom: zoom.value,
    offsetXPercent: offsetX.value,
    offsetYPercent: offsetY.value,
    maxOutWidth: props.maxOutWidth,
    maxOutHeight: props.maxOutHeight,
  }),
);

const canPan = computed(() => {
  if (!imageElement.value) return false;
  return (
    naturalSize.value.width - frameMetrics.value.cropWidth > 0.5 ||
    naturalSize.value.height - frameMetrics.value.cropHeight > 0.5
  );
});

const drawPreview = () => {
  const canvas = previewCanvas.value;
  const img = imageElement.value;
  if (!canvas || !img) return;

  const { width, height } = previewSize.value;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const frame = frameMetrics.value;
  ctx.drawImage(
    img,
    frame.srcX,
    frame.srcY,
    frame.cropWidth,
    frame.cropHeight,
    0,
    0,
    width,
    height,
  );
};

watch([zoom, offsetX, offsetY, activePreset, previewSize], () => {
  nextTick(() => drawPreview());
});

const revokeActiveUrl = () => {
  if (activeObjectUrl.value) {
    URL.revokeObjectURL(activeObjectUrl.value);
    activeObjectUrl.value = null;
  }
};

const loadImage = () => {
  errorMessage.value = '';
  revokeActiveUrl();

  const objectUrl = URL.createObjectURL(props.file);
  activeObjectUrl.value = objectUrl;

  const img = new Image();
  img.onload = () => {
    revokeActiveUrl();
    imageElement.value = img;
    nextTick(() => {
      requestAnimationFrame(drawPreview);
    });
  };
  img.onerror = () => {
    revokeActiveUrl();
    errorMessage.value = 'Unable to decode selected image.';
  };
  img.src = objectUrl;
};

const selectPreset = (preset: CropAspectPresetId) => {
  activePreset.value = preset;
  offsetX.value = 0;
  offsetY.value = 0;
};

const resetAdjustments = () => {
  zoom.value = 1.0;
  offsetX.value = 0;
  offsetY.value = 0;
};

const handlePointerDown = (e: PointerEvent) => {
  if (!imageElement.value || !canPan.value) return;
  const canvas = previewCanvas.value;
  if (!canvas) return;
  activeDragPointerId.value = e.pointerId;
  dragLastX = e.clientX;
  dragLastY = e.clientY;
  canvas.setPointerCapture(e.pointerId);
};

const handlePointerMove = (e: PointerEvent) => {
  if (activeDragPointerId.value !== e.pointerId) return;
  const canvas = previewCanvas.value;
  if (!canvas) return;

  const dx = e.clientX - dragLastX;
  const dy = e.clientY - dragLastY;
  dragLastX = e.clientX;
  dragLastY = e.clientY;

  const rect = canvas.getBoundingClientRect();
  const displayW = Math.max(1, rect.width);
  const displayH = Math.max(1, rect.height);

  const frame = frameMetrics.value;
  const slackX = naturalSize.value.width - frame.cropWidth;
  const slackY = naturalSize.value.height - frame.cropHeight;

  if (slackX > 0.5) {
    const srcDeltaX = (-dx / displayW) * frame.cropWidth;
    const pctDeltaX = (srcDeltaX / slackX) * 200;
    offsetX.value = Math.min(100, Math.max(-100, Number((offsetX.value + pctDeltaX).toFixed(2))));
  }
  if (slackY > 0.5) {
    const srcDeltaY = (-dy / displayH) * frame.cropHeight;
    const pctDeltaY = (srcDeltaY / slackY) * 200;
    offsetY.value = Math.min(100, Math.max(-100, Number((offsetY.value + pctDeltaY).toFixed(2))));
  }
};

const handlePointerEnd = (e: PointerEvent) => {
  if (activeDragPointerId.value !== e.pointerId) return;
  const canvas = previewCanvas.value;
  if (canvas?.hasPointerCapture?.(e.pointerId)) {
    canvas.releasePointerCapture(e.pointerId);
  }
  activeDragPointerId.value = null;
};

const handleCanvasKeydown = (e: KeyboardEvent) => {
  const step = e.shiftKey ? 15 : 5;
  if (e.key === 'ArrowLeft') {
    e.preventDefault();
    offsetX.value = Math.max(-100, offsetX.value - step);
  } else if (e.key === 'ArrowRight') {
    e.preventDefault();
    offsetX.value = Math.min(100, offsetX.value + step);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    offsetY.value = Math.max(-100, offsetY.value - step);
  } else if (e.key === 'ArrowDown') {
    e.preventDefault();
    offsetY.value = Math.min(100, offsetY.value + step);
  }
};

const handleApply = async () => {
  const img = imageElement.value;
  if (!img || rendering.value) return;

  rendering.value = true;
  errorMessage.value = '';

  const outputCanvas = document.createElement('canvas');
  try {
    const frame = frameMetrics.value;
    outputCanvas.width = frame.outWidth;
    outputCanvas.height = frame.outHeight;
    const ctx = outputCanvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize image canvas context');

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.clearRect(0, 0, frame.outWidth, frame.outHeight);
    ctx.drawImage(
      img,
      frame.srcX,
      frame.srcY,
      frame.cropWidth,
      frame.cropHeight,
      0,
      0,
      frame.outWidth,
      frame.outHeight,
    );

    const targetMime = resolveCropOutputMime(props.file.type, {
      preferWebp: props.preferWebp,
      preservePng: props.preservePng,
    });
    const quality = targetMime === 'image/png' ? undefined : 0.9;

    if (props.outputMode === 'blob') {
      const blob = await new Promise<Blob | null>((resolve) =>
        outputCanvas.toBlob(resolve, targetMime, quality),
      );
      if (!blob) throw new Error('Failed to encode cropped image.');
      emit('apply', {
        blob,
        width: frame.outWidth,
        height: frame.outHeight,
        mimeType: blob.type || targetMime,
      });
      return;
    }

    let dataUrl = outputCanvas.toDataURL(targetMime, quality);
    let actualMime: string = targetMime;
    if (targetMime === 'image/webp' && !dataUrl.startsWith('data:image/webp')) {
      dataUrl = outputCanvas.toDataURL('image/png');
      actualMime = 'image/png';
    }

    emit('apply', {
      dataUrl,
      width: frame.outWidth,
      height: frame.outHeight,
      mimeType: actualMime,
    });
  } catch (err: unknown) {
    if (import.meta.dev) {
      console.error(err);
    }
    errorMessage.value = 'Failed to process cropped image. Please try another file.';
  } finally {
    outputCanvas.width = 0;
    outputCanvas.height = 0;
    rendering.value = false;
  }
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
  revokeActiveUrl();
  imageElement.value = null;
  if (previewCanvas.value) {
    previewCanvas.value.width = 0;
    previewCanvas.value.height = 0;
  }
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
        :aria-labelledby="titleId"
        class="relative z-10 w-full max-w-lg bg-[var(--cms-surface-elevated)] border border-[var(--cms-border-subtle)] rounded-[var(--cms-radius-modal)] shadow-[var(--cms-shadow-modal)] p-5 sm:p-6 flex flex-col max-h-[92dvh] overflow-y-auto cms-scrollbar"
      >
        <!-- Header -->
        <div class="flex items-start justify-between gap-4 pb-4 border-b border-[var(--cms-border-subtle)]">
          <div>
            <h2 :id="titleId" class="cms-section-title">
              {{ title }}
            </h2>
            <p class="cms-supporting-text mt-0.5">
              {{ description }}
            </p>
          </div>
          <button
            ref="closeBtn"
            type="button"
            class="cms-btn cms-btn-subtle cms-btn-icon -mr-1.5 -mt-1.5 shrink-0"
            aria-label="Close cropper"
            @click="emit('close')"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <!-- Aspect Ratio Presets (when multiple ratios supported) -->
        <div v-if="presets.length > 1" class="mt-4 flex flex-wrap items-center justify-between gap-2">
          <span class="cms-label !mb-0">Aspect ratio</span>
          <div
            role="radiogroup"
            aria-label="Crop aspect ratio"
            class="inline-flex items-center p-1 rounded-[var(--cms-radius-control)] bg-[var(--cms-surface-subtle)] border border-[var(--cms-border-subtle)]"
          >
            <button
              v-for="preset in presets"
              :key="preset"
              type="button"
              role="radio"
              :aria-checked="activePreset === preset"
              :class="[
                'min-h-[30px] px-2.5 py-1 rounded-[5px] text-[12px] leading-[16px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cms-focus)]',
                activePreset === preset
                  ? 'bg-[var(--cms-surface)] text-[var(--cms-primary-text)] shadow-sm ring-1 ring-[var(--cms-border-subtle)]'
                  : 'text-[var(--cms-text-secondary)] hover:text-[var(--cms-text-primary)]',
              ]"
              @click="selectPreset(preset)"
            >
              {{ PRESET_LABELS[preset] }}
            </button>
          </div>
        </div>

        <!-- Live Interactive Crop Preview -->
        <div class="my-4 flex flex-col items-center gap-2">
          <div
            class="relative inline-flex items-center justify-center p-3 rounded-[var(--cms-radius-card)] bg-[var(--cms-canvas)] border border-[var(--cms-border-subtle)] max-w-full overflow-hidden"
          >
            <div class="relative inline-block overflow-hidden rounded-[6px] crop-checkerboard shadow-sm ring-1 ring-[var(--cms-border-default)]">
              <canvas
                ref="previewCanvas"
                :width="previewSize.width"
                :height="previewSize.height"
                tabindex="0"
                :aria-label="`${title} interactive preview. Drag or use arrow keys to adjust position.`"
                :class="[
                  'block max-w-full h-auto touch-none select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cms-focus)]',
                  canPan ? (activeDragPointerId !== null ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-default',
                ]"
                @pointerdown="handlePointerDown"
                @pointermove="handlePointerMove"
                @pointerup="handlePointerEnd"
                @pointercancel="handlePointerEnd"
                @keydown="handleCanvasKeydown"
              />
              <!-- Circular Framing Guide for Profile Avatars (square 1:1 output preserved) -->
              <div
                v-if="circularGuide"
                aria-hidden="true"
                class="pointer-events-none absolute inset-0 rounded-full ring-2 ring-[var(--cms-focus)] shadow-[0_0_0_9999px_rgba(15,23,42,0.42)]"
              />
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[12px] leading-[16px] text-[var(--cms-text-subtle)]">
            <span>{{ canPan ? 'Drag image or use arrow keys to pan' : 'Full frame selected' }}</span>
            <span aria-hidden="true">•</span>
            <span class="cms-tabular">
              Output: {{ frameMetrics.outWidth }} × {{ frameMetrics.outHeight }} px
            </span>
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

        <!-- Zoom Slider -->
        <div class="space-y-2">
          <div class="flex items-center justify-between">
            <label :for="zoomId" class="cms-label !mb-0">Zoom</label>
            <AdminUiCmsBadge tone="blue" class="cms-tabular">
              {{ zoom.toFixed(1) }}×
            </AdminUiCmsBadge>
          </div>
          <input
            :id="zoomId"
            v-model.number="zoom"
            type="range"
            min="1.0"
            max="3.0"
            step="0.05"
            class="cms-range"
          />
        </div>

        <!-- Footer -->
        <div class="mt-6 pt-4 border-t border-[var(--cms-border-subtle)] flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              class="cms-btn cms-btn-subtle cms-btn-sm w-full sm:w-auto"
              @click="resetAdjustments"
            >
              Reset framing
            </button>
            <button
              v-if="allowKeepOriginal"
              type="button"
              :disabled="rendering || !imageElement"
              class="cms-btn cms-btn-secondary cms-btn-sm w-full sm:w-auto"
              @click="emit('keep-original')"
            >
              Keep original
            </button>
          </div>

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
              @click="handleApply"
            >
              {{ rendering ? 'Processing…' : 'Apply crop' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped src="./ImageCropper.css"></style>
<style scoped>
.crop-checkerboard {
  background-color: var(--cms-surface-subtle, #f1f2f4);
  background-image:
    linear-gradient(45deg, rgba(127, 127, 127, 0.12) 25%, transparent 25%),
    linear-gradient(-45deg, rgba(127, 127, 127, 0.12) 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, rgba(127, 127, 127, 0.12) 75%),
    linear-gradient(-45deg, transparent 75%, rgba(127, 127, 127, 0.12) 75%);
  background-size: 16px 16px;
  background-position: 0 0, 0 8px, 8px -8px, -8px 0;
}
</style>
