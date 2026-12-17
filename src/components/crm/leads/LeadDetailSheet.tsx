import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type {
  CrmFollowUp,
  CrmLead,
  CrmLeadActivity,
  CrmLeadProperty,
  CrmLeadRequirement,
  CrmLeadStatus,
  CrmProjectCatalogItem,
  CrmSiteVisit,
  LeadWhatsAppSummary,
  StaffProfile,
} from "@/types/crm";
import {
  addLeadActivity,
  archiveCrmLead,
  assignCrmLead,
  checkLeadLinkedRecordCounts,
  fetchFullProjectsCatalog,
  fetchLeadActivities,
  fetchLeadById,
  fetchLeadProperties,
  fetchLeadRequirement,
  permanentlyDeleteLeadIfSafe,
  restoreCrmLead,
  updateCrmLead,
} from "@/lib/crmLeadsService";
import {
  createFollowUp,
  fetchFollowUpsForLead,
  fetchSiteVisitsForLead,
} from "@/lib/crmFollowUpsService";
import { fetchLeadWhatsAppSummary } from "@/lib/crmWhatsAppIntelligenceService";
import { getCustomerServiceWindow } from "@/lib/crmWhatsApp";
import { handleDirectWhatsAppAnchorClick } from "@/lib/whatsappPhone";
import { crmSupabase } from "@/integrations/supabase/crmClient";
import { crmFinanceUrl, crmInteriorsUrl, crmPropertyUrl } from "@/lib/crmNavigation";
import { formatInrCompact } from "@/lib/salesAnalyticsEngine";
import type { PropertyBookingRow } from "@/lib/financeCrmService";
import type { InteriorEnquiryRow, InteriorProjectRow } from "@/lib/interiorCrmService";
import {
  formatLeadActivity,
  type ActivityIconKind,
  type ActivityTone,
} from "@/lib/leadActivityFormatter";
import { CustomerRequirementsSection } from "./CustomerRequirementsSection";
import { LeadPropertiesAndMatchesSection } from "./LeadPropertiesAndMatchesSection";
import { LeadFollowUpsAndVisitsSection } from "./LeadFollowUpsAndVisitsSection";
import {
  LeadStatusActionModals,
  type LeadWorkflowActionRequest,
} from "./LeadStatusActionModals";
import {
  formatDisplayDateTime,
  formatLeadPropertyTypeLabel,
  formatTelHref,
  formatWhatsAppHref,
  getStatusBadgeClass,
  LEAD_STATUS_OPTIONS,
  toDateTimeLocalValue,
} from "./leadConstants";
import {
  AlertTriangle,
  Archive,
  BadgeIndianRupee,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  FileText,
  Globe,
  History,
  Info,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Paintbrush,
  Phone,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  User,
  UserCheck,
  UserPlus,
  XCircle,
} from "lucide-react";

const TIMELINE_TONE_STYLES: Record<
  ActivityTone,
  { badge: string; iconBox: string }
> = {
  blue: {
    badge: "bg-sky-50 text-sky-700 border-sky-200",
    iconBox: "bg-sky-50 text-sky-600 border-sky-200",
  },
  amber: {
    badge: "bg-amber-50 text-amber-800 border-amber-200",
    iconBox: "bg-amber-50 text-amber-700 border-amber-200",
  },
  emerald: {
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
    iconBox: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  purple: {
    badge: "bg-purple-50 text-purple-700 border-purple-200",
    iconBox: "bg-purple-50 text-purple-700 border-purple-200",
  },
  indigo: {
    badge: "bg-indigo-50 text-indigo-700 border-indigo-200",
    iconBox: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  cyan: {
    badge: "bg-cyan-50 text-cyan-800 border-cyan-200",
    iconBox: "bg-cyan-50 text-cyan-700 border-cyan-200",
  },
  teal: {
    badge: "bg-teal-50 text-teal-800 border-teal-200",
    iconBox: "bg-teal-50 text-teal-700 border-teal-200",
  },
  rose: {
    badge: "bg-red-50 text-red-700 border-red-200",
    iconBox: "bg-red-50 text-red-600 border-red-200",
  },
  slate: {
    badge: "bg-slate-100 text-slate-700 border-slate-200",
    iconBox: "bg-slate-100 text-slate-600 border-slate-200",
  },
};

function renderTimelineIcon(kind: ActivityIconKind) {
  const cls = "w-3.5 h-3.5";
  switch (kind) {
    case "user-plus":
      return <UserPlus className={cls} />;
    case "user":
      return <User className={cls} />;
    case "phone":
      return <Phone className={cls} />;
    case "refresh":
      return <RefreshCw className={cls} />;
    case "calendar":
      return <CalendarClock className={cls} />;
    case "check":
      return <CheckCircle2 className={cls} />;
    case "x-circle":
      return <XCircle className={cls} />;
    case "building":
      return <Building2 className={cls} />;
    case "sliders":
      return <SlidersHorizontal className={cls} />;
    case "map-pin":
      return <MapPin className={cls} />;
    case "file-text":
      return <FileText className={cls} />;
    case "message":
      return <MessageSquare className={cls} />;
    case "globe":
      return <Globe className={cls} />;
    case "user-check":
      return <UserCheck className={cls} />;
    default:
      return <Info className={cls} />;
  }
}

interface LeadDetailSheetProps {
  lead: CrmLead | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  staffDirectory: StaffProfile[];
  staffLookup: Map<string, StaffProfile>;
  canAssignLeads: boolean;
  onLeadUpdated: (lead: CrmLead) => void;
  onRequirementUpdated?: (leadId: string, requirement: CrmLeadRequirement) => void;
  onEditClick: (lead: CrmLead) => void;
}

export const LeadDetailSheet: React.FC<LeadDetailSheetProps> = ({
  lead,
  open,
  onOpenChange,
  staffDirectory,
  staffLookup,
  canAssignLeads,
  onLeadUpdated,
  onRequirementUpdated,
  onEditClick,
}) => {
  const [activities, setActivities] = useState<CrmLeadActivity[]>([]);
  const [loadingActivities, setLoadingActivities] = useState(false);

  const [requirement, setRequirement] = useState<CrmLeadRequirement | null>(null);
  const [loadingReq, setLoadingReq] = useState(false);
  const [properties, setProperties] = useState<CrmLeadProperty[]>([]);
  const [loadingProps, setLoadingProps] = useState(false);
  const [projectsCatalog, setProjectsCatalog] = useState<CrmProjectCatalogItem[]>([]);
  const [followUps, setFollowUps] = useState<CrmFollowUp[]>([]);
  const [siteVisits, setSiteVisits] = useState<CrmSiteVisit[]>([]);
  const [waSummary, setWaSummary] = useState<LeadWhatsAppSummary | null>(null);
  const [linkedBookings, setLinkedBookings] = useState<PropertyBookingRow[]>([]);
  const [linkedInteriorEnquiries, setLinkedInteriorEnquiries] = useState<InteriorEnquiryRow[]>([]);
  const [linkedInteriorProjects, setLinkedInteriorProjects] = useState<InteriorProjectRow[]>([]);
  const [loadingFollowUpsVisits, setLoadingFollowUpsVisits] = useState(false);

  const [activityTab, setActivityTab] = useState<"note" | "interaction" | "followup">("note");
  const [noteInput, setNoteInput] = useState("");
  const [interactionSummary, setInteractionSummary] = useState("");
  const [followUpInput, setFollowUpInput] = useState("");
  const [followUpNoteInput, setFollowUpNoteInput] = useState("");
  const [savingActivity, setSavingActivity] = useState(false);

  const [selectedOwner, setSelectedOwner] = useState("");
  const [assignReason, setAssignReason] = useState("");
  const [assigning, setAssigning] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [archivingBusy, setArchivingBusy] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [workflowRequest, setWorkflowRequest] = useState<LeadWorkflowActionRequest | null>(null);

  const WORKFLOW_TRIGGER_STATUSES = new Set<CrmLeadStatus>([
    "site_visit_scheduled",
    "site_visit_done",
    "closed_won",
    "closed_lost",
  ]);

  const loadActivities = useCallback(async (leadId: string) => {
    setLoadingActivities(true);
    try {
      const items = await fetchLeadActivities(leadId);
      setActivities(items);
    } catch (err: unknown) {
      console.warn("[LeadDetailSheet] Failed to load activities:", err);
      setActivities([]);
    } finally {
      setLoadingActivities(false);
    }
  }, []);

  const loadIntelligenceData = useCallback(async (leadId: string) => {
    setLoadingReq(true);
    setLoadingProps(true);
    setLoadingFollowUpsVisits(true);
    try {
      const catalog = await fetchFullProjectsCatalog().catch(() => []);
      setProjectsCatalog(catalog);
      const [reqData, propData, fuData, svData, waData, bkRes, intEnqRes] = await Promise.all([
        fetchLeadRequirement(leadId).catch(() => null),
        fetchLeadProperties(leadId, catalog).catch(() => []),
        fetchFollowUpsForLead(leadId).catch(() => []),
        fetchSiteVisitsForLead(leadId).catch(() => []),
        fetchLeadWhatsAppSummary(leadId).catch(() => null),
        crmSupabase
          .from("crm_property_bookings")
          .select("*")
          .eq("lead_id", leadId)
          .order("created_at", { ascending: false }),
        crmSupabase
          .from("crm_interior_enquiries")
          .select("*")
          .eq("source_lead_id", leadId)
          .order("created_at", { ascending: false }),
      ]);
      const bookingsList = (bkRes.data ?? []) as PropertyBookingRow[];
      const intEnqsList = (intEnqRes.data ?? []) as InteriorEnquiryRow[];
      let intProjectsList: InteriorProjectRow[] = [];
      if (intEnqsList.length > 0) {
        const enqIds = intEnqsList.map((e) => e.id);
        const { data: ipRows } = await crmSupabase
          .from("crm_interior_projects")
          .select("*")
          .in("enquiry_id", enqIds)
          .order("created_at", { ascending: false });
        intProjectsList = (ipRows ?? []) as InteriorProjectRow[];
      }
      setRequirement(reqData);
      setProperties(propData);
      setFollowUps(fuData);
      setSiteVisits(svData);
      setWaSummary(waData);
      setLinkedBookings(bookingsList);
      setLinkedInteriorEnquiries(intEnqsList);
      setLinkedInteriorProjects(intProjectsList);
    } finally {
      setLoadingReq(false);
      setLoadingProps(false);
      setLoadingFollowUpsVisits(false);
    }
  }, []);

  useEffect(() => {
    if (open && lead) {
      setFeedbackError(null);
      setSelectedOwner(lead.assigned_to ?? "");
      setAssignReason("");
      setFollowUpInput(toDateTimeLocalValue(lead.follow_up_at));
      setFollowUpNoteInput(lead.follow_up_notes ?? "");
      void loadActivities(lead.id);
      void loadIntelligenceData(lead.id);
    }
  }, [open, lead, loadActivities, loadIntelligenceData]);

  if (!lead) return null;

  const ownerProfile = lead.assigned_to ? staffLookup.get(lead.assigned_to) : null;
  const activeStaff = staffDirectory.filter((s) => s.is_active);

  const handleStatusChange = async (newStatus: CrmLeadStatus) => {
    setFeedbackError(null);
    if (WORKFLOW_TRIGGER_STATUSES.has(newStatus) && lead.status !== newStatus) {
      setWorkflowRequest({
        type: newStatus as "site_visit_scheduled" | "site_visit_done" | "closed_won" | "closed_lost",
        lead,
      });
      return;
    }
    try {
      const updated =
        newStatus === "archived"
          ? await archiveCrmLead(lead.id)
          : lead.status === "archived"
            ? await restoreCrmLead(lead.id, newStatus)
            : await updateCrmLead(lead.id, { status: newStatus });
      onLeadUpdated(updated);
      await loadActivities(lead.id);
    } catch (err: unknown) {
      setFeedbackError(err instanceof Error ? err.message : "Failed to update status.");
    }
  };

  const handleArchiveToggle = async () => {
    setFeedbackError(null);
    setArchivingBusy(true);
    try {
      const updated =
        lead.status === "archived"
          ? await restoreCrmLead(lead.id)
          : await archiveCrmLead(lead.id);
      onLeadUpdated(updated);
      await loadActivities(lead.id);
    } catch (err: unknown) {
      setFeedbackError(err instanceof Error ? err.message : "Could not update archive status.");
    } finally {
      setArchivingBusy(false);
    }
  };

  const handleSafeAdminDelete = async () => {
    setFeedbackError(null);
    setDeletingBusy(true);
    try {
      const linked = await checkLeadLinkedRecordCounts(lead.id);
      if (
        linked.bookings > 0 ||
        linked.interiorEnquiries > 0 ||
        linked.conversations > 0 ||
        linked.followUps > 0 ||
        linked.siteVisits > 0
      ) {
        setFeedbackError(
          `Cannot delete: customer has ${linked.followUps} follow-up(s), ${linked.siteVisits} site visit(s), ${linked.conversations} WhatsApp thread(s), and ${linked.bookings} booking(s). Use Archive instead to preserve history.`
        );
        setDeleteConfirmOpen(false);
        return;
      }
      await permanentlyDeleteLeadIfSafe(lead.id);
      setDeleteConfirmOpen(false);
      onOpenChange(false);
    } catch (err: unknown) {
      setFeedbackError(err instanceof Error ? err.message : "Could not delete lead.");
    } finally {
      setDeletingBusy(false);
    }
  };

  const handleReassign = async () => {
    if (!canAssignLeads) return;
    setFeedbackError(null);
    setAssigning(true);
    try {
      await assignCrmLead(lead.id, selectedOwner || null, assignReason);
      const updated: CrmLead = {
        ...lead,
        assigned_to: selectedOwner || null,
        assigned_at: new Date().toISOString(),
      };
      onLeadUpdated(updated);
      setAssignReason("");
      await loadActivities(lead.id);
    } catch (err: unknown) {
      setFeedbackError(err instanceof Error ? err.message : "Failed to reassign lead.");
    } finally {
      setAssigning(false);
    }
  };

  const handleAddActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackError(null);
    setSavingActivity(true);
    try {
      if (activityTab === "note") {
        const text = noteInput.trim();
        if (!text) return;
        const nextNotes = lead.notes ? `${lead.notes}\n${text}` : text;
        const updated = await updateCrmLead(lead.id, { notes: nextNotes });
        onLeadUpdated(updated);
        setNoteInput("");
      } else if (activityTab === "interaction") {
        const text = interactionSummary.trim();
        if (!text) return;
        await addLeadActivity(lead.id, "customer_interaction", text, {
          logged_from: "lead_detail_drawer",
        });
        const updated = await updateCrmLead(lead.id, {
          last_contacted_at: new Date().toISOString(),
        });
        onLeadUpdated(updated);
        setInteractionSummary("");
      } else if (activityTab === "followup") {
        if (!followUpInput) {
          throw new Error("Please select a follow-up date and time.");
        }
        const iso = new Date(followUpInput).toISOString();
        await createFollowUp({
          lead_id: lead.id,
          assigned_to: lead.assigned_to || null,
          scheduled_at: iso,
          follow_up_type: "call",
          priority: "medium",
          purpose: followUpNoteInput.trim() || "Follow-up call",
          notes: followUpNoteInput.trim() || null,
        });
        const fresh = await fetchLeadById(lead.id);
        if (fresh) onLeadUpdated(fresh);
        await loadIntelligenceData(lead.id);
      }
      await loadActivities(lead.id);
    } catch (err: unknown) {
      setFeedbackError(err instanceof Error ? err.message : "Failed to record activity.");
    } finally {
      setSavingActivity(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-xl bg-[#F8FAFC] border-l border-[#E2E8F0] text-[#172033] overflow-y-auto p-0"
      >
        <div className="p-4 sm:p-6 border-b border-[#E2E8F0] bg-white sticky top-0 z-10">
          <SheetHeader className="text-left space-y-2">
            <div className="flex items-start justify-between gap-3 pr-8">
              <div className="min-w-0">
                <SheetTitle className="text-xl text-[#172033] break-words">
                  {lead.full_name || "Unnamed Lead"}
                </SheetTitle>
                <SheetDescription className="text-[#64748B] font-mono text-xs mt-0.5">
                  {lead.phone}
                  {lead.normalized_phone && lead.normalized_phone !== lead.phone
                    ? ` (Canonical: ${lead.normalized_phone})`
                    : ""}
                </SheetDescription>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => onEditClick(lead)}
                className="border-[#E2E8F0] bg-white text-[#172033] hover:bg-slate-50 shrink-0"
              >
                <Edit3 className="w-3.5 h-3.5 mr-1.5" />
                Edit
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <a
                href={formatTelHref(lead.phone)}
                data-lead-gate-skip="true"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] hover:bg-slate-50 text-xs font-medium text-[#172033] transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-amber-600" />
                Call
              </a>
              <a
                href={formatWhatsAppHref(lead.phone, lead.normalized_phone)}
                target="_blank"
                rel="noopener noreferrer"
                data-lead-gate-skip="true"
                onClick={(e) =>
                  handleDirectWhatsAppAnchorClick(e, lead.phone, lead.normalized_phone, (reason) =>
                    setFeedbackError(reason)
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-xs font-semibold text-emerald-700 transition-colors"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                WhatsApp
                <ExternalLink className="w-3 h-3 opacity-70" />
              </a>
              <Link
                to={`/crm/inbox?leadId=${encodeURIComponent(lead.id)}&phone=${encodeURIComponent(lead.normalized_phone || lead.phone)}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] hover:bg-slate-50 text-xs font-medium text-[#172033] transition-colors"
              >
                Open Inbox
              </Link>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setWorkflowRequest({ type: "schedule_followup", lead })}
                className="h-8 text-xs bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100"
              >
                <CalendarClock className="w-3.5 h-3.5 mr-1" />
                Schedule Follow-up
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={archivingBusy}
                onClick={() => void handleArchiveToggle()}
                className={`h-8 text-xs ${
                  lead.status === "archived"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100"
                    : "bg-white border-[#E2E8F0] text-slate-700 hover:bg-amber-50 hover:text-amber-800"
                }`}
              >
                {lead.status === "archived" ? (
                  <>
                    <RotateCcw className="w-3.5 h-3.5 mr-1" />
                    Restore
                  </>
                ) : (
                  <>
                    <Archive className="w-3.5 h-3.5 mr-1" />
                    Archive
                  </>
                )}
              </Button>
              {canAssignLeads && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setDeleteConfirmOpen((v) => !v)}
                  className="h-8 px-2 text-xs bg-white border-[#E2E8F0] text-red-600 hover:bg-red-50"
                  title="Admin Safe Delete Check"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              )}
              <select
                aria-label="Lead Status"
                value={lead.status}
                onChange={(e) => handleStatusChange(e.target.value as CrmLeadStatus)}
                className={`ml-auto text-xs font-semibold px-2.5 py-1.5 rounded-lg border outline-none ${getStatusBadgeClass(lead.status)}`}
              >
                {LEAD_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-white text-[#172033]">
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {lead.status === "archived" && (
              <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-between gap-2 text-xs text-amber-900">
                <div className="flex items-center gap-1.5">
                  <Archive className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                  <span>Archived customer — hidden from active Leads. History is preserved.</span>
                </div>
                <button
                  type="button"
                  disabled={archivingBusy}
                  onClick={() => void handleArchiveToggle()}
                  className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold hover:bg-emerald-700 shrink-0"
                >
                  Restore
                </button>
              </div>
            )}

            {deleteConfirmOpen && canAssignLeads && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900 space-y-2">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold">Archive recommended instead of Delete</div>
                    <div className="text-[11px] text-red-800 mt-0.5">
                      Permanent deletion is blocked if this customer has follow-ups, visits, chats, or bookings. Confirm only to delete an unused empty lead.
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => void handleArchiveToggle()}
                    className="h-7 text-xs bg-amber-600 hover:bg-amber-700 text-white"
                  >
                    Archive Instead
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    disabled={deletingBusy}
                    onClick={() => void handleSafeAdminDelete()}
                    className="h-7 text-xs"
                  >
                    {deletingBusy ? "Checking..." : "Confirm Permanent Delete"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setDeleteConfirmOpen(false)}
                    className="h-7 text-xs bg-white border-red-200 text-slate-700 ml-auto"
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </SheetHeader>
        </div>

        <div className="p-4 sm:p-6 space-y-5">
          {feedbackError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
              {feedbackError}
            </div>
          )}

          {/* Ownership Card */}
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B] flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-amber-600" />
                Lead Ownership
              </span>
              <span className="text-xs text-[#172033] font-semibold">
                {ownerProfile ? `${ownerProfile.full_name} (${ownerProfile.role})` : lead.assigned_to || "Unassigned"}
              </span>
            </div>

            {canAssignLeads ? (
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex gap-2">
                  <select
                    aria-label="Reassign Lead Owner"
                    value={selectedOwner}
                    onChange={(e) => setSelectedOwner(e.target.value)}
                    className="flex-1 h-9 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#172033] outline-none focus:border-[#0F172A]"
                  >
                    <option value="">Unassigned</option>
                    {activeStaff.map((staff) => (
                      <option key={staff.user_id} value={staff.user_id}>
                        {staff.full_name} ({staff.role})
                      </option>
                    ))}
                  </select>
                  <Button
                    size="sm"
                    disabled={assigning || selectedOwner === (lead.assigned_to ?? "")}
                    onClick={handleReassign}
                    className="bg-[#0F172A] hover:bg-slate-800 text-white font-semibold h-9"
                  >
                    {assigning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Reassign"}
                  </Button>
                </div>
                {selectedOwner !== (lead.assigned_to ?? "") && (
                  <Input
                    value={assignReason}
                    onChange={(e) => setAssignReason(e.target.value)}
                    placeholder="Reason for reassignment (recorded in activity history)"
                    className="h-8 text-xs bg-[#F8FAFC] border-[#E2E8F0] text-[#172033]"
                  />
                )}
              </div>
            ) : (
              <p className="text-[11px] text-[#64748B] flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" />
                Lead reassignment is restricted to administrators.
              </p>
            )}
          </div>

          {/* Profile & Attribution Details */}
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-3 shadow-2xs">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Requirement &amp; Attribution
            </h4>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
              <div>
                <dt className="text-[#64748B]">Email</dt>
                <dd className="text-[#172033] font-medium flex items-center gap-1 mt-0.5 break-all">
                  <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                  {lead.email || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Project</dt>
                <dd className="text-[#172033] font-medium flex items-center gap-1 mt-0.5">
                  <Building2 className="w-3 h-3 text-amber-600 shrink-0" />
                  {lead.project_id || lead.project_name ? (
                    <Link
                      to={crmPropertyUrl({
                        id: lead.project_id,
                        slug: projectsCatalog.find(
                          (p) =>
                            p.id === lead.project_id ||
                            (lead.project_name &&
                              p.name.toLowerCase() === lead.project_name.toLowerCase())
                        )?.slug,
                        name: lead.project_name,
                      })}
                      className="hover:text-amber-700 hover:underline truncate"
                    >
                      {lead.project_name || "View Project"}
                    </Link>
                  ) : (
                    "General"
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Property Type</dt>
                <dd className="text-[#172033] font-medium mt-0.5">
                  {formatLeadPropertyTypeLabel(lead.property_type) || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Looking For</dt>
                <dd className="text-[#172033] font-medium mt-0.5">{lead.looking_for || "—"}</dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Budget</dt>
                <dd className="text-emerald-700 font-semibold mt-0.5">{lead.budget || "—"}</dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Preferred Location</dt>
                <dd className="text-[#172033] font-medium mt-0.5">{lead.preferred_location || "—"}</dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Source</dt>
                <dd className="text-[#172033] font-medium mt-0.5 capitalize">{lead.source}</dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Next Follow-Up</dt>
                <dd className="text-purple-700 font-medium mt-0.5 flex items-center gap-1">
                  <CalendarClock className="w-3 h-3 shrink-0" />
                  {formatDisplayDateTime(lead.follow_up_at)}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Created</dt>
                <dd className="text-[#172033] mt-0.5">{formatDisplayDateTime(lead.created_at)}</dd>
              </div>
              {(lead.utm_source || lead.utm_campaign || lead.landing_page) && (
                <div className="col-span-2 pt-2 border-t border-slate-100 text-[11px] text-[#64748B] space-y-0.5">
                  {lead.landing_page && <div className="break-all">Landing: {lead.landing_page}</div>}
                  {(lead.utm_source || lead.utm_medium || lead.utm_campaign) && (
                    <div>
                      UTM: {[lead.utm_source, lead.utm_medium, lead.utm_campaign].filter(Boolean).join(" / ")}
                    </div>
                  )}
                </div>
              )}
            </dl>
            {lead.notes && (
              <div className="pt-2 border-t border-slate-100">
                <div className="text-[11px] font-medium text-[#64748B] mb-1">Current Notes</div>
                <p className="text-xs text-[#172033] whitespace-pre-wrap bg-[#F8FAFC] p-2.5 rounded-lg border border-[#E2E8F0]">
                  {lead.notes}
                </p>
              </div>
            )}
          </div>

          {/* Phase 3: Customer Requirement Profile */}
          <CustomerRequirementsSection
            leadId={lead.id}
            leadPropertyType={lead.property_type}
            requirement={requirement}
            loading={loadingReq}
            projectsCatalog={projectsCatalog}
            onSaved={(savedReq) => {
              setRequirement(savedReq);
              onRequirementUpdated?.(lead.id, savedReq);
              void loadActivities(lead.id);
            }}
          />

          {/* Phase 3: Interested Properties & Matching Engine */}
          <LeadPropertiesAndMatchesSection
            leadId={lead.id}
            requirement={requirement}
            properties={properties}
            loadingProperties={loadingProps}
            projectsCatalog={projectsCatalog}
            onChanged={() => {
              void loadIntelligenceData(lead.id);
              void loadActivities(lead.id);
              void fetchLeadById(lead.id).then((fresh) => {
                if (fresh) onLeadUpdated(fresh);
              }).catch(() => {});
            }}
          />

          {/* Phase 4: Follow-Ups & Site Visits */}
          <LeadFollowUpsAndVisitsSection
            leadId={lead.id}
            defaultAssignedTo={lead.assigned_to}
            followUps={followUps}
            siteVisits={siteVisits}
            loading={loadingFollowUpsVisits}
            projectsCatalog={projectsCatalog}
            staffDirectory={staffDirectory}
            onUpdated={() => {
              void loadIntelligenceData(lead.id);
              void loadActivities(lead.id);
              void fetchLeadById(lead.id).then((fresh) => {
                if (fresh) onLeadUpdated(fresh);
              }).catch(() => {});
            }}
          />

          {/* WhatsApp Conversation & Campaign Intelligence Summary (Phase 7) */}
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-3 text-xs shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold uppercase tracking-wider text-[#64748B] flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                WhatsApp &amp; Campaign History
              </span>
              {waSummary?.conversation?.id && (
                <Link
                  to={`/crm/inbox?id=${encodeURIComponent(waSummary.conversation.id)}`}
                  className="text-[#0F172A] hover:underline font-semibold inline-flex items-center gap-1"
                >
                  Open Thread <ExternalLink className="w-3 h-3" />
                </Link>
              )}
            </div>

            {waSummary?.is_suppressed && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-[11px] font-medium">
                Suppressed / Opted Out ({waSummary.suppression_reason || "customer_opt_out"}). Automated &amp; marketing WhatsApp dispatches are blocked.
              </div>
            )}

            {waSummary?.conversation ? (
              <div className="space-y-2">
                {(() => {
                  const win = getCustomerServiceWindow(waSummary.recent_messages || []);
                  return (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-[#F8FAFC] p-2.5 rounded-lg border border-[#E2E8F0]">
                      <span className={win.isOpen ? "text-emerald-700 font-semibold" : "text-amber-700 font-semibold"}>
                        24h Window: {win.isOpen ? `Open (${win.formattedRemaining})` : "Expired (Template Required)"}
                      </span>
                      <span className="text-[#64748B] font-mono">
                        Status: {waSummary.conversation?.status} · Unread: {waSummary.conversation?.unread_count ?? 0}
                      </span>
                    </div>
                  );
                })()}

                {waSummary.recent_messages && waSummary.recent_messages.length > 0 && (
                  <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                    {waSummary.recent_messages.slice(-5).map((m) => (
                      <div
                        key={m.id}
                        className="p-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-start justify-between gap-2 text-[11px]"
                      >
                        <div className="min-w-0">
                          <span
                            className={`font-semibold mr-1.5 ${
                              m.direction === "inbound" ? "text-sky-700" : "text-emerald-700"
                            }`}
                          >
                            {m.direction === "inbound" ? "Customer:" : "CRM:"}
                          </span>
                          <span className="text-[#172033] break-words">{m.content || `[${m.message_type}]`}</span>
                        </div>
                        <span className="text-[10px] font-mono text-[#64748B] shrink-0">
                          {m.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="text-[11px] text-[#64748B]">
                No WhatsApp conversation thread linked with this phone yet.
              </div>
            )}

            {waSummary?.campaign_touches && waSummary.campaign_touches.length > 0 && (
              <div className="pt-2 border-t border-slate-100 space-y-1.5">
                <div className="text-[10px] uppercase tracking-wider text-[#64748B] font-semibold">
                  Campaign Touches ({waSummary.campaign_touches.length})
                </div>
                {waSummary.campaign_touches.slice(0, 5).map((ct) => (
                  <div
                    key={ct.recipient_id}
                    className="flex items-center justify-between gap-2 p-2 rounded bg-[#F8FAFC] border border-[#E2E8F0] text-[11px]"
                  >
                    <div className="min-w-0 truncate">
                      <span className="text-[#172033] font-medium">{ct.campaign_name}</span>
                      <span className="text-[#64748B] font-mono ml-1.5">({ct.template_name})</span>
                    </div>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono uppercase shrink-0 border ${
                        ct.status === "read" || ct.status === "delivered"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : ct.status === "failed" || ct.status === "suppressed"
                            ? "bg-red-50 text-red-700 border-red-200"
                            : "bg-slate-100 text-slate-600 border-slate-200"
                      }`}
                    >
                      {ct.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Connected Bookings & Financial Summary (Phase 9) */}
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-2.5 text-xs shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold uppercase tracking-wider text-[#64748B] flex items-center gap-1.5">
                <BadgeIndianRupee className="w-3.5 h-3.5 text-emerald-600" />
                Bookings &amp; Finance ({linkedBookings.length})
              </span>
              <Link
                to={crmFinanceUrl({ tab: "bookings", leadId: lead.id })}
                className="text-[#0F172A] hover:underline font-semibold inline-flex items-center gap-1"
              >
                Open Finance <ExternalLink className="w-3 h-3" />
              </Link>
            </div>
            {linkedBookings.length === 0 ? (
              <p className="text-[11px] text-[#64748B]">
                No property booking recorded for this customer yet.
              </p>
            ) : (
              <div className="space-y-2">
                {linkedBookings.map((bk) => (
                  <Link
                    key={bk.id}
                    to={crmFinanceUrl({ tab: "bookings", bookingId: bk.id, leadId: lead.id })}
                    className="block p-2.5 rounded-lg bg-[#F8FAFC] hover:bg-slate-100 border border-[#E2E8F0] transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#172033] truncate">
                        {bk.project_name || "Property Booking"}
                        {bk.booking_reference ? ` · ${bk.booking_reference}` : ""}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold uppercase shrink-0">
                        {bk.status.replace(/_/g, " ")}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#64748B] mt-1 flex flex-wrap items-center gap-2">
                      <span>Booking Value: {formatInrCompact(Number(bk.final_booking_value_inr || bk.agreement_value_inr || 0))}</span>
                      {bk.unit_number && <span>· Unit {bk.unit_number}</span>}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Connected Interior Enquiries & Projects (Phase 8) */}
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-2.5 text-xs shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold uppercase tracking-wider text-[#64748B] flex items-center gap-1.5">
                <Paintbrush className="w-3.5 h-3.5 text-indigo-600" />
                Interior Design ({linkedInteriorEnquiries.length})
              </span>
              <Link
                to={crmInteriorsUrl({ tab: "enquiries", leadId: lead.id })}
                className="text-[#0F172A] hover:underline font-semibold inline-flex items-center gap-1"
              >
                Open Interiors <ExternalLink className="w-3 h-3" />
              </Link>
            </div>
            {linkedInteriorEnquiries.length === 0 ? (
              <p className="text-[11px] text-[#64748B]">
                No interior design enquiry linked yet.
              </p>
            ) : (
              <div className="space-y-2">
                {linkedInteriorEnquiries.map((enq) => {
                  const proj = linkedInteriorProjects.find((p) => p.enquiry_id === enq.id);
                  return (
                    <Link
                      key={enq.id}
                      to={crmInteriorsUrl({
                        tab: proj ? "projects" : "enquiries",
                        enquiryId: enq.id,
                        projectId: proj?.id,
                        leadId: lead.id,
                      })}
                      className="block p-2.5 rounded-lg bg-[#F8FAFC] hover:bg-slate-100 border border-[#E2E8F0] transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#172033] truncate">
                          {enq.property_name || (proj ? `Interior Project (${proj.current_stage.replace(/_/g, " ")})` : "Interior Design Enquiry")}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-semibold uppercase shrink-0">
                          {(proj?.status || enq.status).replace(/_/g, " ")}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#64748B] mt-1">
                        {[
                          enq.preferred_style,
                          enq.budget_inr
                            ? formatInrCompact(Number(enq.budget_inr))
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "View interior specifications"}
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* Quick Activity Recorder */}
          <form
            onSubmit={handleAddActivity}
            className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-3 shadow-2xs"
          >
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "note", label: "Add Note" },
                  { id: "interaction", label: "Log Call / Touch" },
                  { id: "followup", label: "Follow-Up" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActivityTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    activityTab === tab.id
                      ? "bg-[#0F172A] text-white"
                      : "bg-slate-100 text-[#64748B] hover:text-[#172033] hover:bg-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activityTab === "note" && (
              <Textarea
                rows={2}
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Append note to lead record..."
                className="bg-[#F8FAFC] border-[#E2E8F0] text-xs text-[#172033] placeholder:text-slate-400"
              />
            )}

            {activityTab === "interaction" && (
              <Textarea
                rows={2}
                value={interactionSummary}
                onChange={(e) => setInteractionSummary(e.target.value)}
                placeholder="e.g. Spoke on call, shared floor plans and price sheet..."
                className="bg-[#F8FAFC] border-[#E2E8F0] text-xs text-[#172033] placeholder:text-slate-400"
              />
            )}

            {activityTab === "followup" && (
              <div className="space-y-2">
                <Input
                  type="datetime-local"
                  value={followUpInput}
                  onChange={(e) => setFollowUpInput(e.target.value)}
                  className="bg-[#F8FAFC] border-[#E2E8F0] text-xs text-[#172033]"
                />
                <Input
                  value={followUpNoteInput}
                  onChange={(e) => setFollowUpNoteInput(e.target.value)}
                  placeholder="Follow-up reminder details..."
                  className="bg-[#F8FAFC] border-[#E2E8F0] text-xs text-[#172033]"
                />
              </div>
            )}

            <div className="flex justify-end">
              <Button
                type="submit"
                size="sm"
                disabled={savingActivity}
                className="bg-[#0F172A] hover:bg-slate-800 text-white font-semibold h-8 text-xs"
              >
                {savingActivity ? (
                  <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5 mr-1.5" />
                )}
                Save to Timeline
              </Button>
            </div>
          </form>

          {/* User-Friendly Activity History */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#64748B] flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-amber-600" />
                Activity History
              </h4>
              <span className="text-[11px] text-[#64748B]">Latest first</span>
            </div>

            {loadingActivities ? (
              <div className="flex items-center justify-center py-8 text-[#64748B] text-xs gap-2 bg-white rounded-xl border border-[#E2E8F0]">
                <Loader2 className="w-4 h-4 animate-spin text-[#0F172A]" />
                Loading activity history...
              </div>
            ) : activities.length === 0 ? (
              <div className="text-xs text-[#64748B] py-6 text-center bg-white rounded-xl border border-[#E2E8F0]">
                No recorded activities yet for this lead.
              </div>
            ) : (
              <div className="space-y-2.5">
                {[...activities]
                  .sort(
                    (a, b) =>
                      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
                  )
                  .map((act) => {
                    const item = formatLeadActivity(act, staffLookup);
                    const tone = TIMELINE_TONE_STYLES[item.tone] ?? TIMELINE_TONE_STYLES.slate;
                    return (
                      <div
                        key={item.id}
                        className="p-3.5 rounded-xl bg-white border border-[#E2E8F0] shadow-2xs flex items-start gap-3"
                      >
                        <div
                          className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${tone.iconBox}`}
                          aria-hidden="true"
                        >
                          {renderTimelineIcon(item.icon)}
                        </div>

                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span
                              className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${tone.badge}`}
                            >
                              {item.title}
                            </span>
                            <span className="text-[11px] text-[#64748B] flex items-center gap-1 shrink-0">
                              <Clock className="w-3 h-3" />
                              {item.timestampLabel}
                            </span>
                          </div>

                          <p className="text-xs sm:text-[13px] text-[#172033] leading-relaxed font-medium">
                            {item.description}
                          </p>

                          {item.detail && (
                            <p className="text-xs text-slate-700 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-2.5 py-2 leading-relaxed break-words">
                              {item.detail}
                            </p>
                          )}

                          <div className="text-[11px] text-[#64748B] flex items-center gap-1.5 pt-0.5">
                            <User className="w-3 h-3 text-slate-400 shrink-0" />
                            <span>By {item.actorLabel}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </div>
      </SheetContent>

      <LeadStatusActionModals
        request={workflowRequest}
        onClose={() => setWorkflowRequest(null)}
        staffDirectory={staffDirectory}
        projects={projectsCatalog}
        defaultOwnerId={lead.assigned_to}
        onWorkflowCompleted={(updatedLead, _msg, followUpNextLead) => {
          if (updatedLead) onLeadUpdated(updatedLead);
          void loadIntelligenceData(lead.id);
          void loadActivities(lead.id);
          if (followUpNextLead) {
            setTimeout(() => {
              setWorkflowRequest({
                type: "schedule_followup",
                lead: followUpNextLead,
                defaultPurpose: "Post-site-visit follow-up",
              });
            }, 120);
          }
        }}
      />
    </Sheet>
  );
};
