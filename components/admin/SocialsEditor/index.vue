<script setup lang="ts">
import { computed, nextTick, shallowRef } from 'vue';
import {
  getAllMasterLogos,
  getSocialCardEntries,
  resolveMasterLogo,
} from '../../../lib/logoRegistry';
import { validateExternalUrl } from '../../../lib/validation';
import type { MasterLogo, SocialCard, SocialsMap } from '../../../types/cms';
import UiSocialLogoIcon from '../../ui/SocialLogoIcon.vue';
import type CmsSelect from '../ui/CmsSelect.vue';
import type { CmsSelectOption } from '../ui/CmsSelect.vue';

const MAX_SOCIAL_LINKS = 4;

const props = defineProps<{
  socials: SocialsMap;
  customLogos: readonly MasterLogo[];
}>();

const emit = defineEmits<{
  (e: 'updateCards', cards: SocialCard[]): void;
}>();

type SelectInstance = InstanceType<typeof CmsSelect>;

const forceValidation = shallowRef(false);
const selectRefs = new Map<number, SelectInstance>();
const urlInputRefs = new Map<number, HTMLInputElement>();

const setSelectRef = (index: number, el: unknown) => {
  if (el && typeof (el as SelectInstance).focus === 'function') {
    selectRefs.set(index, el as SelectInstance);
  } else {
    selectRefs.delete(index);
  }
};

const setUrlInputRef = (index: number, el: unknown) => {
  if (el instanceof HTMLInputElement) {
    urlInputRefs.set(index, el);
  } else {
    urlInputRefs.delete(index);
  }
};

const rows = computed<SocialCard[]>(() =>
  getSocialCardEntries(props.socials).map(([, card]) => card)
);

const allLogos = computed(() => getAllMasterLogos(props.customLogos));

const platformOptions = computed<CmsSelectOption[]>(() =>
  allLogos.value.map((logo) => ({
    value: logo.id,
    label: logo.name,
    group: logo.source === 'builtin' ? 'Built-in' : 'Custom',
  }))
);

const getRowLogoId = (card: SocialCard): string => {
  const candidate = (card.logoId || card.icon || '').trim();
  const resolved = resolveMasterLogo(candidate, props.customLogos);
  return resolved ? resolved.id : '';
};

const getPlatformName = (card: SocialCard): string => {
  const candidate = (card.logoId || card.icon || '').trim();
  return resolveMasterLogo(candidate, props.customLogos)?.name || '';
};

const getPlatformError = (card: SocialCard): string | null => {
  if (!forceValidation.value) return null;
  return getRowLogoId(card) ? null : 'Select a platform logo.';
};

const getUrlError = (url: string): string | null => {
  const trimmed = (url ?? '').trim();
  if (!trimmed) {
    return forceValidation.value ? 'Destination URL is required.' : null;
  }
  const check = validateExternalUrl(trimmed);
  return check.valid ? null : (check.reason || 'Invalid URL');
};

const handlePlatformChange = (index: number, logoId: string) => {
  const next = rows.value.map((item, i) =>
    i === index ? { ...item, icon: logoId, logoId } : item
  );
  emit('updateCards', next);
};

const handleUrlChange = (index: number, url: string) => {
  const next = rows.value.map((item, i) =>
    i === index ? { ...item, url } : item
  );
  emit('updateCards', next);
};

const handleDeleteRow = (index: number) => {
  const next = rows.value.filter((_, i) => i !== index);
  emit('updateCards', next);
};

const handleAddRow = async () => {
  if (rows.value.length >= MAX_SOCIAL_LINKS) return;
  const newIndex = rows.value.length;
  const next: SocialCard[] = [...rows.value, { url: '', icon: '', logoId: '' }];
  emit('updateCards', next);

  await nextTick();
  requestAnimationFrame(() => {
    selectRefs.get(newIndex)?.focus();
  });
};

const focusInvalidSocial = async (index: number, field: 'platform' | 'url') => {
  forceValidation.value = true;
  await nextTick();
  requestAnimationFrame(() => {
    if (field === 'platform') {
      selectRefs.get(index)?.focus();
    } else {
      const input = urlInputRefs.get(index);
      input?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      input?.focus({ preventScroll: true });
    }
  });
};

const clearValidationState = () => {
  forceValidation.value = false;
};

defineExpose({
  focusInvalidSocial,
  clearValidationState,
});
</script>

<template>
  <section class="cms-surface-card p-6 w-full min-w-0">
    <!-- Lightweight Empty State -->
    <div
      v-if="rows.length === 0"
      class="py-6 px-2 text-center flex flex-col items-center gap-3"
    >
      <div class="space-y-1">
        <h3 class="cms-card-title">No social links yet</h3>
        <p class="cms-body-text">
          Add a platform to connect visitors with your other profiles.
        </p>
      </div>
      <button
        type="button"
        class="cms-btn cms-btn-secondary mt-1"
        @click="handleAddRow"
      >
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
        </svg>
        <span>Add social link</span>
      </button>
    </div>

    <!-- Compact Inline List -->
    <template v-else>
      <!-- Desktop Column Labels (Once Above List) -->
      <div
        class="hidden md:grid md:grid-cols-[minmax(220px,28%)_minmax(0,1fr)_40px] md:items-center md:gap-4 pb-3 text-[13px] leading-[18px] font-medium text-[var(--cms-text-secondary)]"
        aria-hidden="true"
      >
        <span>Platform</span>
        <span>Destination URL</span>
        <span class="text-right">Actions</span>
      </div>

      <div class="divide-y divide-[var(--cms-border-subtle)] md:border-t border-b border-[var(--cms-border-subtle)]">
        <div
          v-for="(row, index) in rows"
          :key="`social-row-${index}`"
          class="grid grid-cols-[minmax(0,1fr)_44px] md:grid-cols-[minmax(220px,28%)_minmax(0,1fr)_40px] items-start gap-x-3 gap-y-2.5 md:gap-4 py-3.5 max-md:first:pt-0"
        >
          <!-- Platform Logo Selector (Col 1 Row 1) -->
          <div class="col-start-1 row-start-1 min-w-0">
            <AdminUiCmsSelect
              :ref="(el) => setSelectRef(index, el)"
              :model-value="getRowLogoId(row)"
              :options="platformOptions"
              placeholder="Select platform"
              :error="Boolean(getPlatformError(row))"
              :aria-label="`Platform for social link ${index + 1}`"
              @change="(val) => handlePlatformChange(index, val)"
            >
              <template v-if="getRowLogoId(row)" #trigger-icon>
                <UiSocialLogoIcon
                  :icon="getRowLogoId(row)"
                  :custom-logos="customLogos"
                  size-class="w-5 h-5"
                  :stroke-width="1.8"
                />
              </template>

              <template #option-icon="{ option }">
                <UiSocialLogoIcon
                  :icon="option.value"
                  :custom-logos="customLogos"
                  size-class="w-5 h-5"
                  :stroke-width="1.8"
                />
              </template>
            </AdminUiCmsSelect>

            <p
              v-if="getPlatformError(row)"
              role="alert"
              class="text-[13px] leading-[20px] font-normal text-[var(--cms-rose-fg)] mt-1"
            >
              {{ getPlatformError(row) }}
            </p>
          </div>

          <!-- Destination URL Input (Row 2 Full Width on Mobile, Col 2 Row 1 on Desktop) -->
          <div class="col-span-2 row-start-2 md:col-span-1 md:col-start-2 md:row-start-1 min-w-0">
            <input
              :ref="(el) => setUrlInputRef(index, el)"
              type="url"
              spellcheck="false"
              autocomplete="off"
              :value="row.url"
              :aria-label="`Destination URL for ${getPlatformName(row) || `social link ${index + 1}`}`"
              :class="['cms-input', getUrlError(row.url) ? 'cms-input-error' : '']"
              placeholder="Enter destination URL"
              @input="(e) => handleUrlChange(index, (e.target as HTMLInputElement).value)"
            />

            <p
              v-if="getUrlError(row.url)"
              role="alert"
              class="text-[13px] leading-[20px] font-normal text-[var(--cms-rose-fg)] mt-1"
            >
              {{ getUrlError(row.url) }}
            </p>
          </div>

          <!-- Delete Trash Icon (Col 2 Row 1 on Mobile, Col 3 Row 1 on Desktop) -->
          <div class="col-start-2 row-start-1 md:col-start-3 md:row-start-1 flex items-center justify-end">
            <AdminUiCmsTooltip text="Remove social link">
              <template #default="{ tooltipId }">
                <button
                  type="button"
                  class="w-10 h-10 max-sm:w-11 max-sm:h-11 rounded-[var(--cms-radius-control)] inline-flex items-center justify-center bg-transparent text-[var(--cms-text-subtle)] hover:text-[var(--cms-rose-fg)] hover:bg-[var(--cms-rose-bg)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cms-focus)]"
                  :aria-label="`Remove ${getPlatformName(row) || `social link ${index + 1}`}`"
                  :aria-describedby="tooltipId"
                  @click="handleDeleteRow(index)"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-[18px] h-[18px]" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
                  </svg>
                </button>
              </template>
            </AdminUiCmsTooltip>
          </div>
        </div>
      </div>

      <!-- Add Social Link Action / Limit Notice -->
      <div class="mt-4 flex items-center justify-between gap-3">
        <button
          v-if="rows.length < MAX_SOCIAL_LINKS"
          type="button"
          class="cms-btn cms-btn-secondary"
          @click="handleAddRow"
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
          </svg>
          <span>Add social link</span>
        </button>

        <p v-else class="cms-helper-text">
          Maximum of 4 social links reached.
        </p>
      </div>
    </template>
  </section>
</template>
