import { crmSupabase } from "@/integrations/supabase/crmClient";
import type { Database, Json } from "@/integrations/supabase/types";
import type {
  CrmLead,
  CrmLeadActivity,
  CrmLeadActivityType,
  CrmLeadAssignment,
  CrmLeadProperty,
  CrmLeadRequirement,
  CrmLeadStatus,
  CrmProjectCatalogItem,
  LeadPropertyType,
  PropertyInterestLevel,
  StaffProfile,
} from "@/types/crm";

export interface CrmProjectOption {
  id: string;
  name: string;
  slug: string;
}

export interface LeadQueryFilters {
  search?: string;
  status?: CrmLeadStatus | "all";
  source?: string;
  assignedTo?: string; // "all" | "unassigned" | user_id
  dateFrom?: string; // YYYY-MM-DD
  dateTo?: string; // YYYY-MM-DD
  followUpOnly?: boolean;
  requirementType?: string;
  propertyType?: string;
  bhk?: number | null;
  location?: string;
  budgetMinInr?: number | null;
  budgetMaxInr?: number | null;
  buyingTimeline?: string;
  hasRequirement?: "all" | "yes" | "no";
  page?: number;
  pageSize?: number;
}

export interface PaginatedLeadsResult {
  leads: CrmLead[];
  requirementsByLeadId: Record<string, CrmLeadRequirement>;
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export type UpsertLeadRequirementInput = Partial<
  Omit<CrmLeadRequirement, "lead_id" | "created_at" | "updated_at" | "updated_by">
>;

export interface CreateCrmLeadInput {
  full_name: string;
  phone: string;
  email?: string | null;
  looking_for?: string | null;
  property_type?: LeadPropertyType | string | null;
  budget?: string | null;
  preferred_location?: string | null;
  status?: CrmLeadStatus;
  source?: string;
  notes?: string | null;
  project_name?: string | null;
  project_id?: string | null;
  follow_up_at?: string | null;
  follow_up_notes?: string | null;
  assigned_to?: string | null;
  estimated_deal_value_inr?: number | null;
  booking_value_inr?: number | null;
  expected_revenue_inr?: number | null;
  realized_revenue_inr?: number | null;
}

export interface UpdateCrmLeadInput {
  full_name?: string | null;
  phone?: string;
  email?: string | null;
  looking_for?: string | null;
  property_type?: LeadPropertyType | string | null;
  budget?: string | null;
  preferred_location?: string | null;
  status?: CrmLeadStatus;
  source?: string;
  notes?: string | null;
  project_name?: string | null;
  project_id?: string | null;
  follow_up_at?: string | null;
  follow_up_notes?: string | null;
  last_contacted_at?: string | null;
  estimated_deal_value_inr?: number | null;
  booking_value_inr?: number | null;
  expected_revenue_inr?: number | null;
  realized_revenue_inr?: number | null;
}

const LEAD_SELECT_COLUMNS =
  "id, full_name, phone, normalized_phone, email, looking_for, property_type, budget, preferred_location, status, source, notes, assigned_to, assigned_at, assigned_by, follow_up_at, follow_up_notes, project_name, project_id, landing_page, utm_source, utm_medium, utm_campaign, utm_term, utm_content, lead_metadata, estimated_deal_value_inr, booking_value_inr, expected_revenue_inr, realized_revenue_inr, closed_at, last_contacted_at, last_submission_at, created_at, updated_at";

const escapeIlikeTerm = (raw: string): string =>
  raw.trim().replace(/[%_(),]/g, (ch) => (ch === "," || ch === "(" || ch === ")" ? " " : `\\${ch}`)).trim();

export const buildLeadFilterQuery = (filters: LeadQueryFilters) => {
  let query = crmSupabase
    .from("crm_leads")
    .select(LEAD_SELECT_COLUMNS, { count: "exact" });

  if (filters.status && filters.status !== "all") {
    query = query.eq("status", filters.status);
  }

  if (filters.source && filters.source !== "all") {
    query = query.eq("source", filters.source);
  }

  if (filters.assignedTo && filters.assignedTo !== "all") {
    if (filters.assignedTo === "unassigned") {
      query = query.is("assigned_to", null);
    } else {
      query = query.eq("assigned_to", filters.assignedTo);
    }
  }

  if (filters.followUpOnly) {
    query = query.not("follow_up_at", "is", null);
  }

  if (filters.dateFrom) {
    query = query.gte("created_at", `${filters.dateFrom}T00:00:00.000Z`);
  }

  if (filters.dateTo) {
    query = query.lte("created_at", `${filters.dateTo}T23:59:59.999Z`);
  }

  const term = filters.search ? escapeIlikeTerm(filters.search) : "";
  if (term) {
    const pattern = `%${term}%`;
    query = query.or(
      `full_name.ilike.${pattern},phone.ilike.${pattern},normalized_phone.ilike.${pattern},email.ilike.${pattern},project_name.ilike.${pattern}`
    );
  }

  return query;
};

export const fetchPaginatedLeads = async (
  filters: LeadQueryFilters
): Promise<PaginatedLeadsResult> => {
  const pageSize = Math.min(Math.max(filters.pageSize ?? 20, 1), 100);
  const page = Math.max(filters.page ?? 1, 1);

  const hasReqBool =
    filters.hasRequirement === "yes"
      ? true
      : filters.hasRequirement === "no"
        ? false
        : null;

  const { data, error } = await crmSupabase.rpc("search_crm_leads_phase3", {
    p_search: filters.search?.trim() || null,
    p_status: filters.status && filters.status !== "all" ? filters.status : null,
    p_source: filters.source && filters.source !== "all" ? filters.source : null,
    p_assigned_to: filters.assignedTo && filters.assignedTo !== "all" ? filters.assignedTo : null,
    p_date_from: filters.dateFrom ? `${filters.dateFrom}T00:00:00.000Z` : null,
    p_date_to: filters.dateTo ? `${filters.dateTo}T23:59:59.999Z` : null,
    p_follow_up_only: Boolean(filters.followUpOnly),
    p_requirement_type:
      filters.requirementType && filters.requirementType !== "all"
        ? filters.requirementType
        : null,
    p_property_type:
      filters.propertyType && filters.propertyType !== "all" ? filters.propertyType : null,
    p_bhk: filters.bhk && filters.bhk > 0 ? filters.bhk : null,
    p_location: filters.location?.trim() || null,
    p_budget_min_inr: filters.budgetMinInr ?? null,
    p_budget_max_inr: filters.budgetMaxInr ?? null,
    p_buying_timeline:
      filters.buyingTimeline && filters.buyingTimeline !== "all" ? filters.buyingTimeline : null,
    p_has_requirement: hasReqBool,
    p_page: page,
    p_page_size: pageSize,
  });

  if (error) throw error;

  const rows = data ?? [];
  const leads: CrmLead[] = [];
  const requirementsByLeadId: Record<string, CrmLeadRequirement> = {};
  let totalCount = 0;

  for (const row of rows) {
    if (row.total_count != null) {
      totalCount = Number(row.total_count);
    }
    const lead = row.lead_row as unknown as CrmLead;
    if (lead?.id) {
      leads.push(lead);
      if (row.requirement_row) {
        requirementsByLeadId[lead.id] = row.requirement_row as unknown as CrmLeadRequirement;
      }
    }
  }

  return {
    leads,
    requirementsByLeadId,
    totalCount,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
  };
};

export const fetchLeadById = async (leadId: string): Promise<CrmLead | null> => {
  const { data, error } = await crmSupabase
    .from("crm_leads")
    .select(LEAD_SELECT_COLUMNS)
    .eq("id", leadId)
    .maybeSingle();

  if (error) throw error;
  return (data as CrmLead | null) ?? null;
};

export const fetchDistinctLeadSources = async (): Promise<string[]> => {
  const { data, error } = await crmSupabase
    .from("crm_leads")
    .select("source")
    .limit(500);

  if (error || !data) return [];
  const set = new Set<string>();
  data.forEach((row: { source: string | null }) => {
    if (row.source) set.add(row.source);
  });
  return Array.from(set).sort();
};

export const fetchStaffDirectory = async (): Promise<StaffProfile[]> => {
  const { data, error } = await crmSupabase
    .from("staff_profiles")
    .select("user_id, email, full_name, phone, role, is_active, is_default_owner, created_at, updated_at")
    .order("is_active", { ascending: false })
    .order("full_name", { ascending: true });

  if (error) throw error;
  return (data ?? []) as StaffProfile[];
};

export const fetchProjectsDirectory = async (): Promise<CrmProjectOption[]> => {
  const { data, error } = await crmSupabase
    .from("projects")
    .select("id, name, slug")
    .order("name", { ascending: true })
    .limit(500);

  if (error) return [];
  return (data ?? []) as CrmProjectOption[];
};

export const fetchFullProjectsCatalog = async (): Promise<CrmProjectCatalogItem[]> => {
  const { data, error } = await crmSupabase
    .from("projects")
    .select(
      "id, name, slug, builder, location, city, property_type, configuration, bhk_list, price_range, min_price_inr, max_price_inr, possession, status, publish_status"
    )
    .order("name", { ascending: true })
    .limit(500);

  if (error) throw error;
  return (data ?? []) as unknown as CrmProjectCatalogItem[];
};

export const fetchLeadRequirement = async (
  leadId: string
): Promise<CrmLeadRequirement | null> => {
  const { data, error } = await crmSupabase
    .from("crm_lead_requirements")
    .select("*")
    .eq("lead_id", leadId)
    .maybeSingle();

  if (error) throw error;
  return (data as CrmLeadRequirement | null) ?? null;
};

export const upsertLeadRequirement = async (
  leadId: string,
  input: UpsertLeadRequirementInput
): Promise<CrmLeadRequirement> => {
  if (
    input.budget_min_inr != null &&
    input.budget_max_inr != null &&
    input.budget_min_inr > input.budget_max_inr
  ) {
    throw new Error("Minimum budget cannot exceed maximum budget.");
  }
  if (
    input.size_min_sqft != null &&
    input.size_max_sqft != null &&
    input.size_min_sqft > input.size_max_sqft
  ) {
    throw new Error("Minimum size cannot exceed maximum size.");
  }

  const payload: Database["public"]["Tables"]["crm_lead_requirements"]["Insert"] = {
    lead_id: leadId,
    requirement_type: input.requirement_type ?? null,
    property_type: input.property_type ?? null,
    bhk_configs: input.bhk_configs ?? [],
    budget_min_inr: input.budget_min_inr ?? null,
    budget_max_inr: input.budget_max_inr ?? null,
    preferred_locations: (input.preferred_locations ?? []).map((s) => s.trim()).filter(Boolean),
    preferred_builders: (input.preferred_builders ?? []).map((s) => s.trim()).filter(Boolean),
    preferred_project_id: input.preferred_project_id ?? null,
    preferred_project_name: input.preferred_project_name?.trim() || null,
    buying_timeline: input.buying_timeline ?? null,
    funding_preference: input.funding_preference ?? null,
    possession_requirement: input.possession_requirement ?? null,
    size_min_sqft: input.size_min_sqft ?? null,
    size_max_sqft: input.size_max_sqft ?? null,
    additional_requirements: input.additional_requirements?.trim() || null,
  };

  const { data, error } = await crmSupabase
    .from("crm_lead_requirements")
    .upsert(payload, { onConflict: "lead_id" })
    .select("*")
    .single();

  if (error) throw error;
  return data as CrmLeadRequirement;
};

export const fetchLeadProperties = async (
  leadId: string,
  catalog?: CrmProjectCatalogItem[]
): Promise<CrmLeadProperty[]> => {
  const { data, error } = await crmSupabase
    .from("crm_lead_properties")
    .select("*")
    .eq("lead_id", leadId)
    .order("is_primary", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) throw error;
  const rows = (data ?? []) as CrmLeadProperty[];
  if (rows.length === 0) return rows;

  const projectList = catalog ?? (await fetchFullProjectsCatalog().catch(() => []));
  const projectMap = new Map<string, CrmProjectCatalogItem>(
    projectList.map((p) => [p.id, p])
  );

  return rows.map((row) => ({
    ...row,
    project: projectMap.get(row.project_id) ?? null,
  }));
};

export const addLeadProperty = async (
  leadId: string,
  projectId: string,
  options: { isPrimary?: boolean; interestLevel?: PropertyInterestLevel; notes?: string | null } = {}
): Promise<CrmLeadProperty> => {
  const { data, error } = await crmSupabase
    .from("crm_lead_properties")
    .insert({
      lead_id: leadId,
      project_id: projectId,
      is_primary: Boolean(options.isPrimary),
      interest_level: options.interestLevel ?? "medium",
      notes: options.notes?.trim() || null,
    })
    .select("*")
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new Error("This property is already associated with the lead.");
    }
    throw error;
  }
  return data as CrmLeadProperty;
};

export const setPrimaryLeadProperty = async (associationId: string): Promise<CrmLeadProperty> => {
  const { data, error } = await crmSupabase
    .from("crm_lead_properties")
    .update({ is_primary: true })
    .eq("id", associationId)
    .select("*")
    .single();

  if (error) throw error;
  return data as CrmLeadProperty;
};

export const removeLeadProperty = async (associationId: string): Promise<void> => {
  const { error } = await crmSupabase
    .from("crm_lead_properties")
    .delete()
    .eq("id", associationId);

  if (error) throw error;
};

export interface DuplicateLeadMatch {
  lead_id: string;
  full_name: string | null;
  phone: string;
  normalized_phone: string | null;
  status: CrmLeadStatus | string;
  is_archived: boolean;
  assigned_to: string | null;
  owner_name: string | null;
  created_at: string;
  can_open: boolean;
}

export class DuplicateLeadError extends Error {
  readonly existingLeadId: string;
  readonly existingName: string | null;
  readonly matches: DuplicateLeadMatch[];

  constructor(existingLeadId: string, existingName: string | null, matches: DuplicateLeadMatch[] = []) {
    super("Customer already exists in your CRM.");
    this.name = "DuplicateLeadError";
    this.existingLeadId = existingLeadId;
    this.existingName = existingName;
    this.matches = matches;
  }
}

export const checkLeadPhoneExists = async (phone: string): Promise<DuplicateLeadMatch[]> => {
  const clean = phone.trim();
  if (!clean) return [];
  const { data, error } = await (crmSupabase.rpc as (
    fn: string,
    args?: Record<string, unknown>
  ) => Promise<{ data: unknown; error: { message?: string } | null }>)(
    "check_crm_lead_phone_exists",
    { p_phone: clean }
  );
  if (error) throw new Error(error.message || "Failed to verify phone number.");
  return (Array.isArray(data) ? data : []) as DuplicateLeadMatch[];
};

export const createCrmLead = async (
  input: CreateCrmLeadInput,
  options: { canAssignLeads?: boolean } = {}
): Promise<{ lead: CrmLead; action: string }> => {
  const cleanPhone = input.phone.trim();
  const { data: createdRow, error: rpcErr } = await (crmSupabase.rpc as (
    fn: string,
    args?: Record<string, unknown>
  ) => Promise<{ data: unknown; error: { message?: string; code?: string } | null }>)(
    "create_manual_crm_lead",
    {
      p_phone: cleanPhone,
      p_full_name: input.full_name.trim() || null,
      p_email: input.email?.trim() || null,
      p_status: input.status || "new",
      p_source: input.source?.trim() || "manual",
      p_looking_for: input.looking_for?.trim() || null,
      p_budget: input.budget?.trim() || null,
      p_preferred_location: input.preferred_location?.trim() || null,
      p_project_name: input.project_name?.trim() || null,
      p_project_id: input.project_id || null,
      p_follow_up_at: input.follow_up_at || null,
      p_follow_up_notes: input.follow_up_notes?.trim() || null,
      p_notes: input.notes?.trim() || null,
      p_assigned_to: options.canAssignLeads && input.assigned_to ? input.assigned_to : null,
      p_estimated_deal_value_inr: input.estimated_deal_value_inr ?? null,
      p_booking_value_inr: input.booking_value_inr ?? null,
      p_expected_revenue_inr: input.expected_revenue_inr ?? null,
      p_realized_revenue_inr: input.realized_revenue_inr ?? null,
      p_property_type: input.property_type?.trim() || null,
    }
  );

  if (rpcErr) {
    const msg = rpcErr.message || "";
    if (msg.includes("DUPLICATE_PHONE:") || rpcErr.code === "23505") {
      const existingMatches = await checkLeadPhoneExists(cleanPhone).catch(() => []);
      const parts = msg.split("DUPLICATE_PHONE:")[1]?.split(":") ?? [];
      const fallbackId = parts[0] || existingMatches[0]?.lead_id || "";
      const fallbackName = parts.slice(1).join(":") || existingMatches[0]?.full_name || null;
      throw new DuplicateLeadError(fallbackId, fallbackName, existingMatches);
    }
    throw new Error(msg || "Failed to create lead.");
  }

  const finalLead = createdRow as CrmLead | null;
  if (!finalLead?.id) {
    throw new Error("Lead creation did not return a valid lead record.");
  }

  return { lead: finalLead, action: "created" };
};

export const archiveCrmLead = async (leadId: string, reason?: string): Promise<CrmLead> => {
  const { data, error } = await (crmSupabase.rpc as (
    fn: string,
    args?: Record<string, unknown>
  ) => Promise<{ data: unknown; error: { message?: string } | null }>)(
    "archive_crm_lead",
    { p_lead_id: leadId, p_reason: reason?.trim() || null }
  );
  if (error) throw new Error(error.message || "Failed to archive lead.");
  return data as CrmLead;
};

export const restoreCrmLead = async (
  leadId: string,
  targetStatus?: CrmLeadStatus
): Promise<CrmLead> => {
  const { data, error } = await (crmSupabase.rpc as (
    fn: string,
    args?: Record<string, unknown>
  ) => Promise<{ data: unknown; error: { message?: string } | null }>)(
    "restore_crm_lead",
    { p_lead_id: leadId, p_target_status: targetStatus || null }
  );
  if (error) throw new Error(error.message || "Failed to restore lead.");
  return data as CrmLead;
};

export interface LeadLinkedRecordSummary {
  activities: number;
  followUps: number;
  siteVisits: number;
  bookings: number;
  conversations: number;
  interiorEnquiries: number;
}

export const checkLeadLinkedRecordCounts = async (
  leadId: string
): Promise<LeadLinkedRecordSummary> => {
  const [act, fu, sv, bk, conv, intEnq] = await Promise.all([
    crmSupabase.from("crm_lead_activities").select("*", { count: "exact", head: true }).eq("lead_id", leadId),
    crmSupabase.from("crm_follow_ups").select("*", { count: "exact", head: true }).eq("lead_id", leadId),
    crmSupabase.from("crm_site_visits").select("*", { count: "exact", head: true }).eq("lead_id", leadId),
    crmSupabase.from("crm_property_bookings").select("*", { count: "exact", head: true }).eq("lead_id", leadId),
    crmSupabase.from("crm_conversations").select("*", { count: "exact", head: true }).eq("lead_id", leadId),
    crmSupabase.from("crm_interior_enquiries").select("*", { count: "exact", head: true }).eq("source_lead_id", leadId),
  ]);
  return {
    activities: act.count ?? 0,
    followUps: fu.count ?? 0,
    siteVisits: sv.count ?? 0,
    bookings: bk.count ?? 0,
    conversations: conv.count ?? 0,
    interiorEnquiries: intEnq.count ?? 0,
  };
};

export const permanentlyDeleteLeadIfSafe = async (leadId: string): Promise<void> => {
  const linked = await checkLeadLinkedRecordCounts(leadId);
  if (linked.bookings > 0 || linked.interiorEnquiries > 0 || linked.conversations > 0 || linked.followUps > 0 || linked.siteVisits > 0) {
    throw new Error(
      "This customer has historical bookings, follow-ups, visits, or WhatsApp conversations. Archive the lead instead of permanently deleting it."
    );
  }
  const { error } = await crmSupabase.from("crm_leads").delete().eq("id", leadId);
  if (error) throw error;
};

export const updateCrmLead = async (
  leadId: string,
  patch: UpdateCrmLeadInput
): Promise<CrmLead> => {
  const cleanPatch: Database["public"]["Tables"]["crm_leads"]["Update"] = {};
  if (patch.full_name !== undefined) cleanPatch.full_name = patch.full_name?.trim() || null;
  if (patch.phone !== undefined) cleanPatch.phone = patch.phone.trim();
  if (patch.email !== undefined) cleanPatch.email = patch.email?.trim() || null;
  if (patch.looking_for !== undefined) cleanPatch.looking_for = patch.looking_for?.trim() || null;
  if (patch.property_type !== undefined) {
    (cleanPatch as Record<string, unknown>).property_type = patch.property_type?.trim() || null;
  }
  if (patch.budget !== undefined) cleanPatch.budget = patch.budget?.trim() || null;
  if (patch.preferred_location !== undefined) {
    cleanPatch.preferred_location = patch.preferred_location?.trim() || null;
  }
  if (patch.status !== undefined) cleanPatch.status = patch.status;
  if (patch.source !== undefined) cleanPatch.source = patch.source.trim() || "manual";
  if (patch.notes !== undefined) cleanPatch.notes = patch.notes?.trim() || null;
  if (patch.project_name !== undefined) cleanPatch.project_name = patch.project_name?.trim() || null;
  if (patch.project_id !== undefined) cleanPatch.project_id = patch.project_id || null;
  if (patch.follow_up_at !== undefined) cleanPatch.follow_up_at = patch.follow_up_at || null;
  if (patch.follow_up_notes !== undefined) {
    cleanPatch.follow_up_notes = patch.follow_up_notes?.trim() || null;
  }
  if (patch.last_contacted_at !== undefined) {
    cleanPatch.last_contacted_at = patch.last_contacted_at || null;
  }
  if (patch.estimated_deal_value_inr !== undefined) {
    cleanPatch.estimated_deal_value_inr = patch.estimated_deal_value_inr;
  }
  if (patch.booking_value_inr !== undefined) {
    cleanPatch.booking_value_inr = patch.booking_value_inr;
  }
  if (patch.expected_revenue_inr !== undefined) {
    cleanPatch.expected_revenue_inr = patch.expected_revenue_inr;
  }
  if (patch.realized_revenue_inr !== undefined) {
    cleanPatch.realized_revenue_inr = patch.realized_revenue_inr;
  }

  const { data, error } = await crmSupabase
    .from("crm_leads")
    .update(cleanPatch)
    .eq("id", leadId)
    .select(LEAD_SELECT_COLUMNS)
    .single();

  if (error) throw error;
  return data as CrmLead;
};

export const assignCrmLead = async (
  leadId: string,
  newOwnerId: string | null,
  reason?: string
): Promise<void> => {
  const { error } = await crmSupabase.rpc("assign_crm_lead", {
    p_lead_id: leadId,
    p_new_owner_id: newOwnerId,
    p_reason: reason?.trim() || null,
  });

  if (error) throw error;
};

export const fetchLeadActivities = async (leadId: string): Promise<CrmLeadActivity[]> => {
  const { data, error } = await crmSupabase
    .from("crm_lead_activities")
    .select("id, lead_id, actor_id, actor_email, activity_type, summary, before_values, after_values, metadata, created_at")
    .eq("lead_id", leadId)
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) throw error;
  return (data ?? []) as CrmLeadActivity[];
};

export const fetchLeadAssignments = async (leadId: string): Promise<CrmLeadAssignment[]> => {
  const { data, error } = await crmSupabase
    .from("crm_lead_assignments")
    .select("id, lead_id, previous_assigned_to, new_assigned_to, assigned_by, reason, created_at")
    .eq("lead_id", leadId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) throw error;
  return (data ?? []) as CrmLeadAssignment[];
};

export const addLeadActivity = async (
  leadId: string,
  activityType: Extract<
    CrmLeadActivityType,
    "note_added" | "follow_up_scheduled" | "follow_up_updated" | "property_associated" | "customer_interaction" | "whatsapp_outbound"
  >,
  summary: string,
  metadata: Record<string, unknown> = {}
): Promise<string> => {
  const { data, error } = await crmSupabase.rpc("log_crm_lead_activity", {
    p_lead_id: leadId,
    p_activity_type: activityType,
    p_summary: summary.trim(),
    p_metadata: metadata as Json,
  });

  if (error) throw error;
  return String(data);
};

const sanitizeCsvCell = (value: unknown): string => {
  if (value === null || value === undefined) return '""';
  let str = String(value);
  // Mitigate spreadsheet CSV formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
};

export const exportLeadsToCsv = async (
  filters: LeadQueryFilters,
  staffLookup: Map<string, StaffProfile>
): Promise<number> => {
  const allRows: CrmLead[] = [];
  const batchSize = 100;
  const maxPages = 50;

  for (let p = 1; p <= maxPages; p++) {
    const res = await fetchPaginatedLeads({ ...filters, page: p, pageSize: batchSize });
    allRows.push(...res.leads);
    if (res.leads.length < batchSize || p >= res.totalPages) break;
  }

  const headers = [
    "ID",
    "Full Name",
    "Phone",
    "Email",
    "Status",
    "Source",
    "Owner",
    "Project",
    "Property Type",
    "Looking For",
    "Budget",
    "Preferred Location",
    "Follow Up At",
    "UTM Source",
    "UTM Medium",
    "UTM Campaign",
    "Landing Page",
    "Created At",
    "Updated At",
    "Notes",
  ];

  const csvLines = [
    headers.map(sanitizeCsvCell).join(","),
    ...allRows.map((lead) => {
      const owner = lead.assigned_to ? staffLookup.get(lead.assigned_to) : null;
      return [
        lead.id,
        lead.full_name ?? "",
        lead.phone,
        lead.email ?? "",
        lead.status,
        lead.source,
        owner ? `${owner.full_name} (${owner.email})` : lead.assigned_to ?? "Unassigned",
        lead.project_name ?? "",
        lead.property_type ?? "",
        lead.looking_for ?? "",
        lead.budget ?? "",
        lead.preferred_location ?? "",
        lead.follow_up_at ?? "",
        lead.utm_source ?? "",
        lead.utm_medium ?? "",
        lead.utm_campaign ?? "",
        lead.landing_page ?? "",
        lead.created_at,
        lead.updated_at,
        lead.notes ?? "",
      ]
        .map(sanitizeCsvCell)
        .join(",");
    }),
  ];

  const blob = new Blob([csvLines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `naani-crm-leads-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return allRows.length;
};
