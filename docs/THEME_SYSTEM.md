# Theme System Audit (`THEME_SYSTEM.md`)

> Comprehensive review of all themes in `assets/css/globals.css`, components, CMS selectors, TypeScript types, mock data, and SQL schemas.

---

## 1. Phase 2.0–2.1 Public Themes

| Stored ID | Previous name | Current name | Default type | Layout and global accent |
|---|---|---|---|---|
| `clean-light` | Clean Light | Clean Light | Plus Jakarta Sans | Soft bento or classic vertical list (`Bento Grid` / `Classic List` configured in CMS `Layout Style`, defaulting to `bento`) on `#F3F5F8`, two columns from 320px in Bento mode, full-width pastel featured tiles, `824px` container (`760px` inner), zero Aurora wallpaper requests |
| `pitch-dark` | Pitch Dark | Pitch Dark | Existing system fallback | Existing high-contrast cards and accent highlights |
| `retro` | 90s Retro | Studio Poster | Space Grotesk | Split headline (`64–68px` desktop) and grayscale portrait (`min(35%, 180px)`, `aspect-ratio: 4/5`, max `180×225px`), `16–18px` social icons, ruled list (`20px` titles, `13–14px` descriptions) on `#F5F5F3`, solid accent with calculated foreground, `640px` max container |
| `fluent` | Fluent Glass | Liquid Glass | DM Sans | Full-page Aurora or custom wallpaper with 9-point position, independent background blur (`0–30px`), brightness (`30–120%`), glass blur (`0–40px`), glass transparency (`0–95%`), auto/light/dark text contrast, floating social dock, frosted rows with accent stars and opaque fallback, `784px` container (`720px` inner) |
| `solarized` | Solarized Dark | Field Notes | Poppins | Dotted `#E5EDDF` paper, taped portrait, ivory strips with pastel marker, `704px` container (`640px` inner) |
| `electric` | Electric Border | Electric Border | Existing Outfit/system stack | Lazy canvas glow follows the global accent |

## 2. Rendering and content

`lib/themeCatalog.ts` uses the six allowed IDs in their existing order for the switcher, CMS dashboard names and Appearance previews. The CSS miniatures receive the profile name and draft accent tokens. They instantiate no public page or canvas.

`FrontendMain` owns the SSR payload, SEO, local overrides, font selection and accent tokens. ProfileHeader and LinkCard reuse the social and Master Logo registry. Studio Poster omits built-in link symbols and keeps custom images. `ProfileFooter` displays the shared global copyright `© 2026 Rafi Ramadhan` across all six themes without uppercase conversion.

The public route imports `assets/css/themes/profile.css` and its four stylesheets. Link order and focus order follow the active payload. Long text wraps. The switcher sits by the footer through 1060px, then floats in the desktop margin. The aurora is one non-repeating local SVG across the page and appears only on Liquid Glass and its CMS preview. Existing local font files supply theme defaults and explicit overrides. Only Electric's default requests Outfit externally.

## 3. Persistence & Phase 2.1 Customization

- **Active Theme Resolution & Pre-Paint Sync**: SSR resolves the published CMS `active_theme` (defaulting to `clean-light`) into `html[data-theme]`, `html[data-published-theme]`, and inline `--accent-*` variables. A lightweight synchronous `<head>` script (`muffyn-prepaint-theme`) prevents Clean Light / default-accent flashes by checking `user-theme` + `user-theme-base` against `data-published-theme` (and `cms-profile` in local dev mode) before first paint, automatically invalidating outdated visitor overrides when the owner publishes a new theme. Initial CSS `body` transitions are gated behind `html[data-theme-ready="true"]` post-mount.
- **Clean Light Layout Style (`profiles.socials.clean_light_layout` JSONB)**: Owner-configured in CMS `Settings -> Appearance` (`Layout Style`: `Bento Grid` or `Classic List`, visible only when Clean Light is selected); persisted in `cms-profile.cleanLightLayout` locally and `profiles.socials.clean_light_layout` in Supabase without DB migration. Invalid or missing values default safely to `bento`, and all visitors see the same published SSR layout without visitor-side `localStorage` overrides.
- **Liquid Glass Customization (`profiles.socials.liquid_glass` JSONB)**:
  - Persisted via existing `profiles.socials` JSONB metadata without introducing any database migration or new columns (`lib/liquidGlass.ts`).
  - **Local Development Wallpaper Storage**: Client-side validated & optimized Blob (JPG/PNG/WebP `<= 5 MB`, magic-byte signature verified, downscaled to `<= 2560px` WebP with 5×5 luminance sampling via `lib/prepareWallpaper.ts`) stored in browser IndexedDB (`muffyn-media` / `wallpapers` store, immutable `wallpaper:<uuid>` keys in `lib/wallpaperStore.ts`), resolved via `composables/useWallpaper.ts` with automatic `URL.revokeObjectURL` cleanup and deletion of superseded keys on save.
  - **Production Wallpaper Storage**: Uploads to `wallpapers/<uuid>.<ext>` inside the configured Supabase Storage bucket (`NUXT_PUBLIC_SUPABASE_STORAGE_BUCKET`, `cacheControl: 31536000`), strips stale local `wallpaper:` keys from remote payloads, and performs best-effort cleanup of orphaned or replaced Storage objects (`lib/supabaseMedia.ts` `removeWallpaperIfOwned`). *(Live remote Supabase Storage uploads remain unverified without production credentials.)*
  - **CMS Preview, Save & Discard**: `components/admin/GlassEditor/index.vue` (`<LazyAdminGlassEditor>`) shares `assets/css/themes/glass-material.css` and `glassStyle()` with the public page, disables Save/Discard while processing images, restores the previous wallpaper on Discard, and persists on Save.

## 4. `ElectricBorder` Deep Dive

- **Source**: `components/ui/ElectricBorder/index.vue` (based on `docs/AI.md`, optimized in Phase 1.8).
- **Mechanism**: Creates an oversized canvas (`container + 120px` via `borderOffset = 60`), renders a rounded-rect path sampled every `3px` along the perimeter, displaces each sample with 6-octave `noise2D` in ~30fps-paced `requestAnimationFrame`, caps backing store DPR to `1.5`, pauses via `IntersectionObserver` (offscreen) and `visibilitychange` (hidden tab), renders a static frame under `prefers-reduced-motion: reduce`, and layers blurred CSS glow frames underneath.
- **Layout Coupling (`assets/css/pages/index.css`)**: Because `ProfileHeader` adds `pb-[60px]` and each `LinkCard` adds `py-[60px]` as bleed spacers, `FrontendMain` applies `.electric-list` (`margin-top: -104px` on the list and `* + *` siblings) to collapse 120px back to a 16px visual gap.

---

## 5. Scope

Theme defaults yield to a saved public font. Global accent settings apply across CMS and all 6 public themes (`lib/accentColor.ts`). Clean Light exposes owner-controlled `Bento Grid` / `Classic List` switching in CMS Appearance, Studio Poster uses compact editorial proportions (`640px` max width, `180×225px` max portrait, `66px` desktop display name), and Liquid Glass exposes wallpaper, position, independent background/glass blur, brightness, transparency, and text contrast controls inside `Settings -> Appearance`. Per-card color overrides remain outside this phase.

## 6. Global Accent Color System (Phase 1.9 Revised — Supersedes Electric-Only Accent)

> **Supersedes** the earlier Electric-only accent isolation approach. One centralized Global Accent Color (`DEFAULT_ACCENT_COLOR = '#63B7B7'`) now powers both the administrative CMS (Light & Dark modes) and all six public themes while preserving each theme's unique visual structure and semantic status colors.

- **Centralized Engine (`lib/accentColor.ts`)**:
  - Validates and normalizes 3- or 6-digit HEX strings (with or without `#`) into uppercase `#RRGGBB`, falling back safely to `#63B7B7`.
  - Computes WCAG 2.2 AA derived semantic tokens (`--accent-base`, `--accent-hover`, `--accent-pressed`, `--accent-subtle`, `--accent-subtle-hover`, `--accent-text`, `--accent-on-solid`, `--accent-border`, `--accent-solid-border`, `--accent-focus`, `--accent-glow`) using relative luminance and contrast ratios (`>= 4.5:1` for text/foregrounds, `>= 3.0:1` for focus rings & solid boundaries — handling extreme colors like `#FFFFFF` and `#000000` cleanly).
  - Preserves the owner's exact selected HEX as `--accent-base` without mutating user input.
- **Public Theme Coverage (All 6 Themes)**:
  - `FrontendMain/index.vue` injects `derivePublicAccentTokens(accentColor, theme)` into `<html>` inline style during SSR (`useHead`) and client hydration (`applyAccentTokensToDocument`), avoiding FOUC and hydration mismatches.
  - Phase 2.0 uses the accent treatments in section 1. Pitch Dark keeps its existing accent surfaces.
  - **Electric Border**: Consumes the same global accent for `ElectricBorder` canvas strokes, glows, and card highlights; animated canvas borders and Electric glows remain strictly exclusive to `theme === 'electric'`.
- **CMS & Appearance Settings (`Settings -> Appearance`)**:
  - Removed the conditional Electric-only color section from the `Public theme` card; all 6 theme preview cards react live to the global accent.
  - Renamed `Typography` to **Typography & accent** with a balanced two-column grid (`Font family` left, `Accent color` right with native `<input type="color">` swatch, editable HEX field supporting incomplete typing/paste normalization, and `Reset` to `#63B7B7`).
  - Live preview updates CMS Light/Dark modes immediately without DB writes; **Save changes** persists to `localStorage` (`cms-profile` + safe login cache `muffyn-accent-color`) or Supabase (`profiles.electric_accent_color`), **Discard changes** restores the last saved accent, and **Reset** restores `#63B7B7` in draft state until saved.
  - Semantic status colors (success/mint, error/rose, danger, warning/yellow, featured star/peach, inactive/disabled) and raster logo images remain independent and untouched.
- **Backward Compatibility**: Existing valid saved accent colors (including legacy `#6366F1`) are preserved without silent overwriting; canonical `profile.accentColor` maps transparently to the existing physical Supabase column `profiles.electric_accent_color` with zero schema migration required.
