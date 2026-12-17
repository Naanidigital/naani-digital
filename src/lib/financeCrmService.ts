import { crmSupabase } from "@/integrations/supabase/crmClient";
import type { Database } from "@/integrations/supabase/types";

export type PropertyBookingRow = Database["public"]["Tables"]["crm_property_bookings"]["Row"];
export type CustomerPaymentRow = Database["public"]["Tables"]["crm_customer_payments"]["Row"];
export type BrokerageReceivableRow = Database["public"]["Tables"]["crm_brokerage_receivables"]["Row"];
export type ConsultantCommissionRow = Database["public"]["Tables"]["crm_consultant_commissions"]["Row"];
export type BookingRefundRow = Database["public"]["Tables"]["crm_booking_refunds"]["Row"];
export type FinancialLedgerRow = Database["public"]["Tables"]["crm_financial_ledger"]["Row"];

export interface FinanceCustomerSummary {
  id: string;
  full_name: string;
  phone: string;
  normalized_phone: string;
  primary_lead_id: string | null;
}

export interface FinanceDataset {
  bookings: PropertyBookingRow[];
  customerPayments: CustomerPaymentRow[];
  brokerage: BrokerageReceivableRow[];
  commissions: ConsultantCommissionRow[];
  refunds: BookingRefundRow[];
  ledger: FinancialLedgerRow[];
  customers: FinanceCustomerSummary[];
  interiorProjects: Array<{ status: string; project_budget_inr: number }>;
  interiorPayments: Array<{ amount_due_inr: number; amount_received_inr: number }>;
}

export const fetchFinanceDataset = async (): Promise<FinanceDataset> => {
  const [b, cp, br, cc, rf, lg, cust, ipj, ipy] = await Promise.all([
    crmSupabase.from("crm_property_bookings").select("*").order("created_at", { ascending: false }),
    crmSupabase.from("crm_customer_payments").select("*").order("created_at", { ascending: false }),
    crmSupabase.from("crm_brokerage_receivables").select("*").order("created_at", { ascending: false }),
    crmSupabase.from("crm_consultant_commissions").select("*").order("created_at", { ascending: false }),
    crmSupabase.from("crm_booking_refunds").select("*").order("created_at", { ascending: false }),
    crmSupabase.from("crm_financial_ledger").select("*").order("created_at", { ascending: false }).limit(200),
    crmSupabase.from("crm_customers").select("id, full_name, phone, normalized_phone, primary_lead_id"),
    crmSupabase.from("crm_interior_projects").select("status, project_budget_inr"),
    crmSupabase.from("crm_interior_payments").select("amount_due_inr, amount_received_inr"),
  ]);

  if (b.error) throw b.error;
  if (cp.error) throw cp.error;
  if (br.error) throw br.error;
  if (cc.error) throw cc.error;
  if (rf.error) throw rf.error;

  return {
    bookings: b.data ?? [],
    customerPayments: cp.data ?? [],
    brokerage: br.data ?? [],
    commissions: cc.data ?? [],
    refunds: rf.data ?? [],
    ledger: lg.data ?? [],
    customers: (cust.data ?? []) as FinanceCustomerSummary[],
    interiorProjects: (ipj.data ?? []).map((p) => ({
      status: p.status,
      project_budget_inr: Number(p.project_budget_inr || 0),
    })),
    interiorPayments: (ipy.data ?? []).map((p) => ({
      amount_due_inr: Number(p.amount_due_inr || 0),
      amount_received_inr: Number(p.amount_received_inr || 0),
    })),
  };
};
