-- ==============================================================================
-- Rollback: 20261217000001_phase12_fix_counts_archived_duplicate_phone_rollback.sql
-- Reverts RPC additions cleanly and restores previous search_crm_leads_phase3 filter.
-- ==============================================================================

DROP FUNCTION IF EXISTS public.check_crm_lead_phone_exists(TEXT);
DROP FUNCTION IF EXISTS public.create_manual_crm_lead(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID, TIMESTAMPTZ, TEXT, TEXT, UUID, BIGINT, BIGINT, BIGINT, BIGINT
);
DROP FUNCTION IF EXISTS public.archive_crm_lead(UUID, TEXT);
DROP FUNCTION IF EXISTS public.restore_crm_lead(UUID, TEXT);
