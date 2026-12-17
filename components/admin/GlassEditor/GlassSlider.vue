<script setup lang="ts">
import type { glassRanges } from '../../../lib/liquidGlass';

defineProps<{ range: typeof glassRanges[number]; value: number }>();
defineEmits<{ input: [value: number] }>();
</script>

<template>
  <label class="block">
    <span class="cms-label !flex justify-between gap-1">
      {{ range.label }} <span class="tabular-nums">{{ value }} {{ range.unit }}</span>
    </span>
    <input type="range" :min="range.min" :max="range.max" step="1" :value="value"
      :aria-label="range.label" :aria-valuetext="value + ' ' + range.unit"
      :style="{ '--progress': (value - range.min) * 100 / (range.max - range.min) + '%' }"
      @input="$emit('input', ($event.target as HTMLInputElement).valueAsNumber)" />
  </label>
</template>

<style scoped>
input {
  appearance: none;
  width: 100%;
  height: 28px;
  cursor: pointer;
  background: linear-gradient(to right, var(--cms-primary) var(--progress), var(--cms-border-subtle) var(--progress)) center / 100% 5px no-repeat;
}
input:focus-visible { outline: 2px solid var(--cms-focus); outline-offset: 2px; border-radius: 5px; }
input::-webkit-slider-thumb {
  appearance: none;
  width: 18px;
  height: 18px;
  background: var(--cms-primary);
  border: 2px solid var(--cms-primary-border);
  border-radius: 50%;
}
input::-moz-range-thumb {
  width: 16px;
  height: 16px;
  background: var(--cms-primary);
  border: 2px solid var(--cms-primary-border);
  border-radius: 50%;
}
</style>
