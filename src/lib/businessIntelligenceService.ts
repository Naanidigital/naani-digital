import { crmSupabase } from "@/integrations/supabase/crmClient";
import type { Database } from "@/integrations/supabase/types";
import type { ForecastAssumptions } from "./businessIntelligenceEngine";

export type BiRuleRow = Database["public"]["Tables"]["crm_bi_automation_rules"]["Row"];
export type BiRunRow = Database["public"]["Tables"]["crm_bi_automation_runs"]["Row"];
export type BiNotificationRow = Database["public"]["Tables"]["crm_bi_notifications"]["Row"];

export interface BiCommandCentreDataset {
  rules: BiRuleRow[];
  runs: BiRunRow[];
  notifications: BiNotificationRow[];
  assumptions: ForecastAssumptions;
}

export const fetchBiCommandCentreDataset = async (): Promise<BiCommandCentreDataset> => {
  const [rulesRes, runsRes, notifRes, assumpRes] = await Promise.all([
    crmSupabase.from("crm_bi_automation_rules").select("*").order("category", { ascending: true }),
    crmSupabase.from("crm_bi_automation_runs").select("*").order("created_at", { ascending: false }).limit(20),
    crmSupabase.from("crm_bi_notifications").select("*").order("created_at", { ascending: false }).limit(50),
    crmSupabase.from("crm_bi_forecast_assumptions").select("*").eq("id", "default").maybeSingle(),
  ]);

  if (rulesRes.error) throw rulesRes.error;

  const a = assumpRes.data;
  return {
    rules: rulesRes.data ?? [],
    runs: runsRes.data ?? [],
    notifications: notifRes.data ?? [],
    assumptions: {
      new_weight: Number(a?.new_weight ?? 0.1),
      contacted_weight: Number(a?.contacted_weight ?? 0.2),
      qualified_weight: Number(a?.qualified_weight ?? 0.4),
      site_visit_weight: Number(a?.site_visit_weight ?? 0.55),
      negotiation_weight: Number(a?.negotiation_weight ?? 0.75),
      monthly_booking_target: Number(a?.monthly_booking_target ?? 5),
    },
  };
};

export const markBiNotificationRead = async (notificationId: string) => {
  const { data, error } = await crmSupabase.rpc("mark_bi_notification_read_phase10", {
    p_notification_id: notificationId,
  });
  if (error) throw error;
  return data as BiNotificationRow;
};
