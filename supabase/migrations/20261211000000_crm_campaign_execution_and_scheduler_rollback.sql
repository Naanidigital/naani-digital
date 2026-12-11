-- ==============================================================================
-- Rollback: 20261211000000_crm_campaign_execution_and_scheduler_rollback.sql
-- Target Project: lpbdwmpglwdedqdiovqu (Production CRM)
-- ==============================================================================

DROP FUNCTION IF EXISTS public.cancel_campaign_execution(UUID, TEXT);
DROP FUNCTION IF EXISTS public.claim_due_scheduled_campaigns(INT);
DROP TABLE IF EXISTS public.crm_campaign_scheduler_runs;

ALTER TABLE public.crm_campaigns
  DROP CONSTRAINT IF EXISTS crm_campaigns_execution_mode_check;

ALTER TABLE public.crm_campaigns
  DROP COLUMN IF EXISTS execution_mode,
  DROP COLUMN IF EXISTS timezone,
  DROP COLUMN IF EXISTS variable_mappings,
  DROP COLUMN IF EXISTS header_media_url,
  DROP COLUMN IF EXISTS excluded_breakdown,
  DROP COLUMN IF EXISTS live_confirmed_by,
  DROP COLUMN IF EXISTS live_confirmed_at,
  DROP COLUMN IF EXISTS last_dispatched_at,
  DROP COLUMN IF EXISTS last_error,
  DROP COLUMN IF EXISTS scheduler_attempts,
  DROP COLUMN IF EXISTS scheduler_last_run_at;
