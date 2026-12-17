// Pure Phase 7C Engine: Deterministic WhatsApp Delivery Analytics, Multi-Model Attribution & ROI

export type AttributionModelKey = "first_touch" | "last_touch" | "assisted";

export type ExpenseCategoryKey =
  | "whatsapp_messaging"
  | "advertising_spend"
  | "creative_production"
  | "agency_expenses"
  | "other";

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategoryKey, string> = {
  whatsapp_messaging: "WhatsApp Messaging Charges",
  advertising_spend: "Advertising Spend",
  creative_production: "Creative Production",
  agency_expenses: "Agency Expenses",
  other: "Other Campaign Expenses",
};

export interface Phase7cCampaignRow {
  id: string;
  name: string;
  campaign_type: string;
  campaign_category?: string | null;
  project_id?: string | null;
  owner_id?: string | null;
  created_by?: string | null;
  status: string;
  is_test_fixture?: boolean;
  total_recipients?: number | null;
  eligible_recipients?: number | null;
  queued_count?: number | null;
  sent_count?: number | null;
  delivered_count?: number | null;
  read_count?: number | null;
  failed_count?: number | null;
  unknown_count?: number | null;
  excluded_count?: number | null;
  opted_out_count?: number | null;
  created_at: string;
}

export interface Phase7cRecipientRow {
  id: string;
  campaign_id: string;
  normalized_phone: string;
  customer_name?: string | null;
  crm_lead_id?: string | null;
  consent_status: string;
  status: string;
  sent_at?: string | null;
  delivered_at?: string | null;
  read_at?: string | null;
  failed_at?: string | null;
  created_at: string;
}

export interface Phase7cLeadRow {
  id: string;
  full_name?: string | null;
  phone: string;
  normalized_phone?: string | null;
  status: string;
  source?: string | null;
  assigned_to?: string | null;
  project_id?: string | null;
  project_name?: string | null;
  estimated_deal_value_inr?: number | null;
  booking_value_inr?: number | null;
  expected_revenue_inr?: number | null;
  realized_revenue_inr?: number | null;
  closed_at?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface Phase7cSiteVisitRow {
  id: string;
  lead_id: string;
  project_id?: string | null;
  status: string;
  visit_date?: string | null;
  created_at: string;
}

export interface Phase7cConversationRow {
  id: string;
  lead_id?: string | null;
  wa_id: string;
}

export interface Phase7cMessageRow {
  id: string;
  conversation_id: string;
  direction: string;
  sender_type?: string | null;
  created_at: string;
}

export interface Phase7cExpenseRow {
  id: string;
  campaign_id: string;
  expense_category: ExpenseCategoryKey;
  amount_inr: number;
  expense_date: string;
  description?: string | null;
}

export interface Phase7cManualOverrideRow {
  id: string;
  lead_id: string;
  campaign_id: string;
  attribution_model: string;
  is_active: boolean;
  is_manual_adjustment: boolean;
  adjustment_reason?: string | null;
  source_event_at: string;
}

export interface Phase7cAttributionConfig {
  first_touch_window_days: number;
  last_touch_window_days: number;
  assisted_window_days: number;
  require_interaction_evidence: boolean;
  exclude_test_fixtures_by_default: boolean;
}

export const DEFAULT_ATTRIBUTION_CONFIG: Phase7cAttributionConfig = {
  first_touch_window_days: 30,
  last_touch_window_days: 30,
  assisted_window_days: 60,
  require_interaction_evidence: true,
  exclude_test_fixtures_by_default: true,
};

export interface Phase7cFilters {
  startDate?: string | null;
  endDate?: string | null;
  campaignId?: string;
  campaignCategory?: string;
  assignedAgentId?: string;
  leadSource?: string;
  projectId?: string;
  attributionModel: AttributionModelKey;
  leadStatus?: string;
  excludeTestFixtures: boolean;
}

export interface Phase7cDataset {
  campaigns: Phase7cCampaignRow[];
  recipients: Phase7cRecipientRow[];
  leads: Phase7cLeadRow[];
  siteVisits: Phase7cSiteVisitRow[];
  conversations: Phase7cConversationRow[];
  messages: Phase7cMessageRow[];
  expenses: Phase7cExpenseRow[];
  manualOverrides: Phase7cManualOverrideRow[];
  staffNames: Record<string, string>;
  projectNames: Record<string, string>;
  config: Phase7cAttributionConfig;
}

export interface CampaignDeliveryMetrics {
  totalRecipients: number;
  queuedCount: number;
  sentOnlyCount: number;
  deliveredUnreadCount: number;
  readOnlyCount: number;
  sentCumulative: number;
  deliveredCumulative: number;
  readCount: number;
  failedCount: number;
  sendingUnknownCount: number;
  suppressedCount: number;
  optedOutCount: number;
  skippedCount: number;
  deliveryRatePct: number;
  readRatePct: number;
  failureRatePct: number;
}

export interface CampaignAnalyticsRow {
  campaignId: string;
  campaignName: string;
  category: string;
  status: string;
  isTestFixture: boolean;
  createdAt: string;
  delivery: CampaignDeliveryMetrics;
  inboundReplies: number;
  leadsAssociated: number;
  newLeadsGenerated: number;
  existingLeadsReengaged: number;
  qualifiedLeads: number;
  unqualifiedLeads: number;
  siteVisitsScheduled: number;
  siteVisitsCompleted: number;
  negotiationsStarted: number;
  bookingsConfirmed: number;
  dealsClosed: number;
  pipelineValueInr: number;
  expectedRevenueInr: number;
  bookingValueInr: number;
  realizedRevenueInr: number;
  assistedBookingValueInr: number;
  assistedRealizedRevenueInr: number;
  campaignCostInr: number;
  costByCategory: Record<ExpenseCategoryKey, number>;
  costPerQualifiedLeadInr: number | null;
  costPerBookingInr: number | null;
  roiPct: number | null;
}

export interface AttributedLeadDetailRow {
  leadId: string;
  leadName: string;
  phone: string;
  status: string;
  source: string;
  assignedAgentId: string | null;
  assignedAgentName: string;
  projectId: string | null;
  projectName: string;
  primaryCampaignId: string | null;
  primaryCampaignName: string | null;
  attributionRole: "new_lead" | "re_engaged" | "unattributed";
  assistedCampaignIds: string[];
  assistedCampaignNames: string[];
  isManualOverride: boolean;
  manualOverrideReason: string | null;
  touchTimestamp: string | null;
  repliedAfterCampaign: boolean;
  siteVisitsScheduled: number;
  siteVisitsCompleted: number;
  pipelineValueInr: number;
  expectedRevenueInr: number;
  bookingValueInr: number;
  realizedRevenueInr: number;
}

export interface DateDeliveryPoint {
  dateKey: string;
  sent: number;
  delivered: number;
  read: number;
  failed: number;
  unknown: number;
  replies: number;
}

export interface AgentCampaignPerformanceRow {
  agentId: string;
  agentName: string;
  leadsTouched: number;
  qualifiedLeads: number;
  siteVisitsCompleted: number;
  bookingsConfirmed: number;
  realizedRevenueInr: number;
  bookingValueInr: number;
}

export interface Phase7cReport {
  generatedAt: string;
  model: AttributionModelKey;
  excludedFixturesCount: number;
  delivery: CampaignDeliveryMetrics;
  engagement: {
    inboundReplies: number;
    replyRatePct: number;
    dateSeries: DateDeliveryPoint[];
  };
  leadGeneration: {
    leadsAssociated: number;
    newLeadsGenerated: number;
    existingLeadsReengaged: number;
    qualifiedLeads: number;
    unqualifiedLeads: number;
  };
  funnel: Array<{ stage: string; count: number }>;
  siteVisits: {
    scheduled: number;
    completed: number;
  };
  bookings: {
    negotiationsStarted: number;
    bookingsConfirmed: number;
    dealsClosed: number;
  };
  revenue: {
    pipelineValueInr: number;
    expectedRevenueInr: number;
    bookingValueInr: number;
    realizedRevenueInr: number;
    campaignAttributedRealizedInr: number;
    campaignAssistedRealizedInr: number;
    unattributedBookingValueInr: number;
    unattributedRealizedRevenueInr: number;
  };
  roi: {
    totalCostInr: number;
    costPerQualifiedLeadInr: number | null;
    costPerBookingInr: number | null;
    roiPct: number | null;
    hasCostData: boolean;
  };
  campaignRows: CampaignAnalyticsRow[];
  agentRows: AgentCampaignPerformanceRow[];
  leadAttributionDetails: AttributedLeadDetailRow[];
}

const pct = (num: number, den: number): number =>
  den > 0 ? Math.round((num / den) * 1000) / 10 : 0;

export const normalizePhoneTail10 = (raw: string | null | undefined): string => {
  const digits = String(raw || "").replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : digits;
};

const TEST_FIXTURE_REGEX =
  /(crash_test|consent_test|capacity_benchmark|gate2b|gate2e|lifecycle_camp|failure_recovery|recovery campaign|main_5k|campa_|campb_)/i;

export function isFixtureCampaign(c: Phase7cCampaignRow): boolean {
  return Boolean(c.is_test_fixture) || TEST_FIXTURE_REGEX.test(c.name || "");
}

function emptyDeliveryMetrics(): CampaignDeliveryMetrics {
  return {
    totalRecipients: 0,
    queuedCount: 0,
    sentOnlyCount: 0,
    deliveredUnreadCount: 0,
    readOnlyCount: 0,
    sentCumulative: 0,
    deliveredCumulative: 0,
    readCount: 0,
    failedCount: 0,
    sendingUnknownCount: 0,
    suppressedCount: 0,
    optedOutCount: 0,
    skippedCount: 0,
    deliveryRatePct: 0,
    readRatePct: 0,
    failureRatePct: 0,
  };
}

export function computeSingleCampaignDeliveryMetrics(
  camp: Phase7cCampaignRow,
  rawRecipients: Phase7cRecipientRow[]
): CampaignDeliveryMetrics {
  if (rawRecipients.length === 0) {
    // Fallback strictly to persisted non-double-counted DB counters when recipient rows are absent
    const sentOnly = Math.max(0, camp.sent_count || 0);
    const delivOnly = Math.max(0, camp.delivered_count || 0);
    const readOnly = Math.max(0, camp.read_count || 0);
    const queued = Math.max(0, camp.queued_count || 0);
    const failed = Math.max(0, camp.failed_count || 0);
    const unknown = Math.max(0, camp.unknown_count || 0);
    const optedOut = Math.max(0, camp.opted_out_count || 0);
    const skipped = Math.max(0, camp.excluded_count || 0);

    const sentCum = sentOnly + delivOnly + readOnly;
    const delivCum = delivOnly + readOnly;
    const total = Math.max(
      camp.total_recipients || 0,
      queued + sentCum + failed + unknown + optedOut + skipped
    );

    return {
      totalRecipients: total,
      queuedCount: queued,
      sentOnlyCount: sentOnly,
      deliveredUnreadCount: delivOnly,
      readOnlyCount: readOnly,
      sentCumulative: sentCum,
      deliveredCumulative: delivCum,
      readCount: readOnly,
      failedCount: failed,
      sendingUnknownCount: unknown,
      suppressedCount: 0,
      optedOutCount: optedOut,
      skippedCount: skipped,
      deliveryRatePct: pct(delivCum, sentCum),
      readRatePct: pct(readOnly, delivCum),
      failureRatePct: pct(failed, sentCum),
    };
  }

  // Deduplicate unique recipients within a campaign by id (or normalized phone) so none are double-counted
  const seenKeys = new Set<string>();
  const uniqueRecips: Phase7cRecipientRow[] = [];
  for (const r of rawRecipients) {
    const key = r.id || normalizePhoneTail10(r.normalized_phone);
    if (!key || seenKeys.has(key)) continue;
    seenKeys.add(key);
    uniqueRecips.push(r);
  }

  let queued = 0;
  let sentOnly = 0;
  let deliveredUnread = 0;
  let readOnly = 0;
  let failed = 0;
  let unknown = 0;
  let suppressed = 0;
  let optedOut = 0;
  let skipped = 0;

  for (const r of uniqueRecips) {
    const st = r.status;
    if (st === "read" || r.read_at) {
      readOnly++;
    } else if (st === "delivered" || r.delivered_at) {
      deliveredUnread++;
    } else if (st === "sent" || r.sent_at) {
      sentOnly++;
    } else if (st === "sending_unknown") {
      unknown++;
    } else if (st === "failed" || st === "cancelled") {
      failed++;
    } else if (st === "suppressed") {
      suppressed++;
    } else if (st === "opted_out") {
      optedOut++;
    } else if (st === "skipped") {
      skipped++;
    } else {
      queued++;
    }
  }

  const sentCum = sentOnly + deliveredUnread + readOnly;
  const delivCum = deliveredUnread + readOnly;

  return {
    totalRecipients: uniqueRecips.length,
    queuedCount: queued,
    sentOnlyCount: sentOnly,
    deliveredUnreadCount: deliveredUnread,
    readOnlyCount: readOnly,
    sentCumulative: sentCum,
    deliveredCumulative: delivCum,
    readCount: readOnly,
    failedCount: failed,
    sendingUnknownCount: unknown,
    suppressedCount: suppressed,
    optedOutCount: optedOut,
    skippedCount: skipped,
    deliveryRatePct: pct(delivCum, sentCum),
    readRatePct: pct(readOnly, delivCum),
    failureRatePct: pct(failed, sentCum),
  };
}

interface QualifyingTouch {
  campaign: Phase7cCampaignRow;
  recipient: Phase7cRecipientRow;
  touchMs: number;
  touchIso: string;
  repliedAfterCampaign: boolean;
}

export function computePhase7cAnalytics(
  dataset: Phase7cDataset,
  filters: Phase7cFilters,
  now: Date = new Date()
): Phase7cReport {
  const cfg = dataset.config || DEFAULT_ATTRIBUTION_CONFIG;
  const startMs = filters.startDate ? Date.parse(`${filters.startDate}T00:00:00Z`) : null;
  const endMs = filters.endDate ? Date.parse(`${filters.endDate}T23:59:59.999Z`) : null;

  const excludedFixtures = filters.excludeTestFixtures
    ? dataset.campaigns.filter((c) => isFixtureCampaign(c))
    : [];
  const excludedFixtureIds = new Set(excludedFixtures.map((c) => c.id));

  const visibleCampaigns = dataset.campaigns.filter((c) => {
    if (excludedFixtureIds.has(c.id)) return false;
    if (filters.campaignId && filters.campaignId !== "all" && c.id !== filters.campaignId) {
      return false;
    }
    const cat = c.campaign_category || c.campaign_type || "";
    if (
      filters.campaignCategory &&
      filters.campaignCategory !== "all" &&
      cat.toLowerCase() !== filters.campaignCategory.toLowerCase()
    ) {
      return false;
    }
    if (filters.projectId && filters.projectId !== "all" && c.project_id !== filters.projectId) {
      return false;
    }
    const cMs = Date.parse(c.created_at);
    if (startMs && Number.isFinite(cMs) && cMs < startMs) return false;
    if (endMs && Number.isFinite(cMs) && cMs > endMs) return false;
    return true;
  });

  const visibleCampaignMap = new Map(visibleCampaigns.map((c) => [c.id, c]));

  // Index CRM Leads matching lead filters
  const filteredLeads = dataset.leads.filter((l) => {
    if (
      filters.assignedAgentId &&
      filters.assignedAgentId !== "all" &&
      l.assigned_to !== filters.assignedAgentId
    ) {
      return false;
    }
    if (
      filters.leadSource &&
      filters.leadSource !== "all" &&
      (l.source || "").toLowerCase() !== filters.leadSource.toLowerCase()
    ) {
      return false;
    }
    if (filters.projectId && filters.projectId !== "all" && l.project_id !== filters.projectId) {
      return false;
    }
    if (
      filters.leadStatus &&
      filters.leadStatus !== "all" &&
      l.status.toLowerCase() !== filters.leadStatus.toLowerCase()
    ) {
      return false;
    }
    return true;
  });

  const leadById = new Map<string, Phase7cLeadRow>();
  const leadByTail = new Map<string, Phase7cLeadRow>();
  for (const l of filteredLeads) {
    leadById.set(l.id, l);
    const tail = normalizePhoneTail10(l.normalized_phone || l.phone);
    if (tail && !leadByTail.has(tail)) leadByTail.set(tail, l);
  }

  // Index inbound messages per conversation & tail
  const convById = new Map(dataset.conversations.map((c) => [c.id, c]));
  const inboundByTail = new Map<string, number[]>();
  const inboundByLeadId = new Map<string, number[]>();
  for (const m of dataset.messages) {
    if (m.direction !== "inbound" && m.sender_type !== "customer") continue;
    const ms = Date.parse(m.created_at);
    if (!Number.isFinite(ms)) continue;
    const conv = convById.get(m.conversation_id);
    if (!conv) continue;
    const tail = normalizePhoneTail10(conv.wa_id);
    if (tail) {
      const arr = inboundByTail.get(tail) || [];
      arr.push(ms);
      inboundByTail.set(tail, arr);
    }
    if (conv.lead_id) {
      const arr = inboundByLeadId.get(conv.lead_id) || [];
      arr.push(ms);
      inboundByLeadId.set(conv.lead_id, arr);
    }
  }

  // Group site visits by lead_id
  const visitsByLead = new Map<string, Phase7cSiteVisitRow[]>();
  for (const sv of dataset.siteVisits) {
    const arr = visitsByLead.get(sv.lead_id) || [];
    arr.push(sv);
    visitsByLead.set(sv.lead_id, arr);
  }

  // Group recipients & expenses by campaign
  const recipsByCampaign = new Map<string, Phase7cRecipientRow[]>();
  for (const r of dataset.recipients) {
    if (!visibleCampaignMap.has(r.campaign_id)) continue;
    const arr = recipsByCampaign.get(r.campaign_id) || [];
    arr.push(r);
    recipsByCampaign.set(r.campaign_id, arr);
  }

  const expensesByCampaign = new Map<string, Phase7cExpenseRow[]>();
  for (const e of dataset.expenses) {
    if (!visibleCampaignMap.has(e.campaign_id)) continue;
    const arr = expensesByCampaign.get(e.campaign_id) || [];
    arr.push(e);
    expensesByCampaign.set(e.campaign_id, arr);
  }

  // Index manual overrides per lead
  const manualOverrideByLead = new Map<string, Phase7cManualOverrideRow>();
  for (const ov of dataset.manualOverrides) {
    if (!ov.is_active || !ov.is_manual_adjustment) continue;
    if (
      filters.attributionModel === "assisted" ||
      ov.attribution_model === filters.attributionModel ||
      ov.attribution_model === "manual_override"
    ) {
      if (!manualOverrideByLead.has(ov.lead_id)) {
        manualOverrideByLead.set(ov.lead_id, ov);
      }
    }
  }

  // Build qualifying touches per lead (with actual interaction/delivery evidence only)
  const touchesByLead = new Map<string, QualifyingTouch[]>();
  const dateBuckets = new Map<string, DateDeliveryPoint>();
  const ensureDateBucket = (iso: string): DateDeliveryPoint => {
    const dateKey = iso.slice(0, 10);
    let b = dateBuckets.get(dateKey);
    if (!b) {
      b = { dateKey, sent: 0, delivered: 0, read: 0, failed: 0, unknown: 0, replies: 0 };
      dateBuckets.set(dateKey, b);
    }
    return b;
  };

  // Deduplicate recipients globally per (campaign_id + recipient key) before date bucketing & attribution
  const seenCampRecipKeys = new Set<string>();
  for (const r of dataset.recipients) {
    const camp = visibleCampaignMap.get(r.campaign_id);
    if (!camp) continue;
    const dedupKey = `${r.campaign_id}:${r.id || normalizePhoneTail10(r.normalized_phone)}`;
    if (seenCampRecipKeys.has(dedupKey)) continue;
    seenCampRecipKeys.add(dedupKey);

    const bucketIso = r.sent_at || r.delivered_at || r.read_at || r.failed_at || r.created_at;
    if (bucketIso) {
      const db = ensureDateBucket(bucketIso);
      if (r.status === "read" || r.read_at) {
        db.sent++;
        db.delivered++;
        db.read++;
      } else if (r.status === "delivered" || r.delivered_at) {
        db.sent++;
        db.delivered++;
      } else if (r.status === "sent" || r.sent_at) {
        db.sent++;
      } else if (r.status === "failed") {
        db.failed++;
      } else if (r.status === "sending_unknown") {
        db.unknown++;
      }
    }

    const hasDeliveryEvidence =
      r.status === "sent" ||
      r.status === "delivered" ||
      r.status === "read" ||
      Boolean(r.sent_at) ||
      Boolean(r.delivered_at) ||
      Boolean(r.read_at);

    if (cfg.require_interaction_evidence && !hasDeliveryEvidence) {
      continue;
    }

    const tail = normalizePhoneTail10(r.normalized_phone);
    const matchedLead =
      (r.crm_lead_id ? leadById.get(r.crm_lead_id) : undefined) ||
      (tail ? leadByTail.get(tail) : undefined);

    if (!matchedLead) continue;

    const sentMs = Date.parse(r.sent_at || r.delivered_at || r.read_at || r.created_at);
    if (!Number.isFinite(sentMs)) continue;

    const inboundTimes = [
      ...(inboundByLeadId.get(matchedLead.id) || []),
      ...(tail ? inboundByTail.get(tail) || [] : []),
    ];
    const replyAfter = inboundTimes.some((t) => t >= sentMs);
    if (replyAfter && bucketIso) {
      ensureDateBucket(bucketIso).replies++;
    }

    const touchIso = r.sent_at || r.delivered_at || r.read_at || r.created_at;
    const arr = touchesByLead.get(matchedLead.id) || [];
    // Deduplicate same lead + same campaign keeping earliest/strongest touch
    const existingIdx = arr.findIndex((x) => x.campaign.id === camp.id);
    if (existingIdx >= 0) {
      if (sentMs < arr[existingIdx].touchMs) {
        arr[existingIdx] = {
          campaign: camp,
          recipient: r,
          touchMs: sentMs,
          touchIso,
          repliedAfterCampaign: replyAfter || arr[existingIdx].repliedAfterCampaign,
        };
      }
    } else {
      arr.push({
        campaign: camp,
        recipient: r,
        touchMs: sentMs,
        touchIso,
        repliedAfterCampaign: replyAfter,
      });
    }
    touchesByLead.set(matchedLead.id, arr);
  }

  // Per-campaign accumulators
  interface CampAccumulator {
    inboundReplies: number;
    associatedLeadIds: Set<string>;
    newLeadIds: Set<string>;
    reengagedLeadIds: Set<string>;
    qualifiedLeadIds: Set<string>;
    unqualifiedLeadIds: Set<string>;
    siteVisitsScheduled: number;
    siteVisitsCompleted: number;
    negotiationsStarted: number;
    bookingsConfirmed: number;
    dealsClosed: number;
    pipelineValueInr: number;
    expectedRevenueInr: number;
    bookingValueInr: number;
    realizedRevenueInr: number;
    assistedLeadIds: Set<string>;
    assistedBookingValueInr: number;
    assistedRealizedRevenueInr: number;
  }

  const accByCamp = new Map<string, CampAccumulator>();
  const ensureAcc = (cid: string): CampAccumulator => {
    let a = accByCamp.get(cid);
    if (!a) {
      a = {
        inboundReplies: 0,
        associatedLeadIds: new Set(),
        newLeadIds: new Set(),
        reengagedLeadIds: new Set(),
        qualifiedLeadIds: new Set(),
        unqualifiedLeadIds: new Set(),
        siteVisitsScheduled: 0,
        siteVisitsCompleted: 0,
        negotiationsStarted: 0,
        bookingsConfirmed: 0,
        dealsClosed: 0,
        pipelineValueInr: 0,
        expectedRevenueInr: 0,
        bookingValueInr: 0,
        realizedRevenueInr: 0,
        assistedLeadIds: new Set(),
        assistedBookingValueInr: 0,
        assistedRealizedRevenueInr: 0,
      };
      accByCamp.set(cid, a);
    }
    return a;
  };

  for (const [leadId, touches] of touchesByLead.entries()) {
    for (const t of touches) {
      if (t.repliedAfterCampaign) {
        ensureAcc(t.campaign.id).inboundReplies++;
      }
    }
    touches.sort((a, b) => a.touchMs - b.touchMs);
    void leadId;
  }

  const windowDays =
    filters.attributionModel === "first_touch"
      ? cfg.first_touch_window_days
      : filters.attributionModel === "last_touch"
      ? cfg.last_touch_window_days
      : cfg.assisted_window_days;
  const windowMs = windowDays * 86400_000;
  const assistedWindowMs = cfg.assisted_window_days * 86400_000;
  const LEAD_CREATE_TOLERANCE_MS = 5 * 60 * 1000;

  let totalPipelineInr = 0;
  let totalExpectedInr = 0;
  let totalBookingInr = 0;
  let totalRealizedInr = 0;
  let primaryAttributedRealizedInr = 0;
  let assistedAttributedRealizedInr = 0;
  let unattributedBookingInr = 0;
  let unattributedRealizedInr = 0;

  let totalAssociatedLeads = 0;
  let totalNewLeads = 0;
  let totalReengagedLeads = 0;
  let totalQualifiedLeads = 0;
  let totalUnqualifiedLeads = 0;
  let totalRepliedLeads = 0;
  let totalVisitsScheduled = 0;
  let totalVisitsCompleted = 0;
  let totalNegotiations = 0;
  let totalBookingsConfirmed = 0;
  let totalDealsClosed = 0;

  const agentAcc = new Map<string, AgentCampaignPerformanceRow>();
  const leadAttributionDetails: AttributedLeadDetailRow[] = [];

  for (const lead of filteredLeads) {
    const isClosedWon = lead.status === "closed_won";
    const isClosedLost = lead.status === "closed_lost";
    const pipelineVal = !isClosedWon && !isClosedLost ? Number(lead.estimated_deal_value_inr || 0) : 0;
    const expectedVal = !isClosedLost ? Number(lead.expected_revenue_inr || 0) : 0;
    const bookingVal = isClosedWon ? Number(lead.booking_value_inr || 0) : 0;
    const realizedVal = Number(lead.realized_revenue_inr || 0);

    totalPipelineInr += pipelineVal;
    totalExpectedInr += expectedVal;
    totalBookingInr += bookingVal;
    totalRealizedInr += realizedVal;

    const touches = touchesByLead.get(lead.id) || [];
    const leadCreatedMs = Date.parse(lead.created_at);
    const outcomeMs = Date.parse(
      (isClosedWon && lead.closed_at) || lead.updated_at || lead.created_at
    );

    const eligibleTouches = touches.filter((t) => {
      if (!Number.isFinite(outcomeMs)) return true;
      return outcomeMs - t.touchMs <= windowMs;
    });

    const assistedEligibleTouches = touches.filter((t) => {
      if (!Number.isFinite(outcomeMs)) return true;
      return outcomeMs - t.touchMs <= assistedWindowMs;
    });

    const override = manualOverrideByLead.get(lead.id);
    let primaryTouch: QualifyingTouch | null = null;
    if (override) {
      const ovTouch = touches.find((t) => t.campaign.id === override.campaign_id);
      if (ovTouch) {
        primaryTouch = ovTouch;
      } else if (visibleCampaignMap.has(override.campaign_id)) {
        const ovCamp = visibleCampaignMap.get(override.campaign_id)!;
        primaryTouch = {
          campaign: ovCamp,
          recipient: {
            id: `manual-${lead.id}`,
            campaign_id: ovCamp.id,
            normalized_phone: normalizePhoneTail10(lead.phone),
            consent_status: "opted_in",
            status: "delivered",
            created_at: override.source_event_at,
          },
          touchMs: Date.parse(override.source_event_at) || leadCreatedMs,
          touchIso: override.source_event_at,
          repliedAfterCampaign: false,
        };
      }
    } else if (eligibleTouches.length > 0) {
      primaryTouch =
        filters.attributionModel === "first_touch"
          ? eligibleTouches[0]
          : eligibleTouches[eligibleTouches.length - 1];
    }

    const visits = visitsByLead.get(lead.id) || [];
    const svScheduled = visits.filter((v) =>
      ["scheduled", "confirmed", "completed", "rescheduled"].includes(v.status)
    ).length;
    const svCompleted = visits.filter((v) => v.status === "completed").length;

    const isQualified = [
      "qualified",
      "site_visit_scheduled",
      "negotiation",
      "closed_won",
    ].includes(lead.status);
    const isNegotiationPlus = ["negotiation", "closed_won"].includes(lead.status);
    const repliedAny = touches.some((t) => t.repliedAfterCampaign);

    if (primaryTouch) {
      totalAssociatedLeads++;
      if (repliedAny) totalRepliedLeads++;
      if (isQualified) totalQualifiedLeads++;
      else totalUnqualifiedLeads++;
      if (svScheduled > 0 || lead.status === "site_visit_scheduled") totalVisitsScheduled += Math.max(svScheduled, lead.status === "site_visit_scheduled" ? 1 : 0);
      if (svCompleted > 0) totalVisitsCompleted += svCompleted;
      if (isNegotiationPlus) totalNegotiations++;
      if (isClosedWon) {
        totalBookingsConfirmed++;
        totalDealsClosed++;
      }

      const firstTouchEver = eligibleTouches[0] || primaryTouch;
      const isNewLead =
        Number.isFinite(leadCreatedMs) &&
        leadCreatedMs >= firstTouchEver.touchMs - LEAD_CREATE_TOLERANCE_MS &&
        leadCreatedMs <= firstTouchEver.touchMs + cfg.first_touch_window_days * 86400_000;

      if (isNewLead) totalNewLeads++;
      else totalReengagedLeads++;

      const campAcc = ensureAcc(primaryTouch.campaign.id);
      campAcc.associatedLeadIds.add(lead.id);
      if (isNewLead && primaryTouch.campaign.id === firstTouchEver.campaign.id) {
        campAcc.newLeadIds.add(lead.id);
      } else {
        campAcc.reengagedLeadIds.add(lead.id);
      }
      if (isQualified) campAcc.qualifiedLeadIds.add(lead.id);
      else campAcc.unqualifiedLeadIds.add(lead.id);

      campAcc.siteVisitsScheduled += Math.max(svScheduled, lead.status === "site_visit_scheduled" ? 1 : 0);
      campAcc.siteVisitsCompleted += svCompleted;
      if (isNegotiationPlus) campAcc.negotiationsStarted++;
      if (isClosedWon) {
        campAcc.bookingsConfirmed++;
        campAcc.dealsClosed++;
      }
      campAcc.pipelineValueInr += pipelineVal;
      campAcc.expectedRevenueInr += expectedVal;
      campAcc.bookingValueInr += bookingVal;
      campAcc.realizedRevenueInr += realizedVal;
      primaryAttributedRealizedInr += realizedVal;

      // Agent productivity accumulation (single-credited under primary model)
      const aid = lead.assigned_to || "unassigned";
      let ag = agentAcc.get(aid);
      if (!ag) {
        ag = {
          agentId: aid,
          agentName: dataset.staffNames[aid] || (aid === "unassigned" ? "Unassigned" : aid),
          leadsTouched: 0,
          qualifiedLeads: 0,
          siteVisitsCompleted: 0,
          bookingsConfirmed: 0,
          realizedRevenueInr: 0,
          bookingValueInr: 0,
        };
        agentAcc.set(aid, ag);
      }
      ag.leadsTouched++;
      if (isQualified) ag.qualifiedLeads++;
      ag.siteVisitsCompleted += svCompleted;
      if (isClosedWon) {
        ag.bookingsConfirmed++;
        ag.bookingValueInr += bookingVal;
      }
      ag.realizedRevenueInr += realizedVal;

      // Assisted credit for other qualifying campaigns within assisted_window_days
      const assistedNames: string[] = [];
      const assistedIds: string[] = [];
      for (const at of assistedEligibleTouches) {
        if (at.campaign.id === primaryTouch.campaign.id) continue;
        const aAcc = ensureAcc(at.campaign.id);
        aAcc.assistedLeadIds.add(lead.id);
        aAcc.assistedBookingValueInr += bookingVal;
        aAcc.assistedRealizedRevenueInr += realizedVal;
        assistedIds.push(at.campaign.id);
        assistedNames.push(at.campaign.name);
      }
      if (assistedIds.length > 0) {
        assistedAttributedRealizedInr += realizedVal;
      }

      leadAttributionDetails.push({
        leadId: lead.id,
        leadName: lead.full_name || "Unnamed Lead",
        phone: lead.phone,
        status: lead.status,
        source: lead.source || "unknown",
        assignedAgentId: lead.assigned_to || null,
        assignedAgentName:
          (lead.assigned_to && dataset.staffNames[lead.assigned_to]) || "Unassigned",
        projectId: lead.project_id || null,
        projectName:
          (lead.project_id && dataset.projectNames[lead.project_id]) ||
          lead.project_name ||
          "Unassigned Project",
        primaryCampaignId: primaryTouch.campaign.id,
        primaryCampaignName: primaryTouch.campaign.name,
        attributionRole: isNewLead ? "new_lead" : "re_engaged",
        assistedCampaignIds: assistedIds,
        assistedCampaignNames: assistedNames,
        isManualOverride: Boolean(override),
        manualOverrideReason: override?.adjustment_reason || null,
        touchTimestamp: primaryTouch.touchIso,
        repliedAfterCampaign: repliedAny,
        siteVisitsScheduled: svScheduled,
        siteVisitsCompleted: svCompleted,
        pipelineValueInr: pipelineVal,
        expectedRevenueInr: expectedVal,
        bookingValueInr: bookingVal,
        realizedRevenueInr: realizedVal,
      });
    } else {
      unattributedBookingInr += bookingVal;
      unattributedRealizedInr += realizedVal;
    }
  }

  // Build Campaign Comparison Rows + Aggregate Delivery & ROI
  const overallDeliv = emptyDeliveryMetrics();
  let totalCostInr = 0;
  let totalReplies = 0;

  const campaignRows: CampaignAnalyticsRow[] = visibleCampaigns.map((camp) => {
    const recips = recipsByCampaign.get(camp.id) || [];
    const delivery = computeSingleCampaignDeliveryMetrics(camp, recips);
    const acc = accByCamp.get(camp.id);
    const exps = expensesByCampaign.get(camp.id) || [];

    const costByCat: Record<ExpenseCategoryKey, number> = {
      whatsapp_messaging: 0,
      advertising_spend: 0,
      creative_production: 0,
      agency_expenses: 0,
      other: 0,
    };
    let campCost = 0;
    for (const e of exps) {
      const amt = Number(e.amount_inr || 0);
      campCost += amt;
      costByCat[e.expense_category] = (costByCat[e.expense_category] || 0) + amt;
    }

    overallDeliv.totalRecipients += delivery.totalRecipients;
    overallDeliv.queuedCount += delivery.queuedCount;
    overallDeliv.sentOnlyCount += delivery.sentOnlyCount;
    overallDeliv.deliveredUnreadCount += delivery.deliveredUnreadCount;
    overallDeliv.readOnlyCount += delivery.readOnlyCount;
    overallDeliv.sentCumulative += delivery.sentCumulative;
    overallDeliv.deliveredCumulative += delivery.deliveredCumulative;
    overallDeliv.readCount += delivery.readCount;
    overallDeliv.failedCount += delivery.failedCount;
    overallDeliv.sendingUnknownCount += delivery.sendingUnknownCount;
    overallDeliv.suppressedCount += delivery.suppressedCount;
    overallDeliv.optedOutCount += delivery.optedOutCount;
    overallDeliv.skippedCount += delivery.skippedCount;

    totalCostInr += campCost;
    totalReplies += acc?.inboundReplies || 0;

    const qualCount = acc?.qualifiedLeadIds.size || 0;
    const bookCount = acc?.bookingsConfirmed || 0;
    const realized = acc?.realizedRevenueInr || 0;

    return {
      campaignId: camp.id,
      campaignName: camp.name,
      category: camp.campaign_category || camp.campaign_type,
      status: camp.status,
      isTestFixture: isFixtureCampaign(camp),
      createdAt: camp.created_at,
      delivery,
      inboundReplies: acc?.inboundReplies || 0,
      leadsAssociated: acc?.associatedLeadIds.size || 0,
      newLeadsGenerated: acc?.newLeadIds.size || 0,
      existingLeadsReengaged: acc?.reengagedLeadIds.size || 0,
      qualifiedLeads: qualCount,
      unqualifiedLeads: acc?.unqualifiedLeadIds.size || 0,
      siteVisitsScheduled: acc?.siteVisitsScheduled || 0,
      siteVisitsCompleted: acc?.siteVisitsCompleted || 0,
      negotiationsStarted: acc?.negotiationsStarted || 0,
      bookingsConfirmed: bookCount,
      dealsClosed: acc?.dealsClosed || 0,
      pipelineValueInr: acc?.pipelineValueInr || 0,
      expectedRevenueInr: acc?.expectedRevenueInr || 0,
      bookingValueInr: acc?.bookingValueInr || 0,
      realizedRevenueInr: realized,
      assistedBookingValueInr: acc?.assistedBookingValueInr || 0,
      assistedRealizedRevenueInr: acc?.assistedRealizedRevenueInr || 0,
      campaignCostInr: Math.round(campCost),
      costByCategory: costByCat,
      costPerQualifiedLeadInr:
        campCost > 0 && qualCount > 0 ? Math.round(campCost / qualCount) : null,
      costPerBookingInr:
        campCost > 0 && bookCount > 0 ? Math.round(campCost / bookCount) : null,
      roiPct:
        campCost > 0
          ? Math.round(((realized - campCost) / campCost) * 1000) / 10
          : null,
    };
  });

  overallDeliv.deliveryRatePct = pct(overallDeliv.deliveredCumulative, overallDeliv.sentCumulative);
  overallDeliv.readRatePct = pct(overallDeliv.readCount, overallDeliv.deliveredCumulative);
  overallDeliv.failureRatePct = pct(overallDeliv.failedCount, overallDeliv.sentCumulative);

  const hasCostData = totalCostInr > 0;
  const dateSeries = Array.from(dateBuckets.values()).sort((a, b) =>
    a.dateKey.localeCompare(b.dateKey)
  );

  const funnel = [
    { stage: "Sent", count: overallDeliv.sentCumulative },
    { stage: "Delivered", count: overallDeliv.deliveredCumulative },
    { stage: "Read", count: overallDeliv.readCount },
    { stage: "Interacted / Replied", count: totalRepliedLeads },
    { stage: "Qualified Leads", count: totalQualifiedLeads },
    { stage: "Site Visits", count: totalVisitsScheduled },
    { stage: "Negotiations", count: totalNegotiations },
    { stage: "Bookings / Won", count: totalBookingsConfirmed },
  ];

  return {
    generatedAt: now.toISOString(),
    model: filters.attributionModel,
    excludedFixturesCount: excludedFixtures.length,
    delivery: overallDeliv,
    engagement: {
      inboundReplies: totalReplies,
      replyRatePct: pct(totalReplies, overallDeliv.deliveredCumulative || overallDeliv.sentCumulative),
      dateSeries,
    },
    leadGeneration: {
      leadsAssociated: totalAssociatedLeads,
      newLeadsGenerated: totalNewLeads,
      existingLeadsReengaged: totalReengagedLeads,
      qualifiedLeads: totalQualifiedLeads,
      unqualifiedLeads: totalUnqualifiedLeads,
    },
    funnel,
    siteVisits: {
      scheduled: totalVisitsScheduled,
      completed: totalVisitsCompleted,
    },
    bookings: {
      negotiationsStarted: totalNegotiations,
      bookingsConfirmed: totalBookingsConfirmed,
      dealsClosed: totalDealsClosed,
    },
    revenue: {
      pipelineValueInr: totalPipelineInr,
      expectedRevenueInr: totalExpectedInr,
      bookingValueInr: totalBookingInr,
      realizedRevenueInr: totalRealizedInr,
      campaignAttributedRealizedInr: primaryAttributedRealizedInr,
      campaignAssistedRealizedInr: assistedAttributedRealizedInr,
      unattributedBookingValueInr: unattributedBookingInr,
      unattributedRealizedRevenueInr: unattributedRealizedInr,
    },
    roi: {
      totalCostInr: Math.round(totalCostInr),
      costPerQualifiedLeadInr:
        hasCostData && totalQualifiedLeads > 0
          ? Math.round(totalCostInr / totalQualifiedLeads)
          : null,
      costPerBookingInr:
        hasCostData && totalBookingsConfirmed > 0
          ? Math.round(totalCostInr / totalBookingsConfirmed)
          : null,
      roiPct: hasCostData
        ? Math.round(((primaryAttributedRealizedInr - totalCostInr) / totalCostInr) * 1000) / 10
        : null,
      hasCostData,
    },
    campaignRows,
    agentRows: Array.from(agentAcc.values()).sort(
      (a, b) => b.realizedRevenueInr - a.realizedRevenueInr
    ),
    leadAttributionDetails,
  };
}

export function sanitizeCsvCell(val: unknown): string {
  const s = String(val ?? "");
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildCampaignComparisonCsv(rows: CampaignAnalyticsRow[]): string {
  const headers = [
    "Campaign Name",
    "Category",
    "Status",
    "Total Recipients",
    "Sent",
    "Delivered",
    "Read",
    "Failed",
    "Unknown",
    "Delivery Rate %",
    "Read Rate %",
    "Leads Associated",
    "New Leads",
    "Re-engaged Leads",
    "Qualified Leads",
    "Site Visits Completed",
    "Confirmed Bookings",
    "Booking Value INR",
    "Realized Revenue INR",
    "Campaign Cost INR",
    "Cost Per Qualified Lead INR",
    "Cost Per Booking INR",
    "ROI %",
  ];
  const lines = [
    headers.map(sanitizeCsvCell).join(","),
    ...rows.map((r) =>
      [
        r.campaignName,
        r.category,
        r.status,
        r.delivery.totalRecipients,
        r.delivery.sentCumulative,
        r.delivery.deliveredCumulative,
        r.delivery.readCount,
        r.delivery.failedCount,
        r.delivery.sendingUnknownCount,
        r.delivery.deliveryRatePct,
        r.delivery.readRatePct,
        r.leadsAssociated,
        r.newLeadsGenerated,
        r.existingLeadsReengaged,
        r.qualifiedLeads,
        r.siteVisitsCompleted,
        r.bookingsConfirmed,
        r.bookingValueInr,
        r.realizedRevenueInr,
        r.campaignCostInr > 0 ? r.campaignCostInr : "Not Available",
        r.costPerQualifiedLeadInr ?? "Not Available",
        r.costPerBookingInr ?? "Not Available",
        r.roiPct ?? "Not Available",
      ]
        .map(sanitizeCsvCell)
        .join(",")
    ),
  ];
  return lines.join("\n");
}
