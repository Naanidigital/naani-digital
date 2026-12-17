import React, { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type {
  CrmLead,
  CrmProjectCatalogItem,
  CrmSiteVisit,
  FollowUpPriority,
  FollowUpType,
  InterestLevelAfterVisit,
  StaffProfile,
} from "@/types/crm";
import type { CrmProjectOption } from "@/lib/crmLeadsService";
import { addLeadActivity, updateCrmLead } from "@/lib/crmLeadsService";
import {
  completeSiteVisit,
  createFollowUp,
  createSiteVisit,
  fetchSiteVisitsForLead,
} from "@/lib/crmFollowUpsService";
import { getIstDateString } from "@/lib/followUpIntelligence";
import { convertLeadToInteriorEnquiry } from "@/lib/interiorCrmService";
import { crmSupabase } from "@/integrations/supabase/crmClient";
import {
  FOLLOW_UP_PRIORITY_OPTIONS,
  FOLLOW_UP_TYPE_OPTIONS,
  INTEREST_AFTER_VISIT_OPTIONS,
} from "./leadConstants";
import {
  CalendarClock,
  CheckCircle2,
  Loader2,
  MapPin,
  Paintbrush,
  Trophy,
  XCircle,
} from "lucide-react";

export type LeadWorkflowActionRequest =
  | { type: "site_visit_scheduled"; lead: CrmLead }
  | { type: "schedule_followup"; lead: CrmLead; defaultPurpose?: string }
  | { type: "site_visit_done"; lead: CrmLead }
  | { type: "closed_won"; lead: CrmLead }
  | { type: "closed_lost"; lead: CrmLead };

interface LeadStatusActionModalsProps {
  request: LeadWorkflowActionRequest | null;
  onClose: () => void;
  onWorkflowCompleted: (updatedLead: CrmLead | null, message: string, followUpNext?: CrmLead) => void;
  staffDirectory: StaffProfile[];
  projects: Array<CrmProjectOption | CrmProjectCatalogItem>;
  defaultOwnerId: string | null;
}

const LOSS_REASON_OPTIONS = [
  "Budget Mismatch",
  "Location Preference",
  "Purchased Elsewhere",
  "Postponed / Plans Dropped",
  "Loan / Financing Issue",
  "Project Specs / Possession Timeline",
  "Not Interested After Follow-up",
  "Other",
];

export const LeadStatusActionModals: React.FC<LeadStatusActionModalsProps> = ({
  request,
  onClose,
  onWorkflowCompleted,
  staffDirectory,
  projects,
  defaultOwnerId,
}) => {
  const activeStaff = staffDirectory.filter((s) => s.is_active);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Site Visit Scheduled state
  const [svProjectId, setSvProjectId] = useState("");
  const [svProjectName, setSvProjectName] = useState("");
  const [svDate, setSvDate] = useState("");
  const [svTime, setSvTime] = useState("11:00");
  const [svMeetingPoint, setSvMeetingPoint] = useState("");
  const [svAssignee, setSvAssignee] = useState("");
  const [svNotes, setSvNotes] = useState("");

  // Schedule Follow-Up state
  const [fuType, setFuType] = useState<FollowUpType>("call");
  const [fuPriority, setFuPriority] = useState<FollowUpPriority>("medium");
  const [fuDateTime, setFuDateTime] = useState("");
  const [fuAssignee, setFuAssignee] = useState("");
  const [fuPurpose, setFuPurpose] = useState("");
  const [fuNotes, setFuNotes] = useState("");

  // Site Visit Done state
  const [openVisits, setOpenVisits] = useState<CrmSiteVisit[]>([]);
  const [selectedOpenVisitId, setSelectedOpenVisitId] = useState("");
  const [doneProjectId, setDoneProjectId] = useState("");
  const [doneProjectName, setDoneProjectName] = useState("");
  const [doneFeedback, setDoneFeedback] = useState("");
  const [doneInterest, setDoneInterest] = useState<InterestLevelAfterVisit>("high");
  const [doneNotes, setDoneNotes] = useState("");
  const [scheduleNextAfterDone, setScheduleNextAfterDone] = useState(true);

  // Closing Won & Closing Lost state
  const [alreadyHasInterior, setAlreadyHasInterior] = useState(false);
  const [needInterior, setNeedInterior] = useState(false);
  const [interiorStyle, setInteriorStyle] = useState("modern");
  const [interiorBudget, setInteriorBudget] = useState("");
  const [lossReason, setLossReason] = useState("Budget Mismatch");
  const [lossNotes, setLossNotes] = useState("");

  useEffect(() => {
    if (!request) return;
    setErrorMsg(null);
    setSubmitting(false);

    const lead = request.lead;
    const ownerDefault = lead.assigned_to || defaultOwnerId || "";

    if (request.type === "site_visit_scheduled") {
      setSvProjectId(lead.project_id ?? "");
      setSvProjectName(lead.project_name ?? "");
      setSvDate(getIstDateString(new Date()));
      setSvTime("11:00");
      setSvMeetingPoint("");
      setSvAssignee(ownerDefault);
      setSvNotes("");
    } else if (request.type === "schedule_followup") {
      setFuType("call");
      setFuPriority("medium");
      const soon = new Date(Date.now() + 2 * 60 * 60 * 1000);
      const localIso = new Date(soon.getTime() - soon.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16);
      setFuDateTime(localIso);
      setFuAssignee(ownerDefault);
      setFuPurpose(request.defaultPurpose || "Follow-up discussion");
      setFuNotes("");
    } else if (request.type === "site_visit_done") {
      setDoneProjectId(lead.project_id ?? "");
      setDoneProjectName(lead.project_name ?? "");
      setDoneFeedback("");
      setDoneInterest("high");
      setDoneNotes("");
      setScheduleNextAfterDone(true);
      setOpenVisits([]);
      setSelectedOpenVisitId("");
      fetchSiteVisitsForLead(lead.id)
        .then((rows) => {
          const pending = rows.filter((v) => v.status === "scheduled" || v.status === "confirmed");
          setOpenVisits(pending);
          if (pending.length > 0) {
            setSelectedOpenVisitId(pending[0].id);
            setDoneProjectId(pending[0].project_id ?? lead.project_id ?? "");
            setDoneProjectName(pending[0].project_name ?? lead.project_name ?? "");
          }
        })
        .catch(() => {});
    } else if (request.type === "closed_won" || request.type === "closed_lost") {
      setNeedInterior(false);
      setInteriorStyle("modern");
      setInteriorBudget("");
      setLossReason("Budget Mismatch");
      setLossNotes("");
      setAlreadyHasInterior(false);
      crmSupabase
        .from("crm_interior_enquiries")
        .select("id")
        .eq("source_lead_id", lead.id)
        .limit(1)
        .then(({ data }) => {
          setAlreadyHasInterior(Boolean(data && data.length > 0));
        })
        .catch(() => {});
    }
  }, [request, defaultOwnerId]);

  if (!request) return null;
  const lead = request.lead;
  const leadDisplay = lead.full_name || lead.phone;

  const handleScheduleVisitSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    if (!svDate || !svTime) {
      setErrorMsg("Please select visit date and visit time.");
      return;
    }
    if (!svProjectId && !svProjectName.trim()) {
      setErrorMsg("Please select a project or enter the project display name.");
      return;
    }

    setSubmitting(true);
    try {
      await createSiteVisit({
        lead_id: lead.id,
        project_id: svProjectId || null,
        project_name: svProjectName.trim() || null,
        visit_date: svDate,
        visit_time: svTime,
        meeting_point: svMeetingPoint.trim() || null,
        assigned_to: svAssignee || null,
        notes: svNotes.trim() || null,
      });

      const updatedLead =
        lead.status === "site_visit_scheduled"
          ? lead
          : await updateCrmLead(lead.id, { status: "site_visit_scheduled" });

      onWorkflowCompleted(
        updatedLead,
        `Site visit scheduled for ${leadDisplay} on ${svDate} at ${svTime}.`
      );
      onClose();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Could not schedule site visit. Lead status was not changed."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleScheduleFollowUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    if (!fuDateTime) {
      setErrorMsg("Please choose a date and time for this follow-up.");
      return;
    }
    if (!fuPurpose.trim()) {
      setErrorMsg("Please enter a short purpose for this follow-up.");
      return;
    }

    setSubmitting(true);
    try {
      const scheduledIso = new Date(fuDateTime).toISOString();
      await createFollowUp({
        lead_id: lead.id,
        assigned_to: fuAssignee || null,
        scheduled_at: scheduledIso,
        follow_up_type: fuType,
        priority: fuPriority,
        purpose: fuPurpose.trim(),
        notes: fuNotes.trim() || null,
      });

      onWorkflowCompleted(
        null,
        `Follow-up task scheduled for ${leadDisplay}. Added to Follow-ups & Reminders.`
      );
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Could not save follow-up task.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSiteVisitDoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    if (!doneFeedback.trim()) {
      setErrorMsg("Please record the visit outcome and customer feedback.");
      return;
    }

    setSubmitting(true);
    try {
      let targetVisit = openVisits.find((v) => v.id === selectedOpenVisitId) ?? null;
      if (!targetVisit) {
        const created = await createSiteVisit({
          lead_id: lead.id,
          project_id: doneProjectId || null,
          project_name: doneProjectName.trim() || "Project Visit",
          visit_date: getIstDateString(new Date()),
          visit_time: "11:00",
          assigned_to: lead.assigned_to || defaultOwnerId || null,
          notes: doneNotes.trim() || null,
        });
        targetVisit = created;
      }

      await completeSiteVisit(targetVisit, {
        customer_attended: true,
        customer_feedback: doneFeedback.trim(),
        interest_level_after: doneInterest,
        next_action: doneNotes.trim() || null,
        notes: doneNotes.trim() || null,
      });

      const updatedLead =
        lead.status === "site_visit_done"
          ? lead
          : await updateCrmLead(lead.id, { status: "site_visit_done" });

      onWorkflowCompleted(
        updatedLead,
        `Site visit marked Done for ${leadDisplay} and feedback saved.`,
        scheduleNextAfterDone ? updatedLead : undefined
      );
      onClose();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Could not complete site visit. Lead status was not changed."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleClosingWonSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      if (needInterior && !alreadyHasInterior) {
        await convertLeadToInteriorEnquiry(
          lead.id,
          interiorStyle,
          interiorBudget ? Number(interiorBudget) : undefined,
          `Converted from Closing Won sales lead (${leadDisplay})`
        );
      }
      const updatedLead =
        lead.status === "closed_won"
          ? lead
          : await updateCrmLead(lead.id, { status: "closed_won" });

      await addLeadActivity(
        lead.id,
        "customer_interaction",
        needInterior && !alreadyHasInterior
          ? "Lead closed won and converted to Interior Design Enquiry."
          : "Lead closed won (sales workflow completed).",
        { closed_won: true, interior_requested: needInterior }
      ).catch(() => {});

      onWorkflowCompleted(
        updatedLead,
        needInterior && !alreadyHasInterior
          ? `${leadDisplay} marked Closing Won & Interior Enquiry linked.`
          : `${leadDisplay} marked Closing Won.`
      );
      onClose();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not close lead as won. Status unchanged."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleClosingLostSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    if (!lossReason.trim()) {
      setErrorMsg("Please select or enter the reason for closing lost.");
      return;
    }

    setSubmitting(true);
    try {
      if (needInterior && !alreadyHasInterior) {
        await convertLeadToInteriorEnquiry(
          lead.id,
          interiorStyle,
          interiorBudget ? Number(interiorBudget) : undefined,
          `Separate interior requirement recorded during Closing Lost (${lossReason})`
        );
      }

      const updatedLead =
        lead.status === "closed_lost"
          ? lead
          : await updateCrmLead(lead.id, { status: "closed_lost" });

      const summary = lossNotes.trim()
        ? `Deal closed lost (${lossReason}) — ${lossNotes.trim()}`
        : `Deal closed lost — Reason: ${lossReason}`;

      await addLeadActivity(lead.id, "customer_interaction", summary, {
        deal_lost_reason: lossReason,
        notes: lossNotes.trim() || null,
        interior_requested: needInterior,
      });

      onWorkflowCompleted(
        updatedLead,
        needInterior && !alreadyHasInterior
          ? `${leadDisplay} marked Closing Lost (reason saved) & Interior Enquiry created.`
          : `${leadDisplay} marked Closing Lost with reason recorded.`
      );
      onClose();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not record Closing Lost. Status unchanged."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={Boolean(request)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bg-white border-slate-200 text-slate-900 max-w-lg max-h-[90dvh] overflow-y-auto">
        {request.type === "site_visit_scheduled" && (
          <form onSubmit={handleScheduleVisitSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-lg font-bold text-slate-900">
                <MapPin className="w-5 h-5 text-purple-600" />
                Schedule Site Visit
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Creates an appointment in Site Visits &amp; Follow-ups before moving lead to Site Visit Scheduled.
              </DialogDescription>
            </DialogHeader>

            {errorMsg && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {errorMsg}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-slate-500 block text-[11px]">Lead</span>
                <span className="font-semibold text-slate-900">
                  {leadDisplay} ({lead.phone})
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs text-slate-700 font-semibold">Project</Label>
                  <select
                    value={svProjectId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setSvProjectId(id);
                      const p = projects.find((x) => x.id === id);
                      if (p) setSvProjectName(p.name);
                    }}
                    className="w-full h-10 rounded-md border border-slate-200 bg-slate-50 px-2.5 text-slate-900"
                  >
                    <option value="">Custom / Select Project</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs text-slate-700 font-semibold">Project Display Name</Label>
                  <Input
                    value={svProjectName}
                    onChange={(e) => setSvProjectName(e.target.value)}
                    placeholder="e.g. Casagrand Evon"
                    className="h-10 bg-slate-50 border-slate-200 text-slate-900"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs text-slate-700 font-semibold">Visit Date</Label>
                  <Input
                    type="date"
                    required
                    value={svDate}
                    onChange={(e) => setSvDate(e.target.value)}
                    className="h-10 bg-slate-50 border-slate-200 text-slate-900"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs text-slate-700 font-semibold">Visit Time</Label>
                  <Input
                    type="time"
                    required
                    value={svTime}
                    onChange={(e) => setSvTime(e.target.value)}
                    className="h-10 bg-slate-50 border-slate-200 text-slate-900"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs text-slate-700 font-semibold">Meeting Point</Label>
                  <Input
                    value={svMeetingPoint}
                    onChange={(e) => setSvMeetingPoint(e.target.value)}
                    placeholder="e.g. Sales Lounge / Main Gate"
                    className="h-10 bg-slate-50 border-slate-200 text-slate-900"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs text-slate-700 font-semibold">Assigned Staff</Label>
                  <select
                    value={svAssignee}
                    onChange={(e) => setSvAssignee(e.target.value)}
                    className="w-full h-10 rounded-md border border-slate-200 bg-slate-50 px-2.5 text-slate-900"
                  >
                    <option value="">Unassigned</option>
                    {activeStaff.map((s) => (
                      <option key={s.user_id} value={s.user_id}>
                        {s.full_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs text-slate-700 font-semibold">Notes</Label>
                <Textarea
                  rows={2}
                  value={svNotes}
                  onChange={(e) => setSvNotes(e.target.value)}
                  placeholder="Floor plans to carry, pickup details, customer preferences..."
                  className="bg-slate-50 border-slate-200 text-slate-900"
                />
              </div>
            </div>

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={onClose} disabled={submitting} className="bg-white border-slate-300 text-slate-700">
                Cancel
              </Button>
              <Button type="submit" disabled={submitting} className="bg-[#0F172A] hover:bg-slate-800 text-white">
                {submitting && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
                Schedule Visit
              </Button>
            </DialogFooter>
          </form>
        )}

        {request.type === "schedule_followup" && (
          <form onSubmit={handleScheduleFollowUpSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-lg font-bold text-slate-900">
                <CalendarClock className="w-5 h-5 text-amber-600" />
                Schedule Follow-Up
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Creates an actionable follow-up task in Follow-ups &amp; Reminders without altering lead stage.
              </DialogDescription>
            </DialogHeader>

            {errorMsg && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {errorMsg}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-slate-500 block text-[11px]">Customer</span>
                <span className="font-semibold text-slate-900">
                  {leadDisplay} ({lead.phone})
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs text-slate-700 font-semibold">Follow-Up Type</Label>
                  <select
                    value={fuType}
                    onChange={(e) => setFuType(e.target.value as FollowUpType)}
                    className="w-full h-10 rounded-md border border-slate-200 bg-slate-50 px-2.5 text-slate-900"
                  >
                    {FOLLOW_UP_TYPE_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs text-slate-700 font-semibold">Priority</Label>
                  <select
                    value={fuPriority}
                    onChange={(e) => setFuPriority(e.target.value as FollowUpPriority)}
                    className="w-full h-10 rounded-md border border-slate-200 bg-slate-50 px-2.5 text-slate-900"
                  >
                    {FOLLOW_UP_PRIORITY_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs text-slate-700 font-semibold">Date &amp; Time</Label>
                  <Input
                    type="datetime-local"
                    required
                    value={fuDateTime}
                    onChange={(e) => setFuDateTime(e.target.value)}
                    className="h-10 bg-slate-50 border-slate-200 text-slate-900"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs text-slate-700 font-semibold">Assigned Staff</Label>
                  <select
                    value={fuAssignee}
                    onChange={(e) => setFuAssignee(e.target.value)}
                    className="w-full h-10 rounded-md border border-slate-200 bg-slate-50 px-2.5 text-slate-900"
                  >
                    <option value="">Unassigned</option>
                    {activeStaff.map((s) => (
                      <option key={s.user_id} value={s.user_id}>
                        {s.full_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs text-slate-700 font-semibold">Purpose</Label>
                <Input
                  required
                  value={fuPurpose}
                  onChange={(e) => setFuPurpose(e.target.value)}
                  placeholder="e.g. Confirm budget & share brochure"
                  className="h-10 bg-slate-50 border-slate-200 text-slate-900"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs text-slate-700 font-semibold">Notes</Label>
                <Textarea
                  rows={2}
                  value={fuNotes}
                  onChange={(e) => setFuNotes(e.target.value)}
                  placeholder="Optional reminder notes..."
                  className="bg-slate-50 border-slate-200 text-slate-900"
                />
              </div>
            </div>

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={onClose} disabled={submitting} className="bg-white border-slate-300 text-slate-700">
                Cancel
              </Button>
              <Button type="submit" disabled={submitting} className="bg-[#0F172A] hover:bg-slate-800 text-white">
                {submitting && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
                Save Follow-Up
              </Button>
            </DialogFooter>
          </form>
        )}

        {request.type === "site_visit_done" && (
          <form onSubmit={handleSiteVisitDoneSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-lg font-bold text-slate-900">
                <CheckCircle2 className="w-5 h-5 text-cyan-600" />
                Site Visit Done — Record Outcome
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Records the completed site visit feedback and timeline entry before marking the lead Site Visit Done.
              </DialogDescription>
            </DialogHeader>

            {errorMsg && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {errorMsg}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-slate-500 block text-[11px]">Customer</span>
                <span className="font-semibold text-slate-900">
                  {leadDisplay} ({lead.phone})
                </span>
              </div>

              {openVisits.length > 0 ? (
                <div className="space-y-1">
                  <Label className="text-xs text-slate-700 font-semibold">Appointment to Complete</Label>
                  <select
                    value={selectedOpenVisitId}
                    onChange={(e) => setSelectedOpenVisitId(e.target.value)}
                    className="w-full h-10 rounded-md border border-slate-200 bg-slate-50 px-2.5 text-slate-900"
                  >
                    {openVisits.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.project_name || "Project"} · {v.visit_date} {v.visit_time}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-semibold">Visited Project</Label>
                    <select
                      value={doneProjectId}
                      onChange={(e) => {
                        const id = e.target.value;
                        setDoneProjectId(id);
                        const p = projects.find((x) => x.id === id);
                        if (p) setDoneProjectName(p.name);
                      }}
                      className="w-full h-10 rounded-md border border-slate-200 bg-slate-50 px-2.5 text-slate-900"
                    >
                      <option value="">Custom / Select Project</option>
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-slate-700 font-semibold">Project Display Name</Label>
                    <Input
                      value={doneProjectName}
                      onChange={(e) => setDoneProjectName(e.target.value)}
                      placeholder="e.g. Pavani Mirai"
                      className="h-10 bg-slate-50 border-slate-200 text-slate-900"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <Label className="text-xs text-slate-700 font-semibold">
                  Interest Level After Visit
                </Label>
                <select
                  value={doneInterest}
                  onChange={(e) => setDoneInterest(e.target.value as InterestLevelAfterVisit)}
                  className="w-full h-10 rounded-md border border-slate-200 bg-slate-50 px-2.5 text-slate-900"
                >
                  {INTEREST_AFTER_VISIT_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs text-slate-700 font-semibold">
                  Visit Outcome &amp; Customer Feedback <span className="text-red-500">*</span>
                </Label>
                <Textarea
                  rows={2}
                  required
                  value={doneFeedback}
                  onChange={(e) => setDoneFeedback(e.target.value)}
                  placeholder="Liked east-facing 3BHK layout, asked for final price sheet..."
                  className="bg-slate-50 border-slate-200 text-slate-900"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs text-slate-700 font-semibold">Notes / Next Action</Label>
                <Input
                  value={doneNotes}
                  onChange={(e) => setDoneNotes(e.target.value)}
                  placeholder="Optional internal remarks..."
                  className="h-10 bg-slate-50 border-slate-200 text-slate-900"
                />
              </div>

              <label className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={scheduleNextAfterDone}
                  onChange={(e) => setScheduleNextAfterDone(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span className="text-slate-800 font-medium">
                  Offer to schedule the next follow-up immediately after saving
                </span>
              </label>
            </div>

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={onClose} disabled={submitting} className="bg-white border-slate-300 text-slate-700">
                Cancel
              </Button>
              <Button type="submit" disabled={submitting} className="bg-[#0F172A] hover:bg-slate-800 text-white">
                {submitting && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
                Save Visit Done
              </Button>
            </DialogFooter>
          </form>
        )}

        {request.type === "closed_won" && (
          <form onSubmit={handleClosingWonSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-lg font-bold text-slate-900">
                <Trophy className="w-5 h-5 text-emerald-600" />
                Confirm Closing Won
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Mark {leadDisplay} as Closing Won and optionally convert into an Interior Design enquiry.
              </DialogDescription>
            </DialogHeader>

            {errorMsg && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {errorMsg}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
                Confirming will update this customer to <strong>Closing Won</strong> and record the closure timestamp.
              </div>

              {alreadyHasInterior ? (
                <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900 flex items-center gap-2">
                  <Paintbrush className="w-4 h-4 shrink-0" />
                  <span>An Interior Design enquiry is already linked to this customer (no duplicate will be created).</span>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="font-semibold text-slate-900">
                    Does this customer require Interior Design services?
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setNeedInterior(false)}
                      className={`py-2 px-3 rounded-lg border text-xs font-semibold ${
                        !needInterior
                          ? "bg-[#0F172A] text-white border-[#0F172A]"
                          : "bg-white text-slate-700 border-slate-200"
                      }`}
                    >
                      No — Close Sales Only
                    </button>
                    <button
                      type="button"
                      onClick={() => setNeedInterior(true)}
                      className={`py-2 px-3 rounded-lg border text-xs font-semibold ${
                        needInterior
                          ? "bg-indigo-600 text-white border-indigo-600"
                          : "bg-white text-slate-700 border-slate-200"
                      }`}
                    >
                      Yes — Create Interior Enquiry
                    </button>
                  </div>

                  {needInterior && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-200">
                      <div className="space-y-1">
                        <Label className="text-[11px] text-slate-700">Preferred Style</Label>
                        <select
                          value={interiorStyle}
                          onChange={(e) => setInteriorStyle(e.target.value)}
                          className="w-full h-9 rounded-md border border-slate-200 bg-white px-2 text-slate-900"
                        >
                          {["modern", "contemporary", "minimalist", "traditional", "luxury", "industrial", "scandinavian", "custom"].map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px] text-slate-700">Estimated Budget (INR)</Label>
                        <Input
                          type="number"
                          min={0}
                          value={interiorBudget}
                          onChange={(e) => setInteriorBudget(e.target.value)}
                          placeholder="e.g. 1500000"
                          className="h-9 bg-white border-slate-200 text-slate-900"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={onClose} disabled={submitting} className="bg-white border-slate-300 text-slate-700">
                Cancel
              </Button>
              <Button type="submit" disabled={submitting} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                {submitting && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
                Confirm Closing Won
              </Button>
            </DialogFooter>
          </form>
        )}

        {request.type === "closed_lost" && (
          <form onSubmit={handleClosingLostSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-lg font-bold text-slate-900">
                <XCircle className="w-5 h-5 text-red-600" />
                Closing Lost — Record Reason
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Record why this deal did not close for {leadDisplay}. Historical activity is preserved.
              </DialogDescription>
            </DialogHeader>

            {errorMsg && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {errorMsg}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <Label className="text-xs text-slate-700 font-semibold">
                  Reason for Losing Deal <span className="text-red-500">*</span>
                </Label>
                <select
                  value={lossReason}
                  onChange={(e) => setLossReason(e.target.value)}
                  className="w-full h-10 rounded-md border border-slate-200 bg-slate-50 px-2.5 text-slate-900"
                >
                  {LOSS_REASON_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs text-slate-700 font-semibold">Additional Notes</Label>
                <Textarea
                  rows={2}
                  value={lossNotes}
                  onChange={(e) => setLossNotes(e.target.value)}
                  placeholder="Optional details about competitor, budget gap, or timing..."
                  className="bg-slate-50 border-slate-200 text-slate-900"
                />
              </div>

              {!alreadyHasInterior && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={needInterior}
                      onChange={(e) => setNeedInterior(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300"
                    />
                    <span className="text-slate-800 font-medium">
                      Customer has a separate interior design requirement (explicitly create Interior Enquiry)
                    </span>
                  </label>
                  {needInterior && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-200">
                      <select
                        value={interiorStyle}
                        onChange={(e) => setInteriorStyle(e.target.value)}
                        className="w-full h-9 rounded-md border border-slate-200 bg-white px-2 text-slate-900"
                      >
                        {["modern", "contemporary", "minimalist", "traditional", "luxury", "industrial", "scandinavian", "custom"].map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      <Input
                        type="number"
                        min={0}
                        value={interiorBudget}
                        onChange={(e) => setInteriorBudget(e.target.value)}
                        placeholder="Interior budget (INR)"
                        className="h-9 bg-white border-slate-200 text-slate-900"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={onClose} disabled={submitting} className="bg-white border-slate-300 text-slate-700">
                Cancel
              </Button>
              <Button type="submit" disabled={submitting} className="bg-red-600 hover:bg-red-700 text-white">
                {submitting && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
                Save Closing Lost
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};
