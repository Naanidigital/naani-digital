import { crmSupabase } from "@/integrations/supabase/crmClient";
import type {
  CrmFollowUp,
  CrmLead,
  CrmLeadProperty,
  CrmLeadRequirement,
  CrmProjectCatalogItem,
  CrmSalesTarget,
  CrmSiteVisit,
  StaffProfile,
} from "@/types/crm";
import type { SalesAnalyticsDataset } from "./salesAnalyticsEngine";

const PAGE_LIMIT = 1000;

async function fetchPaginatedTable<T>(
  table:
    | "crm_leads"
    | "crm_lead_requirements"
    | "crm_lead_properties"
    | "crm_follow_ups"
    | "crm_site_visits"
    | "crm_sales_targets",
  selectCols: string,
  orderCol: string,
  ascending = false
): Promise<T[]> {
  const all: T[] = [];
  let from = 0;

  for (let page = 0; page < 50; page++) {
    const { data, error } = await crmSupabase
      .from(table)
      .select(selectCols)
      .order(orderCol, { ascending })
      .range(from, from + PAGE_LIMIT - 1);

    if (error) throw error;
    const batch = (data ?? []) as unknown as T[];
    all.push(...batch);
    if (batch.length < PAGE_LIMIT) break;
    from += PAGE_LIMIT;
  }

  return all;
}

export async function fetchSalesAnalyticsDataset(): Promise<SalesAnalyticsDataset> {
  const [
    leads,
    requirements,
    leadProperties,
    followUps,
    siteVisits,
    salesTargets,
    projectsRes,
    staffRes,
  ] = await Promise.all([
    fetchPaginatedTable<CrmLead>(
      "crm_leads",
      "id, full_name, phone, email, looking_for, budget, preferred_location, status, source, assigned_to, project_name, project_id, landing_page, utm_source, utm_medium, utm_campaign, estimated_deal_value_inr, booking_value_inr, expected_revenue_inr, realized_revenue_inr, closed_at, last_contacted_at, created_at, updated_at",
      "created_at",
      false
    ),
    fetchPaginatedTable<CrmLeadRequirement>(
      "crm_lead_requirements",
      "lead_id, budget_min_inr, budget_max_inr, requirement_type, property_type, buying_timeline",
      "lead_id",
      true
    ),
    fetchPaginatedTable<CrmLeadProperty>(
      "crm_lead_properties",
      "id, lead_id, project_id, is_primary, interest_level, created_at",
      "created_at",
      false
    ),
    fetchPaginatedTable<CrmFollowUp>(
      "crm_follow_ups",
      "id, lead_id, assigned_to, scheduled_at, follow_up_type, priority, status, completed_at, completed_by, created_at",
      "scheduled_at",
      false
    ),
    fetchPaginatedTable<CrmSiteVisit>(
      "crm_site_visits",
      "id, lead_id, project_id, project_name, visit_date, visit_time, visit_at, assigned_to, status, interest_level_after, created_at",
      "visit_date",
      false
    ),
    fetchPaginatedTable<CrmSalesTarget>(
      "crm_sales_targets",
      "*",
      "target_month",
      false
    ),
    crmSupabase
      .from("projects")
      .select("id, name, slug, builder, location, city, property_type, min_price_inr, max_price_inr, status, publish_status")
      .order("name", { ascending: true })
      .limit(500),
    crmSupabase
      .from("staff_profiles")
      .select("user_id, email, full_name, phone, role, is_active, is_default_owner, created_at, updated_at")
      .order("full_name", { ascending: true }),
  ]);

  if (projectsRes.error) {
    console.warn("[Analytics] Projects catalogue warning:", projectsRes.error.message);
  }
  if (staffRes.error) {
    console.warn("[Analytics] Staff profiles warning:", staffRes.error.message);
  }

  return {
    leads,
    requirements,
    leadProperties,
    followUps,
    siteVisits,
    salesTargets,
    projects: ((projectsRes.data ?? []) as unknown as CrmProjectCatalogItem[]),
    staffProfiles: ((staffRes.data ?? []) as StaffProfile[]),
  };
}

export async function upsertMonthlySalesTarget(input: {
  monthKey: string; // YYYY-MM
  ownerId?: string | null;
  targetClosures: number;
  targetBookingValueInr?: number;
  targetRevenueInr?: number;
  notes?: string | null;
}): Promise<CrmSalesTarget> {
  const normalizedMonth = `${input.monthKey.slice(0, 7)}-01`;
  const ownerId = input.ownerId || null;

  const { data: sessionData } = await crmSupabase.auth.getSession();
  const uid = sessionData.session?.user?.id ?? null;

  // Check if target row already exists for partial unique index compatibility
  let existingQuery = crmSupabase
    .from("crm_sales_targets")
    .select("id")
    .eq("target_month", normalizedMonth);

  existingQuery = ownerId ? existingQuery.eq("owner_id", ownerId) : existingQuery.is("owner_id", null);
  const { data: existingRow, error: findErr } = await existingQuery.maybeSingle();
  if (findErr) throw findErr;

  if (existingRow?.id) {
    const { data, error } = await crmSupabase
      .from("crm_sales_targets")
      .update({
        target_closures: Math.max(0, Math.round(input.targetClosures)),
        target_booking_value_inr: Math.max(0, Math.round(input.targetBookingValueInr ?? 0)),
        target_revenue_inr: Math.max(0, Math.round(input.targetRevenueInr ?? 0)),
        notes: input.notes?.trim() || null,
        updated_by: uid,
      })
      .eq("id", existingRow.id)
      .select("*")
      .single();

    if (error) throw error;
    return data as CrmSalesTarget;
  }

  const { data, error } = await crmSupabase
    .from("crm_sales_targets")
    .insert({
      target_month: normalizedMonth,
      owner_id: ownerId,
      target_closures: Math.max(0, Math.round(input.targetClosures)),
      target_booking_value_inr: Math.max(0, Math.round(input.targetBookingValueInr ?? 0)),
      target_revenue_inr: Math.max(0, Math.round(input.targetRevenueInr ?? 0)),
      notes: input.notes?.trim() || null,
      created_by: uid,
      updated_by: uid,
    })
    .select("*")
    .single();

  if (error) throw error;
  return data as CrmSalesTarget;
}
