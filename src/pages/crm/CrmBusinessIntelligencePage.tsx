import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  Bell,
  Bot,
  Compass,
  Download,
  FileSpreadsheet,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import { CRM_PROJECT_REF } from "@/integrations/supabase/crmClient";
import { useCrmAuth } from "@/contexts/CrmAuthContext";
import { useToast } from "@/hooks/use-toast";
import { fetchBiCommandCentreDataset, markBiNotificationRead, type BiCommandCentreDataset } from "@/lib/businessIntelligenceService";
import { buildBiReportCsv } from "@/lib/businessIntelligenceEngine";
import { Button } from "@/components/ui/button";

type BiTab =
  | "command_centre"
  | "automation"
  | "recommendations"
  | "notifications"
  | "forecasting"
  | "team"
  | "reports";

const TABS: Array<{ id: BiTab; label: string; icon: React.ElementType }> = [
  { id: "command_centre", label: "Business Intelligence", icon: Compass },
  { id: "automation", label: "Automation Centre", icon: Bot },
  { id: "recommendations", label: "Recommendations", icon: Sparkles },
  { id: "notifications", label: "Notification Centre", icon: Bell },
  { id: "forecasting", label: "Forecasting", icon: TrendingUp },
  { id: "team", label: "Team Performance", icon: Users },
  { id: "reports", label: "Business Reports", icon: FileSpreadsheet },
];

export const CrmBusinessIntelligencePage: React.FC = () => {
  const { role } = useCrmAuth();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<BiTab>("command_centre");
  const [dateWindow, setDateWindow] = useState("this_month");
  const [loading, setLoading] = useState(true);
  const [dataset, setDataset] = useState<BiCommandCentreDataset>({
    rules: [],
    runs: [],
    notifications: [],
    assumptions: {
      new_weight: 0.1,
      contacted_weight: 0.2,
      qualified_weight: 0.4,
      site_visit_weight: 0.55,
      negotiation_weight: 0.75,
      monthly_booking_target: 5,
    },
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const ds = await fetchBiCommandCentreDataset();
      setDataset(ds);
    } catch (err) {
      toast({
        title: "Failed to load Business Intelligence",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const unreadCount = useMemo(
    () => dataset.notifications.filter((n) => !n.is_read).length,
    [dataset.notifications]
  );

  const handleMarkRead = async (id: string) => {
    try {
      const updated = await markBiNotificationRead(id);
      setDataset((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => (n.id === id ? updated : n)),
      }));
    } catch (err) {
      toast({
        title: "Failed to update notification",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive",
      });
    }
  };

  const handleExportCsv = () => {
    const csv = buildBiReportCsv(
      ["Rule Key", "Name", "Category", "Severity", "Enabled", "Auto-Messaging"],
      dataset.rules.map((r) => [r.rule_key, r.name, r.category, r.severity, String(r.is_enabled), String(r.auto_dispatch_messaging)])
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `naani_bi_rules_${dateWindow}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="w-full min-w-0 max-w-7xl mx-auto space-y-4 sm:space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">Business Automation &amp; Intelligence</h1>
            <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-mono text-slate-600">
              ENV: {CRM_PROJECT_REF}
            </span>
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] text-emerald-700">
              <ShieldCheck className="mr-1 inline h-3 w-3" />
              AUTO-DISPATCH &amp; AUTO-PAYOUTS DISABLED
            </span>
          </div>
          <p className="mt-0.5 text-sm text-slate-500">
            Unified command centre connecting sales, follow-ups, WhatsApp, bookings, brokerage, commissions &amp; interior operations ({role ?? "staff"}).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Date Window"
            value={dateWindow}
            onChange={(e) => setDateWindow(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700"
          >
            <option value="today">Today</option>
            <option value="yesterday">Yesterday</option>
            <option value="last_7_days">Last 7 Days</option>
            <option value="last_30_days">Last 30 Days</option>
            <option value="this_month">This Month</option>
            <option value="previous_month">Previous Month</option>
            <option value="quarter">Quarter</option>
            <option value="year">Year</option>
          </select>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadData()}
            className="border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>
      </div>

      <div className="flex overflow-x-auto sm:flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 scrollbar-none">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`shrink-0 inline-flex items-center gap-1.5 rounded-lg px-3 py-2 sm:py-1.5 text-xs font-medium transition whitespace-nowrap ${
                active ? "bg-[#0F172A] text-white" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
              {t.id === "notifications" && unreadCount > 0 && (
                <span className="ml-1 rounded-full bg-red-600 px-1.5 py-0.2 text-[10px] text-white">
                  {unreadCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#0F172A]" />
          Loading command centre...
        </div>
      ) : activeTab === "automation" ? (
        <div className="space-y-3">
          <div className="grid gap-2.5 sm:grid-cols-2">
            {dataset.rules.map((r) => (
              <div key={r.rule_key} className="rounded-xl border border-slate-200 bg-white p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">{r.name}</span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] uppercase font-medium text-slate-700">
                    {r.severity} · {r.is_enabled ? "active" : "paused"}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-500">{r.description}</p>
              </div>
            ))}
          </div>
        </div>
      ) : activeTab === "notifications" ? (
        <div className="space-y-2">
          {dataset.notifications.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
              No in-app notifications pending.
            </div>
          ) : (
            dataset.notifications.map((n) => (
              <div key={n.id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3">
                <div>
                  <div className="text-xs font-semibold text-slate-900">{n.title}</div>
                  <div className="text-[11px] text-slate-500">{n.message}</div>
                </div>
                {!n.is_read && (
                  <Button size="sm" variant="outline" onClick={() => void handleMarkRead(n.id)} className="border-slate-200 text-xs">
                    Mark Read
                  </Button>
                )}
              </div>
            ))
          )}
        </div>
      ) : activeTab === "reports" ? (
        <div className="rounded-xl border border-slate-200 bg-white p-5 text-xs text-slate-600">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-semibold text-slate-900">Management Reports &amp; Formula-Safe CSV Export</div>
              <div className="mt-1 text-slate-500">Window: {dateWindow}</div>
            </div>
            <Button size="sm" onClick={handleExportCsv} className="bg-[#0F172A] text-white hover:bg-slate-800">
              <Download className="mr-1.5 h-3.5 w-3.5" />
              Export CSV
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-3.5">
            <div className="text-[11px] text-slate-500">Active BI Rules</div>
            <div className="mt-1 text-lg font-bold text-slate-900">{dataset.rules.filter((r) => r.is_enabled).length}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3.5">
            <div className="text-[11px] text-slate-500">Monthly Booking Target</div>
            <div className="mt-1 text-lg font-bold text-slate-900">{dataset.assumptions.monthly_booking_target} deals</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3.5">
            <div className="text-[11px] text-slate-500">Unread Notifications</div>
            <div className="mt-1 text-lg font-bold text-slate-900">{unreadCount}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3.5">
            <div className="text-[11px] text-slate-500">Automation Runs Logged</div>
            <div className="mt-1 text-lg font-bold text-slate-900">
              <Activity className="mr-1 inline h-4 w-4 text-amber-600" />
              {dataset.runs.length}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
