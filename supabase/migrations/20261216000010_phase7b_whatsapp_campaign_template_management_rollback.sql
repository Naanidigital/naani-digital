-- ==============================================================================
-- PHASE 7B ROLLBACK SCRIPT
-- Target: Staging Supabase (bhwoenqfxbgkbrsmahjt) ONLY
-- ==============================================================================

DROP FUNCTION IF EXISTS public.transition_campaign_phase7b(UUID, TEXT, TIMESTAMPTZ, TEXT);
DROP FUNCTION IF EXISTS public.save_campaign_phase7b(UUID, TEXT, TEXT, TEXT, TEXT, UUID, UUID, UUID, JSONB, JSONB, TEXT, BOOLEAN, JSONB, JSONB, JSONB);
DROP FUNCTION IF EXISTS public.archive_whatsapp_template(UUID);
DROP FUNCTION IF EXISTS public.duplicate_whatsapp_template(UUID, TEXT);
DROP FUNCTION IF EXISTS public.save_whatsapp_template_versioned(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT[], JSONB, TEXT, TEXT, TEXT);

DROP TABLE IF EXISTS public.crm_campaign_recipient_exclusions;
DROP TABLE IF EXISTS public.crm_campaign_audience_snapshots;
DROP TABLE IF EXISTS public.crm_campaign_approvals;
DROP TABLE IF EXISTS public.crm_whatsapp_template_versions;

ALTER TABLE public.crm_campaigns
  DROP COLUMN IF EXISTS template_id,
  DROP COLUMN IF EXISTS template_version,
  DROP COLUMN IF EXISTS campaign_category,
  DROP COLUMN IF EXISTS campaign_objective,
  DROP COLUMN IF EXISTS owner_id,
  DROP COLUMN IF EXISTS audience_filters,
  DROP COLUMN IF EXISTS execution_disabled,
  DROP COLUMN IF EXISTS submitted_at,
  DROP COLUMN IF EXISTS submitted_by,
  DROP COLUMN IF EXISTS archived_at,
  DROP COLUMN IF EXISTS archived_by,
  DROP COLUMN IF EXISTS updated_by;

ALTER TABLE public.crm_whatsapp_templates
  DROP COLUMN IF EXISTS internal_status,
  DROP COLUMN IF EXISTS meta_approval_status,
  DROP COLUMN IF EXISTS meta_verification_source,
  DROP COLUMN IF EXISTS crm_category,
  DROP COLUMN IF EXISTS description,
  DROP COLUMN IF EXISTS header_content,
  DROP COLUMN IF EXISTS body_text,
  DROP COLUMN IF EXISTS footer_text,
  DROP COLUMN IF EXISTS buttons_config,
  DROP COLUMN IF EXISTS variable_definitions,
  DROP COLUMN IF EXISTS current_version,
  DROP COLUMN IF EXISTS rejection_reason,
  DROP COLUMN IF EXISTS quality_score,
  DROP COLUMN IF EXISTS raw_meta_response,
  DROP COLUMN IF EXISTS submission_error,
  DROP COLUMN IF EXISTS archived_at,
  DROP COLUMN IF EXISTS archived_by,
  DROP COLUMN IF EXISTS created_by,
  DROP COLUMN IF EXISTS updated_by;

ALTER TABLE public.crm_leads
  DROP COLUMN IF EXISTS whatsapp_opt_in,
  DROP COLUMN IF EXISTS whatsapp_opt_in_source,
  DROP COLUMN IF EXISTS whatsapp_opt_in_at;

NOTIFY pgrst, 'reload schema';
