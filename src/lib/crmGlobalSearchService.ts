import { crmSupabase } from "@/integrations/supabase/crmClient";
import {
  buildGroupedSearchResults,
  EMPTY_GLOBAL_SEARCH_RESULTS,
  normalizeSearchTerm,
  type GlobalSearchDatasetInput,
  type GlobalSearchEntityKind,
  type GlobalSearchItem,
  type GlobalSearchResults,
} from "./crmGlobalSearchEngine";

export {
  buildGroupedSearchResults,
  EMPTY_GLOBAL_SEARCH_RESULTS,
  type GlobalSearchDatasetInput,
  type GlobalSearchEntityKind,
  type GlobalSearchItem,
  type GlobalSearchResults,
};

/**
 * Queries the CRM Supabase backend respecting active RLS policies
 * for leads, properties, follow-ups, site visits, bookings, and interiors.
 */
export const executeCrmGlobalSearch = async (rawQuery: string): Promise<GlobalSearchResults> => {
  const safe = normalizeSearchTerm(rawQuery);
  if (safe.length < 2) return EMPTY_GLOBAL_SEARCH_RESULTS;

  const [leadsRes, projRes, fuRes, svRes, bkRes, intEnqRes, intProjRes] = await Promise.all([
    crmSupabase
      .from("crm_leads")
      .select("id, full_name, phone, normalized_phone, email, status, project_name, preferred_location")
      .neq("status", "archived")
      .order("updated_at", { ascending: false })
      .limit(250),
    crmSupabase
      .from("projects")
      .select("id, slug, name, builder, location, publish_status")
      .order("name", { ascending: true })
      .limit(300),
    crmSupabase
      .from("crm_follow_ups")
      .select("id, lead_id, purpose, status, scheduled_at, follow_up_type")
      .order("scheduled_at", { ascending: false })
      .limit(150),
    crmSupabase
      .from("crm_site_visits")
      .select("id, lead_id, project_name, status, visit_date, visit_time")
      .order("visit_date", { ascending: false })
      .limit(150),
    crmSupabase
      .from("crm_property_bookings")
      .select("id, lead_id, project_name, booking_reference, status")
      .order("created_at", { ascending: false })
      .limit(120),
    crmSupabase
      .from("crm_interior_enquiries")
      .select("id, source_lead_id, property_name, preferred_style, status")
      .order("created_at", { ascending: false })
      .limit(120),
    crmSupabase
      .from("crm_interior_projects")
      .select("id, enquiry_id, current_stage, status")
      .order("created_at", { ascending: false })
      .limit(120),
  ]);

  return buildGroupedSearchResults(safe, {
    leads: (leadsRes.data ?? []) as GlobalSearchDatasetInput["leads"],
    projects: (projRes.data ?? []) as GlobalSearchDatasetInput["projects"],
    followUps: (fuRes.data ?? []) as GlobalSearchDatasetInput["followUps"],
    siteVisits: (svRes.data ?? []) as GlobalSearchDatasetInput["siteVisits"],
    bookings: (bkRes.data ?? []) as GlobalSearchDatasetInput["bookings"],
    interiorEnquiries: (intEnqRes.data ?? []) as GlobalSearchDatasetInput["interiorEnquiries"],
    interiorProjects: (intProjRes.data ?? []) as GlobalSearchDatasetInput["interiorProjects"],
  });
};
