-- ==============================================================================
-- ROLLBACK FOR: 20261216000007_phase5b_dormant_sheets_config.sql
-- Restores crm_sheet_sync_config columns/defaults to Phase 5 baseline
-- without modifying any CRM lead, requirement, follow-up, or visit data.
-- ==============================================================================

UPDATE public.crm_sheet_sync_config
SET
  provider = 'staging_mirror',
  spreadsheet_id = NULL,
  spreadsheet_name = 'Naani CRM Staging Backup Mirror',
  is_enabled = true,
  updated_at = now()
WHERE id = 'default';

ALTER TABLE public.crm_sheet_sync_config
  ALTER COLUMN is_enabled SET DEFAULT true;

ALTER TABLE public.crm_sheet_sync_config
  DROP COLUMN IF EXISTS connection_status,
  DROP COLUMN IF EXISTS spreadsheet_url;
