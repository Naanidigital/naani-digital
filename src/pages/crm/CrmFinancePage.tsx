import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  BadgeIndianRupee,
  BookOpenCheck,
  Building2,
  CheckCircle2,
  CreditCard,
  FileText,
  Landmark,
  Loader2,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { CRM_PROJECT_REF } from "@/integrations/supabase/crmClient";
import { useCrmAuth } from "@/contexts/CrmAuthContext";
import { useToast } from "@/hooks/use-toast";
import { formatInrCompact } from "@/lib/salesAnalyticsEngine";
import { computeFinanceDashboardMetrics } from "@/lib/financeCrmEngine";
import { fetchFinanceDataset, type FinanceDataset } from "@/lib/financeCrmService";
import { Button } from "@/components/ui/button";

type FinanceTab =
  | "dashboard"
  | "bookings"
  | "collections"
  | "brokerage"
  | "commissions"
  | "refunds"
  | "ledger"
  | "reports";

const TABS: Array<{ id: FinanceTab; label: string; icon: React.ElementType }> = [
  { id: "dashboard", label: "Finance Dashboard", icon: BadgeIndianRupee },
  { id: "bookings", label: "Bookings", icon: Building2 },
  { id: "collections", label: "Customer Collections", icon: CreditCard },
  { id: "brokerage", label: "Brokerage", icon: Landmark },
  { id: "commissions", label: "Agent Commissions", icon: Wallet },
  { id: "refunds", label: "Refunds", icon: RotateCcw },
  { id: "ledger", label: "Financial Ledger", icon: BookOpenCheck },
  { id: "reports", label: "Reports", icon: FileText },
];

export const CrmFinancePage: React.FC = () => {
  const { role } = useCrmAuth();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<FinanceTab>("dashboard");
  const [loading, setLoading] = useState(true);
  const [dataset, setDataset] = useState<FinanceDataset>({
    bookings: [],
    customerPayments: [],
    brokerage: [],
    commissions: [],
    refunds: [],
    ledger: [],
    interiorProjects: [],
    interiorPayments: [],
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const ds = await fetchFinanceDataset();
      setDataset(ds);
    } catch (err) {
      toast({
        title: "Failed to load Finance CRM",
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

  const metrics = useMemo(
    () =>
      computeFinanceDashboardMetrics({
        bookings: dataset.bookings,
        customerPayments: dataset.customerPayments,
        brokerage: dataset.brokerage,
        commissions: dataset.commissions,
        interiorProjects: dataset.interiorProjects,
        interiorPayments: dataset.interiorPayments,
        refunds: dataset.refunds,
      }),
    [dataset]
  );

  return (
    <div className="w-full min-w-0 max-w-7xl mx-auto space-y-4 sm:space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">Bookings, Commissions &amp; Revenue</h1>
            <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-mono text-slate-600">
              ENV: {CRM_PROJECT_REF}
            </span>
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] text-emerald-700">
              <ShieldCheck className="mr-1 inline h-3 w-3" />
              Role: {role ?? "staff"}
            </span>
          </div>
          <p className="mt-0.5 text-sm text-slate-500">
            Unified INR management view separating property booking value, customer collections, brokerage earned/collected, consultant commissions, interior contracts &amp; refunds.
          </p>
        </div>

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
                active
                  ? "bg-[#0F172A] text-white"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#0F172A]" />
          Loading financial records...
        </div>
      ) : activeTab === "dashboard" || activeTab === "reports" ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {[
            { label: "Bookings (Total / Confirmed / Cancelled)", val: `${metrics.totalBookings} / ${metrics.confirmedBookings} / ${metrics.cancelledBookings}` },
            { label: "Total Booking Value", val: formatInrCompact(metrics.totalBookingValueInr) },
            { label: "Customer Collections (Verified)", val: formatInrCompact(metrics.customerCollectionsInr) },
            { label: "Customer Outstanding", val: formatInrCompact(metrics.customerOutstandingInr) },
            { label: "Brokerage Receivable", val: formatInrCompact(metrics.brokerageReceivableInr) },
            { label: "Brokerage Collected", val: formatInrCompact(metrics.brokerageCollectedInr) },
            { label: "Brokerage Outstanding", val: formatInrCompact(metrics.brokerageOutstandingInr) },
            { label: "Commissions (Est / Approved / Payable / Paid)", val: `${formatInrCompact(metrics.commissionEstimatedInr)} / ${formatInrCompact(metrics.commissionApprovedInr)} / ${formatInrCompact(metrics.commissionPayableInr)} / ${formatInrCompact(metrics.commissionPaidInr)}` },
            { label: "Interior Contract Value", val: formatInrCompact(metrics.interiorContractValueInr) },
            { label: "Interior Collections", val: formatInrCompact(metrics.interiorCollectionsInr) },
            { label: "Refunds Issued", val: formatInrCompact(metrics.refundsIssuedInr) },
            {
              label: "Net Operating Contribution",
              val: metrics.netOperatingContributionInr !== null ? formatInrCompact(metrics.netOperatingContributionInr) : "Not Available",
            },
          ].map((kpi) => (
            <div key={kpi.label} className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 sm:p-3.5 shadow-2xs">
              <div className="text-[11px] font-medium text-slate-500 break-words">{kpi.label}</div>
              <div className="mt-1 text-sm sm:text-base font-bold text-slate-900 break-words">{kpi.val}</div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
          <CheckCircle2 className="mx-auto mb-2 h-6 w-6 text-emerald-600" />
          <div className="font-semibold text-slate-900 capitalize">{activeTab} Module Active</div>
          <p className="mt-1">
            Records loaded from CRM database: {
              activeTab === "bookings" ? dataset.bookings.length :
              activeTab === "collections" ? dataset.customerPayments.length :
              activeTab === "brokerage" ? dataset.brokerage.length :
              activeTab === "commissions" ? dataset.commissions.length :
              activeTab === "refunds" ? dataset.refunds.length :
              dataset.ledger.length
            }.
          </p>
        </div>
      )}
    </div>
  );
};
