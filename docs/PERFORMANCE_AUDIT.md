# Muffyn Space — Phase 3.0 Comprehensive Performance & Production Audit

**Date**: 2026-12-19  
**HEAD Commit**: `bbb772b` (`feat(phase-2.8): integrate Lenis smooth scrolling on public profile`)  
**Audit Type**: Phase 3.0 Read-Only Audit + **Phase 3.1 Implemented & Verified Locally** (no commit, push, deploy, or remote DB/Storage changes).  
**Production URL**: `https://docs.muffyn.web.id/`

> **Phase 3.2 Final Status (2026-12-19)**: Resolved `PERF-01`, `STOR-01`, `STOR-02`, `STOR-03`, `CMS-01`, `SEC-01`, `FONT-01`, `HYG-01`, and `FE-02`. Hardened uncertain DB timeout rollback guard and active-save dirty-state sync. Public `/` prefetch resource hints dropped from **402.61 KB raw (110.45 KB gz)** to **27.46 KB raw (8.77 KB gz)** (**−92.1% gzip**), and zero external Google Fonts stylesheets remain. Deferred: `VER-01` (manual Vercel env verification), `FE-01`, and `DB-01`.

---

## Phase 3.0 → 3.1 → 3.2 Measured Comparison

| Metric | Phase 3.0 Baseline | Phase 3.1 | Phase 3.2 Final |
|---|---:|---:|---:|
| Nitro server (`build`) | 3.83 MB | 3.84 MB | 3.84 MB |
| Nitro gzip (`build`) | 894 KB | 895 KB | 896 KB |
| Public `/` HTML | 15.66 KB | 15.60 KB | 15.60 KB |
| Public `/` `_payload.json` | 5.90 KB | 5.90 KB | 5.90 KB |
| Blocking CSS gzip | 13.07 KB | 13.07 KB | 13.07 KB |
| Module preload JS gzip | 98.63 KB | 99.66 KB | 99.73 KB |
| **Prefetch resources gzip** | **110.45 KB** | **8.78 KB** | **8.77 KB (−92.1%)** |
| **Prefetch resources raw** | **402.61 KB** | **27.46 KB** | **27.46 KB (−93.2%)** |
| External Google Fonts requests | 1 (`electric`) | 1 (`electric`) | **0 (all self-hosted)** |
| Broken `/_nuxt/` refs (`/`, `/th3w3b4dm1n`, `/login`) | — | — | **0 / 27** |
| Direct runtime dependencies | 2 | 2 | 2 |
| Production `npm audit` vulns | 0 | 0 | 0 |

*(Note: `VER-01` — `NUXT_ISR_BYPASS_TOKEN` is strictly server-only under `runtimeConfig.isrBypassToken` (never `runtimeConfig.public`) and optional; when set to a random ≥ 32-char string in Vercel env, CMS saves trigger immediate authenticated on-demand revalidation via `POST /api/revalidate`, otherwise public `/` safely uses 60 s time-based ISR.)*

*(Note: Resource hint measurements reflect `<link rel="prefetch">` / `<link rel="modulepreload">` / `<link rel="stylesheet">` tags emitted in `.output/public/index.html`, not live browser network traces. Security headers verified against local built Nitro server `.output/server/index.mjs`: `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`.)*

### Phase 3.1 Finding Resolution Matrix

| ID | Status | Summary |
|---|---|---|
| `PERF-01` | **Resolved** | Graph-safe `build:manifest` hook in `nuxt.config.ts` disables `prefetch`/`preload` for exclusive CMS, `supabase-js`, `MasterLogoDialog`, `GlassEditor`, `ImageCropper`, `IconPicker`, and their exclusive CSS while protecting all public entry/`FrontendMain` shared chunks. |
| `STOR-01` | **Resolved** | Added `extractOwnedStoragePath` & `removeMediaObjectsIfOwned` in `lib/supabaseMedia.ts` covering `avatars`, `favicons`, `logos`, `og`, `wallpapers`, and `documents`; post-commit diffed orphan cleanup in `composables/useProfileData.ts` deletes only unreferenced objects in the configured bucket. |
| `STOR-02` | **Resolved** | Removed silent Base64 fallback in `uploadDataUriToStorageIfConfigured()` and rejected `blob:` URLs in production saves; surfaces actionable error while preserving previous published media and unsaved drafts. |
| `STOR-03` | **Resolved** | Unified `rollbackUploadedMedia()` cleans up newly uploaded PDFs, wallpapers, and image assets on any downstream upload or DB failure. |
| `CMS-01` | **Resolved** | Replaced synchronous per-keystroke `JSON.stringify` computed in `CmsMain` with 180 ms debounced `scheduleDirtyCheck()` + synchronous `syncDirtyState()` on `beforeunload`/save and immediate timer cancellation on save/discard/unmount. |
| `SEC-01` | **Resolved** | Added `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, and `Referrer-Policy: strict-origin-when-cross-origin` via `routeRules['/**']` in `nuxt.config.ts` (verified via local HTTP request, `200 OK`). |
| `HYG-01` | **Resolved** | Guarded `console.error(err)` in `components/admin/ImageCropper/index.vue` behind `if (import.meta.dev)`. |
| `FE-02` | **Resolved** | Added intrinsic `width`/`height` on `ProfileHeader` avatar (`132×132`) and `SocialLogoIcon` `<img>` (`28×28`, `decoding="async"`). |
| `FONT-01` | **Resolved** | Self-hosted official `Outfit` variable Latin `.woff2` (`31.54 KB`) + SIL OFL `LICENSE.txt` (`4.29 KB`) under `public/fonts/outfit/`; loaded lazily via `getThemeDefaultFontFaceCss` / `ensureThemeDefaultFontLoaded` only when Electric Border uses `default` font. |
| `VER-01` | Documented | Confirmed `NUXT_ISR_BYPASS_TOKEN` is server-only (`runtimeConfig.isrBypassToken`). Optional manual Vercel env setup (>= 32 random chars) enables instant publish invalidation; otherwise 60 s time-based ISR applies safely. |
| `FE-01` / `DB-01` | Deferred | Skipped as low-ROI / overengineering for current personal-site scale. |

---

## 1. Executive Summary

Muffyn Space is in **strong overall architectural health** for a single-owner personal link-in-bio platform targeting Vercel Hobby and Supabase Free tiers. Earlier phases (1.8 SSR/ISR/embedded query, 2.3 externalized CSS & `AdminImageCropper`, 2.4 PDF viewer, 2.7 lazy icon manifest, 2.8 dynamic Lenis) eliminated the major structural bottlenecks:

- Live production HTML is **16.1 KB** (down **78%** from the earlier 73 KB measurement) and responded in **93 ms** on repeat request (**425 ms** initial) from Vercel `sin1` (Singapore, co-located with Supabase `ap-southeast-1`).
- **0 production dependency vulnerabilities** (`npm audit --omit=dev` across 79 production packages; only 2 direct runtime dependencies: `@supabase/supabase-js`, `lenis`).
- Initial blocking/modulepreload public JS on `/` excludes `supabase-js`, `CmsMain`, `ImageCropper`, `IconPicker`, and `manifest.json`.
- **Two highest-leverage gaps remain**: (1) Nuxt emits `<link rel="prefetch">` hints on `/` for **~391 KB raw (~104 KB gz)** of CMS + Supabase Auth chunks that 99.9% of public visitors never need, and (2) Supabase Storage lacks orphan cleanup for replaced/deleted **avatars, favicons, logos, and OG images** (plus silent Base64 DB fallback on upload error).

### Findings by Severity

| Severity | Count |
|---|---:|
| Critical | 0 |
| High | 2 |
| Medium | 6 |
| Low | 6 |
| **Total** | **14** |

---

## 2. Current Performance Baseline (Measured)

### Validation Commands

| Command | Result |
|---|---|
| `npm run lint` | PASS (`eslint .`) |
| `npm run typecheck` | PASS (`nuxt typecheck`) |
| `npm run build` | PASS (`3.83 MB` / `894 kB` gzip Nitro server total) |
| `npm run generate` | PASS (6 routes prerendered; existing `cache-driver.js` Nitro warning unchanged) |
| `npm audit --omit=dev` | PASS (`0` vulnerabilities; `79` prod deps, `761` dev deps) |
| `git diff --check` | PASS |

### Live Production HTTP Check (`https://docs.muffyn.web.id/`, 2 sequential GETs)

| Metric | Previous External | Request 1 | Request 2 |
|---|---:|---:|---:|
| HTTP Status | 200 | 200 | 200 |
| Response Time | 966 ms | **425 ms** | **93 ms** |
| Body Size (UTF-8) | 73 KB | **16,104 B (15.7 KB)** | **16,104 B (15.7 KB)** |
| `X-Vercel-Cache` | — | `STALE` (`Age: 1004`) | `STALE` (`Age: 1004`) |
| `X-Vercel-Id` | — | `sin1::sin1::...` | `sin1::sin1::...` |
| `Cache-Control` | — | `public, max-age=0, must-revalidate` | `public, max-age=0, must-revalidate` |
| `Strict-Transport-Security` | — | `max-age=63072000` | `max-age=63072000` |
| `X-Content-Type-Options` | — | *missing* | *missing* |
| `X-Frame-Options` | — | *missing* | *missing* |
| `Referrer-Policy` | — | *missing* | *missing* |

*(Note: `STALE` with `Age: 1004` confirms Vercel ISR is active and serving cached HTML immediately while revalidating asynchronously in the background. Production deployment was still running an older commit prior to unpushed local commits `e49ebd7` and `bbb772b`.)*

### Build & Asset Sizes (`.output/public/`)

| Category | Raw Size | Gzip Size | Notes |
|---|---:|---:|---|
| Nitro server total (`build`) | 3.83 MB | 894 kB | Measured from `nuxt build` at `bbb772b` |
| Public `/` HTML (`.output/public/index.html`) | 15.66 KB | — | Externalized CSS (`features.inlineStyles: false`) |
| Public `/` `_payload.json` | 5.90 KB | — | Compact SSR payload |
| CMS `/th3w3b4dm1n/index.html` | 1.83 KB | — | `ssr: false` SPA shell |
| Public `/` **blocking CSS** (`entry` + `pages`) | 61.72 KB | 13.07 KB | `entry.BEvUsst-.css` (46.89 KB) + `pages.B4kfHszm.css` (14.83 KB) |
| Public `/` **`modulepreload` JS** (8 chunks) | 268.36 KB | 98.63 KB | Includes Vue/Nuxt runtime (`O5I06FAE.js`, 197.36 KB) + `FrontendMain` (`ds362JZt.js`, 22.56 KB) |
| Public `/` **`prefetch` hints** (9 chunks) | **402.61 KB** | **110.45 KB** | Includes `CmsMain` (162.25 KB), `supabase-js` (209.20 KB), CMS CSS (19.40 KB), `lenis` (21.84 KB) |
| Total `public/` directory | 1,324.91 KB | — | Static assets served directly via Vercel CDN |
| `public/fonts/` (8 `.woff2` files + licenses) | 173.97 KB | — | Self-hosted subsets (`poppins` 4 weights: 30.74 KB; variable `dm-sans` 36.07 KB, `lora` 36.90 KB, `plus-jakarta-sans` 26.71 KB, `space-grotesk` 21.77 KB) |
| `public/icons/` (140 `.webp` icons) | 1,065.46 KB | — | `social/`: 72, `general/`: 30, `variants/`: 38 |
| `public/icons/manifest.json` | 26.52 KB | — | Fetched lazily only inside **Settings → Logo** |
| Root `public/` images & favicons | 58.96 KB | — | `og-default.png` (47.58 KB), `aurora.svg` (2.41 KB), favicons/manifest (8.97 KB) |

### Largest Built JavaScript Chunks (`.output/public/_nuxt/`)

| Chunk | Raw | Gzip | Primary Contents |
|---|---:|---:|---|
| `_66it4Dc.js` | 209.20 KB | 54.68 KB | `@supabase/supabase-js` (CMS/auth only, prefetched on `/`) |
| `O5I06FAE.js` | 197.36 KB | 73.62 KB | Vue 3 + Nuxt 3 core entry runtime |
| `B1QkHAoD.js` | 162.25 KB | 44.20 KB | `CmsMain` admin view (prefetched on `/`) |
| `BXrATYV7.js` | 39.80 KB | 14.16 KB | Shared app/router chunk |
| `C-uwXIE9.js` | 26.90 KB | 9.18 KB | `IconPicker` / `MasterLogoDialog` (Settings → Logo only) |
| `ds362JZt.js` | 22.56 KB | 7.57 KB | `FrontendMain` + public theme/header/card components |
| `5ZQHGR1q.js` | 21.84 KB | 6.17 KB | `lenis` dynamic import (`1.3.31`) |

### Direct Dependencies (`package.json`)

- **Runtime (`dependencies`, 2)**: `@supabase/supabase-js` (`^2.110.0`), `lenis` (`^1.3.31`).
- **Development (`devDependencies`, 12)**: `@eslint/js`, `@types/node`, `autoprefixer`, `eslint`, `eslint-plugin-vue`, `globals`, `nuxt`, `tailwindcss`, `typescript`, `typescript-eslint`, `vue`, `vue-tsc`.
- **Prod transitive duplicates (`package-lock.json`)**: `confbox` (`0.2.4`, `0.1.8`, `0.3.2`), `estree-walker` (`2.0.2`, `3.0.3`), `pkg-types` (`1.3.1`, `2.4.0`) — all tiny build/Nuxt transitive deps, not worth overriding.

---

## 3. Architecture & Data-Flow Overview

- **Public `/` (`pages/index.vue` → `ViewsFrontendMain`)**: SSR with Vercel ISR (`expiration: 60, allowQuery: []`). Calls `/api/public-profile` via `useAsyncData('public-profile')`, which invokes `fetchPublicSpaceOnServer()` using a single anonymous PostgREST embedded relational query (`profiles?id=eq...&select=...,links(...)`) with explicit column allowlists, zero cookies, and zero Supabase JS client initialization. `Cache-Control: public, s-maxage=60, stale-while-revalidate=300`.
- **PDF Viewer (`/file/[filename]`)**: ISR (`expiration: 60`), `robots: 'noindex, nofollow'`, renders native `<object type="application/pdf">` pointing directly to public Supabase Storage URL only when a visitor opens `/file/[filename]`. Zero Lenis, CMS, or `ImageCropper` code.
- **CMS (`/th3w3b4dm1n`, `/th3w3b4dm1n/login`)**: `ssr: false`, `Cache-Control: private, no-store, no-cache, must-revalidate`, `X-Robots-Tag: noindex, nofollow`. Uses singleton browser Supabase client with `persistSession: true, autoRefreshToken: true`, 5-second `verifySession()` handoff cache between `middleware/auth.ts` and `CmsMain`, diffed link updates, diffed profile patches, and optional on-demand ISR revalidation via `POST /api/revalidate`.

### Estimated Database & API Requests per Flow

*(Code-based estimates in production Supabase mode; excludes cached CDN hits.)*

| User Action | Supabase Auth | Supabase DB (REST) | Supabase Storage | App API / Server |
|---|---:|---:|---:|---:|
| Initial public `/` load (ISR MISS) | 0 | 1 (embedded query; 2 on FK 400 fallback) | 0 (+ static referenced media) | 1 SSR + 1 `/api/public-profile` (internal) |
| Public `/` refresh (ISR HIT/STALE) | 0 | 0 | 0 (browser/CDN cached) | 0 |
| Visitor theme switching | 0 | 0 | 0 (+ wallpaper only if switching to Liquid Glass w/ custom image) | 0 |
| CMS login (`/th3w3b4dm1n/login`) | 1 (`signInWithPassword`) | 2 (`profiles` + `links` on dashboard mount) | 0 | 0 |
| CMS tab navigation (Profile / Links / Settings) | 0 (uses cached state) | 0 | 0 | 0 |
| Saving profile changes only | 0 | 1 (`profiles` PATCH) | 0–3 (only newly replaced Data URIs) | 1 (`POST /api/revalidate`) + 0–1 Auth JWT check inside revalidate |
| Saving 2 modified links only | 0 | 2 (`links` PATCH via `Promise.all`) | 0 | 1 (`POST /api/revalidate`) + 1 Auth JWT check |
| Uploading/replacing PDF on 1 link | 0 | 1–2 (`links` + `profiles.linkDocuments`) | 1 upload + 1 delete (old PDF) | 1 (`POST /api/revalidate`) + 1 Auth JWT check |

---

## 4. Actionable Findings Table

| ID | Severity | Status | Evidence | Impact | Recommendation | Effort | Risk | Priority |
|---|---|---|---|---|---|---|---|---|
| **PERF-01** | **High** | Confirmed | `.output/public/index.html` emits `<link rel="prefetch">` for `B1QkHAoD.js` (`CmsMain`, 162.25 KB), `_66it4Dc.js` (`supabase-js`, 209.20 KB), `index.CMFHDYRc.css` (4.68 KB), `index.Dl2GKgIK.css` (14.72 KB), `5ZQHGR1q.js` (21.84 KB) | Public `/` visitors idle-prefetch **~391 KB raw (~104 KB gz)** of CMS + Supabase Auth code they never use, increasing Vercel Fast Data Transfer and mobile data usage. | Disable route chunk prefetching for `/th3w3b4dm1n` routes (or configure Nuxt `experimental.defaults.nuxtLink.prefetch: false` / Vite `build.modulePreload` filtering / hook to strip admin route `<link rel="prefetch">` tags on `/`). | Low | Low | 1 |
| **STOR-01** | **High** | Confirmed | `lib/supabaseMedia.ts:47-84`, `composables/useProfileData.ts:607-652`, `899-916` | Replaced or deleted **avatars, favicons, custom logos, and OG sharing images** are never deleted from Supabase Storage (unlike wallpapers and PDFs). Every replacement leaves orphaned objects indefinitely. | Add a shared `removeMediaObjectIfOwned(client, bucket, url, allowedFolders)` helper mirroring `removeWallpaperIfOwned` / `removeDocumentIfOwned` and remove superseded URLs only **after** DB update succeeds. | Low | Low | 2 |
| **STOR-02** | **Medium** | Confirmed | `lib/supabaseMedia.ts:73-76` | `uploadDataUriToStorageIfConfigured()` silently swallows Storage upload failures and returns the raw Base64 `data:image/...` URI, persisting large binary strings directly into PostgreSQL `profiles` / `socials` JSONB and bloating SSR payloads. | Fail loudly (return `{ ok: false, error }`) when `supabaseStorageBucket` is configured in production, or surface a clear warning toast instead of silently persisting Base64 to Postgres. | Low | Low | 3 |
| **STOR-03** | **Medium** | Confirmed | `composables/useProfileData.ts:588-600`, `671-697`, `790-826` | If `links` delete/insert/update fails **after** `uploadWallpaper()` succeeds, `uploadedWallpaperPath` is not rolled back (rollback only exists on `profileUpdateErr` at line 890). | Track `uploadedWallpaperPath` in the same cleanup helper used for `uploadedPdfPaths` and remove it on any subsequent DB error before returning failure. | Low | Low | 4 |
| **CMS-01** | **Medium** | Confirmed | `components/views/CmsMain/index.vue:84-86`, `89-93`, `229`, `611` | `currentSnapshot` computed executes `JSON.stringify({ profile, links, customLogos })` synchronously on **every reactive mutation/keystroke** inside the CMS. With any Base64 image (logo/favicon/avatar fallback), this blocks the main thread repeatedly. | Debounce dirty-checking (e.g. 150–250 ms), or compare lightweight field/revision hashes and exclude unchanged Base64 strings from per-keystroke serialization. | Low | Low | 5 |
| **SEC-01** | **Medium** | Confirmed | Live headers from `https://docs.muffyn.web.id/` & `nuxt.config.ts:46-78` | Public HTML responses omit `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, and `Referrer-Policy: strict-origin-when-cross-origin`. | Add lightweight global headers in `nuxt.config.ts` `routeRules['/**']` (use `SAMEORIGIN` rather than `DENY` so `/file/[filename]` `<object>` PDF embedding continues working cleanly). | Low | Low | 6 |
| **FONT-01** | **Medium** | Confirmed | `lib/publicFonts.ts:156-165`, `components/views/FrontendMain/index.vue:197-199` | While 5 themes use self-hosted `.woff2` subsets (`173.97 KB` total), **Electric Border** still requests external `https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&display=swap` (extra external DNS/TLS round trip and render-blocking CSS). | Self-host `Outfit` variable Latin `.woff2` under `public/fonts/outfit/` using the same lazy `@font-face` pattern as the other 5 fonts. | Low | Low | 7 |
| **FE-01** | **Medium** | Confirmed | `assets/css/globals.css`, `.output/public/_nuxt/entry.BEvUsst-.css` (`46.89 KB` raw / `9.33 KB` gz) | Single global Tailwind 3 stylesheet bundles all Tailwind utility classes used across both CMS and public views (`46.89 KB` raw; still only `9.33 KB` gz, so moderate impact). | Optional: keep as-is unless LCP budget tightens; splitting Tailwind config per route is high effort for ~3–4 KB gzip gain. | High | Medium | 12 |
| **FE-02** | **Low** | Confirmed | `components/profile/ProfileHeader/index.vue:52`, `components/ui/SocialLogoIcon.vue:48-53` | Avatar `<img>` and social/link logo `<img>` elements omit explicit HTML `width`/`height` attributes (CSS reserves space via `aspect-ratio: 1` / Tailwind classes, so practical CLS is low, but explicit attributes improve pre-CSS reservation). | Add intrinsic `width`/`height` (e.g. `width="132" height="132"` on avatar, `width="28" height="28"` on icons) and `decoding="async"` on non-LCP icon images. | Low | Low | 8 |
| **FE-03** | **Low** | Confirmed | `assets/css/themes/glass-material.css:15-34` | Liquid Glass applies full-viewport `filter: blur()` on `.glass-wall::before` plus `backdrop-filter: blur(...) saturate(155%)` on every card, social bar, portrait, and FAB. Can cause frame drops on low-end mobile GPUs (especially alongside Lenis). | Keep visual design intact; optionally add `will-change` only where measured helpful and respect reduced-transparency / low-blur caps on small viewports if users report stutter. | Low | Low | 10 |
| **FE-04** | **Low** | Confirmed | `components/ui/ElectricBorder/index.vue:203-319` | Runs 6-octave 2D noise CPU loop per card (~30 fps) whenever Electric Border is visible. Already well-optimized (paused offscreen via `IntersectionObserver`, paused when tab hidden, respects `prefers-reduced-motion`, DPR capped at `1.5`, dynamically imported). | No urgent change; consider reducing octaves from `6` to `4` only if mobile profiling shows CPU heat on pages with 10+ links. | Low | Low | 13 |
| **HYG-01** | **Low** | Confirmed | `components/admin/ImageCropper/index.vue:335` | Stray `console.error(err)` left in production catch block. | Remove or guard behind `if (import.meta.dev)` to keep production console clean. | Low | Low | 9 |
| **DB-01** | **Low** | Confirmed | `docs/migrations/phase-0.2-single-owner.sql:115-133`, `composables/useProfileData.ts:868-880` | `profiles` RLS allows public `SELECT (true)` including the `socials` JSONB column (which stores `custom_logos`, `deleted_logo_ids`, `link_documents`, and `logos_initialized`). Server API strips these before returning to browsers, and no secrets exist there, but direct PostgREST `anon` reads can still view full `socials` JSONB. | Acceptable for current single-owner personal site (zero secrets in `socials`). No schema split needed unless private owner-only metadata is introduced later. | Medium | Low | 14 |
| **VER-01** | **Low** | Unverified | Live headers (`X-Vercel-Cache: STALE`, `Age: 1004`), `server/api/revalidate.post.ts:53-61` | Production shows `STALE` after 16 minutes; cannot confirm from source alone whether `NUXT_ISR_BYPASS_TOKEN` is configured in Vercel env (if unset, CMS saves rely on 60s time-based ISR fallback). | Verify `NUXT_ISR_BYPASS_TOKEN` (>= 32 chars) is set in Vercel Environment Variables if instant publish invalidation is desired. | Low | Low | 11 |

---

## 5. Areas Already Optimized (No Action Needed)

- **SSR & ISR Architecture**: `features.inlineStyles: false`, `isr: { expiration: 60, allowQuery: [] }`, `sin1` region aligned with Supabase `ap-southeast-1`, live HTML **15.7 KB** (`425 ms` cold / `93 ms` repeat).
- **Public Database Query**: Single anonymous PostgREST embedded query with explicit column allowlists (`PUBLIC_PROFILE_COLUMNS`, `PUBLIC_LINK_COLUMNS`), zero `select('*')`, zero cookies/auth headers, zero `@supabase/supabase-js` initialization on public SSR.
- **Database Indexes & RLS**: `idx_links_profile_active_sort` (partial), `idx_links_profile_sort`, `idx_profiles_owner_user_id`, and `(select auth.uid())` InitPlan optimization already prepared in `phase-1.8-performance-and-storage.sql`.
- **Icon Library Isolation**: `140` WebP icons (`1,065.46 KB`) and `manifest.json` (`26.52 KB`) are **never** loaded on public pages or in Links/Socials (`LogoSelect`). Public pages derive URLs deterministically (`resolveBundledIconPath()`) and download only actively referenced icons with 7-day cache headers.
- **Lenis Smooth Scrolling**: Dynamic import (`21.84 KB` / `6.17 KB` gz), client-only, `syncTouch: false`, `autoRaf: true`, full teardown on unmount, runtime `prefers-reduced-motion` listener, excluded from CMS, PDF viewer, and error pages.
- **CMS Auth & Dirty State**: 5-second `verifySession()` handoff cache eliminates redundant auth checks on route mount; diffed link updates avoid untouched rows; `ImageCropper` properly revokes object URLs and zeroes canvas dimensions on unmount/finally (`ImageCropper/index.vue:338-359`).
- **Dependencies & Security Hygiene**: Only 2 runtime deps (`@supabase/supabase-js`, `lenis`), `0` production npm audit vulnerabilities, zero `v-html` usage in `components/`, strict URL/SVG/PDF signature validation, `/th3w3b4dm1n` marked `ssr: false` + `noindex, nofollow` + `private, no-store`.

---

## 6. Resource Savings & Impact Summary

- **Vercel Fast Data Transfer**: Eliminating CMS/Supabase `<link rel="prefetch">` hints on `/` (`PERF-01`) saves **~104 KB gzip per unique first-time visitor** on public idle bandwidth (at 10,000 visitors/month, ~1.0 GB saved).
- **Supabase Storage Growth**: Adding orphan cleanup for avatars/favicons/logos/OG images (`STOR-01`) caps Storage usage strictly at currently active assets instead of growing monotonically across every edit.
- **Postgres Row Size & Egress**: Removing silent Base64 DB fallback (`STOR-02`) prevents accidental 100 KB–2 MB rows in `profiles.socials` / `avatar_url`.
- **External Network Requests**: Self-hosting `Outfit` (`FONT-01`) removes the last external Google Fonts dependency on Electric Border.

---

## 7. Recommended Optimization Roadmap (Right-Sized)

For a single-owner site with ~5–10 links, **merge the 6 proposed phases into 2 small, high-ROI passes** and skip enterprise refactoring:

1. **Pass A — Phase 3.1 (Recommended Next): Quick High-ROI Fixes (Low Effort, Low Risk)**
   - **PERF-01**: Prevent `<link rel="prefetch">` of CMS / `supabase-js` chunks on `/`.
   - **STOR-01 / STOR-02 / STOR-03**: Add orphan cleanup for avatars/favicons/logos/OG images, replace silent Base64 DB fallback with explicit error, and roll back `uploadedWallpaperPath` on link DB errors.
   - **CMS-01**: Debounce `currentSnapshot` `JSON.stringify` dirty-checking.
   - **SEC-01**: Add `X-Content-Type-Options`, `X-Frame-Options: SAMEORIGIN`, and `Referrer-Policy` headers in `nuxt.config.ts`.
   - **HYG-01 / FE-02**: Guard `console.error` in `ImageCropper` and add intrinsic `width`/`height` + `decoding="async"` on public `<img>` tags.
2. **Pass B — Phase 3.2 (Optional Polish)**
   - **FONT-01**: Self-host `Outfit` `.woff2` for Electric Border.
   - **VER-01**: Confirm `NUXT_ISR_BYPASS_TOKEN` in Vercel env for instant on-demand revalidation.
3. **Skip / Defer**:
   - **FE-01** (splitting Tailwind 3 CSS per route) — high effort for ~3–4 KB gz gain.
   - **FE-03 / FE-04** (Liquid Glass / Electric Border shader changes) — only revisit if real mobile device stutter is observed.
   - **DB-01** (`socials` column split) — unnecessary complexity for a single-owner public site with no secrets in `socials`.
   - Separate Phase 3.3 / 3.4 / 3.5 / 3.6 — merge into Pass A above rather than creating ceremony phases.

---

## 8. Unverified Areas & Testing Limitations

- **No browser automation / Core Web Vitals lab run**: LCP, INP, CLS, and mobile GPU frame timing (Liquid Glass `backdrop-filter`, Electric Border canvas, Lenis wheel smoothness) were not measured in a live browser per audit constraints.
- **Unpushed local commits**: Live `https://docs.muffyn.web.id/` currently reflects an older deployment than local `bbb772b` (which is `[ahead 2]` vs `origin/main`).
- **Live Supabase Dashboard & Vercel env values**: Actual Storage object count/orphans, `pg_stat_statements`, and presence of `NUXT_ISR_BYPASS_TOKEN` in Vercel cannot be read directly in a read-only repo audit.
