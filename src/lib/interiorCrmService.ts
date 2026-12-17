import { crmSupabase } from "@/integrations/supabase/crmClient";
import type { Database } from "@/integrations/supabase/types";

export type InteriorEnquiryRow = Database["public"]["Tables"]["crm_interior_enquiries"]["Row"];
export type InteriorCustomerRow = Database["public"]["Tables"]["crm_customers"]["Row"];
export type InteriorMeasurementRow = Database["public"]["Tables"]["crm_interior_measurements"]["Row"];
export type InteriorQuotationRow = Database["public"]["Tables"]["crm_interior_quotations"]["Row"];
export type InteriorProposalRow = Database["public"]["Tables"]["crm_interior_design_proposals"]["Row"];
export type InteriorProjectRow = Database["public"]["Tables"]["crm_interior_projects"]["Row"];
export type InteriorMilestoneRow = Database["public"]["Tables"]["crm_interior_milestones"]["Row"];
export type InteriorProcurementRow = Database["public"]["Tables"]["crm_interior_procurement"]["Row"];
export type InteriorPaymentRow = Database["public"]["Tables"]["crm_interior_payments"]["Row"];

export interface InteriorDataset {
  customers: InteriorCustomerRow[];
  enquiries: InteriorEnquiryRow[];
  measurements: InteriorMeasurementRow[];
  quotations: InteriorQuotationRow[];
  proposals: InteriorProposalRow[];
  projects: InteriorProjectRow[];
  milestones: InteriorMilestoneRow[];
  procurement: InteriorProcurementRow[];
  payments: InteriorPaymentRow[];
}

export const fetchInteriorDataset = async (): Promise<InteriorDataset> => {
  const [c, e, m, q, pr, pj, ms, pc, py] = await Promise.all([
    crmSupabase.from("crm_customers").select("*").order("created_at", { ascending: false }),
    crmSupabase.from("crm_interior_enquiries").select("*").order("created_at", { ascending: false }),
    crmSupabase.from("crm_interior_measurements").select("*").order("scheduled_date", { ascending: false }),
    crmSupabase.from("crm_interior_quotations").select("*").order("created_at", { ascending: false }),
    crmSupabase.from("crm_interior_design_proposals").select("*").order("created_at", { ascending: false }),
    crmSupabase.from("crm_interior_projects").select("*").order("created_at", { ascending: false }),
    crmSupabase.from("crm_interior_milestones").select("*").order("stage_order", { ascending: true }),
    crmSupabase.from("crm_interior_procurement").select("*").order("created_at", { ascending: false }),
    crmSupabase.from("crm_interior_payments").select("*").order("created_at", { ascending: false }),
  ]);

  if (c.error) throw c.error;
  if (e.error) throw e.error;
  if (m.error) throw m.error;
  if (q.error) throw q.error;
  if (pr.error) throw pr.error;
  if (pj.error) throw pj.error;
  if (ms.error) throw ms.error;
  if (pc.error) throw pc.error;
  if (py.error) throw py.error;

  return {
    customers: c.data ?? [],
    enquiries: e.data ?? [],
    measurements: m.data ?? [],
    quotations: q.data ?? [],
    proposals: pr.data ?? [],
    projects: pj.data ?? [],
    milestones: ms.data ?? [],
    procurement: pc.data ?? [],
    payments: py.data ?? [],
  };
};

export const convertLeadToInteriorEnquiry = async (
  leadId: string,
  preferredStyle = "modern",
  budgetInr?: number,
  notes?: string
) => {
  const { data, error } = await crmSupabase.rpc("convert_lead_to_interior_enquiry_phase8", {
    p_lead_id: leadId,
    p_preferred_style: preferredStyle,
    p_budget_inr: budgetInr ?? null,
    p_notes: notes ?? null,
  });
  if (error) throw error;
  return data as { customer_id: string; enquiry_id: string; source_lead_id: string };
};

export const initiateInteriorProject = async (
  enquiryId: string,
  approvedQuotationId?: string,
  expectedCompletionDate?: string
) => {
  const { data, error } = await crmSupabase.rpc("initiate_interior_project_phase8", {
    p_enquiry_id: enquiryId,
    p_approved_quotation_id: approvedQuotationId ?? null,
    p_expected_completion_date: expectedCompletionDate ?? null,
  });
  if (error) throw error;
  return data as string;
};
