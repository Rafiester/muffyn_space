<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import {
  formatLogoDeleteBlockedMessage,
  formatLogoUsageTooltip,
  getAllMasterLogos,
  getLogoUsageStats,
} from '../../../lib/logoRegistry';
import type { LinkItem, MasterLogo, SocialsMap } from '../../../types/cms';
import UiSocialLogoIcon from '../../ui/SocialLogoIcon.vue';

const {
  customLogos,
  socials,
  links = [],
} = defineProps<{
  customLogos: readonly MasterLogo[];
  socials: SocialsMap;
  links?: readonly LinkItem[];
}>();

const emit = defineEmits<{
  (e: 'addLogo', payload: { name: string; image: string }): void;
  (e: 'updateLogo', payload: { id: string; name: string; image: string }): void;
  (e: 'deleteLogo', id: string): void;
  (e: 'notify', message: string, type: 'success' | 'error' | 'warning' | 'info'): void;
}>();

const allLogos = computed(() => getAllMasterLogos(customLogos));

const dialogOpen = shallowRef(false);
const editingLogo = shallowRef<MasterLogo | null>(null);
const deleteTarget = shallowRef<MasterLogo | null>(null);

const openAddModal = () => {
  editingLogo.value = null;
  dialogOpen.value = true;
};

const openEditModal = (logo: MasterLogo) => {
  if (logo.source !== 'custom') return;
  editingLogo.value = logo;
  dialogOpen.value = true;
};

const handleSaveDialog = (payload: { id?: string; name: string; image: string }) => {
  if (payload.id) {
    emit('updateLogo', { id: payload.id, name: payload.name, image: payload.image });
  } else {
    emit('addLogo', { name: payload.name, image: payload.image });
  }
  dialogOpen.value = false;
  editingLogo.value = null;
};

const getUsage = (logoId: string) =>
  getLogoUsageStats(logoId, socials, links, customLogos);

const requestDeleteLogo = (logo: MasterLogo) => {
  if (logo.source !== 'custom') return;

  const usage = getUsage(logo.id);
  if (usage.total > 0) {
    emit('notify', formatLogoDeleteBlockedMessage(usage), 'warning');
    return;
  }

  deleteTarget.value = logo;
};

const confirmDeleteLogo = () => {
  if (!deleteTarget.value) return;
  const targetId = deleteTarget.value.id;
  deleteTarget.value = null;

  const usage = getUsage(targetId);
  if (usage.total > 0) {
    emit('notify', formatLogoDeleteBlockedMessage(usage), 'warning');
    return;
  }

  emit('deleteLogo', targetId);
};
</script>

<template>
  <section class="space-y-5">
    <!-- Compact Header -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div class="min-w-0">
        <h2 class="cms-section-title">Master Logo</h2>
        <p class="cms-supporting-text mt-0.5">
          Manage reusable platform logos for your social links.
        </p>
      </div>

      <button
        type="button"
        class="cms-btn cms-btn-primary w-full sm:w-auto shrink-0"
        @click="openAddModal"
      >
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
        </svg>
        <span>Add logo</span>
      </button>
    </div>

    <!-- Compact Table List -->
    <div class="cms-surface-card overflow-hidden">
      <div class="overflow-x-auto cms-scrollbar">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="bg-[var(--cms-canvas)] border-b border-[var(--cms-border-subtle)] text-[13px] leading-[18px] font-medium text-[var(--cms-text-secondary)]">
              <th scope="col" class="py-3 px-4 sm:px-5 w-[76px]">Logo</th>
              <th scope="col" class="py-3 px-4 sm:px-5">Platform name</th>
              <th scope="col" class="py-3 px-4 sm:px-5 w-[130px]">Source</th>
              <th scope="col" class="py-3 px-4 sm:px-5 w-[110px]">Used by</th>
              <th scope="col" class="py-3 px-4 sm:px-5 w-[112px] text-right">Actions</th>
            </tr>
          </thead>

          <tbody class="divide-y divide-[var(--cms-border-subtle)]">
            <tr
              v-for="logo in allLogos"
              :key="logo.id"
              class="hover:bg-[var(--cms-canvas)] transition-colors"
            >
              <!-- Thumbnail -->
              <td class="py-3 px-4 sm:px-5">
                <div class="w-9 h-9 rounded-[8px] bg-[var(--cms-surface-subtle)] border border-[var(--cms-border-subtle)] flex items-center justify-center p-1.5 overflow-hidden text-[var(--cms-text-primary)]">
                  <UiSocialLogoIcon
                    :icon="logo.id"
                    :custom-logos="customLogos"
                    size-class="w-7 h-7"
                    :stroke-width="1.8"
                  />
                </div>
              </td>

              <!-- Platform Name -->
              <td class="py-3 px-4 sm:px-5 text-[14px] leading-[20px] font-normal text-[var(--cms-text-primary)]">
                {{ logo.name }}
              </td>

              <!-- Source -->
              <td class="py-3 px-4 sm:px-5 whitespace-nowrap">
                <AdminUiCmsBadge v-if="logo.source === 'builtin'" tone="neutral">
                  Built-in
                </AdminUiCmsBadge>
                <AdminUiCmsBadge v-else tone="lavender">
                  Custom
                </AdminUiCmsBadge>
              </td>

              <!-- Used by -->
              <td class="py-3 px-4 sm:px-5 whitespace-nowrap">
                <AdminUiCmsTooltip :text="formatLogoUsageTooltip(getUsage(logo.id))">
                  <template #default="{ tooltipId }">
                    <span :aria-describedby="tooltipId" class="inline-flex">
                      <AdminUiCmsBadge
                        :tone="getUsage(logo.id).total > 0 ? 'blue' : 'neutral'"
                        class="cms-tabular"
                      >
                        {{ getUsage(logo.id).total }}
                      </AdminUiCmsBadge>
                    </span>
                  </template>
                </AdminUiCmsTooltip>
              </td>

              <!-- Actions -->
              <td class="py-3 px-4 sm:px-5 text-right whitespace-nowrap">
                <div v-if="logo.source === 'custom'" class="inline-flex items-center justify-end gap-1">
                  <AdminUiCmsTooltip text="Edit logo">
                    <template #default="{ tooltipId }">
                      <button
                        type="button"
                        class="cms-btn cms-btn-subtle cms-btn-icon"
                        :aria-label="`Edit ${logo.name} logo`"
                        :aria-describedby="tooltipId"
                        @click="openEditModal(logo)"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-[18px] h-[18px]" aria-hidden="true">
                          <path stroke-linecap="round" stroke-linejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125" />
                        </svg>
                      </button>
                    </template>
                  </AdminUiCmsTooltip>

                  <AdminUiCmsTooltip text="Delete logo">
                    <template #default="{ tooltipId }">
                      <button
                        type="button"
                        class="cms-btn cms-btn-subtle cms-btn-icon hover:!bg-[var(--cms-rose-bg)] hover:!text-[var(--cms-rose-fg)]"
                        :aria-label="`Delete ${logo.name} logo`"
                        :aria-describedby="tooltipId"
                        @click="requestDeleteLogo(logo)"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-[18px] h-[18px]" aria-hidden="true">
                          <path stroke-linecap="round" stroke-linejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
                        </svg>
                      </button>
                    </template>
                  </AdminUiCmsTooltip>
                </div>

                <span v-else class="text-[12px] leading-[16px] font-light text-[var(--cms-text-subtle)]">
                  Protected
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Add / Edit Custom Logo Modal (Lazy-loaded on demand) -->
    <LazyAdminMasterLogoDialog
      v-if="dialogOpen"
      :open="dialogOpen"
      :logo="editingLogo"
      @save="handleSaveDialog"
      @close="dialogOpen = false"
    />

    <!-- Delete Custom Logo Confirmation Dialog -->
    <AdminUiCmsDialog
      :open="deleteTarget !== null"
      :title="`Delete &ldquo;${deleteTarget?.name || 'this logo'}&rdquo;?`"
      description="This custom logo will be removed from your draft Master Logo list. Save changes to persist."
      confirm-label="Delete logo"
      cancel-label="Cancel"
      tone="danger"
      @confirm="confirmDeleteLogo"
      @close="deleteTarget = null"
    />
  </section>
</template>
