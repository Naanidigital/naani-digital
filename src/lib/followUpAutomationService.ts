import { crmSupabase } from "@/integrations/supabase/crmClient";
import type { AutomationRuleRow, FollowUpRecommendation } from "./followUpAutomationEngine";

export const fetchFollowUpAutomationRules = async (): Promise<AutomationRuleRow[]> => {
  const { data, error } = await crmSupabase
    .from("crm_followup_automation_rules")
    .select("*")
    .order("rule_key", { ascending: true });

  if (error) throw error;
  return (data ?? []) as AutomationRuleRow[];
};

export const toggleFollowUpAutomationRule = async (
  ruleKey: string,
  isEnabled: boolean
): Promise<AutomationRuleRow> => {
  const { data, error } = await crmSupabase.rpc("toggle_followup_rule_phase7d", {
    p_rule_key: ruleKey,
    p_is_enabled: isEnabled,
  });

  if (error) throw error;
  return data as AutomationRuleRow;
};

export const createTaskFromRecommendation = async (
  rec: FollowUpRecommendation,
  overrideScheduledAt?: string
): Promise<{ recommendationId: string; followUpId: string }> => {
  const { data: upserted, error: upsertErr } = await crmSupabase
    .from("crm_followup_recommendations")
    .upsert(
      {
        recommendation_key: rec.recommendationKey,
        lead_id: rec.leadId,
        assigned_to: rec.assignedTo,
        rule_key: rec.ruleKey,
        priority_score: rec.priorityScore,
        urgency_tier: rec.urgencyTier,
        reason_summary: rec.reasonSummary,
        recommended_action: rec.recommendedAction,
        recommended_channel: rec.recommendedChannel,
        recommended_due_at: rec.recommendedDueAt,
        status: "open",
      },
      { onConflict: "recommendation_key" }
    )
    .select("id")
    .single();

  if (upsertErr) throw upsertErr;

  const { data: rpcRes, error: rpcErr } = await crmSupabase.rpc(
    "accept_followup_recommendation_phase7d",
    {
      p_recommendation_id: upserted.id,
      p_scheduled_at: overrideScheduledAt ?? rec.recommendedDueAt,
      p_follow_up_type: rec.recommendedChannel,
      p_notes: rec.reasonSummary,
    }
  );

  if (rpcErr) throw rpcErr;
  const payload = rpcRes as { recommendation_id: string; follow_up_id: string };
  return {
    recommendationId: payload.recommendation_id,
    followUpId: payload.follow_up_id,
  };
};

export const dismissRecommendation = async (
  rec: FollowUpRecommendation,
  reason = "Dismissed from Follow-Up Queue"
): Promise<void> => {
  const { data: upserted, error: upsertErr } = await crmSupabase
    .from("crm_followup_recommendations")
    .upsert(
      {
        recommendation_key: rec.recommendationKey,
        lead_id: rec.leadId,
        assigned_to: rec.assignedTo,
        rule_key: rec.ruleKey,
        priority_score: rec.priorityScore,
        urgency_tier: rec.urgencyTier,
        reason_summary: rec.reasonSummary,
        recommended_action: rec.recommendedAction,
        recommended_channel: rec.recommendedChannel,
        recommended_due_at: rec.recommendedDueAt,
        status: "open",
      },
      { onConflict: "recommendation_key" }
    )
    .select("id")
    .single();

  if (upsertErr) throw upsertErr;

  const { error: rpcErr } = await crmSupabase.rpc("dismiss_followup_recommendation_phase7d", {
    p_recommendation_id: upserted.id,
    p_reason: reason,
  });

  if (rpcErr) throw rpcErr;
};
