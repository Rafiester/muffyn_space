<script setup lang="ts">
import { shallowRef, watch, nextTick, provide, onBeforeUnmount, useId, useTemplateRef } from 'vue';
import { useCmsTheme } from '../../../composables/useCmsTheme';
import {
  CMS_DROPDOWN_KEY,
  computePopoverPosition,
  registerOpenOverlay,
  unregisterOverlay,
  type PopoverPositionStyle,
} from '../../../lib/cmsOverlay';

const {
  align = 'right',
  minWidth = 220,
  menuLabel = 'Actions menu',
} = defineProps<{
  align?: 'left' | 'right';
  minWidth?: number;
  menuLabel?: string;
}>();

const uid = useId();
const { cmsTheme } = useCmsTheme();
const menuId = `cms-dropdown-${uid}`;
const triggerContainerRef = useTemplateRef<HTMLDivElement>('triggerContainer');
const menuRef = useTemplateRef<HTMLDivElement>('menu');

const isOpen = shallowRef(false);
const menuStyle = shallowRef<PopoverPositionStyle>({
  position: 'fixed',
  top: '0px',
  left: '0px',
  minWidth: `${minWidth}px`,
  maxWidth: '320px',
  maxHeight: '280px',
});

const getTriggerElement = (): HTMLElement | null => {
  const container = triggerContainerRef.value;
  if (!container) return null;
  return container.querySelector<HTMLElement>('button, a, [tabindex]') || container;
};

const getMenuItems = (): HTMLButtonElement[] => {
  if (!menuRef.value) return [];
  return Array.from(
    menuRef.value.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')
  );
};

const updatePosition = () => {
  const triggerEl = getTriggerElement();
  if (!triggerEl) return;
  menuStyle.value = computePopoverPosition(triggerEl, {
    align,
    gap: 6,
    minWidth,
    estimatedHeight: 220,
    matchTriggerWidth: false,
  });
};

const closeMenu = (restoreFocus = false) => {
  if (!isOpen.value) return;
  isOpen.value = false;
  unregisterOverlay(menuId);
  if (restoreFocus) {
    nextTick(() => getTriggerElement()?.focus());
  }
};

const openMenu = (focusFirst = false) => {
  if (isOpen.value) return;
  registerOpenOverlay(menuId, () => closeMenu(false));
  updatePosition();
  isOpen.value = true;
  if (focusFirst) {
    nextTick(() => {
      const items = getMenuItems();
      items[0]?.focus();
    });
  }
};

const toggleMenu = () => {
  if (isOpen.value) {
    closeMenu(true);
  } else {
    openMenu(true);
  }
};

const handleMenuKeyDown = (e: KeyboardEvent) => {
  const items = getMenuItems();
  const activeIdx = items.findIndex((el) => el === document.activeElement);

  if (e.key === 'Escape') {
    e.preventDefault();
    closeMenu(true);
    return;
  }

  if (e.key === 'Tab') {
    closeMenu(false);
    return;
  }

  if (e.key === 'ArrowDown' && items.length > 0) {
    e.preventDefault();
    const next = (activeIdx + 1) % items.length;
    items[next]?.focus();
    return;
  }

  if (e.key === 'ArrowUp' && items.length > 0) {
    e.preventDefault();
    const prev = (activeIdx - 1 + items.length) % items.length;
    items[prev]?.focus();
    return;
  }

  if (e.key === 'Home' && items.length > 0) {
    e.preventDefault();
    items[0]?.focus();
    return;
  }

  if (e.key === 'End' && items.length > 0) {
    e.preventDefault();
    items[items.length - 1]?.focus();
  }
};

const handleOutsidePointerDown = (e: MouseEvent) => {
  const target = e.target as Node;
  if (
    triggerContainerRef.value?.contains(target) ||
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

provide(CMS_DROPDOWN_KEY, {
  close: closeMenu,
});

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
  unregisterOverlay(menuId);
  if (typeof window !== 'undefined') {
    document.removeEventListener('mousedown', handleOutsidePointerDown);
    window.removeEventListener('resize', handleReposition);
    window.removeEventListener('scroll', handleReposition, true);
  }
});
</script>

<template>
  <div ref="triggerContainer" class="inline-flex">
    <slot
      name="trigger"
      :open="isOpen"
      :toggle="toggleMenu"
      :menu-id="menuId"
    />
  </div>

  <Teleport to="body">
    <div v-if="isOpen" class="cms-root" :data-cms-theme="cmsTheme">
      <div
        :id="menuId"
        ref="menu"
        role="menu"
        :aria-label="menuLabel"
        :style="menuStyle"
        class="cms-dropdown-surface z-[130] overflow-y-auto overscroll-contain cms-scrollbar"
        @keydown="handleMenuKeyDown"
      >
        <slot :close="closeMenu" />
      </div>
    </div>
  </Teleport>
</template>
