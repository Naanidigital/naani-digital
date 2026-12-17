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
import type { CrmLead, CrmLeadStatus, StaffProfile } from "@/types/crm";
import type { CrmProjectOption, DuplicateLeadMatch } from "@/lib/crmLeadsService";
import {
  checkLeadPhoneExists,
  createCrmLead,
  DuplicateLeadError,
  restoreCrmLead,
  updateCrmLead,
} from "@/lib/crmLeadsService";
import { normalizeLeadPhoneKey } from "@/lib/crmCountsEngine";
import {
  formatDisplayDateTime,
  LEAD_SOURCE_OPTIONS,
  LEAD_STATUS_OPTIONS,
  toDateTimeLocalValue,
} from "./leadConstants";
import { AlertTriangle, ExternalLink, Loader2, RotateCcw, UserCheck } from "lucide-react";

interface LeadFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lead: CrmLead | null; // null = create mode, non-null = edit mode
  staffDirectory: StaffProfile[];
  projects: CrmProjectOption[];
  canAssignLeads: boolean;
  defaultOwnerId: string | null;
  onSaved: (savedLead: CrmLead, mode: "created" | "merged" | "updated") => void;
  onOpenExistingLead?: (leadId: string) => void;
  onSwitchToEditLead?: (leadId: string) => void;
}

export const LeadFormDialog: React.FC<LeadFormDialogProps> = ({
  open,
  onOpenChange,
  lead,
  staffDirectory,
  projects,
  canAssignLeads,
  defaultOwnerId,
  onSaved,
  onOpenExistingLead,
  onSwitchToEditLead,
}) => {
  const isEdit = Boolean(lead);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<CrmLeadStatus>("new");
  const [source, setSource] = useState("manual");
  const [lookingFor, setLookingFor] = useState("");
  const [budget, setBudget] = useState("");
  const [preferredLocation, setPreferredLocation] = useState("");
  const [projectId, setProjectId] = useState("");
  const [projectName, setProjectName] = useState("");
  const [followUpAt, setFollowUpAt] = useState("");
  const [followUpNotes, setFollowUpNotes] = useState("");
  const [notes, setNotes] = useState("");
  const [assignedTo, setAssignedTo] = useState<string>("");
  const [estimatedDealValue, setEstimatedDealValue] = useState("");
  const [bookingValue, setBookingValue] = useState("");
  const [expectedRevenue, setExpectedRevenue] = useState("");
  const [realizedRevenue, setRealizedRevenue] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [duplicateMatches, setDuplicateMatches] = useState<DuplicateLeadMatch[]>([]);
  const [checkingPhone, setCheckingPhone] = useState(false);
  const [restoringDuplicate, setRestoringDuplicate] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setDuplicateMatches([]);
    setCheckingPhone(false);
    if (lead) {
      setFullName(lead.full_name ?? "");
      setPhone(lead.phone ?? "");
      setEmail(lead.email ?? "");
      setStatus(lead.status);
      setSource(lead.source || "manual");
      setLookingFor(lead.looking_for ?? "");
      setBudget(lead.budget ?? "");
      setPreferredLocation(lead.preferred_location ?? "");
      setProjectId(lead.project_id ?? "");
      setProjectName(lead.project_name ?? "");
      setFollowUpAt(toDateTimeLocalValue(lead.follow_up_at));
      setFollowUpNotes(lead.follow_up_notes ?? "");
      setNotes(lead.notes ?? "");
      setAssignedTo(lead.assigned_to ?? "");
      setEstimatedDealValue(
        lead.estimated_deal_value_inr != null ? String(lead.estimated_deal_value_inr) : ""
      );
      setBookingValue(lead.booking_value_inr != null ? String(lead.booking_value_inr) : "");
      setExpectedRevenue(lead.expected_revenue_inr != null ? String(lead.expected_revenue_inr) : "");
      setRealizedRevenue(lead.realized_revenue_inr != null ? String(lead.realized_revenue_inr) : "");
    } else {
      setFullName("");
      setPhone("");
      setEmail("");
      setStatus("new");
      setSource("manual");
      setLookingFor("");
      setBudget("");
      setPreferredLocation("");
      setProjectId("");
      setProjectName("");
      setFollowUpAt("");
      setFollowUpNotes("");
      setNotes("");
      setAssignedTo(defaultOwnerId ?? "");
      setEstimatedDealValue("");
      setBookingValue("");
      setExpectedRevenue("");
      setRealizedRevenue("");
    }
  }, [open, lead, defaultOwnerId]);

  useEffect(() => {
    if (!open) return;
    const normKey = normalizeLeadPhoneKey(phone);
    if (!normKey) {
      setDuplicateMatches([]);
      setCheckingPhone(false);
      return;
    }
    if (isEdit && lead) {
      const existingKey = normalizeLeadPhoneKey(lead.normalized_phone || lead.phone);
      if (existingKey === normKey) {
        setDuplicateMatches([]);
        return;
      }
    }
    let active = true;
    setCheckingPhone(true);
    const timer = setTimeout(() => {
      checkLeadPhoneExists(phone)
        .then((rows) => {
          if (!active) return;
          const conflicts = isEdit && lead ? rows.filter((r) => r.lead_id !== lead.id) : rows;
          setDuplicateMatches(conflicts);
        })
        .catch(() => {
          if (active) setDuplicateMatches([]);
        })
        .finally(() => {
          if (active) setCheckingPhone(false);
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [open, phone, isEdit, lead]);

  const handleProjectSelect = (selectedId: string) => {
    setProjectId(selectedId);
    const match = projects.find((p) => p.id === selectedId);
    if (match) {
      setProjectName(match.name);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setDuplicateMatches([]);
    setCheckingPhone(false);

    const trimmedPhone = phone.trim();
    const digits = trimmedPhone.replace(/\D/g, "");
    if (digits.length < 10) {
      setErrorMsg("Enter a valid phone number with at least 10 digits.");
      return;
    }

    const parseOptionalInr = (raw: string): number | null => {
      const clean = raw.trim().replace(/,/g, "");
      if (!clean) return null;
      const n = Number(clean);
      if (!Number.isFinite(n) || n < 0) return NaN;
      return Math.round(n);
    };

    const parsedEstimated = parseOptionalInr(estimatedDealValue);
    const parsedBooking = parseOptionalInr(bookingValue);
    const parsedExpectedRev = parseOptionalInr(expectedRevenue);
    const parsedRealizedRev = parseOptionalInr(realizedRevenue);
    if (
      [parsedEstimated, parsedBooking, parsedExpectedRev, parsedRealizedRev].some((v) =>
        Number.isNaN(v)
      )
    ) {
      setErrorMsg("Deal & revenue values must be valid non-negative numbers in INR.");
      return;
    }

    const followUpIso = followUpAt ? new Date(followUpAt).toISOString() : null;

    setSubmitting(true);
    try {
      const existingCheck = await checkLeadPhoneExists(trimmedPhone);
      const conflicts = isEdit && lead ? existingCheck.filter((r) => r.lead_id !== lead.id) : existingCheck;
      if (conflicts.length > 0) {
        setDuplicateMatches(conflicts);
        setSubmitting(false);
        return;
      }

      if (isEdit && lead) {
        const updated = await updateCrmLead(lead.id, {
          full_name: fullName,
          phone: trimmedPhone,
          email: email || null,
          status,
          source,
          looking_for: lookingFor || null,
          budget: budget || null,
          preferred_location: preferredLocation || null,
          project_id: projectId || null,
          project_name: projectName || null,
          follow_up_at: followUpIso,
          follow_up_notes: followUpNotes || null,
          notes: notes || null,
          estimated_deal_value_inr: parsedEstimated,
          booking_value_inr: parsedBooking,
          expected_revenue_inr: parsedExpectedRev,
          realized_revenue_inr: parsedRealizedRev,
        });
        onSaved(updated, "updated");
      } else {
        const res = await createCrmLead(
          {
            full_name: fullName,
            phone: trimmedPhone,
            email: email || null,
            status,
            source,
            looking_for: lookingFor || null,
            budget: budget || null,
            preferred_location: preferredLocation || null,
            project_id: projectId || null,
            project_name: projectName || null,
            follow_up_at: followUpIso,
            follow_up_notes: followUpNotes || null,
            notes: notes || null,
            assigned_to: canAssignLeads && assignedTo ? assignedTo : null,
            estimated_deal_value_inr: parsedEstimated,
            booking_value_inr: parsedBooking,
            expected_revenue_inr: parsedExpectedRev,
            realized_revenue_inr: parsedRealizedRev,
          },
          { canAssignLeads }
        );
        onSaved(res.lead, res.action === "merged" ? "merged" : "created");
      }
      onOpenChange(false);
    } catch (err: unknown) {
      if (err instanceof DuplicateLeadError) {
        setDuplicateMatches(err.matches);
        setErrorMsg("Customer already exists in your CRM.");
      } else {
        const msg = err instanceof Error ? err.message : "Failed to save lead.";
        setErrorMsg(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRestoreDuplicate = async (match: DuplicateLeadMatch) => {
    setRestoringDuplicate(true);
    setErrorMsg(null);
    try {
      const restored = await restoreCrmLead(match.lead_id);
      onSaved(restored, "updated");
      onOpenChange(false);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Could not restore archived customer.");
    } finally {
      setRestoringDuplicate(false);
    }
  };

  const primaryConflict = duplicateMatches[0] ?? null;

  const activeStaff = staffDirectory.filter((s) => s.is_active);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-white border-slate-200 text-slate-900 p-0 gap-0 flex flex-col overflow-hidden overscroll-contain max-sm:inset-0 max-sm:left-0 max-sm:top-0 max-sm:translate-x-0 max-sm:translate-y-0 max-sm:w-full max-sm:max-w-full max-sm:h-[100dvh] max-sm:max-h-[100dvh] max-sm:rounded-none max-sm:border-0 sm:max-w-2xl sm:max-h-[90dvh] sm:rounded-2xl">
        <DialogHeader className="px-4 sm:px-6 pt-[max(1rem,env(safe-area-inset-top))] sm:pt-5 pb-3.5 border-b border-slate-200 bg-white text-left shrink-0 pr-12">
          <DialogTitle className="text-lg font-bold text-slate-900">
            {isEdit ? "Edit Lead" : "Create New Lead"}
          </DialogTitle>
          <DialogDescription className="text-xs sm:text-sm text-slate-500">
            {isEdit
              ? "Update customer details, status, property association, or follow-up schedule. All changes are recorded to the audit timeline."
              : "Add a new lead. Phone numbers are normalized automatically to prevent duplicate lead records."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-6 py-4 space-y-4 scroll-pb-24">
            {errorMsg && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                {errorMsg}
              </div>
            )}

            {primaryConflict && (
              <div
                data-testid="duplicate-lead-warning"
                className={`p-3.5 sm:p-4 rounded-xl border space-y-2.5 text-xs ${
                  primaryConflict.is_archived
                    ? "bg-amber-50 border-amber-300 text-amber-950"
                    : "bg-red-50 border-red-300 text-red-950"
                }`}
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      primaryConflict.is_archived ? "text-amber-700" : "text-red-600"
                    }`}
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="font-bold text-sm">
                      {primaryConflict.is_archived
                        ? "This phone number belongs to an archived customer."
                        : "Customer already exists in your CRM."}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 pt-1 text-[11px]">
                      <div>
                        <span className="opacity-75">Existing Name:</span>{" "}
                        <span className="font-semibold">{primaryConflict.full_name || "Unnamed Lead"}</span>
                      </div>
                      <div>
                        <span className="opacity-75">Phone:</span>{" "}
                        <span className="font-mono font-semibold">{primaryConflict.phone}</span>
                      </div>
                      <div>
                        <span className="opacity-75">Status:</span>{" "}
                        <span className="font-semibold uppercase">
                          {primaryConflict.is_archived ? "Archived" : primaryConflict.status.replace(/_/g, " ")}
                        </span>
                      </div>
                      <div>
                        <span className="opacity-75">Assigned Owner:</span>{" "}
                        <span className="font-semibold">{primaryConflict.owner_name || "Unassigned"}</span>
                      </div>
                      <div className="sm:col-span-2">
                        <span className="opacity-75">Date Created:</span>{" "}
                        <span>{formatDisplayDateTime(primaryConflict.created_at)}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {primaryConflict.can_open ? (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        onOpenChange(false);
                        onOpenExistingLead?.(primaryConflict.lead_id);
                      }}
                      className="h-8 text-xs bg-[#0F172A] hover:bg-slate-800 text-white"
                    >
                      <ExternalLink className="w-3 h-3 mr-1.5" />
                      {primaryConflict.is_archived ? "Open Archived Lead" : "Open Existing Lead"}
                    </Button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded bg-white/70 border border-current/20">
                      <UserCheck className="w-3 h-3" />
                      Owned by {primaryConflict.owner_name || "another team member"}
                    </span>
                  )}

                  {primaryConflict.is_archived && primaryConflict.can_open && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={restoringDuplicate}
                      onClick={() => void handleRestoreDuplicate(primaryConflict)}
                      className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                    >
                      {restoringDuplicate ? (
                        <Loader2 className="w-3 h-3 mr-1.5 animate-spin" />
                      ) : (
                        <RotateCcw className="w-3 h-3 mr-1.5" />
                      )}
                      Restore Existing Lead
                    </Button>
                  )}

                  {!primaryConflict.is_archived && primaryConflict.can_open && !isEdit && onSwitchToEditLead && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => onSwitchToEditLead(primaryConflict.lead_id)}
                      className="h-8 text-xs bg-white border-slate-300 text-slate-800 hover:bg-slate-100"
                    >
                      Update Existing Lead
                    </Button>
                  )}

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => onOpenChange(false)}
                    className="h-8 text-xs bg-white border-slate-300 text-slate-700 hover:bg-slate-100 ml-auto"
                  >
                    {primaryConflict.is_archived ? "Cancel" : "Cancel New Lead"}
                  </Button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="lead-full-name" className="text-slate-700 text-xs font-semibold">
                  Full Name
                </Label>
                <Input
                  id="lead-full-name"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Ananya Rao"
                  className="h-11 sm:h-10 bg-slate-50 border-slate-200 focus:border-[#0F172A] text-slate-900 text-base sm:text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="lead-phone" className="text-slate-700 text-xs font-semibold">
                  Phone Number <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="lead-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="h-11 sm:h-10 bg-slate-50 border-slate-200 focus:border-[#0F172A] text-slate-900 font-mono text-base sm:text-sm"
                />
                {checkingPhone && (
                  <p className="text-[11px] text-slate-500 flex items-center gap-1">
                    <Loader2 className="w-3 h-3 animate-spin" /> Checking normalized phone against CRM records...
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="lead-email" className="text-slate-700 text-xs font-semibold">
                  Email
                </Label>
                <Input
                  id="lead-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="buyer@example.com"
                  className="h-11 sm:h-10 bg-slate-50 border-slate-200 focus:border-[#0F172A] text-slate-900 text-base sm:text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="lead-status" className="text-slate-700 text-xs font-semibold">
                  Status
                </Label>
                <select
                  id="lead-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as CrmLeadStatus)}
                  className="w-full h-11 sm:h-10 rounded-md border border-slate-200 bg-slate-50 px-3 text-base sm:text-sm text-slate-900 outline-none focus:border-[#0F172A]"
                >
                  {LEAD_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="lead-source" className="text-slate-700 text-xs font-semibold">
                  Source
                </Label>
                <select
                  id="lead-source"
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  className="w-full h-11 sm:h-10 rounded-md border border-slate-200 bg-slate-50 px-3 text-base sm:text-sm text-slate-900 outline-none focus:border-[#0F172A]"
                >
                  {LEAD_SOURCE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                  {!LEAD_SOURCE_OPTIONS.some((o) => o.value === source) && source && (
                    <option value={source}>{source}</option>
                  )}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="lead-budget" className="text-slate-700 text-xs font-semibold">
                  Budget
                </Label>
                <Input
                  id="lead-budget"
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  placeholder="e.g. 1.5 Cr - 2.2 Cr"
                  className="h-11 sm:h-10 bg-slate-50 border-slate-200 focus:border-[#0F172A] text-slate-900 text-base sm:text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="lead-looking-for" className="text-slate-700 text-xs font-semibold">
                  Looking For
                </Label>
                <Input
                  id="lead-looking-for"
                  value={lookingFor}
                  onChange={(e) => setLookingFor(e.target.value)}
                  placeholder="e.g. 3 BHK Apartment"
                  className="h-11 sm:h-10 bg-slate-50 border-slate-200 focus:border-[#0F172A] text-slate-900 text-base sm:text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="lead-location" className="text-slate-700 text-xs font-semibold">
                  Preferred Location
                </Label>
                <Input
                  id="lead-location"
                  value={preferredLocation}
                  onChange={(e) => setPreferredLocation(e.target.value)}
                  placeholder="e.g. Neopolis / Kokapet"
                  className="h-11 sm:h-10 bg-slate-50 border-slate-200 focus:border-[#0F172A] text-slate-900 text-base sm:text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="lead-project-select" className="text-slate-700 text-xs font-semibold">
                  Associated Project
                </Label>
                <select
                  id="lead-project-select"
                  value={projectId}
                  onChange={(e) => handleProjectSelect(e.target.value)}
                  className="w-full h-11 sm:h-10 rounded-md border border-slate-200 bg-slate-50 px-3 text-base sm:text-sm text-slate-900 outline-none focus:border-[#0F172A]"
                >
                  <option value="">None / Custom</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="lead-project-name" className="text-slate-700 text-xs font-semibold">
                  Project Name (Display)
                </Label>
                <Input
                  id="lead-project-name"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="e.g. Pavani Mirai"
                  className="h-11 sm:h-10 bg-slate-50 border-slate-200 focus:border-[#0F172A] text-slate-900 text-base sm:text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="lead-followup" className="text-slate-700 text-xs font-semibold">
                  Next Follow-Up
                </Label>
                <Input
                  id="lead-followup"
                  type="datetime-local"
                  value={followUpAt}
                  onChange={(e) => setFollowUpAt(e.target.value)}
                  className="h-11 sm:h-10 bg-slate-50 border-slate-200 focus:border-[#0F172A] text-slate-900 text-base sm:text-sm"
                />
              </div>

              {!isEdit && canAssignLeads && (
                <div className="space-y-1.5">
                  <Label htmlFor="lead-owner" className="text-slate-700 text-xs font-semibold">
                    Assign Owner (Defaults to Admin)
                  </Label>
                  <select
                    id="lead-owner"
                    value={assignedTo}
                    onChange={(e) => setAssignedTo(e.target.value)}
                    className="w-full h-11 sm:h-10 rounded-md border border-slate-200 bg-slate-50 px-3 text-base sm:text-sm text-slate-900 outline-none focus:border-[#0F172A]"
                  >
                    <option value="">Default Admin Owner</option>
                    {activeStaff.map((staff) => (
                      <option key={staff.user_id} value={staff.user_id}>
                        {staff.full_name} ({staff.role})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lead-followup-notes" className="text-slate-700 text-xs font-semibold">
                Follow-Up Plan / Reminder Note
              </Label>
              <Input
                id="lead-followup-notes"
                value={followUpNotes}
                onChange={(e) => setFollowUpNotes(e.target.value)}
                placeholder="e.g. Call after 4 PM to confirm site visit slot"
                className="h-11 sm:h-10 bg-slate-50 border-slate-200 focus:border-[#0F172A] text-slate-900 text-base sm:text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lead-notes" className="text-slate-700 text-xs font-semibold">
                Lead Notes
              </Label>
              <Textarea
                id="lead-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Requirements, conversation summary, preferences..."
                className="bg-slate-50 border-slate-200 focus:border-[#0F172A] text-slate-900 text-base sm:text-sm"
              />
            </div>

            {/* Optional Deal & Revenue Tracking (Phase 6 Analytics) */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="text-xs font-semibold text-slate-700">
                Deal Value &amp; Revenue Tracking (Optional · INR)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="lead-est-deal" className="text-slate-600 text-[11px]">
                    Estimated Deal Value (INR)
                  </Label>
                  <Input
                    id="lead-est-deal"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={estimatedDealValue}
                    onChange={(e) => setEstimatedDealValue(e.target.value)}
                    placeholder="e.g. 15000000"
                    className="h-11 sm:h-9 bg-white border-slate-200 text-slate-900 text-base sm:text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="lead-booking-val" className="text-slate-600 text-[11px]">
                    Closed Booking Value (INR)
                  </Label>
                  <Input
                    id="lead-booking-val"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={bookingValue}
                    onChange={(e) => setBookingValue(e.target.value)}
                    placeholder="e.g. 14500000"
                    className="h-11 sm:h-9 bg-white border-slate-200 text-slate-900 text-base sm:text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="lead-exp-rev" className="text-slate-600 text-[11px]">
                    Expected Revenue / Brokerage (INR)
                  </Label>
                  <Input
                    id="lead-exp-rev"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={expectedRevenue}
                    onChange={(e) => setExpectedRevenue(e.target.value)}
                    placeholder="e.g. 290000"
                    className="h-11 sm:h-9 bg-white border-slate-200 text-slate-900 text-base sm:text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="lead-real-rev" className="text-slate-600 text-[11px]">
                    Realized Revenue Collected (INR)
                  </Label>
                  <Input
                    id="lead-real-rev"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={realizedRevenue}
                    onChange={(e) => setRealizedRevenue(e.target.value)}
                    placeholder="e.g. 290000"
                    className="h-11 sm:h-9 bg-white border-slate-200 text-slate-900 text-base sm:text-xs"
                  />
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="px-4 sm:px-6 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-slate-200 bg-white shrink-0 flex flex-row gap-2.5 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="flex-1 sm:flex-initial h-11 sm:h-10 bg-white border-slate-300 text-slate-700 hover:bg-slate-50 hover:text-slate-900 font-medium"
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting || checkingPhone || duplicateMatches.length > 0}
              className="flex-1 sm:flex-initial h-11 sm:h-10 bg-[#0F172A] hover:bg-slate-800 text-white font-semibold disabled:opacity-50"
            >
              {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {isEdit ? "Save Changes" : "Create Lead"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
