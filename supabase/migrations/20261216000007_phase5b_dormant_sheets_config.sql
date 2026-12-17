-- ==============================================================================
-- PHASE 5B MIGRATION (DORMANT PREPARATION): GOOGLE SHEETS DESTINATION CONFIG
-- Target: Staging Supabase (bhwoenqfxbgkbrsmahjt) ONLY
--
-- Additive change to existing public.crm_sheet_sync_config:
-- 1. Adds spreadsheet_url and connection_status ('inactive' | 'verified' | 'error')
-- 2. Defaults is_enabled to false (dormant by default until future activation)
-- 3. Sets intended Naani Projects Google Sheet destination with connection_status = 'inactive'
-- ==============================================================================

ALTER TABLE public.crm_sheet_sync_config
  ADD COLUMN IF NOT EXISTS spreadsheet_url TEXT,
  ADD COLUMN IF NOT EXISTS connection_status TEXT NOT NULL DEFAULT 'inactive'
    CHECK (connection_status IN ('inactive', 'verified', 'error'));

ALTER TABLE public.crm_sheet_sync_config
  ALTER COLUMN is_enabled SET DEFAULT false;

INSERT INTO public.crm_sheet_sync_config (
  id,
  provider,
  spreadsheet_id,
  spreadsheet_name,
  spreadsheet_url,
  tab_names,
  is_enabled,
  connection_status
)
VALUES (
  'default',
  'google_sheets_api',
  '1fwo8Dneg9FFkN1QuVZIm5CvdJ72-q_leP-thHCYFj54',
  'Naani Projects Google Sheet',
  'https://docs.google.com/spreadsheets/d/1fwo8Dneg9FFkN1QuVZIm5CvdJ72-q_leP-thHCYFj54/edit',
  '{
    "leads": "Leads",
    "follow_ups": "Follow_Ups",
    "site_visits": "Site_Visits",
    "activities": "Activity_History"
  }'::jsonb,
  false,
  'inactive'
)
ON CONFLICT (id) DO UPDATE SET
  provider = 'google_sheets_api',
  spreadsheet_id = '1fwo8Dneg9FFkN1QuVZIm5CvdJ72-q_leP-thHCYFj54',
  spreadsheet_name = 'Naani Projects Google Sheet',
  spreadsheet_url = 'https://docs.google.com/spreadsheets/d/1fwo8Dneg9FFkN1QuVZIm5CvdJ72-q_leP-thHCYFj54/edit',
  tab_names = '{
    "leads": "Leads",
    "follow_ups": "Follow_Ups",
    "site_visits": "Site_Visits",
    "activities": "Activity_History"
  }'::jsonb,
  is_enabled = false,
  connection_status = 'inactive',
  updated_at = now();
