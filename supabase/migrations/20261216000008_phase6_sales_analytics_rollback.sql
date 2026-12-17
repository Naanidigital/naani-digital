-- ==============================================================================
-- ROLLBACK FOR: 20261216000008_phase6_sales_analytics.sql
-- Removes crm_sales_targets and optional Phase 6 deal/revenue columns on crm_leads
-- without deleting or altering any existing lead records.
-- ==============================================================================

DROP TABLE IF EXISTS public.crm_sales_targets;
DROP FUNCTION IF EXISTS public.trg_crm_sales_targets_bu();

DROP TRIGGER IF EXISTS trg_crm_leads_set_closed_at ON public.crm_leads;
DROP FUNCTION IF EXISTS public.trg_crm_leads_set_closed_at();

DROP INDEX IF EXISTS public.idx_crm_leads_status_created;
DROP INDEX IF EXISTS public.idx_crm_leads_closed_at;

ALTER TABLE public.crm_leads
  DROP COLUMN IF EXISTS closed_at,
  DROP COLUMN IF EXISTS realized_revenue_inr,
  DROP COLUMN IF EXISTS expected_revenue_inr,
  DROP COLUMN IF EXISTS booking_value_inr,
  DROP COLUMN IF EXISTS estimated_deal_value_inr;
