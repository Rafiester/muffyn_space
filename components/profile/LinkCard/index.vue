<script setup lang="ts">
import { computed, defineAsyncComponent, type CSSProperties } from 'vue';
import UiSocialLogoIcon from '../../ui/SocialLogoIcon.vue';
import { NO_LINK_ICON, resolveMasterLogo } from '../../../lib/logoRegistry';
import {
  DEFAULT_PUBLIC_ACCENT,
  getSafeHref,
  isSafeImageSrc,
  normalizeHexColor,
} from '../../../lib/validation';
import type { LinkItem, MasterLogo, ThemeId } from '../../../types/cms';

const ElectricBorder = defineAsyncComponent(() => import('../../ui/ElectricBorder/index.vue'));

const props = defineProps<{
  link: LinkItem;
  theme: ThemeId;
  electricAccentColor?: string;
  customLogos?: readonly MasterLogo[];
}>();

const isRetro = computed(() => props.theme === 'retro');
const isDark = computed(() => ['pitch-dark', 'solarized', 'fluent', 'electric'].includes(props.theme));

const activeAccentColor = computed(() =>
  props.theme === 'electric'
    ? normalizeHexColor(props.electricAccentColor, DEFAULT_PUBLIC_ACCENT)
    : undefined,
);

const featuredBarStyle = computed<CSSProperties>(() => {
  if (props.theme === 'electric' && activeAccentColor.value) {
    return { backgroundColor: activeAccentColor.value };
  }
  if (props.theme === 'clean-light' || props.theme === 'pitch-dark') {
    return { backgroundColor: DEFAULT_PUBLIC_ACCENT };
  }
  if (props.theme === 'solarized') {
    return { backgroundColor: '#2aa198' };
  }
  return {};
});

const featuredBadgeStyle = computed<CSSProperties>(() => {
  if (props.theme === 'electric' && activeAccentColor.value) {
    return {
      backgroundColor: `${activeAccentColor.value}1a`,
      color: activeAccentColor.value,
      borderColor: `${activeAccentColor.value}33`,
    };
  }
  if (props.theme === 'clean-light') {
    return {
      backgroundColor: 'rgba(99, 183, 183, 0.14)',
      color: '#286969',
      borderColor: 'rgba(99, 183, 183, 0.35)',
    };
  }
  if (props.theme === 'pitch-dark') {
    return {
      backgroundColor: 'rgba(99, 183, 183, 0.16)',
      color: '#8cd4d4',
      borderColor: 'rgba(99, 183, 183, 0.35)',
    };
  }
  if (props.theme === 'solarized') {
    return {
      backgroundColor: 'rgba(42, 161, 152, 0.16)',
      color: '#2aa198',
      borderColor: 'rgba(42, 161, 152, 0.35)',
    };
  }
  return {};
});

const featuredRingStyle = computed<CSSProperties>(() => {
  if (!props.link.featured || props.theme === 'retro') return {};
  if (props.theme === 'electric' && activeAccentColor.value) {
    return {
      boxShadow: `0 0 0 2px ${activeAccentColor.value}33`,
    };
  }
  if (props.theme === 'clean-light' || props.theme === 'pitch-dark') {
    return {
      boxShadow: '0 0 0 2px rgba(99, 183, 183, 0.22)',
    };
  }
  return {};
});

const cardInlineStyle = computed(() => ({
  ...customGlowStyle.value,
  ...featuredRingStyle.value,
}));

const customGlowStyle = computed(() => {
  if (activeAccentColor.value) {
    return {
      '--hover-glow': `${activeAccentColor.value}1c`, // hex + 11% opacity
      '--hover-border': activeAccentColor.value
    } as Record<string, string>;
  }
  return {};
});

const isNoIcon = computed(() => !props.link.icon || props.link.icon === NO_LINK_ICON);
const isCustomImage = computed(() => {
  if (isNoIcon.value) return false;
  const resolved = resolveMasterLogo(props.link.icon, props.customLogos || []);
  return resolved?.source === 'custom' || isSafeImageSrc(props.link.icon);
});
</script>

<template>
  <!-- Outer spacer gives the canvas its 60px bleed room without inflating containerRef -->
  <div :class="theme === 'electric' ? 'w-full py-[60px]' : 'w-full'">
    <component
      :is="theme === 'electric' ? ElectricBorder : 'div'"
      v-bind="theme === 'electric' ? { color: activeAccentColor, borderRadius: 16, chaos: 0.12, style: { borderRadius: '16px' } } : {}"
      class="w-full"
    >
    <a
      :href="getSafeHref(link.url)"
      target="_blank"
      rel="noopener noreferrer"
      :style="cardInlineStyle"
      :class="[
        'group relative block w-full px-6 py-4 md:px-8 md:py-5 overflow-hidden transition-all duration-300',
        theme === 'electric'
          ? 'bg-zinc-900/90 text-white rounded-2xl border-0'
          : 'theme-card',
        isRetro 
          ? 'bg-white text-black border-[3px] border-black shadow-[5px_5px_0px_0px_rgba(0,0,0,1)] rounded-none hover:bg-yellow-50' 
          : 'hover:scale-[1.01]',
        link.featured && isRetro ? 'bg-cyan-200 border-[3.5px]' : '',
        link.featured && theme === 'fluent' ? 'ring-2 ring-indigo-500/20' : ''
      ]"
    >
      <!-- Featured Accent Indicator -->
      <div 
        v-if="link.featured"
        :class="[
          'absolute top-0 left-0 w-2 h-full',
          isRetro ? 'bg-black' : theme === 'fluent' ? 'bg-indigo-600' : ''
        ]"
        :style="featuredBarStyle"
      />

      <div class="flex items-center gap-4 relative z-10">
        <!-- Icon Container (Omitted cleanly when No icon is selected) -->
        <div
          v-if="!isNoIcon"
          :class="[
            'flex items-center justify-center p-3 transition-transform duration-300 group-hover:scale-110 shrink-0',
            isRetro 
              ? 'bg-black text-white border-2 border-black rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]' 
              : isDark
                ? 'bg-slate-950 text-slate-100 rounded-xl'
                : 'bg-slate-100 text-slate-800 rounded-xl'
          ]"
          :style="activeAccentColor && !isCustomImage ? { color: activeAccentColor, backgroundColor: `${activeAccentColor}12` } : activeAccentColor ? { backgroundColor: `${activeAccentColor}12` } : {}"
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
            <h3 
              :class="[
                'text-base font-bold truncate leading-tight',
                isRetro 
                  ? 'font-mono uppercase font-black tracking-tight text-black' 
                  : theme === 'electric'
                    ? 'font-sans text-zinc-100'
                    : 'font-sans text-[var(--text-title)]'
              ]"
            >
              {{ link.title }}
            </h3>
            <span 
              v-if="link.featured"
              :class="[
                'text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full select-none border',
                isRetro 
                  ? 'bg-black text-white rounded-none border-black font-black' 
                  : theme === 'fluent'
                    ? 'bg-indigo-500/10 text-indigo-500 border-indigo-500/20'
                    : ''
              ]"
              :style="featuredBadgeStyle"
            >
              Featured
            </span>
          </div>
          <p 
            :class="[
              'text-xs mt-1 truncate',
              isRetro 
                ? 'font-mono text-black font-medium' 
                : theme === 'electric'
                  ? 'font-sans text-zinc-400'
                  : 'font-sans text-[var(--text-body)]'
            ]"
          >
            {{ link.description }}
          </p>
        </div>

        <!-- Arrow/Link Indicator -->
        <div 
          :class="[
            'transition-all duration-300 shrink-0',
            isRetro 
              ? 'text-black group-hover:translate-x-1.5' 
              : theme === 'electric'
                ? 'group-hover:translate-x-1'
                : 'text-[var(--text-body)] group-hover:text-[var(--text-title)] group-hover:translate-x-1'
          ]"
          :style="theme === 'electric' && activeAccentColor ? { color: activeAccentColor } : {}"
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

      <!-- Modern Minimalist Soft Glow Overlay -->
      <div 
        v-if="activeAccentColor"
        class="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"
        :style="{
          background: `radial-gradient(circle at 10% 20%, ${activeAccentColor}0a 0%, transparent 50%)`
        }"
      />
    </a>
    </component>
  </div>
</template>
