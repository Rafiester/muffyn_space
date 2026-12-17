<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue';
import UiSocialLogoIcon from '../../ui/SocialLogoIcon.vue';
import { extractSocialCards } from '../../../lib/dataNormalizer';
import { resolveMasterLogo } from '../../../lib/logoRegistry';
import {
  DEFAULT_PUBLIC_ACCENT,
  getSafeHref,
  normalizeHexColor,
} from '../../../lib/validation';
import type { MasterLogo, ProfileData, SocialCard, ThemeId } from '../../../types/cms';

const ElectricBorder = defineAsyncComponent(() => import('../../ui/ElectricBorder/index.vue'));

const props = defineProps<{
  profile: ProfileData;
  theme: ThemeId;
  electricAccentColor?: string;
  customLogos?: readonly MasterLogo[];
}>();

const isRetro = computed(() => props.theme === 'retro');
const activeElectricAccent = computed<string | undefined>(() =>
  props.theme === 'electric'
    ? normalizeHexColor(props.electricAccentColor, DEFAULT_PUBLIC_ACCENT)
    : undefined,
);

const socialEntries = computed<[string, SocialCard][]>(() =>
  extractSocialCards(props.profile.socials),
);

const getPlatformAriaLabel = (cardData: SocialCard, cardKey: string) => {
  const logo = resolveMasterLogo(cardData.logoId || cardData.icon, props.customLogos || []);
  return `${props.profile.name}'s ${logo?.name || cardKey}`;
};
</script>

<template>
  <!-- Outer spacer gives the canvas its 60px bottom bleed room without inflating containerRef -->
  <div :class="theme === 'electric' ? 'w-full pb-[60px]' : 'w-full'">
    <component
      :is="theme === 'electric' ? ElectricBorder : 'div'"
      v-bind="theme === 'electric' ? { color: activeElectricAccent, borderRadius: 24, chaos: 0.12, style: { borderRadius: '24px' } } : {}"
      class="w-full"
    >
      <section 
        :class="[
          'w-full flex flex-col items-center text-center p-6 md:p-8 theme-card',
          theme === 'electric' ? 'bg-zinc-900/90 text-white rounded-3xl border-0' : '',
          isRetro ? 'bg-white border-[3px] border-black shadow-[5px_5px_0px_0px_rgba(0,0,0,1)] rounded-none' : ''
        ]"
      >
        <!-- Avatar Container -->
        <div class="relative group mb-5">
          <div 
            v-if="!isRetro" 
            class="absolute inset-0 rounded-full blur-md opacity-25 group-hover:opacity-40 transition-opacity duration-300" 
            style="background-image: var(--accent-gradient)" 
          />
          <img
            :src="profile.avatar"
            :alt="`${profile.name}'s Avatar`"
            :class="[
              'w-28 h-28 object-cover relative z-10 transition-transform duration-300 group-hover:scale-105',
              isRetro 
                ? 'border-[3px] border-black shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] rounded-none bg-cyan-200' 
                : 'border-2 border-white dark:border-slate-800 rounded-full shadow-inner'
            ]"
          />
        </div>

        <!-- Profile Name & Title -->
        <h1 
          :class="[
            'text-2xl md:text-3xl leading-tight mb-2',
            isRetro ? 'font-mono font-black uppercase text-black' : 'font-sans text-[var(--text-title)] tracking-tight'
          ]"
        >
          {{ profile.name }}
        </h1>
        <p 
          :class="[
            'text-xs font-bold uppercase tracking-wider mb-4 px-3 py-1 inline-block',
            isRetro 
              ? 'bg-black text-yellow-300 border-2 border-black rounded-none font-mono font-black' 
              : 'rounded-full font-sans'
          ]"
          :style="!isRetro ? { backgroundColor: 'var(--accent-bg)', color: 'var(--accent-text)' } : {}"
        >
          {{ profile.title }}
        </p>

        <!-- Bio -->
        <p 
          :class="[
            'text-sm leading-relaxed max-w-sm mb-6',
            isRetro ? 'font-mono text-black font-semibold' : 'font-sans text-[var(--text-body)]'
          ]"
        >
          {{ profile.bio }}
        </p>

        <!-- Social Icons Row -->
        <div class="flex gap-4 items-center justify-center">
          <template v-if="socialEntries.length > 0">
            <a
              v-for="[cardKey, cardData] in socialEntries"
              :key="cardKey"
              :href="getSafeHref(cardData.url)"
              target="_blank"
              rel="noopener noreferrer"
              :aria-label="getPlatformAriaLabel(cardData, cardKey)"
              :class="[
                'p-2.5 transition-all duration-300 w-10 h-10 flex items-center justify-center',
                isRetro 
                  ? 'bg-yellow-300 text-black border-2 border-black rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:bg-[#ec4899] hover:text-white hover:translate-x-[-1px] hover:translate-y-[-1px] hover:shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]' 
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800 dark:text-slate-300 dark:hover:text-white rounded-full hover:scale-110'
              ]"
            >
              <UiSocialLogoIcon
                :icon="cardData.logoId || cardData.icon"
                :custom-logos="customLogos || []"
                size-class="w-5 h-5"
                :stroke-width="2"
              />
            </a>
          </template>
        </div>
      </section>
    </component>
  </div>
</template>
