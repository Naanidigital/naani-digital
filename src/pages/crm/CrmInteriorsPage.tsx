import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Building2,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  FileText,
  Home,
  Layers,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  Ruler,
  Search,
  Sparkles,
} from "lucide-react";
import { CRM_PROJECT_REF } from "@/integrations/supabase/crmClient";
import { useCrmAuth } from "@/contexts/CrmAuthContext";
import { useToast } from "@/hooks/use-toast";
import { formatInrCompact } from "@/lib/salesAnalyticsEngine";
import {
  computeInteriorDashboardMetrics,
} from "@/lib/interiorCrmEngine";
import {
  convertLeadToInteriorEnquiry,
  fetchInteriorDataset,
  type InteriorDataset,
} from "@/lib/interiorCrmService";
import { crmSupabase } from "@/integrations/supabase/crmClient";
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

export const CrmInteriorsPage: React.FC = () => {
  const { role } = useCrmAuth();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<InteriorTab>("dashboard");
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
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
    if (!q) return dataset.enquiries;
    return dataset.enquiries.filter((e) => {
      const cust = customerMap.get(e.customer_id);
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
  }, [dataset.enquiries, customerMap, searchQuery]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-white">Interior Design CRM</h1>
            <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-mono text-amber-300">
              ENV: {CRM_PROJECT_REF}
            </span>
            <span className="rounded-full border border-slate-700 bg-slate-800 px-2.5 py-0.5 text-[11px] text-slate-300">
              Role: {role ?? "staff"}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            End-to-end interior enquiries, site measurements, INR quotations, design revisions, 12-stage execution, procurement &amp; payments.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadData()}
            className="border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
          >
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            Refresh
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => void openConvertModal()}
            className="bg-amber-500 text-slate-950 hover:bg-amber-400"
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Convert Property Lead
          </Button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-800 bg-slate-900/80 p-1.5">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? "bg-amber-500 text-slate-950"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
        <Input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search customer, phone, property, style, or status..."
          className="border-slate-800 bg-slate-900 pl-9 text-xs text-slate-200"
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-slate-800 bg-slate-900 py-16 text-sm text-slate-400">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-amber-500" />
          Loading Interior CRM...
        </div>
      ) : activeTab === "dashboard" || activeTab === "reports" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {[
              { label: "Total Enquiries", val: metrics.totalEnquiries },
              { label: "New / Qualified", val: `${metrics.newEnquiries} / ${metrics.qualifiedEnquiries}` },
              { label: "Measurements Pending", val: metrics.measurementsPending },
              { label: "Quotations (Draft/Sent/Approved)", val: `${metrics.quotationsInProgress}/${metrics.quotationsSent}/${metrics.approvedQuotations}` },
              { label: "Active / Delayed / Done", val: `${metrics.activeProjects}/${metrics.delayedProjects}/${metrics.completedProjects}` },
              { label: "Total Quotation Value", val: formatInrCompact(metrics.totalQuotationValueInr) },
              { label: "Confirmed Project Value", val: formatInrCompact(metrics.confirmedProjectValueInr) },
              { label: "Amount Received", val: formatInrCompact(metrics.amountReceivedInr) },
              { label: "Outstanding Payments", val: formatInrCompact(metrics.outstandingPaymentsInr) },
              {
                label: "Project Profitability",
                val: metrics.projectProfitabilityPct !== null ? `${metrics.projectProfitabilityPct}%` : "Not Available",
              },
            ].map((kpi) => (
              <div key={kpi.label} className="rounded-xl border border-slate-800 bg-slate-900 p-3.5">
                <div className="text-[11px] font-medium text-slate-400">{kpi.label}</div>
                <div className="mt-1 text-lg font-bold text-white">{kpi.val}</div>
              </div>
            ))}
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 text-xs text-slate-400">
            <Building2 className="mr-1.5 inline h-4 w-4 text-amber-400" />
            Interior revenue is tracked separately from Phase 6 real-estate sales revenue. Quotation values are never counted as received payments.
          </div>
        </div>
      ) : activeTab === "enquiries" ? (
        <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900">
          {filteredEnquiries.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-400">
              No interior enquiries yet. Click &ldquo;Convert Property Lead&rdquo; to convert an existing buyer without duplicating customer data.
            </div>
          ) : (
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="border-b border-slate-800 bg-slate-950/60 text-[11px] uppercase text-slate-400">
                <tr>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Property</th>
                  <th className="px-4 py-3">Style</th>
                  <th className="px-4 py-3">Budget</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {filteredEnquiries.map((e) => {
                  const cust = customerMap.get(e.customer_id);
                  return (
                    <tr key={e.id} className="hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-medium text-white">
                        {cust?.full_name ?? "Customer"}
                        <div className="text-[11px] text-slate-400">{cust?.phone}</div>
                      </td>
                      <td className="px-4 py-3">{e.property_name ?? "—"}</td>
                      <td className="px-4 py-3 capitalize">{e.preferred_style}</td>
                      <td className="px-4 py-3">{e.budget_inr ? formatInrCompact(Number(e.budget_inr)) : "—"}</td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] text-amber-300">
                          {e.status}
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
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-8 text-center text-xs text-slate-400">
          <CheckCircle2 className="mx-auto mb-2 h-6 w-6 text-emerald-500" />
          <div className="font-medium text-slate-200 capitalize">{activeTab} Module Active</div>
          <p className="mt-1">
            Connected to staging tables for {activeTab}. Records: {
              activeTab === "measurements" ? dataset.measurements.length :
              activeTab === "quotations" ? dataset.quotations.length :
              activeTab === "proposals" ? dataset.proposals.length :
              activeTab === "projects" ? dataset.projects.length :
              activeTab === "procurement" ? dataset.procurement.length :
              dataset.payments.length
            }.
          </p>
        </div>
      )}

      {/* Convert Property Lead Dialog */}
      <Dialog open={convertOpen} onOpenChange={setConvertOpen}>
        <DialogContent className="border-slate-800 bg-slate-900 text-slate-100">
          <DialogHeader>
            <DialogTitle>Convert Property Lead to Interior Enquiry</DialogTitle>
            <DialogDescription className="text-slate-400">
              Links the existing buyer to a canonical customer profile without creating duplicate customer records.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2 text-xs">
            <div>
              <label className="mb-1 block text-slate-300">Property Lead</label>
              <select
                value={selectedLeadId}
                onChange={(e) => setSelectedLeadId(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-200"
              >
                {propertyLeads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.full_name || l.phone} ({l.phone}) {l.project_name ? `· ${l.project_name}` : ""}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Preferred Interior Style</label>
              <select
                value={convertStyle}
                onChange={(e) => setConvertStyle(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-200"
              >
                {["modern", "contemporary", "minimalist", "traditional", "luxury", "industrial", "scandinavian", "custom"].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Estimated Interior Budget (INR)</label>
              <Input
                type="number"
                value={convertBudget}
                onChange={(e) => setConvertBudget(e.target.value)}
                placeholder="e.g. 1500000"
                className="border-slate-700 bg-slate-950 text-slate-200"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConvertOpen(false)} className="border-slate-700 text-slate-300">
              Cancel
            </Button>
            <Button onClick={() => void handleConvertLead()} disabled={converting || !selectedLeadId} className="bg-amber-500 text-slate-950 hover:bg-amber-400">
              {converting ? "Converting..." : "Convert Lead"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
