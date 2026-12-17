-- ==============================================================================
-- PHASE 9 ROLLBACK SCRIPT
-- Target: Staging Supabase (bhwoenqfxbgkbrsmahjt) ONLY
-- ==============================================================================

DROP FUNCTION IF EXISTS public.approve_consultant_commission_phase9(UUID);
DROP FUNCTION IF EXISTS public.confirm_property_booking_phase9(UUID, TEXT);
DROP FUNCTION IF EXISTS public.prevent_ledger_mutation() CASCADE;

DROP TABLE IF EXISTS public.crm_financial_ledger;
DROP TABLE IF EXISTS public.crm_booking_refunds;
DROP TABLE IF EXISTS public.crm_consultant_commissions;
DROP TABLE IF EXISTS public.crm_brokerage_receivables;
DROP TABLE IF EXISTS public.crm_customer_payments;
DROP TABLE IF EXISTS public.crm_booking_status_history;
DROP TABLE IF EXISTS public.crm_property_bookings;

NOTIFY pgrst, 'reload schema';
