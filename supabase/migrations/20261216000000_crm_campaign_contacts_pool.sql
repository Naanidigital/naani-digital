-- ==============================================================================
-- Migration: 20261216000000_crm_campaign_contacts_pool.sql
-- Purpose: Persist imported WhatsApp campaign contacts in PostgreSQL so users
--          do not need to re-upload contact lists when starting new campaigns.
--          Backfills existing crm_campaign_recipients preserving documented consent.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.crm_campaign_contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  normalized_phone TEXT NOT NULL UNIQUE,
  formatted_phone TEXT,
  full_name TEXT NOT NULL DEFAULT 'Valued Buyer',
  email TEXT,
  location TEXT,
  budget TEXT,
  property_interest TEXT,
  bhk TEXT,
  lead_source TEXT DEFAULT 'CSV Import',
  consent_status TEXT NOT NULL DEFAULT 'unverified'
    CHECK (consent_status IN ('opted_in', 'unverified', 'opted_out', 'suppressed')),
  consent_source TEXT DEFAULT 'unverified_import',
  consent_proof_reference TEXT,
  consent_proof_notes TEXT,
  consent_captured_at TIMESTAMPTZ,
  custom_variables JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_suppressed BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_crm_campaign_contacts_consent
  ON public.crm_campaign_contacts (consent_status, is_suppressed);

ALTER TABLE public.crm_campaign_contacts ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.crm_campaign_contacts FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.crm_campaign_contacts TO authenticated;
GRANT ALL ON TABLE public.crm_campaign_contacts TO service_role;

DROP POLICY IF EXISTS "Staff manage crm_campaign_contacts" ON public.crm_campaign_contacts;
CREATE POLICY "Staff manage crm_campaign_contacts" ON public.crm_campaign_contacts
  FOR ALL
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin') OR
    public.has_role(auth.uid(), 'moderator')
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'admin') OR
    public.has_role(auth.uid(), 'moderator')
  );

DROP POLICY IF EXISTS "Service role full access crm_campaign_contacts" ON public.crm_campaign_contacts;
CREATE POLICY "Service role full access crm_campaign_contacts" ON public.crm_campaign_contacts
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Backfill existing campaign recipients preserving exact documented consent & suppression state
INSERT INTO public.crm_campaign_contacts (
  normalized_phone,
  formatted_phone,
  full_name,
  lead_source,
  consent_status,
  consent_source,
  consent_proof_reference,
  consent_captured_at,
  custom_variables,
  is_suppressed,
  created_at,
  updated_at
)
SELECT DISTINCT ON (r.normalized_phone)
  r.normalized_phone,
  '+' || r.normalized_phone,
  COALESCE(NULLIF(trim(r.customer_name), ''), 'Valued Buyer'),
  COALESCE(NULLIF(r.consent_source, ''), 'campaign_history'),
  CASE
    WHEN EXISTS (SELECT 1 FROM public.crm_whatsapp_suppressions s WHERE s.normalized_phone = r.normalized_phone)
      THEN 'suppressed'
    WHEN r.consent_status IN ('opted_in', 'unverified', 'opted_out', 'suppressed')
      THEN r.consent_status
    ELSE 'unverified'
  END,
  COALESCE(r.consent_source, 'unverified_import'),
  r.consent_proof_metadata->>'proofReference',
  r.consent_captured_at,
  COALESCE(r.template_variables, '{}'::jsonb),
  EXISTS (SELECT 1 FROM public.crm_whatsapp_suppressions s WHERE s.normalized_phone = r.normalized_phone),
  r.created_at,
  r.updated_at
FROM public.crm_campaign_recipients r
WHERE r.normalized_phone IS NOT NULL
  AND length(r.normalized_phone) >= 10
ORDER BY r.normalized_phone, r.updated_at DESC
ON CONFLICT (normalized_phone) DO NOTHING;

NOTIFY pgrst, 'reload schema';
