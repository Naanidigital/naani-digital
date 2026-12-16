-- Rollback: 20261216000000_crm_campaign_contacts_pool_rollback.sql
DROP POLICY IF EXISTS "Staff manage crm_campaign_contacts" ON public.crm_campaign_contacts;
DROP POLICY IF EXISTS "Service role full access crm_campaign_contacts" ON public.crm_campaign_contacts;
DROP TABLE IF EXISTS public.crm_campaign_contacts;
NOTIFY pgrst, 'reload schema';
