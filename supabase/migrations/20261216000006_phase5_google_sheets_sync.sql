-- ==============================================================================
-- PHASE 5 MIGRATION: GOOGLE SHEETS BACKUP & CRM-FIRST SYNCHRONIZATION
-- Target: Staging Supabase (bhwoenqfxbgkbrsmahjt) ONLY
--
-- Additive, non-destructive migration:
-- 1. public.crm_sheet_sync_config (destination & tab metadata, non-secret)
-- 2. public.crm_sheet_sync_runs (manual push audit logs + single-running lock)
-- 3. public.crm_sheet_sync_records (idempotent stable-key ledger & failed retry state)
-- 4. public.crm_sheet_staging_mirror (staging-safe sheet row mirror for verification)
-- ==============================================================================

-- 1. Sync Configuration (non-secret; service account credentials stay in Edge Secrets)
CREATE TABLE IF NOT EXISTS public.crm_sheet_sync_config (
  id TEXT PRIMARY KEY DEFAULT 'default',
  provider TEXT NOT NULL DEFAULT 'google_sheets_api' CHECK (
    provider IN ('google_sheets_api', 'staging_mirror')
  ),
  spreadsheet_id TEXT,
  spreadsheet_name TEXT NOT NULL DEFAULT 'Naani CRM Master Backup',
  tab_names JSONB NOT NULL DEFAULT '{
    "leads": "Leads",
    "follow_ups": "Follow_Ups",
    "site_visits": "Site_Visits",
    "activities": "Activity_History"
  }'::jsonb,
  is_enabled BOOLEAN NOT NULL DEFAULT true,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.crm_sheet_sync_config (id, provider, spreadsheet_name)
VALUES ('default', 'staging_mirror', 'Naani CRM Staging Backup Mirror')
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.crm_sheet_sync_config ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.crm_sheet_sync_config FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.crm_sheet_sync_config TO authenticated;
GRANT ALL ON TABLE public.crm_sheet_sync_config TO service_role;

DROP POLICY IF EXISTS "Managers can read sheet sync config" ON public.crm_sheet_sync_config;
CREATE POLICY "Managers can read sheet sync config"
  ON public.crm_sheet_sync_config
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL AND public.is_crm_manager_or_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins can update sheet sync config" ON public.crm_sheet_sync_config;
CREATE POLICY "Admins can update sheet sync config"
  ON public.crm_sheet_sync_config
  FOR UPDATE
  TO authenticated
  USING (auth.uid() IS NOT NULL AND public.is_crm_admin(auth.uid()))
  WITH CHECK (auth.uid() IS NOT NULL AND public.is_crm_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins can insert sheet sync config" ON public.crm_sheet_sync_config;
CREATE POLICY "Admins can insert sheet sync config"
  ON public.crm_sheet_sync_config
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL AND public.is_crm_admin(auth.uid()));

-- 2. Sync Runs History + Concurrency Lock
CREATE TABLE IF NOT EXISTS public.crm_sheet_sync_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  initiated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  initiated_by_email TEXT,
  run_mode TEXT NOT NULL DEFAULT 'manual_push' CHECK (
    run_mode IN ('manual_push', 'retry_failed')
  ),
  parent_run_id UUID REFERENCES public.crm_sheet_sync_runs(id) ON DELETE SET NULL,
  destination_label TEXT,
  total_records INT NOT NULL DEFAULT 0,
  inserted_count INT NOT NULL DEFAULT 0,
  updated_count INT NOT NULL DEFAULT 0,
  unchanged_count INT NOT NULL DEFAULT 0,
  failed_count INT NOT NULL DEFAULT 0,
  error_summary TEXT,
  status TEXT NOT NULL DEFAULT 'running' CHECK (
    status IN ('running', 'completed', 'partial_failed', 'failed')
  ),
  tab_breakdown JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Guarantees at most one running manual sync at any instant (prevents duplicate concurrent pushes)
CREATE UNIQUE INDEX IF NOT EXISTS uq_crm_sheet_sync_single_running
  ON public.crm_sheet_sync_runs ((true))
  WHERE status = 'running';

CREATE INDEX IF NOT EXISTS idx_crm_sheet_sync_runs_started
  ON public.crm_sheet_sync_runs (started_at DESC);

ALTER TABLE public.crm_sheet_sync_runs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.crm_sheet_sync_runs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.crm_sheet_sync_runs TO authenticated;
GRANT ALL ON TABLE public.crm_sheet_sync_runs TO service_role;

DROP POLICY IF EXISTS "Managers can read sheet sync runs" ON public.crm_sheet_sync_runs;
CREATE POLICY "Managers can read sheet sync runs"
  ON public.crm_sheet_sync_runs
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL AND public.is_crm_manager_or_admin(auth.uid()));

DROP POLICY IF EXISTS "Service role full access sheet sync runs" ON public.crm_sheet_sync_runs;
CREATE POLICY "Service role full access sheet sync runs"
  ON public.crm_sheet_sync_runs
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- 3. Idempotent Entity Sync Ledger (Stable Key Mapping + Failed Record Tracking)
CREATE TABLE IF NOT EXISTS public.crm_sheet_sync_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type TEXT NOT NULL CHECK (
    entity_type IN ('lead', 'follow_up', 'site_visit', 'activity')
  ),
  entity_id UUID NOT NULL,
  tab_name TEXT NOT NULL,
  sheet_row_number INT,
  payload_hash TEXT,
  last_run_id UUID REFERENCES public.crm_sheet_sync_runs(id) ON DELETE SET NULL,
  last_sync_status TEXT NOT NULL CHECK (last_sync_status IN ('synced', 'failed')),
  last_error TEXT,
  retry_count INT NOT NULL DEFAULT 0,
  last_synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_crm_sheet_sync_entity UNIQUE (entity_type, entity_id)
);

CREATE INDEX IF NOT EXISTS idx_crm_sheet_sync_records_status
  ON public.crm_sheet_sync_records (last_sync_status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_crm_sheet_sync_records_tab_row
  ON public.crm_sheet_sync_records (tab_name, sheet_row_number);

ALTER TABLE public.crm_sheet_sync_records ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.crm_sheet_sync_records FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.crm_sheet_sync_records TO authenticated;
GRANT ALL ON TABLE public.crm_sheet_sync_records TO service_role;

DROP POLICY IF EXISTS "Managers can read sheet sync records" ON public.crm_sheet_sync_records;
CREATE POLICY "Managers can read sheet sync records"
  ON public.crm_sheet_sync_records
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL AND public.is_crm_manager_or_admin(auth.uid()));

DROP POLICY IF EXISTS "Service role full access sheet sync records" ON public.crm_sheet_sync_records;
CREATE POLICY "Service role full access sheet sync records"
  ON public.crm_sheet_sync_records
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- 4. Staging-Only Sheet Tab Mirror (never touches production Google Sheet during staging QA)
CREATE TABLE IF NOT EXISTS public.crm_sheet_staging_mirror (
  tab_name TEXT NOT NULL,
  record_id UUID NOT NULL,
  row_number INT NOT NULL,
  row_data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (tab_name, record_id),
  CONSTRAINT uq_crm_sheet_staging_mirror_row UNIQUE (tab_name, row_number)
);

ALTER TABLE public.crm_sheet_staging_mirror ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.crm_sheet_staging_mirror FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.crm_sheet_staging_mirror TO authenticated;
GRANT ALL ON TABLE public.crm_sheet_staging_mirror TO service_role;

DROP POLICY IF EXISTS "Admins can read staging sheet mirror" ON public.crm_sheet_staging_mirror;
CREATE POLICY "Admins can read staging sheet mirror"
  ON public.crm_sheet_staging_mirror
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL AND public.is_crm_admin(auth.uid()));

DROP POLICY IF EXISTS "Service role full access staging sheet mirror" ON public.crm_sheet_staging_mirror;
CREATE POLICY "Service role full access staging sheet mirror"
  ON public.crm_sheet_staging_mirror
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);
