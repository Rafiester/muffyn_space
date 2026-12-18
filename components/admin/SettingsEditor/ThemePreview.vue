<script setup lang="ts">
import type { FieldNotesColors } from '../../../lib/fieldNotes';
import type { CleanLightLayout, ThemeId } from '../../../types/cms';

defineProps<{
  theme: ThemeId;
  profileName: string;
  cleanLightLayout?: CleanLightLayout;
  fieldNotes?: FieldNotesColors;
}>();
</script>

<template>
  <span
    aria-hidden="true"
    class="mini"
    :class="[theme, (theme === 'clean-light' || theme === 'pitch-dark') && cleanLightLayout === 'list' ? 'list' : '']"
    :style="theme === 'solarized' && fieldNotes ? {
      '--field-notes-bg': fieldNotes.backgroundColor,
      '--field-notes-title': fieldNotes.titleColor,
      '--field-notes-desc': fieldNotes.descriptionColor,
    } : undefined"
  >
    <span class="mini-head"><i /><b>{{ profileName }}</b></span>
    <span class="mini-links"><i /><i /><i /></span>
  </span>
</template>

<style scoped>
.mini {
  display: grid;
  grid-template-rows: 40px 1fr;
  gap: 5px;
  height: 96px;
  padding: 6px 10%;
  border-radius: 6px;
  overflow: hidden;
  background: #f3f5f8;
  color: #17191d;
}
.mini-head { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; }
.mini-head b { max-width: 100%; overflow: hidden; font-weight: 600; max-height: 1em; font-size: 9px; line-height: 1; letter-spacing: -.04em; }
.mini-head i {
  width: 21px;
  height: 21px;
  border-radius: 50%;
  background: radial-gradient(circle at 50% 37%, #434958 24%, transparent 26%),
              radial-gradient(circle at 50% 108%, #434958 40%, #c4c9d0 42%);
}
.mini-links { display: grid; gap: 3px; }
.mini-links i { display: flex; align-items: center; padding-inline: 6px; border-radius: 5px; }
.mini-links i::before { content: ""; width: 38%; height: 3px; border-radius: 2px; background: currentColor; opacity: .55; }
.clean-light { background: #f5f6fa; color: #191a1d; }
.pitch-dark { background: #191c22; color: #f5f5f7; }
:is(.clean-light, .pitch-dark) .mini-links { grid-template-columns: 1fr 1fr; gap: 3px; }
:is(.clean-light, .pitch-dark) .mini-links i { gap: 4px; padding-inline: 5px; border-radius: 6px; }
:is(.clean-light, .pitch-dark) .mini-links i::before {
  width: 9px;
  height: 9px;
  border-radius: 3px;
  flex: none;
  opacity: 1;
}
:is(.clean-light, .pitch-dark) .mini-links i::after {
  content: "";
  width: 44%;
  height: 3px;
  border-radius: 2px;
  background: currentColor;
  opacity: .55;
}
.clean-light .mini-links i::before { background: rgba(255, 255, 255, 0.72); }
.pitch-dark .mini-links i::before { background: rgba(15, 18, 24, 0.42); }
.clean-light .mini-links i:first-child { grid-column: span 2; background: color-mix(in srgb,var(--accent-base) 28%,#fff); }
.clean-light .mini-links i:nth-child(2) { background: #eae2ff; }
.clean-light .mini-links i:nth-child(3) { background: #ffe2dc; }
.pitch-dark .mini-links i:first-child { grid-column: span 2; background: color-mix(in srgb,var(--accent-base) 42%,#232730); }
.pitch-dark .mini-links i:nth-child(2) { background: #706181; }
.pitch-dark .mini-links i:nth-child(3) { background: #40556c; }
:is(.clean-light, .pitch-dark).list .mini-links { grid-template-columns: 1fr; }
:is(.clean-light, .pitch-dark).list .mini-links i:first-child { grid-column: auto; }
.retro { background: #f5f5f3; color: #111; border-radius: 0; }
.retro .mini-head { flex-direction: row-reverse; justify-content: space-between; }
.retro .mini-head b { font-size: 14px; max-height: 2em; font-weight: 700; max-width: 6.5ch; text-align: left; }
.retro .mini-head i { width: 23px; height: 28px; border-radius: 0; filter: grayscale(1); }
.retro .mini-links { gap: 0; }
.retro .mini-links i { border-radius: 0; border-bottom: 1px solid; }
.retro .mini-links i:first-child { background: var(--accent-base); color: var(--accent-on-solid); }
.fluent { background: #081433 url("/aurora.svg") center/100% 100%; color: white; }
.fluent .mini-head::after { content: ""; width: 34px; height: 6px; border-radius: 8px; background: #ffffff52; }
.fluent .mini-links i { background: #ffffff30; border: 1px solid #fff7; }
.fluent .mini-links i:first-child::after { content: "\2605"; margin-left: auto; font: 9px/1 sans-serif; color: var(--accent-base); }
.solarized { background: radial-gradient(#264a3030 .7px,transparent 1px) 0 0/6px 6px var(--field-notes-bg, #e5eddf); color: var(--field-notes-title, #183426); }
.solarized .mini-head i { border: 2px solid #fffdf4; border-bottom-width: 5px; height: 26px; border-radius: 0; transform: rotate(-6deg); }
.solarized .mini-head i::before { content: ""; display: block; margin: -4px auto; width: 12px; height: 4px; background: #e8d8b8; }
.solarized .mini-links i { background: #fffdf4; border-radius: 2px; box-shadow: 0 1px 2px #18342622; }
.solarized .mini-links i:first-child::before { box-shadow: 0 2px var(--accent-base); }
.electric { background: #030712; color: white; grid-template-rows: 26px 1fr; }
.electric .mini-head { flex-direction: row-reverse; justify-content: space-between; }
.electric .mini-head b { font-size: 12px; }
.electric .mini-head i { width: 10px; height: 10px; background: var(--accent-focus); }
.electric .mini-links i { background: #090d16; border: 1px solid var(--accent-focus); box-shadow: 0 0 7px var(--accent-glow); }
.electric .mini-links i:first-child { border-left: 3px solid var(--accent-focus); }
.electric .mini-links i:last-child { display: none; }
</style>
