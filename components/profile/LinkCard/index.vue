<script setup lang="ts">
import { computed, defineAsyncComponent, type CSSProperties } from 'vue';
import UiSocialLogoIcon from '../../ui/SocialLogoIcon.vue';
import { DEFAULT_ACCENT_COLOR, normalizeAccentColor } from '../../../lib/accentColor';
import { NO_LINK_ICON, resolveMasterLogo } from '../../../lib/logoRegistry';
import { isInternalPdfPath } from '../../../lib/pdfDocument';
import { getSafeLinkHref, isSafeImageSrc } from '../../../lib/validation';
import type { LinkItem, MasterLogo, ThemeId } from '../../../types/cms';

const ElectricBorder = defineAsyncComponent(() => import('../../ui/ElectricBorder/index.vue'));

const props = defineProps<{
  link: LinkItem;
  theme: ThemeId;
  accentColor?: string;
  electricAccentColor?: string;
  customLogos?: readonly MasterLogo[];
}>();

const isElectric = computed(() => props.theme === 'electric');
const classic = computed(() => isElectric.value || props.theme === 'pitch-dark');
const isPdfLink = computed(() => isInternalPdfPath(props.link.url));
const safeHref = computed(() => getSafeLinkHref(props.link.url));

const resolvedAccent = computed<string>(() =>
  normalizeAccentColor(props.accentColor ?? props.electricAccentColor, DEFAULT_ACCENT_COLOR),
);

const isNoIcon = computed(() => !props.link.icon || props.link.icon === NO_LINK_ICON);
const isCustomImage = computed(() => {
  if (isNoIcon.value) return false;
  const resolved = resolveMasterLogo(props.link.icon, props.customLogos || []);
  return resolved?.source === 'custom' || isSafeImageSrc(props.link.icon);
});

const iconContainerStyle = computed<CSSProperties>(() => {
  return isCustomImage.value
    ? { backgroundColor: 'var(--accent-subtle)', borderColor: 'var(--accent-border)' }
    : {
        backgroundColor: 'var(--accent-subtle)',
        color: 'var(--accent-text)',
        borderColor: 'var(--accent-border)',
      };
});
</script>

<template>
  <a v-if="!classic" class="destination" :class="{ featured: link.featured }"
    :href="safeHref" target="_blank" rel="noopener noreferrer">
    <span class="link-symbol" v-if="!isNoIcon && (theme !== 'retro' || isCustomImage)">
      <UiSocialLogoIcon :icon="link.icon" :custom-logos="customLogos || []" size-class="w-7 h-7" :stroke-width="2" />
    </span>
    <span v-if="theme === 'clean-light' && link.featured" class="bento-label" aria-hidden="true">Featured</span>
    <div class="link-copy">
      <h2>
        <span v-if="link.featured" class="sr-only">Featured, </span>
        <span>{{ link.title }}</span>
        <span
          v-if="isPdfLink"
          class="inline-flex items-center gap-1 ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide align-middle border"
          style="background-color:var(--accent-subtle);color:var(--accent-text);border-color:var(--accent-border)"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="w-3 h-3" aria-hidden="true">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
          </svg>
          PDF
        </span>
        <svg v-if="link.featured && theme === 'fluent'" aria-hidden="true" class="glass-star" width="17" height="17" viewBox="0 0 24 24" fill="currentColor">
          <path d="m12 1 3.3 7 7.7 1-5.6 5.5 1.4 7.5-6.8-3.6L5.2 22l1.4-7.5L1 9l7.7-1Z"/>
        </svg>
      </h2>
      <p v-if="link.description">{{ link.description }}</p>
    </div>
    <span class="link-direction" aria-hidden="true">
      <svg class="direction" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path v-if="theme === 'fluent'" d="m9 5 7 7-7 7"/>
        <path v-else-if="theme === 'solarized'" d="M2 14Q10 10 22 12M15 5Q19 8 22 12L14 19"/>
        <path v-else d="M5 19 19 5M5 5h14v14"/>
      </svg>
    </span>
  </a>

  <!-- Electric canvas needs 60px bleed room. -->
  <div v-else :class="isElectric ? 'w-full py-[60px]' : 'w-full'">
    <component
      :is="isElectric ? ElectricBorder : 'div'"
      v-bind="isElectric ? { color: resolvedAccent, borderRadius: 16, chaos: 0.12, style: { borderRadius: '16px' } } : {}"
      class="w-full"
    >
    <a
      :href="safeHref"
      target="_blank"
      rel="noopener noreferrer"
      :style="link.featured ? { boxShadow: '0 0 0 2px var(--accent-glow)' } : {}"
      :class="['group relative block w-full px-6 py-4 md:px-8 md:py-5 overflow-hidden transition-all duration-300 hover:scale-[1.01]',
        isElectric ? 'bg-zinc-900/90 text-white rounded-2xl border-0' : 'theme-card']"
    >
      <div v-if="link.featured" class="absolute top-0 left-0 w-2 h-full bg-[var(--accent-focus)]" />

      <div class="flex items-center gap-4 relative z-10">
        <!-- Icon Container (Omitted cleanly when No icon is selected; preserves raster logo colors) -->
        <div
          v-if="!isNoIcon"
          class="flex items-center justify-center p-3 transition-transform duration-300 group-hover:scale-110 shrink-0 rounded-xl border"
          :style="iconContainerStyle"
        >
          <UiSocialLogoIcon
            :icon="link.icon"
            :custom-logos="customLogos || []"
            size-class="w-5 h-5"
            :stroke-width="2"
          />
        </div>

        <!-- Text Area -->
        <div class="flex-1 text-left min-w-0">
          <div class="flex items-center gap-2">
            <h3 class="text-base font-bold truncate leading-tight font-sans"
              :class="isElectric ? 'text-zinc-100' : 'text-[var(--text-title)]'">{{ link.title }}</h3>
            <span
              v-if="isPdfLink"
              class="inline-flex items-center gap-1 text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 select-none border rounded-full shrink-0"
              style="background-color:var(--accent-subtle);color:var(--accent-text);border-color:var(--accent-border)"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="w-3 h-3" aria-hidden="true">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
              </svg>
              PDF
            </span>
            <span v-if="link.featured" class="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 select-none border rounded-full"
              style="background-color:var(--accent-subtle);color:var(--accent-text);border-color:var(--accent-border)">
              Featured
            </span>
          </div>
          <p class="text-xs mt-1 truncate font-sans" :class="isElectric ? 'text-zinc-400' : 'text-[var(--text-body)]'">
            {{ link.description }}
          </p>
        </div>
        <div class="transition-all duration-300 shrink-0 text-[var(--text-body)] group-hover:text-[var(--accent-text)] group-hover:translate-x-1"
          :style="isElectric ? { color: 'var(--accent-text)' } : {}"
        >
          <svg 
            xmlns="http://www.w3.org/2000/svg" 
            viewBox="0 0 24 24" 
            fill="none" 
            stroke="currentColor" 
            stroke-width="2.5" 
            stroke-linecap="round" 
            stroke-linejoin="round" 
            class="w-5 h-5"
          >
            <path d="M5 12h14" />
            <path d="m12 5 7 7-7 7" />
          </svg>
        </div>
      </div>

      <!-- Electric Theme Soft Glow Overlay (Exclusive to Electric Border theme) -->
      <div 
        v-if="isElectric"
        class="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"
        :style="{
          background: 'radial-gradient(circle at 10% 20%, var(--accent-glow) 0%, transparent 55%)'
        }"
      />
    </a>
    </component>
  </div>
</template>
