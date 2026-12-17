# Future Development & Revamp Roadmap (`REVAMP_ROADMAP.md`)

> **Advisory Roadmap Only**: Every phase below is a prioritized **recommendation** derived from Phase 0 findings. No phase will start automatically—the owner selects priorities, timing, visual direction, and component scope.

---

## Recommended Phase Sequence

### Phase 0.1 — Development Foundation & Tooling *(Completed)*
- Stabilized `package-lock.json` (`npm ci` passing), removed redundant `@nuxtjs/supabase`, `@nuxtjs/tailwindcss`, and `vite` packages, applied compatible `npm audit fix` patches (`0` production advisories), configured ESLint 9 (`eslint.config.mjs`) and `vue-tsc` (`npm run typecheck`), and extracted shared `types/cms.ts`.

### Phase 0.2 — Single-Owner Auth, Local Isolation & SQL Migration Prep *(Completed Locally)*
- Isolated `npm run dev` local browser mode (`useAppMode`, `useProfileData`, `useCmsAuth`) from production Supabase mode (`runtimeConfig.public`, `.env.example`, fail-closed when missing config/owner UUID).
- Removed production `admin`/`admin` bypass, fake `btoa` JWTs, `UserManager`, and client-side `cms_users` auto-promotion; added URL protocol (`https:`, `http:`, `mailto:`, `tel:`) and raster image/SVG-blocking validation (`lib/validation.ts`); configured `/th3w3b4dm1n/**` `ssr: false`; prepared non-destructive single-owner migration & RLS in [docs/migrations/phase-0.2-single-owner.sql](migrations/phase-0.2-single-owner.sql) (pending remote execution).

### Phase 0.3 — AI Skills Integration & Workflow Optimization *(Completed)*
- Audited 7 installed skills in `.agents/skills/` (noting missing `tailwind-patterns`, Nuxt 5 vs Nuxt 3 adaptation, and `design-taste-frontend` review-only constraints), established task-specific selection & context-efficiency rules in [SKILL_WORKFLOW.md](SKILL_WORKFLOW.md), and added anti-AI-slop, product, and customization-first principles to [DESIGN.md](../DESIGN.md).

### Phase 0.4 — Supabase Keep Alive GitHub Actions Workflow *(Completed Locally)*
- Added [.github/workflows/supabase-keep-alive.yml](../.github/workflows/supabase-keep-alive.yml) (`01:00 UTC` / `13:00 UTC` + `workflow_dispatch`), configured read-only `/rest/v1/profiles?select=id&limit=1` health checks with publishable key secrets, and documented secret setup in [README.md](../README.md).

### Phase 1.0 — Complete CMS Redesign (Atlassian-Inspired Pastel System) *(Completed Locally)*
- Replaced dark-matte CMS styling with isolated light pastel semantic tokens ([assets/css/cms/](../assets/css/cms/)), persistent `AdminTopbar` + collapsible `AdminSidebar`, shared `components/admin/ui/` primitives (`CmsDialog`, `CmsToast`, `CmsBadge`, `CmsPageHeader`), dirty-state unsaved guard, redesigned Login/Dashboard/Profile/Avatar/Socials/Links/Appearance/Settings editors, accessible Up/Down link reordering, preset icon selectors, contained 6-theme visual selector cards, and transparency-preserving favicon uploads—with zero new npm dependencies.

### Remaining Technical & Product Priorities *(Pending Owner Direction)*
- **Authentication & Security** ([AUD-01..05], [SEC-01..07]):
  - Remove hardcoded `admin`/`admin` fallback and Autofill card from production builds (optionally gate demo mode behind `import.meta.dev`).
  - Replace forged client JWTs (`generateRealJWT`) with verified Supabase Auth sessions (`HttpOnly` cookies or server-side verification) and add `supabase.auth.signOut()` on logout.
  - Sanitize external URLs (`https:`, `http:`, `mailto:`) and validate uploaded image MIME/size across `ProfileEditor`, `SocialsEditor`, and `LinkEditorItem`.
- **Database Consistency** ([AUD-03], [AUD-04]):
  - Reconcile `docs/schema.sql` and `docs/supabase_setup.sql` into a single idempotent migration.
  - Add missing `profiles.electric_accent_color` column, promote SEO/favicon out of `socials` JSONB (or standardize typed JSONB), resolve single-vs-multi-profile ownership, and tighten RLS policies to verified admin/owner checks.
- **Tooling & Deployment Hygiene** ([AUD-10], [AUD-12], [AUD-15]):
  - Add ESLint v9 `eslint.config.mjs`, install `vue-tsc` for `nuxi typecheck`, configure `routeRules` for `/th3w3b4dm1n/**` (`ssr: false` if static/hybrid), prune unused `@nuxtjs/supabase` / `@nuxtjs/tailwindcss` (or wire intentionally), and regenerate `package-lock.json` so `npm ci` passes.

### Phase 2 — Core Architecture, SSR/SEO & Data Contract Fixes
- **Data Contract & Bug Fixes** ([AUD-07], [AUD-08]):
  - Filter `is_active !== false` links in local demo mode inside `FrontendMain`.
  - Fix theme priority between `active_theme` (CMS) and `user-theme` (visitor preference).
  - Fix `LinkEditorItem` `className` -> `class`, add preset icon selectors to `SocialsEditor` and `LinkEditorItem`, and stop passing favicons through the 1024×1024 JPEG avatar cropper.
  - Parameterize `ProfileFooter` (`profile.name` / CMS setting) and `Sidebar` account card (`currentUserEmail` / `currentUserRole`).
- **Maintainable Architecture**:
  - Extract shared `types/`, `composables/` (`useAuthSession`, `useProfileData`, `useToast`), and `ConfirmModal` component; break up the 1,066-line `CmsMain/index.vue`.
  - Move Supabase configuration to `nuxt.config.ts` `runtimeConfig.public` (`NUXT_PUBLIC_*`).
- **SSR & SEO** ([AUD-06]):
  - Load public profile/links via `useAsyncData` so SSR/static HTML emits real `<title>`, `<meta name="description">`, Open Graph tags, canonical URL, and profile DOM without spinner-first rendering.
  - Ship a valid default favicon or remove broken `/favicon.ico` fallback; add `noindex, nofollow` on `/th3w3b4dm1n/**`.

### Phase 3 — Skill Setup, Design Exploration & Theme Architecture *(Owner-Led Visual Direction)*
- **Skill Installation & Configuration**: 7 core skills integrated in Phase 0.3 ([SKILL_WORKFLOW.md](SKILL_WORKFLOW.md)); `tailwind-patterns` remains optional/uninstalled. Pair active skills with owner references in [DESIGN_REFERENCES.md](DESIGN_REFERENCES.md).
- **Design Exploration**: Owner reviews [DESIGN.md](../DESIGN.md) and [DESIGN_CRITIQUE.md](DESIGN_CRITIQUE.md) to pick direction for public profile and CMS surfaces (no pre-assumed aesthetics).
- **Public Website & Theme Architecture** ([AUD-09], [AUD-13], [AUD-16]):
  - Fix missing CSS variables (`--accent-gradient`, `--accent-bg`, `--accent-text`), decouple `dark:*` classes from OS dark mode, remove conflicting `font-sans` overrides, and align Google Fonts imports.
  - Refactor theme system into semantic CSS tokens + preset definitions to enable future owner customization: custom colors, custom fonts, background images/gradients, button & border variants, layout widths, per-link appearance, and theme presets.
- **Performance & Accessibility** ([AUD-13], [AUD-14]):
  - Add `prefers-reduced-motion` and offscreen pause to `ElectricBorder`; migrate media uploads to Supabase Storage (with local demo fallback); replace mouse-only drag-and-drop with keyboard/touch accessible reorder controls; add `role="dialog"`, `Escape` handling, proper heading hierarchy (`<h1>` -> `<h2>`), and WCAG 2.2 AA contrast fixes.

### Phase 4 — CMS Enhancements, Testing & Production Readiness
- **CMS Improvements**: Dirty-state unsaved-changes guard, unified toast validation (replacing `alert()`), optional real analytics if desired by owner, and clean mobile/tablet editing ergonomics.
- **Testing**: Add Vitest unit tests (data contract, `migrateSocials`, URL sanitization, auth guards) and Playwright E2E smoke tests covering `/`, `/th3w3b4dm1n/login`, and `/th3w3b4dm1n` across mobile/desktop viewports.
- **Deployment Readiness**: End-to-end verification in a live Chrome browser and staging Supabase project prior to production release.
