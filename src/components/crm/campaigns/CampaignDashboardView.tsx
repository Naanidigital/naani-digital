// src/components/crm/campaigns/CampaignDashboardView.tsx
// ==============================================================================
// Operational Campaign Dashboard (Stage 5D)
// Displays real-time metrics, statuses, and telemetry from Staging DB
// ==============================================================================

import React, { useState, useEffect } from 'react';
import {
  Activity,
  Send,
  Users,
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  ShieldAlert,
  ShieldCheck,
  Plus,
  RotateCw,
  Eye,
  CheckCheck,
  FileSpreadsheet,
  BookOpen,
  ArrowRight,
  Server
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CRM_PROJECT_REF, IS_CRM_STAGING } from '@/integrations/supabase/crmClient';
import {
  getStagingDashboardMetrics,
  getStagingCampaigns,
  StagingDashboardMetrics,
  StagingCampaignRecord
} from '@/lib/campaignStagingService';

interface CampaignDashboardViewProps {
  onNavigateToTab: (tab: string) => void;
  onMonitorCampaign: (campaign: StagingCampaignRecord) => void;
}

export const CampaignDashboardView: React.FC<CampaignDashboardViewProps> = ({
  onNavigateToTab,
  onMonitorCampaign,
}) => {
  const [metrics, setMetrics] = useState<StagingDashboardMetrics | null>(null);
  const [recentCampaigns, setRecentCampaigns] = useState<StagingCampaignRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const [m, c] = await Promise.all([
        getStagingDashboardMetrics(),
        getStagingCampaigns(),
      ]);
      setMetrics(m);
      setRecentCampaigns(c.slice(0, 5));
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'draft':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono bg-slate-100 text-slate-700 border border-[#E2E8F0]">
            <Clock className="w-3 h-3 text-[#64748B]" /> Draft
          </span>
        );
      case 'running':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono bg-blue-50 text-blue-700 border border-blue-200 animate-pulse font-bold">
            <Activity className="w-3 h-3" /> Running
          </span>
        );
      case 'paused':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono bg-amber-50 text-amber-800 border border-amber-200">
            <Clock className="w-3 h-3 text-amber-700" /> Paused
          </span>
        );
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3 h-3 text-emerald-700" /> Completed
          </span>
        );
      case 'cancelled':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono bg-slate-100 text-[#64748B] border border-[#E2E8F0]">
            Cancelled
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono bg-slate-100 text-slate-700 border border-[#E2E8F0]">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Production CRM Safe Dispatch Banner */}
      <div className="bg-gradient-to-r from-emerald-950/40 via-slate-900 to-slate-900 border border-emerald-200 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xl">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center flex-shrink-0 mt-0.5">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span
                className={`text-xs font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${
                  IS_CRM_STAGING
                    ? 'text-amber-800 bg-amber-50 border-amber-200'
                    : 'text-emerald-700 bg-emerald-50 border-emerald-200'
                }`}
              >
                {IS_CRM_STAGING ? 'STAGING CRM — SAFE DRY-RUN MODE' : 'PRODUCTION CRM — SAFE DISPATCH MODE'}
              </span>
              <span className="text-xs font-mono text-[#64748B]">
                Target:{' '}
                <code className={IS_CRM_STAGING ? 'text-amber-700 font-bold' : 'text-emerald-700 font-bold'}>
                  {CRM_PROJECT_REF}
                </code>
              </span>
            </div>
            <p className="text-xs text-slate-700 mt-1">
              WhatsApp campaign manager with atomic queue leasing, consent verification, suppression enforcement, and 60s recipient pacing.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-center">
          <Button
            size="sm"
            variant="outline"
            onClick={loadData}
            disabled={loading}
            className="border-[#E2E8F0] bg-slate-100 text-[#172033] hover:bg-slate-200 text-xs h-8"
          >
            <RotateCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button
            size="sm"
            onClick={() => onNavigateToTab('create')}
            className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs h-8 px-3 rounded-lg flex items-center gap-1.5 shadow"
          >
            <Plus className="w-4 h-4" />
            New Campaign
          </Button>
        </div>
      </div>

      {/* Row 1: Campaign Lifecycle Overview Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 shadow-lg">
          <span className="text-[11px] text-[#64748B] block font-medium">Total Campaigns</span>
          <div className="text-2xl font-black text-[#172033] font-mono mt-1">
            {metrics?.totalCampaigns ?? 0}
          </div>
          <span className="text-[10px] text-[#64748B] mt-0.5 block">
            {IS_CRM_STAGING ? 'Configured in staging' : 'Configured in production'}
          </span>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 shadow-lg">
          <span className="text-[11px] text-[#64748B] block font-medium">Draft Campaigns</span>
          <div className="text-2xl font-black text-slate-700 font-mono mt-1">
            {metrics?.draftCampaigns ?? 0}
          </div>
          <span className="text-[10px] text-[#64748B] mt-0.5 block">Pending dispatch</span>
        </div>

        <div className="bg-white border border-blue-200 rounded-2xl p-4 shadow-lg">
          <span className="text-[11px] text-blue-700 block font-medium">Running Campaigns</span>
          <div className="text-2xl font-black text-blue-700 font-mono mt-1 flex items-center gap-2">
            {metrics?.runningCampaigns ?? 0}
            {(metrics?.runningCampaigns ?? 0) > 0 && (
              <span className="w-2 h-2 rounded-full bg-blue-400 animate-ping inline-block" />
            )}
          </div>
          <span className="text-[10px] text-blue-700/70 mt-0.5 block">Active worker queue</span>
        </div>

        <div className="bg-white border border-amber-200 rounded-2xl p-4 shadow-lg">
          <span className="text-[11px] text-amber-700 block font-medium">Paused Campaigns</span>
          <div className="text-2xl font-black text-amber-800 font-mono mt-1">
            {metrics?.pausedCampaigns ?? 0}
          </div>
          <span className="text-[10px] text-amber-700 mt-0.5 block">Temporarily halted</span>
        </div>

        <div className="bg-white border border-emerald-200 rounded-2xl p-4 shadow-lg">
          <span className="text-[11px] text-emerald-700 block font-medium">Completed Campaigns</span>
          <div className="text-2xl font-black text-emerald-700 font-mono mt-1">
            {metrics?.completedCampaigns ?? 0}
          </div>
          <span className="text-[10px] text-emerald-700 mt-0.5 block">Queue fully processed</span>
        </div>
      </div>

      {/* Row 2: Recipient Telemetry & Delivery Breakdown (Section 4 Requirements) */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
          <div>
            <h3 className="text-sm font-bold text-[#172033] flex items-center gap-2">
              <Activity className="w-4 h-4 text-amber-700" />
              Recipient Dispatch Telemetry & Funnel
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              Aggregated recipient lifecycle counters directly from PostgreSQL table <code className="text-slate-700">crm_campaigns</code>.
            </p>
          </div>
          <div className="text-xs font-mono text-[#64748B] flex items-center gap-3">
            <span>Total Recipient Pool: <strong className="text-[#172033]">{metrics?.totalRecipients ?? 0}</strong></span>
            <span>•</span>
            <span>Eligible Consent: <strong className="text-emerald-700">{metrics?.eligibleRecipients ?? 0}</strong></span>
          </div>
        </div>

        {/* 8 Status Telemetry Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
          {/* 1. Queued */}
          <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3">
            <span className="text-[10px] uppercase font-mono text-[#64748B] block">Queued</span>
            <div className="text-lg font-bold text-[#172033] font-mono mt-1">
              {metrics?.queuedRecipients ?? 0}
            </div>
            <span className="text-[9px] text-[#64748B] block">Waiting worker</span>
          </div>

          {/* 2. Sending */}
          <div className="bg-[#F8FAFC] border border-blue-200 rounded-xl p-3">
            <span className="text-[10px] uppercase font-mono text-blue-700 block">Sending</span>
            <div className="text-lg font-bold text-blue-700 font-mono mt-1">
              {metrics?.sendingRecipients ?? 0}
            </div>
            <span className="text-[9px] text-blue-700/70 block">Leased active</span>
          </div>

          {/* 3. Sent */}
          <div className="bg-[#F8FAFC] border border-sky-200 rounded-xl p-3">
            <span className="text-[10px] uppercase font-mono text-sky-700 block">Sent</span>
            <div className="text-lg font-bold text-sky-700 font-mono mt-1">
              {metrics?.sentMessages ?? 0}
            </div>
            <span className="text-[9px] text-sky-700/70 block">Simulated WAMID</span>
          </div>

          {/* 4. Delivered */}
          <div className="bg-[#F8FAFC] border border-emerald-200 rounded-xl p-3">
            <span className="text-[10px] uppercase font-mono text-emerald-700 block">Delivered</span>
            <div className="text-lg font-bold text-emerald-700 font-mono mt-1">
              {metrics?.deliveredMessages ?? 0}
            </div>
            <span className="text-[9px] text-emerald-700 block">Handset ACK</span>
          </div>

          {/* 5. Read */}
          <div className="bg-[#F8FAFC] border border-emerald-200 rounded-xl p-3">
            <span className="text-[10px] uppercase font-mono text-emerald-700 block font-semibold">Read</span>
            <div className="text-lg font-bold text-emerald-700 font-mono mt-1">
              {metrics?.readMessages ?? 0}
            </div>
            <span className="text-[9px] text-emerald-700 block">Read receipt</span>
          </div>

          {/* 6. Failed */}
          <div className="bg-[#F8FAFC] border border-red-200 rounded-xl p-3">
            <span className="text-[10px] uppercase font-mono text-red-600 block">Failed</span>
            <div className="text-lg font-bold text-red-600 font-mono mt-1">
              {metrics?.failedMessages ?? 0}
            </div>
            <span className="text-[9px] text-red-600 block">Terminal error</span>
          </div>

          {/* 7. Skipped */}
          <div className="bg-[#F8FAFC] border border-purple-200 rounded-xl p-3">
            <span className="text-[10px] uppercase font-mono text-purple-700 block">Skipped</span>
            <div className="text-lg font-bold text-purple-700 font-mono mt-1">
              {metrics?.skippedRecipients ?? 0}
            </div>
            <span className="text-[9px] text-purple-700/70 block">No opt-in / DND</span>
          </div>

          {/* 8. Sending Unknown */}
          <div className="bg-[#F8FAFC] border border-amber-200 rounded-xl p-3">
            <span className="text-[10px] uppercase font-mono text-amber-700 block font-bold flex items-center gap-1">
              <AlertTriangle className="w-2.5 h-2.5" />
              Unknown
            </span>
            <div className="text-lg font-bold text-amber-800 font-mono mt-1">
              {metrics?.unknownStatusCount ?? 0}
            </div>
            <span className="text-[9px] text-amber-700 block">Timeout isolated</span>
          </div>
        </div>
      </div>

      {/* Row 3: Active & Recent Campaigns Table */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
          <div>
            <h3 className="text-sm font-bold text-[#172033] flex items-center gap-2">
              <Send className="w-4 h-4 text-amber-700" />
              {IS_CRM_STAGING ? 'Recent Staging Campaigns' : 'Recent Production Campaigns'}
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              Live campaigns persisted in PostgreSQL on project <code className="text-slate-700">{CRM_PROJECT_REF}</code>.
            </p>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => onNavigateToTab('history')}
            className="text-xs text-amber-700 hover:text-amber-800 h-8 flex items-center gap-1"
          >
            View Full History
            <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        </div>

        {recentCampaigns.length === 0 ? (
          <div className="p-8 text-center bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl space-y-3">
            <div className="w-10 h-10 rounded-full bg-slate-100 text-[#64748B] flex items-center justify-center mx-auto">
              <Send className="w-5 h-5" />
            </div>
            <div className="text-sm font-semibold text-slate-700">No campaigns created yet</div>
            <p className="text-xs text-[#64748B] max-w-sm mx-auto">
              Get started by creating your first WhatsApp campaign draft using the guided 7-step composer.
            </p>
            <Button
              size="sm"
              onClick={() => onNavigateToTab('create')}
              className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs"
            >
              Launch Campaign Wizard
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-[#F8FAFC] text-[#64748B] uppercase text-[10px] font-mono border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-2.5 px-3">Campaign Name</th>
                  <th className="py-2.5 px-3">Template</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Recipients</th>
                  <th className="py-2.5 px-3 text-right">Eligible</th>
                  <th className="py-2.5 px-3 text-right">Sent (Mock)</th>
                  <th className="py-2.5 px-3 text-right">Delivered</th>
                  <th className="py-2.5 px-3 text-right">Unknown</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-sans">
                {recentCampaigns.map((camp) => (
                  <tr key={camp.id} className="hover:bg-slate-100 transition-colors">
                    <td className="py-3 px-3">
                      <div className="font-semibold text-[#172033]">{camp.name}</div>
                      <div className="text-[10px] text-[#64748B] font-mono mt-0.5">
                        {new Date(camp.created_at).toLocaleString()}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-mono text-slate-700 text-[11px]">{camp.template_name}</div>
                      <div className="text-[10px] text-[#64748B] uppercase">{camp.template_language}</div>
                    </td>
                    <td className="py-3 px-3">{getStatusBadge(camp.status)}</td>
                    <td className="py-3 px-3 text-right font-mono font-medium">{camp.total_recipients}</td>
                    <td className="py-3 px-3 text-right font-mono text-emerald-700 font-semibold">{camp.eligible_recipients}</td>
                    <td className="py-3 px-3 text-right font-mono text-sky-700">{camp.sent_count}</td>
                    <td className="py-3 px-3 text-right font-mono text-emerald-700">{camp.delivered_count}</td>
                    <td className="py-3 px-3 text-right font-mono text-amber-700">{camp.unknown_count}</td>
                    <td className="py-3 px-3 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onMonitorCampaign(camp)}
                        className="h-7 text-xs border-amber-200 text-amber-800 hover:bg-amber-50 font-semibold"
                      >
                        Inspect / Dispatch
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Row 4: Quick Workflow Navigation Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div
          onClick={() => onNavigateToTab('create')}
          className="bg-white border border-[#E2E8F0] hover:border-amber-200 rounded-2xl p-5 cursor-pointer transition-all hover:shadow-xl group"
        >
          <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
            <Plus className="w-5 h-5" />
          </div>
          <h4 className="text-sm font-bold text-[#172033] group-hover:text-amber-700 transition-colors">
            7-Step Campaign Composer
          </h4>
          <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
            Create high-converting WhatsApp campaigns with approved templates, variable mapping, and live preview.
          </p>
        </div>

        <div
          onClick={() => onNavigateToTab('imports')}
          className="bg-white border border-[#E2E8F0] hover:border-amber-200 rounded-2xl p-5 cursor-pointer transition-all hover:shadow-xl group"
        >
          <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <h4 className="text-sm font-bold text-[#172033] group-hover:text-amber-700 transition-colors">
            CSV & Excel Ingestion
          </h4>
          <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
            Upload contact lists with automatic column detection, E.164 normalization, and strict opt-in consent gating.
          </p>
        </div>

        <div
          onClick={() => onNavigateToTab('templates')}
          className="bg-white border border-[#E2E8F0] hover:border-amber-200 rounded-2xl p-5 cursor-pointer transition-all hover:shadow-xl group"
        >
          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
            <BookOpen className="w-5 h-5" />
          </div>
          <h4 className="text-sm font-bold text-[#172033] group-hover:text-amber-700 transition-colors">
            Meta Approved Templates
          </h4>
          <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
            Browse Meta-approved templates across English, Telugu, and Hindi with interactive phone preview.
          </p>
        </div>
      </div>
    </div>
  );
};
