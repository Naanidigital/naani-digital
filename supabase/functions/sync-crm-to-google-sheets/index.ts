import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const STAGING_PROJECT_REF = "bhwoenqfxbgkbrsmahjt";
const PRODUCTION_CRM_REF = "lpbdwmpglwdedqdiovqu";
const BATCH_SIZE = 100;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

type EntityType = "lead" | "follow_up" | "site_visit" | "activity";

interface TabRecord {
  entityType: EntityType;
  entityId: string;
  tabName: string;
  values: (string | number | boolean | null)[];
  payloadHash: string;
}

interface SyncLedgerRow {
  entity_type: EntityType;
  entity_id: string;
  tab_name: string;
  sheet_row_number: number | null;
  payload_hash: string | null;
  last_sync_status: "synced" | "failed";
  retry_count: number;
  last_synced_at: string | null;
}

const jsonResponse = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const sha256Hex = async (input: string): Promise<string> => {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
};

const base64UrlEncode = (data: Uint8Array | string): string => {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

const pemToArrayBuffer = (pem: string): ArrayBuffer => {
  const clean = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "");
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
};

function extractServiceAccountEmail(serviceAccountJsonRaw: string): string | null {
  try {
    const creds = JSON.parse(serviceAccountJsonRaw);
    return typeof creds?.client_email === "string" ? creds.client_email : null;
  } catch {
    return null;
  }
}

async function mintGoogleAccessToken(serviceAccountJsonRaw: string): Promise<string> {
  const creds = JSON.parse(serviceAccountJsonRaw);
  if (!creds?.client_email || !creds?.private_key) {
    throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON is missing client_email or private_key.");
  }
  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claimSet = base64UrlEncode(
    JSON.stringify({
      iss: creds.client_email,
      scope: "https://www.googleapis.com/auth/spreadsheets",
      aud: "https://oauth2.googleapis.com/token",
      exp: nowSec + 3600,
      iat: nowSec,
    })
  );
  const signingInput = `${header}.${claimSet}`;
  const key = await crypto.subtle.importKey(
    "pkcs8",
    pemToArrayBuffer(creds.private_key),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    key,
    new TextEncoder().encode(signingInput)
  );
  const assertion = `${signingInput}.${base64UrlEncode(new Uint8Array(signature))}`;

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });
  const tokenJson = await tokenRes.json();
  if (!tokenRes.ok || !tokenJson.access_token) {
    throw new Error(`Google OAuth error: ${tokenJson.error_description || tokenRes.status}`);
  }
  return String(tokenJson.access_token);
}

async function fetchAllPaginated<T>(
  supabaseAdmin: ReturnType<typeof createClient>,
  table: string,
  orderBy: string,
  ascending = true
): Promise<T[]> {
  const all: T[] = [];
  const pageSize = 500;
  for (let offset = 0; offset < 50000; offset += pageSize) {
    const { data, error } = await supabaseAdmin
      .from(table)
      .select("*")
      .order(orderBy, { ascending })
      .range(offset, offset + pageSize - 1);
    if (error) throw new Error(`Failed reading ${table}: ${error.message}`);
    const rows = (data ?? []) as T[];
    all.push(...rows);
    if (rows.length < pageSize) break;
  }
  return all;
}

const LEAD_HEADERS = [
  "Lead ID",
  "Full Name",
  "Phone",
  "Normalized Phone",
  "Email",
  "Source",
  "Status",
  "Status Category",
  "Owner Name",
  "Owner Email",
  "Budget (Lead Field)",
  "Preferred Location (Lead Field)",
  "Primary Project",
  "Additional Properties",
  "Requirement Type",
  "Property Type",
  "Preferred BHK",
  "Budget Min (INR)",
  "Budget Max (INR)",
  "Preferred Locations",
  "Preferred Builders",
  "Preferred Project",
  "Buying Timeline",
  "Funding Preference",
  "Possession Requirement",
  "Size Min (sq.ft)",
  "Size Max (sq.ft)",
  "Additional Requirements",
  "Total Follow-Ups",
  "Pending Follow-Ups",
  "Completed Follow-Ups",
  "Next Follow-Up At",
  "Total Site Visits",
  "Completed Site Visits",
  "Latest Site Visit Feedback",
  "Total Activities",
  "Latest Activity",
  "Closure Status",
  "UTM Source",
  "UTM Medium",
  "UTM Campaign",
  "Landing Page",
  "Notes",
  "Last Contacted At",
  "Created At",
  "Updated At",
];

const FOLLOW_UP_HEADERS = [
  "Follow-Up ID",
  "Lead ID",
  "Lead Name",
  "Lead Phone",
  "Assigned Staff",
  "Follow-Up Type",
  "Priority",
  "Status",
  "Purpose",
  "Notes",
  "Scheduled At",
  "Completed At",
  "Rescheduled From ID",
  "Reschedule Count",
  "Created At",
  "Updated At",
];

const SITE_VISIT_HEADERS = [
  "Site Visit ID",
  "Lead ID",
  "Lead Name",
  "Lead Phone",
  "Project Name",
  "Visit Date",
  "Visit Time",
  "Assigned Staff",
  "Meeting Point",
  "Customer Attended",
  "Visit Status",
  "Customer Feedback",
  "Interest Level After Visit",
  "Next Action",
  "Next Follow-Up At",
  "Notes",
  "Reschedule Count",
  "Created At",
  "Updated At",
];

const ACTIVITY_HEADERS = [
  "Activity ID",
  "Lead ID",
  "Lead Name",
  "Lead Phone",
  "Activity Type",
  "Actor Email",
  "Summary",
  "Before Values",
  "After Values",
  "Metadata",
  "Created At",
];

async function verifyGoogleSpreadsheetAccess(
  accessToken: string,
  spreadsheetId: string,
  requiredTabs: string[]
): Promise<{
  spreadsheetTitle: string;
  existingTabs: string[];
  missingTabs: string[];
}> {
  const baseUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}`;
  const metaRes = await fetch(`${baseUrl}?fields=properties.title,sheets.properties.title`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const metaJson = await metaRes.json().catch(() => ({}));
  if (!metaRes.ok) {
    throw new Error(`Sheets metadata error: ${metaJson.error?.message || metaRes.status}`);
  }
  const existingTabs = (metaJson.sheets || [])
    .map((s: { properties?: { title?: string } }) => s.properties?.title || "")
    .filter(Boolean);
  const existingSet = new Set(existingTabs);
  const missingTabs = requiredTabs.filter((t) => !existingSet.has(t));
  return {
    spreadsheetTitle: metaJson.properties?.title || spreadsheetId,
    existingTabs,
    missingTabs,
  };
}

async function ensureGoogleSheetTabsAndHeaders(
  accessToken: string,
  spreadsheetId: string,
  tabsWithHeaders: Array<{ title: string; headers: string[] }>
): Promise<{
  existingRowMaps: Map<string, Map<string, number>>;
  tabMaxRows: Map<string, number>;
}> {
  const baseUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}`;
  const metaRes = await fetch(`${baseUrl}?fields=sheets.properties.title`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const metaJson = await metaRes.json();
  if (!metaRes.ok) {
    throw new Error(`Sheets metadata error: ${metaJson.error?.message || metaRes.status}`);
  }

  const existingTitles = new Set<string>(
    (metaJson.sheets || []).map((s: { properties?: { title?: string } }) => s.properties?.title || "")
  );

  const missingTabs = tabsWithHeaders.filter((t) => !existingTitles.has(t.title));
  if (missingTabs.length > 0) {
    const createRes = await fetch(`${baseUrl}:batchUpdate`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        requests: missingTabs.map((t) => ({ addSheet: { properties: { title: t.title } } })),
      }),
    });
    if (!createRes.ok) {
      const errJson = await createRes.json().catch(() => ({}));
      throw new Error(`Failed creating sheet tabs: ${errJson.error?.message || createRes.status}`);
    }
  }

  // Write headers + read existing Column A keys for idempotent row alignment
  const existingRowMaps = new Map<string, Map<string, number>>();
  const tabMaxRows = new Map<string, number>();
  for (const tab of tabsWithHeaders) {
    const headerRes = await fetch(
      `${baseUrl}/values/${encodeURIComponent(`'${tab.title}'!A1:AZ1`)}`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    const headerJson = await headerRes.json();
    const firstRow = headerJson.values?.[0] || [];
    if (firstRow.length === 0) {
      await fetch(
        `${baseUrl}/values/${encodeURIComponent(`'${tab.title}'!A1`)}?valueInputOption=RAW`,
        {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ values: [tab.headers] }),
        }
      );
    }

    const colARes = await fetch(
      `${baseUrl}/values/${encodeURIComponent(`'${tab.title}'!A:A`)}`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    const colAJson = await colARes.json();
    const rowMap = new Map<string, number>();
    const rows = (colAJson.values || []) as string[][];
    for (let i = 1; i < rows.length; i++) {
      const id = rows[i]?.[0]?.trim();
      if (id) rowMap.set(id, i + 1);
    }
    existingRowMaps.set(tab.title, rowMap);
    tabMaxRows.set(tab.title, Math.max(rows.length, 1));
  }

  return { existingRowMaps, tabMaxRows };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const googleSaJson = Deno.env.get("GOOGLE_SERVICE_ACCOUNT_JSON") ?? "";
  const envSpreadsheetId = Deno.env.get("GOOGLE_SHEETS_SPREADSHEET_ID") ?? "";

  const isStaging = supabaseUrl.includes(STAGING_PROJECT_REF);
  const environment = isStaging
    ? "staging"
    : supabaseUrl.includes(PRODUCTION_CRM_REF)
      ? "production"
      : "unknown";

  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ success: false, error: "Server configuration missing" }, 500);
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  if (req.method === "GET") {
    const { data: cfg } = await supabaseAdmin
      .from("crm_sheet_sync_config")
      .select("provider, spreadsheet_name, spreadsheet_id, spreadsheet_url, is_enabled, connection_status")
      .eq("id", "default")
      .maybeSingle();

    return jsonResponse({
      status: "ok",
      function: "sync-crm-to-google-sheets",
      environment,
      provider: cfg?.provider ?? "staging_mirror",
      isEnabled: cfg?.is_enabled ?? false,
      connectionStatus: cfg?.connection_status ?? "inactive",
      spreadsheetName: cfg?.spreadsheet_name ?? "Naani Projects Google Sheet",
      spreadsheetId: cfg?.spreadsheet_id ?? null,
      spreadsheetUrl: cfg?.spreadsheet_url ?? null,
      hasGoogleCredentials: Boolean(googleSaJson),
      hasSpreadsheetId: Boolean(cfg?.spreadsheet_id || envSpreadsheetId),
    });
  }

  if (req.method !== "POST") {
    return jsonResponse({ success: false, error: "Method not allowed" }, 405);
  }

  // 1. Authenticate Caller & Enforce Active CRM Admin Authorization (Server-Side)
  const authHeader = req.headers.get("authorization") || req.headers.get("Authorization") || "";
  if (!authHeader.toLowerCase().startsWith("bearer ")) {
    return jsonResponse({ success: false, error: "Missing bearer authorization token" }, 401);
  }
  const jwt = authHeader.slice(7).trim();

  const authClient = createClient(supabaseUrl, anonKey || serviceRoleKey, {
    global: { headers: { Authorization: `Bearer ${jwt}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const {
    data: { user: callerUser },
    error: userErr,
  } = await authClient.auth.getUser(jwt);

  if (userErr || !callerUser) {
    return jsonResponse({ success: false, error: "Invalid or expired user session" }, 401);
  }

  const { data: isAdmin, error: adminCheckErr } = await supabaseAdmin.rpc("is_crm_admin", {
    _user_id: callerUser.id,
  });
  if (adminCheckErr || isAdmin !== true) {
    return jsonResponse(
      { success: false, error: "Access denied: active CRM admin privileges required to sync" },
      403
    );
  }

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const requestMode =
    body.mode === "verify_access"
      ? "verify_access"
      : body.mode === "retry_failed"
        ? "retry_failed"
        : "manual_push";
  const runMode = requestMode === "retry_failed" ? "retry_failed" : "manual_push";
  const parentRunId = typeof body.parentRunId === "string" ? body.parentRunId : null;
  const simulateFailIdsRaw = Array.isArray(body.simulateFailEntityIds)
    ? body.simulateFailEntityIds.filter((v): v is string => typeof v === "string")
    : [];

  // Only permit simulated partial-failure testing in isolated staging environment
  if (simulateFailIdsRaw.length > 0 && !isStaging) {
    return jsonResponse(
      { success: false, error: "Failure simulation is strictly forbidden outside staging" },
      403
    );
  }
  const simulateFailSet = new Set<string>(simulateFailIdsRaw);

  const { data: cfg } = await supabaseAdmin
    .from("crm_sheet_sync_config")
    .select("*")
    .eq("id", "default")
    .maybeSingle();

  const configuredProvider = cfg?.provider ?? (isStaging ? "staging_mirror" : "google_sheets_api");
  const isDormant =
    !cfg ||
    cfg.is_enabled === false ||
    (configuredProvider === "google_sheets_api" && cfg.connection_status === "inactive");

  if (isDormant) {
    return jsonResponse(
      {
        success: false,
        dormant: true,
        connectionStatus: cfg?.connection_status ?? "inactive",
        error:
          "Google Sheets integration is prepared but not connected. Activate the integration only after configuring server credentials and connection checks.",
      },
      409
    );
  }

  const effectiveSpreadsheetId = (
    (typeof body.spreadsheetId === "string" ? body.spreadsheetId : "") ||
    cfg?.spreadsheet_id ||
    envSpreadsheetId ||
    ""
  ).trim();

  const tabNames = {
    leads: (cfg?.tab_names as Record<string, string> | undefined)?.leads || "Leads",
    follow_ups: (cfg?.tab_names as Record<string, string> | undefined)?.follow_ups || "Follow_Ups",
    site_visits: (cfg?.tab_names as Record<string, string> | undefined)?.site_visits || "Site_Visits",
    activities:
      (cfg?.tab_names as Record<string, string> | undefined)?.activities || "Activity_History",
  };

  if (requestMode === "verify_access") {
    const serviceAccountEmail = extractServiceAccountEmail(googleSaJson);
    if (!googleSaJson) {
      return jsonResponse(
        {
          success: false,
          verified: false,
          environment,
          spreadsheetId: effectiveSpreadsheetId || null,
          serviceAccountEmail: null,
          error:
            "GOOGLE_SERVICE_ACCOUNT_JSON secret is not configured in Supabase Edge Function secrets.",
        },
        400
      );
    }
    if (!effectiveSpreadsheetId) {
      return jsonResponse(
        {
          success: false,
          verified: false,
          environment,
          spreadsheetId: null,
          serviceAccountEmail,
          error: "Google Spreadsheet ID is not configured.",
        },
        400
      );
    }
    try {
      const token = await mintGoogleAccessToken(googleSaJson);
      const accessInfo = await verifyGoogleSpreadsheetAccess(token, effectiveSpreadsheetId, [
        tabNames.leads,
        tabNames.follow_ups,
        tabNames.site_visits,
        tabNames.activities,
      ]);
      return jsonResponse({
        success: true,
        verified: true,
        environment,
        spreadsheetId: effectiveSpreadsheetId,
        serviceAccountEmail,
        ...accessInfo,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return jsonResponse(
        {
          success: false,
          verified: false,
          environment,
          spreadsheetId: effectiveSpreadsheetId,
          serviceAccountEmail,
          error: msg,
        },
        400
      );
    }
  }

  // Never fall back silently to staging_mirror when google_sheets_api is explicitly configured
  let effectiveProvider: "google_sheets_api" | "staging_mirror" | "unconfigured" = "unconfigured";
  if (configuredProvider === "google_sheets_api") {
    effectiveProvider =
      googleSaJson && effectiveSpreadsheetId ? "google_sheets_api" : "unconfigured";
  } else if (configuredProvider === "staging_mirror" && isStaging) {
    effectiveProvider = "staging_mirror";
  }

  if (effectiveProvider === "unconfigured") {
    const missingParts = [];
    if (!googleSaJson) missingParts.push("GOOGLE_SERVICE_ACCOUNT_JSON secret");
    if (!effectiveSpreadsheetId) missingParts.push("Spreadsheet ID");
    return jsonResponse(
      {
        success: false,
        error: `Google Sheets API connection incomplete: missing ${missingParts.join(" and ")}.`,
      },
      400
    );
  }

  const destinationLabel =
    effectiveProvider === "google_sheets_api"
      ? `${cfg?.spreadsheet_name || "Google Sheet"} (${effectiveSpreadsheetId})`
      : `${cfg?.spreadsheet_name || "Staging Backup Mirror"} (staging_mirror)`;

  // 2. Acquire Concurrent Sync Lock via Partial Unique Index on status='running'
  const { data: runRow, error: lockErr } = await supabaseAdmin
    .from("crm_sheet_sync_runs")
    .insert({
      initiated_by: callerUser.id,
      initiated_by_email: callerUser.email ?? callerUser.id,
      run_mode: runMode,
      parent_run_id: parentRunId,
      destination_label: destinationLabel,
      status: "running",
    })
    .select("*")
    .single();

  if (lockErr) {
    if (lockErr.code === "23505") {
      return jsonResponse(
        {
          success: false,
          error: "A Google Sheets synchronization run is already in progress. Please wait for it to finish.",
        },
        409
      );
    }
    return jsonResponse({ success: false, error: `Failed to initialize sync run: ${lockErr.message}` }, 500);
  }

  const runId = runRow.id as string;

  try {
    // 3. Read Full CRM Master Snapshot (Read-Only on Master Tables)
    const [
      leads,
      requirements,
      leadProperties,
      projects,
      followUps,
      siteVisits,
      activities,
      staffProfiles,
      existingLedger,
    ] = await Promise.all([
      fetchAllPaginated<Record<string, any>>(supabaseAdmin, "crm_leads", "created_at", true),
      fetchAllPaginated<Record<string, any>>(supabaseAdmin, "crm_lead_requirements", "lead_id", true),
      fetchAllPaginated<Record<string, any>>(supabaseAdmin, "crm_lead_properties", "created_at", true),
      fetchAllPaginated<Record<string, any>>(supabaseAdmin, "projects", "name", true),
      fetchAllPaginated<Record<string, any>>(supabaseAdmin, "crm_follow_ups", "created_at", true),
      fetchAllPaginated<Record<string, any>>(supabaseAdmin, "crm_site_visits", "created_at", true),
      fetchAllPaginated<Record<string, any>>(supabaseAdmin, "crm_lead_activities", "created_at", true),
      fetchAllPaginated<Record<string, any>>(supabaseAdmin, "staff_profiles", "user_id", true),
      fetchAllPaginated<SyncLedgerRow>(supabaseAdmin, "crm_sheet_sync_records", "created_at", true),
    ]);

    const staffMap = new Map(staffProfiles.map((s) => [s.user_id, s]));
    const projectMap = new Map(projects.map((p) => [p.id, p]));
    const leadMap = new Map(leads.map((l) => [l.id, l]));
    const reqMap = new Map(requirements.map((r) => [r.lead_id, r]));

    const propsByLead = new Map<string, Record<string, any>[]>();
    for (const lp of leadProperties) {
      const arr = propsByLead.get(lp.lead_id) || [];
      arr.push(lp);
      propsByLead.set(lp.lead_id, arr);
    }

    const fuByLead = new Map<string, Record<string, any>[]>();
    for (const fu of followUps) {
      const arr = fuByLead.get(fu.lead_id) || [];
      arr.push(fu);
      fuByLead.set(fu.lead_id, arr);
    }

    const svByLead = new Map<string, Record<string, any>[]>();
    for (const sv of siteVisits) {
      const arr = svByLead.get(sv.lead_id) || [];
      arr.push(sv);
      svByLead.set(sv.lead_id, arr);
    }

    const actsByLead = new Map<string, Record<string, any>[]>();
    for (const act of activities) {
      const arr = actsByLead.get(act.lead_id) || [];
      arr.push(act);
      actsByLead.set(act.lead_id, arr);
    }

    const ledgerMap = new Map<string, SyncLedgerRow>();
    const maxRowByTab = new Map<string, number>();
    for (const rec of existingLedger) {
      ledgerMap.set(`${rec.entity_type}:${rec.entity_id}`, rec);
      if (rec.sheet_row_number) {
        const curMax = maxRowByTab.get(rec.tab_name) ?? 1;
        if (rec.sheet_row_number > curMax) maxRowByTab.set(rec.tab_name, rec.sheet_row_number);
      }
    }

    // Build normalized deterministic rows for each tab
    const candidateRecords: TabRecord[] = [];

    for (const lead of leads) {
      const owner = lead.assigned_to ? staffMap.get(lead.assigned_to) : null;
      const req = reqMap.get(lead.id);
      const props = propsByLead.get(lead.id) || [];
      const primaryProp = props.find((p) => p.is_primary);
      const primaryProjName =
        (primaryProp ? projectMap.get(primaryProp.project_id)?.name : null) ||
        lead.project_name ||
        "";
      const additionalProps = props
        .filter((p) => !p.is_primary)
        .map((p) => projectMap.get(p.project_id)?.name || p.project_id)
        .join(", ");

      const leadFus = fuByLead.get(lead.id) || [];
      const pendingFus = leadFus.filter((f) => f.status === "pending").length;
      const completedFus = leadFus.filter((f) => f.status === "completed").length;

      const leadSvs = svByLead.get(lead.id) || [];
      const completedSvs = leadSvs.filter((v) => v.status === "completed").length;
      const latestFeedback =
        leadSvs.filter((v) => v.customer_feedback).slice(-1)[0]?.customer_feedback || "";

      const leadActs = actsByLead.get(lead.id) || [];
      const latestAct = leadActs[leadActs.length - 1]?.summary || "";

      const statusCategory =
        lead.status === "closed_won"
          ? "Won"
          : lead.status === "closed_lost" || lead.status === "archived"
            ? "Closed / Inactive"
            : "Active Pipeline";

      const closureStatus =
        lead.status === "closed_won"
          ? "Closed Won"
          : lead.status === "closed_lost"
            ? "Closed Lost"
            : "Open";

      const values = [
        lead.id,
        lead.full_name || "",
        lead.phone,
        lead.normalized_phone || "",
        lead.email || "",
        lead.source || "",
        lead.status,
        statusCategory,
        owner?.full_name || "",
        owner?.email || "",
        lead.budget || "",
        lead.preferred_location || "",
        primaryProjName,
        additionalProps,
        req?.requirement_type || "",
        req?.property_type || "",
        Array.isArray(req?.bhk_configs) ? req.bhk_configs.join(", ") : "",
        req?.budget_min_inr ?? "",
        req?.budget_max_inr ?? "",
        Array.isArray(req?.preferred_locations) ? req.preferred_locations.join(", ") : "",
        Array.isArray(req?.preferred_builders) ? req.preferred_builders.join(", ") : "",
        req?.preferred_project_name || "",
        req?.buying_timeline || "",
        req?.funding_preference || "",
        req?.possession_requirement || "",
        req?.size_min_sqft ?? "",
        req?.size_max_sqft ?? "",
        req?.additional_requirements || "",
        leadFus.length,
        pendingFus,
        completedFus,
        lead.follow_up_at || "",
        leadSvs.length,
        completedSvs,
        latestFeedback,
        leadActs.length,
        latestAct,
        closureStatus,
        lead.utm_source || "",
        lead.utm_medium || "",
        lead.utm_campaign || "",
        lead.landing_page || "",
        lead.notes || "",
        lead.last_contacted_at || "",
        lead.created_at,
        lead.updated_at,
      ];

      candidateRecords.push({
        entityType: "lead",
        entityId: lead.id,
        tabName: tabNames.leads,
        values,
        payloadHash: await sha256Hex(JSON.stringify(values)),
      });
    }

    for (const fu of followUps) {
      const lead = leadMap.get(fu.lead_id);
      const staff = fu.assigned_to ? staffMap.get(fu.assigned_to) : null;
      const values = [
        fu.id,
        fu.lead_id,
        lead?.full_name || "",
        lead?.phone || "",
        staff?.full_name || "",
        fu.follow_up_type,
        fu.priority,
        fu.status,
        fu.purpose,
        fu.notes || "",
        fu.scheduled_at,
        fu.completed_at || "",
        fu.rescheduled_from_id || "",
        fu.reschedule_count ?? 0,
        fu.created_at,
        fu.updated_at,
      ];
      candidateRecords.push({
        entityType: "follow_up",
        entityId: fu.id,
        tabName: tabNames.follow_ups,
        values,
        payloadHash: await sha256Hex(JSON.stringify(values)),
      });
    }

    for (const sv of siteVisits) {
      const lead = leadMap.get(sv.lead_id);
      const staff = sv.assigned_to ? staffMap.get(sv.assigned_to) : null;
      const values = [
        sv.id,
        sv.lead_id,
        lead?.full_name || "",
        lead?.phone || "",
        sv.project_name || "",
        sv.visit_date,
        sv.visit_time,
        staff?.full_name || "",
        sv.meeting_point || "",
        sv.customer_attended === null ? "" : sv.customer_attended ? "Yes" : "No",
        sv.status,
        sv.customer_feedback || "",
        sv.interest_level_after || "",
        sv.next_action || "",
        sv.next_follow_up_at || "",
        sv.notes || "",
        sv.reschedule_count ?? 0,
        sv.created_at,
        sv.updated_at,
      ];
      candidateRecords.push({
        entityType: "site_visit",
        entityId: sv.id,
        tabName: tabNames.site_visits,
        values,
        payloadHash: await sha256Hex(JSON.stringify(values)),
      });
    }

    for (const act of activities) {
      const lead = leadMap.get(act.lead_id);
      const values = [
        act.id,
        act.lead_id,
        lead?.full_name || "",
        lead?.phone || "",
        act.activity_type,
        act.actor_email || "system",
        act.summary,
        JSON.stringify(act.before_values ?? {}),
        JSON.stringify(act.after_values ?? {}),
        JSON.stringify(act.metadata ?? {}),
        act.created_at,
      ];
      candidateRecords.push({
        entityType: "activity",
        entityId: act.id,
        tabName: tabNames.activities,
        values,
        payloadHash: await sha256Hex(JSON.stringify(values)),
      });
    }

    // Filter down for retry_failed mode
    const recordsToProcess =
      runMode === "retry_failed"
        ? candidateRecords.filter((rec) => {
            const prev = ledgerMap.get(`${rec.entityType}:${rec.entityId}`);
            return prev?.last_sync_status === "failed";
          })
        : candidateRecords;

    let googleToken = "";
    let googleRowMaps = new Map<string, Map<string, number>>();
    if (effectiveProvider === "google_sheets_api") {
      googleToken = await mintGoogleAccessToken(googleSaJson);
      const sheetSetup = await ensureGoogleSheetTabsAndHeaders(googleToken, effectiveSpreadsheetId, [
        { title: tabNames.leads, headers: LEAD_HEADERS },
        { title: tabNames.follow_ups, headers: FOLLOW_UP_HEADERS },
        { title: tabNames.site_visits, headers: SITE_VISIT_HEADERS },
        { title: tabNames.activities, headers: ACTIVITY_HEADERS },
      ]);
      googleRowMaps = sheetSetup.existingRowMaps;
      for (const [tabTitle, maxR] of sheetSetup.tabMaxRows.entries()) {
        const cur = maxRowByTab.get(tabTitle) ?? 1;
        if (maxR > cur) maxRowByTab.set(tabTitle, maxR);
      }
    } else {
      // Load current mirror max row numbers cleanly
      const { data: mirrorRows } = await supabaseAdmin
        .from("crm_sheet_staging_mirror")
        .select("tab_name, record_id, row_number");
      for (const mr of mirrorRows || []) {
        const cur = maxRowByTab.get(mr.tab_name) ?? 1;
        if (mr.row_number > cur) maxRowByTab.set(mr.tab_name, mr.row_number);
      }
    }

    let insertedCount = 0;
    let updatedCount = 0;
    let unchangedCount = 0;
    let failedCount = 0;
    const errors: string[] = [];
    const tabBreakdown: Record<
      string,
      { total: number; inserted: number; updated: number; unchanged: number; failed: number }
    > = {};

    const ensureBreakdown = (tab: string) => {
      if (!tabBreakdown[tab]) {
        tabBreakdown[tab] = { total: 0, inserted: 0, updated: 0, unchanged: 0, failed: 0 };
      }
      return tabBreakdown[tab];
    };

    const nowIso = new Date().toISOString();
    const pendingLedgerMap = new Map<string, Record<string, unknown>>();
    const mirrorInserts: Record<string, unknown>[] = [];
    const googleUpdateBatch: Array<{ range: string; values: unknown[][] }> = [];
    const googleAppendByTab = new Map<string, TabRecord[]>();

    for (const rec of recordsToProcess) {
      const tb = ensureBreakdown(rec.tabName);
      tb.total++;
      const key = `${rec.entityType}:${rec.entityId}`;
      const prev = ledgerMap.get(key);

      if (simulateFailSet.has(rec.entityId)) {
        failedCount++;
        tb.failed++;
        const errMsg = `Simulated staging write failure for ${rec.entityType}:${rec.entityId}`;
        errors.push(errMsg);
        pendingLedgerMap.set(key, {
          entity_type: rec.entityType,
          entity_id: rec.entityId,
          tab_name: rec.tabName,
          sheet_row_number: prev?.sheet_row_number ?? null,
          payload_hash: prev?.payload_hash ?? null,
          last_run_id: runId,
          last_sync_status: "failed",
          last_error: errMsg,
          retry_count: (prev?.retry_count ?? 0) + (runMode === "retry_failed" ? 1 : 0),
          last_synced_at: prev?.last_synced_at ?? null,
          updated_at: nowIso,
        });
        continue;
      }

      const existingSheetRow =
        effectiveProvider === "google_sheets_api"
          ? googleRowMaps.get(rec.tabName)?.get(rec.entityId) ?? null
          : prev?.sheet_row_number ?? null;

      if (
        runMode === "manual_push" &&
        prev?.last_sync_status === "synced" &&
        existingSheetRow !== null &&
        prev.payload_hash === rec.payloadHash
      ) {
        unchangedCount++;
        tb.unchanged++;
        continue;
      }

      if (existingSheetRow !== null) {
        // Update matching row in place (never duplicates!)
        if (effectiveProvider === "google_sheets_api") {
          googleUpdateBatch.push({
            range: `'${rec.tabName}'!A${existingSheetRow}`,
            values: [rec.values],
          });
        } else {
          mirrorInserts.push({
            tab_name: rec.tabName,
            record_id: rec.entityId,
            row_number: existingSheetRow,
            row_data: rec.values,
            updated_at: nowIso,
          });
        }
        updatedCount++;
        tb.updated++;
        pendingLedgerMap.set(key, {
          entity_type: rec.entityType,
          entity_id: rec.entityId,
          tab_name: rec.tabName,
          sheet_row_number: existingSheetRow,
          payload_hash: rec.payloadHash,
          last_run_id: runId,
          last_sync_status: "synced",
          last_error: null,
          retry_count: prev?.retry_count ?? 0,
          last_synced_at: nowIso,
          updated_at: nowIso,
        });
      } else {
        // Insert new row
        const nextRow = (maxRowByTab.get(rec.tabName) ?? 1) + 1;
        maxRowByTab.set(rec.tabName, nextRow);

        if (effectiveProvider === "google_sheets_api") {
          const list = googleAppendByTab.get(rec.tabName) || [];
          list.push(rec);
          googleAppendByTab.set(rec.tabName, list);
        } else {
          mirrorInserts.push({
            tab_name: rec.tabName,
            record_id: rec.entityId,
            row_number: nextRow,
            row_data: rec.values,
            updated_at: nowIso,
          });
        }
        insertedCount++;
        tb.inserted++;
        pendingLedgerMap.set(key, {
          entity_type: rec.entityType,
          entity_id: rec.entityId,
          tab_name: rec.tabName,
          sheet_row_number: nextRow,
          payload_hash: rec.payloadHash,
          last_run_id: runId,
          last_sync_status: "synced",
          last_error: null,
          retry_count: prev?.retry_count ?? 0,
          last_synced_at: nowIso,
          updated_at: nowIso,
        });
      }
    }

    // Execute destination writes in bounded batches
    if (effectiveProvider === "google_sheets_api") {
      const sheetsBase = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(effectiveSpreadsheetId)}`;
      for (let i = 0; i < googleUpdateBatch.length; i += BATCH_SIZE) {
        const chunk = googleUpdateBatch.slice(i, i + BATCH_SIZE);
        const res = await fetch(`${sheetsBase}/values:batchUpdate`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${googleToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ valueInputOption: "RAW", data: chunk }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(`Sheets batchUpdate failed: ${err.error?.message || res.status}`);
        }
      }

      for (const [tabName, recs] of googleAppendByTab.entries()) {
        for (let i = 0; i < recs.length; i += BATCH_SIZE) {
          const chunk = recs.slice(i, i + BATCH_SIZE);
          const res = await fetch(
            `${sheetsBase}/values/${encodeURIComponent(`'${tabName}'!A1`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${googleToken}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({ values: chunk.map((c) => c.values) }),
            }
          );
          const appendJson = await res.json().catch(() => ({}));
          if (!res.ok) {
            throw new Error(`Sheets append (${tabName}) failed: ${appendJson.error?.message || res.status}`);
          }
          const updatedRange = String(appendJson.updates?.updatedRange || "");
          const startMatch = updatedRange.match(/![A-Z]+(\d+)/i);
          if (startMatch?.[1]) {
            const startRow = Number(startMatch[1]);
            chunk.forEach((c, idx) => {
              const entry = pendingLedgerMap.get(`${c.entityType}:${c.entityId}`);
              if (entry) entry.sheet_row_number = startRow + idx;
            });
          }
        }
      }
    } else if (mirrorInserts.length > 0) {
      for (let i = 0; i < mirrorInserts.length; i += BATCH_SIZE) {
        const chunk = mirrorInserts.slice(i, i + BATCH_SIZE);
        const { error: mErr } = await supabaseAdmin
          .from("crm_sheet_staging_mirror")
          .upsert(chunk, { onConflict: "tab_name,record_id" });
        if (mErr) throw new Error(`Staging mirror write error: ${mErr.message}`);
      }
    }

    // Persist idempotent ledger rows in batches
    const pendingLedgerUpserts = Array.from(pendingLedgerMap.values());
    for (let i = 0; i < pendingLedgerUpserts.length; i += BATCH_SIZE) {
      const chunk = pendingLedgerUpserts.slice(i, i + BATCH_SIZE);
      const { error: lErr } = await supabaseAdmin
        .from("crm_sheet_sync_records")
        .upsert(chunk, { onConflict: "entity_type,entity_id" });
      if (lErr) throw new Error(`Sync ledger upsert error: ${lErr.message}`);
    }

    const totalRecords = recordsToProcess.length;
    const finalStatus =
      failedCount > 0
        ? insertedCount + updatedCount > 0
          ? "partial_failed"
          : "failed"
        : "completed";

    const completedAt = new Date().toISOString();
    const errorSummary = errors.length > 0 ? errors.slice(0, 5).join(" | ") : null;

    await supabaseAdmin
      .from("crm_sheet_sync_runs")
      .update({
        completed_at: completedAt,
        total_records: totalRecords,
        inserted_count: insertedCount,
        updated_count: updatedCount,
        unchanged_count: unchangedCount,
        failed_count: failedCount,
        error_summary: errorSummary,
        status: finalStatus,
        tab_breakdown: tabBreakdown,
      })
      .eq("id", runId);

    return jsonResponse({
      success: finalStatus === "completed",
      runId,
      status: finalStatus,
      environment,
      provider: effectiveProvider,
      destination: destinationLabel,
      totalRecords,
      insertedCount,
      updatedCount,
      unchangedCount,
      failedCount,
      errorSummary,
      tabBreakdown,
      completedAt,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    await supabaseAdmin
      .from("crm_sheet_sync_runs")
      .update({
        completed_at: new Date().toISOString(),
        status: "failed",
        error_summary: msg,
      })
      .eq("id", runId);

    return jsonResponse({ success: false, runId, status: "failed", error: msg }, 500);
  }
});
