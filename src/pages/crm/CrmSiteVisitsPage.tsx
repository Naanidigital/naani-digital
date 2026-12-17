import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Loader2,
  MapPin,
  MessageSquare,
  Phone,
  RefreshCw,
  UserCheck,
  XCircle,
} from "lucide-react";
import type { CrmLead, CrmProjectCatalogItem, CrmSiteVisit, InterestLevelAfterVisit, StaffProfile } from "@/types/crm";
import { crmLeadUrl, crmPropertyUrl, crmFollowUpUrl } from "@/lib/crmNavigation";
import { isArchivedLeadStatus } from "@/lib/crmCountsEngine";
import {
  cancelSiteVisit,
  completeSiteVisit,
  fetchFollowUpDashboardDataset,
  rescheduleSiteVisit,
} from "@/lib/crmFollowUpsService";
import {
  formatTelHref,
  formatWhatsAppHref,
  INTEREST_AFTER_VISIT_OPTIONS,
} from "@/components/crm/leads/leadConstants";
import { handleDirectWhatsAppAnchorClick } from "@/lib/whatsappPhone";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Link, useSearchParams } from "react-router-dom";

type SiteVisitTab = "scheduled" | "needs_scheduling" | "completed" | "cancelled";

export const CrmSiteVisitsPage: React.FC = () => {
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [leads, setLeads] = useState<CrmLead[]>([]);
  const [siteVisits, setSiteVisits] = useState<CrmSiteVisit[]>([]);
  const [staffDirectory, setStaffDirectory] = useState<StaffProfile[]>([]);
  const [projectsCatalog, setProjectsCatalog] = useState<CrmProjectCatalogItem[]>([]);

  const paramTab = searchParams.get("tab") as SiteVisitTab | null;
  const focusVisitId = searchParams.get("visitId");
  const focusLeadId = searchParams.get("leadId");
  const [activeTab, setActiveTab] = useState<SiteVisitTab>(
    paramTab && ["scheduled", "needs_scheduling", "completed", "cancelled"].includes(paramTab)
      ? paramTab
      : "scheduled"
  );

  const [reschedTarget, setReschedTarget] = useState<CrmSiteVisit | null>(null);
  const [reschedDate, setReschedDate] = useState("");
  const [reschedTime, setReschedTime] = useState("11:00");
  const [reschedNotes, setReschedNotes] = useState("");

  const [completeTarget, setCompleteTarget] = useState<CrmSiteVisit | null>(null);
  const [feedback, setFeedback] = useState("");
  const [interestAfter, setInterestAfter] = useState<InterestLevelAfterVisit>("high");
  const [nextFollowUp, setNextFollowUp] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const ds = await fetchFollowUpDashboardDataset();
      setLeads(ds.leads);
      setSiteVisits(ds.siteVisits);
      setStaffDirectory(ds.staffDirectory);
      setProjectsCatalog(ds.projectsCatalog || []);
    } catch (err) {
      toast({
        title: "Failed to load site visits",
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
    const nextTab = searchParams.get("tab") as SiteVisitTab | null;
    if (nextTab && ["scheduled", "needs_scheduling", "completed", "cancelled"].includes(nextTab)) {
      setActiveTab(nextTab);
    }
  }, [searchParams]);

  useEffect(() => {
    if (!focusVisitId || siteVisits.length === 0) return;
    const found = siteVisits.find((v) => v.id === focusVisitId);
    if (!found) return;
    if (found.status === "completed") setActiveTab("completed");
    else if (found.status === "cancelled" || found.status === "no_show" || found.status === "rescheduled") {
      setActiveTab("cancelled");
    } else {
      setActiveTab("scheduled");
    }
  }, [focusVisitId, siteVisits]);

  const handleSelectTab = (next: SiteVisitTab) => {
    setActiveTab(next);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("tab", next);
    setSearchParams(nextParams, { replace: true });
  };

  const activeLeads = useMemo(
    () => leads.filter((l) => !isArchivedLeadStatus(l.status)),
    [leads]
  );
  const activeLeadIdSet = useMemo(() => new Set(activeLeads.map((l) => l.id)), [activeLeads]);
  const leadMap = useMemo(() => new Map(leads.map((l) => [l.id, l])), [leads]);
  const staffMap = useMemo(() => new Map(staffDirectory.map((s) => [s.user_id, s])), [staffDirectory]);

  const scheduled = useMemo(
    () => siteVisits.filter((v) => activeLeadIdSet.has(v.lead_id) && (v.status === "scheduled" || v.status === "confirmed")),
    [siteVisits, activeLeadIdSet]
  );
  const needsScheduling = useMemo(() => {
    const visitLeadIds = new Set(
      siteVisits
        .filter((v) => activeLeadIdSet.has(v.lead_id) && v.status !== "cancelled" && v.status !== "no_show")
        .map((v) => v.lead_id)
    );
    return activeLeads.filter(
      (l) => (l.status === "qualified" || l.status === "site_visit_scheduled") && !visitLeadIds.has(l.id)
    );
  }, [activeLeads, siteVisits, activeLeadIdSet]);
  const completed = useMemo(
    () => siteVisits.filter((v) => activeLeadIdSet.has(v.lead_id) && v.status === "completed"),
    [siteVisits, activeLeadIdSet]
  );
  const cancelled = useMemo(
    () =>
      siteVisits.filter(
        (v) =>
          activeLeadIdSet.has(v.lead_id) &&
          (v.status === "cancelled" || v.status === "no_show" || v.status === "rescheduled")
      ),
    [siteVisits, activeLeadIdSet]
  );

  const handleReschedule = async () => {
    if (!reschedTarget || !reschedDate) return;
    setBusyId(reschedTarget.id);
    try {
      await rescheduleSiteVisit(reschedTarget.id, reschedDate, reschedTime, undefined, reschedNotes || undefined);
      toast({ title: "Site visit rescheduled" });
      setReschedTarget(null);
      await loadData();
    } catch (err) {
      toast({ title: "Reschedule failed", description: err instanceof Error ? err.message : "Error", variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  };

  const handleComplete = async () => {
    if (!completeTarget || !feedback.trim()) return;
    setBusyId(completeTarget.id);
    try {
      await completeSiteVisit(completeTarget, {
        customer_attended: true,
        customer_feedback: feedback.trim(),
        interest_level_after: interestAfter,
        next_follow_up_at: nextFollowUp ? new Date(nextFollowUp).toISOString() : null,
      });
      toast({ title: "Site visit completed", description: "Feedback recorded in timeline." });
      setCompleteTarget(null);
      setFeedback("");
      setNextFollowUp("");
      await loadData();
    } catch (err) {
      toast({ title: "Completion failed", description: err instanceof Error ? err.message : "Error", variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (id: string) => {
    setBusyId(id);
    try {
      await cancelSiteVisit(id, "Cancelled from Site Visits view");
      toast({ title: "Site visit cancelled" });
      await loadData();
    } catch (err) {
      toast({ title: "Cancel failed", description: err instanceof Error ? err.message : "Error", variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  };

  const activeVisits = activeTab === "scheduled" ? scheduled : activeTab === "completed" ? completed : cancelled;

  return (
    <div className="w-full min-w-0 max-w-7xl mx-auto space-y-4 sm:space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">Site Visits</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">Scheduled property visits, feedback &amp; appointment status</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => void loadData()} className="bg-white border-slate-200 text-slate-700">
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Link to="/crm/follow-ups?tab=visits">
            <Button size="sm" className="bg-[#0F172A] hover:bg-slate-800 text-white">
              Schedule Visit
            </Button>
          </Link>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex overflow-x-auto sm:flex-wrap gap-1.5 bg-white border border-slate-200 rounded-xl p-1.5 scrollbar-none">
        {[
          { id: "scheduled", label: `Scheduled (${scheduled.length})` },
          { id: "needs_scheduling", label: `Needs Scheduling (${needsScheduling.length})` },
          { id: "completed", label: `Completed (${completed.length})` },
          { id: "cancelled", label: `Cancelled / Other (${cancelled.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => handleSelectTab(t.id as SiteVisitTab)}
            className={`shrink-0 px-3 py-2 sm:py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              activeTab === t.id ? "bg-[#0F172A] text-white" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl py-16 text-center text-slate-500 text-sm">
          <Loader2 className="w-6 h-6 animate-spin text-[#0F172A] mx-auto mb-2" />
          Loading site visits...
        </div>
      ) : activeTab === "needs_scheduling" ? (
        needsScheduling.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
            All qualified buyers already have scheduled or completed site visits.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {needsScheduling.map((l) => (
              <div
                key={l.id}
                className={`bg-white border rounded-xl p-4 space-y-3 ${
                  focusLeadId === l.id ? "border-amber-500 ring-2 ring-amber-400/50" : "border-slate-200"
                }`}
              >
                <div>
                  <Link
                    to={crmLeadUrl(l.id)}
                    className="font-semibold text-sm text-slate-900 hover:text-amber-700 hover:underline block"
                  >
                    {l.full_name || l.phone}
                  </Link>
                  <div className="text-xs font-mono text-slate-500">{l.phone}</div>
                  {l.project_name ? (
                    <Link
                      to={crmPropertyUrl({
                        id: l.project_id,
                        slug: projectsCatalog.find(
                          (p) =>
                            p.id === l.project_id ||
                            p.name.toLowerCase() === l.project_name?.toLowerCase()
                        )?.slug,
                        name: l.project_name,
                      })}
                      className="text-xs text-amber-700 hover:underline mt-1 inline-block font-medium"
                    >
                      {l.project_name}
                    </Link>
                  ) : (
                    <div className="text-xs text-slate-600 mt-1">{l.preferred_location || "Interested Buyer"}</div>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                  <a href={formatTelHref(l.phone)} data-lead-gate-skip="true" className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1">
                    <Phone className="w-3 h-3" /> Call
                  </a>
                  <a
                    href={formatWhatsAppHref(l.phone, l.normalized_phone)}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-lead-gate-skip="true"
                    onClick={(e) =>
                      handleDirectWhatsAppAnchorClick(e, l.phone, l.normalized_phone, (reason) =>
                        toast({ title: "Cannot open WhatsApp", description: reason, variant: "destructive" })
                      )
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-xs font-medium text-emerald-700 hover:bg-emerald-100 inline-flex items-center gap-1"
                  >
                    <MessageSquare className="w-3 h-3" /> WhatsApp
                  </a>
                  <Link
                    to={crmFollowUpUrl({ tab: "visits", leadId: l.id })}
                    className="ml-auto px-3 py-1.5 rounded-lg bg-[#0F172A] text-white text-xs font-medium hover:bg-slate-800"
                  >
                    Schedule Visit
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )
      ) : activeVisits.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
          No site visits in this section.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {activeVisits.map((sv) => {
            const lead = leadMap.get(sv.lead_id);
            const staff = sv.assigned_to ? staffMap.get(sv.assigned_to) : null;
            const catalogProject = projectsCatalog.find(
              (p) =>
                p.id === sv.project_id ||
                (sv.project_name && p.name.toLowerCase() === sv.project_name.toLowerCase())
            );
            const isHighlighted =
              (focusVisitId && sv.id === focusVisitId) ||
              (focusLeadId && sv.lead_id === focusLeadId);
            return (
              <div
                key={sv.id}
                className={`bg-white border rounded-xl p-4 flex flex-col justify-between gap-3 transition-shadow ${
                  isHighlighted ? "border-amber-500 ring-2 ring-amber-400/50 shadow-sm" : "border-slate-200"
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link
                        to={crmLeadUrl(sv.lead_id)}
                        className="font-semibold text-sm text-slate-900 hover:text-amber-700 hover:underline block"
                      >
                        {lead?.full_name || lead?.phone || "Customer"}
                      </Link>
                      <div className="text-xs font-mono text-slate-500">{lead?.phone || "—"}</div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-blue-50 text-blue-700 border border-blue-200">
                      {sv.status}
                    </span>
                  </div>
                  <div className="text-xs text-slate-700 font-medium flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    {sv.project_name || sv.project_id ? (
                      <Link
                        to={crmPropertyUrl({
                          id: sv.project_id || catalogProject?.id,
                          slug: catalogProject?.slug,
                          name: sv.project_name || catalogProject?.name,
                        })}
                        className="hover:text-amber-700 hover:underline truncate"
                      >
                        {sv.project_name || catalogProject?.name || "View Project"}
                      </Link>
                    ) : (
                      <span>Project TBD</span>
                    )}
                  </div>
                  <div className="text-xs text-slate-600 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    {sv.visit_date} at {sv.visit_time}
                  </div>
                  <div className="text-xs text-slate-500 flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                    {staff ? staff.full_name : "Unassigned"}
                  </div>
                  {sv.customer_feedback && (
                    <div className="text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-lg p-2">
                      {sv.customer_feedback}
                    </div>
                  )}
                </div>

                <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
                  {lead && (
                    <>
                      <a href={formatTelHref(lead.phone)} data-lead-gate-skip="true" className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1">
                        <Phone className="w-3 h-3" /> Call
                      </a>
                      <a
                        href={formatWhatsAppHref(lead.phone, lead.normalized_phone)}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-lead-gate-skip="true"
                        onClick={(e) =>
                          handleDirectWhatsAppAnchorClick(e, lead.phone, lead.normalized_phone, (reason) =>
                            toast({ title: "Cannot open WhatsApp", description: reason, variant: "destructive" })
                          )
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-xs text-emerald-700 hover:bg-emerald-100 inline-flex items-center gap-1"
                      >
                        <MessageSquare className="w-3 h-3" /> WhatsApp
                      </a>
                    </>
                  )}
                  {(sv.status === "scheduled" || sv.status === "confirmed") && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyId === sv.id}
                        onClick={() => {
                          setReschedTarget(sv);
                          setReschedDate(sv.visit_date);
                          setReschedTime(sv.visit_time);
                        }}
                        className="h-7 px-2 text-xs bg-white border-slate-200 text-slate-700"
                      >
                        Reschedule
                      </Button>
                      <Button
                        size="sm"
                        disabled={busyId === sv.id}
                        onClick={() => setCompleteTarget(sv)}
                        className="h-7 px-2.5 text-xs bg-[#0F172A] text-white"
                      >
                        <CheckCircle2 className="w-3 h-3 mr-1" /> Complete
                      </Button>
                      <button
                        type="button"
                        disabled={busyId === sv.id}
                        onClick={() => void handleCancel(sv.id)}
                        className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 ml-auto"
                        title="Cancel visit"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Reschedule Dialog */}
      <Dialog open={Boolean(reschedTarget)} onOpenChange={(o) => !o && setReschedTarget(null)}>
        <DialogContent className="bg-white border-slate-200 text-slate-900">
          <DialogHeader>
            <DialogTitle>Reschedule Site Visit</DialogTitle>
            <DialogDescription className="text-slate-500">
              Creates a new visit record while preserving historical appointment records.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 py-2 text-xs">
            <div>
              <label className="block mb-1 font-medium text-slate-700">Visit Date</label>
              <Input type="date" value={reschedDate} onChange={(e) => setReschedDate(e.target.value)} className="h-11 sm:h-9 bg-slate-50 border-slate-200 text-slate-900 text-base sm:text-xs" />
            </div>
            <div>
              <label className="block mb-1 font-medium text-slate-700">Visit Time</label>
              <Input type="time" value={reschedTime} onChange={(e) => setReschedTime(e.target.value)} className="h-11 sm:h-9 bg-slate-50 border-slate-200 text-slate-900 text-base sm:text-xs" />
            </div>
            <div className="sm:col-span-2">
              <label className="block mb-1 font-medium text-slate-700">Notes</label>
              <Textarea value={reschedNotes} onChange={(e) => setReschedNotes(e.target.value)} placeholder="Reason for rescheduling" className="bg-slate-50 border-slate-200 text-slate-900 text-base sm:text-xs" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReschedTarget(null)} className="bg-white border-slate-300 text-slate-700 hover:bg-slate-50 hover:text-slate-900">Cancel</Button>
            <Button onClick={() => void handleReschedule()} className="bg-[#0F172A] hover:bg-slate-800 text-white">Save Reschedule</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Complete Visit Dialog */}
      <Dialog open={Boolean(completeTarget)} onOpenChange={(o) => !o && setCompleteTarget(null)}>
        <DialogContent className="bg-white border-slate-200 text-slate-900">
          <DialogHeader>
            <DialogTitle>Complete Site Visit &amp; Record Feedback</DialogTitle>
            <DialogDescription className="text-slate-500">
              Feedback is logged to the customer&apos;s append-only activity timeline.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2 text-xs">
            <div>
              <label className="block mb-1 font-medium text-slate-700">Customer Feedback</label>
              <Textarea value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="Buyer reaction, unit preference, pricing notes..." className="bg-slate-50 border-slate-200 text-slate-900 text-base sm:text-xs" />
            </div>
            <div>
              <label className="block mb-1 font-medium text-slate-700">Interest Level After Visit</label>
              <select
                value={interestAfter}
                onChange={(e) => setInterestAfter(e.target.value as InterestLevelAfterVisit)}
                className="w-full h-11 sm:h-9 bg-slate-50 border border-slate-200 text-slate-900 rounded-md px-2 text-base sm:text-xs"
              >
                {INTEREST_AFTER_VISIT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block mb-1 font-medium text-slate-700">Next Follow-Up Date/Time (Optional)</label>
              <Input type="datetime-local" value={nextFollowUp} onChange={(e) => setNextFollowUp(e.target.value)} className="h-11 sm:h-9 bg-slate-50 border-slate-200 text-slate-900 text-base sm:text-xs" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCompleteTarget(null)} className="bg-white border-slate-300 text-slate-700 hover:bg-slate-50 hover:text-slate-900">Cancel</Button>
            <Button disabled={!feedback.trim()} onClick={() => void handleComplete()} className="bg-[#0F172A] hover:bg-slate-800 text-white">Mark Completed</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
