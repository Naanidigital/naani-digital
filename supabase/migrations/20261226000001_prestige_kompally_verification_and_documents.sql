-- ==============================================================================
-- Migration: 20261226000001_prestige_kompally_verification_and_documents.sql
-- Target: Staging Supabase (bhwoenqfxbgkbrsmahjt) & LPBD Review (DO NOT AUTO-APPLY TO PROD)
-- Purpose:
--   1. Add internal verification, source attribution, marketing approval, and
--      separated advertised_specs / verified_inventory_available columns on projects.
--   2. Create public.project_documents table covering the 8 CRM document categories.
--   3. Preserve existing RLS and publishing governance boundaries.
-- ==============================================================================

-- 1. Ensure baseline RERA / governance columns exist idempotently (for Staging parity)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='projects' AND column_name='rera_registration_number') THEN
    ALTER TABLE public.projects ADD COLUMN rera_registration_number TEXT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='projects' AND column_name='rera_authority') THEN
    ALTER TABLE public.projects ADD COLUMN rera_authority TEXT DEFAULT 'TG RERA';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='projects' AND column_name='verification_status') THEN
    ALTER TABLE public.projects ADD COLUMN verification_status TEXT DEFAULT 'unverified';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='projects' AND column_name='rera_verification_date') THEN
    ALTER TABLE public.projects ADD COLUMN rera_verification_date TIMESTAMPTZ;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='projects' AND column_name='official_verification_source') THEN
    ALTER TABLE public.projects ADD COLUMN official_verification_source TEXT DEFAULT 'https://rera.telangana.gov.in/';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='projects' AND column_name='verified_promoter') THEN
    ALTER TABLE public.projects ADD COLUMN verified_promoter TEXT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='projects' AND column_name='registered_project_name') THEN
    ALTER TABLE public.projects ADD COLUMN registered_project_name TEXT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='projects' AND column_name='rera_verification_evidence') THEN
    ALTER TABLE public.projects ADD COLUMN rera_verification_evidence TEXT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='projects' AND column_name='review_notes') THEN
    ALTER TABLE public.projects ADD COLUMN review_notes TEXT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='projects' AND column_name='approval_status') THEN
    ALTER TABLE public.projects ADD COLUMN approval_status TEXT DEFAULT 'pending';
  END IF;

  -- Phase 4: Internal Verification & Source Attribution Columns
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='projects' AND column_name='information_source') THEN
    ALTER TABLE public.projects ADD COLUMN information_source TEXT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='projects' AND column_name='source_type') THEN
    ALTER TABLE public.projects ADD COLUMN source_type TEXT DEFAULT 'third_party_marketing';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='projects' AND column_name='rera_status') THEN
    ALTER TABLE public.projects ADD COLUMN rera_status TEXT DEFAULT 'verification_pending';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='projects' AND column_name='developer_confirmation_status') THEN
    ALTER TABLE public.projects ADD COLUMN developer_confirmation_status TEXT DEFAULT 'pending';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='projects' AND column_name='marketing_approval_status') THEN
    ALTER TABLE public.projects ADD COLUMN marketing_approval_status TEXT DEFAULT 'draft';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='projects' AND column_name='last_verified_at') THEN
    ALTER TABLE public.projects ADD COLUMN last_verified_at TIMESTAMPTZ;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='projects' AND column_name='verified_by') THEN
    ALTER TABLE public.projects ADD COLUMN verified_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='projects' AND column_name='disclaimer_required') THEN
    ALTER TABLE public.projects ADD COLUMN disclaimer_required BOOLEAN NOT NULL DEFAULT true;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='projects' AND column_name='advertised_specs') THEN
    ALTER TABLE public.projects ADD COLUMN advertised_specs JSONB NOT NULL DEFAULT '{}'::jsonb;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='projects' AND column_name='verified_inventory_available') THEN
    ALTER TABLE public.projects ADD COLUMN verified_inventory_available BOOLEAN NOT NULL DEFAULT false;
  END IF;
END $$;

-- 2. Create public.project_documents table for CRM document registry
CREATE TABLE IF NOT EXISTS public.project_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  document_category TEXT NOT NULL CHECK (
    document_category IN (
      'official_developer_brochure',
      'approved_master_plan',
      'floor_plans',
      'official_price_list',
      'rera_certificate',
      'planning_approval',
      'channel_partner_authorisation',
      'construction_updates'
    )
  ),
  title TEXT NOT NULL,
  file_url TEXT,
  storage_path TEXT,
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    verification_status IN ('pending', 'verified', 'rejected', 'missing')
  ),
  notes TEXT,
  uploaded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_project_documents_project_id ON public.project_documents(project_id);
CREATE INDEX IF NOT EXISTS idx_project_documents_category ON public.project_documents(project_id, document_category);

ALTER TABLE public.project_documents ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.project_documents FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.project_documents TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_documents TO authenticated;

DROP POLICY IF EXISTS "Staff can manage project_documents" ON public.project_documents;
CREATE POLICY "Staff can manage project_documents"
  ON public.project_documents
  FOR ALL
  TO authenticated
  USING (
    auth.uid() IS NOT NULL
    AND (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'moderator'::public.app_role))
  )
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'moderator'::public.app_role))
  );
