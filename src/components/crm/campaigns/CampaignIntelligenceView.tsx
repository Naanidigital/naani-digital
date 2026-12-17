import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import {
  fetchWhatsAppCampaignIntelligenceDataset,
  retryFailedCampaignRecipient,
} from "@/lib/crmWhatsAppIntelligenceService";
import {
  computeWhatsAppCampaignIntelligence,
  type WhatsAppCampaignIntelligenceDataset,
} from "@/lib/whatsappIntelligenceEngine";
import { formatInrCompact } from "@/lib/salesAnalyticsEngine";
import { formatDisplayDateTime } from "@/components/crm/leads/leadConstants";
import { Button } from "@/components/ui/button";
import {
  AlertOctagon,
  AlertTriangle,
  Ban,
  BarChart2,
  CheckCheck,
  Clock,
  ExternalLink,
  IndianRupee,
  Loader2,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";

export const CampaignIntelligenceView: React.FC = () => {
  const { toast } = useToast();
  const [dataset, setDataset] = useState<WhatsAppCampaignIntelligenceDataset>({
    campaigns: [],
    recipients: [],
    leads: [],
    conversations: [],
    messages: [],
    suppressions: [],
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const loadIntelligence = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const ds = await fetchWhatsAppCampaignIntelligenceDataset();
      setDataset(ds);
    } catch (err: unknown) {
      setLoadError(
        err instanceof Error ? err.message : "Failed loading WhatsApp & Campaign Intelligence."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadIntelligence();
  }, [loadIntelligence]);

  const report = useMemo(() => computeWhatsAppCampaignIntelligence(dataset), [dataset]);

  const handleRetryRecipient = async (recipientId: string) => {
    if (retryingId) return;
    setRetryingId(recipientId);
    try {
      const res = await retryFailedCampaignRecipient(recipientId);
      if (res.requeued) {
        toast({
          title: "Recipient re-queued safely",
          description: "Eligible recipient was returned to queued state for worker dispatch.",
        });
      } else {
        toast({
          title: "Retry blocked by safeguard",
          description: res.reason || "Recipient is suppressed or opted out.",
          variant: "destructive",
        });
      }
      await loadIntelligence();
    } catch (err: unknown) {
      toast({
        title: "Retry denied",
        description: err instanceof Error ? err.message : "Unable to re-queue recipient.",
        variant: "destructive",
      });
    } finally {
      setRetryingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <div>
          <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
            <BarChart2 className="w-5 h-5 text-amber-400" />
            WhatsApp Campaign Intelligence &amp; Revenue Attribution
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Real-time delivery funnel, Lead-to-WhatsApp conversion, failed message monitoring, 24h window telemetry, and CRM revenue attribution.
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => void loadIntelligence()}
          disabled={loading}
          className="border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800"
        >
          <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />
          Refresh Intelligence
        </Button>
      </div>

      {loadError && (
        <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-500/30 text-xs text-rose-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {/* Row 1: Delivery, Attribution & Safeguard KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-[11px] uppercase text-slate-400 font-semibold">Messages Sent</div>
          <div className="text-2xl font-black text-slate-100 mt-1">{report.totals.totalSent}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Across {report.totals.totalCampaigns} campaign(s)
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-[11px] uppercase text-emerald-400 font-semibold">Delivered / Read</div>
          <div className="text-2xl font-black text-emerald-400 mt-1">
            {report.totals.totalDelivered}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {report.totals.totalRead} read receipts
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-[11px] uppercase text-amber-400 font-semibold">CRM Lead Replies</div>
          <div className="text-2xl font-black text-amber-400 mt-1">
            {report.totals.inboundRepliesAfterCampaign}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {report.totals.linkedLeadsReached} CRM leads reached
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-[11px] uppercase text-emerald-300 font-semibold flex items-center gap-1">
            <IndianRupee className="w-3 h-3" /> Attributed Booking
          </div>
          <div className="text-xl font-black text-emerald-300 mt-1">
            {formatInrCompact(report.totals.attributedBookingValueInr)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {report.totals.attributedClosuresWon} attributed closure(s)
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-[11px] uppercase text-sky-400 font-semibold">24h Service Window</div>
          <div className="text-2xl font-black text-sky-400 mt-1">
            {report.totals.active24hConversations}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {report.totals.expired24hConversations} require template
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-[11px] uppercase text-rose-400 font-semibold">Failed / Suppressed</div>
          <div className="text-2xl font-black text-rose-400 mt-1">
            {report.totals.totalFailedCampaignRecipients + report.failedInboxMessages.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {report.totals.totalSuppressedNumbers} opt-outs · {report.totals.totalQuarantinedUnknown} unknown
          </div>
        </div>
      </div>

      {/* Safeguard Compliance Notice */}
      <div className="p-4 rounded-xl bg-slate-900 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-emerald-300">WhatsApp Compliance &amp; Dispatch Safeguards Active:</span>{" "}
            <span className="text-slate-300">
              Free-form Inbox replies require an open 24-hour customer window; campaign retries block opted-out/suppressed numbers and never auto-retry Rule D <code className="text-amber-300">sending_unknown</code> quarantine records.
            </span>
          </div>
        </div>
        <div className="text-[11px] text-slate-400 shrink-0 font-mono">
          Expected Rev: {formatInrCompact(report.totals.attributedExpectedRevenueInr)} · Realized:{" "}
          {formatInrCompact(report.totals.attributedRealizedRevenueInr)}
        </div>
      </div>

      {/* Row 2: Per-Campaign Conversion & Revenue Attribution Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-100">
            Campaign Performance, Conversion &amp; Revenue Attribution
          </h3>
          <span className="text-xs text-slate-400">
            {report.campaignAttribution.length} campaign(s)
          </span>
        </div>

        {report.campaignAttribution.length === 0 ? (
          <div className="text-xs text-slate-500 py-8 text-center bg-slate-950/50 rounded-xl border border-slate-800">
            No WhatsApp campaigns recorded yet. Create or run a campaign to populate attribution metrics.
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-800 rounded-xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-950/80 border-b border-slate-800 text-[10px] uppercase text-slate-400">
                  <th className="py-2.5 px-3">Campaign &amp; Template</th>
                  <th className="py-2.5 px-3 text-right">Sent</th>
                  <th className="py-2.5 px-3 text-right">Delivered %</th>
                  <th className="py-2.5 px-3 text-right">Read %</th>
                  <th className="py-2.5 px-3 text-right">Failed / Opt-Out</th>
                  <th className="py-2.5 px-3 text-right">Leads Reached</th>
                  <th className="py-2.5 px-3 text-right">Replies</th>
                  <th className="py-2.5 px-3 text-right">Visits</th>
                  <th className="py-2.5 px-3 text-right">Won</th>
                  <th className="py-2.5 px-3 text-right">Booking Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {report.campaignAttribution.map((row) => (
                  <tr key={row.campaignId} className="hover:bg-slate-800/30">
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-100">{row.campaignName}</div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        {row.templateName} · {row.status}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-200">{row.sentCount}</td>
                    <td className="py-2.5 px-3 text-right text-emerald-300">
                      {row.deliveredCount} ({row.deliveryRatePct}%)
                    </td>
                    <td className="py-2.5 px-3 text-right text-teal-300">
                      {row.readCount} ({row.readRatePct}%)
                    </td>
                    <td className="py-2.5 px-3 text-right text-rose-300">
                      {row.failedCount} / {row.suppressedOrOptedOutCount}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-200">
                      {row.linkedLeadsCount}
                    </td>
                    <td className="py-2.5 px-3 text-right text-amber-300 font-semibold">
                      {row.inboundRepliesAfterSend}
                    </td>
                    <td className="py-2.5 px-3 text-right text-purple-300">{row.siteVisitLeads}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-emerald-400">
                      {row.attributedClosuresWon}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-100">
                      {formatInrCompact(row.attributedBookingValueInr)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Row 3: Failed Campaign Recipients & Retry Controls */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <AlertOctagon className="w-4 h-4 text-rose-400" />
              Failed &amp; Quarantined Campaign Messages (Safeguarded Retry)
            </h3>
            <p className="text-xs text-slate-400">
              Only eligible opted-in, unsuppressed <code className="text-slate-300">failed</code> recipients with remaining attempts can be re-queued.
            </p>
          </div>
          <span className="text-xs text-slate-400">
            {report.failedCampaignRecipients.length} record(s)
          </span>
        </div>

        {report.failedCampaignRecipients.length === 0 ? (
          <div className="text-xs text-emerald-300/90 py-6 text-center bg-slate-950/50 rounded-xl border border-slate-800 flex items-center justify-center gap-2">
            <CheckCheck className="w-4 h-4" />
            Zero failed or quarantined campaign recipients across monitored campaigns.
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-800 rounded-xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-950/80 border-b border-slate-800 text-[10px] uppercase text-slate-400">
                  <th className="py-2.5 px-3">Recipient / Campaign</th>
                  <th className="py-2.5 px-3">Status &amp; Consent</th>
                  <th className="py-2.5 px-3">Error Reason</th>
                  <th className="py-2.5 px-3 text-right">Attempts</th>
                  <th className="py-2.5 px-3 text-right">Safeguard Retry</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {report.failedCampaignRecipients.map((item) => (
                  <tr key={item.recipientId} className="hover:bg-slate-800/30">
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-100">
                        {item.customerName || "Unknown"} ·{" "}
                        <span className="font-mono text-slate-300">{item.normalizedPhone}</span>
                      </div>
                      <div className="text-[10px] text-slate-400">{item.campaignName}</div>
                    </td>
                    <td className="py-2.5 px-3 space-y-1">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] uppercase font-mono border ${
                          item.isQuarantinedUnknown
                            ? "bg-purple-500/15 text-purple-300 border-purple-500/30"
                            : "bg-rose-500/15 text-rose-300 border-rose-500/30"
                        }`}
                      >
                        {item.status}
                      </span>
                      <div className="text-[10px] text-slate-400">
                        Consent: {item.consentStatus} {item.isSuppressed ? "· SUPPRESSED" : ""}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-300 max-w-xs">
                      <div className="font-mono text-[11px] text-rose-300">
                        {item.lastErrorCode || "META_ERROR"}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {item.lastErrorMessage || "Delivery failed"}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-200">
                      {item.attemptCount} / {item.maxRetries}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {item.canRetrySafely ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={retryingId === item.recipientId}
                          onClick={() => void handleRetryRecipient(item.recipientId)}
                          className="h-7 text-xs border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20"
                        >
                          {retryingId === item.recipientId ? (
                            <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                          ) : (
                            <RotateCcw className="w-3 h-3 mr-1" />
                          )}
                          Re-Queue
                        </Button>
                      ) : (
                        <span
                          className="inline-flex items-center gap-1 text-[10px] text-slate-400 bg-slate-950 px-2 py-1 rounded border border-slate-800"
                          title={item.retryBlockReason || undefined}
                        >
                          <Ban className="w-3 h-3 text-rose-400" />
                          {item.retryBlockReason}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Row 4: Failed 1:1 Inbox Messages Monitor */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-rose-400" />
              Failed Direct Inbox Messages
            </h3>
            <p className="text-xs text-slate-400">
              1:1 outbound agent replies rejected by Meta Cloud API (e.g. 24-hour window expiry or opt-out).
            </p>
          </div>
          <span className="text-xs text-slate-400">
            {report.failedInboxMessages.length} failed message(s)
          </span>
        </div>

        {report.failedInboxMessages.length === 0 ? (
          <div className="text-xs text-slate-400 py-5 text-center bg-slate-950/50 rounded-xl border border-slate-800">
            No failed 1:1 WhatsApp Inbox messages recorded.
          </div>
        ) : (
          <div className="space-y-2">
            {report.failedInboxMessages.map((msg) => (
              <div
                key={msg.messageId}
                className="p-3.5 rounded-xl bg-slate-950/70 border border-rose-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1 min-w-0">
                  <div className="font-semibold text-slate-100 flex items-center gap-2">
                    <span>{msg.customerName || msg.waId || "WhatsApp Contact"}</span>
                    <span className="font-mono text-[11px] text-slate-400">
                      <Clock className="w-3 h-3 inline mr-1" />
                      {formatDisplayDateTime(msg.createdAt)}
                    </span>
                  </div>
                  <p className="text-slate-300 truncate">{msg.content || "(empty message)"}</p>
                  <div className="text-[11px] text-rose-300 font-mono">{msg.decodedError}</div>
                </div>
                <Link
                  to={`/crm/inbox?id=${encodeURIComponent(msg.conversationId)}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 font-semibold shrink-0"
                >
                  Open Conversation <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
