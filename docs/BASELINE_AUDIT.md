# Baseline Audit Report (`BASELINE_AUDIT.md`)

> Consolidated Phase 0 technical audit covering validation baseline, Performance, SEO, Accessibility (WCAG 2.2 AA), Dependency/Configuration hygiene, and prioritized findings (`P0`–`P3`).

---

## 1. Validation & Environment Baseline

| Check | Result (Pre-Cleanup) | Classification | Evidence / Notes |
|---|---|---|---|
| Git repository | Reconciled | Environment state | Absent during initial audit copy; reconciled into Git repository (`main`, prior HEAD `4b6fab4`) at Phase 0 finalization. |
| Node / npm | `v26.13.1` / `11.20.0` | Environment state | PowerShell blocks `npm.ps1`; `npm.cmd` works. |
| `npm ci` | **FAIL** (`EUSAGE`) | Dependency / lockfile issue | `Missing: @emnapi/runtime@1.11.3 from lock file` (peer of optional `@napi-rs/wasm-runtime@1.1.6`). |
| `npm install --package-lock=false` | **PASS** (25s) | Workaround verified | Installed 797 packages, 19 vulnerabilities (18 moderate, 1 high), lockfile SHA256 unchanged. |
| `npm run lint` | **FAIL** (exit 2) | Missing configuration | ESLint `9.39.5` cannot find `eslint.config.(js|mjs|cjs)`. |
| `npx tsc --noEmit` | **PASS** (partial) | Tooling limitation | Exits 0, checks `.ts` files only; ignores `.vue` SFCs. |
| `npx nuxi typecheck` | **FAIL** (exit 1) | Missing devDependency | `vue-tsc` is not installed (`CI=1`). |
| Unit / E2E tests | **NOT CONFIGURED** | Pre-existing gap | No `test` script, runner, or test files exist. |
| `npm run build` | **PASS** (12.2s) | Verified | Nitro `node-server` output: `3.57 MB` (`835 kB` gzip). |
| `npm run generate` | **PASS** (8.3s) | Verified with caveat | Prerendered 7 routes; emits Nitro `cache-driver.js` external warning; `/th3w3b4dm1n/index.html` emits static meta-refresh redirect to `/th3w3b4dm1n/login`. |
| `npm run dev` | **PASS** | Verified | Vite + Nitro dev server starts on `http://localhost:3000/`. |
| Browser runtime QA | **BLOCKED** | Environment limitation | Chrome DevTools MCP failed (`ENOENT` on `DevToolsActivePort`). Live DOM, hydration, and interactive runtime checks remain unverified in browser. |

---

## 2. Prioritized Findings Register

| ID | Category | Priority | Affected Files | Evidence | User Impact | Recommended Resolution | Complexity | Dependencies | Phase | Verification |
|---|---|---|---|---|---|---|---|---|---|---|
| AUD-01 | Security | **P0** | `components/views/CmsLogin/index.vue` | Hardcoded `admin`/`admin` bypass + Autofill button compiled into all builds. | Full public CMS compromise if deployed. | Remove bypass from prod; gate demo mode strictly behind `import.meta.dev` or opt-in non-prod build. | Low | Auth strategy (OPEN-04) | Phase 1 | Static code |
| AUD-02 | Security | **P0** | `CmsLogin/index.vue`, `middleware/auth.ts`, `CmsMain/index.vue` | Fake `btoa` JWT signature (`antigravity-secret`); middleware checks `exp` without verifying signature. | Anyone can forge a 3-segment cookie and enter `/th3w3b4dm1n`. | Validate sessions server-side or via Supabase Auth SDK (`getUser()`). | Medium | Auth strategy (OPEN-04) | Phase 1 | Static code |
| AUD-03 | Database / Security | **P0** | `docs/schema.sql`, `docs/supabase_setup.sql` | `schema.sql` grants `FOR ALL USING (true)` publicly; `supabase_setup.sql` grants `FOR ALL TO authenticated USING (true)`. | Unauthenticated or arbitrary authenticated users can modify/delete `profiles`, `links`, `cms_users`. | Enforce strict owner/admin RLS policies verified via `auth.uid()` and server-checked roles. | Medium | DB reconciliation (OPEN-05) | Phase 1 | Static SQL |
| AUD-04 | Database / Contract | **P0** | `CmsMain/index.vue`, `FrontendMain/index.vue`, `docs/*.sql` | App writes/reads `profiles.electric_accent_color`, missing from both SQL files. | Supabase saves fail if column is absent on remote table. | Reconcile canonical SQL schema to include `electric_accent_color` (and explicit SEO/favicon columns). | Low | Remote DB check | Phase 1 | Static code/SQL |
| AUD-05 | Security | **P0** | `CmsMain/index.vue`, `UserManager/index.vue` | `CmsMain` inserts first user as `Super Admin` from client; RBAC enforced only via `v-if` UI hiding. | Unauthorized users can escalate privileges if RLS permits writes. | Remove client auto-promotion; enforce roles via DB/RLS or server route. | Medium | AUD-03 | Phase 1 | Static code |
| AUD-06 | SEO / SSR | **P1** | `FrontendMain/index.vue`, `.output/public/index.html` | `v-if="!mounted \|\| loading"` outputs spinner HTML and `<title>Personal Space</title>` on SSR/prerender; `/favicon.ico` missing. | Crawlers & previews miss profile metadata/links; visible spinner flash and 404 favicon request. | Fetch public data with `useAsyncData` on SSR; ship fallback icon or omit broken `/favicon.ico`. | Medium | Data layer refactor | Phase 2 | Verified in `.output/public/index.html` |
| AUD-07 | CMS / Data Loss | **P1** | `FrontendMain/index.vue`, `CmsMain/index.vue` | Local mode (`L175`) doesn't filter `is_active === false` links; `user-theme` overrides CMS `active_theme`; `CmsMain` deletes/inserts links sequentially without transaction. | Unpublished links appear publicly in local mode; CMS theme changes seem ignored; partial save errors risk data inconsistency. | Filter `is_active !== false` locally; fix theme priority; batch/transactional saves via RPC or atomic upsert. | Medium | Contract decisions | Phase 2 | Static code |
| AUD-08 | Architecture / Types | **P1** | `CmsMain/index.vue` (1,066 lines), `ProfileEditor/index.vue`, `SettingsEditor/index.vue` | `CmsMain` & `ProfileEditor` omitted `'electric'` from `Theme` union; interfaces duplicated across 6+ files with conflicts. | TypeScript errors hidden without `vue-tsc`; drift between editor and public views. | **Partially resolved (Phase 0.1)**: Shared `types/cms.ts` (`ThemeId`, `ProfileData`, `LinkItem`, `CmsUser`) added and `vue-tsc` passes; decomposing `CmsMain` deferred to Phase 2. | Medium | `vue-tsc` setup | Phase 0.1 / Phase 2 | `npm run typecheck` |
| AUD-09 | UI / Styling | **P1** | `ProfileHeader/index.vue`, `LinkEditorItem/index.vue`, `globals.css`, `tailwind.config.js` | Undefined `--accent-gradient`/`--accent-bg`/`--accent-text`; `LinkEditorItem` used `className`; `dark:` follows OS instead of `data-theme`. | Title pill & avatar glow unstyled; link title input unstyled; dark themes render light social buttons on light OS. | **Partially resolved (Phase 0.1)**: Fixed `LinkEditorItem` `className` -> `class`; CSS tokens & OS `dark:` remain for Phase 3. | Low | Theme tokens | Phase 0.1 / Phase 3 | Static code |
| AUD-10 | Build / Static Auth | **P1** | `middleware/auth.ts`, `.output/public/th3w3b4dm1n/index.html` | `nuxt generate` prerenders `/th3w3b4dm1n` without cookies, emitting static `<meta http-equiv="refresh" content="0; url=/th3w3b4dm1n/login">`. | Static deployment cannot open `/th3w3b4dm1n` directly. | Configure `routeRules: { '/th3w3b4dm1n/**': { ssr: false } }` or deploy SSR. | Low | Deployment model (OPEN-02) | Phase 1 | Verified in `.output/public/` |
| AUD-11 | Security / Validation | **P1** | `LinkCard`, `ProfileHeader`, `LinkEditorItem`, `SocialsEditor` | No URL protocol allowlist (`javascript:` possible); `SocialsEditor` has no file size/type limits; SVG uploads allowed via `image/*`. | Stored XSS / broken links or multi-MB payloads in DB/localStorage. | Restrict URLs to `https:`/`http:`/`mailto:`; validate MIME/size (`png`/`jpeg`/`webp`); reject raw SVG uploads or sanitize. | Medium | None | Phase 1 | Static code |
| AUD-12 | Tooling / CI | **P1** | `package.json`, `package-lock.json`, `eslint.config.mjs` | `npm ci` failed; `npm run lint` failed; `vue-tsc` missing; zero tests. | Couldn't validate code quality or Vue types automatically. | **Resolved (Phase 0.1)**: Added `eslint.config.mjs`, `vue-tsc`, `npm run typecheck`, `npm run validate`, and repaired `package-lock.json` (`npm ci` passes). Automated test suite omitted per minimal dependency policy. | Low–Med | Owner approval | Phase 0.1 | `npm ci`, `npm run validate` |
| AUD-13 | Performance | **P2** | `ElectricBorder/index.vue`, `AvatarUploader/index.vue`, `ProfileEditor`, `SettingsEditor` | `ElectricBorder` runs 6+ simultaneous 60fps canvas loops (10-octave noise) without `prefers-reduced-motion` or visibility pause; base64 1024×1024 JPEG avatars stored in DB/localStorage. | High CPU/battery drain on `electric` theme; multi-hundred-KB JSON payloads in DB and `localStorage` quota pressure. | Respect `prefers-reduced-motion`, throttle/pause offscreen canvases; migrate uploads to Supabase Storage or smaller dimensions. | Medium | Storage decision (OPEN-06) | Phase 3 | Static code |
| AUD-14 | Accessibility | **P2** | `ProfileHeader`, `ThemeToggle`, `LinksManager`, modals | Social `aria-label` outputs `"card1"`; `LinkCard` skips `<h2>` (`<h1>` -> `<h3>`); drag-drop reorder is mouse-only; modals lack focus trap/ESC/`role="dialog"`. | Screen-reader and keyboard/touch users cannot identify social links, reorder links, or trap modal focus. | Add platform labels, fix heading levels (`<h2>`), add up/down reorder buttons, implement accessible dialog/menu ARIA + focus handling. | Medium | None | Phase 3 | Static code |
| AUD-15 | Dependencies | **P2** | `package.json`, `nuxt.config.ts` | `@nuxtjs/supabase`, `@nuxtjs/tailwindcss`, and `vite` direct entries were unused/shadowed. | Extra npm audit advisories, unused transitive deps, slower installs. | **Resolved (Phase 0.1)**: Removed `@nuxtjs/supabase`, `@nuxtjs/tailwindcss`, and `vite`; reduced `npm audit --omit=dev` to 0 vulnerabilities. | Low | OPEN-08 | Phase 0.1 | `npm audit --omit=dev` |
| AUD-16 | Typography / CSS | **P2** | `assets/css/globals.css`, `ProfileHeader`, `LinkCard`, `ThemeToggle` | `Inter` declared but not imported; `Syne` imported but unused; Tailwind `font-sans` overrides `--font-family-body` (`Outfit`); `animate-fadeIn` undefined. | Wrong font rendered in `fluent`/`electric`/`clean-light`; unused font download (`Syne`); broken fade-in animation class. | Align `@import` fonts with active CSS tokens and remove conflicting `font-sans` classes. | Low | Theme audit | Phase 3 | Static code |
| AUD-17 | Privacy / Hardcoding | **P2** | `README.md` (pre-cleanup), `ProfileFooter`, `CmsMain`, `lib/supabase.ts` | Legacy `README.md` contained an example Supabase project ref; `ProfileFooter` hardcodes `RAFIESTER`; `CmsMain` hardcodes `WIB` fallback & `"Administrator"`/`"Super User"`; `lib/supabase.ts` logs config diagnostics. | Brand mismatch, misleading UI labels, unnecessary console output. | Cleaned `README.md` in Phase 0; parameterize footer/sidebar and remove verbose prod logs later. | Low | OPEN-01 | Phase 2 | Static code |
| AUD-18 | Code Hygiene | **P3** | `SocialsEditor`, `CmsLogin`, `ProfileHeader`, `ThemeToggle`, `FrontendMain` | Unused imports/vars (`ref` in `SocialsEditor`, `getCookie` in `CmsLogin`, `isDark` in `ProfileHeader`, `name` prop in `ProfileFooter`, dead `'cms-settings'` listener). | Minor clutter and potential lint warnings once ESLint is configured. | Clean up unused symbols when fixing ESLint config. | Low | AUD-12 | Phase 2 | Static code |

---

## 3. Performance Audit Summary

- **SSR & Hydration**: `FrontendMain/index.vue` gates rendering with `v-if="!mounted || loading"` and defers all reads to `onMounted()`. Consequently, SSR emits an empty loading spinner, increasing perceived TTI/LCP and causing theme flash (`bg-[#f8fafc]` before `data-theme` applies).
- **Client Bundle Composition**: `.output/public/_nuxt/` contains two primary JS chunks (`~230 kB` and `~194 kB` uncompressed, likely `@supabase/supabase-js` + Vue/Nuxt runtime) plus `~88.5 kB` CMS chunk; CSS is well-contained (`~49 kB` uncompressed / `~9.2 kB` gzipped).
- **CSS Duplication & Layout**: `AvatarUploader` and `SettingsEditor` each re-embed inline delete modals; `globals.css` uses `background-attachment: fixed` on `body` (known mobile GPU repaint bottleneck, especially with `backdrop-filter: blur(16px)` in `fluent`).
- **Canvas Overhead**: Each `ElectricBorder` runs its own `requestAnimationFrame` loop computing `octavedNoise(..., 10 octaves)` across `~perimeter/2` points every frame for both `ProfileHeader` and every `LinkCard`. `ResizeObserver` and `requestAnimationFrame` are cleaned up in `onBeforeUnmount`, though `watch()` schedules `requestAnimationFrame(() => setupCanvas())` asynchronously without checking unmount state.
- **Image Bloat**: `AvatarUploader` outputs `1024×1024` JPEG base64 Data URIs directly into `profiles.avatar_url` and `socials.favicon_url`, inflating JSON payloads and risking `localStorage` quota exhaustion (~5MB browser limit) alongside unvalidated uploads in `SocialsEditor`.

---

## 4. SEO Audit Summary

- **Pre-Hydration Metadata (`.output/public/index.html`)**: Emits `<title>Personal Space</title>`, `<meta name="description" content="Personal links and portfolio.">`, and `<link rel="icon" type="image/x-icon" href="/favicon.ico">` (a missing asset). Custom `meta_title`, `meta_description`, `faviconUrl`, and all profile/link content only appear client-side after `onMounted()`.
- **Missing SEO Features**: No Open Graph (`og:*`) or Twitter Card meta tags, no `<link rel="canonical">`, no `sitemap.xml` / `robots.txt`, and no `<meta name="robots" content="noindex, nofollow">` on `/th3w3b4dm1n` or `/th3w3b4dm1n/login`.
- **Semantic Structure**: `FrontendMain` uses `<main>`, `<section>`, `<footer>`, `<h1>` (display name), then jumps directly to `<h3>` inside `LinkCard` (skipping `<h2>`).

---

## 5. Accessibility Audit Summary (WCAG 2.2 AA Review)

- **Headings (SC 1.3.1)**: Skipped heading level (`<h1>` in `ProfileHeader` -> `<h3>` in `LinkCard`).
- **Accessible Names (SC 4.1.2)**: `ProfileHeader` social links have `aria-label="Alex Rivera's card1"` (`cardKey` instead of platform name); `SocialsEditor` upload preview has missing `alt`; `ProfileEditor` View modal close button lacks `aria-label`.
- **Keyboard & Reordering (SC 2.1.1, 2.5.7)**: `LinksManager` drag-and-drop uses HTML5 `draggable` mouse events only—no keyboard up/down move buttons and poor touch support.
- **Dialogs & Popovers (SC 2.4.3, 4.1.2)**: Custom modals (`CmsMain`, `ProfileEditor`, `SettingsEditor`, `UserManager`, `AvatarUploader`) and `ThemeToggle` menu lack `role="dialog"` / `aria-modal="true"`, `Escape` handling, focus trapping, and focus restoration.
- **Reduced Motion (SC 2.3.3)**: `ElectricBorder` runs intense flashing/jittering canvas animation without honoring `@media (prefers-reduced-motion: reduce)`.
- **Contrast & Text Size (SC 1.4.3, 1.4.4)**: Multiple CMS labels use `text-white/20` and `text-white/25` on `#1e1d23` (very low contrast ratio) and `text-[9px]` / `text-[10px]` micro-labels. `ProfileHeader` subtitle pill relies on undefined `--accent-bg` / `--accent-text`.
- **Touch Targets (SC 2.5.8)**: `ProfileHeader` social icons are `40×40px` (`w-10 h-10`), `UserManager` delete button (`p-1.5` around `16px` icon = `~28×28px`), and `LinkEditorItem` compact action buttons (`py-1 text-[9px]`) fall short of comfortable mobile targets (44×44px recommended).

---

## 6. Dependency & Configuration Audit Summary

- `nuxt.config.ts` directly configures PostCSS (`tailwindcss`, `autoprefixer`) and `css: ['~/assets/css/globals.css']`, leaving `@nuxtjs/supabase` and `@nuxtjs/tailwindcss` unused in `package.json`.
- `tailwind.config.js` lacks `darkMode: 'class'` (causing OS-dependent `dark:` bugs) and custom theme font/animation definitions (`animate-fadeIn`).
- `lib/supabase.ts` imports `@supabase/supabase-js` directly and checks `VITE_*` / `NEXT_PUBLIC_*` / `window.__ENV__` instead of Nuxt `runtimeConfig.public`.
- `eslint` (`^9`) lacks `eslint.config.*`; `vite` (`^6.2.0`) is shadowed by Nuxt `3.21.11`'s Vite `7.3.8`; `postcss` is used in `nuxt.config.ts` without an explicit `package.json` entry.
