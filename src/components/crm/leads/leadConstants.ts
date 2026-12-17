import { buildDirectWhatsAppUrl } from "@/lib/whatsappPhone";
import type {
  BuyingTimeline,
  CrmLeadActivityType,
  CrmLeadStatus,
  FollowUpPriority,
  FollowUpStatus,
  FollowUpType,
  FundingPreference,
  InterestLevelAfterVisit,
  LeadPropertyType,
  PossessionRequirement,
  PropertyInterestLevel,
  PropertyTypePreference,
  RequirementType,
  SiteVisitStatus,
} from "@/types/crm";

export const LEAD_STATUS_OPTIONS: Array<{
  value: CrmLeadStatus;
  label: string;
  badgeClass: string;
}> = [
  { value: "new", label: "New", badgeClass: "bg-blue-50 text-blue-700 border-blue-200" },
  { value: "contacted", label: "Contacted", badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  { value: "not_lifting", label: "Not Lifting", badgeClass: "bg-slate-100 text-slate-700 border-slate-300" },
  { value: "qualified", label: "Qualified", badgeClass: "bg-amber-50 text-amber-800 border-amber-200" },
  { value: "site_visit_scheduled", label: "Site Visit Scheduled", badgeClass: "bg-purple-50 text-purple-700 border-purple-200" },
  { value: "site_visit_done", label: "Site Visit Done", badgeClass: "bg-cyan-50 text-cyan-800 border-cyan-200" },
  { value: "negotiation", label: "Negotiation", badgeClass: "bg-orange-50 text-orange-800 border-orange-200" },
  { value: "closed_won", label: "Closing Won", badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  { value: "closed_lost", label: "Closing Lost", badgeClass: "bg-red-50 text-red-700 border-red-200" },
  { value: "channel_partner", label: "Channel Partner", badgeClass: "bg-teal-50 text-teal-800 border-teal-200" },
  { value: "archived", label: "Archived", badgeClass: "bg-slate-100 text-slate-600 border-slate-200" },
];

export const LEAD_PROPERTY_TYPE_OPTIONS: Array<{
  value: LeadPropertyType;
  label: string;
}> = [
  { value: "flat", label: "Flat" },
  { value: "villa", label: "Villa" },
  { value: "open_plot", label: "Open Plot" },
  { value: "commercial", label: "Commercial" },
];

export const formatLeadPropertyTypeLabel = (value?: string | null): string | null => {
  if (!value) return null;
  const norm = value.trim().toLowerCase();
  const match = LEAD_PROPERTY_TYPE_OPTIONS.find((o) => o.value === norm);
  if (match) return match.label;
  if (norm === "apartment") return "Flat";
  if (norm === "plot") return "Open Plot";
  if (norm === "independent_house") return "Independent House";
  return value.replace(/_/g, " ");
};

export const LEAD_SOURCE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "manual", label: "Manual Entry" },
  { value: "website", label: "Website" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "phone_call", label: "Phone Call" },
  { value: "walk_in", label: "Walk-In / Site Visit" },
  { value: "referral", label: "Referral" },
  { value: "property_submission", label: "Property Submission" },
];

export const REQUIREMENT_TYPE_OPTIONS: Array<{ value: RequirementType; label: string }> = [
  { value: "buy", label: "Buy" },
  { value: "invest", label: "Invest" },
  { value: "rent", label: "Rent" },
  { value: "commercial", label: "Commercial" },
];

export const PROPERTY_TYPE_OPTIONS: Array<{ value: PropertyTypePreference; label: string }> = [
  { value: "flat", label: "Flat" },
  { value: "villa", label: "Villa" },
  { value: "open_plot", label: "Open Plot" },
  { value: "commercial", label: "Commercial" },
  { value: "apartment", label: "Apartment (Legacy)" },
  { value: "plot", label: "Plot (Legacy)" },
  { value: "independent_house", label: "Independent House" },
];

export const BUYING_TIMELINE_OPTIONS: Array<{ value: BuyingTimeline; label: string }> = [
  { value: "immediate", label: "Immediate" },
  { value: "within_1_month", label: "Within 1 Month" },
  { value: "1_to_3_months", label: "1–3 Months" },
  { value: "3_to_6_months", label: "3–6 Months" },
  { value: "6_to_12_months", label: "6–12 Months" },
  { value: "above_12_months", label: "12+ Months" },
  { value: "exploring", label: "Just Exploring" },
];

export const FUNDING_PREFERENCE_OPTIONS: Array<{ value: FundingPreference; label: string }> = [
  { value: "cash", label: "Cash / Self-Funded" },
  { value: "home_loan", label: "Home Loan" },
  { value: "both", label: "Both (Cash + Loan)" },
  { value: "undecided", label: "Undecided" },
];

export const POSSESSION_REQUIREMENT_OPTIONS: Array<{ value: PossessionRequirement; label: string }> = [
  { value: "ready_to_move", label: "Ready to Move" },
  { value: "within_6_months", label: "Within 6 Months" },
  { value: "within_1_year", label: "Within 1 Year" },
  { value: "1_to_2_years", label: "1–2 Years" },
  { value: "2_plus_years", label: "2+ Years" },
  { value: "new_launch", label: "New Launch / Pre-Launch" },
  { value: "any", label: "Flexible / Any" },
];

export const INTEREST_LEVEL_OPTIONS: Array<{ value: PropertyInterestLevel; label: string }> = [
  { value: "high", label: "High Interest" },
  { value: "medium", label: "Medium Interest" },
  { value: "low", label: "Low Interest" },
];

export const FOLLOW_UP_TYPE_OPTIONS: Array<{ value: FollowUpType; label: string }> = [
  { value: "call", label: "Call" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "email", label: "Email" },
  { value: "meeting", label: "Meeting" },
  { value: "other", label: "Other" },
];

export const FOLLOW_UP_PRIORITY_OPTIONS: Array<{
  value: FollowUpPriority;
  label: string;
  badgeClass: string;
}> = [
  { value: "urgent", label: "Urgent", badgeClass: "bg-red-50 text-red-700 border-red-200" },
  { value: "high", label: "High", badgeClass: "bg-amber-50 text-amber-800 border-amber-200" },
  { value: "medium", label: "Medium", badgeClass: "bg-blue-50 text-blue-700 border-blue-200" },
  { value: "low", label: "Low", badgeClass: "bg-slate-100 text-slate-600 border-slate-200" },
];

export const FOLLOW_UP_STATUS_OPTIONS: Array<{ value: FollowUpStatus; label: string }> = [
  { value: "pending", label: "Pending" },
  { value: "completed", label: "Completed" },
  { value: "rescheduled", label: "Rescheduled" },
  { value: "cancelled", label: "Cancelled" },
];

export const SITE_VISIT_STATUS_OPTIONS: Array<{
  value: SiteVisitStatus;
  label: string;
  badgeClass: string;
}> = [
  { value: "scheduled", label: "Scheduled", badgeClass: "bg-blue-50 text-blue-700 border-blue-200" },
  { value: "confirmed", label: "Confirmed", badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  { value: "completed", label: "Completed", badgeClass: "bg-green-50 text-green-700 border-green-200" },
  { value: "rescheduled", label: "Rescheduled", badgeClass: "bg-amber-50 text-amber-800 border-amber-200" },
  { value: "no_show", label: "No Show", badgeClass: "bg-red-50 text-red-700 border-red-200" },
  { value: "cancelled", label: "Cancelled", badgeClass: "bg-slate-100 text-slate-600 border-slate-200" },
];

export const INTEREST_AFTER_VISIT_OPTIONS: Array<{
  value: InterestLevelAfterVisit;
  label: string;
}> = [
  { value: "high", label: "High Interest" },
  { value: "medium", label: "Medium Interest" },
  { value: "low", label: "Low Interest" },
  { value: "not_interested", label: "Not Interested" },
];

export const ACTIVITY_TYPE_META: Record<
  CrmLeadActivityType,
  { label: string; colorClass: string }
> = {
  lead_created: { label: "Lead Created", colorClass: "bg-blue-500/15 text-blue-300 border-blue-500/30" },
  lead_updated: { label: "Lead Updated", colorClass: "bg-slate-100 text-slate-700 border-slate-200" },
  status_changed: { label: "Status Changed", colorClass: "bg-amber-500/15 text-amber-300 border-amber-500/30" },
  owner_assigned: { label: "Owner Assigned", colorClass: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30" },
  owner_reassigned: { label: "Owner Reassigned", colorClass: "bg-indigo-500/20 text-indigo-200 border-indigo-400/40" },
  note_added: { label: "Note Added", colorClass: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30" },
  follow_up_scheduled: { label: "Follow-up Scheduled", colorClass: "bg-purple-500/15 text-purple-300 border-purple-500/30" },
  follow_up_updated: { label: "Follow-up Updated", colorClass: "bg-purple-500/15 text-purple-300 border-purple-500/30" },
  follow_up_completed: { label: "Follow-up Completed", colorClass: "bg-green-500/15 text-green-300 border-green-500/30" },
  follow_up_rescheduled: { label: "Follow-up Rescheduled", colorClass: "bg-amber-500/15 text-amber-300 border-amber-500/30" },
  follow_up_cancelled: { label: "Follow-up Cancelled", colorClass: "bg-slate-100 text-slate-600 border-slate-200" },
  property_associated: { label: "Property Updated", colorClass: "bg-teal-500/15 text-teal-300 border-teal-500/30" },
  customer_interaction: { label: "Customer Interaction", colorClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" },
  website_submission: { label: "Website Submission", colorClass: "bg-sky-500/15 text-sky-300 border-sky-500/30" },
  whatsapp_inbound: { label: "WhatsApp Inbound", colorClass: "bg-green-500/15 text-green-300 border-green-500/30" },
  whatsapp_outbound: { label: "WhatsApp Outbound", colorClass: "bg-green-500/15 text-green-300 border-green-500/30" },
  requirement_created: { label: "Requirement Created", colorClass: "bg-amber-500/15 text-amber-200 border-amber-400/40" },
  requirement_updated: { label: "Requirements Updated", colorClass: "bg-amber-500/15 text-amber-200 border-amber-400/40" },
  site_visit_scheduled: { label: "Site Visit Scheduled", colorClass: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30" },
  site_visit_updated: { label: "Site Visit Updated", colorClass: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30" },
  site_visit_completed: { label: "Site Visit Completed", colorClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" },
  site_visit_rescheduled: { label: "Site Visit Rescheduled", colorClass: "bg-amber-500/15 text-amber-300 border-amber-500/30" },
  site_visit_cancelled: { label: "Site Visit Cancelled", colorClass: "bg-slate-100 text-slate-600 border-slate-200" },
  site_visit_no_show: { label: "Site Visit No Show", colorClass: "bg-rose-500/15 text-rose-300 border-rose-500/30" },
  alert_dismissed: { label: "Alert Dismissed", colorClass: "bg-slate-100 text-slate-600 border-slate-200" },
  alert_resolved: { label: "Alert Resolved", colorClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" },
};

export const getStatusBadgeClass = (status: string): string =>
  LEAD_STATUS_OPTIONS.find((item) => item.value === status)?.badgeClass ??
  "bg-slate-100 text-slate-700 border-slate-200";

export const formatTelHref = (phone: string): string => {
  const cleaned = phone.replace(/[^\d+]/g, "");
  if (!cleaned) return "tel:";
  return `tel:${cleaned.startsWith("+") ? cleaned : `+91${cleaned.replace(/^0+/, "")}`}`;
};

export const formatWhatsAppHref = (phone: string, normalizedPhone?: string | null): string => {
  return buildDirectWhatsAppUrl(phone, normalizedPhone) ?? "#whatsapp-invalid";
};

export const toDateTimeLocalValue = (isoString: string | null | undefined): string => {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

export const formatDisplayDateTime = (isoString: string | null | undefined): string => {
  if (!isoString) return "—";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};
