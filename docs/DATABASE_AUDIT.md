# Supabase & Database Audit (`DATABASE_AUDIT.md`)

> Compares `docs/schema.sql`, `docs/supabase_setup.sql`, `docs/deployment.md`, and all Supabase queries in `lib/supabase.ts`, `FrontendMain`, `CmsMain`, `CmsLogin`, and `UserManager`.
> **Remote Database Verification Note**: No production Supabase credentials exist in the workspace and no SQL or remote queries were executed during Phase 0. The actual schema, RLS state, and data inside any remote Supabase project remain **unverified**.

---

## 1. Schema Discrepancy Matrix

### Table: `public.profiles`

| Column / Policy | `docs/schema.sql` | `docs/supabase_setup.sql` | Application Usage (`FrontendMain` / `CmsMain`) | Discrepancy |
|---|---|---|---|---|
| `id` | `UUID PRIMARY KEY DEFAULT gen_random_uuid()` | `UUID PRIMARY KEY DEFAULT uuid_generate_v4()` | Auto-created using `auth.users.id` (`user.id`), while `supabase_setup.sql` seeds static UUID `a0eebc99-...` | Seed ID does not match Auth user IDs. |
| `display_name` | `TEXT NOT NULL` | `TEXT NOT NULL` | Read/written (`profile.name`) | Consistent. |
| `title` | **MISSING** | `TEXT` | Read/written (`profile.title`) | `schema.sql` breaks title persistence. |
| `bio` | `TEXT` | `TEXT` | Read/written (`profile.bio`) | Consistent. |
| `avatar_url` | `TEXT` | `TEXT` | Stores URL or 1024×1024 base64 Data URI | Storage bucket (`avatars`) mentioned in `schema.sql` is unused. |
| `active_theme` | `TEXT DEFAULT 'clean-light'` | `TEXT DEFAULT 'minimalist'` | Expects `'clean-light'\|'pitch-dark'\|'retro'\|'fluent'\|'solarized'\|'electric'` | `'minimalist'` is invalid; falls back to `'clean-light'`. |
| `electric_accent_color` | **MISSING** | **MISSING** | **Read in `FrontendMain` L223; written in `CmsMain` L648 (`update`)** | **P0 Blocker**: Save fails with missing column error unless added manually in remote DB. |
| `socials` | **MISSING** | `JSONB DEFAULT '{}'` | Stores `card1`–`card4` **plus** `meta_title`, `meta_description`, `favicon_url`, `font_family`, and `custom_logos` | Missing from `schema.sql`; overloaded JSONB acts as interim persistence for Settings/Master Logo until dedicated Storage buckets / columns are finalized. |
| `created_at`, `updated_at` | **MISSING** | `TIMESTAMPTZ NOT NULL` | Not explicitly updated by client (`updated_at` lacks trigger!) | `updated_at` never auto-updates on `UPDATE`. |
| **RLS** | `FOR ALL USING (true)` (anon + all!) | `FOR SELECT USING (true)` + `FOR ALL TO authenticated USING (true)` | Public read; CMS write | **P0 Security Risk**: `schema.sql` is wide open to public writes; `supabase_setup.sql` allows *any* authenticated user to overwrite *any* profile. |

### Table: `public.links`

| Column / Policy | `docs/schema.sql` | `docs/supabase_setup.sql` | Application Usage | Discrepancy |
|---|---|---|---|---|
| `id` | `UUID PRIMARY KEY` | `UUID PRIMARY KEY` | Read/updated/deleted by `id` | Consistent. |
| `profile_id` | `UUID REFERENCES profiles(id)` (nullable) | `UUID REFERENCES profiles(id) NOT NULL` | Filtered by `profile_id` | Consistent (`NOT NULL` preferred). |
| `title` | `TEXT NOT NULL` | `TEXT NOT NULL` | Read/written | Consistent. |
| `description` | **MISSING** | `TEXT` | Read/written | Missing from `schema.sql`. |
| `url` | `TEXT NOT NULL` | `TEXT NOT NULL` | Read/written | Consistent. |
| `icon_name` | `TEXT DEFAULT 'globe'` | `TEXT DEFAULT 'globe'` | Stores built-in key, `'none'`, Master Logo ID (`custom-*`), or legacy base64 Data URI | Reused seamlessly as `MasterLogo.id` reference in Phase 1.7 (migrating legacy base64 images into `profiles.socials.custom_logos`). |
| `is_active` | `BOOLEAN DEFAULT true` | `BOOLEAN DEFAULT true NOT NULL` | Filtered `.eq('is_active', true)` on public | Consistent. |
| `featured` | **MISSING** | `BOOLEAN DEFAULT false NOT NULL` | Read/written | Missing from `schema.sql`. |
| `accent_color` | **MISSING** | `TEXT` | **Never read or written in app** | Dead column in `supabase_setup.sql`. |
| `sort_order` | `INTEGER DEFAULT 0` | `INT DEFAULT 0 NOT NULL` | Ordered & written as array index `0..N-1` | Consistent. |
| `created_at`, `updated_at` | **MISSING** | `TIMESTAMPTZ NOT NULL` | Not updated by app (no trigger) | `updated_at` stale on edits. |
| **RLS** | `FOR ALL USING (true)` | `FOR ALL TO authenticated USING (true)` | Public read active links; CMS CRUD | **P0 Security Risk**: No check against profile ownership or `cms_users`. |

### Table: `public.cms_users`

| Column / Policy | `docs/schema.sql` | `docs/supabase_setup.sql` | Application Usage | Discrepancy |
|---|---|---|---|---|
| Table existence | **MISSING** | Defined (`id`, `email UNIQUE`, `role CHECK`, `created_at`, `updated_at`) | Queried/inserted in `CmsLogin`, `CmsMain`, `UserManager` | `schema.sql` completely lacks `cms_users`. |
| **RLS** | N/A | `FOR ALL TO authenticated USING (true)` | `UserManager` CRUD + `CmsMain` auto-promotion | **P0 Security Risk**: Any authenticated user can read, add, promote, or delete `Super Admin` records! |

---

## 2. Single-Profile vs Multi-Profile Conflicts

The codebase mixes incompatible assumptions:

1. **Public Query (`FrontendMain` L202–206)**: Runs `.from('profiles').select('*').limit(1).single()` — assumes a single global profile with no ordering (`ORDER BY created_at`) and no handle/slug filter.
2. **CMS Load (`CmsMain` L368–371)**: Runs `.from('profiles').select('*').maybeSingle()` — **breaks with PostgREST PGRST116 error if `profiles` ever has more than 1 row**!
3. **CMS Auto-Create (`CmsMain` L382–390 & L604–612)**: Inserts a new `profiles` row using `id: user.id`. If an owner runs `supabase_setup.sql` (which seeds UUID `a0eebc99-...`), `CmsMain` loads that seeded profile on first load via `maybeSingle()`; if another user creates a second row, `maybeSingle()` crashes for everyone.

---

## 3. SQL Repeatability, Storage & Migration Findings

- **Non-idempotent Policies**: Both `schema.sql` and `supabase_setup.sql` run bare `CREATE POLICY ...` without `DROP POLICY IF EXISTS`, failing if re-executed on an existing DB.
- **Duplicate Seed Links (`supabase_setup.sql` L61–68)**: `INSERT INTO public.links` omits explicit UUID `id` values and has no unique key, so `ON CONFLICT DO NOTHING` never triggers—running the script twice duplicates all 5 links.
- **No `avatars` Storage SQL**: `schema.sql` comment tells users to create an `avatars` bucket manually, while app code never uses `supabase.storage`.
- **Auth Integration Gap**: `supabase.auth` handles email/password sessions, while `cms_users` is a disconnected `email`-keyed lookup table with no foreign key to `auth.users(id)` and no invite/provisioning flow.
- **`docs/deployment.md` Issues**: References running *either* `schema.sql` or `supabase_setup.sql` ("disable RLS for testing") and omits `electric_accent_color`.

---

## 4. Phase 0.2 Reconciliation Status *(Prepared Locally; Pending Remote Execution)*

- A non-destructive, idempotent migration script has been prepared at [docs/migrations/phase-0.2-single-owner.sql](migrations/phase-0.2-single-owner.sql) (preserving existing tables, rows, and dummy profile UUID `a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11`).
- It adds missing columns (`profiles.title`, `profiles.electric_accent_color`, `profiles.socials`, `profiles.owner_user_id`, timestamps, and `links` fields), normalizes `'minimalist'` -> `'clean-light'`, attaches `updated_at` triggers, revokes excess privileges, locks down `cms_users`, and applies restrictive single-owner RLS policies (`owner_user_id = auth.uid()`).
- Application code now queries `profiles` deterministically by `NUXT_PUBLIC_PUBLIC_PROFILE_ID` (`eq('id', publicProfileId)`) rather than arbitrary `.limit(1).single()`.
- **Remote Status**: This SQL migration has **not** been executed or verified against any remote Supabase database yet; owner provisioning (`UPDATE public.profiles SET owner_user_id = '<UUID>'`) is required before public deployment.

---

## 5. Phase 1.8 Performance & Storage Migration Status *(Prepared Locally; Pending Remote Execution)*

- An additive, idempotent SQL migration has been prepared at [docs/migrations/phase-1.8-performance-and-storage.sql](migrations/phase-1.8-performance-and-storage.sql) (designed to run after `phase-0.2-single-owner.sql`):
  - Adds partial composite index `idx_links_profile_active_sort` on `public.links (profile_id, sort_order) WHERE is_active = true` for public SSR queries.
  - Adds composite index `idx_links_profile_sort` on `public.links (profile_id, sort_order)` for CMS queries.
  - Adds index `idx_profiles_owner_user_id` on `public.profiles (owner_user_id)` to support RLS ownership checks.
  - Rewrites `profiles` and `links` RLS policies to wrap `auth.uid()` in `(select auth.uid())` for PostgreSQL `InitPlan` evaluation.
  - Includes a commented-out `storage.objects` RLS policy template for optional public bucket `muffyn-media` (`avatars/`, `favicons/`, `logos/`), paired with opt-in upload helper `lib/supabaseMedia.ts`.
- Application queries now use explicit column allowlists everywhere (`server/utils/publicProfile.ts`, `composables/useProfileData.ts`) — zero `select('*')` queries remain in active runtime code.
- **Remote Status**: Prepared locally only; not yet executed or benchmarked (`EXPLAIN ANALYZE`) against a live Supabase project.
