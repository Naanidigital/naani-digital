import { crmSupabase } from "@/integrations/supabase/crmClient";
import {
  DEFAULT_ATTRIBUTION_CONFIG,
  type ExpenseCategoryKey,
  type Phase7cAttributionConfig,
  type Phase7cCampaignRow,
  type Phase7cConversationRow,
  type Phase7cDataset,
  type Phase7cExpenseRow,
  type Phase7cLeadRow,
  type Phase7cManualOverrideRow,
  type Phase7cMessageRow,
  type Phase7cRecipientRow,
  type Phase7cSiteVisitRow,
} from "./campaignRevenueAttributionEngine";

export interface Phase7cAdjustmentLogRow {
  id: string;
  lead_id: string;
  previous_campaign_id: string | null;
  new_campaign_id: string | null;
  attribution_model: string;
  reason: string;
  actor_email: string | null;
  created_at: string;
}

export async function fetchPhase7cDataset(): Promise<{
  dataset: Phase7cDataset;
  adjustments: Phase7cAdjustmentLogRow[];
}> {
  const [campsRes, recipsRes, leadsRes, visitsRes, convsRes, msgsRes] = await Promise.all([
    crmSupabase
      .from("crm_campaigns")
      .select(
        "id, name, campaign_type, campaign_category, project_id, owner_id, created_by, status, is_test_fixture, total_recipients, eligible_recipients, queued_count, sent_count, delivered_count, read_count, failed_count, unknown_count, excluded_count, opted_out_count, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(500),
    crmSupabase
      .from("crm_campaign_recipients")
      .select(
        "id, campaign_id, normalized_phone, customer_name, crm_lead_id, consent_status, status, sent_at, delivered_at, read_at, failed_at, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(5000),
    crmSupabase
      .from("crm_leads")
      .select(
        "id, full_name, phone, normalized_phone, status, source, assigned_to, project_id, project_name, estimated_deal_value_inr, booking_value_inr, expected_revenue_inr, realized_revenue_inr, closed_at, created_at, updated_at"
      )
      .order("created_at", { ascending: false })
      .limit(3000),
    crmSupabase
      .from("crm_site_visits")
      .select("id, lead_id, project_id, status, visit_date, created_at")
      .limit(3000),
    crmSupabase
      .from("crm_conversations")
      .select("id, lead_id, wa_id")
      .limit(2000),
    crmSupabase
      .from("crm_messages")
      .select("id, conversation_id, direction, sender_type, created_at")
      .eq("direction", "inbound")
      .limit(5000),
  ]);

  if (campsRes.error) throw campsRes.error;
  if (recipsRes.error) throw recipsRes.error;
  if (leadsRes.error) throw leadsRes.error;
  if (visitsRes.error) throw visitsRes.error;
  if (convsRes.error) throw convsRes.error;
  if (msgsRes.error) throw msgsRes.error;

  const [expRes, ovRes, cfgRes, adjRes, staffRes, projRes] = await Promise.all([
    crmSupabase
      .from("crm_campaign_expenses")
      .select("id, campaign_id, expense_category, amount_inr, expense_date, description")
      .order("expense_date", { ascending: false })
      .limit(2000),
    crmSupabase
      .from("crm_campaign_attribution_events")
      .select(
        "id, lead_id, campaign_id, attribution_model, is_active, is_manual_adjustment, adjustment_reason, source_event_at"
      )
      .eq("is_active", true)
      .eq("is_manual_adjustment", true)
      .limit(2000),
    crmSupabase
      .from("crm_attribution_config")
      .select("*")
      .eq("id", "default")
      .maybeSingle(),
    crmSupabase
      .from("crm_campaign_attribution_adjustments")
      .select("id, lead_id, previous_campaign_id, new_campaign_id, attribution_model, reason, actor_email, created_at")
      .order("created_at", { ascending: false })
      .limit(100),
    crmSupabase
      .from("staff_profiles")
      .select("user_id, full_name")
      .limit(500),
    crmSupabase
      .from("projects")
      .select("id, name")
      .limit(500),
  ]);

  const staffNames: Record<string, string> = {};
  for (const s of staffRes.data || []) {
    staffNames[s.user_id] = s.full_name;
  }

  const projectNames: Record<string, string> = {};
  for (const p of projRes.data || []) {
    projectNames[p.id] = p.name;
  }

  const config: Phase7cAttributionConfig = cfgRes.data
    ? {
        first_touch_window_days: cfgRes.data.first_touch_window_days,
        last_touch_window_days: cfgRes.data.last_touch_window_days,
        assisted_window_days: cfgRes.data.assisted_window_days,
        require_interaction_evidence: cfgRes.data.require_interaction_evidence,
        exclude_test_fixtures_by_default: cfgRes.data.exclude_test_fixtures_by_default,
      }
    : DEFAULT_ATTRIBUTION_CONFIG;

  return {
    dataset: {
      campaigns: (campsRes.data || []) as unknown as Phase7cCampaignRow[],
      recipients: (recipsRes.data || []) as unknown as Phase7cRecipientRow[],
      leads: (leadsRes.data || []) as unknown as Phase7cLeadRow[],
      siteVisits: (visitsRes.data || []) as unknown as Phase7cSiteVisitRow[],
      conversations: (convsRes.data || []) as unknown as Phase7cConversationRow[],
      messages: (msgsRes.data || []) as unknown as Phase7cMessageRow[],
      expenses: (expRes.data || []) as unknown as Phase7cExpenseRow[],
      manualOverrides: (ovRes.data || []) as unknown as Phase7cManualOverrideRow[],
      staffNames,
      projectNames,
      config,
    },
    adjustments: (adjRes.data || []) as unknown as Phase7cAdjustmentLogRow[],
  };
}

export async function addCampaignExpensePhase7c(params: {
  campaignId: string;
  category: ExpenseCategoryKey;
  amountInr: number;
  expenseDate?: string;
  description?: string;
}): Promise<Phase7cExpenseRow> {
  const { data, error } = await crmSupabase.rpc("add_campaign_expense_phase7c", {
    p_campaign_id: params.campaignId,
    p_expense_category: params.category,
    p_amount_inr: params.amountInr,
    p_expense_date: params.expenseDate || new Date().toISOString().slice(0, 10),
    p_description: params.description?.trim() || null,
  });
  if (error) throw error;
  return data as unknown as Phase7cExpenseRow;
}

export async function deleteCampaignExpensePhase7c(expenseId: string): Promise<boolean> {
  const { data, error } = await crmSupabase.rpc("delete_campaign_expense_phase7c", {
    p_expense_id: expenseId,
  });
  if (error) throw error;
  return Boolean(data);
}

export async function upsertAttributionConfigPhase7c(
  config: Phase7cAttributionConfig
): Promise<Phase7cAttributionConfig> {
  const { data, error } = await crmSupabase.rpc("upsert_attribution_config_phase7c", {
    p_first_touch_window_days: config.first_touch_window_days,
    p_last_touch_window_days: config.last_touch_window_days,
    p_assisted_window_days: config.assisted_window_days,
    p_require_interaction_evidence: config.require_interaction_evidence,
    p_exclude_test_fixtures_by_default: config.exclude_test_fixtures_by_default,
  });
  if (error) throw error;
  return data as unknown as Phase7cAttributionConfig;
}

export async function adjustLeadAttributionPhase7c(params: {
  leadId: string;
  newCampaignId: string;
  attributionModel: "first_touch" | "last_touch" | "assisted";
  reason: string;
}): Promise<void> {
  const { error } = await crmSupabase.rpc("adjust_lead_campaign_attribution_phase7c", {
    p_lead_id: params.leadId,
    p_new_campaign_id: params.newCampaignId,
    p_attribution_model: params.attributionModel,
    p_reason: params.reason.trim(),
  });
  if (error) throw error;
}
