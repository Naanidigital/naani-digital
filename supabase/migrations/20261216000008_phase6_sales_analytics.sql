-- ==============================================================================
-- PHASE 6 MIGRATION: SALES ANALYTICS, MONTHLY TARGETS & REVENUE FIELDS
-- Target: Staging Supabase (bhwoenqfxbgkbrsmahjt) ONLY
--
-- Additive, non-destructive changes:
-- 1. Optional deal/booking/revenue columns + closed_at on public.crm_leads
-- 2. Automatic closed_at lifecycle trigger on crm_leads status transitions
-- 3. public.crm_sales_targets table (default 5 closures/month) with hybrid RLS
-- ==============================================================================

-- 1. Optional additive deal & revenue columns on public.crm_leads
ALTER TABLE public.crm_leads
  ADD COLUMN IF NOT EXISTS estimated_deal_value_inr BIGINT CHECK (
    estimated_deal_value_inr IS NULL OR estimated_deal_value_inr >= 0
  ),
  ADD COLUMN IF NOT EXISTS booking_value_inr BIGINT CHECK (
    booking_value_inr IS NULL OR booking_value_inr >= 0
  ),
  ADD COLUMN IF NOT EXISTS expected_revenue_inr BIGINT CHECK (
    expected_revenue_inr IS NULL OR expected_revenue_inr >= 0
  ),
  ADD COLUMN IF NOT EXISTS realized_revenue_inr BIGINT CHECK (
    realized_revenue_inr IS NULL OR realized_revenue_inr >= 0
  ),
  ADD COLUMN IF NOT EXISTS closed_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_crm_leads_closed_at
  ON public.crm_leads (closed_at DESC)
  WHERE closed_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_crm_leads_status_created
  ON public.crm_leads (status, created_at DESC);

-- Backfill closed_at safely for pre-existing closed leads only if null
UPDATE public.crm_leads
SET closed_at = COALESCE(updated_at, created_at)
WHERE status IN ('closed_won', 'closed_lost')
  AND closed_at IS NULL;

-- Trigger to track closed_at accurately when leads move to/from closed states
CREATE OR REPLACE FUNCTION public.trg_crm_leads_set_closed_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.status IN ('closed_won', 'closed_lost') THEN
    IF NEW.closed_at IS NULL THEN
      IF TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM NEW.status THEN
        NEW.closed_at := pg_catalog.now();
      END IF;
    END IF;
  ELSE
    -- Reopening a previously closed lead clears closed_at
    IF TG_OP = 'UPDATE' AND OLD.status IN ('closed_won', 'closed_lost') THEN
      NEW.closed_at := NULL;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_crm_leads_set_closed_at ON public.crm_leads;
CREATE TRIGGER trg_crm_leads_set_closed_at
  BEFORE INSERT OR UPDATE ON public.crm_leads
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_crm_leads_set_closed_at();

-- 2. Monthly Sales Targets table (default goal: 5 closures per month)
CREATE TABLE IF NOT EXISTS public.crm_sales_targets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  target_month DATE NOT NULL,
  owner_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  target_closures INT NOT NULL DEFAULT 5 CHECK (target_closures >= 0),
  target_booking_value_inr BIGINT NOT NULL DEFAULT 0 CHECK (target_booking_value_inr >= 0),
  target_revenue_inr BIGINT NOT NULL DEFAULT 0 CHECK (target_revenue_inr >= 0),
  notes TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_crm_sales_targets_global_month
  ON public.crm_sales_targets (target_month)
  WHERE owner_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_crm_sales_targets_owner_month
  ON public.crm_sales_targets (target_month, owner_id)
  WHERE owner_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.trg_crm_sales_targets_bu()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  NEW.target_month := pg_catalog.date_trunc('month', NEW.target_month)::date;
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_crm_sales_targets_bu ON public.crm_sales_targets;
CREATE TRIGGER trg_crm_sales_targets_bu
  BEFORE INSERT OR UPDATE ON public.crm_sales_targets
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_crm_sales_targets_bu();

ALTER TABLE public.crm_sales_targets ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.crm_sales_targets FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.crm_sales_targets TO authenticated;
GRANT ALL ON TABLE public.crm_sales_targets TO service_role;

DROP POLICY IF EXISTS "Active CRM staff can read relevant targets" ON public.crm_sales_targets;
CREATE POLICY "Active CRM staff can read relevant targets"
  ON public.crm_sales_targets
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() IS NOT NULL
    AND public.is_active_crm_staff(auth.uid())
    AND (
      owner_id IS NULL
      OR public.is_crm_manager_or_admin(auth.uid())
      OR owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Admins can insert sales targets" ON public.crm_sales_targets;
CREATE POLICY "Admins can insert sales targets"
  ON public.crm_sales_targets
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() IS NOT NULL AND public.is_crm_admin(auth.uid())
  );

DROP POLICY IF EXISTS "Admins can update sales targets" ON public.crm_sales_targets;
CREATE POLICY "Admins can update sales targets"
  ON public.crm_sales_targets
  FOR UPDATE
  TO authenticated
  USING (
    auth.uid() IS NOT NULL AND public.is_crm_admin(auth.uid())
  )
  WITH CHECK (
    auth.uid() IS NOT NULL AND public.is_crm_admin(auth.uid())
  );

DROP POLICY IF EXISTS "Admins can delete sales targets" ON public.crm_sales_targets;
CREATE POLICY "Admins can delete sales targets"
  ON public.crm_sales_targets
  FOR DELETE
  TO authenticated
  USING (
    auth.uid() IS NOT NULL AND public.is_crm_admin(auth.uid())
  );

-- Seed default global monthly target (5 closures/month) for current month in IST
INSERT INTO public.crm_sales_targets (
  target_month,
  owner_id,
  target_closures,
  notes
)
VALUES (
  date_trunc('month', timezone('Asia/Kolkata', now()))::date,
  NULL,
  5,
  'Default monthly closure target: 5 deals/month'
)
ON CONFLICT DO NOTHING;
