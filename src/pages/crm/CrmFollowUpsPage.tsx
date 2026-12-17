import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { crmPropertyUrl } from "@/lib/crmNavigation";
import { computeSharedCrmCounts, isArchivedLeadStatus } from "@/lib/crmCountsEngine";
import type {
  CrmFollowUp,
  CrmLead,
  CrmProjectCatalogItem,
  CrmSiteVisit,
  FollowUpPriority,
  FollowUpStatus,
  FollowUpType,
  InterestLevelAfterVisit,
  SiteVisitStatus,
  StaffProfile,
} from "@/types/crm";
import { useCrmAuth } from "@/contexts/CrmAuthContext";
import { useToast } from "@/hooks/use-toast";
import {
  cancelFollowUp,
  cancelSiteVisit,
  completeFollowUp,
  completeSiteVisit,
  confirmSiteVisit,
  createFollowUp,
  createSiteVisit,
  fetchFollowUpDashboardDataset,
  markSiteVisitNoShow,
  rescheduleFollowUp,
  rescheduleSiteVisit,
  resolveIntelligenceAlert,
} from "@/lib/crmFollowUpsService";
import {
  classifyFollowUpBucket,
  evaluateCrmIntelligenceAlerts,
  getIstDateString,
} from "@/lib/followUpIntelligence";
import {
  FOLLOW_UP_PRIORITY_OPTIONS,
  FOLLOW_UP_STATUS_OPTIONS,
  FOLLOW_UP_TYPE_OPTIONS,
  INTEREST_AFTER_VISIT_OPTIONS,
  SITE_VISIT_STATUS_OPTIONS,
  formatDisplayDateTime,
  formatTelHref,
  formatWhatsAppHref,
} from "@/components/crm/leads/leadConstants";
import { LeadDetailSheet } from "@/components/crm/leads/LeadDetailSheet";
import { handleDirectWhatsAppAnchorClick } from "@/lib/whatsappPhone";
import { FollowUpAutomationPanel } from "@/components/crm/followups/FollowUpAutomationPanel";
import type { AutomationRuleRow } from "@/lib/followUpAutomationEngine";
import { fetchFollowUpAutomationRules } from "@/lib/followUpAutomationService";
import { LeadFormDialog } from "@/components/crm/leads/LeadFormDialog";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertTriangle,
  CalendarCheck,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  Loader2,
  MapPin,
  MessageSquare,
  Phone,
  Plus,
  RefreshCw,
  Search,
  UserCheck,
  UserX,
  X,
} from "lucide-react";

type DashboardTab =
  | "today"
  | "overdue"
  | "upcoming"
  | "completed"
  | "rescheduled"
  | "visits"
  | "alerts"
  | "all";

export const CrmFollowUpsPage: React.FC = () => {
  const { user, canAssignLeads, role } = useCrmAuth();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [loading, setLoading] = useState(true);
  const [leads, setLeads] = useState<CrmLead[]>([]);
  const [followUps, setFollowUps] = useState<CrmFollowUp[]>([]);
  const [siteVisits, setSiteVisits] = useState<CrmSiteVisit[]>([]);
  const [alertStates, setAlertStates] = useState<
    Awaited<ReturnType<typeof fetchFollowUpDashboardDataset>>["alertStates"]
  >([]);
  const [staffDirectory, setStaffDirectory] = useState<StaffProfile[]>([]);
  const [projectsCatalog, setProjectsCatalog] = useState<CrmProjectCatalogItem[]>([]);

  const paramTab = searchParams.get("tab") as DashboardTab | null;
  const focusLeadId = searchParams.get("leadId");
  const focusFollowUpId = searchParams.get("followUpId");
  const focusVisitId = searchParams.get("visitId");

  const [activeTab, setActiveTab] = useState<DashboardTab>(
    paramTab && ["today", "overdue", "upcoming", "completed", "rescheduled", "visits", "alerts", "all"].includes(paramTab)
      ? paramTab
      : "today"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<FollowUpPriority | "all">("all");
  const [ownerFilter, setOwnerFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [busyId, setBusyId] = useState<string | null>(null);

  // Detail & Edit drawer state
  const [selectedLead, setSelectedLead] = useState<CrmLead | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [editLead, setEditLead] = useState<CrmLead | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  // Schedule Follow-Up Modal
  const [createFuOpen, setCreateFuOpen] = useState(false);
  const [fuLeadId, setFuLeadId] = useState("");
  const [fuType, setFuType] = useState<FollowUpType>("call");
  const [fuPriority, setFuPriority] = useState<FollowUpPriority>("medium");
  const [fuDateTime, setFuDateTime] = useState("");
  const [fuPurpose, setFuPurpose] = useState("");
  const [fuNotes, setFuNotes] = useState("");
  const [fuAssignee, setFuAssignee] = useState("");

  // Reschedule Follow-Up Modal
  const [reschedFuTarget, setReschedFuTarget] = useState<CrmFollowUp | null>(null);
  const [reschedFuDateTime, setReschedFuDateTime] = useState("");
  const [reschedFuNotes, setReschedFuNotes] = useState("");

  // Schedule Site Visit Modal
  const [createVisitOpen, setCreateVisitOpen] = useState(false);
  const [svLeadId, setSvLeadId] = useState("");
  const [svProjectId, setSvProjectId] = useState("");
  const [svProjectName, setSvProjectName] = useState("");
  const [svDate, setSvDate] = useState("");
  const [svTime, setSvTime] = useState("11:00");
  const [svMeetingPoint, setSvMeetingPoint] = useState("");
  const [svNotes, setSvNotes] = useState("");
  const [svAssignee, setSvAssignee] = useState("");

  // Complete Site Visit Modal
  const [completeVisitTarget, setCompleteVisitTarget] = useState<CrmSiteVisit | null>(null);
  const [svFeedback, setSvFeedback] = useState("");
  const [svInterestAfter, setSvInterestAfter] = useState<InterestLevelAfterVisit>("high");
  const [svNextAction, setSvNextAction] = useState("");
  const [svNextFollowUp, setSvNextFollowUp] = useState("");

  // Reschedule Site Visit Modal
  const [reschedVisitTarget, setReschedVisitTarget] = useState<CrmSiteVisit | null>(null);
  const [reschedVisitDate, setReschedVisitDate] = useState("");
  const [reschedVisitTime, setReschedVisitTime] = useState("11:00");
  const [reschedVisitNotes, setReschedVisitNotes] = useState("");
  const [automationRules, setAutomationRules] = useState<AutomationRuleRow[]>([]);

  const loadDataset = useCallback(async () => {
    setLoading(true);
    try {
      const [ds, rulesData] = await Promise.all([
        fetchFollowUpDashboardDataset(),
        fetchFollowUpAutomationRules().catch(() => [] as AutomationRuleRow[]),
      ]);
      setLeads(ds.leads);
      setFollowUps(ds.followUps);
      setSiteVisits(ds.siteVisits);
      setAlertStates(ds.alertStates);
      setStaffDirectory(ds.staffDirectory);
      setProjectsCatalog(ds.projectsCatalog);
      setAutomationRules(rulesData);
    } catch (err: unknown) {
      toast({
        title: "Failed to load follow-up dashboard",
        description: err instanceof Error ? err.message : "Could not query CRM follow-ups.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadDataset();
  }, [loadDataset]);

  useEffect(() => {
    const nextTab = searchParams.get("tab") as DashboardTab | null;
    if (
      nextTab &&
      ["today", "overdue", "upcoming", "completed", "rescheduled", "visits", "alerts", "all"].includes(
        nextTab
      )
    ) {
      setActiveTab(nextTab);
    }
  }, [searchParams]);

  useEffect(() => {
    if (focusVisitId && !paramTab) {
      setActiveTab("visits");
    } else if (focusFollowUpId && followUps.length > 0 && !paramTab) {
      const target = followUps.find((f) => f.id === focusFollowUpId);
      if (target) {
        const b = classifyFollowUpBucket(target);
        if (b === "overdue" || b === "today" || b === "upcoming" || b === "completed" || b === "rescheduled") {
          setActiveTab(b);
        } else {
          setActiveTab("all");
        }
      }
    }
  }, [focusVisitId, focusFollowUpId, followUps, paramTab]);

  useEffect(() => {
    if (!focusLeadId || leads.length === 0) return;
    const targetLead = leads.find((l) => l.id === focusLeadId);
    if (targetLead) {
      setSelectedLead(targetLead);
      setDetailOpen(true);
    }
  }, [focusLeadId, leads]);

  const handleSelectTab = (tabId: DashboardTab) => {
    setActiveTab(tabId);
    setStatusFilter("all");
    const next = new URLSearchParams(searchParams);
    next.set("tab", tabId);
    setSearchParams(next, { replace: true });
  };

  const leadMap = useMemo(() => new Map(leads.map((l) => [l.id, l])), [leads]);
  const activeLeads = useMemo(
    () => leads.filter((l) => !isArchivedLeadStatus(l.status)),
    [leads]
  );
  const activeLeadIdSet = useMemo(() => new Set(activeLeads.map((l) => l.id)), [activeLeads]);
  const activeFollowUps = useMemo(
    () => followUps.filter((f) => activeLeadIdSet.has(f.lead_id)),
    [followUps, activeLeadIdSet]
  );
  const activeSiteVisits = useMemo(
    () => siteVisits.filter((v) => activeLeadIdSet.has(v.lead_id)),
    [siteVisits, activeLeadIdSet]
  );
  const leadsAwaitingVisit = useMemo(() => {
    const visitLeadIds = new Set(
      activeSiteVisits
        .filter((v) => v.status !== "cancelled" && v.status !== "no_show")
        .map((v) => v.lead_id)
    );
    return activeLeads.filter(
      (l) => (l.status === "qualified" || l.status === "site_visit_scheduled") && !visitLeadIds.has(l.id)
    );
  }, [activeLeads, activeSiteVisits]);
  const staffMap = useMemo(
    () => new Map(staffDirectory.map((s) => [s.user_id, s])),
    [staffDirectory]
  );
  const activeStaff = useMemo(
    () => staffDirectory.filter((s) => s.is_active),
    [staffDirectory]
  );
  const defaultOwnerId = useMemo(() => {
    const def = staffDirectory.find((s) => s.is_active && s.is_default_owner);
    return def?.user_id ?? (role === "admin" ? user?.id ?? null : null);
  }, [staffDirectory, role, user]);

  // Rule-based Intelligence Alerts (active leads only)
  const alerts = useMemo(
    () =>
      evaluateCrmIntelligenceAlerts({
        leads: activeLeads,
        followUps: activeFollowUps,
        siteVisits: activeSiteVisits,
        alertStates,
      }),
    [activeLeads, activeFollowUps, activeSiteVisits, alertStates]
  );

  // KPI Counts (synced with Dashboard & Site Visits via computeSharedCrmCounts)
  const kpiCounts = useMemo(() => {
    const shared = computeSharedCrmCounts({
      leads: activeLeads,
      followUps: activeFollowUps,
      siteVisits: activeSiteVisits,
    });

    return {
      today: shared.dueTodayFollowUpsCount,
      overdue: shared.overdueFollowUpsCount,
      upcoming: shared.upcomingFollowUpsCount,
      completed: shared.completedFollowUpsCount,
      rescheduled: shared.rescheduledFollowUpsCount,
      visits: shared.scheduledSiteVisitsCount,
      allVisitsCount: activeSiteVisits.length,
      awaitingVisitCount: shared.leadsAwaitingVisitSchedulingCount,
      openVisits: shared.scheduledSiteVisitsCount,
      alerts: alerts.length,
      allFollowUps: activeFollowUps.length,
    };
  }, [activeLeads, activeFollowUps, activeSiteVisits, alerts]);

  // Owner-wise Workload
  const ownerWorkload = useMemo(() => {
    const now = new Date();
    const map = new Map<
      string,
      { userId: string; name: string; today: number; overdue: number; upcoming: number; visits: number }
    >();

    const ensure = (uid: string | null) => {
      const key = uid || "unassigned";
      if (!map.has(key)) {
        const profile = uid ? staffMap.get(uid) : null;
        map.set(key, {
          userId: key,
          name: profile ? profile.full_name : uid ? "Staff" : "Unassigned",
          today: 0,
          overdue: 0,
          upcoming: 0,
          visits: 0,
        });
      }
      return map.get(key)!;
    };

    for (const fu of activeFollowUps) {
      if (fu.status !== "pending") continue;
      const bucket = classifyFollowUpBucket(fu, now);
      const entry = ensure(fu.assigned_to);
      if (bucket === "today") entry.today++;
      else if (bucket === "overdue") entry.overdue++;
      else if (bucket === "upcoming") entry.upcoming++;
    }

    for (const sv of activeSiteVisits) {
      if (sv.status !== "scheduled" && sv.status !== "confirmed") continue;
      const entry = ensure(sv.assigned_to);
      entry.visits++;
    }

    return Array.from(map.values()).sort(
      (a, b) => b.overdue + b.today - (a.overdue + a.today)
    );
  }, [activeFollowUps, activeSiteVisits, staffMap]);

  // Filtered Follow-Ups for active tab
  const filteredFollowUps = useMemo(() => {
    const now = new Date();
    const q = searchQuery.trim().toLowerCase();

    return activeFollowUps.filter((fu) => {
      const bucket = classifyFollowUpBucket(fu, now);
      if (activeTab === "today" && bucket !== "today") return false;
      if (activeTab === "overdue" && bucket !== "overdue") return false;
      if (activeTab === "upcoming" && bucket !== "upcoming") return false;
      if (activeTab === "completed" && bucket !== "completed") return false;
      if (activeTab === "rescheduled" && bucket !== "rescheduled") return false;

      if (priorityFilter !== "all" && fu.priority !== priorityFilter) return false;
      if (ownerFilter !== "all") {
        if (ownerFilter === "unassigned" ? fu.assigned_to !== null : fu.assigned_to !== ownerFilter) {
          return false;
        }
      }
      if (statusFilter !== "all" && fu.status !== (statusFilter as FollowUpStatus)) return false;

      const fuIstDate = getIstDateString(new Date(fu.scheduled_at));
      if (dateFrom && fuIstDate < dateFrom) return false;
      if (dateTo && fuIstDate > dateTo) return false;

      if (q) {
        const lead = leadMap.get(fu.lead_id);
        const hay = [
          lead?.full_name,
          lead?.phone,
          lead?.email,
          lead?.project_name,
          fu.purpose,
          fu.notes,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [
    activeFollowUps,
    activeTab,
    priorityFilter,
    ownerFilter,
    statusFilter,
    dateFrom,
    dateTo,
    searchQuery,
    leadMap,
  ]);

  // Filtered Site Visits
  const filteredVisits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeSiteVisits.filter((sv) => {
      if (ownerFilter !== "all") {
        if (ownerFilter === "unassigned" ? sv.assigned_to !== null : sv.assigned_to !== ownerFilter) {
          return false;
        }
      }
      if (statusFilter !== "all" && sv.status !== (statusFilter as SiteVisitStatus)) return false;
      if (dateFrom && sv.visit_date < dateFrom) return false;
      if (dateTo && sv.visit_date > dateTo) return false;

      if (q) {
        const lead = leadMap.get(sv.lead_id);
        const hay = [
          lead?.full_name,
          lead?.phone,
          sv.project_name,
          sv.meeting_point,
          sv.customer_feedback,
          sv.next_action,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [activeSiteVisits, ownerFilter, statusFilter, dateFrom, dateTo, searchQuery, leadMap]);

  // Filtered Alerts
  const filteredAlerts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return alerts.filter((a) => {
      const lead = leadMap.get(a.leadId);
      if (ownerFilter !== "all") {
        if (
          ownerFilter === "unassigned"
            ? lead?.assigned_to !== null
            : lead?.assigned_to !== ownerFilter
        ) {
          return false;
        }
      }
      if (q) {
        const hay = [lead?.full_name, lead?.phone, a.title, a.description]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [alerts, ownerFilter, searchQuery, leadMap]);

  const openLeadDrawer = (leadId: string) => {
    const found = leadMap.get(leadId);
    if (found) {
      setSelectedLead(found);
      setDetailOpen(true);
    }
  };

  const resetFilters = () => {
    setSearchQuery("");
    setDateFrom("");
    setDateTo("");
    setPriorityFilter("all");
    setOwnerFilter("all");
    setStatusFilter("all");
  };

  const handleCreateFollowUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fuLeadId || !fuDateTime || !fuPurpose.trim()) return;
    setBusyId("create-fu-modal");
    try {
      await createFollowUp({
        lead_id: fuLeadId,
        assigned_to: fuAssignee || leadMap.get(fuLeadId)?.assigned_to || defaultOwnerId,
        scheduled_at: new Date(fuDateTime).toISOString(),
        follow_up_type: fuType,
        priority: fuPriority,
        purpose: fuPurpose,
        notes: fuNotes,
      });
      setCreateFuOpen(false);
      setFuLeadId("");
      setFuDateTime("");
      setFuPurpose("");
      setFuNotes("");
      toast({ title: "Follow-up scheduled" });
      await loadDataset();
    } catch (err: unknown) {
      toast({
        title: "Failed to schedule follow-up",
        description: err instanceof Error ? err.message : "Error creating follow-up",
        variant: "destructive",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleRescheduleFuSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reschedFuTarget || !reschedFuDateTime) return;
    setBusyId(reschedFuTarget.id);
    try {
      await rescheduleFollowUp(
        reschedFuTarget.id,
        new Date(reschedFuDateTime).toISOString(),
        reschedFuNotes
      );
      setReschedFuTarget(null);
      setReschedFuDateTime("");
      setReschedFuNotes("");
      toast({ title: "Follow-up rescheduled" });
      await loadDataset();
    } catch (err: unknown) {
      toast({
        title: "Reschedule failed",
        description: err instanceof Error ? err.message : "Unable to reschedule",
        variant: "destructive",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateVisitSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!svLeadId || !svDate || !svTime) return;
    setBusyId("create-visit-modal");
    try {
      await createSiteVisit({
        lead_id: svLeadId,
        project_id: svProjectId || null,
        project_name: svProjectName || null,
        visit_date: svDate,
        visit_time: svTime,
        assigned_to: svAssignee || leadMap.get(svLeadId)?.assigned_to || defaultOwnerId,
        meeting_point: svMeetingPoint,
        notes: svNotes,
      });
      setCreateVisitOpen(false);
      setSvLeadId("");
      setSvProjectId("");
      setSvProjectName("");
      setSvDate("");
      setSvMeetingPoint("");
      setSvNotes("");
      toast({ title: "Site visit scheduled" });
      await loadDataset();
    } catch (err: unknown) {
      toast({
        title: "Failed to schedule site visit",
        description: err instanceof Error ? err.message : "Error scheduling site visit",
        variant: "destructive",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleCompleteVisitSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completeVisitTarget) return;
    setBusyId(completeVisitTarget.id);
    try {
      await completeSiteVisit(completeVisitTarget, {
        customer_attended: true,
        customer_feedback: svFeedback,
        interest_level_after: svInterestAfter,
        next_action: svNextAction,
        next_follow_up_at: svNextFollowUp ? new Date(svNextFollowUp).toISOString() : null,
      });
      setCompleteVisitTarget(null);
      setSvFeedback("");
      setSvNextAction("");
      setSvNextFollowUp("");
      toast({ title: "Site visit completed" });
      await loadDataset();
    } catch (err: unknown) {
      toast({
        title: "Failed to complete visit",
        description: err instanceof Error ? err.message : "Error updating site visit",
        variant: "destructive",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleRescheduleVisitSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reschedVisitTarget || !reschedVisitDate || !reschedVisitTime) return;
    setBusyId(reschedVisitTarget.id);
    try {
      await rescheduleSiteVisit(
        reschedVisitTarget.id,
        reschedVisitDate,
        reschedVisitTime,
        undefined,
        reschedVisitNotes
      );
      setReschedVisitTarget(null);
      setReschedVisitDate("");
      setReschedVisitNotes("");
      toast({ title: "Site visit rescheduled" });
      await loadDataset();
    } catch (err: unknown) {
      toast({
        title: "Reschedule visit failed",
        description: err instanceof Error ? err.message : "Error rescheduling site visit",
        variant: "destructive",
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="p-0 sm:p-2 lg:p-4 max-w-7xl mx-auto min-w-0 space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#172033] flex items-center gap-2.5">
            <CalendarCheck className="w-6 h-6 text-amber-500" />
            Follow-Up Intelligence & Site Visits
          </h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            Track scheduled callbacks, overdue queues, site visit feedback, and rule-based action reminders.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadDataset()}
            className="border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-100"
          >
            <RefreshCw className={`w-4 h-4 mr-1.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCreateVisitOpen(true)}
            className="border-[#E2E8F0] bg-white text-[#172033] hover:bg-slate-100"
          >
            <MapPin className="w-4 h-4 mr-1.5 text-amber-700" />
            Schedule Site Visit
          </Button>
          <Button
            size="sm"
            onClick={() => setCreateFuOpen(true)}
            className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Schedule Follow-Up
          </Button>
        </div>
      </div>

      {/* Clickable KPI Cards (Link Directly to Filtered Lists) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {(
          [
            { id: "today", label: "Today", count: kpiCounts.today, tone: "text-amber-700 border-amber-200" },
            {
              id: "overdue",
              label: "Overdue",
              count: kpiCounts.overdue,
              tone: kpiCounts.overdue > 0 ? "text-red-600 border-red-200 bg-red-50" : "text-slate-700 border-[#E2E8F0]",
            },
            { id: "upcoming", label: "Upcoming", count: kpiCounts.upcoming, tone: "text-blue-700 border-[#E2E8F0]" },
            { id: "completed", label: "Completed", count: kpiCounts.completed, tone: "text-emerald-700 border-[#E2E8F0]" },
            { id: "rescheduled", label: "Rescheduled", count: kpiCounts.rescheduled, tone: "text-purple-700 border-[#E2E8F0]" },
            { id: "visits", label: "Site Visits", count: kpiCounts.visits, tone: "text-cyan-700 border-[#E2E8F0]" },
            {
              id: "alerts",
              label: "Active Alerts",
              count: kpiCounts.alerts,
              tone: kpiCounts.alerts > 0 ? "text-amber-800 border-amber-200 bg-amber-50" : "text-slate-700 border-[#E2E8F0]",
            },
          ] as const
        ).map((kpi) => {
          const isSelected = activeTab === kpi.id;
          return (
            <button
              key={kpi.id}
              type="button"
              onClick={() => handleSelectTab(kpi.id)}
              className={`text-left p-3.5 rounded-xl border transition-all bg-white hover:bg-slate-100 ${kpi.tone} ${
                isSelected ? "ring-2 ring-amber-500/60" : ""
              }`}
            >
              <div className="text-[11px] uppercase tracking-wider text-[#64748B] font-semibold">
                {kpi.label}
              </div>
              <div className="text-2xl font-bold mt-1">{kpi.count}</div>
            </button>
          );
        })}
      </div>

      {/* Owner-Wise Follow-Up Workload */}
      {ownerWorkload.length > 0 && (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] mb-2.5 flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-amber-700" />
            Owner-Wise Open Workload (Click to filter)
          </div>
          <div className="flex flex-wrap gap-2">
            {ownerWorkload.map((w) => {
              const isActive = ownerFilter === w.userId;
              return (
                <button
                  key={w.userId}
                  type="button"
                  onClick={() => setOwnerFilter(isActive ? "all" : w.userId)}
                  className={`px-3 py-1.5 rounded-lg border text-xs flex items-center gap-2 transition-colors ${
                    isActive
                      ? "bg-amber-50 border-amber-200 text-amber-900"
                      : "bg-[#F8FAFC] border-[#E2E8F0] text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <span className="font-medium">{w.name}</span>
                  <span className="text-[11px] text-[#64748B]">
                    {w.overdue > 0 && <span className="text-red-600 font-semibold">{w.overdue} overdue · </span>}
                    {w.today} today · {w.upcoming} upcoming · {w.visits} visits
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Search, Section Tabs & Filters */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap gap-1.5 pb-2 border-b border-[#E2E8F0]">
          {(
            [
              { id: "today", label: `Today (${kpiCounts.today})` },
              { id: "overdue", label: `Overdue (${kpiCounts.overdue})` },
              { id: "upcoming", label: `Upcoming (${kpiCounts.upcoming})` },
              { id: "completed", label: `Completed (${kpiCounts.completed})` },
              { id: "rescheduled", label: `Rescheduled (${kpiCounts.rescheduled})` },
              { id: "all", label: `All Follow-ups (${kpiCounts.allFollowUps})` },
              { id: "visits", label: `Site Visits (${kpiCounts.visits})` },
              { id: "alerts", label: `Alerts (${kpiCounts.alerts})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => handleSelectTab(t.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                activeTab === t.id
                  ? "bg-amber-500 text-slate-950 font-semibold"
                  : "bg-[#F8FAFC] border border-[#E2E8F0] text-slate-700 hover:bg-slate-100"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search lead, phone, purpose, project..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-9 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg pl-9 pr-3 text-xs text-[#172033] placeholder:text-[#64748B] outline-none focus:border-amber-500"
            />
          </div>

          <input
            aria-label="Date From"
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="h-9 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-2.5 text-xs text-[#172033] outline-none focus:border-amber-500"
          />

          <input
            aria-label="Date To"
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="h-9 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-2.5 text-xs text-[#172033] outline-none focus:border-amber-500"
          />

          {activeTab !== "visits" && activeTab !== "alerts" ? (
            <select
              aria-label="Filter by Priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as FollowUpPriority | "all")}
              className="h-9 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-2.5 text-xs text-[#172033] outline-none focus:border-amber-500"
            >
              <option value="all">All Priorities</option>
              {FOLLOW_UP_PRIORITY_OPTIONS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          ) : (
            <select
              aria-label="Filter by Owner"
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value)}
              className="h-9 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-2.5 text-xs text-[#172033] outline-none focus:border-amber-500"
            >
              <option value="all">All Owners</option>
              {staffDirectory.map((s) => (
                <option key={s.user_id} value={s.user_id}>
                  {s.full_name}
                </option>
              ))}
            </select>
          )}

          <div className="flex gap-2">
            {activeTab !== "alerts" && (
              <select
                aria-label="Filter by Status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="flex-1 h-9 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-2.5 text-xs text-[#172033] outline-none focus:border-amber-500"
              >
                <option value="all">All Statuses</option>
                {(activeTab === "visits" ? SITE_VISIT_STATUS_OPTIONS : FOLLOW_UP_STATUS_OPTIONS).map(
                  (s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  )
                )}
              </select>
            )}
            {(searchQuery || dateFrom || dateTo || priorityFilter !== "all" || ownerFilter !== "all" || statusFilter !== "all") && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={resetFilters}
                className="h-9 px-2.5 border-[#E2E8F0] bg-[#F8FAFC] text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Phase 7D Intelligent Follow-Up Queue & Next Best Action (Active leads only) */}
      <FollowUpAutomationPanel
        leads={activeLeads}
        followUps={activeFollowUps}
        siteVisits={activeSiteVisits}
        rules={automationRules}
        isAdmin={role === "admin"}
        onRefresh={loadDataset}
        onOpenLead={(leadId) => {
          const found = leadMap.get(leadId) ?? null;
          if (found) {
            setSelectedLead(found);
            setDetailOpen(true);
          }
        }}
        onRulesChange={setAutomationRules}
      />

      {/* Main Content Area */}
      {loading ? (
        <div className="bg-white border border-[#E2E8F0] rounded-xl py-16 text-center text-[#64748B] text-sm">
          <Loader2 className="w-6 h-6 animate-spin text-amber-500 mx-auto mb-2" />
          Loading follow-up intelligence...
        </div>
      ) : activeTab === "alerts" ? (
        <div className="space-y-3">
          {filteredAlerts.length === 0 ? (
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-12 text-center text-[#64748B] text-sm">
              <CheckCircle2 className="w-8 h-8 text-emerald-700 mx-auto mb-2" />
              No active intelligence alerts. All follow-ups and site visits are on track.
            </div>
          ) : (
            filteredAlerts.map((alert) => {
              const lead = leadMap.get(alert.leadId);
              return (
                <div
                  key={alert.alertKey}
                  className="bg-white border border-[#E2E8F0] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${
                          alert.severity === "high"
                            ? "bg-red-50 text-red-700 border-red-200"
                            : "bg-amber-50 text-amber-800 border-amber-200"
                        }`}
                      >
                        <AlertTriangle className="w-3 h-3 inline mr-1" />
                        {alert.severity}
                      </span>
                      <span className="text-[11px] font-mono text-[#64748B]">
                        {alert.ruleType.replace(/_/g, " ")}
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-[#172033]">{alert.title}</div>
                    <p className="text-xs text-[#64748B]">{alert.description}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {lead && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openLeadDrawer(lead.id)}
                        className="h-8 text-xs border-[#E2E8F0] bg-[#F8FAFC] text-[#172033]"
                      >
                        <Eye className="w-3.5 h-3.5 mr-1" />
                        Open Lead
                      </Button>
                    )}
                    <Button
                      size="sm"
                      disabled={busyId === alert.alertKey}
                      onClick={async () => {
                        setBusyId(alert.alertKey);
                        try {
                          await resolveIntelligenceAlert(
                            alert.alertKey,
                            alert.leadId,
                            alert.ruleType,
                            "resolved"
                          );
                          await loadDataset();
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="h-8 text-xs bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-semibold"
                    >
                      Resolve
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busyId === alert.alertKey}
                      onClick={async () => {
                        setBusyId(alert.alertKey);
                        try {
                          await resolveIntelligenceAlert(
                            alert.alertKey,
                            alert.leadId,
                            alert.ruleType,
                            "dismissed"
                          );
                          await loadDataset();
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="h-8 text-xs text-[#64748B] hover:text-[#172033]"
                    >
                      Dismiss
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : activeTab === "visits" ? (
        <div className="space-y-4">
          {leadsAwaitingVisit.length > 0 && (
            <div className="rounded-xl border border-purple-200 bg-purple-50/70 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-purple-900 font-semibold flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-purple-700" />
                  {leadsAwaitingVisit.length} Lead{leadsAwaitingVisit.length === 1 ? "" : "s"} Awaiting Visit Appointment Details
                </div>
                <span className="text-[11px] text-purple-700">
                  Booked site visits: {kpiCounts.visits}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {leadsAwaitingVisit.map((wl) => (
                  <div
                    key={wl.id}
                    className={`p-3 rounded-lg bg-white border flex items-center justify-between gap-2 text-xs ${
                      focusLeadId === wl.id ? "border-amber-500 ring-2 ring-amber-300/60" : "border-purple-200"
                    }`}
                  >
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => openLeadDrawer(wl.id)}
                        className="font-semibold text-[#172033] hover:text-amber-700 hover:underline truncate block text-left"
                      >
                        {wl.full_name || wl.phone}
                      </button>
                      <div className="text-[11px] text-[#64748B] truncate">
                        {wl.status.replace(/_/g, " ")} {wl.project_name ? `· ${wl.project_name}` : ""}
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        setSvLeadId(wl.id);
                        setSvProjectId(wl.project_id ?? "");
                        setSvProjectName(wl.project_name ?? "");
                        setCreateVisitOpen(true);
                      }}
                      className="h-7 px-2.5 text-[11px] bg-[#0F172A] hover:bg-slate-800 text-white shrink-0"
                    >
                      Book Visit Slot
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  <th className="py-3 px-4">Lead</th>
                  <th className="py-3 px-4">Project & Meeting Point</th>
                  <th className="py-3 px-4">Visit Schedule</th>
                  <th className="py-3 px-4">Staff</th>
                  <th className="py-3 px-4">Status & Outcome</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredVisits.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-14 text-center text-[#64748B]">
                      No site visits match the current filters.
                    </td>
                  </tr>
                ) : (
                  filteredVisits.map((sv) => {
                    const lead = leadMap.get(sv.lead_id);
                    const staff = sv.assigned_to ? staffMap.get(sv.assigned_to) : null;
                    const statusMeta = SITE_VISIT_STATUS_OPTIONS.find((s) => s.value === sv.status);
                    const isOpen = sv.status === "scheduled" || sv.status === "confirmed";
                    const catalogProj = projectsCatalog.find(
                      (p) =>
                        p.id === sv.project_id ||
                        (sv.project_name && p.name.toLowerCase() === sv.project_name.toLowerCase())
                    );
                    const isFocused = Boolean(focusVisitId && sv.id === focusVisitId);

                    return (
                      <tr
                        key={sv.id}
                        className={`hover:bg-slate-100 ${isFocused ? "bg-amber-50/70" : ""}`}
                      >
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => openLeadDrawer(sv.lead_id)}
                            className="font-semibold text-[#172033] hover:text-amber-700 text-left"
                          >
                            {lead?.full_name || "Lead"}
                          </button>
                          <div className="text-xs text-[#64748B] font-mono">{lead?.phone}</div>
                        </td>

                        <td className="py-3 px-4">
                          {sv.project_name || sv.project_id ? (
                            <Link
                              to={crmPropertyUrl({
                                id: sv.project_id || catalogProj?.id,
                                slug: catalogProj?.slug,
                                name: sv.project_name || catalogProj?.name,
                              })}
                              className="text-xs font-medium text-amber-800 hover:text-amber-700 hover:underline inline-block"
                            >
                              {sv.project_name || catalogProj?.name || "Project"}
                            </Link>
                          ) : (
                            <div className="text-xs font-medium text-amber-800">Project</div>
                          )}
                          {sv.meeting_point && (
                            <div className="text-[11px] text-[#64748B] mt-0.5">
                              {sv.meeting_point}
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-4 text-xs text-[#172033]">
                          <div>{sv.visit_date}</div>
                          <div className="text-[#64748B]">{sv.visit_time.slice(0, 5)} IST</div>
                        </td>

                        <td className="py-3 px-4 text-xs text-slate-700">
                          {staff?.full_name || "Staff"}
                        </td>

                        <td className="py-3 px-4">
                          <span
                            className={`text-[11px] px-2 py-0.5 rounded border ${statusMeta?.badgeClass ?? ""}`}
                          >
                            {statusMeta?.label ?? sv.status}
                          </span>
                          {sv.customer_feedback && (
                            <div className="text-[11px] text-emerald-700 mt-1 max-w-xs truncate">
                              {sv.customer_feedback}
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            {sv.status === "scheduled" && (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busyId === sv.id}
                                onClick={async () => {
                                  setBusyId(sv.id);
                                  try {
                                    await confirmSiteVisit(sv.id);
                                    await loadDataset();
                                  } finally {
                                    setBusyId(null);
                                  }
                                }}
                                className="h-7 px-2 text-[11px] border-emerald-200 text-emerald-700 bg-emerald-50"
                              >
                                Confirm
                              </Button>
                            )}
                            {isOpen && (
                              <>
                                <button
                                  type="button"
                                  title="Complete & Log Feedback"
                                  onClick={() => {
                                    setCompleteVisitTarget(sv);
                                    setSvFeedback(sv.customer_feedback ?? "");
                                    setSvNextAction(sv.next_action ?? "");
                                  }}
                                  className="p-1.5 rounded bg-emerald-50 hover:bg-emerald-50 text-emerald-700"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  title="No Show"
                                  onClick={async () => {
                                    setBusyId(sv.id);
                                    try {
                                      await markSiteVisitNoShow(sv, "Customer did not show up");
                                      await loadDataset();
                                    } finally {
                                      setBusyId(null);
                                    }
                                  }}
                                  className="p-1.5 rounded bg-red-50 hover:bg-red-50 text-red-700"
                                >
                                  <UserX className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  title="Reschedule Visit"
                                  onClick={() => {
                                    setReschedVisitTarget(sv);
                                    setReschedVisitDate(sv.visit_date);
                                    setReschedVisitTime(sv.visit_time.slice(0, 5));
                                  }}
                                  className="p-1.5 rounded bg-amber-50 hover:bg-amber-50 text-amber-800"
                                >
                                  <RefreshCw className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  title="Cancel Visit"
                                  onClick={async () => {
                                    setBusyId(sv.id);
                                    try {
                                      await cancelSiteVisit(sv.id);
                                      await loadDataset();
                                    } finally {
                                      setBusyId(null);
                                    }
                                  }}
                                  className="p-1.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                            {lead && (
                              <>
                                <a
                                  href={formatTelHref(lead.phone)}
                                  data-lead-gate-skip="true"
                                  title="Call Lead"
                                  className="p-1.5 rounded bg-slate-100 hover:bg-slate-200 text-amber-700"
                                >
                                  <Phone className="w-3.5 h-3.5" />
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
                                  title="WhatsApp Lead"
                                  className="p-1.5 rounded bg-emerald-50 hover:bg-emerald-50 text-emerald-700"
                                >
                                  <MessageSquare className="w-3.5 h-3.5" />
                                </a>
                              </>
                            )}
                            <button
                              type="button"
                              title="Open Lead Profile"
                              onClick={() => openLeadDrawer(sv.lead_id)}
                              className="p-1.5 rounded bg-slate-100 hover:bg-slate-200 text-[#172033]"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  <th className="py-3 px-4">Lead</th>
                  <th className="py-3 px-4">Follow-Up Purpose & Type</th>
                  <th className="py-3 px-4">Scheduled Time</th>
                  <th className="py-3 px-4">Priority & Status</th>
                  <th className="py-3 px-4">Owner</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredFollowUps.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-14 text-center text-[#64748B]">
                      No follow-ups in this view match the current filters.
                    </td>
                  </tr>
                ) : (
                  filteredFollowUps.map((fu) => {
                    const lead = leadMap.get(fu.lead_id);
                    const staff = fu.assigned_to ? staffMap.get(fu.assigned_to) : null;
                    const bucket = classifyFollowUpBucket(fu);
                    const prioMeta = FOLLOW_UP_PRIORITY_OPTIONS.find((p) => p.value === fu.priority);
                    const isFocused = Boolean(focusFollowUpId && fu.id === focusFollowUpId);

                    return (
                      <tr
                        key={fu.id}
                        className={`hover:bg-slate-100 ${isFocused ? "bg-amber-50/70" : ""}`}
                      >
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => openLeadDrawer(fu.lead_id)}
                            className="font-semibold text-[#172033] hover:text-amber-700 text-left"
                          >
                            {lead?.full_name || "Lead"}
                          </button>
                          <div className="text-xs text-[#64748B] font-mono">{lead?.phone}</div>
                        </td>

                        <td className="py-3 px-4 max-w-xs">
                          <div className="text-xs font-medium text-[#172033]">{fu.purpose}</div>
                          <div className="flex items-center gap-1.5 mt-1">
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 uppercase">
                              {fu.follow_up_type}
                            </span>
                            {fu.notes && (
                              <span className="text-[11px] text-[#64748B] truncate max-w-[180px]">
                                {fu.notes}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3 px-4 text-xs text-slate-700">
                          <div className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-[#64748B]" />
                            {formatDisplayDateTime(fu.scheduled_at)}
                          </div>
                        </td>

                        <td className="py-3 px-4">
                          <div className="flex flex-wrap gap-1.5">
                            {prioMeta && (
                              <span
                                className={`text-[10px] px-1.5 py-0.5 rounded border ${prioMeta.badgeClass}`}
                              >
                                {prioMeta.label}
                              </span>
                            )}
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded border capitalize ${
                                bucket === "overdue"
                                  ? "bg-red-50 text-red-700 border-red-200"
                                  : fu.status === "completed"
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : fu.status === "rescheduled"
                                      ? "bg-amber-50 text-amber-800 border-amber-200"
                                      : fu.status === "cancelled"
                                        ? "bg-slate-100 text-[#64748B] border-[#E2E8F0]"
                                        : "bg-purple-50 text-purple-800 border-purple-200"
                              }`}
                            >
                              {bucket === "overdue" ? "Overdue" : fu.status}
                            </span>
                          </div>
                        </td>

                        <td className="py-3 px-4 text-xs text-slate-700">
                          {staff?.full_name || "Staff"}
                        </td>

                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            {fu.status === "pending" && (
                              <>
                                <button
                                  type="button"
                                  title="Mark Completed"
                                  disabled={busyId === fu.id}
                                  onClick={async () => {
                                    setBusyId(fu.id);
                                    try {
                                      await completeFollowUp(fu.id);
                                      toast({ title: "Follow-up completed" });
                                      await loadDataset();
                                    } finally {
                                      setBusyId(null);
                                    }
                                  }}
                                  className="p-1.5 rounded bg-emerald-50 hover:bg-emerald-50 text-emerald-700"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  title="Reschedule"
                                  onClick={() => {
                                    setReschedFuTarget(fu);
                                    setReschedFuDateTime("");
                                    setReschedFuNotes("");
                                  }}
                                  className="p-1.5 rounded bg-amber-50 hover:bg-amber-50 text-amber-800"
                                >
                                  <RefreshCw className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  title="Cancel Follow-Up"
                                  onClick={async () => {
                                    setBusyId(fu.id);
                                    try {
                                      await cancelFollowUp(fu.id);
                                      await loadDataset();
                                    } finally {
                                      setBusyId(null);
                                    }
                                  }}
                                  className="p-1.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                            {lead && (
                              <>
                                <a
                                  href={formatTelHref(lead.phone)}
                                  data-lead-gate-skip="true"
                                  title="Call Lead"
                                  className="p-1.5 rounded bg-slate-100 hover:bg-slate-200 text-amber-700"
                                >
                                  <Phone className="w-3.5 h-3.5" />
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
                                  title="WhatsApp Lead"
                                  className="p-1.5 rounded bg-emerald-50 hover:bg-emerald-50 text-emerald-700"
                                >
                                  <MessageSquare className="w-3.5 h-3.5" />
                                </a>
                                <button
                                  type="button"
                                  title="Open Lead Profile"
                                  onClick={() => openLeadDrawer(lead.id)}
                                  className="p-1.5 rounded bg-slate-100 hover:bg-slate-200 text-[#172033]"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Follow-Up Modal */}
      <Dialog open={createFuOpen} onOpenChange={setCreateFuOpen}>
        <DialogContent className="bg-white border-[#E2E8F0] text-[#172033] max-w-lg">
          <DialogHeader>
            <DialogTitle>Schedule Follow-Up</DialogTitle>
            <DialogDescription className="text-[#64748B]">
              Add a structured follow-up reminder. Previous follow-up history is always preserved.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateFollowUpSubmit} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs text-slate-700">Lead *</Label>
              <select
                required
                aria-label="Follow-up Lead"
                value={fuLeadId}
                onChange={(e) => setFuLeadId(e.target.value)}
                className="w-full h-9 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#172033]"
              >
                <option value="">Select lead...</option>
                {leads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.full_name || l.phone} ({l.phone})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs text-slate-700">Type</Label>
                <select
                  aria-label="Follow-up Modal Type"
                  value={fuType}
                  onChange={(e) => setFuType(e.target.value as FollowUpType)}
                  className="w-full h-9 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#172033]"
                >
                  {FOLLOW_UP_TYPE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-slate-700">Priority</Label>
                <select
                  aria-label="Follow-up Modal Priority"
                  value={fuPriority}
                  onChange={(e) => setFuPriority(e.target.value as FollowUpPriority)}
                  className="w-full h-9 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#172033]"
                >
                  {FOLLOW_UP_PRIORITY_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-slate-700">Date & Time *</Label>
                <Input
                  required
                  type="datetime-local"
                  value={fuDateTime}
                  onChange={(e) => setFuDateTime(e.target.value)}
                  className="h-9 bg-[#F8FAFC] border-[#E2E8F0] text-xs text-[#172033]"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-slate-700">Assigned Staff</Label>
                <select
                  aria-label="Follow-up Modal Staff"
                  value={fuAssignee}
                  onChange={(e) => setFuAssignee(e.target.value)}
                  className="w-full h-9 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#172033]"
                >
                  <option value="">Lead Owner</option>
                  {activeStaff.map((s) => (
                    <option key={s.user_id} value={s.user_id}>
                      {s.full_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-slate-700">Purpose *</Label>
              <Input
                required
                value={fuPurpose}
                onChange={(e) => setFuPurpose(e.target.value)}
                placeholder="e.g. Confirm budget & share brochure"
                className="h-9 bg-[#F8FAFC] border-[#E2E8F0] text-xs text-[#172033]"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-slate-700">Notes</Label>
              <Textarea
                rows={2}
                value={fuNotes}
                onChange={(e) => setFuNotes(e.target.value)}
                className="bg-[#F8FAFC] border-[#E2E8F0] text-xs text-[#172033]"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateFuOpen(false)} className="border-[#E2E8F0] text-slate-700">
                Cancel
              </Button>
              <Button type="submit" disabled={busyId === "create-fu-modal"} className="bg-amber-500 text-slate-950 font-semibold">
                Save Follow-Up
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reschedule Follow-Up Modal */}
      <Dialog open={Boolean(reschedFuTarget)} onOpenChange={(v) => !v && setReschedFuTarget(null)}>
        <DialogContent className="bg-white border-[#E2E8F0] text-[#172033] max-w-md">
          <DialogHeader>
            <DialogTitle>Reschedule Follow-Up</DialogTitle>
            <DialogDescription className="text-[#64748B]">
              Marks the previous slot as Rescheduled and creates a new pending follow-up.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRescheduleFuSubmit} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs text-slate-700">New Date & Time *</Label>
              <Input
                required
                type="datetime-local"
                value={reschedFuDateTime}
                onChange={(e) => setReschedFuDateTime(e.target.value)}
                className="h-9 bg-[#F8FAFC] border-[#E2E8F0] text-xs text-[#172033]"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-slate-700">Reason / Notes</Label>
              <Textarea
                rows={2}
                value={reschedFuNotes}
                onChange={(e) => setReschedFuNotes(e.target.value)}
                className="bg-[#F8FAFC] border-[#E2E8F0] text-xs text-[#172033]"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setReschedFuTarget(null)} className="border-[#E2E8F0] text-slate-700">
                Cancel
              </Button>
              <Button type="submit" className="bg-amber-500 text-slate-950 font-semibold">
                Confirm Reschedule
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Schedule Site Visit Modal */}
      <Dialog open={createVisitOpen} onOpenChange={setCreateVisitOpen}>
        <DialogContent className="bg-white border-[#E2E8F0] text-[#172033] max-w-lg">
          <DialogHeader>
            <DialogTitle>Schedule Site Visit</DialogTitle>
            <DialogDescription className="text-[#64748B]">
              Book an escorted property visit and log it to the customer timeline.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateVisitSubmit} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs text-slate-700">Lead *</Label>
              <select
                required
                aria-label="Site Visit Lead"
                value={svLeadId}
                onChange={(e) => setSvLeadId(e.target.value)}
                className="w-full h-9 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#172033]"
              >
                <option value="">Select lead...</option>
                {leads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.full_name || l.phone} ({l.phone})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs text-slate-700">Project</Label>
                <select
                  aria-label="Site Visit Modal Project"
                  value={svProjectId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSvProjectId(id);
                    const p = projectsCatalog.find((x) => x.id === id);
                    if (p) setSvProjectName(p.name);
                  }}
                  className="w-full h-9 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#172033]"
                >
                  <option value="">Select Project...</option>
                  {projectsCatalog.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-slate-700">Project Display Name</Label>
                <Input
                  value={svProjectName}
                  onChange={(e) => setSvProjectName(e.target.value)}
                  placeholder="Project name"
                  className="h-9 bg-[#F8FAFC] border-[#E2E8F0] text-xs text-[#172033]"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-slate-700">Visit Date *</Label>
                <Input
                  required
                  type="date"
                  value={svDate}
                  onChange={(e) => setSvDate(e.target.value)}
                  className="h-9 bg-[#F8FAFC] border-[#E2E8F0] text-xs text-[#172033]"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-slate-700">Visit Time *</Label>
                <Input
                  required
                  type="time"
                  value={svTime}
                  onChange={(e) => setSvTime(e.target.value)}
                  className="h-9 bg-[#F8FAFC] border-[#E2E8F0] text-xs text-[#172033]"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-slate-700">Meeting Point</Label>
                <Input
                  value={svMeetingPoint}
                  onChange={(e) => setSvMeetingPoint(e.target.value)}
                  placeholder="e.g. Experience Lounge"
                  className="h-9 bg-[#F8FAFC] border-[#E2E8F0] text-xs text-[#172033]"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-slate-700">Assigned Staff</Label>
                <select
                  aria-label="Site Visit Modal Staff"
                  value={svAssignee}
                  onChange={(e) => setSvAssignee(e.target.value)}
                  className="w-full h-9 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#172033]"
                >
                  <option value="">Lead Owner</option>
                  {activeStaff.map((s) => (
                    <option key={s.user_id} value={s.user_id}>
                      {s.full_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-slate-700">Notes</Label>
              <Textarea
                rows={2}
                value={svNotes}
                onChange={(e) => setSvNotes(e.target.value)}
                className="bg-[#F8FAFC] border-[#E2E8F0] text-xs text-[#172033]"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateVisitOpen(false)} className="border-[#E2E8F0] text-slate-700">
                Cancel
              </Button>
              <Button type="submit" disabled={busyId === "create-visit-modal"} className="bg-amber-500 text-slate-950 font-semibold">
                Schedule Visit
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Complete Site Visit Modal */}
      <Dialog open={Boolean(completeVisitTarget)} onOpenChange={(v) => !v && setCompleteVisitTarget(null)}>
        <DialogContent className="bg-white border-[#E2E8F0] text-[#172033] max-w-md">
          <DialogHeader>
            <DialogTitle>Complete Site Visit & Feedback</DialogTitle>
            <DialogDescription className="text-[#64748B]">
              Record feedback, post-visit interest, and optional next follow-up.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCompleteVisitSubmit} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs text-slate-700">Customer Feedback *</Label>
              <Textarea
                required
                rows={3}
                value={svFeedback}
                onChange={(e) => setSvFeedback(e.target.value)}
                placeholder="Customer liked East-facing 3BHK layout..."
                className="bg-[#F8FAFC] border-[#E2E8F0] text-xs text-[#172033]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs text-slate-700">Interest Level</Label>
                <select
                  aria-label="Modal Post Visit Interest"
                  value={svInterestAfter}
                  onChange={(e) => setSvInterestAfter(e.target.value as InterestLevelAfterVisit)}
                  className="w-full h-9 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 text-xs text-[#172033]"
                >
                  {INTEREST_AFTER_VISIT_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-slate-700">Next Action</Label>
                <Input
                  value={svNextAction}
                  onChange={(e) => setSvNextAction(e.target.value)}
                  placeholder="Send cost sheet"
                  className="h-9 bg-[#F8FAFC] border-[#E2E8F0] text-xs text-[#172033]"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-slate-700">
                Schedule Next Follow-Up (Optional)
              </Label>
              <Input
                type="datetime-local"
                value={svNextFollowUp}
                onChange={(e) => setSvNextFollowUp(e.target.value)}
                className="h-9 bg-[#F8FAFC] border-[#E2E8F0] text-xs text-[#172033]"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCompleteVisitTarget(null)} className="border-[#E2E8F0] text-slate-700">
                Cancel
              </Button>
              <Button type="submit" className="bg-emerald-500 text-slate-950 font-semibold">
                Save Completion
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reschedule Site Visit Modal */}
      <Dialog open={Boolean(reschedVisitTarget)} onOpenChange={(v) => !v && setReschedVisitTarget(null)}>
        <DialogContent className="bg-white border-[#E2E8F0] text-[#172033] max-w-md">
          <DialogHeader>
            <DialogTitle>Reschedule Site Visit</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleRescheduleVisitSubmit} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs text-slate-700">New Date *</Label>
                <Input
                  required
                  type="date"
                  value={reschedVisitDate}
                  onChange={(e) => setReschedVisitDate(e.target.value)}
                  className="h-9 bg-[#F8FAFC] border-[#E2E8F0] text-xs text-[#172033]"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-slate-700">New Time *</Label>
                <Input
                  required
                  type="time"
                  value={reschedVisitTime}
                  onChange={(e) => setReschedVisitTime(e.target.value)}
                  className="h-9 bg-[#F8FAFC] border-[#E2E8F0] text-xs text-[#172033]"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-slate-700">Notes</Label>
              <Textarea
                rows={2}
                value={reschedVisitNotes}
                onChange={(e) => setReschedVisitNotes(e.target.value)}
                className="bg-[#F8FAFC] border-[#E2E8F0] text-xs text-[#172033]"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setReschedVisitTarget(null)} className="border-[#E2E8F0] text-slate-700">
                Cancel
              </Button>
              <Button type="submit" className="bg-amber-500 text-slate-950 font-semibold">
                Save New Visit
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Lead Detail Drawer & Edit Dialog */}
      <LeadDetailSheet
        lead={selectedLead}
        open={detailOpen}
        onOpenChange={setDetailOpen}
        staffDirectory={staffDirectory}
        staffLookup={staffMap}
        canAssignLeads={canAssignLeads}
        onLeadUpdated={(updated) => {
          setSelectedLead(updated);
          void loadDataset();
        }}
        onEditClick={(l) => {
          setEditLead(l);
          setEditOpen(true);
        }}
      />

      <LeadFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        lead={editLead}
        staffDirectory={staffDirectory}
        projects={projectsCatalog.map((p) => ({ id: p.id, name: p.name, slug: p.slug }))}
        canAssignLeads={canAssignLeads}
        defaultOwnerId={defaultOwnerId}
        onSaved={(saved) => {
          setSelectedLead(saved);
          void loadDataset();
        }}
      />
    </div>
  );
};

export default CrmFollowUpsPage;
