<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import { useAppMode } from '../../composables/useAppMode';
import {
  getDefaultMockPublicPayload,
  loadLocalPublicPayload,
  type PublicSpacePayload,
} from '../../lib/localPublicLoader';
import {
  buildPdfDownloadUrl,
  buildPublicPdfPath,
  documentStore,
  formatPdfSize,
  isSafePdfStorageUrl,
  isValidPdfFilename,
  type LinkDocumentMeta,
} from '../../lib/pdfDocument';

const route = useRoute();
const mode = useAppMode();

const rawFilename = computed(() => {
  const param = route.params.filename;
  const raw = Array.isArray(param) ? param[0] : param;
  try {
    return decodeURIComponent(String(raw || '')).trim();
  } catch {
    return String(raw || '').trim();
  }
});

if (!isValidPdfFilename(rawFilename.value)) {
  throw createError({
    statusCode: 404,
    statusMessage: 'Document not found',
    fatal: true,
  });
}

const { data: asyncPayload, error: asyncError } = await useAsyncData<PublicSpacePayload>(
  'public-profile',
  async () => {
    if (mode.isLocalMode) {
      return getDefaultMockPublicPayload();
    }
    return await $fetch<PublicSpacePayload>('/api/public-profile');
  },
);

const localOverride = ref<PublicSpacePayload | null>(null);
const localBlobUrl = shallowRef('');
const localChecked = shallowRef(!mode.isLocalMode);

const activePayload = computed<PublicSpacePayload | null>(() =>
  mode.isLocalMode && localOverride.value ? localOverride.value : (asyncPayload.value ?? null),
);

const resolvedDocument = computed<LinkDocumentMeta | null>(() => {
  const payload = activePayload.value;
  if (!payload) return null;
  const docs = payload.profile?.linkDocuments;
  if (!docs) return null;

  const targetName = rawFilename.value;
  const expectedPath = buildPublicPdfPath(targetName);
  const activeLinks = payload.links || [];

  for (const link of activeLinks) {
    if (link.is_active === false) continue;
    const doc = docs[link.id];
    if (!doc) continue;
    if (doc.filename === targetName && (link.url === expectedPath || link.url === `/file/${targetName}`)) {
      return isSafePdfStorageUrl(doc.storageUrl) ? doc : null;
    }
  }
  return null;
});

if (!mode.isLocalMode && (!asyncError.value && !resolvedDocument.value)) {
  throw createError({
    statusCode: 404,
    statusMessage: 'Document not found',
    fatal: true,
  });
}

if (!mode.isLocalMode && asyncError.value) {
  throw createError({
    statusCode: 404,
    statusMessage: 'Document not found',
    fatal: true,
  });
}

const viewerSrc = computed(() => {
  const doc = resolvedDocument.value;
  if (!doc) return '';
  if (doc.storageUrl.startsWith('pdf:')) {
    return localBlobUrl.value;
  }
  return doc.storageUrl;
});

const downloadSrc = computed(() => {
  const doc = resolvedDocument.value;
  if (!doc || !viewerSrc.value) return '';
  return buildPdfDownloadUrl(viewerSrc.value, doc.filename);
});

useSeoMeta({
  title: () => `${rawFilename.value} | Muffyn Space`,
  robots: 'noindex, nofollow',
});

onMounted(async () => {
  if (!mode.isLocalMode) return;
  localOverride.value = loadLocalPublicPayload();
  const doc = resolvedDocument.value;
  if (doc && doc.storageUrl.startsWith('pdf:')) {
    try {
      const blob = await documentStore(doc.storageUrl, 'read');
      if (blob) {
        localBlobUrl.value = URL.createObjectURL(blob);
      }
    } catch {
      // Handled below by missing-document check
    }
  }
  localChecked.value = true;

  if (!doc || (doc.storageUrl.startsWith('pdf:') && !localBlobUrl.value)) {
    showError({ statusCode: 404, statusMessage: 'Document not found' });
  }
});

onBeforeUnmount(() => {
  if (localBlobUrl.value) {
    URL.revokeObjectURL(localBlobUrl.value);
    localBlobUrl.value = '';
  }
});
</script>

<template>
  <div class="h-dvh flex flex-col overflow-hidden bg-[#F7F8FA] text-[#172B4D]">
    <!-- Compact Header -->
    <header class="shrink-0 bg-white border-b border-[#DCDFE4] px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
      <div class="flex items-center gap-2.5 min-w-0 flex-1">
        <NuxtLink
          to="/"
          class="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#44546F] hover:text-[#172B4D] px-2 py-1 rounded-[6px] hover:bg-[#F1F2F4] transition-colors shrink-0"
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
          </svg>
          <span class="hidden sm:inline">Muffyn Space</span>
        </NuxtLink>

        <span class="text-[#B3B9C4] hidden sm:inline" aria-hidden="true">/</span>

        <div class="flex items-center gap-2 min-w-0">
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4 text-[#387A7A] shrink-0" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
          </svg>
          <h1 class="text-[13px] sm:text-[14px] font-semibold text-[#172B4D] truncate">
            {{ resolvedDocument?.filename || rawFilename }}
          </h1>
          <span
            v-if="resolvedDocument?.sizeBytes"
            class="hidden md:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#EBF5F5] text-[#286565] border border-[#C5E4E4] shrink-0 tabular-nums"
          >
            {{ formatPdfSize(resolvedDocument.sizeBytes) }}
          </span>
        </div>
      </div>

      <div v-if="viewerSrc" class="flex items-center gap-2 shrink-0">
        <a
          :href="viewerSrc"
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-[6px] text-[13px] font-medium bg-white text-[#172B4D] border border-[#DCDFE4] hover:bg-[#F1F2F4] transition-colors"
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M13.5 6H5.25A2.25 2.25 0 0 0 3 8.25v10.5A2.25 2.25 0 0 0 5.25 21h10.5A2.25 2.25 0 0 0 18 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
          </svg>
          <span>Open in new tab</span>
        </a>

        <a
          :href="downloadSrc"
          :download="resolvedDocument?.filename || rawFilename"
          class="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-[6px] text-[13px] font-medium bg-[#63B7B7] text-[#172B4D] border border-[#387A7A] hover:bg-[#58A3A3] transition-colors"
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" />
          </svg>
          <span>Download</span>
        </a>
      </div>
    </header>

    <!-- Full-Viewport Native PDF Viewer -->
    <main class="flex-1 min-h-0 w-full bg-[#EAECEF] relative">
      <object
        v-if="viewerSrc"
        :data="viewerSrc"
        type="application/pdf"
        class="w-full h-full block"
      >
        <div class="h-full w-full flex items-center justify-center p-6">
          <div class="max-w-md w-full bg-white border border-[#DCDFE4] rounded-[10px] p-6 text-center space-y-4 shadow-sm">
            <p class="text-[14px] text-[#44546F]">
              Inline PDF preview is unavailable in this browser. You can open or download the document directly.
            </p>
            <div class="flex flex-wrap items-center justify-center gap-2.5">
              <a
                :href="viewerSrc"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-2 rounded-[6px] text-[13px] font-medium bg-white text-[#172B4D] border border-[#DCDFE4] hover:bg-[#F1F2F4]"
              >
                Open in new tab
              </a>
              <a
                :href="downloadSrc"
                :download="resolvedDocument?.filename || rawFilename"
                class="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-2 rounded-[6px] text-[13px] font-medium bg-[#63B7B7] text-[#172B4D] border border-[#387A7A] hover:bg-[#58A3A3]"
              >
                Download PDF
              </a>
            </div>
          </div>
        </div>
      </object>

      <div
        v-else-if="!localChecked"
        class="h-full w-full flex items-center justify-center p-6 text-[14px] text-[#44546F]"
      >
        Loading document…
      </div>
    </main>
  </div>
</template>
