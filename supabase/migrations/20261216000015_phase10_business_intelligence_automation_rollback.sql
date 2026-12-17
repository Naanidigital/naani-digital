-- ==============================================================================
-- PHASE 10 ROLLBACK SCRIPT
-- Target: Staging Supabase (bhwoenqfxbgkbrsmahjt) ONLY
-- ==============================================================================

DROP FUNCTION IF EXISTS public.mark_bi_notification_read_phase10(UUID);

DROP TABLE IF EXISTS public.crm_bi_forecast_assumptions;
DROP TABLE IF EXISTS public.crm_bi_notifications;
DROP TABLE IF EXISTS public.crm_bi_automation_runs;
DROP TABLE IF EXISTS public.crm_bi_automation_rules;

NOTIFY pgrst, 'reload schema';
