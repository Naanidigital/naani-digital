-- ==============================================================================
-- ROLLBACK FOR: 20261216000009_phase7_whatsapp_crm_intelligence.sql
-- Removes Phase 7 RPC helpers & indexes without altering any existing WhatsApp,
-- conversation, message, campaign, suppression, or lead records.
-- ==============================================================================

DROP FUNCTION IF EXISTS public.get_lead_whatsapp_summary(UUID);
DROP FUNCTION IF EXISTS public.retry_failed_campaign_recipient(UUID);
DROP FUNCTION IF EXISTS public.link_whatsapp_conversation_to_lead(UUID, UUID);

DROP INDEX IF EXISTS public.idx_crm_messages_failed_time;
DROP INDEX IF EXISTS public.idx_crm_campaign_recipients_crm_lead;
