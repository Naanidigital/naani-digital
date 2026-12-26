import type {
  CrmLeadRequirement,
  CrmProjectCatalogItem,
  MatchCriterionEvaluation,
  PropertyMatchResult,
  PropertyMatchTier,
} from "@/types/crm";

export const formatInrCompact = (amount: number | null | undefined): string => {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return "—";
  if (amount >= 10000000) {
    const cr = amount / 10000000;
    return `₹${Number.isInteger(cr) ? cr.toFixed(0) : cr.toFixed(2).replace(/\.?0+$/, "")} Cr`;
  }
  if (amount >= 100000) {
    const l = amount / 100000;
    return `₹${Number.isInteger(l) ? l.toFixed(0) : l.toFixed(1).replace(/\.0$/, "")} L`;
  }
  return `₹${amount.toLocaleString("en-IN")}`;
};

export const formatBudgetRange = (
  minInr: number | null | undefined,
  maxInr: number | null | undefined
): string => {
  if (minInr != null && maxInr != null) {
    return `${formatInrCompact(minInr)} – ${formatInrCompact(maxInr)}`;
  }
  if (minInr != null) return `${formatInrCompact(minInr)}+`;
  if (maxInr != null) return `Up to ${formatInrCompact(maxInr)}`;
  return "—";
};

export const formatSizeRange = (
  minSqft: number | null | undefined,
  maxSqft: number | null | undefined
): string => {
  if (minSqft != null && maxSqft != null) {
    return `${minSqft.toLocaleString("en-IN")} – ${maxSqft.toLocaleString("en-IN")} sq.ft`;
  }
  if (minSqft != null) return `${minSqft.toLocaleString("en-IN")}+ sq.ft`;
  if (maxSqft != null) return `Up to ${maxSqft.toLocaleString("en-IN")} sq.ft`;
  return "—";
};

const normalizeToken = (val: string | null | undefined): string =>
  (val || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");

export const extractProjectBhks = (project: CrmProjectCatalogItem): number[] => {
  if (Array.isArray(project.bhk_list) && project.bhk_list.length > 0) {
    return Array.from(
      new Set(project.bhk_list.filter((n) => Number.isFinite(n) && n > 0 && n <= 12))
    ).sort((a, b) => a - b);
  }
  const config = project.configuration || "";
  const match = config.match(/([\d.,&\s/]+)\s*bhk/i);
  if (!match) return [];
  const nums = match[1]
    .split(/[,&\s/]+/)
    .map((part) => Number.parseFloat(part.trim()))
    .filter((n) => Number.isFinite(n) && n > 0 && n <= 12);
  return Array.from(new Set(nums)).sort((a, b) => a - b);
};

export const extractProjectSqftRange = (
  project: CrmProjectCatalogItem
): { min: number; max: number } | null => {
  const text = project.configuration || "";
  const rangeMatch = text.match(/\b(\d{3,5})\s*(?:-|to|–)\s*(\d{3,5})\s*(?:sq\.?\s*ft|sqft)\b/i);
  if (rangeMatch) {
    const a = Number.parseInt(rangeMatch[1], 10);
    const b = Number.parseInt(rangeMatch[2], 10);
    if (Number.isFinite(a) && Number.isFinite(b) && a > 0 && b >= a) {
      return { min: a, max: b };
    }
  }
  const singleMatch = text.match(/\b(\d{3,5})\s*(?:sq\.?\s*ft|sqft)\b/i);
  if (singleMatch) {
    const a = Number.parseInt(singleMatch[1], 10);
    if (Number.isFinite(a) && a > 0) return { min: a, max: a };
  }
  return null;
};

const evaluateBudget = (
  req: CrmLeadRequirement,
  proj: CrmProjectCatalogItem
): MatchCriterionEvaluation => {
  const leadMin = req.budget_min_inr;
  const leadMax = req.budget_max_inr;
  const projMin = proj.min_price_inr;
  const projMax = proj.max_price_inr;

  if (leadMin == null && leadMax == null) {
    return { key: "budget", label: "Budget", status: "unknown", reason: "Buyer budget not specified" };
  }
  if (projMin == null && projMax == null) {
    return {
      key: "budget",
      label: "Budget",
      status: "unknown",
      reason: proj.price_range
        ? `Project total INR range missing (display: ${proj.price_range})`
        : "Project price range not specified in DB",
    };
  }

  const pLow = projMin ?? projMax!;
  const pHigh = projMax ?? projMin!;
  const lLow = leadMin ?? 0;
  const lHigh = leadMax ?? Number.MAX_SAFE_INTEGER;

  if (pLow <= lHigh && pHigh >= lLow) {
    return {
      key: "budget",
      label: "Budget",
      status: "match",
      reason: `Project ${formatBudgetRange(projMin, projMax)} fits buyer ${formatBudgetRange(leadMin, leadMax)}`,
    };
  }

  const stretchLow = Math.round(lLow * 0.85);
  const stretchHigh = leadMax != null ? Math.round(leadMax * 1.15) : Number.MAX_SAFE_INTEGER;
  if (pLow <= stretchHigh && pHigh >= stretchLow) {
    return {
      key: "budget",
      label: "Budget",
      status: "partial",
      reason: `Project ${formatBudgetRange(projMin, projMax)} is within 15% of buyer budget`,
    };
  }

  return {
    key: "budget",
    label: "Budget",
    status: "mismatch",
    reason: `Project ${formatBudgetRange(projMin, projMax)} falls outside ${formatBudgetRange(leadMin, leadMax)}`,
  };
};

const evaluateLocation = (
  req: CrmLeadRequirement,
  proj: CrmProjectCatalogItem
): MatchCriterionEvaluation => {
  const prefs = (req.preferred_locations || []).map((l) => l.trim()).filter(Boolean);
  if (prefs.length === 0) {
    return { key: "location", label: "Location", status: "unknown", reason: "No preferred locations set" };
  }
  const projLoc = (proj.location || "").trim();
  const projCity = (proj.city || "").trim();
  if (!projLoc && !projCity) {
    return { key: "location", label: "Location", status: "unknown", reason: "Project location not specified in DB" };
  }

  const locLower = projLoc.toLowerCase();
  const cityLower = projCity.toLowerCase();
  const exactMicro = prefs.find(
    (p) => locLower && (locLower.includes(p.toLowerCase()) || p.toLowerCase().includes(locLower))
  );
  if (exactMicro) {
    return {
      key: "location",
      label: "Location",
      status: "match",
      reason: `Location "${projLoc}" matches preference "${exactMicro}"`,
    };
  }

  const cityMatch = prefs.find(
    (p) => cityLower && (cityLower.includes(p.toLowerCase()) || p.toLowerCase().includes(cityLower))
  );
  if (cityMatch) {
    return {
      key: "location",
      label: "Location",
      status: "partial",
      reason: `City "${projCity}" matches, though micro-location is "${projLoc || "unspecified"}"`,
    };
  }

  return {
    key: "location",
    label: "Location",
    status: "mismatch",
    reason: `"${[projLoc, projCity].filter(Boolean).join(", ")}" not in [${prefs.join(", ")}]`,
  };
};

const evaluatePropertyType = (
  req: CrmLeadRequirement,
  proj: CrmProjectCatalogItem
): MatchCriterionEvaluation => {
  if (!req.property_type) {
    return { key: "property_type", label: "Property Type", status: "unknown", reason: "Buyer property type not specified" };
  }
  if (!proj.property_type) {
    return { key: "property_type", label: "Property Type", status: "unknown", reason: "Project property type missing in DB" };
  }
  const reqNorm = normalizeToken(req.property_type);
  const projNorm = normalizeToken(proj.property_type);
  if (
    projNorm === reqNorm ||
    ((reqNorm === "apartment" || reqNorm === "flat") &&
      (projNorm.includes("apartment") || projNorm.includes("flat"))) ||
    (reqNorm === "villa" && projNorm.includes("villa")) ||
    ((reqNorm === "plot" || reqNorm === "open_plot") &&
      (projNorm.includes("plot") || projNorm.includes("land"))) ||
    (reqNorm === "independent_house" && (projNorm.includes("house") || projNorm.includes("duplex"))) ||
    (reqNorm === "commercial" && projNorm.includes("commercial"))
  ) {
    return {
      key: "property_type",
      label: "Property Type",
      status: "match",
      reason: `Matches ${proj.property_type}`,
    };
  }
  return {
    key: "property_type",
    label: "Property Type",
    status: "mismatch",
    reason: `Project is ${proj.property_type}, buyer prefers ${req.property_type.replace(/_/g, " ")}`,
  };
};

const evaluateBhk = (
  req: CrmLeadRequirement,
  proj: CrmProjectCatalogItem
): MatchCriterionEvaluation => {
  const reqBhks = req.bhk_configs || [];
  if (reqBhks.length === 0) {
    return { key: "bhk", label: "BHK", status: "unknown", reason: "Buyer BHK not specified" };
  }
  const projBhks = extractProjectBhks(proj);
  if (projBhks.length === 0) {
    return { key: "bhk", label: "BHK", status: "unknown", reason: "Project BHK data missing in DB" };
  }
  const matched = reqBhks.filter((b) => projBhks.includes(b));
  if (matched.length > 0) {
    return {
      key: "bhk",
      label: "BHK",
      status: "match",
      reason: `Offers ${matched.join(", ")} BHK (project has ${projBhks.join(", ")} BHK)`,
    };
  }
  const adjacent = reqBhks.some((rb) => projBhks.some((pb) => Math.abs(pb - rb) === 1));
  if (adjacent) {
    return {
      key: "bhk",
      label: "BHK",
      status: "partial",
      reason: `Project has ${projBhks.join(", ")} BHK (adjacent to requested ${reqBhks.join(", ")} BHK)`,
    };
  }
  return {
    key: "bhk",
    label: "BHK",
    status: "mismatch",
    reason: `Project has ${projBhks.join(", ")} BHK; buyer requested ${reqBhks.join(", ")} BHK`,
  };
};

const evaluateSize = (
  req: CrmLeadRequirement,
  proj: CrmProjectCatalogItem
): MatchCriterionEvaluation => {
  if (req.size_min_sqft == null && req.size_max_sqft == null) {
    return { key: "size", label: "Size", status: "unknown", reason: "Buyer size preference not specified" };
  }
  const projSqft = extractProjectSqftRange(proj);
  if (!projSqft) {
    return {
      key: "size",
      label: "Size",
      status: "unknown",
      reason: "Project area sq.ft data missing in DB",
    };
  }
  const lMin = req.size_min_sqft ?? 0;
  const lMax = req.size_max_sqft ?? Number.MAX_SAFE_INTEGER;
  if (projSqft.min <= lMax && projSqft.max >= lMin) {
    return {
      key: "size",
      label: "Size",
      status: "match",
      reason: `Unit size ${projSqft.min}–${projSqft.max} sq.ft fits ${formatSizeRange(req.size_min_sqft, req.size_max_sqft)}`,
    };
  }
  if (
    projSqft.min <= Math.round(lMax * 1.15) &&
    projSqft.max >= Math.round(lMin * 0.85)
  ) {
    return {
      key: "size",
      label: "Size",
      status: "partial",
      reason: `Unit size ${projSqft.min}–${projSqft.max} sq.ft is within 15% of buyer preference`,
    };
  }
  return {
    key: "size",
    label: "Size",
    status: "mismatch",
    reason: `Unit size ${projSqft.min}–${projSqft.max} sq.ft outside ${formatSizeRange(req.size_min_sqft, req.size_max_sqft)}`,
  };
};

const monthsUntilPossession = (possession: string | null, ref: Date): number | null => {
  if (!possession) return null;
  const iso = possession.trim().match(/^(\d{4})-(\d{2})(?:-(\d{2}))?/);
  if (!iso) return null;
  const year = Number.parseInt(iso[1], 10);
  const month = Number.parseInt(iso[2], 10) - 1;
  const day = iso[3] ? Number.parseInt(iso[3], 10) : 1;
  const target = new Date(Date.UTC(year, month, day));
  if (Number.isNaN(target.getTime())) return null;
  return (target.getTime() - ref.getTime()) / (1000 * 60 * 60 * 24 * 30.4375);
};

const evaluatePossession = (
  req: CrmLeadRequirement,
  proj: CrmProjectCatalogItem,
  referenceDate: Date
): MatchCriterionEvaluation => {
  const target = req.possession_requirement;
  if (!target || target === "any") {
    return { key: "possession", label: "Possession", status: "unknown", reason: "No strict possession requirement" };
  }

  const statusText = (proj.status || "").toLowerCase();
  const monthsLeft = monthsUntilPossession(proj.possession, referenceDate);

  if (monthsLeft === null && !statusText) {
    return { key: "possession", label: "Possession", status: "unknown", reason: "Project possession date & status missing in DB" };
  }

  if (target === "ready_to_move") {
    if (statusText.includes("ready") || (monthsLeft !== null && monthsLeft <= 1)) {
      return { key: "possession", label: "Possession", status: "match", reason: `Ready to move (${proj.possession || proj.status})` };
    }
    if (monthsLeft !== null && monthsLeft <= 6) {
      return { key: "possession", label: "Possession", status: "partial", reason: `Nearing completion (${proj.possession})` };
    }
    return monthsLeft === null && !statusText.includes("under") && !statusText.includes("launch")
      ? { key: "possession", label: "Possession", status: "unknown", reason: "Unclear completion date in DB" }
      : { key: "possession", label: "Possession", status: "mismatch", reason: `Expected ${proj.possession || proj.status}, buyer wants Ready to Move` };
  }

  if (target === "new_launch") {
    if (statusText.includes("launch")) {
      return { key: "possession", label: "Possession", status: "match", reason: `Project status is ${proj.status}` };
    }
    return { key: "possession", label: "Possession", status: "mismatch", reason: `Project status is ${proj.status || proj.possession || "unspecified"}` };
  }

  if (monthsLeft === null) {
    return {
      key: "possession",
      label: "Possession",
      status: "unknown",
      reason: `Project status "${proj.status}" lacks a specific handover date`,
    };
  }

  const targetMaxMonths =
    target === "within_6_months" ? 6 : target === "within_1_year" ? 12 : target === "1_to_2_years" ? 24 : 60;
  const targetMinMonths = target === "2_plus_years" ? 18 : -120;

  if (monthsLeft >= targetMinMonths && monthsLeft <= targetMaxMonths) {
    return {
      key: "possession",
      label: "Possession",
      status: "match",
      reason: `Possession ${proj.possession} fits target (${target.replace(/_/g, " ")})`,
    };
  }

  if (monthsLeft <= targetMaxMonths + 6 && monthsLeft >= targetMinMonths - 6) {
    return {
      key: "possession",
      label: "Possession",
      status: "partial",
      reason: `Possession ${proj.possession} is within 6 months of target`,
    };
  }

  return {
    key: "possession",
    label: "Possession",
    status: "mismatch",
    reason: `Possession ${proj.possession} outside ${target.replace(/_/g, " ")}`,
  };
};

export const evaluatePropertyMatch = (
  requirement: CrmLeadRequirement,
  project: CrmProjectCatalogItem,
  referenceDate: Date = new Date()
): PropertyMatchResult => {
  const criteria: MatchCriterionEvaluation[] = [
    evaluateBudget(requirement, project),
    evaluateLocation(requirement, project),
    evaluatePropertyType(requirement, project),
    evaluateBhk(requirement, project),
    evaluateSize(requirement, project),
    evaluatePossession(requirement, project, referenceDate),
  ];

  const matchCount = criteria.filter((c) => c.status === "match").length;
  const partialCount = criteria.filter((c) => c.status === "partial").length;
  const mismatchCount = criteria.filter((c) => c.status === "mismatch").length;
  const unknownCount = criteria.filter((c) => c.status === "unknown").length;
  const evaluatedCount = matchCount + partialCount + mismatchCount;

  let tier: PropertyMatchTier;
  if (evaluatedCount === 0 || (matchCount === 0 && partialCount === 0) || mismatchCount >= 2) {
    tier = "not_a_match";
  } else if (mismatchCount === 0 && matchCount >= 2 && matchCount >= partialCount) {
    tier = "strong";
  } else {
    tier = "partial";
  }

  const tierLabel =
    tier === "strong" ? "Strong Match" : tier === "partial" ? "Partial Match" : "Not a Match";

  const isUnverifiedDraft =
    project.publish_status === "draft" ||
    project.verified_inventory_available === false ||
    project.verification_status === "unverified" ||
    project.slug === "prestige-kompally";

  return {
    project,
    tier,
    tierLabel,
    matchCount,
    partialCount,
    mismatchCount,
    unknownCount,
    unverifiedInventory: isUnverifiedDraft,
    inventoryNote: isUnverifiedDraft
      ? "Verification Pending · Third-party advertised specs only (No confirmed inventory)"
      : null,
    criteria,
  };
};

const TIER_RANK: Record<PropertyMatchTier, number> = {
  strong: 1,
  partial: 2,
  not_a_match: 3,
};

export const matchProjectsForRequirement = (
  requirement: CrmLeadRequirement | null,
  projects: CrmProjectCatalogItem[],
  referenceDate: Date = new Date()
): PropertyMatchResult[] => {
  if (!requirement) return [];
  return projects
    .map((p) => evaluatePropertyMatch(requirement, p, referenceDate))
    .sort((a, b) => {
      const t = TIER_RANK[a.tier] - TIER_RANK[b.tier];
      if (t !== 0) return t;
      if (b.matchCount !== a.matchCount) return b.matchCount - a.matchCount;
      if (b.partialCount !== a.partialCount) return b.partialCount - a.partialCount;
      return a.mismatchCount - b.mismatchCount;
    });
};
