// Pure Phase 7D Engine: Deterministic Intelligent Follow-Up Automation & Next Best Action
// Zero automatic WhatsApp or SMS dispatch — recommendations & task creation only.

export type UrgencyTier = "critical" | "high" | "medium" | "low";
export type RecommendedChannel = "call" | "whatsapp" | "meeting" | "email";

export interface AutomationRuleRow {
  rule_key: string;
  name: string;
  description: string;
  trigger_type: string;
  inactivity_hours: number;
  due_offset_hours: number;
  recommended_channel: RecommendedChannel;
  recommended_priority: "low" | "medium" | "high" | "urgent";
  is_enabled: boolean;
  auto_dispatch_messaging: boolean;
}

export interface AutomationLeadInput {
  id: string;
  full_name?: string | null;
  phone: string;
  status: string;
  priority?: string | null;
  assigned_to?: string | null;
  project_name?: string | null;
  last_contacted_at?: string | null;
  created_at: string;
  updated_at?: string | null;
}

export interface AutomationFollowUpInput {
  id: string;
  lead_id: string;
  assigned_to?: string | null;
  scheduled_at: string;
  follow_up_type: string;
  status: string;
  priority: string;
  completed_at?: string | null;
}

export interface AutomationSiteVisitInput {
  id: string;
  lead_id: string;
  project_name?: string | null;
  visit_date: string;
  status: string;
  interest_level_after?: string | null;
  customer_feedback?: string | null;
  next_action?: string | null;
}

export interface FollowUpRecommendation {
  recommendationKey: string;
  leadId: string;
  leadName: string;
  leadPhone: string;
  leadStatus: string;
  assignedTo: string | null;
  projectName: string | null;
  ruleKey: string;
  ruleName: string;
  priorityScore: number; // 0-100 deterministic score
  urgencyTier: UrgencyTier;
  reasonSummary: string;
  recommendedAction: string;
  recommendedChannel: RecommendedChannel;
  recommendedDueAt: string;
  inactiveHours: number | null;
  overdueCount: number;
}

export interface FollowUpConversionMetrics {
  totalFollowUps: number;
  completedCount: number;
  overdueCount: number;
  rescheduledCount: number;
  completionRatePct: number | null;
  leadsWithFollowUpCount: number;
  leadsWithSiteVisitCount: number;
  leadsClosedWonCount: number;
  followUpToVisitRatePct: number | null;
  followUpToBookingRatePct: number | null;
}

export interface FollowUpAutomationResult {
  recommendations: FollowUpRecommendation[];
  metrics: FollowUpConversionMetrics;
  countsByRule: Record<string, number>;
  criticalCount: number;
  highCount: number;
}

const HOUR_MS = 3_600_000;
const CLOSED_STATUSES = new Set(["closed_won", "closed_lost", "lost", "junk", "archived", "channel_partner"]);

function tierFromScore(score: number): UrgencyTier {
  if (score >= 85) return "critical";
  if (score >= 65) return "high";
  if (score >= 40) return "medium";
  return "low";
}

function clampScore(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

export function evaluateFollowUpAutomation(input: {
  leads: AutomationLeadInput[];
  followUps: AutomationFollowUpInput[];
  siteVisits: AutomationSiteVisitInput[];
  rules: AutomationRuleRow[];
  requirementLeadIds?: Set<string>;
  now?: Date;
}): FollowUpAutomationResult {
  const now = input.now ?? new Date();
  const nowMs = now.getTime();
  const ruleMap = new Map(input.rules.map((r) => [r.rule_key, r]));
  const reqSet = input.requirementLeadIds ?? new Set<string>();

  const followUpsByLead = new Map<string, AutomationFollowUpInput[]>();
  for (const fu of input.followUps) {
    const arr = followUpsByLead.get(fu.lead_id) ?? [];
    arr.push(fu);
    followUpsByLead.set(fu.lead_id, arr);
  }

  const visitsByLead = new Map<string, AutomationSiteVisitInput[]>();
  for (const sv of input.siteVisits) {
    const arr = visitsByLead.get(sv.lead_id) ?? [];
    arr.push(sv);
    visitsByLead.set(sv.lead_id, arr);
  }

  const recommendations: FollowUpRecommendation[] = [];
  const countsByRule: Record<string, number> = {};

  for (const lead of input.leads) {
    if (CLOSED_STATUSES.has(lead.status)) continue;

    const leadFollowUps = followUpsByLead.get(lead.id) ?? [];
    const leadVisits = visitsByLead.get(lead.id) ?? [];
    const pendingFollowUps = leadFollowUps.filter((f) => f.status === "pending");
    const overdueFollowUps = pendingFollowUps.filter(
      (f) => new Date(f.scheduled_at).getTime() < nowMs
    );
    const hasPendingFuture = pendingFollowUps.some(
      (f) => new Date(f.scheduled_at).getTime() >= nowMs
    );

    const lastTouchIso = lead.last_contacted_at || lead.updated_at || lead.created_at;
    const inactiveHours = Math.max(0, Math.floor((nowMs - new Date(lastTouchIso).getTime()) / HOUR_MS));
    const hasReqs = reqSet.has(lead.id);
    const isHot = lead.priority === "hot" || lead.status === "negotiation";

    let chosen: Omit<
      FollowUpRecommendation,
      "leadId" | "leadName" | "leadPhone" | "leadStatus" | "assignedTo" | "projectName" | "inactiveHours" | "overdueCount"
    > | null = null;

    // 1. Overdue follow-up escalation (highest priority)
    const overdueRule = ruleMap.get("overdue_followup_escalation");
    if (overdueRule?.is_enabled && overdueFollowUps.length > 0) {
      const score = clampScore(78 + Math.min(12, overdueFollowUps.length * 6) + (isHot ? 10 : 0));
      chosen = {
        recommendationKey: `lead:${lead.id}:rule:overdue_followup_escalation`,
        ruleKey: overdueRule.rule_key,
        ruleName: overdueRule.name,
        priorityScore: score,
        urgencyTier: tierFromScore(score),
        reasonSummary: `${overdueFollowUps.length} overdue follow-up task${overdueFollowUps.length > 1 ? "s" : ""}`,
        recommendedAction: "Complete or reschedule overdue follow-up call",
        recommendedChannel: overdueRule.recommended_channel,
        recommendedDueAt: new Date(nowMs + overdueRule.due_offset_hours * HOUR_MS).toISOString(),
      };
    }

    // 2. Post-visit high-interest follow-up (completed visit with no pending follow-up)
    const postVisitRule = ruleMap.get("post_visit_high_interest_24h");
    if (!chosen && postVisitRule?.is_enabled && !hasPendingFuture) {
      const completedHighVisit = leadVisits.find(
        (v) =>
          v.status === "completed" &&
          (v.interest_level_after === "high" || v.interest_level_after === "medium")
      );
      if (completedHighVisit) {
        const score = clampScore(
          82 + (completedHighVisit.interest_level_after === "high" ? 10 : 0) + (hasReqs ? 5 : 0)
        );
        chosen = {
          recommendationKey: `lead:${lead.id}:rule:post_visit_high_interest_24h`,
          ruleKey: postVisitRule.rule_key,
          ruleName: postVisitRule.name,
          priorityScore: score,
          urgencyTier: tierFromScore(score),
          reasonSummary: `Completed site visit (${completedHighVisit.interest_level_after} interest) with no next follow-up`,
          recommendedAction: "Send pricing & unit availability and schedule closing call",
          recommendedChannel: postVisitRule.recommended_channel,
          recommendedDueAt: new Date(nowMs + postVisitRule.due_offset_hours * HOUR_MS).toISOString(),
        };
      }
    }

    // 3. Site visit no-show re-engagement
    const noShowRule = ruleMap.get("post_visit_no_show_reengage");
    if (!chosen && noShowRule?.is_enabled && !hasPendingFuture) {
      const noShowVisit = leadVisits.find((v) => v.status === "no_show");
      if (noShowVisit) {
        const score = clampScore(70 + (isHot ? 10 : 0));
        chosen = {
          recommendationKey: `lead:${lead.id}:rule:post_visit_no_show_reengage`,
          ruleKey: noShowRule.rule_key,
          ruleName: noShowRule.name,
          priorityScore: score,
          urgencyTier: tierFromScore(score),
          reasonSummary: "Site visit marked no-show without a follow-up task",
          recommendedAction: "Call buyer to re-engage and reschedule site visit",
          recommendedChannel: noShowRule.recommended_channel,
          recommendedDueAt: new Date(nowMs + noShowRule.due_offset_hours * HOUR_MS).toISOString(),
        };
      }
    }

    // 4. Negotiation stalled (>= 72h)
    const negRule = ruleMap.get("negotiation_stalled_72h");
    if (!chosen && negRule?.is_enabled && lead.status === "negotiation" && !hasPendingFuture && inactiveHours >= negRule.inactivity_hours) {
      const score = clampScore(85 + (hasReqs ? 5 : 0));
      chosen = {
        recommendationKey: `lead:${lead.id}:rule:negotiation_stalled_72h`,
        ruleKey: negRule.rule_key,
        ruleName: negRule.name,
        priorityScore: score,
        urgencyTier: tierFromScore(score),
        reasonSummary: `Negotiation buyer inactive for ${inactiveHours}h with no pending follow-up`,
        recommendedAction: "Follow up on deal terms and booking confirmation",
        recommendedChannel: negRule.recommended_channel,
        recommendedDueAt: new Date(nowMs + negRule.due_offset_hours * HOUR_MS).toISOString(),
      };
    }

    // 5. Hot/Qualified lead inactivity (>= 48h)
    const hotRule = ruleMap.get("hot_lead_inactivity_48h");
    if (
      !chosen &&
      hotRule?.is_enabled &&
      (isHot || lead.status === "qualified") &&
      !hasPendingFuture &&
      inactiveHours >= hotRule.inactivity_hours
    ) {
      const score = clampScore(68 + (lead.priority === "hot" ? 12 : 0) + (hasReqs ? 5 : 0));
      chosen = {
        recommendationKey: `lead:${lead.id}:rule:hot_lead_inactivity_48h`,
        ruleKey: hotRule.rule_key,
        ruleName: hotRule.name,
        priorityScore: score,
        urgencyTier: tierFromScore(score),
        reasonSummary: `High-intent buyer inactive for ${inactiveHours}h`,
        recommendedAction: "Call buyer to qualify interest and propose site visit",
        recommendedChannel: hotRule.recommended_channel,
        recommendedDueAt: new Date(nowMs + hotRule.due_offset_hours * HOUR_MS).toISOString(),
      };
    }

    // 6. New lead 2h SLA (no follow-up ever created)
    const newRule = ruleMap.get("new_lead_2h_sla");
    if (!chosen && newRule?.is_enabled && lead.status === "new" && leadFollowUps.length === 0) {
      const ageHours = Math.max(0, Math.floor((nowMs - new Date(lead.created_at).getTime()) / HOUR_MS));
      if (ageHours >= newRule.inactivity_hours) {
        const score = clampScore(65 + (hasReqs ? 10 : 0) + (lead.priority === "hot" ? 10 : 0));
        chosen = {
          recommendationKey: `lead:${lead.id}:rule:new_lead_2h_sla`,
          ruleKey: newRule.rule_key,
          ruleName: newRule.name,
          priorityScore: score,
          urgencyTier: tierFromScore(score),
          reasonSummary: `New enquiry waiting ${ageHours}h with zero follow-ups`,
          recommendedAction: "Make initial discovery call and capture requirements",
          recommendedChannel: newRule.recommended_channel,
          recommendedDueAt: new Date(nowMs + newRule.due_offset_hours * HOUR_MS).toISOString(),
        };
      }
    }

    // 7. Cold/Contacted lead inactivity (7d+)
    const coldRule = ruleMap.get("cold_lead_inactivity_7d");
    if (!chosen && coldRule?.is_enabled && !hasPendingFuture && inactiveHours >= coldRule.inactivity_hours) {
      const score = clampScore(42 + (hasReqs ? 8 : 0));
      chosen = {
        recommendationKey: `lead:${lead.id}:rule:cold_lead_inactivity_7d`,
        ruleKey: coldRule.rule_key,
        ruleName: coldRule.name,
        priorityScore: score,
        urgencyTier: tierFromScore(score),
        reasonSummary: `No customer touchpoint for ${Math.floor(inactiveHours / 24)} days`,
        recommendedAction: "Send manual check-in message with matching project update",
        recommendedChannel: coldRule.recommended_channel,
        recommendedDueAt: new Date(nowMs + coldRule.due_offset_hours * HOUR_MS).toISOString(),
      };
    }

    if (chosen) {
      countsByRule[chosen.ruleKey] = (countsByRule[chosen.ruleKey] ?? 0) + 1;
      recommendations.push({
        ...chosen,
        leadId: lead.id,
        leadName: lead.full_name || lead.phone,
        leadPhone: lead.phone,
        leadStatus: lead.status,
        assignedTo: lead.assigned_to ?? null,
        projectName: lead.project_name ?? null,
        inactiveHours,
        overdueCount: overdueFollowUps.length,
      });
    }
  }

  recommendations.sort((a, b) => b.priorityScore - a.priorityScore || b.overdueCount - a.overdueCount);

  // Follow-up completion & conversion metrics (real DB rows only)
  const completedCount = input.followUps.filter((f) => f.status === "completed").length;
  const rescheduledCount = input.followUps.filter((f) => f.status === "rescheduled").length;
  const overdueCount = input.followUps.filter(
    (f) => f.status === "pending" && new Date(f.scheduled_at).getTime() < nowMs
  ).length;
  const denom = completedCount + rescheduledCount + overdueCount;
  const completionRatePct = denom > 0 ? Math.round((completedCount / denom) * 1000) / 10 : null;

  const leadsWithFollowUpIds = new Set(input.followUps.map((f) => f.lead_id));
  const leadsWithVisitIds = new Set(
    input.siteVisits.filter((v) => v.status !== "cancelled").map((v) => v.lead_id)
  );
  const leadsWithFollowUpCount = leadsWithFollowUpIds.size;
  const leadsWithSiteVisitCount = Array.from(leadsWithFollowUpIds).filter((id) =>
    leadsWithVisitIds.has(id)
  ).length;
  const leadsClosedWonCount = input.leads.filter(
    (l) => leadsWithFollowUpIds.has(l.id) && l.status === "closed_won"
  ).length;

  return {
    recommendations,
    metrics: {
      totalFollowUps: input.followUps.length,
      completedCount,
      overdueCount,
      rescheduledCount,
      completionRatePct,
      leadsWithFollowUpCount,
      leadsWithSiteVisitCount,
      leadsClosedWonCount,
      followUpToVisitRatePct:
        leadsWithFollowUpCount > 0
          ? Math.round((leadsWithSiteVisitCount / leadsWithFollowUpCount) * 1000) / 10
          : null,
      followUpToBookingRatePct:
        leadsWithFollowUpCount > 0
          ? Math.round((leadsClosedWonCount / leadsWithFollowUpCount) * 1000) / 10
          : null,
    },
    countsByRule,
    criticalCount: recommendations.filter((r) => r.urgencyTier === "critical").length,
    highCount: recommendations.filter((r) => r.urgencyTier === "high").length,
  };
}
