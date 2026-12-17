-- ==============================================================================
-- PHASE 8 MIGRATION: INTERIOR DESIGN CRM & PROJECT MANAGEMENT
-- Target: Staging Supabase (bhwoenqfxbgkbrsmahjt) ONLY
-- ==============================================================================

-- 1. Extend app_role safely with interior_staff
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'interior_staff';

-- 2. Canonical Customer Profile (Prevents duplicate customers when converting property leads)
CREATE TABLE IF NOT EXISTS public.crm_customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  primary_lead_id UUID UNIQUE REFERENCES public.crm_leads(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  normalized_phone TEXT UNIQUE NOT NULL,
  email TEXT,
  city TEXT,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Interior Design Enquiries
CREATE TABLE IF NOT EXISTS public.crm_interior_enquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.crm_customers(id) ON DELETE RESTRICT,
  source_lead_id UUID REFERENCES public.crm_leads(id) ON DELETE SET NULL,
  project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
  property_name TEXT,
  property_location TEXT,
  property_type TEXT,
  bhk TEXT,
  built_up_area_sqft NUMERIC(10,2),
  possession_status TEXT,
  assigned_consultant_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  priority TEXT NOT NULL DEFAULT 'warm' CHECK (priority IN ('hot', 'warm', 'cold')),
  source TEXT NOT NULL DEFAULT 'direct',
  preferred_style TEXT NOT NULL DEFAULT 'modern' CHECK (
    preferred_style IN ('modern', 'contemporary', 'minimalist', 'traditional', 'luxury', 'industrial', 'scandinavian', 'custom')
  ),
  custom_style_name TEXT,
  budget_inr NUMERIC(14,2),
  preferred_start_date DATE,
  target_completion_date DATE,
  room_requirements JSONB NOT NULL DEFAULT '{}'::jsonb,
  internal_notes TEXT,
  status TEXT NOT NULL DEFAULT 'new_enquiry' CHECK (
    status IN (
      'new_enquiry', 'contacted', 'requirement_collection',
      'site_measurement_pending', 'site_measurement_completed',
      'design_consultation', 'quotation_preparation', 'quotation_sent',
      'negotiation', 'approved', 'project_initiated',
      'on_hold', 'lost', 'completed'
    )
  ),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.crm_interior_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id UUID NOT NULL REFERENCES public.crm_interior_enquiries(id) ON DELETE CASCADE,
  from_status TEXT,
  to_status TEXT NOT NULL,
  reason TEXT,
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Site Measurements (Separate from real-estate crm_site_visits)
CREATE TABLE IF NOT EXISTS public.crm_interior_measurements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id UUID NOT NULL REFERENCES public.crm_interior_enquiries(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.crm_customers(id) ON DELETE CASCADE,
  project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
  assigned_team_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  scheduled_date DATE NOT NULL,
  scheduled_time TEXT NOT NULL,
  actual_visit_date DATE,
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (
    status IN ('pending', 'scheduled', 'confirmed', 'completed', 'rescheduled', 'cancelled')
  ),
  room_dimensions JSONB NOT NULL DEFAULT '[]'::jsonb,
  ceiling_height_ft NUMERIC(6,2),
  electrical_points TEXT,
  plumbing_requirements TEXT,
  structural_notes TEXT,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  completion_remarks TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_interior_measurement_active_slot
  ON public.crm_interior_measurements (enquiry_id, scheduled_date, scheduled_time)
  WHERE status IN ('pending', 'scheduled', 'confirmed');

-- 5. Quotations & Line Items (Configurable tax_rate_pct, INR)
CREATE TABLE IF NOT EXISTS public.crm_interior_quotations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id UUID NOT NULL REFERENCES public.crm_interior_enquiries(id) ON DELETE CASCADE,
  quotation_number TEXT NOT NULL,
  revision_number INT NOT NULL DEFAULT 1,
  parent_quotation_id UUID REFERENCES public.crm_interior_quotations(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'approved', 'rejected', 'expired')),
  tax_rate_pct NUMERIC(5,2) NOT NULL DEFAULT 18.00 CHECK (tax_rate_pct >= 0 AND tax_rate_pct <= 50),
  material_cost_inr NUMERIC(14,2) NOT NULL DEFAULT 0,
  labour_cost_inr NUMERIC(14,2) NOT NULL DEFAULT 0,
  additional_charges_inr NUMERIC(14,2) NOT NULL DEFAULT 0,
  discount_inr NUMERIC(14,2) NOT NULL DEFAULT 0,
  tax_amount_inr NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_amount_inr NUMERIC(14,2) NOT NULL DEFAULT 0,
  valid_until DATE,
  notes TEXT,
  approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.crm_interior_quotation_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quotation_id UUID NOT NULL REFERENCES public.crm_interior_quotations(id) ON DELETE CASCADE,
  room_name TEXT NOT NULL,
  work_category TEXT NOT NULL CHECK (
    work_category IN (
      'modular_kitchen', 'wardrobes', 'tv_units', 'false_ceiling', 'lighting',
      'electrical', 'flooring', 'painting', 'furniture', 'bathroom_interiors',
      'wall_panels', 'curtains', 'other'
    )
  ),
  item_description TEXT NOT NULL,
  material TEXT,
  brand TEXT,
  specification TEXT,
  quantity NUMERIC(10,2) NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit TEXT NOT NULL DEFAULT 'sqft',
  unit_price_inr NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (unit_price_inr >= 0),
  labour_cost_inr NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (labour_cost_inr >= 0),
  additional_charges_inr NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (additional_charges_inr >= 0),
  discount_inr NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (discount_inr >= 0),
  line_total_inr NUMERIC(14,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. Design Proposals & Revisions (Immutable once approved)
CREATE TABLE IF NOT EXISTS public.crm_interior_design_proposals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id UUID NOT NULL REFERENCES public.crm_interior_enquiries(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  design_concept TEXT,
  style_selection TEXT,
  revision_number INT NOT NULL DEFAULT 1,
  room_proposals JSONB NOT NULL DEFAULT '[]'::jsonb,
  material_finishes JSONB NOT NULL DEFAULT '[]'::jsonb,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  internal_review_status TEXT NOT NULL DEFAULT 'pending' CHECK (internal_review_status IN ('pending', 'reviewed', 'changes_requested')),
  customer_approval_status TEXT NOT NULL DEFAULT 'pending' CHECK (customer_approval_status IN ('pending', 'approved', 'revision_requested', 'rejected')),
  customer_feedback TEXT,
  is_locked BOOLEAN NOT NULL DEFAULT false,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. Interior Execution Projects & 12-Stage Milestones
CREATE TABLE IF NOT EXISTS public.crm_interior_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id UUID UNIQUE NOT NULL REFERENCES public.crm_interior_enquiries(id) ON DELETE RESTRICT,
  customer_id UUID NOT NULL REFERENCES public.crm_customers(id) ON DELETE RESTRICT,
  approved_quotation_id UUID REFERENCES public.crm_interior_quotations(id) ON DELETE SET NULL,
  project_manager_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  assigned_team_ids UUID[] NOT NULL DEFAULT '{}'::uuid[],
  start_date DATE,
  expected_completion_date DATE,
  actual_completion_date DATE,
  project_budget_inr NUMERIC(14,2) NOT NULL DEFAULT 0,
  current_stage TEXT NOT NULL DEFAULT 'contract_and_advance',
  progress_pct INT NOT NULL DEFAULT 0 CHECK (progress_pct BETWEEN 0 AND 100),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'delayed', 'on_hold', 'completed', 'cancelled')),
  delay_reason TEXT,
  handover_completed BOOLEAN NOT NULL DEFAULT false,
  customer_feedback TEXT,
  internal_notes TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.crm_interior_milestones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  interior_project_id UUID NOT NULL REFERENCES public.crm_interior_projects(id) ON DELETE CASCADE,
  stage_order INT NOT NULL,
  stage_key TEXT NOT NULL,
  stage_name TEXT NOT NULL,
  is_mandatory BOOLEAN NOT NULL DEFAULT true,
  owner_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  planned_start DATE,
  planned_completion DATE,
  actual_start DATE,
  actual_completion DATE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'blocked', 'skipped')),
  completion_evidence JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (interior_project_id, stage_key)
);

-- 8. Material Procurement
CREATE TABLE IF NOT EXISTS public.crm_interior_procurement (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  interior_project_id UUID NOT NULL REFERENCES public.crm_interior_projects(id) ON DELETE CASCADE,
  material_name TEXT NOT NULL,
  category TEXT NOT NULL,
  brand TEXT,
  specification TEXT,
  supplier TEXT,
  quantity NUMERIC(10,2) NOT NULL DEFAULT 1,
  unit TEXT NOT NULL DEFAULT 'units',
  estimated_cost_inr NUMERIC(14,2) NOT NULL DEFAULT 0,
  actual_cost_inr NUMERIC(14,2),
  purchase_status TEXT NOT NULL DEFAULT 'required' CHECK (
    purchase_status IN ('required', 'quotation_requested', 'approved', 'ordered', 'partially_delivered', 'delivered', 'installed', 'cancelled')
  ),
  delivery_status TEXT NOT NULL DEFAULT 'pending',
  po_reference TEXT,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. Interior Payment Milestones & Receipts
CREATE TABLE IF NOT EXISTS public.crm_interior_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  interior_project_id UUID NOT NULL REFERENCES public.crm_interior_projects(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.crm_customers(id) ON DELETE RESTRICT,
  invoice_reference TEXT NOT NULL,
  milestone_name TEXT NOT NULL,
  amount_due_inr NUMERIC(14,2) NOT NULL CHECK (amount_due_inr >= 0),
  amount_received_inr NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (amount_received_inr >= 0),
  payment_date DATE,
  payment_method TEXT,
  transaction_reference TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'partial', 'paid', 'overdue')),
  notes TEXT,
  recorded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Guard: never mark payment paid without recorded receipt >= due and payment_date
CREATE OR REPLACE FUNCTION public.validate_interior_payment_row()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.amount_received_inr > NEW.amount_due_inr THEN
    RAISE EXCEPTION 'Amount received cannot exceed amount due';
  END IF;
  IF NEW.status = 'paid' AND (NEW.amount_received_inr < NEW.amount_due_inr OR NEW.payment_date IS NULL) THEN
    RAISE EXCEPTION 'Payment cannot be marked paid without full recorded receipt and payment date';
  END IF;
  IF NEW.amount_received_inr >= NEW.amount_due_inr AND NEW.amount_due_inr > 0 AND NEW.payment_date IS NOT NULL THEN
    NEW.status := 'paid';
  ELSIF NEW.amount_received_inr > 0 AND NEW.amount_received_inr < NEW.amount_due_inr THEN
    NEW.status := 'partial';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_interior_payment ON public.crm_interior_payments;
CREATE TRIGGER trg_validate_interior_payment
  BEFORE INSERT OR UPDATE ON public.crm_interior_payments
  FOR EACH ROW EXECUTE FUNCTION public.validate_interior_payment_row();

-- Guard: prevent project progress = 100% until mandatory milestones & handover_completed = true
CREATE OR REPLACE FUNCTION public.validate_interior_project_completion()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_incomplete_mandatory INT;
BEGIN
  IF NEW.progress_pct = 100 OR NEW.status = 'completed' THEN
    SELECT COUNT(*) INTO v_incomplete_mandatory
    FROM public.crm_interior_milestones
    WHERE interior_project_id = NEW.id
      AND is_mandatory = true
      AND status <> 'completed';

    IF v_incomplete_mandatory > 0 OR NOT COALESCE(NEW.handover_completed, false) THEN
      RAISE EXCEPTION 'Project cannot reach 100%% or completed status until all mandatory milestones and customer handover are completed';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_interior_project_completion ON public.crm_interior_projects;
CREATE TRIGGER trg_validate_interior_project_completion
  BEFORE UPDATE ON public.crm_interior_projects
  FOR EACH ROW EXECUTE FUNCTION public.validate_interior_project_completion();

-- Helper: Interior staff / active staff check
CREATE OR REPLACE FUNCTION public.is_active_interior_or_crm_staff(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff_profiles sp
    JOIN public.user_roles ur ON ur.user_id = sp.user_id
    WHERE sp.user_id = _user_id
      AND sp.is_active = true
      AND ur.role IN (
        'admin'::public.app_role,
        'moderator'::public.app_role,
        'agent'::public.app_role,
        'interior_staff'::public.app_role
      )
  );
$$;

-- RLS Enablement
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'crm_customers', 'crm_interior_enquiries', 'crm_interior_status_history',
    'crm_interior_measurements', 'crm_interior_quotations', 'crm_interior_quotation_items',
    'crm_interior_design_proposals', 'crm_interior_projects', 'crm_interior_milestones',
    'crm_interior_procurement', 'crm_interior_payments'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', t);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon;', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated;', t);
    EXECUTE format('GRANT ALL ON TABLE public.%I TO service_role;', t);
  END LOOP;
END $$;

-- Hybrid RLS Policies
DROP POLICY IF EXISTS "Active staff access crm_customers" ON public.crm_customers;
CREATE POLICY "Active staff access crm_customers"
  ON public.crm_customers FOR ALL TO authenticated
  USING (public.is_active_interior_or_crm_staff(auth.uid()))
  WITH CHECK (public.is_active_interior_or_crm_staff(auth.uid()));

DROP POLICY IF EXISTS "Hybrid access crm_interior_enquiries" ON public.crm_interior_enquiries;
CREATE POLICY "Hybrid access crm_interior_enquiries"
  ON public.crm_interior_enquiries FOR ALL TO authenticated
  USING (
    public.is_active_interior_or_crm_staff(auth.uid())
    AND (
      public.is_crm_manager_or_admin(auth.uid())
      OR assigned_consultant_id = auth.uid()
      OR created_by = auth.uid()
    )
  )
  WITH CHECK (
    public.is_active_interior_or_crm_staff(auth.uid())
    AND (
      public.is_crm_manager_or_admin(auth.uid())
      OR assigned_consultant_id = auth.uid()
      OR created_by = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Active staff access interior_status_history" ON public.crm_interior_status_history;
CREATE POLICY "Active staff access interior_status_history"
  ON public.crm_interior_status_history FOR ALL TO authenticated
  USING (public.is_active_interior_or_crm_staff(auth.uid()))
  WITH CHECK (public.is_active_interior_or_crm_staff(auth.uid()));

DROP POLICY IF EXISTS "Active staff access interior_measurements" ON public.crm_interior_measurements;
CREATE POLICY "Active staff access interior_measurements"
  ON public.crm_interior_measurements FOR ALL TO authenticated
  USING (public.is_active_interior_or_crm_staff(auth.uid()))
  WITH CHECK (public.is_active_interior_or_crm_staff(auth.uid()));

DROP POLICY IF EXISTS "Active staff access interior_quotations" ON public.crm_interior_quotations;
CREATE POLICY "Active staff access interior_quotations"
  ON public.crm_interior_quotations FOR ALL TO authenticated
  USING (public.is_active_interior_or_crm_staff(auth.uid()))
  WITH CHECK (public.is_active_interior_or_crm_staff(auth.uid()));

DROP POLICY IF EXISTS "Active staff access interior_quotation_items" ON public.crm_interior_quotation_items;
CREATE POLICY "Active staff access interior_quotation_items"
  ON public.crm_interior_quotation_items FOR ALL TO authenticated
  USING (public.is_active_interior_or_crm_staff(auth.uid()))
  WITH CHECK (public.is_active_interior_or_crm_staff(auth.uid()));

DROP POLICY IF EXISTS "Active staff access interior_design_proposals" ON public.crm_interior_design_proposals;
CREATE POLICY "Active staff access interior_design_proposals"
  ON public.crm_interior_design_proposals FOR ALL TO authenticated
  USING (public.is_active_interior_or_crm_staff(auth.uid()))
  WITH CHECK (public.is_active_interior_or_crm_staff(auth.uid()));

DROP POLICY IF EXISTS "Hybrid access interior_projects" ON public.crm_interior_projects;
CREATE POLICY "Hybrid access interior_projects"
  ON public.crm_interior_projects FOR ALL TO authenticated
  USING (
    public.is_active_interior_or_crm_staff(auth.uid())
    AND (
      public.is_crm_manager_or_admin(auth.uid())
      OR project_manager_id = auth.uid()
      OR auth.uid() = ANY(assigned_team_ids)
    )
  )
  WITH CHECK (
    public.is_active_interior_or_crm_staff(auth.uid())
    AND (
      public.is_crm_manager_or_admin(auth.uid())
      OR project_manager_id = auth.uid()
      OR auth.uid() = ANY(assigned_team_ids)
    )
  );

DROP POLICY IF EXISTS "Active staff access interior_milestones" ON public.crm_interior_milestones;
CREATE POLICY "Active staff access interior_milestones"
  ON public.crm_interior_milestones FOR ALL TO authenticated
  USING (public.is_active_interior_or_crm_staff(auth.uid()))
  WITH CHECK (public.is_active_interior_or_crm_staff(auth.uid()));

DROP POLICY IF EXISTS "Active staff access interior_procurement" ON public.crm_interior_procurement;
CREATE POLICY "Active staff access interior_procurement"
  ON public.crm_interior_procurement FOR ALL TO authenticated
  USING (public.is_active_interior_or_crm_staff(auth.uid()))
  WITH CHECK (public.is_active_interior_or_crm_staff(auth.uid()));

DROP POLICY IF EXISTS "Admin or manager access interior_payments" ON public.crm_interior_payments;
CREATE POLICY "Admin or manager access interior_payments"
  ON public.crm_interior_payments FOR ALL TO authenticated
  USING (public.is_crm_manager_or_admin(auth.uid()))
  WITH CHECK (public.is_crm_admin(auth.uid()));

-- RPC: Convert existing Property Lead -> Canonical Customer + Interior Enquiry (zero duplicate customers)
CREATE OR REPLACE FUNCTION public.convert_lead_to_interior_enquiry_phase8(
  p_lead_id UUID,
  p_preferred_style TEXT DEFAULT 'modern',
  p_budget_inr NUMERIC DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_lead public.crm_leads%ROWTYPE;
  v_norm_phone TEXT;
  v_customer_id UUID;
  v_enquiry_id UUID;
BEGIN
  IF v_uid IS NULL OR NOT public.is_active_interior_or_crm_staff(v_uid) THEN
    RAISE EXCEPTION 'Access denied: active CRM staff required';
  END IF;

  SELECT * INTO v_lead FROM public.crm_leads WHERE id = p_lead_id;
  IF v_lead.id IS NULL THEN
    RAISE EXCEPTION 'Property lead not found';
  END IF;

  IF NOT public.is_crm_manager_or_admin(v_uid) AND NOT public.can_access_crm_lead(v_uid, p_lead_id) THEN
    RAISE EXCEPTION 'Access denied: cannot convert unassigned lead';
  END IF;

  v_norm_phone := COALESCE(NULLIF(v_lead.normalized_phone, ''), public.normalize_lead_phone(v_lead.phone));

  -- Deduplicate canonical customer by primary_lead_id OR normalized_phone
  SELECT id INTO v_customer_id
  FROM public.crm_customers
  WHERE primary_lead_id = v_lead.id OR normalized_phone = v_norm_phone
  LIMIT 1;

  IF v_customer_id IS NULL THEN
    INSERT INTO public.crm_customers (
      primary_lead_id, full_name, phone, normalized_phone, email, created_by
    ) VALUES (
      v_lead.id, COALESCE(NULLIF(v_lead.full_name, ''), v_lead.phone), v_lead.phone, v_norm_phone, v_lead.email, v_uid
    )
    RETURNING id INTO v_customer_id;
  END IF;

  INSERT INTO public.crm_interior_enquiries (
    customer_id, source_lead_id, project_id, property_name,
    assigned_consultant_id, source, preferred_style, budget_inr,
    internal_notes, status, created_by
  ) VALUES (
    v_customer_id, v_lead.id, v_lead.project_id, v_lead.project_name,
    COALESCE(v_lead.assigned_to, v_uid), COALESCE(v_lead.source, 'property_crm'),
    COALESCE(p_preferred_style, 'modern'), p_budget_inr,
    p_notes, 'new_enquiry', v_uid
  )
  RETURNING id INTO v_enquiry_id;

  INSERT INTO public.crm_interior_status_history (enquiry_id, from_status, to_status, reason, actor_id)
  VALUES (v_enquiry_id, NULL, 'new_enquiry', 'Converted from property lead', v_uid);

  RETURN pg_catalog.jsonb_build_object(
    'customer_id', v_customer_id,
    'enquiry_id', v_enquiry_id,
    'source_lead_id', v_lead.id
  );
END;
$$;

-- RPC: Initiate Interior Project with 12 mandatory/standard stages
CREATE OR REPLACE FUNCTION public.initiate_interior_project_phase8(
  p_enquiry_id UUID,
  p_approved_quotation_id UUID DEFAULT NULL,
  p_project_manager_id UUID DEFAULT NULL,
  p_start_date DATE DEFAULT CURRENT_DATE,
  p_expected_completion_date DATE DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_enq public.crm_interior_enquiries%ROWTYPE;
  v_budget NUMERIC(14,2) := 0;
  v_proj_id UUID;
BEGIN
  IF v_uid IS NULL OR NOT public.is_crm_manager_or_admin(v_uid) THEN
    RAISE EXCEPTION 'Access denied: manager or admin privileges required to initiate project';
  END IF;

  SELECT * INTO v_enq FROM public.crm_interior_enquiries WHERE id = p_enquiry_id;
  IF v_enq.id IS NULL THEN
    RAISE EXCEPTION 'Interior enquiry not found';
  END IF;

  IF p_approved_quotation_id IS NOT NULL THEN
    SELECT total_amount_inr INTO v_budget
    FROM public.crm_interior_quotations
    WHERE id = p_approved_quotation_id AND status = 'approved';
  ELSE
    v_budget := COALESCE(v_enq.budget_inr, 0);
  END IF;

  INSERT INTO public.crm_interior_projects (
    enquiry_id, customer_id, approved_quotation_id, project_manager_id,
    start_date, expected_completion_date, project_budget_inr, created_by
  ) VALUES (
    v_enq.id, v_enq.customer_id, p_approved_quotation_id, COALESCE(p_project_manager_id, v_uid),
    p_start_date, p_expected_completion_date, COALESCE(v_budget, 0), v_uid
  )
  RETURNING id INTO v_proj_id;

  INSERT INTO public.crm_interior_milestones (interior_project_id, stage_order, stage_key, stage_name, is_mandatory)
  VALUES
    (v_proj_id, 1, 'contract_and_advance', 'Contract and Advance', true),
    (v_proj_id, 2, 'site_measurement', 'Site Measurement', true),
    (v_proj_id, 3, 'design_finalisation', 'Design Finalisation', true),
    (v_proj_id, 4, 'material_selection', 'Material Selection', true),
    (v_proj_id, 5, 'procurement', 'Procurement', true),
    (v_proj_id, 6, 'civil_and_electrical', 'Civil and Electrical Preparation', true),
    (v_proj_id, 7, 'carpentry', 'Carpentry', true),
    (v_proj_id, 8, 'modular_installation', 'Modular Installation', true),
    (v_proj_id, 9, 'painting_and_finishing', 'Painting and Finishing', true),
    (v_proj_id, 10, 'lighting_and_accessories', 'Lighting and Accessories', true),
    (v_proj_id, 11, 'quality_inspection', 'Quality Inspection', true),
    (v_proj_id, 12, 'customer_handover', 'Customer Handover', true);

  UPDATE public.crm_interior_enquiries SET status = 'project_initiated', updated_at = pg_catalog.now() WHERE id = v_enq.id;
  INSERT INTO public.crm_interior_status_history (enquiry_id, from_status, to_status, reason, actor_id)
  VALUES (v_enq.id, v_enq.status, 'project_initiated', 'Interior execution project initiated', v_uid);

  RETURN v_proj_id;
END;
$$;

REVOKE ALL ON FUNCTION public.convert_lead_to_interior_enquiry_phase8(UUID, TEXT, NUMERIC, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.convert_lead_to_interior_enquiry_phase8(UUID, TEXT, NUMERIC, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.initiate_interior_project_phase8(UUID, UUID, UUID, DATE, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.initiate_interior_project_phase8(UUID, UUID, UUID, DATE, DATE) TO authenticated;

NOTIFY pgrst, 'reload schema';
