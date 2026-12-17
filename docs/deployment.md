# Deployment Guide: Vercel & Supabase

This guide outlines how to deploy **Muffyn Space** (Nuxt 3 + Vercel SSR/ISR + Supabase) using the single-owner security model and Phase 1.8 free-tier optimizations.

> **Note**: Do not run legacy `docs/schema.sql` ("disable RLS") in production. Always apply the prepared non-destructive migrations in order.

---

## Step 1: Set Up Supabase Database & Owner Account

1. **Create a Supabase Project**:
   - Create a project on [Supabase](https://supabase.com/) and note its **Region** (e.g., `ap-southeast-1` Singapore) so you can match your Vercel Function Region later.
2. **Apply Base Schema (if starting from an empty database)**:
   - Run [docs/supabase_setup.sql](supabase_setup.sql) only if `public.profiles` and `public.links` do not yet exist.
3. **Apply Prepared Migrations (in order)**:
   - Open **SQL Editor -> New Query** and run:
     1. [docs/migrations/phase-0.2-single-owner.sql](migrations/phase-0.2-single-owner.sql) — adds missing columns (`electric_accent_color`, `owner_user_id`, etc.), triggers, and single-owner RLS.
     2. [docs/migrations/phase-1.8-performance-and-storage.sql](migrations/phase-1.8-performance-and-storage.sql) — adds targeted partial/composite indexes (`idx_links_profile_active_sort`, `idx_links_profile_sort`, `idx_profiles_owner_user_id`) and optimizes RLS predicates with `(select auth.uid())`.
4. **Provision the Single Owner Account**:
   - In **Authentication -> Providers -> Email**, disable public signups once your owner account is created.
   - Create your single owner user in **Authentication -> Users** and copy its UUID (`owner-auth-uuid`).
   - Bind the public profile row (`a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11` or your chosen UUID) to your owner UUID:
     ```sql
     UPDATE public.profiles
     SET owner_user_id = '<your-owner-auth-uuid>'
     WHERE id = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';
     ```
5. ***(Recommended)* Configure Supabase Storage (`muffyn-media`)**:
   - Create a **public** bucket named `muffyn-media` in **Storage -> Buckets**.
   - Uncomment and run the Storage RLS policy section in [docs/migrations/phase-1.8-performance-and-storage.sql](migrations/phase-1.8-performance-and-storage.sql) so public visitors can read `muffyn-media` assets while only the authenticated owner can upload/update/delete inside `avatars/`, `favicons/`, and `logos/`.
6. **Copy API Credentials**:
   - From **Project Settings -> API**, copy **Project URL** and **Publishable / Anon Key**. Never expose the `service_role` key.

---

## Step 2: Deploy to Vercel

1. **Import Repository**:
   - In [Vercel Dashboard](https://vercel.com/), click **Add New -> Project** and import your GitHub repository.
   - `.vercelignore` automatically excludes `.agents/`, `.claude/`, `.github/`, and `docs/` from upload bundles.
2. **Match Function Region to Supabase**:
   - Under **Project Settings -> Functions -> Function Region**, select the region closest to your Supabase database (for example, `sin1` Singapore for `ap-southeast-1`) to minimize SSR/ISR miss latency.
3. **Configure Environment Variables**:

   | Variable | Scope | Required | Description |
   |---|---|---|---|
   | `NUXT_PUBLIC_SUPABASE_URL` | Public | Yes | Supabase Project URL (`https://<ref>.supabase.co`) |
   | `NUXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public | Yes | Supabase publishable / anon key |
   | `NUXT_PUBLIC_PUBLIC_PROFILE_ID` | Public | Yes | Deterministic public profile row UUID (`a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11`) |
   | `NUXT_PUBLIC_OWNER_USER_ID` | Public | Yes | Single-owner Supabase Auth user UUID |
   | `NUXT_PUBLIC_SUPABASE_STORAGE_BUCKET` | Public | Recommended | Storage bucket name (e.g., `muffyn-media`) to store uploaded media as cached URLs instead of base64 in Postgres |
   | `NUXT_ISR_BYPASS_TOKEN` | **Server-only** | Optional | Random secret (`>=32` chars, **do not** prefix with `NUXT_PUBLIC_`) enabling instant on-demand ISR revalidation via `POST /api/revalidate` on CMS save. If omitted, `/` updates automatically within the 60s ISR window. |

4. **Deploy**:
   - Vercel auto-detects Nuxt 3 (`nuxt build`) with Nitro Vercel ISR on `/` (`expiration: 60`, `allowQuery: []`), immutable 1-year caching on `/fonts/**`, and private non-indexed SPA mode on `/th3w3b4dm1n/**`.

---

## Step 3: Optional GitHub Actions Keep-Alive

Configure `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in GitHub Repository **Settings -> Secrets and variables -> Actions** to activate [.github/workflows/supabase-keep-alive.yml](../.github/workflows/supabase-keep-alive.yml) (runs twice daily at `01:00` and `13:00` UTC).

---

## Step 4: Post-Deployment Verification Checklist

1. Open `/` and inspect response headers: confirm `x-vercel-cache` transitions to `HIT`/`STALE`, SSR HTML includes profile name/links/SEO meta, and no client-side Supabase REST or WebSocket requests fire on `/`.
2. Open `/th3w3b4dm1n/login` and verify `Cache-Control: private, no-store, no-cache, must-revalidate` and `X-Robots-Tag: noindex, nofollow`.
3. Sign in with your Supabase Auth owner account at `/th3w3b4dm1n`, save a test edit, and confirm `/` updates immediately (when `NUXT_ISR_BYPASS_TOKEN` is configured) or within 60 seconds (time-based ISR).
4. See [docs/PERFORMANCE_OPTIMIZATION.md](PERFORMANCE_OPTIMIZATION.md) for detailed architecture, metrics, and free-tier consumption estimates.
