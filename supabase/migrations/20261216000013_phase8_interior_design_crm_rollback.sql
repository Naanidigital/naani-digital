-- ==============================================================================
-- PHASE 8 ROLLBACK SCRIPT
-- Target: Staging Supabase (bhwoenqfxbgkbrsmahjt) ONLY
-- ==============================================================================

DROP FUNCTION IF EXISTS public.initiate_interior_project_phase8(UUID, UUID, UUID, DATE, DATE);
DROP FUNCTION IF EXISTS public.convert_lead_to_interior_enquiry_phase8(UUID, TEXT, NUMERIC, TEXT);
DROP FUNCTION IF EXISTS public.is_active_interior_or_crm_staff(UUID);
DROP FUNCTION IF EXISTS public.validate_interior_project_completion() CASCADE;
DROP FUNCTION IF EXISTS public.validate_interior_payment_row() CASCADE;

DROP TABLE IF EXISTS public.crm_interior_payments;
DROP TABLE IF EXISTS public.crm_interior_procurement;
DROP TABLE IF EXISTS public.crm_interior_milestones;
DROP TABLE IF EXISTS public.crm_interior_projects;
DROP TABLE IF EXISTS public.crm_interior_design_proposals;
DROP TABLE IF EXISTS public.crm_interior_quotation_items;
DROP TABLE IF EXISTS public.crm_interior_quotations;
DROP TABLE IF EXISTS public.crm_interior_measurements;
DROP TABLE IF EXISTS public.crm_interior_status_history;
DROP TABLE IF EXISTS public.crm_interior_enquiries;
DROP TABLE IF EXISTS public.crm_customers;

NOTIFY pgrst, 'reload schema';
