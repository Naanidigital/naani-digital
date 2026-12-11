import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Globe,
  Loader2,
  Send,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import {
  CampaignAudienceStats,
  WhatsAppTemplate,
} from '@/lib/campaignComposer/types';
import {
  CRM_DEFAULT_TIMEZONE,
  getDefaultIstScheduleInputs,
  validateFutureIstSchedule,
} from '@/lib/campaignComposer/timezoneUtils';

export interface CampaignExecutionModalProps {
  isOpen: boolean;
  mode: 'send_now' | 'scheduled';
  campaignName: string;
  template: WhatsAppTemplate | undefined;
  templateStatus?: string;
  languageCode: string;
  audienceStats: CampaignAudienceStats;
  previewBodyText: string;
  previewHeaderText?: string;
  previewHeaderImageUrl?: string | null;
  isSubmitting: boolean;
  executionError: string | null;
  onClose: () => void;
  onConfirm: (options: {
    mode: 'send_now' | 'scheduled';
    scheduledAtUtc: string | null;
    timezone: string;
    dryRun: boolean;
    liveDispatchConfirmed: boolean;
    userConfirmedExecution: boolean;
  }) => Promise<void>;
}

export const CampaignExecutionModal: React.FC<CampaignExecutionModalProps> = ({
  isOpen,
  mode,
  campaignName,
  template,
  templateStatus,
  languageCode,
  audienceStats,
  previewBodyText,
  previewHeaderText,
  previewHeaderImageUrl,
  isSubmitting,
  executionError,
  onClose,
  onConfirm,
}) => {
  const defaults = getDefaultIstScheduleInputs();
  const [scheduleDate, setScheduleDate] = useState(defaults.date);
  const [scheduleTime, setScheduleTime] = useState(defaults.time);
  const [minDate] = useState(defaults.minDate);
  const [userConfirmed, setUserConfirmed] = useState(false);
  const [dispatchMode, setDispatchMode] = useState<'dry_run' | 'live'>('dry_run');

  useEffect(() => {
    if (isOpen) {
      const fresh = getDefaultIstScheduleInputs();
      setScheduleDate(fresh.date);
      setScheduleTime(fresh.time);
      setUserConfirmed(false);
      setDispatchMode('dry_run');
    }
  }, [isOpen, mode]);

  if (!isOpen) return null;

  const totalSelected = audienceStats.totalContacts;
  const eligibleCount = audienceStats.eligibleAudience;
  const ineligibleCount = Math.max(0, totalSelected - eligibleCount);

  const exclusionReasons = [
    { label: 'Unverified / missing consent', count: audienceStats.unverifiedContacts },
    { label: 'Opted-out / suppressed', count: audienceStats.suppressedContacts },
    { label: 'Invalid E.164 phone number', count: audienceStats.invalidPhoneContacts || 0 },
    { label: 'Duplicate phone numbers', count: audienceStats.duplicateContacts },
    { label: 'Excluded by audience filters', count: audienceStats.filterExcludedContacts || 0 },
  ].filter((r) => r.count > 0);

  const resolvedTemplateName =
    template?.name || (template as any)?.template_name || 'None selected';
  const activeTranslationMatch =
    template?.translations?.find((t) => t.code === languageCode) || template?.translations?.[0];
  const resolvedTemplateStatus = String(
    templateStatus || activeTranslationMatch?.status || (template as any)?.status || 'UNKNOWN'
  ).toUpperCase();
  const isTemplateApproved = resolvedTemplateStatus === 'APPROVED';
  const scheduleCheck =
    mode === 'scheduled'
      ? validateFutureIstSchedule(scheduleDate, scheduleTime)
      : { isValid: true, scheduledAtUtc: null, scheduledIstDisplay: '', error: undefined };

  const canConfirm =
    !isSubmitting &&
    isTemplateApproved &&
    eligibleCount > 0 &&
    userConfirmed &&
    (mode === 'send_now' || scheduleCheck.isValid);

  const handleConfirmClick = async () => {
    if (!canConfirm) return;
    await onConfirm({
      mode,
      scheduledAtUtc: mode === 'scheduled' ? scheduleCheck.scheduledAtUtc : null,
      timezone: CRM_DEFAULT_TIMEZONE,
      dryRun: dispatchMode === 'dry_run',
      liveDispatchConfirmed: dispatchMode === 'live',
      userConfirmedExecution: true,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="campaign-execution-modal-title"
    >
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-2xl my-auto shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-4 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                mode === 'send_now'
                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                  : 'bg-sky-500/15 text-sky-400 border border-sky-500/30'
              }`}
            >
              {mode === 'send_now' ? <Send className="w-4 h-4" /> : <Calendar className="w-4 h-4" />}
            </div>
            <div>
              <h3
                id="campaign-execution-modal-title"
                className="text-sm sm:text-base font-bold text-slate-100"
              >
                {mode === 'send_now' ? 'Confirm Send Campaign Now' : 'Schedule WhatsApp Campaign'}
              </h3>
              <p className="text-[11px] text-slate-400">
                {mode === 'send_now'
                  ? 'Queue verified recipients for backend worker dispatch'
                  : 'Schedule backend pg_cron execution in Asia/Kolkata'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close confirmation dialog"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Campaign & Approved Template Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-950 border border-slate-800 rounded-xl p-3.5 text-xs">
            <div>
              <span className="text-[10px] uppercase font-mono text-slate-500 block">Campaign</span>
              <span className="font-bold text-slate-100 break-words">{campaignName}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-mono text-slate-500 block">
                Approved Template
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-mono text-amber-400 font-semibold">
                  {resolvedTemplateName}
                </span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${
                    isTemplateApproved
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'bg-red-500/15 text-red-300 border border-red-500/30'
                  }`}
                >
                  {resolvedTemplateStatus}
                </span>
              </div>
            </div>
            <div>
              <span className="text-[10px] uppercase font-mono text-slate-500 block">Language</span>
              <span className="font-mono text-slate-200">{languageCode}</span>
            </div>
          </div>

          {/* Recipient Eligibility Counts & Exclusion Reasons */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-amber-400" />
                Audience Validation Summary
              </span>
              <span className="text-[11px] font-mono text-slate-400">
                Server re-validates on submit
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5">
                <span className="text-[10px] text-slate-400 block">Selected Contacts</span>
                <span className="text-base font-extrabold text-slate-100 font-mono">
                  {totalSelected.toLocaleString()}
                </span>
              </div>
              <div className="bg-emerald-950/30 border border-emerald-500/30 rounded-lg p-2.5">
                <span className="text-[10px] text-emerald-300 block">Eligible Contacts</span>
                <span className="text-base font-extrabold text-emerald-300 font-mono">
                  {eligibleCount.toLocaleString()}
                </span>
              </div>
              <div className="bg-amber-950/20 border border-amber-500/30 rounded-lg p-2.5">
                <span className="text-[10px] text-amber-300 block">Excluded Contacts</span>
                <span className="text-base font-extrabold text-amber-300 font-mono">
                  {ineligibleCount.toLocaleString()}
                </span>
              </div>
            </div>

            {exclusionReasons.length > 0 && (
              <div className="border-t border-slate-800 pt-2.5">
                <span className="text-[10px] font-mono uppercase text-slate-500 block mb-1.5">
                  Exclusion Reasons
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                  {exclusionReasons.map((reason) => (
                    <div
                      key={reason.label}
                      className="flex items-center justify-between bg-slate-900/70 border border-slate-800/80 rounded px-2.5 py-1.5"
                    >
                      <span className="text-slate-300">{reason.label}</span>
                      <span className="font-mono font-bold text-amber-300">{reason.count}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Schedule Picker Section */}
          {mode === 'scheduled' && (
            <div className="bg-slate-950 border border-sky-500/30 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-sky-300 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  Schedule Date &amp; Time
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-sky-500/10 text-sky-300 border border-sky-500/30 flex items-center gap-1">
                  <Globe className="w-3 h-3" />
                  Timezone: Asia/Kolkata (IST)
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="campaign-schedule-date"
                    className="text-[11px] font-semibold text-slate-300 block mb-1"
                  >
                    Date (IST)
                  </label>
                  <Input
                    id="campaign-schedule-date"
                    type="date"
                    min={minDate}
                    value={scheduleDate}
                    onChange={(e) => setScheduleDate(e.target.value)}
                    className="bg-slate-900 border-slate-700 text-slate-100 text-xs"
                  />
                </div>
                <div>
                  <label
                    htmlFor="campaign-schedule-time"
                    className="text-[11px] font-semibold text-slate-300 block mb-1"
                  >
                    Time (IST, 24-hour)
                  </label>
                  <Input
                    id="campaign-schedule-time"
                    type="time"
                    value={scheduleTime}
                    onChange={(e) => setScheduleTime(e.target.value)}
                    className="bg-slate-900 border-slate-700 text-slate-100 text-xs"
                  />
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-lg p-3 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Scheduled Preview (IST):</span>
                  <span className="font-bold text-slate-100">
                    {scheduleCheck.scheduledIstDisplay}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-slate-500">Backend Storage (UTC):</span>
                  <span className="font-mono text-slate-400">
                    {scheduleCheck.scheduledAtUtc || 'Invalid'}
                  </span>
                </div>
              </div>

              {!scheduleCheck.isValid && scheduleCheck.error && (
                <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-2.5 text-[11px] text-red-300 flex items-center gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 text-red-400 flex-shrink-0" />
                  <span>{scheduleCheck.error}</span>
                </div>
              )}
            </div>
          )}

          {/* Message Preview */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2">
            <span className="text-[10px] font-mono uppercase text-slate-400 block">
              WhatsApp Message Preview
            </span>
            <div className="bg-emerald-950/20 border border-emerald-800/40 rounded-xl p-3 text-xs text-slate-200 space-y-1.5">
              {previewHeaderImageUrl && (
                <img
                  src={previewHeaderImageUrl}
                  alt="Template Header"
                  className="w-full max-h-36 object-cover rounded-lg border border-slate-800 mb-1.5"
                />
              )}
              {previewHeaderText && (
                <p className="font-bold text-slate-100">{previewHeaderText}</p>
              )}
              <p className="whitespace-pre-line leading-relaxed">{previewBodyText}</p>
            </div>
          </div>

          {/* Server-Controlled Execution Safety Mode */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                Dispatch Execution Mode
              </span>
              <span className="text-[10px] font-mono text-slate-400">
                Server flag enforced on backend
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setDispatchMode('dry_run')}
                className={`text-left p-3 rounded-lg border transition-all ${
                  dispatchMode === 'dry_run'
                    ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <div className="font-bold">Dry-Run Simulation</div>
                <div className="text-[11px] opacity-80 mt-0.5">
                  Records audit &amp; queue transitions without calling Meta /messages.
                </div>
              </button>

              <button
                type="button"
                onClick={() => setDispatchMode('live')}
                className={`text-left p-3 rounded-lg border transition-all ${
                  dispatchMode === 'live'
                    ? 'bg-amber-500/10 border-amber-500/40 text-amber-200'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <div className="font-bold">Live WhatsApp Dispatch</div>
                <div className="text-[11px] opacity-80 mt-0.5">
                  Requires production &amp; server-side live dispatch authorization.
                </div>
              </button>
            </div>

            {dispatchMode === 'live' && (
              <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-2.5 text-[11px] text-amber-200 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
                <span>
                  Backend safety locks reject live sends automatically in staging or whenever server-side live dispatch is disabled.
                </span>
              </div>
            )}
          </div>

          {/* Explicit Confirmation Checkbox */}
          <label className="flex items-start gap-2.5 bg-slate-950 border border-slate-700 rounded-xl p-3.5 cursor-pointer text-xs text-slate-200">
            <input
              type="checkbox"
              checked={userConfirmed}
              onChange={(e) => setUserConfirmed(e.target.checked)}
              className="mt-0.5 accent-emerald-500 w-4 h-4 rounded"
            />
            <span>
              I confirm {mode === 'send_now' ? 'queueing and starting' : 'scheduling'} campaign{' '}
              <strong className="text-amber-300">{campaignName}</strong> for{' '}
              <strong className="text-emerald-300">{eligibleCount.toLocaleString()} eligible contact(s)</strong>{' '}
              ({ineligibleCount.toLocaleString()} excluded) in{' '}
              <strong>{dispatchMode === 'dry_run' ? 'Dry-Run Mode' : 'Live Dispatch Mode'}</strong>.
            </span>
          </label>

          {!isTemplateApproved && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-xs text-red-300 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>
                Only Meta-approved templates can be queued or scheduled. Current template status: {resolvedTemplateStatus}.
              </span>
            </div>
          )}

          {executionError && (
            <div className="bg-red-500/10 border border-red-500/40 rounded-lg p-3 text-xs text-red-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
              <span>{executionError}</span>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-4 bg-slate-950/80 border-t border-slate-800 flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={isSubmitting}
            className="border-slate-700 text-slate-300 hover:bg-slate-800 text-xs"
          >
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={handleConfirmClick}
            disabled={!canConfirm}
            className={`text-slate-950 font-bold text-xs px-5 py-2 rounded-xl flex items-center justify-center gap-1.5 ${
              mode === 'send_now'
                ? 'bg-emerald-500 hover:bg-emerald-600'
                : 'bg-sky-400 hover:bg-sky-500'
            }`}
          >
            {isSubmitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : mode === 'send_now' ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : (
              <Calendar className="w-4 h-4" />
            )}
            {isSubmitting
              ? mode === 'send_now'
                ? 'Queueing Campaign...'
                : 'Scheduling Campaign...'
              : mode === 'send_now'
              ? 'Confirm & Send Campaign'
              : 'Confirm & Schedule Campaign'}
          </Button>
        </div>
      </div>
    </div>
  );
};
