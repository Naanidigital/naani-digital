// Pure Phase 8 Engine: Interior Design CRM Calculations, Quotation Math, & Dashboard Metrics
// Keeps interior revenue strictly separate from Phase 6 real-estate sales revenue.

export interface QuotationLineInput {
  quantity: number;
  unit_price_inr: number;
  labour_cost_inr: number;
  additional_charges_inr: number;
  discount_inr: number;
}

export interface QuotationTotals {
  materialCostInr: number;
  labourCostInr: number;
  additionalChargesInr: number;
  discountInr: number;
  subtotalBeforeTaxInr: number;
  taxRatePct: number;
  taxAmountInr: number;
  totalAmountInr: number;
}

export function computeQuotationLineTotal(line: QuotationLineInput): number {
  const mat = Math.max(0, Number(line.quantity || 0)) * Math.max(0, Number(line.unit_price_inr || 0));
  const lab = Math.max(0, Number(line.labour_cost_inr || 0));
  const add = Math.max(0, Number(line.additional_charges_inr || 0));
  const disc = Math.max(0, Number(line.discount_inr || 0));
  return Math.max(0, Math.round((mat + lab + add - disc) * 100) / 100);
}

export function computeQuotationTotals(
  items: QuotationLineInput[],
  taxRatePct: number
): QuotationTotals {
  let materialCostInr = 0;
  let labourCostInr = 0;
  let additionalChargesInr = 0;
  let discountInr = 0;

  for (const item of items) {
    materialCostInr += Math.max(0, Number(item.quantity || 0)) * Math.max(0, Number(item.unit_price_inr || 0));
    labourCostInr += Math.max(0, Number(item.labour_cost_inr || 0));
    additionalChargesInr += Math.max(0, Number(item.additional_charges_inr || 0));
    discountInr += Math.max(0, Number(item.discount_inr || 0));
  }

  const subtotalBeforeTaxInr = Math.max(
    0,
    materialCostInr + labourCostInr + additionalChargesInr - discountInr
  );
  const safeTaxRate = Math.max(0, Number(taxRatePct || 0));
  const taxAmountInr = Math.round(subtotalBeforeTaxInr * (safeTaxRate / 100) * 100) / 100;
  const totalAmountInr = Math.round((subtotalBeforeTaxInr + taxAmountInr) * 100) / 100;

  return {
    materialCostInr: Math.round(materialCostInr * 100) / 100,
    labourCostInr: Math.round(labourCostInr * 100) / 100,
    additionalChargesInr: Math.round(additionalChargesInr * 100) / 100,
    discountInr: Math.round(discountInr * 100) / 100,
    subtotalBeforeTaxInr: Math.round(subtotalBeforeTaxInr * 100) / 100,
    taxRatePct: safeTaxRate,
    taxAmountInr,
    totalAmountInr,
  };
}

export function computePaymentSummary(
  payments: Array<{ amount_due_inr: number; amount_received_inr: number }>
) {
  let totalDueInr = 0;
  let totalReceivedInr = 0;
  for (const p of payments) {
    totalDueInr += Math.max(0, Number(p.amount_due_inr || 0));
    totalReceivedInr += Math.max(0, Number(p.amount_received_inr || 0));
  }
  const outstandingInr = Math.max(0, Math.round((totalDueInr - totalReceivedInr) * 100) / 100);
  return {
    totalDueInr: Math.round(totalDueInr * 100) / 100,
    totalReceivedInr: Math.round(totalReceivedInr * 100) / 100,
    outstandingInr,
  };
}

export interface InteriorDashboardMetrics {
  totalEnquiries: number;
  newEnquiries: number;
  qualifiedEnquiries: number;
  measurementsPending: number;
  quotationsInProgress: number;
  quotationsSent: number;
  approvedQuotations: number;
  activeProjects: number;
  delayedProjects: number;
  completedProjects: number;
  totalQuotationValueInr: number;
  confirmedProjectValueInr: number;
  amountReceivedInr: number;
  outstandingPaymentsInr: number;
  projectProfitabilityPct: number | null;
}

export function computeInteriorDashboardMetrics(input: {
  enquiries: Array<{ status: string }>;
  measurements: Array<{ status: string }>;
  quotations: Array<{ status: string; total_amount_inr: number }>;
  projects: Array<{ status: string; project_budget_inr: number }>;
  procurement: Array<{ actual_cost_inr?: number | null }>;
  payments: Array<{ amount_due_inr: number; amount_received_inr: number }>;
}): InteriorDashboardMetrics {
  const qualifiedSet = new Set([
    "requirement_collection",
    "site_measurement_pending",
    "site_measurement_completed",
    "design_consultation",
    "quotation_preparation",
    "quotation_sent",
    "negotiation",
    "approved",
    "project_initiated",
  ]);

  const paySummary = computePaymentSummary(input.payments);
  const actualCost = input.procurement.reduce(
    (sum, p) => sum + (p.actual_cost_inr ? Math.max(0, Number(p.actual_cost_inr)) : 0),
    0
  );

  const projectProfitabilityPct =
    paySummary.totalReceivedInr > 0 && actualCost > 0
      ? Math.round(((paySummary.totalReceivedInr - actualCost) / paySummary.totalReceivedInr) * 1000) / 10
      : null;

  return {
    totalEnquiries: input.enquiries.length,
    newEnquiries: input.enquiries.filter((e) => e.status === "new_enquiry").length,
    qualifiedEnquiries: input.enquiries.filter((e) => qualifiedSet.has(e.status)).length,
    measurementsPending: input.measurements.filter((m) =>
      ["pending", "scheduled", "confirmed"].includes(m.status)
    ).length,
    quotationsInProgress: input.quotations.filter((q) => q.status === "draft").length,
    quotationsSent: input.quotations.filter((q) => q.status === "sent").length,
    approvedQuotations: input.quotations.filter((q) => q.status === "approved").length,
    activeProjects: input.projects.filter((p) => p.status === "active").length,
    delayedProjects: input.projects.filter((p) => p.status === "delayed").length,
    completedProjects: input.projects.filter((p) => p.status === "completed").length,
    totalQuotationValueInr: input.quotations.reduce(
      (s, q) => s + Math.max(0, Number(q.total_amount_inr || 0)),
      0
    ),
    confirmedProjectValueInr: input.projects.reduce(
      (s, p) => s + Math.max(0, Number(p.project_budget_inr || 0)),
      0
    ),
    amountReceivedInr: paySummary.totalReceivedInr,
    outstandingPaymentsInr: paySummary.outstandingInr,
    projectProfitabilityPct,
  };
}
