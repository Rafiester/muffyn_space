# Theme System Audit (`THEME_SYSTEM.md`)

> Comprehensive review of all themes in `assets/css/globals.css`, components, CMS selectors, TypeScript types, mock data, and SQL schemas.

---

## 1. Verified Available Themes (6 Total)

| Theme ID | Display Label (`ThemeToggle` / `SettingsEditor`) | CSS Selector | Typography | Surface & Card Style | Special Mechanics |
|---|---|---|---|---|---|
| `clean-light` | `Clean Light` / `Clean Light (Default)` | `:root` | `'Inter', sans-serif` *(not imported)* | `#ffffff` bg, `#ffffff` card, `1px #e5e7eb`, `12px` radius | Default fallback theme |
| `pitch-dark` | `Pitch Dark` | `[data-theme="pitch-dark"]` | `'Inter', sans-serif` *(not imported)* | `#000000` bg, `#0a0a0a` card, `1px #222222`, `8px` radius | White hover border + subtle white glow |
| `retro` | `90s Retro` | `[data-theme="retro"]` | `'Space Mono', monospace` | `#fde047` bg + `.retro-grid`, `#ffffff` card (`bg-cyan-200` when featured), `3px #000`, `0px` radius, `6px` hard shadow | Extensive component-level `isRetro` overrides in `ProfileHeader`, `LinkCard`, `ProfileFooter`, `ThemeToggle` |
| `fluent` | `Fluent Glass` / `Fluent Design (Glassmorphism)` | `[data-theme="fluent"]` | `'Outfit', sans-serif` | `#0d061f` + dual radial glow, `rgba(255,255,255,0.05)` + `blur(16px)`, `16px` radius | Scale `1.02` hover |
| `solarized` | `Solarized Dark` | `[data-theme="solarized"]` | `'Space Mono', monospace` | `#002b36` bg, `#073642` card, `1px #586e75`, `6px` radius | `#2aa198` cyan-teal hover border |
| `electric` | `Electric Border` | `[data-theme="electric"]` | `'Outfit', sans-serif` | `#030712` bg, `bg-zinc-900/90` card, `16px` radius | Wraps `ProfileHeader` & `LinkCard` in `<ElectricBorder />` canvas; consumes isolated `--electric-custom-accent` (`#63B7B7` fallback) |

---

## 2. Theme Token & TypeScript Discrepancy Matrix

| Artifact | Themes Supported | Discrepancy / Bug |
|---|---|---|
| `assets/css/globals.css` | `clean-light`, `pitch-dark`, `retro`, `fluent`, `solarized`, `electric` | Missing `--accent-gradient`, `--accent-bg`, `--accent-text` used in `ProfileHeader`. Imports `Syne` (unused) instead of `Inter`. |
| `FrontendMain/index.vue` | All 6 (`allowedThemes` & `Theme`) | Expects `profileData.settings?.activeTheme` which is missing from `data/mockData.json`. Default `electricAccentColor` is `'#6366f1'`. |
| `ThemeToggle/index.vue` | All 6 (`Theme` & `themeOptions`) | Option buttons & FAB trigger lack explicit `pitch-dark` branch; fallback uses `dark:*` (OS dark mode!). `electric` fallback uses `'#10b981'`. |
| `ProfileHeader/index.vue` | All 6 (`Theme` prop) | `isDark` computed property is unused; social buttons & avatar border rely on OS `dark:*`; uses undefined CSS variables. |
| `LinkCard/index.vue` | All 6 (`Theme` prop) | Sets unused `--hover-glow` / `--hover-border` inline variables; defaults `electric` accent to `'#10b981'`. |
| `SettingsEditor/index.vue` | All 6 (`Theme` & `<select>`) | Displays all 6 options and shows `electricAccentColor` picker when `active_theme === 'electric'`. |
| `CmsMain/index.vue` (L7) | **5 only** (`clean-light`, `pitch-dark`, `retro`, `fluent`, `solarized`) | **Missing `'electric'` from TypeScript `Theme` union!** Works at runtime only because Vue doesn't check types without `vue-tsc`. |
| `ProfileEditor/index.vue` (L4) | **5 only** | **Missing `'electric'` from `Theme` union** (and `socials` type conflicts with runtime object). |
| `docs/schema.sql` (L13) | Default `'clean-light'` | Valid default, no CHECK constraint. |
| `docs/supabase_setup.sql` (L13, L57) | Default & seed `'minimalist'` | **`'minimalist'` does not exist** in CSS or `allowedThemes` (falls back silently to `'clean-light'`). |

---

## 3. Theme Persistence & Resolution Priority

Currently in `FrontendMain/index.vue` (`L184–192` & `L230–241`):

```text
Priority 1: localStorage.getItem('user-theme')   (visitor local override)
Priority 2: profile.active_theme / DB active_theme (CMS setting)
Priority 3: profileData.settings?.activeTheme    (not present in mockData.json)
Priority 4: 'clean-light'
```

- **Observed Issue**: Once a visitor (or the owner testing locally) clicks any theme in `ThemeToggle`, `user-theme` is saved in `localStorage`. On subsequent reloads, `FrontendMain` always prioritizes `user-theme` over `active_theme` from CMS/Supabase, making CMS theme changes appear broken on that browser!
- **Pre-hydration Flash**: `FrontendMain` does not set `data-theme` until `onMounted()` finishes loading data, and renders a light `#f8fafc` loading screen prior to hydration.

---

## 4. `ElectricBorder` Deep Dive

- **Source**: `components/ui/ElectricBorder/index.vue` (398 lines, based on `docs/AI.md`).
- **Mechanism**: Creates an oversized canvas (`container + 120px` via `borderOffset = 60`), renders a rounded-rect path sampled every `2px` along the perimeter, displaces each sample with 10-octave `noise2D` in `requestAnimationFrame`, and layers 3 blurred CSS `<div>` glow frames underneath.
- **Layout Coupling (`assets/css/pages/index.css`)**: Because `ProfileHeader` adds `pb-[60px]` and each `LinkCard` adds `py-[60px]` as bleed spacers, `FrontendMain` applies `.electric-list` (`margin-top: -104px` on the list and `* + *` siblings) to collapse 120px back to a 16px visual gap.
- **Risks & Limitations**:
  - High CPU cost when 6+ instances animate continuously at 60–120fps.
  - No `prefers-reduced-motion` check or offscreen pause.
  - `hexToRgba()` expects `#RGB`/`#RRGGBB`; named colors or `rgb(...)` produce `NaN`.
  - `watch()` lists non-reactive module functions `octavedNoise`, `getRoundedRectPoint` and calls `requestAnimationFrame(() => setupCanvas())` without cancelling on unmount.

---

## 5. Readiness for Future Advanced Customization

Evaluating future owner customization options against the current theme architecture:

| Future Capability | Current Readiness | Required Architectural Evolution |
|---|---|---|
| **Custom Colors** | Partial (`electricAccentColor` only) | Replace hardcoded Tailwind colors (`retro` yellow, `indigo-600` featured bars, `slate-*`) with semantic CSS custom properties (`--bg-app`, `--bg-card`, `--accent`, `--accent-fg`, etc.). |
| **Custom Fonts** | **Implemented (Phase 1.5)** | `Settings -> Appearance` `Font family` selector (`default`, `poppins`, `plus-jakarta-sans`, `dm-sans`, `space-grotesk`, `lora`) via `lib/publicFonts.ts` + self-hosted Latin WOFF2 assets in `public/fonts/`, scoped to `.public-space[data-custom-font]` & `html[data-custom-font]` so `'default'` preserves each theme's original typography and custom fonts apply across all 6 themes without affecting CMS. |
| **Background Images & Gradients** | Low (`--bg-app-image` exists only in `fluent`) | Promote `--bg-app-image`, `--bg-overlay`, and `--bg-blur` to first-class theme tokens editable in CMS. |
| **Button & Border Styles / Presets** | Low (`retro` & `electric` branch via template `v-if`/ternaries) | Move from scattered `isRetro` / `theme === 'electric'` conditionals to data-driven theme preset config objects (e.g., `borderStyle`, `radius`, `shadow`, `cardVariant`). |
| **Layout Variants & Per-Link Appearance** | Minimal (`links.accent_color` exists in `supabase_setup.sql` unused; `featured` boolean exists) | Expose `layoutVariant` on profile settings and optional per-link `accent_color` / style overrides once base token contract is unified. |
| **Custom Animations** | Minimal | Abstract animation wrappers (`none`, `subtle`, `electric`) with global reduced-motion compliance. |

---

## 6. Electric Theme Accent Isolation & Primary Accent Fallback (Phase 1.9)

- **Primary Public Accent Fallback**: `--public-accent-default: #63b7b7;` in `assets/css/globals.css` (`DEFAULT_PUBLIC_ACCENT = '#63B7B7'` in `lib/validation.ts`).
- **Strict Electric Scoping**:
  - `[data-theme="electric"]` defines `--electric-accent: var(--electric-custom-accent, var(--public-accent-default, #63b7b7));` and derives Electric card shadow, hover border, glow, `--accent-bg`, `--accent-text`, and `--accent-gradient` exclusively within `[data-theme="electric"]`.
  - `FrontendMain/index.vue` sets `--electric-custom-accent` on `<html>` (both SSR `useHead` and client `syncDocumentFontAndTheme`) and passes `electricAccentColor` to `ProfileHeader`, `LinkCard`, and `ThemeToggle` **only** when `theme === 'electric'`. When switching to any non-Electric theme or unmounting, `--electric-custom-accent` is removed from `document.documentElement.style`.
  - `LinkCard/index.vue` and `ProfileHeader/index.vue` isolate Electric accent overrides to `theme === 'electric'`, while `clean-light` and `pitch-dark` use `#63B7B7` (with high-contrast teal text variants `#286969` / `#8cd4d4`), `fluent` preserves its indigo/pink glassmorphism, `solarized` preserves `#2aa198`, and `retro` preserves its brutalist black/yellow/cyan palette.
- **Default & Existing Data Preservation**:
  - Missing or invalid `electricAccentColor` values normalize safely to `#63B7B7` via `normalizeHexColor()` (`lib/validation.ts`, `lib/dataNormalizer.ts`).
  - Existing valid HEX values already persisted in user data (including legacy `#6366f1`) are preserved without silent overwriting.
  - In CMS `Settings -> Appearance`, the Electric border accent configurator is shown only when `active_theme === 'electric'`, closes any open preset popover when switching away, and preserves the stored `electricAccentColor` across theme changes.
