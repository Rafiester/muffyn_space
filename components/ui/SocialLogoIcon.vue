<script setup lang="ts">
import { computed } from 'vue';
import {
  BUILTIN_LOGO_SHAPES,
  NEUTRAL_FALLBACK_SHAPE,
  NO_LINK_ICON,
  resolveMasterLogo,
} from '../../lib/logoRegistry';
import { isSafeImageSrc } from '../../lib/validation';
import type { MasterLogo } from '../../types/cms';

const {
  icon,
  customLogos = [],
  deletedLogoIds = [],
  sizeClass = 'w-[18px] h-[18px]',
  strokeWidth = 1.8,
  alt = '',
} = defineProps<{
  icon?: string | null;
  customLogos?: readonly MasterLogo[];
  deletedLogoIds?: readonly string[];
  sizeClass?: string;
  strokeWidth?: number | string;
  alt?: string;
}>();

const isDeleted = computed(() => {
  const key = (icon ?? '').trim();
  return Boolean(key && deletedLogoIds.length > 0 && deletedLogoIds.includes(key));
});

const resolved = computed(() => (isDeleted.value ? null : resolveMasterLogo(icon, customLogos, deletedLogoIds)));

const customImageSrc = computed(() => {
  if (isDeleted.value) return null;
  if (resolved.value?.source === 'custom' && resolved.value.image && isSafeImageSrc(resolved.value.image)) {
    return resolved.value.image;
  }
  if (icon !== NO_LINK_ICON && isSafeImageSrc(icon)) {
    return (icon || '').trim();
  }
  return null;
});

const builtinShape = computed(() => {
  if (!resolved.value) {
    return NEUTRAL_FALLBACK_SHAPE;
  }
  const key = resolved.value.iconKey || resolved.value.id;
  return BUILTIN_LOGO_SHAPES[key] || NEUTRAL_FALLBACK_SHAPE;
});
</script>

<template>
  <img
    v-if="customImageSrc"
    :src="customImageSrc"
    :alt="alt"
    width="28"
    height="28"
    decoding="async"
    :class="[sizeClass, 'object-contain shrink-0']"
  />
  <svg
    v-else
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    :stroke-width="strokeWidth"
    stroke-linecap="round"
    stroke-linejoin="round"
    :class="[sizeClass, 'shrink-0']"
    aria-hidden="true"
  >
    <rect
      v-for="(r, idx) in builtinShape.rects"
      :key="`rect-${idx}`"
      :width="r.width"
      :height="r.height"
      :x="r.x"
      :y="r.y"
      :rx="r.rx"
    />
    <circle
      v-for="(c, idx) in builtinShape.circles"
      :key="`circle-${idx}`"
      :cx="c.cx"
      :cy="c.cy"
      :r="c.r"
    />
    <path
      v-for="(d, idx) in builtinShape.paths"
      :key="`path-${idx}`"
      :d="d"
    />
    <polygon
      v-for="(poly, idx) in builtinShape.polygons"
      :key="`poly-${idx}`"
      :points="poly.points"
      :fill="poly.fill || 'none'"
    />
  </svg>
</template>
