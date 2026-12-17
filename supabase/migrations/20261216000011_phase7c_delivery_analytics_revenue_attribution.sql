-- ==============================================================================
-- PHASE 7C MIGRATION: WHATSAPP DELIVERY ANALYTICS & REVENUE ATTRIBUTION
-- Target: Staging Supabase (bhwoenqfxbgkbrsmahjt) ONLY
--
-- Additive, non-destructive changes:
-- 1. Optional is_test_fixture marker on crm_campaigns (to exclude fixtures from
--    business metrics without deleting staging test records)
-- 2. public.crm_attribution_config (Admin-configurable attribution windows)
-- 3. public.crm_campaign_attribution_events (Deterministic idempotent history)
-- 4. public.crm_campaign_attribution_adjustments (Append-only manual override log)
-- 5. public.crm_campaign_expenses (Optional INR campaign expense tracking)
-- 6. Strict Hybrid RLS + Admin-only financial / attribution governance RPCs
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. TEST FIXTURE FLAG ON CRM_CAMPAIGNS (Additive)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.check_crm_campaign_transitions()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
BEGIN
  IF auth.role() = 'service_role' OR (auth.role() IS NULL AND session_user <> 'authenticator') THEN
    NULL; -- Trusted service_role / direct database migration context
  ELSIF auth.role() = 'authenticated' AND v_uid IS NOT NULL THEN
    IF NOT public.is_active_crm_staff(v_uid) THEN
      RAISE EXCEPTION 'Access denied: active CRM staff session required';
    END IF;
    IF NEW.status IN ('queued', 'running')
       AND COALESCE(NEW.execution_disabled, true) = true
       AND (TG_OP = 'INSERT' OR NEW.status IS DISTINCT FROM OLD.status OR NEW.execution_disabled IS DISTINCT FROM OLD.execution_disabled) THEN
      RAISE EXCEPTION 'STAGING — CAMPAIGN EXECUTION DISABLED: Real WhatsApp campaign execution and worker dispatch are disabled in Phase 7B.';
    END IF;
    IF (NEW.status IN ('approved', 'rejected', 'scheduled', 'archived') AND NEW.status IS DISTINCT FROM OLD.status)
       OR (NEW.approved_by IS DISTINCT FROM OLD.approved_by AND NEW.approved_by IS NOT NULL) THEN
      IF NOT public.is_crm_admin(v_uid) THEN
        RAISE EXCEPTION 'Access denied: campaign approval, scheduling, and archiving require administrator privileges';
      END IF;
    END IF;
    IF NOT public.is_crm_manager_or_admin(v_uid) THEN
      IF OLD.owner_id IS DISTINCT FROM v_uid AND OLD.created_by IS DISTINCT FROM v_uid THEN
        RAISE EXCEPTION 'Access denied: agents can only modify their own draft campaigns';
      END IF;
      IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
        RAISE EXCEPTION 'Access denied: agents cannot reassign campaign ownership';
      END IF;
    END IF;
  ELSE
    RAISE EXCEPTION 'Access denied: unauthorized caller role (%)', COALESCE(auth.role(), 'none');
  END IF;

  IF NEW.approved_by IS NOT NULL AND NEW.approved_at IS NULL THEN
    NEW.approved_at := pg_catalog.now();
  END IF;

  RETURN NEW;
END;
$$;

ALTER TABLE public.crm_campaigns
  ADD COLUMN IF NOT EXISTS is_test_fixture BOOLEAN NOT NULL DEFAULT false;

UPDATE public.crm_campaigns
SET is_test_fixture = true
WHERE is_test_fixture = false
  AND (
    name ~* '(crash_test|consent_test|capacity_benchmark|gate2b|gate2e|lifecycle_camp|failure_recovery|recovery campaign|main_5k|campa_|campb_)'
  );

-- ------------------------------------------------------------------------------
-- 2. ATTRIBUTION CONFIGURATION (Admin-Configurable Windows & Rules)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.crm_attribution_config (
  id TEXT PRIMARY KEY DEFAULT 'default',
  first_touch_window_days INT NOT NULL DEFAULT 30 CHECK (first_touch_window_days BETWEEN 1 AND 365),
  last_touch_window_days INT NOT NULL DEFAULT 30 CHECK (last_touch_window_days BETWEEN 1 AND 365),
  assisted_window_days INT NOT NULL DEFAULT 60 CHECK (assisted_window_days BETWEEN 1 AND 365),
  require_interaction_evidence BOOLEAN NOT NULL DEFAULT true,
  exclude_test_fixtures_by_default BOOLEAN NOT NULL DEFAULT true,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.crm_attribution_config (id)
VALUES ('default')
ON CONFLICT (id) DO NOTHING;

-- ------------------------------------------------------------------------------
-- 3. DETERMINISTIC ATTRIBUTION HISTORY (Idempotent by attribution_key)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.crm_campaign_attribution_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attribution_key TEXT UNIQUE NOT NULL,
  campaign_id UUID NOT NULL REFERENCES public.crm_campaigns(id) ON DELETE CASCADE,
  lead_id UUID NOT NULL REFERENCES public.crm_leads(id) ON DELETE CASCADE,
  recipient_id UUID REFERENCES public.crm_campaign_recipients(id) ON DELETE SET NULL,
  attribution_model TEXT NOT NULL CHECK (
    attribution_model IN ('first_touch', 'last_touch', 'assisted', 'manual_override')
  ),
  attribution_role TEXT NOT NULL CHECK (
    attribution_role IN ('new_lead', 're_engaged', 'assisted_touch')
  ),
  source_event_type TEXT NOT NULL,
  source_event_id TEXT,
  source_event_at TIMESTAMPTZ NOT NULL,
  touch_window_days INT NOT NULL DEFAULT 30,
  attributed_booking_value_inr BIGINT NOT NULL DEFAULT 0,
  attributed_expected_revenue_inr BIGINT NOT NULL DEFAULT 0,
  attributed_realized_revenue_inr BIGINT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  is_manual_adjustment BOOLEAN NOT NULL DEFAULT false,
  adjustment_reason TEXT,
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_crm_attr_events_campaign
  ON public.crm_campaign_attribution_events (campaign_id, attribution_model, is_active);

CREATE INDEX IF NOT EXISTS idx_crm_attr_events_lead
  ON public.crm_campaign_attribution_events (lead_id, attribution_model, is_active);

-- ------------------------------------------------------------------------------
-- 4. MANUAL ATTRIBUTION OVERRIDE AUDIT TRAIL (Append-Only)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.crm_campaign_attribution_adjustments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id UUID NOT NULL REFERENCES public.crm_leads(id) ON DELETE CASCADE,
  previous_campaign_id UUID REFERENCES public.crm_campaigns(id) ON DELETE SET NULL,
  new_campaign_id UUID REFERENCES public.crm_campaigns(id) ON DELETE SET NULL,
  attribution_model TEXT NOT NULL CHECK (
    attribution_model IN ('first_touch', 'last_touch', 'assisted')
  ),
  reason TEXT NOT NULL,
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_crm_attr_adj_lead
  ON public.crm_campaign_attribution_adjustments (lead_id, created_at DESC);

-- ------------------------------------------------------------------------------
-- 5. OPTIONAL CAMPAIGN EXPENSES (INR — Admin Managed)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.crm_campaign_expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.crm_campaigns(id) ON DELETE CASCADE,
  expense_category TEXT NOT NULL CHECK (
    expense_category IN (
      'whatsapp_messaging',
      'advertising_spend',
      'creative_production',
      'agency_expenses',
      'other'
    )
  ),
  amount_inr NUMERIC(14,2) NOT NULL CHECK (amount_inr >= 0),
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  description TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_crm_campaign_expenses_campaign
  ON public.crm_campaign_expenses (campaign_id, expense_date DESC);

-- ------------------------------------------------------------------------------
-- 6. HYBRID ROW-LEVEL SECURITY (Inactive Blocked, Agent Scoped, Admin Finance)
-- ------------------------------------------------------------------------------
ALTER TABLE public.crm_attribution_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_campaign_attribution_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_campaign_attribution_adjustments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_campaign_expenses ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.crm_attribution_config FROM PUBLIC, anon;
REVOKE ALL ON TABLE public.crm_campaign_attribution_events FROM PUBLIC, anon;
REVOKE ALL ON TABLE public.crm_campaign_attribution_adjustments FROM PUBLIC, anon;
REVOKE ALL ON TABLE public.crm_campaign_expenses FROM PUBLIC, anon;

GRANT SELECT, INSERT, UPDATE ON TABLE public.crm_attribution_config TO authenticated;
GRANT ALL ON TABLE public.crm_attribution_config TO service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.crm_campaign_attribution_events TO authenticated;
GRANT ALL ON TABLE public.crm_campaign_attribution_events TO service_role;
GRANT SELECT, INSERT ON TABLE public.crm_campaign_attribution_adjustments TO authenticated;
GRANT ALL ON TABLE public.crm_campaign_attribution_adjustments TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.crm_campaign_expenses TO authenticated;
GRANT ALL ON TABLE public.crm_campaign_expenses TO service_role;

-- Config Policies
DROP POLICY IF EXISTS "Active staff read attribution config" ON public.crm_attribution_config;
CREATE POLICY "Active staff read attribution config"
  ON public.crm_attribution_config FOR SELECT TO authenticated
  USING (public.is_active_crm_staff(auth.uid()));

DROP POLICY IF EXISTS "Admins manage attribution config" ON public.crm_attribution_config;
CREATE POLICY "Admins manage attribution config"
  ON public.crm_attribution_config FOR ALL TO authenticated
  USING (public.is_crm_admin(auth.uid()))
  WITH CHECK (public.is_crm_admin(auth.uid()));

DROP POLICY IF EXISTS "Service role full access attribution config" ON public.crm_attribution_config;
CREATE POLICY "Service role full access attribution config"
  ON public.crm_attribution_config FOR ALL TO service_role
  USING (true) WITH CHECK (true);

-- Attribution Events Policies (Hybrid: Manager/Admin read all; Agent read permitted leads/own campaigns)
DROP POLICY IF EXISTS "Hybrid read attribution events" ON public.crm_campaign_attribution_events;
CREATE POLICY "Hybrid read attribution events"
  ON public.crm_campaign_attribution_events FOR SELECT TO authenticated
  USING (
    public.is_crm_manager_or_admin(auth.uid())
    OR (
      public.is_active_crm_staff(auth.uid())
      AND public.can_access_crm_lead(auth.uid(), lead_id)
      AND EXISTS (
        SELECT 1 FROM public.crm_campaigns c
        WHERE c.id = crm_campaign_attribution_events.campaign_id
          AND (c.owner_id = auth.uid() OR c.created_by = auth.uid())
      )
    )
  );

DROP POLICY IF EXISTS "Admins insert attribution events" ON public.crm_campaign_attribution_events;
CREATE POLICY "Admins insert attribution events"
  ON public.crm_campaign_attribution_events FOR INSERT TO authenticated
  WITH CHECK (public.is_crm_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins update attribution events" ON public.crm_campaign_attribution_events;
CREATE POLICY "Admins update attribution events"
  ON public.crm_campaign_attribution_events FOR UPDATE TO authenticated
  USING (public.is_crm_admin(auth.uid()))
  WITH CHECK (public.is_crm_admin(auth.uid()));

DROP POLICY IF EXISTS "Service role full access attribution events" ON public.crm_campaign_attribution_events;
CREATE POLICY "Service role full access attribution events"
  ON public.crm_campaign_attribution_events FOR ALL TO service_role
  USING (true) WITH CHECK (true);

-- Manual Attribution Adjustments Policies
DROP POLICY IF EXISTS "Managers read attribution adjustments" ON public.crm_campaign_attribution_adjustments;
CREATE POLICY "Managers read attribution adjustments"
  ON public.crm_campaign_attribution_adjustments FOR SELECT TO authenticated
  USING (public.is_crm_manager_or_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins insert attribution adjustments" ON public.crm_campaign_attribution_adjustments;
CREATE POLICY "Admins insert attribution adjustments"
  ON public.crm_campaign_attribution_adjustments FOR INSERT TO authenticated
  WITH CHECK (public.is_crm_admin(auth.uid()));

DROP POLICY IF EXISTS "Service role full access attribution adjustments" ON public.crm_campaign_attribution_adjustments;
CREATE POLICY "Service role full access attribution adjustments"
  ON public.crm_campaign_attribution_adjustments FOR ALL TO service_role
  USING (true) WITH CHECK (true);

-- Campaign Expenses Policies (Admin writes; Manager reads; Agent scoped only to own campaigns)
DROP POLICY IF EXISTS "Hybrid read campaign expenses" ON public.crm_campaign_expenses;
CREATE POLICY "Hybrid read campaign expenses"
  ON public.crm_campaign_expenses FOR SELECT TO authenticated
  USING (
    public.is_crm_manager_or_admin(auth.uid())
    OR (
      public.is_active_crm_staff(auth.uid())
      AND EXISTS (
        SELECT 1 FROM public.crm_campaigns c
        WHERE c.id = crm_campaign_expenses.campaign_id
          AND (c.owner_id = auth.uid() OR c.created_by = auth.uid())
      )
    )
  );

DROP POLICY IF EXISTS "Admins manage campaign expenses" ON public.crm_campaign_expenses;
CREATE POLICY "Admins manage campaign expenses"
  ON public.crm_campaign_expenses FOR ALL TO authenticated
  USING (public.is_crm_admin(auth.uid()))
  WITH CHECK (public.is_crm_admin(auth.uid()));

DROP POLICY IF EXISTS "Service role full access campaign expenses" ON public.crm_campaign_expenses;
CREATE POLICY "Service role full access campaign expenses"
  ON public.crm_campaign_expenses FOR ALL TO service_role
  USING (true) WITH CHECK (true);

-- ------------------------------------------------------------------------------
-- 7. SERVER-SIDE RPCS FOR ATTRIBUTION CONFIG, EXPENSES & MANUAL OVERRIDES
-- ------------------------------------------------------------------------------

-- A. Admin-only attribution window config update
CREATE OR REPLACE FUNCTION public.upsert_attribution_config_phase7c(
  p_first_touch_window_days INT DEFAULT 30,
  p_last_touch_window_days INT DEFAULT 30,
  p_assisted_window_days INT DEFAULT 60,
  p_require_interaction_evidence BOOLEAN DEFAULT true,
  p_exclude_test_fixtures_by_default BOOLEAN DEFAULT true
)
RETURNS public.crm_attribution_config
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_saved public.crm_attribution_config;
BEGIN
  IF v_uid IS NULL OR NOT public.is_crm_admin(v_uid) THEN
    RAISE EXCEPTION 'Access denied: attribution configuration requires administrator privileges';
  END IF;

  IF p_first_touch_window_days NOT BETWEEN 1 AND 365
     OR p_last_touch_window_days NOT BETWEEN 1 AND 365
     OR p_assisted_window_days NOT BETWEEN 1 AND 365 THEN
    RAISE EXCEPTION 'Attribution windows must be between 1 and 365 days';
  END IF;

  INSERT INTO public.crm_attribution_config (
    id,
    first_touch_window_days,
    last_touch_window_days,
    assisted_window_days,
    require_interaction_evidence,
    exclude_test_fixtures_by_default,
    updated_by,
    updated_at
  ) VALUES (
    'default',
    p_first_touch_window_days,
    p_last_touch_window_days,
    p_assisted_window_days,
    p_require_interaction_evidence,
    p_exclude_test_fixtures_by_default,
    v_uid,
    pg_catalog.now()
  )
  ON CONFLICT (id) DO UPDATE
  SET
    first_touch_window_days = EXCLUDED.first_touch_window_days,
    last_touch_window_days = EXCLUDED.last_touch_window_days,
    assisted_window_days = EXCLUDED.assisted_window_days,
    require_interaction_evidence = EXCLUDED.require_interaction_evidence,
    exclude_test_fixtures_by_default = EXCLUDED.exclude_test_fixtures_by_default,
    updated_by = v_uid,
    updated_at = pg_catalog.now()
  RETURNING * INTO v_saved;

  RETURN v_saved;
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_attribution_config_phase7c(INT, INT, INT, BOOLEAN, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_attribution_config_phase7c(INT, INT, INT, BOOLEAN, BOOLEAN) TO authenticated, service_role;

-- B. Admin-only add campaign expense
CREATE OR REPLACE FUNCTION public.add_campaign_expense_phase7c(
  p_campaign_id UUID,
  p_expense_category TEXT,
  p_amount_inr NUMERIC,
  p_expense_date DATE DEFAULT CURRENT_DATE,
  p_description TEXT DEFAULT NULL
)
RETURNS public.crm_campaign_expenses
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_saved public.crm_campaign_expenses;
BEGIN
  IF v_uid IS NULL OR NOT public.is_crm_admin(v_uid) THEN
    RAISE EXCEPTION 'Access denied: managing campaign expenses requires administrator privileges';
  END IF;

  IF p_amount_inr IS NULL OR p_amount_inr < 0 THEN
    RAISE EXCEPTION 'Expense amount must be zero or positive (INR)';
  END IF;

  INSERT INTO public.crm_campaign_expenses (
    campaign_id,
    expense_category,
    amount_inr,
    expense_date,
    description,
    created_by,
    updated_by
  ) VALUES (
    p_campaign_id,
    p_expense_category,
    p_amount_inr,
    COALESCE(p_expense_date, CURRENT_DATE),
    p_description,
    v_uid,
    v_uid
  )
  RETURNING * INTO v_saved;

  RETURN v_saved;
END;
$$;

REVOKE ALL ON FUNCTION public.add_campaign_expense_phase7c(UUID, TEXT, NUMERIC, DATE, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_campaign_expense_phase7c(UUID, TEXT, NUMERIC, DATE, TEXT) TO authenticated, service_role;

-- C. Admin-only delete campaign expense
CREATE OR REPLACE FUNCTION public.delete_campaign_expense_phase7c(
  p_expense_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT public.is_crm_admin(v_uid) THEN
    RAISE EXCEPTION 'Access denied: deleting campaign expenses requires administrator privileges';
  END IF;

  DELETE FROM public.crm_campaign_expenses
  WHERE id = p_expense_id;

  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_campaign_expense_phase7c(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_campaign_expense_phase7c(UUID) TO authenticated, service_role;

-- D. Admin-only manual attribution override with audit trail & duplicate revenue prevention
CREATE OR REPLACE FUNCTION public.adjust_lead_campaign_attribution_phase7c(
  p_lead_id UUID,
  p_new_campaign_id UUID,
  p_attribution_model TEXT DEFAULT 'last_touch',
  p_reason TEXT DEFAULT 'Manual attribution adjustment by administrator'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_email TEXT;
  v_lead public.crm_leads;
  v_prev_campaign_id UUID;
  v_attr_key TEXT;
  v_saved public.crm_campaign_attribution_events;
BEGIN
  IF v_uid IS NULL OR NOT public.is_crm_admin(v_uid) THEN
    RAISE EXCEPTION 'Access denied: manual attribution adjustment requires administrator privileges';
  END IF;

  IF p_attribution_model NOT IN ('first_touch', 'last_touch', 'assisted') THEN
    RAISE EXCEPTION 'Invalid attribution_model: %', p_attribution_model;
  END IF;

  IF pg_catalog.btrim(COALESCE(p_reason, '')) = '' THEN
    RAISE EXCEPTION 'Adjustment reason is required for audit trail';
  END IF;

  SELECT email INTO v_email
  FROM public.staff_profiles
  WHERE user_id = v_uid
  LIMIT 1;

  SELECT * INTO v_lead
  FROM public.crm_leads
  WHERE id = p_lead_id
  LIMIT 1;

  IF v_lead.id IS NULL THEN
    RAISE EXCEPTION 'CRM lead not found: %', p_lead_id;
  END IF;

  SELECT campaign_id INTO v_prev_campaign_id
  FROM public.crm_campaign_attribution_events
  WHERE lead_id = p_lead_id
    AND attribution_model IN (p_attribution_model, 'manual_override')
    AND is_active = true
  ORDER BY created_at DESC
  LIMIT 1;

  -- Deactivate prior active primary overrides for this lead + model to prevent duplicate revenue attribution
  IF p_attribution_model IN ('first_touch', 'last_touch') THEN
    UPDATE public.crm_campaign_attribution_events
    SET is_active = false, updated_at = pg_catalog.now()
    WHERE lead_id = p_lead_id
      AND attribution_model IN (p_attribution_model, 'manual_override')
      AND is_active = true;
  END IF;

  IF p_new_campaign_id IS NOT NULL THEN
    v_attr_key := 'manual:' || p_lead_id::text || ':' || p_attribution_model || ':' || p_new_campaign_id::text;

    INSERT INTO public.crm_campaign_attribution_events (
      attribution_key,
      campaign_id,
      lead_id,
      attribution_model,
      attribution_role,
      source_event_type,
      source_event_at,
      touch_window_days,
      attributed_booking_value_inr,
      attributed_expected_revenue_inr,
      attributed_realized_revenue_inr,
      is_active,
      is_manual_adjustment,
      adjustment_reason,
      actor_id
    ) VALUES (
      v_attr_key,
      p_new_campaign_id,
      p_lead_id,
      p_attribution_model,
      're_engaged',
      'manual_adjustment',
      pg_catalog.now(),
      365,
      CASE WHEN v_lead.status = 'closed_won' THEN COALESCE(v_lead.booking_value_inr, 0) ELSE 0 END,
      COALESCE(v_lead.expected_revenue_inr, 0),
      COALESCE(v_lead.realized_revenue_inr, 0),
      true,
      true,
      pg_catalog.btrim(p_reason),
      v_uid
    )
    ON CONFLICT (attribution_key) DO UPDATE
    SET
      is_active = true,
      is_manual_adjustment = true,
      adjustment_reason = pg_catalog.btrim(p_reason),
      attributed_booking_value_inr = EXCLUDED.attributed_booking_value_inr,
      attributed_expected_revenue_inr = EXCLUDED.attributed_expected_revenue_inr,
      attributed_realized_revenue_inr = EXCLUDED.attributed_realized_revenue_inr,
      actor_id = v_uid,
      updated_at = pg_catalog.now()
    RETURNING * INTO v_saved;
  END IF;

  INSERT INTO public.crm_campaign_attribution_adjustments (
    lead_id,
    previous_campaign_id,
    new_campaign_id,
    attribution_model,
    reason,
    actor_id,
    actor_email
  ) VALUES (
    p_lead_id,
    v_prev_campaign_id,
    p_new_campaign_id,
    p_attribution_model,
    pg_catalog.btrim(p_reason),
    v_uid,
    COALESCE(v_email, v_uid::text)
  );

  INSERT INTO public.crm_lead_activities (
    lead_id,
    actor_id,
    actor_email,
    activity_type,
    summary,
    after_values,
    metadata
  ) VALUES (
    p_lead_id,
    v_uid,
    COALESCE(v_email, v_uid::text),
    'customer_interaction',
    'Campaign attribution adjusted (' || p_attribution_model || '): ' || pg_catalog.btrim(p_reason),
    pg_catalog.jsonb_build_object('new_campaign_id', p_new_campaign_id, 'attribution_model', p_attribution_model),
    pg_catalog.jsonb_build_object('source', 'phase7c_attribution')
  );

  RETURN pg_catalog.jsonb_build_object(
    'adjusted', true,
    'lead_id', p_lead_id,
    'previous_campaign_id', v_prev_campaign_id,
    'new_campaign_id', p_new_campaign_id,
    'attribution_model', p_attribution_model,
    'event', CASE WHEN v_saved.id IS NOT NULL THEN pg_catalog.to_jsonb(v_saved) ELSE NULL END
  );
END;
$$;

REVOKE ALL ON FUNCTION public.adjust_lead_campaign_attribution_phase7c(UUID, UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.adjust_lead_campaign_attribution_phase7c(UUID, UUID, TEXT, TEXT) TO authenticated, service_role;

-- E. Idempotent Persistence of Computed Attribution Snapshot Events (Admin or Service Role)
CREATE OR REPLACE FUNCTION public.record_campaign_attribution_events_phase7c(
  p_events JSONB DEFAULT '[]'::jsonb
)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_ev JSONB;
  v_count INT := 0;
BEGIN
  IF auth.role() = 'service_role' THEN
    NULL;
  ELSIF v_uid IS NOT NULL AND public.is_crm_admin(v_uid) THEN
    NULL;
  ELSE
    RAISE EXCEPTION 'Access denied: recording persistent attribution events requires administrator or service role';
  END IF;

  FOR v_ev IN SELECT * FROM jsonb_array_elements(COALESCE(p_events, '[]'::jsonb))
  LOOP
    INSERT INTO public.crm_campaign_attribution_events (
      attribution_key,
      campaign_id,
      lead_id,
      recipient_id,
      attribution_model,
      attribution_role,
      source_event_type,
      source_event_id,
      source_event_at,
      touch_window_days,
      attributed_booking_value_inr,
      attributed_expected_revenue_inr,
      attributed_realized_revenue_inr,
      is_active,
      is_manual_adjustment,
      actor_id
    ) VALUES (
      v_ev->>'attribution_key',
      (v_ev->>'campaign_id')::uuid,
      (v_ev->>'lead_id')::uuid,
      NULLIF(v_ev->>'recipient_id', '')::uuid,
      v_ev->>'attribution_model',
      v_ev->>'attribution_role',
      COALESCE(v_ev->>'source_event_type', 'campaign_delivery'),
      v_ev->>'source_event_id',
      COALESCE((v_ev->>'source_event_at')::timestamptz, pg_catalog.now()),
      COALESCE((v_ev->>'touch_window_days')::int, 30),
      COALESCE((v_ev->>'attributed_booking_value_inr')::bigint, 0),
      COALESCE((v_ev->>'attributed_expected_revenue_inr')::bigint, 0),
      COALESCE((v_ev->>'attributed_realized_revenue_inr')::bigint, 0),
      true,
      false,
      v_uid
    )
    ON CONFLICT (attribution_key) DO NOTHING;

    IF FOUND THEN
      v_count := v_count + 1;
    END IF;
  END LOOP;

  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.record_campaign_attribution_events_phase7c(JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_campaign_attribution_events_phase7c(JSONB) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
