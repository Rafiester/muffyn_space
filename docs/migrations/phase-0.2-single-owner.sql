-- ============================================================================
-- Muffyn Space — Phase 0.2 Single-Owner Compatibility Migration & RLS Hardening
-- ============================================================================
-- IMPORTANT:
-- 1. Non-destructive: preserves existing tables, rows, UUIDs, and dummy data.
-- 2. Idempotent: safe to inspect and re-run without dropping existing tables.
-- 3. Prepared locally in Phase 0.2; NOT executed against any remote database.
-- 4. After running, provision the single owner UUID using Section 5 below.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Non-destructive schema alignment (profiles & links)
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS title TEXT,
  ADD COLUMN IF NOT EXISTS electric_accent_color TEXT DEFAULT '#6366f1',
  ADD COLUMN IF NOT EXISTS socials JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS owner_user_id UUID REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL;

ALTER TABLE public.profiles
  ALTER COLUMN active_theme SET DEFAULT 'clean-light';

-- Normalize legacy invalid 'minimalist' theme value if present
UPDATE public.profiles
SET active_theme = 'clean-light'
WHERE active_theme = 'minimalist' OR active_theme IS NULL;

ALTER TABLE public.links
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS featured BOOLEAN DEFAULT false NOT NULL,
  ADD COLUMN IF NOT EXISTS accent_color TEXT,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL;

-- Ensure updated_at stays accurate on edits
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at = timezone('utc'::text, now());
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_links_updated_at ON public.links;
CREATE TRIGGER trg_links_updated_at
  BEFORE UPDATE ON public.links
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. Remove legacy permissive RLS policies (schema.sql & supabase_setup.sql)
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.links ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read access to profiles" ON public.profiles;
DROP POLICY IF EXISTS "Allow all modifications on profiles" ON public.profiles;
DROP POLICY IF EXISTS "Allow public read profiles" ON public.profiles;
DROP POLICY IF EXISTS "Allow all actions for authenticated users on profiles" ON public.profiles;

DROP POLICY IF EXISTS "Allow public read access to links" ON public.links;
DROP POLICY IF EXISTS "Allow all modifications on links" ON public.links;
DROP POLICY IF EXISTS "Allow public read links" ON public.links;
DROP POLICY IF EXISTS "Allow all actions for authenticated users on links" ON public.links;

DROP POLICY IF EXISTS "public_read_profiles" ON public.profiles;
DROP POLICY IF EXISTS "owner_update_profile" ON public.profiles;

DROP POLICY IF EXISTS "public_read_active_links" ON public.links;
DROP POLICY IF EXISTS "owner_read_all_links" ON public.links;
DROP POLICY IF EXISTS "owner_insert_links" ON public.links;
DROP POLICY IF EXISTS "owner_update_links" ON public.links;
DROP POLICY IF EXISTS "owner_delete_links" ON public.links;

-- Lock down legacy cms_users table without deleting historical rows
DO $$
BEGIN
  IF to_regclass('public.cms_users') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.cms_users ENABLE ROW LEVEL SECURITY';
    EXECUTE 'DROP POLICY IF EXISTS "Allow authenticated read cms_users" ON public.cms_users';
    EXECUTE 'DROP POLICY IF EXISTS "Allow all actions for authenticated users on cms_users" ON public.cms_users';
    EXECUTE 'REVOKE ALL ON TABLE public.cms_users FROM anon, authenticated';
  END IF;
END
$$;

-- ----------------------------------------------------------------------------
-- 3. Least-privilege table grants
-- ----------------------------------------------------------------------------
REVOKE ALL ON TABLE public.profiles FROM anon, authenticated;
REVOKE ALL ON TABLE public.links FROM anon, authenticated;

GRANT SELECT ON TABLE public.profiles TO anon, authenticated;
GRANT UPDATE ON TABLE public.profiles TO authenticated;

GRANT SELECT ON TABLE public.links TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.links TO authenticated;

-- ----------------------------------------------------------------------------
-- 4. Restrictive Single-Owner RLS Policies (Fail Closed)
-- ----------------------------------------------------------------------------
-- Profiles: public read; only the assigned owner_user_id can update, and ownership cannot be reassigned from client.
CREATE POLICY "public_read_profiles"
  ON public.profiles
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "owner_update_profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (
    owner_user_id IS NOT NULL
    AND owner_user_id = auth.uid()
  )
  WITH CHECK (
    owner_user_id IS NOT NULL
    AND owner_user_id = auth.uid()
  );

-- Links: public sees active links only; assigned owner can read all (including inactive) and write.
CREATE POLICY "public_read_active_links"
  ON public.links
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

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
        AND p.owner_user_id = auth.uid()
    )
  );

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
        AND p.owner_user_id = auth.uid()
    )
  );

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
        AND p.owner_user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = links.profile_id
        AND p.owner_user_id IS NOT NULL
        AND p.owner_user_id = auth.uid()
    )
  );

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
        AND p.owner_user_id = auth.uid()
    )
  );

COMMIT;

-- ============================================================================
-- 5. Manual Owner Provisioning Step (Run separately after creating Auth user)
-- ============================================================================
-- 1) Create the single owner account in Supabase Dashboard -> Authentication -> Users
--    (Disable public signups in Supabase Auth -> Providers / Settings).
-- 2) Inspect existing profile row(s):
--      SELECT id, display_name, owner_user_id FROM public.profiles;
-- 3) Assign the owner Auth UUID to the designated profile row (and NUXT_PUBLIC_OWNER_USER_ID):
--      UPDATE public.profiles
--      SET owner_user_id = '<OWNER_AUTH_USER_UUID>'::uuid
--      WHERE id = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'::uuid;
--
-- ============================================================================
-- 6. Rollback Guidance (if reverting RLS changes prior to launch)
-- ============================================================================
-- DROP POLICY IF EXISTS "public_read_profiles" ON public.profiles;
-- DROP POLICY IF EXISTS "owner_update_profile" ON public.profiles;
-- DROP POLICY IF EXISTS "public_read_active_links" ON public.links;
-- DROP POLICY IF EXISTS "owner_read_all_links" ON public.links;
-- DROP POLICY IF EXISTS "owner_insert_links" ON public.links;
-- DROP POLICY IF EXISTS "owner_update_links" ON public.links;
-- DROP POLICY IF EXISTS "owner_delete_links" ON public.links;
-- (Do NOT drop columns or tables with existing user data.)
