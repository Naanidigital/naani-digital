-- ==============================================================================
-- Migration: 20261216000001_phase1_lead_capture_foundation.sql
-- Target: Staging (bhwoenqfxbgkbrsmahjt) first; later Promotion to Production CRM
-- Purpose: Phase 1 — Lead Capture Foundation
--   1. Canonical Indian & E.164 phone normalization helper (normalize_lead_phone)
--   2. Additive source/UTM/project tracking & normalized_phone columns on crm_leads
--   3. Non-destructive backfill & partial unique index on normalized_phone
--   4. crm_lead_ingestion_events audit, idempotency & rate-limit log table
--   5. Concurrency-safe, deduplicating RPC public.upsert_crm_lead(...)
--   6. Auto-linking of unlinked crm_conversations by normalized phone
--
-- Safety:
--   - 100% additive & idempotent; never deletes existing records.
--   - Preserves existing normalize_phone(text), crm_leads, crm_conversations,
--     and WhatsApp campaign tables/functions untouched.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. CANONICAL PHONE NORMALIZATION HELPER (12-DIGIT INDIA E.164 OR 10-15 DIGITS)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.normalize_lead_phone(phone_input TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
#variable_conflict use_column
DECLARE
  v_digits TEXT;
BEGIN
  IF phone_input IS NULL THEN
    RETURN NULL;
  END IF;

  v_digits := pg_catalog.regexp_replace(phone_input, '[^0-9]', '', 'g');
  IF v_digits IS NULL OR pg_catalog.length(v_digits) < 10 THEN
    RETURN NULL;
  END IF;

  -- 10-digit Indian mobile starting with 6-9 -> 91XXXXXXXXXX
  IF pg_catalog.length(v_digits) = 10 AND v_digits ~ '^[6-9][0-9]{9}$' THEN
    RETURN '91' || v_digits;
  END IF;

  -- 11-digit Indian mobile with leading 0 -> 91XXXXXXXXXX
  IF pg_catalog.length(v_digits) = 11 AND v_digits ~ '^0[6-9][0-9]{9}$' THEN
    RETURN '91' || pg_catalog.substr(v_digits, 2);
  END IF;

  -- 12-digit Indian mobile starting with 91
  IF pg_catalog.length(v_digits) = 12 AND v_digits ~ '^91[6-9][0-9]{9}$' THEN
    RETURN v_digits;
  END IF;

  -- General E.164 digits (10 to 15 digits, strip leading zeros if > 10)
  v_digits := pg_catalog.regexp_replace(v_digits, '^0+', '');
  IF pg_catalog.length(v_digits) BETWEEN 10 AND 15 THEN
    RETURN v_digits;
  END IF;

  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.normalize_lead_phone(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.normalize_lead_phone(TEXT) TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 2. EXTEND public.crm_leads WITH DEDUP & SOURCE ATTRIBUTION COLUMNS
-- ------------------------------------------------------------------------------
ALTER TABLE public.crm_leads
  ADD COLUMN IF NOT EXISTS normalized_phone TEXT,
  ADD COLUMN IF NOT EXISTS project_name TEXT,
  ADD COLUMN IF NOT EXISTS project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS landing_page TEXT,
  ADD COLUMN IF NOT EXISTS utm_source TEXT,
  ADD COLUMN IF NOT EXISTS utm_medium TEXT,
  ADD COLUMN IF NOT EXISTS utm_campaign TEXT,
  ADD COLUMN IF NOT EXISTS utm_term TEXT,
  ADD COLUMN IF NOT EXISTS utm_content TEXT,
  ADD COLUMN IF NOT EXISTS lead_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS last_submission_at TIMESTAMPTZ;

-- Non-destructive backfill: assign canonical normalized_phone to the earliest
-- record for each distinct normalized phone so existing duplicates (if any) are
-- never deleted and unique index creation always succeeds safely.
WITH ranked AS (
  SELECT
    id,
    public.normalize_lead_phone(phone) AS calc_norm,
    ROW_NUMBER() OVER (
      PARTITION BY public.normalize_lead_phone(phone)
      ORDER BY created_at ASC, id ASC
    ) AS rn
  FROM public.crm_leads
  WHERE normalized_phone IS NULL
    AND public.normalize_lead_phone(phone) IS NOT NULL
)
UPDATE public.crm_leads l
SET
  normalized_phone = r.calc_norm,
  last_submission_at = COALESCE(l.last_submission_at, l.created_at)
FROM ranked r
WHERE l.id = r.id
  AND r.rn = 1
  AND NOT EXISTS (
    SELECT 1 FROM public.crm_leads existing
    WHERE existing.normalized_phone = r.calc_norm
  );

CREATE UNIQUE INDEX IF NOT EXISTS uq_crm_leads_normalized_phone
  ON public.crm_leads (normalized_phone)
  WHERE normalized_phone IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_crm_leads_project_id
  ON public.crm_leads (project_id);

CREATE INDEX IF NOT EXISTS idx_crm_leads_source
  ON public.crm_leads (source);

CREATE INDEX IF NOT EXISTS idx_crm_leads_utm_campaign
  ON public.crm_leads (utm_campaign);

CREATE INDEX IF NOT EXISTS idx_crm_leads_last_submission_at
  ON public.crm_leads (last_submission_at DESC);

-- ------------------------------------------------------------------------------
-- 3. INGESTION AUDIT, IDEMPOTENCY & RATE-LIMITING LOG TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.crm_lead_ingestion_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id UUID REFERENCES public.crm_leads(id) ON DELETE SET NULL,
  idempotency_key TEXT UNIQUE,
  channel TEXT NOT NULL CHECK (channel IN ('website', 'whatsapp', 'property_submission', 'manual')),
  normalized_phone TEXT,
  lead_source TEXT,
  project_name TEXT,
  project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
  landing_page TEXT,
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  utm_term TEXT,
  utm_content TEXT,
  ip_hash TEXT,
  status TEXT NOT NULL CHECK (
    status IN (
      'created',
      'merged',
      'idempotent_replay',
      'rate_limited',
      'honeypot_blocked',
      'validation_failed'
    )
  ),
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_crm_lead_ingest_ip_time
  ON public.crm_lead_ingestion_events (ip_hash, created_at DESC)
  WHERE ip_hash IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_crm_lead_ingest_phone_time
  ON public.crm_lead_ingestion_events (normalized_phone, created_at DESC)
  WHERE normalized_phone IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_crm_lead_ingest_lead_id
  ON public.crm_lead_ingestion_events (lead_id, created_at DESC);

ALTER TABLE public.crm_lead_ingestion_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.crm_lead_ingestion_events FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.crm_lead_ingestion_events TO service_role;
GRANT SELECT ON TABLE public.crm_lead_ingestion_events TO authenticated;

DROP POLICY IF EXISTS "Staff can read lead ingestion events" ON public.crm_lead_ingestion_events;
CREATE POLICY "Staff can read lead ingestion events"
  ON public.crm_lead_ingestion_events
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() IS NOT NULL AND
    (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'))
  );

DROP POLICY IF EXISTS "Service role full access lead ingestion events" ON public.crm_lead_ingestion_events;
CREATE POLICY "Service role full access lead ingestion events"
  ON public.crm_lead_ingestion_events
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- ------------------------------------------------------------------------------
-- 4. CONCURRENCY-SAFE DEDUPLICATING UPSERT RPC (public.upsert_crm_lead)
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
  -- 1. Caller Authorization (Service Role or Authenticated CRM Staff Only)
  IF auth.role() = 'service_role' THEN
    NULL;
  ELSIF auth.role() = 'authenticated' AND auth.uid() IS NOT NULL THEN
    IF NOT (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')) THEN
      RAISE EXCEPTION 'Access denied: caller does not have CRM staff privileges';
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

  -- 7. Find Existing Canonical Lead (Exact normalized_phone or legacy normalized phone)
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
    v_lead_id := v_existing.id;

    -- Upgrade placeholder WhatsApp name when a real name arrives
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

    -- Non-destructive notes append (avoid duplicating identical note)
    IF v_clean_notes IS NULL THEN
      v_merged_notes := v_existing.notes;
    ELSIF NULLIF(pg_catalog.btrim(v_existing.notes), '') IS NULL THEN
      v_merged_notes := v_clean_notes;
    ELSIF pg_catalog.strpos(v_existing.notes, v_clean_notes) > 0 THEN
      v_merged_notes := v_existing.notes;
    ELSE
      v_merged_notes := v_existing.notes || E'\n[' || pg_catalog.to_char(v_now AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI') || ' UTC] ' || v_clean_notes;
    END IF;

    -- Append submission history (keep latest 25 entries)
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

    -- Update existing lead non-destructively (preserve status, assigned_to, created_at)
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
    p_ip_hash,
    v_action,
    COALESCE(p_metadata, '{}'::jsonb)
  )
  ON CONFLICT (idempotency_key) DO NOTHING;

  RETURN QUERY SELECT v_lead_id, v_action, v_norm_phone, (v_action = 'merged');
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_crm_lead(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID,
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, TEXT, TEXT, TEXT, TIMESTAMPTZ
) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.upsert_crm_lead(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID,
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, TEXT, TEXT, TEXT, TIMESTAMPTZ
) FROM anon;
GRANT EXECUTE ON FUNCTION public.upsert_crm_lead(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID,
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, TEXT, TEXT, TEXT, TIMESTAMPTZ
) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
