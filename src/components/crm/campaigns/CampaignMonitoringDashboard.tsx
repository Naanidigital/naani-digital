import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  Ban,
  Calendar,
  CheckCheck,
  CheckCircle2,
  Clock,
  Eye,
  Filter,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CampaignDraft } from '@/lib/campaignComposer/types';
import { NormalizedContact } from '@/lib/campaignImport/types';
import { crmSupabase } from '@/integrations/supabase/crmClient';
import {
  controlCampaignExecution,
  getStagingCampaignDetails,
  getStagingCampaignEvents,
  getStagingCampaignRecipients,
  invokeStagingRecoverStaleLeases,
  invokeStagingWorkerDispatch,
  prepareAndExecuteCampaign,
  reconcileAmbiguousRecipientRecord,
  StagingCampaignAuditEvent,
  StagingCampaignRecipient,
  StagingCampaignRecord,
} from '@/lib/campaignStagingService';
import { formatUtcInIst } from '@/lib/campaignComposer/timezoneUtils';

interface CampaignMonitoringDashboardProps {
  draft: CampaignDraft;
  allContacts?: NormalizedContact[];
  onBack: () => void;
}

function maskPhoneNumber(phone: string | null | undefined): string {
  const clean = String(phone || '').replace(/\s+/g, '');
  if (!clean) return '—';
  const digits = clean.replace(/\D/g, '');
  if (digits.length <= 4) return clean;
  const tail = digits.slice(-4);
  if (digits.length >= 12 && digits.startsWith('91')) {
    return `+91 ••••• ${tail}`;
  }
  const prefix = digits.length > 6 ? `+${digits.slice(0, 2)} ` : '';
  return `${prefix}••••• ${tail}`;
}

function getStatusBadgeClass(status: string): string {
  switch (status) {
    case 'completed':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
    case 'running':
      return 'bg-sky-500/15 text-sky-300 border-sky-500/30';
    case 'scheduled':
    case 'queued':
      return 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30';
    case 'paused':
      return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
    case 'partially_completed':
      return 'bg-orange-500/15 text-orange-300 border-orange-500/30';
    case 'failed':
    case 'cancelled':
      return 'bg-red-500/15 text-red-300 border-red-500/30';
    default:
      return 'bg-slate-800 text-slate-300 border-slate-700';
  }
}

function getRecipientStatusMeta(status: string): {
  label: string;
  badgeClass: string;
  icon: React.ReactNode;
} {
  switch (status) {
    case 'queued':
      return {
        label: 'Queued',
        badgeClass: 'bg-slate-800 text-slate-300 border-slate-700',
        icon: <Clock className="w-3 h-3" />,
      };
    case 'sending':
      return {
        label: 'Sending',
        badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
        icon: <Loader2 className="w-3 h-3 animate-spin" />,
      };
    case 'sending_unknown':
      return {
        label: 'Unknown / Ambiguous',
        badgeClass: 'bg-purple-500/15 text-purple-300 border-purple-500/40',
        icon: <AlertOctagon className="w-3 h-3" />,
      };
    case 'sent':
      return {
        label: 'Sent (API Accepted)',
        badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
        icon: <Send className="w-3 h-3" />,
      };
    case 'delivered':
      return {
        label: 'Delivered (Webhook)',
        badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
        icon: <CheckCheck className="w-3 h-3" />,
      };
    case 'read':
      return {
        label: 'Read (Webhook)',
        badgeClass: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
        icon: <Eye className="w-3 h-3" />,
      };
    case 'failed':
      return {
        label: 'Failed',
        badgeClass: 'bg-red-500/15 text-red-300 border-red-500/30',
        icon: <XCircle className="w-3 h-3" />,
      };
    case 'suppressed':
    case 'opted_out':
    case 'skipped':
      return {
        label: status === 'opted_out' ? 'Opted Out' : status === 'suppressed' ? 'Suppressed' : 'Skipped',
        badgeClass: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
        icon: <Ban className="w-3 h-3" />,
      };
    case 'cancelled':
      return {
        label: 'Cancelled',
        badgeClass: 'bg-slate-800 text-slate-400 border-slate-700',
        icon: <XCircle className="w-3 h-3" />,
      };
    default:
      return {
        label: status,
        badgeClass: 'bg-slate-800 text-slate-300 border-slate-700',
        icon: <Activity className="w-3 h-3" />,
      };
  }
}

export const CampaignMonitoringDashboard: React.FC<CampaignMonitoringDashboardProps> = ({
  draft,
  onBack,
}) => {
  const [activeCampaignId, setActiveCampaignId] = useState<string>(draft.id);
  useEffect(() => {
    setActiveCampaignId(draft.id);
  }, [draft.id]);

  const campaignId = activeCampaignId;
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    campaignId
  );

  const [campaign, setCampaign] = useState<(StagingCampaignRecord & Record<string, any>) | null>(null);
  const [recipients, setRecipients] = useState<StagingCampaignRecipient[]>([]);
  const [events, setEvents] = useState<StagingCampaignAuditEvent[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  const [recipientFilter, setRecipientFilter] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [activeSubView, setActiveSubView] = useState<'recipients' | 'events'>('recipients');

  // Ambiguous reconciliation modal state
  const [reconcilingRecipient, setReconcilingRecipient] =
    useState<StagingCampaignRecipient | null>(null);
  const [reconcileAction, setReconcileAction] = useState<'mark_failed' | 'confirm_sent' | 'retry_send'>(
    'mark_failed'
  );
  const [reconcileWamid, setReconcileWamid] = useState('');
  const [reconcileNotes, setReconcileNotes] = useState('');
  const [reconciling, setReconciling] = useState(false);

  const fetchCampaignProgress = useCallback(async () => {
    if (!isUuid) {
      setLoading(false);
      return;
    }
    try {
      const [campData, recData, evtData] = await Promise.all([
        getStagingCampaignDetails(campaignId),
        getStagingCampaignRecipients(campaignId, undefined, 250),
        getStagingCampaignEvents(campaignId),
      ]);
      if (campData) setCampaign(campData as any);
      setRecipients(recData);
      setEvents(evtData);
    } finally {
      setLoading(false);
    }
  }, [campaignId, isUuid]);

  useEffect(() => {
    fetchCampaignProgress();
  }, [fetchCampaignProgress]);

  // Realtime subscription + active campaign polling fallback
  useEffect(() => {
    if (!isUuid) return;

    const channel = crmSupabase
      .channel(`campaign_monitor_${campaignId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'crm_campaigns',
          filter: `id=eq.${campaignId}`,
        },
        () => {
          fetchCampaignProgress();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'crm_campaign_recipients',
          filter: `campaign_id=eq.${campaignId}`,
        },
        () => {
          fetchCampaignProgress();
        }
      )
      .subscribe();

    const shouldPoll =
      campaign?.status === 'running' ||
      campaign?.status === 'scheduled' ||
      campaign?.status === 'queued';
    const intervalId = shouldPoll ? setInterval(fetchCampaignProgress, 4000) : null;

    return () => {
      crmSupabase.removeChannel(channel);
      if (intervalId) clearInterval(intervalId);
    };
  }, [campaignId, isUuid, campaign?.status, fetchCampaignProgress]);

  const handleControl = async (action: 'pause_campaign' | 'resume_campaign' | 'cancel_campaign') => {
    if (action === 'cancel_campaign') {
      const confirmed = window.confirm(
        `Cancel campaign "${campaign?.name || draft.name}"? All remaining queued recipients will be permanently cancelled.`
      );
      if (!confirmed) return;
    }
    setActionLoading(action);
    setStatusFeedback(null);
    try {
      const res = await controlCampaignExecution({ campaignId, action });
      if (!res.success) {
        setStatusFeedback({ type: 'err', text: res.error || `Failed to run ${action}` });
      } else {
        setStatusFeedback({
          type: 'ok',
          text:
            action === 'cancel_campaign'
              ? `Campaign cancelled (${res.cancelledRecipients ?? 0} queued recipient(s) cancelled).`
              : `Campaign transitioned to '${res.status}'.`,
        });
        await fetchCampaignProgress();
      }
    } finally {
      setActionLoading(null);
    }
  };

  const handleDispatchBatch = async () => {
    const isStagingEnv = import.meta.env.VITE_STAGING_MODE === 'true';
    setActionLoading('dispatch');
    setStatusFeedback(null);
    try {
      const res = await invokeStagingWorkerDispatch({
        campaignId,
        batchSize: 50,
        leaseSeconds: 60,
        dryRun: isStagingEnv,
        liveDispatchConfirmed: !isStagingEnv,
      });
      if (!res.success) {
        setStatusFeedback({ type: 'err', text: res.error || 'Worker dispatch failed.' });
      } else {
        setStatusFeedback({
          type: 'ok',
          text: `Worker batch processed: claimed ${res.claimedCount ?? 0}, sent ${res.dispatchedCount ?? 0}, deferred ${res.deferredCount ?? 0}. Status: ${res.campaignStatus || campaign?.status}`,
        });
        await fetchCampaignProgress();
      }
    } finally {
      setActionLoading(null);
    }
  };

  const handleRecoverStaleLeases = async () => {
    setActionLoading('recover');
    setStatusFeedback(null);
    try {
      const res = await invokeStagingRecoverStaleLeases(campaignId);
      if (!res.success) {
        setStatusFeedback({ type: 'err', text: res.error || 'Failed to recover stale leases.' });
      } else {
        setStatusFeedback({
          type: 'ok',
          text: `Lease recovery completed: ${res.recoveredCount ?? 0} expired lease(s) quarantined to sending_unknown.`,
        });
        await fetchCampaignProgress();
      }
    } finally {
      setActionLoading(null);
    }
  };

  const handleSubmitReconciliation = async () => {
    if (!reconcilingRecipient) return;
    setReconciling(true);
    try {
      const res = await reconcileAmbiguousRecipientRecord({
        recipientId: reconcilingRecipient.id,
        action: reconcileAction,
        metaMessageId: reconcileAction === 'confirm_sent' ? reconcileWamid.trim() : undefined,
        notes: reconcileNotes.trim(),
      });
      if (!res.success) {
        setStatusFeedback({ type: 'err', text: res.error || 'Reconciliation failed.' });
        return;
      }
      setStatusFeedback({
        type: 'ok',
        text: `Recipient ${maskPhoneNumber(reconcilingRecipient.normalized_phone)} reconciled (${reconcileAction}).`,
      });
      setReconcilingRecipient(null);
      setReconcileNotes('');
      setReconcileWamid('');
      await fetchCampaignProgress();
    } finally {
      setReconciling(false);
    }
  };

  const metrics = useMemo(() => {
    const total = campaign?.total_recipients ?? 0;
    const eligible = campaign?.eligible_recipients ?? 0;
    const queued = campaign?.queued_count ?? 0;
    const sending = campaign?.sending_count ?? 0;
    const sent = campaign?.sent_count ?? 0;
    const delivered = campaign?.delivered_count ?? 0;
    const read = campaign?.read_count ?? 0;
    const failed = campaign?.failed_count ?? 0;
    const unknown = campaign?.unknown_count ?? 0;
    const excluded = campaign?.excluded_count ?? Math.max(0, total - eligible);
    const optedOut = campaign?.opted_out_count ?? 0;

    const terminalOrAccepted = sent + delivered + read + failed + unknown + optedOut;
    const denominator = Math.max(eligible, 1);
    const progressPct =
      eligible > 0 ? Math.min(100, Math.round((terminalOrAccepted / denominator) * 100)) : 0;

    return {
      total,
      eligible,
      queued,
      sending,
      sent,
      delivered,
      read,
      failed,
      unknown,
      excluded,
      optedOut,
      progressPct,
    };
  }, [campaign]);

  const filteredRecipients = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return recipients.filter((r) => {
      if (recipientFilter !== 'ALL' && r.status !== recipientFilter) return false;
      if (term) {
        const nameMatch = (r.customer_name || '').toLowerCase().includes(term);
        const phoneTail = (r.normalized_phone || '').slice(-4).toLowerCase();
        if (!nameMatch && !phoneTail.includes(term)) return false;
      }
      return true;
    });
  }, [recipients, recipientFilter, searchTerm]);

  const currentStatus = campaign?.status || draft.status || 'draft';
  const canPause = ['running', 'scheduled', 'queued'].includes(currentStatus);
  const canResume = currentStatus === 'paused';
  const canCancel = ['scheduled', 'queued', 'running', 'paused'].includes(currentStatus);
  const canDispatchDryRun = currentStatus === 'running' && metrics.queued > 0;

  const isLiveCampaign =
    Boolean(campaign?.live_confirmed_at) ||
    events.some((e) => e.event_type === 'dispatched_live');
  const isDryRunCampaign =
    !isLiveCampaign &&
    events.some((e) => e.event_type === 'dispatched_mock' || e.event_data?.dry_run === true);

  const handleSendLiveCopy = async () => {
    const optedInRecs = recipients.filter((r) => r.consent_status === 'opted_in');
    if (optedInRecs.length === 0) {
      setStatusFeedback({
        type: 'err',
        text: 'No verified opted-in recipients found on this campaign to send live.',
      });
      return;
    }

    const tmplName = campaign?.template_name || draft.templateName;
    const tmplLang = campaign?.template_language || draft.languageCode;
    const campName = `${(campaign?.name || draft.name).replace(/\s*\(Live\)$/i, '')} (Live)`;

    const confirmed = window.confirm(
      `Send LIVE WhatsApp messages to ${optedInRecs.length} verified opted-in contact(s)?\n\nCampaign: ${campName}\nTemplate: ${tmplName} (${tmplLang})\n\nThis calls Meta Cloud API and sends real WhatsApp messages.`
    );
    if (!confirmed) return;

    setActionLoading('send_live');
    setStatusFeedback(null);
    try {
      const res = await prepareAndExecuteCampaign({
        name: campName,
        description: campaign?.description || `Live dispatch of ${campaign?.name || draft.name}`,
        campaignType: campaign?.campaign_type || 'project_launch',
        templateName: tmplName,
        templateLanguage: tmplLang,
        templateSnapshot: campaign?.template_snapshot,
        variableMappings: campaign?.variable_mappings || draft.variableMappings,
        headerMediaUrl: campaign?.header_media_url || null,
        audienceSource: (campaign?.audience_source as any) || 'combined',
        executionMode: 'send_now',
        timezone: campaign?.timezone || 'Asia/Kolkata',
        dryRun: false,
        liveDispatchConfirmed: true,
        userConfirmedExecution: true,
        recipients: optedInRecs.map((r) => ({
          phone: r.normalized_phone,
          normalizedPhone: r.normalized_phone,
          name: r.customer_name || 'Valued Buyer',
          variables: (r.template_variables as Record<string, string>) || {},
          consentStatus: r.consent_status,
          consentSource: r.consent_source || 'crm_verified',
        })),
      });

      if (!res.success || !res.campaignId) {
        setStatusFeedback({
          type: 'err',
          text: res.error || 'Live WhatsApp dispatch failed or blocked by safety lock.',
        });
        return;
      }

      setStatusFeedback({
        type: 'ok',
        text: `Live dispatch finished: ${res.dispatchedCount ?? 0} accepted by Meta, ${res.failedCount ?? 0} failed, ${res.deferredCount ?? 0} deferred.`,
      });
      setActiveCampaignId(res.campaignId);
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={onBack}
            className="border-slate-700 text-slate-300 hover:bg-slate-800 text-xs flex-shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 mr-1" />
            Back
          </Button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-slate-100 truncate">
                {campaign?.name || draft.name}
              </h2>
              <span
                className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded-full border ${getStatusBadgeClass(
                  currentStatus
                )}`}
              >
                {currentStatus.replace(/_/g, ' ')}
              </span>
              {isDryRunCampaign && (
                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full border bg-amber-500/15 text-amber-300 border-amber-500/40">
                  Dry-Run Simulation (Not Sent to Meta)
                </span>
              )}
              {isLiveCampaign && (
                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full border bg-emerald-500/15 text-emerald-300 border-emerald-500/40">
                  Live Meta Dispatch
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400 mt-1 font-mono">
              <span>Template: {campaign?.template_name || draft.templateName}</span>
              <span>Lang: {campaign?.template_language || draft.languageCode}</span>
              {campaign?.scheduled_at && (
                <span className="text-sky-300 flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  Scheduled: {formatUtcInIst(campaign.scheduled_at)}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Execution Control Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchCampaignProgress}
            disabled={loading}
            className="border-slate-700 text-slate-300 hover:bg-slate-800 text-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>

          {canPause && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleControl('pause_campaign')}
              disabled={actionLoading !== null}
              className="border-amber-500/40 text-amber-300 hover:bg-amber-500/10 text-xs"
            >
              <Pause className="w-3.5 h-3.5 mr-1" />
              Pause
            </Button>
          )}

          {canResume && (
            <Button
              size="sm"
              onClick={() => handleControl('resume_campaign')}
              disabled={actionLoading !== null}
              className="bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-xs"
            >
              <Play className="w-3.5 h-3.5 mr-1" />
              Resume
            </Button>
          )}

          {canCancel && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleControl('cancel_campaign')}
              disabled={actionLoading !== null}
              className="border-red-500/40 text-red-300 hover:bg-red-500/10 text-xs"
            >
              <XCircle className="w-3.5 h-3.5 mr-1" />
              Cancel Campaign
            </Button>
          )}

          {canDispatchDryRun && (
            <Button
              size="sm"
              onClick={handleDispatchBatch}
              disabled={actionLoading !== null}
              className="bg-sky-500 hover:bg-sky-600 text-slate-950 font-bold text-xs"
            >
              {actionLoading === 'dispatch' ? (
                <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5 mr-1" />
              )}
              {import.meta.env.VITE_STAGING_MODE === 'true' ? 'Run Batch (Dry-Run)' : 'Dispatch Queued Batch'}
            </Button>
          )}

          {isDryRunCampaign && recipients.some((r) => r.consent_status === 'opted_in') && (
            <Button
              size="sm"
              onClick={handleSendLiveCopy}
              disabled={actionLoading !== null}
              className="bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-xs"
            >
              {actionLoading === 'send_live' ? (
                <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5 mr-1" />
              )}
              Send This Campaign Live
            </Button>
          )}

          {isUuid && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleRecoverStaleLeases}
              disabled={actionLoading !== null}
              className="border-purple-500/40 text-purple-300 hover:bg-purple-500/10 text-xs"
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1" />
              Recover Leases
            </Button>
          )}
        </div>
      </div>

      {/* Feedback Banner */}
      {statusFeedback && (
        <div
          className={`rounded-xl p-3 text-xs flex items-center gap-2 border ${
            statusFeedback.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
              : 'bg-red-500/10 border-red-500/30 text-red-200'
          }`}
        >
          {statusFeedback.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0" />
          )}
          <span>{statusFeedback.text}</span>
        </div>
      )}

      {!isUuid && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 text-xs text-amber-200 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
          <span>
            This draft only exists in local browser state (ID: <code className="font-mono">{campaignId}</code>) and has not been queued into the backend campaign database yet.
          </span>
        </div>
      )}

      {isDryRunCampaign && (
        <div className="bg-amber-500/10 border border-amber-500/40 rounded-xl p-3.5 text-xs text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
            <span>
              <strong>Dry-Run Simulation Only:</strong> All WAMIDs in this run are synthetic test IDs — <strong>0 real WhatsApp messages were sent to Meta</strong> (which is why Delivered &amp; Read stay 0). Click <strong>Send This Campaign Live</strong> to send real messages to your {recipients.filter((r) => r.consent_status === 'opted_in').length} opted-in contact(s).
            </span>
          </div>
        </div>
      )}

      {/* Delivery Webhook Clarification */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-3 text-xs text-slate-300 flex items-center gap-2.5">
        <ShieldCheck className="w-4 h-4 text-amber-400 flex-shrink-0" />
        <span>
          <strong>Delivery Accuracy Notice:</strong> <span className="text-amber-300 font-semibold">Sent (API Accepted)</span> indicates acceptance by the dispatch layer/API and does <strong>not</strong> mean delivered. <span className="text-emerald-300 font-semibold">Delivered</span> and <span className="text-teal-300 font-semibold">Read</span> reflect verified Meta webhook callbacks.
        </span>
      </div>

      {/* Visual Progress Indicator & 9 Lifecycle Counters */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Dispatch Progress &amp; Delivery Breakdown
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Processed {metrics.sent + metrics.delivered + metrics.read + metrics.failed + metrics.unknown} of{' '}
              {metrics.eligible.toLocaleString()} eligible recipient(s)
            </p>
          </div>
          <span className="text-lg font-extrabold font-mono text-emerald-400">
            {metrics.progressPct}%
          </span>
        </div>

        {/* Multi-segment / progress bar */}
        <div className="w-full h-3 bg-slate-950 border border-slate-800 rounded-full overflow-hidden flex">
          {metrics.eligible > 0 && (
            <>
              <div
                style={{ width: `${(metrics.read / metrics.eligible) * 100}%` }}
                className="bg-teal-400 transition-all duration-300"
                title={`Read: ${metrics.read}`}
              />
              <div
                style={{ width: `${(metrics.delivered / metrics.eligible) * 100}%` }}
                className="bg-emerald-500 transition-all duration-300"
                title={`Delivered: ${metrics.delivered}`}
              />
              <div
                style={{ width: `${(metrics.sent / metrics.eligible) * 100}%` }}
                className="bg-amber-400 transition-all duration-300"
                title={`Sent (API accepted): ${metrics.sent}`}
              />
              <div
                style={{ width: `${(metrics.unknown / metrics.eligible) * 100}%` }}
                className="bg-purple-500 transition-all duration-300"
                title={`Unknown / Ambiguous: ${metrics.unknown}`}
              />
              <div
                style={{ width: `${(metrics.failed / metrics.eligible) * 100}%` }}
                className="bg-red-500 transition-all duration-300"
                title={`Failed: ${metrics.failed}`}
              />
            </>
          )}
        </div>

        {/* 9 Metric Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-9 gap-2.5 text-center">
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
            <span className="text-[10px] text-slate-400 block">Total</span>
            <span className="text-base font-extrabold text-slate-100 font-mono">{metrics.total}</span>
          </div>
          <div className="bg-slate-950 border border-emerald-500/30 rounded-xl p-2.5">
            <span className="text-[10px] text-emerald-300 block">Eligible</span>
            <span className="text-base font-extrabold text-emerald-300 font-mono">{metrics.eligible}</span>
          </div>
          <div className="bg-slate-950 border border-indigo-500/30 rounded-xl p-2.5">
            <span className="text-[10px] text-indigo-300 block">Queued</span>
            <span className="text-base font-extrabold text-indigo-300 font-mono">{metrics.queued}</span>
          </div>
          <div className="bg-slate-950 border border-amber-500/30 rounded-xl p-2.5">
            <span className="text-[10px] text-amber-300 block">Sent (API)</span>
            <span className="text-base font-extrabold text-amber-300 font-mono">{metrics.sent}</span>
          </div>
          <div className="bg-slate-950 border border-emerald-500/30 rounded-xl p-2.5">
            <span className="text-[10px] text-emerald-400 block">Delivered</span>
            <span className="text-base font-extrabold text-emerald-400 font-mono">{metrics.delivered}</span>
          </div>
          <div className="bg-slate-950 border border-teal-500/30 rounded-xl p-2.5">
            <span className="text-[10px] text-teal-300 block">Read</span>
            <span className="text-base font-extrabold text-teal-300 font-mono">{metrics.read}</span>
          </div>
          <div className="bg-slate-950 border border-red-500/30 rounded-xl p-2.5">
            <span className="text-[10px] text-red-400 block">Failed</span>
            <span className="text-base font-extrabold text-red-400 font-mono">{metrics.failed}</span>
          </div>
          <div className="bg-slate-950 border border-purple-500/30 rounded-xl p-2.5">
            <span className="text-[10px] text-purple-300 block">Unknown</span>
            <span className="text-base font-extrabold text-purple-300 font-mono">{metrics.unknown}</span>
          </div>
          <div className="bg-slate-950 border border-orange-500/30 rounded-xl p-2.5">
            <span className="text-[10px] text-orange-300 block">Excluded</span>
            <span className="text-base font-extrabold text-orange-300 font-mono">
              {metrics.excluded + metrics.optedOut}
            </span>
          </div>
        </div>
      </div>

      {/* Sub-navigation Tabs (Recipients vs Events) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant={activeSubView === 'recipients' ? 'default' : 'outline'}
            onClick={() => setActiveSubView('recipients')}
            className={
              activeSubView === 'recipients'
                ? 'bg-amber-500 text-slate-950 font-bold text-xs'
                : 'border-slate-700 text-slate-300 text-xs'
            }
          >
            Recipients ({recipients.length})
          </Button>
          <Button
            size="sm"
            variant={activeSubView === 'events' ? 'default' : 'outline'}
            onClick={() => setActiveSubView('events')}
            className={
              activeSubView === 'events'
                ? 'bg-amber-500 text-slate-950 font-bold text-xs'
                : 'border-slate-700 text-slate-300 text-xs'
            }
          >
            Audit Timeline ({events.length})
          </Button>
        </div>

        {activeSubView === 'recipients' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
              <Input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Name or last 4 digits..."
                className="pl-8 bg-slate-900 border-slate-800 text-slate-200 text-xs h-8 w-44"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-slate-500" />
              <select
                value={recipientFilter}
                onChange={(e) => setRecipientFilter(e.target.value)}
                className="bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-200 px-2.5 h-8"
              >
                <option value="ALL">All Statuses</option>
                <option value="queued">Queued</option>
                <option value="sent">Sent (API)</option>
                <option value="delivered">Delivered</option>
                <option value="read">Read</option>
                <option value="failed">Failed</option>
                <option value="sending_unknown">Unknown / Ambiguous</option>
                <option value="suppressed">Suppressed</option>
                <option value="opted_out">Opted Out</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Subview 1: Recipient-Level Dispatch Table */}
      {activeSubView === 'recipients' ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
          {filteredRecipients.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              {loading
                ? 'Loading campaign recipient status records...'
                : 'No recipient rows match the selected filter.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950 text-[10px] font-mono uppercase text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Contact</th>
                    <th className="py-3 px-4">Masked Phone</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Failure Reason / Ref</th>
                    <th className="py-3 px-4">Last Updated (IST)</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filteredRecipients.map((rec) => {
                    const meta = getRecipientStatusMeta(rec.status);
                    return (
                      <tr key={rec.id} className="hover:bg-slate-950/60">
                        <td className="py-3 px-4 font-semibold text-slate-200">
                          {rec.customer_name || 'Valued Buyer'}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-300 whitespace-nowrap">
                          {maskPhoneNumber(rec.normalized_phone)}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-semibold whitespace-nowrap ${meta.badgeClass}`}
                          >
                            {meta.icon}
                            {meta.label}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-[11px] max-w-xs">
                          {rec.last_error_message ? (
                            <span className="text-red-300">
                              {rec.last_error_code ? `[${rec.last_error_code}] ` : ''}
                              {rec.last_error_message}
                            </span>
                          ) : rec.meta_message_id ? (
                            <span className="font-mono text-slate-400 truncate block max-w-[200px]">
                              {rec.meta_message_id}
                            </span>
                          ) : (
                            <span className="text-slate-600">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                          {formatUtcInIst(rec.updated_at)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {rec.status === 'sending_unknown' ? (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setReconcilingRecipient(rec);
                                setReconcileAction('mark_failed');
                                setReconcileNotes('');
                                setReconcileWamid('');
                              }}
                              className="border-purple-500/40 text-purple-300 hover:bg-purple-500/10 text-[11px] h-7 px-2.5"
                            >
                              <ShieldAlert className="w-3 h-3 mr-1" />
                              Reconcile
                            </Button>
                          ) : (
                            <span className="text-slate-600 text-[10px]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        /* Subview 2: Audit Event Log */
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
          {events.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">
              No execution events recorded yet.
            </div>
          ) : (
            events.map((evt) => (
              <div
                key={evt.id}
                className="bg-slate-950 border border-slate-800/80 rounded-xl p-3 text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold uppercase text-[11px] text-amber-400">
                    {evt.event_type}
                  </span>
                  <span className="font-mono text-[10px] text-slate-500">
                    {formatUtcInIst(evt.created_at)}
                  </span>
                </div>
                {evt.event_data && (
                  <pre className="text-[10px] text-slate-400 bg-slate-900/70 p-2 rounded overflow-x-auto font-mono">
                    {JSON.stringify(evt.event_data, null, 2)}
                  </pre>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Ambiguous Recipient Reconciliation Modal */}
      {reconcilingRecipient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4">
          <div className="bg-slate-900 border border-purple-500/40 rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2 text-purple-300 font-bold text-sm">
              <AlertOctagon className="w-4 h-4" />
              Manual Ambiguous Dispatch Reconciliation
            </div>
            <p className="text-xs text-slate-300">
              Recipient <strong className="font-mono">{maskPhoneNumber(reconcilingRecipient.normalized_phone)}</strong> timed out before Meta confirmed receipt. Never auto-retry without verification.
            </p>
            <div className="space-y-2 text-xs">
              <label className="text-slate-400 font-semibold block">Resolution Action</label>
              <select
                value={reconcileAction}
                onChange={(e) => setReconcileAction(e.target.value as any)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-slate-200"
              >
                <option value="mark_failed">Mark Failed (Confirmed non-delivery)</option>
                <option value="confirm_sent">Confirm Sent (Provide Meta wamid)</option>
                <option value="retry_send">Re-queue for Send (Admin confirmed safe)</option>
              </select>

              {reconcileAction === 'confirm_sent' && (
                <div>
                  <label className="text-slate-400 font-semibold block mb-1">Meta Message ID</label>
                  <Input
                    value={reconcileWamid}
                    onChange={(e) => setReconcileWamid(e.target.value)}
                    placeholder="wamid.HBgM..."
                    className="bg-slate-950 border-slate-700 text-slate-200 text-xs font-mono"
                  />
                </div>
              )}

              <div>
                <label className="text-slate-400 font-semibold block mb-1">
                  Audit Notes (min 10 chars)
                </label>
                <Input
                  value={reconcileNotes}
                  onChange={(e) => setReconcileNotes(e.target.value)}
                  placeholder="Verified in Meta delivery logs..."
                  className="bg-slate-950 border-slate-700 text-slate-200 text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setReconcilingRecipient(null)}
                disabled={reconciling}
                className="border-slate-700 text-slate-300 text-xs"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleSubmitReconciliation}
                disabled={reconciling || reconcileNotes.trim().length < 10}
                className="bg-purple-500 hover:bg-purple-600 text-white font-bold text-xs"
              >
                {reconciling ? 'Saving...' : 'Submit Reconciliation'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
