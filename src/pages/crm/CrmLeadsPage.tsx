import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import type { CrmLead, CrmLeadRequirement, CrmLeadStatus, StaffProfile } from "@/types/crm";
import { useCrmAuth } from "@/contexts/CrmAuthContext";
import { useToast } from "@/hooks/use-toast";
import {
  archiveCrmLead,
  exportLeadsToCsv,
  fetchDistinctLeadSources,
  fetchLeadById,
  fetchPaginatedLeads,
  fetchProjectsDirectory,
  fetchStaffDirectory,
  restoreCrmLead,
  updateCrmLead,
  type CrmProjectOption,
} from "@/lib/crmLeadsService";
import { formatBudgetRange } from "@/lib/propertyMatchingEngine";
import { handleDirectWhatsAppAnchorClick } from "@/lib/whatsappPhone";
import { LeadFormDialog } from "@/components/crm/leads/LeadFormDialog";
import { LeadDetailSheet } from "@/components/crm/leads/LeadDetailSheet";
import {
  LeadStatusActionModals,
  type LeadWorkflowActionRequest,
} from "@/components/crm/leads/LeadStatusActionModals";
import {
  BUYING_TIMELINE_OPTIONS,
  formatDisplayDateTime,
  formatLeadPropertyTypeLabel,
  formatTelHref,
  formatWhatsAppHref,
  LEAD_STATUS_OPTIONS,
  PROPERTY_TYPE_OPTIONS,
  REQUIREMENT_TYPE_OPTIONS,
} from "@/components/crm/leads/leadConstants";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  AlertTriangle,
  Archive,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Flame,
  Kanban,
  LayoutGrid,
  Loader2,
  MapPin,
  MessageSquare,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Table2,
  UserCheck,
  X,
} from "lucide-react";

const PAGE_SIZE = 20;

const LIGHT_STATUS_BADGE: Record<string, string> = {
  new: "bg-blue-50 text-blue-700 border-blue-200",
  contacted: "bg-indigo-50 text-indigo-700 border-indigo-200",
  not_lifting: "bg-slate-100 text-slate-700 border-slate-300",
  qualified: "bg-amber-50 text-amber-800 border-amber-200",
  site_visit_scheduled: "bg-purple-50 text-purple-700 border-purple-200",
  site_visit_done: "bg-cyan-50 text-cyan-800 border-cyan-200",
  site_visit_completed: "bg-cyan-50 text-cyan-800 border-cyan-200",
  negotiation: "bg-orange-50 text-orange-800 border-orange-200",
  closed_won: "bg-emerald-50 text-emerald-700 border-emerald-200",
  closed_lost: "bg-red-50 text-red-700 border-red-200",
  channel_partner: "bg-teal-50 text-teal-800 border-teal-200",
  archived: "bg-slate-100 text-slate-600 border-slate-200",
  lost: "bg-red-50 text-red-700 border-red-200",
  junk: "bg-slate-100 text-slate-600 border-slate-200",
};

const STATUS_LABEL_LOOKUP = new Map<string, string>(
  LEAD_STATUS_OPTIONS.map((o) => [o.value, o.label])
);

const getLeadStatusLabel = (status: string): string =>
  STATUS_LABEL_LOOKUP.get(status) ??
  (status === "site_visit_completed" ? "Site Visit Done" : status.replace(/_/g, " "));

const getLeadTemperature = (status: string): "hot" | "warm" | "cold" => {
  if (
    status === "negotiation" ||
    status === "site_visit_done" ||
    status === "site_visit_completed" ||
    status === "qualified"
  ) {
    return "hot";
  }
  if (status === "contacted" || status === "site_visit_scheduled") return "warm";
  return "cold";
};

const PRIORITY_BADGE: Record<string, string> = {
  hot: "bg-red-50 text-red-700 border-red-200",
  warm: "bg-amber-50 text-amber-800 border-amber-200",
  cold: "bg-slate-100 text-slate-600 border-slate-200",
};

export const CrmLeadsPage: React.FC = () => {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, canAssignLeads, canExportLeads, role } = useCrmAuth();
  const { toast } = useToast();

  const isFollowUpRoute = location.pathname.includes("/follow-ups");
  const initialStatus = (searchParams.get("status") as CrmLeadStatus | null) || "all";
  const initialView =
    searchParams.get("view") === "pipeline"
      ? "pipeline"
      : searchParams.get("view") === "table"
        ? "table"
        : "cards";

  const [viewMode, setViewMode] = useState<"cards" | "pipeline" | "table">(initialView);
  const [leads, setLeads] = useState<CrmLead[]>([]);
  const [requirementsByLeadId, setRequirementsByLeadId] = useState<Record<string, CrmLeadRequirement>>({});
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [searchInput, setSearchInput] = useState(searchParams.get("search") || "");
  const [debouncedSearch, setDebouncedSearch] = useState(searchParams.get("search") || "");
  const [statusFilter, setStatusFilter] = useState<CrmLeadStatus | "all">(initialStatus);
  const [priorityFilter, setPriorityFilter] = useState<string>(searchParams.get("priority") || "all");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [ownerFilter, setOwnerFilter] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [followUpOnly, setFollowUpOnly] = useState<boolean>(isFollowUpRoute);

  const [showReqFilters, setShowReqFilters] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [reqTypeFilter, setReqTypeFilter] = useState<string>("all");
  const [propTypeFilter, setPropTypeFilter] = useState<string>("all");
  const [bhkFilter, setBhkFilter] = useState<string>("all");
  const [locationInput, setLocationInput] = useState<string>("");
  const [debouncedLocation, setDebouncedLocation] = useState<string>("");
  const [budgetMinLakhs, setBudgetMinLakhs] = useState<string>("");
  const [budgetMaxLakhs, setBudgetMaxLakhs] = useState<string>("");
  const [debouncedBudgetMinLakhs, setDebouncedBudgetMinLakhs] = useState<string>("");
  const [debouncedBudgetMaxLakhs, setDebouncedBudgetMaxLakhs] = useState<string>("");
  const initialHasReq = searchParams.get("hasReq");
  const [timelineFilter, setTimelineFilter] = useState<string>("all");
  const [hasReqFilter, setHasReqFilter] = useState<"all" | "yes" | "no">(
    initialHasReq === "yes" || initialHasReq === "no" ? initialHasReq : "all"
  );

  const [staffDirectory, setStaffDirectory] = useState<StaffProfile[]>([]);
  const [projects, setProjects] = useState<CrmProjectOption[]>([]);
  const [availableSources, setAvailableSources] = useState<string[]>([]);
  const [exporting, setExporting] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<CrmLead | null>(null);
  const [selectedLead, setSelectedLead] = useState<CrmLead | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [workflowRequest, setWorkflowRequest] = useState<LeadWorkflowActionRequest | null>(null);

  useEffect(() => {
    const paramStatus = searchParams.get("status") as CrmLeadStatus | null;
    setStatusFilter(paramStatus || "all");
    const paramView = searchParams.get("view");
    if (paramView === "pipeline" || paramView === "table" || paramView === "cards") {
      setViewMode(paramView);
    }
    const paramHasReq = searchParams.get("hasReq");
    setHasReqFilter(paramHasReq === "yes" || paramHasReq === "no" ? paramHasReq : "all");
    const paramPriority = searchParams.get("priority");
    if (paramPriority) setPriorityFilter(paramPriority);
    const paramSearch = searchParams.get("search");
    if (paramSearch != null) {
      setSearchInput(paramSearch);
      setDebouncedSearch(paramSearch);
    }
    setPage(1);
  }, [searchParams]);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedLocation(locationInput.trim());
      setDebouncedBudgetMinLakhs(budgetMinLakhs.trim());
      setDebouncedBudgetMaxLakhs(budgetMaxLakhs.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [locationInput, budgetMinLakhs, budgetMaxLakhs]);

  useEffect(() => {
    Promise.all([fetchStaffDirectory(), fetchProjectsDirectory(), fetchDistinctLeadSources()])
      .then(([staff, projs, srcs]) => {
        setStaffDirectory(staff);
        setProjects(projs);
        setAvailableSources(srcs);
      })
      .catch(() => {});
  }, []);

  const staffLookup = useMemo(() => new Map(staffDirectory.map((s) => [s.user_id, s])), [staffDirectory]);
  const defaultOwnerId = useMemo(
    () =>
      staffDirectory.find((s) => s.is_default_owner)?.user_id ||
      (role === "admin" ? user?.id : null) ||
      null,
    [staffDirectory, role, user]
  );

  const activeFiltersPayload = useMemo(
    () => ({
      search: debouncedSearch,
      status: statusFilter,
      source: sourceFilter,
      ownerId: ownerFilter,
      dateFrom,
      dateTo,
      followUpOnly,
      requirementType: reqTypeFilter,
      propertyType: propTypeFilter,
      bhk: bhkFilter !== "all" && /^\d+$/.test(bhkFilter) ? Number(bhkFilter) : null,
      preferredLocation: debouncedLocation,
      budgetMinInr: debouncedBudgetMinLakhs !== "" && Number(debouncedBudgetMinLakhs) >= 0 ? Number(debouncedBudgetMinLakhs) * 100000 : null,
      budgetMaxInr: debouncedBudgetMaxLakhs !== "" && Number(debouncedBudgetMaxLakhs) >= 0 ? Number(debouncedBudgetMaxLakhs) * 100000 : null,
      buyingTimeline: timelineFilter,
      hasRequirement: hasReqFilter,
    }),
    [
      debouncedSearch,
      statusFilter,
      sourceFilter,
      ownerFilter,
      dateFrom,
      dateTo,
      followUpOnly,
      reqTypeFilter,
      propTypeFilter,
      bhkFilter,
      debouncedLocation,
      debouncedBudgetMinLakhs,
      debouncedBudgetMaxLakhs,
      timelineFilter,
      hasReqFilter,
    ]
  );

  const loadLeads = useCallback(async () => {
    setLoading(true);
    try {
      const result = await fetchPaginatedLeads({
        ...activeFiltersPayload,
        page,
        pageSize: PAGE_SIZE,
      });
      setLeads(result.leads);
      setRequirementsByLeadId(result.requirementsByLeadId);
      setTotalCount(result.totalCount);
      setTotalPages(result.totalPages);
    } catch (err: unknown) {
      toast({
        title: "Failed to load leads",
        description: err instanceof Error ? err.message : "Could not query CRM leads.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [activeFiltersPayload, page, toast]);

  useEffect(() => {
    void loadLeads();
  }, [loadLeads]);

  useEffect(() => {
    const leadId = searchParams.get("leadId");
    if (!leadId) return;
    let active = true;
    fetchLeadById(leadId)
      .then((found) => {
        if (active && found) {
          setSelectedLead(found);
          setDetailOpen(true);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [searchParams]);

  const visibleLeads = useMemo(() => {
    if (priorityFilter === "all") return leads;
    return leads.filter((l) => getLeadTemperature(l.status) === priorityFilter);
  }, [leads, priorityFilter]);

  const handleInlineStatusChange = async (leadId: string, newStatus: CrmLeadStatus) => {
    const currentLead = leads.find((l) => l.id === leadId);
    const previous = currentLead?.status;
    if (previous === newStatus) return;

    if (
      currentLead &&
      (newStatus === "site_visit_scheduled" ||
        newStatus === "site_visit_done" ||
        newStatus === "closed_won" ||
        newStatus === "closed_lost")
    ) {
      setWorkflowRequest({ type: newStatus, lead: currentLead });
      return;
    }

    setLeads((prev) => prev.map((l) => (l.id === leadId ? { ...l, status: newStatus } : l)));
    try {
      const updated =
        newStatus === "archived"
          ? await archiveCrmLead(leadId)
          : previous === "archived"
            ? await restoreCrmLead(leadId, newStatus)
            : await updateCrmLead(leadId, { status: newStatus });

      if (selectedLead?.id === leadId) setSelectedLead(updated);
      toast({
        title:
          newStatus === "archived"
            ? "Lead archived"
            : previous === "archived"
              ? "Lead restored"
              : "Status updated",
        description:
          newStatus === "archived"
            ? "Hidden from active Leads. Select Status: Archived anytime to view or restore."
            : previous === "archived"
              ? `Restored as ${getLeadStatusLabel(updated.status)}.`
              : `Lead marked as ${getLeadStatusLabel(newStatus)}.`,
      });
      await loadLeads();
    } catch (err: unknown) {
      if (previous) {
        setLeads((prev) => prev.map((l) => (l.id === leadId ? { ...l, status: previous } : l)));
      }
      toast({
        title: "Status update failed",
        description: err instanceof Error ? err.message : "Permission denied or network error.",
        variant: "destructive",
      });
    }
  };

  const handleQuickArchive = async (lead: CrmLead) => {
    try {
      const updated = await archiveCrmLead(lead.id);
      if (selectedLead?.id === lead.id) setSelectedLead(updated);
      toast({
        title: "Lead archived",
        description: `${lead.full_name || lead.phone} moved to Archived. All history is preserved.`,
      });
      await loadLeads();
    } catch (err: unknown) {
      toast({
        title: "Archive failed",
        description: err instanceof Error ? err.message : "Could not archive lead.",
        variant: "destructive",
      });
    }
  };

  const handleQuickRestore = async (lead: CrmLead) => {
    try {
      const restored = await restoreCrmLead(lead.id);
      if (selectedLead?.id === lead.id) setSelectedLead(restored);
      toast({
        title: "Lead restored",
        description: `${restored.full_name || restored.phone} is back in Active Leads (${restored.status.replace(/_/g, " ")}).`,
      });
      await loadLeads();
    } catch (err: unknown) {
      toast({
        title: "Restore failed",
        description: err instanceof Error ? err.message : "Could not restore lead.",
        variant: "destructive",
      });
    }
  };

  const handleLeadSaved = (savedLead: CrmLead, mode: "created" | "merged" | "updated") => {
    toast({
      title:
        mode === "created"
          ? "Lead created"
          : mode === "merged"
            ? "Existing lead updated (deduplicated)"
            : "Lead updated",
      description: savedLead.full_name || savedLead.phone,
    });
    if (selectedLead?.id === savedLead.id) setSelectedLead(savedLead);
    void loadLeads();
  };

  const handleLeadUpdatedInDrawer = (updated: CrmLead) => {
    setSelectedLead(updated);
    setLeads((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
    if ((updated.status === "archived") !== (statusFilter === "archived")) {
      void loadLeads();
    }
  };

  const handleExportCsv = async () => {
    if (!canExportLeads) return;
    setExporting(true);
    try {
      const exportedCount = await exportLeadsToCsv(activeFiltersPayload, staffLookup);
      toast({ title: "CSV export ready", description: `Exported ${exportedCount} leads.` });
    } catch (err: unknown) {
      toast({
        title: "CSV export failed",
        description: err instanceof Error ? err.message : "Unable to export leads.",
        variant: "destructive",
      });
    } finally {
      setExporting(false);
    }
  };

  const resetFilters = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setStatusFilter("all");
    setPriorityFilter("all");
    setSourceFilter("all");
    setOwnerFilter("all");
    setDateFrom("");
    setDateTo("");
    setFollowUpOnly(isFollowUpRoute);
    setReqTypeFilter("all");
    setPropTypeFilter("all");
    setBhkFilter("all");
    setLocationInput("");
    setDebouncedLocation("");
    setBudgetMinLakhs("");
    setBudgetMaxLakhs("");
    setDebouncedBudgetMinLakhs("");
    setDebouncedBudgetMaxLakhs("");
    setTimelineFilter("all");
    setHasReqFilter("all");
    setPage(1);
    setSearchParams({});
  };

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (statusFilter !== "all") count += 1;
    if (priorityFilter !== "all") count += 1;
    if (sourceFilter !== "all") count += 1;
    if (ownerFilter !== "all") count += 1;
    if (dateFrom) count += 1;
    if (dateTo) count += 1;
    if (followUpOnly) count += 1;
    if (reqTypeFilter !== "all") count += 1;
    if (propTypeFilter !== "all") count += 1;
    if (bhkFilter !== "all") count += 1;
    if (debouncedLocation) count += 1;
    if (debouncedBudgetMinLakhs !== "" || debouncedBudgetMaxLakhs !== "") count += 1;
    if (timelineFilter !== "all") count += 1;
    if (hasReqFilter !== "all") count += 1;
    return count;
  }, [
    statusFilter,
    priorityFilter,
    sourceFilter,
    ownerFilter,
    dateFrom,
    dateTo,
    followUpOnly,
    reqTypeFilter,
    propTypeFilter,
    bhkFilter,
    debouncedLocation,
    debouncedBudgetMinLakhs,
    debouncedBudgetMaxLakhs,
    timelineFilter,
    hasReqFilter,
  ]);

  return (
    <div className="w-full max-w-7xl mx-auto min-w-0 space-y-4 sm:space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              {viewMode === "pipeline"
                ? "Lead Pipeline"
                : statusFilter === "closed_won"
                  ? "Closed Deals"
                  : statusFilter === "archived"
                    ? "Archived Leads"
                    : "Leads"}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              {totalCount} {statusFilter === "archived" ? "archived" : "active"}{" "}
              {totalCount === 1 ? "lead" : "leads"} · priorities, requirements &amp; follow-ups
            </p>
          </div>

          <Button
            size="sm"
            onClick={() => {
              setEditingLead(null);
              setFormOpen(true);
            }}
            className="sm:hidden shrink-0 min-h-[44px] px-3.5 bg-[#0F172A] hover:bg-slate-800 text-white font-semibold"
          >
            <Plus className="w-4 h-4 mr-1" />
            Add Lead
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            {[
              { id: "cards", label: "Cards", icon: LayoutGrid, mobileVisible: true },
              { id: "pipeline", label: "Pipeline", icon: Kanban, mobileVisible: true },
              { id: "table", label: "Table", icon: Table2, mobileVisible: false },
            ].map((v) => {
              const Icon = v.icon;
              const active = viewMode === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setViewMode(v.id as "cards" | "pipeline" | "table")}
                  className={`${
                    v.mobileVisible ? "inline-flex" : "hidden md:inline-flex"
                  } items-center gap-1 px-2.5 py-1.5 min-h-[36px] rounded-md text-xs font-medium ${
                    active ? "bg-[#0F172A] text-white" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {v.label}
                </button>
              );
            })}
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadLeads()}
            className="bg-white border-slate-200 text-slate-700 hover:bg-slate-50 min-h-[36px]"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>

          {canExportLeads && (
            <Button
              variant="outline"
              size="sm"
              disabled={exporting || totalCount === 0}
              onClick={handleExportCsv}
              className="bg-white border-slate-200 text-slate-700 hover:bg-slate-50 min-h-[36px]"
            >
              {exporting ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Download className="w-3.5 h-3.5 mr-1.5" />}
              <span className="hidden sm:inline">Export CSV</span>
              <span className="sm:hidden">CSV</span>
            </Button>
          )}

          <Button
            size="sm"
            onClick={() => {
              setEditingLead(null);
              setFormOpen(true);
            }}
            className="hidden sm:inline-flex bg-[#0F172A] hover:bg-slate-800 text-white font-semibold"
          >
            <Plus className="w-4 h-4 mr-1" />
            Add Lead
          </Button>
        </div>
      </div>

      {/* Filters Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 space-y-2.5 sm:space-y-3 shadow-2xs w-full min-w-0">
        {/* Search Input (Full-width on mobile; 2-col at 768px; 6-col at 1024px+) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div className="relative md:col-span-2 lg:col-span-2 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              placeholder="Search name, phone, email, project..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full h-11 md:h-9 bg-slate-50 border border-slate-200 focus:border-[#0F172A] rounded-lg pl-9 pr-3 text-base md:text-xs text-slate-900 placeholder:text-slate-400 outline-none"
            />
          </div>

          {/* Desktop Quick Selects */}
          <select
            aria-label="Filter by Status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as CrmLeadStatus | "all");
              setPage(1);
            }}
            className="hidden md:block h-9 bg-slate-50 border border-slate-200 rounded-lg px-2.5 text-xs text-slate-700 outline-none"
          >
            <option value="all">Active Leads (All Statuses)</option>
            {LEAD_STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="hidden md:block h-9 bg-slate-50 border border-slate-200 rounded-lg px-2.5 text-xs text-slate-700 outline-none"
          >
            <option value="all">All Priorities</option>
            <option value="hot">Hot</option>
            <option value="warm">Warm</option>
            <option value="cold">Cold</option>
          </select>

          <select
            aria-label="Filter by Source"
            value={sourceFilter}
            onChange={(e) => {
              setSourceFilter(e.target.value);
              setPage(1);
            }}
            className="hidden md:block h-9 bg-slate-50 border border-slate-200 rounded-lg px-2.5 text-xs text-slate-700 outline-none"
          >
            <option value="all">All Sources</option>
            {availableSources.map((src) => (
              <option key={src} value={src}>
                {src}
              </option>
            ))}
          </select>

          <div className="hidden md:flex gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowReqFilters((v) => !v)}
              className="flex-1 h-9 bg-slate-50 border-slate-200 text-slate-700 text-xs"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 mr-1.5" />
              More Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
            </Button>
            {(searchInput || activeFilterCount > 0) && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={resetFilters}
                className="h-9 px-2.5 bg-white border-slate-200 text-slate-500"
                title="Reset filters"
              >
                <X className="w-3.5 h-3.5" />
              </Button>
            )}
          </div>
        </div>

        {/* Mobile Horizontally Scrollable Quick Filters */}
        <div className="md:hidden flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none -mx-0.5 px-0.5">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className={`inline-flex items-center gap-1.5 shrink-0 h-10 px-3 rounded-lg border text-xs font-semibold ${
              activeFilterCount > 0
                ? "bg-[#0F172A] text-white border-[#0F172A]"
                : "bg-slate-50 text-slate-700 border-slate-200"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            More Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
          </button>

          <select
            aria-label="Mobile Filter by Status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as CrmLeadStatus | "all");
              setPage(1);
            }}
            className="shrink-0 h-10 py-0 bg-slate-50 border border-slate-200 rounded-lg px-2.5 text-xs font-medium text-slate-700 outline-none max-w-[150px]"
          >
            <option value="all">Active Leads (All)</option>
            {LEAD_STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Mobile Filter by Priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="shrink-0 h-10 py-0 bg-slate-50 border border-slate-200 rounded-lg px-2.5 text-xs font-medium text-slate-700 outline-none"
          >
            <option value="all">Priority: All</option>
            <option value="hot">Hot</option>
            <option value="warm">Warm</option>
            <option value="cold">Cold</option>
          </select>

          <select
            aria-label="Mobile Filter by Source"
            value={sourceFilter}
            onChange={(e) => {
              setSourceFilter(e.target.value);
              setPage(1);
            }}
            className="shrink-0 h-10 py-0 bg-slate-50 border border-slate-200 rounded-lg px-2.5 text-xs font-medium text-slate-700 outline-none max-w-[140px]"
          >
            <option value="all">All Sources</option>
            {availableSources.map((src) => (
              <option key={src} value={src}>
                {src}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              setFollowUpOnly((v) => !v);
              setPage(1);
            }}
            className={`shrink-0 h-10 px-3 rounded-lg border text-xs font-medium ${
              followUpOnly
                ? "bg-amber-50 text-amber-800 border-amber-300"
                : "bg-slate-50 text-slate-700 border-slate-200"
            }`}
          >
            Has Follow-up
          </button>

          {(searchInput || activeFilterCount > 0) && (
            <button
              type="button"
              onClick={resetFilters}
              className="shrink-0 h-10 px-3 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs font-medium inline-flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              Reset
            </button>
          )}
        </div>

        {showReqFilters && (
          <div className="hidden md:grid grid-cols-2 lg:grid-cols-4 gap-2.5 pt-3 border-t border-slate-100">
            <select
              aria-label="Filter by Owner"
              value={ownerFilter}
              onChange={(e) => {
                setOwnerFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 bg-slate-50 border border-slate-200 rounded-lg px-2.5 text-xs text-slate-700"
            >
              <option value="all">All Owners</option>
              <option value="unassigned">Unassigned</option>
              {staffDirectory.map((s) => (
                <option key={s.user_id} value={s.user_id}>
                  {s.full_name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by Requirement Type"
              value={reqTypeFilter}
              onChange={(e) => {
                setReqTypeFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 bg-slate-50 border border-slate-200 rounded-lg px-2.5 text-xs text-slate-700"
            >
              <option value="all">Real Estate / Interior Category</option>
              {REQUIREMENT_TYPE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by Property Type"
              value={propTypeFilter}
              onChange={(e) => {
                setPropTypeFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 bg-slate-50 border border-slate-200 rounded-lg px-2.5 text-xs text-slate-700"
            >
              <option value="all">All Property Types</option>
              {PROPERTY_TYPE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by BHK"
              value={bhkFilter}
              onChange={(e) => {
                setBhkFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 bg-slate-50 border border-slate-200 rounded-lg px-2.5 text-xs text-slate-700"
            >
              <option value="all">All BHK</option>
              {[1, 2, 3, 4, 5].map((b) => (
                <option key={b} value={String(b)}>
                  {b === 5 ? "5+ BHK" : `${b} BHK`}
                </option>
              ))}
            </select>

            <input
              type="text"
              placeholder="Location (e.g. Kokapet)"
              value={locationInput}
              onChange={(e) => setLocationInput(e.target.value)}
              className="h-9 bg-slate-50 border border-slate-200 rounded-lg px-3 text-xs text-slate-800"
            />

            <input
              type="number"
              min="0"
              placeholder="Min Budget (₹ Lakhs)"
              value={budgetMinLakhs}
              onChange={(e) => setBudgetMinLakhs(e.target.value)}
              className="h-9 bg-slate-50 border border-slate-200 rounded-lg px-3 text-xs text-slate-800"
            />

            <input
              type="number"
              min="0"
              placeholder="Max Budget (₹ Lakhs)"
              value={budgetMaxLakhs}
              onChange={(e) => setBudgetMaxLakhs(e.target.value)}
              className="h-9 bg-slate-50 border border-slate-200 rounded-lg px-3 text-xs text-slate-800"
            />

            <select
              aria-label="Filter by Timeline"
              value={timelineFilter}
              onChange={(e) => {
                setTimelineFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 bg-slate-50 border border-slate-200 rounded-lg px-2.5 text-xs text-slate-700"
            >
              <option value="all">All Timelines</option>
              {BUYING_TIMELINE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>

            <input
              type="date"
              aria-label="Created From Date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="h-9 bg-slate-50 border border-slate-200 rounded-lg px-2.5 text-xs text-slate-700"
            />

            <input
              type="date"
              aria-label="Created To Date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="h-9 bg-slate-50 border border-slate-200 rounded-lg px-2.5 text-xs text-slate-700"
            />

            <label className="h-9 bg-slate-50 border border-slate-200 rounded-lg px-3 flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={followUpOnly}
                onChange={(e) => {
                  setFollowUpOnly(e.target.checked);
                  setPage(1);
                }}
                className="rounded border-slate-300"
              />
              Has Follow-up Scheduled
            </label>
          </div>
        )}
      </div>

      {statusFilter === "archived" && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <Archive className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              Viewing <strong>Archived</strong> leads. All notes, activities, WhatsApp chats, follow-ups, and bookings are preserved. Click <strong>Restore</strong> to bring a customer back to Active Leads.
            </span>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setStatusFilter("all");
              setPage(1);
            }}
            className="h-7 bg-white border-amber-300 text-amber-900 hover:bg-amber-100"
          >
            Back to Active Leads
          </Button>
        </div>
      )}

      {/* Main Content: Mobile always uses Full-Width Cards (unless Pipeline); Desktop uses Cards | Pipeline | Table */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl py-16 text-center text-slate-500 text-sm">
          <Loader2 className="w-6 h-6 animate-spin text-[#0F172A] mx-auto mb-2" />
          Loading CRM leads...
        </div>
      ) : visibleLeads.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl py-16 text-center text-slate-500 text-sm">
          No leads match your current filters.
        </div>
      ) : viewMode === "pipeline" ? (
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4 w-full min-w-0">
          {[
            "new",
            "contacted",
            "not_lifting",
            "qualified",
            "site_visit_scheduled",
            "site_visit_done",
            "negotiation",
            "closed_won",
            "closed_lost",
            "channel_partner",
          ].map(
            (stage) => {
              const stageLeads = visibleLeads.filter((l) => l.status === stage);
              return (
                <div key={stage} className="bg-white border border-slate-200 rounded-xl p-3 space-y-2.5 min-w-0">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                      {getLeadStatusLabel(stage)}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
                      {stageLeads.length}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {stageLeads.length === 0 ? (
                      <div className="py-4 text-center text-[11px] text-slate-400">No leads</div>
                    ) : (
                      stageLeads.map((l) => (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => {
                            setSelectedLead(l);
                            setDetailOpen(true);
                          }}
                          className="w-full text-left p-2.5 rounded-lg border border-slate-200 hover:border-slate-300 bg-slate-50/60"
                        >
                          <div className="text-xs font-semibold text-slate-900 truncate">{l.full_name || l.phone}</div>
                          <div className="text-[11px] text-slate-500 truncate">{l.project_name || l.phone}</div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              );
            }
          )}
        </div>
      ) : (
        <>
          {/* Full-width stacked customer cards: visible in Cards mode always, AND on mobile (< md) even when Table is selected on desktop */}
          <div
            className={`${
              viewMode === "table" ? "grid md:hidden" : "grid"
            } grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4 w-full min-w-0`}
          >
            {visibleLeads.map((lead) => {
              const req = requirementsByLeadId[lead.id];
              const prio = getLeadTemperature(lead.status);
              const isOverdue = lead.follow_up_at && new Date(lead.follow_up_at).getTime() < Date.now();
              const loc = req?.preferred_locations?.length ? req.preferred_locations.join(", ") : lead.preferred_location;
              const bhk = req?.bhk_configs?.length ? `${req.bhk_configs.join("/")} BHK` : lead.looking_for;
              const propTypeLabel = formatLeadPropertyTypeLabel(lead.property_type || req?.property_type);
              return (
                <div
                  key={lead.id}
                  className="w-full min-w-0 bg-white border border-slate-200 rounded-xl p-4 hover:border-slate-300 transition-colors shadow-2xs flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2.5 min-w-0">
                    <div className="flex items-start justify-between gap-2 min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedLead(lead);
                          setDetailOpen(true);
                        }}
                        className="text-left group min-w-0 flex-1"
                      >
                        <div className="font-semibold text-base sm:text-sm text-slate-900 group-hover:underline break-words">
                          {lead.full_name || "Unnamed Prospect"}
                        </div>
                        <div className="text-xs font-mono text-slate-500 mt-0.5">{lead.phone}</div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-semibold uppercase ${
                            PRIORITY_BADGE[prio] ?? PRIORITY_BADGE.warm
                          }`}
                        >
                          {prio === "hot" && <Flame className="w-2.5 h-2.5" />}
                          {prio}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span
                        className={`px-2 py-0.5 rounded-md border font-medium ${
                          LIGHT_STATUS_BADGE[lead.status] ?? LIGHT_STATUS_BADGE.new
                        }`}
                      >
                        {getLeadStatusLabel(lead.status)}
                      </span>
                      {propTypeLabel && (
                        <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 font-medium">
                          {propTypeLabel}
                        </span>
                      )}
                      {bhk && (
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium break-words max-w-full">
                          {bhk}
                        </span>
                      )}
                      {loc && (
                        <span className="inline-flex items-center gap-0.5 text-slate-600 max-w-full break-words">
                          <MapPin className="w-3 h-3 shrink-0 text-slate-400" />
                          <span>{loc}</span>
                        </span>
                      )}
                    </div>

                    {(req?.budget_min_inr != null || req?.budget_max_inr != null || lead.project_name) && (
                      <div className="text-xs text-slate-600 flex flex-wrap items-center gap-2">
                        {lead.project_name && <span className="font-medium text-slate-800">{lead.project_name}</span>}
                        {(req?.budget_min_inr != null || req?.budget_max_inr != null) && (
                          <span className="text-emerald-700 font-semibold">
                            {formatBudgetRange(req.budget_min_inr, req.budget_max_inr)}
                          </span>
                        )}
                      </div>
                    )}

                    {lead.follow_up_at && (
                      <div
                        className={`flex items-center gap-1.5 text-[11px] font-medium rounded-lg px-2.5 py-1.5 border ${
                          isOverdue
                            ? "text-red-700 bg-red-50 border-red-200"
                            : "text-slate-700 bg-slate-50 border-slate-200"
                        }`}
                      >
                        {isOverdue ? (
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <CalendarClock className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                        )}
                        <span className="min-w-0 break-words">
                          {isOverdue ? "Follow-up overdue: " : "Next follow-up: "}
                          {formatDisplayDateTime(lead.follow_up_at)}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="pt-2.5 border-t border-slate-100 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                      <span>Updated {formatDisplayDateTime(lead.updated_at || lead.created_at)}</span>
                      <span className="capitalize">{lead.source}</span>
                    </div>

                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <a
                          href={formatTelHref(lead.phone)}
                          className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          Call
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
                          className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          WhatsApp
                        </a>
                      </div>

                      <div className="flex items-center gap-2 min-w-0">
                        <select
                          aria-label={`Change status for ${lead.full_name || lead.phone}`}
                          value={lead.status}
                          onChange={(e) => void handleInlineStatusChange(lead.id, e.target.value as CrmLeadStatus)}
                          className="flex-1 min-w-0 h-10 sm:h-9 py-0 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 outline-none"
                        >
                          {LEAD_STATUS_OPTIONS.map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          title="Schedule Follow-Up"
                          aria-label="Schedule Follow-Up"
                          onClick={() => setWorkflowRequest({ type: "schedule_followup", lead })}
                          className="min-h-[40px] min-w-[40px] sm:min-h-[36px] sm:min-w-[36px] inline-flex items-center justify-center rounded-lg border border-purple-200 bg-purple-50 text-purple-700 hover:bg-purple-100 shrink-0"
                        >
                          <CalendarClock className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Edit Lead"
                          aria-label="Edit Lead"
                          onClick={() => {
                            setEditingLead(lead);
                            setFormOpen(true);
                          }}
                          className="min-h-[40px] min-w-[40px] sm:min-h-[36px] sm:min-w-[36px] inline-flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 shrink-0"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {lead.status === "archived" ? (
                          <button
                            type="button"
                            title="Restore Lead"
                            aria-label="Restore Lead"
                            onClick={() => void handleQuickRestore(lead)}
                            className="min-h-[40px] sm:min-h-[36px] px-2.5 inline-flex items-center justify-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 shrink-0"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Restore</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            title="Archive Lead"
                            aria-label="Archive Lead"
                            onClick={() => void handleQuickArchive(lead)}
                            className="min-h-[40px] min-w-[40px] sm:min-h-[36px] sm:min-w-[36px] inline-flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-amber-50 hover:text-amber-800 hover:border-amber-200 shrink-0"
                          >
                            <Archive className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          title="Details & Requirements"
                          aria-label="Details & Requirements"
                          onClick={() => {
                            setSelectedLead(lead);
                            setDetailOpen(true);
                          }}
                          className="min-h-[40px] px-2.5 sm:min-h-[36px] inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>More</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table View (hidden on mobile < md so narrow columns never squeeze on phone) */}
          {viewMode === "table" && (
            <div className="hidden md:block bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
              <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Leads directory table">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-3 px-4">Customer</th>
                      <th className="py-3 px-4">Requirement &amp; Project</th>
                      <th className="py-3 px-4">Owner</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Follow-Up</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {visibleLeads.map((lead) => {
                      const owner = lead.assigned_to ? staffLookup.get(lead.assigned_to) : null;
                      const req = requirementsByLeadId[lead.id];
                      const followUpOverdue = lead.follow_up_at && new Date(lead.follow_up_at).getTime() < Date.now();
                      return (
                        <tr
                          key={lead.id}
                          onClick={() => {
                            setSelectedLead(lead);
                            setDetailOpen(true);
                          }}
                          className="hover:bg-slate-50 cursor-pointer"
                        >
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-900">{lead.full_name || "Unnamed Prospect"}</div>
                            <div className="text-slate-500 font-mono">{lead.phone}</div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="text-slate-700 font-medium">
                              {[
                                formatLeadPropertyTypeLabel(lead.property_type || req?.property_type),
                                lead.project_name || lead.looking_for || "General",
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </div>
                            {(req?.budget_min_inr != null || req?.budget_max_inr != null) && (
                              <div className="text-emerald-700 font-medium">
                                {formatBudgetRange(req.budget_min_inr, req.budget_max_inr)}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-slate-600">
                            <span className="inline-flex items-center gap-1">
                              <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                              {owner ? owner.full_name : "Unassigned"}
                            </span>
                          </td>
                          <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                            <select
                              aria-label={`Status for ${lead.full_name || lead.phone}`}
                              value={lead.status}
                              onChange={(e) => void handleInlineStatusChange(lead.id, e.target.value as CrmLeadStatus)}
                              className={`text-xs font-medium px-2 py-1 rounded-md border outline-none ${
                                LIGHT_STATUS_BADGE[lead.status] ?? LIGHT_STATUS_BADGE.new
                              }`}
                            >
                              {LEAD_STATUS_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3 px-4 text-slate-500">
                            {lead.follow_up_at ? (
                              <span className={followUpOverdue ? "text-red-600 font-medium" : "text-slate-600"}>
                                <CalendarClock className="inline w-3 h-3 mr-1" />
                                {formatDisplayDateTime(lead.follow_up_at)}
                              </span>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="inline-flex items-center gap-1">
                              <a href={formatTelHref(lead.phone)} className="p-1.5 rounded border border-slate-200 text-slate-700 hover:bg-slate-50">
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
                                className="p-1.5 rounded border border-emerald-200 text-emerald-700 bg-emerald-50 hover:bg-emerald-100"
                              >
                                <MessageSquare className="w-3.5 h-3.5" />
                              </a>
                              <button
                                type="button"
                                title="Schedule Follow-Up"
                                aria-label="Schedule Follow-Up"
                                onClick={() => setWorkflowRequest({ type: "schedule_followup", lead })}
                                className="p-1.5 rounded border border-purple-200 bg-purple-50 text-purple-700 hover:bg-purple-100"
                              >
                                <CalendarClock className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                title="Edit Lead"
                                onClick={() => {
                                  setEditingLead(lead);
                                  setFormOpen(true);
                                }}
                                className="p-1.5 rounded border border-slate-200 text-slate-700 hover:bg-slate-50"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Mobile Bottom Sheet for Advanced Filters */}
      <Sheet open={mobileFiltersOpen} onOpenChange={setMobileFiltersOpen}>
        <SheetContent
          side="bottom"
          className="bg-white text-slate-900 border-t border-slate-200 rounded-t-2xl p-0 max-h-[88dvh] flex flex-col overscroll-contain"
        >
          <SheetHeader className="px-4 py-3.5 border-b border-slate-200 text-left shrink-0 pr-12">
            <SheetTitle className="text-base font-bold text-slate-900">Filter Leads</SheetTitle>
            <SheetDescription className="text-xs text-slate-500">
              Narrow down leads by status, category, owner, date range &amp; requirements.
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-4 space-y-3 text-sm">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Status</label>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as CrmLeadStatus | "all");
                  setPage(1);
                }}
                className="w-full h-11 rounded-lg border border-slate-200 bg-slate-50 px-3 text-base text-slate-900"
              >
                <option value="all">All Statuses</option>
                {LEAD_STATUS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Priority</label>
                <select
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value)}
                  className="w-full h-11 rounded-lg border border-slate-200 bg-slate-50 px-3 text-base text-slate-900"
                >
                  <option value="all">All</option>
                  <option value="hot">Hot</option>
                  <option value="warm">Warm</option>
                  <option value="cold">Cold</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Category</label>
                <select
                  value={reqTypeFilter}
                  onChange={(e) => {
                    setReqTypeFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full h-11 rounded-lg border border-slate-200 bg-slate-50 px-3 text-base text-slate-900"
                >
                  <option value="all">All Categories</option>
                  {REQUIREMENT_TYPE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Source</label>
                <select
                  value={sourceFilter}
                  onChange={(e) => {
                    setSourceFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full h-11 rounded-lg border border-slate-200 bg-slate-50 px-3 text-base text-slate-900"
                >
                  <option value="all">All Sources</option>
                  {availableSources.map((src) => (
                    <option key={src} value={src}>{src}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Lead Owner</label>
                <select
                  value={ownerFilter}
                  onChange={(e) => {
                    setOwnerFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full h-11 rounded-lg border border-slate-200 bg-slate-50 px-3 text-base text-slate-900"
                >
                  <option value="all">All Owners</option>
                  <option value="unassigned">Unassigned</option>
                  {staffDirectory.map((s) => (
                    <option key={s.user_id} value={s.user_id}>{s.full_name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Date From</label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => {
                    setDateFrom(e.target.value);
                    setPage(1);
                  }}
                  className="w-full h-11 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Date To</label>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => {
                    setDateTo(e.target.value);
                    setPage(1);
                  }}
                  className="w-full h-11 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Property Type</label>
                <select
                  value={propTypeFilter}
                  onChange={(e) => {
                    setPropTypeFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full h-11 rounded-lg border border-slate-200 bg-slate-50 px-3 text-base text-slate-900"
                >
                  <option value="all">All Types</option>
                  {PROPERTY_TYPE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">BHK</label>
                <select
                  value={bhkFilter}
                  onChange={(e) => {
                    setBhkFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full h-11 rounded-lg border border-slate-200 bg-slate-50 px-3 text-base text-slate-900"
                >
                  <option value="all">All BHK</option>
                  {[1, 2, 3, 4, 5].map((b) => (
                    <option key={b} value={String(b)}>{b === 5 ? "5+ BHK" : `${b} BHK`}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Preferred Location</label>
              <input
                type="text"
                placeholder="e.g. Kokapet / Neopolis"
                value={locationInput}
                onChange={(e) => setLocationInput(e.target.value)}
                className="w-full h-11 rounded-lg border border-slate-200 bg-slate-50 px-3 text-base text-slate-900"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Min Budget (₹L)</label>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  placeholder="Min Lakhs"
                  value={budgetMinLakhs}
                  onChange={(e) => setBudgetMinLakhs(e.target.value)}
                  className="w-full h-11 rounded-lg border border-slate-200 bg-slate-50 px-3 text-base text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Max Budget (₹L)</label>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  placeholder="Max Lakhs"
                  value={budgetMaxLakhs}
                  onChange={(e) => setBudgetMaxLakhs(e.target.value)}
                  className="w-full h-11 rounded-lg border border-slate-200 bg-slate-50 px-3 text-base text-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Timeline</label>
                <select
                  value={timelineFilter}
                  onChange={(e) => {
                    setTimelineFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full h-11 rounded-lg border border-slate-200 bg-slate-50 px-3 text-base text-slate-900"
                >
                  <option value="all">All Timelines</option>
                  {BUYING_TIMELINE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Has Requirement</label>
                <select
                  value={hasReqFilter}
                  onChange={(e) => {
                    setHasReqFilter(e.target.value as "all" | "yes" | "no");
                    setPage(1);
                  }}
                  className="w-full h-11 rounded-lg border border-slate-200 bg-slate-50 px-3 text-base text-slate-900"
                >
                  <option value="all">Any</option>
                  <option value="yes">With Profile</option>
                  <option value="no">Without Profile</option>
                </select>
              </div>
            </div>

            <label className="h-11 bg-slate-50 border border-slate-200 rounded-lg px-3 flex items-center gap-2.5 text-sm font-medium text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={followUpOnly}
                onChange={(e) => {
                  setFollowUpOnly(e.target.checked);
                  setPage(1);
                }}
                className="w-4 h-4 rounded border-slate-300"
              />
              Has Follow-up Scheduled
            </label>
          </div>

          <div className="px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-slate-200 bg-white flex items-center gap-2.5 shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                resetFilters();
                setMobileFiltersOpen(false);
              }}
              className="flex-1 h-11 bg-white border-slate-300 text-slate-700 hover:bg-slate-50 hover:text-slate-900 font-medium"
            >
              Reset
            </Button>
            <Button
              type="button"
              onClick={() => setMobileFiltersOpen(false)}
              className="flex-1 h-11 bg-[#0F172A] hover:bg-slate-800 text-white font-semibold"
            >
              Apply Filters
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Server-Side Pagination */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 py-3 bg-white border border-slate-200 rounded-xl text-xs text-slate-500">
        <div>
          Showing <span className="text-slate-900 font-semibold">{totalCount === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}</span>–
          <span className="text-slate-900 font-semibold">{Math.min(page * PAGE_SIZE, totalCount)}</span> of{" "}
          <span className="text-slate-900 font-semibold">{totalCount}</span> leads
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="h-8 bg-white border-slate-200 text-slate-700"
          >
            <ChevronLeft className="w-4 h-4 mr-1" />
            Previous
          </Button>
          <span className="px-2 text-slate-700 font-medium">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages || loading}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="h-8 bg-white border-slate-200 text-slate-700"
          >
            Next
            <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
        </div>
      </div>

      {/* Create / Edit Lead Dialog */}
      <LeadFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        lead={editingLead}
        staffDirectory={staffDirectory}
        projects={projects}
        canAssignLeads={canAssignLeads}
        defaultOwnerId={defaultOwnerId}
        onSaved={handleLeadSaved}
        onOpenExistingLead={(existingLeadId) => {
          void fetchLeadById(existingLeadId).then((found) => {
            if (found) {
              setSelectedLead(found);
              setDetailOpen(true);
            }
          });
        }}
        onSwitchToEditLead={(existingLeadId) => {
          void fetchLeadById(existingLeadId).then((found) => {
            if (found) {
              setEditingLead(found);
              setFormOpen(true);
            }
          });
        }}
        onWorkflowStatusRequested={(savedLead, targetStatus) => {
          if (
            targetStatus === "site_visit_scheduled" ||
            targetStatus === "site_visit_done" ||
            targetStatus === "closed_won" ||
            targetStatus === "closed_lost"
          ) {
            setWorkflowRequest({ type: targetStatus, lead: savedLead });
          }
        }}
      />

      <LeadStatusActionModals
        request={workflowRequest}
        onClose={() => setWorkflowRequest(null)}
        staffDirectory={staffDirectory}
        projects={projects}
        defaultOwnerId={defaultOwnerId}
        onWorkflowCompleted={(updatedLead, message, followUpNext) => {
          toast({ title: "Workflow completed", description: message });
          if (updatedLead) {
            if (selectedLead?.id === updatedLead.id) setSelectedLead(updatedLead);
            setLeads((prev) => prev.map((l) => (l.id === updatedLead.id ? updatedLead : l)));
          }
          void loadLeads();
          if (followUpNext) {
            setWorkflowRequest({
              type: "schedule_followup",
              lead: followUpNext,
              defaultPurpose: "Post-site-visit follow-up",
            });
          } else {
            setWorkflowRequest(null);
          }
        }}
      />

      {/* Lead Detail & Append-Only Activity Timeline Sheet */}
      <LeadDetailSheet
        lead={selectedLead}
        open={detailOpen}
        onOpenChange={(nextOpen) => {
          setDetailOpen(nextOpen);
          if (!nextOpen && searchParams.has("leadId")) {
            const nextParams = new URLSearchParams(searchParams);
            nextParams.delete("leadId");
            setSearchParams(nextParams, { replace: true });
          }
        }}
        staffDirectory={staffDirectory}
        staffLookup={staffLookup}
        canAssignLeads={canAssignLeads}
        onLeadUpdated={handleLeadUpdatedInDrawer}
        onRequirementUpdated={(leadId, req) => {
          setRequirementsByLeadId((prev) => ({ ...prev, [leadId]: req }));
        }}
        onEditClick={(leadToEdit) => {
          setEditingLead(leadToEdit);
          setFormOpen(true);
        }}
      />
    </div>
  );
};

export default CrmLeadsPage;
