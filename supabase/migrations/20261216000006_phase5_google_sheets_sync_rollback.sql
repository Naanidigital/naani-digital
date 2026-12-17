-- ==============================================================================
-- ROLLBACK FOR: 20261216000006_phase5_google_sheets_sync.sql
-- Removes Phase 5 Google Sheets sync configuration, runs, ledger, and mirror
-- without modifying any CRM lead, requirement, follow-up, or visit data.
-- ==============================================================================

DROP TABLE IF EXISTS public.crm_sheet_staging_mirror;
DROP TABLE IF EXISTS public.crm_sheet_sync_records;
DROP INDEX IF EXISTS public.uq_crm_sheet_sync_single_running;
DROP TABLE IF EXISTS public.crm_sheet_sync_runs;
DROP TABLE IF EXISTS public.crm_sheet_sync_config;
