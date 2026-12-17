-- ==============================================================================
-- PHASE 9 MIGRATION: BOOKINGS, COMMISSIONS & REVENUE MANAGEMENT
-- Target: Staging Supabase (bhwoenqfxbgkbrsmahjt) ONLY
-- ==============================================================================

-- 1. Property Bookings
CREATE TABLE IF NOT EXISTS public.crm_property_bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_reference TEXT UNIQUE NOT NULL,
  customer_id UUID NOT NULL REFERENCES public.crm_customers(id) ON DELETE RESTRICT,
  lead_id UUID REFERENCES public.crm_leads(id) ON DELETE SET NULL,
  project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
  project_name TEXT,
  builder_name TEXT,
  assigned_consultant_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  booking_date DATE NOT NULL DEFAULT CURRENT_DATE,
  tower_block TEXT NOT NULL DEFAULT '',
  unit_number TEXT NOT NULL,
  floor_number TEXT,
  bhk TEXT,
  super_built_up_sqft NUMERIC(10,2),
  unit_price_inr NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (unit_price_inr >= 0),
  agreement_value_inr NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (agreement_value_inr >= 0),
  additional_charges_inr NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (additional_charges_inr >= 0),
  discounts_inr NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (discounts_inr >= 0),
  final_booking_value_inr NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (final_booking_value_inr >= 0),
  booking_source TEXT NOT NULL DEFAULT 'direct',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (
    status IN (
      'draft', 'booking_initiated', 'token_received', 'booking_confirmed',
      'agreement_pending', 'agreement_completed', 'registration_pending',
      'registered', 'cancelled', 'refunded'
    )
  ),
  confirmation_evidence TEXT,
  confirmed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  confirmed_at TIMESTAMPTZ,
  internal_remarks TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  modified_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Prevent duplicate active bookings for the same unit
CREATE UNIQUE INDEX IF NOT EXISTS uq_active_unit_booking
  ON public.crm_property_bookings (COALESCE(project_id, '00000000-0000-0000-0000-000000000000'::uuid), tower_block, unit_number)
  WHERE status NOT IN ('cancelled', 'refunded');

CREATE TABLE IF NOT EXISTS public.crm_booking_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES public.crm_property_bookings(id) ON DELETE CASCADE,
  from_status TEXT,
  to_status TEXT NOT NULL,
  reason TEXT,
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Customer Payment Collection Schedule
CREATE TABLE IF NOT EXISTS public.crm_customer_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES public.crm_property_bookings(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.crm_customers(id) ON DELETE RESTRICT,
  milestone_name TEXT NOT NULL,
  due_date DATE,
  amount_due_inr NUMERIC(14,2) NOT NULL CHECK (amount_due_inr >= 0),
  amount_received_inr NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (amount_received_inr >= 0),
  payment_date DATE,
  payment_mode TEXT,
  transaction_reference TEXT,
  receipt_reference TEXT,
  is_verified BOOLEAN NOT NULL DEFAULT false,
  verified_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'upcoming' CHECK (
    status IN ('upcoming', 'due', 'partially_paid', 'paid', 'overdue', 'waived', 'cancelled')
  ),
  notes TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_customer_payment_tx_ref
  ON public.crm_customer_payments (transaction_reference)
  WHERE transaction_reference IS NOT NULL AND transaction_reference <> '';

-- 3. Builder Payment & Brokerage Receivables
CREATE TABLE IF NOT EXISTS public.crm_brokerage_receivables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID UNIQUE NOT NULL REFERENCES public.crm_property_bookings(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.crm_customers(id) ON DELETE RESTRICT,
  project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
  builder_name TEXT NOT NULL,
  agreement_type TEXT NOT NULL DEFAULT 'pct_agreement' CHECK (
    agreement_type IN ('pct_agreement', 'pct_eligible_base', 'fixed', 'manual_adjusted')
  ),
  brokerage_pct NUMERIC(6,3) DEFAULT 0 CHECK (brokerage_pct >= 0 AND brokerage_pct <= 100),
  fixed_brokerage_inr NUMERIC(14,2) DEFAULT 0 CHECK (fixed_brokerage_inr >= 0),
  commission_base_inr NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (commission_base_inr >= 0),
  expected_brokerage_inr NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (expected_brokerage_inr >= 0),
  eligible_brokerage_inr NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (eligible_brokerage_inr >= 0),
  actual_received_inr NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (actual_received_inr >= 0),
  invoice_number TEXT,
  invoice_date DATE,
  expected_payment_date DATE,
  status TEXT NOT NULL DEFAULT 'eligibility_pending' CHECK (
    status IN (
      'not_eligible', 'eligibility_pending', 'eligible', 'invoice_pending',
      'invoiced', 'partially_received', 'received', 'disputed', 'cancelled'
    )
  ),
  adjustment_reason TEXT,
  approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Sales Consultant Commission Management
CREATE TABLE IF NOT EXISTS public.crm_consultant_commissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES public.crm_property_bookings(id) ON DELETE CASCADE,
  consultant_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
  builder_name TEXT,
  deal_value_inr NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (deal_value_inr >= 0),
  commission_model TEXT NOT NULL DEFAULT 'pct_brokerage_received' CHECK (
    commission_model IN ('fixed_per_booking', 'pct_booking_value', 'pct_brokerage_received', 'custom_approved')
  ),
  commission_pct NUMERIC(6,3) DEFAULT 0 CHECK (commission_pct >= 0 AND commission_pct <= 100),
  fixed_commission_inr NUMERIC(14,2) DEFAULT 0 CHECK (fixed_commission_inr >= 0),
  gross_commission_inr NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (gross_commission_inr >= 0),
  deductions_inr NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (deductions_inr >= 0),
  net_commission_inr NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (net_commission_inr >= 0),
  eligibility_condition TEXT,
  lifecycle_stage TEXT NOT NULL DEFAULT 'estimated' CHECK (
    lifecycle_stage IN (
      'estimated', 'eligibility_checked', 'approved',
      'payable', 'payout_initiated', 'payout_completed', 'cancelled'
    )
  ),
  approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  payout_date DATE,
  transaction_reference TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Cancellations & Refunds
CREATE TABLE IF NOT EXISTS public.crm_booking_refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID UNIQUE NOT NULL REFERENCES public.crm_property_bookings(id) ON DELETE RESTRICT,
  customer_id UUID NOT NULL REFERENCES public.crm_customers(id) ON DELETE RESTRICT,
  cancellation_request_date DATE NOT NULL DEFAULT CURRENT_DATE,
  cancellation_reason TEXT NOT NULL,
  requested_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  booking_amount_received_inr NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (booking_amount_received_inr >= 0),
  deductions_inr NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (deductions_inr >= 0),
  refund_amount_inr NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (refund_amount_inr >= 0),
  refunded_so_far_inr NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (refunded_so_far_inr >= 0),
  refund_due_date DATE,
  actual_refund_date DATE,
  refund_transaction_reference TEXT,
  status TEXT NOT NULL DEFAULT 'requested' CHECK (
    status IN ('requested', 'under_review', 'approved', 'partially_refunded', 'refunded', 'rejected')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. Unified Immutable Financial Ledger (13 categories)
CREATE TABLE IF NOT EXISTS public.crm_financial_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_key TEXT UNIQUE,
  category TEXT NOT NULL CHECK (
    category IN (
      'property_booking_value',
      'customer_collections',
      'brokerage_receivable',
      'brokerage_collected',
      'agent_commission_expense',
      'agent_commission_payable',
      'agent_commission_paid',
      'interior_quotation_value',
      'interior_approved_contract_value',
      'interior_customer_collections',
      'interior_project_expenses',
      'refunds',
      'adjustments'
    )
  ),
  direction TEXT NOT NULL DEFAULT 'credit' CHECK (direction IN ('credit', 'debit')),
  amount_inr NUMERIC(14,2) NOT NULL CHECK (amount_inr >= 0),
  booking_id UUID REFERENCES public.crm_property_bookings(id) ON DELETE SET NULL,
  interior_project_id UUID REFERENCES public.crm_interior_projects(id) ON DELETE SET NULL,
  customer_id UUID REFERENCES public.crm_customers(id) ON DELETE SET NULL,
  reference_id TEXT,
  description TEXT NOT NULL,
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.prevent_ledger_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'crm_financial_ledger is immutable; record an adjustment entry instead of mutating historical rows';
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_ledger_mutation ON public.crm_financial_ledger;
CREATE TRIGGER trg_prevent_ledger_mutation
  BEFORE UPDATE OR DELETE ON public.crm_financial_ledger
  FOR EACH ROW EXECUTE FUNCTION public.prevent_ledger_mutation();

-- RLS Enablement
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'crm_property_bookings', 'crm_booking_status_history', 'crm_customer_payments',
    'crm_brokerage_receivables', 'crm_consultant_commissions', 'crm_booking_refunds',
    'crm_financial_ledger'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', t);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon;', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated;', t);
    EXECUTE format('GRANT ALL ON TABLE public.%I TO service_role;', t);
  END LOOP;
END $$;

DROP POLICY IF EXISTS "Hybrid access crm_property_bookings" ON public.crm_property_bookings;
CREATE POLICY "Hybrid access crm_property_bookings"
  ON public.crm_property_bookings FOR ALL TO authenticated
  USING (
    public.is_active_crm_staff(auth.uid())
    AND (
      public.is_crm_manager_or_admin(auth.uid())
      OR assigned_consultant_id = auth.uid()
      OR created_by = auth.uid()
    )
  )
  WITH CHECK (
    public.is_active_crm_staff(auth.uid())
    AND (
      public.is_crm_manager_or_admin(auth.uid())
      OR assigned_consultant_id = auth.uid()
      OR created_by = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Active staff read booking_status_history" ON public.crm_booking_status_history;
CREATE POLICY "Active staff read booking_status_history"
  ON public.crm_booking_status_history FOR SELECT TO authenticated
  USING (public.is_active_crm_staff(auth.uid()));

DROP POLICY IF EXISTS "Active staff insert booking_status_history" ON public.crm_booking_status_history;
CREATE POLICY "Active staff insert booking_status_history"
  ON public.crm_booking_status_history FOR INSERT TO authenticated
  WITH CHECK (public.is_active_crm_staff(auth.uid()));

DROP POLICY IF EXISTS "Hybrid access crm_customer_payments" ON public.crm_customer_payments;
CREATE POLICY "Hybrid access crm_customer_payments"
  ON public.crm_customer_payments FOR ALL TO authenticated
  USING (public.is_crm_manager_or_admin(auth.uid()) OR created_by = auth.uid())
  WITH CHECK (public.is_crm_manager_or_admin(auth.uid()) OR created_by = auth.uid());

DROP POLICY IF EXISTS "Admin or manager access crm_brokerage_receivables" ON public.crm_brokerage_receivables;
CREATE POLICY "Admin or manager access crm_brokerage_receivables"
  ON public.crm_brokerage_receivables FOR ALL TO authenticated
  USING (public.is_crm_manager_or_admin(auth.uid()))
  WITH CHECK (public.is_crm_admin(auth.uid()));

DROP POLICY IF EXISTS "Hybrid access crm_consultant_commissions" ON public.crm_consultant_commissions;
CREATE POLICY "Hybrid access crm_consultant_commissions"
  ON public.crm_consultant_commissions FOR SELECT TO authenticated
  USING (
    public.is_active_crm_staff(auth.uid())
    AND (public.is_crm_admin(auth.uid()) OR consultant_id = auth.uid())
  );

DROP POLICY IF EXISTS "Admin manage crm_consultant_commissions" ON public.crm_consultant_commissions;
CREATE POLICY "Admin manage crm_consultant_commissions"
  ON public.crm_consultant_commissions FOR ALL TO authenticated
  USING (public.is_crm_admin(auth.uid()))
  WITH CHECK (public.is_crm_admin(auth.uid()));

DROP POLICY IF EXISTS "Admin manage crm_booking_refunds" ON public.crm_booking_refunds;
CREATE POLICY "Admin manage crm_booking_refunds"
  ON public.crm_booking_refunds FOR ALL TO authenticated
  USING (public.is_crm_manager_or_admin(auth.uid()))
  WITH CHECK (public.is_crm_admin(auth.uid()));

DROP POLICY IF EXISTS "Admin read crm_financial_ledger" ON public.crm_financial_ledger;
CREATE POLICY "Admin read crm_financial_ledger"
  ON public.crm_financial_ledger FOR SELECT TO authenticated
  USING (public.is_crm_admin(auth.uid()));

DROP POLICY IF EXISTS "Admin insert crm_financial_ledger" ON public.crm_financial_ledger;
CREATE POLICY "Admin insert crm_financial_ledger"
  ON public.crm_financial_ledger FOR INSERT TO authenticated
  WITH CHECK (public.is_crm_admin(auth.uid()));

-- Admin-only Financial Governance RPCs
CREATE OR REPLACE FUNCTION public.confirm_property_booking_phase9(
  p_booking_id UUID,
  p_evidence TEXT
)
RETURNS public.crm_property_bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_row public.crm_property_bookings%ROWTYPE;
BEGIN
  IF v_uid IS NULL OR NOT public.is_crm_admin(v_uid) THEN
    RAISE EXCEPTION 'Access denied: administrator privileges required to confirm booking';
  END IF;
  IF pg_catalog.btrim(COALESCE(p_evidence, '')) = '' THEN
    RAISE EXCEPTION 'Confirmation evidence is required';
  END IF;

  SELECT * INTO v_row FROM public.crm_property_bookings WHERE id = p_booking_id FOR UPDATE;
  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'Booking not found';
  END IF;

  UPDATE public.crm_property_bookings
  SET status = 'booking_confirmed',
      confirmation_evidence = p_evidence,
      confirmed_by = v_uid,
      confirmed_at = pg_catalog.now(),
      modified_by = v_uid,
      updated_at = pg_catalog.now()
  WHERE id = p_booking_id
  RETURNING * INTO v_row;

  INSERT INTO public.crm_booking_status_history (booking_id, from_status, to_status, reason, actor_id)
  VALUES (p_booking_id, v_row.status, 'booking_confirmed', p_evidence, v_uid);

  RETURN v_row;
END;
$$;

CREATE OR REPLACE FUNCTION public.approve_consultant_commission_phase9(
  p_commission_id UUID
)
RETURNS public.crm_consultant_commissions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_row public.crm_consultant_commissions%ROWTYPE;
BEGIN
  IF v_uid IS NULL OR NOT public.is_crm_admin(v_uid) THEN
    RAISE EXCEPTION 'Access denied: administrator privileges required to approve commission';
  END IF;

  UPDATE public.crm_consultant_commissions
  SET lifecycle_stage = 'approved',
      approved_by = v_uid,
      approved_at = pg_catalog.now(),
      updated_at = pg_catalog.now()
  WHERE id = p_commission_id
  RETURNING * INTO v_row;

  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'Commission record not found';
  END IF;

  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.confirm_property_booking_phase9(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirm_property_booking_phase9(UUID, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.approve_consultant_commission_phase9(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_consultant_commission_phase9(UUID) TO authenticated;

NOTIFY pgrst, 'reload schema';
