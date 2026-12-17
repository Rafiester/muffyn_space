# Project Context (`PROJECT_CONTEXT.md`)

## 1. Product Identity & Vision

**Muffyn Space** is a personal, free, self-owned link-in-bio web application inspired by Linktree.

- **Ownership Model**: Single-owner / personal web property deployed and customized directly by the owner.
- **Core Philosophy**:
  - Full control over visual appearance, themes, layout, content, and administrative CMS.
  - Zero dependence on SaaS link-in-bio platforms, artificial feature paywalls, or subscription lock-in.
  - Keep architecture pragmatic and proportionate to a personal link-in-bio platform (do **not** introduce multi-tenant SaaS, billing, teams, heavy testing frameworks, or enterprise abstractions unless explicitly requested by the owner).
  - Follow the **minimal dependency policy** in [AGENTS.md](../AGENTS.md): prefer native browser APIs, Vue, Nuxt, and existing packages over adding new dependencies.

## 2. Existing Capabilities (Phase 0 Verified in Codebase)

- **Public Link-in-Bio Page (`/`)**:
  - Profile card with avatar, display name, professional title, biography, and up to 4 social icon buttons (`card1`–`card4`).
  - Link list with title, description, URL, custom/preset icon, and `featured` highlight styling.
  - Visitor floating theme switcher (`ThemeToggle`) supporting 6 themes (`clean-light`, `pitch-dark`, `retro`, `fluent`, `solarized`, `electric`).
  - Animated canvas border (`ElectricBorder`) for the `electric` theme with customizable accent color.
  - Dynamic SEO title/description and favicon `<head>` binding.
  - Real-time updates across tabs (`storage` event in local mode) and Supabase Realtime channel subscriptions when configured.
- **Admin CMS (`/th3w3b4dm1n` & `/th3w3b4dm1n/login`)**:
  - Single-owner login: development-only local demo session (`npm run dev`), or verified Supabase Auth matching `NUXT_PUBLIC_OWNER_USER_ID` in production (public registration and multi-user role management disabled).
  - Dashboard overview with link count KPIs and local browser login history log.
  - Profile editor (name, title, bio, 1024×1024 canvas avatar cropper/uploader, preview, remove).
  - Social icon cards editor (`card1`–`card4` URLs + validated custom raster image upload).
  - Link manager (create, edit, publish/unpublish, feature toggle, drag-and-drop reorder, validated custom icon upload, delete confirmation).
  - Settings editor (experience theme selector, electric accent palette + hue slider, SEO meta title/description, favicon upload/crop).
- **Dual Persistence**: Works completely offline/locally using `data/mockData.json` + browser `localStorage`, or remotely with Supabase (`profiles`, `links`, `cms_users`).

## 3. Naming Inconsistencies Documented (Not Renamed in Phase 0)

Per Phase 0 constraints, naming inconsistencies are documented below without performing a global rename:

| Location | Observed Name / Persona | Notes |
|---|---|---|
| Workspace folder & `Sidebar` (`components/admin/Sidebar/index.vue`) | `Muffyn Space` / `Muffyn Space CMS` | Target product branding per owner brief |
| `package.json` & `package-lock.json` | `muffytreen` | Earlier package identifier |
| `components/views/CmsLogin/index.vue` (L94, L101) | `muffytreen-app` | JWT `iss` claim in local bypass tokens |
| `README.md` (prior to Phase 0) | `Muffytreen 🌳` | Legacy README title |
| `components/profile/ProfileFooter/index.vue` (L18) | `RAFIESTER • PERSONAL SPACE` | Hardcoded footer name ignoring `name` prop |
| `data/mockData.json`, `app.vue`, `docs/supabase_setup.sql`, `ProfileEditor`, `SettingsEditor` | `Alex Rivera` | Template demo persona |
| `docs/schema.sql`, `docs/supabase_setup.sql` | `Linktree-Alternative` / `Linktree Alternative` | Early SQL comment descriptions |

## 4. Long-Term Customization Objectives (Pending Owner Direction)

- Future owner-directed enhancements may include unifying the visual identity, expanding customizable theme tokens (colors, fonts, backgrounds, gradients, button/border variants, layout variants, per-link appearance), hardening Supabase security/RLS for production, and extracting clean composables/components without over-engineering. See [DESIGN.md](../DESIGN.md) for product/customization principles and [SKILL_WORKFLOW.md](SKILL_WORKFLOW.md) for the AI skill selection workflow.
