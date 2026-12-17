-- ==============================================================================
-- ROLLBACK FOR: 20261216000005_phase4_followups_site_visits_alerts.sql
-- Removes Phase 4 follow-up, site-visit, and alert state tables/triggers cleanly
-- while preserving Phase 1, 2, and 3 data.
-- ==============================================================================

DROP FUNCTION IF EXISTS public.resolve_crm_alert(TEXT, UUID, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.reschedule_crm_site_visit(UUID, DATE, TIME, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.reschedule_crm_follow_up(UUID, TIMESTAMPTZ, TEXT);

DROP TRIGGER IF EXISTS trg_crm_site_visits_audit ON public.crm_site_visits;
DROP TRIGGER IF EXISTS trg_crm_site_visits_biu ON public.crm_site_visits;
DROP FUNCTION IF EXISTS public.trg_crm_site_visits_audit();
DROP FUNCTION IF EXISTS public.trg_crm_site_visits_biu();

DROP TRIGGER IF EXISTS trg_crm_follow_ups_audit ON public.crm_follow_ups;
DROP TRIGGER IF EXISTS trg_crm_follow_ups_biu ON public.crm_follow_ups;
DROP FUNCTION IF EXISTS public.trg_crm_follow_ups_audit();
DROP FUNCTION IF EXISTS public.trg_crm_follow_ups_biu();
DROP FUNCTION IF EXISTS public.sync_lead_next_followup(UUID);

DROP TABLE IF EXISTS public.crm_alert_states;
DROP TABLE IF EXISTS public.crm_site_visits;
DROP TABLE IF EXISTS public.crm_follow_ups;
