import { crmSupabase } from "@/integrations/supabase/crmClient";
import type {
  CrmConversation,
  CrmLead,
  CrmMessage,
  LeadWhatsAppSummary,
} from "@/types/crm";
import type {
  RawCampaignRecipientRecord,
  RawCampaignRecord,
  RawSuppressionRecord,
  WhatsAppCampaignIntelligenceDataset,
} from "./whatsappIntelligenceEngine";

export async function fetchLeadWhatsAppSummary(
  leadId: string
): Promise<LeadWhatsAppSummary | null> {
  const { data, error } = await crmSupabase.rpc("get_lead_whatsapp_summary", {
    p_lead_id: leadId,
  });

  if (error) throw error;
  return (data as unknown as LeadWhatsAppSummary | null) ?? null;
}

export async function linkWhatsAppConversationToLead(
  conversationId: string,
  leadId: string
): Promise<CrmConversation> {
  const { data, error } = await crmSupabase.rpc("link_whatsapp_conversation_to_lead", {
    p_conversation_id: conversationId,
    p_lead_id: leadId,
  });

  if (error) throw error;
  return data as unknown as CrmConversation;
}

export async function retryFailedCampaignRecipient(recipientId: string): Promise<{
  requeued: boolean;
  status: string;
  reason?: string;
}> {
  const { data, error } = await crmSupabase.rpc("retry_failed_campaign_recipient", {
    p_recipient_id: recipientId,
  });

  if (error) throw error;
  return (data ?? { requeued: false, status: "unknown" }) as {
    requeued: boolean;
    status: string;
    reason?: string;
  };
}

export async function fetchPhoneSuppressionStatus(
  waIdOrPhone: string
): Promise<{ isSuppressed: boolean; reason: string | null }> {
  const digits = waIdOrPhone.replace(/\D/g, "");
  const tail = digits.length >= 10 ? digits.slice(-10) : digits;
  if (!tail) return { isSuppressed: false, reason: null };

  const { data, error } = await crmSupabase
    .from("crm_whatsapp_suppressions")
    .select("reason, normalized_phone")
    .ilike("normalized_phone", `%${tail}`)
    .limit(1);

  if (error || !data || data.length === 0) {
    return { isSuppressed: false, reason: null };
  }
  return { isSuppressed: true, reason: data[0].reason || "customer_opt_out" };
}

export async function fetchWhatsAppCampaignIntelligenceDataset(): Promise<WhatsAppCampaignIntelligenceDataset> {
  const [campsRes, recipsRes, leadsRes, convsRes, msgsRes, suppRes] = await Promise.all([
    crmSupabase
      .from("crm_campaigns")
      .select(
        "id, name, template_name, status, total_recipients, eligible_recipients, sent_count, delivered_count, read_count, failed_count, excluded_count, opted_out_count, unknown_count, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(200),
    crmSupabase
      .from("crm_campaign_recipients")
      .select(
        "id, campaign_id, normalized_phone, customer_name, crm_lead_id, consent_status, status, attempt_count, max_retries, last_error_code, last_error_message, sent_at, delivered_at, read_at, failed_at, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(2000),
    crmSupabase
      .from("crm_leads")
      .select(
        "id, full_name, phone, normalized_phone, email, status, source, assigned_to, booking_value_inr, expected_revenue_inr, realized_revenue_inr, estimated_deal_value_inr, closed_at, last_contacted_at, created_at, updated_at"
      )
      .order("created_at", { ascending: false })
      .limit(2000),
    crmSupabase
      .from("crm_conversations")
      .select("*")
      .order("last_message_at", { ascending: false })
      .limit(500),
    crmSupabase
      .from("crm_messages")
      .select("id, conversation_id, wa_message_id, direction, sender_type, sender_id, message_type, content, media_url, status, error_message, created_at")
      .order("created_at", { ascending: false })
      .limit(2000),
    crmSupabase
      .from("crm_whatsapp_suppressions")
      .select("normalized_phone, reason")
      .limit(2000),
  ]);

  if (campsRes.error) throw campsRes.error;
  if (recipsRes.error) throw recipsRes.error;
  if (leadsRes.error) throw leadsRes.error;
  if (convsRes.error) throw convsRes.error;
  if (msgsRes.error) throw msgsRes.error;
  if (suppRes.error) throw suppRes.error;

  return {
    campaigns: (campsRes.data ?? []) as unknown as RawCampaignRecord[],
    recipients: (recipsRes.data ?? []) as unknown as RawCampaignRecipientRecord[],
    leads: (leadsRes.data ?? []) as unknown as CrmLead[],
    conversations: (convsRes.data ?? []) as unknown as CrmConversation[],
    messages: (msgsRes.data ?? []) as unknown as CrmMessage[],
    suppressions: (suppRes.data ?? []) as unknown as RawSuppressionRecord[],
  };
}
