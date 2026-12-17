/**
 * Shared pure CRM counting & phone-key normalization helpers.
 * Ensures Dashboard (/crm), Leads (/crm/leads), Follow-ups (/crm/follow-ups),
 * Site Visits (/crm/site-visits), and Reminders (/crm/reminders) agree 100%.
 */

export interface MinimalCrmLead {
  id: string;
  status: string;
  looking_for?: string | null;
  project_name?: string | null;
  preferred_location?: string | null;
  created_at: string;
}

export interface MinimalCrmFollowUp {
  id: string;
  lead_id: string;
  scheduled_at: string;
  status: string;
}

export interface MinimalCrmSiteVisit {
  id: string;
  lead_id: string;
  status: string;
}

export const isArchivedLeadStatus = (status?: string | null): boolean =>
  status === "archived" || status === "junk";

/**
 * Matches Postgres public.normalize_lead_phone(TEXT) exactly.
 */
export const normalizeLeadPhoneKey = (phoneInput?: string | null): string | null => {
  if (!phoneInput) return null;
  const trimmed = phoneInput.trim();
  if (!trimmed || /[a-zA-Z]/.test(trimmed)) return null;

  let digits = trimmed.replace(/\D/g, "");
  if (!digits || digits.length < 10 || /^0+$/.test(digits)) return null;

  if (digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) {
    return `91${digits}`;
  }
  if (digits.length === 11 && /^0[6-9]\d{9}$/.test(digits)) {
    return `91${digits.slice(1)}`;
  }
  if (digits.length === 12 && /^91[6-9]\d{9}$/.test(digits)) {
    return digits;
  }
  digits = digits.replace(/^0+/, "");
  if (digits.length >= 10 && digits.length <= 15) {
    return digits;
  }
  return null;
};

export const getIstDateKey = (date: Date = new Date()): string =>
  new Date(date.getTime() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);

export interface SharedCrmCounts {
  activeLeadsCount: number;
  archivedLeadsCount: number;
  newLeads: number;
  contactedLeads: number;
  notLiftingLeads: number;
  qualifiedLeads: number;
  visitStageLeads: number;
  visitDoneLeads: number;
  negotiationLeads: number;
  closedWonLeads: number;
  closedLostLeads: number;
  channelPartnerLeads: number;
  lookingForProperty: number;
  scheduledSiteVisitsCount: number;
  completedSiteVisitsCount: number;
  cancelledSiteVisitsCount: number;
  leadsAwaitingVisitSchedulingCount: number;
  dueTodayFollowUpsCount: number;
  overdueFollowUpsCount: number;
  upcomingFollowUpsCount: number;
  completedFollowUpsCount: number;
  rescheduledFollowUpsCount: number;
  monthlyClosedActual: number;
}

export const computeSharedCrmCounts = (input: {
  leads: MinimalCrmLead[];
  followUps: MinimalCrmFollowUp[];
  siteVisits: MinimalCrmSiteVisit[];
  requirementLeadIds?: Set<string>;
  monthPrefix?: string;
  now?: Date;
}): SharedCrmCounts => {
  const now = input.now ?? new Date();
  const nowMs = now.getTime();
  const todayIst = getIstDateKey(now);
  const monthPrefix = input.monthPrefix ?? now.toISOString().slice(0, 7);
  const reqIds = input.requirementLeadIds ?? new Set<string>();

  const activeLeads = input.leads.filter((l) => !isArchivedLeadStatus(l.status));
  const activeLeadIds = new Set(activeLeads.map((l) => l.id));
  const archivedLeadsCount = input.leads.length - activeLeads.length;

  const countStatus = (st: string) => activeLeads.filter((l) => l.status === st).length;

  const activeLookingStatuses = new Set([
    "new",
    "contacted",
    "not_lifting",
    "qualified",
    "site_visit_scheduled",
    "site_visit_done",
    "negotiation",
  ]);
  const lookingForProperty = activeLeads.filter(
    (l) =>
      reqIds.has(l.id) ||
      (activeLookingStatuses.has(l.status) &&
        Boolean(l.looking_for || l.project_name || l.preferred_location))
  ).length;

  const activeVisits = input.siteVisits.filter((v) => activeLeadIds.has(v.lead_id));
  const scheduledSiteVisitsCount = activeVisits.filter(
    (v) => v.status === "scheduled" || v.status === "confirmed"
  ).length;
  const completedSiteVisitsCount = activeVisits.filter((v) => v.status === "completed").length;
  const cancelledSiteVisitsCount = activeVisits.filter(
    (v) => v.status === "cancelled" || v.status === "no_show" || v.status === "rescheduled"
  ).length;

  const leadsWithActiveOrDoneVisit = new Set(
    activeVisits
      .filter((v) => v.status !== "cancelled" && v.status !== "no_show")
      .map((v) => v.lead_id)
  );
  const leadsAwaitingVisitSchedulingCount = activeLeads.filter(
    (l) =>
      (l.status === "qualified" || l.status === "site_visit_scheduled") &&
      !leadsWithActiveOrDoneVisit.has(l.id)
  ).length;

  const activeFollowUps = input.followUps.filter((f) => activeLeadIds.has(f.lead_id));
  let overdueFollowUpsCount = 0;
  let dueTodayFollowUpsCount = 0;
  let upcomingFollowUpsCount = 0;
  let completedFollowUpsCount = 0;
  let rescheduledFollowUpsCount = 0;

  for (const fu of activeFollowUps) {
    if (fu.status === "completed") {
      completedFollowUpsCount++;
      continue;
    }
    if (fu.status === "rescheduled") {
      rescheduledFollowUpsCount++;
      continue;
    }
    if (fu.status !== "pending") continue;
    const ms = new Date(fu.scheduled_at).getTime();
    const istDate = getIstDateKey(new Date(ms));
    if (ms < nowMs) {
      overdueFollowUpsCount++;
    } else if (istDate === todayIst) {
      dueTodayFollowUpsCount++;
    } else {
      upcomingFollowUpsCount++;
    }
  }

  const monthlyClosedActual = activeLeads.filter(
    (l) => l.status === "closed_won" && l.created_at.startsWith(monthPrefix)
  ).length;

  return {
    activeLeadsCount: activeLeads.length,
    archivedLeadsCount,
    newLeads: countStatus("new"),
    contactedLeads: countStatus("contacted"),
    notLiftingLeads: countStatus("not_lifting"),
    qualifiedLeads: countStatus("qualified"),
    visitStageLeads: countStatus("site_visit_scheduled"),
    visitDoneLeads: countStatus("site_visit_done"),
    negotiationLeads: countStatus("negotiation"),
    closedWonLeads: countStatus("closed_won"),
    closedLostLeads: activeLeads.filter((l) =>
      ["closed_lost", "lost", "not_interested"].includes(l.status)
    ).length,
    channelPartnerLeads: countStatus("channel_partner"),
    lookingForProperty,
    scheduledSiteVisitsCount,
    completedSiteVisitsCount,
    cancelledSiteVisitsCount,
    leadsAwaitingVisitSchedulingCount,
    dueTodayFollowUpsCount,
    overdueFollowUpsCount,
    upcomingFollowUpsCount,
    completedFollowUpsCount,
    rescheduledFollowUpsCount,
    monthlyClosedActual,
  };
};
