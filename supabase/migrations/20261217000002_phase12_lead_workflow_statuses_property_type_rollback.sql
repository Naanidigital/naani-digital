-- Rollback for 20261217000002_phase12_lead_workflow_statuses_property_type.sql
-- Non-destructive: drops added property_type constraint/column only if requested.
DROP INDEX IF EXISTS public.idx_crm_leads_property_type;
ALTER TABLE public.crm_leads DROP CONSTRAINT IF EXISTS chk_crm_leads_property_type;
-- Restore prior create_manual_crm_lead signature if rolling back 19-param function:
DROP FUNCTION IF EXISTS public.create_manual_crm_lead(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID, TIMESTAMPTZ, TEXT, TEXT, UUID, BIGINT, BIGINT, BIGINT, BIGINT, TEXT
);
