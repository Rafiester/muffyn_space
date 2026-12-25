<script setup lang="ts">
import { shallowRef, nextTick, onBeforeUnmount } from 'vue';
import type { DraftPdfsMap } from '../../../composables/useProfileData';
import type { LinkDocumentsMap } from '../../../lib/pdfDocument';
import type { LinkItem, MasterLogo } from '../../../types/cms';
import AdminLinkEditorItem from '../LinkEditorItem/index.vue';

const props = defineProps<{
  links: LinkItem[];
  customLogos?: readonly MasterLogo[];
  deletedLogoIds?: readonly string[];
  linkDocuments?: LinkDocumentsMap;
  draftPdfs?: DraftPdfsMap;
  saving?: boolean;
}>();

const emit = defineEmits<{
  (e: 'addLink', id: string): void;
  (e: 'linkChange', index: number, key: keyof LinkItem, value: LinkItem[keyof LinkItem]): void;
  (e: 'deleteLink', index: number): void;
  (e: 'reorderAll', reorderedLinks: LinkItem[]): void;
  (e: 'pdfSelect', index: number, linkId: string, file: File): void;
  (e: 'pdfRemove', index: number, linkId: string): void;
  (e: 'manageLogos'): void;
  (e: 'notify', message: string, type: 'success' | 'error' | 'warning' | 'info'): void;
}>();

type LinkItemInstance = InstanceType<typeof AdminLinkEditorItem>;

const expandedLinkId = shallowRef<string | null>(null);
const highlightedLinkId = shallowRef<string | null>(null);
const forceValidation = shallowRef(false);
const draggedId = shallowRef<string | null>(null);
const dragOverId = shallowRef<string | null>(null);
const isReorderMode = shallowRef(false);

const itemRefs = new Map<string, LinkItemInstance>();
let uniqueSeq = 0;
let highlightTimer: ReturnType<typeof setTimeout> | null = null;

const setItemRef = (id: string, el: unknown) => {
  if (el && typeof (el as LinkItemInstance).scrollAndFocus === 'function') {
    itemRefs.set(id, el as LinkItemInstance);
  } else {
    itemRefs.delete(id);
  }
};

const toggleExpand = (id: string) => {
  expandedLinkId.value = expandedLinkId.value === id ? null : id;
};

const toggleReorderMode = () => {
  isReorderMode.value = !isReorderMode.value;
  if (isReorderMode.value) {
    // Collapse expanded editor cleanly without discarding draft values
    expandedLinkId.value = null;
  }
};

const handleAddLink = async () => {
  isReorderMode.value = false;
  const newId = `new-${Date.now()}-${++uniqueSeq}`;
  emit('addLink', newId);
  expandedLinkId.value = newId;
  highlightedLinkId.value = newId;

  if (highlightTimer) clearTimeout(highlightTimer);
  highlightTimer = setTimeout(() => {
    highlightedLinkId.value = null;
  }, 2000);

  await nextTick();
  requestAnimationFrame(() => {
    itemRefs.get(newId)?.scrollAndFocus('title');
  });
};

const focusInvalidLink = async (linkId: string, field: 'title' | 'url') => {
  isReorderMode.value = false;
  forceValidation.value = true;
  expandedLinkId.value = linkId;

  await nextTick();
  requestAnimationFrame(() => {
    itemRefs.get(linkId)?.scrollAndFocus(field);
  });
};

const clearValidationState = () => {
  forceValidation.value = false;
};

defineExpose({
  focusInvalidLink,
  clearValidationState,
});

const handleMoveLink = (index: number, direction: -1 | 1) => {
  const targetIndex = index + direction;
  if (targetIndex < 0 || targetIndex >= props.links.length) return;
  const reordered = [...props.links];
  const [moved] = reordered.splice(index, 1);
  reordered.splice(targetIndex, 0, moved);
  emit('reorderAll', reordered);
};

const handleDragStart = (e: DragEvent, id: string) => {
  if (!isReorderMode.value) {
    e.preventDefault();
    return;
  }
  draggedId.value = id;
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id);
  }
};

const handleDragOver = (e: DragEvent, id: string) => {
  e.preventDefault();
  if (!isReorderMode.value || draggedId.value === null || draggedId.value === id) return;
  dragOverId.value = id;
};

const handleDrop = (e: DragEvent, targetId: string) => {
  e.preventDefault();
  if (!isReorderMode.value || draggedId.value === null || draggedId.value === targetId) {
    cleanupDrag();
    return;
  }

  const fromIdx = props.links.findIndex((l) => l.id === draggedId.value);
  const toIdx = props.links.findIndex((l) => l.id === targetId);
  if (fromIdx < 0 || toIdx < 0) {
    cleanupDrag();
    return;
  }

  const reordered = [...props.links];
  const [draggedItem] = reordered.splice(fromIdx, 1);
  reordered.splice(toIdx, 0, draggedItem);

  emit('reorderAll', reordered);
  cleanupDrag();
};

const cleanupDrag = () => {
  draggedId.value = null;
  dragOverId.value = null;
};

onBeforeUnmount(() => {
  if (highlightTimer) {
    clearTimeout(highlightTimer);
  }
  itemRefs.clear();
});
</script>

<template>
  <div class="space-y-3">
    <!-- Compact Toolbar -->
    <div class="cms-links-toolbar flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-1">
      <div class="flex items-center gap-2.5">
        <h2 class="cms-section-title">
          All links
        </h2>
        <AdminUiCmsBadge tone="blue" class="cms-tabular">
          {{ links.length }}
        </AdminUiCmsBadge>
      </div>

      <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <button
          v-if="links.length > 1 || isReorderMode"
          type="button"
          :aria-pressed="isReorderMode"
          :class="[
            'cms-btn w-full sm:w-auto',
            isReorderMode ? 'cms-btn-pastel-blue' : 'cms-btn-secondary'
          ]"
          @click="toggleReorderMode"
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M3.75 9h16.5m-16.5 6.75h16.5" />
          </svg>
          <span>{{ isReorderMode ? 'Done' : 'Reorder links' }}</span>
        </button>

        <button
          type="button"
          class="cms-btn cms-btn-primary w-full sm:w-auto"
          @click="handleAddLink"
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
          </svg>
          <span>Add link</span>
        </button>
      </div>
    </div>

    <div
      v-if="isReorderMode"
      class="px-4 py-2.5 rounded-[var(--cms-radius-nav)] bg-[var(--cms-blue-bg)] border border-[var(--cms-blue-border)] text-[13px] leading-[20px] font-normal text-[var(--cms-blue-fg)]"
    >
      Drag rows or use the Up / Down controls to reorder links. Unsaved draft edits are preserved.
    </div>

    <!-- Empty State -->
    <div
      v-if="links.length === 0"
      class="cms-surface-card py-12 px-6 text-center flex flex-col items-center gap-3"
    >
      <div class="w-11 h-11 rounded-[var(--cms-radius-nav)] bg-[var(--cms-blue-bg)] border border-[var(--cms-blue-border)] text-[var(--cms-blue-fg)] flex items-center justify-center">
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-5 h-5" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M13.19 8.688a4.5 4.5 0 0 1 1.242 7.244l-4.5 4.5a4.5 4.5 0 0 1-6.364-6.364l1.757-1.757m13.35-.622 1.757-1.757a4.5 4.5 0 0 0-6.364-6.364l-4.5 4.5a4.5 4.5 0 0 0 1.242 7.244" />
        </svg>
      </div>
      <div class="space-y-1">
        <h3 class="cms-card-title">No links yet</h3>
        <p class="cms-body-text max-w-sm">
          Add your first link to get started.
        </p>
      </div>
      <button
        type="button"
        class="cms-btn cms-btn-primary mt-1"
        @click="handleAddLink"
      >
        Add link
      </button>
    </div>

    <!-- Compact Accordion List -->
    <div v-else class="flex flex-col gap-3">
      <div
        v-for="(link, idx) in links"
        :key="link.id"
        :draggable="isReorderMode"
        :class="[
          'transition-opacity duration-150',
          draggedId === link.id ? 'opacity-45' : 'opacity-100',
          dragOverId === link.id ? 'pt-2 border-t-2 border-[var(--cms-focus)]' : ''
        ]"
        @dragstart="(e) => handleDragStart(e, link.id)"
        @dragover="(e) => handleDragOver(e, link.id)"
        @drop="(e) => handleDrop(e, link.id)"
        @dragend="cleanupDrag"
      >
        <AdminLinkEditorItem
          :ref="(el) => setItemRef(link.id, el)"
          :link="link"
          :idx="idx"
          :total="links.length"
          :custom-logos="customLogos || []"
          :deleted-logo-ids="deletedLogoIds || []"
          :saved-document="linkDocuments?.[link.id] || null"
          :draft-pdf="draftPdfs?.[link.id] || null"
          :expanded="expandedLinkId === link.id"
          :is-reorder-mode="isReorderMode"
          :is-highlighted="highlightedLinkId === link.id"
          :force-validation="forceValidation"
          @toggle-expand="toggleExpand"
          @link-change="(index, key, val) => emit('linkChange', index, key, val)"
          @move-link="handleMoveLink"
          @delete-link="(index) => emit('deleteLink', index)"
          @pdf-select="(index, id, file) => emit('pdfSelect', index, id, file)"
          @pdf-remove="(index, id) => emit('pdfRemove', index, id)"
          @manage-logos="emit('manageLogos')"
          @notify="(msg, type) => emit('notify', msg, type)"
        />
      </div>
    </div>
  </div>
</template>
