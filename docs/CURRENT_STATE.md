# Current State Handoff (`CURRENT_STATE.md`)

**Dusty Red CMS** — Fixed light and dark palettes in [tokens.css](../assets/css/cms/tokens.css) supersede earlier CMS accent synchronization. The profile accent continues to drive public themes and their previews.

**CMS visual update** — Login, dashboard, profile and socials, link list and editor, General, Themes and Logo now share a Midone-inspired presentation. See [design notes](../DESIGN.md). Public theme rendering, authentication, storage and publishing contracts are unchanged.

**Midone local QA** — Chrome screenshots cover all seven views in both modes at 1440×960 and 390×844. Local checks covered dialogs, menus, avatar cropping, icon selection, Liquid Glass wallpaper and blur, accent, Save/reload and Discard. Lint, typecheck, build, generate and Git whitespace checks passed. Nitro treated `cache-driver.js` as external during generation and completed six routes. Production storage was not tested.

**Phase**: Phase 2.7 — Searchable Icon Library & Popup Selector (**Implemented & Verified Locally**)

140 bundled WebP icons under `public/icons/` (`social/`: 72, `general/`: 30, `variants/`: 38) with automatic manifest generation (`scripts/generate-icon-manifest.mjs`, `26.52 KB` `public/icons/manifest.json`), client-side smart search with aliases/color synonyms/typo tolerance (`lib/iconSearch.ts`), reusable teleported `IconPicker` popup across Social Links, Links Manager, and Logo dialog (`components/admin/ui/IconPicker.vue`), plus CMS overrides and persisted `deleted_logo_ids`. Previously completed: Phase 2.6 Soft Bento & Midnight Bento redesign, SVG favicon sanitization, Phase 2.3 `AdminImageCropper` & externalized SSR CSS, Phase 2.4 per-link PDF upload (`cv-rafi-DDMMYYYY.pdf`) with `/file/[filename]` viewer, and Phase 2.5 editable Logo registry + save animation. See [Theme system](THEME_SYSTEM.md).

**Validation Status (Phase 2.3)**:
- **Independently verified in this session**: `npm run lint` (0 errors/warnings), `npm run typecheck` (0 errors), `npm run build` (`3.69 MB` / `860 kB` gzip), `npm run generate`, `git diff --check`, and local Node SSR fixture against `.output/server/index.mjs` (SSR HTML reduced from `66,491 B` to `9,152 B` by externalizing `58.3 kB` inline CSS via `features.inlineStyles: false`, 21 unique meta tags with 0 duplicates, conditional `twitter:site`, accurate custom `og:image` width/height/type, `data:` URI exclusion, and stripped redundant `socials` keys).
- **Previously reported by interrupted agent (not re-verified in a live browser during this continuation)**: Chrome emulation across 8 responsive widths (`320px–1920px`), 3000×1800 PNG downscale to 2560×1536, invalid image rejection, Discard/Save/reload wallpaper persistence, and 320px Settings panel overflow check. Live Chrome DevTools MCP could not connect in this session (`ENOENT` on `DevToolsActivePort`).
- **Supabase & Vercel Infrastructure (Completed in Live Environment)**: Supabase project `muffyn_space` (`pixforxjddbrotqjgflq`, `ap-southeast-1`) initialized via ordered migrations (`supabase_setup.sql`, `phase-0.2-single-owner.sql`, `phase-1.8-performance-and-storage.sql`), public `muffyn-media` Storage bucket (`5 MB`, Storage RLS) configured, single owner provisioned (`owner_user_id`), public signup disabled, GitHub Actions keep-alive secrets verified (`workflow_dispatch` success), and Vercel production (`muffyn-space`, `sin1` region, `https://docs.muffyn.web.id/`) deployed at `d1214e7`.

---

## 1. Snapshot Baseline

- **Repository Root**: `muffyn_space/` (reconciled Phase 0 baseline on `main` branch)
- **Git Status**: Git repository active (`main` branch, `origin` remote configured; prior HEAD `4b6fab4` preserved).
- **Environment**: Windows, Node.js `v26.13.1`, npm `11.20.0` (`npm.cmd` required under Restricted PowerShell execution policy). No `.env` file present.
- **Stack**: Nuxt `3.21.11`, Vue `3.5.47`, TypeScript `5.9.3`, Tailwind CSS `3.4.19` (via PostCSS), `@supabase/supabase-js` `2.120.1`.

## 2. Working vs Failing Validation

| Check | Status | Notes |
|---|---|---|
| `npm ci` | **PASS** *(repaired in Phase 0.1)* | Lockfile resynchronized (`@emnapi/runtime` optional/peer resolution fixed); `npm ci` now installs reproducibly and triggers `postinstall: nuxt prepare`. |
| `npm run lint` | **PASS** *(fixed in Phase 0.1)* | ESLint 9 flat config (`eslint.config.mjs`) with `eslint-plugin-vue` + `typescript-eslint`; 0 errors, 0 warnings across `.ts`/`.vue`/`.js`/`.mjs`. |
| `npm run typecheck` | **PASS** *(fixed in Phase 0.1)* | `nuxt typecheck` via `vue-tsc` validates `.ts` and `.vue` SFCs with 0 errors. |
| Automated tests | **NONE (by design)** | Kept lightweight per owner's minimal dependency policy (no Playwright/Vitest/Jest added). |
| `npm run build` | **PASS** | Nitro `node-server` build succeeds (`.output` `3.72 MB` / `870 kB` gzip; `pages/index.vue` `28.16 kB` / `9.74 kB` gzip; lazy `GlassEditor` `7.99 kB` / `3.59 kB` gzip; dynamic `wallpaperStore` `0.57 kB`). |
| `npm run generate` | **PASS (with caveats)** | Static build succeeds; `/th3w3b4dm1n/**` now renders as an SPA shell (`ssr: false`) without the stale meta-refresh redirect; 1 Nitro `cache-driver.js` warning remains. |
| `npm run dev` | **PASS** | Vite + Nitro dev server starts on `http://localhost:3000/`. |
| Browser runtime QA | **BLOCKED** | Chrome DevTools MCP could not connect (`ENOENT` on `DevToolsActivePort`). Visual layout, console errors, hydration, and interactive runtime flows remain unverified in a live browser. |

## 3. Summary of Working Functionality (Verified by Code Inspection)

- Public page (`/`) renders full SSR HTML (`ProfileHeader`, active `LinkCard` list, `ProfileFooter`, `ThemeToggle`, SEO `<title>`/`<meta>`, `[data-theme]`, active `@font-face`) via `useAsyncData` -> `/api/public-profile` in production (Vercel ISR `60s`, `allowQuery: []`, 0 client DB requests, 0 Realtime WebSockets, `@supabase/supabase-js` excluded from public bundle) and `data/mockData.json` + `localStorage` in isolated local dev mode across all 6 CSS themes.
- **Performance & Resource Optimization (Phase 1.8)**: Anonymous single-query embedded PostgREST public loader (`server/utils/publicProfile.ts`), unreferenced custom logo pruning, fail-closed production errors (`no-store`), optional owner-authenticated `POST /api/revalidate`, private `no-store` + `noindex, nofollow` headers on `/th3w3b4dm1n/**`, immutable `1y` caching on `/fonts/**`, deduplicated `verifySession()`, concurrent explicit-column CMS reads + `useState` cache, diffed/batched `saveCmsData()`, opt-in Supabase Storage upload (`lib/supabaseMedia.ts`), lazy-loaded `ElectricBorder` / `AvatarUploader` / `MasterLogoDialog`, offscreen/hidden-tab/reduced-motion `ElectricBorder` throttling, removed render-blocking Google Fonts `@import` & unused `Syne`, `.vercelignore`, and additive SQL migration [docs/migrations/phase-1.8-performance-and-storage.sql](migrations/phase-1.8-performance-and-storage.sql). See [PERFORMANCE_OPTIMIZATION.md](PERFORMANCE_OPTIMIZATION.md).
- **Global Accent Color System (Phase 1.9 Revised)**: Centralized `lib/accentColor.ts` (`DEFAULT_ACCENT_COLOR = '#63B7B7'`, WCAG 2.2 AA contrast derivation for `--accent-*` tokens) driving CMS Light/Dark modes, `/th3w3b4dm1n/login` (safe `localStorage` cache), all 6 Appearance theme preview cards, and all 6 public themes (with SSR head injection and Electric canvas animations still exclusive to `electric`). Configured via the two-column `Typography & accent` section in `Settings -> Appearance` (native color picker + editable HEX + Reset); maps canonically to `profile.accentColor` while reusing existing physical DB column `profiles.electric_accent_color` without schema migration.
- **CMS Global Layout Lock (Hotfix `b8a3b5f`)**: `html.cms-app-html` / `body.cms-app-body` / `#__nuxt` lock document scroll cleanly while `CmsMain` is mounted so `.cms-main-content` is the single primary scroll container and `.cms-save-bar` stays flush at the viewport bottom.
- Admin login (`/th3w3b4dm1n/login`) and route middleware (`middleware/auth.ts`) protect `/th3w3b4dm1n` at client/SSR route check level.
- **Admin CMS (`/th3w3b4dm1n`) & Custom Error Page (`error.vue`)**: Refined through Phase 1.7 with an Atlassian-inspired light/dark pastel token system (`assets/css/cms/`, `composables/useCmsTheme.ts`, persisted in `muffyn-cms-theme`), self-hosted Poppins (`300`/`400`/`500`/`600`), locked `100dvh` grid shell (`.cms-shell` / `.cms-workspace` with persistent `240px` desktop sidebar, `60px` header, scrollable `<main>`, and persistent global bottom `Save changes` bar), full-width Profile inputs, equal 50:50 Dashboard cards, compact dynamic Social links inline rows (max 4), consolidated `Settings` with `General`, `Appearance` (6 themes + Electric accent + public `Font family` selector across 5 Latin WOFF2 fonts + `default`), and `Master Logo` (single unified registry `lib/logoRegistry.ts` across Social links, Links Manager, `ProfileHeader`, and `LinkCard`, 8 built-in protected icons, `Used by` distribution counter, reference-safe deletion guard, legacy inline image deduplication), compact single-open accordion Links manager (`No icon` `'none'` option + contextual link to Master Logo without discarding drafts), and a minimal pastel 404 page (`error.vue`).
- **Installed AI Skills (Phase 0.3)**: 7 skills configured in `.agents/skills/` (`.claude/skills/` junctions, `skills-lock.json`); `tailwind-patterns` is not yet installed. See [SKILL_WORKFLOW.md](SKILL_WORKFLOW.md) for task-specific skill selection and Nuxt 3 / Tailwind 3 compatibility rules.

## 4. Remaining Deployment Prerequisites (Before Public Launch)

1. **Resolved in Application Code (Phase 0.2)**: Removed production `admin`/`admin` demo bypass, removed fake `btoa` client JWT tokens, removed `UserManager` / `cms_users` client auto-promotion, isolated local dev mode (`import.meta.dev`), enforced `NUXT_PUBLIC_OWNER_USER_ID` check, and added URL/image validation.
2. **Pending Remote Action — Apply SQL Migrations & RLS**: Execute [docs/migrations/phase-0.2-single-owner.sql](migrations/phase-0.2-single-owner.sql) followed by [docs/migrations/phase-1.8-performance-and-storage.sql](migrations/phase-1.8-performance-and-storage.sql) on the target Supabase project (prepared locally only; not applied or verified remotely).
3. **Pending Remote Action — Provision Single Owner Account & Optional Storage/ISR**: Create the single owner Auth user in Supabase Dashboard, disable public signups, assign `owner_user_id` on `profiles`, configure `NUXT_PUBLIC_OWNER_USER_ID` (and optionally `NUXT_PUBLIC_SUPABASE_STORAGE_BUCKET=muffyn-media` + server-only `NUXT_ISR_BYPASS_TOKEN`) in Vercel, and align Vercel Function Region with the Supabase project region.
4. **Supabase Keep Alive (Phase 0.4)**: [.github/workflows/supabase-keep-alive.yml](.github/workflows/supabase-keep-alive.yml) is **implemented locally**; GitHub repository secrets (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`) are **pending owner configuration**, and remote workflow execution is **pending verification** after push to `main`.

## 5. High-Priority Functional & UI Bugs Found

- *(Resolved in Phase 0.2)* Local mode now filters `is_active !== false` links, preserves intentionally empty link lists, removes `UserManager` multi-user workflow, validates URLs/uploads, and configures `routeRules: { '/th3w3b4dm1n/**': { ssr: false } }`.
- *(Resolved in Phase 2.1)* `ProfileFooter/index.vue` now renders the unified global copyright `© 2026 Rafi Ramadhan` across all 6 public themes without profile-name dependency or `uppercase` transform; `ThemeToggle/index.vue` replaced its Teleported backdrop with a document `pointerdown` outside-click listener; `FrontendMain/index.vue` + `useProfileData.ts` now scope `user-theme` overrides via `user-theme-base` and automatically invalidate outdated visitor overrides whenever the published CMS theme changes.

## 6. Pending Owner Decisions

See [DECISIONS.md](DECISIONS.md) for the full decision register requiring owner input (naming consolidation, hosting mode SSR vs static, single-profile vs multi-profile DB model, authentication strategy, theme customization direction, and dependency cleanup).
