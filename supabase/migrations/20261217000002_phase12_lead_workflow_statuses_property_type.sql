-- ==============================================================================
-- Migration: 20261217000002_phase12_lead_workflow_statuses_property_type.sql
-- Purpose:
--   1. Expand crm_leads.status check constraint to support the 11-stage workflow:
--      new, contacted, not_lifting, qualified, site_visit_scheduled,
--      site_visit_done, negotiation, closed_won, closed_lost, channel_partner, archived
--   2. Add dedicated property_type column on public.crm_leads
--      ('flat', 'villa', 'open_plot', 'commercial') without modifying existing financial columns.
--   3. Expand crm_lead_requirements.property_type check constraint so 'flat' and 'open_plot'
--      coexist cleanly with existing 'apartment', 'villa', 'plot', 'independent_house', 'commercial'.
--   4. Update create_manual_crm_lead, restore_crm_lead, and search_crm_leads_phase3
--      to support the 11 statuses and lead property_type filtering.
--
-- Safety:
--   - 100% additive and reversible; never modifies or deletes historical lead or financial data.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. EXPAND crm_leads.status CHECK CONSTRAINT
-- ------------------------------------------------------------------------------
ALTER TABLE public.crm_leads
  DROP CONSTRAINT IF EXISTS chk_crm_leads_status;

ALTER TABLE public.crm_leads
  ADD CONSTRAINT chk_crm_leads_status CHECK (
    status = ANY (ARRAY[
      'new'::text,
      'contacted'::text,
      'not_lifting'::text,
      'qualified'::text,
      'site_visit_scheduled'::text,
      'site_visit_done'::text,
      'negotiation'::text,
      'closed_won'::text,
      'closed_lost'::text,
      'channel_partner'::text,
      'archived'::text
    ])
  );

-- ------------------------------------------------------------------------------
-- 2. ADD DEDICATED property_type COLUMN TO public.crm_leads
-- ------------------------------------------------------------------------------
ALTER TABLE public.crm_leads
  ADD COLUMN IF NOT EXISTS property_type TEXT;

ALTER TABLE public.crm_leads
  DROP CONSTRAINT IF EXISTS chk_crm_leads_property_type;

ALTER TABLE public.crm_leads
  ADD CONSTRAINT chk_crm_leads_property_type CHECK (
    property_type IS NULL OR property_type IN ('flat', 'villa', 'open_plot', 'commercial')
  );

CREATE INDEX IF NOT EXISTS idx_crm_leads_property_type
  ON public.crm_leads (property_type)
  WHERE property_type IS NOT NULL;

-- Expand crm_lead_requirements.property_type safely to support both canonical keys
DO $$
DECLARE
  v_con TEXT;
BEGIN
  SELECT c.conname INTO v_con
  FROM pg_constraint c
  WHERE c.conrelid = 'public.crm_lead_requirements'::regclass
    AND pg_get_constraintdef(c.oid) ILIKE '%property_type%'
  LIMIT 1;

  IF v_con IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.crm_lead_requirements DROP CONSTRAINT IF EXISTS %I', v_con);
  END IF;
END $$;

ALTER TABLE public.crm_lead_requirements
  ADD CONSTRAINT chk_crm_lead_requirements_property_type CHECK (
    property_type IS NULL OR property_type IN (
      'flat',
      'apartment',
      'villa',
      'open_plot',
      'plot',
      'independent_house',
      'commercial'
    )
  );

-- ------------------------------------------------------------------------------
-- 3. UPDATE create_manual_crm_lead (SUPPORTS 11 STATUSES + PROPERTY_TYPE)
-- ------------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.create_manual_crm_lead(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID, TIMESTAMPTZ, TEXT, TEXT, UUID, BIGINT, BIGINT, BIGINT, BIGINT
);

CREATE OR REPLACE FUNCTION public.create_manual_crm_lead(
  p_phone TEXT,
  p_full_name TEXT DEFAULT NULL,
  p_email TEXT DEFAULT NULL,
  p_status TEXT DEFAULT 'new',
  p_source TEXT DEFAULT 'manual',
  p_looking_for TEXT DEFAULT NULL,
  p_budget TEXT DEFAULT NULL,
  p_preferred_location TEXT DEFAULT NULL,
  p_project_name TEXT DEFAULT NULL,
  p_project_id UUID DEFAULT NULL,
  p_follow_up_at TIMESTAMPTZ DEFAULT NULL,
  p_follow_up_notes TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL,
  p_assigned_to UUID DEFAULT NULL,
  p_estimated_deal_value_inr BIGINT DEFAULT NULL,
  p_booking_value_inr BIGINT DEFAULT NULL,
  p_expected_revenue_inr BIGINT DEFAULT NULL,
  p_realized_revenue_inr BIGINT DEFAULT NULL,
  p_property_type TEXT DEFAULT NULL
)
RETURNS public.crm_leads
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_norm_phone TEXT;
  v_existing RECORD;
  v_inserted public.crm_leads%ROWTYPE;
  v_clean_status TEXT := COALESCE(NULLIF(pg_catalog.btrim(p_status), ''), 'new');
  v_clean_source TEXT := COALESCE(NULLIF(pg_catalog.btrim(p_source), ''), 'manual');
  v_clean_prop_type TEXT := NULLIF(pg_catalog.lower(pg_catalog.btrim(p_property_type)), '');
  v_project_id UUID := p_project_id;
BEGIN
  IF auth.role() <> 'service_role' THEN
    IF v_uid IS NULL OR NOT public.is_active_crm_staff(v_uid) THEN
      RAISE EXCEPTION 'Access denied: active CRM staff privileges required';
    END IF;
  END IF;

  v_norm_phone := public.normalize_lead_phone(p_phone);
  IF v_norm_phone IS NULL THEN
    RAISE EXCEPTION 'Validation error: enter a valid phone number with at least 10 digits';
  END IF;

  IF v_clean_status NOT IN (
    'new', 'contacted', 'not_lifting', 'qualified', 'site_visit_scheduled',
    'site_visit_done', 'negotiation', 'closed_won', 'closed_lost', 'channel_partner', 'archived'
  ) THEN
    RAISE EXCEPTION 'Validation error: unsupported lead status (%)', v_clean_status;
  END IF;

  IF v_clean_prop_type IS NOT NULL AND v_clean_prop_type NOT IN ('flat', 'villa', 'open_plot', 'commercial') THEN
    RAISE EXCEPTION 'Validation error: unsupported property type (%)', v_clean_prop_type;
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(424243, pg_catalog.hashtext(v_norm_phone));

  SELECT l.id, COALESCE(l.full_name, 'Existing Lead') AS lead_name, l.status
  INTO v_existing
  FROM public.crm_leads l
  WHERE l.normalized_phone = v_norm_phone
     OR public.normalize_lead_phone(l.phone) = v_norm_phone
  ORDER BY (l.status = 'archived') ASC, l.created_at ASC, l.id ASC
  LIMIT 1
  FOR UPDATE;

  IF FOUND THEN
    RAISE EXCEPTION 'DUPLICATE_PHONE:%:%', v_existing.id, v_existing.lead_name;
  END IF;

  IF v_project_id IS NOT NULL THEN
    SELECT id INTO v_project_id FROM public.projects WHERE id = v_project_id LIMIT 1;
  END IF;

  INSERT INTO public.crm_leads (
    full_name,
    phone,
    normalized_phone,
    email,
    status,
    source,
    looking_for,
    property_type,
    budget,
    preferred_location,
    project_name,
    project_id,
    follow_up_at,
    follow_up_notes,
    notes,
    assigned_to,
    estimated_deal_value_inr,
    booking_value_inr,
    expected_revenue_inr,
    realized_revenue_inr,
    lead_metadata,
    last_submission_at
  ) VALUES (
    NULLIF(pg_catalog.btrim(p_full_name), ''),
    COALESCE(NULLIF(pg_catalog.btrim(p_phone), ''), v_norm_phone),
    v_norm_phone,
    NULLIF(pg_catalog.btrim(p_email), ''),
    v_clean_status,
    v_clean_source,
    NULLIF(pg_catalog.btrim(p_looking_for), ''),
    v_clean_prop_type,
    NULLIF(pg_catalog.btrim(p_budget), ''),
    NULLIF(pg_catalog.btrim(p_preferred_location), ''),
    NULLIF(pg_catalog.btrim(p_project_name), ''),
    v_project_id,
    p_follow_up_at,
    NULLIF(pg_catalog.btrim(p_follow_up_notes), ''),
    NULLIF(pg_catalog.btrim(p_notes), ''),
    p_assigned_to,
    p_estimated_deal_value_inr,
    p_booking_value_inr,
    p_expected_revenue_inr,
    p_realized_revenue_inr,
    pg_catalog.jsonb_build_object('created_via', 'crm_ui'),
    pg_catalog.now()
  )
  RETURNING * INTO v_inserted;

  RETURN v_inserted;
END;
$$;

REVOKE ALL ON FUNCTION public.create_manual_crm_lead(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID, TIMESTAMPTZ, TEXT, TEXT, UUID, BIGINT, BIGINT, BIGINT, BIGINT, TEXT
) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.create_manual_crm_lead(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID, TIMESTAMPTZ, TEXT, TEXT, UUID, BIGINT, BIGINT, BIGINT, BIGINT, TEXT
) TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 4. UPDATE restore_crm_lead TO ACCEPT NEW WORKFLOW STATUSES
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.restore_crm_lead(
  p_lead_id UUID,
  p_target_status TEXT DEFAULT NULL
)
RETURNS public.crm_leads
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_existing public.crm_leads%ROWTYPE;
  v_updated public.crm_leads%ROWTYPE;
  v_restore_status TEXT;
BEGIN
  IF auth.role() <> 'service_role' THEN
    IF v_uid IS NULL OR NOT public.is_active_crm_staff(v_uid) OR NOT public.can_access_crm_lead(v_uid, p_lead_id) THEN
      RAISE EXCEPTION 'Access denied: cannot restore this lead';
    END IF;
  END IF;

  SELECT * INTO v_existing FROM public.crm_leads WHERE id = p_lead_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Lead not found (%)', p_lead_id;
  END IF;

  v_restore_status := COALESCE(
    NULLIF(pg_catalog.btrim(p_target_status), ''),
    NULLIF(v_existing.lead_metadata->>'status_before_archive', ''),
    'contacted'
  );
  IF v_restore_status NOT IN (
    'new', 'contacted', 'not_lifting', 'qualified', 'site_visit_scheduled',
    'site_visit_done', 'negotiation', 'closed_won', 'closed_lost', 'channel_partner'
  ) THEN
    v_restore_status := 'contacted';
  END IF;

  UPDATE public.crm_leads
  SET
    status = v_restore_status,
    lead_metadata = (COALESCE(lead_metadata, '{}'::jsonb) - 'archived_at' - 'archive_reason') || pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
      'restored_at', pg_catalog.now(),
      'restored_by', v_uid
    )),
    updated_at = pg_catalog.now()
  WHERE id = p_lead_id
  RETURNING * INTO v_updated;

  RETURN v_updated;
END;
$$;

-- ------------------------------------------------------------------------------
-- 5. UPDATE search_crm_leads_phase3 TO SUPPORT LEAD property_type FILTER & SEARCH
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
  v_search_digits TEXT := NULLIF(pg_catalog.regexp_replace(COALESCE(p_search, ''), '[^0-9]', '', 'g'), '');
  v_loc TEXT := NULLIF(pg_catalog.btrim(p_location), '');
  v_prop_type TEXT := NULLIF(pg_catalog.lower(pg_catalog.btrim(p_property_type)), '');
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
      (
        (p_status = 'archived' AND l.status = 'archived')
        OR (p_status = 'all_with_archived')
        OR ((p_status IS NULL OR p_status = 'all') AND l.status <> 'archived')
        OR (p_status IS NOT NULL AND p_status NOT IN ('all', 'all_with_archived', 'archived') AND l.status = p_status)
      )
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
        OR COALESCE(l.property_type, '') ILIKE '%' || v_search || '%'
        OR COALESCE(l.looking_for, '') ILIKE '%' || v_search || '%'
        OR (v_search_digits IS NOT NULL AND pg_catalog.length(v_search_digits) >= 4 AND COALESCE(l.normalized_phone, public.normalize_lead_phone(l.phone), '') ILIKE '%' || v_search_digits || '%')
      )
      AND (
        p_has_requirement IS NULL
        OR (p_has_requirement = true AND r.lead_id IS NOT NULL)
        OR (p_has_requirement = false AND r.lead_id IS NULL)
      )
      AND (p_requirement_type IS NULL OR p_requirement_type = 'all' OR r.requirement_type = p_requirement_type)
      AND (
        v_prop_type IS NULL OR v_prop_type = 'all'
        OR l.property_type = v_prop_type
        OR r.property_type = v_prop_type
        OR (v_prop_type IN ('flat', 'apartment') AND (l.property_type IN ('flat', 'apartment') OR r.property_type IN ('flat', 'apartment')))
        OR (v_prop_type IN ('open_plot', 'plot') AND (l.property_type IN ('open_plot', 'plot') OR r.property_type IN ('open_plot', 'plot')))
      )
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
