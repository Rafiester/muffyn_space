# Project Decisions Register (`DECISIONS.md`)

> Strictly separates **Confirmed Decisions** (established by project reality or explicit Phase 0 owner prompt) from **Pending Owner Decisions / Recommendations** (not yet approved). Never treat pending items as accepted decisions.

---

## 1. Confirmed Decisions (Authoritative)

| ID | Decision | Source / Evidence |
|---|---|---|
| DEC-01 | Product is **Muffyn Space**, a personal, free, self-owned link-in-bio platform (not multi-tenant SaaS, no subscriptions/billing). | Phase 0 Owner Brief (§1) |
| DEC-02 | Core stack is Nuxt 3 + Vue 3 + TypeScript + Tailwind CSS + Supabase JS + local mock/storage fallback. | Phase 0 Owner Brief (§3) & `package.json` |
| DEC-03 | Preserve public website, all 6 existing themes (`clean-light`, `pitch-dark`, `retro`, `fluent`, `solarized`, `electric`), CMS, local demo mode, and Supabase integration until explicit redesign/refactor instructions. | Phase 0 Owner Brief (§1–§2) |
| DEC-04 | Development is strictly owner-driven, component-by-component; future agents must not execute unsolicited redesigns, global renames, or scope expansion. | Phase 0 Owner Brief (§2, §16) |
| DEC-05 | Obsolete Next.js artifacts (`AGENTS.md` Next.js block, `public/{file,globe,next,vercel,window}.svg`, Next.js `.gitignore` entries) and verified unused Vue components (`DashboardHeader`, `DeleteModal`) are removed. | Phase 0 Cleanup (§14) |
| DEC-06 | `docs/AI.md`, `docs/schema.sql`, `docs/supabase_setup.sql`, `data/mockData.json`, and lockfile are preserved pending future phase reconciliation. | Phase 0 Cleanup (§14.3) |
| DEC-07 | **Minimal Dependency Policy**: Keep Muffyn Space lightweight (prefer native browser/Vue/Nuxt APIs; avoid Playwright/Vitest/heavy toolchains unless explicitly approved). Redundant `@nuxtjs/supabase`, `@nuxtjs/tailwindcss`, and `vite` direct entries removed in Phase 0.1; only `vue-tsc` and minimal ESLint 9 packages added. | Phase 0.1 Revised Owner Brief |
| DEC-08 | **Single-Profile & Single-Owner Architecture**: Exactly 1 profile (`NUXT_PUBLIC_PUBLIC_PROFILE_ID`) and 1 authorized Supabase Auth owner (`NUXT_PUBLIC_OWNER_USER_ID`); public signup and multi-user role management removed; `npm run dev` defaults to isolated local mode without Supabase. | Phase 0.2 Confirmed Owner Decisions |
| DEC-09 | **AI Skill Workflow & Conflict Precedence**: 7 project skills integrated in `.agents/skills/` (`tailwind-patterns` currently missing); agents use task-specific selection, progressive loading, and strict precedence (Owner -> Approved Decisions -> Nuxt 3/Tailwind 3/Minimal Deps -> `DESIGN.md` -> Skills) per `docs/SKILL_WORKFLOW.md`. | Phase 0.3 Owner Brief |

---

## 2. Pending Decisions Requiring Owner Input

| ID | Question / Topic | Options | Recommendation (Not Yet Approved) |
|---|---|---|---|
| OPEN-01 | **Canonical Project Naming** | Keep `muffytreen` in package/tokens vs standardize everything (`package.json`, footer, JWT issuer, docs) to **Muffyn Space** and owner's brand name (currently `RAFIESTER` in footer, `Alex Rivera` in mock data). | Standardize internal package/labels to `muffyn-space` and source footer name dynamically from profile (`profile.name` or CMS footer field). |
| OPEN-02 | **Deployment Model** | (A) Node/Vercel SSR (`nuxt build`) vs (B) Pure Static (`nuxt generate` + client fetch) vs (C) Hybrid `routeRules` (SSR public `/`, SPA `ssr: false` for `/th3w3b4dm1n/**`). | Option (C): SSR for `/` (fast FCP + real SEO/OG tags) and SPA mode (`ssr: false`) for `/th3w3b4dm1n/**` to eliminate static meta-refresh redirect bugs. |
| OPEN-03 | **Single-Profile vs Multi-Profile DB Scope** | **Resolved (DEC-08)**: Single personal profile (`a0eebc99-...`) and single `owner_user_id` column prepared in `phase-0.2-single-owner.sql`. | Run migration & provision owner UUID prior to deployment. |
| OPEN-04 | **Authentication & Local Demo Mode** | **Resolved (DEC-08)**: Demo auth gated strictly to `import.meta.dev && isLocalMode`; production uses Supabase Auth (`@supabase/supabase-js`) + `NUXT_PUBLIC_OWNER_USER_ID`. | Apply SQL RLS before deployment. |
| OPEN-05 | **Database Schema Reconciliation** | **Resolved locally (Phase 0.2)**: Non-destructive migration & restrictive RLS prepared in `docs/migrations/phase-0.2-single-owner.sql`. | Execute migration manually in Supabase SQL Editor when ready. |
| OPEN-06 | **Avatar / Favicon / Icon Storage** | Keep base64 Data URIs in DB columns vs migrate uploads to Supabase Storage (`avatars`, `icons` buckets) with client fallback for local mode. | Use Supabase Storage buckets when Supabase is active to avoid multi-MB base64 payloads inside JSON/PostgreSQL rows. |
| OPEN-07 | **Public Theme Default vs Visitor Persistence** | CMS `active_theme` overrides visitor `user-theme` when CMS changes vs visitor `user-theme` always wins vs CMS toggle controlling whether visitor switcher is enabled. | Let CMS control default theme and optionally expose "Allow visitor theme switcher" toggle; version or scope `user-theme` when owner updates default theme. |
| OPEN-08 | **Unused Dependencies & Tooling Setup** | **Resolved in Phase 0.1** (DEC-07): Removed unused `@nuxtjs/supabase`, `@nuxtjs/tailwindcss`, and `vite`; repaired `package-lock.json`; added `eslint.config.mjs` + `vue-tsc` + `.nvmrc`. | Keep dependencies minimal; require owner approval before adding future packages. |
| OPEN-09 | **Visual Direction & Design References** | Choose which themes to keep/refine/redesign and provide design references in `docs/DESIGN_REFERENCES.md`. | Owner to select direction prior to any UI phase. |
| OPEN-10 | **Branching & Hosting Workflow** | Git repo is now active (`main` branch); define branching, PR, and deployment workflow before Phase 1. | Keep `main` protected/clean and define deploy/branch strategy before Phase 1. |
