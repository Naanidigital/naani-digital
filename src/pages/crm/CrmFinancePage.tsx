import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  BadgeIndianRupee,
  BookOpenCheck,
  Building2,
  CreditCard,
  ExternalLink,
  FileText,
  Landmark,
  Loader2,
  MessageSquare,
  Phone,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  User,
  Wallet,
  X,
} from "lucide-react";
import { CRM_PROJECT_REF } from "@/integrations/supabase/crmClient";
import { useCrmAuth } from "@/contexts/CrmAuthContext";
import { useToast } from "@/hooks/use-toast";
import { formatInrCompact } from "@/lib/salesAnalyticsEngine";
import { computeFinanceDashboardMetrics } from "@/lib/financeCrmEngine";
import {
  fetchFinanceDataset,
  type FinanceDataset,
  type PropertyBookingRow,
} from "@/lib/financeCrmService";
import { crmLeadUrl, crmPropertyUrl } from "@/lib/crmNavigation";
import { formatTelHref, formatWhatsAppHref } from "@/components/crm/leads/leadConstants";
import { handleDirectWhatsAppAnchorClick } from "@/lib/whatsappPhone";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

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

const VALID_TABS = new Set<FinanceTab>(TABS.map((t) => t.id));

const STATUS_BADGE = (status: string) => {
  const s = status.toLowerCase();
  if (s === "confirmed" || s === "verified" || s === "collected" || s === "paid" || s === "completed") {
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }
  if (s === "cancelled" || s === "rejected") {
    return "bg-red-50 text-red-700 border-red-200";
  }
  return "bg-amber-50 text-amber-800 border-amber-200";
};

export const CrmFinancePage: React.FC = () => {
  const { role } = useCrmAuth();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const paramTab = searchParams.get("tab") as FinanceTab | null;
  const focusBookingId = searchParams.get("bookingId");
  const filterLeadId = searchParams.get("leadId");
  const filterProjectId = searchParams.get("projectId");

  const [activeTab, setActiveTab] = useState<FinanceTab>(
    paramTab && VALID_TABS.has(paramTab) ? paramTab : focusBookingId || filterLeadId ? "bookings" : "dashboard"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedBooking, setSelectedBooking] = useState<PropertyBookingRow | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [dataset, setDataset] = useState<FinanceDataset>({
    bookings: [],
    customerPayments: [],
    brokerage: [],
    commissions: [],
    refunds: [],
    ledger: [],
    customers: [],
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

  useEffect(() => {
    if (paramTab && VALID_TABS.has(paramTab)) {
      setActiveTab(paramTab);
    } else if (focusBookingId || filterLeadId || filterProjectId) {
      setActiveTab("bookings");
    }
  }, [paramTab, focusBookingId, filterLeadId, filterProjectId]);

  useEffect(() => {
    if (!focusBookingId || dataset.bookings.length === 0) return;
    const found = dataset.bookings.find((b) => b.id === focusBookingId);
    if (found) {
      setSelectedBooking(found);
      setDrawerOpen(true);
    }
  }, [focusBookingId, dataset.bookings]);

  const customerMap = useMemo(
    () => new Map(dataset.customers.map((c) => [c.id, c])),
    [dataset.customers]
  );

  const bookingMap = useMemo(
    () => new Map(dataset.bookings.map((b) => [b.id, b])),
    [dataset.bookings]
  );

  const handleSelectTab = (next: FinanceTab) => {
    setActiveTab(next);
    const params = new URLSearchParams(searchParams);
    params.set("tab", next);
    setSearchParams(params, { replace: true });
  };

  const clearContextFilters = () => {
    const params = new URLSearchParams(searchParams);
    params.delete("leadId");
    params.delete("projectId");
    params.delete("bookingId");
    setSearchParams(params, { replace: true });
  };

  const openBookingDetail = (booking: PropertyBookingRow) => {
    setSelectedBooking(booking);
    setDrawerOpen(true);
    const params = new URLSearchParams(searchParams);
    params.set("tab", "bookings");
    params.set("bookingId", booking.id);
    setSearchParams(params, { replace: true });
  };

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

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dataset.bookings.filter((b) => {
      if (filterLeadId && b.lead_id !== filterLeadId) {
        const cust = customerMap.get(b.customer_id);
        if (cust?.primary_lead_id !== filterLeadId) return false;
      }
      if (filterProjectId && b.project_id !== filterProjectId) return false;
      if (!q) return true;
      const cust = customerMap.get(b.customer_id);
      return [
        b.booking_reference,
        b.project_name,
        b.builder_name,
        b.unit_number,
        b.tower_block,
        b.status,
        cust?.full_name,
        cust?.phone,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [dataset.bookings, filterLeadId, filterProjectId, searchQuery, customerMap]);

  const filteredPayments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dataset.customerPayments.filter((p) => {
      const cust = customerMap.get(p.customer_id);
      const bk = bookingMap.get(p.booking_id);
      if (filterLeadId && bk?.lead_id !== filterLeadId && cust?.primary_lead_id !== filterLeadId) {
        return false;
      }
      if (!q) return true;
      return [p.milestone_name, p.receipt_reference, p.status, bk?.booking_reference, bk?.project_name, cust?.full_name]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [dataset.customerPayments, filterLeadId, searchQuery, customerMap, bookingMap]);

  const filteredBrokerage = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dataset.brokerage.filter((br) => {
      const cust = customerMap.get(br.customer_id);
      const bk = bookingMap.get(br.booking_id);
      if (filterLeadId && bk?.lead_id !== filterLeadId && cust?.primary_lead_id !== filterLeadId) {
        return false;
      }
      if (!q) return true;
      return [br.builder_name, br.invoice_number, br.status, bk?.booking_reference, cust?.full_name]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [dataset.brokerage, filterLeadId, searchQuery, customerMap, bookingMap]);

  const filteredCommissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dataset.commissions.filter((c) => {
      const bk = bookingMap.get(c.booking_id);
      if (filterLeadId && bk?.lead_id !== filterLeadId) return false;
      if (!q) return true;
      return [c.builder_name, c.lifecycle_stage, c.commission_model, bk?.booking_reference, bk?.project_name]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [dataset.commissions, filterLeadId, searchQuery, bookingMap]);

  const filteredRefunds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dataset.refunds.filter((r) => {
      const cust = customerMap.get(r.customer_id);
      const bk = bookingMap.get(r.booking_id);
      if (filterLeadId && bk?.lead_id !== filterLeadId && cust?.primary_lead_id !== filterLeadId) {
        return false;
      }
      if (!q) return true;
      return [r.cancellation_reason, r.status, bk?.booking_reference, cust?.full_name]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [dataset.refunds, filterLeadId, searchQuery, customerMap, bookingMap]);

  const selectedCustomer = selectedBooking ? customerMap.get(selectedBooking.customer_id) : undefined;
  const selectedLeadId = selectedBooking?.lead_id || selectedCustomer?.primary_lead_id || null;
  const selectedBookingPayments = useMemo(
    () => (selectedBooking ? dataset.customerPayments.filter((p) => p.booking_id === selectedBooking.id) : []),
    [selectedBooking, dataset.customerPayments]
  );
  const selectedBookingBrokerage = useMemo(
    () => (selectedBooking ? dataset.brokerage.filter((br) => br.booking_id === selectedBooking.id) : []),
    [selectedBooking, dataset.brokerage]
  );
  const selectedBookingCommissions = useMemo(
    () => (selectedBooking ? dataset.commissions.filter((c) => c.booking_id === selectedBooking.id) : []),
    [selectedBooking, dataset.commissions]
  );
  const selectedBookingRefunds = useMemo(
    () => (selectedBooking ? dataset.refunds.filter((r) => r.booking_id === selectedBooking.id) : []),
    [selectedBooking, dataset.refunds]
  );

  return (
    <div className="space-y-5 w-full min-w-0 max-w-7xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Bookings, Commissions &amp; Revenue</h1>
          <p className="text-xs text-slate-500">
            CRM ({CRM_PROJECT_REF}) · Role: {role || "staff"} · Property sales, brokerage, commissions &amp; interior revenue remain separate
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-medium text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" />
            Admin Governance Active
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadData()}
            className="border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex overflow-x-auto sm:flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 scrollbar-none">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => handleSelectTab(t.id)}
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

      {/* Search + Active Context Filter Banner */}
      {activeTab !== "dashboard" && activeTab !== "reports" && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative max-w-md flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search booking ref, customer, property, invoice..."
              className="border-slate-200 bg-white pl-9 text-xs text-slate-900"
            />
          </div>
          {(filterLeadId || filterProjectId) && (
            <button
              type="button"
              onClick={clearContextFilters}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-xs font-medium text-amber-800 hover:bg-amber-100"
            >
              <X className="w-3.5 h-3.5" />
              Showing linked records · Clear filter
            </button>
          )}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#0F172A]" />
          Loading financial records...
        </div>
      ) : activeTab === "dashboard" || activeTab === "reports" ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {[
            { label: "Bookings (Total / Confirmed / Cancelled)", val: `${metrics.totalBookings} / ${metrics.confirmedBookings} / ${metrics.cancelledBookings}`, tab: "bookings" as FinanceTab },
            { label: "Total Booking Value", val: formatInrCompact(metrics.totalBookingValueInr), tab: "bookings" as FinanceTab },
            { label: "Customer Collections (Verified)", val: formatInrCompact(metrics.customerCollectionsInr), tab: "collections" as FinanceTab },
            { label: "Customer Outstanding", val: formatInrCompact(metrics.customerOutstandingInr), tab: "collections" as FinanceTab },
            { label: "Brokerage Receivable", val: formatInrCompact(metrics.brokerageReceivableInr), tab: "brokerage" as FinanceTab },
            { label: "Brokerage Collected", val: formatInrCompact(metrics.brokerageCollectedInr), tab: "brokerage" as FinanceTab },
            { label: "Brokerage Outstanding", val: formatInrCompact(metrics.brokerageOutstandingInr), tab: "brokerage" as FinanceTab },
            { label: "Commissions (Est / Approved / Payable / Paid)", val: `${formatInrCompact(metrics.commissionEstimatedInr)} / ${formatInrCompact(metrics.commissionApprovedInr)} / ${formatInrCompact(metrics.commissionPayableInr)} / ${formatInrCompact(metrics.commissionPaidInr)}`, tab: "commissions" as FinanceTab },
            { label: "Interior Contract Value", val: formatInrCompact(metrics.interiorContractValueInr), tab: "dashboard" as FinanceTab },
            { label: "Interior Collections", val: formatInrCompact(metrics.interiorCollectionsInr), tab: "dashboard" as FinanceTab },
            { label: "Refunds Issued", val: formatInrCompact(metrics.refundsIssuedInr), tab: "refunds" as FinanceTab },
            {
              label: "Net Operating Contribution",
              val: metrics.netOperatingContributionInr !== null ? formatInrCompact(metrics.netOperatingContributionInr) : "Not Available",
              tab: "ledger" as FinanceTab,
            },
          ].map((kpi) => (
            <button
              key={kpi.label}
              type="button"
              onClick={() => handleSelectTab(kpi.tab)}
              className="text-left min-w-0 rounded-xl border border-slate-200 hover:border-slate-400 bg-white p-3 sm:p-3.5 shadow-2xs transition-colors"
            >
              <div className="text-[11px] font-medium text-slate-500 break-words">{kpi.label}</div>
              <div className="mt-1 text-sm sm:text-base font-bold text-slate-900 break-words">{kpi.val}</div>
            </button>
          ))}
        </div>
      ) : activeTab === "bookings" ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          {filteredBookings.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              No property bookings match the current view.
            </div>
          ) : (
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Booking Ref</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Property &amp; Unit</th>
                  <th className="px-4 py-3">Booking Value</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBookings.map((bk) => {
                  const cust = customerMap.get(bk.customer_id);
                  const leadId = bk.lead_id || cust?.primary_lead_id;
                  const isFocused = Boolean(focusBookingId && bk.id === focusBookingId);
                  return (
                    <tr
                      key={bk.id}
                      className={`hover:bg-slate-50 ${isFocused ? "bg-amber-50/70" : ""}`}
                    >
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                        <button
                          type="button"
                          onClick={() => openBookingDetail(bk)}
                          className="hover:text-amber-700 hover:underline text-left"
                        >
                          {bk.booking_reference}
                        </button>
                        <div className="text-[11px] font-sans font-normal text-slate-500">{bk.booking_date}</div>
                      </td>
                      <td className="px-4 py-3">
                        {leadId ? (
                          <Link
                            to={crmLeadUrl(leadId)}
                            className="font-semibold text-slate-900 hover:text-amber-700 hover:underline block"
                          >
                            {cust?.full_name || "Customer"}
                          </Link>
                        ) : (
                          <span className="font-semibold text-slate-900">{cust?.full_name || "Customer"}</span>
                        )}
                        <div className="text-[11px] font-mono text-slate-500">{cust?.phone || "—"}</div>
                      </td>
                      <td className="px-4 py-3">
                        {bk.project_id || bk.project_name ? (
                          <Link
                            to={crmPropertyUrl({ id: bk.project_id, name: bk.project_name })}
                            className="font-medium text-amber-800 hover:text-amber-700 hover:underline block"
                          >
                            {bk.project_name || "View Project"}
                          </Link>
                        ) : (
                          <span>—</span>
                        )}
                        <div className="text-[11px] text-slate-500">
                          {[bk.tower_block ? `Tower ${bk.tower_block}` : null, bk.unit_number ? `Unit ${bk.unit_number}` : null]
                            .filter(Boolean)
                            .join(" · ")}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {formatInrCompact(Number(bk.final_booking_value_inr || bk.agreement_value_inr || 0))}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase border ${STATUS_BADGE(bk.status)}`}>
                          {bk.status.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openBookingDetail(bk)}
                          className="h-7 px-2.5 text-xs bg-white border-slate-200 text-slate-700"
                        >
                          View Deal
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      ) : activeTab === "collections" ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          {filteredPayments.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">No customer collections recorded.</div>
          ) : (
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Milestone</th>
                  <th className="px-4 py-3">Booking / Property</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Due vs Received</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPayments.map((p) => {
                  const cust = customerMap.get(p.customer_id);
                  const bk = bookingMap.get(p.booking_id);
                  const leadId = bk?.lead_id || cust?.primary_lead_id;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {p.milestone_name}
                        <div className="text-[11px] text-slate-500 font-mono">{p.receipt_reference || p.payment_date || p.due_date || "—"}</div>
                      </td>
                      <td className="px-4 py-3">
                        {bk ? (
                          <button
                            type="button"
                            onClick={() => openBookingDetail(bk)}
                            className="font-medium text-amber-800 hover:underline text-left"
                          >
                            {bk.booking_reference} · {bk.project_name}
                          </button>
                        ) : (
                          <span>—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {leadId ? (
                          <Link to={crmLeadUrl(leadId)} className="font-medium text-slate-900 hover:text-amber-700 hover:underline">
                            {cust?.full_name || "Customer"}
                          </Link>
                        ) : (
                          <span>{cust?.full_name || "Customer"}</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-emerald-700">{formatInrCompact(Number(p.amount_received_inr || 0))}</div>
                        <div className="text-[11px] text-slate-500">Due: {formatInrCompact(Number(p.amount_due_inr || 0))}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase border ${STATUS_BADGE(p.status)}`}>
                          {p.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      ) : activeTab === "brokerage" ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          {filteredBrokerage.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">No brokerage receivables recorded.</div>
          ) : (
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Builder &amp; Booking</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Expected vs Received</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBrokerage.map((br) => {
                  const cust = customerMap.get(br.customer_id);
                  const bk = bookingMap.get(br.booking_id);
                  const leadId = bk?.lead_id || cust?.primary_lead_id;
                  return (
                    <tr key={br.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{br.builder_name}</div>
                        {bk && (
                          <button
                            type="button"
                            onClick={() => openBookingDetail(bk)}
                            className="text-[11px] text-amber-800 hover:underline font-mono"
                          >
                            {bk.booking_reference} · {bk.project_name}
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {leadId ? (
                          <Link to={crmLeadUrl(leadId)} className="font-medium text-slate-900 hover:text-amber-700 hover:underline">
                            {cust?.full_name || "Customer"}
                          </Link>
                        ) : (
                          <span>{cust?.full_name || "Customer"}</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{formatInrCompact(Number(br.expected_brokerage_inr || 0))}</div>
                        <div className="text-[11px] text-emerald-700">Received: {formatInrCompact(Number(br.actual_received_inr || 0))}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase border ${STATUS_BADGE(br.status)}`}>
                          {br.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      ) : activeTab === "commissions" ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          {filteredCommissions.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">No consultant commissions recorded.</div>
          ) : (
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Deal &amp; Builder</th>
                  <th className="px-4 py-3">Model</th>
                  <th className="px-4 py-3">Net Commission</th>
                  <th className="px-4 py-3">Stage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCommissions.map((c) => {
                  const bk = bookingMap.get(c.booking_id);
                  return (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        {bk ? (
                          <button
                            type="button"
                            onClick={() => openBookingDetail(bk)}
                            className="font-semibold text-amber-800 hover:underline text-left block"
                          >
                            {bk.booking_reference} · {bk.project_name}
                          </button>
                        ) : (
                          <span>Booking {c.booking_id.slice(0, 8)}</span>
                        )}
                        <div className="text-[11px] text-slate-500">{c.builder_name || "—"}</div>
                      </td>
                      <td className="px-4 py-3 capitalize">{c.commission_model}</td>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {formatInrCompact(Number(c.net_commission_inr || c.gross_commission_inr || 0))}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase border ${STATUS_BADGE(c.lifecycle_stage)}`}>
                          {c.lifecycle_stage.replace(/_/g, " ")}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      ) : activeTab === "refunds" ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          {filteredRefunds.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">No refunds or cancellations recorded.</div>
          ) : (
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Booking</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">Refund Amount</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRefunds.map((rf) => {
                  const cust = customerMap.get(rf.customer_id);
                  const bk = bookingMap.get(rf.booking_id);
                  const leadId = bk?.lead_id || cust?.primary_lead_id;
                  return (
                    <tr key={rf.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        {bk ? (
                          <button type="button" onClick={() => openBookingDetail(bk)} className="font-mono font-semibold text-amber-800 hover:underline">
                            {bk.booking_reference}
                          </button>
                        ) : (
                          <span>{rf.booking_id.slice(0, 8)}</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {leadId ? (
                          <Link to={crmLeadUrl(leadId)} className="font-medium text-slate-900 hover:text-amber-700 hover:underline">
                            {cust?.full_name || "Customer"}
                          </Link>
                        ) : (
                          <span>{cust?.full_name || "Customer"}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 max-w-xs truncate">{rf.cancellation_reason}</td>
                      <td className="px-4 py-3 font-semibold text-slate-900">{formatInrCompact(Number(rf.refund_amount_inr || 0))}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase border ${STATUS_BADGE(rf.status)}`}>
                          {rf.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          {dataset.ledger.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">No financial ledger entries recorded yet.</div>
          ) : (
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Booking / Link</th>
                  <th className="px-4 py-3">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dataset.ledger.map((lg) => {
                  const bk = lg.booking_id ? bookingMap.get(lg.booking_id) : undefined;
                  return (
                    <tr key={lg.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium capitalize">{lg.category.replace(/_/g, " ")}</td>
                      <td className="px-4 py-3">{lg.description}</td>
                      <td className="px-4 py-3">
                        {bk ? (
                          <button type="button" onClick={() => openBookingDetail(bk)} className="text-amber-800 hover:underline font-mono">
                            {bk.booking_reference}
                          </button>
                        ) : (
                          <span>—</span>
                        )}
                      </td>
                      <td className={`px-4 py-3 font-semibold ${lg.direction === "credit" ? "text-emerald-700" : "text-slate-900"}`}>
                        {lg.direction === "debit" ? "-" : ""}
                        {formatInrCompact(Number(lg.amount_inr || 0))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Interconnected Booking Deal Drawer */}
      <Sheet
        open={drawerOpen}
        onOpenChange={(next) => {
          setDrawerOpen(next);
          if (!next && searchParams.has("bookingId")) {
            const p = new URLSearchParams(searchParams);
            p.delete("bookingId");
            setSearchParams(p, { replace: true });
          }
        }}
      >
        <SheetContent
          side="right"
          className="w-full sm:max-w-lg bg-[#F8FAFC] border-l border-[#E2E8F0] text-[#172033] overflow-y-auto p-0"
        >
          {selectedBooking && (
            <>
              <div className="p-5 border-b border-[#E2E8F0] bg-white sticky top-0 z-10 space-y-2">
                <SheetHeader className="text-left">
                  <div className="flex items-start justify-between gap-2 pr-6">
                    <div>
                      <SheetTitle className="text-lg text-[#172033]">
                        Booking {selectedBooking.booking_reference}
                      </SheetTitle>
                      <SheetDescription className="text-xs text-[#64748B]">
                        {selectedBooking.project_name || "Property Deal"} · Unit {selectedBooking.unit_number}
                      </SheetDescription>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase border ${STATUS_BADGE(selectedBooking.status)}`}>
                      {selectedBooking.status.replace(/_/g, " ")}
                    </span>
                  </div>
                </SheetHeader>

                <div className="flex flex-wrap gap-2 pt-1">
                  {selectedLeadId && (
                    <Link
                      to={crmLeadUrl(selectedLeadId)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F172A] text-white text-xs font-medium hover:bg-slate-800"
                    >
                      <User className="w-3.5 h-3.5" />
                      Open Customer Lead Profile
                    </Link>
                  )}
                  {(selectedBooking.project_id || selectedBooking.project_name) && (
                    <Link
                      to={crmPropertyUrl({
                        id: selectedBooking.project_id,
                        name: selectedBooking.project_name,
                      })}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-[#172033] text-xs font-medium hover:bg-slate-50"
                    >
                      <Building2 className="w-3.5 h-3.5 text-amber-600" />
                      Property Profile
                      <ExternalLink className="w-3 h-3 opacity-60" />
                    </Link>
                  )}
                  {selectedCustomer?.phone && (
                    <>
                      <a
                        href={formatTelHref(selectedCustomer.phone)}
                        data-lead-gate-skip="true"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-xs font-medium text-[#172033] hover:bg-slate-50"
                      >
                        <Phone className="w-3.5 h-3.5 text-amber-600" />
                        Call
                      </a>
                      <a
                        href={formatWhatsAppHref(selectedCustomer.phone, selectedCustomer.normalized_phone)}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-lead-gate-skip="true"
                        onClick={(e) =>
                          handleDirectWhatsAppAnchorClick(
                            e,
                            selectedCustomer.phone,
                            selectedCustomer.normalized_phone,
                            (reason) =>
                              toast({ title: "Cannot open WhatsApp", description: reason, variant: "destructive" })
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        WhatsApp
                      </a>
                    </>
                  )}
                </div>
              </div>

              <div className="p-5 space-y-4 text-xs">
                <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 grid grid-cols-2 gap-3">
                  <div>
                    <div className="text-[#64748B]">Customer</div>
                    <div className="font-semibold text-[#172033] mt-0.5">{selectedCustomer?.full_name || "Customer"}</div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">Final Booking Value</div>
                    <div className="font-bold text-emerald-700 mt-0.5">
                      {formatInrCompact(Number(selectedBooking.final_booking_value_inr || selectedBooking.agreement_value_inr || 0))}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">Unit / Tower</div>
                    <div className="font-medium text-[#172033] mt-0.5">
                      {[selectedBooking.tower_block, selectedBooking.unit_number, selectedBooking.bhk].filter(Boolean).join(" · ")}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">Booking Date</div>
                    <div className="font-medium text-[#172033] mt-0.5">{selectedBooking.booking_date}</div>
                  </div>
                </div>

                {/* Connected Payments */}
                <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-2">
                  <div className="font-semibold text-[#172033]">Customer Payments ({selectedBookingPayments.length})</div>
                  {selectedBookingPayments.length === 0 ? (
                    <p className="text-[#64748B]">No customer payment milestones linked.</p>
                  ) : (
                    selectedBookingPayments.map((p) => (
                      <div key={p.id} className="p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between">
                        <div>
                          <div className="font-medium text-[#172033]">{p.milestone_name}</div>
                          <div className="text-[11px] text-[#64748B]">{p.payment_date || p.due_date || "Scheduled"}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-semibold text-emerald-700">{formatInrCompact(Number(p.amount_received_inr || 0))}</div>
                          <div className="text-[10px] text-[#64748B] uppercase">{p.status}</div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Connected Brokerage */}
                <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-2">
                  <div className="font-semibold text-[#172033]">Brokerage Receivables ({selectedBookingBrokerage.length})</div>
                  {selectedBookingBrokerage.length === 0 ? (
                    <p className="text-[#64748B]">No brokerage receivable entries linked.</p>
                  ) : (
                    selectedBookingBrokerage.map((br) => (
                      <div key={br.id} className="p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between">
                        <div>
                          <div className="font-medium text-[#172033]">{br.builder_name}</div>
                          <div className="text-[11px] text-[#64748B]">{br.invoice_number || br.agreement_type}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-semibold text-[#172033]">{formatInrCompact(Number(br.expected_brokerage_inr || 0))}</div>
                          <div className="text-[10px] text-[#64748B] uppercase">{br.status}</div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Connected Commissions & Refunds */}
                <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-2">
                  <div className="font-semibold text-[#172033]">
                    Commissions ({selectedBookingCommissions.length}) &amp; Refunds ({selectedBookingRefunds.length})
                  </div>
                  {selectedBookingCommissions.map((c) => (
                    <div key={c.id} className="p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between">
                      <span>Commission ({c.commission_model})</span>
                      <span className="font-semibold">
                        {formatInrCompact(Number(c.net_commission_inr || 0))} · {c.lifecycle_stage}
                      </span>
                    </div>
                  ))}
                  {selectedBookingRefunds.map((rf) => (
                    <div key={rf.id} className="p-2.5 rounded-lg bg-red-50 border border-red-200 flex items-center justify-between text-red-700">
                      <span>Refund: {rf.cancellation_reason}</span>
                      <span className="font-semibold">{formatInrCompact(Number(rf.refund_amount_inr || 0))}</span>
                    </div>
                  ))}
                  {selectedBookingCommissions.length === 0 && selectedBookingRefunds.length === 0 && (
                    <p className="text-[#64748B]">No commissions or refunds attached.</p>
                  )}
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
};
