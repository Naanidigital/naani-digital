import { crmSupabase } from "@/integrations/supabase/crmClient";
import type { Database } from "@/integrations/supabase/types";
import type {
  CrmAlertStateRecord,
  CrmFollowUp,
  CrmLead,
  CrmProjectCatalogItem,
  CrmSiteVisit,
  FollowUpPriority,
  FollowUpType,
  InterestLevelAfterVisit,
  StaffProfile,
} from "@/types/crm";
import { fetchFullProjectsCatalog, fetchStaffDirectory } from "./crmLeadsService";

export interface CreateFollowUpInput {
  lead_id: string;
  assigned_to?: string | null;
  scheduled_at: string;
  follow_up_type: FollowUpType;
  purpose: string;
  notes?: string | null;
  priority: FollowUpPriority;
}

export interface CreateSiteVisitInput {
  lead_id: string;
  project_id?: string | null;
  project_name?: string | null;
  visit_date: string; // YYYY-MM-DD
  visit_time: string; // HH:MM
  assigned_to?: string | null;
  meeting_point?: string | null;
  notes?: string | null;
}

export interface CompleteSiteVisitInput {
  customer_attended: boolean;
  customer_feedback: string;
  interest_level_after: InterestLevelAfterVisit;
  next_action?: string | null;
  next_follow_up_at?: string | null;
  notes?: string | null;
}

export const fetchFollowUpsForLead = async (leadId: string): Promise<CrmFollowUp[]> => {
  const { data, error } = await crmSupabase
    .from("crm_follow_ups")
    .select("*")
    .eq("lead_id", leadId)
    .order("scheduled_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as CrmFollowUp[];
};

export const createFollowUp = async (input: CreateFollowUpInput): Promise<CrmFollowUp> => {
  const { data, error } = await crmSupabase
    .from("crm_follow_ups")
    .insert({
      lead_id: input.lead_id,
      assigned_to: input.assigned_to || null,
      scheduled_at: input.scheduled_at,
      follow_up_type: input.follow_up_type,
      purpose: input.purpose.trim(),
      notes: input.notes?.trim() || null,
      priority: input.priority,
      status: "pending",
    })
    .select("*")
    .single();

  if (error) throw error;
  return data as CrmFollowUp;
};

export const completeFollowUp = async (
  followUpId: string,
  notes?: string
): Promise<CrmFollowUp> => {
  const patch: Database["public"]["Tables"]["crm_follow_ups"]["Update"] = {
    status: "completed",
  };
  if (notes !== undefined && notes.trim()) {
    patch.notes = notes.trim();
  }
  const { data, error } = await crmSupabase
    .from("crm_follow_ups")
    .update(patch)
    .eq("id", followUpId)
    .select("*")
    .single();

  if (error) throw error;
  return data as CrmFollowUp;
};

export const cancelFollowUp = async (
  followUpId: string,
  notes?: string
): Promise<CrmFollowUp> => {
  const patch: Database["public"]["Tables"]["crm_follow_ups"]["Update"] = {
    status: "cancelled",
  };
  if (notes !== undefined && notes.trim()) {
    patch.notes = notes.trim();
  }
  const { data, error } = await crmSupabase
    .from("crm_follow_ups")
    .update(patch)
    .eq("id", followUpId)
    .select("*")
    .single();

  if (error) throw error;
  return data as CrmFollowUp;
};

export const rescheduleFollowUp = async (
  followUpId: string,
  newScheduledAtIso: string,
  notes?: string
): Promise<CrmFollowUp> => {
  const { data, error } = await crmSupabase.rpc("reschedule_crm_follow_up", {
    p_follow_up_id: followUpId,
    p_new_scheduled_at: newScheduledAtIso,
    p_notes: notes?.trim() || null,
  });

  if (error) throw error;
  return data as CrmFollowUp;
};

export const fetchSiteVisitsForLead = async (leadId: string): Promise<CrmSiteVisit[]> => {
  const { data, error } = await crmSupabase
    .from("crm_site_visits")
    .select("*")
    .eq("lead_id", leadId)
    .order("visit_date", { ascending: false })
    .order("visit_time", { ascending: false });

  if (error) throw error;
  return (data ?? []) as CrmSiteVisit[];
};

export const createSiteVisit = async (input: CreateSiteVisitInput): Promise<CrmSiteVisit> => {
  const { data, error } = await crmSupabase
    .from("crm_site_visits")
    .insert({
      lead_id: input.lead_id,
      project_id: input.project_id || null,
      project_name: input.project_name?.trim() || null,
      visit_date: input.visit_date,
      visit_time: input.visit_time,
      assigned_to: input.assigned_to || null,
      meeting_point: input.meeting_point?.trim() || null,
      notes: input.notes?.trim() || null,
      status: "scheduled",
    })
    .select("*")
    .single();

  if (error) throw error;
  return data as CrmSiteVisit;
};

export const confirmSiteVisit = async (visitId: string): Promise<CrmSiteVisit> => {
  const { data, error } = await crmSupabase
    .from("crm_site_visits")
    .update({ status: "confirmed" })
    .eq("id", visitId)
    .select("*")
    .single();

  if (error) throw error;
  return data as CrmSiteVisit;
};

export const completeSiteVisit = async (
  visit: CrmSiteVisit,
  input: CompleteSiteVisitInput
): Promise<CrmSiteVisit> => {
  const { data, error } = await crmSupabase
    .from("crm_site_visits")
    .update({
      status: "completed",
      customer_attended: input.customer_attended,
      customer_feedback: input.customer_feedback.trim() || null,
      interest_level_after: input.interest_level_after,
      next_action: input.next_action?.trim() || null,
      next_follow_up_at: input.next_follow_up_at || null,
      notes: input.notes !== undefined ? input.notes?.trim() || null : visit.notes,
    })
    .eq("id", visit.id)
    .select("*")
    .single();

  if (error) throw error;

  // Automatically create next follow-up if requested after site visit
  if (input.next_follow_up_at) {
    await createFollowUp({
      lead_id: visit.lead_id,
      assigned_to: visit.assigned_to,
      scheduled_at: input.next_follow_up_at,
      follow_up_type: "call",
      purpose:
        input.next_action?.trim() ||
        `Post-visit follow-up (${visit.project_name || "Site Visit"})`,
      notes: input.customer_feedback.trim() || null,
      priority: input.interest_level_after === "high" ? "high" : "medium",
    });
  }

  return data as CrmSiteVisit;
};

export const markSiteVisitNoShow = async (
  visit: CrmSiteVisit,
  notes?: string,
  nextFollowUpAtIso?: string | null
): Promise<CrmSiteVisit> => {
  const { data, error } = await crmSupabase
    .from("crm_site_visits")
    .update({
      status: "no_show",
      customer_attended: false,
      notes: notes?.trim() || visit.notes,
      next_follow_up_at: nextFollowUpAtIso || visit.next_follow_up_at,
    })
    .eq("id", visit.id)
    .select("*")
    .single();

  if (error) throw error;

  if (nextFollowUpAtIso) {
    await createFollowUp({
      lead_id: visit.lead_id,
      assigned_to: visit.assigned_to,
      scheduled_at: nextFollowUpAtIso,
      follow_up_type: "call",
      purpose: `Reconnect after site visit no-show (${visit.project_name || "Visit"})`,
      notes: notes?.trim() || null,
      priority: "high",
    });
  }

  return data as CrmSiteVisit;
};

export const cancelSiteVisit = async (
  visitId: string,
  notes?: string
): Promise<CrmSiteVisit> => {
  const patch: Database["public"]["Tables"]["crm_site_visits"]["Update"] = {
    status: "cancelled",
  };
  if (notes !== undefined && notes.trim()) patch.notes = notes.trim();
  const { data, error } = await crmSupabase
    .from("crm_site_visits")
    .update(patch)
    .eq("id", visitId)
    .select("*")
    .single();

  if (error) throw error;
  return data as CrmSiteVisit;
};

export const rescheduleSiteVisit = async (
  visitId: string,
  newDate: string,
  newTime: string,
  meetingPoint?: string,
  notes?: string
): Promise<CrmSiteVisit> => {
  const { data, error } = await crmSupabase.rpc("reschedule_crm_site_visit", {
    p_visit_id: visitId,
    p_new_date: newDate,
    p_new_time: newTime,
    p_meeting_point: meetingPoint?.trim() || null,
    p_notes: notes?.trim() || null,
  });

  if (error) throw error;
  return data as CrmSiteVisit;
};

export const resolveIntelligenceAlert = async (
  alertKey: string,
  leadId: string,
  ruleType: string,
  state: "dismissed" | "resolved",
  note?: string
): Promise<CrmAlertStateRecord> => {
  const { data, error } = await crmSupabase.rpc("resolve_crm_alert", {
    p_alert_key: alertKey,
    p_lead_id: leadId,
    p_rule_type: ruleType,
    p_state: state,
    p_note: note?.trim() || null,
  });

  if (error) throw error;
  return data as CrmAlertStateRecord;
};

export interface FollowUpDashboardDataset {
  leads: CrmLead[];
  followUps: CrmFollowUp[];
  siteVisits: CrmSiteVisit[];
  alertStates: CrmAlertStateRecord[];
  staffDirectory: StaffProfile[];
  projectsCatalog: CrmProjectCatalogItem[];
}

export const fetchFollowUpDashboardDataset = async (): Promise<FollowUpDashboardDataset> => {
  const [leadsRes, fuRes, svRes, alertsRes, staffDirectory, projectsCatalog] =
    await Promise.all([
      crmSupabase
        .from("crm_leads")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(1000),
      crmSupabase
        .from("crm_follow_ups")
        .select("*")
        .order("scheduled_at", { ascending: true })
        .limit(1000),
      crmSupabase
        .from("crm_site_visits")
        .select("*")
        .order("visit_date", { ascending: false })
        .order("visit_time", { ascending: false })
        .limit(1000),
      crmSupabase
        .from("crm_alert_states")
        .select("*")
        .limit(1000),
      fetchStaffDirectory().catch(() => []),
      fetchFullProjectsCatalog().catch(() => []),
    ]);

  if (leadsRes.error) throw leadsRes.error;
  if (fuRes.error) throw fuRes.error;
  if (svRes.error) throw svRes.error;
  if (alertsRes.error) throw alertsRes.error;

  return {
    leads: (leadsRes.data ?? []) as CrmLead[],
    followUps: (fuRes.data ?? []) as CrmFollowUp[],
    siteVisits: (svRes.data ?? []) as CrmSiteVisit[],
    alertStates: (alertsRes.data ?? []) as CrmAlertStateRecord[],
    staffDirectory,
    projectsCatalog,
  };
};
