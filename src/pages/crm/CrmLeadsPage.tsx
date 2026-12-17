import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import type { CrmLead, CrmLeadRequirement, CrmLeadStatus, StaffProfile } from "@/types/crm";
import { useCrmAuth } from "@/contexts/CrmAuthContext";
import { useToast } from "@/hooks/use-toast";
import {
  exportLeadsToCsv,
  fetchDistinctLeadSources,
  fetchLeadById,
  fetchPaginatedLeads,
  fetchProjectsDirectory,
  fetchStaffDirectory,
  updateCrmLead,
  type CrmProjectOption,
} from "@/lib/crmLeadsService";
import { formatBudgetRange } from "@/lib/propertyMatchingEngine";
import { LeadFormDialog } from "@/components/crm/leads/LeadFormDialog";
import { LeadDetailSheet } from "@/components/crm/leads/LeadDetailSheet";
import {
  BUYING_TIMELINE_OPTIONS,
  formatDisplayDateTime,
  formatTelHref,
  formatWhatsAppHref,
  getStatusBadgeClass,
  LEAD_STATUS_OPTIONS,
  PROPERTY_TYPE_OPTIONS,
  REQUIREMENT_TYPE_OPTIONS,
} from "@/components/crm/leads/leadConstants";
import { Button } from "@/components/ui/button";
import {
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  Filter,
  Loader2,
  MapPin,
  MessageSquare,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  UserCheck,
  Users,
  X,
} from "lucide-react";

const PAGE_SIZE = 20;

export const CrmLeadsPage: React.FC = () => {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, canAssignLeads, canExportLeads, role } = useCrmAuth();
  const { toast } = useToast();

  const isFollowUpRoute = location.pathname.includes("/follow-ups");

  const [leads, setLeads] = useState<CrmLead[]>([]);
  const [requirementsByLeadId, setRequirementsByLeadId] = useState<Record<string, CrmLeadRequirement>>({});
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [searchInput, setSearchInput] = useState(searchParams.get("search") || "");
  const [debouncedSearch, setDebouncedSearch] = useState(searchParams.get("search") || "");
  const [statusFilter, setStatusFilter] = useState<CrmLeadStatus | "all">("all");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [ownerFilter, setOwnerFilter] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [followUpOnly, setFollowUpOnly] = useState<boolean>(isFollowUpRoute);

  // Phase 3 Requirement Filters
  const [showReqFilters, setShowReqFilters] = useState(false);
  const [reqTypeFilter, setReqTypeFilter] = useState<string>("all");
  const [propTypeFilter, setPropTypeFilter] = useState<string>("all");
  const [bhkFilter, setBhkFilter] = useState<string>("all");
  const [locationInput, setLocationInput] = useState<string>("");
  const [debouncedLocation, setDebouncedLocation] = useState<string>("");
  const [budgetMinLakhs, setBudgetMinLakhs] = useState<string>("");
  const [budgetMaxLakhs, setBudgetMaxLakhs] = useState<string>("");
  const [debouncedBudgetMinLakhs, setDebouncedBudgetMinLakhs] = useState<string>("");
  const [debouncedBudgetMaxLakhs, setDebouncedBudgetMaxLakhs] = useState<string>("");
  const [timelineFilter, setTimelineFilter] = useState<string>("all");
  const [hasReqFilter, setHasReqFilter] = useState<"all" | "yes" | "no">("all");

  const [staffDirectory, setStaffDirectory] = useState<StaffProfile[]>([]);
  const [projects, setProjects] = useState<CrmProjectOption[]>([]);
  const [availableSources, setAvailableSources] = useState<string[]>([]);
  const [exporting, setExporting] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<CrmLead | null>(null);
  const [selectedLead, setSelectedLead] = useState<CrmLead | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  useEffect(() => {
    setFollowUpOnly(isFollowUpRoute);
    setPage(1);
  }, [isFollowUpRoute]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
      setDebouncedLocation(locationInput);
      setDebouncedBudgetMinLakhs(budgetMinLakhs);
      setDebouncedBudgetMaxLakhs(budgetMaxLakhs);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput, locationInput, budgetMinLakhs, budgetMaxLakhs]);

  useEffect(() => {
    const loadReferenceData = async () => {
      try {
        const [staffList, projList, sources] = await Promise.all([
          fetchStaffDirectory().catch(() => []),
          fetchProjectsDirectory().catch(() => []),
          fetchDistinctLeadSources().catch(() => []),
        ]);
        setStaffDirectory(staffList);
        setProjects(projList);
        setAvailableSources(sources);
      } catch {
        // non-fatal reference lookup failure
      }
    };
    void loadReferenceData();
  }, []);

  const staffLookup = useMemo(() => {
    const map = new Map<string, StaffProfile>();
    staffDirectory.forEach((s) => map.set(s.user_id, s));
    return map;
  }, [staffDirectory]);

  const defaultOwnerId = useMemo(() => {
    const defaultAdmin = staffDirectory.find((s) => s.is_active && s.is_default_owner);
    return defaultAdmin?.user_id ?? (role === "admin" ? user?.id ?? null : null);
  }, [staffDirectory, role, user]);

  const parsedBudgetMinInr = useMemo(() => {
    const num = Number(debouncedBudgetMinLakhs);
    return debouncedBudgetMinLakhs.trim() && Number.isFinite(num) && num >= 0
      ? Math.round(num * 100000)
      : null;
  }, [debouncedBudgetMinLakhs]);

  const parsedBudgetMaxInr = useMemo(() => {
    const num = Number(debouncedBudgetMaxLakhs);
    return debouncedBudgetMaxLakhs.trim() && Number.isFinite(num) && num >= 0
      ? Math.round(num * 100000)
      : null;
  }, [debouncedBudgetMaxLakhs]);

  const parsedBhkFilter = useMemo(() => {
    if (bhkFilter === "all") return null;
    const num = Number(bhkFilter);
    return Number.isInteger(num) && num > 0 ? num : null;
  }, [bhkFilter]);

  const activeFiltersPayload = useMemo(
    () => ({
      search: debouncedSearch,
      status: statusFilter,
      source: sourceFilter,
      assignedTo: ownerFilter,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
      followUpOnly,
      requirementType: reqTypeFilter,
      propertyType: propTypeFilter,
      bhk: parsedBhkFilter,
      location: debouncedLocation,
      budgetMinInr: parsedBudgetMinInr,
      budgetMaxInr: parsedBudgetMaxInr,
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
      parsedBhkFilter,
      debouncedLocation,
      parsedBudgetMinInr,
      parsedBudgetMaxInr,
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

  // Support deep link ?leadId=... from WhatsApp Inbox or Dashboard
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

  const handleInlineStatusChange = async (leadId: string, newStatus: CrmLeadStatus) => {
    const previous = leads.find((l) => l.id === leadId)?.status;
    setLeads((prev) => prev.map((l) => (l.id === leadId ? { ...l, status: newStatus } : l)));
    try {
      const updated = await updateCrmLead(leadId, { status: newStatus });
      setLeads((prev) => prev.map((l) => (l.id === leadId ? updated : l)));
      if (selectedLead?.id === leadId) setSelectedLead(updated);
      toast({ title: "Status updated", description: `Lead marked as ${newStatus.replace(/_/g, " ")}.` });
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
    if (selectedLead?.id === savedLead.id) {
      setSelectedLead(savedLead);
    }
    void loadLeads();
  };

  const handleLeadUpdatedInDrawer = (updated: CrmLead) => {
    setSelectedLead(updated);
    setLeads((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
  };

  const handleExportCsv = async () => {
    if (!canExportLeads) return;
    setExporting(true);
    try {
      const exportedCount = await exportLeadsToCsv(activeFiltersPayload, staffLookup);
      toast({
        title: "CSV export ready",
        description: `Exported ${exportedCount} lead${exportedCount === 1 ? "" : "s"}.`,
      });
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
    if (searchParams.has("search") || searchParams.has("leadId")) {
      setSearchParams({});
    }
  };

  const activeReqFilterCount = [
    reqTypeFilter !== "all",
    propTypeFilter !== "all",
    bhkFilter !== "all",
    Boolean(debouncedLocation),
    Boolean(debouncedBudgetMinLakhs),
    Boolean(debouncedBudgetMaxLakhs),
    timelineFilter !== "all",
    hasReqFilter !== "all",
  ].filter(Boolean).length;

  const hasActiveFilters =
    Boolean(debouncedSearch) ||
    statusFilter !== "all" ||
    sourceFilter !== "all" ||
    ownerFilter !== "all" ||
    Boolean(dateFrom) ||
    Boolean(dateTo) ||
    (followUpOnly && !isFollowUpRoute) ||
    activeReqFilterCount > 0;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-100 flex items-center gap-2.5">
            {isFollowUpRoute ? (
              <CalendarClock className="w-6 h-6 text-amber-500" />
            ) : (
              <Users className="w-6 h-6 text-amber-500" />
            )}
            {isFollowUpRoute ? "Scheduled Follow-Ups" : "Leads Directory"}
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            {isFollowUpRoute
              ? "Active prospects with scheduled callbacks and site visit reminders."
              : "Unified lead management with team ownership, inline workflow actions, and immutable activity history."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadLeads()}
            className="border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800"
          >
            <RefreshCw className={`w-4 h-4 mr-1.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>

          {canExportLeads && (
            <Button
              variant="outline"
              size="sm"
              disabled={exporting || totalCount === 0}
              onClick={handleExportCsv}
              className="border-slate-800 bg-slate-900 text-slate-200 hover:bg-slate-800"
            >
              {exporting ? (
                <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
              ) : (
                <Download className="w-4 h-4 mr-1.5 text-amber-400" />
              )}
              Export CSV
            </Button>
          )}

          <Button
            size="sm"
            onClick={() => {
              setEditingLead(null);
              setFormOpen(true);
            }}
            className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            New Lead
          </Button>
        </div>
      </div>

      {/* Search & Multi-Facet Filters */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="relative md:col-span-4">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search name, phone, email, or project..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full h-9 bg-slate-950 border border-slate-800 focus:border-amber-500/60 rounded-lg pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter by Source"
              value={sourceFilter}
              onChange={(e) => {
                setSourceFilter(e.target.value);
                setPage(1);
              }}
              className="w-full h-9 bg-slate-950 border border-slate-800 rounded-lg px-2.5 text-xs text-slate-200 outline-none focus:border-amber-500"
            >
              <option value="all">All Sources</option>
              {availableSources.map((src) => (
                <option key={src} value={src}>
                  {src}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter by Owner"
              value={ownerFilter}
              onChange={(e) => {
                setOwnerFilter(e.target.value);
                setPage(1);
              }}
              className="w-full h-9 bg-slate-950 border border-slate-800 rounded-lg px-2.5 text-xs text-slate-200 outline-none focus:border-amber-500"
            >
              <option value="all">All Owners</option>
              <option value="unassigned">Unassigned</option>
              {staffDirectory.map((staff) => (
                <option key={staff.user_id} value={staff.user_id}>
                  {staff.full_name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <input
              aria-label="Created From Date"
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="w-full h-9 bg-slate-950 border border-slate-800 rounded-lg px-2.5 text-xs text-slate-200 outline-none focus:border-amber-500"
            />
          </div>

          <div className="md:col-span-2">
            <input
              aria-label="Created To Date"
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="w-full h-9 bg-slate-950 border border-slate-800 rounded-lg px-2.5 text-xs text-slate-200 outline-none focus:border-amber-500"
            />
          </div>
        </div>

        {/* Status Chips + Follow-up Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800/70">
          <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
            <Filter className="w-3.5 h-3.5 text-slate-500 shrink-0 mr-1" />
            <button
              type="button"
              onClick={() => {
                setStatusFilter("all");
                setPage(1);
              }}
              className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                statusFilter === "all"
                  ? "bg-amber-500 text-slate-950 font-semibold"
                  : "bg-slate-950 border border-slate-800 text-slate-400 hover:text-slate-200"
              }`}
            >
              All Statuses
            </button>
            {LEAD_STATUS_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  setStatusFilter(opt.value);
                  setPage(1);
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                  statusFilter === opt.value
                    ? "bg-amber-500 text-slate-950 font-semibold"
                    : "bg-slate-950 border border-slate-800 text-slate-400 hover:text-slate-200"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowReqFilters((v) => !v)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 border transition-colors ${
                showReqFilters || activeReqFilterCount > 0
                  ? "bg-amber-500/15 text-amber-300 border-amber-500/40"
                  : "bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200"
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Requirement Filters
              {activeReqFilterCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-slate-950 text-[10px] font-bold">
                  {activeReqFilterCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setFollowUpOnly((prev) => !prev);
                setPage(1);
              }}
              className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 border transition-colors ${
                followUpOnly
                  ? "bg-purple-500/20 text-purple-200 border-purple-500/40"
                  : "bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200"
              }`}
            >
              <CalendarClock className="w-3.5 h-3.5" />
              Has Follow-Up
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-2.5 py-1 rounded-md text-xs text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-800 flex items-center gap-1"
              >
                <X className="w-3 h-3" />
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Phase 3 Requirement Filters Panel */}
        {showReqFilters && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-800/70">
            <select
              aria-label="Filter by Requirement Type"
              value={reqTypeFilter}
              onChange={(e) => {
                setReqTypeFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 bg-slate-950 border border-slate-800 rounded-lg px-2.5 text-xs text-slate-200 outline-none focus:border-amber-500"
            >
              <option value="all">All Requirement Types</option>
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
              className="h-9 bg-slate-950 border border-slate-800 rounded-lg px-2.5 text-xs text-slate-200 outline-none focus:border-amber-500"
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
              className="h-9 bg-slate-950 border border-slate-800 rounded-lg px-2.5 text-xs text-slate-200 outline-none focus:border-amber-500"
            >
              <option value="all">All BHK</option>
              {[1, 2, 3, 4, 5].map((b) => (
                <option key={b} value={String(b)}>
                  {b === 5 ? "5+ BHK" : `${b} BHK`}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by Buying Timeline"
              value={timelineFilter}
              onChange={(e) => {
                setTimelineFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 bg-slate-950 border border-slate-800 rounded-lg px-2.5 text-xs text-slate-200 outline-none focus:border-amber-500"
            >
              <option value="all">All Timelines</option>
              {BUYING_TIMELINE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>

            <input
              aria-label="Filter by Preferred Location"
              type="text"
              placeholder="Preferred location (e.g. Kokapet)"
              value={locationInput}
              onChange={(e) => setLocationInput(e.target.value)}
              className="h-9 bg-slate-950 border border-slate-800 rounded-lg px-3 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-amber-500"
            />

            <input
              aria-label="Min Budget Lakhs Filter"
              type="number"
              min="0"
              placeholder="Min Budget (₹ Lakhs)"
              value={budgetMinLakhs}
              onChange={(e) => setBudgetMinLakhs(e.target.value)}
              className="h-9 bg-slate-950 border border-slate-800 rounded-lg px-3 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-amber-500"
            />

            <input
              aria-label="Max Budget Lakhs Filter"
              type="number"
              min="0"
              placeholder="Max Budget (₹ Lakhs)"
              value={budgetMaxLakhs}
              onChange={(e) => setBudgetMaxLakhs(e.target.value)}
              className="h-9 bg-slate-950 border border-slate-800 rounded-lg px-3 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-amber-500"
            />

            <select
              aria-label="Filter by Requirement Profile Presence"
              value={hasReqFilter}
              onChange={(e) => {
                setHasReqFilter(e.target.value as "all" | "yes" | "no");
                setPage(1);
              }}
              className="h-9 bg-slate-950 border border-slate-800 rounded-lg px-2.5 text-xs text-slate-200 outline-none focus:border-amber-500"
            >
              <option value="all">Requirement Profile: Any</option>
              <option value="yes">Has Requirement Profile</option>
              <option value="no">Missing Requirement Profile</option>
            </select>
          </div>
        )}
      </div>

      {/* Leads Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-950/70 border-b border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <th className="py-3.5 px-4">Customer</th>
                <th className="py-3.5 px-4">Requirement & Project</th>
                <th className="py-3.5 px-4">Source / UTM</th>
                <th className="py-3.5 px-4">Owner</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Created / Follow-Up</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-slate-400">
                    <Loader2 className="w-6 h-6 animate-spin text-amber-500 mx-auto mb-2" />
                    Loading CRM leads...
                  </td>
                </tr>
              ) : leads.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-slate-400">
                    No leads match the current search or filters.
                  </td>
                </tr>
              ) : (
                leads.map((lead) => {
                  const owner = lead.assigned_to ? staffLookup.get(lead.assigned_to) : null;
                  const req = requirementsByLeadId[lead.id];
                  const followUpOverdue =
                    lead.follow_up_at && new Date(lead.follow_up_at).getTime() < Date.now();

                  return (
                    <tr
                      key={lead.id}
                      className="hover:bg-slate-800/35 transition-colors cursor-pointer"
                      onClick={() => {
                        setSelectedLead(lead);
                        setDetailOpen(true);
                      }}
                    >
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-100">
                          {lead.full_name || "Unnamed Prospect"}
                        </div>
                        <div className="text-xs text-slate-400 font-mono mt-0.5">{lead.phone}</div>
                        {lead.email && (
                          <div className="text-[11px] text-slate-500 truncate max-w-[200px]">
                            {lead.email}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 max-w-xs">
                        <div className="text-xs text-slate-200 font-medium">
                          {lead.looking_for || lead.project_name || "General Enquiry"}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          {lead.project_name && (
                            <span className="text-[11px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20">
                              {lead.project_name}
                            </span>
                          )}
                          {(req?.budget_min_inr != null || req?.budget_max_inr != null) ? (
                            <span className="text-xs text-emerald-400 font-medium">
                              {formatBudgetRange(req.budget_min_inr, req.budget_max_inr)}
                            </span>
                          ) : (
                            lead.budget && (
                              <span className="text-xs text-emerald-400 font-medium">{lead.budget}</span>
                            )
                          )}
                          {req?.bhk_configs?.length ? (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-200 border border-purple-500/30">
                              {req.bhk_configs.join("/")} BHK
                            </span>
                          ) : null}
                          {req?.requirement_type && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-300 border border-blue-500/30 capitalize">
                              {req.requirement_type}
                            </span>
                          )}
                          {(req?.preferred_locations?.length ? req.preferred_locations.join(", ") : lead.preferred_location) && (
                            <span className="text-[11px] text-slate-400 flex items-center gap-0.5">
                              <MapPin className="w-3 h-3 shrink-0" />
                              {req?.preferred_locations?.length
                                ? req.preferred_locations.join(", ")
                                : lead.preferred_location}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700 capitalize">
                          {lead.source}
                        </span>
                        {lead.utm_campaign && (
                          <div className="text-[11px] text-slate-500 mt-1 truncate max-w-[140px]">
                            {lead.utm_campaign}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5 text-xs text-slate-200">
                          <UserCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <span>{owner ? owner.full_name : lead.assigned_to ? "Staff" : "Unassigned"}</span>
                        </div>
                      </td>

                      <td
                        className="py-3.5 px-4"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <select
                          aria-label={`Status for ${lead.full_name || lead.phone}`}
                          value={lead.status}
                          onChange={(e) =>
                            void handleInlineStatusChange(lead.id, e.target.value as CrmLeadStatus)
                          }
                          className={`text-xs font-medium px-2.5 py-1 rounded-md border outline-none cursor-pointer bg-slate-950 ${getStatusBadgeClass(lead.status)}`}
                        >
                          {LEAD_STATUS_OPTIONS.map((opt) => (
                            <option
                              key={opt.value}
                              value={opt.value}
                              className="bg-slate-900 text-slate-100"
                            >
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="py-3.5 px-4 text-xs text-slate-400">
                        <div>{formatDisplayDateTime(lead.created_at)}</div>
                        {lead.follow_up_at && (
                          <div
                            className={`mt-1 text-[11px] flex items-center gap-1 ${
                              followUpOverdue ? "text-rose-400 font-medium" : "text-purple-300"
                            }`}
                          >
                            <CalendarClock className="w-3 h-3 shrink-0" />
                            {formatDisplayDateTime(lead.follow_up_at)}
                          </div>
                        )}
                      </td>

                      <td
                        className="py-3.5 px-4 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <a
                            href={formatTelHref(lead.phone)}
                            title="Call Lead"
                            className="p-1.5 rounded-md bg-slate-800/80 hover:bg-slate-700 text-amber-400 transition-colors"
                          >
                            <Phone className="w-3.5 h-3.5" />
                          </a>
                          <a
                            href={formatWhatsAppHref(lead.phone, lead.normalized_phone)}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="WhatsApp Lead"
                            className="p-1.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 transition-colors"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                          </a>
                          <button
                            type="button"
                            title="Edit Lead"
                            onClick={() => {
                              setEditingLead(lead);
                              setFormOpen(true);
                            }}
                            className="p-1.5 rounded-md bg-slate-800/80 hover:bg-slate-700 text-slate-200 transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Lead Details & Timeline"
                            onClick={() => {
                              setSelectedLead(lead);
                              setDetailOpen(true);
                            }}
                            className="p-1.5 rounded-md bg-slate-800/80 hover:bg-slate-700 text-slate-200 transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <a
                            href={formatWhatsAppHref(lead.phone, lead.normalized_phone)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="sr-only"
                          >
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Server-Side Pagination Footer */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 py-3 bg-slate-950/60 border-t border-slate-800 text-xs text-slate-400">
          <div>
            Showing{" "}
            <span className="text-slate-200 font-medium">
              {totalCount === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}
            </span>
            –
            <span className="text-slate-200 font-medium">
              {Math.min(page * PAGE_SIZE, totalCount)}
            </span>{" "}
            of <span className="text-slate-200 font-medium">{totalCount}</span> leads
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-8 border-slate-800 bg-slate-900 text-slate-200 hover:bg-slate-800"
            >
              <ChevronLeft className="w-4 h-4 mr-1" />
              Previous
            </Button>
            <span className="px-2 text-slate-300">
              Page {page} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="h-8 border-slate-800 bg-slate-900 text-slate-200 hover:bg-slate-800"
            >
              Next
              <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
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
      />

      {/* Lead Detail & Append-Only Activity Timeline Sheet */}
      <LeadDetailSheet
        lead={selectedLead}
        open={detailOpen}
        onOpenChange={setDetailOpen}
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
