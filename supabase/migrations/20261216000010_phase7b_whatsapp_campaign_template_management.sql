-- ==============================================================================
-- PHASE 7B MIGRATION: WHATSAPP CAMPAIGN & TEMPLATE MANAGEMENT
-- Target: Staging Supabase (bhwoenqfxbgkbrsmahjt) ONLY
--
-- Additive, non-destructive changes:
-- 1. Additive explicit WhatsApp opt-in columns on public.crm_leads (default false)
-- 2. Extend public.crm_whatsapp_templates with separate internal lifecycle,
--    Meta verification status ('not_verified' by default), CRM business category,
--    named variable definitions, header/body/footer/buttons metadata, versioning,
--    and archive fields
-- 3. Create public.crm_whatsapp_template_versions (version history snapshots)
-- 4. Extend public.crm_campaigns with template_id, template_version, category,
--    objective, owner_id, audience_filters, execution_disabled guard, & approval cols
-- 5. Create public.crm_campaign_approvals, public.crm_campaign_audience_snapshots,
--    and public.crm_campaign_recipient_exclusions
-- 6. Harden triggers & claim_due_scheduled_campaigns so execution_disabled = true
--    campaigns can NEVER be executed or auto-dispatched in Phase 7B
-- 7. Hybrid RLS (Admin / Moderator / Agent / Inactive Staff blocking)
-- 8. Server-side RPCs for versioned templates, duplicate/archive, idempotent
--    audience snapshot + exclusions, approval workflow, and execution rejection
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. EXPLICIT WHATSAPP OPT-IN ON CRM_LEADS (Missing opt-in != consent)
-- ------------------------------------------------------------------------------
ALTER TABLE public.crm_leads
  ADD COLUMN IF NOT EXISTS whatsapp_opt_in BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS whatsapp_opt_in_source TEXT,
  ADD COLUMN IF NOT EXISTS whatsapp_opt_in_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_crm_leads_whatsapp_opt_in
  ON public.crm_leads (whatsapp_opt_in)
  WHERE whatsapp_opt_in = true;

-- ------------------------------------------------------------------------------
-- 2. EXTEND WHATSAPP TEMPLATES (Separate Internal Lifecycle & Meta Verification)
-- ------------------------------------------------------------------------------
ALTER TABLE public.crm_whatsapp_templates
  ALTER COLUMN meta_template_id DROP NOT NULL;

ALTER TABLE public.crm_whatsapp_templates
  DROP CONSTRAINT IF EXISTS crm_whatsapp_templates_status_check;

ALTER TABLE public.crm_whatsapp_templates
  ADD CONSTRAINT crm_whatsapp_templates_status_check
  CHECK (status = ANY (ARRAY[
    'DRAFT'::text,
    'SUBMITTED'::text,
    'PENDING'::text,
    'APPROVED'::text,
    'REJECTED'::text,
    'PAUSED'::text,
    'DISABLED'::text,
    'ARCHIVED'::text
  ]));

ALTER TABLE public.crm_whatsapp_templates
  ADD COLUMN IF NOT EXISTS internal_status TEXT NOT NULL DEFAULT 'draft',
  ADD COLUMN IF NOT EXISTS meta_approval_status TEXT NOT NULL DEFAULT 'not_verified',
  ADD COLUMN IF NOT EXISTS meta_verification_source TEXT NOT NULL DEFAULT 'unverified',
  ADD COLUMN IF NOT EXISTS crm_category TEXT NOT NULL DEFAULT 'General Information',
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS header_content TEXT,
  ADD COLUMN IF NOT EXISTS body_text TEXT,
  ADD COLUMN IF NOT EXISTS footer_text TEXT,
  ADD COLUMN IF NOT EXISTS buttons_config JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS variable_definitions JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS current_version INT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
  ADD COLUMN IF NOT EXISTS quality_score TEXT DEFAULT 'UNKNOWN',
  ADD COLUMN IF NOT EXISTS raw_meta_response JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS submission_error JSONB DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS archived_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.crm_whatsapp_templates
  DROP CONSTRAINT IF EXISTS crm_whatsapp_templates_internal_status_check;
ALTER TABLE public.crm_whatsapp_templates
  ADD CONSTRAINT crm_whatsapp_templates_internal_status_check
  CHECK (internal_status IN ('draft', 'active', 'archived'));

ALTER TABLE public.crm_whatsapp_templates
  DROP CONSTRAINT IF EXISTS crm_whatsapp_templates_meta_approval_status_check;
ALTER TABLE public.crm_whatsapp_templates
  ADD CONSTRAINT crm_whatsapp_templates_meta_approval_status_check
  CHECK (meta_approval_status IN ('not_verified', 'pending', 'approved', 'rejected', 'paused', 'disabled'));

ALTER TABLE public.crm_whatsapp_templates
  DROP CONSTRAINT IF EXISTS crm_whatsapp_templates_crm_category_check;
ALTER TABLE public.crm_whatsapp_templates
  ADD CONSTRAINT crm_whatsapp_templates_crm_category_check
  CHECK (crm_category IN (
    'Property Launch',
    'New Project Announcement',
    'Price Update',
    'Site Visit Invitation',
    'Follow-up',
    'Offers & Promotions',
    'Customer Re-engagement',
    'General Information'
  ));

CREATE INDEX IF NOT EXISTS idx_crm_templates_internal_status
  ON public.crm_whatsapp_templates (internal_status, crm_category);

CREATE INDEX IF NOT EXISTS idx_crm_templates_meta_status
  ON public.crm_whatsapp_templates (meta_approval_status);

-- Non-destructive backfill of existing template rows without inventing Meta approval
UPDATE public.crm_whatsapp_templates t
SET
  internal_status = CASE
    WHEN t.status = 'ARCHIVED' THEN 'archived'
    WHEN t.status = 'DRAFT' THEN 'draft'
    ELSE 'active'
  END,
  meta_approval_status = CASE
    WHEN t.meta_template_id IS NOT NULL AND t.meta_template_id ~ '^[0-9]+$' AND t.status IN ('APPROVED', 'PENDING', 'REJECTED', 'PAUSED', 'DISABLED')
      THEN LOWER(t.status)
    ELSE 'not_verified'
  END,
  meta_verification_source = CASE
    WHEN t.meta_template_id IS NOT NULL AND t.meta_template_id ~ '^[0-9]+$' THEN 'meta_sync'
    ELSE 'unverified'
  END,
  crm_category = CASE
    WHEN t.template_name ILIKE '%visit%' THEN 'Site Visit Invitation'
    WHEN t.template_name ILIKE '%price%' THEN 'Price Update'
    WHEN t.template_name ILIKE '%launch%' OR t.template_name ILIKE '%open_house%' THEN 'Property Launch'
    ELSE 'General Information'
  END,
  body_text = COALESCE(
    t.body_text,
    (SELECT c->>'text' FROM jsonb_array_elements(COALESCE(t.components, '[]'::jsonb)) c WHERE c->>'type' = 'BODY' LIMIT 1)
  ),
  footer_text = COALESCE(
    t.footer_text,
    (SELECT c->>'text' FROM jsonb_array_elements(COALESCE(t.components, '[]'::jsonb)) c WHERE c->>'type' = 'FOOTER' LIMIT 1)
  ),
  header_content = COALESCE(
    t.header_content,
    (SELECT COALESCE(c->>'text', c->'example'->'header_text'->>0) FROM jsonb_array_elements(COALESCE(t.components, '[]'::jsonb)) c WHERE c->>'type' = 'HEADER' LIMIT 1)
  ),
  buttons_config = CASE
    WHEN jsonb_array_length(COALESCE(t.buttons_config, '[]'::jsonb)) > 0 THEN t.buttons_config
    ELSE COALESCE(
      (SELECT c->'buttons' FROM jsonb_array_elements(COALESCE(t.components, '[]'::jsonb)) c WHERE c->>'type' = 'BUTTONS' LIMIT 1),
      '[]'::jsonb
    )
  END
WHERE t.body_text IS NULL OR t.meta_verification_source = 'unverified';

-- ------------------------------------------------------------------------------
-- 3. TEMPLATE VERSION HISTORY
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.crm_whatsapp_template_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL REFERENCES public.crm_whatsapp_templates(id) ON DELETE CASCADE,
  version_number INT NOT NULL,
  template_name TEXT NOT NULL,
  crm_category TEXT NOT NULL,
  category TEXT NOT NULL,
  language TEXT NOT NULL,
  internal_status TEXT NOT NULL,
  meta_approval_status TEXT NOT NULL,
  header_type TEXT NOT NULL DEFAULT 'NONE',
  header_content TEXT,
  body_text TEXT NOT NULL DEFAULT '',
  footer_text TEXT,
  buttons_config JSONB NOT NULL DEFAULT '[]'::jsonb,
  components JSONB NOT NULL DEFAULT '[]'::jsonb,
  variable_placeholders TEXT[] NOT NULL DEFAULT '{}'::text[],
  variable_definitions JSONB NOT NULL DEFAULT '[]'::jsonb,
  description TEXT,
  change_summary TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_crm_template_version UNIQUE (template_id, version_number)
);

CREATE INDEX IF NOT EXISTS idx_crm_template_versions_lookup
  ON public.crm_whatsapp_template_versions (template_id, version_number DESC);

-- Seed initial version snapshot for pre-existing templates
INSERT INTO public.crm_whatsapp_template_versions (
  template_id,
  version_number,
  template_name,
  crm_category,
  category,
  language,
  internal_status,
  meta_approval_status,
  header_type,
  header_content,
  body_text,
  footer_text,
  buttons_config,
  components,
  variable_placeholders,
  variable_definitions,
  description,
  change_summary,
  created_by,
  created_at
)
SELECT
  t.id,
  GREATEST(COALESCE(t.current_version, 1), 1),
  t.template_name,
  t.crm_category,
  t.category,
  t.language,
  t.internal_status,
  t.meta_approval_status,
  COALESCE(t.header_type, 'NONE'),
  t.header_content,
  COALESCE(t.body_text, ''),
  t.footer_text,
  COALESCE(t.buttons_config, '[]'::jsonb),
  COALESCE(t.components, '[]'::jsonb),
  COALESCE(t.variable_placeholders, '{}'::text[]),
  COALESCE(t.variable_definitions, '[]'::jsonb),
  t.description,
  'Initial Phase 7B baseline snapshot',
  t.created_by,
  t.created_at
FROM public.crm_whatsapp_templates t
ON CONFLICT (template_id, version_number) DO NOTHING;

-- ------------------------------------------------------------------------------
-- 4. EXTEND CRM_CAMPAIGNS + APPROVALS + AUDIENCE SNAPSHOTS + EXCLUSIONS
-- ------------------------------------------------------------------------------
ALTER TABLE public.crm_campaigns
  ADD COLUMN IF NOT EXISTS template_id UUID REFERENCES public.crm_whatsapp_templates(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS template_version INT,
  ADD COLUMN IF NOT EXISTS campaign_category TEXT,
  ADD COLUMN IF NOT EXISTS campaign_objective TEXT,
  ADD COLUMN IF NOT EXISTS owner_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS audience_filters JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS execution_disabled BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS submitted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS archived_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

UPDATE public.crm_campaigns
SET owner_id = COALESCE(owner_id, created_by, public.get_default_crm_owner_id())
WHERE owner_id IS NULL;

ALTER TABLE public.crm_campaigns
  DROP CONSTRAINT IF EXISTS crm_campaigns_status_check;
ALTER TABLE public.crm_campaigns
  ADD CONSTRAINT crm_campaigns_status_check
  CHECK (status = ANY (ARRAY[
    'draft'::text,
    'awaiting_approval'::text,
    'approved'::text,
    'rejected'::text,
    'scheduled'::text,
    'queued'::text,
    'running'::text,
    'paused'::text,
    'completed'::text,
    'partially_completed'::text,
    'failed'::text,
    'cancelled'::text,
    'archived'::text
  ]));

ALTER TABLE public.crm_campaign_events
  DROP CONSTRAINT IF EXISTS crm_campaign_events_event_type_check;
ALTER TABLE public.crm_campaign_events
  ADD CONSTRAINT crm_campaign_events_event_type_check
  CHECK (event_type = ANY (ARRAY[
    'created'::text,
    'updated'::text,
    'submitted_for_approval'::text,
    'approved'::text,
    'rejected'::text,
    'returned_to_draft'::text,
    'scheduled'::text,
    'archived'::text,
    'audience_snapshot_saved'::text,
    'execution_blocked'::text,
    'started'::text,
    'batch_claimed'::text,
    'message_sent'::text,
    'message_delivered'::text,
    'message_read'::text,
    'message_failed'::text,
    'lease_expired_ambiguous'::text,
    'reconciled_sent'::text,
    'reconciled_failed'::text,
    'manual_retry'::text,
    'paused'::text,
    'resumed'::text,
    'cancelled'::text,
    'completed'::text,
    'opt_out'::text,
    'retry'::text,
    'dispatched_mock'::text,
    'dispatched_live'::text,
    'pacing_deferred'::text,
    'human_priority_deferred'::text,
    'dispatch_timeout_ambiguous'::text,
    'receipt_sent'::text,
    'receipt_delivered'::text,
    'receipt_read'::text,
    'receipt_failed'::text,
    'scheduler_triggered'::text,
    'scheduled_cancelled'::text,
    'execution_failed'::text
  ]));

CREATE INDEX IF NOT EXISTS idx_crm_campaigns_owner_status
  ON public.crm_campaigns (owner_id, status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_crm_campaigns_template_id
  ON public.crm_campaigns (template_id)
  WHERE template_id IS NOT NULL;

-- Campaign Approval Decision Log
CREATE TABLE IF NOT EXISTS public.crm_campaign_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.crm_campaigns(id) ON DELETE CASCADE,
  action TEXT NOT NULL CHECK (action IN ('submitted', 'approved', 'rejected', 'returned_to_draft', 'scheduled', 'archived', 'cancelled')),
  from_status TEXT NOT NULL,
  to_status TEXT NOT NULL,
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_email TEXT,
  actor_role TEXT,
  notes TEXT,
  scheduled_at TIMESTAMPTZ,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_crm_campaign_approvals_campaign
  ON public.crm_campaign_approvals (campaign_id, created_at DESC);

-- Campaign Audience Snapshots (idempotent by campaign_id + snapshot_hash)
CREATE TABLE IF NOT EXISTS public.crm_campaign_audience_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.crm_campaigns(id) ON DELETE CASCADE,
  snapshot_hash TEXT NOT NULL,
  filter_criteria JSONB NOT NULL DEFAULT '{}'::jsonb,
  total_matching INT NOT NULL DEFAULT 0,
  eligible_count INT NOT NULL DEFAULT 0,
  opted_out_count INT NOT NULL DEFAULT 0,
  suppressed_count INT NOT NULL DEFAULT 0,
  missing_opt_in_count INT NOT NULL DEFAULT 0,
  duplicate_count INT NOT NULL DEFAULT 0,
  invalid_phone_count INT NOT NULL DEFAULT 0,
  missing_variables_count INT NOT NULL DEFAULT 0,
  unauthorized_count INT NOT NULL DEFAULT 0,
  excluded_count INT NOT NULL DEFAULT 0,
  exclude_missing_variables BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_campaign_snapshot_hash UNIQUE (campaign_id, snapshot_hash)
);

CREATE INDEX IF NOT EXISTS idx_crm_campaign_snapshots_campaign
  ON public.crm_campaign_audience_snapshots (campaign_id, created_at DESC);

-- Campaign Excluded Recipients Breakdown
CREATE TABLE IF NOT EXISTS public.crm_campaign_recipient_exclusions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.crm_campaigns(id) ON DELETE CASCADE,
  snapshot_id UUID NOT NULL REFERENCES public.crm_campaign_audience_snapshots(id) ON DELETE CASCADE,
  crm_lead_id UUID REFERENCES public.crm_leads(id) ON DELETE SET NULL,
  normalized_phone TEXT,
  customer_name TEXT,
  exclusion_reason TEXT NOT NULL CHECK (
    exclusion_reason IN (
      'opted_out',
      'suppressed',
      'missing_opt_in',
      'duplicate_phone',
      'invalid_phone',
      'missing_variables',
      'unauthorized_lead',
      'status_ineligible'
    )
  ),
  details TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_crm_campaign_exclusions_snapshot
  ON public.crm_campaign_recipient_exclusions (campaign_id, snapshot_id, exclusion_reason);

-- ------------------------------------------------------------------------------
-- 5. HARDEN TRANSITION TRIGGER & SCHEDULER EXECUTION SAFETY GATE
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

    -- Critical Phase 7B Execution Gate: block live/worker execution from authenticated clients
    IF NEW.status IN ('queued', 'running')
       AND COALESCE(NEW.execution_disabled, true) = true
       AND (TG_OP = 'INSERT' OR NEW.status IS DISTINCT FROM OLD.status OR NEW.execution_disabled IS DISTINCT FROM OLD.execution_disabled) THEN
      RAISE EXCEPTION 'STAGING — CAMPAIGN EXECUTION DISABLED: Real WhatsApp campaign execution and worker dispatch are disabled in Phase 7B.';
    END IF;

    -- Admin-only approval, scheduling, and archiving transitions
    IF (NEW.status IN ('approved', 'rejected', 'scheduled', 'archived') AND NEW.status IS DISTINCT FROM OLD.status)
       OR (NEW.approved_by IS DISTINCT FROM OLD.approved_by AND NEW.approved_by IS NOT NULL) THEN
      IF NOT public.is_crm_admin(v_uid) THEN
        RAISE EXCEPTION 'Access denied: campaign approval, scheduling, and archiving require administrator privileges';
      END IF;
    END IF;

    -- Agents cannot reassign campaign ownership away from themselves or modify non-owned campaigns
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

-- Ensure scheduled campaigns saved under Phase 7B (execution_disabled = true) are NEVER claimed by scheduler
CREATE OR REPLACE FUNCTION public.claim_due_scheduled_campaigns(p_limit INT DEFAULT 5)
RETURNS SETOF public.crm_campaigns
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_campaign public.crm_campaigns%ROWTYPE;
BEGIN
  IF auth.role() != 'service_role' THEN
    RAISE EXCEPTION 'Access denied: claim_due_scheduled_campaigns is restricted to service_role';
  END IF;

  FOR v_campaign IN
    SELECT *
    FROM public.crm_campaigns
    WHERE status = 'scheduled'
      AND scheduled_at IS NOT NULL
      AND scheduled_at <= pg_catalog.now()
      AND COALESCE(execution_disabled, false) = false
    ORDER BY scheduled_at ASC
    LIMIT LEAST(GREATEST(COALESCE(p_limit, 5), 1), 20)
    FOR UPDATE SKIP LOCKED
  LOOP
    UPDATE public.crm_campaigns
    SET
      status = 'running',
      started_at = COALESCE(started_at, pg_catalog.now()),
      scheduler_attempts = scheduler_attempts + 1,
      scheduler_last_run_at = pg_catalog.now(),
      updated_at = pg_catalog.now()
    WHERE id = v_campaign.id
    RETURNING * INTO v_campaign;

    INSERT INTO public.crm_campaign_events (
      campaign_id, event_type, event_data
    ) VALUES (
      v_campaign.id,
      'scheduler_triggered',
      pg_catalog.jsonb_build_object(
        'scheduled_at', v_campaign.scheduled_at,
        'triggered_at', pg_catalog.now(),
        'attempt', v_campaign.scheduler_attempts
      )
    );

    RETURN NEXT v_campaign;
  END LOOP;

  RETURN;
END;
$$;

-- ------------------------------------------------------------------------------
-- 6. HYBRID ROW-LEVEL SECURITY (Inactive Staff Blocked, Scoped Agent Access)
-- ------------------------------------------------------------------------------
ALTER TABLE public.crm_whatsapp_template_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_campaign_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_campaign_audience_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_campaign_recipient_exclusions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.crm_whatsapp_template_versions FROM PUBLIC, anon;
REVOKE ALL ON TABLE public.crm_campaign_approvals FROM PUBLIC, anon;
REVOKE ALL ON TABLE public.crm_campaign_audience_snapshots FROM PUBLIC, anon;
REVOKE ALL ON TABLE public.crm_campaign_recipient_exclusions FROM PUBLIC, anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.crm_whatsapp_template_versions TO authenticated;
GRANT ALL ON TABLE public.crm_whatsapp_template_versions TO service_role;
GRANT SELECT, INSERT ON TABLE public.crm_campaign_approvals TO authenticated;
GRANT ALL ON TABLE public.crm_campaign_approvals TO service_role;
GRANT SELECT, INSERT ON TABLE public.crm_campaign_audience_snapshots TO authenticated;
GRANT ALL ON TABLE public.crm_campaign_audience_snapshots TO service_role;
GRANT SELECT, INSERT ON TABLE public.crm_campaign_recipient_exclusions TO authenticated;
GRANT ALL ON TABLE public.crm_campaign_recipient_exclusions TO service_role;

-- Update crm_whatsapp_templates RLS (Active staff read; Admin/Moderator create & edit)
DROP POLICY IF EXISTS "Active staff can read templates" ON public.crm_whatsapp_templates;
DROP POLICY IF EXISTS "Staff can read templates" ON public.crm_whatsapp_templates;
DROP POLICY IF EXISTS "Staff read crm_whatsapp_templates" ON public.crm_whatsapp_templates;
CREATE POLICY "Active staff can read templates"
  ON public.crm_whatsapp_templates FOR SELECT TO authenticated
  USING (public.is_active_crm_staff(auth.uid()));

DROP POLICY IF EXISTS "Managers and admins can insert templates" ON public.crm_whatsapp_templates;
DROP POLICY IF EXISTS "Staff can insert templates" ON public.crm_whatsapp_templates;
DROP POLICY IF EXISTS "Staff insert crm_whatsapp_templates" ON public.crm_whatsapp_templates;
CREATE POLICY "Managers and admins can insert templates"
  ON public.crm_whatsapp_templates FOR INSERT TO authenticated
  WITH CHECK (public.is_crm_manager_or_admin(auth.uid()));

DROP POLICY IF EXISTS "Managers and admins can update templates" ON public.crm_whatsapp_templates;
DROP POLICY IF EXISTS "Staff can update templates" ON public.crm_whatsapp_templates;
DROP POLICY IF EXISTS "Staff update crm_whatsapp_templates" ON public.crm_whatsapp_templates;
CREATE POLICY "Managers and admins can update templates"
  ON public.crm_whatsapp_templates FOR UPDATE TO authenticated
  USING (public.is_crm_manager_or_admin(auth.uid()))
  WITH CHECK (public.is_crm_manager_or_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins can delete templates" ON public.crm_whatsapp_templates;
CREATE POLICY "Admins can delete templates"
  ON public.crm_whatsapp_templates FOR DELETE TO authenticated
  USING (public.is_crm_admin(auth.uid()));

DROP POLICY IF EXISTS "Service role full access crm_whatsapp_templates" ON public.crm_whatsapp_templates;
CREATE POLICY "Service role full access crm_whatsapp_templates"
  ON public.crm_whatsapp_templates FOR ALL TO service_role
  USING (true) WITH CHECK (true);

-- Policies for crm_whatsapp_template_versions
DROP POLICY IF EXISTS "Active staff read template versions" ON public.crm_whatsapp_template_versions;
CREATE POLICY "Active staff read template versions"
  ON public.crm_whatsapp_template_versions FOR SELECT TO authenticated
  USING (public.is_active_crm_staff(auth.uid()));

DROP POLICY IF EXISTS "Managers insert template versions" ON public.crm_whatsapp_template_versions;
CREATE POLICY "Managers insert template versions"
  ON public.crm_whatsapp_template_versions FOR INSERT TO authenticated
  WITH CHECK (public.is_crm_manager_or_admin(auth.uid()));

DROP POLICY IF EXISTS "Service role full access template versions" ON public.crm_whatsapp_template_versions;
CREATE POLICY "Service role full access template versions"
  ON public.crm_whatsapp_template_versions FOR ALL TO service_role
  USING (true) WITH CHECK (true);

-- Update crm_campaigns RLS (Active Admin/Moderator all; Active Agent own drafts only; Inactive blocked)
DROP POLICY IF EXISTS "Hybrid active staff read campaigns" ON public.crm_campaigns;
DROP POLICY IF EXISTS "Staff can read campaigns" ON public.crm_campaigns;
CREATE POLICY "Hybrid active staff read campaigns"
  ON public.crm_campaigns FOR SELECT TO authenticated
  USING (
    public.is_crm_manager_or_admin(auth.uid())
    OR (
      public.is_active_crm_staff(auth.uid())
      AND (owner_id = auth.uid() OR created_by = auth.uid())
    )
  );

DROP POLICY IF EXISTS "Hybrid active staff insert campaigns" ON public.crm_campaigns;
DROP POLICY IF EXISTS "Staff can insert campaigns" ON public.crm_campaigns;
CREATE POLICY "Hybrid active staff insert campaigns"
  ON public.crm_campaigns FOR INSERT TO authenticated
  WITH CHECK (
    public.is_active_crm_staff(auth.uid())
    AND (
      public.is_crm_manager_or_admin(auth.uid())
      OR (
        status IN ('draft', 'awaiting_approval')
        AND COALESCE(execution_disabled, true) = true
        AND (owner_id = auth.uid() OR owner_id IS NULL)
        AND (created_by = auth.uid() OR created_by IS NULL)
      )
    )
  );

DROP POLICY IF EXISTS "Hybrid active staff update campaigns" ON public.crm_campaigns;
DROP POLICY IF EXISTS "Staff can update campaigns" ON public.crm_campaigns;
CREATE POLICY "Hybrid active staff update campaigns"
  ON public.crm_campaigns FOR UPDATE TO authenticated
  USING (
    public.is_crm_manager_or_admin(auth.uid())
    OR (
      public.is_active_crm_staff(auth.uid())
      AND (owner_id = auth.uid() OR created_by = auth.uid())
      AND status IN ('draft', 'rejected', 'awaiting_approval', 'cancelled')
    )
  )
  WITH CHECK (
    public.is_crm_manager_or_admin(auth.uid())
    OR (
      public.is_active_crm_staff(auth.uid())
      AND (owner_id = auth.uid() OR created_by = auth.uid())
      AND status IN ('draft', 'awaiting_approval', 'cancelled')
      AND COALESCE(execution_disabled, true) = true
    )
  );

DROP POLICY IF EXISTS "Admins can delete campaigns" ON public.crm_campaigns;
CREATE POLICY "Admins can delete campaigns"
  ON public.crm_campaigns FOR DELETE TO authenticated
  USING (public.is_crm_admin(auth.uid()));

-- Update crm_campaign_recipients, crm_campaign_events, suppressions, and new 7B tables
DROP POLICY IF EXISTS "Hybrid read campaign recipients" ON public.crm_campaign_recipients;
DROP POLICY IF EXISTS "Staff can read campaign recipients" ON public.crm_campaign_recipients;
CREATE POLICY "Hybrid read campaign recipients"
  ON public.crm_campaign_recipients FOR SELECT TO authenticated
  USING (
    public.is_crm_manager_or_admin(auth.uid())
    OR (
      public.is_active_crm_staff(auth.uid())
      AND EXISTS (
        SELECT 1 FROM public.crm_campaigns c
        WHERE c.id = crm_campaign_recipients.campaign_id
          AND (c.owner_id = auth.uid() OR c.created_by = auth.uid())
      )
    )
  );

DROP POLICY IF EXISTS "Hybrid insert campaign recipients" ON public.crm_campaign_recipients;
DROP POLICY IF EXISTS "Staff can insert campaign recipients" ON public.crm_campaign_recipients;
CREATE POLICY "Hybrid insert campaign recipients"
  ON public.crm_campaign_recipients FOR INSERT TO authenticated
  WITH CHECK (
    public.is_crm_manager_or_admin(auth.uid())
    OR (
      public.is_active_crm_staff(auth.uid())
      AND EXISTS (
        SELECT 1 FROM public.crm_campaigns c
        WHERE c.id = crm_campaign_recipients.campaign_id
          AND (c.owner_id = auth.uid() OR c.created_by = auth.uid())
          AND c.status IN ('draft', 'rejected')
      )
    )
  );

DROP POLICY IF EXISTS "Managers update campaign recipients" ON public.crm_campaign_recipients;
DROP POLICY IF EXISTS "Staff can update campaign recipients" ON public.crm_campaign_recipients;
CREATE POLICY "Managers update campaign recipients"
  ON public.crm_campaign_recipients FOR UPDATE TO authenticated
  USING (public.is_crm_manager_or_admin(auth.uid()))
  WITH CHECK (public.is_crm_manager_or_admin(auth.uid()));

DROP POLICY IF EXISTS "Hybrid read campaign events" ON public.crm_campaign_events;
DROP POLICY IF EXISTS "Staff can read campaign events" ON public.crm_campaign_events;
CREATE POLICY "Hybrid read campaign events"
  ON public.crm_campaign_events FOR SELECT TO authenticated
  USING (
    public.is_crm_manager_or_admin(auth.uid())
    OR (
      public.is_active_crm_staff(auth.uid())
      AND EXISTS (
        SELECT 1 FROM public.crm_campaigns c
        WHERE c.id = crm_campaign_events.campaign_id
          AND (c.owner_id = auth.uid() OR c.created_by = auth.uid())
      )
    )
  );

DROP POLICY IF EXISTS "Hybrid insert campaign events" ON public.crm_campaign_events;
DROP POLICY IF EXISTS "Staff can insert campaign events" ON public.crm_campaign_events;
CREATE POLICY "Hybrid insert campaign events"
  ON public.crm_campaign_events FOR INSERT TO authenticated
  WITH CHECK (
    public.is_crm_manager_or_admin(auth.uid())
    OR (
      public.is_active_crm_staff(auth.uid())
      AND EXISTS (
        SELECT 1 FROM public.crm_campaigns c
        WHERE c.id = crm_campaign_events.campaign_id
          AND (c.owner_id = auth.uid() OR c.created_by = auth.uid())
      )
    )
  );

DROP POLICY IF EXISTS "Active staff read suppressions" ON public.crm_whatsapp_suppressions;
DROP POLICY IF EXISTS "Staff can read suppressions" ON public.crm_whatsapp_suppressions;
CREATE POLICY "Active staff read suppressions"
  ON public.crm_whatsapp_suppressions FOR SELECT TO authenticated
  USING (public.is_active_crm_staff(auth.uid()));

DROP POLICY IF EXISTS "Managers insert suppressions" ON public.crm_whatsapp_suppressions;
DROP POLICY IF EXISTS "Staff can insert suppressions" ON public.crm_whatsapp_suppressions;
CREATE POLICY "Managers insert suppressions"
  ON public.crm_whatsapp_suppressions FOR INSERT TO authenticated
  WITH CHECK (public.is_crm_manager_or_admin(auth.uid()));

DROP POLICY IF EXISTS "Managers update suppressions" ON public.crm_whatsapp_suppressions;
DROP POLICY IF EXISTS "Staff can update suppressions" ON public.crm_whatsapp_suppressions;
CREATE POLICY "Managers update suppressions"
  ON public.crm_whatsapp_suppressions FOR UPDATE TO authenticated
  USING (public.is_crm_manager_or_admin(auth.uid()))
  WITH CHECK (public.is_crm_manager_or_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins delete suppressions" ON public.crm_whatsapp_suppressions;
DROP POLICY IF EXISTS "Admins can delete suppressions" ON public.crm_whatsapp_suppressions;
CREATE POLICY "Admins delete suppressions"
  ON public.crm_whatsapp_suppressions FOR DELETE TO authenticated
  USING (public.is_crm_admin(auth.uid()));

-- Policies for approvals, snapshots, exclusions
DROP POLICY IF EXISTS "Hybrid read campaign approvals" ON public.crm_campaign_approvals;
CREATE POLICY "Hybrid read campaign approvals"
  ON public.crm_campaign_approvals FOR SELECT TO authenticated
  USING (
    public.is_crm_manager_or_admin(auth.uid())
    OR (
      public.is_active_crm_staff(auth.uid())
      AND EXISTS (
        SELECT 1 FROM public.crm_campaigns c
        WHERE c.id = crm_campaign_approvals.campaign_id
          AND (c.owner_id = auth.uid() OR c.created_by = auth.uid())
      )
    )
  );

DROP POLICY IF EXISTS "Hybrid read campaign snapshots" ON public.crm_campaign_audience_snapshots;
CREATE POLICY "Hybrid read campaign snapshots"
  ON public.crm_campaign_audience_snapshots FOR SELECT TO authenticated
  USING (
    public.is_crm_manager_or_admin(auth.uid())
    OR (
      public.is_active_crm_staff(auth.uid())
      AND EXISTS (
        SELECT 1 FROM public.crm_campaigns c
        WHERE c.id = crm_campaign_audience_snapshots.campaign_id
          AND (c.owner_id = auth.uid() OR c.created_by = auth.uid())
      )
    )
  );

DROP POLICY IF EXISTS "Hybrid read campaign exclusions" ON public.crm_campaign_recipient_exclusions;
CREATE POLICY "Hybrid read campaign exclusions"
  ON public.crm_campaign_recipient_exclusions FOR SELECT TO authenticated
  USING (
    public.is_crm_manager_or_admin(auth.uid())
    OR (
      public.is_active_crm_staff(auth.uid())
      AND EXISTS (
        SELECT 1 FROM public.crm_campaigns c
        WHERE c.id = crm_campaign_recipient_exclusions.campaign_id
          AND (c.owner_id = auth.uid() OR c.created_by = auth.uid())
      )
    )
  );

DROP POLICY IF EXISTS "Service role full access approvals" ON public.crm_campaign_approvals;
CREATE POLICY "Service role full access approvals"
  ON public.crm_campaign_approvals FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access snapshots" ON public.crm_campaign_audience_snapshots;
CREATE POLICY "Service role full access snapshots"
  ON public.crm_campaign_audience_snapshots FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access exclusions" ON public.crm_campaign_recipient_exclusions;
CREATE POLICY "Service role full access exclusions"
  ON public.crm_campaign_recipient_exclusions FOR ALL TO service_role USING (true) WITH CHECK (true);

-- ------------------------------------------------------------------------------
-- 7. SERVER-SIDE RPCS FOR PHASE 7B TEMPLATE & CAMPAIGN LIFECYCLE
-- ------------------------------------------------------------------------------

-- A. Save or Update Versioned Internal WhatsApp Template (never invents Meta approval)
CREATE OR REPLACE FUNCTION public.save_whatsapp_template_versioned(
  p_template_id UUID DEFAULT NULL,
  p_template_name TEXT DEFAULT NULL,
  p_language TEXT DEFAULT 'en',
  p_crm_category TEXT DEFAULT 'General Information',
  p_category TEXT DEFAULT 'MARKETING',
  p_header_type TEXT DEFAULT 'NONE',
  p_header_content TEXT DEFAULT NULL,
  p_body_text TEXT DEFAULT '',
  p_footer_text TEXT DEFAULT NULL,
  p_buttons_config JSONB DEFAULT '[]'::jsonb,
  p_components JSONB DEFAULT '[]'::jsonb,
  p_variable_placeholders TEXT[] DEFAULT '{}'::text[],
  p_variable_definitions JSONB DEFAULT '[]'::jsonb,
  p_description TEXT DEFAULT NULL,
  p_internal_status TEXT DEFAULT 'draft',
  p_change_summary TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_name TEXT := LOWER(pg_catalog.btrim(COALESCE(p_template_name, '')));
  v_lang TEXT := pg_catalog.btrim(COALESCE(p_language, 'en'));
  v_existing public.crm_whatsapp_templates;
  v_saved public.crm_whatsapp_templates;
  v_next_ver INT := 1;
  v_status TEXT;
BEGIN
  IF v_uid IS NULL OR NOT public.is_crm_manager_or_admin(v_uid) THEN
    RAISE EXCEPTION 'Access denied: creating or editing WhatsApp templates requires administrator or moderator role';
  END IF;

  IF p_internal_status NOT IN ('draft', 'active', 'archived') THEN
    RAISE EXCEPTION 'Invalid internal_status: %', p_internal_status;
  END IF;

  IF p_internal_status = 'archived' AND NOT public.is_crm_admin(v_uid) THEN
    RAISE EXCEPTION 'Access denied: archiving templates requires administrator privileges';
  END IF;

  IF pg_catalog.char_length(v_name) < 1 OR pg_catalog.char_length(v_name) > 512 OR v_name !~ '^[a-z0-9_]+$' THEN
    RAISE EXCEPTION 'Template name must be 1-512 lowercase alphanumeric characters or underscores';
  END IF;

  IF pg_catalog.btrim(COALESCE(p_body_text, '')) = '' THEN
    RAISE EXCEPTION 'Template body text is required';
  END IF;

  IF p_template_id IS NOT NULL THEN
    SELECT * INTO v_existing
    FROM public.crm_whatsapp_templates
    WHERE id = p_template_id
    FOR UPDATE;

    IF v_existing.id IS NULL THEN
      RAISE EXCEPTION 'Template not found: %', p_template_id;
    END IF;

    IF v_existing.internal_status = 'archived' AND p_internal_status <> 'active' THEN
      RAISE EXCEPTION 'Archived templates cannot be edited directly; duplicate the template instead';
    END IF;

    v_next_ver := COALESCE(v_existing.current_version, 1) + 1;
  END IF;

  -- Legacy status reflects draft vs non-verified active vs archived without faking Meta APPROVED
  v_status := CASE
    WHEN p_internal_status = 'archived' THEN 'ARCHIVED'
    WHEN p_internal_status = 'draft' THEN 'DRAFT'
    WHEN v_existing.id IS NOT NULL AND v_existing.meta_approval_status = 'approved' THEN 'APPROVED'
    ELSE 'DRAFT'
  END;

  IF v_existing.id IS NOT NULL THEN
    UPDATE public.crm_whatsapp_templates
    SET
      template_name = v_name,
      language = v_lang,
      crm_category = p_crm_category,
      category = p_category,
      header_type = COALESCE(p_header_type, 'NONE'),
      header_content = p_header_content,
      body_text = p_body_text,
      footer_text = p_footer_text,
      buttons_config = COALESCE(p_buttons_config, '[]'::jsonb),
      components = COALESCE(p_components, '[]'::jsonb),
      variable_placeholders = COALESCE(p_variable_placeholders, '{}'::text[]),
      variable_definitions = COALESCE(p_variable_definitions, '[]'::jsonb),
      description = p_description,
      internal_status = p_internal_status,
      status = v_status,
      current_version = v_next_ver,
      -- Editing an internal template resets unverified/modified content so Meta approval is never assumed stale-valid
      meta_approval_status = CASE
        WHEN p_body_text IS DISTINCT FROM v_existing.body_text
          OR p_header_content IS DISTINCT FROM v_existing.header_content
          OR p_footer_text IS DISTINCT FROM v_existing.footer_text
        THEN 'not_verified'
        ELSE v_existing.meta_approval_status
      END,
      meta_verification_source = CASE
        WHEN p_body_text IS DISTINCT FROM v_existing.body_text
          OR p_header_content IS DISTINCT FROM v_existing.header_content
          OR p_footer_text IS DISTINCT FROM v_existing.footer_text
        THEN 'unverified'
        ELSE v_existing.meta_verification_source
      END,
      updated_by = v_uid,
      updated_at = pg_catalog.now()
    WHERE id = v_existing.id
    RETURNING * INTO v_saved;
  ELSE
    INSERT INTO public.crm_whatsapp_templates (
      meta_template_id,
      template_name,
      language,
      crm_category,
      category,
      status,
      internal_status,
      meta_approval_status,
      meta_verification_source,
      header_type,
      header_content,
      body_text,
      footer_text,
      buttons_config,
      components,
      variable_placeholders,
      variable_definitions,
      description,
      current_version,
      created_by,
      updated_by
    ) VALUES (
      NULL,
      v_name,
      v_lang,
      p_crm_category,
      p_category,
      v_status,
      p_internal_status,
      'not_verified',
      'unverified',
      COALESCE(p_header_type, 'NONE'),
      p_header_content,
      p_body_text,
      p_footer_text,
      COALESCE(p_buttons_config, '[]'::jsonb),
      COALESCE(p_components, '[]'::jsonb),
      COALESCE(p_variable_placeholders, '{}'::text[]),
      COALESCE(p_variable_definitions, '[]'::jsonb),
      p_description,
      1,
      v_uid,
      v_uid
    )
    RETURNING * INTO v_saved;
    v_next_ver := 1;
  END IF;

  INSERT INTO public.crm_whatsapp_template_versions (
    template_id,
    version_number,
    template_name,
    crm_category,
    category,
    language,
    internal_status,
    meta_approval_status,
    header_type,
    header_content,
    body_text,
    footer_text,
    buttons_config,
    components,
    variable_placeholders,
    variable_definitions,
    description,
    change_summary,
    created_by
  ) VALUES (
    v_saved.id,
    v_next_ver,
    v_saved.template_name,
    v_saved.crm_category,
    v_saved.category,
    v_saved.language,
    v_saved.internal_status,
    v_saved.meta_approval_status,
    COALESCE(v_saved.header_type, 'NONE'),
    v_saved.header_content,
    COALESCE(v_saved.body_text, ''),
    v_saved.footer_text,
    COALESCE(v_saved.buttons_config, '[]'::jsonb),
    COALESCE(v_saved.components, '[]'::jsonb),
    COALESCE(v_saved.variable_placeholders, '{}'::text[]),
    COALESCE(v_saved.variable_definitions, '[]'::jsonb),
    v_saved.description,
    COALESCE(p_change_summary, CASE WHEN v_next_ver = 1 THEN 'Created template' ELSE 'Updated template v' || v_next_ver END),
    v_uid
  );

  RETURN pg_catalog.jsonb_build_object(
    'template', pg_catalog.to_jsonb(v_saved),
    'version_number', v_next_ver
  );
END;
$$;

REVOKE ALL ON FUNCTION public.save_whatsapp_template_versioned(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT[], JSONB, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_whatsapp_template_versioned(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT[], JSONB, TEXT, TEXT, TEXT) TO authenticated, service_role;

-- B. Duplicate Template (starts fresh as draft v1 with not_verified Meta state)
CREATE OR REPLACE FUNCTION public.duplicate_whatsapp_template(
  p_template_id UUID,
  p_new_name TEXT DEFAULT NULL
)
RETURNS public.crm_whatsapp_templates
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_src public.crm_whatsapp_templates;
  v_target_name TEXT;
  v_created public.crm_whatsapp_templates;
BEGIN
  IF v_uid IS NULL OR NOT public.is_crm_manager_or_admin(v_uid) THEN
    RAISE EXCEPTION 'Access denied: duplicating templates requires administrator or moderator role';
  END IF;

  SELECT * INTO v_src
  FROM public.crm_whatsapp_templates
  WHERE id = p_template_id
  LIMIT 1;

  IF v_src.id IS NULL THEN
    RAISE EXCEPTION 'Template not found: %', p_template_id;
  END IF;

  v_target_name := LOWER(pg_catalog.btrim(COALESCE(NULLIF(p_new_name, ''), v_src.template_name || '_copy_' || SUBSTRING(gen_random_uuid()::text, 1, 6))));
  v_target_name := pg_catalog.regexp_replace(v_target_name, '[^a-z0-9_]', '_', 'g');

  INSERT INTO public.crm_whatsapp_templates (
    meta_template_id,
    template_name,
    language,
    crm_category,
    category,
    status,
    internal_status,
    meta_approval_status,
    meta_verification_source,
    header_type,
    header_content,
    body_text,
    footer_text,
    buttons_config,
    components,
    variable_placeholders,
    variable_definitions,
    description,
    current_version,
    created_by,
    updated_by
  ) VALUES (
    NULL,
    v_target_name,
    v_src.language,
    v_src.crm_category,
    v_src.category,
    'DRAFT',
    'draft',
    'not_verified',
    'unverified',
    v_src.header_type,
    v_src.header_content,
    v_src.body_text,
    v_src.footer_text,
    v_src.buttons_config,
    v_src.components,
    v_src.variable_placeholders,
    v_src.variable_definitions,
    v_src.description,
    1,
    v_uid,
    v_uid
  )
  RETURNING * INTO v_created;

  INSERT INTO public.crm_whatsapp_template_versions (
    template_id, version_number, template_name, crm_category, category, language,
    internal_status, meta_approval_status, header_type, header_content, body_text,
    footer_text, buttons_config, components, variable_placeholders, variable_definitions,
    description, change_summary, created_by
  ) VALUES (
    v_created.id, 1, v_created.template_name, v_created.crm_category, v_created.category, v_created.language,
    'draft', 'not_verified', COALESCE(v_created.header_type, 'NONE'), v_created.header_content,
    COALESCE(v_created.body_text, ''), v_created.footer_text, COALESCE(v_created.buttons_config, '[]'::jsonb),
    COALESCE(v_created.components, '[]'::jsonb), COALESCE(v_created.variable_placeholders, '{}'::text[]),
    COALESCE(v_created.variable_definitions, '[]'::jsonb), v_created.description,
    'Duplicated from ' || v_src.template_name || ' (v' || v_src.current_version || ')', v_uid
  );

  RETURN v_created;
END;
$$;

REVOKE ALL ON FUNCTION public.duplicate_whatsapp_template(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.duplicate_whatsapp_template(UUID, TEXT) TO authenticated, service_role;

-- C. Archive Template (Admin ONLY)
CREATE OR REPLACE FUNCTION public.archive_whatsapp_template(
  p_template_id UUID
)
RETURNS public.crm_whatsapp_templates
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_updated public.crm_whatsapp_templates;
  v_next_ver INT;
BEGIN
  IF v_uid IS NULL OR NOT public.is_crm_admin(v_uid) THEN
    RAISE EXCEPTION 'Access denied: archiving templates requires administrator privileges';
  END IF;

  UPDATE public.crm_whatsapp_templates
  SET
    internal_status = 'archived',
    status = 'ARCHIVED',
    archived_at = pg_catalog.now(),
    archived_by = v_uid,
    current_version = COALESCE(current_version, 1) + 1,
    updated_by = v_uid,
    updated_at = pg_catalog.now()
  WHERE id = p_template_id
  RETURNING * INTO v_updated;

  IF v_updated.id IS NULL THEN
    RAISE EXCEPTION 'Template not found: %', p_template_id;
  END IF;

  v_next_ver := v_updated.current_version;

  INSERT INTO public.crm_whatsapp_template_versions (
    template_id, version_number, template_name, crm_category, category, language,
    internal_status, meta_approval_status, header_type, header_content, body_text,
    footer_text, buttons_config, components, variable_placeholders, variable_definitions,
    description, change_summary, created_by
  ) VALUES (
    v_updated.id, v_next_ver, v_updated.template_name, v_updated.crm_category, v_updated.category,
    v_updated.language, 'archived', v_updated.meta_approval_status, COALESCE(v_updated.header_type, 'NONE'),
    v_updated.header_content, COALESCE(v_updated.body_text, ''), v_updated.footer_text,
    COALESCE(v_updated.buttons_config, '[]'::jsonb), COALESCE(v_updated.components, '[]'::jsonb),
    COALESCE(v_updated.variable_placeholders, '{}'::text[]), COALESCE(v_updated.variable_definitions, '[]'::jsonb),
    v_updated.description, 'Archived template by administrator', v_uid
  );

  RETURN v_updated;
END;
$$;

REVOKE ALL ON FUNCTION public.archive_whatsapp_template(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.archive_whatsapp_template(UUID) TO authenticated, service_role;

-- D. Create or Update Campaign Draft with Idempotent Audience Snapshot & Exclusions
CREATE OR REPLACE FUNCTION public.save_campaign_phase7b(
  p_campaign_id UUID DEFAULT NULL,
  p_name TEXT DEFAULT NULL,
  p_description TEXT DEFAULT NULL,
  p_campaign_objective TEXT DEFAULT 'project_launch',
  p_campaign_category TEXT DEFAULT 'Property Launch',
  p_template_id UUID DEFAULT NULL,
  p_owner_id UUID DEFAULT NULL,
  p_project_id UUID DEFAULT NULL,
  p_audience_filters JSONB DEFAULT '{}'::jsonb,
  p_variable_mappings JSONB DEFAULT '[]'::jsonb,
  p_snapshot_hash TEXT DEFAULT NULL,
  p_exclude_missing_variables BOOLEAN DEFAULT true,
  p_eligible_recipients JSONB DEFAULT '[]'::jsonb,
  p_excluded_recipients JSONB DEFAULT '[]'::jsonb,
  p_breakdown JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_tmpl public.crm_whatsapp_templates;
  v_existing public.crm_campaigns;
  v_campaign public.crm_campaigns;
  v_owner_id UUID;
  v_is_manager BOOLEAN := false;
  v_snapshot_id UUID;
  v_hash TEXT;
  v_rec JSONB;
  v_seen_phones TEXT[] := '{}'::text[];
  v_norm_phone TEXT;
  v_lead_id UUID;
  v_lead public.crm_leads;
  v_is_suppressed BOOLEAN;
  v_eligible_inserted INT := 0;
  v_suppressed_rejected INT := 0;
  v_duplicate_rejected INT := 0;
  v_unverified_rejected INT := 0;
  v_unauthorized_rejected INT := 0;
  v_missing_var_rejected INT := 0;
  v_total_matching INT := COALESCE((p_breakdown->>'total_matching')::int, 0);
  v_opted_out_cnt INT := COALESCE((p_breakdown->>'opted_out')::int, 0);
  v_suppressed_cnt INT := COALESCE((p_breakdown->>'suppressed')::int, 0);
  v_missing_opt_in_cnt INT := COALESCE((p_breakdown->>'missing_opt_in')::int, 0);
  v_duplicate_cnt INT := COALESCE((p_breakdown->>'duplicate_phone')::int, 0);
  v_invalid_phone_cnt INT := COALESCE((p_breakdown->>'invalid_phone')::int, 0);
  v_missing_var_cnt INT := COALESCE((p_breakdown->>'missing_variables')::int, 0);
  v_excluded_total INT := 0;
  v_excl JSONB;
BEGIN
  IF v_uid IS NULL OR NOT public.is_active_crm_staff(v_uid) THEN
    RAISE EXCEPTION 'Unauthorized: active CRM staff session required';
  END IF;

  v_is_manager := public.is_crm_manager_or_admin(v_uid);

  IF pg_catalog.btrim(COALESCE(p_name, '')) = '' THEN
    RAISE EXCEPTION 'Campaign name is required';
  END IF;

  IF p_template_id IS NULL THEN
    RAISE EXCEPTION 'Template selection is required';
  END IF;

  SELECT * INTO v_tmpl
  FROM public.crm_whatsapp_templates
  WHERE id = p_template_id
  LIMIT 1;

  IF v_tmpl.id IS NULL THEN
    RAISE EXCEPTION 'Selected template not found: %', p_template_id;
  END IF;

  IF v_tmpl.internal_status = 'archived' THEN
    RAISE EXCEPTION 'Archived template cannot be used for a campaign';
  END IF;

  -- Resolve owner safely
  IF v_is_manager THEN
    v_owner_id := COALESCE(p_owner_id, v_uid);
  ELSE
    v_owner_id := v_uid;
  END IF;

  IF p_campaign_id IS NOT NULL THEN
    SELECT * INTO v_existing
    FROM public.crm_campaigns
    WHERE id = p_campaign_id
    FOR UPDATE;

    IF v_existing.id IS NULL THEN
      RAISE EXCEPTION 'Campaign not found: %', p_campaign_id;
    END IF;

    IF NOT v_is_manager AND v_existing.owner_id IS DISTINCT FROM v_uid AND v_existing.created_by IS DISTINCT FROM v_uid THEN
      RAISE EXCEPTION 'Access denied: cannot modify another user campaign';
    END IF;

    IF v_existing.status NOT IN ('draft', 'rejected') THEN
      RAISE EXCEPTION 'Campaign cannot be edited in status % (return to draft first)', v_existing.status;
    END IF;

    UPDATE public.crm_campaigns
    SET
      name = pg_catalog.btrim(p_name),
      description = p_description,
      project_id = p_project_id,
      campaign_objective = p_campaign_objective,
      campaign_category = p_campaign_category,
      campaign_type = CASE
        WHEN p_campaign_objective IN ('promotional','project_launch','newsletter','event_invitation','custom','lead_reengagement','open_house','price_alert','general_promotional')
        THEN p_campaign_objective ELSE 'custom' END,
      template_id = v_tmpl.id,
      template_version = v_tmpl.current_version,
      template_name = v_tmpl.template_name,
      template_language = v_tmpl.language,
      template_snapshot = pg_catalog.to_jsonb(v_tmpl),
      variable_mappings = COALESCE(p_variable_mappings, '[]'::jsonb),
      audience_filters = COALESCE(p_audience_filters, '{}'::jsonb),
      owner_id = v_owner_id,
      execution_disabled = true,
      updated_by = v_uid,
      updated_at = pg_catalog.now()
    WHERE id = v_existing.id
    RETURNING * INTO v_campaign;
  ELSE
    INSERT INTO public.crm_campaigns (
      name,
      description,
      project_id,
      campaign_objective,
      campaign_category,
      campaign_type,
      template_id,
      template_version,
      template_name,
      template_language,
      template_snapshot,
      variable_mappings,
      audience_source,
      audience_filters,
      status,
      execution_mode,
      execution_disabled,
      created_by,
      owner_id,
      updated_by
    ) VALUES (
      pg_catalog.btrim(p_name),
      p_description,
      p_project_id,
      p_campaign_objective,
      p_campaign_category,
      CASE
        WHEN p_campaign_objective IN ('promotional','project_launch','newsletter','event_invitation','custom','lead_reengagement','open_house','price_alert','general_promotional')
        THEN p_campaign_objective ELSE 'custom' END,
      v_tmpl.id,
      v_tmpl.current_version,
      v_tmpl.template_name,
      v_tmpl.language,
      pg_catalog.to_jsonb(v_tmpl),
      COALESCE(p_variable_mappings, '[]'::jsonb),
      'crm',
      COALESCE(p_audience_filters, '{}'::jsonb),
      'draft',
      'manual',
      true,
      v_uid,
      v_owner_id,
      v_uid
    )
    RETURNING * INTO v_campaign;
  END IF;

  -- Rebuild queued draft recipients with strict server-side validation
  DELETE FROM public.crm_campaign_recipients
  WHERE campaign_id = v_campaign.id;

  FOR v_rec IN SELECT * FROM jsonb_array_elements(COALESCE(p_eligible_recipients, '[]'::jsonb))
  LOOP
    v_norm_phone := public.normalize_lead_phone(COALESCE(v_rec->>'normalized_phone', v_rec->>'phone', ''));
    IF v_norm_phone IS NULL OR v_norm_phone = '' THEN
      v_invalid_phone_cnt := v_invalid_phone_cnt + 1;
      CONTINUE;
    END IF;

    IF v_norm_phone = ANY (v_seen_phones) THEN
      v_duplicate_rejected := v_duplicate_rejected + 1;
      CONTINUE;
    END IF;

    v_lead_id := NULL;
    IF COALESCE(v_rec->>'crm_lead_id', '') <> '' THEN
      v_lead_id := (v_rec->>'crm_lead_id')::uuid;
      IF NOT public.can_access_crm_lead(v_uid, v_lead_id) THEN
        v_unauthorized_rejected := v_unauthorized_rejected + 1;
        CONTINUE;
      END IF;

      SELECT * INTO v_lead
      FROM public.crm_leads
      WHERE id = v_lead_id
      LIMIT 1;

      IF v_lead.id IS NULL OR NOT v_lead.whatsapp_opt_in THEN
        v_unverified_rejected := v_unverified_rejected + 1;
        CONTINUE;
      END IF;
    ELSIF COALESCE(v_rec->>'consent_status', '') <> 'opted_in' THEN
      v_unverified_rejected := v_unverified_rejected + 1;
      CONTINUE;
    END IF;

    SELECT EXISTS (
      SELECT 1 FROM public.crm_whatsapp_suppressions s
      WHERE s.normalized_phone = v_norm_phone
         OR (pg_catalog.length(v_norm_phone) >= 10 AND pg_catalog.right(s.normalized_phone, 10) = pg_catalog.right(v_norm_phone, 10))
    ) INTO v_is_suppressed;

    IF v_is_suppressed THEN
      v_suppressed_rejected := v_suppressed_rejected + 1;
      CONTINUE;
    END IF;

    v_seen_phones := array_append(v_seen_phones, v_norm_phone);

    INSERT INTO public.crm_campaign_recipients (
      campaign_id,
      normalized_phone,
      customer_name,
      crm_lead_id,
      template_variables,
      consent_status,
      consent_source,
      status
    ) VALUES (
      v_campaign.id,
      v_norm_phone,
      COALESCE(NULLIF(pg_catalog.btrim(v_rec->>'customer_name'), ''), 'Customer'),
      v_lead_id,
      COALESCE(v_rec->'variables', '{}'::jsonb),
      'opted_in',
      COALESCE(NULLIF(v_rec->>'consent_source', ''), 'crm_lead_opt_in'),
      'queued'
    );

    v_eligible_inserted := v_eligible_inserted + 1;
  END LOOP;

  v_suppressed_cnt := v_suppressed_cnt + v_suppressed_rejected;
  v_duplicate_cnt := v_duplicate_cnt + v_duplicate_rejected;
  v_missing_opt_in_cnt := v_missing_opt_in_cnt + v_unverified_rejected;
  v_missing_var_cnt := v_missing_var_cnt + v_missing_var_rejected;

  v_excluded_total := v_opted_out_cnt + v_suppressed_cnt + v_missing_opt_in_cnt + v_duplicate_cnt + v_invalid_phone_cnt + v_missing_var_cnt + v_unauthorized_rejected;
  IF v_total_matching < (v_eligible_inserted + v_excluded_total) THEN
    v_total_matching := v_eligible_inserted + v_excluded_total;
  END IF;

  -- Idempotent Audience Snapshot
  v_hash := COALESCE(
    NULLIF(pg_catalog.btrim(p_snapshot_hash), ''),
    pg_catalog.md5(v_campaign.id::text || ':' || COALESCE(p_audience_filters::text, '{}') || ':' || v_eligible_inserted::text || ':' || v_excluded_total::text)
  );

  SELECT id INTO v_snapshot_id
  FROM public.crm_campaign_audience_snapshots
  WHERE campaign_id = v_campaign.id
    AND snapshot_hash = v_hash
  LIMIT 1;

  IF v_snapshot_id IS NULL THEN
    INSERT INTO public.crm_campaign_audience_snapshots (
      campaign_id,
      snapshot_hash,
      filter_criteria,
      total_matching,
      eligible_count,
      opted_out_count,
      suppressed_count,
      missing_opt_in_count,
      duplicate_count,
      invalid_phone_count,
      missing_variables_count,
      unauthorized_count,
      excluded_count,
      exclude_missing_variables,
      created_by
    ) VALUES (
      v_campaign.id,
      v_hash,
      COALESCE(p_audience_filters, '{}'::jsonb),
      v_total_matching,
      v_eligible_inserted,
      v_opted_out_cnt,
      v_suppressed_cnt,
      v_missing_opt_in_cnt,
      v_duplicate_cnt,
      v_invalid_phone_cnt,
      v_missing_var_cnt,
      v_unauthorized_rejected,
      v_excluded_total,
      COALESCE(p_exclude_missing_variables, true),
      v_uid
    )
    RETURNING id INTO v_snapshot_id;

    FOR v_excl IN SELECT * FROM jsonb_array_elements(COALESCE(p_excluded_recipients, '[]'::jsonb))
    LOOP
      INSERT INTO public.crm_campaign_recipient_exclusions (
        campaign_id,
        snapshot_id,
        crm_lead_id,
        normalized_phone,
        customer_name,
        exclusion_reason,
        details
      ) VALUES (
        v_campaign.id,
        v_snapshot_id,
        CASE
          WHEN NULLIF(v_excl->>'crm_lead_id', '') IS NOT NULL
            AND EXISTS (SELECT 1 FROM public.crm_leads l WHERE l.id = (v_excl->>'crm_lead_id')::uuid)
          THEN (v_excl->>'crm_lead_id')::uuid
          ELSE NULL
        END,
        v_excl->>'normalized_phone',
        v_excl->>'customer_name',
        CASE
          WHEN (v_excl->>'reason') IN ('opted_out','suppressed','missing_opt_in','duplicate_phone','invalid_phone','missing_variables','unauthorized_lead','status_ineligible')
          THEN v_excl->>'reason'
          ELSE 'status_ineligible'
        END,
        v_excl->>'details'
      );
    END LOOP;
  END IF;

  UPDATE public.crm_campaigns
  SET
    total_recipients = v_total_matching,
    eligible_recipients = v_eligible_inserted,
    queued_count = v_eligible_inserted,
    opted_out_count = v_opted_out_cnt,
    excluded_count = v_excluded_total,
    excluded_breakdown = pg_catalog.jsonb_build_object(
      'ineligibleCount', v_excluded_total,
      'snapshot_id', v_snapshot_id,
      'reasons', pg_catalog.jsonb_build_object(
        'opted_out', v_opted_out_cnt,
        'suppressed', v_suppressed_cnt,
        'missing_opt_in', v_missing_opt_in_cnt,
        'duplicate_phone', v_duplicate_cnt,
        'invalid_phone', v_invalid_phone_cnt,
        'missing_variables', v_missing_var_cnt,
        'unauthorized_lead', v_unauthorized_rejected
      )
    ),
    updated_at = pg_catalog.now()
  WHERE id = v_campaign.id
  RETURNING * INTO v_campaign;

  INSERT INTO public.crm_campaign_events (
    campaign_id, event_type, event_data
  ) VALUES (
    v_campaign.id,
    CASE WHEN p_campaign_id IS NULL THEN 'created' ELSE 'updated' END,
    pg_catalog.jsonb_build_object(
      'actor_id', v_uid,
      'snapshot_id', v_snapshot_id,
      'template_id', v_tmpl.id,
      'template_version', v_tmpl.current_version,
      'eligible_recipients', v_eligible_inserted,
      'excluded_count', v_excluded_total
    )
  );

  RETURN pg_catalog.jsonb_build_object(
    'campaign', pg_catalog.to_jsonb(v_campaign),
    'snapshot_id', v_snapshot_id,
    'eligible_count', v_eligible_inserted,
    'excluded_count', v_excluded_total
  );
END;
$$;

REVOKE ALL ON FUNCTION public.save_campaign_phase7b(UUID, TEXT, TEXT, TEXT, TEXT, UUID, UUID, UUID, JSONB, JSONB, TEXT, BOOLEAN, JSONB, JSONB, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_campaign_phase7b(UUID, TEXT, TEXT, TEXT, TEXT, UUID, UUID, UUID, JSONB, JSONB, TEXT, BOOLEAN, JSONB, JSONB, JSONB) TO authenticated, service_role;

-- E. Campaign Approval, Scheduling (No Execution) & Server-Side Execution Rejection RPC
CREATE OR REPLACE FUNCTION public.transition_campaign_phase7b(
  p_campaign_id UUID,
  p_action TEXT,
  p_scheduled_at TIMESTAMPTZ DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_staff public.staff_profiles;
  v_camp public.crm_campaigns;
  v_from_status TEXT;
  v_to_status TEXT;
  v_action_norm TEXT := LOWER(pg_catalog.btrim(COALESCE(p_action, '')));
  v_approval_action TEXT;
  v_event_type TEXT;
BEGIN
  IF v_uid IS NULL OR NOT public.is_active_crm_staff(v_uid) THEN
    RAISE EXCEPTION 'Unauthorized: active CRM staff session required';
  END IF;

  SELECT * INTO v_staff
  FROM public.staff_profiles
  WHERE user_id = v_uid
  LIMIT 1;

  SELECT * INTO v_camp
  FROM public.crm_campaigns
  WHERE id = p_campaign_id
  FOR UPDATE;

  IF v_camp.id IS NULL THEN
    RAISE EXCEPTION 'Campaign not found: %', p_campaign_id;
  END IF;

  v_from_status := v_camp.status;

  -- Strict Phase 7B Execution Gate: Reject all live dispatch / run requests server-side
  IF v_action_norm IN ('execute', 'send_now', 'run', 'dispatch', 'launch') THEN
    INSERT INTO public.crm_campaign_events (
      campaign_id, event_type, event_data
    ) VALUES (
      v_camp.id,
      'execution_blocked',
      pg_catalog.jsonb_build_object(
        'actor_id', v_uid,
        'actor_role', v_staff.role::text,
        'attempted_action', v_action_norm,
        'reason', 'STAGING — CAMPAIGN EXECUTION DISABLED'
      )
    );
    RAISE EXCEPTION 'STAGING — CAMPAIGN EXECUTION DISABLED: Real WhatsApp campaign execution and worker dispatch are disabled in Phase 7B.';
  END IF;

  IF NOT public.is_crm_manager_or_admin(v_uid) AND v_camp.owner_id IS DISTINCT FROM v_uid AND v_camp.created_by IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'Access denied: agents can only manage their own campaigns';
  END IF;

  IF v_action_norm = 'submit_for_approval' THEN
    IF v_from_status NOT IN ('draft', 'rejected') THEN
      RAISE EXCEPTION 'Only draft or rejected campaigns can be submitted for approval (current: %)', v_from_status;
    END IF;
    v_to_status := 'awaiting_approval';
    v_approval_action := 'submitted';
    v_event_type := 'submitted_for_approval';

    UPDATE public.crm_campaigns
    SET status = v_to_status, submitted_at = pg_catalog.now(), submitted_by = v_uid, updated_by = v_uid, updated_at = pg_catalog.now()
    WHERE id = v_camp.id
    RETURNING * INTO v_camp;

  ELSIF v_action_norm = 'approve' THEN
    IF NOT public.is_crm_admin(v_uid) THEN
      RAISE EXCEPTION 'Access denied: only administrators can approve campaigns';
    END IF;
    IF v_from_status NOT IN ('awaiting_approval', 'draft') THEN
      RAISE EXCEPTION 'Campaign cannot be approved from status %', v_from_status;
    END IF;
    v_to_status := 'approved';
    v_approval_action := 'approved';
    v_event_type := 'approved';

    UPDATE public.crm_campaigns
    SET status = v_to_status, approved_by = v_uid, approved_at = pg_catalog.now(), updated_by = v_uid, updated_at = pg_catalog.now()
    WHERE id = v_camp.id
    RETURNING * INTO v_camp;

  ELSIF v_action_norm = 'reject' THEN
    IF NOT public.is_crm_admin(v_uid) THEN
      RAISE EXCEPTION 'Access denied: only administrators can reject campaigns';
    END IF;
    IF v_from_status <> 'awaiting_approval' THEN
      RAISE EXCEPTION 'Only campaigns awaiting approval can be rejected (current: %)', v_from_status;
    END IF;
    v_to_status := 'rejected';
    v_approval_action := 'rejected';
    v_event_type := 'rejected';

    UPDATE public.crm_campaigns
    SET status = v_to_status, last_error = COALESCE(p_notes, 'Returned by administrator'), updated_by = v_uid, updated_at = pg_catalog.now()
    WHERE id = v_camp.id
    RETURNING * INTO v_camp;

  ELSIF v_action_norm = 'return_to_draft' THEN
    IF v_from_status NOT IN ('awaiting_approval', 'rejected', 'approved', 'scheduled') THEN
      RAISE EXCEPTION 'Cannot return campaign to draft from status %', v_from_status;
    END IF;
    IF v_from_status IN ('approved', 'scheduled') AND NOT public.is_crm_admin(v_uid) THEN
      RAISE EXCEPTION 'Access denied: returning an approved/scheduled campaign to draft requires admin privileges';
    END IF;
    v_to_status := 'draft';
    v_approval_action := 'returned_to_draft';
    v_event_type := 'returned_to_draft';

    UPDATE public.crm_campaigns
    SET status = v_to_status, scheduled_at = NULL, updated_by = v_uid, updated_at = pg_catalog.now()
    WHERE id = v_camp.id
    RETURNING * INTO v_camp;

  ELSIF v_action_norm = 'schedule' THEN
    IF NOT public.is_crm_admin(v_uid) THEN
      RAISE EXCEPTION 'Access denied: scheduling campaigns requires administrator privileges';
    END IF;
    IF v_from_status NOT IN ('approved', 'awaiting_approval', 'draft') THEN
      RAISE EXCEPTION 'Campaign cannot be scheduled from status %', v_from_status;
    END IF;
    IF p_scheduled_at IS NULL OR p_scheduled_at <= pg_catalog.now() THEN
      RAISE EXCEPTION 'A future schedule timestamp is required';
    END IF;

    v_to_status := 'scheduled';
    v_approval_action := 'scheduled';
    v_event_type := 'scheduled';

    -- Saves schedule record ONLY; execution_disabled remains true so NO worker dispatches messages
    UPDATE public.crm_campaigns
    SET
      status = v_to_status,
      execution_mode = 'scheduled',
      execution_disabled = true,
      scheduled_at = p_scheduled_at,
      approved_by = COALESCE(approved_by, v_uid),
      approved_at = COALESCE(approved_at, pg_catalog.now()),
      updated_by = v_uid,
      updated_at = pg_catalog.now()
    WHERE id = v_camp.id
    RETURNING * INTO v_camp;

  ELSIF v_action_norm = 'archive' THEN
    IF NOT public.is_crm_admin(v_uid) THEN
      RAISE EXCEPTION 'Access denied: archiving campaigns requires administrator privileges';
    END IF;
    v_to_status := 'archived';
    v_approval_action := 'archived';
    v_event_type := 'archived';

    UPDATE public.crm_campaigns
    SET status = v_to_status, archived_at = pg_catalog.now(), archived_by = v_uid, updated_by = v_uid, updated_at = pg_catalog.now()
    WHERE id = v_camp.id
    RETURNING * INTO v_camp;

  ELSIF v_action_norm = 'cancel' THEN
    IF v_from_status IN ('completed', 'archived') THEN
      RAISE EXCEPTION 'Cannot cancel campaign in status %', v_from_status;
    END IF;
    v_to_status := 'cancelled';
    v_approval_action := 'cancelled';
    v_event_type := 'cancelled';

    UPDATE public.crm_campaigns
    SET status = v_to_status, completed_at = pg_catalog.now(), updated_by = v_uid, updated_at = pg_catalog.now()
    WHERE id = v_camp.id
    RETURNING * INTO v_camp;
  ELSE
    RAISE EXCEPTION 'Unsupported campaign action: %', p_action;
  END IF;

  INSERT INTO public.crm_campaign_approvals (
    campaign_id, action, from_status, to_status, actor_id, actor_email, actor_role, notes, scheduled_at,
    metadata
  ) VALUES (
    v_camp.id, v_approval_action, v_from_status, v_to_status, v_uid, v_staff.email, v_staff.role::text,
    p_notes, p_scheduled_at, pg_catalog.jsonb_build_object('execution_disabled', v_camp.execution_disabled)
  );

  INSERT INTO public.crm_campaign_events (
    campaign_id, event_type, event_data
  ) VALUES (
    v_camp.id,
    v_event_type,
    pg_catalog.jsonb_build_object(
      'actor_id', v_uid,
      'actor_role', v_staff.role::text,
      'from_status', v_from_status,
      'to_status', v_to_status,
      'scheduled_at', p_scheduled_at,
      'notes', p_notes,
      'execution_disabled', v_camp.execution_disabled
    )
  );

  RETURN pg_catalog.jsonb_build_object(
    'campaign', pg_catalog.to_jsonb(v_camp),
    'from_status', v_from_status,
    'to_status', v_to_status
  );
END;
$$;

REVOKE ALL ON FUNCTION public.transition_campaign_phase7b(UUID, TEXT, TIMESTAMPTZ, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.transition_campaign_phase7b(UUID, TEXT, TIMESTAMPTZ, TEXT) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
