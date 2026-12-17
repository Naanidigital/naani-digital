-- ==============================================================================
-- PHASE 7C ROLLBACK SCRIPT
-- Target: Staging Supabase (bhwoenqfxbgkbrsmahjt) ONLY
-- ==============================================================================

DROP FUNCTION IF EXISTS public.record_campaign_attribution_events_phase7c(JSONB);
DROP FUNCTION IF EXISTS public.adjust_lead_campaign_attribution_phase7c(UUID, UUID, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.delete_campaign_expense_phase7c(UUID);
DROP FUNCTION IF EXISTS public.add_campaign_expense_phase7c(UUID, TEXT, NUMERIC, DATE, TEXT);
DROP FUNCTION IF EXISTS public.upsert_attribution_config_phase7c(INT, INT, INT, BOOLEAN, BOOLEAN);

DROP TABLE IF EXISTS public.crm_campaign_expenses;
DROP TABLE IF EXISTS public.crm_campaign_attribution_adjustments;
DROP TABLE IF EXISTS public.crm_campaign_attribution_events;
DROP TABLE IF EXISTS public.crm_attribution_config;

ALTER TABLE public.crm_campaigns
  DROP COLUMN IF EXISTS is_test_fixture;

NOTIFY pgrst, 'reload schema';
