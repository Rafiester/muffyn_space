<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue';
import UiSocialLogoIcon from '../../ui/SocialLogoIcon.vue';
import { DEFAULT_ACCENT_COLOR, normalizeAccentColor } from '../../../lib/accentColor';
import { extractSocialCards } from '../../../lib/dataNormalizer';
import { resolveMasterLogo } from '../../../lib/logoRegistry';
import { getSafeHref } from '../../../lib/validation';
import type { MasterLogo, ProfileData, SocialCard, ThemeId } from '../../../types/cms';

const ElectricBorder = defineAsyncComponent(() => import('../../ui/ElectricBorder/index.vue'));

const props = defineProps<{
  profile: ProfileData;
  theme: ThemeId;
  accentColor?: string;
  electricAccentColor?: string;
  customLogos?: readonly MasterLogo[];
}>();

const classic = computed(() => props.theme === 'electric');
const resolvedAccent = computed<string>(() =>
  normalizeAccentColor(props.accentColor ?? props.electricAccentColor, DEFAULT_ACCENT_COLOR),
);

const socialEntries = computed<[string, SocialCard][]>(() =>
  extractSocialCards(props.profile.socials),
);

const getPlatformAriaLabel = (cardData: SocialCard, cardKey: string) => {
  const logo = resolveMasterLogo(cardData.logoId || cardData.icon, props.customLogos || [], props.profile.deletedLogoIds || []);
  return `${props.profile.name}'s ${logo?.name || cardKey}`;
};
</script>

<template>
  <!-- Outer spacer gives the canvas its 60px bottom bleed room without inflating containerRef -->
  <div :class="theme === 'electric' ? 'w-full pb-[60px]' : 'w-full'">
    <component
      :is="theme === 'electric' ? ElectricBorder : 'div'"
      v-bind="theme === 'electric' ? { color: resolvedAccent, borderRadius: 24, chaos: 0.12, style: { borderRadius: '24px' } } : {}"
      class="w-full"
    >
      <section :class="classic
        ? ['w-full flex flex-col items-center text-center p-6 md:p-8 theme-card', { 'bg-zinc-900/90 text-white rounded-3xl border-0': theme === 'electric' }]
        : 'identity'">
        <div v-if="profile.avatar" :class="classic ? 'relative group mb-5' : 'portrait'">
          <div v-if="classic" class="absolute inset-0 rounded-full blur-md opacity-25 group-hover:opacity-40 transition-opacity duration-300"
            style="background-image: var(--accent-gradient)" />
          <svg v-if="theme === 'solarized'" aria-hidden="true" class="spark" viewBox="0 0 44 44" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8">
            <path d="M16 11Q17 23 27 24Q16 26 15 38Q13 26 4 25Q15 22 16 11ZM26 14l6-8m-2 13 10-3M22 8l1-5"/>
          </svg>
          <img fetchpriority="high" width="132" height="132" :src="profile.avatar" :alt="`${profile.name}'s Avatar`"
            :class="classic ? 'w-28 h-28 object-cover relative z-10 transition-transform duration-300 group-hover:scale-105 border-2 rounded-full shadow-inner' : ''"
            :style="classic ? { borderColor: 'var(--accent-border)' } : {}" />
        </div>
        <h1 :class="classic ? 'text-2xl md:text-3xl leading-tight mb-2 font-sans text-[var(--text-title)] tracking-tight' : ''">
          {{ profile.name }}
        </h1>
        <p v-if="profile.title" :class="classic ? 'text-xs font-bold uppercase tracking-wider mb-4 px-3 py-1 inline-block border rounded-full font-sans' : 'profession'"
          :style="classic ? { backgroundColor: 'var(--accent-subtle)', color: 'var(--accent-text)', borderColor: 'var(--accent-border)' } : {}">
          {{ profile.title }}
        </p>
        <p v-if="profile.bio" :class="classic ? 'text-sm leading-relaxed max-w-sm mb-6 font-sans text-[var(--text-body)]' : 'biography'">
          {{ profile.bio }}
        </p>
        <div v-if="socialEntries.length" :class="classic ? 'flex gap-4 items-center justify-center' : 'socials'">
            <a
              v-for="[cardKey, cardData] in socialEntries"
              :key="cardKey"
              :href="getSafeHref(cardData.url)"
              target="_blank"
              rel="noopener noreferrer"
              :aria-label="getPlatformAriaLabel(cardData, cardKey)"
              :class="classic ? 'p-2.5 transition-all duration-300 w-12 h-12 flex items-center justify-center border rounded-full hover:scale-110 social-btn-themed' : ''"
            >
              <UiSocialLogoIcon
                :icon="cardData.logoId || cardData.icon"
                :custom-logos="customLogos || []"
                :deleted-logo-ids="profile.deletedLogoIds || []"
                size-class="w-[25px] h-[25px]"
                :stroke-width="2"
              />
            </a>
        </div>
      </section>
    </component>
  </div>
</template>

<style scoped>
.social-btn-themed {
  background-color: var(--accent-subtle);
  color: var(--accent-text);
  border-color: var(--accent-border);
}

.social-btn-themed:hover {
  background-color: var(--accent-subtle-hover);
  border-color: var(--accent-focus);
}

</style>
