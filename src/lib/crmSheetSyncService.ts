import { crmSupabase } from "@/integrations/supabase/crmClient";
import type { Json } from "@/integrations/supabase/types";
import type {
  CrmSheetHealthStatus,
  CrmSheetPushResponse,
  CrmSheetSyncConfig,
  CrmSheetSyncRecord,
  CrmSheetSyncRun,
  CrmSheetTabNames,
  CrmSheetVerifyAccessResponse,
} from "@/types/crm";

const getCrmBaseUrl = (): string =>
  (import.meta.env.VITE_CRM_SUPABASE_URL || "https://lpbdwmpglwdedqdiovqu.supabase.co").replace(/\/$/, "");

export interface SheetSyncDashboardState {
  config: CrmSheetSyncConfig | null;
  runs: CrmSheetSyncRun[];
  failedRecords: CrmSheetSyncRecord[];
  health: CrmSheetHealthStatus | null;
}

export const fetchSheetSyncDashboardState = async (): Promise<SheetSyncDashboardState> => {
  const [cfgRes, runsRes, failedRes, healthRes] = await Promise.all([
    crmSupabase.from("crm_sheet_sync_config").select("*").eq("id", "default").maybeSingle(),
    crmSupabase
      .from("crm_sheet_sync_runs")
      .select("*")
      .order("started_at", { ascending: false })
      .limit(15),
    crmSupabase
      .from("crm_sheet_sync_records")
      .select("*")
      .eq("last_sync_status", "failed")
      .order("updated_at", { ascending: false })
      .limit(100),
    fetch(`${getCrmBaseUrl()}/functions/v1/sync-crm-to-google-sheets`)
      .then((r) => (r.ok ? (r.json() as Promise<CrmSheetHealthStatus>) : null))
      .catch(() => null),
  ]);

  if (cfgRes.error) throw cfgRes.error;
  if (runsRes.error) throw runsRes.error;
  if (failedRes.error) throw failedRes.error;

  const cfgData: CrmSheetSyncConfig | null = cfgRes.data
    ? {
        ...cfgRes.data,
        provider: cfgRes.data.provider as CrmSheetSyncConfig["provider"],
        connection_status:
          (cfgRes.data.connection_status as CrmSheetSyncConfig["connection_status"]) || "inactive",
        spreadsheet_url: cfgRes.data.spreadsheet_url ?? null,
        tab_names: cfgRes.data.tab_names as unknown as CrmSheetTabNames,
      }
    : null;

  return {
    config: cfgData,
    runs: (runsRes.data ?? []) as unknown as CrmSheetSyncRun[],
    failedRecords: (failedRes.data ?? []) as unknown as CrmSheetSyncRecord[],
    health: healthRes,
  };
};

export const updateSheetSyncConfig = async (patch: {
  provider: "google_sheets_api" | "staging_mirror";
  spreadsheet_id: string | null;
  spreadsheet_name: string;
  spreadsheet_url?: string | null;
  tab_names: CrmSheetTabNames;
  is_enabled: boolean;
  connection_status?: "inactive" | "verified" | "error";
}): Promise<CrmSheetSyncConfig> => {
  const { data: sessionData } = await crmSupabase.auth.getSession();
  const uid = sessionData.session?.user?.id ?? null;

  const { data, error } = await crmSupabase
    .from("crm_sheet_sync_config")
    .upsert({
      id: "default",
      provider: patch.provider,
      spreadsheet_id: patch.spreadsheet_id?.trim() || null,
      spreadsheet_name: patch.spreadsheet_name.trim() || "Naani Projects Google Sheet",
      spreadsheet_url: patch.spreadsheet_url?.trim() || null,
      tab_names: patch.tab_names as unknown as Json,
      is_enabled: patch.is_enabled,
      connection_status: patch.connection_status ?? (patch.is_enabled ? "verified" : "inactive"),
      updated_by: uid,
      updated_at: new Date().toISOString(),
    })
    .select("*")
    .single();

  if (error) throw error;
  return {
    ...data,
    provider: data.provider as CrmSheetSyncConfig["provider"],
    connection_status:
      (data.connection_status as CrmSheetSyncConfig["connection_status"]) || "inactive",
    spreadsheet_url: data.spreadsheet_url ?? null,
    tab_names: data.tab_names as unknown as CrmSheetTabNames,
  };
};

const invokeSheetSyncFunction = async (payload: {
  mode: "manual_push" | "retry_failed";
  parentRunId?: string | null;
}): Promise<CrmSheetPushResponse> => {
  const { data: sessionData } = await crmSupabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) {
    throw new Error("Authenticated admin session required to run Google Sheets synchronization.");
  }

  const res = await fetch(`${getCrmBaseUrl()}/functions/v1/sync-crm-to-google-sheets`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  });

  const json = (await res.json().catch(() => ({}))) as CrmSheetPushResponse;
  if (!res.ok && !json.runId) {
    throw new Error(json.error || `Sync failed with HTTP ${res.status}`);
  }
  return json;
};

export const triggerManualPushToSheet = async (): Promise<CrmSheetPushResponse> =>
  invokeSheetSyncFunction({ mode: "manual_push" });

export const retryFailedSheetSync = async (
  parentRunId?: string | null
): Promise<CrmSheetPushResponse> =>
  invokeSheetSyncFunction({ mode: "retry_failed", parentRunId });

export const verifyGoogleSheetAccess = async (
  spreadsheetId?: string | null
): Promise<CrmSheetVerifyAccessResponse> => {
  const { data: sessionData } = await crmSupabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) {
    throw new Error("Authenticated admin session required to verify Google Sheet access.");
  }

  const res = await fetch(`${getCrmBaseUrl()}/functions/v1/sync-crm-to-google-sheets`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      mode: "verify_access",
      spreadsheetId: spreadsheetId?.trim() || undefined,
    }),
  });

  const json = (await res.json().catch(() => ({}))) as CrmSheetVerifyAccessResponse;
  return json;
};
