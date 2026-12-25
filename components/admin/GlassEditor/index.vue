<script setup lang="ts">
import { computed, ref, watch, onBeforeUnmount } from 'vue';
import { useWallpaper } from '../../../composables/useWallpaper';
import { glassRanges, glassStyle, normalizeGlass, positions, textModes, type LiquidGlassSettings } from '../../../lib/liquidGlass';
import { prepareWallpaper, validateWallpaperFile } from '../../../lib/prepareWallpaper';
import { ensurePublicFontLoaded, getPublicFontFamilyCss } from '../../../lib/publicFonts';
import { extractSocialCards } from '../../../lib/dataNormalizer';
import { NO_LINK_ICON } from '../../../lib/logoRegistry';
import type { LinkItem, MasterLogo, ProfileData } from '../../../types/cms';
import GlassSlider from './GlassSlider.vue';

const props = defineProps<{
  profile: ProfileData;
  links: readonly LinkItem[];
  logos: readonly MasterLogo[];
  accent: string;
  draft?: Blob;
}>();
const emit = defineEmits<{
  change: [value: LiquidGlassSettings, blob?: Blob];
  processing: [busy: boolean];
}>();
const settings = computed(() => props.profile.liquidGlass);
const draftUrl = ref('');
const error = ref('');
const busy = ref(false);
const picker = ref<HTMLInputElement>();
const pendingWallpaperFile = ref<File | null>(null);
const showWallpaperCropper = ref(false);
const saved = useWallpaper(() => props.draft ? null : settings.value.backgroundImage);
const src = computed(() => draftUrl.value || saved.value);
const font = computed(() => props.profile.fontFamily && props.profile.fontFamily !== 'default' ? props.profile.fontFamily : 'dm-sans');
const previewStyle = computed(() => ({
  ...glassStyle(settings.value, src.value),
  fontFamily: getPublicFontFamilyCss(font.value) || undefined,
}));
const cards = computed(() => props.links.filter(item => item.is_active !== false).slice(0, 3));
const socials = computed(() => extractSocialCards(props.profile.socials));
const options = (values: readonly string[]) => values.map(value => ({ value, label: value[0].toUpperCase() + value.slice(1) }));
const positionOptions = options(positions);
const textOptions = options(textModes);

watch(font, value => ensurePublicFontLoaded(value), { immediate: true });
watch(() => props.draft, (blob, _, cleanup) => {
  const url = blob ? URL.createObjectURL(blob) : '';
  draftUrl.value = url;
  if (url) cleanup(() => URL.revokeObjectURL(url));
}, { immediate: true });

let disposed = false;
onBeforeUnmount(() => {
  disposed = true;
  if (busy.value) emit('processing', false);
});

function update(patch: Record<string, unknown>, blob?: Blob) {
  emit('change', normalizeGlass({ ...settings.value, ...patch }), blob);
}

async function processWallpaperFile(file: File) {
  busy.value = true;
  emit('processing', true);
  error.value = '';
  try {
    const { blob, ...patch } = await prepareWallpaper(file);
    if (!disposed) update(patch, blob);
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Could not read this image.';
  } finally {
    busy.value = false;
    if (!disposed) emit('processing', false);
  }
}

async function selectFile(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  error.value = '';
  try {
    await validateWallpaperFile(file);
    if (!disposed) {
      pendingWallpaperFile.value = file;
      showWallpaperCropper.value = true;
    }
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Could not read this image.';
  }
}

async function handleWallpaperCropApply(result: { blob?: Blob }) {
  const sourceFile = pendingWallpaperFile.value;
  showWallpaperCropper.value = false;
  pendingWallpaperFile.value = null;
  if (!result.blob) return;
  const croppedFile = new File(
    [result.blob],
    sourceFile ? `${sourceFile.name.replace(/\.[^.]+$/, '') || 'wallpaper'}.webp` : 'wallpaper.webp',
    { type: result.blob.type || 'image/webp' },
  );
  await processWallpaperFile(croppedFile);
}

async function handleKeepOriginalWallpaper() {
  const sourceFile = pendingWallpaperFile.value;
  showWallpaperCropper.value = false;
  pendingWallpaperFile.value = null;
  if (!sourceFile) return;
  await processWallpaperFile(sourceFile);
}

function handleWallpaperCropClose() {
  showWallpaperCropper.value = false;
  pendingWallpaperFile.value = null;
}
</script>

<template>
  <section class="cms-glass-controls cms-surface-card p-4 sm:p-6 space-y-5">
    <div class="flex flex-wrap justify-between items-start gap-3">
      <div>
        <h2 class="cms-section-title">Liquid Glass customization</h2>
        <p class="cms-supporting-text mt-0.5">Personalize your background, glass effects, and text appearance.</p>
      </div>
      <button type="button" class="cms-btn cms-btn-secondary" :disabled="busy"
        @click="error = ''; emit('change', normalizeGlass())">Reset to defaults</button>
    </div>
    <div class="grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-6 items-start">
      <div class="min-w-0 space-y-4">
        <div>
          <div class="cms-label">Background image</div>
          <div class="flex flex-wrap gap-2 items-center">
            <img class="w-16 h-12 rounded-md object-cover" :src="src" alt="Current background" />
            <input ref="picker" hidden type="file" accept="image/jpeg,image/png,image/webp" @change="selectFile" />
            <button type="button" class="cms-btn cms-btn-secondary" :disabled="busy" @click="picker?.click()">
              {{ busy ? 'Processing...' : settings.backgroundImage ? 'Replace image' : 'Upload image' }}
            </button>
            <button v-if="settings.backgroundImage" type="button" class="cms-btn cms-btn-secondary" :disabled="busy"
              @click="error = ''; update({ backgroundImage: null })">Reset background</button>
          </div>
          <p class="cms-helper-text mt-1.5">JPG, PNG, or WebP up to 5 MB. High-resolution images are recommended.</p>
          <p v-if="error" role="alert" class="text-sm text-[var(--cms-rose-fg)]">{{ error }}</p>
        </div>
        <div>
          <label for="wall-position" class="cms-label">Background position</label>
          <AdminUiCmsSelect id="wall-position" aria-label="Background position" :options="positionOptions"
            :model-value="settings.backgroundPosition" @change="update({ backgroundPosition: $event })" />
        </div>
        <GlassSlider v-for="range in glassRanges" :key="range.key" :range="range"
          :value="settings[range.key]" @input="update({ [range.key]: $event })" />
        <div>
          <label for="glass-text" class="cms-label">Text color</label>
          <AdminUiCmsSelect id="glass-text" aria-label="Text color" :options="textOptions"
            :model-value="settings.textColor" @change="update({ textColor: $event })" />
        </div>
      </div>
      <div class="min-w-0 lg:sticky lg:top-4">
        <div class="cms-label">Live preview</div>
        <div class="glass-preview" :style="previewStyle" aria-hidden="true">
          <div class="glass-wall" />
          <img v-if="profile.avatar" class="glass-pane w-16 h-16 rounded-full object-cover p-0.5" :src="profile.avatar" alt="" />
          <strong class="text-xl">{{ profile.name }}</strong>
          <span v-if="profile.title">{{ profile.title }}</span>
          <div v-if="socials.length" class="glass-pane flex flex-wrap gap-3 rounded-full py-2 px-4 my-2">
            <UiSocialLogoIcon v-for="[key, card] in socials" :key="key" :icon="card.logoId || card.icon" :custom-logos="logos" />
          </div>
          <div v-for="link in cards" :key="link.id" class="glass-pane flex items-center w-full rounded-2xl gap-2 p-3 text-left">
            <UiSocialLogoIcon v-if="link.icon && link.icon !== NO_LINK_ICON" :icon="link.icon" :custom-logos="logos" />
            <div class="flex-1 min-w-0">
              <strong>{{ link.title }} <span v-if="link.featured" :style="{ color: accent }">&#9733;</span></strong>
              <div v-if="link.description" class="text-[11px] text-[var(--glass-secondary)]">{{ link.description }}</div>
            </div>
            <span class="text-xl">&#8250;</span>
          </div>
        </div>
      </div>
    </div>

    <LazyAdminImageCropper
      v-if="showWallpaperCropper && pendingWallpaperFile"
      :file="pendingWallpaperFile"
      title="Crop background wallpaper"
      description="Choose Freeform, 16:9, or 9:16 framing (up to 1920px), or keep the original image."
      :presets="['free', '16:9', '9:16']"
      initial-preset="free"
      :allow-keep-original="true"
      :max-out-width="1920"
      :max-out-height="1920"
      :prefer-webp="true"
      output-mode="blob"
      @apply="handleWallpaperCropApply"
      @keep-original="handleKeepOriginalWallpaper"
      @close="handleWallpaperCropClose"
    />
  </section>
</template>

<style src="~/assets/css/themes/glass-material.css"></style>
<style scoped>
.glass-preview {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  overflow-wrap: anywhere;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: .5rem;
  padding: 2rem 1rem;
  border-radius: 18px;
  text-align: center;
  font-size: 13px;
  color: var(--glass-ink);
  text-shadow: var(--glass-shadow);
}
.glass-preview > :not(.glass-wall) { max-width: 100%; }
</style>
