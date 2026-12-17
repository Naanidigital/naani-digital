// Lead Qualification Profile - sessionStorage-backed buyer intent
// Captured once per session, then attached to every Call / WhatsApp / Brochure / Site Visit action.

export const LEAD_API_ENDPOINT =
  "https://script.google.com/macros/s/AKfycby30gkREDd8MHYr_OAHgD9TNq-4sfUZ49b4apFQUn8Ta_9K5x2ugDfAaNeoQi-3OwtWmg/exec";

export const NAANI_PHONE = "+919493943946";
export const NAANI_WA = "919493943946";

export type LookingFor =
  | "2 BHK"
  | "2.5 BHK"
  | "3 BHK"
  | "3.5 BHK"
  | "4 BHK"
  | "Villa"
  | "Plot"
  | "Commercial";

export type BudgetRange =
  | "Under 50 Lakhs"
  | "50 Lakhs - 1 Cr"
  | "1 Cr - 2 Cr"
  | "2 Cr - 3 Cr"
  | "Above 3 Cr";

export type Purpose = "Self Use" | "Investment" | "Rental Income" | "Undecided";

export type Timeline =
  | "Immediately"
  | "Within 3 Months"
  | "Within 6 Months"
  | "Within 1 Year"
  | "Just Exploring";

export const LOOKING_FOR_OPTIONS: LookingFor[] = [
  "2 BHK",
  "2.5 BHK",
  "3 BHK",
  "3.5 BHK",
  "4 BHK",
  "Villa",
  "Plot",
  "Commercial",
];
export const BUDGET_OPTIONS: BudgetRange[] = [
  "Under 50 Lakhs",
  "50 Lakhs - 1 Cr",
  "1 Cr - 2 Cr",
  "2 Cr - 3 Cr",
  "Above 3 Cr",
];
export const PURPOSE_OPTIONS: Purpose[] = [
  "Self Use",
  "Investment",
  "Rental Income",
  "Undecided",
];
export const TIMELINE_OPTIONS: Timeline[] = [
  "Immediately",
  "Within 3 Months",
  "Within 6 Months",
  "Within 1 Year",
  "Just Exploring",
];

export interface LeadProfile {
  name: string;
  phone: string;
  email?: string;
  lookingFor: LookingFor;
  /** @deprecated Retained for backward compatibility; no longer collected in the popup. */
  budget?: BudgetRange;
  /** @deprecated Retained for backward compatibility; no longer collected in the popup. */
  purpose?: Purpose;
  /** @deprecated Retained for backward compatibility; no longer collected in the popup. */
  timeline?: Timeline;
  capturedAt: string;
}

const STORAGE_KEY = "naani_lead_profile_v1";

export const getLeadProfile = (): LeadProfile | null => {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as LeadProfile) : null;
  } catch {
    return null;
  }
};

export const saveLeadProfile = (profile: LeadProfile) => {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
};

export const clearLeadProfile = () => {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
};

// ---------- Page context auto-detection ----------

export interface PageContext {
  propertyName: string;
  projectName: string;
  projectSlug?: string;
  builderName: string;
  location: string;
  propertyType: string;
  pageUrl: string;
  sourcePage: string;
}

const inferProjectSlug = (): string | undefined => {
  if (typeof window === "undefined") return undefined;
  const match = window.location.pathname.match(/^\/(?:projects|property)\/([^/?#]+)/i);
  return match?.[1] || undefined;
};

export const detectPageContext = (overrides: Partial<PageContext> = {}): PageContext => {
  const h1 = document.querySelector("h1")?.textContent?.trim() || "";
  const title = document.title || "";
  const ld = document.querySelector<HTMLScriptElement>('script[type="application/ld+json"]');
  let projectName = "";
  let builderName = "";
  let location = "";
  let propertyType = "";
  if (ld?.textContent) {
    try {
      const data = JSON.parse(ld.textContent);
      const arr = Array.isArray(data) ? data : [data];
      for (const node of arr) {
        if (!projectName && typeof node?.name === "string") projectName = node.name;
        if (!builderName && typeof node?.brand?.name === "string") builderName = node.brand.name;
        if (!builderName && typeof node?.provider?.name === "string") builderName = node.provider.name;
        if (!location && typeof node?.address?.addressLocality === "string") location = node.address.addressLocality;
        if (!propertyType && typeof node?.["@type"] === "string" && /Residence|Apartment|House|Place/i.test(node["@type"]))
          propertyType = node["@type"];
      }
    } catch {
      // ignore
    }
  }
  const propertyName = h1 || title;
  return {
    propertyName,
    projectName: projectName || propertyName,
    projectSlug: inferProjectSlug(),
    builderName,
    location,
    propertyType,
    pageUrl: typeof window !== "undefined" ? window.location.href : "",
    sourcePage: typeof document !== "undefined" ? document.referrer : "",
    ...overrides,
  };
};

// ---------- Rich WhatsApp message ----------

export const buildWhatsAppMessage = (
  profile: LeadProfile | null,
  ctx: PageContext,
  intent?: string
): string => {
  const intentLabel = intent ? intent.toUpperCase() : "";
  const intentHeading = 
    intent === "brochure" ? "Requesting Digital Brochure & Pricing" :
    intent === "sitevisit" ? "Scheduling Site Visit Request" :
    intent === "knowmore" ? "Requesting Project Details & Floor Plans" :
    "Property Inquiry";

  if (!profile) {
    return `Hi Naani Digital, I'm interested in ${ctx.propertyName} (${ctx.location || 'Hyderabad'}). [${intentHeading}] Please share complete details.`;
  }
  const lines = [
    "Hi Naani Digital,",
    "",
    `I would like more information regarding ${ctx.propertyName} [${intentHeading}]:`,
    "",
    `Property: ${ctx.propertyName}`,
    `Project: ${ctx.projectName}`,
    ctx.location ? `Location: ${ctx.location}` : "",
    ctx.propertyType ? `Property Type: ${ctx.propertyType}` : `Property Type: ${profile.lookingFor}`,
    profile.budget ? `Budget Preference: ${profile.budget}` : "",
    "",
    "My Contact Details:",
    `Name: ${profile.name}`,
    `Mobile: ${profile.phone}`,
    profile.email ? `Email: ${profile.email}` : "",
    profile.purpose ? `Purpose: ${profile.purpose}` : "",
    profile.timeline ? `Purchase Timeline: ${profile.timeline}` : "",
    "",
    `Property Page: ${ctx.pageUrl}`,
    "",
    "Please connect with me and share complete details.",
  ].filter(Boolean);
  return lines.join("\n");
};

export const buildWhatsAppUrl = (profile: LeadProfile | null, ctx: PageContext, intent?: string) =>
  `https://wa.me/${NAANI_WA}?text=${encodeURIComponent(buildWhatsAppMessage(profile, ctx, intent))}`;

// ---------- UTM helpers ----------

const getUtmParams = () => {
  if (typeof window === "undefined") return {};
  const sp = new URLSearchParams(window.location.search);
  return {
    utmSource: sp.get("utm_source") || "",
    utmCampaign: sp.get("utm_campaign") || "",
    utmMedium: sp.get("utm_medium") || "",
    utmTerm: sp.get("utm_term") || "",
    utmContent: sp.get("utm_content") || "",
  };
};

// ---------- Google Sheet & CRM Ingestion sync ----------

export interface LeadPayload {
  profile: LeadProfile;
  context: PageContext;
  leadSource: string;
  projectId?: string;
  preferredLocation?: string;
  notes?: string;
  honeypot?: string;
  channel?: "website" | "property_submission";
  idempotencyKey?: string;
}

export interface LeadIngestionResult {
  success: boolean;
  sheetDispatched: boolean;
  crmSynced: boolean;
  leadId?: string;
  action?: string;
  deduplicated?: boolean;
  error?: string;
}

export const getLeadIngestionEndpoint = (): string | null => {
  const explicit = import.meta.env.VITE_LEAD_INGESTION_URL;
  if (explicit && typeof explicit === "string" && explicit.trim()) {
    return explicit.trim();
  }
  const isStaging = import.meta.env.VITE_STAGING_MODE === "true";
  const crmBase = isStaging
    ? (import.meta.env.VITE_CRM_SUPABASE_URL || "")
    : (import.meta.env.VITE_CRM_SUPABASE_URL || "https://lpbdwmpglwdedqdiovqu.supabase.co");
  if (!crmBase) return null;
  return `${crmBase.replace(/\/+$/, "")}/functions/v1/ingest-website-lead`;
};

const createSubmissionIdempotencyKey = (): string => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `web_${crypto.randomUUID()}`;
  }
  return `web_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
};

export const sendLeadToSheet = async (payload: LeadPayload): Promise<LeadIngestionResult> => {
  const now = new Date();
  const utm = getUtmParams();
  const idempotencyKey = payload.idempotencyKey || createSubmissionIdempotencyKey();
  const landingPage = payload.context.pageUrl || (typeof window !== "undefined" ? window.location.href : "");
  const referrer = typeof document !== "undefined" ? document.referrer : "";

  // Preserve exact Google Apps Script contract
  const sheetBody = {
    // Legacy fields (kept for backward compatibility with existing Sheet)
    name: payload.profile.name,
    phone: payload.profile.phone,
    project: payload.context.projectName || payload.context.propertyName,
    page: landingPage,
    // Extended qualification fields
    date: now.toISOString().slice(0, 10),
    time: now.toTimeString().slice(0, 8),
    leadName: payload.profile.name,
    email: payload.profile.email || "",
    propertyName: payload.context.propertyName,
    projectName: payload.context.projectName,
    location: payload.context.location,
    propertyType: payload.context.propertyType || payload.profile.lookingFor,
    lookingFor: payload.profile.lookingFor,
    budgetRange: payload.profile.budget || "",
    purpose: payload.profile.purpose || "",
    timeline: payload.profile.timeline || "",
    pageUrl: landingPage,
    sourcePage: payload.context.sourcePage,
    leadSource: payload.leadSource,
    referrer,
    ...utm,
  };

  const crmEndpoint = getLeadIngestionEndpoint();
  const crmAnonKey = import.meta.env.VITE_CRM_SUPABASE_ANON_KEY || "";

  const crmBody = {
    name: payload.profile.name,
    phone: payload.profile.phone,
    email: payload.profile.email || "",
    lookingFor: payload.profile.lookingFor,
    budget: payload.profile.budget || "",
    preferredLocation: payload.preferredLocation || payload.context.location || "",
    leadSource: payload.leadSource,
    projectName: payload.context.projectName || payload.context.propertyName || "",
    projectSlug: payload.context.projectSlug || inferProjectSlug() || "",
    projectId: payload.projectId || "",
    builderName: payload.context.builderName || "",
    propertyType: payload.context.propertyType || "",
    landingPage,
    sourcePage: payload.context.sourcePage || referrer,
    purpose: payload.profile.purpose || "",
    timeline: payload.profile.timeline || "",
    notes: payload.notes || "",
    honeypot: payload.honeypot || "",
    channel: payload.channel || "website",
    createdAt: payload.profile.capturedAt || now.toISOString(),
    idempotencyKey,
    ...utm,
  };

  // If honeypot is triggered on client, pass only to CRM trap (skip Google Sheet spam)
  const skipSheet = Boolean(payload.honeypot && payload.honeypot.trim());

  const sheetPromise = skipSheet
    ? Promise.resolve(false)
    : fetch(LEAD_API_ENDPOINT, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sheetBody),
      })
        .then(() => true)
        .catch(() => false);

  const crmPromise = !crmEndpoint
    ? Promise.resolve({ ok: false, error: "CRM ingestion endpoint not configured" } as const)
    : fetch(crmEndpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-idempotency-key": idempotencyKey,
          ...(crmAnonKey ? { apikey: crmAnonKey, Authorization: `Bearer ${crmAnonKey}` } : {}),
        },
        body: JSON.stringify(crmBody),
      })
        .then(async (res) => {
          const data = await res.json().catch(() => ({}));
          if (!res.ok || data?.success === false) {
            return {
              ok: false,
              error: data?.error || `CRM ingestion returned HTTP ${res.status}`,
            } as const;
          }
          return {
            ok: true,
            leadId: data?.leadId as string | undefined,
            action: data?.action as string | undefined,
            deduplicated: Boolean(data?.deduplicated),
          } as const;
        })
        .catch((err: unknown) => ({
          ok: false as const,
          error: err instanceof Error ? err.message : "Network error",
        }));

  const [sheetDispatched, crmRes] = await Promise.all([sheetPromise, crmPromise]);

  return {
    success: Boolean(crmRes.ok || sheetDispatched),
    sheetDispatched,
    crmSynced: Boolean(crmRes.ok),
    leadId: crmRes.ok ? crmRes.leadId : undefined,
    action: crmRes.ok ? crmRes.action : undefined,
    deduplicated: crmRes.ok ? crmRes.deduplicated : undefined,
    error: crmRes.ok ? undefined : crmRes.error,
  };
};
