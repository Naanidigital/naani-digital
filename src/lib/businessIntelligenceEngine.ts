// Pure Phase 10 Engine: Unified Business Intelligence, Forecasting, Scorecard & Formula-Safe CSV

export interface ForecastAssumptions {
  new_weight: number;
  contacted_weight: number;
  qualified_weight: number;
  site_visit_weight: number;
  negotiation_weight: number;
  monthly_booking_target: number;
}

export interface ScorecardIndicator {
  key: string;
  label: string;
  numerator: number;
  denominator: number;
  percentage: number | null;
  windowLabel: string;
}

export function computeHealthScorecard(input: {
  totalLeads: number;
  qualifiedLeads: number;
  completedFollowUps: number;
  totalFollowUps: number;
  completedVisits: number;
  totalVisits: number;
  confirmedBookings: number;
  cancelledBookings: number;
  totalBookings: number;
  customerCollectionsInr: number;
  customerDueInr: number;
  brokerageCollectedInr: number;
  brokerageReceivableInr: number;
  completedMilestones: number;
  totalMilestones: number;
  delayedProjects: number;
  totalProjects: number;
  windowLabel?: string;
}): ScorecardIndicator[] {
  const win = input.windowLabel ?? "Selected Period";
  const pct = (num: number, den: number) =>
    den > 0 ? Math.round((num / den) * 1000) / 10 : null;

  return [
    { key: "qualified_pct", label: "Qualified Lead %", numerator: input.qualifiedLeads, denominator: input.totalLeads, percentage: pct(input.qualifiedLeads, input.totalLeads), windowLabel: win },
    { key: "followup_completion", label: "Follow-Up Completion Rate", numerator: input.completedFollowUps, denominator: input.totalFollowUps, percentage: pct(input.completedFollowUps, input.totalFollowUps), windowLabel: win },
    { key: "visit_completion", label: "Site Visit Completion", numerator: input.completedVisits, denominator: input.totalVisits, percentage: pct(input.completedVisits, input.totalVisits), windowLabel: win },
    { key: "lead_to_booking", label: "Lead-to-Booking Conversion", numerator: input.confirmedBookings, denominator: input.totalLeads, percentage: pct(input.confirmedBookings, input.totalLeads), windowLabel: win },
    { key: "booking_cancel_rate", label: "Booking Cancellation Rate", numerator: input.cancelledBookings, denominator: input.totalBookings, percentage: pct(input.cancelledBookings, input.totalBookings), windowLabel: win },
    { key: "customer_collection_eff", label: "Customer Collection Efficiency", numerator: input.customerCollectionsInr, denominator: input.customerDueInr, percentage: pct(input.customerCollectionsInr, input.customerDueInr), windowLabel: win },
    { key: "brokerage_collection_eff", label: "Brokerage Collection Efficiency", numerator: input.brokerageCollectedInr, denominator: input.brokerageReceivableInr, percentage: pct(input.brokerageCollectedInr, input.brokerageReceivableInr), windowLabel: win },
    { key: "interior_milestone_comp", label: "Interior Milestone Completion", numerator: input.completedMilestones, denominator: input.totalMilestones, percentage: pct(input.completedMilestones, input.totalMilestones), windowLabel: win },
    { key: "interior_delay_rate", label: "Interior Project Delay Rate", numerator: input.delayedProjects, denominator: input.totalProjects, percentage: pct(input.delayedProjects, input.totalProjects), windowLabel: win },
  ];
}

export function computeSalesForecast(input: {
  leads: Array<{ status: string; estimated_deal_value_inr?: number | null }>;
  confirmedBookingsCount: number;
  assumptions: ForecastAssumptions;
}) {
  const weights: Record<string, number> = {
    new: input.assumptions.new_weight,
    contacted: input.assumptions.contacted_weight,
    qualified: input.assumptions.qualified_weight,
    site_visit_scheduled: input.assumptions.site_visit_weight,
    site_visit_done: input.assumptions.site_visit_weight,
    site_visit_completed: input.assumptions.site_visit_weight,
    negotiation: input.assumptions.negotiation_weight,
  };

  let weightedExpectedBookings = 0;
  let weightedExpectedValueInr = 0;
  for (const l of input.leads) {
    const w = weights[l.status] ?? 0;
    if (w > 0) {
      weightedExpectedBookings += w;
      weightedExpectedValueInr += w * Number(l.estimated_deal_value_inr || 0);
    }
  }

  const targetGap = Math.max(0, input.assumptions.monthly_booking_target - input.confirmedBookingsCount);
  return {
    actualConfirmedBookings: input.confirmedBookingsCount,
    weightedExpectedBookings: Math.round(weightedExpectedBookings * 10) / 10,
    weightedExpectedValueInr: Math.round(weightedExpectedValueInr),
    monthlyTarget: input.assumptions.monthly_booking_target,
    targetGap,
  };
}

export function escapeCsvFormulaCell(value: string | number | null | undefined): string {
  const raw = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildBiReportCsv(headers: string[], rows: Array<Array<string | number | null | undefined>>): string {
  const lines = [headers.map((h) => escapeCsvFormulaCell(h)).join(",")];
  for (const r of rows) {
    lines.push(r.map((c) => escapeCsvFormulaCell(c)).join(","));
  }
  return lines.join("\n");
}
