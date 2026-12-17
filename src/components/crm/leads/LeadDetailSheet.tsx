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
  assignCrmLead,
  fetchFullProjectsCatalog,
  fetchLeadActivities,
  fetchLeadById,
  fetchLeadProperties,
  fetchLeadRequirement,
  updateCrmLead,
} from "@/lib/crmLeadsService";
import { fetchFollowUpsForLead, fetchSiteVisitsForLead } from "@/lib/crmFollowUpsService";
import { fetchLeadWhatsAppSummary } from "@/lib/crmWhatsAppIntelligenceService";
import { getCustomerServiceWindow } from "@/lib/crmWhatsApp";
import { handleDirectWhatsAppAnchorClick } from "@/lib/whatsappPhone";
import {
  formatLeadActivity,
  type ActivityIconKind,
  type ActivityTone,
} from "@/lib/leadActivityFormatter";
import { CustomerRequirementsSection } from "./CustomerRequirementsSection";
import { LeadPropertiesAndMatchesSection } from "./LeadPropertiesAndMatchesSection";
import { LeadFollowUpsAndVisitsSection } from "./LeadFollowUpsAndVisitsSection";
import {
  formatDisplayDateTime,
  formatTelHref,
  formatWhatsAppHref,
  getStatusBadgeClass,
  LEAD_STATUS_OPTIONS,
  toDateTimeLocalValue,
} from "./leadConstants";
import {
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
  Phone,
  RefreshCw,
  Send,
  ShieldCheck,
  SlidersHorizontal,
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
    badge: "bg-sky-500/15 text-sky-300 border-sky-500/30",
    iconBox: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  },
  amber: {
    badge: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    iconBox: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  },
  emerald: {
    badge: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    iconBox: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  },
  purple: {
    badge: "bg-purple-500/15 text-purple-300 border-purple-500/30",
    iconBox: "bg-purple-500/15 text-purple-300 border-purple-500/30",
  },
  indigo: {
    badge: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
    iconBox: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
  },
  cyan: {
    badge: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
    iconBox: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
  },
  teal: {
    badge: "bg-teal-500/15 text-teal-300 border-teal-500/30",
    iconBox: "bg-teal-500/15 text-teal-300 border-teal-500/30",
  },
  rose: {
    badge: "bg-rose-500/15 text-rose-300 border-rose-500/30",
    iconBox: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  },
  slate: {
    badge: "bg-slate-800 text-slate-200 border-slate-700",
    iconBox: "bg-slate-800 text-slate-300 border-slate-700",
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
      const [reqData, propData, fuData, svData, waData] = await Promise.all([
        fetchLeadRequirement(leadId).catch(() => null),
        fetchLeadProperties(leadId, catalog).catch(() => []),
        fetchFollowUpsForLead(leadId).catch(() => []),
        fetchSiteVisitsForLead(leadId).catch(() => []),
        fetchLeadWhatsAppSummary(leadId).catch(() => null),
      ]);
      setRequirement(reqData);
      setProperties(propData);
      setFollowUps(fuData);
      setSiteVisits(svData);
      setWaSummary(waData);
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
    try {
      const updated = await updateCrmLead(lead.id, { status: newStatus });
      onLeadUpdated(updated);
      await loadActivities(lead.id);
    } catch (err: unknown) {
      setFeedbackError(err instanceof Error ? err.message : "Failed to update status.");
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
        const iso = followUpInput ? new Date(followUpInput).toISOString() : null;
        const updated = await updateCrmLead(lead.id, {
          follow_up_at: iso,
          follow_up_notes: followUpNoteInput.trim() || null,
        });
        onLeadUpdated(updated);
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
        className="w-full sm:max-w-xl bg-slate-950 border-slate-800 text-slate-100 overflow-y-auto p-0"
      >
        <div className="p-6 border-b border-slate-800 bg-slate-900/70">
          <SheetHeader className="text-left space-y-2">
            <div className="flex items-start justify-between gap-3 pr-6">
              <div>
                <SheetTitle className="text-xl text-slate-100">
                  {lead.full_name || "Unnamed Lead"}
                </SheetTitle>
                <SheetDescription className="text-slate-400 font-mono text-xs mt-0.5">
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
                className="border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 shrink-0"
              >
                <Edit3 className="w-3.5 h-3.5 mr-1.5" />
                Edit
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <a
                href={formatTelHref(lead.phone)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-100 transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-amber-400" />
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-xs font-medium text-emerald-300 transition-colors"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                WhatsApp
                <ExternalLink className="w-3 h-3 opacity-70" />
              </a>
              <Link
                to={`/crm/inbox?leadId=${encodeURIComponent(lead.id)}&phone=${encodeURIComponent(lead.normalized_phone || lead.phone)}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors"
              >
                Open Inbox
              </Link>
              <select
                aria-label="Lead Status"
                value={lead.status}
                onChange={(e) => handleStatusChange(e.target.value as CrmLeadStatus)}
                className={`ml-auto text-xs font-medium px-2.5 py-1.5 rounded-lg border outline-none ${getStatusBadgeClass(lead.status)} bg-slate-900`}
              >
                {LEAD_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-slate-900 text-slate-100">
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </SheetHeader>
        </div>

        <div className="p-6 space-y-6">
          {feedbackError && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
              {feedbackError}
            </div>
          )}

          {/* Ownership Card */}
          <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-amber-400" />
                Lead Ownership
              </span>
              <span className="text-xs text-slate-300 font-medium">
                {ownerProfile ? `${ownerProfile.full_name} (${ownerProfile.role})` : lead.assigned_to || "Unassigned"}
              </span>
            </div>

            {canAssignLeads ? (
              <div className="space-y-2 pt-1 border-t border-slate-800/80">
                <div className="flex gap-2">
                  <select
                    aria-label="Reassign Lead Owner"
                    value={selectedOwner}
                    onChange={(e) => setSelectedOwner(e.target.value)}
                    className="flex-1 h-9 rounded-lg border border-slate-800 bg-slate-950 px-2.5 text-xs text-slate-100 outline-none focus:border-amber-500"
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
                    className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold h-9"
                  >
                    {assigning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Reassign"}
                  </Button>
                </div>
                {selectedOwner !== (lead.assigned_to ?? "") && (
                  <Input
                    value={assignReason}
                    onChange={(e) => setAssignReason(e.target.value)}
                    placeholder="Reason for reassignment (recorded in audit trail)"
                    className="h-8 text-xs bg-slate-950 border-slate-800 text-slate-200"
                  />
                )}
              </div>
            ) : (
              <p className="text-[11px] text-slate-500 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" />
                Lead reassignment is restricted to administrators.
              </p>
            )}
          </div>

          {/* Profile & Attribution Details */}
          <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-4 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Requirement & Attribution
            </h4>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
              <div>
                <dt className="text-slate-500">Email</dt>
                <dd className="text-slate-200 flex items-center gap-1 mt-0.5 break-all">
                  <Mail className="w-3 h-3 text-slate-500 shrink-0" />
                  {lead.email || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Project</dt>
                <dd className="text-slate-200 flex items-center gap-1 mt-0.5">
                  <Building2 className="w-3 h-3 text-amber-400 shrink-0" />
                  {lead.project_name || "General"}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Looking For</dt>
                <dd className="text-slate-200 mt-0.5">{lead.looking_for || "—"}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Budget</dt>
                <dd className="text-emerald-300 font-medium mt-0.5">{lead.budget || "—"}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Preferred Location</dt>
                <dd className="text-slate-200 mt-0.5">{lead.preferred_location || "—"}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Source</dt>
                <dd className="text-slate-200 mt-0.5 capitalize">{lead.source}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Next Follow-Up</dt>
                <dd className="text-purple-300 mt-0.5 flex items-center gap-1">
                  <CalendarClock className="w-3 h-3 shrink-0" />
                  {formatDisplayDateTime(lead.follow_up_at)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Created</dt>
                <dd className="text-slate-300 mt-0.5">{formatDisplayDateTime(lead.created_at)}</dd>
              </div>
              {(lead.utm_source || lead.utm_campaign || lead.landing_page) && (
                <div className="col-span-2 pt-2 border-t border-slate-800/80 text-[11px] text-slate-400 space-y-0.5">
                  {lead.landing_page && <div>Landing: {lead.landing_page}</div>}
                  {(lead.utm_source || lead.utm_medium || lead.utm_campaign) && (
                    <div>
                      UTM: {[lead.utm_source, lead.utm_medium, lead.utm_campaign].filter(Boolean).join(" / ")}
                    </div>
                  )}
                </div>
              )}
            </dl>
            {lead.notes && (
              <div className="pt-2 border-t border-slate-800/80">
                <div className="text-[11px] text-slate-500 mb-1">Current Notes</div>
                <p className="text-xs text-slate-200 whitespace-pre-wrap bg-slate-950/70 p-2.5 rounded-lg border border-slate-800">
                  {lead.notes}
                </p>
              </div>
            )}
          </div>

          {/* Phase 3: Customer Requirement Profile */}
          <CustomerRequirementsSection
            leadId={lead.id}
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
          <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
                WhatsApp &amp; Campaign History
              </span>
              {waSummary?.conversation?.id && (
                <Link
                  to={`/crm/inbox?id=${encodeURIComponent(waSummary.conversation.id)}`}
                  className="text-amber-400 hover:text-amber-300 font-semibold inline-flex items-center gap-1"
                >
                  Open Thread <ExternalLink className="w-3 h-3" />
                </Link>
              )}
            </div>

            {waSummary?.is_suppressed && (
              <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-[11px]">
                Suppressed / Opted Out ({waSummary.suppression_reason || "customer_opt_out"}). Automated &amp; marketing WhatsApp dispatches are blocked.
              </div>
            )}

            {waSummary?.conversation ? (
              <div className="space-y-2">
                {(() => {
                  const win = getCustomerServiceWindow(waSummary.recent_messages || []);
                  return (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-slate-950/70 p-2 rounded-lg border border-slate-800">
                      <span className={win.isOpen ? "text-emerald-300 font-semibold" : "text-amber-300 font-semibold"}>
                        24h Window: {win.isOpen ? `Open (${win.formattedRemaining})` : "Expired (Template Required)"}
                      </span>
                      <span className="text-slate-400 font-mono">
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
                        className="p-2 rounded-lg bg-slate-950/60 border border-slate-800/80 flex items-start justify-between gap-2 text-[11px]"
                      >
                        <div className="min-w-0">
                          <span
                            className={`font-semibold mr-1.5 ${
                              m.direction === "inbound" ? "text-sky-300" : "text-emerald-300"
                            }`}
                          >
                            {m.direction === "inbound" ? "Customer:" : "CRM:"}
                          </span>
                          <span className="text-slate-200 break-words">{m.content || `[${m.message_type}]`}</span>
                        </div>
                        <span className="text-[10px] font-mono text-slate-500 shrink-0">
                          {m.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="text-[11px] text-slate-500">
                No WhatsApp conversation thread linked with this phone yet.
              </div>
            )}

            {waSummary?.campaign_touches && waSummary.campaign_touches.length > 0 && (
              <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                  Campaign Touches ({waSummary.campaign_touches.length})
                </div>
                {waSummary.campaign_touches.slice(0, 5).map((ct) => (
                  <div
                    key={ct.recipient_id}
                    className="flex items-center justify-between gap-2 p-2 rounded bg-slate-950/60 border border-slate-800/70 text-[11px]"
                  >
                    <div className="min-w-0 truncate">
                      <span className="text-slate-200 font-medium">{ct.campaign_name}</span>
                      <span className="text-slate-500 font-mono ml-1.5">({ct.template_name})</span>
                    </div>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono uppercase shrink-0 ${
                        ct.status === "read" || ct.status === "delivered"
                          ? "bg-emerald-500/15 text-emerald-300"
                          : ct.status === "failed" || ct.status === "suppressed"
                            ? "bg-rose-500/15 text-rose-300"
                            : "bg-slate-800 text-slate-300"
                      }`}
                    >
                      {ct.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick Activity Recorder */}
          <form
            onSubmit={handleAddActivity}
            className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3"
          >
            <div className="flex gap-1.5">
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
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    activityTab === tab.id
                      ? "bg-amber-500 text-slate-950"
                      : "bg-slate-800 text-slate-300 hover:bg-slate-700"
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
                className="bg-slate-950 border-slate-800 text-xs text-slate-100"
              />
            )}

            {activityTab === "interaction" && (
              <Textarea
                rows={2}
                value={interactionSummary}
                onChange={(e) => setInteractionSummary(e.target.value)}
                placeholder="e.g. Spoke on call, shared floor plans and price sheet..."
                className="bg-slate-950 border-slate-800 text-xs text-slate-100"
              />
            )}

            {activityTab === "followup" && (
              <div className="space-y-2">
                <Input
                  type="datetime-local"
                  value={followUpInput}
                  onChange={(e) => setFollowUpInput(e.target.value)}
                  className="bg-slate-950 border-slate-800 text-xs text-slate-100"
                />
                <Input
                  value={followUpNoteInput}
                  onChange={(e) => setFollowUpNoteInput(e.target.value)}
                  placeholder="Follow-up reminder details..."
                  className="bg-slate-950 border-slate-800 text-xs text-slate-100"
                />
              </div>
            )}

            <div className="flex justify-end">
              <Button
                type="submit"
                size="sm"
                disabled={savingActivity}
                className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold h-8 text-xs"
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
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-amber-400" />
                Activity History
              </h4>
              <span className="text-[11px] text-slate-500">Latest first</span>
            </div>

            {loadingActivities ? (
              <div className="flex items-center justify-center py-8 text-slate-400 text-xs gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                Loading activity history...
              </div>
            ) : activities.length === 0 ? (
              <div className="text-xs text-slate-500 py-6 text-center bg-slate-900/40 rounded-xl border border-slate-800">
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
                        className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800/90 flex items-start gap-3"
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
                            <span className="text-[11px] text-slate-400 flex items-center gap-1 shrink-0">
                              <Clock className="w-3 h-3" />
                              {item.timestampLabel}
                            </span>
                          </div>

                          <p className="text-xs sm:text-[13px] text-slate-100 leading-relaxed font-medium">
                            {item.description}
                          </p>

                          {item.detail && (
                            <p className="text-xs text-slate-300 bg-slate-950/60 border border-slate-800/80 rounded-lg px-2.5 py-2 leading-relaxed break-words">
                              {item.detail}
                            </p>
                          )}

                          <div className="text-[11px] text-slate-400 flex items-center gap-1.5 pt-0.5">
                            <User className="w-3 h-3 text-slate-500 shrink-0" />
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
    </Sheet>
  );
};
