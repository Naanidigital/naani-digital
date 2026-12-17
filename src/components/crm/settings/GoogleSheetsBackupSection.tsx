import React, { useCallback, useEffect, useState } from "react";
import { useCrmAuth } from "@/contexts/CrmAuthContext";
import { useToast } from "@/hooks/use-toast";
import {
  fetchSheetSyncDashboardState,
  retryFailedSheetSync,
  triggerManualPushToSheet,
  updateSheetSyncConfig,
  verifyGoogleSheetAccess,
  type SheetSyncDashboardState,
} from "@/lib/crmSheetSyncService";
import { formatDisplayDateTime } from "@/components/crm/leads/leadConstants";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  FileSpreadsheet,
  History,
  Info,
  Loader2,
  Lock,
  Power,
  RefreshCw,
  RotateCcw,
  Save,
  Settings,
  ShieldCheck,
  UploadCloud,
} from "lucide-react";

const DEFAULT_SPREADSHEET_ID = "1fwo8Dneg9FFkN1QuVZIm5CvdJ72-q_leP-thHCYFj54";
const DEFAULT_SPREADSHEET_URL =
  "https://docs.google.com/spreadsheets/d/1fwo8Dneg9FFkN1QuVZIm5CvdJ72-q_leP-thHCYFj54/edit";
const DEFAULT_SPREADSHEET_NAME = "Naani Projects Google Sheet";

export const GoogleSheetsBackupSection: React.FC = () => {
  const { isAdmin } = useCrmAuth();
  const { toast } = useToast();

  const [state, setState] = useState<SheetSyncDashboardState>({
    config: null,
    runs: [],
    failedRecords: [],
    health: null,
  });
  const [loading, setLoading] = useState(true);
  const [pushing, setPushing] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [verifyingAccess, setVerifyingAccess] = useState(false);
  const [editingConfig, setEditingConfig] = useState(false);

  // Non-secret config form state
  const [provider, setProvider] = useState<"google_sheets_api" | "staging_mirror">(
    "google_sheets_api"
  );
  const [spreadsheetId, setSpreadsheetId] = useState(DEFAULT_SPREADSHEET_ID);
  const [spreadsheetName, setSpreadsheetName] = useState(DEFAULT_SPREADSHEET_NAME);
  const [spreadsheetUrl, setSpreadsheetUrl] = useState(DEFAULT_SPREADSHEET_URL);
  const [leadsTab, setLeadsTab] = useState("Leads");
  const [followUpsTab, setFollowUpsTab] = useState("Follow_Ups");
  const [visitsTab, setVisitsTab] = useState("Site_Visits");
  const [activitiesTab, setActivitiesTab] = useState("Activity_History");

  const loadState = useCallback(async () => {
    setLoading(true);
    try {
      const ds = await fetchSheetSyncDashboardState();
      setState(ds);
      if (ds.config) {
        setProvider(ds.config.provider);
        setSpreadsheetId(ds.config.spreadsheet_id ?? DEFAULT_SPREADSHEET_ID);
        setSpreadsheetName(ds.config.spreadsheet_name || DEFAULT_SPREADSHEET_NAME);
        setSpreadsheetUrl(ds.config.spreadsheet_url ?? DEFAULT_SPREADSHEET_URL);
        setLeadsTab(ds.config.tab_names?.leads || "Leads");
        setFollowUpsTab(ds.config.tab_names?.follow_ups || "Follow_Ups");
        setVisitsTab(ds.config.tab_names?.site_visits || "Site_Visits");
        setActivitiesTab(ds.config.tab_names?.activities || "Activity_History");
      }
    } catch (err: unknown) {
      console.warn("[GoogleSheetsBackupSection] Load warning:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadState();
  }, [loadState]);

  const isEnabled = state.config?.is_enabled === true;
  const connectionStatus = state.config?.connection_status || "inactive";
  const isIntegrationActive =
    isEnabled &&
    (state.config?.provider === "staging_mirror" || connectionStatus !== "inactive");

  const canActivate =
    Boolean(state.health?.hasGoogleCredentials) &&
    Boolean(state.config?.spreadsheet_id || spreadsheetId.trim()) &&
    connectionStatus === "verified";

  const lastSuccessfulRun = state.runs.find((r) => r.status === "completed");
  const latestRun = state.runs[0] ?? null;
  const hasRunning = state.runs.some((r) => r.status === "running");
  const canRetry = isIntegrationActive && state.failedRecords.length > 0;

  const notifyDormantBlocked = () => {
    toast({
      title: "Google Sheets integration is prepared but not connected",
      description:
        "No Google API calls were made. Your CRM data remains safely stored in Naani.in until activation.",
    });
  };

  const handleManualPush = async () => {
    if (!isAdmin || pushing || hasRunning) return;
    if (!isIntegrationActive) {
      notifyDormantBlocked();
      return;
    }
    setPushing(true);
    try {
      const res = await triggerManualPushToSheet();
      if (res.status === "completed") {
        toast({
          title: "Push to Sheet completed",
          description: `Processed ${res.totalRecords ?? 0} records (${res.insertedCount ?? 0} inserted, ${res.updatedCount ?? 0} updated, ${res.unchangedCount ?? 0} unchanged).`,
        });
      } else {
        toast({
          title: `Push finished with status: ${res.status}`,
          description: res.errorSummary || res.error || "Some records failed to sync.",
          variant: "destructive",
        });
      }
      await loadState();
    } catch (err: unknown) {
      toast({
        title: "Push to Sheet blocked",
        description:
          err instanceof Error
            ? err.message
            : "Google Sheets integration is prepared but not connected.",
        variant: "destructive",
      });
    } finally {
      setPushing(false);
    }
  };

  const handleRetryFailed = async (parentRunId?: string | null) => {
    if (!isAdmin || pushing || hasRunning) return;
    if (!isIntegrationActive) {
      notifyDormantBlocked();
      return;
    }
    setPushing(true);
    try {
      const res = await retryFailedSheetSync(parentRunId);
      toast({
        title: res.status === "completed" ? "Retry completed" : `Retry ${res.status}`,
        description: `Retried ${res.totalRecords ?? 0} failed record(s).`,
        variant: res.status === "completed" ? "default" : "destructive",
      });
      await loadState();
    } catch (err: unknown) {
      toast({
        title: "Retry blocked",
        description:
          err instanceof Error
            ? err.message
            : "Google Sheets integration is prepared but not connected.",
        variant: "destructive",
      });
    } finally {
      setPushing(false);
    }
  };

  const handleVerifyAccess = async () => {
    if (!isAdmin || verifyingAccess) return;
    if (!isIntegrationActive) {
      notifyDormantBlocked();
      return;
    }
    setVerifyingAccess(true);
    try {
      const res = await verifyGoogleSheetAccess(spreadsheetId || state.config?.spreadsheet_id);
      if (res.verified) {
        toast({
          title: "Google Sheet access verified",
          description: `Connected to "${res.spreadsheetTitle || res.spreadsheetId}" (${res.existingTabs?.length ?? 0} existing tab(s)).`,
        });
      } else {
        toast({
          title: "Google Sheet access check failed",
          description:
            res.error || "Check GOOGLE_SERVICE_ACCOUNT_JSON secret and Editor sharing permissions.",
          variant: "destructive",
        });
      }
    } catch (err: unknown) {
      toast({
        title: "Verification blocked",
        description: err instanceof Error ? err.message : "Unable to verify Google Sheet access.",
        variant: "destructive",
      });
    } finally {
      setVerifyingAccess(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSavingConfig(true);
    try {
      await updateSheetSyncConfig({
        provider,
        spreadsheet_id: spreadsheetId || null,
        spreadsheet_name: spreadsheetName || DEFAULT_SPREADSHEET_NAME,
        spreadsheet_url: spreadsheetUrl || null,
        tab_names: {
          leads: leadsTab.trim() || "Leads",
          follow_ups: followUpsTab.trim() || "Follow_Ups",
          site_visits: visitsTab.trim() || "Site_Visits",
          activities: activitiesTab.trim() || "Activity_History",
        },
        // Keep integration dormant unless credentials and connection check are already verified
        is_enabled: canActivate ? isEnabled : false,
        connection_status: canActivate ? connectionStatus : "inactive",
      });
      setEditingConfig(false);
      toast({ title: "Google Sheets destination configuration saved (inactive)" });
      await loadState();
    } catch (err: unknown) {
      toast({
        title: "Failed to save configuration",
        description: err instanceof Error ? err.message : "Admin privileges required.",
        variant: "destructive",
      });
    } finally {
      setSavingConfig(false);
    }
  };

  const handleActivationToggle = async () => {
    if (!isAdmin || !canActivate) return;
    setSavingConfig(true);
    try {
      await updateSheetSyncConfig({
        provider: state.config?.provider || "google_sheets_api",
        spreadsheet_id: state.config?.spreadsheet_id || DEFAULT_SPREADSHEET_ID,
        spreadsheet_name: state.config?.spreadsheet_name || DEFAULT_SPREADSHEET_NAME,
        spreadsheet_url: state.config?.spreadsheet_url || DEFAULT_SPREADSHEET_URL,
        tab_names: state.config?.tab_names || {
          leads: "Leads",
          follow_ups: "Follow_Ups",
          site_visits: "Site_Visits",
          activities: "Activity_History",
        },
        is_enabled: !isEnabled,
        connection_status: connectionStatus,
      });
      await loadState();
    } finally {
      setSavingConfig(false);
    }
  };

  const configuredTabs = [
    state.config?.tab_names?.leads || "Leads",
    state.config?.tab_names?.follow_ups || "Follow_Ups",
    state.config?.tab_names?.site_visits || "Site_Visits",
    state.config?.tab_names?.activities || "Activity_History",
  ];

  const activeUrl = state.config?.spreadsheet_url || DEFAULT_SPREADSHEET_URL;
  const activeSheetId = state.config?.spreadsheet_id || DEFAULT_SPREADSHEET_ID;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-sm space-y-5">
      {/* Section Header & Primary Action */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center font-bold shrink-0">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-100 flex flex-wrap items-center gap-2">
              Google Sheets Backup
              <span
                className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded border ${
                  isIntegrationActive
                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                    : "bg-slate-800 text-amber-300 border-amber-500/30"
                }`}
              >
                {isIntegrationActive ? "Active · Manual Push Only" : "Prepared — Not Connected"}
              </span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              CRM-first one-way backup architecture (Supabase CRM → Google Sheets). Never overwrites CRM data.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadState()}
            disabled={loading || pushing}
            className="border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-800"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>

          {isAdmin && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditingConfig((v) => !v)}
                className="border-slate-800 bg-slate-950 text-amber-300 hover:bg-slate-800"
              >
                <Settings className="w-3.5 h-3.5 mr-1.5" />
                {editingConfig ? "Close Configuration" : "Configure Integration"}
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleVerifyAccess()}
                disabled={!isIntegrationActive || verifyingAccess || pushing}
                title={
                  !isIntegrationActive
                    ? "Disabled while Google Sheets integration is inactive"
                    : "Verify Google Sheet access"
                }
                className="border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-800 disabled:opacity-50"
              >
                {verifyingAccess ? (
                  <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5 mr-1.5 text-emerald-400" />
                )}
                Verify Connection
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!canRetry || pushing || hasRunning}
                onClick={() => void handleRetryFailed(latestRun?.id)}
                title={
                  !isIntegrationActive
                    ? "Disabled while Google Sheets integration is inactive"
                    : "Retry failed sheet records"
                }
                className="border-slate-800 bg-slate-950 text-rose-300 hover:bg-slate-800 disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
                Retry Failed
              </Button>

              <Button
                type="button"
                size="sm"
                disabled={!isIntegrationActive || pushing || hasRunning || loading}
                onClick={() => void handleManualPush()}
                title={
                  !isIntegrationActive
                    ? "Disabled while Google Sheets integration is inactive"
                    : "Manually push CRM backup to Google Sheets"
                }
                className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold disabled:opacity-50"
              >
                {pushing || hasRunning ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                    Syncing CRM to Sheet...
                  </>
                ) : (
                  <>
                    <UploadCloud className="w-4 h-4 mr-1.5" />
                    Push to Sheet
                  </>
                )}
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Dormant Preparation Notice */}
      {!isIntegrationActive && (
        <div className="p-4 rounded-xl bg-slate-950/80 border border-amber-500/30 flex items-start gap-3 text-xs">
          <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-semibold text-amber-300">
              Google Sheets integration is prepared but not connected.
            </div>
            <p className="text-slate-300">
              Your CRM data remains safely stored in Naani.in. Google Sheets backup can be activated whenever you are ready.
            </p>
          </div>
        </div>
      )}

      {!isAdmin && (
        <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 text-xs text-slate-400 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
          Only active CRM administrators can configure, activate, or run manual Google Sheets backups.
        </div>
      )}

      {/* Connection Status, Destination & Last Push Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-1">
          <div className="text-slate-500 uppercase font-semibold text-[10px]">Status</div>
          <div className="flex items-center gap-1.5 font-semibold text-slate-100 text-sm">
            {isIntegrationActive ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                Connected ({state.config?.provider || "google_sheets_api"})
              </>
            ) : (
              <>
                <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                Status: Prepared — Not Connected
              </>
            )}
          </div>
          <div className="text-[11px] text-slate-400">
            Config: {isEnabled ? "enabled" : "inactive"} · Credentials stay server-side in Supabase Edge secrets.
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-1">
          <div className="text-slate-500 uppercase font-semibold text-[10px]">Destination</div>
          <div className="font-semibold text-slate-200 text-sm truncate">
            {state.config?.spreadsheet_name || DEFAULT_SPREADSHEET_NAME}
          </div>
          <div className="text-[11px] text-slate-400 font-mono truncate" title={activeSheetId}>
            ID: {activeSheetId}
          </div>
          <a
            href={activeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] text-amber-400 hover:underline pt-0.5"
          >
            Open Sheet URL <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-1">
          <div className="text-slate-500 uppercase font-semibold text-[10px]">Last Successful Push</div>
          <div className="font-semibold text-emerald-300 text-sm flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            {lastSuccessfulRun?.completed_at
              ? formatDisplayDateTime(lastSuccessfulRun.completed_at)
              : "No pushes executed"}
          </div>
          <div className="text-[11px] text-slate-400">
            {lastSuccessfulRun
              ? `Processed ${lastSuccessfulRun.total_records} records (${lastSuccessfulRun.inserted_count} new, ${lastSuccessfulRun.updated_count} updated, ${lastSuccessfulRun.unchanged_count} unchanged)`
              : "No Google API requests have been made."}
          </div>
        </div>
      </div>

      {/* Prepared Tab Mappings Summary */}
      <div className="p-3.5 rounded-xl bg-slate-950/50 border border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div className="text-slate-400">
          <span className="font-semibold text-slate-200">Prepared Spreadsheet Tabs (CRM → Sheet):</span>{" "}
          {configuredTabs.map((t, idx) => (
            <React.Fragment key={t}>
              <code className="text-emerald-300 font-mono">{t}</code>
              {idx < configuredTabs.length - 1 ? ", " : ""}
            </React.Fragment>
          ))}
        </div>
        <span className="text-[11px] text-slate-500 shrink-0">
          Stable UUID key · Zero Sheet → CRM import
        </span>
      </div>

      {/* Latest Run Results Banner */}
      {latestRun && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
            latestRun.status === "completed"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
              : latestRun.status === "running"
                ? "bg-blue-500/10 border-blue-500/30 text-blue-200"
                : "bg-rose-500/10 border-rose-500/30 text-rose-200"
          }`}
        >
          <div>
            <span className="font-semibold uppercase mr-2">Latest Run ({latestRun.status}):</span>
            Total {latestRun.total_records} · Inserted {latestRun.inserted_count} · Updated{" "}
            {latestRun.updated_count} · Unchanged {latestRun.unchanged_count} · Failed{" "}
            {latestRun.failed_count}
            {latestRun.error_summary && (
              <div className="text-[11px] opacity-90 mt-1">{latestRun.error_summary}</div>
            )}
          </div>
          <div className="text-[11px] opacity-80 shrink-0">
            By {latestRun.initiated_by_email || "Admin"}
          </div>
        </div>
      )}

      {/* Admin Activation Control & Destination Configuration */}
      {isAdmin && (
        <div className="border border-slate-800/80 rounded-xl p-4 bg-slate-950/40 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Integration Activation &amp; Destination Settings
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {canActivate
                  ? "Server credentials and connection checks verified. Admin may toggle activation."
                  : "Activation is locked until server Edge Function secrets (GOOGLE_SERVICE_ACCOUNT_JSON, GOOGLE_SHEETS_SPREADSHEET_ID) and connection verification are completed."}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!canActivate || savingConfig}
                onClick={() => void handleActivationToggle()}
                className="h-8 text-xs border-slate-700 bg-slate-900 text-slate-200 disabled:opacity-50"
              >
                <Power className="w-3.5 h-3.5 mr-1.5 text-amber-400" />
                {isEnabled ? "Deactivate Integration" : "Activate Integration"}
              </Button>
            </div>
          </div>

          {editingConfig && (
            <form onSubmit={handleSaveConfig} className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-800/70">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Provider</label>
                <select
                  aria-label="Sync Provider"
                  value={provider}
                  onChange={(e) =>
                    setProvider(e.target.value as "google_sheets_api" | "staging_mirror")
                  }
                  className="w-full h-8 rounded-md border border-slate-800 bg-slate-950 px-2.5 text-xs text-slate-100"
                >
                  <option value="google_sheets_api">google_sheets_api (Dormant / Live API)</option>
                  <option value="staging_mirror">staging_mirror (Staging Mirror Test)</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Destination Name</label>
                <Input
                  value={spreadsheetName}
                  onChange={(e) => setSpreadsheetName(e.target.value)}
                  placeholder={DEFAULT_SPREADSHEET_NAME}
                  className="h-8 text-xs bg-slate-950 border-slate-800 text-slate-100"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Google Spreadsheet ID</label>
                <Input
                  value={spreadsheetId}
                  onChange={(e) => setSpreadsheetId(e.target.value)}
                  placeholder={DEFAULT_SPREADSHEET_ID}
                  className="h-8 text-xs bg-slate-950 border-slate-800 text-slate-100 font-mono"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Google Spreadsheet URL</label>
                <Input
                  value={spreadsheetUrl}
                  onChange={(e) => setSpreadsheetUrl(e.target.value)}
                  placeholder={DEFAULT_SPREADSHEET_URL}
                  className="h-8 text-xs bg-slate-950 border-slate-800 text-slate-100 font-mono"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Leads Tab</label>
                <Input
                  value={leadsTab}
                  onChange={(e) => setLeadsTab(e.target.value)}
                  className="h-8 text-xs bg-slate-950 border-slate-800 text-slate-100"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Follow-Ups Tab</label>
                <Input
                  value={followUpsTab}
                  onChange={(e) => setFollowUpsTab(e.target.value)}
                  className="h-8 text-xs bg-slate-950 border-slate-800 text-slate-100"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Site Visits Tab</label>
                <Input
                  value={visitsTab}
                  onChange={(e) => setVisitsTab(e.target.value)}
                  className="h-8 text-xs bg-slate-950 border-slate-800 text-slate-100"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Activity History Tab</label>
                <Input
                  value={activitiesTab}
                  onChange={(e) => setActivitiesTab(e.target.value)}
                  className="h-8 text-xs bg-slate-950 border-slate-800 text-slate-100"
                />
              </div>
              <div className="sm:col-span-2 flex justify-end">
                <Button
                  type="submit"
                  size="sm"
                  disabled={savingConfig}
                  className="h-8 bg-amber-500 text-slate-950 font-semibold text-xs"
                >
                  <Save className="w-3.5 h-3.5 mr-1.5" />
                  Save Prepared Config
                </Button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Sync History Log */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <History className="w-3.5 h-3.5 text-amber-400" />
            Manual Synchronization History
          </h3>
          <span className="text-[11px] text-slate-500">Latest {state.runs.length} runs</span>
        </div>

        {state.runs.length === 0 ? (
          <div className="text-xs text-slate-500 py-6 text-center bg-slate-950/50 rounded-xl border border-slate-800">
            No manual backup runs recorded. Synchronization remains inactive until Google Sheets credentials are activated.
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-800 rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-950/80 border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                  <th className="py-2.5 px-3">Started</th>
                  <th className="py-2.5 px-3">Mode</th>
                  <th className="py-2.5 px-3">Initiator</th>
                  <th className="py-2.5 px-3">Records (I / U / S / F)</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {state.runs.map((run) => (
                  <tr key={run.id} className="hover:bg-slate-800/30">
                    <td className="py-2.5 px-3 text-slate-300">
                      <div>{formatDisplayDateTime(run.started_at)}</div>
                      {run.completed_at && (
                        <div className="text-[10px] text-slate-500">
                          Done: {formatDisplayDateTime(run.completed_at)}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 capitalize text-slate-300">
                      {run.run_mode.replace(/_/g, " ")}
                    </td>
                    <td className="py-2.5 px-3 text-slate-400">{run.initiated_by_email || "—"}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-200">
                      {run.total_records} ({run.inserted_count} / {run.updated_count} / {run.unchanged_count} /{" "}
                      <span className={run.failed_count > 0 ? "text-rose-400 font-bold" : ""}>
                        {run.failed_count}
                      </span>
                      )
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold border uppercase ${
                          run.status === "completed"
                            ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                            : run.status === "running"
                              ? "bg-blue-500/15 text-blue-300 border-blue-500/30"
                              : "bg-rose-500/15 text-rose-300 border-rose-500/30"
                        }`}
                      >
                        {run.status.replace(/_/g, " ")}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {isAdmin && run.failed_count > 0 && canRetry && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={pushing || hasRunning}
                          onClick={() => void handleRetryFailed(run.id)}
                          className="h-6 px-2 text-[10px] border-rose-500/40 text-rose-300 bg-rose-500/10"
                        >
                          Retry
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
