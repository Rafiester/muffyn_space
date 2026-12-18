# Performance & Free-Tier Resource Optimization (`PERFORMANCE_OPTIMIZATION.md`)

> **Phase 1.8 Report & Technical Reference** — Vercel Hobby, Supabase Free Plan, SSR/ISR caching, database query efficiency, font & media delivery, and client-side bundle/runtime optimization for **Muffyn Space**.

---

## 1. Architecture Transformation

### Previous Architecture (Pre-Phase 1.8, Commit `4ee809e`)

- **Public Route (`/`)**: Blocked initial HTML behind `v-if="!mounted || loading"` (loading spinner only, `<title>Personal Space</title>`), imported `@supabase/supabase-js` (`211.61 kB` raw) directly into the public route bundle, executed 2 sequential browser-side `select('*')` queries (`profiles` + `links`) on every visitor load, and opened 2 Supabase Realtime WebSocket channels per visitor.
- **Caching**: No ISR, no CDN cache headers on public data or self-hosted fonts, no private `no-store` / `noindex` headers on `/th3w3b4dm1n/**`.
- **Fonts**: Render-blocking `@import` in `assets/css/globals.css` fetched Google Fonts (`Outfit`, `Space Mono`, and unused `Syne`) globally on every route, including `clean-light`, `pitch-dark`, custom self-hosted fonts, and the CMS.
- **CMS Auth & Saves**: `middleware/auth.ts` and `CmsMain` each called `supabase.auth.getUser()` separately (2 auth calls per CMS load); `loadCmsData()` ran sequential `select('*')` calls; `saveCmsData()` unconditionally rewrote `profiles` and ran sequential per-link `update()` queries + a full `links` refetch (8 sequential DB requests for a single-link edit on a 5-link profile).
- **Client Runtime**: `ElectricBorder` ran an unbounded 60fps 10-octave canvas loop even offscreen, in hidden tabs, or under `prefers-reduced-motion`; `AvatarUploader`, `MasterLogoDialog`, and `ElectricBorder` were eagerly bundled.

### Final Architecture (Post-Phase 1.8)

```text
Visitor -> Vercel Edge CDN (ISR 60s, allowQuery: [])
            ├── Cache HIT  -> Pre-rendered SSR HTML + SEO + CSS + active @font-face (0 DB requests, 0 Functions)
            └── Cache MISS -> Nitro SSR (FrontendMain useAsyncData)
                                └── GET /api/public-profile (cookie-free anonymous PostgREST)
                                      └── 1 embedded query: profiles + active ordered links (explicit columns)
                                            └── Prunes unreferenced custom logos & private fields
                                                  └── Cache-Control: public, s-maxage=60, stale-while-revalidate=300

Owner -> /th3w3b4dm1n/** (ssr: false, Cache-Control: private, no-store, X-Robots-Tag: noindex, nofollow)
            ├── Deduplicated single verifySession() across middleware -> CmsMain (5s handoff cache)
            ├── Concurrent Promise.all CMS load with explicit columns + useState session cache
            ├── Diffed & batched saveCmsData() (0 writes on no-op; 1 update on single-link edit)
            ├── Opt-in Supabase Storage media upload (lib/supabaseMedia.ts -> muffyn-media bucket)
            └── Authenticated POST /api/revalidate (optional NUXT_ISR_BYPASS_TOKEN; time-based fallback)
```

---

## 2. Measured Baseline vs Post-Optimization Metrics

> **Measurement Scope**: Build, bundle, and SSR HTML/header figures below were measured locally on Windows (`Node v26.13.1`, `Nuxt 3.21.11`, `Nitro 2.14.0`, `Vite 7.3.8`) using `npm run build` and controlled local Node SSR fixtures against `.output/server/index.mjs`. Live Vercel Edge CDN hit ratios, real-world TTFB, and remote Supabase query latencies are **not yet measured** until deployed to production.

| Metric | Baseline (`4ee809e`) | Post-Phase 1.8 | Delta / Improvement | Method |
|---|---|---|---|---|
| Direct dependencies (`dependencies` / `devDependencies`) | `1` / `12` | `1` / `12` | `0` new dependencies | Verified (`package.json`) |
| Production build duration (`npm run build`) | `11.61 s` (`11,608 ms`) | `9.48 s` (`9,482 ms`) | `-2.13 s` (`-18.3%`) | Measured local CLI |
| Total `.output` size (client + Nitro server) | `3.62 MB` (`836 kB` gzip) | `3.67 MB` (`853 kB` gzip) | `+50 kB` raw (new server API routes) | Measured (`nuxt build`) |
| **Initial Public Route (`/`) JS** (`modulepreload`) | **`447.55 kB`** (`142.38 kB` gzip) | **`239.55 kB`** (`88.93 kB` gzip) | **`-208.00 kB` (`-46.5%`) / `-53.45 kB` gzip (`-37.5%`)** | Measured (`client.precomputed.mjs` + SSR HTML) |
| `@supabase/supabase-js` on Public Route (`/`) | `211.61 kB` (`55.24 kB` gzip) loaded eagerly | **`0 B`** (isolated to CMS/auth chunk `DTRqZRkM.js`) | **`-100%` on public `/` load** | Measured (`client.precomputed.mjs`) |
| `ElectricBorder` JS on non-electric themes | Eagerly bundled in `/` | `0 B` initial (`5.36 kB` / `2.40 kB` gzip lazy chunk) | Lazy-loaded only on `electric` theme | Measured (`client.precomputed.mjs`) |
| CMS-specific main chunk (`CmsMain`) | `133.13 kB` (`34.86 kB` gzip) | `130.08 kB` (`35.14 kB` gzip) + lazy `AvatarUploader` (`6.39 kB`) & `MasterLogoDialog` (`6.42 kB`) | Modals deferred until opened | Measured (`nuxt build`) |
| Public CSS (entry + page scoped, excluding inline Tailwind) | `3.73 kB` (`1.12 kB` gzip) + render-blocking Google Fonts (`Outfit`, `Space Mono`, `Syne`) | `3.73 kB` (`1.12 kB` gzip); **0 Google Fonts** on `clean-light`/`pitch-dark`/custom fonts/CMS | Removed render-blocking `@import` & unused `Syne` | Measured (`nuxt build` + SSR HTML) |
| Self-hosted font assets on disk (`public/fonts/`) | `155.83 kB` WOFF2 across 5 families | `155.83 kB` WOFF2 (only active family loaded; `immutable` 1-year cache) | `0 B` font fetch when `default` on `clean-light`/`pitch-dark` | Measured (filesystem + header check) |
| Initial Public SSR HTML content | Loading spinner only (`<title>Personal Space</title>`) | Full SSR profile, bio, socials, active links, SEO `<title>`/`<meta>`, `[data-theme]`, active `@font-face` | Full SSR + SEO ready | Verified via local SSR fixture |
| Public `/` client DB requests on hydration | `2` sequential `select('*')` + `2` Realtime WebSockets | **`0` client DB requests**, **`0` Realtime WebSockets** | **`-100%` client DB & WebSocket load** | Verified (source + SSR test) |
| Public `/` server DB requests (Vercel ISR hit / miss) | N/A (client-only) | **`0` on ISR hit** / **`1` embedded PostgREST request on miss** (2 concurrent fallback if FK missing) | `1` request max per 60s window | Verified via local mock PostgREST |
| CMS initialization requests (auth + data) | `2` `auth.getUser()` + `2` sequential `select('*')` | `1` deduplicated `auth.getUser()` + `2` concurrent explicit-column queries (cached in `useState`) | `-50%` auth calls, 1 DB round trip | Verified (code audit) |
| CMS save DB requests (no-op / 1 link edited out of 5) | `8` sequential requests (even on no-op or 1 edit) | **`0` on no-op** / **`1` on single-link edit** (concurrent updates on dirty links only, no refetch) | **`-87.5%` to `-100%` write requests** | Verified (code audit) |

### Exact Initial Public Route (`/`) Chunk Breakdown (Post-Phase 1.8)

From `.output/server/chunks/build/client.precomputed.mjs` and verified `rel="modulepreload"` links in SSR HTML:

- `CtHzXGGI.js` — `194.87 kB` (`72.99 kB` gzip): Nuxt 3 / Vue 3 runtime entry
- `CIVMswjL.js` — `26.74 kB` (`8.99 kB` gzip): `pages/index.vue` (`FrontendMain`, `ProfileHeader`, `LinkCard`, `ProfileFooter`, `ThemeToggle`)
- `BEgG9qTe.js` — `17.20 kB` (`6.53 kB` gzip): Shared normalizer, font registry, logo registry, local loader
- `B2WpxqT3.js` — `0.74 kB` (`0.42 kB` gzip): `useAppMode`
- **Total Initial Public JS**: **`239.55 kB` raw / `88.93 kB` gzip**

---

## 3. Public Rendering, Vercel ISR & Caching Strategy

### 3.1 Public SSR & Anonymous Server Endpoint

- `components/views/FrontendMain/index.vue` uses `await useAsyncData<PublicSpacePayload>('public-profile', ...)`:
  - **Production**: Calls `$fetch('/api/public-profile')` during SSR (zero `@supabase/supabase-js` import in the public bundle; zero browser DB fetches or Realtime subscriptions).
  - **Local Development (`npm run dev`, default)**: Renders `data/mockData.json` during SSR and hydrates `localStorage` overrides (`cms-profile`, `cms-links`, `muffyn-master-logos`) + cross-tab `storage` listener on mount without touching Supabase.
- `server/utils/publicProfile.ts` executes an anonymous, cookie-free PostgREST query (`apikey` + `Authorization: Bearer <publishable-key>` only, never forwarding cookies or owner tokens):
  - Primary query: single embedded relational select `profiles?id=eq.<id>&select=id,display_name,title,bio,avatar_url,active_theme,electric_accent_color,socials,links(id,title,description,url,icon_name,featured,is_active,sort_order)&links.is_active=eq.true&links.order=sort_order.asc&limit=1`.
  - Fallback on HTTP `400`: 2 concurrent explicit-column `Promise.all` queries.
  - Excludes `owner_user_id`, inactive links (`is_active = false`), and unreferenced `custom_logos` entries (`filterReferencedCustomLogos()`).
  - **Fail-closed production errors**: Missing Supabase configuration returns HTTP `503` with `Cache-Control: no-store`; missing profile returns HTTP `404` with `Cache-Control: no-store`. Production never serves dummy `Alex Rivera` content or caches error payloads.
- **Visitor Theme Isolation**: `user-theme` from `localStorage` is applied exclusively in client `onMounted()` so visitor theme preferences never contaminate shared SSR/ISR HTML.

### 3.2 `nuxt.config.ts` Route Rules & On-Demand Revalidation

| Route | Rule / Headers | Purpose |
|---|---|---|
| `/` | `isr: { expiration: 60, allowQuery: [] }` | Vercel ISR with 60s revalidation window; `allowQuery: []` prevents `?utm_*` / `?fbclid=` query parameters from fragmenting cache entries and inflating Function invocations. |
| `/api/public-profile` | `Cache-Control: public, s-maxage=60, stale-while-revalidate=300` (on HTTP `200` in prod; `no-store` on dev/errors) | Enables edge/shared caching of the anonymous public payload while preventing negative error caching. |
| `/fonts/**` | `Cache-Control: public, max-age=31536000, immutable` | Long-lived immutable caching for self-hosted WOFF2 fonts. |
| `/th3w3b4dm1n` & `/th3w3b4dm1n/**` | `ssr: false`, `Cache-Control: private, no-store, no-cache, must-revalidate`, `X-Robots-Tag: noindex, nofollow` | Keeps admin routes out of SSR/CDN caches and search engine indexes. |

- **On-Demand Revalidation (`server/api/revalidate.post.ts`)**:
  - Requires a valid owner Supabase JWT (`Authorization: Bearer <token>`), verified server-side against Supabase `/auth/v1/user` and compared to `NUXT_PUBLIC_OWNER_USER_ID`.
  - When server-only `NUXT_ISR_BYPASS_TOKEN` (`>=32` characters, configured via `nitro.vercel.config.bypassToken` and `runtimeConfig.isrBypassToken` — **never** exposed in `runtimeConfig.public`) is set, triggers Vercel ISR bypass (`x-prerender-revalidate`) on `/` after CMS saves.
  - When unset, safely degrades to `{ revalidated: false, mode: 'time-based', ttlSeconds: 60 }` so CMS updates still publish automatically within 60 seconds.

### 3.3 Vercel Deployment Hygiene

- **`.vercelignore`**: Excludes `.agents/`, `.claude/`, `.github/`, `docs/`, local `.env*` (preserving `.env.example`), `.nuxt/`, `.output/`, `dist/`, `*.log`, and `*.tsbuildinfo` from deployment uploads while keeping `public/fonts/**/LICENSE.txt`.
- **Function Region Alignment**: Because no live Supabase project region is committed in this repository, `vercel.json` does **not** hardcode a region. Before going live, set **Vercel Project Settings -> Functions -> Function Region** to the region closest to your Supabase database (e.g., Singapore `sin1` if Supabase runs in `ap-southeast-1`) to minimize SSR cold/miss latency.

---

## 4. Supabase Database, Storage & Keep-Alive Optimization

### 4.1 Client & CMS Query Optimizations

- **`lib/supabase.ts`**: Creates a single browser singleton when `import.meta.client` and returns a fresh non-persistent client when `import.meta.server` to prevent cross-request auth state leakage.
- **`composables/useCmsAuth.ts`**: Deduplicates concurrent and back-to-back `verifySession()` calls via an in-flight promise lock and a 5-second `useState` handoff cache across `middleware/auth.ts` -> `CmsMain` mount (cleared immediately on sign-in and sign-out).
- **`composables/useProfileData.ts`**:
  - Replaces `select('*')` with explicit column lists (`CMS_PROFILE_COLUMNS`, `CMS_LINK_COLUMNS`).
  - Loads profile and links concurrently (`Promise.all`) and caches the loaded state in `useState` across route transitions (`clearCmsCache()` on logout).
  - Diffed & batched `saveCmsData()`:
    - Skips all DB writes when neither profile nor links changed (**0 requests**).
    - Sends only changed `profiles` columns when profile fields changed.
    - Batches deleted links into a single `.in('id', removedIds)` delete.
    - Batches new links into a single `.insert(...).select('id')` returning generated UUIDs without a full table refetch.
    - Runs `.update(...)` concurrently (`Promise.all`) exclusively for modified or reordered links.

### 4.2 Additive SQL Migration (`docs/migrations/phase-1.8-performance-and-storage.sql`)

Prepared locally (not yet executed remotely), idempotent and non-destructive:

1. **Targeted Indexes**:
   - `idx_links_profile_active_sort` on `public.links (profile_id, sort_order) WHERE is_active = true` — partial composite index directly serving the public query.
   - `idx_links_profile_sort` on `public.links (profile_id, sort_order)` — composite index serving CMS ordered reads.
   - `idx_profiles_owner_user_id` on `public.profiles (owner_user_id)` — supports RLS ownership predicate evaluation.
2. **RLS InitPlan Optimization**: Rewrites Phase 0.2 `profiles` and `links` policies to use `(select auth.uid())` instead of per-row `auth.uid()`, matching Supabase Postgres best practices.
3. **Storage Policy Template**: Includes a commented-out `storage.objects` policy section for an optional public bucket `muffyn-media` (public read, owner-only write/update/delete, restricted to `avatars/`, `favicons/`, `logos/`).

### 4.3 Opt-In Media Storage (`lib/supabaseMedia.ts`)

- When `NUXT_PUBLIC_SUPABASE_STORAGE_BUCKET` (e.g. `muffyn-media`) is configured in production, `saveCmsData()` converts newly uploaded `data:image/*` avatar, favicon, and custom Master Logo payloads into immutable versioned Storage objects (`cacheControl: '31536000'`) and stores their public HTTPS URLs instead of multi-hundred-KB base64 Data URIs inside PostgreSQL rows.
- Existing base64 Data URIs remain backward-compatible, local dev mode continues using `localStorage` Data URIs untouched, and if Storage upload fails or the bucket is unconfigured, saving falls back gracefully without data loss.

- **Phase 2.1 Liquid Glass Wallpaper Offload (`lib/prepareWallpaper.ts`, `lib/wallpaperStore.ts`, `lib/supabaseMedia.ts`)**:
  - Custom wallpapers (JPG/PNG/WebP `<= 5 MB`) are downscaled client-side to `<= 2560px` WebP (`0.88` quality) with a 25-byte luminance grid (`samples`) before persistence.
  - Local dev stores immutable Blob keys (`wallpaper:<uuid>`) in IndexedDB (`muffyn-media/wallpapers`), revokes object URLs on watcher cleanup/unmount (`composables/useWallpaper.ts`), and deletes superseded keys on save.
  - Production uploads to `wallpapers/<uuid>.<ext>` in `NUXT_PUBLIC_SUPABASE_STORAGE_BUCKET` (`cacheControl: 31536000`), strips stale local `wallpaper:` keys before DB writes, and performs best-effort cleanup of replaced or orphaned Storage objects (`removeWallpaperIfOwned`).
  - `<LazyAdminGlassEditor>` (`7.99 kB` / `3.59 kB` gzip + `2.18 kB` CSS) is lazy-loaded only when Liquid Glass is active in CMS Appearance; `wallpaperStore.ts` (`0.57 kB`) is dynamically imported only when resolving a `wallpaper:` reference; unrelated public themes never render `.glass-wall` or request `/aurora.svg`.
  - Total production build `.output` after Phase 2.1: `3.72 MB` (`870 kB` gzip) with zero new npm dependencies and zero DB migrations.

### 4.4 Supabase Keep-Alive Workflow Audit

- Audited [.github/workflows/supabase-keep-alive.yml](../.github/workflows/supabase-keep-alive.yml): already minimal and free-tier safe (`profiles?select=id&limit=1`, publishable key only, body discarded via `/dev/null`, twice-daily schedule, `permissions: {}`, `timeout-minutes: 2`, concurrency guard, no `actions/checkout` or Node setup). No changes required.

---

## 5. Font Delivery & `ElectricBorder` Runtime Optimization

- **Fonts**:
  - Removed the render-blocking Google Fonts `@import` (`Outfit`, `Space Mono`, unused `Syne`) from `assets/css/globals.css`.
  - Added `getThemeDefaultFontStylesheet()` and `getPublicFontFaceCss()` in `lib/publicFonts.ts`:
    - `clean-light` & `pitch-dark` with `default` font: **0 external font requests** (native system stack).
    - `retro` / `solarized` with `default` font: loads only `Space Mono` (non-blocking `<link rel="stylesheet">`).
    - `fluent` / `electric` with `default` font: loads only `Outfit`.
    - Any of the 5 self-hosted custom fonts (`poppins`, `plus-jakarta-sans`, `dm-sans`, `space-grotesk`, `lora`): SSR injects `@font-face` rules for that active family only, served with `max-age=31536000, immutable`, and loads **0 Google Fonts**.
- **`ElectricBorder` (`components/ui/ElectricBorder/index.vue`)**:
  - Lazy-loaded via `defineAsyncComponent` in `ProfileHeader` and `LinkCard` (never fetched on the other 5 themes).
  - Pauses animation via `IntersectionObserver` when scrolled offscreen and via `visibilitychange` when the browser tab is hidden.
  - Renders a single crisp static frame under `prefers-reduced-motion: reduce`.
  - Caps canvas backing store DPR to `1.5`, lowers noise octaves from `10` to `6`, increases path step from `2` to `3`, paces frames to ~30fps, safely normalizes 3/6/8-digit hex colors, and cleans up reactive watchers properly.

---

## 6. Estimated Monthly Free-Tier Resource Consumption

> **Disclaimer**: The figures below are **transparent engineering estimates** (not live telemetry) modeled for a single-owner profile with 5–10 active links, avatar & logos hosted in Supabase Storage (`muffyn-media`) or compact URLs, `clean-light` + self-hosted `Poppins` (`~31 kB` WOFF2 cached immutably), and Vercel Hobby + Supabase Free Plan limits.

### Explicit Modeling Assumptions

- **Average visitor transfer (cold browser cache)**:
  - SSR HTML (`/`): `~18 kB` gzip (`~58 kB` raw without embedded base64 images)
  - Initial Public JS: `88.93 kB` gzip (`239.55 kB` raw)
  - Initial Public CSS: `~10.5 kB` gzip (inline Tailwind + entry/page CSS)
  - Active Self-Hosted Font (`Poppins` 2–3 weights used): `~22 kB`
  - Public Avatar + Icons (WebP/JPEG via Storage or external URL): `~45 kB`
  - **Total cold visit transfer**: `~185 kB` (`~0.18 MB`); returning visitors with browser cache: `~20 kB` HTML only. Blended assumption (70% cold / 30% warm): **`~135 kB` (`0.135 MB`) / page view**.
- **Vercel ISR (`expiration: 60`, `allowQuery: []`)**:
  - Maximum possible background/miss regenerations if traffic is continuous 24/7: `43,200` minutes/month (realistic bursty traffic hits far fewer unique 60-second windows).
  - Assumed unique active 60-second windows / month: `90` (at 100 views), `750` (at 1k views), `4,500` (at 10k views), `12,000` (at 50k views).
  - Each ISR miss = `1` Vercel Function invocation + `1` Supabase PostgREST request (`~3–6 kB` JSON payload without base64 images).
- **Supabase Keep-Alive**: `~60` requests/month (`2/day`, `<0.1 MB` total egress).
- **CMS Usage (owner)**: `~30` CMS sessions/month (`~150` DB/auth requests, `<2 MB` egress).
- **Current Free-Tier Reference Ceilings** *(subject to vendor plan updates — verify on Vercel/Supabase pricing pages before scaling)*:
  - Vercel Hobby: `100 GB` Fast Data Transfer, `1,000,000` Function Invocations, `10,000,000` Edge Requests, `100 GB-hrs` Function Duration / month.
  - Supabase Free: `5 GB` Cached + `5 GB` Uncached Egress (or `5 GB` Database/Storage Egress per current dashboard metering), `500 MB` Database size, `1 GB` File Storage.

### Projected Monthly Usage by Visitor Tier

| Monthly Visitors (Page Views) | Vercel Edge Bandwidth (Est.) | Vercel Function Invocations (ISR Misses + CMS) | Supabase PostgREST / Auth Requests (Est.) | Supabase DB Egress (Storage-hosted media) | Supabase Storage Egress (if avatar/logos in `muffyn-media`) | Free-Tier Headroom |
|---:|---:|---:|---:|---:|---:|---|
| **100** | `~14 MB` | `~90` | `~300` | `< 3 MB` | `~3.2 MB` | **>99% headroom** |
| **1,000** | `~135 MB` | `~750` | `~960` | `< 7 MB` | `~32 MB` | **>98% headroom** |
| **10,000** | `~1.35 GB` | `~4,500` | `~4,710` | `~27 MB` | `~315 MB` | **Comfortable (<10% of limits)** |
| **50,000** | `~6.75 GB` | `~12,000` | `~12,210` | `~70 MB` | `~1.58 GB` | **Safe** (~6.8% Vercel FDT, ~32% Supabase Storage egress) |

> **Important Base64 Warning**: If a `~300 kB` base64 avatar remains stored directly in `profiles.avatar_url` instead of Supabase Storage, every ISR miss adds `~300 kB` to DB egress and embeds `~300 kB` into SSR HTML (increasing 50k-visitor Vercel transfer from `~6.75 GB` to `~21 GB` and Supabase DB egress from `~70 MB` to `~3.6 GB`). Enabling `muffyn-media` Storage (`NUXT_PUBLIC_SUPABASE_STORAGE_BUCKET=muffyn-media`) is strongly recommended before high-traffic launch.

---

## 7. Remaining Limitations & Production Verification Checklist

### Verified Locally (Completed)
- `npm run lint`, `npm run typecheck`, `npm run build`, `npm run generate`, and `git diff --check` all pass with exit code `0`.
- Verified via local Node SSR fixture against `.output/server/index.mjs`:
  - `GET /` renders full SSR HTML (profile, active links, SEO title/description, active font `@font-face`), excludes inactive links, excludes `owner_user_id`, strips unreferenced custom logos, omits `@supabase/supabase-js` & `ElectricBorder` from initial `modulepreload`, and makes exactly `1` embedded PostgREST request.
  - `GET /api/public-profile` returns `Cache-Control: public, s-maxage=60, stale-while-revalidate=300` on HTTP `200`, and `503` + `Cache-Control: no-store` when unconfigured.
  - `GET /th3w3b4dm1n` returns `Cache-Control: private, no-store, no-cache, must-revalidate` and `X-Robots-Tag: noindex, nofollow`.
  - `GET /fonts/poppins/poppins-latin-400.woff2` returns `Cache-Control: public, max-age=31536000, immutable`.
  - `POST /api/revalidate` rejects unauthenticated requests with HTTP `401`.

### Phase 2.3 SSR HTML & Payload Refinements

Measured locally against `.output/server/index.mjs` before and after Phase 2.3 optimizations:

- **Externalized SSR Stylesheets (`nuxt.config.ts` `features.inlineStyles: false`)**: Stopped Nuxt from inlining ~58.3 KB of global CSS (`globals.css`, Tailwind, and all 6 themes) across 8 `<style>` tags in every SSR `<head>`, serving immutable CDN-cached `/_nuxt/*.css` stylesheets instead. Total measured SSR HTML dropped from **`66,491 B`** (`66.5 kB`) to **`9,152 B`** (`9.15 kB`, **`-86.2%`**), and `.output` total build size is **`3.69 MB`** (`860 kB` gzip).
- **Public Payload Deduplication (`server/utils/publicProfile.ts`)**: Stripped duplicated promoted metadata keys (`meta_title`, `meta_description`, `social_*`, `twitter_username`, `favicon_url`, `font_family`, `liquid_glass`, `clean_light_layout`, `custom_logos`) from `profile.socials`, trimmed unused `liquidGlass.samples` when `active_theme !== 'fluent'` and no custom wallpaper is configured, and added `AbortSignal.timeout(8000)` on upstream Supabase REST fetches.

### Pending Manual Production Steps & Telemetry (Not Yet Verified)
1. Apply [docs/migrations/phase-0.2-single-owner.sql](migrations/phase-0.2-single-owner.sql) and then [docs/migrations/phase-1.8-performance-and-storage.sql](migrations/phase-1.8-performance-and-storage.sql) in the Supabase SQL Editor.
2. *(Recommended)* Create public bucket `muffyn-media` in Supabase Storage (set max file size to `5 MB` if enabling custom Liquid Glass wallpapers under `wallpapers/`), apply the Storage RLS policy template in `phase-1.8-performance-and-storage.sql`, and set `NUXT_PUBLIC_SUPABASE_STORAGE_BUCKET=muffyn-media` in Vercel. *(Note: Live production Supabase Storage wallpaper upload has not yet been tested without remote credentials.)*
3. *(Optional)* Generate a 32+ character random token for `NUXT_ISR_BYPASS_TOKEN` (Server-only env var in Vercel — do not prefix with `NUXT_PUBLIC_`) to enable instant on-demand ISR revalidation on CMS save.
4. Set Vercel Function Region to match the Supabase project region.
5. Configure GitHub Actions secrets (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`) for `.github/workflows/supabase-keep-alive.yml`.
6. After production deployment, verify live `x-vercel-cache` (`HIT` / `STALE`), Lighthouse / Core Web Vitals, `EXPLAIN ANALYZE` on the new partial index, and browser visual QA across all 6 public themes and CMS light/dark modes (local Chrome DevTools MCP remains blocked in this environment).
