// Pure Phase 9 Engine: Bookings, Brokerage, Consultant Commissions, Refunds & Unified Finance Metrics
// Strictly separates Booking Value, Customer Collections, Brokerage Receivables/Collected,
// Consultant Commissions (Estimated/Approved/Payable/Paid), Interior Contracts/Collections, and Refunds.

export function computeBrokerageAmount(input: {
  agreementType: "pct_agreement" | "pct_eligible_base" | "fixed" | "manual_adjusted";
  brokeragePct?: number | null;
  fixedBrokerageInr?: number | null;
  commissionBaseInr?: number | null;
}): number {
  if (input.agreementType === "fixed" || input.agreementType === "manual_adjusted") {
    return Math.max(0, Math.round(Number(input.fixedBrokerageInr || 0) * 100) / 100);
  }
  const base = Math.max(0, Number(input.commissionBaseInr || 0));
  const pct = Math.max(0, Number(input.brokeragePct || 0));
  return Math.round(base * (pct / 100) * 100) / 100;
}

export function computeConsultantCommission(input: {
  model: "fixed_per_booking" | "pct_booking_value" | "pct_brokerage_received" | "custom_approved";
  commissionPct?: number | null;
  fixedCommissionInr?: number | null;
  dealValueInr?: number | null;
  brokerageReceivedInr?: number | null;
  deductionsInr?: number | null;
}) {
  let gross = 0;
  if (input.model === "fixed_per_booking" || input.model === "custom_approved") {
    gross = Math.max(0, Number(input.fixedCommissionInr || 0));
  } else if (input.model === "pct_booking_value") {
    gross = Math.max(0, Number(input.dealValueInr || 0)) * (Math.max(0, Number(input.commissionPct || 0)) / 100);
  } else {
    gross = Math.max(0, Number(input.brokerageReceivedInr || 0)) * (Math.max(0, Number(input.commissionPct || 0)) / 100);
  }
  const deductions = Math.max(0, Number(input.deductionsInr || 0));
  const net = Math.max(0, gross - deductions);
  return {
    grossCommissionInr: Math.round(gross * 100) / 100,
    deductionsInr: Math.round(deductions * 100) / 100,
    netCommissionInr: Math.round(net * 100) / 100,
  };
}

export interface FinanceDashboardMetrics {
  totalBookings: number;
  confirmedBookings: number;
  cancelledBookings: number;
  totalBookingValueInr: number;
  customerCollectionsInr: number;
  customerOutstandingInr: number;
  brokerageReceivableInr: number;
  brokerageCollectedInr: number;
  brokerageOutstandingInr: number;
  commissionEstimatedInr: number;
  commissionApprovedInr: number;
  commissionPayableInr: number;
  commissionPaidInr: number;
  interiorContractValueInr: number;
  interiorCollectionsInr: number;
  interiorOutstandingInr: number;
  refundsIssuedInr: number;
  netOperatingContributionInr: number | null;
}

export function computeFinanceDashboardMetrics(input: {
  bookings: Array<{ status: string; final_booking_value_inr: number }>;
  customerPayments: Array<{ status: string; amount_due_inr: number; amount_received_inr: number; is_verified: boolean }>;
  brokerage: Array<{ status: string; expected_brokerage_inr: number; actual_received_inr: number }>;
  commissions: Array<{ lifecycle_stage: string; net_commission_inr: number }>;
  interiorProjects: Array<{ status: string; project_budget_inr: number }>;
  interiorPayments: Array<{ amount_due_inr: number; amount_received_inr: number }>;
  refunds: Array<{ status: string; refunded_so_far_inr: number }>;
}): FinanceDashboardMetrics {
  const confirmedStatuses = new Set([
    "booking_confirmed",
    "agreement_pending",
    "agreement_completed",
    "registration_pending",
    "registered",
  ]);
  const cancelledStatuses = new Set(["cancelled", "refunded"]);

  const activeBookings = input.bookings.filter((b) => !cancelledStatuses.has(b.status));
  const totalBookingValueInr = activeBookings.reduce((s, b) => s + Number(b.final_booking_value_inr || 0), 0);

  const validPayments = input.customerPayments.filter((p) => p.status !== "cancelled" && p.status !== "waived");
  const customerDue = validPayments.reduce((s, p) => s + Number(p.amount_due_inr || 0), 0);
  const customerCollectionsInr = validPayments
    .filter((p) => p.is_verified)
    .reduce((s, p) => s + Number(p.amount_received_inr || 0), 0);

  const activeBrokerage = input.brokerage.filter((b) => b.status !== "cancelled");
  const brokerageReceivableInr = activeBrokerage.reduce((s, b) => s + Number(b.expected_brokerage_inr || 0), 0);
  const brokerageCollectedInr = activeBrokerage.reduce((s, b) => s + Number(b.actual_received_inr || 0), 0);

  const commByStage = (stages: string[]) =>
    input.commissions
      .filter((c) => stages.includes(c.lifecycle_stage))
      .reduce((s, c) => s + Number(c.net_commission_inr || 0), 0);

  const interiorContractValueInr = input.interiorProjects
    .filter((p) => p.status !== "cancelled")
    .reduce((s, p) => s + Number(p.project_budget_inr || 0), 0);
  const interiorDue = input.interiorPayments.reduce((s, p) => s + Number(p.amount_due_inr || 0), 0);
  const interiorCollectionsInr = input.interiorPayments.reduce((s, p) => s + Number(p.amount_received_inr || 0), 0);

  const refundsIssuedInr = input.refunds
    .filter((r) => r.status === "partially_refunded" || r.status === "refunded")
    .reduce((s, r) => s + Number(r.refunded_so_far_inr || 0), 0);

  const commissionPaidInr = commByStage(["payout_completed"]);
  const hasRealCash = brokerageCollectedInr > 0 || interiorCollectionsInr > 0;
  const netOperatingContributionInr = hasRealCash
    ? Math.round((brokerageCollectedInr + interiorCollectionsInr - commissionPaidInr - refundsIssuedInr) * 100) / 100
    : null;

  return {
    totalBookings: input.bookings.length,
    confirmedBookings: input.bookings.filter((b) => confirmedStatuses.has(b.status)).length,
    cancelledBookings: input.bookings.filter((b) => cancelledStatuses.has(b.status)).length,
    totalBookingValueInr,
    customerCollectionsInr,
    customerOutstandingInr: Math.max(0, customerDue - customerCollectionsInr),
    brokerageReceivableInr,
    brokerageCollectedInr,
    brokerageOutstandingInr: Math.max(0, brokerageReceivableInr - brokerageCollectedInr),
    commissionEstimatedInr: commByStage(["estimated", "eligibility_checked"]),
    commissionApprovedInr: commByStage(["approved"]),
    commissionPayableInr: commByStage(["payable", "payout_initiated"]),
    commissionPaidInr,
    interiorContractValueInr,
    interiorCollectionsInr,
    interiorOutstandingInr: Math.max(0, interiorDue - interiorCollectionsInr),
    refundsIssuedInr,
    netOperatingContributionInr,
  };
}
