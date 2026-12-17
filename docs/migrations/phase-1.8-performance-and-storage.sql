-- ============================================================================
-- Muffyn Space — Phase 1.8 Query Indexes, RLS InitPlan Optimization & Storage
-- ============================================================================
-- IMPORTANT:
-- 1. Additive & idempotent: safe to inspect and run AFTER phase-0.2-single-owner.sql.
-- 2. Prepared locally in Phase 1.8; NOT executed against any remote database.
-- 3. Preserves all existing tables, rows, UUIDs, and single-owner security boundaries.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Targeted Indexes Matching Actual Application Queries (No Duplicate PK/Bool Indexes)
-- ----------------------------------------------------------------------------
-- Public SSR route: WHERE profile_id = $1 AND is_active = true ORDER BY sort_order ASC
CREATE INDEX IF NOT EXISTS idx_links_profile_active_sort
  ON public.links (profile_id, sort_order)
  WHERE is_active = true;

-- CMS admin load & link updates: WHERE profile_id = $1 ORDER BY sort_order ASC
CREATE INDEX IF NOT EXISTS idx_links_profile_sort
  ON public.links (profile_id, sort_order);

-- RLS ownership lookups on public.profiles
CREATE INDEX IF NOT EXISTS idx_profiles_owner_user_id
  ON public.profiles (owner_user_id)
  WHERE owner_user_id IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 2. RLS Policy Optimization: Wrap auth.uid() in (select auth.uid()) InitPlan
-- ----------------------------------------------------------------------------
-- Evaluates auth.uid() once per statement instead of per row, while preserving
-- identical single-owner authorization guarantees from Phase 0.2.
DROP POLICY IF EXISTS "owner_update_profile" ON public.profiles;
CREATE POLICY "owner_update_profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (
    owner_user_id IS NOT NULL
    AND owner_user_id = (select auth.uid())
  )
  WITH CHECK (
    owner_user_id IS NOT NULL
    AND owner_user_id = (select auth.uid())
  );

DROP POLICY IF EXISTS "owner_read_all_links" ON public.links;
CREATE POLICY "owner_read_all_links"
  ON public.links
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = links.profile_id
        AND p.owner_user_id IS NOT NULL
        AND p.owner_user_id = (select auth.uid())
    )
  );

DROP POLICY IF EXISTS "owner_insert_links" ON public.links;
CREATE POLICY "owner_insert_links"
  ON public.links
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = links.profile_id
        AND p.owner_user_id IS NOT NULL
        AND p.owner_user_id = (select auth.uid())
    )
  );

DROP POLICY IF EXISTS "owner_update_links" ON public.links;
CREATE POLICY "owner_update_links"
  ON public.links
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = links.profile_id
        AND p.owner_user_id IS NOT NULL
        AND p.owner_user_id = (select auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = links.profile_id
        AND p.owner_user_id IS NOT NULL
        AND p.owner_user_id = (select auth.uid())
    )
  );

DROP POLICY IF EXISTS "owner_delete_links" ON public.links;
CREATE POLICY "owner_delete_links"
  ON public.links
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = links.profile_id
        AND p.owner_user_id IS NOT NULL
        AND p.owner_user_id = (select auth.uid())
    )
  );

COMMIT;

-- ============================================================================
-- 3. Optional Public Media Bucket & Single-Owner Storage RLS (Manual Provisioning)
-- ============================================================================
-- To offload avatars, favicons, and custom Master Logos from Postgres rows to
-- Supabase Storage (reducing Postgres egress and SSR HTML payload size):
--
-- 1) In Supabase Dashboard -> Storage, create a PUBLIC bucket named: muffyn-media
--    (Allowed MIME types: image/png, image/jpeg, image/webp, image/x-icon; max 5 MB to support
--    Liquid Glass custom wallpapers under wallpapers/; avatars/favicons/logos remain <= 1 MB client-side).
-- 2) Set Vercel env var: NUXT_PUBLIC_SUPABASE_STORAGE_BUCKET=muffyn-media
-- 3) Apply owner-only write policies on storage.objects:
--
-- CREATE POLICY "public_read_muffyn_media"
--   ON storage.objects FOR SELECT
--   TO anon, authenticated
--   USING (bucket_id = 'muffyn-media');
--
-- CREATE POLICY "owner_write_muffyn_media"
--   ON storage.objects FOR INSERT
--   TO authenticated
--   WITH CHECK (
--     bucket_id = 'muffyn-media'
--     AND EXISTS (
--       SELECT 1 FROM public.profiles p
--       WHERE p.owner_user_id = (select auth.uid())
--     )
--   );
--
-- CREATE POLICY "owner_update_muffyn_media"
--   ON storage.objects FOR UPDATE
--   TO authenticated
--   USING (
--     bucket_id = 'muffyn-media'
--     AND EXISTS (
--       SELECT 1 FROM public.profiles p
--       WHERE p.owner_user_id = (select auth.uid())
--     )
--   );
--
-- CREATE POLICY "owner_delete_muffyn_media"
--   ON storage.objects FOR DELETE
--   TO authenticated
--   USING (
--     bucket_id = 'muffyn-media'
--     AND EXISTS (
--       SELECT 1 FROM public.profiles p
--       WHERE p.owner_user_id = (select auth.uid())
--     )
--   );
