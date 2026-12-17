-- ==============================================================================
-- PHASE 10 MIGRATION: BUSINESS AUTOMATION & INTELLIGENCE COMMAND CENTRE
-- Target: Staging Supabase (bhwoenqfxbgkbrsmahjt) ONLY
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.crm_bi_automation_rules (
  rule_key TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL CHECK (
    category IN (
      'lead_management', 'sales_followup', 'booking_management',
      'financial_management', 'interior_operations', 'management_intelligence'
    )
  ),
  severity TEXT NOT NULL DEFAULT 'medium' CHECK (severity IN ('critical', 'high', 'medium', 'low')),
  target_role TEXT NOT NULL DEFAULT 'admin',
  cooldown_hours INT NOT NULL DEFAULT 24 CHECK (cooldown_hours >= 0),
  is_enabled BOOLEAN NOT NULL DEFAULT true,
  auto_dispatch_messaging BOOLEAN NOT NULL DEFAULT false CHECK (auto_dispatch_messaging = false),
  last_evaluated_at TIMESTAMPTZ,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.crm_bi_automation_rules (rule_key, name, description, category, severity, target_role, cooldown_hours)
VALUES
  ('bi_unassigned_lead', 'Unassigned Lead Alert', 'Alert when active leads have no assigned consultant.', 'lead_management', 'high', 'admin', 12),
  ('bi_overdue_followup', 'Overdue Follow-Up Escalation', 'Escalate overdue follow-up tasks across team.', 'sales_followup', 'critical', 'agent', 12),
  ('bi_booking_awaiting_confirm', 'Booking Awaiting Confirmation', 'Flag draft/initiated bookings awaiting Admin confirmation.', 'booking_management', 'high', 'admin', 24),
  ('bi_overdue_collection', 'Overdue Customer Collection', 'Alert on overdue customer payment milestones.', 'financial_management', 'critical', 'admin', 24),
  ('bi_brokerage_overdue', 'Overdue Brokerage Receivable', 'Alert on overdue builder brokerage invoices.', 'financial_management', 'high', 'admin', 24),
  ('bi_commission_pending_approval', 'Commission Awaiting Approval', 'Alert when estimated commissions await Admin approval.', 'financial_management', 'medium', 'admin', 48),
  ('bi_interior_project_delayed', 'Interior Project Delay Alert', 'Alert on delayed interior projects or overdue milestones.', 'interior_operations', 'high', 'interior_staff', 24),
  ('bi_monthly_target_risk', 'Monthly 5-Deal Target Risk', 'Management alert when monthly closures pace below target.', 'management_intelligence', 'high', 'admin', 72)
ON CONFLICT (rule_key) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.crm_bi_automation_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rules_evaluated INT NOT NULL DEFAULT 0,
  recommendations_created INT NOT NULL DEFAULT 0,
  duplicates_prevented INT NOT NULL DEFAULT 0,
  failed_count INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('running', 'completed', 'failed')),
  error_summary TEXT,
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.crm_bi_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  notification_type TEXT NOT NULL CHECK (
    notification_type IN ('lead', 'followup', 'booking', 'payment', 'brokerage', 'commission', 'interior', 'management')
  ),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('critical', 'high', 'medium', 'low')),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  deep_link TEXT,
  is_read BOOLEAN NOT NULL DEFAULT false,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.crm_bi_forecast_assumptions (
  id TEXT PRIMARY KEY DEFAULT 'default',
  new_weight NUMERIC(4,2) NOT NULL DEFAULT 0.10 CHECK (new_weight BETWEEN 0 AND 1),
  contacted_weight NUMERIC(4,2) NOT NULL DEFAULT 0.20 CHECK (contacted_weight BETWEEN 0 AND 1),
  qualified_weight NUMERIC(4,2) NOT NULL DEFAULT 0.40 CHECK (qualified_weight BETWEEN 0 AND 1),
  site_visit_weight NUMERIC(4,2) NOT NULL DEFAULT 0.55 CHECK (site_visit_weight BETWEEN 0 AND 1),
  negotiation_weight NUMERIC(4,2) NOT NULL DEFAULT 0.75 CHECK (negotiation_weight BETWEEN 0 AND 1),
  monthly_booking_target INT NOT NULL DEFAULT 5 CHECK (monthly_booking_target >= 1),
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.crm_bi_forecast_assumptions (id) VALUES ('default') ON CONFLICT (id) DO NOTHING;

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'crm_bi_automation_rules', 'crm_bi_automation_runs',
    'crm_bi_notifications', 'crm_bi_forecast_assumptions'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', t);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon;', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated;', t);
    EXECUTE format('GRANT ALL ON TABLE public.%I TO service_role;', t);
  END LOOP;
END $$;

DROP POLICY IF EXISTS "Active staff read bi rules" ON public.crm_bi_automation_rules;
CREATE POLICY "Active staff read bi rules"
  ON public.crm_bi_automation_rules FOR SELECT TO authenticated
  USING (public.is_active_interior_or_crm_staff(auth.uid()));

DROP POLICY IF EXISTS "Admin manage bi rules" ON public.crm_bi_automation_rules;
CREATE POLICY "Admin manage bi rules"
  ON public.crm_bi_automation_rules FOR ALL TO authenticated
  USING (public.is_crm_admin(auth.uid()))
  WITH CHECK (public.is_crm_admin(auth.uid()));

DROP POLICY IF EXISTS "Manager or admin read bi runs" ON public.crm_bi_automation_runs;
CREATE POLICY "Manager or admin read bi runs"
  ON public.crm_bi_automation_runs FOR SELECT TO authenticated
  USING (public.is_crm_manager_or_admin(auth.uid()));

DROP POLICY IF EXISTS "Admin insert bi runs" ON public.crm_bi_automation_runs;
CREATE POLICY "Admin insert bi runs"
  ON public.crm_bi_automation_runs FOR INSERT TO authenticated
  WITH CHECK (public.is_crm_admin(auth.uid()));

DROP POLICY IF EXISTS "Users read own bi notifications" ON public.crm_bi_notifications;
CREATE POLICY "Users read own bi notifications"
  ON public.crm_bi_notifications FOR SELECT TO authenticated
  USING (public.is_active_interior_or_crm_staff(auth.uid()) AND user_id = auth.uid());

DROP POLICY IF EXISTS "Users update own bi notifications" ON public.crm_bi_notifications;
CREATE POLICY "Users update own bi notifications"
  ON public.crm_bi_notifications FOR UPDATE TO authenticated
  USING (public.is_active_interior_or_crm_staff(auth.uid()) AND user_id = auth.uid())
  WITH CHECK (public.is_active_interior_or_crm_staff(auth.uid()) AND user_id = auth.uid());

DROP POLICY IF EXISTS "Admin insert bi notifications" ON public.crm_bi_notifications;
CREATE POLICY "Admin insert bi notifications"
  ON public.crm_bi_notifications FOR INSERT TO authenticated
  WITH CHECK (public.is_crm_admin(auth.uid()));

DROP POLICY IF EXISTS "Active staff read forecast assumptions" ON public.crm_bi_forecast_assumptions;
CREATE POLICY "Active staff read forecast assumptions"
  ON public.crm_bi_forecast_assumptions FOR SELECT TO authenticated
  USING (public.is_active_interior_or_crm_staff(auth.uid()));

DROP POLICY IF EXISTS "Admin manage forecast assumptions" ON public.crm_bi_forecast_assumptions;
CREATE POLICY "Admin manage forecast assumptions"
  ON public.crm_bi_forecast_assumptions FOR ALL TO authenticated
  USING (public.is_crm_admin(auth.uid()))
  WITH CHECK (public.is_crm_admin(auth.uid()));

CREATE OR REPLACE FUNCTION public.mark_bi_notification_read_phase10(p_notification_id UUID)
RETURNS public.crm_bi_notifications
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_row public.crm_bi_notifications%ROWTYPE;
BEGIN
  IF v_uid IS NULL OR NOT public.is_active_interior_or_crm_staff(v_uid) THEN
    RAISE EXCEPTION 'Access denied: active staff required';
  END IF;

  UPDATE public.crm_bi_notifications
  SET is_read = true, read_at = pg_catalog.now()
  WHERE id = p_notification_id AND user_id = v_uid
  RETURNING * INTO v_row;

  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'Notification not found or access denied';
  END IF;
  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.mark_bi_notification_read_phase10(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_bi_notification_read_phase10(UUID) TO authenticated;

NOTIFY pgrst, 'reload schema';
