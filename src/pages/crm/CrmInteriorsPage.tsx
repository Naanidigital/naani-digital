import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Building2,
  Calculator,
  ClipboardCheck,
  CreditCard,
  ExternalLink,
  FileText,
  Home,
  Layers,
  Loader2,
  MessageSquare,
  Package,
  Phone,
  Plus,
  RefreshCw,
  Ruler,
  Search,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { CRM_PROJECT_REF, crmSupabase } from "@/integrations/supabase/crmClient";
import { useCrmAuth } from "@/contexts/CrmAuthContext";
import { useToast } from "@/hooks/use-toast";
import { formatInrCompact } from "@/lib/salesAnalyticsEngine";
import { computeInteriorDashboardMetrics } from "@/lib/interiorCrmEngine";
import {
  convertLeadToInteriorEnquiry,
  fetchInteriorDataset,
  type InteriorDataset,
  type InteriorEnquiryRow,
  type InteriorProjectRow,
} from "@/lib/interiorCrmService";
import { crmLeadUrl, crmPropertyUrl } from "@/lib/crmNavigation";
import { formatTelHref, formatWhatsAppHref } from "@/components/crm/leads/leadConstants";
import { handleDirectWhatsAppAnchorClick } from "@/lib/whatsappPhone";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

type InteriorTab =
  | "dashboard"
  | "enquiries"
  | "measurements"
  | "quotations"
  | "proposals"
  | "projects"
  | "procurement"
  | "payments"
  | "reports";

const TABS: Array<{ id: InteriorTab; label: string; icon: React.ElementType }> = [
  { id: "dashboard", label: "Interior Dashboard", icon: Home },
  { id: "enquiries", label: "Interior Enquiries", icon: Sparkles },
  { id: "measurements", label: "Measurements", icon: Ruler },
  { id: "quotations", label: "Quotations", icon: Calculator },
  { id: "proposals", label: "Design Proposals", icon: Layers },
  { id: "projects", label: "Active Projects", icon: ClipboardCheck },
  { id: "procurement", label: "Procurement", icon: Package },
  { id: "payments", label: "Payments", icon: CreditCard },
  { id: "reports", label: "Reports", icon: FileText },
];

const VALID_TABS = new Set<InteriorTab>(TABS.map((t) => t.id));

const STATUS_BADGE = (status: string) => {
  const s = status.toLowerCase();
  if (s === "approved" || s === "completed" || s === "paid" || s === "received") {
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }
  if (s === "delayed" || s === "cancelled" || s === "rejected") {
    return "bg-red-50 text-red-700 border-red-200";
  }
  return "bg-amber-50 text-amber-800 border-amber-200";
};

export const CrmInteriorsPage: React.FC = () => {
  const { role } = useCrmAuth();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const paramTab = searchParams.get("tab") as InteriorTab | null;
  const focusEnquiryId = searchParams.get("enquiryId");
  const focusProjectId = searchParams.get("projectId");
  const filterLeadId = searchParams.get("leadId");

  const [activeTab, setActiveTab] = useState<InteriorTab>(
    paramTab && VALID_TABS.has(paramTab)
      ? paramTab
      : focusProjectId
        ? "projects"
        : focusEnquiryId || filterLeadId
          ? "enquiries"
          : "dashboard"
  );
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedEnquiry, setSelectedEnquiry] = useState<InteriorEnquiryRow | null>(null);
  const [detailDrawerOpen, setDetailDrawerOpen] = useState(false);

  const [dataset, setDataset] = useState<InteriorDataset>({
    customers: [],
    enquiries: [],
    measurements: [],
    quotations: [],
    proposals: [],
    projects: [],
    milestones: [],
    procurement: [],
    payments: [],
  });

  // Convert Property Lead Modal
  const [convertOpen, setConvertOpen] = useState(false);
  const [propertyLeads, setPropertyLeads] = useState<
    Array<{ id: string; full_name: string | null; phone: string; project_name: string | null }>
  >([]);
  const [selectedLeadId, setSelectedLeadId] = useState("");
  const [convertStyle, setConvertStyle] = useState("modern");
  const [convertBudget, setConvertBudget] = useState("");
  const [converting, setConverting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const ds = await fetchInteriorDataset();
      setDataset(ds);
    } catch (err) {
      toast({
        title: "Failed to load Interior CRM",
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
    } else if (focusProjectId) {
      setActiveTab("projects");
    } else if (focusEnquiryId || filterLeadId) {
      setActiveTab("enquiries");
    }
  }, [paramTab, focusProjectId, focusEnquiryId, filterLeadId]);

  useEffect(() => {
    if (dataset.enquiries.length === 0 && dataset.projects.length === 0) return;
    if (focusProjectId) {
      const proj = dataset.projects.find((p) => p.id === focusProjectId);
      if (proj) {
        const enq = dataset.enquiries.find((e) => e.id === proj.enquiry_id);
        if (enq) {
          setSelectedEnquiry(enq);
          setDetailDrawerOpen(true);
        }
      }
    } else if (focusEnquiryId) {
      const enq = dataset.enquiries.find((e) => e.id === focusEnquiryId);
      if (enq) {
        setSelectedEnquiry(enq);
        setDetailDrawerOpen(true);
      }
    }
  }, [focusProjectId, focusEnquiryId, dataset.enquiries, dataset.projects]);

  const handleSelectTab = (next: InteriorTab) => {
    setActiveTab(next);
    const params = new URLSearchParams(searchParams);
    params.set("tab", next);
    setSearchParams(params, { replace: true });
  };

  const clearContextFilters = () => {
    const params = new URLSearchParams(searchParams);
    params.delete("leadId");
    params.delete("enquiryId");
    params.delete("projectId");
    setSearchParams(params, { replace: true });
  };

  const openEnquiryDetail = (enquiry: InteriorEnquiryRow) => {
    setSelectedEnquiry(enquiry);
    setDetailDrawerOpen(true);
    const params = new URLSearchParams(searchParams);
    params.set("enquiryId", enquiry.id);
    setSearchParams(params, { replace: true });
  };

  const openProjectDetail = (proj: InteriorProjectRow) => {
    const enq = dataset.enquiries.find((e) => e.id === proj.enquiry_id);
    if (enq) {
      setSelectedEnquiry(enq);
      setDetailDrawerOpen(true);
      const params = new URLSearchParams(searchParams);
      params.set("projectId", proj.id);
      params.set("enquiryId", enq.id);
      setSearchParams(params, { replace: true });
    }
  };

  const openConvertModal = async () => {
    setConvertOpen(true);
    try {
      const { data } = await crmSupabase
        .from("crm_leads")
        .select("id, full_name, phone, project_name")
        .order("created_at", { ascending: false })
        .limit(50);
      setPropertyLeads(data ?? []);
      if (data && data.length > 0 && !selectedLeadId) {
        setSelectedLeadId(data[0].id);
      }
    } catch {
      // ignore
    }
  };

  const handleConvertLead = async () => {
    if (!selectedLeadId) return;
    setConverting(true);
    try {
      await convertLeadToInteriorEnquiry(
        selectedLeadId,
        convertStyle,
        convertBudget ? Number(convertBudget) : undefined
      );
      toast({
        title: "Property lead converted",
        description: "Canonical customer linked and interior enquiry created without duplication.",
      });
      setConvertOpen(false);
      await loadData();
    } catch (err) {
      toast({
        title: "Conversion failed",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setConverting(false);
    }
  };

  const customerMap = useMemo(
    () => new Map(dataset.customers.map((c) => [c.id, c])),
    [dataset.customers]
  );
  const enquiryMap = useMemo(
    () => new Map(dataset.enquiries.map((e) => [e.id, e])),
    [dataset.enquiries]
  );
  const projectMap = useMemo(
    () => new Map(dataset.projects.map((p) => [p.id, p])),
    [dataset.projects]
  );

  const metrics = useMemo(
    () =>
      computeInteriorDashboardMetrics({
        enquiries: dataset.enquiries,
        measurements: dataset.measurements,
        quotations: dataset.quotations,
        projects: dataset.projects,
        procurement: dataset.procurement,
        payments: dataset.payments,
      }),
    [dataset]
  );

  const filteredEnquiries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dataset.enquiries.filter((e) => {
      const cust = customerMap.get(e.customer_id);
      if (filterLeadId && e.source_lead_id !== filterLeadId && cust?.primary_lead_id !== filterLeadId) {
        return false;
      }
      if (!q) return true;
      return [
        cust?.full_name,
        cust?.phone,
        e.property_name,
        e.property_location,
        e.status,
        e.preferred_style,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [dataset.enquiries, filterLeadId, searchQuery, customerMap]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dataset.projects.filter((pj) => {
      const enq = enquiryMap.get(pj.enquiry_id);
      const cust = customerMap.get(pj.customer_id);
      if (filterLeadId && enq?.source_lead_id !== filterLeadId && cust?.primary_lead_id !== filterLeadId) {
        return false;
      }
      if (!q) return true;
      return [enq?.property_name, pj.current_stage, pj.status, cust?.full_name, cust?.phone]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [dataset.projects, filterLeadId, searchQuery, enquiryMap, customerMap]);

  const selectedCustomer = selectedEnquiry ? customerMap.get(selectedEnquiry.customer_id) : undefined;
  const selectedLeadIdResolved = selectedEnquiry?.source_lead_id || selectedCustomer?.primary_lead_id || null;
  const selectedProject = useMemo(
    () => (selectedEnquiry ? dataset.projects.find((p) => p.enquiry_id === selectedEnquiry.id) : undefined),
    [selectedEnquiry, dataset.projects]
  );
  const selectedMeasurements = useMemo(
    () => (selectedEnquiry ? dataset.measurements.filter((m) => m.enquiry_id === selectedEnquiry.id) : []),
    [selectedEnquiry, dataset.measurements]
  );
  const selectedQuotations = useMemo(
    () => (selectedEnquiry ? dataset.quotations.filter((q) => q.enquiry_id === selectedEnquiry.id) : []),
    [selectedEnquiry, dataset.quotations]
  );
  const selectedProposals = useMemo(
    () => (selectedEnquiry ? dataset.proposals.filter((p) => p.enquiry_id === selectedEnquiry.id) : []),
    [selectedEnquiry, dataset.proposals]
  );
  const selectedMilestones = useMemo(
    () => (selectedProject ? dataset.milestones.filter((m) => m.interior_project_id === selectedProject.id) : []),
    [selectedProject, dataset.milestones]
  );
  const selectedProcurement = useMemo(
    () => (selectedProject ? dataset.procurement.filter((pr) => pr.interior_project_id === selectedProject.id) : []),
    [selectedProject, dataset.procurement]
  );
  const selectedPayments = useMemo(
    () => (selectedProject ? dataset.payments.filter((py) => py.interior_project_id === selectedProject.id) : []),
    [selectedProject, dataset.payments]
  );

  return (
    <div className="space-y-5 w-full min-w-0 max-w-7xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Interior Design CRM</h1>
          <p className="text-xs text-slate-500">
            CRM ({CRM_PROJECT_REF}) · Role: {role || "staff"} · Preserves Phase 6 property sales &amp; revenue separation
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadData()}
            className="border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button
            size="sm"
            onClick={() => void openConvertModal()}
            className="bg-[#0F172A] hover:bg-slate-800 text-white"
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Convert Property Lead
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

      {/* Search + Context Filter */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative max-w-md flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search customer, phone, property, style, or status..."
            className="border-slate-200 bg-white pl-9 text-xs text-slate-900"
          />
        </div>
        {(filterLeadId || focusEnquiryId || focusProjectId) && (
          <button
            type="button"
            onClick={clearContextFilters}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-xs font-medium text-amber-800 hover:bg-amber-100"
          >
            <X className="w-3.5 h-3.5" />
            Showing linked interior records · Clear filter
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#0F172A]" />
          Loading Interior CRM...
        </div>
      ) : activeTab === "dashboard" || activeTab === "reports" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {[
              { label: "Total Enquiries", val: metrics.totalEnquiries, tab: "enquiries" as InteriorTab },
              { label: "New / Qualified", val: `${metrics.newEnquiries} / ${metrics.qualifiedEnquiries}`, tab: "enquiries" as InteriorTab },
              { label: "Measurements Pending", val: metrics.measurementsPending, tab: "measurements" as InteriorTab },
              { label: "Quotations (Draft/Sent/Approved)", val: `${metrics.quotationsInProgress}/${metrics.quotationsSent}/${metrics.approvedQuotations}`, tab: "quotations" as InteriorTab },
              { label: "Active / Delayed / Done", val: `${metrics.activeProjects}/${metrics.delayedProjects}/${metrics.completedProjects}`, tab: "projects" as InteriorTab },
              { label: "Total Quotation Value", val: formatInrCompact(metrics.totalQuotationValueInr), tab: "quotations" as InteriorTab },
              { label: "Confirmed Project Value", val: formatInrCompact(metrics.confirmedProjectValueInr), tab: "projects" as InteriorTab },
              { label: "Amount Received", val: formatInrCompact(metrics.amountReceivedInr), tab: "payments" as InteriorTab },
              { label: "Outstanding Payments", val: formatInrCompact(metrics.outstandingPaymentsInr), tab: "payments" as InteriorTab },
              {
                label: "Project Profitability",
                val: metrics.projectProfitabilityPct !== null ? `${metrics.projectProfitabilityPct}%` : "Not Available",
                tab: "projects" as InteriorTab,
              },
            ].map((kpi) => (
              <button
                key={kpi.label}
                type="button"
                onClick={() => handleSelectTab(kpi.tab)}
                className="text-left min-w-0 rounded-xl border border-slate-200 hover:border-slate-400 bg-white p-3 sm:p-3.5 shadow-2xs transition-colors"
              >
                <div className="text-[11px] font-medium text-slate-500 break-words">{kpi.label}</div>
                <div className="mt-1 text-base sm:text-lg font-bold text-slate-900 break-words">{kpi.val}</div>
              </button>
            ))}
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-600">
            <Building2 className="mr-1.5 inline h-4 w-4 text-amber-600" />
            Interior revenue is tracked separately from Phase 6 real-estate sales revenue. Quotation values are never counted as received payments.
          </div>
        </div>
      ) : activeTab === "enquiries" ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          {filteredEnquiries.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              No interior enquiries yet. Click &ldquo;Convert Property Lead&rdquo; to convert an existing buyer without duplicating customer data.
            </div>
          ) : (
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Property</th>
                  <th className="px-4 py-3">Style</th>
                  <th className="px-4 py-3">Budget</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEnquiries.map((e) => {
                  const cust = customerMap.get(e.customer_id);
                  const leadId = e.source_lead_id || cust?.primary_lead_id;
                  const isFocused = Boolean(focusEnquiryId && e.id === focusEnquiryId);
                  return (
                    <tr key={e.id} className={`hover:bg-slate-50 ${isFocused ? "bg-amber-50/70" : ""}`}>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {leadId ? (
                          <Link
                            to={crmLeadUrl(leadId)}
                            className="font-semibold text-slate-900 hover:text-amber-700 hover:underline block"
                          >
                            {cust?.full_name ?? "Customer"}
                          </Link>
                        ) : (
                          <span>{cust?.full_name ?? "Customer"}</span>
                        )}
                        <div className="text-[11px] font-mono text-slate-500">{cust?.phone}</div>
                      </td>
                      <td className="px-4 py-3">
                        {e.project_id || e.property_name ? (
                          <Link
                            to={crmPropertyUrl({ id: e.project_id, name: e.property_name })}
                            className="font-medium text-amber-800 hover:underline"
                          >
                            {e.property_name ?? "Property"}
                          </Link>
                        ) : (
                          <span>—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 capitalize">{e.preferred_style}</td>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {e.budget_inr ? formatInrCompact(Number(e.budget_inr)) : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase border ${STATUS_BADGE(e.status)}`}>
                          {e.status.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openEnquiryDetail(e)}
                          className="h-7 px-2.5 text-xs bg-white border-slate-200 text-slate-700"
                        >
                          View Details
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      ) : activeTab === "measurements" ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          {dataset.measurements.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">No site measurements scheduled yet.</div>
          ) : (
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Property</th>
                  <th className="px-4 py-3">Schedule</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dataset.measurements.map((m) => {
                  const enq = enquiryMap.get(m.enquiry_id);
                  const cust = customerMap.get(m.customer_id);
                  const leadId = enq?.source_lead_id || cust?.primary_lead_id;
                  return (
                    <tr key={m.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        {leadId ? (
                          <Link to={crmLeadUrl(leadId)} className="font-semibold text-slate-900 hover:text-amber-700 hover:underline">
                            {cust?.full_name || "Customer"}
                          </Link>
                        ) : (
                          <span>{cust?.full_name || "Customer"}</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {enq ? (
                          <button type="button" onClick={() => openEnquiryDetail(enq)} className="text-amber-800 hover:underline font-medium">
                            {enq.property_name || "Enquiry"}
                          </button>
                        ) : "—"}
                      </td>
                      <td className="px-4 py-3">{m.scheduled_date} {m.scheduled_time}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase border ${STATUS_BADGE(m.status)}`}>
                          {m.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      ) : activeTab === "quotations" ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          {dataset.quotations.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">No interior quotations prepared yet.</div>
          ) : (
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Quotation #</th>
                  <th className="px-4 py-3">Enquiry / Customer</th>
                  <th className="px-4 py-3">Total Amount</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dataset.quotations.map((q) => {
                  const enq = enquiryMap.get(q.enquiry_id);
                  const cust = enq ? customerMap.get(enq.customer_id) : undefined;
                  return (
                    <tr key={q.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                        {q.quotation_number} (Rev {q.revision_number})
                      </td>
                      <td className="px-4 py-3">
                        {enq ? (
                          <button type="button" onClick={() => openEnquiryDetail(enq)} className="text-amber-800 hover:underline font-medium">
                            {cust?.full_name || "Customer"} · {enq.property_name || "Interior Enquiry"}
                          </button>
                        ) : "—"}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {formatInrCompact(Number(q.total_amount_inr || 0))}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase border ${STATUS_BADGE(q.status)}`}>
                          {q.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      ) : activeTab === "proposals" ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          {dataset.proposals.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">No design proposals uploaded yet.</div>
          ) : (
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Proposal</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Revision</th>
                  <th className="px-4 py-3">Customer Approval</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dataset.proposals.map((pr) => {
                  const enq = enquiryMap.get(pr.enquiry_id);
                  const cust = enq ? customerMap.get(enq.customer_id) : undefined;
                  return (
                    <tr key={pr.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {enq ? (
                          <button type="button" onClick={() => openEnquiryDetail(enq)} className="hover:text-amber-700 hover:underline">
                            {pr.title}
                          </button>
                        ) : pr.title}
                      </td>
                      <td className="px-4 py-3">{cust?.full_name || "Customer"}</td>
                      <td className="px-4 py-3 font-mono">v{pr.revision_number}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase border ${STATUS_BADGE(pr.customer_approval_status)}`}>
                          {pr.customer_approval_status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      ) : activeTab === "projects" ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          {filteredProjects.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">No active interior execution projects yet.</div>
          ) : (
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Property &amp; Customer</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3">Progress</th>
                  <th className="px-4 py-3">Contract Budget</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProjects.map((pj) => {
                  const enq = enquiryMap.get(pj.enquiry_id);
                  const cust = customerMap.get(pj.customer_id);
                  const leadId = enq?.source_lead_id || cust?.primary_lead_id;
                  const isFocused = Boolean(focusProjectId && pj.id === focusProjectId);
                  return (
                    <tr key={pj.id} className={`hover:bg-slate-50 ${isFocused ? "bg-amber-50/70" : ""}`}>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => openProjectDetail(pj)}
                          className="font-semibold text-slate-900 hover:text-amber-700 hover:underline block text-left"
                        >
                          {enq?.property_name || `Project ${pj.id.slice(0, 8)}`}
                        </button>
                        {leadId ? (
                          <Link to={crmLeadUrl(leadId)} className="text-[11px] text-[#64748B] hover:text-amber-700 hover:underline">
                            {cust?.full_name || "Customer"}
                          </Link>
                        ) : (
                          <div className="text-[11px] text-[#64748B]">{cust?.full_name || "Customer"}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 capitalize">{pj.current_stage.replace(/_/g, " ")}</td>
                      <td className="px-4 py-3 font-mono font-semibold">{pj.progress_pct}%</td>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {formatInrCompact(Number(pj.project_budget_inr || 0))}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase border ${STATUS_BADGE(pj.status)}`}>
                          {pj.status.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openProjectDetail(pj)}
                          className="h-7 px-2.5 text-xs bg-white border-slate-200 text-slate-700"
                        >
                          Workspace
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      ) : activeTab === "procurement" ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          {dataset.procurement.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">No material procurement items logged yet.</div>
          ) : (
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Material &amp; Brand</th>
                  <th className="px-4 py-3">Project</th>
                  <th className="px-4 py-3">Estimated Cost</th>
                  <th className="px-4 py-3">Delivery</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dataset.procurement.map((pc) => {
                  const pj = projectMap.get(pc.interior_project_id);
                  const enq = pj ? enquiryMap.get(pj.enquiry_id) : undefined;
                  return (
                    <tr key={pc.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {pc.material_name}
                        <div className="text-[11px] text-slate-500">{[pc.brand, `${pc.quantity} ${pc.unit}`].filter(Boolean).join(" · ")}</div>
                      </td>
                      <td className="px-4 py-3">
                        {pj ? (
                          <button type="button" onClick={() => openProjectDetail(pj)} className="text-amber-800 hover:underline font-medium">
                            {enq?.property_name || "Project"}
                          </button>
                        ) : "—"}
                      </td>
                      <td className="px-4 py-3 font-semibold">{formatInrCompact(Number(pc.estimated_cost_inr || 0))}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase border ${STATUS_BADGE(pc.delivery_status)}`}>
                          {pc.delivery_status}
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
          {dataset.payments.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">No interior payment milestones recorded yet.</div>
          ) : (
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Milestone &amp; Ref</th>
                  <th className="px-4 py-3">Customer &amp; Project</th>
                  <th className="px-4 py-3">Received / Due</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dataset.payments.map((py) => {
                  const cust = customerMap.get(py.customer_id);
                  const pj = projectMap.get(py.interior_project_id);
                  const enq = pj ? enquiryMap.get(pj.enquiry_id) : undefined;
                  const leadId = enq?.source_lead_id || cust?.primary_lead_id;
                  return (
                    <tr key={py.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {py.milestone_name}
                        <div className="text-[11px] font-mono text-slate-500">{py.invoice_reference}</div>
                      </td>
                      <td className="px-4 py-3">
                        {leadId ? (
                          <Link to={crmLeadUrl(leadId)} className="font-semibold text-slate-900 hover:text-amber-700 hover:underline block">
                            {cust?.full_name || "Customer"}
                          </Link>
                        ) : (
                          <span>{cust?.full_name || "Customer"}</span>
                        )}
                        {pj && (
                          <button type="button" onClick={() => openProjectDetail(pj)} className="text-[11px] text-amber-800 hover:underline">
                            {enq?.property_name || "Project"}
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-emerald-700">{formatInrCompact(Number(py.amount_received_inr || 0))}</div>
                        <div className="text-[11px] text-slate-500">Due: {formatInrCompact(Number(py.amount_due_inr || 0))}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase border ${STATUS_BADGE(py.status)}`}>
                          {py.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Interconnected Interior Detail Sheet */}
      <Sheet
        open={detailDrawerOpen}
        onOpenChange={(next) => {
          setDetailDrawerOpen(next);
          if (!next && (searchParams.has("enquiryId") || searchParams.has("projectId"))) {
            const p = new URLSearchParams(searchParams);
            p.delete("enquiryId");
            p.delete("projectId");
            setSearchParams(p, { replace: true });
          }
        }}
      >
        <SheetContent
          side="right"
          className="w-full sm:max-w-lg bg-[#F8FAFC] border-l border-[#E2E8F0] text-[#172033] overflow-y-auto p-0"
        >
          {selectedEnquiry && (
            <>
              <div className="p-5 border-b border-[#E2E8F0] bg-white sticky top-0 z-10 space-y-2">
                <SheetHeader className="text-left">
                  <div className="flex items-start justify-between gap-2 pr-6">
                    <div>
                      <SheetTitle className="text-lg text-[#172033]">
                        {selectedEnquiry.property_name || "Interior Design Case"}
                      </SheetTitle>
                      <SheetDescription className="text-xs text-[#64748B]">
                        {selectedCustomer?.full_name || "Customer"} · Style: {selectedEnquiry.preferred_style}
                      </SheetDescription>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase border ${STATUS_BADGE(selectedProject?.status || selectedEnquiry.status)}`}>
                      {(selectedProject?.status || selectedEnquiry.status).replace(/_/g, " ")}
                    </span>
                  </div>
                </SheetHeader>

                <div className="flex flex-wrap gap-2 pt-1">
                  {selectedLeadIdResolved && (
                    <Link
                      to={crmLeadUrl(selectedLeadIdResolved)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F172A] text-white text-xs font-medium hover:bg-slate-800"
                    >
                      <User className="w-3.5 h-3.5" />
                      Original Property Lead
                    </Link>
                  )}
                  {(selectedEnquiry.project_id || selectedEnquiry.property_name) && (
                    <Link
                      to={crmPropertyUrl({
                        id: selectedEnquiry.project_id,
                        name: selectedEnquiry.property_name,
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
                    <div className="text-[#64748B]">Budget</div>
                    <div className="font-bold text-emerald-700 mt-0.5">
                      {selectedEnquiry.budget_inr ? formatInrCompact(Number(selectedEnquiry.budget_inr)) : "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">Project Progress</div>
                    <div className="font-semibold text-[#172033] mt-0.5">
                      {selectedProject ? `${selectedProject.progress_pct}% (${selectedProject.current_stage.replace(/_/g, " ")})` : "Pre-Execution"}
                    </div>
                  </div>
                </div>

                <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-2">
                  <div className="font-semibold text-[#172033]">
                    Measurements ({selectedMeasurements.length}) · Proposals ({selectedProposals.length})
                  </div>
                  {selectedMeasurements.map((m) => (
                    <div key={m.id} className="p-2 rounded bg-[#F8FAFC] border border-[#E2E8F0] flex justify-between">
                      <span>Site Measurement ({m.scheduled_date})</span>
                      <span className="uppercase font-semibold">{m.status}</span>
                    </div>
                  ))}
                  {selectedProposals.map((pr) => (
                    <div key={pr.id} className="p-2 rounded bg-[#F8FAFC] border border-[#E2E8F0] flex justify-between">
                      <span>{pr.title} (v{pr.revision_number})</span>
                      <span className="uppercase font-semibold">{pr.customer_approval_status}</span>
                    </div>
                  ))}
                  {selectedMeasurements.length === 0 && selectedProposals.length === 0 && (
                    <p className="text-[#64748B]">No measurements or proposals attached yet.</p>
                  )}
                </div>

                <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-2">
                  <div className="font-semibold text-[#172033]">Quotations ({selectedQuotations.length})</div>
                  {selectedQuotations.length === 0 ? (
                    <p className="text-[#64748B]">No quotations prepared yet.</p>
                  ) : (
                    selectedQuotations.map((q) => (
                      <div key={q.id} className="p-2 rounded bg-[#F8FAFC] border border-[#E2E8F0] flex justify-between">
                        <span className="font-mono">{q.quotation_number}</span>
                        <span className="font-semibold">{formatInrCompact(Number(q.total_amount_inr || 0))} · {q.status}</span>
                      </div>
                    ))
                  )}
                </div>

                {selectedProject && (
                  <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-2">
                    <div className="font-semibold text-[#172033]">
                      Milestones ({selectedMilestones.length}) · Procurement ({selectedProcurement.length}) · Payments ({selectedPayments.length})
                    </div>
                    {selectedPayments.map((py) => (
                      <div key={py.id} className="p-2 rounded bg-[#F8FAFC] border border-[#E2E8F0] flex justify-between">
                        <span>{py.milestone_name}</span>
                        <span className="font-semibold text-emerald-700">
                          {formatInrCompact(Number(py.amount_received_inr || 0))} / {formatInrCompact(Number(py.amount_due_inr || 0))}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      {/* Convert Property Lead Dialog */}
      <Dialog open={convertOpen} onOpenChange={setConvertOpen}>
        <DialogContent className="border-slate-200 bg-white text-slate-900">
          <DialogHeader>
            <DialogTitle>Convert Property Lead to Interior Enquiry</DialogTitle>
            <DialogDescription className="text-slate-500">
              Links the existing buyer to a canonical customer profile without creating duplicate customer records.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2 text-xs">
            <div>
              <label className="mb-1 block font-medium text-slate-700">Property Lead</label>
              <select
                value={selectedLeadId}
                onChange={(e) => setSelectedLeadId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900"
              >
                {propertyLeads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.full_name || l.phone} ({l.phone}) {l.project_name ? `· ${l.project_name}` : ""}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-700">Preferred Interior Style</label>
              <select
                value={convertStyle}
                onChange={(e) => setConvertStyle(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900"
              >
                {["modern", "contemporary", "minimalist", "traditional", "luxury", "industrial", "scandinavian", "custom"].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-700">Estimated Interior Budget (INR)</label>
              <Input
                type="number"
                value={convertBudget}
                onChange={(e) => setConvertBudget(e.target.value)}
                placeholder="e.g. 1500000"
                className="border-slate-200 bg-slate-50 text-slate-900"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConvertOpen(false)} className="bg-white border-slate-300 text-slate-700 hover:bg-slate-50 hover:text-slate-900">
              Cancel
            </Button>
            <Button onClick={() => void handleConvertLead()} disabled={converting || !selectedLeadId} className="bg-[#0F172A] text-white hover:bg-slate-800">
              {converting ? "Converting..." : "Convert Lead"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
