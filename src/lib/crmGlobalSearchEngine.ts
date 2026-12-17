import {
  crmFinanceUrl,
  crmFollowUpUrl,
  crmInteriorsUrl,
  crmLeadUrl,
  crmPropertyUrl,
  crmSiteVisitUrl,
} from "./crmNavigation.ts";

export type GlobalSearchEntityKind =
  | "lead"
  | "property"
  | "follow_up"
  | "site_visit"
  | "booking"
  | "interior";

export interface GlobalSearchItem {
  id: string;
  kind: GlobalSearchEntityKind;
  title: string;
  subtitle: string;
  badge: string;
  to: string;
}

export interface GlobalSearchResults {
  leads: GlobalSearchItem[];
  properties: GlobalSearchItem[];
  followUps: GlobalSearchItem[];
  siteVisits: GlobalSearchItem[];
  bookings: GlobalSearchItem[];
  interiors: GlobalSearchItem[];
}

export const EMPTY_GLOBAL_SEARCH_RESULTS: GlobalSearchResults = {
  leads: [],
  properties: [],
  followUps: [],
  siteVisits: [],
  bookings: [],
  interiors: [],
};

export const normalizeSearchTerm = (raw: string): string =>
  raw.trim().replace(/[,%_()"'\\]/g, " ").replace(/\s+/g, " ").trim();

export const matchesQueryText = (query: string, fields: Array<string | null | undefined>): boolean => {
  const q = query.trim().toLowerCase();
  if (!q) return false;
  const hay = fields
    .filter((f): f is string => Boolean(f && f.trim()))
    .join(" ")
    .toLowerCase();
  if (!hay) return false;
  if (hay.includes(q)) return true;
  const digits = q.replace(/\D/g, "");
  if (digits.length >= 4) {
    const hayDigits = hay.replace(/\D/g, "");
    if (hayDigits.includes(digits)) return true;
  }
  return false;
};

export interface GlobalSearchDatasetInput {
  leads: Array<{
    id: string;
    full_name: string | null;
    phone: string;
    normalized_phone?: string | null;
    email?: string | null;
    status: string;
    project_name?: string | null;
    preferred_location?: string | null;
  }>;
  projects: Array<{
    id: string;
    slug: string;
    name: string;
    builder?: string | null;
    location?: string | null;
    publish_status?: string | null;
  }>;
  followUps: Array<{
    id: string;
    lead_id: string;
    purpose: string;
    status: string;
    scheduled_at: string;
    follow_up_type: string;
  }>;
  siteVisits: Array<{
    id: string;
    lead_id: string;
    project_name: string;
    status: string;
    visit_date: string;
    visit_time?: string | null;
  }>;
  bookings: Array<{
    id: string;
    lead_id: string | null;
    customer_name?: string | null;
    project_name: string | null;
    booking_reference: string | null;
    status: string;
  }>;
  interiorEnquiries: Array<{
    id: string;
    source_lead_id: string | null;
    property_name: string | null;
    preferred_style: string | null;
    status: string;
  }>;
  interiorProjects: Array<{
    id: string;
    enquiry_id: string;
    current_stage?: string | null;
    status: string;
  }>;
}

/**
 * Pure search & grouping transform (covered by unit tests).
 * All queries strictly match against real dataset rows; never fabricates records.
 */
export const buildGroupedSearchResults = (
  query: string,
  data: GlobalSearchDatasetInput,
  limitPerGroup = 6
): GlobalSearchResults => {
  const q = query.trim();
  if (q.length < 2) return EMPTY_GLOBAL_SEARCH_RESULTS;

  const activeLeadList = data.leads.filter((l) => l.status !== "archived" && l.status !== "junk");
  const leadMap = new Map(activeLeadList.map((l) => [l.id, l]));

  const leads: GlobalSearchItem[] = activeLeadList
    .filter((l) =>
      matchesQueryText(q, [
        l.full_name,
        l.phone,
        l.normalized_phone,
        l.email,
        l.project_name,
        l.preferred_location,
      ])
    )
    .slice(0, limitPerGroup)
    .map((l) => ({
      id: l.id,
      kind: "lead",
      title: l.full_name || "Unnamed Lead",
      subtitle: [l.phone, l.project_name || l.preferred_location].filter(Boolean).join(" · "),
      badge: l.status.replace(/_/g, " "),
      to: crmLeadUrl(l.id),
    }));

  const properties: GlobalSearchItem[] = data.projects
    .filter((p) => matchesQueryText(q, [p.name, p.builder, p.location, p.slug]))
    .slice(0, limitPerGroup)
    .map((p) => ({
      id: p.id,
      kind: "property",
      title: p.name,
      subtitle: [p.builder, p.location].filter(Boolean).join(" · "),
      badge: p.publish_status || "project",
      to: crmPropertyUrl({ id: p.id, slug: p.slug, name: p.name }),
    }));

  const followUps: GlobalSearchItem[] = data.followUps
    .filter((f) => {
      const lead = leadMap.get(f.lead_id);
      if (!lead) return false;
      return matchesQueryText(q, [f.purpose, f.follow_up_type, f.status, lead.full_name, lead.phone]);
    })
    .slice(0, limitPerGroup)
    .map((f) => {
      const lead = leadMap.get(f.lead_id);
      return {
        id: f.id,
        kind: "follow_up",
        title: f.purpose || "Follow-up task",
        subtitle: [lead?.full_name || lead?.phone, f.follow_up_type].filter(Boolean).join(" · "),
        badge: f.status,
        to: crmFollowUpUrl({
          followUpId: f.id,
          tab: f.status === "completed" ? "completed" : "all",
          leadId: f.lead_id,
        }),
      };
    });

  const siteVisits: GlobalSearchItem[] = data.siteVisits
    .filter((v) => {
      const lead = leadMap.get(v.lead_id);
      if (!lead) return false;
      return matchesQueryText(q, [v.project_name, v.status, v.visit_date, lead.full_name, lead.phone]);
    })
    .slice(0, limitPerGroup)
    .map((v) => {
      const lead = leadMap.get(v.lead_id);
      return {
        id: v.id,
        kind: "site_visit",
        title: `${v.project_name || "Site Visit"} — ${lead?.full_name || lead?.phone || "Customer"}`,
        subtitle: `${v.visit_date}${v.visit_time ? ` at ${v.visit_time}` : ""}`,
        badge: v.status.replace(/_/g, " "),
        to: crmSiteVisitUrl({
          visitId: v.id,
          tab:
            v.status === "completed"
              ? "completed"
              : v.status === "cancelled" || v.status === "no_show" || v.status === "rescheduled"
                ? "cancelled"
                : "scheduled",
          leadId: v.lead_id,
        }),
      };
    });

  const bookings: GlobalSearchItem[] = data.bookings
    .filter((b) => {
      const lead = b.lead_id ? leadMap.get(b.lead_id) : undefined;
      return matchesQueryText(q, [
        b.booking_reference,
        b.customer_name,
        b.project_name,
        b.status,
        lead?.full_name,
        lead?.phone,
      ]);
    })
    .slice(0, limitPerGroup)
    .map((b) => ({
      id: b.id,
      kind: "booking",
      title: `${b.project_name || "Property Booking"} (${b.booking_reference || b.id.slice(0, 8)})`,
      subtitle: b.customer_name || (b.lead_id ? leadMap.get(b.lead_id)?.full_name : "") || "Property Booking",
      badge: b.status.replace(/_/g, " "),
      to: crmFinanceUrl({ tab: "bookings", bookingId: b.id, leadId: b.lead_id }),
    }));

  const enquiryMap = new Map(data.interiorEnquiries.map((e) => [e.id, e]));

  const interiors: GlobalSearchItem[] = [
    ...data.interiorProjects
      .filter((pj) => {
        const enq = enquiryMap.get(pj.enquiry_id);
        const lead = enq?.source_lead_id ? leadMap.get(enq.source_lead_id) : undefined;
        return matchesQueryText(q, [
          enq?.property_name,
          pj.current_stage,
          pj.status,
          lead?.full_name,
          lead?.phone,
        ]);
      })
      .slice(0, limitPerGroup)
      .map((pj) => {
        const enq = enquiryMap.get(pj.enquiry_id);
        return {
          id: pj.id,
          kind: "interior" as const,
          title: enq?.property_name || `Interior Project (${pj.id.slice(0, 8)})`,
          subtitle: pj.current_stage ? `Stage: ${pj.current_stage.replace(/_/g, " ")}` : "Interior Execution Project",
          badge: pj.status.replace(/_/g, " "),
          to: crmInteriorsUrl({ tab: "projects", projectId: pj.id, enquiryId: pj.enquiry_id }),
        };
      }),
    ...data.interiorEnquiries
      .filter((e) => {
        const lead = e.source_lead_id ? leadMap.get(e.source_lead_id) : undefined;
        return matchesQueryText(q, [
          e.property_name,
          e.preferred_style,
          e.status,
          lead?.full_name,
          lead?.phone,
        ]);
      })
      .slice(0, limitPerGroup)
      .map((e) => {
        const lead = e.source_lead_id ? leadMap.get(e.source_lead_id) : undefined;
        return {
          id: e.id,
          kind: "interior" as const,
          title: e.property_name || `Interior Enquiry — ${lead?.full_name || "Customer"}`,
          subtitle: [e.preferred_style, lead?.full_name].filter(Boolean).join(" · ") || "Interior Enquiry",
          badge: e.status.replace(/_/g, " "),
          to: crmInteriorsUrl({ tab: "enquiries", enquiryId: e.id, leadId: e.source_lead_id }),
        };
      }),
  ].slice(0, limitPerGroup);

  return {
    leads,
    properties,
    followUps,
    siteVisits,
    bookings,
    interiors,
  };
};
