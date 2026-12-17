/**
 * Canonical CRM URL / deep-link builders.
 * Every link relies on database UUIDs or project slugs (never bare names),
 * so clicking any item opens its exact connected record without ambiguity.
 */

export interface LeadsFilterUrlParams {
  status?: string | null;
  hasReq?: "yes" | "no" | "all" | null;
  priority?: "hot" | "warm" | "cold" | "all" | null;
  view?: "cards" | "pipeline" | "table" | null;
  search?: string | null;
  leadId?: string | null;
}

const buildQueryString = (entries: Array<[string, string | null | undefined]>): string => {
  const params = new URLSearchParams();
  for (const [key, value] of entries) {
    if (value != null && value !== "" && value !== "all") {
      params.set(key, value);
    }
  }
  const qs = params.toString();
  return qs ? `?${qs}` : "";
};

export const crmLeadUrl = (
  leadId: string,
  opts?: { search?: string | null; status?: string | null }
): string => {
  const qs = buildQueryString([
    ["leadId", leadId],
    ["status", opts?.status],
    ["search", opts?.search],
  ]);
  return `/crm/leads${qs}`;
};

export const crmLeadsFilterUrl = (params: LeadsFilterUrlParams = {}): string => {
  const qs = buildQueryString([
    ["status", params.status],
    ["hasReq", params.hasReq],
    ["priority", params.priority],
    ["view", params.view],
    ["search", params.search],
    ["leadId", params.leadId],
  ]);
  return `/crm/leads${qs}`;
};

export const crmPropertyUrl = (project: {
  id?: string | null;
  slug?: string | null;
  name?: string | null;
}): string => {
  if (project.slug && project.slug.trim()) {
    return `/crm/publishing/${encodeURIComponent(project.slug.trim())}`;
  }
  if (project.id && project.id.trim()) {
    return `/crm/publishing${buildQueryString([["projectId", project.id.trim()]])}`;
  }
  if (project.name && project.name.trim()) {
    return `/crm/publishing${buildQueryString([["search", project.name.trim()]])}`;
  }
  return "/crm/publishing";
};

export const crmFollowUpUrl = (params?: {
  followUpId?: string | null;
  tab?: string | null;
  leadId?: string | null;
  visitId?: string | null;
}): string => {
  const qs = buildQueryString([
    ["tab", params?.tab],
    ["followUpId", params?.followUpId],
    ["visitId", params?.visitId],
    ["leadId", params?.leadId],
  ]);
  return `/crm/follow-ups${qs}`;
};

export const crmReminderUrl = (params?: {
  followUpId?: string | null;
  bucket?: "overdue" | "today" | "upcoming" | "completed" | null;
}): string => {
  const qs = buildQueryString([
    ["bucket", params?.bucket],
    ["followUpId", params?.followUpId],
  ]);
  return `/crm/reminders${qs}`;
};

export const crmSiteVisitUrl = (params?: {
  visitId?: string | null;
  tab?: "scheduled" | "needs_scheduling" | "completed" | "cancelled" | null;
  leadId?: string | null;
}): string => {
  const qs = buildQueryString([
    ["tab", params?.tab],
    ["visitId", params?.visitId],
    ["leadId", params?.leadId],
  ]);
  return `/crm/site-visits${qs}`;
};

export const crmInboxUrl = (params?: {
  conversationId?: string | null;
  leadId?: string | null;
  phone?: string | null;
}): string => {
  const qs = buildQueryString([
    ["id", params?.conversationId],
    ["leadId", params?.leadId],
    ["phone", params?.phone],
  ]);
  return `/crm/inbox${qs}`;
};

export const crmFinanceUrl = (params?: {
  tab?:
    | "dashboard"
    | "bookings"
    | "collections"
    | "brokerage"
    | "commissions"
    | "refunds"
    | "ledger"
    | "reports"
    | null;
  bookingId?: string | null;
  leadId?: string | null;
  projectId?: string | null;
}): string => {
  const qs = buildQueryString([
    ["tab", params?.tab],
    ["bookingId", params?.bookingId],
    ["leadId", params?.leadId],
    ["projectId", params?.projectId],
  ]);
  return `/crm/finance${qs}`;
};

export const crmInteriorsUrl = (params?: {
  tab?:
    | "dashboard"
    | "enquiries"
    | "measurements"
    | "quotations"
    | "proposals"
    | "projects"
    | "procurement"
    | "payments"
    | "reports"
    | null;
  enquiryId?: string | null;
  projectId?: string | null;
  leadId?: string | null;
}): string => {
  const qs = buildQueryString([
    ["tab", params?.tab],
    ["enquiryId", params?.enquiryId],
    ["projectId", params?.projectId],
    ["leadId", params?.leadId],
  ]);
  return `/crm/interiors${qs}`;
};

export const crmAnalyticsUrl = (): string => "/crm/analytics";
