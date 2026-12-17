import type { CrmLeadActivity, StaffProfile } from "@/types/crm";

export type ActivityIconKind =
  | "user-plus"
  | "user"
  | "phone"
  | "refresh"
  | "calendar"
  | "check"
  | "x-circle"
  | "building"
  | "sliders"
  | "map-pin"
  | "file-text"
  | "message"
  | "globe"
  | "user-check"
  | "info";

export type ActivityTone =
  | "blue"
  | "amber"
  | "emerald"
  | "purple"
  | "indigo"
  | "cyan"
  | "teal"
  | "rose"
  | "slate";

export interface FormattedLeadActivity {
  id: string;
  title: string;
  description: string;
  detail?: string;
  timestampLabel: string;
  actorLabel: string;
  icon: ActivityIconKind;
  tone: ActivityTone;
}

const STATUS_LABELS: Record<string, string> = {
  new: "New",
  contacted: "Contacted",
  not_lifting: "Not Lifting",
  qualified: "Qualified",
  site_visit_scheduled: "Site Visit Scheduled",
  site_visit_done: "Site Visit Done",
  site_visit_completed: "Site Visit Done",
  negotiation: "Negotiation",
  closed_won: "Closing Won",
  closed_lost: "Closing Lost",
  channel_partner: "Channel Partner",
  lost: "Lost",
  archived: "Archived",
  junk: "Junk",
  not_interested: "Not Interested",
};

const SOURCE_LABELS: Record<string, string> = {
  manual: "Added manually",
  website: "Received from website enquiry",
  whatsapp: "Received from WhatsApp",
  whatsapp_inbound: "Received from WhatsApp",
  phone_call: "Logged from phone call",
  walk_in: "Walk-in / site visit enquiry",
  referral: "Received via referral",
  property_submission: "Property listing enquiry",
};

const LEAD_FIELD_LABELS: Record<string, string> = {
  full_name: "name",
  phone: "phone number",
  email: "email address",
  looking_for: "property preference",
  budget: "budget",
  preferred_location: "preferred location",
  source: "lead source",
  notes: "notes",
  project_name: "interested property",
  project_id: "interested property",
  follow_up_at: "follow-up schedule",
  follow_up_notes: "follow-up note",
  assigned_to: "assigned owner",
  status: "lead status",
};

const REQUIREMENT_FIELD_LABELS: Record<string, string> = {
  requirement_type: "requirement type",
  property_type: "property type",
  bhk_configs: "BHK configuration",
  budget_min_inr: "minimum budget",
  budget_max_inr: "maximum budget",
  preferred_locations: "preferred locations",
  preferred_builders: "preferred builders",
  preferred_project_id: "preferred project",
  buying_timeline: "buying timeline",
  funding_preference: "funding preference",
  possession_requirement: "possession preference",
  min_size_sqft: "size range",
  max_size_sqft: "size range",
  notes: "requirement notes",
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(val: unknown): boolean {
  return typeof val === "string" && UUID_REGEX.test(val.trim());
}

function asNonEmptyString(val: unknown): string | null {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function looksTechnical(text: string): boolean {
  if (text.includes("{") && text.includes("}")) return true;
  if (UUID_REGEX.test(text.trim())) return true;
  return /\b(full_name|follow_up_at|follow_up_notes|project_id|preferred_location|looking_for|assigned_to|after_values|before_values|crm_)\b/i.test(
    text
  );
}

export function formatActivityStatusLabel(status: unknown): string {
  const raw = asNonEmptyString(status);
  if (!raw || raw === "none") return "Unset";
  const key = raw.toLowerCase();
  if (STATUS_LABELS[key]) return STATUS_LABELS[key];
  return key
    .replace(/_/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function formatActivityTimestamp(isoString: string | null | undefined): string {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export function formatSchedulePhrase(
  isoOrDate: string | null | undefined,
  visitTime?: string | null
): string | null {
  if (!isoOrDate) return null;

  let date: Date;
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrDate.trim()) && visitTime) {
    const cleanTime = visitTime.trim().slice(0, 8);
    date = new Date(`${isoOrDate.trim()}T${cleanTime}+05:30`);
  } else {
    date = new Date(isoOrDate);
  }

  if (Number.isNaN(date.getTime())) return null;

  const currentYear = new Date().getFullYear();
  const targetYear = Number(
    new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", year: "numeric" }).format(date)
  );
  const datePart = date.toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "long",
    ...(targetYear !== currentYear ? { year: "numeric" } : {}),
  });
  const timePart = date
    .toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    })
    .toUpperCase();

  return `${datePart} at ${timePart}`;
}

function resolveActorLabel(
  act: CrmLeadActivity,
  staffLookup?: Map<string, StaffProfile>
): string {
  if (act.actor_id && staffLookup) {
    const staff = staffLookup.get(act.actor_id);
    if (staff?.full_name) return staff.full_name;
  }
  const email = asNonEmptyString(act.actor_email);
  if (email && email.toLowerCase() !== "system") {
    if (staffLookup) {
      for (const s of staffLookup.values()) {
        if (s.email.toLowerCase() === email.toLowerCase() && s.full_name) {
          return s.full_name;
        }
      }
    }
    return email;
  }
  return "System";
}

function resolveStaffNameById(
  userId: unknown,
  fallbackName: unknown,
  staffLookup?: Map<string, StaffProfile>
): string | null {
  const explicitName = asNonEmptyString(fallbackName);
  if (explicitName && !isUuid(explicitName)) return explicitName;
  if (typeof userId === "string" && staffLookup) {
    const found = staffLookup.get(userId);
    if (found?.full_name) return found.full_name;
  }
  return null;
}

function joinFriendlyList(items: string[]): string {
  const unique = Array.from(new Set(items));
  if (unique.length === 0) return "";
  if (unique.length === 1) return unique[0];
  if (unique.length === 2) return `${unique[0]} and ${unique[1]}`;
  return `${unique.slice(0, -1).join(", ")}, and ${unique[unique.length - 1]}`;
}

export function formatLeadActivity(
  act: CrmLeadActivity,
  staffLookup?: Map<string, StaffProfile>
): FormattedLeadActivity {
  const before = act.before_values ?? {};
  const after = act.after_values ?? {};
  const meta = act.metadata ?? {};
  const timestampLabel = formatActivityTimestamp(act.created_at);
  const actorLabel = resolveActorLabel(act, staffLookup);

  const base = {
    id: act.id,
    timestampLabel,
    actorLabel,
  };

  switch (act.activity_type) {
    case "lead_created": {
      const source = asNonEmptyString(after.source)?.toLowerCase();
      const sourceDetail = source ? SOURCE_LABELS[source] : undefined;
      return {
        ...base,
        title: "Lead Created",
        description: "New lead added to CRM.",
        detail: sourceDetail,
        icon: "user-plus",
        tone: "blue",
      };
    }

    case "status_changed": {
      let prevStatus = asNonEmptyString(before.status);
      let nextStatus = asNonEmptyString(after.status);
      if (!prevStatus || !nextStatus) {
        const match = act.summary.match(/from\s+([a-z_]+)\s+to\s+([a-z_]+)/i);
        if (match) {
          prevStatus = prevStatus ?? match[1];
          nextStatus = nextStatus ?? match[2];
        }
      }

      const description =
        prevStatus && nextStatus
          ? `Lead moved from ${formatActivityStatusLabel(prevStatus)} to ${formatActivityStatusLabel(nextStatus)}.`
          : nextStatus
            ? `Lead moved to ${formatActivityStatusLabel(nextStatus)}.`
            : "Lead status updated.";

      return {
        ...base,
        title: "Status Updated",
        description,
        icon: "refresh",
        tone: "amber",
      };
    }

    case "lead_updated": {
      const metaFields = Array.isArray(meta.fields)
        ? meta.fields.filter((f): f is string => typeof f === "string")
        : [];
      const derivedFields =
        metaFields.length > 0
          ? metaFields
          : Array.from(new Set([...Object.keys(before), ...Object.keys(after)]));

      if (derivedFields.length === 1) {
        const field = derivedFields[0];
        if (field === "full_name") {
          const prevName = asNonEmptyString(before.full_name);
          const nextName = asNonEmptyString(after.full_name);
          const description =
            prevName && nextName
              ? `Customer name changed from ${prevName} to ${nextName}.`
              : nextName
                ? `Customer name set to ${nextName}.`
                : "Customer name updated.";
          return {
            ...base,
            title: "Name Updated",
            description,
            icon: "user",
            tone: "slate",
          };
        }

        if (field === "phone") {
          return {
            ...base,
            title: "Phone Number Updated",
            description: "Customer phone number changed.",
            icon: "phone",
            tone: "slate",
          };
        }

        if (field === "email") {
          return {
            ...base,
            title: "Email Updated",
            description: "Customer email address updated.",
            icon: "info",
            tone: "slate",
          };
        }

        if (field === "budget") {
          const nextBudget = asNonEmptyString(after.budget);
          return {
            ...base,
            title: "Budget Updated",
            description: nextBudget
              ? `Customer budget updated to ${nextBudget}.`
              : "Customer budget updated.",
            icon: "sliders",
            tone: "slate",
          };
        }

        if (field === "preferred_location") {
          const nextLoc = asNonEmptyString(after.preferred_location);
          return {
            ...base,
            title: "Location Updated",
            description: nextLoc
              ? `Preferred location updated to ${nextLoc}.`
              : "Customer preferred location updated.",
            icon: "map-pin",
            tone: "slate",
          };
        }

        if (field === "looking_for") {
          const nextLooking = asNonEmptyString(after.looking_for);
          return {
            ...base,
            title: "Preference Updated",
            description: nextLooking
              ? `Property preference updated to ${nextLooking}.`
              : "Customer property preference updated.",
            icon: "sliders",
            tone: "slate",
          };
        }
      }

      const friendlyNames = derivedFields
        .map((f) => LEAD_FIELD_LABELS[f])
        .filter((f): f is string => Boolean(f));

      const description =
        friendlyNames.length > 0
          ? `Updated customer ${joinFriendlyList(friendlyNames)}.`
          : "Lead information updated.";

      return {
        ...base,
        title: "Lead Updated",
        description,
        icon: "info",
        tone: "slate",
      };
    }

    case "owner_assigned":
    case "owner_reassigned": {
      const prevName = resolveStaffNameById(before.assigned_to, before.owner_name, staffLookup);
      const nextName = resolveStaffNameById(after.assigned_to, after.owner_name, staffLookup);
      const reason = asNonEmptyString(meta.reason);

      let description = "Lead owner updated.";
      if (!after.assigned_to && prevName) {
        description = `Lead unassigned from ${prevName}.`;
      } else if (act.activity_type === "owner_reassigned" && prevName && nextName) {
        description = `Lead reassigned from ${prevName} to ${nextName}.`;
      } else if (nextName) {
        description = `Lead assigned to ${nextName}.`;
      }

      return {
        ...base,
        title: act.activity_type === "owner_reassigned" ? "Owner Reassigned" : "Owner Assigned",
        description,
        detail:
          reason && reason !== "initial_assignment" ? `Reason: ${reason}` : undefined,
        icon: "user-check",
        tone: "indigo",
      };
    }

    case "note_added": {
      const noteText =
        asNonEmptyString(after.notes) ??
        (!looksTechnical(act.summary) && act.summary !== "Lead notes updated"
          ? asNonEmptyString(act.summary)
          : null);
      return {
        ...base,
        title: "Notes Updated",
        description: "Customer notes updated.",
        detail: noteText ?? undefined,
        icon: "file-text",
        tone: "cyan",
      };
    }

    case "follow_up_scheduled": {
      const scheduledIso =
        asNonEmptyString(after.scheduled_at) ??
        asNonEmptyString(after.follow_up_at) ??
        asNonEmptyString(meta.follow_up_at);
      const formattedWhen = formatSchedulePhrase(scheduledIso);
      const note =
        asNonEmptyString(after.purpose) ??
        asNonEmptyString(after.follow_up_notes) ??
        asNonEmptyString(meta.notes);

      return {
        ...base,
        title: "Follow-up Scheduled",
        description: formattedWhen
          ? `Follow-up scheduled for ${formattedWhen}.`
          : "Follow-up scheduled for the customer.",
        detail: note ?? undefined,
        icon: "calendar",
        tone: "purple",
      };
    }

    case "follow_up_updated":
    case "follow_up_rescheduled": {
      const scheduledIso =
        asNonEmptyString(after.scheduled_at) ?? asNonEmptyString(after.follow_up_at);
      const wasCleared =
        "follow_up_at" in after &&
        after.follow_up_at === null &&
        !asNonEmptyString(after.scheduled_at);
      const formattedWhen = formatSchedulePhrase(scheduledIso);
      const note =
        asNonEmptyString(after.purpose) ?? asNonEmptyString(after.follow_up_notes);

      let description = "Follow-up details updated.";
      if (wasCleared) {
        description = "Follow-up schedule cleared.";
      } else if (formattedWhen) {
        description =
          act.activity_type === "follow_up_rescheduled"
            ? `Follow-up rescheduled for ${formattedWhen}.`
            : `Follow-up updated to ${formattedWhen}.`;
      }

      return {
        ...base,
        title:
          act.activity_type === "follow_up_rescheduled"
            ? "Follow-up Rescheduled"
            : "Follow-up Updated",
        description,
        detail: note ?? undefined,
        icon: "calendar",
        tone: "purple",
      };
    }

    case "follow_up_completed": {
      const purpose = asNonEmptyString(after.purpose);
      return {
        ...base,
        title: "Follow-up Completed",
        description: "Follow-up marked as completed.",
        detail: purpose ?? undefined,
        icon: "check",
        tone: "emerald",
      };
    }

    case "follow_up_cancelled": {
      return {
        ...base,
        title: "Follow-up Cancelled",
        description: "Scheduled follow-up was cancelled.",
        icon: "x-circle",
        tone: "slate",
      };
    }

    case "property_associated": {
      const projectName = asNonEmptyString(after.project_name);
      const validProjectName = projectName && !isUuid(projectName) ? projectName : null;
      return {
        ...base,
        title: "Property Updated",
        description: validProjectName
          ? `Customer's interested property updated to ${validProjectName}.`
          : "Customer's interested property changed.",
        icon: "building",
        tone: "teal",
      };
    }

    case "requirement_created":
    case "requirement_updated": {
      const metaFields = Array.isArray(meta.fields)
        ? meta.fields.filter((f): f is string => typeof f === "string")
        : [];
      const friendlyReqFields = metaFields
        .map((f) => REQUIREMENT_FIELD_LABELS[f])
        .filter((f): f is string => Boolean(f));

      return {
        ...base,
        title: "Requirement Updated",
        description:
          act.activity_type === "requirement_created"
            ? "Customer requirement details added."
            : "Customer requirement details updated.",
        detail:
          friendlyReqFields.length > 0
            ? `Updated: ${joinFriendlyList(friendlyReqFields)}.`
            : undefined,
        icon: "sliders",
        tone: "amber",
      };
    }

    case "site_visit_scheduled": {
      const projectName = asNonEmptyString(after.project_name);
      const validProject = projectName && !isUuid(projectName) ? projectName : null;
      const visitDate = asNonEmptyString(after.visit_date);
      const visitTime = asNonEmptyString(after.visit_time);
      const when = formatSchedulePhrase(visitDate, visitTime);

      let description = "Site visit scheduled for the customer.";
      if (validProject && when) {
        description = `Site visit scheduled for ${validProject} on ${when}.`;
      } else if (when) {
        description = `Site visit scheduled for ${when}.`;
      } else if (validProject) {
        description = `Site visit scheduled for ${validProject}.`;
      }

      return {
        ...base,
        title: "Site Visit Scheduled",
        description,
        icon: "map-pin",
        tone: "indigo",
      };
    }

    case "site_visit_completed": {
      const projectName = asNonEmptyString(after.project_name);
      const validProject = projectName && !isUuid(projectName) ? projectName : null;
      const interest = asNonEmptyString(after.interest_level_after);
      return {
        ...base,
        title: "Site Visit Completed",
        description: validProject
          ? `Customer completed site visit at ${validProject}.`
          : "Customer site visit completed.",
        detail: interest
          ? `Customer interest: ${formatActivityStatusLabel(interest)}`
          : undefined,
        icon: "check",
        tone: "emerald",
      };
    }

    case "site_visit_rescheduled":
    case "site_visit_updated": {
      const visitDate = asNonEmptyString(after.visit_date);
      const visitTime = asNonEmptyString(after.visit_time);
      const when = formatSchedulePhrase(visitDate, visitTime);
      return {
        ...base,
        title:
          act.activity_type === "site_visit_rescheduled"
            ? "Site Visit Rescheduled"
            : "Site Visit Updated",
        description:
          act.activity_type === "site_visit_rescheduled" && when
            ? `Site visit rescheduled for ${when}.`
            : "Site visit details updated.",
        icon: "map-pin",
        tone: "indigo",
      };
    }

    case "site_visit_cancelled": {
      return {
        ...base,
        title: "Site Visit Cancelled",
        description: "Scheduled site visit was cancelled.",
        icon: "x-circle",
        tone: "slate",
      };
    }

    case "site_visit_no_show": {
      return {
        ...base,
        title: "Site Visit Missed",
        description: "Customer did not attend the scheduled site visit.",
        icon: "x-circle",
        tone: "rose",
      };
    }

    case "customer_interaction": {
      const cleanSummary = asNonEmptyString(act.summary);
      return {
        ...base,
        title: "Customer Interaction",
        description:
          cleanSummary && !looksTechnical(cleanSummary)
            ? cleanSummary
            : "Customer interaction logged.",
        icon: "phone",
        tone: "emerald",
      };
    }

    case "website_submission": {
      return {
        ...base,
        title: "Website Enquiry",
        description: "Customer submitted an enquiry on the website.",
        icon: "globe",
        tone: "blue",
      };
    }

    case "whatsapp_inbound": {
      return {
        ...base,
        title: "WhatsApp Received",
        description: "Customer sent a message on WhatsApp.",
        icon: "message",
        tone: "emerald",
      };
    }

    case "whatsapp_outbound": {
      return {
        ...base,
        title: "WhatsApp Sent",
        description: "WhatsApp message sent to customer.",
        icon: "message",
        tone: "emerald",
      };
    }

    case "alert_dismissed":
    case "alert_resolved": {
      return {
        ...base,
        title: "Reminder Updated",
        description:
          act.activity_type === "alert_resolved"
            ? "Follow-up reminder resolved."
            : "Follow-up alert dismissed.",
        icon: "check",
        tone: "slate",
      };
    }

    default: {
      const cleanSummary = asNonEmptyString(act.summary);
      return {
        ...base,
        title: "Lead Updated",
        description:
          cleanSummary && !looksTechnical(cleanSummary)
            ? cleanSummary
            : "Lead information updated.",
        icon: "info",
        tone: "slate",
      };
    }
  }
}
