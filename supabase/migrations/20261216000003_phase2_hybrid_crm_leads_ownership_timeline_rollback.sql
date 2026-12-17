-- ==============================================================================
-- ROLLBACK FOR: 20261216000003_phase2_hybrid_crm_leads_ownership_timeline.sql
-- Reverses Phase 2 schema, triggers, helper functions, and policies safely
-- without deleting existing crm_leads, crm_conversations, or crm_messages rows.
-- ==============================================================================

-- 1. Drop triggers
DROP TRIGGER IF EXISTS trg_crm_leads_audit ON public.crm_leads;
DROP TRIGGER IF EXISTS trg_crm_leads_bu ON public.crm_leads;
DROP TRIGGER IF EXISTS trg_crm_leads_bi ON public.crm_leads;
DROP TRIGGER IF EXISTS trg_crm_lead_activities_immutable ON public.crm_lead_activities;
DROP TRIGGER IF EXISTS trg_staff_profiles_bu ON public.staff_profiles;

-- 2. Drop Phase 2 RPCs & trigger functions
DROP FUNCTION IF EXISTS public.log_crm_lead_activity(UUID, TEXT, TEXT, JSONB);
DROP FUNCTION IF EXISTS public.assign_crm_lead(UUID, UUID, TEXT);
DROP FUNCTION IF EXISTS public.trg_crm_leads_audit();
DROP FUNCTION IF EXISTS public.trg_crm_leads_bu();
DROP FUNCTION IF EXISTS public.trg_crm_leads_bi();
DROP FUNCTION IF EXISTS public.trg_crm_lead_activities_immutable();
DROP FUNCTION IF EXISTS public.trg_staff_profiles_bu();

-- 3. Restore Phase 1 RLS policies on crm_leads, crm_conversations, crm_messages, crm_lead_ingestion_events
DROP POLICY IF EXISTS "Staff can read crm_leads" ON public.crm_leads;
CREATE POLICY "Staff can read crm_leads"
  ON public.crm_leads FOR SELECT TO authenticated
  USING (auth.uid() IS NOT NULL AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')));

DROP POLICY IF EXISTS "Staff can insert crm_leads" ON public.crm_leads;
CREATE POLICY "Staff can insert crm_leads"
  ON public.crm_leads FOR INSERT TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')));

DROP POLICY IF EXISTS "Staff can update crm_leads" ON public.crm_leads;
CREATE POLICY "Staff can update crm_leads"
  ON public.crm_leads FOR UPDATE TO authenticated
  USING (auth.uid() IS NOT NULL AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')))
  WITH CHECK (auth.uid() IS NOT NULL AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')));

DROP POLICY IF EXISTS "Admins can delete crm_leads" ON public.crm_leads;
CREATE POLICY "Admins can delete crm_leads"
  ON public.crm_leads FOR DELETE TO authenticated
  USING (auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Staff can read crm_conversations" ON public.crm_conversations;
CREATE POLICY "Staff can read crm_conversations"
  ON public.crm_conversations FOR SELECT TO authenticated
  USING (auth.uid() IS NOT NULL AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')));

DROP POLICY IF EXISTS "Staff can insert crm_conversations" ON public.crm_conversations;
CREATE POLICY "Staff can insert crm_conversations"
  ON public.crm_conversations FOR INSERT TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')));

DROP POLICY IF EXISTS "Staff can update crm_conversations" ON public.crm_conversations;
CREATE POLICY "Staff can update crm_conversations"
  ON public.crm_conversations FOR UPDATE TO authenticated
  USING (auth.uid() IS NOT NULL AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')))
  WITH CHECK (auth.uid() IS NOT NULL AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')));

DROP POLICY IF EXISTS "Admins can delete crm_conversations" ON public.crm_conversations;
CREATE POLICY "Admins can delete crm_conversations"
  ON public.crm_conversations FOR DELETE TO authenticated
  USING (auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Staff can read crm_messages" ON public.crm_messages;
CREATE POLICY "Staff can read crm_messages"
  ON public.crm_messages FOR SELECT TO authenticated
  USING (auth.uid() IS NOT NULL AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')));

DROP POLICY IF EXISTS "Staff can insert crm_messages" ON public.crm_messages;
CREATE POLICY "Staff can insert crm_messages"
  ON public.crm_messages FOR INSERT TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')));

DROP POLICY IF EXISTS "Staff can update crm_messages" ON public.crm_messages;
CREATE POLICY "Staff can update crm_messages"
  ON public.crm_messages FOR UPDATE TO authenticated
  USING (auth.uid() IS NOT NULL AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')))
  WITH CHECK (auth.uid() IS NOT NULL AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')));

DROP POLICY IF EXISTS "Admins can delete crm_messages" ON public.crm_messages;
CREATE POLICY "Admins can delete crm_messages"
  ON public.crm_messages FOR DELETE TO authenticated
  USING (auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Staff can read lead ingestion events" ON public.crm_lead_ingestion_events;
CREATE POLICY "Staff can read lead ingestion events"
  ON public.crm_lead_ingestion_events FOR SELECT TO authenticated
  USING (auth.uid() IS NOT NULL AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')));

-- 4. Drop Phase 2 helper functions (now safe after policies dropped)
DROP FUNCTION IF EXISTS public.can_access_crm_lead(UUID, UUID);
DROP FUNCTION IF EXISTS public.get_default_crm_owner_id();
DROP FUNCTION IF EXISTS public.is_crm_manager_or_admin(UUID);
DROP FUNCTION IF EXISTS public.is_crm_admin(UUID);
DROP FUNCTION IF EXISTS public.is_active_crm_staff(UUID);

-- 5. Drop Phase 2 tables and additive columns
DROP TABLE IF EXISTS public.crm_lead_activities;
DROP TABLE IF EXISTS public.crm_lead_assignments;
DROP TABLE IF EXISTS public.staff_profiles;

DROP INDEX IF EXISTS public.idx_crm_leads_follow_up_at;
DROP INDEX IF EXISTS public.idx_crm_leads_source_created_at;
DROP INDEX IF EXISTS public.idx_crm_leads_status_created_at;
DROP INDEX IF EXISTS public.idx_crm_leads_assigned_to;

ALTER TABLE public.crm_leads
  DROP COLUMN IF EXISTS follow_up_notes,
  DROP COLUMN IF EXISTS follow_up_at,
  DROP COLUMN IF EXISTS assigned_by,
  DROP COLUMN IF EXISTS assigned_at;
