-- ==============================================================================
-- Rollback Migration: 20261216000001_phase1_lead_capture_foundation_rollback.sql
-- Purpose: Safely reverses Phase 1 schema additions without deleting crm_leads rows.
-- ==============================================================================

DROP FUNCTION IF EXISTS public.upsert_crm_lead(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID,
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, TEXT, TEXT, TEXT, TIMESTAMPTZ
);

DROP TABLE IF EXISTS public.crm_lead_ingestion_events;

DROP INDEX IF EXISTS public.idx_crm_leads_last_submission_at;
DROP INDEX IF EXISTS public.idx_crm_leads_utm_campaign;
DROP INDEX IF EXISTS public.idx_crm_leads_source;
DROP INDEX IF EXISTS public.idx_crm_leads_project_id;
DROP INDEX IF EXISTS public.uq_crm_leads_normalized_phone;

ALTER TABLE public.crm_leads
  DROP COLUMN IF EXISTS last_submission_at,
  DROP COLUMN IF EXISTS lead_metadata,
  DROP COLUMN IF EXISTS utm_content,
  DROP COLUMN IF EXISTS utm_term,
  DROP COLUMN IF EXISTS utm_campaign,
  DROP COLUMN IF EXISTS utm_medium,
  DROP COLUMN IF EXISTS utm_source,
  DROP COLUMN IF EXISTS landing_page,
  DROP COLUMN IF EXISTS project_id,
  DROP COLUMN IF EXISTS project_name,
  DROP COLUMN IF EXISTS normalized_phone;

DROP FUNCTION IF EXISTS public.normalize_lead_phone(TEXT);

NOTIFY pgrst, 'reload schema';
