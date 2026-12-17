-- ==============================================================================
-- PHASE 7D MIGRATION: INTELLIGENT FOLLOW-UP AUTOMATION
-- Target: Staging Supabase (bhwoenqfxbgkbrsmahjt) ONLY
--
-- Additive, non-destructive changes:
-- 1. public.crm_followup_automation_rules (Configurable non-messaging rules)
-- 2. public.crm_followup_recommendations (Idempotent Next-Best-Action queue)
-- 3. Hybrid RLS (Inactive staff blocked, Agent scoped to own/accessible leads)
-- 4. Safe RPCs (accept -> creates crm_follow_ups task; dismiss; admin toggle)
--    NOTE: Zero automatic WhatsApp or SMS dispatch.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.crm_followup_automation_rules (
  rule_key TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  trigger_type TEXT NOT NULL CHECK (
    trigger_type IN (
      'new_lead_sla',
      'hot_lead_inactivity',
      'post_visit_followup',
      'no_show_reengage',
      'negotiation_stalled',
      'overdue_escalation',
      'cold_lead_inactivity'
    )
  ),
  inactivity_hours INT NOT NULL DEFAULT 48 CHECK (inactivity_hours >= 0),
  due_offset_hours INT NOT NULL DEFAULT 2 CHECK (due_offset_hours >= 0),
  recommended_channel TEXT NOT NULL DEFAULT 'call' CHECK (recommended_channel IN ('call', 'whatsapp', 'meeting', 'email')),
  recommended_priority TEXT NOT NULL DEFAULT 'high' CHECK (recommended_priority IN ('low', 'medium', 'high', 'urgent')),
  is_enabled BOOLEAN NOT NULL DEFAULT true,
  auto_dispatch_messaging BOOLEAN NOT NULL DEFAULT false CHECK (auto_dispatch_messaging = false),
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.crm_followup_automation_rules (
  rule_key, name, description, trigger_type, inactivity_hours, due_offset_hours, recommended_channel, recommended_priority
) VALUES
  ('new_lead_2h_sla', 'New Lead 2-Hour SLA', 'Flag new enquiries with no scheduled or completed follow-up.', 'new_lead_sla', 2, 1, 'call', 'high'),
  ('hot_lead_inactivity_48h', 'Hot Lead Inactivity (48h)', 'Alert when hot/qualified buyers have no activity for 48+ hours.', 'hot_lead_inactivity', 48, 2, 'call', 'urgent'),
  ('post_visit_high_interest_24h', 'Post-Visit High-Interest Follow-Up', 'Recommend closing/proposal follow-up after a completed site visit.', 'post_visit_followup', 24, 4, 'call', 'urgent'),
  ('post_visit_no_show_reengage', 'Site Visit No-Show Re-Engagement', 'Recommend re-engagement call when a scheduled site visit is marked no_show.', 'no_show_reengage', 12, 4, 'call', 'high'),
  ('negotiation_stalled_72h', 'Negotiation Stalled (72h)', 'Flag negotiation-stage buyers with no follow-up or activity for 72+ hours.', 'negotiation_stalled', 72, 2, 'call', 'urgent'),
  ('overdue_followup_escalation', 'Overdue Follow-Up Escalation', 'Prioritise leads with overdue pending follow-ups.', 'overdue_escalation', 0, 1, 'call', 'urgent'),
  ('cold_lead_inactivity_7d', 'Dormant Lead Check-In (7d)', 'Surface contacted leads with no touchpoint for 7+ days.', 'cold_lead_inactivity', 168, 24, 'whatsapp', 'medium')
ON CONFLICT (rule_key) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.crm_followup_recommendations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recommendation_key TEXT UNIQUE NOT NULL,
  lead_id UUID NOT NULL REFERENCES public.crm_leads(id) ON DELETE CASCADE,
  assigned_to UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  rule_key TEXT NOT NULL REFERENCES public.crm_followup_automation_rules(rule_key) ON DELETE CASCADE,
  priority_score INT NOT NULL CHECK (priority_score BETWEEN 0 AND 100),
  urgency_tier TEXT NOT NULL CHECK (urgency_tier IN ('critical', 'high', 'medium', 'low')),
  reason_summary TEXT NOT NULL,
  recommended_action TEXT NOT NULL,
  recommended_channel TEXT NOT NULL CHECK (recommended_channel IN ('call', 'whatsapp', 'meeting', 'email')),
  recommended_due_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'task_created', 'dismissed', 'completed')),
  created_follow_up_id UUID REFERENCES public.crm_follow_ups(id) ON DELETE SET NULL,
  dismiss_reason TEXT,
  acted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  acted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_crm_followup_rec_lead_status
  ON public.crm_followup_recommendations (lead_id, status);

CREATE INDEX IF NOT EXISTS idx_crm_followup_rec_assigned_status
  ON public.crm_followup_recommendations (assigned_to, status, priority_score DESC);

ALTER TABLE public.crm_followup_automation_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_followup_recommendations ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.crm_followup_automation_rules FROM PUBLIC, anon;
REVOKE ALL ON TABLE public.crm_followup_recommendations FROM PUBLIC, anon;

GRANT SELECT ON TABLE public.crm_followup_automation_rules TO authenticated;
GRANT ALL ON TABLE public.crm_followup_automation_rules TO service_role;

GRANT SELECT, INSERT, UPDATE ON TABLE public.crm_followup_recommendations TO authenticated;
GRANT ALL ON TABLE public.crm_followup_recommendations TO service_role;

DROP POLICY IF EXISTS "Active staff read followup automation rules" ON public.crm_followup_automation_rules;
CREATE POLICY "Active staff read followup automation rules"
  ON public.crm_followup_automation_rules FOR SELECT TO authenticated
  USING (public.is_active_crm_staff(auth.uid()));

DROP POLICY IF EXISTS "Admins manage followup automation rules" ON public.crm_followup_automation_rules;
CREATE POLICY "Admins manage followup automation rules"
  ON public.crm_followup_automation_rules FOR ALL TO authenticated
  USING (public.is_crm_admin(auth.uid()))
  WITH CHECK (public.is_crm_admin(auth.uid()));

DROP POLICY IF EXISTS "Hybrid read followup recommendations" ON public.crm_followup_recommendations;
CREATE POLICY "Hybrid read followup recommendations"
  ON public.crm_followup_recommendations FOR SELECT TO authenticated
  USING (
    public.is_active_crm_staff(auth.uid())
    AND (
      public.is_crm_manager_or_admin(auth.uid())
      OR assigned_to = auth.uid()
      OR public.can_access_crm_lead(auth.uid(), lead_id)
    )
  );

DROP POLICY IF EXISTS "Hybrid write followup recommendations" ON public.crm_followup_recommendations;
CREATE POLICY "Hybrid write followup recommendations"
  ON public.crm_followup_recommendations FOR ALL TO authenticated
  USING (
    public.is_active_crm_staff(auth.uid())
    AND (
      public.is_crm_manager_or_admin(auth.uid())
      OR assigned_to = auth.uid()
      OR public.can_access_crm_lead(auth.uid(), lead_id)
    )
  )
  WITH CHECK (
    public.is_active_crm_staff(auth.uid())
    AND (
      public.is_crm_manager_or_admin(auth.uid())
      OR assigned_to = auth.uid()
      OR public.can_access_crm_lead(auth.uid(), lead_id)
    )
  );

-- RPC: Accept a recommendation -> create real crm_follow_ups task (NO auto WhatsApp/SMS)
CREATE OR REPLACE FUNCTION public.accept_followup_recommendation_phase7d(
  p_recommendation_id UUID,
  p_scheduled_at TIMESTAMPTZ DEFAULT NULL,
  p_follow_up_type TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_rec public.crm_followup_recommendations%ROWTYPE;
  v_fu_id UUID;
  v_type TEXT;
  v_sched TIMESTAMPTZ;
BEGIN
  IF v_uid IS NULL OR NOT public.is_active_crm_staff(v_uid) THEN
    RAISE EXCEPTION 'Access denied: active CRM staff session required';
  END IF;

  SELECT * INTO v_rec
  FROM public.crm_followup_recommendations
  WHERE id = p_recommendation_id
  FOR UPDATE;

  IF v_rec.id IS NULL THEN
    RAISE EXCEPTION 'Recommendation not found';
  END IF;

  IF NOT public.is_crm_manager_or_admin(v_uid) AND NOT public.can_access_crm_lead(v_uid, v_rec.lead_id) THEN
    RAISE EXCEPTION 'Access denied: cannot act on recommendation for unassigned lead';
  END IF;

  IF v_rec.created_follow_up_id IS NOT NULL THEN
    RETURN pg_catalog.jsonb_build_object(
      'status', 'already_created',
      'recommendation_id', v_rec.id,
      'follow_up_id', v_rec.created_follow_up_id
    );
  END IF;

  v_type := COALESCE(NULLIF(pg_catalog.btrim(p_follow_up_type), ''), v_rec.recommended_channel, 'call');
  IF v_type NOT IN ('call', 'whatsapp', 'email', 'meeting', 'other') THEN
    v_type := 'call';
  END IF;
  v_sched := COALESCE(p_scheduled_at, v_rec.recommended_due_at, pg_catalog.now() + interval '2 hours');

  INSERT INTO public.crm_follow_ups (
    lead_id,
    assigned_to,
    scheduled_at,
    follow_up_type,
    purpose,
    notes,
    priority,
    status,
    created_by
  ) VALUES (
    v_rec.lead_id,
    COALESCE(v_rec.assigned_to, v_uid),
    v_sched,
    v_type,
    v_rec.recommended_action,
    COALESCE(NULLIF(pg_catalog.btrim(p_notes), ''), v_rec.reason_summary),
    CASE WHEN v_rec.urgency_tier IN ('critical', 'high') THEN 'urgent' ELSE 'high' END,
    'pending',
    v_uid
  )
  RETURNING id INTO v_fu_id;

  UPDATE public.crm_followup_recommendations
  SET
    status = 'task_created',
    created_follow_up_id = v_fu_id,
    acted_by = v_uid,
    acted_at = pg_catalog.now(),
    updated_at = pg_catalog.now()
  WHERE id = v_rec.id;

  RETURN pg_catalog.jsonb_build_object(
    'status', 'task_created',
    'recommendation_id', v_rec.id,
    'follow_up_id', v_fu_id
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.dismiss_followup_recommendation_phase7d(
  p_recommendation_id UUID,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_rec public.crm_followup_recommendations%ROWTYPE;
BEGIN
  IF v_uid IS NULL OR NOT public.is_active_crm_staff(v_uid) THEN
    RAISE EXCEPTION 'Access denied: active CRM staff session required';
  END IF;

  SELECT * INTO v_rec
  FROM public.crm_followup_recommendations
  WHERE id = p_recommendation_id
  FOR UPDATE;

  IF v_rec.id IS NULL THEN
    RAISE EXCEPTION 'Recommendation not found';
  END IF;

  IF NOT public.is_crm_manager_or_admin(v_uid) AND NOT public.can_access_crm_lead(v_uid, v_rec.lead_id) THEN
    RAISE EXCEPTION 'Access denied: cannot dismiss recommendation for unassigned lead';
  END IF;

  UPDATE public.crm_followup_recommendations
  SET
    status = 'dismissed',
    dismiss_reason = COALESCE(NULLIF(pg_catalog.btrim(p_reason), ''), 'Dismissed by staff'),
    acted_by = v_uid,
    acted_at = pg_catalog.now(),
    updated_at = pg_catalog.now()
  WHERE id = v_rec.id;

  RETURN pg_catalog.jsonb_build_object('status', 'dismissed', 'recommendation_id', v_rec.id);
END;
$$;

CREATE OR REPLACE FUNCTION public.toggle_followup_rule_phase7d(
  p_rule_key TEXT,
  p_is_enabled BOOLEAN
)
RETURNS public.crm_followup_automation_rules
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_row public.crm_followup_automation_rules%ROWTYPE;
BEGIN
  IF v_uid IS NULL OR NOT public.is_crm_admin(v_uid) THEN
    RAISE EXCEPTION 'Access denied: administrator privileges required';
  END IF;

  UPDATE public.crm_followup_automation_rules
  SET
    is_enabled = p_is_enabled,
    updated_by = v_uid,
    updated_at = pg_catalog.now()
  WHERE rule_key = p_rule_key
  RETURNING * INTO v_row;

  IF v_row.rule_key IS NULL THEN
    RAISE EXCEPTION 'Rule % not found', p_rule_key;
  END IF;

  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.accept_followup_recommendation_phase7d(UUID, TIMESTAMPTZ, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accept_followup_recommendation_phase7d(UUID, TIMESTAMPTZ, TEXT, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.dismiss_followup_recommendation_phase7d(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dismiss_followup_recommendation_phase7d(UUID, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.toggle_followup_rule_phase7d(TEXT, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.toggle_followup_rule_phase7d(TEXT, BOOLEAN) TO authenticated;

NOTIFY pgrst, 'reload schema';
