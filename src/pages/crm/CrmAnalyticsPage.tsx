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
import { useCrmAuth } from "@/contexts/CrmAuthContext";
import { useToast } from "@/hooks/use-toast";
import {
  fetchSalesAnalyticsDataset,
  upsertMonthlySalesTarget,
} from "@/lib/crmAnalyticsService";
import {
  ANALYTICS_CHANNELS,
  computeSalesAnalytics,
  formatInrCompact,
  getIstMonthKey,
  type SalesAnalyticsDataset,
} from "@/lib/salesAnalyticsEngine";
import type { AnalyticsChannelKey, AnalyticsDatePreset, AnalyticsFilters } from "@/types/crm";
import { CampaignDeliveryAnalyticsView } from "@/components/crm/campaigns/CampaignDeliveryAnalyticsView";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertTriangle,
  Award,
  BarChart3,
  Building2,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Filter,
  IndianRupee,
  Loader2,
  RefreshCw,
  Shield,
  Sparkles,
  Target,
  TrendingUp,
  Users,
} from "lucide-react";

const FUNNEL_COLORS = ["#60a5fa", "#38bdf8", "#f59e0b", "#a78bfa", "#34d399", "#10b981"];

export const CrmAnalyticsPage: React.FC = () => {
  const { isAdmin, role } = useCrmAuth();
  const { toast } = useToast();
  const [analyticsView, setAnalyticsView] = useState<"sales" | "whatsapp_attribution">("sales");

  const [dataset, setDataset] = useState<SalesAnalyticsDataset>({
    leads: [],
    requirements: [],
    leadProperties: [],
    followUps: [],
    siteVisits: [],
    projects: [],
    staffProfiles: [],
    salesTargets: [],
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const defaultMonth = useMemo(() => getIstMonthKey(), []);
  const [filters, setFilters] = useState<AnalyticsFilters>({
    datePreset: "current_month",
    targetMonth: defaultMonth,
    ownerId: "all",
    channel: "all",
    projectKey: "all",
  });

  // Monthly Target Editor (Admin only)
  const [editingTarget, setEditingTarget] = useState(false);
  const [targetClosuresInput, setTargetClosuresInput] = useState("5");
  const [targetBookingInput, setTargetBookingInput] = useState("0");
  const [targetRevenueInput, setTargetRevenueInput] = useState("0");
  const [savingTarget, setSavingTarget] = useState(false);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const ds = await fetchSalesAnalyticsDataset();
      setDataset(ds);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Unable to load CRM analytics dataset.";
      setLoadError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const report = useMemo(() => computeSalesAnalytics(dataset, filters), [dataset, filters]);

  // Sync editor inputs cleanly when active target changes
  useEffect(() => {
    setTargetClosuresInput(String(report.monthlyTarget.targetClosures));
    setTargetBookingInput(String(report.monthlyTarget.targetBookingValueInr));
    setTargetRevenueInput(String(report.monthlyTarget.targetRevenueInr));
  }, [
    report.monthlyTarget.targetClosures,
    report.monthlyTarget.targetBookingValueInr,
    report.monthlyTarget.targetRevenueInr,
  ]);

  const projectFilterOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of dataset.projects) {
      map.set(p.id, p.name);
    }
    for (const l of dataset.leads) {
      if (l.project_id) {
        if (!map.has(l.project_id)) {
          map.set(l.project_id, l.project_name || "Linked Project");
        }
      } else if (l.project_name?.trim()) {
        const clean = l.project_name.trim();
        const key = `name:${clean.toLowerCase()}`;
        if (!map.has(key)) map.set(key, `${clean} (Lead Name)`);
      }
    }
    return Array.from(map.entries()).map(([key, label]) => ({ key, label }));
  }, [dataset.projects, dataset.leads]);

  const handleSaveTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const closures = Number(targetClosuresInput);
    const bookingVal = Number(targetBookingInput || "0");
    const revenueVal = Number(targetRevenueInput || "0");
    if (
      !Number.isFinite(closures) ||
      closures < 0 ||
      !Number.isFinite(bookingVal) ||
      bookingVal < 0 ||
      !Number.isFinite(revenueVal) ||
      revenueVal < 0
    ) {
      toast({
        title: "Invalid target values",
        description: "Targets must be non-negative numbers.",
        variant: "destructive",
      });
      return;
    }

    setSavingTarget(true);
    try {
      await upsertMonthlySalesTarget({
        monthKey: filters.targetMonth,
        ownerId: filters.ownerId !== "all" && filters.ownerId !== "unassigned" ? filters.ownerId : null,
        targetClosures: closures,
        targetBookingValueInr: bookingVal,
        targetRevenueInr: revenueVal,
      });
      setEditingTarget(false);
      toast({ title: "Monthly target saved" });
      await loadAnalytics();
    } catch (err: unknown) {
      toast({
        title: "Failed to save monthly target",
        description: err instanceof Error ? err.message : "Admin permission required.",
        variant: "destructive",
      });
    } finally {
      setSavingTarget(false);
    }
  };

  const progressBarPct = Math.min(100, Math.round(report.monthlyTarget.closuresPct));
  const funnelChartData = report.funnel.map((s) => ({
    name: s.label,
    count: s.count,
  }));
  const sourceChartData = report.sourcePerformance
    .filter((s) => s.enquiries > 0 || filters.channel === "all")
    .map((s) => ({
      name: s.channel,
      Enquiries: s.enquiries,
      Closures: s.closures,
    }));

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800/80 pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-100 tracking-tight flex items-center gap-2.5">
              <BarChart3 className="w-7 h-7 text-amber-400" />
              Sales Analytics Command Centre
            </h1>
            <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 inline-flex items-center gap-1">
              <Shield className="w-3 h-3 text-amber-400" />
              {role === "agent" ? "Assigned Pipeline Scope (RLS)" : "Team-Wide Scope"}
            </span>
          </div>
          <p className="text-sm text-slate-400 mt-1">
            Live CRM performance, funnel conversion, revenue tracking, and weighted forecasting (zero sample data).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadAnalytics()}
            disabled={loading}
            className="border-slate-800 bg-slate-900 text-slate-200 hover:bg-slate-800"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />
            Refresh Live Data
          </Button>
        </div>
      </div>

      {/* Analytics Mode Switcher */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        <button
          type="button"
          onClick={() => setAnalyticsView("sales")}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
            analyticsView === "sales"
              ? "bg-amber-500 text-slate-950 border-amber-400 font-bold"
              : "bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700"
          }`}
        >
          Sales Performance Command Centre
        </button>
        <button
          type="button"
          onClick={() => setAnalyticsView("whatsapp_attribution")}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
            analyticsView === "whatsapp_attribution"
              ? "bg-amber-500 text-slate-950 border-amber-400 font-bold"
              : "bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700"
          }`}
        >
          WhatsApp Delivery Analytics &amp; Attribution
        </button>
      </div>

      {analyticsView === "whatsapp_attribution" ? (
        <CampaignDeliveryAnalyticsView />
      ) : (
        <>
      {/* Filters Bar */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div>
          <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1 mb-1">
            <Filter className="w-3 h-3" /> Period Window
          </label>
          <select
            aria-label="Period Window"
            value={filters.datePreset}
            onChange={(e) =>
              setFilters((f) => ({ ...f, datePreset: e.target.value as AnalyticsDatePreset }))
            }
            className="w-full h-9 rounded-lg border border-slate-800 bg-slate-950 px-2.5 text-xs text-slate-100"
          >
            <option value="current_month">Selected Month</option>
            <option value="last_30_days">Last 30 Days</option>
            <option value="last_90_days">Last 90 Days</option>
            <option value="all_time">All Time</option>
          </select>
        </div>

        <div>
          <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
            Target Month (IST)
          </label>
          <Input
            aria-label="Target Month"
            type="month"
            value={filters.targetMonth}
            onChange={(e) =>
              setFilters((f) => ({ ...f, targetMonth: e.target.value || defaultMonth }))
            }
            className="h-9 bg-slate-950 border-slate-800 text-slate-100 text-xs"
          />
        </div>

        <div>
          <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
            Staff Owner
          </label>
          <select
            aria-label="Staff Owner"
            value={filters.ownerId}
            onChange={(e) => setFilters((f) => ({ ...f, ownerId: e.target.value }))}
            className="w-full h-9 rounded-lg border border-slate-800 bg-slate-950 px-2.5 text-xs text-slate-100"
          >
            <option value="all">All Accessible Owners</option>
            {dataset.staffProfiles.map((sp) => (
              <option key={sp.user_id} value={sp.user_id}>
                {sp.full_name} ({sp.role})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
            Acquisition Channel
          </label>
          <select
            aria-label="Acquisition Channel"
            value={filters.channel}
            onChange={(e) =>
              setFilters((f) => ({ ...f, channel: e.target.value as AnalyticsChannelKey | "all" }))
            }
            className="w-full h-9 rounded-lg border border-slate-800 bg-slate-950 px-2.5 text-xs text-slate-100"
          >
            <option value="all">All Channels</option>
            {ANALYTICS_CHANNELS.map((ch) => (
              <option key={ch} value={ch}>
                {ch}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
            Project
          </label>
          <select
            aria-label="Project Filter"
            value={filters.projectKey}
            onChange={(e) => setFilters((f) => ({ ...f, projectKey: e.target.value }))}
            className="w-full h-9 rounded-lg border border-slate-800 bg-slate-950 px-2.5 text-xs text-slate-100"
          >
            <option value="all">All Projects</option>
            {projectFilterOptions.map((opt) => (
              <option key={opt.key} value={opt.key}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loadError && (
        <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-500/30 flex items-center gap-3 text-rose-200 text-xs">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>Failed loading analytics: {loadError}</span>
        </div>
      )}

      {!loading && report.catalogueProjectsCount === 0 && (
        <div className="p-3.5 rounded-xl bg-slate-900 border border-amber-500/30 flex items-start gap-3 text-xs text-amber-200">
          <Building2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">Catalogue Notice (0 Projects Seeded):</span>{" "}
            <span className="text-slate-300">
              Your backend currently has 0 catalogue rows in <code className="text-amber-300">projects</code>. Project analytics below reflect only real lead-level associations or lead project names without fabricating sample properties.
            </span>
          </div>
        </div>
      )}

      {/* Row 1: Monthly Target (Actual vs 5-Closure Target) + Distinct Forecast Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Monthly Targets (ACTUALS) */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
                <Target className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
                  Monthly Target Progress · {report.monthlyTarget.monthLabel}
                  <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    Actual Results
                  </span>
                </h2>
                <p className="text-xs text-slate-400">
                  {report.monthlyTarget.isDefaultTarget
                    ? "Default business goal: 5 closures per month"
                    : "Configured monthly CRM closure goal"}
                </p>
              </div>
            </div>
            {isAdmin && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditingTarget((v) => !v)}
                className="h-7 text-xs border-slate-700 bg-slate-950 text-amber-300"
              >
                {editingTarget ? "Close" : "Set Target"}
              </Button>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-baseline justify-between">
              <div className="text-3xl font-black text-slate-100">
                {report.monthlyTarget.actualClosures}{" "}
                <span className="text-base font-semibold text-slate-400">
                  / {report.monthlyTarget.targetClosures} closures
                </span>
              </div>
              <div className="text-sm font-bold text-emerald-400">
                {report.monthlyTarget.closuresPct}% achieved
              </div>
            </div>

            <div className="h-3 w-full rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-500 to-emerald-500 transition-all duration-300"
                style={{ width: `${progressBarPct}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between text-xs text-slate-400 pt-1">
              <span>
                Remaining needed:{" "}
                <strong className="text-slate-200">{report.monthlyTarget.remainingClosures}</strong>
              </span>
              <span>
                Days left in month:{" "}
                <strong className="text-slate-200">{report.monthlyTarget.daysRemainingInMonth}</strong>
              </span>
            </div>
          </div>

          {(report.monthlyTarget.targetBookingValueInr > 0 ||
            report.monthlyTarget.targetRevenueInr > 0) && (
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-800/80 text-xs">
              <div>
                <div className="text-slate-400">Booking Value (Actual / Target)</div>
                <div className="font-semibold text-slate-100 mt-0.5">
                  {formatInrCompact(report.monthlyTarget.actualBookingValueInr)} /{" "}
                  {formatInrCompact(report.monthlyTarget.targetBookingValueInr)}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Revenue (Actual / Target)</div>
                <div className="font-semibold text-slate-100 mt-0.5">
                  {formatInrCompact(report.monthlyTarget.actualRevenueInr)} /{" "}
                  {formatInrCompact(report.monthlyTarget.targetRevenueInr)}
                </div>
              </div>
            </div>
          )}

          {isAdmin && editingTarget && (
            <form
              onSubmit={handleSaveTarget}
              className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3 border-t border-slate-800"
            >
              <div>
                <label className="text-[10px] text-slate-400 block mb-1">Closure Target</label>
                <Input
                  type="number"
                  min={0}
                  value={targetClosuresInput}
                  onChange={(e) => setTargetClosuresInput(e.target.value)}
                  className="h-8 text-xs bg-slate-950 border-slate-800 text-slate-100"
                />
              </div>
              <div>
                <label className="text-[10px] text-slate-400 block mb-1">Booking Target (INR)</label>
                <Input
                  type="number"
                  min={0}
                  value={targetBookingInput}
                  onChange={(e) => setTargetBookingInput(e.target.value)}
                  className="h-8 text-xs bg-slate-950 border-slate-800 text-slate-100"
                />
              </div>
              <div>
                <label className="text-[10px] text-slate-400 block mb-1">Revenue Target (INR)</label>
                <Input
                  type="number"
                  min={0}
                  value={targetRevenueInput}
                  onChange={(e) => setTargetRevenueInput(e.target.value)}
                  className="h-8 text-xs bg-slate-950 border-slate-800 text-slate-100"
                />
              </div>
              <div className="sm:col-span-3 flex justify-end">
                <Button
                  type="submit"
                  size="sm"
                  disabled={savingTarget}
                  className="h-8 bg-amber-500 text-slate-950 font-semibold text-xs"
                >
                  {savingTarget && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
                  Save Monthly Target
                </Button>
              </div>
            </form>
          )}
        </div>

        {/* Weighted Pipeline Forecasting (DISTINCT FROM ACTUALS) */}
        <div className="bg-slate-900 border border-dashed border-amber-500/40 rounded-2xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-100 flex flex-wrap items-center gap-2">
                  Weighted Pipeline Forecast
                  <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                    Forecast Estimate · Non-Actual
                  </span>
                </h2>
                <p className="text-xs text-slate-400">
                  Projected from {report.forecast.activePipelineCount} open active lead(s) using transparent stage weights.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
              <div className="text-slate-400">Expected Additional</div>
              <div className="text-xl font-black text-amber-300 mt-0.5">
                +{report.forecast.expectedAdditionalClosures}
              </div>
              <div className="text-[10px] text-slate-500">Weighted open closures</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
              <div className="text-slate-400">Projected Month Total</div>
              <div className="text-xl font-black text-slate-100 mt-0.5">
                {report.forecast.projectedMonthClosures}{" "}
                <span className="text-xs font-normal text-slate-400">
                  / {report.forecast.targetClosures}
                </span>
              </div>
              <div
                className={`text-[10px] font-semibold ${
                  report.forecast.projectedTargetGap >= 0 ? "text-emerald-400" : "text-amber-400"
                }`}
              >
                {report.forecast.projectedTargetGap >= 0
                  ? `+${report.forecast.projectedTargetGap} above target`
                  : `${report.forecast.projectedTargetGap} vs target`}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
              <div className="text-slate-400">Weighted Pipeline Value</div>
              <div className="text-lg font-black text-amber-300 mt-0.5">
                {formatInrCompact(report.forecast.weightedPipelineValueInr)}
              </div>
              <div className="text-[10px] text-slate-500">
                {report.forecast.valuedActiveLeadCount}/{report.forecast.activePipelineCount} valued
              </div>
            </div>
          </div>

          <div className="grid grid-cols-5 gap-2 text-center text-[11px]">
            {report.forecast.stageBreakdown.map((st) => (
              <div
                key={st.stage}
                className="p-2 rounded-lg bg-slate-950/60 border border-slate-800/80"
              >
                <div className="text-slate-400 truncate" title={st.label}>
                  {st.label}
                </div>
                <div className="font-bold text-slate-100 mt-0.5">
                  {st.leadCount} <span className="text-[10px] text-slate-500">({st.weightPct}%)</span>
                </div>
                <div className="text-[10px] text-amber-300 font-mono">
                  {st.weightedClosures} est.
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 2: Sales Performance KPIs + Revenue Dashboard */}
      <div className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-amber-400" />
          1. Sales Performance (Actual Pipeline)
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="text-[11px] uppercase text-slate-400 font-semibold">Total Leads</div>
            <div className="text-2xl font-black text-slate-100 mt-1">
              {report.salesPerformance.totalLeads}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {report.salesPerformance.contactedPlus} contacted+
            </div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="text-[11px] uppercase text-amber-400 font-semibold">Qualified+</div>
            <div className="text-2xl font-black text-amber-400 mt-1">
              {report.salesPerformance.qualifiedLeads}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">Verified stage or beyond</div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="text-[11px] uppercase text-purple-400 font-semibold">Site Visits</div>
            <div className="text-2xl font-black text-purple-400 mt-1">
              {report.salesPerformance.siteVisitsScheduledOrCompleted}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {report.salesPerformance.siteVisitsCompleted} completed visits
            </div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="text-[11px] uppercase text-sky-400 font-semibold">Negotiations</div>
            <div className="text-2xl font-black text-sky-400 mt-1">
              {report.salesPerformance.negotiations}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">Active closing stage</div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="text-[11px] uppercase text-emerald-400 font-semibold">Closed Won</div>
            <div className="text-2xl font-black text-emerald-400 mt-1">
              {report.salesPerformance.closuresWon}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {report.salesPerformance.closedLost} closed lost
            </div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="text-[11px] uppercase text-slate-400 font-semibold">Win Rate / Cycle</div>
            <div className="text-2xl font-black text-slate-100 mt-1">
              {report.salesPerformance.winRatePct}%
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {report.salesPerformance.avgDaysToClose != null
                ? `Avg ${report.salesPerformance.avgDaysToClose} days to close`
                : "No closed cycle yet"}
            </div>
          </div>
        </div>
      </div>

      {/* Row 3: Revenue Dashboard */}
      <div className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
          <IndianRupee className="w-4 h-4 text-emerald-400" />
          2. Revenue Dashboard (Recorded CRM Financials)
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-400 font-semibold">Realized Booking Value</div>
            <div className="text-2xl font-black text-emerald-400 mt-1">
              {formatInrCompact(report.revenue.realizedBookingValueInr)}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              {report.revenue.closedWonTotalCount > 0
                ? `${report.revenue.closedWonWithBookingValueCount} of ${report.revenue.closedWonTotalCount} closures valued`
                : "No closed bookings yet"}
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-400 font-semibold">Realized Revenue</div>
            <div className="text-2xl font-black text-emerald-300 mt-1">
              {formatInrCompact(report.revenue.realizedRevenueInr)}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Collected brokerage / revenue</div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-400 font-semibold">Expected Revenue (Recorded)</div>
            <div className="text-2xl font-black text-amber-400 mt-1">
              {formatInrCompact(report.revenue.recordedExpectedRevenueInr)}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Sum of lead expected revenue</div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-400 font-semibold">Active Pipeline Value</div>
            <div className="text-2xl font-black text-slate-100 mt-1">
              {formatInrCompact(report.revenue.explicitActivePipelineValueInr)}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              Customer budget est.: {formatInrCompact(report.revenue.customerBudgetEstimateInr)}
            </div>
          </div>
        </div>
      </div>

      {/* Row 4: Conversion Funnel + Source Performance Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Conversion Funnel */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-100">Lead-to-Booking Conversion Funnel</h2>
            <span className="text-xs text-slate-400">{report.salesPerformance.totalLeads} base</span>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={funnelChartData} margin={{ top: 8, right: 8, left: -20, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="name"
                  tick={{ fill: "#94a3b8", fontSize: 10 }}
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                  height={48}
                />
                <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    borderColor: "#334155",
                    color: "#f1f5f9",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {funnelChartData.map((_, idx) => (
                    <Cell key={idx} fill={FUNNEL_COLORS[idx % FUNNEL_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="overflow-x-auto border border-slate-800 rounded-xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-950/80 border-b border-slate-800 text-[10px] uppercase text-slate-400">
                  <th className="py-2 px-3">Stage</th>
                  <th className="py-2 px-3 text-right">Leads</th>
                  <th className="py-2 px-3 text-right">% of Total</th>
                  <th className="py-2 px-3 text-right">Step Conv.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {report.funnel.map((st) => (
                  <tr key={st.key}>
                    <td className="py-2 px-3 text-slate-200 font-medium">{st.label}</td>
                    <td className="py-2 px-3 text-right font-mono text-slate-100">{st.count}</td>
                    <td className="py-2 px-3 text-right text-slate-300">{st.pctFromTop}%</td>
                    <td className="py-2 px-3 text-right text-amber-300">{st.pctFromPrevious}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Source Performance */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-100">Source &amp; Attribution Performance</h2>
            <span className="text-xs text-slate-400">Website · Ads · WhatsApp · Referrals</span>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sourceChartData} margin={{ top: 8, right: 8, left: -20, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="name"
                  tick={{ fill: "#94a3b8", fontSize: 10 }}
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                  height={48}
                />
                <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    borderColor: "#334155",
                    color: "#f1f5f9",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="Enquiries" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Closures" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="overflow-x-auto border border-slate-800 rounded-xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-950/80 border-b border-slate-800 text-[10px] uppercase text-slate-400">
                  <th className="py-2 px-3">Channel</th>
                  <th className="py-2 px-3 text-right">Leads</th>
                  <th className="py-2 px-3 text-right">Qual+</th>
                  <th className="py-2 px-3 text-right">Visits</th>
                  <th className="py-2 px-3 text-right">Won</th>
                  <th className="py-2 px-3 text-right">Conv.</th>
                  <th className="py-2 px-3 text-right">Booking Val</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {report.sourcePerformance.map((src) => (
                  <tr key={src.channel}>
                    <td className="py-2 px-3 font-medium text-slate-200">{src.channel}</td>
                    <td className="py-2 px-3 text-right font-mono text-slate-100">{src.enquiries}</td>
                    <td className="py-2 px-3 text-right text-slate-300">{src.qualifiedPlus}</td>
                    <td className="py-2 px-3 text-right text-slate-300">{src.siteVisits}</td>
                    <td className="py-2 px-3 text-right font-semibold text-emerald-400">{src.closures}</td>
                    <td className="py-2 px-3 text-right text-slate-300">{src.conversionPct}%</td>
                    <td className="py-2 px-3 text-right font-mono text-slate-200">
                      {formatInrCompact(src.bookingValueInr)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Row 5: Project Performance */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-amber-400" />
              Project Performance
            </h2>
            <p className="text-xs text-slate-400">
              Enquiries, site visits, and closed bookings grouped by real CRM project links.
            </p>
          </div>
          <span className="text-xs text-slate-400">
            Catalogue: {report.catalogueProjectsCount} project(s)
          </span>
        </div>

        {report.projectPerformance.length === 0 ? (
          <div className="text-xs text-slate-400 py-8 text-center bg-slate-950/50 rounded-xl border border-slate-800">
            No project-linked enquiries or bookings recorded yet for the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-800 rounded-xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-950/80 border-b border-slate-800 text-[10px] uppercase text-slate-400">
                  <th className="py-2.5 px-3">Project Name</th>
                  <th className="py-2.5 px-3">Source Record</th>
                  <th className="py-2.5 px-3 text-right">Enquiries</th>
                  <th className="py-2.5 px-3 text-right">Visits</th>
                  <th className="py-2.5 px-3 text-right">Negotiations</th>
                  <th className="py-2.5 px-3 text-right">Bookings</th>
                  <th className="py-2.5 px-3 text-right">Conv. %</th>
                  <th className="py-2.5 px-3 text-right">Booking Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {report.projectPerformance.map((p) => (
                  <tr key={p.projectKey} className="hover:bg-slate-800/30">
                    <td className="py-2.5 px-3 font-medium text-slate-100">{p.projectName}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] border ${
                          p.inCatalogue
                            ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/30"
                            : "bg-slate-800 text-slate-300 border-slate-700"
                        }`}
                      >
                        {p.inCatalogue ? "Catalogue" : "Lead Project Field"}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-100">{p.enquiries}</td>
                    <td className="py-2.5 px-3 text-right text-slate-300">{p.siteVisits}</td>
                    <td className="py-2.5 px-3 text-right text-slate-300">{p.negotiations}</td>
                    <td className="py-2.5 px-3 text-right font-semibold text-emerald-400">{p.closures}</td>
                    <td className="py-2.5 px-3 text-right text-slate-300">{p.conversionPct}%</td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-200">
                      {formatInrCompact(p.bookingValueInr)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Row 6: Follow-Up Performance & Staff Productivity */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <CalendarCheck className="w-4 h-4 text-amber-400" />
              Follow-Up Execution &amp; Staff Productivity
            </h2>
            <p className="text-xs text-slate-400">
              Pending follow-ups, overdue SLA count, site visit execution, and closures by owner.
            </p>
          </div>
          <Link
            to="/crm/follow-ups"
            className="text-xs font-semibold text-amber-400 hover:text-amber-300"
          >
            Open Follow-Ups Queue →
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
            <div className="text-slate-400 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-amber-400" /> Pending
            </div>
            <div className="text-xl font-black text-slate-100 mt-1">
              {report.followUpPerformance.pendingCount}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
            <div className="text-rose-400 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" /> Overdue Actions
            </div>
            <div className="text-xl font-black text-rose-400 mt-1">
              {report.followUpPerformance.overdueCount}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
            <div className="text-slate-400">Overdue Leads</div>
            <div className="text-xl font-black text-rose-300 mt-1">
              {report.followUpPerformance.overdueLeadsCount}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
            <div className="text-amber-300">Due Today</div>
            <div className="text-xl font-black text-amber-300 mt-1">
              {report.followUpPerformance.dueTodayCount}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
            <div className="text-emerald-400 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> Completed
            </div>
            <div className="text-xl font-black text-emerald-400 mt-1">
              {report.followUpPerformance.completedCount}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
            <div className="text-slate-400">On-Time Rate</div>
            <div className="text-xl font-black text-slate-100 mt-1">
              {report.followUpPerformance.completionRatePct}%
            </div>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-800 rounded-xl">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-950/80 border-b border-slate-800 text-[10px] uppercase text-slate-400">
                <th className="py-2.5 px-3">Staff Member</th>
                <th className="py-2.5 px-3">Role</th>
                <th className="py-2.5 px-3 text-right">Leads</th>
                <th className="py-2.5 px-3 text-right">Active Pipeline</th>
                <th className="py-2.5 px-3 text-right">Pending F/U</th>
                <th className="py-2.5 px-3 text-right">Overdue</th>
                <th className="py-2.5 px-3 text-right">Completed F/U</th>
                <th className="py-2.5 px-3 text-right">Visits</th>
                <th className="py-2.5 px-3 text-right">Closures</th>
                <th className="py-2.5 px-3 text-right">Booking Val</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {report.staffProductivity.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-6 text-center text-slate-500">
                    No active staff activity recorded for the selected filters.
                  </td>
                </tr>
              ) : (
                report.staffProductivity.map((s) => (
                  <tr key={s.userId} className="hover:bg-slate-800/30">
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-100 flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-amber-400" />
                        {s.fullName}
                      </div>
                      <div className="text-[10px] text-slate-500">{s.email}</div>
                    </td>
                    <td className="py-2.5 px-3 uppercase font-mono text-[10px] text-slate-300">
                      {s.role}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-100">{s.assignedLeads}</td>
                    <td className="py-2.5 px-3 text-right text-slate-300">{s.activePipeline}</td>
                    <td className="py-2.5 px-3 text-right text-amber-300">{s.pendingFollowUps}</td>
                    <td className="py-2.5 px-3 text-right font-semibold text-rose-400">
                      {s.overdueFollowUps}
                    </td>
                    <td className="py-2.5 px-3 text-right text-emerald-300">{s.completedFollowUps}</td>
                    <td className="py-2.5 px-3 text-right text-slate-300">{s.siteVisitsHandled}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-emerald-400">
                      <span className="inline-flex items-center gap-1">
                        <Award className="w-3 h-3" /> {s.closures}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-200">
                      {formatInrCompact(s.bookingValueInr)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
        </>
      )}
    </div>
  );
};
