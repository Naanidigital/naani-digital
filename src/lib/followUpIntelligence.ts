import type {
  CrmAlertStateRecord,
  CrmFollowUp,
  CrmIntelligenceAlert,
  CrmLead,
  CrmSiteVisit,
} from "@/types/crm";

export type FollowUpBucket =
  | "overdue"
  | "today"
  | "upcoming"
  | "completed"
  | "rescheduled"
  | "cancelled";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export const getIstDateString = (date: Date = new Date()): string => {
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  return ist.toISOString().slice(0, 10);
};

export const classifyFollowUpBucket = (
  followUp: Pick<CrmFollowUp, "status" | "scheduled_at">,
  now: Date = new Date()
): FollowUpBucket => {
  if (followUp.status === "completed") return "completed";
  if (followUp.status === "rescheduled") return "rescheduled";
  if (followUp.status === "cancelled") return "cancelled";

  const schedMs = new Date(followUp.scheduled_at).getTime();
  const nowMs = now.getTime();
  if (schedMs < nowMs) return "overdue";

  const schedIstDate = getIstDateString(new Date(schedMs));
  const todayIstDate = getIstDateString(now);
  if (schedIstDate === todayIstDate) return "today";

  return "upcoming";
};

export interface IntelligenceEvalInput {
  leads: CrmLead[];
  followUps: CrmFollowUp[];
  siteVisits: CrmSiteVisit[];
  alertStates: CrmAlertStateRecord[];
  now?: Date;
}

const HOURS_72_MS = 72 * 60 * 60 * 1000;
const HOURS_96_MS = 96 * 60 * 60 * 1000;
const HOURS_48_MS = 48 * 60 * 60 * 1000;

export const evaluateCrmIntelligenceAlerts = ({
  leads,
  followUps,
  siteVisits,
  alertStates,
  now = new Date(),
}: IntelligenceEvalInput): CrmIntelligenceAlert[] => {
  const nowMs = now.getTime();
  const todayIst = getIstDateString(now);
  const suppressedKeys = new Set(alertStates.map((s) => s.alert_key));
  const leadMap = new Map<string, CrmLead>(leads.map((l) => [l.id, l]));

  const alertMap = new Map<string, CrmIntelligenceAlert>();
  const register = (alert: CrmIntelligenceAlert) => {
    if (suppressedKeys.has(alert.alertKey)) return;
    if (!alertMap.has(alert.alertKey)) {
      alertMap.set(alert.alertKey, alert);
    }
  };

  // Track high-priority follow-ups & reschedules per lead objectively
  const urgentLeadIds = new Set<string>();
  const rescheduleCountByLead = new Map<string, number>();

  for (const fu of followUps) {
    const lead = leadMap.get(fu.lead_id);
    const leadLabel = lead?.full_name || lead?.phone || "Lead";
    const schedMs = new Date(fu.scheduled_at).getTime();

    if (fu.status === "pending" && (fu.priority === "high" || fu.priority === "urgent")) {
      urgentLeadIds.add(fu.lead_id);
    }
    if (fu.status === "rescheduled") {
      rescheduleCountByLead.set(fu.lead_id, (rescheduleCountByLead.get(fu.lead_id) ?? 0) + 1);
    }

    if (fu.status === "pending") {
      if (schedMs < nowMs) {
        register({
          alertKey: `followup_overdue:${fu.id}`,
          leadId: fu.lead_id,
          ruleType: "follow_up_overdue",
          severity: "high",
          title: `Overdue ${fu.follow_up_type} follow-up: ${leadLabel}`,
          description: `"${fu.purpose}" was due on ${new Date(schedMs).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}.`,
          entityId: fu.id,
          entityType: "follow_up",
          triggeredAt: fu.scheduled_at,
        });
      } else if (getIstDateString(new Date(schedMs)) === todayIst) {
        register({
          alertKey: `followup_due_today:${fu.id}`,
          leadId: fu.lead_id,
          ruleType: "follow_up_due_today",
          severity: "medium",
          title: `Follow-up due today: ${leadLabel}`,
          description: `"${fu.purpose}" scheduled today at ${new Date(schedMs).toLocaleString("en-IN", { hour: "2-digit", minute: "2-digit" })}.`,
          entityId: fu.id,
          entityType: "follow_up",
          triggeredAt: fu.scheduled_at,
        });
      }
    }
  }

  // Site Visit Rules
  for (const sv of siteVisits) {
    const lead = leadMap.get(sv.lead_id);
    const leadLabel = lead?.full_name || lead?.phone || "Lead";
    const projLabel = sv.project_name || "Property";

    if (sv.status === "rescheduled") {
      rescheduleCountByLead.set(sv.lead_id, (rescheduleCountByLead.get(sv.lead_id) ?? 0) + 1);
    }

    if (sv.status === "scheduled") {
      const visitAtMs = sv.visit_at
        ? new Date(sv.visit_at).getTime()
        : new Date(`${sv.visit_date}T${sv.visit_time}`).getTime();
      if (Number.isFinite(visitAtMs) && visitAtMs - nowMs <= HOURS_48_MS) {
        register({
          alertKey: `visit_unconfirmed:${sv.id}`,
          leadId: sv.lead_id,
          ruleType: "site_visit_unconfirmed",
          severity: "medium",
          title: `Unconfirmed site visit: ${leadLabel}`,
          description: `${projLabel} visit on ${sv.visit_date} at ${sv.visit_time.slice(0, 5)} is still in Scheduled state.`,
          entityId: sv.id,
          entityType: "site_visit",
          triggeredAt: sv.visit_at || `${sv.visit_date}T${sv.visit_time}`,
        });
      }
    }

    if (sv.status === "completed") {
      const missingFeedback = !sv.customer_feedback || !sv.customer_feedback.trim();
      const missingNext = (!sv.next_action || !sv.next_action.trim()) && !sv.next_follow_up_at;

      if (missingFeedback) {
        register({
          alertKey: `visit_missing_feedback:${sv.id}`,
          leadId: sv.lead_id,
          ruleType: "site_visit_missing_feedback",
          severity: "medium",
          title: `Missing feedback after visit: ${leadLabel}`,
          description: `${projLabel} visit on ${sv.visit_date} completed without customer feedback.`,
          entityId: sv.id,
          entityType: "site_visit",
          triggeredAt: sv.updated_at,
        });
      }

      if (missingNext) {
        register({
          alertKey: `visit_missing_next_action:${sv.id}`,
          leadId: sv.lead_id,
          ruleType: "site_visit_missing_next_action",
          severity: "medium",
          title: `No next action after visit: ${leadLabel}`,
          description: `${projLabel} visit completed with no recorded next action or next follow-up.`,
          entityId: sv.id,
          entityType: "site_visit",
          triggeredAt: sv.updated_at,
        });
      }
    }
  }

  // Lead-level Inactivity & Repeated Rescheduling Rules (strictly factual)
  for (const lead of leads) {
    if (lead.status === "closed_won" || lead.status === "closed_lost" || lead.status === "archived" || lead.status === "channel_partner") {
      continue;
    }

    const leadLabel = lead.full_name || lead.phone;
    const lastTouchMs = new Date(lead.last_contacted_at || lead.created_at).getTime();

    if (
      (lead.status === "qualified" ||
        lead.status === "site_visit_scheduled" ||
        lead.status === "site_visit_done" ||
        urgentLeadIds.has(lead.id)) &&
      nowMs - lastTouchMs > HOURS_72_MS
    ) {
      const days = Math.floor((nowMs - lastTouchMs) / (24 * 60 * 60 * 1000));
      register({
        alertKey: `hot_lead_no_recent_contact:${lead.id}`,
        leadId: lead.id,
        ruleType: "hot_lead_no_recent_contact",
        severity: "high",
        title: `Active lead inactive (${days}d): ${leadLabel}`,
        description: `Lead in "${lead.status.replace(/_/g, " ")}" stage has no recorded contact in ${days} days.`,
        entityId: lead.id,
        entityType: "lead",
        triggeredAt: lead.last_contacted_at || lead.created_at,
      });
    }

    if (lead.status === "negotiation") {
      const lastNegMs = new Date(lead.last_contacted_at || lead.updated_at).getTime();
      if (nowMs - lastNegMs > HOURS_96_MS) {
        const days = Math.floor((nowMs - lastNegMs) / (24 * 60 * 60 * 1000));
        register({
          alertKey: `negotiation_inactive:${lead.id}`,
          leadId: lead.id,
          ruleType: "negotiation_inactive",
          severity: "high",
          title: `Negotiation inactive (${days}d): ${leadLabel}`,
          description: `Lead in negotiation has had no logged contact or activity for ${days} days.`,
          entityId: lead.id,
          entityType: "lead",
          triggeredAt: lead.last_contacted_at || lead.updated_at,
        });
      }
    }

    const totalReschedules = rescheduleCountByLead.get(lead.id) ?? 0;
    if (totalReschedules >= 2) {
      register({
        alertKey: `repeated_rescheduling:${lead.id}`,
        leadId: lead.id,
        ruleType: "repeated_rescheduling",
        severity: "medium",
        title: `Repeated rescheduling (${totalReschedules}x): ${leadLabel}`,
        description: `${totalReschedules} follow-ups or site visits have been rescheduled for this prospect.`,
        entityId: lead.id,
        entityType: "lead",
        triggeredAt: now.toISOString(),
      });
    }
  }

  const sevRank = { high: 1, medium: 2, low: 3 };
  return Array.from(alertMap.values()).sort((a, b) => {
    const s = sevRank[a.severity] - sevRank[b.severity];
    if (s !== 0) return s;
    return new Date(b.triggeredAt).getTime() - new Date(a.triggeredAt).getTime();
  });
};
