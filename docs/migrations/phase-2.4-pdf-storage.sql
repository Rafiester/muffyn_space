-- ============================================================================
-- Muffyn Space — Phase 2.4 PDF & SVG Media Bucket Policy Adjustments
-- ============================================================================
-- NOTE:
-- 1. Existing RLS policies on storage.objects (`public_read_muffyn_media`,
--    `owner_write_muffyn_media`, `owner_update_muffyn_media`,
--    `owner_delete_muffyn_media`) already allow public read and owner-only
--    write/update/delete across all folders in `muffyn-media`, including
--    `documents/`.
-- 2. If `muffyn-media` was provisioned with an explicit `allowed_mime_types`
--    allowlist, run this statement in Supabase SQL Editor to allow PDFs
--    (and optionally SVG favicons) up to 5 MB.
-- ============================================================================

UPDATE storage.buckets
SET
  file_size_limit = GREATEST(COALESCE(file_size_limit, 0), 5242880),
  allowed_mime_types = (
    SELECT ARRAY(
      SELECT DISTINCT mime
      FROM unnest(
        COALESCE(allowed_mime_types, ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/x-icon']::text[])
        || ARRAY['application/pdf', 'image/svg+xml']::text[]
      ) AS mime
    )
  )
WHERE id = 'muffyn-media'
  AND allowed_mime_types IS NOT NULL;
