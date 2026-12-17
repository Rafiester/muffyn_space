<script setup lang="ts">
import { shallowRef, onBeforeUnmount, useId, useTemplateRef } from 'vue';
import { useCmsTheme } from '../../../composables/useCmsTheme';

const {
  text,
  disabled = false,
  placement = 'top',
} = defineProps<{
  text: string;
  disabled?: boolean;
  placement?: 'top' | 'bottom' | 'right';
}>();

const tooltipId = `cms-tooltip-${useId()}`;
const { cmsTheme } = useCmsTheme();
const anchorRef = useTemplateRef<HTMLSpanElement>('anchor');
const visible = shallowRef(false);
const styleObj = shallowRef<Record<string, string>>({});

const computePosition = () => {
  const el = anchorRef.value;
  if (!el) return;
  const rect = el.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const gap = 8;

  if (placement === 'right' && rect.right + 160 < vw) {
    styleObj.value = {
      position: 'fixed',
      top: `${Math.round(rect.top + rect.height / 2)}px`,
      left: `${Math.round(rect.right + gap)}px`,
      transform: 'translateY(-50%)',
    };
    return;
  }

  const preferBottom = placement === 'bottom' || rect.top < 44;
  const centerX = Math.max(12, Math.min(vw - 12, rect.left + rect.width / 2));

  if (preferBottom && rect.bottom + 40 < vh) {
    styleObj.value = {
      position: 'fixed',
      top: `${Math.round(rect.bottom + gap)}px`,
      left: `${Math.round(centerX)}px`,
      transform: 'translateX(-50%)',
    };
  } else {
    styleObj.value = {
      position: 'fixed',
      bottom: `${Math.round(vh - rect.top + gap)}px`,
      left: `${Math.round(centerX)}px`,
      transform: 'translateX(-50%)',
    };
  }
};

const show = () => {
  if (disabled || !text) return;
  computePosition();
  visible.value = true;
};

const hide = () => {
  visible.value = false;
};

const handleKeyDown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && visible.value) {
    hide();
  }
};

onBeforeUnmount(() => {
  visible.value = false;
});
</script>

<template>
  <span
    ref="anchor"
    class="inline-flex"
    @mouseenter="show"
    @mouseleave="hide"
    @focusin="show"
    @focusout="hide"
    @keydown="handleKeyDown"
  >
    <slot :tooltip-id="visible ? tooltipId : undefined" />
  </span>

  <Teleport to="body">
    <div v-if="visible" class="cms-root pointer-events-none" :data-cms-theme="cmsTheme">
      <div
        :id="tooltipId"
        role="tooltip"
        :style="styleObj"
        class="z-[140] px-2.5 py-1 rounded-[6px] bg-[var(--cms-tooltip-bg)] text-[var(--cms-tooltip-fg)] text-[12px] leading-[18px] font-normal shadow-[var(--cms-shadow-dropdown)] max-w-[220px] whitespace-nowrap"
      >
        {{ text }}
      </div>
    </div>
  </Teleport>
</template>
