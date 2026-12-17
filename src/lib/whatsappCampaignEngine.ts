// Pure Phase 7B Engine: WhatsApp Template Validation, Safe Rendering, and Audience Segmentation

export const CRM_TEMPLATE_CATEGORIES = [
  "Property Launch",
  "New Project Announcement",
  "Price Update",
  "Site Visit Invitation",
  "Follow-up",
  "Offers & Promotions",
  "Customer Re-engagement",
  "General Information",
] as const;

export type CrmTemplateCategory = (typeof CRM_TEMPLATE_CATEGORIES)[number];

export type MetaTemplateCategory = "MARKETING" | "UTILITY" | "AUTHENTICATION";
export type TemplateInternalStatus = "draft" | "active" | "archived";
export type TemplateMetaApprovalStatus =
  | "not_verified"
  | "pending"
  | "approved"
  | "rejected"
  | "paused"
  | "disabled";

export type TemplateHeaderType = "NONE" | "TEXT" | "IMAGE" | "VIDEO" | "DOCUMENT";

export interface TemplateVariableFieldOption {
  token: string;
  key: string;
  label: string;
  sampleValue: string;
}

export const SUPPORTED_TEMPLATE_VARIABLES: TemplateVariableFieldOption[] = [
  { token: "{{customer_name}}", key: "customer_name", label: "Customer Name", sampleValue: "Ananya Rao" },
  { token: "{{project_name}}", key: "project_name", label: "Project Name", sampleValue: "The Cascades Neopolis" },
  { token: "{{location}}", key: "location", label: "Location", sampleValue: "Kokapet, Hyderabad" },
  { token: "{{budget}}", key: "budget", label: "Budget", sampleValue: "₹2.4 Cr - ₹3.2 Cr" },
  { token: "{{property_type}}", key: "property_type", label: "Property Type", sampleValue: "Apartment" },
  { token: "{{site_visit_date}}", key: "site_visit_date", label: "Site Visit Date", sampleValue: "Saturday, 11:00 AM" },
  { token: "{{agent_name}}", key: "agent_name", label: "Agent Name", sampleValue: "Rohan Verma" },
  { token: "{{agent_phone}}", key: "agent_phone", label: "Agent Phone", sampleValue: "+91 98490 12345" },
];

export interface Phase7bTemplateButton {
  type: "QUICK_REPLY" | "PHONE_NUMBER" | "URL";
  text: string;
  phone_number?: string;
  url?: string;
}

export interface Phase7bVariableDefinition {
  token: string;
  label: string;
  required: boolean;
  sample_value: string;
  crm_field?: string;
}

export interface Phase7bTemplateInput {
  id?: string;
  template_name: string;
  description?: string | null;
  crm_category: CrmTemplateCategory;
  category: MetaTemplateCategory;
  language: string;
  meta_template_id?: string | null;
  internal_status: TemplateInternalStatus;
  meta_approval_status: TemplateMetaApprovalStatus;
  header_type: TemplateHeaderType;
  header_content?: string | null;
  body_text: string;
  footer_text?: string | null;
  buttons_config?: Phase7bTemplateButton[];
  variable_definitions?: Phase7bVariableDefinition[];
}

export interface TemplateValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  extractedVariables: string[];
  missingSampleVariables: string[];
}

export function normalizeIndianPhoneDigits(raw: string | null | undefined): string | null {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return null;
  if (/^0[6-9]\d{9}$/.test(digits)) {
    return `91${digits.slice(1)}`;
  }
  if (/^[6-9]\d{9}$/.test(digits)) {
    return `91${digits}`;
  }
  if (/^91[6-9]\d{9}$/.test(digits)) {
    return digits;
  }
  if (/^[1-9]\d{9,14}$/.test(digits)) {
    return digits;
  }
  return null;
}

export function extractTemplateVariables(...texts: Array<string | null | undefined>): string[] {
  const found: string[] = [];
  const seen = new Set<string>();
  const regex = /\{\{([a-zA-Z0-9_]+)\}\}/g;

  for (const text of texts) {
    if (!text) continue;
    let match: RegExpExecArray | null;
    regex.lastIndex = 0;
    while ((match = regex.exec(text)) !== null) {
      const token = `{{${match[1]}}}`;
      if (!seen.has(token)) {
        seen.add(token);
        found.push(token);
      }
    }
  }
  return found;
}

export function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function validateInternalTemplateDraft(input: Phase7bTemplateInput): TemplateValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const cleanName = String(input.template_name || "").trim();
  if (!cleanName || !/^[a-z0-9_]{1,512}$/.test(cleanName)) {
    errors.push("Template name must be 1-512 lowercase alphanumeric characters or underscores.");
  }

  if (!String(input.language || "").trim()) {
    errors.push("Template language is required (e.g. 'en', 'en_US', 'te', 'hi').");
  }

  if (!CRM_TEMPLATE_CATEGORIES.includes(input.crm_category)) {
    errors.push("Invalid CRM template category.");
  }

  if (!["MARKETING", "UTILITY", "AUTHENTICATION"].includes(input.category)) {
    errors.push("Meta category must be MARKETING, UTILITY, or AUTHENTICATION.");
  }

  const body = String(input.body_text || "").trim();
  if (!body) {
    errors.push("Message body is required.");
  } else if (body.length > 1024) {
    errors.push(`Message body exceeds 1024 characters (${body.length}).`);
  }

  if (input.header_type === "TEXT" && input.header_content && input.header_content.length > 60) {
    errors.push("Header text exceeds maximum 60 characters.");
  }

  if (input.footer_text && input.footer_text.length > 60) {
    errors.push("Footer text exceeds maximum 60 characters.");
  }

  const buttons = Array.isArray(input.buttons_config) ? input.buttons_config : [];
  if (buttons.length > 10) {
    errors.push("Maximum 10 buttons are allowed.");
  }
  const urlCount = buttons.filter((b) => b.type === "URL").length;
  const phoneCount = buttons.filter((b) => b.type === "PHONE_NUMBER").length;
  if (urlCount > 2) errors.push("Maximum 2 URL buttons are permitted.");
  if (phoneCount > 1) errors.push("Maximum 1 phone number button is permitted.");

  for (const btn of buttons) {
    if (!String(btn.text || "").trim()) {
      errors.push("Button label cannot be empty.");
    } else if (btn.text.length > 25) {
      errors.push(`Button "${btn.text}" exceeds 25 characters.`);
    }
    if (btn.type === "URL" && !String(btn.url || "").trim()) {
      errors.push(`URL button "${btn.text}" requires a destination URL.`);
    }
    if (btn.type === "PHONE_NUMBER" && !String(btn.phone_number || "").trim()) {
      errors.push(`Phone button "${btn.text}" requires a phone number.`);
    }
  }

  const extractedVariables = extractTemplateVariables(
    input.header_type === "TEXT" ? input.header_content : "",
    input.body_text
  );

  // Check numeric placeholders sequential invariant when numeric placeholders exist
  const numericIndices = extractedVariables
    .map((tok) => tok.replace(/[{}]/g, ""))
    .filter((key) => /^\d+$/.test(key))
    .map((key) => parseInt(key, 10));

  if (numericIndices.length > 0) {
    const maxIdx = Math.max(...numericIndices);
    for (let i = 1; i <= maxIdx; i++) {
      if (!numericIndices.includes(i)) {
        errors.push(`Numeric placeholders must be sequential starting at {{1}}. Missing {{${i}}}.`);
        break;
      }
    }
  }

  const defsMap = new Map<string, Phase7bVariableDefinition>();
  for (const d of input.variable_definitions || []) {
    defsMap.set(d.token, d);
  }

  const missingSampleVariables: string[] = [];
  for (const token of extractedVariables) {
    const def = defsMap.get(token);
    const preset = SUPPORTED_TEMPLATE_VARIABLES.find((s) => s.token === token);
    if (!def?.sample_value?.trim() && !preset?.sampleValue) {
      missingSampleVariables.push(token);
    }
  }

  if (missingSampleVariables.length > 0) {
    warnings.push(`Missing sample preview value for: ${missingSampleVariables.join(", ")}`);
  }

  if (input.meta_approval_status !== "approved") {
    warnings.push("Meta approval status is Not verified (kept separate from internal template status).");
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    extractedVariables,
    missingSampleVariables,
  };
}

export interface RenderedTemplatePreview {
  renderedHeader: string;
  renderedBody: string;
  renderedFooter: string;
  safeHtmlBody: string;
  missingVariables: string[];
  resolvedValues: Record<string, string>;
}

export function renderTemplatePreviewSafe(
  template: {
    header_type?: string | null;
    header_content?: string | null;
    body_text?: string | null;
    footer_text?: string | null;
    variable_definitions?: Phase7bVariableDefinition[];
  },
  values: Record<string, string | null | undefined>
): RenderedTemplatePreview {
  const defs = template.variable_definitions || [];
  const extracted = extractTemplateVariables(
    template.header_type === "TEXT" ? template.header_content : "",
    template.body_text
  );

  const missingVariables: string[] = [];
  const resolvedValues: Record<string, string> = {};

  for (const token of extracted) {
    const bare = token.replace(/[{}]/g, "");
    const rawVal = values[token] ?? values[bare];
    if (rawVal !== undefined && rawVal !== null && String(rawVal).trim() !== "") {
      resolvedValues[token] = String(rawVal).trim();
    } else {
      const def = defs.find((d) => d.token === token);
      if (def?.sample_value?.trim()) {
        resolvedValues[token] = def.sample_value.trim();
      } else {
        missingVariables.push(token);
      }
    }
  }

  const replaceTokens = (text: string | null | undefined, escapeValues: boolean): string => {
    if (!text) return "";
    return text.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (full, key) => {
      const tok = `{{${key}}}`;
      const val = resolvedValues[tok];
      if (val === undefined) return full;
      return escapeValues ? escapeHtmlText(val) : val;
    });
  };

  const renderedHeader = template.header_type === "TEXT" ? replaceTokens(template.header_content, false) : "";
  const renderedBody = replaceTokens(template.body_text, false);
  const safeHtmlBody = replaceTokens(escapeHtmlText(template.body_text || ""), true);
  const renderedFooter = String(template.footer_text || "");

  return {
    renderedHeader,
    renderedBody,
    renderedFooter,
    safeHtmlBody,
    missingVariables,
    resolvedValues,
  };
}

export interface CampaignLeadCandidate {
  id: string;
  full_name: string;
  phone: string | null;
  normalized_phone?: string | null;
  status: string;
  source?: string | null;
  assigned_to?: string | null;
  assigned_agent_name?: string | null;
  assigned_agent_phone?: string | null;
  preferred_location?: string | null;
  budget?: string | null;
  project_id?: string | null;
  project_name?: string | null;
  priority?: string | null;
  last_contacted_at?: string | null;
  whatsapp_opt_in?: boolean | null;
  whatsapp_opt_in_source?: string | null;
  opted_out?: boolean | null;
  bhk?: string | null;
  property_type?: string | null;
  budget_min_inr?: number | null;
  budget_max_inr?: number | null;
  preferred_locations?: string[];
  interested_project_ids?: string[];
  site_visit_date?: string | null;
}

export interface CampaignAudienceFilterInput {
  leadStatuses?: string[];
  leadSources?: string[];
  assignedAgentIds?: string[];
  locations?: string[];
  budgetMinInr?: number | null;
  budgetMaxInr?: number | null;
  bhkTypes?: string[];
  propertyTypes?: string[];
  interestedProjectIds?: string[];
  priorities?: string[];
  lastContactedAfter?: string | null;
  lastContactedBefore?: string | null;
  optInFilter?: "all" | "opted_in_only" | "missing_opt_in";
  searchQuery?: string;
}

export type ExclusionReason =
  | "opted_out"
  | "suppressed"
  | "missing_opt_in"
  | "duplicate_phone"
  | "invalid_phone"
  | "missing_variables"
  | "unauthorized_lead"
  | "status_ineligible";

export interface EvaluatedCampaignRecipient {
  crm_lead_id: string;
  normalized_phone: string;
  customer_name: string;
  consent_status: "opted_in";
  consent_source: string;
  variables: Record<string, string>;
  missingVariables: string[];
}

export interface ExcludedCampaignRecipient {
  crm_lead_id: string;
  normalized_phone: string | null;
  customer_name: string;
  reason: ExclusionReason;
  details: string;
}

export interface CampaignAudienceEvaluation {
  snapshotHash: string;
  totalMatching: number;
  eligibleRecipients: EvaluatedCampaignRecipient[];
  excludedRecipients: ExcludedCampaignRecipient[];
  breakdown: {
    total_matching: number;
    eligible: number;
    opted_out: number;
    suppressed: number;
    missing_opt_in: number;
    duplicate_phone: number;
    invalid_phone: number;
    missing_variables: number;
    unauthorized_lead: number;
    excluded_total: number;
  };
}

export function resolveLeadTemplateVariables(
  lead: CampaignLeadCandidate,
  requiredTokens: string[],
  customStaticFallbacks: Record<string, string> = {}
): { variables: Record<string, string>; missingVariables: string[] } {
  const locationVal =
    lead.preferred_location ||
    (lead.preferred_locations && lead.preferred_locations[0]) ||
    "";
  const budgetVal =
    lead.budget ||
    (lead.budget_min_inr || lead.budget_max_inr
      ? `${lead.budget_min_inr ? `₹${Math.round(lead.budget_min_inr / 100000)}L` : ""}${
          lead.budget_min_inr && lead.budget_max_inr ? " - " : ""
        }${lead.budget_max_inr ? `₹${Math.round(lead.budget_max_inr / 100000)}L` : ""}`
      : "");

  const fieldLookup: Record<string, string> = {
    customer_name: lead.full_name?.trim() || "",
    project_name: lead.project_name?.trim() || "",
    location: locationVal.trim(),
    budget: budgetVal.trim(),
    property_type: lead.property_type?.trim() || "",
    site_visit_date: lead.site_visit_date?.trim() || "",
    agent_name: lead.assigned_agent_name?.trim() || "",
    agent_phone: lead.assigned_agent_phone?.trim() || "",
    "1": lead.full_name?.trim() || "",
    "2": lead.project_name?.trim() || "",
    "3": locationVal.trim(),
    "4": budgetVal.trim(),
  };

  const variables: Record<string, string> = {};
  const missingVariables: string[] = [];

  for (const token of requiredTokens) {
    const key = token.replace(/[{}]/g, "");
    const resolved = fieldLookup[key] || customStaticFallbacks[token] || customStaticFallbacks[key] || "";
    if (!resolved.trim()) {
      missingVariables.push(token);
    } else {
      variables[token] = resolved.trim();
    }
  }

  return { variables, missingVariables };
}

function stableHashString(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `snap_${(hash >>> 0).toString(16)}`;
}

export function evaluateCampaignAudience(params: {
  leads: CampaignLeadCandidate[];
  suppressedPhones: string[];
  filters: CampaignAudienceFilterInput;
  requiredVariables: string[];
  excludeMissingVariables: boolean;
  customStaticFallbacks?: Record<string, string>;
  callerRole?: string;
  callerUserId?: string;
}): CampaignAudienceEvaluation {
  const {
    leads,
    suppressedPhones,
    filters,
    requiredVariables,
    excludeMissingVariables,
    customStaticFallbacks = {},
    callerRole = "admin",
    callerUserId,
  } = params;

  const suppressedSet = new Set<string>();
  const suppressedTailSet = new Set<string>();
  for (const raw of suppressedPhones) {
    const digits = String(raw || "").replace(/\D/g, "");
    if (!digits) continue;
    suppressedSet.add(digits);
    if (digits.length >= 10) suppressedTailSet.add(digits.slice(-10));
  }

  const searchQ = String(filters.searchQuery || "").trim().toLowerCase();
  const statusSet = new Set((filters.leadStatuses || []).map((s) => s.toLowerCase()));
  const sourceSet = new Set((filters.leadSources || []).map((s) => s.toLowerCase()));
  const agentSet = new Set(filters.assignedAgentIds || []);
  const locationList = (filters.locations || []).map((l) => l.toLowerCase());
  const bhkList = (filters.bhkTypes || []).map((b) => b.toLowerCase());
  const propTypeSet = new Set((filters.propertyTypes || []).map((p) => p.toLowerCase()));
  const projSet = new Set(filters.interestedProjectIds || []);
  const prioSet = new Set((filters.priorities || []).map((p) => p.toLowerCase()));

  const matchingLeads = leads.filter((lead) => {
    if (searchQ) {
      const hay = `${lead.full_name} ${lead.phone || ""} ${lead.preferred_location || ""} ${
        lead.project_name || ""
      }`.toLowerCase();
      if (!hay.includes(searchQ)) return false;
    }

    if (statusSet.size > 0 && !statusSet.has(String(lead.status || "").toLowerCase())) return false;
    if (sourceSet.size > 0 && !sourceSet.has(String(lead.source || "").toLowerCase())) return false;
    if (agentSet.size > 0 && !agentSet.has(String(lead.assigned_to || ""))) return false;
    if (prioSet.size > 0 && !prioSet.has(String(lead.priority || "").toLowerCase())) return false;

    if (locationList.length > 0) {
      const leadLocs = [lead.preferred_location || "", ...(lead.preferred_locations || [])]
        .join(" ")
        .toLowerCase();
      if (!locationList.some((l) => leadLocs.includes(l))) return false;
    }

    if (bhkList.length > 0) {
      const leadBhk = String(lead.bhk || "").toLowerCase();
      if (!bhkList.some((b) => leadBhk.includes(b))) return false;
    }

    if (propTypeSet.size > 0) {
      const pt = String(lead.property_type || "").toLowerCase();
      if (!propTypeSet.has(pt)) return false;
    }

    if (projSet.size > 0) {
      const pIds = new Set([lead.project_id || "", ...(lead.interested_project_ids || [])].filter(Boolean));
      let hasProj = false;
      for (const pid of projSet) {
        if (pIds.has(pid)) {
          hasProj = true;
          break;
        }
      }
      if (!hasProj) return false;
    }

    if (filters.budgetMinInr != null && (lead.budget_max_inr ?? lead.budget_min_inr ?? 0) < filters.budgetMinInr) {
      return false;
    }
    if (filters.budgetMaxInr != null && (lead.budget_min_inr ?? lead.budget_max_inr ?? Number.MAX_SAFE_INTEGER) > filters.budgetMaxInr) {
      return false;
    }

    if (filters.lastContactedAfter) {
      if (!lead.last_contacted_at || lead.last_contacted_at < filters.lastContactedAfter) return false;
    }
    if (filters.lastContactedBefore) {
      if (!lead.last_contacted_at || lead.last_contacted_at > filters.lastContactedBefore) return false;
    }

    if (filters.optInFilter === "opted_in_only" && lead.whatsapp_opt_in !== true) return false;
    if (filters.optInFilter === "missing_opt_in" && lead.whatsapp_opt_in === true) return false;

    return true;
  });

  const eligibleRecipients: EvaluatedCampaignRecipient[] = [];
  const excludedRecipients: ExcludedCampaignRecipient[] = [];
  const seenPhones = new Set<string>();

  let optedOutCount = 0;
  let suppressedCount = 0;
  let missingOptInCount = 0;
  let duplicatePhoneCount = 0;
  let invalidPhoneCount = 0;
  let missingVariablesCount = 0;
  let unauthorizedCount = 0;

  for (const lead of matchingLeads) {
    if (callerRole === "agent" && callerUserId && lead.assigned_to !== callerUserId) {
      unauthorizedCount++;
      excludedRecipients.push({
        crm_lead_id: lead.id,
        normalized_phone: lead.normalized_phone || null,
        customer_name: lead.full_name,
        reason: "unauthorized_lead",
        details: "Lead is not assigned to the current agent.",
      });
      continue;
    }

    const normPhone = normalizeIndianPhoneDigits(lead.normalized_phone || lead.phone);
    if (!normPhone) {
      invalidPhoneCount++;
      excludedRecipients.push({
        crm_lead_id: lead.id,
        normalized_phone: null,
        customer_name: lead.full_name,
        reason: "invalid_phone",
        details: `Invalid phone format (${lead.phone || "empty"}).`,
      });
      continue;
    }

    const tail = normPhone.slice(-10);
    if (suppressedSet.has(normPhone) || (tail.length === 10 && suppressedTailSet.has(tail))) {
      suppressedCount++;
      excludedRecipients.push({
        crm_lead_id: lead.id,
        normalized_phone: normPhone,
        customer_name: lead.full_name,
        reason: "suppressed",
        details: "Phone exists on global WhatsApp suppression list.",
      });
      continue;
    }

    if (lead.opted_out === true) {
      optedOutCount++;
      excludedRecipients.push({
        crm_lead_id: lead.id,
        normalized_phone: normPhone,
        customer_name: lead.full_name,
        reason: "opted_out",
        details: "Lead explicitly opted out.",
      });
      continue;
    }

    if (lead.whatsapp_opt_in !== true) {
      missingOptInCount++;
      excludedRecipients.push({
        crm_lead_id: lead.id,
        normalized_phone: normPhone,
        customer_name: lead.full_name,
        reason: "missing_opt_in",
        details: "WhatsApp opt-in is missing or unverified (missing opt-in is never treated as consent).",
      });
      continue;
    }

    if (seenPhones.has(normPhone)) {
      duplicatePhoneCount++;
      excludedRecipients.push({
        crm_lead_id: lead.id,
        normalized_phone: normPhone,
        customer_name: lead.full_name,
        reason: "duplicate_phone",
        details: "Duplicate normalized phone number already included in audience.",
      });
      continue;
    }

    const { variables, missingVariables } = resolveLeadTemplateVariables(
      lead,
      requiredVariables,
      customStaticFallbacks
    );

    if (missingVariables.length > 0 && excludeMissingVariables) {
      missingVariablesCount++;
      excludedRecipients.push({
        crm_lead_id: lead.id,
        normalized_phone: normPhone,
        customer_name: lead.full_name,
        reason: "missing_variables",
        details: `Missing required variable(s): ${missingVariables.join(", ")}`,
      });
      continue;
    }

    seenPhones.add(normPhone);
    eligibleRecipients.push({
      crm_lead_id: lead.id,
      normalized_phone: normPhone,
      customer_name: lead.full_name || "Customer",
      consent_status: "opted_in",
      consent_source: lead.whatsapp_opt_in_source || "crm_lead_opt_in",
      variables,
      missingVariables,
    });
  }

  const excludedTotal = excludedRecipients.length;
  const hashSeed = JSON.stringify({
    filters,
    requiredVariables,
    excludeMissingVariables,
    eligibleIds: eligibleRecipients.map((r) => `${r.crm_lead_id}:${r.normalized_phone}`),
    excludedCount: excludedTotal,
  });

  return {
    snapshotHash: stableHashString(hashSeed),
    totalMatching: matchingLeads.length,
    eligibleRecipients,
    excludedRecipients,
    breakdown: {
      total_matching: matchingLeads.length,
      eligible: eligibleRecipients.length,
      opted_out: optedOutCount,
      suppressed: suppressedCount,
      missing_opt_in: missingOptInCount,
      duplicate_phone: duplicatePhoneCount,
      invalid_phone: invalidPhoneCount,
      missing_variables: missingVariablesCount,
      unauthorized_lead: unauthorizedCount,
      excluded_total: excludedTotal,
    },
  };
}
