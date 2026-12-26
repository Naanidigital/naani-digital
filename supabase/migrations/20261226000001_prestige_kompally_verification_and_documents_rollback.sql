-- Rollback for 20261226000001_prestige_kompally_verification_and_documents.sql
DROP TABLE IF EXISTS public.project_documents;

ALTER TABLE public.projects
  DROP COLUMN IF EXISTS information_source,
  DROP COLUMN IF EXISTS source_type,
  DROP COLUMN IF EXISTS rera_status,
  DROP COLUMN IF EXISTS developer_confirmation_status,
  DROP COLUMN IF EXISTS marketing_approval_status,
  DROP COLUMN IF EXISTS last_verified_at,
  DROP COLUMN IF EXISTS verified_by,
  DROP COLUMN IF EXISTS disclaimer_required,
  DROP COLUMN IF EXISTS advertised_specs,
  DROP COLUMN IF EXISTS verified_inventory_available;
