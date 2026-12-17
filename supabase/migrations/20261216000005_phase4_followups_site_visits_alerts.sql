-- ==============================================================================
-- PHASE 4 MIGRATION: FOLLOW-UP INTELLIGENCE, REMINDERS & SITE VISIT MANAGEMENT
-- Target: Staging Supabase (bhwoenqfxbgkbrsmahjt) ONLY
--
-- Additive, non-destructive migration:
-- 1. Extend crm_lead_activities activity_type check constraint cleanly
-- 2. public.crm_follow_ups (multi-follow-up history per lead + reschedule RPC)
-- 3. public.crm_site_visits (multi-visit scheduling, completion, feedback + reschedule RPC)
-- 4. public.crm_alert_states (deduplicated dismissal/resolution state per alert_key)
-- 5. Hybrid RLS policies enforcing admin / moderator / agent scoping & active staff
-- 6. Auto-audit triggers on follow-ups & site visits + safe crm_leads.follow_up_at sync
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. EXTEND ACTIVITY TYPE CHECK CONSTRAINT ADDITIVELY
-- ------------------------------------------------------------------------------
ALTER TABLE public.crm_lead_activities
  DROP CONSTRAINT IF EXISTS crm_lead_activities_activity_type_check;

ALTER TABLE public.crm_lead_activities
  ADD CONSTRAINT crm_lead_activities_activity_type_check CHECK (
    activity_type IN (
      'lead_created',
      'lead_updated',
      'status_changed',
      'owner_assigned',
      'owner_reassigned',
      'note_added',
      'follow_up_scheduled',
      'follow_up_updated',
      'follow_up_completed',
      'follow_up_rescheduled',
      'follow_up_cancelled',
      'property_associated',
      'customer_interaction',
      'website_submission',
      'whatsapp_inbound',
      'whatsapp_outbound',
      'requirement_created',
      'requirement_updated',
      'site_visit_scheduled',
      'site_visit_updated',
      'site_visit_completed',
      'site_visit_rescheduled',
      'site_visit_cancelled',
      'site_visit_no_show',
      'alert_dismissed',
      'alert_resolved'
    )
  );

DROP POLICY IF EXISTS "Staff can append manual lead activities" ON public.crm_lead_activities;
CREATE POLICY "Staff can append manual lead activities"
  ON public.crm_lead_activities
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND public.is_active_crm_staff(auth.uid())
    AND public.can_access_crm_lead(auth.uid(), lead_id)
    AND actor_id = auth.uid()
    AND activity_type IN (
      'note_added',
      'follow_up_scheduled',
      'follow_up_updated',
      'follow_up_completed',
      'follow_up_rescheduled',
      'follow_up_cancelled',
      'property_associated',
      'customer_interaction',
      'whatsapp_outbound',
      'requirement_created',
      'requirement_updated',
      'site_visit_scheduled',
      'site_visit_updated',
      'site_visit_completed',
      'site_visit_rescheduled',
      'site_visit_cancelled',
      'site_visit_no_show',
      'alert_dismissed',
      'alert_resolved'
    )
  );

CREATE OR REPLACE FUNCTION public.log_crm_lead_activity(
  p_lead_id UUID,
  p_activity_type TEXT,
  p_summary TEXT,
  p_metadata JSONB DEFAULT '{}'::jsonb
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_email TEXT;
  v_activity_id UUID;
BEGIN
  IF auth.role() = 'service_role' THEN
    v_email := 'system';
  ELSIF auth.role() = 'authenticated' AND v_uid IS NOT NULL AND public.is_active_crm_staff(v_uid) THEN
    IF NOT public.can_access_crm_lead(v_uid, p_lead_id) THEN
      RAISE EXCEPTION 'Access denied: caller cannot access this lead';
    END IF;
    SELECT COALESCE(sp.email, u.email) INTO v_email
    FROM auth.users u
    LEFT JOIN public.staff_profiles sp ON sp.user_id = u.id
    WHERE u.id = v_uid
    LIMIT 1;
  ELSE
    RAISE EXCEPTION 'Access denied: active CRM staff privileges required';
  END IF;

  IF p_activity_type NOT IN (
    'note_added',
    'follow_up_scheduled',
    'follow_up_updated',
    'follow_up_completed',
    'follow_up_rescheduled',
    'follow_up_cancelled',
    'property_associated',
    'customer_interaction',
    'whatsapp_inbound',
    'whatsapp_outbound',
    'website_submission',
    'requirement_created',
    'requirement_updated',
    'site_visit_scheduled',
    'site_visit_updated',
    'site_visit_completed',
    'site_visit_rescheduled',
    'site_visit_cancelled',
    'site_visit_no_show',
    'alert_dismissed',
    'alert_resolved'
  ) THEN
    RAISE EXCEPTION 'Validation error: invalid manual activity type (%)', p_activity_type;
  END IF;

  IF NULLIF(pg_catalog.btrim(p_summary), '') IS NULL THEN
    RAISE EXCEPTION 'Validation error: activity summary cannot be empty';
  END IF;

  INSERT INTO public.crm_lead_activities (
    lead_id, actor_id, actor_email, activity_type, summary, metadata
  ) VALUES (
    p_lead_id,
    v_uid,
    v_email,
    p_activity_type,
    pg_catalog.btrim(p_summary),
    COALESCE(p_metadata, '{}'::jsonb)
  )
  RETURNING id INTO v_activity_id;

  RETURN v_activity_id;
END;
$$;

-- Update trg_crm_leads_audit so internal sync of follow_up_at from crm_follow_ups does not double-log
CREATE OR REPLACE FUNCTION public.trg_crm_leads_audit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_actor_email TEXT;
  v_reason TEXT := NULLIF(pg_catalog.btrim(pg_catalog.current_setting('app.assignment_reason', true)), '');
  v_skip_prop_audit BOOLEAN := COALESCE(pg_catalog.current_setting('app.skip_lead_prop_audit', true), '') = 'on';
  v_skip_followup_audit BOOLEAN := COALESCE(pg_catalog.current_setting('app.skip_lead_followup_audit', true), '') = 'on';
  v_before JSONB := '{}'::jsonb;
  v_after JSONB := '{}'::jsonb;
  v_changed_fields TEXT[] := ARRAY[]::TEXT[];
  v_prev_owner_name TEXT;
  v_new_owner_name TEXT;
BEGIN
  IF v_uid IS NOT NULL THEN
    SELECT COALESCE(sp.email, u.email)
    INTO v_actor_email
    FROM auth.users u
    LEFT JOIN public.staff_profiles sp ON sp.user_id = u.id
    WHERE u.id = v_uid
    LIMIT 1;
  ELSE
    v_actor_email := 'system';
  END IF;

  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.crm_lead_activities (
      lead_id, actor_id, actor_email, activity_type, summary, before_values, after_values, metadata
    ) VALUES (
      NEW.id,
      v_uid,
      v_actor_email,
      'lead_created',
      'Lead created (' || COALESCE(NEW.source, 'manual') || ')',
      '{}'::jsonb,
      pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
        'full_name', NEW.full_name,
        'phone', NEW.phone,
        'email', NEW.email,
        'status', NEW.status,
        'source', NEW.source,
        'looking_for', NEW.looking_for,
        'budget', NEW.budget,
        'preferred_location', NEW.preferred_location,
        'project_name', NEW.project_name,
        'project_id', NEW.project_id,
        'assigned_to', NEW.assigned_to
      )),
      pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
        'channel', COALESCE(NEW.lead_metadata->>'last_channel', NEW.source),
        'landing_page', NEW.landing_page,
        'utm_source', NEW.utm_source,
        'utm_medium', NEW.utm_medium,
        'utm_campaign', NEW.utm_campaign
      ))
    );

    IF NEW.assigned_to IS NOT NULL THEN
      SELECT full_name INTO v_new_owner_name
      FROM public.staff_profiles WHERE user_id = NEW.assigned_to LIMIT 1;

      INSERT INTO public.crm_lead_assignments (
        lead_id, previous_assigned_to, new_assigned_to, assigned_by, reason
      ) VALUES (
        NEW.id, NULL, NEW.assigned_to, v_uid, COALESCE(v_reason, 'initial_assignment')
      );

      INSERT INTO public.crm_lead_activities (
        lead_id, actor_id, actor_email, activity_type, summary, before_values, after_values, metadata
      ) VALUES (
        NEW.id,
        v_uid,
        v_actor_email,
        'owner_assigned',
        'Assigned to ' || COALESCE(v_new_owner_name, NEW.assigned_to::text),
        '{}'::jsonb,
        pg_catalog.jsonb_build_object('assigned_to', NEW.assigned_to, 'owner_name', v_new_owner_name),
        pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object('reason', COALESCE(v_reason, 'initial_assignment')))
      );
    END IF;

    RETURN NEW;
  END IF;

  IF OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO public.crm_lead_activities (
      lead_id, actor_id, actor_email, activity_type, summary, before_values, after_values
    ) VALUES (
      NEW.id,
      v_uid,
      v_actor_email,
      'status_changed',
      'Status changed from ' || COALESCE(OLD.status::text, 'none') || ' to ' || COALESCE(NEW.status::text, 'none'),
      pg_catalog.jsonb_build_object('status', OLD.status),
      pg_catalog.jsonb_build_object('status', NEW.status)
    );
  END IF;

  IF OLD.assigned_to IS DISTINCT FROM NEW.assigned_to THEN
    SELECT full_name INTO v_prev_owner_name FROM public.staff_profiles WHERE user_id = OLD.assigned_to LIMIT 1;
    SELECT full_name INTO v_new_owner_name FROM public.staff_profiles WHERE user_id = NEW.assigned_to LIMIT 1;

    INSERT INTO public.crm_lead_assignments (
      lead_id, previous_assigned_to, new_assigned_to, assigned_by, reason
    ) VALUES (
      NEW.id, OLD.assigned_to, NEW.assigned_to, v_uid, v_reason
    );

    INSERT INTO public.crm_lead_activities (
      lead_id, actor_id, actor_email, activity_type, summary, before_values, after_values, metadata
    ) VALUES (
      NEW.id,
      v_uid,
      v_actor_email,
      CASE WHEN OLD.assigned_to IS NULL THEN 'owner_assigned' ELSE 'owner_reassigned' END,
      CASE
        WHEN NEW.assigned_to IS NULL THEN 'Lead unassigned (was ' || COALESCE(v_prev_owner_name, OLD.assigned_to::text) || ')'
        WHEN OLD.assigned_to IS NULL THEN 'Assigned to ' || COALESCE(v_new_owner_name, NEW.assigned_to::text)
        ELSE 'Reassigned from ' || COALESCE(v_prev_owner_name, OLD.assigned_to::text) || ' to ' || COALESCE(v_new_owner_name, NEW.assigned_to::text)
      END,
      pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object('assigned_to', OLD.assigned_to, 'owner_name', v_prev_owner_name)),
      pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object('assigned_to', NEW.assigned_to, 'owner_name', v_new_owner_name)),
      pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object('reason', v_reason))
    );
  END IF;

  IF NOT v_skip_followup_audit AND (OLD.follow_up_at IS DISTINCT FROM NEW.follow_up_at OR OLD.follow_up_notes IS DISTINCT FROM NEW.follow_up_notes) THEN
    INSERT INTO public.crm_lead_activities (
      lead_id, actor_id, actor_email, activity_type, summary, before_values, after_values
    ) VALUES (
      NEW.id,
      v_uid,
      v_actor_email,
      CASE WHEN OLD.follow_up_at IS NULL AND NEW.follow_up_at IS NOT NULL THEN 'follow_up_scheduled' ELSE 'follow_up_updated' END,
      CASE
        WHEN NEW.follow_up_at IS NULL THEN 'Follow-up cleared'
        WHEN OLD.follow_up_at IS NULL THEN 'Follow-up scheduled for ' || pg_catalog.to_char(NEW.follow_up_at AT TIME ZONE 'Asia/Kolkata', 'DD Mon YYYY HH24:MI') || ' IST'
        ELSE 'Follow-up updated to ' || pg_catalog.to_char(NEW.follow_up_at AT TIME ZONE 'Asia/Kolkata', 'DD Mon YYYY HH24:MI') || ' IST'
      END,
      pg_catalog.jsonb_build_object('follow_up_at', OLD.follow_up_at, 'follow_up_notes', OLD.follow_up_notes),
      pg_catalog.jsonb_build_object('follow_up_at', NEW.follow_up_at, 'follow_up_notes', NEW.follow_up_notes)
    );
  END IF;

  IF NOT v_skip_prop_audit AND (OLD.project_id IS DISTINCT FROM NEW.project_id OR OLD.project_name IS DISTINCT FROM NEW.project_name) THEN
    INSERT INTO public.crm_lead_activities (
      lead_id, actor_id, actor_email, activity_type, summary, before_values, after_values
    ) VALUES (
      NEW.id,
      v_uid,
      v_actor_email,
      'property_associated',
      'Property association updated to ' || COALESCE(NEW.project_name, NEW.project_id::text, 'none'),
      pg_catalog.jsonb_build_object('project_id', OLD.project_id, 'project_name', OLD.project_name),
      pg_catalog.jsonb_build_object('project_id', NEW.project_id, 'project_name', NEW.project_name)
    );
  END IF;

  IF OLD.notes IS DISTINCT FROM NEW.notes AND NULLIF(pg_catalog.btrim(NEW.notes), '') IS NOT NULL THEN
    INSERT INTO public.crm_lead_activities (
      lead_id, actor_id, actor_email, activity_type, summary, before_values, after_values
    ) VALUES (
      NEW.id,
      v_uid,
      v_actor_email,
      'note_added',
      'Lead notes updated',
      pg_catalog.jsonb_build_object('notes', OLD.notes),
      pg_catalog.jsonb_build_object('notes', NEW.notes)
    );
  END IF;

  IF OLD.full_name IS DISTINCT FROM NEW.full_name THEN
    v_before := v_before || pg_catalog.jsonb_build_object('full_name', OLD.full_name);
    v_after := v_after || pg_catalog.jsonb_build_object('full_name', NEW.full_name);
    v_changed_fields := array_append(v_changed_fields, 'full_name');
  END IF;
  IF OLD.phone IS DISTINCT FROM NEW.phone THEN
    v_before := v_before || pg_catalog.jsonb_build_object('phone', OLD.phone);
    v_after := v_after || pg_catalog.jsonb_build_object('phone', NEW.phone);
    v_changed_fields := array_append(v_changed_fields, 'phone');
  END IF;
  IF OLD.email IS DISTINCT FROM NEW.email THEN
    v_before := v_before || pg_catalog.jsonb_build_object('email', OLD.email);
    v_after := v_after || pg_catalog.jsonb_build_object('email', NEW.email);
    v_changed_fields := array_append(v_changed_fields, 'email');
  END IF;
  IF OLD.looking_for IS DISTINCT FROM NEW.looking_for THEN
    v_before := v_before || pg_catalog.jsonb_build_object('looking_for', OLD.looking_for);
    v_after := v_after || pg_catalog.jsonb_build_object('looking_for', NEW.looking_for);
    v_changed_fields := array_append(v_changed_fields, 'looking_for');
  END IF;
  IF OLD.budget IS DISTINCT FROM NEW.budget THEN
    v_before := v_before || pg_catalog.jsonb_build_object('budget', OLD.budget);
    v_after := v_after || pg_catalog.jsonb_build_object('budget', NEW.budget);
    v_changed_fields := array_append(v_changed_fields, 'budget');
  END IF;
  IF OLD.preferred_location IS DISTINCT FROM NEW.preferred_location THEN
    v_before := v_before || pg_catalog.jsonb_build_object('preferred_location', OLD.preferred_location);
    v_after := v_after || pg_catalog.jsonb_build_object('preferred_location', NEW.preferred_location);
    v_changed_fields := array_append(v_changed_fields, 'preferred_location');
  END IF;
  IF OLD.source IS DISTINCT FROM NEW.source THEN
    v_before := v_before || pg_catalog.jsonb_build_object('source', OLD.source);
    v_after := v_after || pg_catalog.jsonb_build_object('source', NEW.source);
    v_changed_fields := array_append(v_changed_fields, 'source');
  END IF;

  IF array_length(v_changed_fields, 1) > 0 THEN
    INSERT INTO public.crm_lead_activities (
      lead_id, actor_id, actor_email, activity_type, summary, before_values, after_values, metadata
    ) VALUES (
      NEW.id,
      v_uid,
      v_actor_email,
      'lead_updated',
      'Lead details updated (' || array_to_string(v_changed_fields, ', ') || ')',
      v_before,
      v_after,
      pg_catalog.jsonb_build_object('fields', v_changed_fields)
    );
  END IF;

  RETURN NEW;
END;
$$;

-- ------------------------------------------------------------------------------
-- 2. DEDICATED FOLLOW-UPS TABLE (public.crm_follow_ups)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.crm_follow_ups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id UUID NOT NULL REFERENCES public.crm_leads(id) ON DELETE CASCADE,
  assigned_to UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  scheduled_at TIMESTAMPTZ NOT NULL,
  follow_up_type TEXT NOT NULL DEFAULT 'call' CHECK (
    follow_up_type IN ('call', 'whatsapp', 'email', 'meeting', 'other')
  ),
  purpose TEXT NOT NULL,
  notes TEXT,
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (
    priority IN ('low', 'medium', 'high', 'urgent')
  ),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'completed', 'rescheduled', 'cancelled')
  ),
  rescheduled_from_id UUID REFERENCES public.crm_follow_ups(id) ON DELETE SET NULL,
  reschedule_count INT NOT NULL DEFAULT 0,
  completed_at TIMESTAMPTZ,
  completed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_crm_follow_ups_lead_time
  ON public.crm_follow_ups (lead_id, scheduled_at DESC);

CREATE INDEX IF NOT EXISTS idx_crm_follow_ups_owner_status_time
  ON public.crm_follow_ups (assigned_to, status, scheduled_at ASC);

CREATE INDEX IF NOT EXISTS idx_crm_follow_ups_status_time
  ON public.crm_follow_ups (status, scheduled_at ASC);

ALTER TABLE public.crm_follow_ups ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.crm_follow_ups FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.crm_follow_ups TO authenticated;
GRANT ALL ON TABLE public.crm_follow_ups TO service_role;

DROP POLICY IF EXISTS "Staff can read accessible follow_ups" ON public.crm_follow_ups;
CREATE POLICY "Staff can read accessible follow_ups"
  ON public.crm_follow_ups
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL AND public.can_access_crm_lead(auth.uid(), lead_id));

DROP POLICY IF EXISTS "Staff can insert accessible follow_ups" ON public.crm_follow_ups;
CREATE POLICY "Staff can insert accessible follow_ups"
  ON public.crm_follow_ups
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND public.is_active_crm_staff(auth.uid())
    AND public.can_access_crm_lead(auth.uid(), lead_id)
  );

DROP POLICY IF EXISTS "Staff can update accessible follow_ups" ON public.crm_follow_ups;
CREATE POLICY "Staff can update accessible follow_ups"
  ON public.crm_follow_ups
  FOR UPDATE
  TO authenticated
  USING (
    auth.uid() IS NOT NULL
    AND public.is_active_crm_staff(auth.uid())
    AND public.can_access_crm_lead(auth.uid(), lead_id)
  )
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND public.is_active_crm_staff(auth.uid())
    AND public.can_access_crm_lead(auth.uid(), lead_id)
  );

DROP POLICY IF EXISTS "Admins can delete follow_ups" ON public.crm_follow_ups;
CREATE POLICY "Admins can delete follow_ups"
  ON public.crm_follow_ups
  FOR DELETE
  TO authenticated
  USING (auth.uid() IS NOT NULL AND public.is_crm_admin(auth.uid()));

-- Helper: keep crm_leads.follow_up_at synced with earliest pending follow-up
CREATE OR REPLACE FUNCTION public.sync_lead_next_followup(_lead_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_next RECORD;
BEGIN
  SELECT f.scheduled_at, COALESCE(NULLIF(pg_catalog.btrim(f.notes), ''), f.purpose) AS summary_note
  INTO v_next
  FROM public.crm_follow_ups f
  WHERE f.lead_id = _lead_id
    AND f.status = 'pending'
  ORDER BY f.scheduled_at ASC
  LIMIT 1;

  PERFORM pg_catalog.set_config('app.skip_lead_followup_audit', 'on', true);
  UPDATE public.crm_leads
  SET follow_up_at = v_next.scheduled_at,
      follow_up_notes = v_next.summary_note
  WHERE id = _lead_id
    AND (follow_up_at IS DISTINCT FROM v_next.scheduled_at OR follow_up_notes IS DISTINCT FROM v_next.summary_note);
  PERFORM pg_catalog.set_config('app.skip_lead_followup_audit', '', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_crm_follow_ups_biu()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_now TIMESTAMPTZ := pg_catalog.now();
  v_uid UUID := auth.uid();
  v_lead_owner UUID;
BEGIN
  IF NULLIF(pg_catalog.btrim(NEW.purpose), '') IS NULL THEN
    RAISE EXCEPTION 'Validation error: follow-up purpose cannot be empty';
  END IF;
  NEW.purpose := pg_catalog.btrim(NEW.purpose);

  IF TG_OP = 'INSERT' THEN
    NEW.created_at := COALESCE(NEW.created_at, v_now);
    NEW.created_by := COALESCE(NEW.created_by, v_uid);
    IF NEW.assigned_to IS NULL THEN
      SELECT l.assigned_to INTO v_lead_owner FROM public.crm_leads l WHERE l.id = NEW.lead_id LIMIT 1;
      NEW.assigned_to := COALESCE(v_lead_owner, v_uid, public.get_default_crm_owner_id());
    END IF;
  END IF;

  NEW.updated_at := v_now;

  IF NEW.status = 'completed' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'completed') THEN
    NEW.completed_at := COALESCE(NEW.completed_at, v_now);
    NEW.completed_by := COALESCE(NEW.completed_by, v_uid);
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_crm_follow_ups_biu ON public.crm_follow_ups;
CREATE TRIGGER trg_crm_follow_ups_biu
  BEFORE INSERT OR UPDATE ON public.crm_follow_ups
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_crm_follow_ups_biu();

CREATE OR REPLACE FUNCTION public.trg_crm_follow_ups_audit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_actor_email TEXT;
  v_lead_id UUID;
  v_act_type TEXT;
  v_summary TEXT;
BEGIN
  v_lead_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.lead_id ELSE NEW.lead_id END;

  IF v_uid IS NOT NULL THEN
    SELECT COALESCE(sp.email, u.email) INTO v_actor_email
    FROM auth.users u LEFT JOIN public.staff_profiles sp ON sp.user_id = u.id
    WHERE u.id = v_uid LIMIT 1;
  ELSE
    v_actor_email := 'system';
  END IF;

  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.crm_lead_activities (
      lead_id, actor_id, actor_email, activity_type, summary, after_values, metadata
    ) VALUES (
      NEW.lead_id,
      v_uid,
      v_actor_email,
      'follow_up_scheduled',
      pg_catalog.initcap(NEW.follow_up_type) || ' follow-up scheduled for ' ||
        pg_catalog.to_char(NEW.scheduled_at AT TIME ZONE 'Asia/Kolkata', 'DD Mon YYYY HH24:MI') || ' IST — ' || NEW.purpose,
      pg_catalog.jsonb_build_object(
        'follow_up_id', NEW.id,
        'scheduled_at', NEW.scheduled_at,
        'follow_up_type', NEW.follow_up_type,
        'priority', NEW.priority,
        'status', NEW.status,
        'purpose', NEW.purpose
      ),
      pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
        'rescheduled_from_id', NEW.rescheduled_from_id,
        'reschedule_count', NEW.reschedule_count
      ))
    );
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.status IS DISTINCT FROM NEW.status THEN
      v_act_type := CASE NEW.status
        WHEN 'completed' THEN 'follow_up_completed'
        WHEN 'rescheduled' THEN 'follow_up_rescheduled'
        WHEN 'cancelled' THEN 'follow_up_cancelled'
        ELSE 'follow_up_updated'
      END;
      v_summary := pg_catalog.initcap(NEW.follow_up_type) || ' follow-up marked ' || NEW.status || ' — ' || NEW.purpose;
    ELSIF OLD.scheduled_at IS DISTINCT FROM NEW.scheduled_at OR OLD.notes IS DISTINCT FROM NEW.notes OR OLD.priority IS DISTINCT FROM NEW.priority OR OLD.purpose IS DISTINCT FROM NEW.purpose THEN
      v_act_type := 'follow_up_updated';
      v_summary := 'Follow-up updated (' || NEW.purpose || ')';
    ELSE
      v_act_type := NULL;
    END IF;

    IF v_act_type IS NOT NULL THEN
      INSERT INTO public.crm_lead_activities (
        lead_id, actor_id, actor_email, activity_type, summary, before_values, after_values
      ) VALUES (
        NEW.lead_id,
        v_uid,
        v_actor_email,
        v_act_type,
        v_summary,
        pg_catalog.jsonb_build_object('status', OLD.status, 'scheduled_at', OLD.scheduled_at, 'priority', OLD.priority),
        pg_catalog.jsonb_build_object('status', NEW.status, 'scheduled_at', NEW.scheduled_at, 'priority', NEW.priority, 'completed_at', NEW.completed_at)
      );
    END IF;
  END IF;

  IF EXISTS (SELECT 1 FROM public.crm_leads l WHERE l.id = v_lead_id) THEN
    PERFORM public.sync_lead_next_followup(v_lead_id);
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_crm_follow_ups_audit ON public.crm_follow_ups;
CREATE TRIGGER trg_crm_follow_ups_audit
  AFTER INSERT OR UPDATE OR DELETE ON public.crm_follow_ups
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_crm_follow_ups_audit();

-- Atomic Reschedule Follow-Up RPC (preserves old record in 'rescheduled' state + creates new pending follow-up)
CREATE OR REPLACE FUNCTION public.reschedule_crm_follow_up(
  p_follow_up_id UUID,
  p_new_scheduled_at TIMESTAMPTZ,
  p_notes TEXT DEFAULT NULL
)
RETURNS public.crm_follow_ups
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_old public.crm_follow_ups%ROWTYPE;
  v_new public.crm_follow_ups%ROWTYPE;
BEGIN
  SELECT * INTO v_old FROM public.crm_follow_ups WHERE id = p_follow_up_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Not found: follow-up % does not exist', p_follow_up_id;
  END IF;

  IF auth.role() = 'service_role' THEN
    NULL;
  ELSIF auth.role() = 'authenticated' AND v_uid IS NOT NULL AND public.is_active_crm_staff(v_uid) AND public.can_access_crm_lead(v_uid, v_old.lead_id) THEN
    NULL;
  ELSE
    RAISE EXCEPTION 'Access denied: caller cannot reschedule this follow-up';
  END IF;

  UPDATE public.crm_follow_ups
  SET status = 'rescheduled',
      notes = COALESCE(NULLIF(pg_catalog.btrim(p_notes), ''), notes)
  WHERE id = v_old.id;

  INSERT INTO public.crm_follow_ups (
    lead_id,
    assigned_to,
    scheduled_at,
    follow_up_type,
    purpose,
    notes,
    priority,
    status,
    rescheduled_from_id,
    reschedule_count,
    created_by
  ) VALUES (
    v_old.lead_id,
    v_old.assigned_to,
    p_new_scheduled_at,
    v_old.follow_up_type,
    v_old.purpose,
    COALESCE(NULLIF(pg_catalog.btrim(p_notes), ''), v_old.notes),
    v_old.priority,
    'pending',
    v_old.id,
    COALESCE(v_old.reschedule_count, 0) + 1,
    v_uid
  )
  RETURNING * INTO v_new;

  RETURN v_new;
END;
$$;

REVOKE ALL ON FUNCTION public.reschedule_crm_follow_up(UUID, TIMESTAMPTZ, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reschedule_crm_follow_up(UUID, TIMESTAMPTZ, TEXT) TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 3. SITE VISITS TABLE (public.crm_site_visits)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.crm_site_visits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id UUID NOT NULL REFERENCES public.crm_leads(id) ON DELETE CASCADE,
  project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
  project_name TEXT,
  visit_date DATE NOT NULL,
  visit_time TIME NOT NULL,
  visit_at TIMESTAMPTZ,
  assigned_to UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  meeting_point TEXT,
  customer_attended BOOLEAN,
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (
    status IN ('scheduled', 'confirmed', 'completed', 'rescheduled', 'cancelled', 'no_show')
  ),
  customer_feedback TEXT,
  interest_level_after TEXT CHECK (
    interest_level_after IS NULL OR interest_level_after IN ('high', 'medium', 'low', 'not_interested')
  ),
  next_action TEXT,
  next_follow_up_at TIMESTAMPTZ,
  notes TEXT,
  rescheduled_from_id UUID REFERENCES public.crm_site_visits(id) ON DELETE SET NULL,
  reschedule_count INT NOT NULL DEFAULT 0,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_crm_site_visits_lead_date
  ON public.crm_site_visits (lead_id, visit_date DESC, visit_time DESC);

CREATE INDEX IF NOT EXISTS idx_crm_site_visits_owner_status_date
  ON public.crm_site_visits (assigned_to, status, visit_date ASC);

CREATE INDEX IF NOT EXISTS idx_crm_site_visits_project
  ON public.crm_site_visits (project_id, visit_date DESC);

ALTER TABLE public.crm_site_visits ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.crm_site_visits FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.crm_site_visits TO authenticated;
GRANT ALL ON TABLE public.crm_site_visits TO service_role;

DROP POLICY IF EXISTS "Staff can read accessible site_visits" ON public.crm_site_visits;
CREATE POLICY "Staff can read accessible site_visits"
  ON public.crm_site_visits
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL AND public.can_access_crm_lead(auth.uid(), lead_id));

DROP POLICY IF EXISTS "Staff can insert accessible site_visits" ON public.crm_site_visits;
CREATE POLICY "Staff can insert accessible site_visits"
  ON public.crm_site_visits
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND public.is_active_crm_staff(auth.uid())
    AND public.can_access_crm_lead(auth.uid(), lead_id)
  );

DROP POLICY IF EXISTS "Staff can update accessible site_visits" ON public.crm_site_visits;
CREATE POLICY "Staff can update accessible site_visits"
  ON public.crm_site_visits
  FOR UPDATE
  TO authenticated
  USING (
    auth.uid() IS NOT NULL
    AND public.is_active_crm_staff(auth.uid())
    AND public.can_access_crm_lead(auth.uid(), lead_id)
  )
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND public.is_active_crm_staff(auth.uid())
    AND public.can_access_crm_lead(auth.uid(), lead_id)
  );

DROP POLICY IF EXISTS "Admins can delete site_visits" ON public.crm_site_visits;
CREATE POLICY "Admins can delete site_visits"
  ON public.crm_site_visits
  FOR DELETE
  TO authenticated
  USING (auth.uid() IS NOT NULL AND public.is_crm_admin(auth.uid()));

CREATE OR REPLACE FUNCTION public.trg_crm_site_visits_biu()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_now TIMESTAMPTZ := pg_catalog.now();
  v_uid UUID := auth.uid();
  v_lead_owner UUID;
BEGIN
  NEW.visit_at := (NEW.visit_date + NEW.visit_time) AT TIME ZONE 'Asia/Kolkata';

  IF NEW.project_id IS NOT NULL AND NULLIF(pg_catalog.btrim(NEW.project_name), '') IS NULL THEN
    SELECT p.name INTO NEW.project_name FROM public.projects p WHERE p.id = NEW.project_id LIMIT 1;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.created_at := COALESCE(NEW.created_at, v_now);
    NEW.created_by := COALESCE(NEW.created_by, v_uid);
    IF NEW.assigned_to IS NULL THEN
      SELECT l.assigned_to INTO v_lead_owner FROM public.crm_leads l WHERE l.id = NEW.lead_id LIMIT 1;
      NEW.assigned_to := COALESCE(v_lead_owner, v_uid, public.get_default_crm_owner_id());
    END IF;
  END IF;

  IF NEW.status = 'completed' AND NEW.customer_attended IS NULL THEN
    NEW.customer_attended := true;
  ELSIF NEW.status = 'no_show' THEN
    NEW.customer_attended := false;
  END IF;

  NEW.updated_at := v_now;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_crm_site_visits_biu ON public.crm_site_visits;
CREATE TRIGGER trg_crm_site_visits_biu
  BEFORE INSERT OR UPDATE ON public.crm_site_visits
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_crm_site_visits_biu();

CREATE OR REPLACE FUNCTION public.trg_crm_site_visits_audit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_actor_email TEXT;
  v_act_type TEXT;
  v_summary TEXT;
  v_proj_label TEXT;
BEGIN
  IF v_uid IS NOT NULL THEN
    SELECT COALESCE(sp.email, u.email) INTO v_actor_email
    FROM auth.users u LEFT JOIN public.staff_profiles sp ON sp.user_id = u.id
    WHERE u.id = v_uid LIMIT 1;
  ELSE
    v_actor_email := 'system';
  END IF;

  v_proj_label := COALESCE(NULLIF(pg_catalog.btrim(NEW.project_name), ''), NEW.project_id::text, 'Project');

  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.crm_lead_activities (
      lead_id, actor_id, actor_email, activity_type, summary, after_values, metadata
    ) VALUES (
      NEW.lead_id,
      v_uid,
      v_actor_email,
      'site_visit_scheduled',
      'Site visit scheduled for ' || v_proj_label || ' on ' || pg_catalog.to_char(NEW.visit_date, 'DD Mon YYYY') || ' at ' || pg_catalog.to_char(NEW.visit_time, 'HH24:MI'),
      pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
        'site_visit_id', NEW.id,
        'project_id', NEW.project_id,
        'project_name', v_proj_label,
        'visit_date', NEW.visit_date,
        'visit_time', NEW.visit_time,
        'meeting_point', NEW.meeting_point,
        'status', NEW.status
      )),
      pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
        'rescheduled_from_id', NEW.rescheduled_from_id,
        'reschedule_count', NEW.reschedule_count
      ))
    );
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.status IS DISTINCT FROM NEW.status THEN
      v_act_type := CASE NEW.status
        WHEN 'completed' THEN 'site_visit_completed'
        WHEN 'rescheduled' THEN 'site_visit_rescheduled'
        WHEN 'cancelled' THEN 'site_visit_cancelled'
        WHEN 'no_show' THEN 'site_visit_no_show'
        ELSE 'site_visit_updated'
      END;
      v_summary := 'Site visit (' || v_proj_label || ') marked ' || replace(NEW.status, '_', ' ');
    ELSIF OLD.customer_feedback IS DISTINCT FROM NEW.customer_feedback
       OR OLD.next_action IS DISTINCT FROM NEW.next_action
       OR OLD.interest_level_after IS DISTINCT FROM NEW.interest_level_after
       OR OLD.visit_date IS DISTINCT FROM NEW.visit_date
       OR OLD.visit_time IS DISTINCT FROM NEW.visit_time THEN
      v_act_type := 'site_visit_updated';
      v_summary := 'Site visit (' || v_proj_label || ') details/feedback updated';
    ELSE
      v_act_type := NULL;
    END IF;

    IF v_act_type IS NOT NULL THEN
      INSERT INTO public.crm_lead_activities (
        lead_id, actor_id, actor_email, activity_type, summary, before_values, after_values
      ) VALUES (
        NEW.lead_id,
        v_uid,
        v_actor_email,
        v_act_type,
        v_summary,
        pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
          'status', OLD.status,
          'visit_date', OLD.visit_date,
          'visit_time', OLD.visit_time,
          'interest_level_after', OLD.interest_level_after
        )),
        pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
          'status', NEW.status,
          'visit_date', NEW.visit_date,
          'visit_time', NEW.visit_time,
          'customer_attended', NEW.customer_attended,
          'interest_level_after', NEW.interest_level_after,
          'next_action', NEW.next_action,
          'next_follow_up_at', NEW.next_follow_up_at
        ))
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_crm_site_visits_audit ON public.crm_site_visits;
CREATE TRIGGER trg_crm_site_visits_audit
  AFTER INSERT OR UPDATE ON public.crm_site_visits
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_crm_site_visits_audit();

-- Atomic Reschedule Site Visit RPC
CREATE OR REPLACE FUNCTION public.reschedule_crm_site_visit(
  p_visit_id UUID,
  p_new_date DATE,
  p_new_time TIME,
  p_meeting_point TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS public.crm_site_visits
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_old public.crm_site_visits%ROWTYPE;
  v_new public.crm_site_visits%ROWTYPE;
BEGIN
  SELECT * INTO v_old FROM public.crm_site_visits WHERE id = p_visit_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Not found: site visit % does not exist', p_visit_id;
  END IF;

  IF auth.role() = 'service_role' THEN
    NULL;
  ELSIF auth.role() = 'authenticated' AND v_uid IS NOT NULL AND public.is_active_crm_staff(v_uid) AND public.can_access_crm_lead(v_uid, v_old.lead_id) THEN
    NULL;
  ELSE
    RAISE EXCEPTION 'Access denied: caller cannot reschedule this site visit';
  END IF;

  UPDATE public.crm_site_visits
  SET status = 'rescheduled',
      notes = COALESCE(NULLIF(pg_catalog.btrim(p_notes), ''), notes)
  WHERE id = v_old.id;

  INSERT INTO public.crm_site_visits (
    lead_id,
    project_id,
    project_name,
    visit_date,
    visit_time,
    assigned_to,
    meeting_point,
    status,
    notes,
    rescheduled_from_id,
    reschedule_count,
    created_by
  ) VALUES (
    v_old.lead_id,
    v_old.project_id,
    v_old.project_name,
    p_new_date,
    p_new_time,
    v_old.assigned_to,
    COALESCE(NULLIF(pg_catalog.btrim(p_meeting_point), ''), v_old.meeting_point),
    'scheduled',
    COALESCE(NULLIF(pg_catalog.btrim(p_notes), ''), v_old.notes),
    v_old.id,
    COALESCE(v_old.reschedule_count, 0) + 1,
    v_uid
  )
  RETURNING * INTO v_new;

  RETURN v_new;
END;
$$;

REVOKE ALL ON FUNCTION public.reschedule_crm_site_visit(UUID, DATE, TIME, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reschedule_crm_site_visit(UUID, DATE, TIME, TEXT, TEXT) TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 4. DEDUPLICATED ALERT DISMISSAL / RESOLUTION STATE (public.crm_alert_states)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.crm_alert_states (
  alert_key TEXT PRIMARY KEY,
  lead_id UUID NOT NULL REFERENCES public.crm_leads(id) ON DELETE CASCADE,
  rule_type TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('dismissed', 'resolved')),
  note TEXT,
  acted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_crm_alert_states_lead
  ON public.crm_alert_states (lead_id, state);

ALTER TABLE public.crm_alert_states ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.crm_alert_states FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.crm_alert_states TO authenticated;
GRANT ALL ON TABLE public.crm_alert_states TO service_role;

DROP POLICY IF EXISTS "Staff can read accessible alert states" ON public.crm_alert_states;
CREATE POLICY "Staff can read accessible alert states"
  ON public.crm_alert_states
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL AND public.can_access_crm_lead(auth.uid(), lead_id));

DROP POLICY IF EXISTS "Staff can upsert accessible alert states" ON public.crm_alert_states;
CREATE POLICY "Staff can upsert accessible alert states"
  ON public.crm_alert_states
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND public.is_active_crm_staff(auth.uid())
    AND public.can_access_crm_lead(auth.uid(), lead_id)
  );

DROP POLICY IF EXISTS "Staff can update accessible alert states" ON public.crm_alert_states;
CREATE POLICY "Staff can update accessible alert states"
  ON public.crm_alert_states
  FOR UPDATE
  TO authenticated
  USING (
    auth.uid() IS NOT NULL
    AND public.is_active_crm_staff(auth.uid())
    AND public.can_access_crm_lead(auth.uid(), lead_id)
  )
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND public.is_active_crm_staff(auth.uid())
    AND public.can_access_crm_lead(auth.uid(), lead_id)
  );

DROP POLICY IF EXISTS "Admins can delete alert states" ON public.crm_alert_states;
CREATE POLICY "Admins can delete alert states"
  ON public.crm_alert_states
  FOR DELETE
  TO authenticated
  USING (auth.uid() IS NOT NULL AND public.is_crm_admin(auth.uid()));

CREATE OR REPLACE FUNCTION public.resolve_crm_alert(
  p_alert_key TEXT,
  p_lead_id UUID,
  p_rule_type TEXT,
  p_state TEXT,
  p_note TEXT DEFAULT NULL
)
RETURNS public.crm_alert_states
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_email TEXT;
  v_row public.crm_alert_states%ROWTYPE;
BEGIN
  IF p_state NOT IN ('dismissed', 'resolved') THEN
    RAISE EXCEPTION 'Validation error: state must be dismissed or resolved';
  END IF;

  IF auth.role() = 'service_role' THEN
    v_email := 'system';
  ELSIF auth.role() = 'authenticated' AND v_uid IS NOT NULL AND public.is_active_crm_staff(v_uid) AND public.can_access_crm_lead(v_uid, p_lead_id) THEN
    SELECT COALESCE(sp.email, u.email) INTO v_email
    FROM auth.users u LEFT JOIN public.staff_profiles sp ON sp.user_id = u.id
    WHERE u.id = v_uid LIMIT 1;
  ELSE
    RAISE EXCEPTION 'Access denied: caller cannot update alerts for this lead';
  END IF;

  INSERT INTO public.crm_alert_states (alert_key, lead_id, rule_type, state, note, acted_by)
  VALUES (pg_catalog.btrim(p_alert_key), p_lead_id, pg_catalog.btrim(p_rule_type), p_state, NULLIF(pg_catalog.btrim(p_note), ''), v_uid)
  ON CONFLICT (alert_key) DO UPDATE SET
    state = EXCLUDED.state,
    note = COALESCE(EXCLUDED.note, public.crm_alert_states.note),
    acted_by = EXCLUDED.acted_by,
    updated_at = pg_catalog.now()
  RETURNING * INTO v_row;

  INSERT INTO public.crm_lead_activities (
    lead_id, actor_id, actor_email, activity_type, summary, metadata
  ) VALUES (
    p_lead_id,
    v_uid,
    v_email,
    CASE WHEN p_state = 'resolved' THEN 'alert_resolved' ELSE 'alert_dismissed' END,
    'Alert ' || p_state || ' (' || p_rule_type || ')',
    pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
      'alert_key', p_alert_key,
      'rule_type', p_rule_type,
      'note', NULLIF(pg_catalog.btrim(p_note), '')
    ))
  );

  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.resolve_crm_alert(TEXT, UUID, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.resolve_crm_alert(TEXT, UUID, TEXT, TEXT, TEXT) TO authenticated, service_role;
