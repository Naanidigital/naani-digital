import type {
  AnalyticsChannelKey,
  AnalyticsFilters,
  CrmFollowUp,
  CrmLead,
  CrmLeadProperty,
  CrmLeadRequirement,
  CrmLeadStatus,
  CrmProjectCatalogItem,
  CrmSalesTarget,
  CrmSiteVisit,
  ForecastSummary,
  FunnelStageMetric,
  MonthlyTargetProgress,
  ProjectPerformanceRow,
  SalesAnalyticsReport,
  SourcePerformanceRow,
  StaffProductivityRow,
  StaffProfile,
} from "@/types/crm";

export interface SalesAnalyticsDataset {
  leads: CrmLead[];
  requirements: CrmLeadRequirement[];
  leadProperties: CrmLeadProperty[];
  followUps: CrmFollowUp[];
  siteVisits: CrmSiteVisit[];
  projects: CrmProjectCatalogItem[];
  staffProfiles: StaffProfile[];
  salesTargets: CrmSalesTarget[];
}

export const ANALYTICS_CHANNELS: AnalyticsChannelKey[] = [
  "Website",
  "Google Ads",
  "Meta Ads",
  "WhatsApp",
  "Referrals",
  "Manual / Direct",
];

export const FORECAST_STAGE_WEIGHTS: Array<{
  stage: CrmLeadStatus;
  label: string;
  weight: number;
}> = [
  { stage: "negotiation", label: "Negotiation", weight: 0.6 },
  { stage: "site_visit_done", label: "Site Visit Done", weight: 0.45 },
  { stage: "site_visit_scheduled", label: "Site Visit Scheduled", weight: 0.35 },
  { stage: "qualified", label: "Qualified", weight: 0.2 },
  { stage: "contacted", label: "Contacted", weight: 0.1 },
  { stage: "not_lifting", label: "Not Lifting", weight: 0.06 },
  { stage: "new", label: "New", weight: 0.05 },
];

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export const getIstDateKey = (date: Date = new Date()): string =>
  new Date(date.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);

export const getIstMonthKey = (date: Date = new Date()): string =>
  new Date(date.getTime() + IST_OFFSET_MS).toISOString().slice(0, 7);

export const toIstMonthKey = (isoOrDate: string | null | undefined): string | null => {
  if (!isoOrDate) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrDate.trim())) {
    return isoOrDate.trim().slice(0, 7);
  }
  const ms = Date.parse(isoOrDate);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms + IST_OFFSET_MS).toISOString().slice(0, 7);
};

export const formatInrCompact = (amount: number): string => {
  const clean = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  if (clean === 0) return "₹0";
  if (clean >= 10000000) return `₹${(clean / 10000000).toFixed(2)} Cr`;
  if (clean >= 100000) return `₹${(clean / 100000).toFixed(2)} L`;
  return `₹${Math.round(clean).toLocaleString("en-IN")}`;
};

export const normalizeLeadChannel = (lead: Pick<CrmLead, "source" | "utm_source" | "utm_medium" | "landing_page">): AnalyticsChannelKey => {
  const src = (lead.source || "").toLowerCase();
  const utmSrc = (lead.utm_source || "").toLowerCase();
  const utmMed = (lead.utm_medium || "").toLowerCase();

  if (
    utmSrc.includes("meta") ||
    utmSrc.includes("facebook") ||
    utmSrc === "fb" ||
    utmSrc.includes("instagram") ||
    utmSrc === "ig" ||
    src.includes("meta") ||
    src.includes("facebook") ||
    src.includes("instagram")
  ) {
    return "Meta Ads";
  }

  if (
    utmSrc.includes("google") ||
    utmSrc.includes("gads") ||
    utmSrc.includes("adwords") ||
    src.includes("google") ||
    utmMed === "cpc" ||
    utmMed === "ppc"
  ) {
    return "Google Ads";
  }

  if (
    src.includes("referral") ||
    src.includes("partner") ||
    utmSrc.includes("referral") ||
    utmSrc.includes("partner")
  ) {
    return "Referrals";
  }

  if (src.includes("whatsapp") || utmSrc.includes("whatsapp")) {
    return "WhatsApp";
  }

  if (
    src.includes("website") ||
    src.includes("brochure") ||
    src.includes("popup") ||
    src.includes("project") ||
    src.includes("contact") ||
    src.includes("home") ||
    Boolean(lead.landing_page)
  ) {
    return "Website";
  }

  return "Manual / Direct";
};

const safePct = (num: number, den: number): number =>
  den > 0 ? Math.round((num / den) * 1000) / 10 : 0;

const getRequirementMidBudgetInr = (req?: CrmLeadRequirement): number => {
  if (!req) return 0;
  if (req.budget_min_inr != null && req.budget_max_inr != null) {
    return Math.round((req.budget_min_inr + req.budget_max_inr) / 2);
  }
  return req.budget_max_inr ?? req.budget_min_inr ?? 0;
};

const isWithinDatePreset = (
  isoTimestamp: string,
  preset: AnalyticsFilters["datePreset"],
  targetMonth: string,
  nowMs: number
): boolean => {
  if (preset === "all_time") return true;
  if (preset === "current_month") {
    return toIstMonthKey(isoTimestamp) === targetMonth;
  }
  const ms = Date.parse(isoTimestamp);
  if (!Number.isFinite(ms)) return false;
  const days = preset === "last_30_days" ? 30 : 90;
  return ms >= nowMs - days * 86400000;
};

const getDaysRemainingInMonth = (monthKey: string, now: Date): number => {
  const [yStr, mStr] = monthKey.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  if (!Number.isFinite(y) || !Number.isFinite(m) || m < 1 || m > 12) return 0;
  const currentMonth = getIstMonthKey(now);
  if (monthKey < currentMonth) return 0;
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  if (monthKey > currentMonth) return lastDay;
  const todayIst = Number(getIstDateKey(now).slice(8, 10));
  return Math.max(0, lastDay - todayIst);
};

const formatMonthLabel = (monthKey: string): string => {
  const [yStr, mStr] = monthKey.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  if (!Number.isFinite(y) || !Number.isFinite(m)) return monthKey;
  return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString("en-IN", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
};

export function computeSalesAnalytics(
  dataset: SalesAnalyticsDataset,
  filters: AnalyticsFilters,
  now: Date = new Date()
): SalesAnalyticsReport {
  const nowMs = now.getTime();
  const todayIst = getIstDateKey(now);

  const reqByLead = new Map<string, CrmLeadRequirement>(
    dataset.requirements.map((r) => [r.lead_id, r])
  );
  const projectById = new Map<string, CrmProjectCatalogItem>(
    dataset.projects.map((p) => [p.id, p])
  );
  const propsByLead = new Map<string, CrmLeadProperty[]>();
  for (const lp of dataset.leadProperties) {
    const arr = propsByLead.get(lp.lead_id) || [];
    arr.push(lp);
    propsByLead.set(lp.lead_id, arr);
  }

  const visitsByLead = new Map<string, CrmSiteVisit[]>();
  for (const sv of dataset.siteVisits) {
    const arr = visitsByLead.get(sv.lead_id) || [];
    arr.push(sv);
    visitsByLead.set(sv.lead_id, arr);
  }

  // Helper returning canonical project keys linked to a lead
  const getLeadProjectEntries = (
    lead: CrmLead
  ): Array<{ projectKey: string; projectId: string | null; projectName: string; inCatalogue: boolean }> => {
    const map = new Map<
      string,
      { projectKey: string; projectId: string | null; projectName: string; inCatalogue: boolean }
    >();

    for (const lp of propsByLead.get(lead.id) || []) {
      const cat = projectById.get(lp.project_id) || lp.project || null;
      const key = lp.project_id;
      if (!map.has(key)) {
        map.set(key, {
          projectKey: key,
          projectId: lp.project_id,
          projectName: cat?.name || lead.project_name || "Linked Project",
          inCatalogue: Boolean(cat),
        });
      }
    }

    if (lead.project_id) {
      const cat = projectById.get(lead.project_id);
      if (!map.has(lead.project_id)) {
        map.set(lead.project_id, {
          projectKey: lead.project_id,
          projectId: lead.project_id,
          projectName: cat?.name || lead.project_name || "Linked Project",
          inCatalogue: Boolean(cat),
        });
      }
    } else if (lead.project_name?.trim()) {
      const cleanName = lead.project_name.trim();
      const matchedCat = dataset.projects.find(
        (p) => p.name.toLowerCase() === cleanName.toLowerCase()
      );
      const key = matchedCat ? matchedCat.id : `name:${cleanName.toLowerCase()}`;
      if (!map.has(key)) {
        map.set(key, {
          projectKey: key,
          projectId: matchedCat?.id ?? null,
          projectName: matchedCat?.name ?? cleanName,
          inCatalogue: Boolean(matchedCat),
        });
      }
    }

    return Array.from(map.values());
  };

  // Match Owner / Channel / Project dimensions (used across actuals, monthly targets, & forecast)
  const matchesDimensionFilters = (lead: CrmLead): boolean => {
    if (lead.status === "archived") return false;
    if (filters.ownerId !== "all") {
      if (filters.ownerId === "unassigned") {
        if (lead.assigned_to !== null) return false;
      } else if (lead.assigned_to !== filters.ownerId) {
        return false;
      }
    }
    if (filters.channel !== "all" && normalizeLeadChannel(lead) !== filters.channel) {
      return false;
    }
    if (filters.projectKey !== "all") {
      const leadProjects = getLeadProjectEntries(lead);
      if (!leadProjects.some((p) => p.projectKey === filters.projectKey)) return false;
    }
    return true;
  };

  const dimensionLeads = dataset.leads.filter(matchesDimensionFilters);
  const filteredLeads = dimensionLeads.filter((l) =>
    isWithinDatePreset(l.created_at, filters.datePreset, filters.targetMonth, nowMs)
  );
  const filteredLeadIds = new Set(filteredLeads.map((l) => l.id));

  const filteredVisits = dataset.siteVisits.filter((sv) => {
    if (!filteredLeadIds.has(sv.lead_id)) {
      // Allow visits scheduled/held within the period even if lead was captured earlier, when dimension lead matches
      const lead = dimensionLeads.find((l) => l.id === sv.lead_id);
      if (!lead) return false;
      return isWithinDatePreset(sv.visit_at || sv.created_at, filters.datePreset, filters.targetMonth, nowMs);
    }
    return true;
  });

  // 1. Sales Performance
  const isContactedOrBeyond = (st: CrmLeadStatus) =>
    st === "contacted" ||
    st === "not_lifting" ||
    st === "qualified" ||
    st === "site_visit_scheduled" ||
    st === "site_visit_done" ||
    st === "negotiation" ||
    st === "closed_won";
  const isQualifiedOrBeyond = (st: CrmLeadStatus) =>
    st === "qualified" ||
    st === "site_visit_scheduled" ||
    st === "site_visit_done" ||
    st === "negotiation" ||
    st === "closed_won";
  const hasSiteVisitOrBeyond = (lead: CrmLead): boolean => {
    if (
      lead.status === "site_visit_scheduled" ||
      lead.status === "site_visit_done" ||
      lead.status === "negotiation" ||
      lead.status === "closed_won"
    ) {
      return true;
    }
    const lVisits = visitsByLead.get(lead.id) || [];
    return lVisits.some((v) => v.status === "scheduled" || v.status === "confirmed" || v.status === "completed");
  };

  const totalLeads = filteredLeads.length;
  const contactedPlus = filteredLeads.filter((l) => isContactedOrBeyond(l.status)).length;
  const qualifiedLeads = filteredLeads.filter((l) => isQualifiedOrBeyond(l.status)).length;
  const visitStageLeads = filteredLeads.filter(hasSiteVisitOrBeyond).length;
  const negotiations = filteredLeads.filter((l) => l.status === "negotiation").length;
  const negotiationPlus = filteredLeads.filter(
    (l) => l.status === "negotiation" || l.status === "closed_won"
  ).length;
  const closedWonLeads = filteredLeads.filter((l) => l.status === "closed_won");
  const closedLostLeads = filteredLeads.filter((l) => l.status === "closed_lost");
  const closuresWon = closedWonLeads.length;
  const closedLost = closedLostLeads.length;
  const winRatePct = safePct(closuresWon, closuresWon + closedLost);

  const cycleDays: number[] = [];
  for (const l of closedWonLeads) {
    const endMs = Date.parse(l.closed_at || l.updated_at);
    const startMs = Date.parse(l.created_at);
    if (Number.isFinite(endMs) && Number.isFinite(startMs) && endMs >= startMs) {
      cycleDays.push((endMs - startMs) / 86400000);
    }
  }
  const avgDaysToClose =
    cycleDays.length > 0
      ? Math.round((cycleDays.reduce((a, b) => a + b, 0) / cycleDays.length) * 10) / 10
      : null;

  // 2. Conversion Funnel
  const rawFunnel = [
    { key: "captured", label: "Captured Leads", count: totalLeads },
    { key: "contacted", label: "Contacted & Engaged", count: contactedPlus },
    { key: "qualified", label: "Qualified", count: qualifiedLeads },
    { key: "site_visit", label: "Site Visit Stage", count: visitStageLeads },
    { key: "negotiation", label: "Negotiation", count: negotiationPlus },
    { key: "closed_won", label: "Booked / Closed Won", count: closuresWon },
  ];
  const funnel: FunnelStageMetric[] = rawFunnel.map((stage, idx) => ({
    ...stage,
    pctFromTop: safePct(stage.count, totalLeads),
    pctFromPrevious: idx === 0 ? (totalLeads > 0 ? 100 : 0) : safePct(stage.count, rawFunnel[idx - 1].count),
  }));

  // 3. Revenue Dashboard (Real CRM Values Only)
  let realizedBookingValueInr = 0;
  let closedWonWithBookingValueCount = 0;
  for (const l of closedWonLeads) {
    if (l.booking_value_inr != null && l.booking_value_inr > 0) {
      realizedBookingValueInr += l.booking_value_inr;
      closedWonWithBookingValueCount++;
    }
  }
  let realizedRevenueInr = 0;
  let recordedExpectedRevenueInr = 0;
  let explicitActivePipelineValueInr = 0;
  let customerBudgetEstimateInr = 0;
  for (const l of filteredLeads) {
    if (l.realized_revenue_inr != null) realizedRevenueInr += l.realized_revenue_inr;
    if (l.expected_revenue_inr != null) recordedExpectedRevenueInr += l.expected_revenue_inr;
    if (l.status !== "closed_won" && l.status !== "closed_lost") {
      if (l.estimated_deal_value_inr != null) {
        explicitActivePipelineValueInr += l.estimated_deal_value_inr;
      } else {
        customerBudgetEstimateInr += getRequirementMidBudgetInr(reqByLead.get(l.id));
      }
    }
  }

  // 4. Source Performance
  const sourceMap = new Map<AnalyticsChannelKey, SourcePerformanceRow>();
  for (const ch of ANALYTICS_CHANNELS) {
    sourceMap.set(ch, {
      channel: ch,
      enquiries: 0,
      qualifiedPlus: 0,
      siteVisits: 0,
      negotiations: 0,
      closures: 0,
      conversionPct: 0,
      bookingValueInr: 0,
      expectedRevenueInr: 0,
      realizedRevenueInr: 0,
    });
  }
  for (const l of filteredLeads) {
    const ch = normalizeLeadChannel(l);
    const row = sourceMap.get(ch)!;
    row.enquiries++;
    if (isQualifiedOrBeyond(l.status)) row.qualifiedPlus++;
    if (hasSiteVisitOrBeyond(l)) row.siteVisits++;
    if (l.status === "negotiation") row.negotiations++;
    if (l.status === "closed_won") {
      row.closures++;
      if (l.booking_value_inr != null) row.bookingValueInr += l.booking_value_inr;
    }
    if (l.expected_revenue_inr != null) row.expectedRevenueInr += l.expected_revenue_inr;
    if (l.realized_revenue_inr != null) row.realizedRevenueInr += l.realized_revenue_inr;
  }
  const sourcePerformance = Array.from(sourceMap.values())
    .map((r) => ({ ...r, conversionPct: safePct(r.closures, r.enquiries) }))
    .sort((a, b) => b.enquiries - a.enquiries || b.closures - a.closures);

  // 5. Project Performance (Actual projects + lead-linked project attribution)
  const projAgg = new Map<string, ProjectPerformanceRow>();
  for (const cat of dataset.projects) {
    if (filters.projectKey !== "all" && filters.projectKey !== cat.id) continue;
    projAgg.set(cat.id, {
      projectKey: cat.id,
      projectId: cat.id,
      projectName: cat.name,
      inCatalogue: true,
      enquiries: 0,
      siteVisits: 0,
      negotiations: 0,
      closures: 0,
      conversionPct: 0,
      bookingValueInr: 0,
      expectedRevenueInr: 0,
    });
  }
  for (const l of filteredLeads) {
    const entries = getLeadProjectEntries(l);
    for (const entry of entries) {
      if (filters.projectKey !== "all" && filters.projectKey !== entry.projectKey) continue;
      if (!projAgg.has(entry.projectKey)) {
        projAgg.set(entry.projectKey, {
          projectKey: entry.projectKey,
          projectId: entry.projectId,
          projectName: entry.projectName,
          inCatalogue: entry.inCatalogue,
          enquiries: 0,
          siteVisits: 0,
          negotiations: 0,
          closures: 0,
          conversionPct: 0,
          bookingValueInr: 0,
          expectedRevenueInr: 0,
        });
      }
      const row = projAgg.get(entry.projectKey)!;
      row.enquiries++;
      if (l.status === "negotiation") row.negotiations++;
      if (l.status === "closed_won") {
        row.closures++;
        if (l.booking_value_inr != null) row.bookingValueInr += l.booking_value_inr;
      }
      if (l.expected_revenue_inr != null) row.expectedRevenueInr += l.expected_revenue_inr;
    }
  }
  for (const sv of filteredVisits) {
    const key =
      sv.project_id ||
      (sv.project_name?.trim() ? `name:${sv.project_name.trim().toLowerCase()}` : null);
    if (!key) continue;
    if (filters.projectKey !== "all" && filters.projectKey !== key) continue;
    const row = projAgg.get(key);
    if (row && sv.status !== "cancelled") {
      row.siteVisits++;
    }
  }
  const projectPerformance = Array.from(projAgg.values())
    .filter((r) => r.enquiries > 0 || r.siteVisits > 0 || r.closures > 0 || dataset.projects.length > 0)
    .map((r) => ({ ...r, conversionPct: safePct(r.closures, r.enquiries) }))
    .sort((a, b) => b.enquiries - a.enquiries || b.closures - a.closures);

  // 6. Follow-Up Performance & Staff Productivity
  const dimensionLeadIds = new Set(dimensionLeads.map((l) => l.id));
  const scopedFollowUps = dataset.followUps.filter((fu) => dimensionLeadIds.has(fu.lead_id));
  const pendingFus = scopedFollowUps.filter((f) => f.status === "pending");
  const overdueFus = pendingFus.filter((f) => Date.parse(f.scheduled_at) < nowMs);
  const dueTodayFus = pendingFus.filter(
    (f) => Date.parse(f.scheduled_at) >= nowMs && getIstDateKey(new Date(f.scheduled_at)) === todayIst
  );
  const periodFollowUps = scopedFollowUps.filter((f) =>
    isWithinDatePreset(f.scheduled_at, filters.datePreset, filters.targetMonth, nowMs)
  );
  const completedFus = periodFollowUps.filter((f) => f.status === "completed");
  const rescheduledFus = periodFollowUps.filter((f) => f.status === "rescheduled");
  const cancelledFus = periodFollowUps.filter((f) => f.status === "cancelled");
  const completionDenom = completedFus.length + pendingFus.filter((f) => Date.parse(f.scheduled_at) < nowMs).length;

  const staffMap = new Map<string, StaffProductivityRow>();
  for (const sp of dataset.staffProfiles) {
    if (filters.ownerId !== "all" && filters.ownerId !== sp.user_id) continue;
    staffMap.set(sp.user_id, {
      userId: sp.user_id,
      fullName: sp.full_name || sp.email,
      email: sp.email,
      role: sp.role,
      isActive: sp.is_active,
      assignedLeads: 0,
      activePipeline: 0,
      pendingFollowUps: 0,
      overdueFollowUps: 0,
      completedFollowUps: 0,
      siteVisitsHandled: 0,
      closures: 0,
      bookingValueInr: 0,
    });
  }
  for (const l of filteredLeads) {
    if (!l.assigned_to || !staffMap.has(l.assigned_to)) continue;
    const row = staffMap.get(l.assigned_to)!;
    row.assignedLeads++;
    if (l.status !== "closed_won" && l.status !== "closed_lost") row.activePipeline++;
    if (l.status === "closed_won") {
      row.closures++;
      if (l.booking_value_inr != null) row.bookingValueInr += l.booking_value_inr;
    }
  }
  for (const fu of pendingFus) {
    const uid = fu.assigned_to;
    if (!uid || !staffMap.has(uid)) continue;
    const row = staffMap.get(uid)!;
    row.pendingFollowUps++;
    if (Date.parse(fu.scheduled_at) < nowMs) row.overdueFollowUps++;
  }
  for (const fu of completedFus) {
    const uid = fu.completed_by || fu.assigned_to;
    if (!uid || !staffMap.has(uid)) continue;
    staffMap.get(uid)!.completedFollowUps++;
  }
  for (const sv of filteredVisits) {
    const uid = sv.assigned_to;
    if (!uid || !staffMap.has(uid) || sv.status === "cancelled") continue;
    staffMap.get(uid)!.siteVisitsHandled++;
  }
  const staffProductivity = Array.from(staffMap.values())
    .filter((s) => s.isActive || s.assignedLeads > 0 || s.closures > 0)
    .sort((a, b) => b.closures - a.closures || b.assignedLeads - a.assignedLeads);

  // 7. Monthly Target Progress (Always evaluates filters.targetMonth)
  const ownerTarget =
    filters.ownerId !== "all" && filters.ownerId !== "unassigned"
      ? dataset.salesTargets.find(
          (t) =>
            toIstMonthKey(t.target_month) === filters.targetMonth &&
            t.owner_id === filters.ownerId
        )
      : null;
  const globalTarget = dataset.salesTargets.find(
    (t) => toIstMonthKey(t.target_month) === filters.targetMonth && t.owner_id === null
  );
  const activeTarget = ownerTarget || globalTarget || null;
  const targetClosures = activeTarget ? activeTarget.target_closures : 5;

  const monthWonLeads = dimensionLeads.filter(
    (l) =>
      l.status === "closed_won" &&
      toIstMonthKey(l.closed_at || l.updated_at) === filters.targetMonth
  );
  const actualClosures = monthWonLeads.length;
  const actualBookingValueInr = monthWonLeads.reduce(
    (sum, l) => sum + (l.booking_value_inr ?? 0),
    0
  );
  const actualRevenueInr = monthWonLeads.reduce(
    (sum, l) => sum + (l.realized_revenue_inr ?? 0),
    0
  );

  const monthlyTarget: MonthlyTargetProgress = {
    monthKey: filters.targetMonth,
    monthLabel: formatMonthLabel(filters.targetMonth),
    targetClosures,
    isDefaultTarget: !activeTarget,
    actualClosures,
    closuresPct: safePct(actualClosures, targetClosures),
    remainingClosures: Math.max(0, targetClosures - actualClosures),
    targetBookingValueInr: activeTarget?.target_booking_value_inr ?? 0,
    actualBookingValueInr,
    targetRevenueInr: activeTarget?.target_revenue_inr ?? 0,
    actualRevenueInr,
    daysRemainingInMonth: getDaysRemainingInMonth(filters.targetMonth, now),
  };

  // 8. Forecasting (Weighted Active Pipeline — Distinct From Actuals)
  const activePipelineLeads = dimensionLeads.filter(
    (l) => l.status !== "closed_won" && l.status !== "closed_lost"
  );
  let expectedAdditionalClosures = 0;
  let weightedPipelineValueInr = 0;
  let valuedActiveLeadCount = 0;
  let unvaluedActiveLeadCount = 0;

  for (const l of activePipelineLeads) {
    const dealVal = l.estimated_deal_value_inr ?? getRequirementMidBudgetInr(reqByLead.get(l.id));
    if (dealVal > 0) valuedActiveLeadCount++;
    else unvaluedActiveLeadCount++;
  }

  const stageBreakdown = FORECAST_STAGE_WEIGHTS.map((sw) => {
    const stageLeads = activePipelineLeads.filter((l) => l.status === sw.stage);
    const weightedClosures = Math.round(stageLeads.length * sw.weight * 100) / 100;
    const rawPipelineValueInr = stageLeads.reduce(
      (sum, l) =>
        sum + (l.estimated_deal_value_inr ?? getRequirementMidBudgetInr(reqByLead.get(l.id))),
      0
    );
    const weightedValueInr = Math.round(rawPipelineValueInr * sw.weight);
    expectedAdditionalClosures += weightedClosures;
    weightedPipelineValueInr += weightedValueInr;

    return {
      stage: sw.stage,
      label: sw.label,
      weightPct: Math.round(sw.weight * 100),
      leadCount: stageLeads.length,
      weightedClosures,
      rawPipelineValueInr,
      weightedValueInr,
    };
  });

  expectedAdditionalClosures = Math.round(expectedAdditionalClosures * 10) / 10;
  const projectedMonthClosures = Math.round((actualClosures + expectedAdditionalClosures) * 10) / 10;

  const forecast: ForecastSummary = {
    activePipelineCount: activePipelineLeads.length,
    expectedAdditionalClosures,
    projectedMonthClosures,
    targetClosures,
    projectedTargetGap: Math.round((projectedMonthClosures - targetClosures) * 10) / 10,
    weightedPipelineValueInr,
    valuedActiveLeadCount,
    unvaluedActiveLeadCount,
    stageBreakdown,
  };

  return {
    generatedAt: now.toISOString(),
    catalogueProjectsCount: dataset.projects.length,
    salesPerformance: {
      totalLeads,
      contactedPlus,
      qualifiedLeads,
      siteVisitsScheduledOrCompleted: visitStageLeads,
      siteVisitsCompleted: filteredVisits.filter((v) => v.status === "completed").length,
      negotiations,
      closuresWon,
      closedLost,
      winRatePct,
      avgDaysToClose,
    },
    funnel,
    revenue: {
      realizedBookingValueInr,
      realizedRevenueInr,
      recordedExpectedRevenueInr,
      explicitActivePipelineValueInr,
      customerBudgetEstimateInr,
      closedWonWithBookingValueCount,
      closedWonTotalCount: closuresWon,
    },
    sourcePerformance,
    projectPerformance,
    followUpPerformance: {
      pendingCount: pendingFus.length,
      overdueCount: overdueFus.length,
      dueTodayCount: dueTodayFus.length,
      completedCount: completedFus.length,
      rescheduledCount: rescheduledFus.length,
      cancelledCount: cancelledFus.length,
      completionRatePct: safePct(completedFus.length, completionDenom),
      overdueLeadsCount: new Set(overdueFus.map((f) => f.lead_id)).size,
    },
    staffProductivity,
    monthlyTarget,
    forecast,
  };
}
