export interface CrmConversation {
  id: string;
  lead_id: string | null;
  wa_id: string;
  customer_name: string | null;
  channel: string;
  status: "open" | "resolved" | "archived";
  unread_count: number;
  last_message_text: string | null;
  last_message_at: string;
  assigned_to: string | null;
  created_at: string;
  updated_at: string;
  lead?: CrmLead | null;
}

export interface CrmMessage {
  id: string;
  conversation_id: string;
  wa_message_id: string | null;
  direction: "inbound" | "outbound";
  sender_type: "customer" | "agent" | "system";
  sender_id: string | null;
  message_type: "text" | "image" | "document" | "audio" | "video";
  content: string | null;
  media_url: string | null;
  status: "received" | "sent" | "delivered" | "read" | "failed";
  error_message: string | null;
  raw_payload?: any;
  created_at: string;
}

export type CrmLeadStatus =
  | "new"
  | "contacted"
  | "not_lifting"
  | "qualified"
  | "site_visit_scheduled"
  | "site_visit_done"
  | "negotiation"
  | "closed_won"
  | "closed_lost"
  | "channel_partner"
  | "archived";

export type LeadPropertyType = "flat" | "villa" | "open_plot" | "commercial";

export interface CrmLead {
  id: string;
  full_name: string | null;
  phone: string;
  normalized_phone?: string | null;
  email: string | null;
  looking_for: string | null;
  property_type?: LeadPropertyType | string | null;
  budget: string | null;
  preferred_location: string | null;
  status: CrmLeadStatus;
  source: string;
  notes: string | null;
  assigned_to: string | null;
  assigned_at?: string | null;
  assigned_by?: string | null;
  follow_up_at?: string | null;
  follow_up_notes?: string | null;
  project_name?: string | null;
  project_id?: string | null;
  landing_page?: string | null;
  utm_source?: string | null;
  utm_medium?: string | null;
  utm_campaign?: string | null;
  utm_term?: string | null;
  utm_content?: string | null;
  lead_metadata?: Record<string, unknown> | null;
  estimated_deal_value_inr?: number | null;
  booking_value_inr?: number | null;
  expected_revenue_inr?: number | null;
  realized_revenue_inr?: number | null;
  closed_at?: string | null;
  whatsapp_opt_in?: boolean;
  whatsapp_opt_in_source?: string | null;
  whatsapp_opt_in_at?: string | null;
  last_contacted_at: string | null;
  last_submission_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface StaffProfile {
  user_id: string;
  email: string;
  full_name: string;
  phone: string | null;
  role: "admin" | "moderator" | "agent" | "user";
  is_active: boolean;
  is_default_owner: boolean;
  created_at: string;
  updated_at: string;
}

export type CrmLeadActivityType =
  | "lead_created"
  | "lead_updated"
  | "status_changed"
  | "owner_assigned"
  | "owner_reassigned"
  | "note_added"
  | "follow_up_scheduled"
  | "follow_up_updated"
  | "property_associated"
  | "customer_interaction"
  | "website_submission"
  | "whatsapp_inbound"
  | "whatsapp_outbound"
  | "requirement_created"
  | "requirement_updated"
  | "follow_up_completed"
  | "follow_up_rescheduled"
  | "follow_up_cancelled"
  | "site_visit_scheduled"
  | "site_visit_updated"
  | "site_visit_completed"
  | "site_visit_rescheduled"
  | "site_visit_cancelled"
  | "site_visit_no_show"
  | "alert_dismissed"
  | "alert_resolved";

export interface CrmLeadActivity {
  id: string;
  lead_id: string;
  actor_id: string | null;
  actor_email: string | null;
  activity_type: CrmLeadActivityType;
  summary: string;
  before_values: Record<string, unknown>;
  after_values: Record<string, unknown>;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface CrmLeadAssignment {
  id: string;
  lead_id: string;
  previous_assigned_to: string | null;
  new_assigned_to: string | null;
  assigned_by: string | null;
  reason: string | null;
  created_at: string;
}

// ==============================================================================
// CUSTOMER REQUIREMENT INTELLIGENCE & PROPERTY MATCHING (PHASE 3)
// ==============================================================================

export type RequirementType = "buy" | "invest" | "rent" | "commercial";
export type PropertyTypePreference =
  | "flat"
  | "apartment"
  | "villa"
  | "open_plot"
  | "plot"
  | "independent_house"
  | "commercial";
export type BuyingTimeline =
  | "immediate"
  | "within_1_month"
  | "1_to_3_months"
  | "3_to_6_months"
  | "6_to_12_months"
  | "above_12_months"
  | "exploring";
export type FundingPreference = "cash" | "home_loan" | "both" | "undecided";
export type PossessionRequirement =
  | "ready_to_move"
  | "within_6_months"
  | "within_1_year"
  | "1_to_2_years"
  | "2_plus_years"
  | "new_launch"
  | "any";

export interface CrmLeadRequirement {
  lead_id: string;
  requirement_type: RequirementType | null;
  property_type: PropertyTypePreference | null;
  bhk_configs: number[];
  budget_min_inr: number | null;
  budget_max_inr: number | null;
  preferred_locations: string[];
  preferred_builders: string[];
  preferred_project_id: string | null;
  preferred_project_name: string | null;
  buying_timeline: BuyingTimeline | null;
  funding_preference: FundingPreference | null;
  possession_requirement: PossessionRequirement | null;
  size_min_sqft: number | null;
  size_max_sqft: number | null;
  additional_requirements: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CrmProjectCatalogItem {
  id: string;
  name: string;
  slug: string;
  builder: string | null;
  location: string | null;
  city: string | null;
  property_type: string | null;
  configuration: string | null;
  bhk_list: number[] | null;
  price_range: string | null;
  min_price_inr: number | null;
  max_price_inr: number | null;
  possession: string | null;
  status: string | null;
  publish_status?: string;
  verification_status?: string | null;
  rera_status?: string | null;
  verified_inventory_available?: boolean | null;
}

export type PropertyInterestLevel = "high" | "medium" | "low";

export interface CrmLeadProperty {
  id: string;
  lead_id: string;
  project_id: string;
  is_primary: boolean;
  interest_level: PropertyInterestLevel;
  notes: string | null;
  added_by: string | null;
  created_at: string;
  updated_at: string;
  project?: CrmProjectCatalogItem | null;
}

export type MatchCriterionStatus = "match" | "partial" | "mismatch" | "unknown";
export type PropertyMatchTier = "strong" | "partial" | "not_a_match";

export interface MatchCriterionEvaluation {
  key: "budget" | "location" | "property_type" | "bhk" | "size" | "possession";
  label: string;
  status: MatchCriterionStatus;
  reason: string;
}

export interface PropertyMatchResult {
  project: CrmProjectCatalogItem;
  tier: PropertyMatchTier;
  tierLabel: "Strong Match" | "Partial Match" | "Not a Match";
  matchCount: number;
  partialCount: number;
  mismatchCount: number;
  unknownCount: number;
  unverifiedInventory?: boolean;
  inventoryNote?: string | null;
  criteria: MatchCriterionEvaluation[];
}

// ==============================================================================
// FOLLOW-UP INTELLIGENCE, REMINDERS & SITE VISITS (PHASE 4)
// ==============================================================================

export type FollowUpType = "call" | "whatsapp" | "email" | "meeting" | "other";
export type FollowUpPriority = "low" | "medium" | "high" | "urgent";
export type FollowUpStatus = "pending" | "completed" | "rescheduled" | "cancelled";

export interface CrmFollowUp {
  id: string;
  lead_id: string;
  assigned_to: string | null;
  scheduled_at: string;
  follow_up_type: FollowUpType;
  purpose: string;
  notes: string | null;
  priority: FollowUpPriority;
  status: FollowUpStatus;
  rescheduled_from_id: string | null;
  reschedule_count: number;
  completed_at: string | null;
  completed_by: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export type SiteVisitStatus =
  | "scheduled"
  | "confirmed"
  | "completed"
  | "rescheduled"
  | "cancelled"
  | "no_show";

export type InterestLevelAfterVisit = "high" | "medium" | "low" | "not_interested";

export interface CrmSiteVisit {
  id: string;
  lead_id: string;
  project_id: string | null;
  project_name: string | null;
  visit_date: string;
  visit_time: string;
  visit_at: string | null;
  assigned_to: string | null;
  meeting_point: string | null;
  customer_attended: boolean | null;
  status: SiteVisitStatus;
  customer_feedback: string | null;
  interest_level_after: InterestLevelAfterVisit | null;
  next_action: string | null;
  next_follow_up_at: string | null;
  notes: string | null;
  rescheduled_from_id: string | null;
  reschedule_count: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export type CrmAlertRuleType =
  | "follow_up_overdue"
  | "follow_up_due_today"
  | "hot_lead_no_recent_contact"
  | "site_visit_unconfirmed"
  | "site_visit_missing_feedback"
  | "site_visit_missing_next_action"
  | "negotiation_inactive"
  | "repeated_rescheduling";

export type CrmAlertSeverity = "high" | "medium" | "low";

export interface CrmAlertStateRecord {
  alert_key: string;
  lead_id: string;
  rule_type: string;
  state: "dismissed" | "resolved";
  note: string | null;
  acted_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CrmIntelligenceAlert {
  alertKey: string;
  leadId: string;
  ruleType: CrmAlertRuleType;
  severity: CrmAlertSeverity;
  title: string;
  description: string;
  entityId?: string;
  entityType?: "follow_up" | "site_visit" | "lead";
  triggeredAt: string;
}

// ==============================================================================
// PROJECT PUBLISHING WORKFLOW LIFECYCLE TYPES (PHASE 5A)
// ==============================================================================

export type ProjectPublishLifecycleStatus =
  | "draft"
  | "verification_pending"
  | "verification_failed"
  | "ready_for_approval"
  | "approved"
  | "publishing"
  | "published"
  | "publication_failed"
  | "unpublished";

export type ProjectVerificationStatus =
  | "unverified"
  | "partially_verified"
  | "developer_verified"
  | "regulatory_verified"
  | "pending"
  | "verified"
  | "failed";

export type ProjectSourceType =
  | "third_party_marketing"
  | "official_developer"
  | "regulatory_portal"
  | "investor_disclosure";

export type ProjectReraStatus =
  | "verification_pending"
  | "application_submitted"
  | "registered"
  | "lapsed"
  | "exempt_or_na";

export type ProjectDeveloperConfirmationStatus =
  | "pending"
  | "partial"
  | "confirmed"
  | "disputed";

export type ProjectMarketingApprovalStatus =
  | "draft"
  | "internal_review"
  | "approved"
  | "published"
  | "suspended";

export type ProjectDocumentCategory =
  | "official_developer_brochure"
  | "approved_master_plan"
  | "floor_plans"
  | "official_price_list"
  | "rera_certificate"
  | "planning_approval"
  | "channel_partner_authorisation"
  | "construction_updates";

export type ProjectDocumentVerificationStatus =
  | "pending"
  | "verified"
  | "rejected"
  | "missing";

export interface CrmProjectDocument {
  id: string;
  project_id: string;
  document_category: ProjectDocumentCategory;
  title: string;
  file_url: string | null;
  storage_path: string | null;
  verification_status: ProjectDocumentVerificationStatus;
  notes: string | null;
  uploaded_by: string | null;
  created_at: string;
  updated_at: string;
}

export type ProjectApprovalStatus =
  | "pending"
  | "ready"
  | "approved"
  | "rejected";

export type ProjectSyncStatus =
  | "pending"
  | "synced"
  | "failed";

export interface CrmPublishingProject {
  id: string;
  slug: string;
  name: string;
  builder: string;
  location: string;
  city: string;
  property_type: string;
  configuration: string | null;
  bhk_list: number[] | null;
  price_range: string | null;
  min_price_inr: number | null;
  max_price_inr: number | null;
  status: string | null;
  possession: string | null;
  usp: string | null;
  description: string | null;
  amenities: string[] | null;
  faqs: Array<{ q: string; a: string }> | null;
  gallery: string[] | null;
  hero_image: string | null;
  brochure_url: string | null;
  map_embed_url: string | null;
  seo_title: string | null;
  meta_description: string | null;
  canonical_url: string | null;
  custom_page_path: string | null;
  featured: boolean;
  publish_status: ProjectPublishLifecycleStatus;
  source: string | null;
  created_at: string;
  updated_at: string;

  // Governance & Verification Fields
  verification_status?: ProjectVerificationStatus;
  rera_registration_number?: string | null;
  rera_authority?: string | null;
  rera_verification_date?: string | null;
  official_verification_source?: string | null;
  verified_promoter?: string | null;
  registered_project_name?: string | null;
  rera_verification_evidence?: string | null;
  review_notes?: string | null;
  approval_status?: ProjectApprovalStatus;
  approved_by?: string | null;
  approval_timestamp?: string | null;
  approval_notes?: string | null;
  publication_timestamp?: string | null;
  synchronization_status?: ProjectSyncStatus;
  last_synchronization_error?: string | null;
  last_synchronized_at?: string | null;
  public_database_record_id?: string | null;

  // Phase 4 Internal Verification & Source Attribution Fields
  information_source?: string | null;
  source_type?: ProjectSourceType | string | null;
  rera_status?: ProjectReraStatus | string | null;
  developer_confirmation_status?: ProjectDeveloperConfirmationStatus | string | null;
  marketing_approval_status?: ProjectMarketingApprovalStatus | string | null;
  last_verified_at?: string | null;
  verified_by?: string | null;
  disclaimer_required?: boolean;
  advertised_specs?: Record<string, unknown> | null;
  verified_inventory_available?: boolean;
}

export interface ProjectPublishingAuditLog {
  id: string;
  project_id: string;
  project_slug: string;
  action:
    | "save_draft"
    | "mark_verification_complete"
    | "mark_verification_failed"
    | "mark_ready_for_approval"
    | "approve_for_publishing"
    | "reject_approval"
    | "publish_sync"
    | "unpublish";
  from_status: string;
  to_status: string;
  performed_by: string | null;
  performer_email: string | null;
  reason: string | null;
  metadata?: Record<string, any>;
  created_at: string;
}

export interface ProjectPublishingStats {
  total: number;
  draft: number;
  verification_pending: number;
  verification_failed: number;
  ready_for_approval: number;
  approved: number;
  published: number;
  publication_failed: number;
  unpublished: number;
}

// ==============================================================================
// GOOGLE SHEETS BACKUP & CRM-FIRST SYNCHRONIZATION (PHASE 5)
// ==============================================================================

export interface CrmSheetTabNames {
  leads: string;
  follow_ups: string;
  site_visits: string;
  activities: string;
}

export interface CrmSheetSyncConfig {
  id: string;
  provider: "google_sheets_api" | "staging_mirror";
  spreadsheet_id: string | null;
  spreadsheet_name: string;
  spreadsheet_url: string | null;
  tab_names: CrmSheetTabNames;
  is_enabled: boolean;
  connection_status: "inactive" | "verified" | "error";
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CrmSheetSyncRun {
  id: string;
  started_at: string;
  completed_at: string | null;
  initiated_by: string | null;
  initiated_by_email: string | null;
  run_mode: "manual_push" | "retry_failed";
  parent_run_id: string | null;
  destination_label: string | null;
  total_records: number;
  inserted_count: number;
  updated_count: number;
  unchanged_count: number;
  failed_count: number;
  error_summary: string | null;
  status: "running" | "completed" | "partial_failed" | "failed";
  tab_breakdown: Record<
    string,
    { total: number; inserted: number; updated: number; unchanged: number; failed: number }
  >;
  created_at: string;
}

export interface CrmSheetSyncRecord {
  id: string;
  entity_type: "lead" | "follow_up" | "site_visit" | "activity";
  entity_id: string;
  tab_name: string;
  sheet_row_number: number | null;
  payload_hash: string | null;
  last_run_id: string | null;
  last_sync_status: "synced" | "failed";
  last_error: string | null;
  retry_count: number;
  last_synced_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CrmSheetHealthStatus {
  status: string;
  environment: string;
  provider: string;
  isEnabled?: boolean;
  connectionStatus?: string;
  hasGoogleCredentials: boolean;
  hasSpreadsheetId: boolean;
}

export interface CrmSheetPushResponse {
  success: boolean;
  dormant?: boolean;
  runId?: string;
  status?: string;
  environment?: string;
  provider?: string;
  destination?: string;
  totalRecords?: number;
  insertedCount?: number;
  updatedCount?: number;
  unchangedCount?: number;
  failedCount?: number;
  errorSummary?: string | null;
  tabBreakdown?: CrmSheetSyncRun["tab_breakdown"];
  completedAt?: string;
  error?: string;
}

export interface CrmSheetVerifyAccessResponse {
  success: boolean;
  verified: boolean;
  environment?: string;
  spreadsheetId?: string | null;
  spreadsheetTitle?: string;
  serviceAccountEmail?: string | null;
  existingTabs?: string[];
  missingTabs?: string[];
  error?: string;
}

// ==============================================================================
// SALES ANALYTICS & MONTHLY TARGETS (PHASE 6)
// ==============================================================================

export interface CrmSalesTarget {
  id: string;
  target_month: string;
  owner_id: string | null;
  target_closures: number;
  target_booking_value_inr: number;
  target_revenue_inr: number;
  notes: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export type AnalyticsDatePreset =
  | "current_month"
  | "last_30_days"
  | "last_90_days"
  | "all_time";

export type AnalyticsChannelKey =
  | "Google Ads"
  | "Meta Ads"
  | "WhatsApp"
  | "Website"
  | "Referrals"
  | "Manual / Direct";

export interface AnalyticsFilters {
  datePreset: AnalyticsDatePreset;
  targetMonth: string; // YYYY-MM (IST)
  ownerId: string; // "all" | user_id
  channel: AnalyticsChannelKey | "all";
  projectKey: string; // "all" | project_id | "name:<project_name>"
}

export interface FunnelStageMetric {
  key: string;
  label: string;
  count: number;
  pctFromTop: number;
  pctFromPrevious: number;
}

export interface SourcePerformanceRow {
  channel: AnalyticsChannelKey;
  enquiries: number;
  qualifiedPlus: number;
  siteVisits: number;
  negotiations: number;
  closures: number;
  conversionPct: number;
  bookingValueInr: number;
  expectedRevenueInr: number;
  realizedRevenueInr: number;
}

export interface ProjectPerformanceRow {
  projectKey: string;
  projectId: string | null;
  projectName: string;
  inCatalogue: boolean;
  enquiries: number;
  siteVisits: number;
  negotiations: number;
  closures: number;
  conversionPct: number;
  bookingValueInr: number;
  expectedRevenueInr: number;
}

export interface StaffProductivityRow {
  userId: string;
  fullName: string;
  email: string;
  role: string;
  isActive: boolean;
  assignedLeads: number;
  activePipeline: number;
  pendingFollowUps: number;
  overdueFollowUps: number;
  completedFollowUps: number;
  siteVisitsHandled: number;
  closures: number;
  bookingValueInr: number;
}

export interface MonthlyTargetProgress {
  monthKey: string; // YYYY-MM
  monthLabel: string;
  targetClosures: number;
  isDefaultTarget: boolean;
  actualClosures: number;
  closuresPct: number;
  remainingClosures: number;
  targetBookingValueInr: number;
  actualBookingValueInr: number;
  targetRevenueInr: number;
  actualRevenueInr: number;
  daysRemainingInMonth: number;
}

export interface ForecastSummary {
  activePipelineCount: number;
  expectedAdditionalClosures: number;
  projectedMonthClosures: number;
  targetClosures: number;
  projectedTargetGap: number;
  weightedPipelineValueInr: number;
  valuedActiveLeadCount: number;
  unvaluedActiveLeadCount: number;
  stageBreakdown: Array<{
    stage: CrmLeadStatus;
    label: string;
    weightPct: number;
    leadCount: number;
    weightedClosures: number;
    rawPipelineValueInr: number;
    weightedValueInr: number;
  }>;
}

export interface SalesAnalyticsReport {
  generatedAt: string;
  catalogueProjectsCount: number;
  salesPerformance: {
    totalLeads: number;
    contactedPlus: number;
    qualifiedLeads: number;
    siteVisitsScheduledOrCompleted: number;
    siteVisitsCompleted: number;
    negotiations: number;
    closuresWon: number;
    closedLost: number;
    winRatePct: number;
    avgDaysToClose: number | null;
  };
  funnel: FunnelStageMetric[];
  revenue: {
    realizedBookingValueInr: number;
    realizedRevenueInr: number;
    recordedExpectedRevenueInr: number;
    explicitActivePipelineValueInr: number;
    customerBudgetEstimateInr: number;
    closedWonWithBookingValueCount: number;
    closedWonTotalCount: number;
  };
  sourcePerformance: SourcePerformanceRow[];
  projectPerformance: ProjectPerformanceRow[];
  followUpPerformance: {
    pendingCount: number;
    overdueCount: number;
    dueTodayCount: number;
    completedCount: number;
    rescheduledCount: number;
    cancelledCount: number;
    completionRatePct: number;
    overdueLeadsCount: number;
  };
  staffProductivity: StaffProductivityRow[];
  monthlyTarget: MonthlyTargetProgress;
  forecast: ForecastSummary;
}

// ==============================================================================
// WHATSAPP CRM INTEGRATION & CAMPAIGN INTELLIGENCE (PHASE 7)
// ==============================================================================

export interface LeadWhatsAppCampaignTouch {
  recipient_id: string;
  campaign_id: string;
  campaign_name: string;
  template_name: string;
  status: string;
  consent_status: string;
  last_error_code: string | null;
  last_error_message: string | null;
  sent_at: string | null;
  delivered_at: string | null;
  read_at: string | null;
  failed_at: string | null;
  created_at: string;
}

export interface LeadWhatsAppSummary {
  lead_id: string;
  is_suppressed: boolean;
  suppression_reason: string | null;
  suppressed_at: string | null;
  last_crm_message_at: string | null;
  last_campaign_message_at: string | null;
  conversation: CrmConversation | null;
  recent_messages: CrmMessage[];
  campaign_touches: LeadWhatsAppCampaignTouch[];
}

export interface CampaignAttributionRow {
  campaignId: string;
  campaignName: string;
  templateName: string;
  status: string;
  createdAt: string;
  totalRecipients: number;
  eligibleRecipients: number;
  sentCount: number;
  deliveredCount: number;
  readCount: number;
  failedCount: number;
  suppressedOrOptedOutCount: number;
  unknownQuarantinedCount: number;
  deliveryRatePct: number;
  readRatePct: number;
  linkedLeadsCount: number;
  inboundRepliesAfterSend: number;
  qualifiedPlusLeads: number;
  siteVisitLeads: number;
  attributedClosuresWon: number;
  attributedBookingValueInr: number;
  attributedExpectedRevenueInr: number;
  attributedRealizedRevenueInr: number;
}

export interface FailedWhatsAppMessageItem {
  messageId: string;
  conversationId: string;
  waId: string;
  customerName: string | null;
  leadId: string | null;
  content: string | null;
  errorMessage: string | null;
  decodedError: string;
  createdAt: string;
}

export interface FailedCampaignRecipientItem {
  recipientId: string;
  campaignId: string;
  campaignName: string;
  normalizedPhone: string;
  customerName: string | null;
  status: string;
  consentStatus: string;
  attemptCount: number;
  maxRetries: number;
  retriesRemaining: number;
  lastErrorCode: string | null;
  lastErrorMessage: string | null;
  failedAt: string | null;
  isSuppressed: boolean;
  isQuarantinedUnknown: boolean;
  canRetrySafely: boolean;
  retryBlockReason: string | null;
}

export interface WhatsAppCampaignIntelligenceReport {
  generatedAt: string;
  totals: {
    totalCampaigns: number;
    totalSent: number;
    totalDelivered: number;
    totalRead: number;
    totalFailedCampaignRecipients: number;
    totalQuarantinedUnknown: number;
    totalSuppressedNumbers: number;
    active24hConversations: number;
    expired24hConversations: number;
    linkedLeadsReached: number;
    inboundRepliesAfterCampaign: number;
    attributedClosuresWon: number;
    attributedBookingValueInr: number;
    attributedExpectedRevenueInr: number;
    attributedRealizedRevenueInr: number;
  };
  campaignAttribution: CampaignAttributionRow[];
  failedInboxMessages: FailedWhatsAppMessageItem[];
  failedCampaignRecipients: FailedCampaignRecipientItem[];
}
