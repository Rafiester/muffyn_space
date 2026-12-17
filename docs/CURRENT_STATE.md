# Current State Handoff (`CURRENT_STATE.md`)

**Phase**: Phase 0.1 — Development Foundation, Dependency Stabilization, ESLint & Vue Type Safety (**Complete**)
**Next Stage**: Awaiting owner review before Phase 0.2 (Authentication & Database Security).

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
| `npm run build` | **PASS** | Nitro `node-server` build succeeds (~12.2s pre-cleanup; verified post-cleanup). |
| `npm run generate` | **PASS (with caveats)** | Static build succeeds (~8.3s), emits 1 Nitro `cache-driver.js` warning, and prerenders `/th3w3b4dm1n/index.html` as a permanent `<meta http-equiv="refresh" content="0; url=/th3w3b4dm1n/login">` redirect. |
| `npm run dev` | **PASS** | Vite + Nitro dev server starts on `http://localhost:3000/`. |
| Browser runtime QA | **BLOCKED** | Chrome DevTools MCP could not connect (`ENOENT` on `DevToolsActivePort`). Visual layout, console errors, hydration, and interactive runtime flows remain unverified in a live browser. |

## 3. Summary of Working Functionality (Verified by Code Inspection)

- Public page (`/`) renders `ProfileHeader`, `LinkCard` list, `ProfileFooter`, and `ThemeToggle` across 6 CSS themes (`clean-light`, `pitch-dark`, `retro`, `fluent`, `solarized`, `electric`) from `data/mockData.json` + `localStorage` or Supabase.
- Admin login (`/th3w3b4dm1n/login`) and route middleware (`middleware/auth.ts`) protect `/th3w3b4dm1n` at client/SSR route check level.
- CMS dashboard (`/th3w3b4dm1n`) implements 5 tabs (`dashboard`, `about`, `home`, `settings`, `users`) with local persistence and Supabase CRUD code paths.

## 4. Critical Blockers Preventing Production Deployment

1. **P0 — Hardcoded Local Admin Bypass (`CmsLogin/index.vue`)**: `admin`/`admin` credentials + `"Autofill Demo Admin"` button are compiled unconditionally into production builds.
2. **P0 — Unverified Client JWT Auth (`CmsLogin`, `middleware/auth.ts`, `CmsMain`)**: Tokens are generated client-side with fake `btoa` signatures and never signature-verified on read; arbitrary 3-part dot tokens pass route middleware.
3. **P0 — Permissive Database RLS (`docs/schema.sql`, `docs/supabase_setup.sql`)**: `schema.sql` allows public `FOR ALL USING (true)`; `supabase_setup.sql` allows any authenticated user `FOR ALL USING (true)` on `profiles`, `links`, and `cms_users`.
4. **P0 — Schema/Code Mismatch (`profiles.electric_accent_color`)**: `CmsMain` writes `electric_accent_color` on every Supabase save, but neither SQL file defines this column.
5. **P0 — Client-Side Role Auto-Promotion (`CmsMain`)**: First user or any query seeing `count === 0` in `cms_users` self-inserts as `'Super Admin'`.

## 5. High-Priority Functional & UI Bugs Found

- *(Resolved in Phase 0.1)* `CmsMain/index.vue` & `ProfileEditor/index.vue` now share `ThemeId` (including `'electric'`) via `types/cms.ts`, and `LinkEditorItem/index.vue` L69 `className` was fixed to `class`.
- `FrontendMain/index.vue` (L175): Local mode does **not** filter out `is_active === false` links (unpublished links remain visible on `/` in local mode).
- `FrontendMain/index.vue` (L185, L232): `localStorage.getItem('user-theme')` always overrides CMS `active_theme`.
- `components/profile/ProfileHeader/index.vue`: References undefined CSS vars (`--accent-gradient`, `--accent-bg`, `--accent-text`) and relies on OS-coupled Tailwind `dark:*` classes.
- `components/profile/ProfileFooter/index.vue`: Hardcodes `RAFIESTER` instead of reading `name` prop.
- **SSR & SEO Gap**: `FrontendMain` blocks rendering behind `v-if="!mounted || loading"` and loads data only in `onMounted()`, causing static/SSR HTML to output `<title>Personal Space</title>` and a loading spinner with no profile content or links, plus a broken `/favicon.ico` reference.

## 6. Pending Owner Decisions

See [DECISIONS.md](DECISIONS.md) for the full decision register requiring owner input (naming consolidation, hosting mode SSR vs static, single-profile vs multi-profile DB model, authentication strategy, theme customization direction, and dependency cleanup).
