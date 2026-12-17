# Phase 0.2 Implementation Report (`PHASE_0_2_REPORT.md`)

> Single-Owner Authentication, Environment Isolation, Local Persistence Stabilization, Input Validation, and Non-Destructive Database Migration Preparation.

---

## 1. Executive Summary

Phase 0.2 establishes clean separation between isolated local development (`npm run dev`) and production Supabase deployment, replaces the insecure client-side fake JWT and `admin`/`admin` production bypass with Supabase Auth single-owner verification (`NUXT_PUBLIC_OWNER_USER_ID`), removes multi-user CMS workflows (`UserManager`, `cms_users` auto-promotion), fixes local persistence parity (`is_active` filtering, empty-list preservation, `QuotaExceededError` handling), adds URL and raster-image validation (`lib/validation.ts`), and prepares a non-destructive PostgreSQL migration + RLS hardening script (`docs/migrations/phase-0.2-single-owner.sql`).

Zero new npm dependencies were added, existing Alex Rivera dummy content and all 6 themes were preserved intact, and no SQL was executed against any remote Supabase project.

---

## 2. Environment Isolation & Authentication Architecture

| Surface / Capability | Before Phase 0.2 | After Phase 0.2 |
|---|---|---|
| **Local Dev Mode (`npm run dev`)** | Initialized Supabase client whenever env vars existed; shared fake JWT cookies | Strictly isolated via `useAppMode()` (`import.meta.dev && NUXT_PUBLIC_DEV_USE_SUPABASE !== 'true'`); **never** initializes a Supabase client (`getSupabaseClient` returns `null`) |
| **Local Login (`/th3w3b4dm1n/login`)** | Hardcoded `admin`/`admin` + fake `btoa` JWT (`antigravity-secret`) compiled into prod | Development-only local session (`muffyn-dev-cms-session`) & Autofill panel gated inside `import.meta.dev && mode.isLocalMode` (excluded from production bundles) |
| **Production Login** | Allowed `admin`/`admin` bypass and unsigned client JWT cookies | Supabase Auth (`signInWithPassword`) + strict `user.id === NUXT_PUBLIC_OWNER_USER_ID` check; fails closed when Supabase config or owner UUID is missing |
| **Session & Route Guard** | `middleware/auth.ts` decoded unsigned `admin-access-token` cookie | `/th3w3b4dm1n/**` configured with `ssr: false`; `middleware/auth.ts` calls `useCmsAuth().verifySession()` (`supabase.auth.getSession()` + `getUser()` + owner UUID match in prod) |
| **Logout** | Removed cookies/storage without `supabase.auth.signOut()` | Clears auth session and calls `supabase.auth.signOut()`, while preserving `cms-profile`, `cms-links`, and `user-theme` |
| **Multi-User / Roles** | `UserManager` tab + client `Super Admin` auto-promotion in `cms_users` | Removed `UserManager` component and `'users'` tab; single-owner model enforced |

---

## 3. Local Persistence & Input Validation Fixes

- **Shared Modules**: Added [composables/useAppMode.ts](../composables/useAppMode.ts), [composables/useCmsAuth.ts](../composables/useCmsAuth.ts), [composables/useProfileData.ts](../composables/useProfileData.ts), [lib/dataNormalizer.ts](../lib/dataNormalizer.ts), and [lib/validation.ts](../lib/validation.ts).
- **Local Parity Fixes**:
  - Public page (`FrontendMain`) now filters `is_active !== false` in local mode as well as Supabase mode.
  - Intentionally empty `cms-links` arrays (`[]`) are preserved without automatically re-seeding `mockData.json`.
  - `writeLocalStorageJson` catches `QuotaExceededError` and returns `{ ok: false, error }`, preventing false `"Saved Successfully!"` toasts.
  - Corrupt JSON in `localStorage` is caught gracefully without crashing rendering.
- **Validation (`lib/validation.ts`)**:
  - `validateExternalUrl` / `getSafeHref`: Allows `https:`, `http:`, `mailto:`, `tel:` only; rejects `javascript:`, `data:`, control characters, and invalid URLs.
  - `validateImageFile` / `isSafeImageSrc`: Enforces MIME type (`image/png`, `image/jpeg`, `image/webp`, plus `.ico` for favicons), size limits (`1MB` avatar/favicon, `100KB` link/social icons), browser image decoding, and blocks `image/svg+xml` / SVG Data URIs.

---

## 4. Non-Destructive SQL Migration & RLS Preparation

- Prepared [docs/migrations/phase-0.2-single-owner.sql](migrations/phase-0.2-single-owner.sql) locally without executing any remote queries:
  - Preserves existing `profiles` and `links` tables, rows, and dummy profile UUID `a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11`.
  - Adds missing columns (`profiles.title`, `profiles.electric_accent_color`, `profiles.socials`, `profiles.owner_user_id`, timestamps, and `links` fields) and `updated_at` triggers.
  - Normalizes legacy `'minimalist'` theme default to `'clean-light'`.
  - Drops legacy permissive policies (`FOR ALL USING (true)` / `FOR ALL TO authenticated USING (true)`), locks down `cms_users` without destroying historical data, revokes excess table grants, and enforces `owner_user_id = auth.uid()` RLS policies.
  - Public & CMS profile queries now target `NUXT_PUBLIC_PUBLIC_PROFILE_ID` deterministically rather than `.limit(1).single()`.

---

## 5. Validation Results & Limitations

- `npm run lint`: **PASS** (0 errors, 0 warnings)
- `npm run typecheck`: **PASS** (`vue-tsc` 0 errors)
- `npm run build` / `npm run validate`: **PASS**
- `npm run generate`: **PASS** (6 prerendered routes; `/th3w3b4dm1n` and `/th3w3b4dm1n/login` now render clean SPA shells without static meta-refresh redirects; pre-existing Nitro `cache-driver.js` warning remains)
- `git diff --check`: **PASS**
- **Browser Runtime Verification**: **BLOCKED** (`DevToolsActivePort` missing for Chrome DevTools MCP).
- **Remote Supabase Verification**: **PENDING** (SQL migration and live owner account provisioning deferred until owner authorizes live deployment setup).
