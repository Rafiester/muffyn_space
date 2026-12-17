<script setup lang="ts">
import { shallowRef, computed, watch, nextTick, onBeforeUnmount, useId, useTemplateRef } from 'vue';
import { useCmsTheme } from '../../../composables/useCmsTheme';
import {
  computePopoverPosition,
  registerOpenOverlay,
  unregisterOverlay,
  type PopoverPositionStyle,
} from '../../../lib/cmsOverlay';

export interface CmsSelectOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
  fontFamily?: string;
  group?: string;
}

const {
  modelValue,
  options,
  placeholder = 'Select an option…',
  id,
  ariaLabel,
  disabled = false,
  error = false,
  displayLabelOverride = '',
} = defineProps<{
  modelValue: string;
  options: readonly CmsSelectOption[];
  placeholder?: string;
  id?: string;
  ariaLabel?: string;
  disabled?: boolean;
  error?: boolean;
  displayLabelOverride?: string;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
  (e: 'change', value: string): void;
  (e: 'open'): void;
}>();

const uid = useId();
const { cmsTheme } = useCmsTheme();
const listboxId = `cms-select-listbox-${uid}`;
const triggerRef = useTemplateRef<HTMLButtonElement>('trigger');
const menuRef = useTemplateRef<HTMLDivElement>('menu');

const isOpen = shallowRef(false);
const highlightedIndex = shallowRef(-1);
const menuStyle = shallowRef<PopoverPositionStyle>({
  position: 'fixed',
  top: '0px',
  left: '0px',
  maxWidth: '320px',
  maxHeight: '260px',
});

let typeaheadBuffer = '';
let typeaheadTimer: ReturnType<typeof setTimeout> | null = null;

const selectedOption = computed(() =>
  options.find((opt) => opt.value === modelValue) || null
);

const triggerDisplayText = computed(() => {
  if (displayLabelOverride) return displayLabelOverride;
  return selectedOption.value?.label || placeholder;
});

const isPlaceholderShown = computed(
  () => !displayLabelOverride && !selectedOption.value
);

const activeDescendantId = computed(() =>
  isOpen.value && highlightedIndex.value >= 0
    ? `${listboxId}-opt-${highlightedIndex.value}`
    : undefined
);

const updatePosition = () => {
  const triggerEl = triggerRef.value;
  if (!triggerEl) return;
  const estimatedHeight = Math.min(280, options.length * 42 + 16);
  menuStyle.value = computePopoverPosition(triggerEl, {
    align: 'left',
    gap: 6,
    minWidth: 180,
    estimatedHeight,
    matchTriggerWidth: true,
  });
};

const findNextEnabledIndex = (start: number, step: 1 | -1): number => {
  if (options.length === 0) return -1;
  let idx = start;
  for (let i = 0; i < options.length; i++) {
    idx = (idx + step + options.length) % options.length;
    if (!options[idx]?.disabled) return idx;
  }
  return -1;
};

const findFirstEnabledIndex = (): number => options.findIndex((o) => !o.disabled);

const findLastEnabledIndex = (): number => {
  for (let i = options.length - 1; i >= 0; i--) {
    if (!options[i]?.disabled) return i;
  }
  return -1;
};

const scrollHighlightedIntoView = () => {
  nextTick(() => {
    const activeEl = menuRef.value?.querySelector<HTMLElement>(
      `#${CSS.escape(`${listboxId}-opt-${highlightedIndex.value}`)}`
    );
    activeEl?.scrollIntoView({ block: 'nearest' });
  });
};

const closeMenu = (restoreFocus = false) => {
  if (!isOpen.value) return;
  isOpen.value = false;
  highlightedIndex.value = -1;
  unregisterOverlay(listboxId);
  if (restoreFocus) {
    nextTick(() => triggerRef.value?.focus());
  }
};

const openMenu = () => {
  if (disabled || isOpen.value) return;
  registerOpenOverlay(listboxId, () => closeMenu(false));
  updatePosition();
  isOpen.value = true;
  emit('open');
  const currentIdx = options.findIndex((o) => o.value === modelValue && !o.disabled);
  highlightedIndex.value = currentIdx >= 0 ? currentIdx : findFirstEnabledIndex();
  scrollHighlightedIntoView();
};

const toggleMenu = () => {
  if (isOpen.value) {
    closeMenu(true);
  } else {
    openMenu();
  }
};

const selectOption = (opt: CmsSelectOption) => {
  if (opt.disabled) return;
  emit('update:modelValue', opt.value);
  emit('change', opt.value);
  closeMenu(true);
};

const handleTypeahead = (key: string) => {
  typeaheadBuffer += key.toLowerCase();
  if (typeaheadTimer) clearTimeout(typeaheadTimer);
  typeaheadTimer = setTimeout(() => {
    typeaheadBuffer = '';
  }, 500);

  const matchIdx = options.findIndex(
    (opt) => !opt.disabled && opt.label.toLowerCase().startsWith(typeaheadBuffer)
  );
  if (matchIdx >= 0) {
    if (!isOpen.value) {
      openMenu();
    }
    highlightedIndex.value = matchIdx;
    scrollHighlightedIntoView();
  }
};

const handleTriggerKeyDown = (e: KeyboardEvent) => {
  if (disabled) return;

  if (e.key === 'ArrowDown') {
    e.preventDefault();
    if (!isOpen.value) {
      openMenu();
    } else {
      highlightedIndex.value = findNextEnabledIndex(
        highlightedIndex.value < 0 ? -1 : highlightedIndex.value,
        1
      );
      scrollHighlightedIntoView();
    }
    return;
  }

  if (e.key === 'ArrowUp') {
    e.preventDefault();
    if (!isOpen.value) {
      openMenu();
    } else {
      highlightedIndex.value = findNextEnabledIndex(
        highlightedIndex.value < 0 ? 0 : highlightedIndex.value,
        -1
      );
      scrollHighlightedIntoView();
    }
    return;
  }

  if (e.key === 'Home') {
    if (isOpen.value) {
      e.preventDefault();
      highlightedIndex.value = findFirstEnabledIndex();
      scrollHighlightedIntoView();
    }
    return;
  }

  if (e.key === 'End') {
    if (isOpen.value) {
      e.preventDefault();
      highlightedIndex.value = findLastEnabledIndex();
      scrollHighlightedIntoView();
    }
    return;
  }

  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    if (!isOpen.value) {
      openMenu();
    } else if (highlightedIndex.value >= 0 && options[highlightedIndex.value]) {
      selectOption(options[highlightedIndex.value]);
    }
    return;
  }

  if (e.key === 'Escape') {
    if (isOpen.value) {
      e.preventDefault();
      closeMenu(true);
    }
    return;
  }

  if (e.key === 'Tab') {
    closeMenu(false);
    return;
  }

  if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
    handleTypeahead(e.key);
  }
};

const handleOutsidePointerDown = (e: MouseEvent) => {
  const target = e.target as Node;
  if (
    triggerRef.value?.contains(target) ||
    menuRef.value?.contains(target)
  ) {
    return;
  }
  closeMenu(false);
};

const handleReposition = () => {
  if (isOpen.value) {
    updatePosition();
  }
};

watch(isOpen, (open) => {
  if (typeof window === 'undefined') return;
  if (open) {
    document.addEventListener('mousedown', handleOutsidePointerDown);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
  } else {
    document.removeEventListener('mousedown', handleOutsidePointerDown);
    window.removeEventListener('resize', handleReposition);
    window.removeEventListener('scroll', handleReposition, true);
  }
});

onBeforeUnmount(() => {
  unregisterOverlay(listboxId);
  if (typeaheadTimer) clearTimeout(typeaheadTimer);
  if (typeof window !== 'undefined') {
    document.removeEventListener('mousedown', handleOutsidePointerDown);
    window.removeEventListener('resize', handleReposition);
    window.removeEventListener('scroll', handleReposition, true);
  }
});

defineExpose({
  focus: () => triggerRef.value?.focus(),
});
</script>

<template>
  <button
    :id="id"
    ref="trigger"
    type="button"
    role="combobox"
    aria-haspopup="listbox"
    :aria-expanded="isOpen"
    :aria-controls="listboxId"
    :aria-activedescendant="activeDescendantId"
    :aria-label="ariaLabel"
    :disabled="disabled"
    :class="[
      'w-full min-h-[40px] max-sm:min-h-[44px] px-3 py-2 bg-[var(--cms-surface)] border rounded-[var(--cms-radius-control)] flex items-center justify-between gap-2 text-left text-[14px] max-sm:text-[16px] leading-[20px] font-normal transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cms-focus)] focus-visible:border-[var(--cms-focus)]',
      disabled
        ? 'bg-[var(--cms-surface-subtle)] text-[var(--cms-text-subtle)] border-[var(--cms-border-subtle)] cursor-not-allowed'
        : error
          ? 'border-[var(--cms-danger)] text-[var(--cms-text-primary)] hover:bg-[var(--cms-canvas)]'
          : isOpen
            ? 'border-[var(--cms-focus)] ring-2 ring-[var(--cms-focus-ring-soft)] text-[var(--cms-text-primary)]'
            : 'border-[var(--cms-border-default)] text-[var(--cms-text-primary)] hover:bg-[var(--cms-surface-subtle)]'
    ]"
    @click="toggleMenu"
    @keydown="handleTriggerKeyDown"
  >
    <span class="flex items-center gap-2 min-w-0 flex-1">
      <slot name="trigger-icon" :option="selectedOption" />
      <span
        :class="[
          'truncate',
          isPlaceholderShown ? 'text-[var(--cms-text-subtle)] font-light' : 'text-[var(--cms-text-primary)]'
        ]"
        :style="!isPlaceholderShown && selectedOption?.fontFamily ? { fontFamily: selectedOption.fontFamily } : undefined"
      >
        {{ triggerDisplayText }}
      </span>
    </span>

    <svg
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      stroke-width="2"
      stroke="currentColor"
      :class="[
        'w-4 h-4 shrink-0 text-[var(--cms-text-subtle)] transition-transform duration-150',
        isOpen ? 'rotate-180 text-[var(--cms-primary-text)]' : ''
      ]"
      aria-hidden="true"
    >
      <path stroke-linecap="round" stroke-linejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
    </svg>
  </button>

  <Teleport to="body">
    <div v-if="isOpen" class="cms-root" :data-cms-theme="cmsTheme">
      <div
        :id="listboxId"
        ref="menu"
        role="listbox"
        :aria-label="ariaLabel || placeholder"
        :style="menuStyle"
        class="cms-dropdown-surface z-[130] overflow-y-auto overscroll-contain cms-scrollbar"
      >
        <template v-for="(option, index) in options" :key="option.value">
          <div
            v-if="option.group && (index === 0 || options[index - 1]?.group !== option.group)"
            role="presentation"
            class="px-3 pt-2 pb-1 text-[11px] leading-[16px] font-medium uppercase tracking-wider text-[var(--cms-text-subtle)] select-none"
          >
            {{ option.group }}
          </div>
          <button
            :id="`${listboxId}-opt-${index}`"
            type="button"
            role="option"
            tabindex="-1"
            :aria-selected="option.value === modelValue"
            :disabled="option.disabled"
            :class="[
              'w-full min-h-[36px] max-sm:min-h-[44px] px-3 py-2 rounded-[6px] flex items-center justify-between gap-2 text-left text-[14px] leading-[20px] font-normal transition-colors',
              option.disabled
                ? 'opacity-45 cursor-not-allowed text-[var(--cms-text-subtle)]'
                : option.value === modelValue
                  ? 'bg-[var(--cms-blue-bg)] text-[var(--cms-blue-fg)] font-medium'
                  : highlightedIndex === index
                    ? 'bg-[var(--cms-surface-hovered)] text-[var(--cms-text-primary)]'
                    : 'text-[var(--cms-text-primary)] hover:bg-[var(--cms-surface-hovered)]'
            ]"
            @mouseenter="() => { if (!option.disabled) highlightedIndex = index; }"
            @mousedown.prevent
            @click="selectOption(option)"
          >
            <span class="flex items-center gap-2 min-w-0 flex-1">
              <slot name="option-icon" :option="option" />
              <span class="min-w-0 flex-1">
                <span
                  class="block truncate"
                  :style="option.fontFamily ? { fontFamily: option.fontFamily } : undefined"
                >
                  {{ option.label }}
                </span>
                <span
                  v-if="option.description"
                  class="block text-[12px] leading-[16px] font-light text-[var(--cms-text-secondary)] truncate mt-0.5"
                >
                  {{ option.description }}
                </span>
              </span>
            </span>

            <svg
              v-if="option.value === modelValue"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke-width="2.2"
              stroke="currentColor"
              class="w-4 h-4 shrink-0 text-[var(--cms-blue-fg)]"
              aria-hidden="true"
            >
              <path stroke-linecap="round" stroke-linejoin="round" d="m4.5 12.75 6 6 9-13.5" />
            </svg>
          </button>
        </template>
      </div>
    </div>
  </Teleport>
</template>
