import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Bot,
  CalendarPlus,
  CheckCircle2,
  ExternalLink,
  MessageSquare,
  Phone,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import type {
  AutomationRuleRow,
  FollowUpRecommendation,
} from "@/lib/followUpAutomationEngine";
import { evaluateFollowUpAutomation } from "@/lib/followUpAutomationEngine";
import {
  createTaskFromRecommendation,
  dismissRecommendation,
  toggleFollowUpAutomationRule,
} from "@/lib/followUpAutomationService";
import type { CrmFollowUp, CrmLead, CrmSiteVisit } from "@/types/crm";
import { CRM_PROJECT_REF } from "@/integrations/supabase/crmClient";
import { formatTelHref, formatWhatsAppHref } from "@/components/crm/leads/leadConstants";
import { handleDirectWhatsAppAnchorClick } from "@/lib/whatsappPhone";
import { useToast } from "@/hooks/use-toast";

interface FollowUpAutomationPanelProps {
  leads: CrmLead[];
  followUps: CrmFollowUp[];
  siteVisits: CrmSiteVisit[];
  rules: AutomationRuleRow[];
  isAdmin: boolean;
  onRefresh: () => Promise<void>;
  onOpenLead: (leadId: string) => void;
  onRulesChange: (rules: AutomationRuleRow[]) => void;
}

const TIER_STYLES: Record<string, string> = {
  critical: "bg-red-500/15 text-red-700 border-red-300",
  high: "bg-amber-500/15 text-amber-800 border-amber-300",
  medium: "bg-sky-500/15 text-sky-800 border-sky-300",
  low: "bg-slate-500/15 text-slate-700 border-slate-300",
};

export const FollowUpAutomationPanel: React.FC<FollowUpAutomationPanelProps> = ({
  leads,
  followUps,
  siteVisits,
  rules,
  isAdmin,
  onRefresh,
  onOpenLead,
  onRulesChange,
}) => {
  const { toast } = useToast();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [dismissedKeys, setDismissedKeys] = useState<Set<string>>(new Set());
  const [showRules, setShowRules] = useState(false);

  const automation = useMemo(
    () =>
      evaluateFollowUpAutomation({
        leads,
        followUps,
        siteVisits,
        rules,
      }),
    [leads, followUps, siteVisits, rules]
  );

  const visibleRecommendations = useMemo(
    () =>
      automation.recommendations.filter(
        (r) => !dismissedKeys.has(r.recommendationKey)
      ),
    [automation.recommendations, dismissedKeys]
  );

  const handleCreateTask = async (rec: FollowUpRecommendation) => {
    setBusyKey(rec.recommendationKey);
    try {
      await createTaskFromRecommendation(rec);
      setDismissedKeys((prev) => new Set(prev).add(rec.recommendationKey));
      toast({
        title: "Follow-up task scheduled",
        description: `Created ${rec.recommendedChannel.toUpperCase()} task for ${rec.leadName} (no auto-message sent).`,
      });
      await onRefresh();
    } catch (err) {
      toast({
        title: "Failed to create follow-up task",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleDismiss = async (rec: FollowUpRecommendation) => {
    setBusyKey(rec.recommendationKey);
    try {
      await dismissRecommendation(rec);
      setDismissedKeys((prev) => new Set(prev).add(rec.recommendationKey));
      toast({
        title: "Recommendation dismissed",
        description: `${rec.leadName} removed from queue.`,
      });
    } catch (err) {
      toast({
        title: "Failed to dismiss",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleRule = async (rule: AutomationRuleRow) => {
    if (!isAdmin) return;
    setBusyKey(`rule:${rule.rule_key}`);
    try {
      const updated = await toggleFollowUpAutomationRule(
        rule.rule_key,
        !rule.is_enabled
      );
      onRulesChange(
        rules.map((r) => (r.rule_key === updated.rule_key ? updated : r))
      );
      toast({
        title: `Rule ${updated.is_enabled ? "enabled" : "disabled"}`,
        description: updated.name,
      });
    } catch (err) {
      toast({
        title: "Failed to update rule",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <section
      aria-label="Intelligent Follow-Up Automation"
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500/10 text-amber-700">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Intelligent Follow-Up Queue &amp; Next Best Action
              </h2>
              <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                AUTO-DISPATCH DISABLED (MANUAL ACTION ONLY)
              </span>
              <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-mono text-slate-600">
                ENV: {CRM_PROJECT_REF}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Deterministic priority scoring across hot buyers, overdue tasks, site visits, and inactive leads.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowRules((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          {showRules ? "Hide Rules" : `Automation Rules (${rules.filter((r) => r.is_enabled).length}/${rules.length})`}
        </button>
      </div>

      {/* Completion & Conversion Summary Strip */}
      <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-2.5">
          <div className="text-[11px] font-medium text-slate-500">Action Queue</div>
          <div className="mt-0.5 text-lg font-semibold text-slate-900">
            {visibleRecommendations.length}
            <span className="ml-1.5 text-xs font-normal text-red-600">
              ({automation.criticalCount} critical)
            </span>
          </div>
        </div>
        <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-2.5">
          <div className="text-[11px] font-medium text-slate-500">Task Completion Rate</div>
          <div className="mt-0.5 text-lg font-semibold text-slate-900">
            {automation.metrics.completionRatePct !== null
              ? `${automation.metrics.completionRatePct}%`
              : "Not Available"}
          </div>
        </div>
        <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-2.5">
          <div className="text-[11px] font-medium text-slate-500">Follow-Up → Site Visit</div>
          <div className="mt-0.5 text-lg font-semibold text-slate-900">
            {automation.metrics.followUpToVisitRatePct !== null
              ? `${automation.metrics.followUpToVisitRatePct}%`
              : "Not Available"}
            <span className="ml-1.5 text-xs font-normal text-slate-500">
              ({automation.metrics.leadsWithSiteVisitCount}/{automation.metrics.leadsWithFollowUpCount})
            </span>
          </div>
        </div>
        <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-2.5">
          <div className="text-[11px] font-medium text-slate-500">Follow-Up → Booking</div>
          <div className="mt-0.5 text-lg font-semibold text-slate-900">
            {automation.metrics.followUpToBookingRatePct !== null
              ? `${automation.metrics.followUpToBookingRatePct}%`
              : "Not Available"}
            <span className="ml-1.5 text-xs font-normal text-slate-500">
              ({automation.metrics.leadsClosedWonCount} won)
            </span>
          </div>
        </div>
      </div>

      {/* Rules Drawer */}
      {showRules && (
        <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">
              Follow-Up Automation Rules {isAdmin ? "(Admin Editable)" : "(Read Only)"}
            </span>
            <span className="text-[11px] text-slate-500">
              Auto-messaging is locked OFF on all rules
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {rules.map((rule) => (
              <div
                key={rule.rule_key}
                className="flex items-start justify-between gap-2 rounded-md border border-slate-200 bg-white p-2.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-slate-800">
                    <Bot className="h-3.5 w-3.5 text-amber-600" />
                    <span className="truncate">{rule.name}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500">{rule.description}</p>
                </div>
                <button
                  type="button"
                  disabled={!isAdmin || busyKey === `rule:${rule.rule_key}`}
                  onClick={() => handleToggleRule(rule)}
                  className={`shrink-0 rounded px-2 py-0.5 text-[11px] font-medium ${
                    rule.is_enabled
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-slate-200 text-slate-600"
                  } ${!isAdmin ? "cursor-not-allowed opacity-70" : "hover:opacity-90"}`}
                >
                  {rule.is_enabled ? "Enabled" : "Disabled"}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Priority Queue */}
      <div className="mt-3 space-y-2">
        {visibleRecommendations.length === 0 ? (
          <div className="flex items-center gap-2 rounded-lg border border-dashed border-slate-200 bg-slate-50/50 p-4 text-xs text-slate-600">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            All active leads have up-to-date follow-ups. No immediate automated recommendations pending.
          </div>
        ) : (
          visibleRecommendations.slice(0, 8).map((rec) => {
            const isBusy = busyKey === rec.recommendationKey;
            return (
              <div
                key={rec.recommendationKey}
                className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase ${
                        TIER_STYLES[rec.urgencyTier] ?? TIER_STYLES.medium
                      }`}
                    >
                      {rec.urgencyTier === "critical" ? (
                        <ShieldAlert className="h-3 w-3" />
                      ) : (
                        <AlertTriangle className="h-3 w-3" />
                      )}
                      {rec.urgencyTier} · {rec.priorityScore}/100
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenLead(rec.leadId)}
                      className="text-sm font-semibold text-slate-900 hover:text-amber-700 hover:underline"
                    >
                      {rec.leadName}
                    </button>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
                      {rec.leadStatus}
                    </span>
                    {rec.projectName && (
                      <span className="text-xs text-slate-500">· {rec.projectName}</span>
                    )}
                  </div>
                  <div className="text-xs font-medium text-slate-800">
                    Next Best Action: {rec.recommendedAction}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {rec.ruleName} — {rec.reasonSummary}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleCreateTask(rec)}
                    className="inline-flex items-center gap-1 rounded-md bg-[#0F172A] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    <CalendarPlus className="h-3.5 w-3.5" />
                    Create Task
                  </button>
                  <a
                    href={formatTelHref(rec.leadPhone)}
                    data-lead-gate-skip="true"
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                    title="Manual Call"
                  >
                    <Phone className="h-3.5 w-3.5" />
                  </a>
                  <a
                    href={formatWhatsAppHref(rec.leadPhone)}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-lead-gate-skip="true"
                    onClick={(e) =>
                      handleDirectWhatsAppAnchorClick(e, rec.leadPhone, null, (reason) =>
                        toast({ title: "Cannot open WhatsApp", description: reason, variant: "destructive" })
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1.5 text-xs text-emerald-700 hover:bg-emerald-50"
                    title="Open Manual WhatsApp"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => onOpenLead(rec.leadId)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                    title="Open Lead Profile"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleDismiss(rec)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1.5 text-xs text-slate-500 hover:bg-slate-50 disabled:opacity-50"
                    title="Dismiss Recommendation"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
};
