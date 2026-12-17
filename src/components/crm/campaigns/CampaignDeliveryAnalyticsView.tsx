import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CRM_PROJECT_REF, IS_CRM_STAGING } from "@/integrations/supabase/crmClient";
import { useCrmAuth } from "@/contexts/CrmAuthContext";
import { useToast } from "@/hooks/use-toast";
import { formatInrCompact } from "@/lib/salesAnalyticsEngine";
import {
  DEFAULT_ATTRIBUTION_CONFIG,
  EXPENSE_CATEGORY_LABELS,
  buildCampaignComparisonCsv,
  computePhase7cAnalytics,
  type AttributionModelKey,
  type ExpenseCategoryKey,
  type Phase7cAttributionConfig,
  type Phase7cDataset,
  type Phase7cFilters,
} from "@/lib/campaignRevenueAttributionEngine";
import {
  addCampaignExpensePhase7c,
  adjustLeadAttributionPhase7c,
  deleteCampaignExpensePhase7c,
  fetchPhase7cDataset,
  upsertAttributionConfigPhase7c,
  type Phase7cAdjustmentLogRow,
} from "@/lib/campaignRevenueAttributionService";
import { LEAD_STATUS_OPTIONS } from "@/components/crm/leads/leadConstants";
import { CRM_TEMPLATE_CATEGORIES } from "@/lib/whatsappCampaignEngine";
import { Button } from "@/components/ui/button";
import {
  AlertTriangle,
  BarChart3,
  Building2,
  CalendarCheck,
  CheckCircle2,
  Download,
  ExternalLink,
  Filter,
  IndianRupee,
  Loader2,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  TrendingUp,
  Users,
  X,
} from "lucide-react";

const FUNNEL_COLORS = [
  "#38bdf8",
  "#22d3ee",
  "#34d399",
  "#f59e0b",
  "#a78bfa",
  "#fb7185",
  "#fbbf24",
  "#10b981",
];

const EMPTY_DATASET: Phase7cDataset = {
  campaigns: [],
  recipients: [],
  leads: [],
  siteVisits: [],
  conversations: [],
  messages: [],
  expenses: [],
  manualOverrides: [],
  staffNames: {},
  projectNames: {},
  config: DEFAULT_ATTRIBUTION_CONFIG,
};

export const CampaignDeliveryAnalyticsView: React.FC = () => {
  const { isAdmin, role, canExportLeads } = useCrmAuth();
  const { toast } = useToast();
  const isAgent = role === "agent";

  const [dataset, setDataset] = useState<Phase7cDataset>(EMPTY_DATASET);
  const [adjustments, setAdjustments] = useState<Phase7cAdjustmentLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [filters, setFilters] = useState<Phase7cFilters>({
    startDate: "",
    endDate: "",
    campaignId: "all",
    campaignCategory: "all",
    assignedAgentId: "all",
    leadSource: "all",
    projectId: "all",
    attributionModel: "last_touch",
    leadStatus: "all",
    excludeTestFixtures: true,
  });

  // Drill-down selected campaign for lead list
  const [drillCampaignId, setDrillCampaignId] = useState<string | null>(null);

  // Admin Modals / Panels
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [expCampaignId, setExpCampaignId] = useState("");
  const [expCategory, setExpCategory] = useState<ExpenseCategoryKey>("whatsapp_messaging");
  const [expAmount, setExpAmount] = useState("");
  const [expDate, setExpDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [expDesc, setExpDesc] = useState("");
  const [savingExp, setSavingExp] = useState(false);

  const [configOpen, setConfigOpen] = useState(false);
  const [cfgState, setCfgState] = useState<Phase7cAttributionConfig>(DEFAULT_ATTRIBUTION_CONFIG);
  const [savingCfg, setSavingCfg] = useState(false);

  const [adjustModalLeadId, setAdjustModalLeadId] = useState<string | null>(null);
  const [adjustNewCampaignId, setAdjustNewCampaignId] = useState("");
  const [adjustReason, setAdjustReason] = useState("");
  const [savingAdj, setSavingAdj] = useState(false);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetchPhase7cDataset();
      setDataset(res.dataset);
      setAdjustments(res.adjustments);
      setCfgState(res.dataset.config);
      setExpCampaignId((prev) => prev || res.dataset.campaigns[0]?.id || "");
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : "Failed to load Phase 7C analytics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const report = useMemo(() => computePhase7cAnalytics(dataset, filters), [dataset, filters]);

  const drilledLeads = useMemo(() => {
    if (!drillCampaignId) return report.leadAttributionDetails;
    return report.leadAttributionDetails.filter(
      (l) =>
        l.primaryCampaignId === drillCampaignId ||
        l.assistedCampaignIds.includes(drillCampaignId)
    );
  }, [report.leadAttributionDetails, drillCampaignId]);

  const distinctSources = useMemo(() => {
    const set = new Set<string>();
    for (const l of dataset.leads) {
      if (l.source) set.add(l.source);
    }
    return Array.from(set).sort();
  }, [dataset.leads]);

  const handleExportCsv = () => {
    if (!canExportLeads) return;
    const csv = buildCampaignComparisonCsv(report.campaignRows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `naani_campaign_attribution_${filters.attributionModel}_${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const amt = Number(expAmount);
    if (!expCampaignId || !Number.isFinite(amt) || amt < 0) {
      toast({
        title: "Invalid expense",
        description: "Select a campaign and enter a valid non-negative INR amount.",
        variant: "destructive",
      });
      return;
    }
    setSavingExp(true);
    try {
      await addCampaignExpensePhase7c({
        campaignId: expCampaignId,
        category: expCategory,
        amountInr: amt,
        expenseDate: expDate,
        description: expDesc,
      });
      toast({ title: "Campaign expense recorded (INR)" });
      setExpenseModalOpen(false);
      setExpAmount("");
      setExpDesc("");
      await loadAnalytics();
    } catch (err: unknown) {
      toast({
        title: "Expense save denied",
        description: err instanceof Error ? err.message : "Error saving expense.",
        variant: "destructive",
      });
    } finally {
      setSavingExp(false);
    }
  };

  const handleDeleteExpense = async (id: string) => {
    if (!isAdmin) return;
    try {
      await deleteCampaignExpensePhase7c(id);
      toast({ title: "Expense deleted" });
      await loadAnalytics();
    } catch (err: unknown) {
      toast({
        title: "Delete failed",
        description: err instanceof Error ? err.message : "Unable to delete expense.",
        variant: "destructive",
      });
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSavingCfg(true);
    try {
      await upsertAttributionConfigPhase7c(cfgState);
      toast({ title: "Attribution windows saved" });
      setConfigOpen(false);
      await loadAnalytics();
    } catch (err: unknown) {
      toast({
        title: "Config update failed",
        description: err instanceof Error ? err.message : "Unable to save rules.",
        variant: "destructive",
      });
    } finally {
      setSavingCfg(false);
    }
  };

  const handleSaveAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !adjustModalLeadId || !adjustNewCampaignId) return;
    setSavingAdj(true);
    try {
      await adjustLeadAttributionPhase7c({
        leadId: adjustModalLeadId,
        newCampaignId: adjustNewCampaignId,
        attributionModel: filters.attributionModel,
        reason: adjustReason || "Manual admin attribution review",
      });
      toast({ title: "Manual attribution recorded with audit trail" });
      setAdjustModalLeadId(null);
      setAdjustReason("");
      await loadAnalytics();
    } catch (err: unknown) {
      toast({
        title: "Attribution override failed",
        description: err instanceof Error ? err.message : "Unable to record override.",
        variant: "destructive",
      });
    } finally {
      setSavingAdj(false);
    }
  };

  return (
    <div className="space-y-5 text-xs">
      {/* Top Banner */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base sm:text-lg font-bold text-[#172033] flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-amber-700" />
              WhatsApp Delivery Analytics &amp; Revenue Attribution
            </h2>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
              {IS_CRM_STAGING ? `STAGING: ${CRM_PROJECT_REF}` : `PRODUCTION: ${CRM_PROJECT_REF}`}
            </span>
            {IS_CRM_STAGING && (
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-bold">
                STAGING — CAMPAIGN EXECUTION DISABLED
              </span>
            )}
          </div>
          <p className="text-[#64748B] mt-1">
            Connects verified campaign delivery receipts with CRM lead generation, site visits, confirmed bookings, realized INR revenue, and campaign ROI.
            {report.excludedFixturesCount > 0 &&
              ` (${report.excludedFixturesCount} synthetic test fixture campaign(s) excluded from business KPIs)`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isAdmin && (
            <>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setConfigOpen(true)}
                className="border-[#E2E8F0] text-[#172033] h-8 text-xs"
              >
                <Settings className="w-3.5 h-3.5 mr-1" /> Windows
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setExpenseModalOpen(true)}
                className="border-amber-200 text-amber-800 hover:bg-amber-50 h-8 text-xs"
              >
                <Plus className="w-3.5 h-3.5 mr-1" /> Add Expense
              </Button>
            </>
          )}
          {canExportLeads && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleExportCsv}
              className="border-[#E2E8F0] text-[#172033] h-8 text-xs"
            >
              <Download className="w-3.5 h-3.5 mr-1" /> Export CSV
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void loadAnalytics()}
            disabled={loading}
            className="border-[#E2E8F0] text-[#172033] h-8 text-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Filters Panel */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <span className="font-bold text-[#172033] flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-amber-700" />
            Analytics &amp; Attribution Filters
          </span>
          <label className="flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={filters.excludeTestFixtures}
              onChange={(e) =>
                setFilters((p) => ({ ...p, excludeTestFixtures: e.target.checked }))
              }
            />
            Exclude test fixture campaigns from business metrics
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
          <div>
            <label className="block text-[10px] text-[#64748B] mb-1">Start Date</label>
            <input
              type="date"
              value={filters.startDate || ""}
              onChange={(e) => setFilters((p) => ({ ...p, startDate: e.target.value }))}
              className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-2 py-1.5 text-[#172033]"
            />
          </div>
          <div>
            <label className="block text-[10px] text-[#64748B] mb-1">End Date</label>
            <input
              type="date"
              value={filters.endDate || ""}
              onChange={(e) => setFilters((p) => ({ ...p, endDate: e.target.value }))}
              className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-2 py-1.5 text-[#172033]"
            />
          </div>
          <div>
            <label className="block text-[10px] text-[#64748B] mb-1">Campaign</label>
            <select
              aria-label="Filter by campaign"
              value={filters.campaignId || "all"}
              onChange={(e) => setFilters((p) => ({ ...p, campaignId: e.target.value }))}
              className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-2 py-1.5 text-[#172033]"
            >
              <option value="all">All Campaigns</option>
              {dataset.campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] text-[#64748B] mb-1">Category</label>
            <select
              aria-label="Filter by campaign category"
              value={filters.campaignCategory || "all"}
              onChange={(e) => setFilters((p) => ({ ...p, campaignCategory: e.target.value }))}
              className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-2 py-1.5 text-[#172033]"
            >
              <option value="all">All Categories</option>
              {CRM_TEMPLATE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] text-[#64748B] mb-1">Attribution Model</label>
            <select
              aria-label="Select attribution model"
              value={filters.attributionModel}
              onChange={(e) =>
                setFilters((p) => ({
                  ...p,
                  attributionModel: e.target.value as AttributionModelKey,
                }))
              }
              className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-2 py-1.5 text-amber-800 font-semibold"
            >
              <option value="last_touch">Last-Touch ({dataset.config.last_touch_window_days}d)</option>
              <option value="first_touch">First-Touch ({dataset.config.first_touch_window_days}d)</option>
              <option value="assisted">Assisted Window ({dataset.config.assisted_window_days}d)</option>
            </select>
          </div>
          <div>
            <label className="block text-[10px] text-[#64748B] mb-1">Lead Status</label>
            <select
              aria-label="Filter by lead status"
              value={filters.leadStatus || "all"}
              onChange={(e) => setFilters((p) => ({ ...p, leadStatus: e.target.value }))}
              className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-2 py-1.5 text-[#172033]"
            >
              <option value="all">All Statuses</option>
              {LEAD_STATUS_OPTIONS.map((st) => (
                <option key={st.value} value={st.value}>
                  {st.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] text-[#64748B] mb-1">Lead Source</label>
            <select
              aria-label="Filter by lead source"
              value={filters.leadSource || "all"}
              onChange={(e) => setFilters((p) => ({ ...p, leadSource: e.target.value }))}
              className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-2 py-1.5 text-[#172033]"
            >
              <option value="all">All Sources</option>
              {distinctSources.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] text-[#64748B] mb-1">Project / Agent</label>
            <select
              aria-label="Filter by assigned agent"
              disabled={isAgent}
              value={filters.assignedAgentId || "all"}
              onChange={(e) => setFilters((p) => ({ ...p, assignedAgentId: e.target.value }))}
              className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-2 py-1.5 text-[#172033] disabled:opacity-60"
            >
              <option value="all">All Staff</option>
              {Object.entries(dataset.staffNames).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {loadError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {loading ? (
        <div className="p-10 text-center bg-white border border-[#E2E8F0] rounded-2xl text-[#64748B]">
          <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-amber-700" />
          Computing campaign delivery and revenue attribution...
        </div>
      ) : (
        <>
          {/* Section 1: Campaign Delivery Overview */}
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="text-sm font-bold text-[#172033]">
                1. Campaign Delivery Overview (Zero Double-Counting)
              </h3>
              <span className="text-[11px] font-mono text-[#64748B]">
                Delivery = Delivered/Sent ({report.delivery.deliveryRatePct}%) · Read = Read/Delivered ({report.delivery.readRatePct}%) · Failure = Failed/Sent ({report.delivery.failureRatePct}%)
              </span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2 font-mono">
              {[
                { label: "Total Recip.", val: report.delivery.totalRecipients, cls: "text-[#172033]" },
                { label: "Queued", val: report.delivery.queuedCount, cls: "text-slate-700" },
                { label: "Sent", val: report.delivery.sentCumulative, cls: "text-sky-700" },
                { label: "Delivered", val: report.delivery.deliveredCumulative, cls: "text-emerald-700" },
                { label: "Read", val: report.delivery.readCount, cls: "text-teal-300" },
                { label: "Failed", val: report.delivery.failedCount, cls: "text-red-700" },
                { label: "Unknown (Rule D)", val: report.delivery.sendingUnknownCount, cls: "text-amber-800" },
                { label: "Suppressed", val: report.delivery.suppressedCount, cls: "text-purple-700" },
                { label: "Opted Out", val: report.delivery.optedOutCount, cls: "text-red-600" },
              ].map((m) => (
                <div key={m.label} className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-2.5">
                  <span className="text-[10px] text-[#64748B] block truncate">{m.label}</span>
                  <span className={`text-base font-bold ${m.cls}`}>{m.val.toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Sections 3, 5, 6 & 8: Lead Gen, Site Visits, Bookings, ROI */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Section 3: Lead Generation */}
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 space-y-2">
              <div className="font-bold text-[#172033] flex items-center gap-1.5">
                <Users className="w-4 h-4 text-sky-700" />
                3. Lead Generation
              </div>
              <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                <div className="bg-[#F8FAFC] p-2 rounded-lg border border-[#E2E8F0]">
                  <span className="text-[#64748B] block text-[10px]">New Leads</span>
                  <strong className="text-emerald-700 text-sm">{report.leadGeneration.newLeadsGenerated}</strong>
                </div>
                <div className="bg-[#F8FAFC] p-2 rounded-lg border border-[#E2E8F0]">
                  <span className="text-[#64748B] block text-[10px]">Re-engaged</span>
                  <strong className="text-amber-800 text-sm">{report.leadGeneration.existingLeadsReengaged}</strong>
                </div>
                <div className="bg-[#F8FAFC] p-2 rounded-lg border border-[#E2E8F0]">
                  <span className="text-[#64748B] block text-[10px]">Qualified</span>
                  <strong className="text-sky-700 text-sm">{report.leadGeneration.qualifiedLeads}</strong>
                </div>
                <div className="bg-[#F8FAFC] p-2 rounded-lg border border-[#E2E8F0]">
                  <span className="text-[#64748B] block text-[10px]">Unqualified</span>
                  <strong className="text-[#64748B] text-sm">{report.leadGeneration.unqualifiedLeads}</strong>
                </div>
              </div>
            </div>

            {/* Section 5: Site Visit Conversion */}
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 space-y-2">
              <div className="font-bold text-[#172033] flex items-center gap-1.5">
                <CalendarCheck className="w-4 h-4 text-purple-700" />
                5. Site Visit Conversion
              </div>
              <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                <div className="bg-[#F8FAFC] p-2 rounded-lg border border-[#E2E8F0]">
                  <span className="text-[#64748B] block text-[10px]">Visits Scheduled</span>
                  <strong className="text-purple-700 text-sm">{report.siteVisits.scheduled}</strong>
                </div>
                <div className="bg-[#F8FAFC] p-2 rounded-lg border border-[#E2E8F0]">
                  <span className="text-[#64748B] block text-[10px]">Visits Completed</span>
                  <strong className="text-emerald-700 text-sm">{report.siteVisits.completed}</strong>
                </div>
                <div className="col-span-2 bg-[#F8FAFC] p-2 rounded-lg border border-[#E2E8F0] flex justify-between">
                  <span className="text-[#64748B]">Replies / Interacted</span>
                  <strong className="text-amber-800">
                    {report.engagement.inboundReplies} ({report.engagement.replyRatePct}%)
                  </strong>
                </div>
              </div>
            </div>

            {/* Section 6: Booking Performance */}
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 space-y-2">
              <div className="font-bold text-[#172033] flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-emerald-700" />
                6. Booking Performance
              </div>
              <div className="grid grid-cols-3 gap-2 font-mono text-[11px]">
                <div className="bg-[#F8FAFC] p-2 rounded-lg border border-[#E2E8F0]">
                  <span className="text-[#64748B] block text-[10px]">Negot.</span>
                  <strong className="text-amber-800 text-sm">{report.bookings.negotiationsStarted}</strong>
                </div>
                <div className="bg-[#F8FAFC] p-2 rounded-lg border border-[#E2E8F0]">
                  <span className="text-[#64748B] block text-[10px]">Bookings</span>
                  <strong className="text-emerald-700 text-sm">{report.bookings.bookingsConfirmed}</strong>
                </div>
                <div className="bg-[#F8FAFC] p-2 rounded-lg border border-[#E2E8F0]">
                  <span className="text-[#64748B] block text-[10px]">Closed</span>
                  <strong className="text-emerald-700 text-sm">{report.bookings.dealsClosed}</strong>
                </div>
              </div>
              <div className="text-[10px] text-[#64748B]">
                Negotiations are never counted as confirmed bookings.
              </div>
            </div>

            {/* Section 8: Campaign Cost & ROI */}
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 space-y-2">
              <div className="font-bold text-[#172033] flex items-center gap-1.5">
                <IndianRupee className="w-4 h-4 text-amber-700" />
                8. Campaign Cost &amp; ROI
              </div>
              <div className="space-y-1.5 font-mono text-[11px]">
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Campaign Spend:</span>
                  <strong className="text-[#172033]">
                    {report.roi.hasCostData ? formatInrCompact(report.roi.totalCostInr) : "Not Available"}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Cost / Qualified Lead:</span>
                  <strong className="text-[#172033]">
                    {report.roi.costPerQualifiedLeadInr !== null
                      ? formatInrCompact(report.roi.costPerQualifiedLeadInr)
                      : "Not Available"}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Cost / Booking:</span>
                  <strong className="text-[#172033]">
                    {report.roi.costPerBookingInr !== null
                      ? formatInrCompact(report.roi.costPerBookingInr)
                      : "Not Available"}
                  </strong>
                </div>
                <div className="flex justify-between pt-1 border-t border-[#E2E8F0]">
                  <span className="text-amber-800">Campaign ROI:</span>
                  <strong className="text-emerald-700">
                    {report.roi.roiPct !== null ? `${report.roi.roiPct}%` : "Not Available"}
                  </strong>
                </div>
              </div>
            </div>
          </div>

          {/* Section 7: Revenue Attribution (Strict Separation) */}
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="text-sm font-bold text-[#172033]">
                7. Revenue Attribution (Estimated vs Confirmed vs Realized)
              </h3>
              <span className="text-[11px] text-[#64748B]">
                Model: <strong className="text-amber-800 uppercase">{report.model.replace("_", "-")}</strong> · Pipeline value is never counted as realized revenue.
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 font-mono">
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3">
                <span className="text-[10px] text-[#64748B] block">Pipeline Value (Est.)</span>
                <span className="text-sm font-bold text-sky-700">
                  {formatInrCompact(report.revenue.pipelineValueInr)}
                </span>
              </div>
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3">
                <span className="text-[10px] text-[#64748B] block">Expected Revenue</span>
                <span className="text-sm font-bold text-[#172033]">
                  {formatInrCompact(report.revenue.expectedRevenueInr)}
                </span>
              </div>
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3">
                <span className="text-[10px] text-[#64748B] block">Confirmed Booking Val.</span>
                <span className="text-sm font-bold text-emerald-700">
                  {formatInrCompact(report.revenue.bookingValueInr)}
                </span>
              </div>
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3">
                <span className="text-[10px] text-[#64748B] block">Total Realized Rev.</span>
                <span className="text-sm font-bold text-emerald-700">
                  {formatInrCompact(report.revenue.realizedRevenueInr)}
                </span>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                <span className="text-[10px] text-emerald-700 block">Campaign Attributed Rev.</span>
                <span className="text-sm font-bold text-emerald-700">
                  {formatInrCompact(report.revenue.campaignAttributedRealizedInr)}
                </span>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
                <span className="text-[10px] text-amber-800 block">Campaign Assisted Rev.</span>
                <span className="text-sm font-bold text-amber-800">
                  {formatInrCompact(report.revenue.campaignAssistedRealizedInr)}
                </span>
              </div>
            </div>

            {report.revenue.unattributedRealizedRevenueInr > 0 && (
              <div className="text-[11px] text-[#64748B]">
                Unattributed Realized Revenue (no qualifying campaign touch within window):{" "}
                <strong className="text-[#172033]">
                  {formatInrCompact(report.revenue.unattributedRealizedRevenueInr)}
                </strong>
              </div>
            )}
          </div>

          {/* Sections 2 & 4: Charts (Sales Funnel & Date-wise Delivery) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 space-y-3">
              <h3 className="text-sm font-bold text-[#172033] flex items-center gap-1.5">
                <BarChart3 className="w-4 h-4 text-amber-700" />
                4. Campaign-to-Closure Funnel
              </h3>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.funnel} margin={{ top: 8, right: 12, left: 0, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="stage"
                      tick={{ fill: "#64748b", fontSize: 10 }}
                      angle={-20}
                      textAnchor="end"
                      interval={0}
                    />
                    <YAxis tick={{ fill: "#64748b", fontSize: 10 }} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#ffffff", borderColor: "#e2e8f0", fontSize: 12 }}
                    />
                    <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                      {report.funnel.map((entry, idx) => (
                        <Cell key={entry.stage} fill={FUNNEL_COLORS[idx % FUNNEL_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 space-y-3">
              <h3 className="text-sm font-bold text-[#172033]">
                2. Date-Wise Engagement &amp; Delivery Trend
              </h3>
              {report.engagement.dateSeries.length === 0 ? (
                <div className="h-60 flex items-center justify-center text-[#64748B] bg-[#F8FAFC] rounded-xl border border-[#E2E8F0]">
                  No dated delivery receipts available in current filter range.
                </div>
              ) : (
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={report.engagement.dateSeries} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="dateKey" tick={{ fill: "#64748b", fontSize: 10 }} />
                      <YAxis tick={{ fill: "#64748b", fontSize: 10 }} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{ backgroundColor: "#ffffff", borderColor: "#e2e8f0", fontSize: 12 }}
                      />
                      <Bar dataKey="sent" name="Sent" fill="#38bdf8" />
                      <Bar dataKey="delivered" name="Delivered" fill="#34d399" />
                      <Bar dataKey="read" name="Read" fill="#f59e0b" />
                      <Bar dataKey="replies" name="Replies" fill="#a78bfa" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          {/* Section 10: Campaign Comparison Table */}
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="text-sm font-bold text-[#172033]">
                10. Campaign Comparison &amp; ROI Matrix ({report.campaignRows.length})
              </h3>
              {drillCampaignId && (
                <button
                  type="button"
                  onClick={() => setDrillCampaignId(null)}
                  className="text-[11px] text-amber-800 hover:underline"
                >
                  Clear campaign drill-down
                </button>
              )}
            </div>

            {report.campaignRows.length === 0 ? (
              <div className="p-8 text-center text-[#64748B] bg-[#F8FAFC] rounded-xl border border-[#E2E8F0]">
                No campaigns match the active filters. Toggle &quot;Exclude test fixture campaigns&quot; above if inspecting synthetic staging records.
              </div>
            ) : (
              <div className="overflow-x-auto border border-[#E2E8F0] rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[10px] uppercase text-[#64748B]">
                      <th className="py-2 px-3">Campaign</th>
                      <th className="py-2 px-2 text-right">Sent</th>
                      <th className="py-2 px-2 text-right">Deliv %</th>
                      <th className="py-2 px-2 text-right">Read %</th>
                      <th className="py-2 px-2 text-right">Leads</th>
                      <th className="py-2 px-2 text-right">Visits</th>
                      <th className="py-2 px-2 text-right">Bookings</th>
                      <th className="py-2 px-2 text-right">Realized</th>
                      <th className="py-2 px-2 text-right">Cost</th>
                      <th className="py-2 px-2 text-right">ROI</th>
                      <th className="py-2 px-3 text-right">Drill-Down</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.campaignRows.map((row) => (
                      <tr key={row.campaignId} className="hover:bg-slate-100">
                        <td className="py-2 px-3">
                          <div className="font-semibold text-[#172033]">{row.campaignName}</div>
                          <div className="text-[10px] text-[#64748B]">
                            {row.category} · {row.status}
                          </div>
                        </td>
                        <td className="py-2 px-2 text-right font-mono">{row.delivery.sentCumulative}</td>
                        <td className="py-2 px-2 text-right font-mono text-emerald-700">
                          {row.delivery.deliveryRatePct}%
                        </td>
                        <td className="py-2 px-2 text-right font-mono text-teal-300">
                          {row.delivery.readRatePct}%
                        </td>
                        <td className="py-2 px-2 text-right font-mono">
                          {row.leadsAssociated} ({row.newLeadsGenerated} new)
                        </td>
                        <td className="py-2 px-2 text-right font-mono">{row.siteVisitsCompleted}</td>
                        <td className="py-2 px-2 text-right font-mono text-emerald-700">
                          {row.bookingsConfirmed}
                        </td>
                        <td className="py-2 px-2 text-right font-mono text-emerald-700">
                          {formatInrCompact(row.realizedRevenueInr)}
                        </td>
                        <td className="py-2 px-2 text-right font-mono">
                          {row.campaignCostInr > 0
                            ? formatInrCompact(row.campaignCostInr)
                            : "Not Available"}
                        </td>
                        <td className="py-2 px-2 text-right font-mono text-amber-800">
                          {row.roiPct !== null ? `${row.roiPct}%` : "Not Available"}
                        </td>
                        <td className="py-2 px-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setDrillCampaignId((prev) =>
                                prev === row.campaignId ? null : row.campaignId
                              )
                            }
                            className="text-[11px] text-amber-800 hover:underline font-semibold"
                          >
                            {drillCampaignId === row.campaignId ? "Showing" : "Inspect Leads"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Section 9: Agent Performance + Attribution Detail & Drill-down */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-2xl p-4 space-y-3">
              <h3 className="text-sm font-bold text-[#172033]">
                9. Agent Performance (Scoped by RLS)
              </h3>
              {report.agentRows.length === 0 ? (
                <div className="text-[#64748B] p-4 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0]">
                  No campaign-attributed agent records in current selection.
                </div>
              ) : (
                <div className="space-y-2">
                  {report.agentRows.map((ag) => (
                    <div
                      key={ag.agentId}
                      className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-semibold text-[#172033]">{ag.agentName}</div>
                        <div className="text-[10px] text-[#64748B]">
                          {ag.leadsTouched} leads · {ag.qualifiedLeads} qualified ·{" "}
                          {ag.siteVisitsCompleted} visits
                        </div>
                      </div>
                      <div className="text-right font-mono">
                        <div className="text-emerald-700 font-bold">
                          {ag.bookingsConfirmed} booking(s)
                        </div>
                        <div className="text-[10px] text-slate-700">
                          {formatInrCompact(ag.realizedRevenueInr)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#172033]">
                  Lead Attribution Detail ({drilledLeads.length})
                </h3>
                <span className="text-[10px] text-[#64748B]">
                  {drillCampaignId ? "Filtered to selected campaign" : "All attributed leads"}
                </span>
              </div>
              {drilledLeads.length === 0 ? (
                <div className="text-[#64748B] p-4 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0]">
                  No leads have qualifying campaign interaction evidence in this window.
                </div>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {drilledLeads.slice(0, 50).map((ld) => (
                    <div
                      key={ld.leadId}
                      className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-semibold text-[#172033] flex items-center gap-2">
                          <span>{ld.leadName}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-amber-800">
                            {ld.attributionRole === "new_lead" ? "New Lead" : "Re-engaged"}
                          </span>
                          {ld.isManualOverride && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-50 text-sky-700">
                              Manual Override
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-[#64748B]">
                          Primary: <strong className="text-[#172033]">{ld.primaryCampaignName}</strong> ·{" "}
                          {ld.status}
                          {ld.assistedCampaignNames.length > 0 &&
                            ` · Assisted by: ${ld.assistedCampaignNames.join(", ")}`}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-emerald-700 font-bold">
                          {formatInrCompact(ld.realizedRevenueInr)}
                        </span>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => {
                              setAdjustModalLeadId(ld.leadId);
                              setAdjustNewCampaignId(ld.primaryCampaignId || dataset.campaigns[0]?.id || "");
                            }}
                            className="text-[10px] px-2 py-1 rounded bg-slate-100 text-[#172033] hover:text-amber-800"
                          >
                            <SlidersHorizontal className="w-3 h-3 inline mr-1" /> Adjust
                          </button>
                        )}
                        <Link
                          to={`/crm/leads?leadId=${encodeURIComponent(ld.leadId)}`}
                          className="text-[10px] text-amber-800 hover:underline flex items-center gap-0.5"
                        >
                          Lead <ExternalLink className="w-3 h-3" />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Recorded Expenses & Audit Trail (Admin Visibility) */}
          {(dataset.expenses.length > 0 || adjustments.length > 0) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {dataset.expenses.length > 0 && (
                <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 space-y-2">
                  <div className="font-bold text-[#172033]">
                    Recorded Campaign Expenses (INR)
                  </div>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {dataset.expenses.map((ex) => (
                      <div
                        key={ex.id}
                        className="flex items-center justify-between bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-1.5 text-[11px]"
                      >
                        <span>
                          {EXPENSE_CATEGORY_LABELS[ex.expense_category] || ex.expense_category} ·{" "}
                          <strong className="text-amber-800">{formatInrCompact(ex.amount_inr)}</strong> (
                          {ex.expense_date})
                        </span>
                        {isAdmin && (
                          <button
                            type="button"
                            aria-label="Delete expense"
                            onClick={() => void handleDeleteExpense(ex.id)}
                            className="text-red-600 hover:text-red-700 p-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {adjustments.length > 0 && (
                <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 space-y-2">
                  <div className="font-bold text-[#172033] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-700" />
                    Manual Attribution Adjustment Audit Trail
                  </div>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {adjustments.map((a) => (
                      <div
                        key={a.id}
                        className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-1.5 text-[11px]"
                      >
                        <strong className="text-sky-700">{a.attribution_model}</strong> adjusted by{" "}
                        {a.actor_email || "Admin"} — {a.reason}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Admin Add Expense Modal */}
      {expenseModalOpen && isAdmin && (
        <div className="fixed inset-0 z-50 bg-[#F8FAFC] flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleAddExpense(e)}
            className="bg-white border border-[#E2E8F0] rounded-2xl p-5 max-w-md w-full space-y-3"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-[#172033]">Add Campaign Expense (INR)</h4>
              <button type="button" onClick={() => setExpenseModalOpen(false)} className="text-[#64748B]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-slate-700 mb-1">Campaign *</label>
              <select
                value={expCampaignId}
                onChange={(e) => setExpCampaignId(e.target.value)}
                className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2 text-[#172033]"
              >
                {dataset.campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-700 mb-1">Expense Category *</label>
              <select
                value={expCategory}
                onChange={(e) => setExpCategory(e.target.value as ExpenseCategoryKey)}
                className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2 text-[#172033]"
              >
                {Object.entries(EXPENSE_CATEGORY_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-700 mb-1">Amount (INR) *</label>
                <input
                  type="number"
                  min={0}
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2 text-[#172033]"
                />
              </div>
              <div>
                <label className="block text-slate-700 mb-1">Date</label>
                <input
                  type="date"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2 text-[#172033]"
                />
              </div>
            </div>
            <div>
              <label className="block text-slate-700 mb-1">Notes</label>
              <input
                type="text"
                value={expDesc}
                onChange={(e) => setExpDesc(e.target.value)}
                className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2 text-[#172033]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setExpenseModalOpen(false)}
                className="border-[#E2E8F0] text-slate-700"
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={savingExp} className="bg-amber-500 text-slate-950 font-bold">
                <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Save Expense
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Admin Attribution Windows Config Modal */}
      {configOpen && isAdmin && (
        <div className="fixed inset-0 z-50 bg-[#F8FAFC] flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleSaveConfig(e)}
            className="bg-white border border-[#E2E8F0] rounded-2xl p-5 max-w-md w-full space-y-3"
          >
            <h4 className="text-sm font-bold text-[#172033]">Configure Attribution Windows (Days)</h4>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[#64748B] mb-1">First-Touch</label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={cfgState.first_touch_window_days}
                  onChange={(e) =>
                    setCfgState((p) => ({ ...p, first_touch_window_days: Number(e.target.value) || 30 }))
                  }
                  className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-2 py-1.5 text-[#172033]"
                />
              </div>
              <div>
                <label className="block text-[#64748B] mb-1">Last-Touch</label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={cfgState.last_touch_window_days}
                  onChange={(e) =>
                    setCfgState((p) => ({ ...p, last_touch_window_days: Number(e.target.value) || 30 }))
                  }
                  className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-2 py-1.5 text-[#172033]"
                />
              </div>
              <div>
                <label className="block text-[#64748B] mb-1">Assisted</label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={cfgState.assisted_window_days}
                  onChange={(e) =>
                    setCfgState((p) => ({ ...p, assisted_window_days: Number(e.target.value) || 60 }))
                  }
                  className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-2 py-1.5 text-[#172033]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setConfigOpen(false)}
                className="border-[#E2E8F0] text-slate-700"
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={savingCfg} className="bg-amber-500 text-slate-950 font-bold">
                Save Windows
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Admin Manual Attribution Adjustment Modal */}
      {adjustModalLeadId && isAdmin && (
        <div className="fixed inset-0 z-50 bg-[#F8FAFC] flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleSaveAdjustment(e)}
            className="bg-white border border-[#E2E8F0] rounded-2xl p-5 max-w-md w-full space-y-3"
          >
            <h4 className="text-sm font-bold text-[#172033]">Adjust Lead Campaign Attribution</h4>
            <div>
              <label className="block text-slate-700 mb-1">Assign Credited Campaign</label>
              <select
                value={adjustNewCampaignId}
                onChange={(e) => setAdjustNewCampaignId(e.target.value)}
                className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2 text-[#172033]"
              >
                {dataset.campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-700 mb-1">Audit Reason *</label>
              <input
                type="text"
                required
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                placeholder="Reason for manual override..."
                className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2 text-[#172033]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setAdjustModalLeadId(null)}
                className="border-[#E2E8F0] text-slate-700"
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={savingAdj} className="bg-amber-500 text-slate-950 font-bold">
                Save Override
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
