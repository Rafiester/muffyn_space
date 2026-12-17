<script setup lang="ts">
import type { NuxtError } from '#app';
import './assets/css/cms/fonts.css';

const { error } = defineProps<{
  error: NuxtError;
}>();

const isNotFound = computed(() => error?.statusCode === 404);
const displayCode = computed(() => error?.statusCode || 500);
const displayTitle = computed(() =>
  isNotFound.value ? 'Page not found' : 'Something went wrong'
);
const displayDescription = computed(() =>
  isNotFound.value
    ? "The page you're looking for doesn't exist or has been moved."
    : 'An unexpected error occurred. Please try again or return home.'
);

const handleBackHome = () => {
  clearError({ redirect: '/' });
};
</script>

<template>
  <main class="error-page">
    <div class="error-container">
      <p class="error-code" aria-hidden="true">{{ displayCode }}</p>
      <h1 class="error-title">{{ displayTitle }}</h1>
      <p class="error-description">{{ displayDescription }}</p>
      <button type="button" class="error-button" @click="handleBackHome">
        Back to Home
      </button>
    </div>
  </main>
</template>

<style scoped>
.error-page {
  min-height: 100vh;
  width: 100%;
  background-color: #F7F8FA;
  color: #172B4D;
  font-family: 'Poppins', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen, Ubuntu, "Helvetica Neue", Arial, sans-serif;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 20px;
  box-sizing: border-box;
  -webkit-font-smoothing: antialiased;
}

.error-container {
  max-width: 420px;
  width: 100%;
  text-align: center;
}

.error-code {
  margin: 0 0 12px;
  font-size: clamp(4rem, 12vw, 5.5rem);
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.02em;
  color: #85B8FF;
  font-variant-numeric: tabular-nums;
}

.error-title {
  margin: 0 0 10px;
  font-size: 24px;
  font-weight: 600;
  line-height: 32px;
  color: #172B4D;
}

.error-description {
  margin: 0 0 24px;
  font-size: 14px;
  font-weight: 300;
  line-height: 22px;
  color: #44546F;
}

.error-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 40px;
  padding: 8px 18px;
  border: 1px solid #0C66E4;
  border-radius: 6px;
  background-color: #0C66E4;
  color: #FFFFFF;
  font-family: inherit;
  font-size: 14px;
  font-weight: 500;
  line-height: 20px;
  cursor: pointer;
  touch-action: manipulation;
  transition: background-color 150ms ease, border-color 150ms ease;
}

@media (max-width: 639px) {
  .error-button {
    min-height: 44px;
  }
}

.error-button:hover {
  background-color: #0055CC;
  border-color: #0055CC;
}

.error-button:active {
  background-color: #09326C;
  border-color: #09326C;
}

.error-button:focus-visible {
  outline: 2px solid #0C66E4;
  outline-offset: 2px;
}
</style>
