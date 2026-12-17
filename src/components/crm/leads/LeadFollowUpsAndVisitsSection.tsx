import React, { useState } from "react";
import type {
  CrmFollowUp,
  CrmProjectCatalogItem,
  CrmSiteVisit,
  FollowUpPriority,
  FollowUpType,
  InterestLevelAfterVisit,
  StaffProfile,
} from "@/types/crm";
import {
  cancelFollowUp,
  cancelSiteVisit,
  completeFollowUp,
  completeSiteVisit,
  confirmSiteVisit,
  createFollowUp,
  createSiteVisit,
  markSiteVisitNoShow,
  rescheduleFollowUp,
  rescheduleSiteVisit,
} from "@/lib/crmFollowUpsService";
import { classifyFollowUpBucket } from "@/lib/followUpIntelligence";
import {
  FOLLOW_UP_PRIORITY_OPTIONS,
  FOLLOW_UP_TYPE_OPTIONS,
  INTEREST_AFTER_VISIT_OPTIONS,
  SITE_VISIT_STATUS_OPTIONS,
  formatDisplayDateTime,
} from "./leadConstants";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  CalendarCheck,
  CalendarClock,
  Check,
  Clock,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  UserX,
  X,
} from "lucide-react";

interface LeadFollowUpsAndVisitsSectionProps {
  leadId: string;
  defaultAssignedTo: string | null;
  followUps: CrmFollowUp[];
  siteVisits: CrmSiteVisit[];
  loading: boolean;
  projectsCatalog: CrmProjectCatalogItem[];
  staffDirectory: StaffProfile[];
  onUpdated: () => void;
}

export const LeadFollowUpsAndVisitsSection: React.FC<LeadFollowUpsAndVisitsSectionProps> = ({
  leadId,
  defaultAssignedTo,
  followUps,
  siteVisits,
  loading,
  projectsCatalog,
  staffDirectory,
  onUpdated,
}) => {
  const [subTab, setSubTab] = useState<"followups" | "visits">("followups");
  const [showAddFollowUp, setShowAddFollowUp] = useState(false);
  const [showAddVisit, setShowAddVisit] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Follow-up form
  const [fuType, setFuType] = useState<FollowUpType>("call");
  const [fuPriority, setFuPriority] = useState<FollowUpPriority>("medium");
  const [fuDateTime, setFuDateTime] = useState("");
  const [fuPurpose, setFuPurpose] = useState("");
  const [fuNotes, setFuNotes] = useState("");
  const [fuAssignee, setFuAssignee] = useState(defaultAssignedTo ?? "");

  // Inline reschedule follow-up
  const [reschedFuId, setReschedFuId] = useState<string | null>(null);
  const [reschedFuDateTime, setReschedFuDateTime] = useState("");
  const [reschedFuNote, setReschedFuNote] = useState("");

  // Site visit form
  const [svProjectId, setSvProjectId] = useState("");
  const [svProjectName, setSvProjectName] = useState("");
  const [svDate, setSvDate] = useState("");
  const [svTime, setSvTime] = useState("11:00");
  const [svMeetingPoint, setSvMeetingPoint] = useState("");
  const [svNotes, setSvNotes] = useState("");
  const [svAssignee, setSvAssignee] = useState(defaultAssignedTo ?? "");

  // Complete site visit inline form
  const [completingVisit, setCompletingVisit] = useState<CrmSiteVisit | null>(null);
  const [svFeedback, setSvFeedback] = useState("");
  const [svInterestAfter, setSvInterestAfter] = useState<InterestLevelAfterVisit>("high");
  const [svNextAction, setSvNextAction] = useState("");
  const [svNextFollowUp, setSvNextFollowUp] = useState("");

  // Reschedule site visit inline form
  const [reschedVisitId, setReschedVisitId] = useState<string | null>(null);
  const [reschedVisitDate, setReschedVisitDate] = useState("");
  const [reschedVisitTime, setReschedVisitTime] = useState("11:00");

  const activeStaff = staffDirectory.filter((s) => s.is_active);

  const handleCreateFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fuDateTime || !fuPurpose.trim()) {
      setErrorMsg("Follow-up date/time and purpose are required.");
      return;
    }
    setErrorMsg(null);
    setBusyId("create-fu");
    try {
      await createFollowUp({
        lead_id: leadId,
        assigned_to: fuAssignee || defaultAssignedTo || null,
        scheduled_at: new Date(fuDateTime).toISOString(),
        follow_up_type: fuType,
        priority: fuPriority,
        purpose: fuPurpose,
        notes: fuNotes,
      });
      setFuDateTime("");
      setFuPurpose("");
      setFuNotes("");
      setShowAddFollowUp(false);
      onUpdated();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to schedule follow-up.");
    } finally {
      setBusyId(null);
    }
  };

  const handleRescheduleFu = async (fuId: string) => {
    if (!reschedFuDateTime) return;
    setErrorMsg(null);
    setBusyId(fuId);
    try {
      await rescheduleFollowUp(fuId, new Date(reschedFuDateTime).toISOString(), reschedFuNote);
      setReschedFuId(null);
      setReschedFuDateTime("");
      setReschedFuNote("");
      onUpdated();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to reschedule follow-up.");
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!svDate || !svTime) {
      setErrorMsg("Visit date and time are required.");
      return;
    }
    setErrorMsg(null);
    setBusyId("create-sv");
    try {
      await createSiteVisit({
        lead_id: leadId,
        project_id: svProjectId || null,
        project_name: svProjectName || null,
        visit_date: svDate,
        visit_time: svTime,
        assigned_to: svAssignee || defaultAssignedTo || null,
        meeting_point: svMeetingPoint,
        notes: svNotes,
      });
      setSvDate("");
      setSvMeetingPoint("");
      setSvNotes("");
      setShowAddVisit(false);
      onUpdated();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to schedule site visit.");
    } finally {
      setBusyId(null);
    }
  };

  const handleCompleteVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completingVisit) return;
    setErrorMsg(null);
    setBusyId(completingVisit.id);
    try {
      await completeSiteVisit(completingVisit, {
        customer_attended: true,
        customer_feedback: svFeedback,
        interest_level_after: svInterestAfter,
        next_action: svNextAction,
        next_follow_up_at: svNextFollowUp ? new Date(svNextFollowUp).toISOString() : null,
      });
      setCompletingVisit(null);
      setSvFeedback("");
      setSvNextAction("");
      setSvNextFollowUp("");
      onUpdated();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to complete site visit.");
    } finally {
      setBusyId(null);
    }
  };

  const handleRescheduleVisit = async (visitId: string) => {
    if (!reschedVisitDate || !reschedVisitTime) return;
    setErrorMsg(null);
    setBusyId(visitId);
    try {
      await rescheduleSiteVisit(visitId, reschedVisitDate, reschedVisitTime);
      setReschedVisitId(null);
      setReschedVisitDate("");
      onUpdated();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to reschedule site visit.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setSubTab("followups")}
            className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors ${
              subTab === "followups"
                ? "bg-amber-500 text-slate-950 font-semibold"
                : "bg-slate-800 text-slate-300 hover:bg-slate-700"
            }`}
          >
            <CalendarClock className="w-3.5 h-3.5" />
            Follow-Ups ({followUps.filter((f) => f.status === "pending").length} open / {followUps.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab("visits")}
            className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors ${
              subTab === "visits"
                ? "bg-amber-500 text-slate-950 font-semibold"
                : "bg-slate-800 text-slate-300 hover:bg-slate-700"
            }`}
          >
            <CalendarCheck className="w-3.5 h-3.5" />
            Site Visits ({siteVisits.length})
          </button>
        </div>

        {subTab === "followups" ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setShowAddFollowUp((v) => !v)}
            className="h-7 px-2.5 text-xs border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800"
          >
            <Plus className="w-3 h-3 mr-1" />
            Schedule Follow-Up
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setShowAddVisit((v) => !v)}
            className="h-7 px-2.5 text-xs border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800"
          >
            <Plus className="w-3 h-3 mr-1" />
            Schedule Visit
          </Button>
        )}
      </div>

      {errorMsg && (
        <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-2 text-xs text-slate-400 py-3">
          <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
          Loading follow-up & visit history...
        </div>
      ) : subTab === "followups" ? (
        <div className="space-y-3">
          {showAddFollowUp && (
            <form
              onSubmit={handleCreateFollowUp}
              className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 space-y-2.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  aria-label="Follow-up Type"
                  value={fuType}
                  onChange={(e) => setFuType(e.target.value as FollowUpType)}
                  className="h-8 rounded-md border border-slate-800 bg-slate-900 px-2 text-xs text-slate-100"
                >
                  {FOLLOW_UP_TYPE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Follow-up Priority"
                  value={fuPriority}
                  onChange={(e) => setFuPriority(e.target.value as FollowUpPriority)}
                  className="h-8 rounded-md border border-slate-800 bg-slate-900 px-2 text-xs text-slate-100"
                >
                  {FOLLOW_UP_PRIORITY_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      Priority: {o.label}
                    </option>
                  ))}
                </select>
                <Input
                  aria-label="Follow-up Scheduled Date Time"
                  type="datetime-local"
                  required
                  value={fuDateTime}
                  onChange={(e) => setFuDateTime(e.target.value)}
                  className="h-8 text-xs bg-slate-900 border-slate-800 text-slate-100"
                />
                <select
                  aria-label="Follow-up Assignee"
                  value={fuAssignee}
                  onChange={(e) => setFuAssignee(e.target.value)}
                  className="h-8 rounded-md border border-slate-800 bg-slate-900 px-2 text-xs text-slate-100"
                >
                  <option value="">Default Owner</option>
                  {activeStaff.map((s) => (
                    <option key={s.user_id} value={s.user_id}>
                      {s.full_name}
                    </option>
                  ))}
                </select>
              </div>
              <Input
                aria-label="Follow-up Purpose"
                required
                value={fuPurpose}
                onChange={(e) => setFuPurpose(e.target.value)}
                placeholder="Purpose (e.g. Share floor plan PDF & confirm budget)"
                className="h-8 text-xs bg-slate-900 border-slate-800 text-slate-100"
              />
              <Input
                aria-label="Follow-up Notes"
                value={fuNotes}
                onChange={(e) => setFuNotes(e.target.value)}
                placeholder="Optional reminder notes..."
                className="h-8 text-xs bg-slate-900 border-slate-800 text-slate-100"
              />
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setShowAddFollowUp(false)}
                  className="h-7 text-xs text-slate-400"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={busyId === "create-fu"}
                  className="h-7 bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold text-xs"
                >
                  Save Follow-Up
                </Button>
              </div>
            </form>
          )}

          {followUps.length === 0 ? (
            <p className="text-xs text-slate-500">
              No structured follow-ups recorded yet. Schedule one above.
            </p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {followUps.map((fu) => {
                const bucket = classifyFollowUpBucket(fu);
                const priorityMeta = FOLLOW_UP_PRIORITY_OPTIONS.find((p) => p.value === fu.priority);
                return (
                  <div
                    key={fu.id}
                    className="p-2.5 rounded-lg bg-slate-950/75 border border-slate-800 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-semibold text-slate-100">
                            {fu.purpose}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 uppercase">
                            {fu.follow_up_type}
                          </span>
                          {priorityMeta && (
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded border ${priorityMeta.badgeClass}`}
                            >
                              {priorityMeta.label}
                            </span>
                          )}
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded border capitalize ${
                              bucket === "overdue"
                                ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
                                : fu.status === "completed"
                                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                                  : fu.status === "rescheduled"
                                    ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                                    : fu.status === "cancelled"
                                      ? "bg-slate-800 text-slate-400 border-slate-700"
                                      : "bg-purple-500/15 text-purple-200 border-purple-500/30"
                            }`}
                          >
                            {bucket === "overdue" ? "Overdue" : fu.status}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                          <Clock className="w-3 h-3" />
                          {formatDisplayDateTime(fu.scheduled_at)}
                        </div>
                        {fu.notes && (
                          <div className="text-[11px] text-slate-400 mt-1">{fu.notes}</div>
                        )}
                      </div>

                      {fu.status === "pending" && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            title="Mark Completed"
                            disabled={busyId === fu.id}
                            onClick={async () => {
                              setBusyId(fu.id);
                              try {
                                await completeFollowUp(fu.id);
                                onUpdated();
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="p-1.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Reschedule"
                            disabled={busyId === fu.id}
                            onClick={() => {
                              setReschedFuId(reschedFuId === fu.id ? null : fu.id);
                              setReschedFuDateTime("");
                            }}
                            className="p-1.5 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-300"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Cancel Follow-Up"
                            disabled={busyId === fu.id}
                            onClick={async () => {
                              setBusyId(fu.id);
                              try {
                                await cancelFollowUp(fu.id);
                                onUpdated();
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {reschedFuId === fu.id && (
                      <div className="pt-2 border-t border-slate-800 flex flex-wrap gap-2 items-center">
                        <Input
                          type="datetime-local"
                          value={reschedFuDateTime}
                          onChange={(e) => setReschedFuDateTime(e.target.value)}
                          className="h-9 sm:h-7 text-xs bg-slate-900 border-slate-800 text-slate-100 w-full sm:flex-1 sm:min-w-[170px]"
                        />
                        <Input
                          value={reschedFuNote}
                          onChange={(e) => setReschedFuNote(e.target.value)}
                          placeholder="Reason/note"
                          className="h-9 sm:h-7 text-xs bg-slate-900 border-slate-800 text-slate-100 w-full sm:flex-1 sm:min-w-[120px]"
                        />
                        <Button
                          type="button"
                          size="sm"
                          disabled={!reschedFuDateTime || busyId === fu.id}
                          onClick={() => void handleRescheduleFu(fu.id)}
                          className="h-7 bg-amber-500 text-slate-950 text-xs font-semibold"
                        >
                          Confirm
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {showAddVisit && (
            <form
              onSubmit={handleCreateVisit}
              className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 space-y-2.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  aria-label="Site Visit Project"
                  value={svProjectId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSvProjectId(id);
                    const p = projectsCatalog.find((x) => x.id === id);
                    if (p) setSvProjectName(p.name);
                  }}
                  className="h-8 rounded-md border border-slate-800 bg-slate-900 px-2 text-xs text-slate-100"
                >
                  <option value="">Select Catalog Project...</option>
                  {projectsCatalog.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <Input
                  aria-label="Custom Project Name"
                  value={svProjectName}
                  onChange={(e) => setSvProjectName(e.target.value)}
                  placeholder="Project display name"
                  className="h-8 text-xs bg-slate-900 border-slate-800 text-slate-100"
                />
                <Input
                  aria-label="Visit Date"
                  type="date"
                  required
                  value={svDate}
                  onChange={(e) => setSvDate(e.target.value)}
                  className="h-8 text-xs bg-slate-900 border-slate-800 text-slate-100"
                />
                <Input
                  aria-label="Visit Time"
                  type="time"
                  required
                  value={svTime}
                  onChange={(e) => setSvTime(e.target.value)}
                  className="h-8 text-xs bg-slate-900 border-slate-800 text-slate-100"
                />
                <Input
                  aria-label="Meeting Point"
                  value={svMeetingPoint}
                  onChange={(e) => setSvMeetingPoint(e.target.value)}
                  placeholder="Meeting point (e.g. Sales Lounge Gate 1)"
                  className="h-8 text-xs bg-slate-900 border-slate-800 text-slate-100"
                />
                <select
                  aria-label="Visit Assigned Staff"
                  value={svAssignee}
                  onChange={(e) => setSvAssignee(e.target.value)}
                  className="h-8 rounded-md border border-slate-800 bg-slate-900 px-2 text-xs text-slate-100"
                >
                  <option value="">Default Owner</option>
                  {activeStaff.map((s) => (
                    <option key={s.user_id} value={s.user_id}>
                      {s.full_name}
                    </option>
                  ))}
                </select>
              </div>
              <Input
                aria-label="Visit Notes"
                value={svNotes}
                onChange={(e) => setSvNotes(e.target.value)}
                placeholder="Visit prep notes..."
                className="h-8 text-xs bg-slate-900 border-slate-800 text-slate-100"
              />
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setShowAddVisit(false)}
                  className="h-7 text-xs text-slate-400"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={busyId === "create-sv"}
                  className="h-7 bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold text-xs"
                >
                  Schedule Visit
                </Button>
              </div>
            </form>
          )}

          {completingVisit && (
            <form
              onSubmit={handleCompleteVisit}
              className="p-3 rounded-lg bg-slate-950/90 border border-emerald-500/30 space-y-2.5"
            >
              <div className="text-xs font-semibold text-emerald-300">
                Complete Site Visit: {completingVisit.project_name || "Property"}
              </div>
              <Textarea
                rows={2}
                required
                value={svFeedback}
                onChange={(e) => setSvFeedback(e.target.value)}
                placeholder="Customer feedback from site visit..."
                className="bg-slate-900 border-slate-800 text-xs text-slate-100"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  aria-label="Interest Level After Visit"
                  value={svInterestAfter}
                  onChange={(e) => setSvInterestAfter(e.target.value as InterestLevelAfterVisit)}
                  className="h-8 rounded-md border border-slate-800 bg-slate-900 px-2 text-xs text-slate-100"
                >
                  {INTEREST_AFTER_VISIT_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <Input
                  value={svNextAction}
                  onChange={(e) => setSvNextAction(e.target.value)}
                  placeholder="Next action (e.g. Send cost sheet)"
                  className="h-8 text-xs bg-slate-900 border-slate-800 text-slate-100"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">
                  Optional Next Follow-Up Date/Time (creates follow-up reminder automatically)
                </label>
                <Input
                  type="datetime-local"
                  value={svNextFollowUp}
                  onChange={(e) => setSvNextFollowUp(e.target.value)}
                  className="h-8 text-xs bg-slate-900 border-slate-800 text-slate-100"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setCompletingVisit(null)}
                  className="h-7 text-xs text-slate-400"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={busyId === completingVisit.id}
                  className="h-7 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-semibold text-xs"
                >
                  Save Completion & Feedback
                </Button>
              </div>
            </form>
          )}

          {siteVisits.length === 0 ? (
            <p className="text-xs text-slate-500">
              No site visits scheduled yet for this lead.
            </p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {siteVisits.map((sv) => {
                const statusMeta = SITE_VISIT_STATUS_OPTIONS.find((o) => o.value === sv.status);
                const isOpenVisit = sv.status === "scheduled" || sv.status === "confirmed";
                return (
                  <div
                    key={sv.id}
                    className="p-2.5 rounded-lg bg-slate-950/75 border border-slate-800 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-semibold text-slate-100">
                            {sv.project_name || "Site Visit"}
                          </span>
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded border ${statusMeta?.badgeClass ?? "bg-slate-800 text-slate-300"}`}
                          >
                            {statusMeta?.label ?? sv.status}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5 flex flex-wrap items-center gap-2">
                          <span>
                            {sv.visit_date} at {sv.visit_time.slice(0, 5)}
                          </span>
                          {sv.meeting_point && (
                            <span className="flex items-center gap-0.5">
                              <MapPin className="w-3 h-3 text-amber-400" />
                              {sv.meeting_point}
                            </span>
                          )}
                        </div>
                        {sv.customer_feedback && (
                          <div className="text-[11px] text-emerald-300/90 mt-1">
                            Feedback: {sv.customer_feedback}
                          </div>
                        )}
                        {sv.next_action && (
                          <div className="text-[11px] text-slate-300 mt-0.5">
                            Next: {sv.next_action}
                          </div>
                        )}
                      </div>

                      {isOpenVisit && (
                        <div className="flex items-center gap-1 shrink-0">
                          {sv.status === "scheduled" && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={busyId === sv.id}
                              onClick={async () => {
                                setBusyId(sv.id);
                                try {
                                  await confirmSiteVisit(sv.id);
                                  onUpdated();
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              className="h-6 px-2 text-[10px] border-emerald-500/40 text-emerald-300 bg-emerald-500/10"
                            >
                              Confirm
                            </Button>
                          )}
                          <button
                            type="button"
                            title="Complete & Log Feedback"
                            disabled={busyId === sv.id}
                            onClick={() => {
                              setCompletingVisit(sv);
                              setSvFeedback(sv.customer_feedback ?? "");
                              setSvNextAction(sv.next_action ?? "");
                            }}
                            className="p-1.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="No Show"
                            disabled={busyId === sv.id}
                            onClick={async () => {
                              setBusyId(sv.id);
                              try {
                                await markSiteVisitNoShow(sv, "Customer did not attend scheduled visit");
                                onUpdated();
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="p-1.5 rounded bg-rose-500/15 hover:bg-rose-500/25 text-rose-300"
                          >
                            <UserX className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Reschedule Visit"
                            disabled={busyId === sv.id}
                            onClick={() => {
                              setReschedVisitId(reschedVisitId === sv.id ? null : sv.id);
                              setReschedVisitDate(sv.visit_date);
                              setReschedVisitTime(sv.visit_time.slice(0, 5));
                            }}
                            className="p-1.5 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-300"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Cancel Visit"
                            disabled={busyId === sv.id}
                            onClick={async () => {
                              setBusyId(sv.id);
                              try {
                                await cancelSiteVisit(sv.id);
                                onUpdated();
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {reschedVisitId === sv.id && (
                      <div className="pt-2 border-t border-slate-800 flex flex-wrap gap-2 items-center">
                        <Input
                          type="date"
                          value={reschedVisitDate}
                          onChange={(e) => setReschedVisitDate(e.target.value)}
                          className="h-7 text-xs bg-slate-900 border-slate-800 text-slate-100 w-36"
                        />
                        <Input
                          type="time"
                          value={reschedVisitTime}
                          onChange={(e) => setReschedVisitTime(e.target.value)}
                          className="h-7 text-xs bg-slate-900 border-slate-800 text-slate-100 w-28"
                        />
                        <Button
                          type="button"
                          size="sm"
                          disabled={!reschedVisitDate || !reschedVisitTime || busyId === sv.id}
                          onClick={() => void handleRescheduleVisit(sv.id)}
                          className="h-7 bg-amber-500 text-slate-950 text-xs font-semibold"
                        >
                          Save
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
