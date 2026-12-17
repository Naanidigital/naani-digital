-- ==============================================================================
-- PHASE 7 MIGRATION: WHATSAPP CRM INTEGRATION & CAMPAIGN INTELLIGENCE
-- Target: Staging Supabase (bhwoenqfxbgkbrsmahjt) ONLY
--
-- Additive, non-destructive changes preserving all existing WhatsApp security,
-- 24-hour window, suppression, pacing, and Rule D quarantine safeguards:
-- 1. Indexes for fast failed message & lead campaign lookups
-- 2. RPC: public.link_whatsapp_conversation_to_lead(p_conversation_id, p_lead_id)
-- 3. RPC: public.retry_failed_campaign_recipient(p_recipient_id)
-- 4. RPC: public.get_lead_whatsapp_summary(p_lead_id)
-- ==============================================================================

CREATE INDEX IF NOT EXISTS idx_crm_campaign_recipients_crm_lead
  ON public.crm_campaign_recipients (crm_lead_id)
  WHERE crm_lead_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_crm_messages_failed_time
  ON public.crm_messages (status, created_at DESC)
  WHERE status = 'failed';

-- 1. Link a WhatsApp conversation to an authorized CRM Lead & log timeline entry
CREATE OR REPLACE FUNCTION public.link_whatsapp_conversation_to_lead(
  p_conversation_id UUID,
  p_lead_id UUID
)
RETURNS public.crm_conversations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_actor_email TEXT;
  v_conv public.crm_conversations;
BEGIN
  IF v_uid IS NULL OR NOT public.is_active_crm_staff(v_uid) THEN
    RAISE EXCEPTION 'Unauthorized: active CRM staff session required';
  END IF;

  IF NOT public.can_access_crm_lead(v_uid, p_lead_id) THEN
    RAISE EXCEPTION 'Access denied: cannot link conversation to unauthorized lead';
  END IF;

  SELECT email INTO v_actor_email
  FROM public.staff_profiles
  WHERE user_id = v_uid
  LIMIT 1;

  UPDATE public.crm_conversations
  SET
    lead_id = p_lead_id,
    updated_at = pg_catalog.now()
  WHERE id = p_conversation_id
  RETURNING * INTO v_conv;

  IF v_conv.id IS NULL THEN
    RAISE EXCEPTION 'Conversation not found: %', p_conversation_id;
  END IF;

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
    COALESCE(v_actor_email, v_uid::text),
    'customer_interaction',
    'Linked WhatsApp conversation (' || v_conv.wa_id || ') to lead profile',
    pg_catalog.jsonb_build_object('conversation_id', v_conv.id, 'wa_id', v_conv.wa_id),
    pg_catalog.jsonb_build_object('source', 'whatsapp_inbox')
  );

  RETURN v_conv;
END;
$$;

REVOKE ALL ON FUNCTION public.link_whatsapp_conversation_to_lead(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.link_whatsapp_conversation_to_lead(UUID, UUID) TO authenticated, service_role;

-- 2. Safeguarded Manual Retry for Failed Campaign Recipients
-- Respects suppression, consent, retry limits, and Rule D quarantine (never auto-retries sending_unknown)
CREATE OR REPLACE FUNCTION public.retry_failed_campaign_recipient(
  p_recipient_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_rec public.crm_campaign_recipients;
  v_is_suppressed BOOLEAN := false;
BEGIN
  IF v_uid IS NULL OR NOT public.is_crm_manager_or_admin(v_uid) THEN
    RAISE EXCEPTION 'Access denied: active CRM manager or admin required to retry campaign messages';
  END IF;

  SELECT * INTO v_rec
  FROM public.crm_campaign_recipients
  WHERE id = p_recipient_id
  FOR UPDATE;

  IF v_rec.id IS NULL THEN
    RAISE EXCEPTION 'Campaign recipient not found: %', p_recipient_id;
  END IF;

  IF v_rec.status = 'sending_unknown' THEN
    RAISE EXCEPTION 'Rule D Safeguard: sending_unknown recipients must be manually reconciled before any retry';
  END IF;

  IF v_rec.status <> 'failed' THEN
    RAISE EXCEPTION 'Only failed recipients can be re-queued (current status: %)', v_rec.status;
  END IF;

  IF v_rec.consent_status <> 'opted_in' THEN
    RAISE EXCEPTION 'Consent safeguard blocked retry: recipient consent_status is %', v_rec.consent_status;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.crm_whatsapp_suppressions s
    WHERE s.normalized_phone = v_rec.normalized_phone
  ) INTO v_is_suppressed;

  IF v_is_suppressed THEN
    UPDATE public.crm_campaign_recipients
    SET
      status = 'suppressed',
      consent_status = 'suppressed',
      last_error_code = 'SUPPRESSED_ON_RETRY',
      last_error_message = 'Blocked retry: phone exists in suppression / opt-out list',
      updated_at = pg_catalog.now()
    WHERE id = v_rec.id;

    UPDATE public.crm_campaigns
    SET
      failed_count = GREATEST(0, COALESCE(failed_count, 0) - 1),
      excluded_count = COALESCE(excluded_count, 0) + 1,
      updated_at = pg_catalog.now()
    WHERE id = v_rec.campaign_id;

    INSERT INTO public.crm_campaign_events (campaign_id, recipient_id, event_type, event_data)
    VALUES (
      v_rec.campaign_id,
      v_rec.id,
      'opt_out',
      pg_catalog.jsonb_build_object('actor_id', v_uid, 'normalized_phone', v_rec.normalized_phone, 'source', 'retry_blocked_suppressed')
    );

    RETURN pg_catalog.jsonb_build_object(
      'requeued', false,
      'status', 'suppressed',
      'reason', 'Phone number is in the WhatsApp suppression/opt-out list'
    );
  END IF;

  IF COALESCE(v_rec.attempt_count, 0) >= COALESCE(v_rec.max_retries, 3) THEN
    RAISE EXCEPTION 'Retry limit exhausted (% / % attempts)', v_rec.attempt_count, v_rec.max_retries;
  END IF;

  UPDATE public.crm_campaign_recipients
  SET
    status = 'queued',
    failed_at = NULL,
    locked_until = NULL,
    locked_by = NULL,
    deferral_retry_until = NULL,
    last_error_code = NULL,
    last_error_message = NULL,
    updated_at = pg_catalog.now()
  WHERE id = v_rec.id;

  UPDATE public.crm_campaigns
  SET
    queued_count = COALESCE(queued_count, 0) + 1,
    failed_count = GREATEST(0, COALESCE(failed_count, 0) - 1),
    status = CASE WHEN status IN ('completed', 'partially_completed', 'failed') THEN 'paused' ELSE status END,
    updated_at = pg_catalog.now()
  WHERE id = v_rec.campaign_id;

  INSERT INTO public.crm_campaign_events (campaign_id, recipient_id, event_type, event_data)
  VALUES (
    v_rec.campaign_id,
    v_rec.id,
    'manual_retry',
    pg_catalog.jsonb_build_object('actor_id', v_uid, 'previous_attempt_count', v_rec.attempt_count)
  );

  RETURN pg_catalog.jsonb_build_object(
    'requeued', true,
    'status', 'queued',
    'recipient_id', v_rec.id,
    'campaign_id', v_rec.campaign_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.retry_failed_campaign_recipient(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.retry_failed_campaign_recipient(UUID) TO authenticated, service_role;

-- 3. Scoped Lead WhatsApp & Campaign Summary (Hybrid CRM RLS Safe)
CREATE OR REPLACE FUNCTION public.get_lead_whatsapp_summary(
  p_lead_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_lead public.crm_leads;
  v_norm_phone TEXT;
  v_phone_tail TEXT;
  v_supp RECORD;
  v_pacing RECORD;
  v_conv public.crm_conversations;
  v_messages JSONB := '[]'::jsonb;
  v_campaigns JSONB := '[]'::jsonb;
BEGIN
  IF v_uid IS NULL OR NOT public.can_access_crm_lead(v_uid, p_lead_id) THEN
    RAISE EXCEPTION 'Access denied to lead WhatsApp summary';
  END IF;

  SELECT * INTO v_lead
  FROM public.crm_leads
  WHERE id = p_lead_id
  LIMIT 1;

  IF v_lead.id IS NULL THEN
    RETURN NULL;
  END IF;

  v_norm_phone := COALESCE(v_lead.normalized_phone, pg_catalog.regexp_replace(COALESCE(v_lead.phone, ''), '\D', '', 'g'));
  v_phone_tail := pg_catalog.right(v_norm_phone, 10);

  SELECT reason, suppressed_at INTO v_supp
  FROM public.crm_whatsapp_suppressions
  WHERE normalized_phone = v_norm_phone
     OR (v_phone_tail <> '' AND pg_catalog.right(normalized_phone, 10) = v_phone_tail)
  ORDER BY suppressed_at DESC
  LIMIT 1;

  SELECT last_crm_message_at, last_campaign_message_at INTO v_pacing
  FROM public.crm_whatsapp_recipient_pacing
  WHERE normalized_phone = v_norm_phone
     OR (v_phone_tail <> '' AND pg_catalog.right(normalized_phone, 10) = v_phone_tail)
  ORDER BY updated_at DESC
  LIMIT 1;

  SELECT * INTO v_conv
  FROM public.crm_conversations
  WHERE lead_id = p_lead_id
     OR (v_phone_tail <> '' AND pg_catalog.right(pg_catalog.regexp_replace(wa_id, '\D', '', 'g'), 10) = v_phone_tail)
  ORDER BY (lead_id = p_lead_id) DESC, last_message_at DESC
  LIMIT 1;

  IF v_conv.id IS NOT NULL THEN
    SELECT COALESCE(pg_catalog.jsonb_agg(to_jsonb(m) ORDER BY m.created_at ASC), '[]'::jsonb)
    INTO v_messages
    FROM (
      SELECT id, conversation_id, wa_message_id, direction, sender_type, sender_id, message_type, content, status, error_message, created_at
      FROM public.crm_messages
      WHERE conversation_id = v_conv.id
      ORDER BY created_at DESC
      LIMIT 15
    ) m;
  END IF;

  SELECT COALESCE(pg_catalog.jsonb_agg(row_to_json(t)), '[]'::jsonb)
  INTO v_campaigns
  FROM (
    SELECT
      r.id AS recipient_id,
      r.campaign_id,
      c.name AS campaign_name,
      c.template_name,
      r.status,
      r.consent_status,
      r.last_error_code,
      r.last_error_message,
      r.sent_at,
      r.delivered_at,
      r.read_at,
      r.failed_at,
      r.created_at
    FROM public.crm_campaign_recipients r
    JOIN public.crm_campaigns c ON c.id = r.campaign_id
    WHERE r.crm_lead_id = p_lead_id
       OR (v_norm_phone <> '' AND r.normalized_phone = v_norm_phone)
    ORDER BY r.created_at DESC
    LIMIT 20
  ) t;

  RETURN pg_catalog.jsonb_build_object(
    'lead_id', p_lead_id,
    'is_suppressed', (v_supp.reason IS NOT NULL),
    'suppression_reason', v_supp.reason,
    'suppressed_at', v_supp.suppressed_at,
    'last_crm_message_at', v_pacing.last_crm_message_at,
    'last_campaign_message_at', v_pacing.last_campaign_message_at,
    'conversation', CASE WHEN v_conv.id IS NOT NULL THEN to_jsonb(v_conv) ELSE NULL END,
    'recent_messages', v_messages,
    'campaign_touches', v_campaigns
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_lead_whatsapp_summary(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_lead_whatsapp_summary(UUID) TO authenticated, service_role;
