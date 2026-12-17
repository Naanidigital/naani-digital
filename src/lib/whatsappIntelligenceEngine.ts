import { formatMetaError, WHATSAPP_WINDOW_DURATION_MS } from "@/lib/crmWhatsApp";
import type {
  CampaignAttributionRow,
  CrmConversation,
  CrmLead,
  CrmMessage,
  FailedCampaignRecipientItem,
  FailedWhatsAppMessageItem,
  WhatsAppCampaignIntelligenceReport,
} from "@/types/crm";

export interface RawCampaignRecord {
  id: string;
  name: string;
  template_name: string;
  status: string;
  total_recipients: number | null;
  eligible_recipients: number | null;
  sent_count: number | null;
  delivered_count: number | null;
  read_count: number | null;
  failed_count: number | null;
  excluded_count: number | null;
  opted_out_count: number | null;
  unknown_count: number | null;
  created_at: string;
}

export interface RawCampaignRecipientRecord {
  id: string;
  campaign_id: string;
  normalized_phone: string;
  customer_name: string | null;
  crm_lead_id: string | null;
  consent_status: string;
  status: string;
  attempt_count: number | null;
  max_retries: number | null;
  last_error_code: string | null;
  last_error_message: string | null;
  sent_at: string | null;
  delivered_at: string | null;
  read_at: string | null;
  failed_at: string | null;
  created_at: string;
}

export interface RawSuppressionRecord {
  normalized_phone: string;
  reason: string;
}

export interface WhatsAppCampaignIntelligenceDataset {
  campaigns: RawCampaignRecord[];
  recipients: RawCampaignRecipientRecord[];
  leads: CrmLead[];
  conversations: CrmConversation[];
  messages: CrmMessage[];
  suppressions: RawSuppressionRecord[];
}

const pct = (num: number, den: number): number =>
  den > 0 ? Math.round((num / den) * 1000) / 10 : 0;

export const normalizeDigitsTail10 = (raw: string | null | undefined): string => {
  const digits = String(raw || "").replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : digits;
};

export function computeWhatsAppCampaignIntelligence(
  dataset: WhatsAppCampaignIntelligenceDataset,
  now: Date = new Date()
): WhatsAppCampaignIntelligenceReport {
  const nowMs = now.getTime();
  const campaignById = new Map<string, RawCampaignRecord>(
    dataset.campaigns.map((c) => [c.id, c])
  );
  const suppressedSet = new Set<string>(
    dataset.suppressions.map((s) => normalizeDigitsTail10(s.normalized_phone)).filter(Boolean)
  );

  // Index CRM Leads by ID and canonical 10-digit tail
  const leadById = new Map<string, CrmLead>();
  const leadByPhoneTail = new Map<string, CrmLead>();
  for (const l of dataset.leads) {
    leadById.set(l.id, l);
    const tail = normalizeDigitsTail10(l.normalized_phone || l.phone);
    if (tail && !leadByPhoneTail.has(tail)) {
      leadByPhoneTail.set(tail, l);
    }
  }

  // Index conversations & latest inbound timestamp per conversation / tail
  const convById = new Map<string, CrmConversation>();
  const latestInboundByConvId = new Map<string, number>();
  const inboundTimestampsByTail = new Map<string, number[]>();

  for (const c of dataset.conversations) {
    convById.set(c.id, c);
  }
  for (const m of dataset.messages) {
    const isInbound = m.direction === "inbound" || m.sender_type === "customer";
    if (!isInbound) continue;
    const ms = Date.parse(m.created_at);
    if (!Number.isFinite(ms)) continue;

    const prevMax = latestInboundByConvId.get(m.conversation_id) ?? 0;
    if (ms > prevMax) latestInboundByConvId.set(m.conversation_id, ms);

    const conv = convById.get(m.conversation_id);
    const tail = normalizeDigitsTail10(conv?.wa_id);
    if (tail) {
      const arr = inboundTimestampsByTail.get(tail) || [];
      arr.push(ms);
      inboundTimestampsByTail.set(tail, arr);
    }
  }

  let active24hConversations = 0;
  let expired24hConversations = 0;
  for (const c of dataset.conversations) {
    const lastIn = latestInboundByConvId.get(c.id);
    if (lastIn && nowMs - lastIn < WHATSAPP_WINDOW_DURATION_MS) {
      active24hConversations++;
    } else {
      expired24hConversations++;
    }
  }

  // Group recipients by campaign
  const recipsByCampaign = new Map<string, RawCampaignRecipientRecord[]>();
  for (const r of dataset.recipients) {
    const arr = recipsByCampaign.get(r.campaign_id) || [];
    arr.push(r);
    recipsByCampaign.set(r.campaign_id, arr);
  }

  const globalReachedLeadIds = new Set<string>();
  const globalRepliedLeadKeys = new Set<string>();
  const globalWonLeadIds = new Set<string>();

  const campaignAttribution: CampaignAttributionRow[] = dataset.campaigns.map((camp) => {
    const recips = recipsByCampaign.get(camp.id) || [];

    const delivered =
      recips.length > 0
        ? recips.filter((r) => r.status === "delivered" || r.status === "read" || Boolean(r.delivered_at)).length
        : camp.delivered_count ?? 0;
    const read =
      recips.length > 0
        ? recips.filter((r) => r.status === "read" || Boolean(r.read_at)).length
        : camp.read_count ?? 0;
    const sent =
      recips.length > 0
        ? recips.filter(
            (r) =>
              r.status === "sent" ||
              r.status === "delivered" ||
              r.status === "read" ||
              Boolean(r.sent_at)
          ).length
        : camp.sent_count ?? 0;
    const failed =
      recips.length > 0
        ? recips.filter((r) => r.status === "failed").length
        : camp.failed_count ?? 0;
    const unknown =
      recips.length > 0
        ? recips.filter((r) => r.status === "sending_unknown").length
        : camp.unknown_count ?? 0;
    const suppressedOptOut =
      recips.length > 0
        ? recips.filter(
            (r) => r.status === "suppressed" || r.status === "opted_out" || r.status === "skipped"
          ).length
        : (camp.opted_out_count ?? 0) + (camp.excluded_count ?? 0);

    const linkedLeadsMap = new Map<string, CrmLead>();
    let inboundRepliesAfterSend = 0;

    for (const r of recips) {
      const tail = normalizeDigitsTail10(r.normalized_phone);
      const matchedLead =
        (r.crm_lead_id ? leadById.get(r.crm_lead_id) : undefined) ||
        (tail ? leadByPhoneTail.get(tail) : undefined);

      const wasTouched =
        Boolean(r.sent_at) ||
        r.status === "sent" ||
        r.status === "delivered" ||
        r.status === "read";

      if (matchedLead && wasTouched) {
        linkedLeadsMap.set(matchedLead.id, matchedLead);
        globalReachedLeadIds.add(matchedLead.id);
      }

      if (wasTouched && tail) {
        const sentMs = Date.parse(r.sent_at || r.delivered_at || r.created_at);
        const inboundTimes = inboundTimestampsByTail.get(tail) || [];
        if (Number.isFinite(sentMs) && inboundTimes.some((t) => t > sentMs)) {
          inboundRepliesAfterSend++;
          globalRepliedLeadKeys.add(matchedLead?.id || tail);
        }
      }
    }

    let qualifiedPlusLeads = 0;
    let siteVisitLeads = 0;
    let attributedClosuresWon = 0;
    let attributedBookingValueInr = 0;
    let attributedExpectedRevenueInr = 0;
    let attributedRealizedRevenueInr = 0;

    for (const l of linkedLeadsMap.values()) {
      if (
        l.status === "qualified" ||
        l.status === "site_visit_scheduled" ||
        l.status === "negotiation" ||
        l.status === "closed_won"
      ) {
        qualifiedPlusLeads++;
      }
      if (
        l.status === "site_visit_scheduled" ||
        l.status === "negotiation" ||
        l.status === "closed_won"
      ) {
        siteVisitLeads++;
      }
      if (l.status === "closed_won") {
        attributedClosuresWon++;
        globalWonLeadIds.add(l.id);
        attributedBookingValueInr += l.booking_value_inr ?? 0;
      }
      attributedExpectedRevenueInr += l.expected_revenue_inr ?? 0;
      attributedRealizedRevenueInr += l.realized_revenue_inr ?? 0;
    }

    return {
      campaignId: camp.id,
      campaignName: camp.name,
      templateName: camp.template_name,
      status: camp.status,
      createdAt: camp.created_at,
      totalRecipients: camp.total_recipients ?? recips.length,
      eligibleRecipients: camp.eligible_recipients ?? recips.length,
      sentCount: sent,
      deliveredCount: delivered,
      readCount: read,
      failedCount: failed,
      suppressedOrOptedOutCount: suppressedOptOut,
      unknownQuarantinedCount: unknown,
      deliveryRatePct: pct(delivered, sent),
      readRatePct: pct(read, delivered > 0 ? delivered : sent),
      linkedLeadsCount: linkedLeadsMap.size,
      inboundRepliesAfterSend,
      qualifiedPlusLeads,
      siteVisitLeads,
      attributedClosuresWon,
      attributedBookingValueInr,
      attributedExpectedRevenueInr,
      attributedRealizedRevenueInr,
    };
  });

  // Aggregate unique attributed revenue across won leads reached by campaigns
  let totalBookingValueInr = 0;
  let totalExpectedRevenueInr = 0;
  let totalRealizedRevenueInr = 0;
  for (const lid of globalReachedLeadIds) {
    const l = leadById.get(lid);
    if (!l) continue;
    if (l.status === "closed_won") totalBookingValueInr += l.booking_value_inr ?? 0;
    totalExpectedRevenueInr += l.expected_revenue_inr ?? 0;
    totalRealizedRevenueInr += l.realized_revenue_inr ?? 0;
  }

  // Failed 1:1 Inbox Messages
  const failedInboxMessages: FailedWhatsAppMessageItem[] = dataset.messages
    .filter((m) => m.status === "failed")
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
    .slice(0, 100)
    .map((m) => {
      const conv = convById.get(m.conversation_id);
      return {
        messageId: m.id,
        conversationId: m.conversation_id,
        waId: conv?.wa_id || "",
        customerName: conv?.customer_name || null,
        leadId: conv?.lead_id || null,
        content: m.content,
        errorMessage: m.error_message,
        decodedError: formatMetaError(m.error_message),
        createdAt: m.created_at,
      };
    });

  // Failed & Rule-D Quarantined Campaign Recipients
  const failedCampaignRecipients: FailedCampaignRecipientItem[] = dataset.recipients
    .filter((r) => r.status === "failed" || r.status === "sending_unknown")
    .sort(
      (a, b) =>
        Date.parse(b.failed_at || b.created_at) - Date.parse(a.failed_at || a.created_at)
    )
    .slice(0, 150)
    .map((r) => {
      const camp = campaignById.get(r.campaign_id);
      const tail = normalizeDigitsTail10(r.normalized_phone);
      const isSuppressed = suppressedSet.has(tail);
      const isQuarantinedUnknown = r.status === "sending_unknown";
      const attempts = r.attempt_count ?? 0;
      const maxRetries = r.max_retries ?? 3;
      const retriesRemaining = Math.max(0, maxRetries - attempts);

      let retryBlockReason: string | null = null;
      if (isQuarantinedUnknown) {
        retryBlockReason = "Rule D Quarantine: reconcile sending_unknown manually";
      } else if (isSuppressed || r.consent_status === "suppressed" || r.consent_status === "opted_out") {
        retryBlockReason = "Suppressed / Opted Out — sending strictly forbidden";
      } else if (r.consent_status !== "opted_in") {
        retryBlockReason = "Consent status is not opted_in";
      } else if (retriesRemaining <= 0) {
        retryBlockReason = `Retry limit reached (${attempts}/${maxRetries})`;
      }

      return {
        recipientId: r.id,
        campaignId: r.campaign_id,
        campaignName: camp?.name || r.campaign_id,
        normalizedPhone: r.normalized_phone,
        customerName: r.customer_name,
        status: r.status,
        consentStatus: r.consent_status,
        attemptCount: attempts,
        maxRetries,
        retriesRemaining,
        lastErrorCode: r.last_error_code,
        lastErrorMessage: r.last_error_message,
        failedAt: r.failed_at,
        isSuppressed,
        isQuarantinedUnknown,
        canRetrySafely: retryBlockReason === null,
        retryBlockReason,
      };
    });

  const totals = {
    totalCampaigns: dataset.campaigns.length,
    totalSent: campaignAttribution.reduce((s, r) => s + r.sentCount, 0),
    totalDelivered: campaignAttribution.reduce((s, r) => s + r.deliveredCount, 0),
    totalRead: campaignAttribution.reduce((s, r) => s + r.readCount, 0),
    totalFailedCampaignRecipients: failedCampaignRecipients.filter((r) => !r.isQuarantinedUnknown).length,
    totalQuarantinedUnknown: failedCampaignRecipients.filter((r) => r.isQuarantinedUnknown).length,
    totalSuppressedNumbers: dataset.suppressions.length,
    active24hConversations,
    expired24hConversations,
    linkedLeadsReached: globalReachedLeadIds.size,
    inboundRepliesAfterCampaign: globalRepliedLeadKeys.size,
    attributedClosuresWon: globalWonLeadIds.size,
    attributedBookingValueInr: totalBookingValueInr,
    attributedExpectedRevenueInr: totalExpectedRevenueInr,
    attributedRealizedRevenueInr: totalRealizedRevenueInr,
  };

  return {
    generatedAt: now.toISOString(),
    totals,
    campaignAttribution,
    failedInboxMessages,
    failedCampaignRecipients,
  };
}
