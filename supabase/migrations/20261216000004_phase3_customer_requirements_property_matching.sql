-- ==============================================================================
-- PHASE 3 MIGRATION: CUSTOMER REQUIREMENT PROFILE & PROPERTY ASSOCIATIONS
-- Target: Staging Supabase (bhwoenqfxbgkbrsmahjt) ONLY
--
-- Additive, non-destructive migration:
-- 1. Extend crm_lead_activities activity_type check constraint cleanly
-- 2. public.crm_lead_requirements (optional 1-to-1 customer requirement profile)
-- 3. public.crm_lead_properties (many-to-many interested properties + single primary)
-- 4. Triggers & RPCs for validation, append-only timeline logging, and
--    non-destructive primary property preservation (never alters crm_leads.status)
-- 5. SECURITY INVOKER search_crm_leads_phase3(...) enforcing native RLS + Phase 3 filters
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
      'property_associated',
      'customer_interaction',
      'website_submission',
      'whatsapp_inbound',
      'whatsapp_outbound',
      'requirement_created',
      'requirement_updated'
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
      'property_associated',
      'customer_interaction',
      'whatsapp_outbound',
      'requirement_created',
      'requirement_updated'
    )
  );

-- Update log_crm_lead_activity allowlist additively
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
    'website_submission',
    'requirement_created',
    'requirement_updated'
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

-- ------------------------------------------------------------------------------
-- 2. CUSTOMER REQUIREMENT PROFILE TABLE (public.crm_lead_requirements)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.crm_lead_requirements (
  lead_id UUID PRIMARY KEY REFERENCES public.crm_leads(id) ON DELETE CASCADE,
  requirement_type TEXT CHECK (
    requirement_type IS NULL OR requirement_type IN ('buy', 'invest', 'rent', 'commercial')
  ),
  property_type TEXT CHECK (
    property_type IS NULL OR property_type IN ('apartment', 'villa', 'plot', 'independent_house', 'commercial')
  ),
  bhk_configs INT[] NOT NULL DEFAULT '{}'::int[],
  budget_min_inr BIGINT CHECK (budget_min_inr IS NULL OR budget_min_inr >= 0),
  budget_max_inr BIGINT CHECK (budget_max_inr IS NULL OR budget_max_inr >= 0),
  preferred_locations TEXT[] NOT NULL DEFAULT '{}'::text[],
  preferred_builders TEXT[] NOT NULL DEFAULT '{}'::text[],
  preferred_project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
  preferred_project_name TEXT,
  buying_timeline TEXT CHECK (
    buying_timeline IS NULL OR buying_timeline IN (
      'immediate',
      'within_1_month',
      '1_to_3_months',
      '3_to_6_months',
      '6_to_12_months',
      'above_12_months',
      'exploring'
    )
  ),
  funding_preference TEXT CHECK (
    funding_preference IS NULL OR funding_preference IN ('cash', 'home_loan', 'both', 'undecided')
  ),
  possession_requirement TEXT CHECK (
    possession_requirement IS NULL OR possession_requirement IN (
      'ready_to_move',
      'within_6_months',
      'within_1_year',
      '1_to_2_years',
      '2_plus_years',
      'new_launch',
      'any'
    )
  ),
  size_min_sqft INTEGER CHECK (size_min_sqft IS NULL OR size_min_sqft > 0),
  size_max_sqft INTEGER CHECK (size_max_sqft IS NULL OR size_max_sqft > 0),
  additional_requirements TEXT,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_req_budget_min_lte_max CHECK (
    budget_min_inr IS NULL OR budget_max_inr IS NULL OR budget_min_inr <= budget_max_inr
  ),
  CONSTRAINT chk_req_size_min_lte_max CHECK (
    size_min_sqft IS NULL OR size_max_sqft IS NULL OR size_min_sqft <= size_max_sqft
  )
);

CREATE INDEX IF NOT EXISTS idx_crm_lead_req_type
  ON public.crm_lead_requirements (requirement_type)
  WHERE requirement_type IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_crm_lead_req_prop_type
  ON public.crm_lead_requirements (property_type)
  WHERE property_type IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_crm_lead_req_timeline
  ON public.crm_lead_requirements (buying_timeline)
  WHERE buying_timeline IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_crm_lead_req_budget
  ON public.crm_lead_requirements (budget_min_inr, budget_max_inr);

CREATE INDEX IF NOT EXISTS idx_crm_lead_req_locations_gin
  ON public.crm_lead_requirements USING GIN (preferred_locations);

CREATE INDEX IF NOT EXISTS idx_crm_lead_req_bhk_gin
  ON public.crm_lead_requirements USING GIN (bhk_configs);

ALTER TABLE public.crm_lead_requirements ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.crm_lead_requirements FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.crm_lead_requirements TO authenticated;
GRANT ALL ON TABLE public.crm_lead_requirements TO service_role;

DROP POLICY IF EXISTS "Staff can read accessible lead requirements" ON public.crm_lead_requirements;
CREATE POLICY "Staff can read accessible lead requirements"
  ON public.crm_lead_requirements
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() IS NOT NULL AND public.can_access_crm_lead(auth.uid(), lead_id)
  );

DROP POLICY IF EXISTS "Staff can insert accessible lead requirements" ON public.crm_lead_requirements;
CREATE POLICY "Staff can insert accessible lead requirements"
  ON public.crm_lead_requirements
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND public.is_active_crm_staff(auth.uid())
    AND public.can_access_crm_lead(auth.uid(), lead_id)
  );

DROP POLICY IF EXISTS "Staff can update accessible lead requirements" ON public.crm_lead_requirements;
CREATE POLICY "Staff can update accessible lead requirements"
  ON public.crm_lead_requirements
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

DROP POLICY IF EXISTS "Admins can delete lead requirements" ON public.crm_lead_requirements;
CREATE POLICY "Admins can delete lead requirements"
  ON public.crm_lead_requirements
  FOR DELETE
  TO authenticated
  USING (auth.uid() IS NOT NULL AND public.is_crm_admin(auth.uid()));

-- Normalize arrays & enforce timestamps on crm_lead_requirements
CREATE OR REPLACE FUNCTION public.trg_crm_lead_requirements_biu()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_now TIMESTAMPTZ := pg_catalog.now();
  v_uid UUID := auth.uid();
BEGIN
  IF NEW.budget_min_inr IS NOT NULL AND NEW.budget_max_inr IS NOT NULL AND NEW.budget_min_inr > NEW.budget_max_inr THEN
    RAISE EXCEPTION 'Validation error: minimum budget (%) cannot exceed maximum budget (%)', NEW.budget_min_inr, NEW.budget_max_inr;
  END IF;

  IF NEW.size_min_sqft IS NOT NULL AND NEW.size_max_sqft IS NOT NULL AND NEW.size_min_sqft > NEW.size_max_sqft THEN
    RAISE EXCEPTION 'Validation error: minimum size (%) cannot exceed maximum size (%)', NEW.size_min_sqft, NEW.size_max_sqft;
  END IF;

  -- Clean whitespace & duplicates from string arrays
  SELECT COALESCE(array_agg(DISTINCT cleaned) FILTER (WHERE cleaned <> ''), '{}'::text[])
  INTO NEW.preferred_locations
  FROM unnest(COALESCE(NEW.preferred_locations, '{}'::text[])) AS raw(val)
  CROSS JOIN LATERAL (SELECT pg_catalog.btrim(val) AS cleaned) t;

  SELECT COALESCE(array_agg(DISTINCT cleaned) FILTER (WHERE cleaned <> ''), '{}'::text[])
  INTO NEW.preferred_builders
  FROM unnest(COALESCE(NEW.preferred_builders, '{}'::text[])) AS raw(val)
  CROSS JOIN LATERAL (SELECT pg_catalog.btrim(val) AS cleaned) t;

  SELECT COALESCE(array_agg(DISTINCT b ORDER BY b) FILTER (WHERE b > 0 AND b <= 20), '{}'::int[])
  INTO NEW.bhk_configs
  FROM unnest(COALESCE(NEW.bhk_configs, '{}'::int[])) AS b;

  IF NEW.preferred_project_id IS NOT NULL AND NULLIF(pg_catalog.btrim(NEW.preferred_project_name), '') IS NULL THEN
    SELECT p.name INTO NEW.preferred_project_name
    FROM public.projects p WHERE p.id = NEW.preferred_project_id LIMIT 1;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.created_at := COALESCE(NEW.created_at, v_now);
  END IF;
  NEW.updated_at := v_now;
  NEW.updated_by := COALESCE(v_uid, NEW.updated_by);

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_crm_lead_requirements_biu ON public.crm_lead_requirements;
CREATE TRIGGER trg_crm_lead_requirements_biu
  BEFORE INSERT OR UPDATE ON public.crm_lead_requirements
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_crm_lead_requirements_biu();

CREATE OR REPLACE FUNCTION public.trg_crm_lead_requirements_audit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_actor_email TEXT;
  v_before JSONB := '{}'::jsonb;
  v_after JSONB := '{}'::jsonb;
  v_changed TEXT[] := ARRAY[]::TEXT[];
BEGIN
  IF v_uid IS NOT NULL THEN
    SELECT COALESCE(sp.email, u.email) INTO v_actor_email
    FROM auth.users u LEFT JOIN public.staff_profiles sp ON sp.user_id = u.id
    WHERE u.id = v_uid LIMIT 1;
  ELSE
    v_actor_email := 'system';
  END IF;

  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.crm_lead_activities (
      lead_id, actor_id, actor_email, activity_type, summary, after_values
    ) VALUES (
      NEW.lead_id,
      v_uid,
      v_actor_email,
      'requirement_created',
      'Customer requirement profile created',
      pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
        'requirement_type', NEW.requirement_type,
        'property_type', NEW.property_type,
        'bhk_configs', NEW.bhk_configs,
        'budget_min_inr', NEW.budget_min_inr,
        'budget_max_inr', NEW.budget_max_inr,
        'preferred_locations', NEW.preferred_locations,
        'preferred_builders', NEW.preferred_builders,
        'preferred_project_name', NEW.preferred_project_name,
        'buying_timeline', NEW.buying_timeline,
        'funding_preference', NEW.funding_preference,
        'possession_requirement', NEW.possession_requirement,
        'size_min_sqft', NEW.size_min_sqft,
        'size_max_sqft', NEW.size_max_sqft
      ))
    );
    RETURN NEW;
  END IF;

  -- TG_OP = 'UPDATE'
  IF OLD.requirement_type IS DISTINCT FROM NEW.requirement_type THEN
    v_before := v_before || pg_catalog.jsonb_build_object('requirement_type', OLD.requirement_type);
    v_after := v_after || pg_catalog.jsonb_build_object('requirement_type', NEW.requirement_type);
    v_changed := array_append(v_changed, 'requirement_type');
  END IF;
  IF OLD.property_type IS DISTINCT FROM NEW.property_type THEN
    v_before := v_before || pg_catalog.jsonb_build_object('property_type', OLD.property_type);
    v_after := v_after || pg_catalog.jsonb_build_object('property_type', NEW.property_type);
    v_changed := array_append(v_changed, 'property_type');
  END IF;
  IF OLD.bhk_configs IS DISTINCT FROM NEW.bhk_configs THEN
    v_before := v_before || pg_catalog.jsonb_build_object('bhk_configs', OLD.bhk_configs);
    v_after := v_after || pg_catalog.jsonb_build_object('bhk_configs', NEW.bhk_configs);
    v_changed := array_append(v_changed, 'bhk_configs');
  END IF;
  IF OLD.budget_min_inr IS DISTINCT FROM NEW.budget_min_inr OR OLD.budget_max_inr IS DISTINCT FROM NEW.budget_max_inr THEN
    v_before := v_before || pg_catalog.jsonb_build_object('budget_min_inr', OLD.budget_min_inr, 'budget_max_inr', OLD.budget_max_inr);
    v_after := v_after || pg_catalog.jsonb_build_object('budget_min_inr', NEW.budget_min_inr, 'budget_max_inr', NEW.budget_max_inr);
    v_changed := array_append(v_changed, 'budget');
  END IF;
  IF OLD.preferred_locations IS DISTINCT FROM NEW.preferred_locations THEN
    v_before := v_before || pg_catalog.jsonb_build_object('preferred_locations', OLD.preferred_locations);
    v_after := v_after || pg_catalog.jsonb_build_object('preferred_locations', NEW.preferred_locations);
    v_changed := array_append(v_changed, 'preferred_locations');
  END IF;
  IF OLD.preferred_builders IS DISTINCT FROM NEW.preferred_builders THEN
    v_before := v_before || pg_catalog.jsonb_build_object('preferred_builders', OLD.preferred_builders);
    v_after := v_after || pg_catalog.jsonb_build_object('preferred_builders', NEW.preferred_builders);
    v_changed := array_append(v_changed, 'preferred_builders');
  END IF;
  IF OLD.preferred_project_id IS DISTINCT FROM NEW.preferred_project_id OR OLD.preferred_project_name IS DISTINCT FROM NEW.preferred_project_name THEN
    v_before := v_before || pg_catalog.jsonb_build_object('preferred_project_name', OLD.preferred_project_name);
    v_after := v_after || pg_catalog.jsonb_build_object('preferred_project_name', NEW.preferred_project_name);
    v_changed := array_append(v_changed, 'preferred_project');
  END IF;
  IF OLD.buying_timeline IS DISTINCT FROM NEW.buying_timeline THEN
    v_before := v_before || pg_catalog.jsonb_build_object('buying_timeline', OLD.buying_timeline);
    v_after := v_after || pg_catalog.jsonb_build_object('buying_timeline', NEW.buying_timeline);
    v_changed := array_append(v_changed, 'buying_timeline');
  END IF;
  IF OLD.funding_preference IS DISTINCT FROM NEW.funding_preference THEN
    v_before := v_before || pg_catalog.jsonb_build_object('funding_preference', OLD.funding_preference);
    v_after := v_after || pg_catalog.jsonb_build_object('funding_preference', NEW.funding_preference);
    v_changed := array_append(v_changed, 'funding_preference');
  END IF;
  IF OLD.possession_requirement IS DISTINCT FROM NEW.possession_requirement THEN
    v_before := v_before || pg_catalog.jsonb_build_object('possession_requirement', OLD.possession_requirement);
    v_after := v_after || pg_catalog.jsonb_build_object('possession_requirement', NEW.possession_requirement);
    v_changed := array_append(v_changed, 'possession_requirement');
  END IF;
  IF OLD.size_min_sqft IS DISTINCT FROM NEW.size_min_sqft OR OLD.size_max_sqft IS DISTINCT FROM NEW.size_max_sqft THEN
    v_before := v_before || pg_catalog.jsonb_build_object('size_min_sqft', OLD.size_min_sqft, 'size_max_sqft', OLD.size_max_sqft);
    v_after := v_after || pg_catalog.jsonb_build_object('size_min_sqft', NEW.size_min_sqft, 'size_max_sqft', NEW.size_max_sqft);
    v_changed := array_append(v_changed, 'size_range');
  END IF;
  IF OLD.additional_requirements IS DISTINCT FROM NEW.additional_requirements THEN
    v_before := v_before || pg_catalog.jsonb_build_object('additional_requirements', OLD.additional_requirements);
    v_after := v_after || pg_catalog.jsonb_build_object('additional_requirements', NEW.additional_requirements);
    v_changed := array_append(v_changed, 'additional_requirements');
  END IF;

  IF array_length(v_changed, 1) > 0 THEN
    INSERT INTO public.crm_lead_activities (
      lead_id, actor_id, actor_email, activity_type, summary, before_values, after_values, metadata
    ) VALUES (
      NEW.lead_id,
      v_uid,
      v_actor_email,
      'requirement_updated',
      'Customer requirements updated (' || array_to_string(v_changed, ', ') || ')',
      v_before,
      v_after,
      pg_catalog.jsonb_build_object('fields', v_changed)
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_crm_lead_requirements_audit ON public.crm_lead_requirements;
CREATE TRIGGER trg_crm_lead_requirements_audit
  AFTER INSERT OR UPDATE ON public.crm_lead_requirements
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_crm_lead_requirements_audit();

-- ------------------------------------------------------------------------------
-- 3. MULTIPLE PROPERTY ASSOCIATIONS (public.crm_lead_properties)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.crm_lead_properties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id UUID NOT NULL REFERENCES public.crm_leads(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  is_primary BOOLEAN NOT NULL DEFAULT false,
  interest_level TEXT NOT NULL DEFAULT 'medium' CHECK (interest_level IN ('high', 'medium', 'low')),
  notes TEXT,
  added_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_crm_lead_properties_lead_project UNIQUE (lead_id, project_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_crm_lead_properties_single_primary
  ON public.crm_lead_properties (lead_id)
  WHERE is_primary = true;

CREATE INDEX IF NOT EXISTS idx_crm_lead_properties_lead
  ON public.crm_lead_properties (lead_id, is_primary DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_crm_lead_properties_project
  ON public.crm_lead_properties (project_id);

-- Backfill existing crm_leads.project_id relationships non-destructively
INSERT INTO public.crm_lead_properties (lead_id, project_id, is_primary, interest_level)
SELECT l.id, l.project_id, true, 'high'
FROM public.crm_leads l
JOIN public.projects p ON p.id = l.project_id
WHERE l.project_id IS NOT NULL
ON CONFLICT (lead_id, project_id) DO NOTHING;

ALTER TABLE public.crm_lead_properties ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.crm_lead_properties FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.crm_lead_properties TO authenticated;
GRANT ALL ON TABLE public.crm_lead_properties TO service_role;

DROP POLICY IF EXISTS "Staff can read accessible lead properties" ON public.crm_lead_properties;
CREATE POLICY "Staff can read accessible lead properties"
  ON public.crm_lead_properties
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL AND public.can_access_crm_lead(auth.uid(), lead_id));

DROP POLICY IF EXISTS "Staff can insert accessible lead properties" ON public.crm_lead_properties;
CREATE POLICY "Staff can insert accessible lead properties"
  ON public.crm_lead_properties
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND public.is_active_crm_staff(auth.uid())
    AND public.can_access_crm_lead(auth.uid(), lead_id)
  );

DROP POLICY IF EXISTS "Staff can update accessible lead properties" ON public.crm_lead_properties;
CREATE POLICY "Staff can update accessible lead properties"
  ON public.crm_lead_properties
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

DROP POLICY IF EXISTS "Staff can delete accessible lead properties" ON public.crm_lead_properties;
CREATE POLICY "Staff can delete accessible lead properties"
  ON public.crm_lead_properties
  FOR DELETE
  TO authenticated
  USING (
    auth.uid() IS NOT NULL
    AND public.is_active_crm_staff(auth.uid())
    AND public.can_access_crm_lead(auth.uid(), lead_id)
  );

-- Maintain single primary property per lead & audit log without changing pipeline status
CREATE OR REPLACE FUNCTION public.trg_crm_lead_properties_biu()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_now TIMESTAMPTZ := pg_catalog.now();
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.created_at := COALESCE(NEW.created_at, v_now);
    NEW.added_by := COALESCE(NEW.added_by, auth.uid());
  END IF;
  NEW.updated_at := v_now;

  -- If promoting this property to primary, demote any previous primary row on the same lead
  IF NEW.is_primary = true THEN
    UPDATE public.crm_lead_properties
    SET is_primary = false, updated_at = v_now
    WHERE lead_id = NEW.lead_id
      AND id IS DISTINCT FROM NEW.id
      AND is_primary = true;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_crm_lead_properties_biu ON public.crm_lead_properties;
CREATE TRIGGER trg_crm_lead_properties_biu
  BEFORE INSERT OR UPDATE ON public.crm_lead_properties
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_crm_lead_properties_biu();

CREATE OR REPLACE FUNCTION public.trg_crm_lead_properties_audit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_actor_email TEXT;
  v_project_name TEXT;
  v_lead_id UUID;
BEGIN
  -- Suppress duplicate demotion event when another row is promoted
  IF TG_OP = 'UPDATE' AND OLD.is_primary = true AND NEW.is_primary = false
     AND OLD.interest_level = NEW.interest_level AND OLD.notes IS NOT DISTINCT FROM NEW.notes THEN
    RETURN NEW;
  END IF;

  v_lead_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.lead_id ELSE NEW.lead_id END;

  IF v_uid IS NOT NULL THEN
    SELECT COALESCE(sp.email, u.email) INTO v_actor_email
    FROM auth.users u LEFT JOIN public.staff_profiles sp ON sp.user_id = u.id
    WHERE u.id = v_uid LIMIT 1;
  ELSE
    v_actor_email := 'system';
  END IF;

  SELECT p.name INTO v_project_name
  FROM public.projects p
  WHERE p.id = CASE WHEN TG_OP = 'DELETE' THEN OLD.project_id ELSE NEW.project_id END
  LIMIT 1;

  -- Sync crm_leads primary project_id/project_name when setting primary (never touching status)
  IF (TG_OP = 'INSERT' OR TG_OP = 'UPDATE') AND NEW.is_primary = true THEN
    PERFORM pg_catalog.set_config('app.skip_lead_prop_audit', 'on', true);
    UPDATE public.crm_leads
    SET project_id = NEW.project_id,
        project_name = COALESCE(v_project_name, crm_leads.project_name)
    WHERE id = NEW.lead_id
      AND (project_id IS DISTINCT FROM NEW.project_id OR project_name IS DISTINCT FROM COALESCE(v_project_name, crm_leads.project_name));
    PERFORM pg_catalog.set_config('app.skip_lead_prop_audit', '', true);
  END IF;

  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.crm_lead_activities (
      lead_id, actor_id, actor_email, activity_type, summary, after_values, metadata
    ) VALUES (
      v_lead_id,
      v_uid,
      v_actor_email,
      'property_associated',
      'Added ' || COALESCE(v_project_name, NEW.project_id::text) || CASE WHEN NEW.is_primary THEN ' as primary property' ELSE ' to interested properties' END,
      pg_catalog.jsonb_build_object('project_id', NEW.project_id, 'project_name', v_project_name, 'is_primary', NEW.is_primary, 'interest_level', NEW.interest_level),
      pg_catalog.jsonb_build_object('operation', 'added')
    );
  ELSIF TG_OP = 'UPDATE' THEN
    INSERT INTO public.crm_lead_activities (
      lead_id, actor_id, actor_email, activity_type, summary, before_values, after_values, metadata
    ) VALUES (
      v_lead_id,
      v_uid,
      v_actor_email,
      'property_associated',
      'Updated property ' || COALESCE(v_project_name, NEW.project_id::text) || CASE WHEN NEW.is_primary AND NOT OLD.is_primary THEN ' (set as primary)' ELSE '' END,
      pg_catalog.jsonb_build_object('project_id', OLD.project_id, 'is_primary', OLD.is_primary, 'interest_level', OLD.interest_level),
      pg_catalog.jsonb_build_object('project_id', NEW.project_id, 'is_primary', NEW.is_primary, 'interest_level', NEW.interest_level),
      pg_catalog.jsonb_build_object('operation', 'updated')
    );
  ELSIF TG_OP = 'DELETE' THEN
    -- Note: if lead itself is being deleted by cascade, lead may no longer exist in crm_leads; check first
    IF EXISTS (SELECT 1 FROM public.crm_leads l WHERE l.id = v_lead_id) THEN
      INSERT INTO public.crm_lead_activities (
        lead_id, actor_id, actor_email, activity_type, summary, before_values, metadata
      ) VALUES (
        v_lead_id,
        v_uid,
        v_actor_email,
        'property_associated',
        'Removed ' || COALESCE(v_project_name, OLD.project_id::text) || ' from interested properties',
        pg_catalog.jsonb_build_object('project_id', OLD.project_id, 'project_name', v_project_name, 'is_primary', OLD.is_primary),
        pg_catalog.jsonb_build_object('operation', 'removed')
      );
    END IF;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_crm_lead_properties_audit ON public.crm_lead_properties;
CREATE TRIGGER trg_crm_lead_properties_audit
  AFTER INSERT OR UPDATE OR DELETE ON public.crm_lead_properties
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_crm_lead_properties_audit();

-- Update Phase 2 trg_crm_leads_audit cleanly so syncing primary property from crm_lead_properties
-- does not emit a duplicate property_associated event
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
-- 4. SECURITY INVOKER SEARCH & FILTER RPC FOR PHASE 3 (Native RLS Preserved)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.search_crm_leads_phase3(
  p_search TEXT DEFAULT NULL,
  p_status TEXT DEFAULT NULL,
  p_source TEXT DEFAULT NULL,
  p_assigned_to TEXT DEFAULT NULL,
  p_date_from TIMESTAMPTZ DEFAULT NULL,
  p_date_to TIMESTAMPTZ DEFAULT NULL,
  p_follow_up_only BOOLEAN DEFAULT false,
  p_requirement_type TEXT DEFAULT NULL,
  p_property_type TEXT DEFAULT NULL,
  p_bhk INT DEFAULT NULL,
  p_location TEXT DEFAULT NULL,
  p_budget_min_inr BIGINT DEFAULT NULL,
  p_budget_max_inr BIGINT DEFAULT NULL,
  p_buying_timeline TEXT DEFAULT NULL,
  p_has_requirement BOOLEAN DEFAULT NULL,
  p_page INT DEFAULT 1,
  p_page_size INT DEFAULT 20
)
RETURNS TABLE (
  lead_row JSONB,
  requirement_row JSONB,
  total_count BIGINT
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_page INT := GREATEST(COALESCE(p_page, 1), 1);
  v_size INT := LEAST(GREATEST(COALESCE(p_page_size, 20), 1), 100);
  v_offset INT := (v_page - 1) * v_size;
  v_search TEXT := NULLIF(pg_catalog.btrim(p_search), '');
  v_loc TEXT := NULLIF(pg_catalog.btrim(p_location), '');
BEGIN
  RETURN QUERY
  WITH filtered AS (
    SELECT
      pg_catalog.to_jsonb(l.*) AS lead_json,
      pg_catalog.to_jsonb(r.*) AS req_json,
      l.created_at AS sort_created_at,
      l.follow_up_at AS sort_follow_up_at,
      l.id AS sort_id
    FROM public.crm_leads l
    LEFT JOIN public.crm_lead_requirements r ON r.lead_id = l.id
    WHERE
      (p_status IS NULL OR p_status = 'all' OR l.status = p_status)
      AND (p_source IS NULL OR p_source = 'all' OR l.source = p_source)
      AND (
        p_assigned_to IS NULL OR p_assigned_to = 'all'
        OR (p_assigned_to = 'unassigned' AND l.assigned_to IS NULL)
        OR (p_assigned_to <> 'unassigned' AND l.assigned_to::text = p_assigned_to)
      )
      AND (p_date_from IS NULL OR l.created_at >= p_date_from)
      AND (p_date_to IS NULL OR l.created_at <= p_date_to)
      AND (NOT COALESCE(p_follow_up_only, false) OR l.follow_up_at IS NOT NULL)
      AND (
        v_search IS NULL
        OR l.full_name ILIKE '%' || v_search || '%'
        OR l.phone ILIKE '%' || v_search || '%'
        OR COALESCE(l.normalized_phone, '') ILIKE '%' || v_search || '%'
        OR COALESCE(l.email, '') ILIKE '%' || v_search || '%'
        OR COALESCE(l.project_name, '') ILIKE '%' || v_search || '%'
      )
      AND (
        p_has_requirement IS NULL
        OR (p_has_requirement = true AND r.lead_id IS NOT NULL)
        OR (p_has_requirement = false AND r.lead_id IS NULL)
      )
      AND (p_requirement_type IS NULL OR p_requirement_type = 'all' OR r.requirement_type = p_requirement_type)
      AND (p_property_type IS NULL OR p_property_type = 'all' OR r.property_type = p_property_type)
      AND (p_buying_timeline IS NULL OR p_buying_timeline = 'all' OR r.buying_timeline = p_buying_timeline)
      AND (p_bhk IS NULL OR p_bhk <= 0 OR p_bhk = ANY(r.bhk_configs))
      AND (
        v_loc IS NULL
        OR EXISTS (
          SELECT 1
          FROM unnest(COALESCE(r.preferred_locations, '{}'::text[])) AS loc
          WHERE loc ILIKE '%' || v_loc || '%'
        )
        OR COALESCE(l.preferred_location, '') ILIKE '%' || v_loc || '%'
      )
      AND (
        p_budget_min_inr IS NULL
        OR (
          r.lead_id IS NOT NULL
          AND (r.budget_max_inr IS NOT NULL OR r.budget_min_inr IS NOT NULL)
          AND COALESCE(r.budget_max_inr, r.budget_min_inr) >= p_budget_min_inr
        )
      )
      AND (
        p_budget_max_inr IS NULL
        OR (
          r.lead_id IS NOT NULL
          AND (r.budget_min_inr IS NOT NULL OR r.budget_max_inr IS NOT NULL)
          AND COALESCE(r.budget_min_inr, r.budget_max_inr) <= p_budget_max_inr
        )
      )
  )
  SELECT
    f.lead_json,
    f.req_json,
    COUNT(*) OVER () AS total_count
  FROM filtered f
  ORDER BY
    CASE WHEN COALESCE(p_follow_up_only, false) THEN f.sort_follow_up_at ELSE NULL END ASC NULLS LAST,
    f.sort_created_at DESC,
    f.sort_id DESC
  LIMIT v_size
  OFFSET v_offset;
END;
$$;

REVOKE ALL ON FUNCTION public.search_crm_leads_phase3(
  TEXT, TEXT, TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, BOOLEAN, TEXT, TEXT, INT, TEXT, BIGINT, BIGINT, TEXT, BOOLEAN, INT, INT
) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.search_crm_leads_phase3(
  TEXT, TEXT, TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, BOOLEAN, TEXT, TEXT, INT, TEXT, BIGINT, BIGINT, TEXT, BOOLEAN, INT, INT
) TO authenticated, service_role;
