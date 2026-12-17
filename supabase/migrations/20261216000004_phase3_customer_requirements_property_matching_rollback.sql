-- ==============================================================================
-- ROLLBACK FOR: 20261216000004_phase3_customer_requirements_property_matching.sql
-- Safely removes Phase 3 requirement profiles, property associations, triggers,
-- and search RPC without altering existing crm_leads, projects, or conversations.
-- ==============================================================================

DROP FUNCTION IF EXISTS public.search_crm_leads_phase3(
  TEXT, TEXT, TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, BOOLEAN, TEXT, TEXT, INT, TEXT, BIGINT, BIGINT, TEXT, BOOLEAN, INT, INT
);

DROP TRIGGER IF EXISTS trg_crm_lead_properties_audit ON public.crm_lead_properties;
DROP TRIGGER IF EXISTS trg_crm_lead_properties_biu ON public.crm_lead_properties;
DROP FUNCTION IF EXISTS public.trg_crm_lead_properties_audit();
DROP FUNCTION IF EXISTS public.trg_crm_lead_properties_biu();

DROP TRIGGER IF EXISTS trg_crm_lead_requirements_audit ON public.crm_lead_requirements;
DROP TRIGGER IF EXISTS trg_crm_lead_requirements_biu ON public.crm_lead_requirements;
DROP FUNCTION IF EXISTS public.trg_crm_lead_requirements_audit();
DROP FUNCTION IF EXISTS public.trg_crm_lead_requirements_biu();

DROP TABLE IF EXISTS public.crm_lead_properties;
DROP TABLE IF EXISTS public.crm_lead_requirements;

DROP POLICY IF EXISTS "Staff can append manual lead activities" ON public.crm_lead_activities;
CREATE POLICY "Staff can append manual lead activities"
  ON public.crm_lead_activities
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND public.is_active_crm_staff(auth.uid())
    AND public.can_access_crm_lead(auth.uid(), lead_id)
    AND actor_id = auth.uid()
    AND activity_type IN (
      'note_added',
      'follow_up_scheduled',
      'follow_up_updated',
      'property_associated',
      'customer_interaction',
      'whatsapp_outbound'
    )
  );
