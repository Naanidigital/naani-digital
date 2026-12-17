-- ==============================================================================
-- PHASE 2 MIGRATION 2: HYBRID CRM OWNERSHIP, STAFF PROFILES & ACTIVITY TIMELINE
-- Target: Staging Supabase (bhwoenqfxbgkbrsmahjt) ONLY
--
-- Additive, non-destructive migration:
-- 1. public.staff_profiles (linked to auth.users, explicit is_active & is_default_owner)
-- 2. Security helper functions: is_active_crm_staff, is_crm_admin,
--    is_crm_manager_or_admin, get_default_crm_owner_id, can_access_crm_lead
-- 3. Additive ownership & follow-up columns on public.crm_leads
-- 4. BEFORE INSERT / BEFORE UPDATE triggers for default ownership, phone normalization,
--    updated_at maintenance, and admin-only reassignment enforcement
-- 5. public.crm_lead_assignments (append-only ownership history)
-- 6. public.crm_lead_activities (append-only activity timeline + auto-audit trigger)
-- 7. Hybrid RLS policies across staff_profiles, crm_leads, crm_lead_activities,
--    crm_lead_assignments, crm_conversations, crm_messages, crm_lead_ingestion_events
-- 8. Updated upsert_crm_lead + assign_crm_lead + log_crm_lead_activity RPCs
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. STAFF PROFILES TABLE (Hybrid Solo-First + Multi-Staff Ready)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.staff_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT,
  role public.app_role NOT NULL DEFAULT 'agent'::public.app_role,
  is_active BOOLEAN NOT NULL DEFAULT true,
  is_default_owner BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_staff_profiles_single_default_owner
  ON public.staff_profiles (is_default_owner)
  WHERE is_default_owner = true;

CREATE INDEX IF NOT EXISTS idx_staff_profiles_active_role
  ON public.staff_profiles (is_active, role);

-- Non-destructively backfill existing CRM users from user_roles + auth.users
WITH ranked_roles AS (
  SELECT
    ur.user_id,
    u.email,
    COALESCE(
      NULLIF(pg_catalog.btrim(u.raw_user_meta_data->>'full_name'), ''),
      NULLIF(pg_catalog.btrim(u.raw_user_meta_data->>'name'), ''),
      split_part(COALESCE(u.email, 'staff'), '@', 1)
    ) AS display_name,
    ur.role,
    u.created_at,
    ROW_NUMBER() OVER (
      PARTITION BY ur.user_id
      ORDER BY
        CASE ur.role
          WHEN 'admin'::public.app_role THEN 1
          WHEN 'moderator'::public.app_role THEN 2
          WHEN 'agent'::public.app_role THEN 3
          ELSE 4
        END ASC,
        ur.id ASC
    ) AS role_rank
  FROM public.user_roles ur
  JOIN auth.users u ON u.id = ur.user_id
  WHERE ur.role IN ('admin'::public.app_role, 'moderator'::public.app_role, 'agent'::public.app_role)
),
primary_staff AS (
  SELECT
    user_id,
    COALESCE(email, user_id::text || '@naani.local') AS email,
    display_name,
    role,
    created_at,
    ROW_NUMBER() OVER (
      ORDER BY
        CASE WHEN role = 'admin'::public.app_role THEN 0 ELSE 1 END ASC,
        created_at ASC
    ) AS admin_rank
  FROM ranked_roles
  WHERE role_rank = 1
)
INSERT INTO public.staff_profiles (user_id, email, full_name, role, is_active, is_default_owner)
SELECT
  ps.user_id,
  ps.email,
  ps.display_name,
  ps.role,
  true,
  (ps.admin_rank = 1 AND ps.role = 'admin'::public.app_role AND NOT EXISTS (
    SELECT 1 FROM public.staff_profiles existing_def WHERE existing_def.is_default_owner = true
  ))
FROM primary_staff ps
ON CONFLICT (user_id) DO NOTHING;

-- ------------------------------------------------------------------------------
-- 2. SECURITY HELPER FUNCTIONS (SECURITY DEFINER, search_path = '')
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_active_crm_staff(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff_profiles sp
    JOIN public.user_roles ur ON ur.user_id = sp.user_id
    WHERE sp.user_id = _user_id
      AND sp.is_active = true
      AND ur.role IN (
        'admin'::public.app_role,
        'moderator'::public.app_role,
        'agent'::public.app_role
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.is_crm_admin(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff_profiles sp
    JOIN public.user_roles ur ON ur.user_id = sp.user_id
    WHERE sp.user_id = _user_id
      AND sp.is_active = true
      AND ur.role = 'admin'::public.app_role
  );
$$;

CREATE OR REPLACE FUNCTION public.is_crm_manager_or_admin(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff_profiles sp
    JOIN public.user_roles ur ON ur.user_id = sp.user_id
    WHERE sp.user_id = _user_id
      AND sp.is_active = true
      AND ur.role IN ('admin'::public.app_role, 'moderator'::public.app_role)
  );
$$;

CREATE OR REPLACE FUNCTION public.get_default_crm_owner_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT sp.user_id
  FROM public.staff_profiles sp
  JOIN public.user_roles ur ON ur.user_id = sp.user_id
  WHERE sp.is_active = true
    AND ur.role = 'admin'::public.app_role
  ORDER BY sp.is_default_owner DESC, sp.created_at ASC, sp.user_id ASC
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.can_access_crm_lead(_user_id UUID, _lead_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    CASE
      WHEN _user_id IS NULL OR _lead_id IS NULL THEN false
      WHEN public.is_crm_manager_or_admin(_user_id) THEN true
      WHEN public.is_active_crm_staff(_user_id) THEN EXISTS (
        SELECT 1
        FROM public.crm_leads l
        WHERE l.id = _lead_id
          AND l.assigned_to = _user_id
      )
      ELSE false
    END;
$$;

-- RLS on public.staff_profiles
ALTER TABLE public.staff_profiles ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.staff_profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.staff_profiles TO authenticated;
GRANT ALL ON TABLE public.staff_profiles TO service_role;

DROP POLICY IF EXISTS "Staff can view active team or own profile" ON public.staff_profiles;
CREATE POLICY "Staff can view active team or own profile"
  ON public.staff_profiles
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() IS NOT NULL AND (
      user_id = auth.uid()
      OR public.is_active_crm_staff(auth.uid())
    )
  );

DROP POLICY IF EXISTS "Admins can insert staff_profiles" ON public.staff_profiles;
CREATE POLICY "Admins can insert staff_profiles"
  ON public.staff_profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_crm_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins can update staff_profiles" ON public.staff_profiles;
CREATE POLICY "Admins can update staff_profiles"
  ON public.staff_profiles
  FOR UPDATE
  TO authenticated
  USING (public.is_crm_admin(auth.uid()))
  WITH CHECK (public.is_crm_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins can delete staff_profiles" ON public.staff_profiles;
CREATE POLICY "Admins can delete staff_profiles"
  ON public.staff_profiles
  FOR DELETE
  TO authenticated
  USING (public.is_crm_admin(auth.uid()));

-- Updated_at trigger for staff_profiles
CREATE OR REPLACE FUNCTION public.trg_staff_profiles_bu()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_staff_profiles_bu ON public.staff_profiles;
CREATE TRIGGER trg_staff_profiles_bu
  BEFORE UPDATE ON public.staff_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_staff_profiles_bu();

-- ------------------------------------------------------------------------------
-- 3. ADDITIVE OWNERSHIP & FOLLOW-UP COLUMNS ON public.crm_leads
-- ------------------------------------------------------------------------------
ALTER TABLE public.crm_leads
  ADD COLUMN IF NOT EXISTS assigned_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS assigned_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS follow_up_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS follow_up_notes TEXT;

CREATE INDEX IF NOT EXISTS idx_crm_leads_assigned_to
  ON public.crm_leads (assigned_to);

CREATE INDEX IF NOT EXISTS idx_crm_leads_status_created_at
  ON public.crm_leads (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_crm_leads_source_created_at
  ON public.crm_leads (source, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_crm_leads_follow_up_at
  ON public.crm_leads (follow_up_at)
  WHERE follow_up_at IS NOT NULL;

-- ------------------------------------------------------------------------------
-- 4. LEAD ASSIGNMENT HISTORY (APPEND-ONLY)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.crm_lead_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id UUID NOT NULL REFERENCES public.crm_leads(id) ON DELETE CASCADE,
  previous_assigned_to UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  new_assigned_to UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  assigned_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_crm_lead_assignments_lead_time
  ON public.crm_lead_assignments (lead_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_crm_lead_assignments_new_owner_time
  ON public.crm_lead_assignments (new_assigned_to, created_at DESC);

ALTER TABLE public.crm_lead_assignments ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.crm_lead_assignments FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.crm_lead_assignments TO authenticated;
GRANT ALL ON TABLE public.crm_lead_assignments TO service_role;

DROP POLICY IF EXISTS "Staff can read accessible lead assignments" ON public.crm_lead_assignments;
CREATE POLICY "Staff can read accessible lead assignments"
  ON public.crm_lead_assignments
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() IS NOT NULL AND public.can_access_crm_lead(auth.uid(), lead_id)
  );

DROP POLICY IF EXISTS "Service role full access lead assignments" ON public.crm_lead_assignments;
CREATE POLICY "Service role full access lead assignments"
  ON public.crm_lead_assignments
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- ------------------------------------------------------------------------------
-- 5. LEAD ACTIVITY TIMELINE (APPEND-ONLY AUDIT TRAIL)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.crm_lead_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id UUID NOT NULL REFERENCES public.crm_leads(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_email TEXT,
  activity_type TEXT NOT NULL CHECK (
    activity_type IN (
      'lead_created',
      'lead_updated',
      'status_changed',
      'owner_assigned',
      'owner_reassigned',
      'note_added',
      'follow_up_scheduled',
      'follow_up_updated',
      'property_associated',
      'customer_interaction',
      'website_submission',
      'whatsapp_inbound',
      'whatsapp_outbound'
    )
  ),
  summary TEXT NOT NULL,
  before_values JSONB NOT NULL DEFAULT '{}'::jsonb,
  after_values JSONB NOT NULL DEFAULT '{}'::jsonb,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_crm_lead_activities_lead_time
  ON public.crm_lead_activities (lead_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_crm_lead_activities_actor_time
  ON public.crm_lead_activities (actor_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_crm_lead_activities_type_time
  ON public.crm_lead_activities (activity_type, created_at DESC);

ALTER TABLE public.crm_lead_activities ENABLE ROW LEVEL SECURITY;

-- Strict append-only privileges: ordinary/authenticated users cannot UPDATE or DELETE
REVOKE ALL ON TABLE public.crm_lead_activities FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.crm_lead_activities TO authenticated;
GRANT ALL ON TABLE public.crm_lead_activities TO service_role;

DROP POLICY IF EXISTS "Staff can read accessible lead activities" ON public.crm_lead_activities;
CREATE POLICY "Staff can read accessible lead activities"
  ON public.crm_lead_activities
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() IS NOT NULL AND public.can_access_crm_lead(auth.uid(), lead_id)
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
      'property_associated',
      'customer_interaction',
      'whatsapp_outbound'
    )
  );

DROP POLICY IF EXISTS "Service role full access lead activities" ON public.crm_lead_activities;
CREATE POLICY "Service role full access lead activities"
  ON public.crm_lead_activities
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Prevent UPDATE on crm_lead_activities for all roles; allow DELETE only for service_role (or FK cascade cleanup)
CREATE OR REPLACE FUNCTION public.trg_crm_lead_activities_immutable()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'crm_lead_activities is append-only: updates are not permitted';
  END IF;
  IF TG_OP = 'DELETE' THEN
    IF COALESCE(auth.role(), '') <> 'service_role' AND COALESCE(pg_catalog.current_setting('role', true), '') <> 'postgres' THEN
      RAISE EXCEPTION 'crm_lead_activities is append-only: deletes are not permitted';
    END IF;
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_crm_lead_activities_immutable ON public.crm_lead_activities;
CREATE TRIGGER trg_crm_lead_activities_immutable
  BEFORE UPDATE OR DELETE ON public.crm_lead_activities
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_crm_lead_activities_immutable();

-- ------------------------------------------------------------------------------
-- 6. OWNERSHIP GOVERNANCE & AUDIT TRIGGERS ON public.crm_leads
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.trg_crm_leads_bi()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_now TIMESTAMPTZ := pg_catalog.now();
  v_uid UUID := auth.uid();
  v_default_owner UUID;
BEGIN
  NEW.created_at := COALESCE(NEW.created_at, v_now);
  NEW.updated_at := COALESCE(NEW.updated_at, v_now);

  -- Normalize phone on manual inserts so cross-channel deduplication sees canonical numbers
  IF NEW.normalized_phone IS NULL AND NULLIF(pg_catalog.btrim(NEW.phone), '') IS NOT NULL THEN
    NEW.normalized_phone := public.normalize_lead_phone(NEW.phone);
  END IF;

  -- Ownership defaults and assignment validation
  v_default_owner := public.get_default_crm_owner_id();

  IF NEW.assigned_to IS NULL THEN
    IF v_uid IS NOT NULL
       AND public.has_role(v_uid, 'agent'::public.app_role)
       AND NOT public.is_crm_manager_or_admin(v_uid) THEN
      NEW.assigned_to := v_uid;
    ELSE
      NEW.assigned_to := v_default_owner;
    END IF;
  ELSE
    -- Explicit assigned_to supplied
    IF auth.role() = 'authenticated' AND v_uid IS NOT NULL THEN
      IF public.is_crm_admin(v_uid) THEN
        IF NOT public.is_active_crm_staff(NEW.assigned_to) THEN
          RAISE EXCEPTION 'Validation error: assigned_to must reference an active CRM staff member';
        END IF;
      ELSIF public.is_crm_manager_or_admin(v_uid) THEN
        IF NEW.assigned_to IS DISTINCT FROM v_default_owner THEN
          RAISE EXCEPTION 'Access denied: only active admins can assign leads to specific team members';
        END IF;
      ELSIF public.has_role(v_uid, 'agent'::public.app_role) THEN
        IF NEW.assigned_to IS DISTINCT FROM v_uid THEN
          RAISE EXCEPTION 'Access denied: agents can only create leads assigned to themselves';
        END IF;
      END IF;
    END IF;
  END IF;

  IF NEW.assigned_to IS NOT NULL THEN
    NEW.assigned_at := COALESCE(NEW.assigned_at, v_now);
    NEW.assigned_by := COALESCE(NEW.assigned_by, v_uid);
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_crm_leads_bi ON public.crm_leads;
CREATE TRIGGER trg_crm_leads_bi
  BEFORE INSERT ON public.crm_leads
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_crm_leads_bi();

CREATE OR REPLACE FUNCTION public.trg_crm_leads_bu()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_now TIMESTAMPTZ := pg_catalog.now();
  v_uid UUID := auth.uid();
  v_role TEXT := COALESCE(auth.role(), '');
  v_db_role TEXT := COALESCE(pg_catalog.current_setting('role', true), '');
BEGIN
  NEW.updated_at := v_now;

  -- Keep normalized_phone synced when phone is edited
  IF NEW.phone IS DISTINCT FROM OLD.phone THEN
    NEW.normalized_phone := public.normalize_lead_phone(NEW.phone);
  END IF;

  -- Enforce admin-only assignment / reassignment
  IF NEW.assigned_to IS DISTINCT FROM OLD.assigned_to THEN
    IF NOT (
      v_role = 'service_role'
      OR v_db_role = 'postgres'
      OR public.is_crm_admin(v_uid)
    ) THEN
      RAISE EXCEPTION 'Access denied: only active admins can assign or reassign leads';
    END IF;

    IF NEW.assigned_to IS NOT NULL AND NOT public.is_active_crm_staff(NEW.assigned_to) THEN
      RAISE EXCEPTION 'Validation error: assigned_to must reference an active CRM staff member';
    END IF;

    NEW.assigned_at := v_now;
    NEW.assigned_by := COALESCE(v_uid, NEW.assigned_by);
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_crm_leads_bu ON public.crm_leads;
CREATE TRIGGER trg_crm_leads_bu
  BEFORE UPDATE ON public.crm_leads
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_crm_leads_bu();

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

  -- TG_OP = 'UPDATE'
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

  IF OLD.follow_up_at IS DISTINCT FROM NEW.follow_up_at OR OLD.follow_up_notes IS DISTINCT FROM NEW.follow_up_notes THEN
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

  IF OLD.project_id IS DISTINCT FROM NEW.project_id OR OLD.project_name IS DISTINCT FROM NEW.project_name THEN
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

  -- General profile field changes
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

DROP TRIGGER IF EXISTS trg_crm_leads_audit ON public.crm_leads;
CREATE TRIGGER trg_crm_leads_audit
  AFTER INSERT OR UPDATE ON public.crm_leads
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_crm_leads_audit();

-- ------------------------------------------------------------------------------
-- 7. HYBRID RLS POLICIES ACROSS CRM TABLES (Inactive Block + Agent Scoping)
-- ------------------------------------------------------------------------------

-- A) public.crm_leads
DROP POLICY IF EXISTS "Staff can read crm_leads" ON public.crm_leads;
CREATE POLICY "Staff can read crm_leads"
  ON public.crm_leads
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() IS NOT NULL
    AND public.is_active_crm_staff(auth.uid())
    AND (
      public.is_crm_manager_or_admin(auth.uid())
      OR assigned_to = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Staff can insert crm_leads" ON public.crm_leads;
CREATE POLICY "Staff can insert crm_leads"
  ON public.crm_leads
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND public.is_active_crm_staff(auth.uid())
    AND (
      public.is_crm_manager_or_admin(auth.uid())
      OR assigned_to = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Staff can update crm_leads" ON public.crm_leads;
CREATE POLICY "Staff can update crm_leads"
  ON public.crm_leads
  FOR UPDATE
  TO authenticated
  USING (
    auth.uid() IS NOT NULL
    AND public.is_active_crm_staff(auth.uid())
    AND (
      public.is_crm_manager_or_admin(auth.uid())
      OR assigned_to = auth.uid()
    )
  )
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND public.is_active_crm_staff(auth.uid())
    AND (
      public.is_crm_manager_or_admin(auth.uid())
      OR assigned_to = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Admins can delete crm_leads" ON public.crm_leads;
CREATE POLICY "Admins can delete crm_leads"
  ON public.crm_leads
  FOR DELETE
  TO authenticated
  USING (
    auth.uid() IS NOT NULL AND public.is_crm_admin(auth.uid())
  );

-- B) public.crm_conversations
DROP POLICY IF EXISTS "Staff can read crm_conversations" ON public.crm_conversations;
CREATE POLICY "Staff can read crm_conversations"
  ON public.crm_conversations
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() IS NOT NULL
    AND public.is_active_crm_staff(auth.uid())
    AND (
      public.is_crm_manager_or_admin(auth.uid())
      OR (lead_id IS NOT NULL AND public.can_access_crm_lead(auth.uid(), lead_id))
    )
  );

DROP POLICY IF EXISTS "Staff can insert crm_conversations" ON public.crm_conversations;
CREATE POLICY "Staff can insert crm_conversations"
  ON public.crm_conversations
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND public.is_active_crm_staff(auth.uid())
    AND (
      public.is_crm_manager_or_admin(auth.uid())
      OR (lead_id IS NOT NULL AND public.can_access_crm_lead(auth.uid(), lead_id))
    )
  );

DROP POLICY IF EXISTS "Staff can update crm_conversations" ON public.crm_conversations;
CREATE POLICY "Staff can update crm_conversations"
  ON public.crm_conversations
  FOR UPDATE
  TO authenticated
  USING (
    auth.uid() IS NOT NULL
    AND public.is_active_crm_staff(auth.uid())
    AND (
      public.is_crm_manager_or_admin(auth.uid())
      OR (lead_id IS NOT NULL AND public.can_access_crm_lead(auth.uid(), lead_id))
    )
  )
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND public.is_active_crm_staff(auth.uid())
    AND (
      public.is_crm_manager_or_admin(auth.uid())
      OR (lead_id IS NOT NULL AND public.can_access_crm_lead(auth.uid(), lead_id))
    )
  );

DROP POLICY IF EXISTS "Admins can delete crm_conversations" ON public.crm_conversations;
CREATE POLICY "Admins can delete crm_conversations"
  ON public.crm_conversations
  FOR DELETE
  TO authenticated
  USING (
    auth.uid() IS NOT NULL AND public.is_crm_admin(auth.uid())
  );

-- C) public.crm_messages
DROP POLICY IF EXISTS "Staff can read crm_messages" ON public.crm_messages;
CREATE POLICY "Staff can read crm_messages"
  ON public.crm_messages
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() IS NOT NULL
    AND public.is_active_crm_staff(auth.uid())
    AND (
      public.is_crm_manager_or_admin(auth.uid())
      OR EXISTS (
        SELECT 1
        FROM public.crm_conversations conv
        WHERE conv.id = crm_messages.conversation_id
          AND conv.lead_id IS NOT NULL
          AND public.can_access_crm_lead(auth.uid(), conv.lead_id)
      )
    )
  );

DROP POLICY IF EXISTS "Staff can insert crm_messages" ON public.crm_messages;
CREATE POLICY "Staff can insert crm_messages"
  ON public.crm_messages
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND public.is_active_crm_staff(auth.uid())
    AND (
      public.is_crm_manager_or_admin(auth.uid())
      OR EXISTS (
        SELECT 1
        FROM public.crm_conversations conv
        WHERE conv.id = crm_messages.conversation_id
          AND conv.lead_id IS NOT NULL
          AND public.can_access_crm_lead(auth.uid(), conv.lead_id)
      )
    )
  );

DROP POLICY IF EXISTS "Staff can update crm_messages" ON public.crm_messages;
CREATE POLICY "Staff can update crm_messages"
  ON public.crm_messages
  FOR UPDATE
  TO authenticated
  USING (
    auth.uid() IS NOT NULL
    AND public.is_active_crm_staff(auth.uid())
    AND (
      public.is_crm_manager_or_admin(auth.uid())
      OR EXISTS (
        SELECT 1
        FROM public.crm_conversations conv
        WHERE conv.id = crm_messages.conversation_id
          AND conv.lead_id IS NOT NULL
          AND public.can_access_crm_lead(auth.uid(), conv.lead_id)
      )
    )
  )
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND public.is_active_crm_staff(auth.uid())
    AND (
      public.is_crm_manager_or_admin(auth.uid())
      OR EXISTS (
        SELECT 1
        FROM public.crm_conversations conv
        WHERE conv.id = crm_messages.conversation_id
          AND conv.lead_id IS NOT NULL
          AND public.can_access_crm_lead(auth.uid(), conv.lead_id)
      )
    )
  );

DROP POLICY IF EXISTS "Admins can delete crm_messages" ON public.crm_messages;
CREATE POLICY "Admins can delete crm_messages"
  ON public.crm_messages
  FOR DELETE
  TO authenticated
  USING (
    auth.uid() IS NOT NULL AND public.is_crm_admin(auth.uid())
  );

-- D) public.crm_lead_ingestion_events
DROP POLICY IF EXISTS "Staff can read lead ingestion events" ON public.crm_lead_ingestion_events;
CREATE POLICY "Staff can read lead ingestion events"
  ON public.crm_lead_ingestion_events
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() IS NOT NULL AND public.is_crm_manager_or_admin(auth.uid())
  );

-- ------------------------------------------------------------------------------
-- 8. UPDATE upsert_crm_lead + ADD assign_crm_lead & log_crm_lead_activity RPCs
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.upsert_crm_lead(
  p_phone TEXT,
  p_full_name TEXT DEFAULT NULL,
  p_email TEXT DEFAULT NULL,
  p_looking_for TEXT DEFAULT NULL,
  p_budget TEXT DEFAULT NULL,
  p_preferred_location TEXT DEFAULT NULL,
  p_source TEXT DEFAULT 'website',
  p_notes TEXT DEFAULT NULL,
  p_project_name TEXT DEFAULT NULL,
  p_project_id UUID DEFAULT NULL,
  p_landing_page TEXT DEFAULT NULL,
  p_utm_source TEXT DEFAULT NULL,
  p_utm_medium TEXT DEFAULT NULL,
  p_utm_campaign TEXT DEFAULT NULL,
  p_utm_term TEXT DEFAULT NULL,
  p_utm_content TEXT DEFAULT NULL,
  p_metadata JSONB DEFAULT '{}'::jsonb,
  p_channel TEXT DEFAULT 'website',
  p_idempotency_key TEXT DEFAULT NULL,
  p_ip_hash TEXT DEFAULT NULL,
  p_contacted_at TIMESTAMPTZ DEFAULT NULL
)
RETURNS TABLE (
  lead_id UUID,
  action TEXT,
  normalized_phone TEXT,
  is_duplicate BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
#variable_conflict use_column
DECLARE
  v_now TIMESTAMPTZ := pg_catalog.now();
  v_norm_phone TEXT;
  v_existing public.crm_leads%ROWTYPE;
  v_replay RECORD;
  v_lead_id UUID;
  v_action TEXT;
  v_project_id UUID := NULL;
  v_default_owner UUID;
  v_uid UUID := auth.uid();
  v_clean_name TEXT;
  v_clean_email TEXT;
  v_clean_looking TEXT;
  v_clean_budget TEXT;
  v_clean_loc TEXT;
  v_clean_source TEXT;
  v_clean_notes TEXT;
  v_clean_proj_name TEXT;
  v_clean_landing TEXT;
  v_clean_utm_source TEXT;
  v_clean_utm_medium TEXT;
  v_clean_utm_campaign TEXT;
  v_clean_utm_term TEXT;
  v_clean_utm_content TEXT;
  v_clean_channel TEXT;
  v_clean_idem TEXT;
  v_merged_name TEXT;
  v_merged_notes TEXT;
  v_existing_subs JSONB;
  v_new_sub JSONB;
  v_merged_meta JSONB;
BEGIN
  -- 1. Caller Authorization (Service Role or Active CRM Staff Only)
  IF auth.role() = 'service_role' THEN
    NULL;
  ELSIF auth.role() = 'authenticated' AND v_uid IS NOT NULL THEN
    IF NOT public.is_active_crm_staff(v_uid) THEN
      RAISE EXCEPTION 'Access denied: caller does not have active CRM staff privileges';
    END IF;
  ELSE
    RAISE EXCEPTION 'Access denied: unauthorized caller role (%)', COALESCE(auth.role(), 'none');
  END IF;

  -- 2. Normalize Phone
  v_norm_phone := public.normalize_lead_phone(p_phone);
  IF v_norm_phone IS NULL THEN
    RAISE EXCEPTION 'Validation error: invalid phone number supplied';
  END IF;

  v_clean_channel := CASE
    WHEN p_channel IN ('website', 'whatsapp', 'property_submission', 'manual') THEN p_channel
    ELSE 'website'
  END;
  v_clean_idem := NULLIF(pg_catalog.btrim(p_idempotency_key), '');

  -- 3. Idempotent Replay Check
  IF v_clean_idem IS NOT NULL THEN
    SELECT e.lead_id, e.normalized_phone
    INTO v_replay
    FROM public.crm_lead_ingestion_events e
    WHERE e.idempotency_key = v_clean_idem
      AND e.lead_id IS NOT NULL
      AND e.status IN ('created', 'merged')
    LIMIT 1;

    IF FOUND THEN
      RETURN QUERY SELECT v_replay.lead_id, 'idempotent_replay'::TEXT, COALESCE(v_replay.normalized_phone, v_norm_phone), true;
      RETURN;
    END IF;
  END IF;

  -- 4. Sanitize Inputs
  v_clean_name := NULLIF(pg_catalog.btrim(p_full_name), '');
  v_clean_email := NULLIF(pg_catalog.btrim(p_email), '');
  v_clean_looking := NULLIF(pg_catalog.btrim(p_looking_for), '');
  v_clean_budget := NULLIF(pg_catalog.btrim(p_budget), '');
  v_clean_loc := NULLIF(pg_catalog.btrim(p_preferred_location), '');
  v_clean_source := COALESCE(NULLIF(pg_catalog.btrim(p_source), ''), v_clean_channel);
  v_clean_notes := NULLIF(pg_catalog.btrim(p_notes), '');
  v_clean_proj_name := NULLIF(pg_catalog.btrim(p_project_name), '');
  v_clean_landing := NULLIF(pg_catalog.btrim(p_landing_page), '');
  v_clean_utm_source := NULLIF(pg_catalog.btrim(p_utm_source), '');
  v_clean_utm_medium := NULLIF(pg_catalog.btrim(p_utm_medium), '');
  v_clean_utm_campaign := NULLIF(pg_catalog.btrim(p_utm_campaign), '');
  v_clean_utm_term := NULLIF(pg_catalog.btrim(p_utm_term), '');
  v_clean_utm_content := NULLIF(pg_catalog.btrim(p_utm_content), '');

  -- Resolve default owner (agent keeps own created lead; otherwise current active admin)
  IF auth.role() = 'authenticated'
     AND v_uid IS NOT NULL
     AND public.has_role(v_uid, 'agent'::public.app_role)
     AND NOT public.is_crm_manager_or_admin(v_uid) THEN
    v_default_owner := v_uid;
  ELSE
    v_default_owner := public.get_default_crm_owner_id();
  END IF;

  -- 5. Resolve Project ID safely if present
  IF p_project_id IS NOT NULL THEN
    SELECT id INTO v_project_id
    FROM public.projects
    WHERE id = p_project_id
    LIMIT 1;
  END IF;

  IF v_project_id IS NULL AND v_clean_proj_name IS NOT NULL THEN
    SELECT id INTO v_project_id
    FROM public.projects
    WHERE slug = v_clean_proj_name
       OR pg_catalog.lower(name) = pg_catalog.lower(v_clean_proj_name)
    LIMIT 1;
  END IF;

  -- 6. Transaction-Scoped Advisory Lock on Canonical Phone Hash
  PERFORM pg_catalog.pg_advisory_xact_lock(424243, pg_catalog.hashtext(v_norm_phone));

  -- 7. Find Existing Canonical Lead
  SELECT * INTO v_existing
  FROM public.crm_leads l
  WHERE l.normalized_phone = v_norm_phone
     OR public.normalize_lead_phone(l.phone) = v_norm_phone
  ORDER BY (l.normalized_phone IS NOT NULL) DESC, l.created_at ASC, l.id ASC
  LIMIT 1
  FOR UPDATE;

  v_new_sub := pg_catalog.jsonb_strip_nulls(
    pg_catalog.jsonb_build_object(
      'channel', v_clean_channel,
      'source', v_clean_source,
      'project_name', v_clean_proj_name,
      'project_id', v_project_id,
      'landing_page', v_clean_landing,
      'utm_source', v_clean_utm_source,
      'utm_medium', v_clean_utm_medium,
      'utm_campaign', v_clean_utm_campaign,
      'submitted_at', v_now
    )
  );

  IF NOT FOUND THEN
    v_merged_meta := COALESCE(p_metadata, '{}'::jsonb) || pg_catalog.jsonb_build_object(
      'submission_count', 1,
      'channels', pg_catalog.jsonb_build_array(v_clean_channel),
      'submissions', pg_catalog.jsonb_build_array(v_new_sub)
    );

    INSERT INTO public.crm_leads (
      full_name,
      phone,
      normalized_phone,
      email,
      looking_for,
      budget,
      preferred_location,
      status,
      source,
      notes,
      assigned_to,
      assigned_at,
      assigned_by,
      project_name,
      project_id,
      landing_page,
      utm_source,
      utm_medium,
      utm_campaign,
      utm_term,
      utm_content,
      lead_metadata,
      last_contacted_at,
      last_submission_at
    ) VALUES (
      v_clean_name,
      COALESCE(NULLIF(pg_catalog.btrim(p_phone), ''), v_norm_phone),
      v_norm_phone,
      v_clean_email,
      v_clean_looking,
      v_clean_budget,
      v_clean_loc,
      'new',
      v_clean_source,
      v_clean_notes,
      v_default_owner,
      CASE WHEN v_default_owner IS NOT NULL THEN v_now ELSE NULL END,
      v_uid,
      v_clean_proj_name,
      v_project_id,
      v_clean_landing,
      v_clean_utm_source,
      v_clean_utm_medium,
      v_clean_utm_campaign,
      v_clean_utm_term,
      v_clean_utm_content,
      v_merged_meta,
      p_contacted_at,
      v_now
    )
    RETURNING id INTO v_lead_id;

    v_action := 'created';
  ELSE
    -- If an agent calls upsert_crm_lead on an existing lead assigned to someone else, deny
    IF auth.role() = 'authenticated'
       AND v_uid IS NOT NULL
       AND NOT public.is_crm_manager_or_admin(v_uid)
       AND v_existing.assigned_to IS DISTINCT FROM v_uid THEN
      RAISE EXCEPTION 'Access denied: lead with this phone belongs to another owner';
    END IF;

    v_lead_id := v_existing.id;

    IF v_clean_name IS NOT NULL AND v_clean_name !~ '^WhatsApp Contact \(' THEN
      IF NULLIF(pg_catalog.btrim(v_existing.full_name), '') IS NULL
         OR v_existing.full_name ~ '^WhatsApp Contact \(' THEN
        v_merged_name := v_clean_name;
      ELSE
        v_merged_name := v_existing.full_name;
      END IF;
    ELSE
      v_merged_name := COALESCE(NULLIF(pg_catalog.btrim(v_existing.full_name), ''), v_clean_name);
    END IF;

    IF v_clean_notes IS NULL THEN
      v_merged_notes := v_existing.notes;
    ELSIF NULLIF(pg_catalog.btrim(v_existing.notes), '') IS NULL THEN
      v_merged_notes := v_clean_notes;
    ELSIF pg_catalog.strpos(v_existing.notes, v_clean_notes) > 0 THEN
      v_merged_notes := v_existing.notes;
    ELSE
      v_merged_notes := v_existing.notes || E'\n[' || pg_catalog.to_char(v_now AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI') || ' UTC] ' || v_clean_notes;
    END IF;

    v_existing_subs := COALESCE(v_existing.lead_metadata->'submissions', '[]'::jsonb);
    IF pg_catalog.jsonb_typeof(v_existing_subs) <> 'array' THEN
      v_existing_subs := '[]'::jsonb;
    END IF;
    v_existing_subs := (
      SELECT COALESCE(pg_catalog.jsonb_agg(elem), '[]'::jsonb)
      FROM (
        SELECT elem
        FROM pg_catalog.jsonb_array_elements(pg_catalog.jsonb_build_array(v_new_sub) || v_existing_subs) WITH ORDINALITY AS t(elem, ord)
        WHERE ord <= 25
      ) sub
    );

    v_merged_meta := COALESCE(v_existing.lead_metadata, '{}'::jsonb)
      || COALESCE(p_metadata, '{}'::jsonb)
      || pg_catalog.jsonb_build_object(
        'submission_count', COALESCE((v_existing.lead_metadata->>'submission_count')::int, 1) + 1,
        'last_source', v_clean_source,
        'last_channel', v_clean_channel,
        'last_project_name', COALESCE(v_clean_proj_name, v_existing.project_name),
        'last_landing_page', COALESCE(v_clean_landing, v_existing.landing_page),
        'submissions', v_existing_subs
      );

    UPDATE public.crm_leads
    SET
      full_name = v_merged_name,
      normalized_phone = COALESCE(
        v_existing.normalized_phone,
        CASE
          WHEN EXISTS (
            SELECT 1 FROM public.crm_leads other
            WHERE other.normalized_phone = v_norm_phone AND other.id <> v_existing.id
          ) THEN NULL
          ELSE v_norm_phone
        END
      ),
      email = COALESCE(NULLIF(pg_catalog.btrim(v_existing.email), ''), v_clean_email),
      looking_for = COALESCE(NULLIF(pg_catalog.btrim(v_existing.looking_for), ''), v_clean_looking),
      budget = COALESCE(NULLIF(pg_catalog.btrim(v_existing.budget), ''), v_clean_budget),
      preferred_location = COALESCE(NULLIF(pg_catalog.btrim(v_existing.preferred_location), ''), v_clean_loc),
      source = CASE
        WHEN NULLIF(pg_catalog.btrim(v_existing.source), '') IS NULL THEN v_clean_source
        WHEN v_existing.source = 'whatsapp' AND v_clean_channel = 'website' THEN v_existing.source
        ELSE v_existing.source
      END,
      notes = v_merged_notes,
      project_name = COALESCE(NULLIF(pg_catalog.btrim(v_existing.project_name), ''), v_clean_proj_name),
      project_id = COALESCE(v_existing.project_id, v_project_id),
      landing_page = COALESCE(NULLIF(pg_catalog.btrim(v_existing.landing_page), ''), v_clean_landing),
      utm_source = COALESCE(NULLIF(pg_catalog.btrim(v_existing.utm_source), ''), v_clean_utm_source),
      utm_medium = COALESCE(NULLIF(pg_catalog.btrim(v_existing.utm_medium), ''), v_clean_utm_medium),
      utm_campaign = COALESCE(NULLIF(pg_catalog.btrim(v_existing.utm_campaign), ''), v_clean_utm_campaign),
      utm_term = COALESCE(NULLIF(pg_catalog.btrim(v_existing.utm_term), ''), v_clean_utm_term),
      utm_content = COALESCE(NULLIF(pg_catalog.btrim(v_existing.utm_content), ''), v_clean_utm_content),
      lead_metadata = v_merged_meta,
      last_contacted_at = CASE
        WHEN p_contacted_at IS NOT NULL THEN GREATEST(COALESCE(v_existing.last_contacted_at, '-infinity'::timestamptz), p_contacted_at)
        ELSE v_existing.last_contacted_at
      END,
      last_submission_at = v_now
    WHERE id = v_lead_id;

    -- Log duplicate/repeat channel activity cleanly
    INSERT INTO public.crm_lead_activities (
      lead_id, actor_id, actor_email, activity_type, summary, after_values, metadata
    ) VALUES (
      v_lead_id,
      v_uid,
      CASE WHEN v_uid IS NULL THEN 'system' ELSE NULL END,
      CASE
        WHEN v_clean_channel = 'whatsapp' THEN 'whatsapp_inbound'
        WHEN v_clean_channel IN ('website', 'property_submission') THEN 'website_submission'
        ELSE 'customer_interaction'
      END,
      CASE
        WHEN v_clean_channel = 'whatsapp' THEN 'Inbound WhatsApp message merged with lead'
        ELSE 'Repeat ' || v_clean_source || ' submission merged'
      END,
      pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
        'project_name', v_clean_proj_name,
        'landing_page', v_clean_landing,
        'source', v_clean_source
      )),
      pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
        'channel', v_clean_channel,
        'utm_source', v_clean_utm_source,
        'utm_medium', v_clean_utm_medium,
        'utm_campaign', v_clean_utm_campaign
      ))
    );

    v_action := 'merged';
  END IF;

  -- 8. Auto-link any unlinked WhatsApp conversations matching this canonical phone
  UPDATE public.crm_conversations conv
  SET lead_id = v_lead_id
  WHERE conv.lead_id IS NULL
    AND (
      conv.wa_id = v_norm_phone
      OR public.normalize_lead_phone(conv.wa_id) = v_norm_phone
    );

  -- 9. Record ingestion audit event
  INSERT INTO public.crm_lead_ingestion_events (
    lead_id,
    idempotency_key,
    channel,
    normalized_phone,
    lead_source,
    project_name,
    project_id,
    landing_page,
    utm_source,
    utm_medium,
    utm_campaign,
    utm_term,
    utm_content,
    ip_hash,
    status,
    payload
  ) VALUES (
    v_lead_id,
    v_clean_idem,
    v_clean_channel,
    v_norm_phone,
    v_clean_source,
    v_clean_proj_name,
    v_project_id,
    v_clean_landing,
    v_clean_utm_source,
    v_clean_utm_medium,
    v_clean_utm_campaign,
    v_clean_utm_term,
    v_clean_utm_content,
    NULLIF(pg_catalog.btrim(p_ip_hash), ''),
    v_action,
    v_new_sub
  )
  ON CONFLICT (idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING;

  RETURN QUERY SELECT v_lead_id, v_action, v_norm_phone, (v_action = 'merged');
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_crm_lead(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, TEXT, TEXT, TEXT, TIMESTAMPTZ
) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.upsert_crm_lead(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, TEXT, TEXT, TEXT, TIMESTAMPTZ
) TO authenticated, service_role;

-- Admin-only assignment RPC with reason capture
CREATE OR REPLACE FUNCTION public.assign_crm_lead(
  p_lead_id UUID,
  p_new_owner_id UUID,
  p_reason TEXT DEFAULT NULL
)
RETURNS TABLE (
  lead_id UUID,
  previous_owner_id UUID,
  new_owner_id UUID,
  assigned_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_prev_owner UUID;
  v_updated_at TIMESTAMPTZ;
BEGIN
  IF auth.role() = 'service_role' THEN
    NULL;
  ELSIF auth.role() = 'authenticated' AND v_uid IS NOT NULL AND public.is_crm_admin(v_uid) THEN
    NULL;
  ELSE
    RAISE EXCEPTION 'Access denied: only active admins can assign or reassign leads';
  END IF;

  IF p_new_owner_id IS NOT NULL AND NOT public.is_active_crm_staff(p_new_owner_id) THEN
    RAISE EXCEPTION 'Validation error: target user must be an active CRM staff member';
  END IF;

  SELECT l.assigned_to INTO v_prev_owner
  FROM public.crm_leads l
  WHERE l.id = p_lead_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Not found: lead % does not exist', p_lead_id;
  END IF;

  PERFORM pg_catalog.set_config('app.assignment_reason', COALESCE(NULLIF(pg_catalog.btrim(p_reason), ''), ''), true);

  UPDATE public.crm_leads
  SET assigned_to = p_new_owner_id
  WHERE id = p_lead_id
  RETURNING crm_leads.assigned_at INTO v_updated_at;

  RETURN QUERY SELECT p_lead_id, v_prev_owner, p_new_owner_id, COALESCE(v_updated_at, pg_catalog.now());
END;
$$;

REVOKE ALL ON FUNCTION public.assign_crm_lead(UUID, UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assign_crm_lead(UUID, UUID, TEXT) TO authenticated, service_role;

-- Manual activity logger RPC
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
    'property_associated',
    'customer_interaction',
    'whatsapp_inbound',
    'whatsapp_outbound',
    'website_submission'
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

REVOKE ALL ON FUNCTION public.log_crm_lead_activity(UUID, TEXT, TEXT, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_crm_lead_activity(UUID, TEXT, TEXT, JSONB) TO authenticated, service_role;
