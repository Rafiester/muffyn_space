import type { CSSProperties, InjectionKey } from 'vue';

export interface CmsDropdownContext {
  close: (restoreFocus?: boolean) => void;
}

export const CMS_DROPDOWN_KEY: InjectionKey<CmsDropdownContext> = Symbol('cms-dropdown');

export type PopoverPositionStyle = CSSProperties;

export interface PopoverComputeOptions {
  align?: 'left' | 'right';
  gap?: number;
  minWidth?: number;
  estimatedHeight?: number;
  matchTriggerWidth?: boolean;
}

type CloseHandler = () => void;

let activeOverlay: { id: string; close: CloseHandler } | null = null;

/**
 * Ensures only one CMS dropdown/select overlay remains open at a time.
 */
export function registerOpenOverlay(id: string, close: CloseHandler): void {
  if (activeOverlay && activeOverlay.id !== id) {
    activeOverlay.close();
  }
  activeOverlay = { id, close };
}

export function unregisterOverlay(id: string): void {
  if (activeOverlay?.id === id) {
    activeOverlay = null;
  }
}

/**
 * Computes viewport-bounded fixed coordinates with automatic upward flip
 * and horizontal edge clamping using native DOM geometry.
 */
export function computePopoverPosition(
  triggerEl: HTMLElement,
  options: PopoverComputeOptions = {},
): PopoverPositionStyle {
  const {
    align = 'left',
    gap = 6,
    minWidth = 180,
    estimatedHeight = 240,
    matchTriggerWidth = false,
  } = options;

  const rect = triggerEl.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const edgePadding = 8;

  const targetMinWidth = matchTriggerWidth
    ? Math.max(rect.width, minWidth)
    : minWidth;
  const maxAllowedWidth = Math.max(160, vw - edgePadding * 2);
  const clampedMinWidth = Math.min(targetMinWidth, maxAllowedWidth);

  const spaceBelow = vh - rect.bottom - gap - edgePadding;
  const spaceAbove = rect.top - gap - edgePadding;
  const openUpward = spaceBelow < Math.min(estimatedHeight, 200) && spaceAbove > spaceBelow;

  const availableHeight = Math.max(120, Math.min(300, openUpward ? spaceAbove : spaceBelow));

  let left = align === 'right' ? rect.right - clampedMinWidth : rect.left;
  if (left + clampedMinWidth > vw - edgePadding) {
    left = vw - edgePadding - clampedMinWidth;
  }
  if (left < edgePadding) {
    left = edgePadding;
  }

  const style: PopoverPositionStyle = {
    position: 'fixed',
    left: `${Math.round(left)}px`,
    minWidth: `${Math.round(clampedMinWidth)}px`,
    maxWidth: `${Math.round(maxAllowedWidth)}px`,
    maxHeight: `${Math.round(availableHeight)}px`,
  };

  if (openUpward) {
    style.bottom = `${Math.round(vh - rect.top + gap)}px`;
  } else {
    style.top = `${Math.round(rect.bottom + gap)}px`;
  }

  return style;
}
