-- ==============================================================================
-- Migration: 20261211000000_crm_campaign_execution_and_scheduler.sql
-- Target Project: lpbdwmpglwdedqdiovqu (Production CRM)
-- Purpose: Gate C & Gate E — Complete Campaign Execution Lifecycle, Controls,
--          Counters Reconciliation, and Supabase pg_cron + pg_net Scheduler
-- Approved for dedicated CRM Production Project lpbdwmpglwdedqdiovqu.
-- ==============================================================================

-- 1. Enable Scheduler Extensions (Staging Only)
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- 2. Broaden campaign_type CHECK constraint to match all Campaign Composer objectives
ALTER TABLE public.crm_campaigns
  DROP CONSTRAINT IF EXISTS crm_campaigns_campaign_type_check;

ALTER TABLE public.crm_campaigns
  ADD CONSTRAINT crm_campaigns_campaign_type_check
  CHECK (campaign_type = ANY (ARRAY[
    'promotional'::text,
    'project_launch'::text,
    'newsletter'::text,
    'event_invitation'::text,
    'custom'::text,
    'lead_reengagement'::text,
    'open_house'::text,
    'price_alert'::text,
    'general_promotional'::text
  ]));

-- 3. Broaden crm_campaign_events CHECK constraint for full execution, scheduler, and webhook audit events
ALTER TABLE public.crm_campaign_events
  DROP CONSTRAINT IF EXISTS crm_campaign_events_event_type_check;

ALTER TABLE public.crm_campaign_events
  ADD CONSTRAINT crm_campaign_events_event_type_check
  CHECK (event_type = ANY (ARRAY[
    'created'::text,
    'approved'::text,
    'scheduled'::text,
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

-- 4. Add execution, timezone, media, and scheduler tracking columns to crm_campaigns
ALTER TABLE public.crm_campaigns
  ADD COLUMN IF NOT EXISTS execution_mode TEXT NOT NULL DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  ADD COLUMN IF NOT EXISTS variable_mappings JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS header_media_url TEXT,
  ADD COLUMN IF NOT EXISTS excluded_breakdown JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS live_confirmed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS live_confirmed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_dispatched_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_error TEXT,
  ADD COLUMN IF NOT EXISTS scheduler_attempts INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS scheduler_last_run_at TIMESTAMPTZ;

ALTER TABLE public.crm_campaigns
  DROP CONSTRAINT IF EXISTS crm_campaigns_execution_mode_check;

ALTER TABLE public.crm_campaigns
  ADD CONSTRAINT crm_campaigns_execution_mode_check
  CHECK (execution_mode = ANY (ARRAY['manual'::text, 'send_now'::text, 'scheduled'::text]));

-- 5. Indexes for atomic scheduler queries & campaign progress views
CREATE INDEX IF NOT EXISTS idx_crm_campaigns_scheduled_due
  ON public.crm_campaigns (scheduled_at)
  WHERE status = 'scheduled';

CREATE INDEX IF NOT EXISTS idx_crm_campaign_recipients_campaign_status
  ON public.crm_campaign_recipients (campaign_id, status);

-- 6. Scheduled Execution History Audit Table (Gate E)
CREATE TABLE IF NOT EXISTS public.crm_campaign_scheduler_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_source TEXT NOT NULL DEFAULT 'pg_cron',
  campaigns_claimed INT NOT NULL DEFAULT 0,
  campaigns_dispatched INT NOT NULL DEFAULT 0,
  errors JSONB NOT NULL DEFAULT '[]'::jsonb,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);

ALTER TABLE public.crm_campaign_scheduler_runs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.crm_campaign_scheduler_runs FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.crm_campaign_scheduler_runs TO authenticated;
GRANT ALL ON TABLE public.crm_campaign_scheduler_runs TO service_role;

DROP POLICY IF EXISTS "Staff read scheduler runs" ON public.crm_campaign_scheduler_runs;
CREATE POLICY "Staff read scheduler runs" ON public.crm_campaign_scheduler_runs
  FOR SELECT
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin') OR
    public.has_role(auth.uid(), 'moderator')
  );

DROP POLICY IF EXISTS "Service role full access scheduler runs" ON public.crm_campaign_scheduler_runs;
CREATE POLICY "Service role full access scheduler runs" ON public.crm_campaign_scheduler_runs
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- 7. Harden transition trigger: enforce service_role or admin on activation transitions
CREATE OR REPLACE FUNCTION public.check_crm_campaign_transitions()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF (NEW.status IN ('scheduled', 'queued', 'running') AND OLD.status IN ('draft', 'awaiting_approval', 'scheduled', 'paused'))
     OR (NEW.approved_by IS DISTINCT FROM OLD.approved_by AND NEW.approved_by IS NOT NULL) THEN
    IF auth.role() = 'service_role' THEN
      NULL; -- Trusted backend Edge Function / pg_cron scheduler
    ELSIF auth.role() = 'authenticated' AND auth.uid() IS NOT NULL THEN
      IF NOT public.has_role(auth.uid(), 'admin') THEN
        RAISE EXCEPTION 'Campaign approval and activation requires administrator privileges';
      END IF;
    ELSE
      RAISE EXCEPTION 'Access denied: unauthorized caller role (%)', pg_catalog.coalesce(auth.role(), 'none');
    END IF;

    IF NEW.approved_by IS NOT NULL AND NEW.approved_at IS NULL THEN
      NEW.approved_at := pg_catalog.now();
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- 8. Preserve pre-launch exclusion counts while reconciling live recipient statuses
CREATE OR REPLACE FUNCTION public.sync_campaign_counters(p_campaign_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_pre_excluded INT := 0;
  v_suppressed_or_skipped INT := 0;
  v_reasons JSONB := '{}'::jsonb;
BEGIN
  IF auth.role() = 'service_role' THEN
    NULL;
  ELSIF auth.role() = 'authenticated' AND auth.uid() IS NOT NULL THEN
    IF NOT (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')) THEN
      RAISE EXCEPTION 'Access denied: caller does not have campaign manager privileges';
    END IF;
  ELSE
    RAISE EXCEPTION 'Access denied: unauthorized caller role (%)', pg_catalog.coalesce(auth.role(), 'none');
  END IF;

  SELECT
    COALESCE((excluded_breakdown->>'ineligibleCount')::int, 0),
    COALESCE(excluded_breakdown->'reasons', '{}'::jsonb)
  INTO v_pre_excluded, v_reasons
  FROM public.crm_campaigns
  WHERE id = p_campaign_id;

  SELECT pg_catalog.count(*)
  INTO v_suppressed_or_skipped
  FROM public.crm_campaign_recipients
  WHERE campaign_id = p_campaign_id
    AND status IN ('suppressed', 'skipped');

  UPDATE public.crm_campaigns c
  SET
    queued_count = (SELECT pg_catalog.count(*) FROM public.crm_campaign_recipients WHERE campaign_id = p_campaign_id AND status = 'queued'),
    sending_count = (SELECT pg_catalog.count(*) FROM public.crm_campaign_recipients WHERE campaign_id = p_campaign_id AND status = 'sending'),
    unknown_count = (SELECT pg_catalog.count(*) FROM public.crm_campaign_recipients WHERE campaign_id = p_campaign_id AND status = 'sending_unknown'),
    sent_count = (SELECT pg_catalog.count(*) FROM public.crm_campaign_recipients WHERE campaign_id = p_campaign_id AND status = 'sent'),
    delivered_count = (SELECT pg_catalog.count(*) FROM public.crm_campaign_recipients WHERE campaign_id = p_campaign_id AND status = 'delivered'),
    read_count = (SELECT pg_catalog.count(*) FROM public.crm_campaign_recipients WHERE campaign_id = p_campaign_id AND status = 'read'),
    failed_count = (SELECT pg_catalog.count(*) FROM public.crm_campaign_recipients WHERE campaign_id = p_campaign_id AND status = 'failed'),
    opted_out_count = (SELECT pg_catalog.count(*) FROM public.crm_campaign_recipients WHERE campaign_id = p_campaign_id AND status = 'opted_out'),
    excluded_count = GREATEST(v_pre_excluded + v_suppressed_or_skipped, v_suppressed_or_skipped),
    updated_at = pg_catalog.now()
  WHERE c.id = p_campaign_id;
END;
$$;

-- 9. Atomic Scheduled Campaign Claim RPC (prevents double execution via FOR UPDATE SKIP LOCKED)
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

REVOKE ALL ON FUNCTION public.claim_due_scheduled_campaigns(INT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.claim_due_scheduled_campaigns(INT) FROM anon;
REVOKE ALL ON FUNCTION public.claim_due_scheduled_campaigns(INT) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.claim_due_scheduled_campaigns(INT) TO service_role;

-- 10. Atomic Campaign Cancellation RPC (cancels remaining queued recipients)
CREATE OR REPLACE FUNCTION public.cancel_campaign_execution(
  p_campaign_id UUID,
  p_reason TEXT DEFAULT 'Cancelled by CRM staff'
)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_campaign public.crm_campaigns%ROWTYPE;
  v_cancelled_recipients INT := 0;
  v_event_type TEXT := 'cancelled';
BEGIN
  IF auth.role() = 'service_role' THEN
    NULL;
  ELSIF auth.role() = 'authenticated' AND auth.uid() IS NOT NULL THEN
    IF NOT (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')) THEN
      RAISE EXCEPTION 'Access denied: caller does not have campaign manager privileges';
    END IF;
  ELSE
    RAISE EXCEPTION 'Access denied: unauthorized caller role (%)', pg_catalog.coalesce(auth.role(), 'none');
  END IF;

  SELECT * INTO v_campaign
  FROM public.crm_campaigns
  WHERE id = p_campaign_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Campaign not found (%)', p_campaign_id;
  END IF;

  IF v_campaign.status IN ('completed', 'cancelled') THEN
    RAISE EXCEPTION 'Cannot cancel campaign already in terminal status (%)', v_campaign.status;
  END IF;

  IF v_campaign.status = 'scheduled' THEN
    v_event_type := 'scheduled_cancelled';
  END IF;

  UPDATE public.crm_campaign_recipients
  SET
    status = 'cancelled',
    locked_by = NULL,
    locked_until = NULL,
    last_error_message = COALESCE(p_reason, 'Campaign cancelled'),
    updated_at = pg_catalog.now()
  WHERE campaign_id = p_campaign_id
    AND status IN ('queued', 'sending');

  GET DIAGNOSTICS v_cancelled_recipients = ROW_COUNT;

  UPDATE public.crm_campaigns
  SET
    status = 'cancelled',
    completed_at = pg_catalog.now(),
    last_error = COALESCE(p_reason, 'Cancelled by CRM staff'),
    updated_at = pg_catalog.now()
  WHERE id = p_campaign_id;

  PERFORM public.sync_campaign_counters(p_campaign_id);

  INSERT INTO public.crm_campaign_events (
    campaign_id, event_type, event_data
  ) VALUES (
    p_campaign_id,
    v_event_type,
    pg_catalog.jsonb_build_object(
      'previous_status', v_campaign.status,
      'cancelled_recipients', v_cancelled_recipients,
      'reason', COALESCE(p_reason, 'Cancelled by CRM staff'),
      'cancelled_at', pg_catalog.now()
    )
  );

  RETURN v_cancelled_recipients;
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_campaign_execution(UUID, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.cancel_campaign_execution(UUID, TEXT) FROM anon;
GRANT EXECUTE ON FUNCTION public.cancel_campaign_execution(UUID, TEXT) TO authenticated, service_role;
