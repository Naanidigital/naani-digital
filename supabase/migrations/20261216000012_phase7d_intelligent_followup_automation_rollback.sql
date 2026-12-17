-- ==============================================================================
-- PHASE 7D ROLLBACK SCRIPT
-- Target: Staging Supabase (bhwoenqfxbgkbrsmahjt) ONLY
-- ==============================================================================

DROP FUNCTION IF EXISTS public.toggle_followup_rule_phase7d(TEXT, BOOLEAN);
DROP FUNCTION IF EXISTS public.dismiss_followup_recommendation_phase7d(UUID, TEXT);
DROP FUNCTION IF EXISTS public.accept_followup_recommendation_phase7d(UUID, TIMESTAMPTZ, TEXT, TEXT);

DROP TABLE IF EXISTS public.crm_followup_recommendations;
DROP TABLE IF EXISTS public.crm_followup_automation_rules;

NOTIFY pgrst, 'reload schema';
