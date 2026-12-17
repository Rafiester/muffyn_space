# Current State Handoff (`CURRENT_STATE.md`)

**Phase**: Phase 1.7 — Unified Master Logo Integration Across Social Links and Links Manager (**Implemented, Pending Visual Review & Commit**)
**Next Stage**: Owner visual inspection of the refined CMS (Phase 1.0–1.7 including unified Master Logo across Social links and Links Manager, `Used by` tracking & safe deletion guard, `No icon` option, public font selector, persistent bottom save bar, light/dark mode) & custom 404 page, optional Git commit, and owner-directed public website design exploration.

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
| `npm run generate` | **PASS (with caveats)** | Static build succeeds; `/th3w3b4dm1n/**` now renders as an SPA shell (`ssr: false`) without the stale meta-refresh redirect; 1 Nitro `cache-driver.js` warning remains. |
| `npm run dev` | **PASS** | Vite + Nitro dev server starts on `http://localhost:3000/`. |
| Browser runtime QA | **BLOCKED** | Chrome DevTools MCP could not connect (`ENOENT` on `DevToolsActivePort`). Visual layout, console errors, hydration, and interactive runtime flows remain unverified in a live browser. |

## 3. Summary of Working Functionality (Verified by Code Inspection)

- Public page (`/`) renders `ProfileHeader`, `LinkCard` list, `ProfileFooter`, and `ThemeToggle` across 6 CSS themes (`clean-light`, `pitch-dark`, `retro`, `fluent`, `solarized`, `electric`) from `data/mockData.json` + `localStorage` or Supabase.
- Admin login (`/th3w3b4dm1n/login`) and route middleware (`middleware/auth.ts`) protect `/th3w3b4dm1n` at client/SSR route check level.
- **Admin CMS (`/th3w3b4dm1n`) & Custom Error Page (`error.vue`)**: Refined through Phase 1.7 with an Atlassian-inspired light/dark pastel token system (`assets/css/cms/`, `composables/useCmsTheme.ts`, persisted in `muffyn-cms-theme`), self-hosted Poppins (`300`/`400`/`500`/`600`), locked `100dvh` grid shell (`.cms-shell` / `.cms-workspace` with persistent `240px` desktop sidebar, `60px` header, scrollable `<main>`, and persistent global bottom `Save changes` bar), full-width Profile inputs, equal 50:50 Dashboard cards, compact dynamic Social links inline rows (max 4), consolidated `Settings` with `General`, `Appearance` (6 themes + Electric accent + public `Font family` selector across 5 Latin WOFF2 fonts + `default`), and `Master Logo` (single unified registry `lib/logoRegistry.ts` across Social links, Links Manager, `ProfileHeader`, and `LinkCard`, 8 built-in protected icons, `Used by` distribution counter, reference-safe deletion guard, legacy inline image deduplication), compact single-open accordion Links manager (`No icon` `'none'` option + contextual link to Master Logo without discarding drafts), and a minimal pastel 404 page (`error.vue`).
- **Installed AI Skills (Phase 0.3)**: 7 skills configured in `.agents/skills/` (`.claude/skills/` junctions, `skills-lock.json`); `tailwind-patterns` is not yet installed. See [SKILL_WORKFLOW.md](SKILL_WORKFLOW.md) for task-specific skill selection and Nuxt 3 / Tailwind 3 compatibility rules.

## 4. Remaining Deployment Prerequisites (Before Public Launch)

1. **Resolved in Application Code (Phase 0.2)**: Removed production `admin`/`admin` demo bypass, removed fake `btoa` client JWT tokens, removed `UserManager` / `cms_users` client auto-promotion, isolated local dev mode (`import.meta.dev`), enforced `NUXT_PUBLIC_OWNER_USER_ID` check, and added URL/image validation.
2. **Pending Remote Action — Apply SQL Migration & RLS**: Execute [docs/migrations/phase-0.2-single-owner.sql](migrations/phase-0.2-single-owner.sql) on the target Supabase project (currently prepared locally only, not applied or tested remotely).
3. **Pending Remote Action — Provision Single Owner Account**: Create the single owner Auth user in Supabase Dashboard, disable public signups, assign `owner_user_id` on `profiles`, and configure `NUXT_PUBLIC_OWNER_USER_ID` in production environment variables.
4. **Supabase Keep Alive (Phase 0.4)**: [.github/workflows/supabase-keep-alive.yml](.github/workflows/supabase-keep-alive.yml) is **implemented locally**; GitHub repository secrets (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`) are **pending owner configuration**, and remote workflow execution is **pending verification** after push to `main`.

## 5. High-Priority Functional & UI Bugs Found

- *(Resolved in Phase 0.2)* Local mode now filters `is_active !== false` links, preserves intentionally empty link lists, removes `UserManager` multi-user workflow, validates URLs/uploads, and configures `routeRules: { '/th3w3b4dm1n/**': { ssr: false } }`.
- `FrontendMain/index.vue` (L185, L232): `localStorage.getItem('user-theme')` always overrides CMS `active_theme`.
- `components/profile/ProfileHeader/index.vue`: References undefined CSS vars (`--accent-gradient`, `--accent-bg`, `--accent-text`) and relies on OS-coupled Tailwind `dark:*` classes.
- `components/profile/ProfileFooter/index.vue`: Hardcodes `RAFIESTER` instead of reading `name` prop.
- **SSR & SEO Gap**: `FrontendMain` blocks rendering behind `v-if="!mounted || loading"` and loads data only in `onMounted()`, causing static/SSR HTML to output `<title>Personal Space</title>` and a loading spinner with no profile content or links, plus a broken `/favicon.ico` reference.

## 6. Pending Owner Decisions

See [DECISIONS.md](DECISIONS.md) for the full decision register requiring owner input (naming consolidation, hosting mode SSR vs static, single-profile vs multi-profile DB model, authentication strategy, theme customization direction, and dependency cleanup).
