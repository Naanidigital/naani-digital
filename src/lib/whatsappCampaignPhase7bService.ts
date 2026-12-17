import { crmSupabase } from "@/integrations/supabase/crmClient";
import type { Json } from "@/integrations/supabase/types";
import {
  extractTemplateVariables,
  type CampaignAudienceEvaluation,
  type CampaignAudienceFilterInput,
  type CampaignLeadCandidate,
  type CrmTemplateCategory,
  type MetaTemplateCategory,
  type Phase7bTemplateButton,
  type Phase7bVariableDefinition,
  type TemplateHeaderType,
  type TemplateInternalStatus,
  type TemplateMetaApprovalStatus,
} from "./whatsappCampaignEngine";

export interface Phase7bTemplateRecord {
  id: string;
  meta_template_id: string | null;
  template_name: string;
  language: string;
  crm_category: CrmTemplateCategory;
  category: MetaTemplateCategory;
  status: string;
  internal_status: TemplateInternalStatus;
  meta_approval_status: TemplateMetaApprovalStatus;
  meta_verification_source: string;
  header_type: TemplateHeaderType;
  header_content: string | null;
  body_text: string;
  footer_text: string | null;
  buttons_config: Phase7bTemplateButton[];
  components: Array<Record<string, unknown>>;
  variable_placeholders: string[];
  variable_definitions: Phase7bVariableDefinition[];
  description: string | null;
  current_version: number;
  rejection_reason: string | null;
  quality_score: string;
  usage_count: number;
  created_by: string | null;
  updated_by: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Phase7bTemplateVersionRecord {
  id: string;
  template_id: string;
  version_number: number;
  template_name: string;
  crm_category: string;
  category: string;
  language: string;
  internal_status: string;
  meta_approval_status: string;
  header_type: string;
  header_content: string | null;
  body_text: string;
  footer_text: string | null;
  buttons_config: Phase7bTemplateButton[];
  variable_placeholders: string[];
  variable_definitions: Phase7bVariableDefinition[];
  description: string | null;
  change_summary: string | null;
  created_by: string | null;
  created_at: string;
}

export interface Phase7bCampaignRecord {
  id: string;
  name: string;
  description: string | null;
  project_id: string | null;
  campaign_type: string;
  campaign_category: string | null;
  campaign_objective: string | null;
  template_id: string | null;
  template_version: number | null;
  template_name: string;
  template_language: string;
  status: string;
  owner_id: string | null;
  created_by: string | null;
  approved_by: string | null;
  approved_at: string | null;
  submitted_at: string | null;
  submitted_by: string | null;
  scheduled_at: string | null;
  archived_at: string | null;
  execution_disabled: boolean;
  execution_mode: string;
  total_recipients: number;
  eligible_recipients: number;
  excluded_count: number;
  opted_out_count: number;
  queued_count: number;
  sent_count: number;
  delivered_count: number;
  read_count: number;
  failed_count: number;
  unknown_count: number;
  audience_filters: CampaignAudienceFilterInput;
  variable_mappings: Array<Record<string, unknown>>;
  excluded_breakdown: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface Phase7bCampaignApprovalRecord {
  id: string;
  campaign_id: string;
  action: string;
  from_status: string;
  to_status: string;
  actor_id: string | null;
  actor_email: string | null;
  actor_role: string | null;
  notes: string | null;
  scheduled_at: string | null;
  created_at: string;
}

export interface Phase7bAudienceSnapshotRecord {
  id: string;
  campaign_id: string;
  snapshot_hash: string;
  filter_criteria: CampaignAudienceFilterInput;
  total_matching: number;
  eligible_count: number;
  opted_out_count: number;
  suppressed_count: number;
  missing_opt_in_count: number;
  duplicate_count: number;
  invalid_phone_count: number;
  missing_variables_count: number;
  unauthorized_count: number;
  excluded_count: number;
  exclude_missing_variables: boolean;
  created_at: string;
}

export interface Phase7bStaffOption {
  user_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: string;
  is_active: boolean;
}

export interface Phase7bProjectOption {
  id: string;
  name: string;
  location: string | null;
}

export async function fetchTemplatesPhase7b(): Promise<Phase7bTemplateRecord[]> {
  const [tmplRes, campRes] = await Promise.all([
    crmSupabase
      .from("crm_whatsapp_templates")
      .select("*")
      .order("updated_at", { ascending: false }),
    crmSupabase
      .from("crm_campaigns")
      .select("id, template_id, template_name"),
  ]);

  if (tmplRes.error) throw tmplRes.error;

  const usageById = new Map<string, number>();
  const usageByName = new Map<string, number>();
  for (const c of campRes.data || []) {
    if (c.template_id) {
      usageById.set(c.template_id, (usageById.get(c.template_id) || 0) + 1);
    }
    if (c.template_name) {
      usageByName.set(c.template_name, (usageByName.get(c.template_name) || 0) + 1);
    }
  }

  return (tmplRes.data || []).map((row) => {
    const comps = Array.isArray(row.components)
      ? (row.components as Array<Record<string, unknown>>)
      : [];
    const bodyComp = comps.find((c) => c.type === "BODY");
    const headerComp = comps.find((c) => c.type === "HEADER");
    const footerComp = comps.find((c) => c.type === "FOOTER");
    const btnComp = comps.find((c) => c.type === "BUTTONS");

    const bodyText =
      typeof row.body_text === "string" && row.body_text.trim().length > 0
        ? row.body_text
        : String(bodyComp?.text || "");
    const headerContent =
      row.header_content ??
      (typeof headerComp?.text === "string" ? headerComp.text : null);
    const footerText =
      row.footer_text ??
      (typeof footerComp?.text === "string" ? footerComp.text : null);
    const buttonsConfig = Array.isArray(row.buttons_config)
      ? (row.buttons_config as unknown as Phase7bTemplateButton[])
      : Array.isArray(btnComp?.buttons)
      ? (btnComp.buttons as unknown as Phase7bTemplateButton[])
      : [];

    const extracted = extractTemplateVariables(
      row.header_type === "TEXT" ? headerContent : "",
      bodyText
    );

    const internalStatus = (
      row.internal_status === "draft" ||
      row.internal_status === "active" ||
      row.internal_status === "archived"
        ? row.internal_status
        : row.status === "ARCHIVED"
        ? "archived"
        : row.status === "DRAFT"
        ? "draft"
        : "active"
    ) as TemplateInternalStatus;

    const metaApproval = (
      row.meta_approval_status === "not_verified" ||
      row.meta_approval_status === "pending" ||
      row.meta_approval_status === "approved" ||
      row.meta_approval_status === "rejected" ||
      row.meta_approval_status === "paused" ||
      row.meta_approval_status === "disabled"
        ? row.meta_approval_status
        : "not_verified"
    ) as TemplateMetaApprovalStatus;

    return {
      id: row.id,
      meta_template_id: row.meta_template_id ?? null,
      template_name: row.template_name,
      language: row.language || "en",
      crm_category: (row.crm_category || "General Information") as CrmTemplateCategory,
      category: (row.category || "MARKETING") as MetaTemplateCategory,
      status: row.status || "DRAFT",
      internal_status: internalStatus,
      meta_approval_status: metaApproval,
      meta_verification_source: row.meta_verification_source || "unverified",
      header_type: (row.header_type || "NONE") as TemplateHeaderType,
      header_content: headerContent,
      body_text: bodyText,
      footer_text: footerText,
      buttons_config: buttonsConfig,
      components: comps,
      variable_placeholders:
        Array.isArray(row.variable_placeholders) && row.variable_placeholders.length > 0
          ? row.variable_placeholders
          : extracted,
      variable_definitions: Array.isArray(row.variable_definitions)
        ? (row.variable_definitions as unknown as Phase7bVariableDefinition[])
        : [],
      description: row.description ?? null,
      current_version: Number(row.current_version || 1),
      rejection_reason: row.rejection_reason ?? null,
      quality_score: row.quality_score || "UNKNOWN",
      usage_count: Math.max(
        usageById.get(row.id) || 0,
        usageByName.get(row.template_name) || 0
      ),
      created_by: row.created_by ?? null,
      updated_by: row.updated_by ?? null,
      archived_at: row.archived_at ?? null,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  });
}

export async function fetchTemplateVersionsPhase7b(
  templateId: string
): Promise<Phase7bTemplateVersionRecord[]> {
  const { data, error } = await crmSupabase
    .from("crm_whatsapp_template_versions")
    .select("*")
    .eq("template_id", templateId)
    .order("version_number", { ascending: false });

  if (error) throw error;
  return (data || []) as unknown as Phase7bTemplateVersionRecord[];
}

export async function saveTemplateVersionedPhase7b(params: {
  templateId?: string | null;
  templateName: string;
  language: string;
  crmCategory: CrmTemplateCategory;
  category: MetaTemplateCategory;
  headerType: TemplateHeaderType;
  headerContent?: string | null;
  bodyText: string;
  footerText?: string | null;
  buttonsConfig?: Phase7bTemplateButton[];
  variableDefinitions?: Phase7bVariableDefinition[];
  description?: string | null;
  internalStatus: TemplateInternalStatus;
  changeSummary?: string | null;
}): Promise<{ template: Phase7bTemplateRecord; versionNumber: number }> {
  const components: Array<Record<string, unknown>> = [];
  if (params.headerType !== "NONE") {
    components.push({
      type: "HEADER",
      format: params.headerType,
      ...(params.headerType === "TEXT" && params.headerContent
        ? { text: params.headerContent.trim() }
        : {}),
    });
  }
  const defs = params.variableDefinitions || [];
  const extracted = extractTemplateVariables(
    params.headerType === "TEXT" ? params.headerContent : "",
    params.bodyText
  );
  components.push({
    type: "BODY",
    text: params.bodyText.trim(),
    ...(defs.length > 0
      ? { example: { body_text: [defs.map((d) => d.sample_value || "Sample")] } }
      : {}),
  });
  if (params.footerText?.trim()) {
    components.push({ type: "FOOTER", text: params.footerText.trim() });
  }
  if (params.buttonsConfig && params.buttonsConfig.length > 0) {
    components.push({ type: "BUTTONS", buttons: params.buttonsConfig });
  }

  const { data, error } = await crmSupabase.rpc("save_whatsapp_template_versioned", {
    p_template_id: params.templateId || null,
    p_template_name: params.templateName.trim().toLowerCase(),
    p_language: params.language.trim(),
    p_crm_category: params.crmCategory,
    p_category: params.category,
    p_header_type: params.headerType,
    p_header_content: params.headerContent?.trim() || null,
    p_body_text: params.bodyText.trim(),
    p_footer_text: params.footerText?.trim() || null,
    p_buttons_config: (params.buttonsConfig || []) as unknown as Json,
    p_components: components as unknown as Json,
    p_variable_placeholders: extracted,
    p_variable_definitions: defs as unknown as Json,
    p_description: params.description?.trim() || null,
    p_internal_status: params.internalStatus,
    p_change_summary: params.changeSummary?.trim() || null,
  });

  if (error) throw error;
  const payload = data as unknown as { template: Phase7bTemplateRecord; version_number: number };
  return { template: payload.template, versionNumber: payload.version_number };
}

export async function duplicateTemplatePhase7b(
  templateId: string,
  newName?: string
): Promise<Phase7bTemplateRecord> {
  const { data, error } = await crmSupabase.rpc("duplicate_whatsapp_template", {
    p_template_id: templateId,
    p_new_name: newName || null,
  });
  if (error) throw error;
  return data as unknown as Phase7bTemplateRecord;
}

export async function archiveTemplatePhase7b(
  templateId: string
): Promise<Phase7bTemplateRecord> {
  const { data, error } = await crmSupabase.rpc("archive_whatsapp_template", {
    p_template_id: templateId,
  });
  if (error) throw error;
  return data as unknown as Phase7bTemplateRecord;
}

export async function fetchAudienceContextPhase7b(): Promise<{
  leads: CampaignLeadCandidate[];
  suppressedPhones: string[];
  staff: Phase7bStaffOption[];
  projects: Phase7bProjectOption[];
}> {
  const leadsRes = await crmSupabase
    .from("crm_leads")
    .select(
      "id, full_name, phone, normalized_phone, status, source, assigned_to, preferred_location, budget, project_id, project_name, last_contacted_at, whatsapp_opt_in, whatsapp_opt_in_source"
    )
    .order("created_at", { ascending: false })
    .limit(1000);

  if (leadsRes.error) throw leadsRes.error;

  const [reqsRes, propsRes, suppRes, staffRes, projRes, visitsRes] = await Promise.all([
    crmSupabase
      .from("crm_lead_requirements")
      .select("lead_id, property_type, bhk_configs, budget_min_inr, budget_max_inr, preferred_locations")
      .limit(1000),
    crmSupabase
      .from("crm_lead_properties")
      .select("lead_id, project_id")
      .limit(2000),
    crmSupabase
      .from("crm_whatsapp_suppressions")
      .select("normalized_phone")
      .limit(5000),
    crmSupabase
      .from("staff_profiles")
      .select("user_id, full_name, email, phone, role, is_active")
      .order("full_name", { ascending: true }),
    crmSupabase
      .from("projects")
      .select("id, name, location")
      .order("name", { ascending: true }),
    crmSupabase
      .from("crm_site_visits")
      .select("lead_id, visit_date, status")
      .in("status", ["scheduled", "confirmed"])
      .order("visit_date", { ascending: true })
      .limit(500),
  ]);

  const reqByLead = new Map<
    string,
    {
      property_type?: string | null;
      bhk_configs?: number[];
      budget_min_inr?: number | null;
      budget_max_inr?: number | null;
      preferred_locations?: string[];
    }
  >();
  for (const r of reqsRes.data || []) {
    reqByLead.set(r.lead_id, r);
  }

  const projByLead = new Map<string, string[]>();
  for (const p of propsRes.data || []) {
    const arr = projByLead.get(p.lead_id) || [];
    arr.push(p.project_id);
    projByLead.set(p.lead_id, arr);
  }

  const visitByLead = new Map<string, string>();
  for (const v of visitsRes.data || []) {
    if (!visitByLead.has(v.lead_id) && v.visit_date) {
      visitByLead.set(v.lead_id, v.visit_date);
    }
  }

  const staffMap = new Map<string, Phase7bStaffOption>();
  for (const s of staffRes.data || []) {
    staffMap.set(s.user_id, s as unknown as Phase7bStaffOption);
  }

  const leads: CampaignLeadCandidate[] = (leadsRes.data || []).map((lead) => {
    const req = reqByLead.get(lead.id);
    const staff = lead.assigned_to ? staffMap.get(lead.assigned_to) : undefined;
    const bhkText =
      req?.bhk_configs && req.bhk_configs.length > 0
        ? req.bhk_configs.map((n) => `${n} BHK`).join(", ")
        : null;
    return {
      id: lead.id,
      full_name: lead.full_name || "Customer",
      phone: lead.phone,
      normalized_phone: lead.normalized_phone,
      status: lead.status,
      source: lead.source,
      assigned_to: lead.assigned_to,
      assigned_agent_name: staff?.full_name || null,
      assigned_agent_phone: staff?.phone || null,
      preferred_location: lead.preferred_location,
      budget: lead.budget,
      project_id: lead.project_id,
      project_name: lead.project_name,
      priority: null,
      last_contacted_at: lead.last_contacted_at,
      whatsapp_opt_in: Boolean(lead.whatsapp_opt_in),
      whatsapp_opt_in_source: lead.whatsapp_opt_in_source,
      opted_out: false,
      bhk: bhkText,
      property_type: req?.property_type || null,
      budget_min_inr: req?.budget_min_inr ?? null,
      budget_max_inr: req?.budget_max_inr ?? null,
      preferred_locations: req?.preferred_locations || [],
      interested_project_ids: projByLead.get(lead.id) || [],
      site_visit_date: visitByLead.get(lead.id) || null,
    };
  });

  return {
    leads,
    suppressedPhones: (suppRes.data || []).map((s) => s.normalized_phone),
    staff: (staffRes.data || []) as unknown as Phase7bStaffOption[],
    projects: (projRes.data || []) as unknown as Phase7bProjectOption[],
  };
}

export async function saveCampaignPhase7b(params: {
  campaignId?: string | null;
  name: string;
  description?: string | null;
  objective: string;
  category: string;
  templateId: string;
  ownerId?: string | null;
  projectId?: string | null;
  audienceFilters: CampaignAudienceFilterInput;
  variableMappings: Array<Record<string, unknown>>;
  excludeMissingVariables: boolean;
  evaluation: CampaignAudienceEvaluation;
}): Promise<{
  campaign: Phase7bCampaignRecord;
  snapshotId: string;
  eligibleCount: number;
  excludedCount: number;
}> {
  const { data, error } = await crmSupabase.rpc("save_campaign_phase7b", {
    p_campaign_id: params.campaignId || null,
    p_name: params.name.trim(),
    p_description: params.description?.trim() || null,
    p_campaign_objective: params.objective,
    p_campaign_category: params.category,
    p_template_id: params.templateId,
    p_owner_id: params.ownerId || null,
    p_project_id: params.projectId || null,
    p_audience_filters: params.audienceFilters as unknown as Json,
    p_variable_mappings: params.variableMappings as unknown as Json,
    p_snapshot_hash: params.evaluation.snapshotHash,
    p_exclude_missing_variables: params.excludeMissingVariables,
    p_eligible_recipients: params.evaluation.eligibleRecipients as unknown as Json,
    p_excluded_recipients: params.evaluation.excludedRecipients as unknown as Json,
    p_breakdown: params.evaluation.breakdown as unknown as Json,
  });

  if (error) throw error;
  const payload = data as unknown as {
    campaign: Phase7bCampaignRecord;
    snapshot_id: string;
    eligible_count: number;
    excluded_count: number;
  };
  return {
    campaign: payload.campaign,
    snapshotId: payload.snapshot_id,
    eligibleCount: payload.eligible_count,
    excludedCount: payload.excluded_count,
  };
}

export async function transitionCampaignPhase7b(params: {
  campaignId: string;
  action:
    | "submit_for_approval"
    | "approve"
    | "reject"
    | "return_to_draft"
    | "schedule"
    | "archive"
    | "cancel"
    | "execute";
  scheduledAtIso?: string | null;
  notes?: string | null;
}): Promise<{
  campaign: Phase7bCampaignRecord;
  fromStatus: string;
  toStatus: string;
}> {
  const { data, error } = await crmSupabase.rpc("transition_campaign_phase7b", {
    p_campaign_id: params.campaignId,
    p_action: params.action,
    p_scheduled_at: params.scheduledAtIso || null,
    p_notes: params.notes || null,
  });

  if (error) throw error;
  const payload = data as unknown as {
    campaign: Phase7bCampaignRecord;
    from_status: string;
    to_status: string;
  };
  return {
    campaign: payload.campaign,
    fromStatus: payload.from_status,
    toStatus: payload.to_status,
  };
}

export async function fetchCampaignsAndApprovalsPhase7b(): Promise<{
  campaigns: Phase7bCampaignRecord[];
  approvals: Phase7bCampaignApprovalRecord[];
  snapshots: Phase7bAudienceSnapshotRecord[];
}> {
  const [campsRes, appRes, snapRes] = await Promise.all([
    crmSupabase
      .from("crm_campaigns")
      .select("*")
      .order("updated_at", { ascending: false })
      .limit(200),
    crmSupabase
      .from("crm_campaign_approvals")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500),
    crmSupabase
      .from("crm_campaign_audience_snapshots")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  if (campsRes.error) throw campsRes.error;
  return {
    campaigns: (campsRes.data || []) as unknown as Phase7bCampaignRecord[],
    approvals: (appRes.data || []) as unknown as Phase7bCampaignApprovalRecord[],
    snapshots: (snapRes.data || []) as unknown as Phase7bAudienceSnapshotRecord[],
  };
}
