// ==============================================================================
// Supabase Edge Function: ingest-website-lead
// Target Backend: Staging (bhwoenqfxbgkbrsmahjt) / Production CRM (lpbdwmpglwdedqdiovqu)
//
// Responsibilities:
// 1. Validate & sanitize public website lead submissions (name, phone, email, etc.)
// 2. Enforce honeypot bot protection and privacy-preserving IP/phone rate limits
// 3. Enforce environment safety guard (blocks public website project hadxpgwzmvxqslcyykyw)
// 4. Normalize Indian/E.164 phone numbers and deduplicate atomically via upsert_crm_lead RPC
// 5. Capture full source attribution (lead_source, project_name/id, landing_page, UTMs, timestamp)
// ==============================================================================

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.48.0";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const RATE_LIMIT_SALT = Deno.env.get("LEAD_RATE_LIMIT_SALT") || SUPABASE_SERVICE_ROLE_KEY.slice(0, 24) || "naani_crm_salt";

const FORBIDDEN_PROJECT_REFS = ["hadxpgwzmvxqslcyykyw"];
const ALLOWED_PROJECT_REFS = ["bhwoenqfxbgkbrsmahjt", "lpbdwmpglwdedqdiovqu"];

const MAX_BODY_BYTES = 16 * 1024; // 16 KB payload guard
const RATE_LIMIT_WINDOW_MINUTES = 15;
const MAX_REQUESTS_PER_IP_WINDOW = 15;
const MAX_REQUESTS_PER_PHONE_WINDOW = 8;

function validateEnvironment(url: string): { valid: boolean; projectRef: string; isProduction: boolean; error?: string } {
  if (!url) {
    return { valid: false, projectRef: "missing", isProduction: false, error: "SUPABASE_URL is not configured." };
  }
  for (const forbidden of FORBIDDEN_PROJECT_REFS) {
    if (url.includes(forbidden)) {
      return {
        valid: false,
        projectRef: forbidden,
        isProduction: false,
        error: `Execution forbidden against public website database (${forbidden}).`,
      };
    }
  }
  const matched = ALLOWED_PROJECT_REFS.find((ref) => url.includes(ref));
  if (!matched) {
    return {
      valid: false,
      projectRef: "unknown",
      isProduction: false,
      error: "Unrecognized target Supabase project.",
    };
  }
  return {
    valid: true,
    projectRef: matched,
    isProduction: matched === "lpbdwmpglwdedqdiovqu",
  };
}

const envCheck = validateEnvironment(SUPABASE_URL);

const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-idempotency-key",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

function jsonResponse(body: Record<string, unknown>, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders, ...extraHeaders },
  });
}

function normalizeLeadPhone(rawPhone: string): string | null {
  const digits = String(rawPhone || "").replace(/\D/g, "");
  if (digits.length < 10) return null;

  if (digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) {
    return `91${digits}`;
  }
  if (digits.length === 11 && /^0[6-9]\d{9}$/.test(digits)) {
    return `91${digits.slice(1)}`;
  }
  if (digits.length === 12 && /^91[6-9]\d{9}$/.test(digits)) {
    return digits;
  }

  const trimmed = digits.replace(/^0+/, "");
  if (trimmed.length >= 10 && trimmed.length <= 15) {
    return trimmed;
  }
  return null;
}

function sanitizeText(val: unknown, maxLen = 250): string | null {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLen);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 150;
}

function getClientIp(req: Request): string {
  const cfIp = req.headers.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();
  const realIp = req.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return "unknown";
}

async function hashIp(ip: string): Promise<string> {
  const data = new TextEncoder().encode(`${RATE_LIMIT_SALT}:${ip}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (!envCheck.valid) {
    return jsonResponse({ success: false, error: envCheck.error }, 403);
  }

  if (req.method === "GET") {
    return jsonResponse({
      status: "ok",
      function: "ingest-website-lead",
      environment: envCheck.isProduction ? "production" : "staging",
      projectRef: envCheck.projectRef,
      timestamp: new Date().toISOString(),
    });
  }

  if (req.method !== "POST") {
    return jsonResponse({ success: false, error: "Method Not Allowed" }, 405);
  }

  try {
    const rawBody = await req.text();
    if (new TextEncoder().encode(rawBody).length > MAX_BODY_BYTES) {
      return jsonResponse({ success: false, error: "Request payload exceeds allowed size limit." }, 413);
    }

    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(rawBody);
      if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        throw new Error("Invalid object");
      }
    } catch {
      return jsonResponse({ success: false, error: "Invalid JSON request body." }, 400);
    }

    const clientIp = getClientIp(req);
    const ipHash = clientIp !== "unknown" ? await hashIp(clientIp) : null;

    // 1. Honeypot Bot Trap Check
    const honeypotVal =
      sanitizeText(payload.honeypot, 100) ||
      sanitizeText(payload.website, 100) ||
      sanitizeText(payload.companyUrl, 100) ||
      sanitizeText(payload.fax, 100);

    if (honeypotVal) {
      await supabaseAdmin.from("crm_lead_ingestion_events").insert({
        channel: "website",
        lead_source: sanitizeText(payload.leadSource || payload.source, 120),
        landing_page: sanitizeText(payload.landingPage || payload.pageUrl, 500),
        ip_hash: ipHash,
        status: "honeypot_blocked",
        payload: { reason: "honeypot_field_populated" },
      });
      // Return benign 200 so bots do not adapt or retry
      return jsonResponse({ success: true, ignored: true });
    }

    // 2. Extract & Validate Core Fields
    const fullName = sanitizeText(payload.name || payload.fullName || payload.leadName, 120);
    const rawPhone = sanitizeText(payload.phone || payload.mobile, 32);
    const email = sanitizeText(payload.email, 150);
    const lookingFor = sanitizeText(payload.lookingFor || payload.preferredBhk || payload.propertyType, 120);
    const budget = sanitizeText(payload.budget || payload.budgetRange, 100);
    const preferredLocation = sanitizeText(payload.preferredLocation || payload.location, 150);
    const leadSource = sanitizeText(payload.leadSource || payload.source, 160) || "Website Form";
    const projectName = sanitizeText(payload.projectName || payload.propertyName || payload.project, 200);
    const projectSlug = sanitizeText(payload.projectSlug, 160);
    const landingPage = sanitizeText(payload.landingPage || payload.pageUrl || payload.page, 1000);
    const sourcePage = sanitizeText(payload.sourcePage || payload.referrer, 1000);
    const utmSource = sanitizeText(payload.utmSource, 120);
    const utmMedium = sanitizeText(payload.utmMedium, 120);
    const utmCampaign = sanitizeText(payload.utmCampaign, 160);
    const utmTerm = sanitizeText(payload.utmTerm, 160);
    const utmContent = sanitizeText(payload.utmContent, 160);
    const notes = sanitizeText(payload.notes, 1000);
    const channelRaw = sanitizeText(payload.channel, 40);
    const channel = channelRaw === "property_submission" ? "property_submission" : "website";
    const idempotencyKey =
      sanitizeText(req.headers.get("x-idempotency-key"), 128) ||
      sanitizeText(payload.idempotencyKey, 128);
    const submittedAt = sanitizeText(payload.createdAt || payload.submittedAt, 64) || new Date().toISOString();

    if (!fullName || fullName.length < 2) {
      await supabaseAdmin.from("crm_lead_ingestion_events").insert({
        channel,
        lead_source: leadSource,
        project_name: projectName,
        landing_page: landingPage,
        ip_hash: ipHash,
        status: "validation_failed",
        payload: { reason: "invalid_name" },
      });
      return jsonResponse({ success: false, error: "A valid full name (at least 2 characters) is required." }, 400);
    }

    const normPhone = rawPhone ? normalizeLeadPhone(rawPhone) : null;
    if (!normPhone) {
      await supabaseAdmin.from("crm_lead_ingestion_events").insert({
        channel,
        lead_source: leadSource,
        project_name: projectName,
        landing_page: landingPage,
        ip_hash: ipHash,
        status: "validation_failed",
        payload: { reason: "invalid_phone" },
      });
      return jsonResponse(
        { success: false, error: "Please provide a valid 10-digit Indian mobile number or international phone number." },
        400
      );
    }

    if (email && !isValidEmail(email)) {
      await supabaseAdmin.from("crm_lead_ingestion_events").insert({
        channel,
        normalized_phone: normPhone,
        lead_source: leadSource,
        project_name: projectName,
        landing_page: landingPage,
        ip_hash: ipHash,
        status: "validation_failed",
        payload: { reason: "invalid_email" },
      });
      return jsonResponse({ success: false, error: "Please provide a valid email address." }, 400);
    }

    // 3. Idempotent Replay Fast-Path (before rate limit increment)
    if (idempotencyKey) {
      const { data: replayRow } = await supabaseAdmin
        .from("crm_lead_ingestion_events")
        .select("lead_id, normalized_phone")
        .eq("idempotency_key", idempotencyKey)
        .in("status", ["created", "merged"])
        .maybeSingle();

      if (replayRow?.lead_id) {
        return jsonResponse({
          success: true,
          leadId: replayRow.lead_id,
          action: "idempotent_replay",
          normalizedPhone: replayRow.normalized_phone || normPhone,
          deduplicated: true,
        });
      }
    }

    // 4. Rate Limiting (IP + Phone sliding window)
    const windowCutoff = new Date(Date.now() - RATE_LIMIT_WINDOW_MINUTES * 60 * 1000).toISOString();

    if (ipHash) {
      const { count: ipCount } = await supabaseAdmin
        .from("crm_lead_ingestion_events")
        .select("id", { count: "exact", head: true })
        .eq("ip_hash", ipHash)
        .gte("created_at", windowCutoff);

      if ((ipCount || 0) >= MAX_REQUESTS_PER_IP_WINDOW) {
        await supabaseAdmin.from("crm_lead_ingestion_events").insert({
          channel,
          normalized_phone: normPhone,
          lead_source: leadSource,
          project_name: projectName,
          landing_page: landingPage,
          ip_hash: ipHash,
          status: "rate_limited",
          payload: { reason: "ip_window_exceeded", ipCount },
        });
        return jsonResponse(
          { success: false, error: "Too many submissions received. Please try again in a few minutes." },
          429,
          { "Retry-After": String(RATE_LIMIT_WINDOW_MINUTES * 60) }
        );
      }
    }

    const { count: phoneCount } = await supabaseAdmin
      .from("crm_lead_ingestion_events")
      .select("id", { count: "exact", head: true })
      .eq("normalized_phone", normPhone)
      .gte("created_at", windowCutoff);

    if ((phoneCount || 0) >= MAX_REQUESTS_PER_PHONE_WINDOW) {
      await supabaseAdmin.from("crm_lead_ingestion_events").insert({
        channel,
        normalized_phone: normPhone,
        lead_source: leadSource,
        project_name: projectName,
        landing_page: landingPage,
        ip_hash: ipHash,
        status: "rate_limited",
        payload: { reason: "phone_window_exceeded", phoneCount },
      });
      return jsonResponse(
        { success: false, error: "Enquiry already received for this mobile number recently. Our advisor will connect shortly." },
        429,
        { "Retry-After": String(RATE_LIMIT_WINDOW_MINUTES * 60) }
      );
    }

    // 5. Resolve Project ID in CRM DB (best-effort lookup by slug or name)
    let resolvedProjectId: string | null = null;
    const rawProjectId = sanitizeText(payload.projectId, 64);
    if (rawProjectId && /^[0-9a-f-]{36}$/i.test(rawProjectId)) {
      const { data: projById } = await supabaseAdmin
        .from("projects")
        .select("id")
        .eq("id", rawProjectId)
        .maybeSingle();
      if (projById?.id) resolvedProjectId = projById.id;
    }

    if (!resolvedProjectId && projectSlug) {
      const { data: projBySlug } = await supabaseAdmin
        .from("projects")
        .select("id")
        .eq("slug", projectSlug)
        .maybeSingle();
      if (projBySlug?.id) resolvedProjectId = projBySlug.id;
    }

    if (!resolvedProjectId && projectName) {
      const { data: projByName } = await supabaseAdmin
        .from("projects")
        .select("id")
        .ilike("name", projectName)
        .limit(1)
        .maybeSingle();
      if (projByName?.id) resolvedProjectId = projByName.id;
    }

    // 6. Atomic Deduplicating Upsert via RPC
    const extraMeta: Record<string, unknown> = {
      source_page: sourcePage,
      submitted_at: submittedAt,
      purpose: sanitizeText(payload.purpose, 100),
      timeline: sanitizeText(payload.timeline, 100),
      preferred_unit_size: sanitizeText(payload.preferredUnitSize, 120),
      preferred_visit_date: sanitizeText(payload.preferredVisitDate, 64),
      builder_name: sanitizeText(payload.builderName, 160),
      property_type: sanitizeText(payload.propertyType, 100),
      project_slug: projectSlug,
    };
    for (const [k, v] of Object.entries(extraMeta)) {
      if (v === null || v === undefined) delete extraMeta[k];
    }

    const { data: upsertRows, error: upsertErr } = await supabaseAdmin.rpc("upsert_crm_lead", {
      p_phone: rawPhone,
      p_full_name: fullName,
      p_email: email,
      p_looking_for: lookingFor,
      p_budget: budget,
      p_preferred_location: preferredLocation,
      p_source: leadSource,
      p_notes: notes,
      p_project_name: projectName,
      p_project_id: resolvedProjectId,
      p_landing_page: landingPage,
      p_utm_source: utmSource,
      p_utm_medium: utmMedium,
      p_utm_campaign: utmCampaign,
      p_utm_term: utmTerm,
      p_utm_content: utmContent,
      p_metadata: extraMeta,
      p_channel: channel,
      p_idempotency_key: idempotencyKey,
      p_ip_hash: ipHash,
      p_contacted_at: null,
    });

    if (upsertErr) {
      console.error("[ingest-website-lead] upsert_crm_lead RPC failed:", upsertErr.message);
      return jsonResponse({ success: false, error: "Unable to record enquiry right now. Please try again." }, 500);
    }

    const resultRow = Array.isArray(upsertRows) ? upsertRows[0] : upsertRows;
    return jsonResponse({
      success: true,
      leadId: resultRow?.lead_id || null,
      action: resultRow?.action || "created",
      normalizedPhone: resultRow?.normalized_phone || normPhone,
      deduplicated: Boolean(resultRow?.is_duplicate),
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    console.error("[ingest-website-lead] Unhandled exception:", msg);
    return jsonResponse({ success: false, error: "Unable to process enquiry at this moment." }, 500);
  }
});
