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

const IS_STAGING_ENV = import.meta.env.VITE_STAGING_MODE === 'true';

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
  const [dispatchMode, setDispatchMode] = useState<'dry_run' | 'live'>(
    IS_STAGING_ENV ? 'dry_run' : 'live'
  );

  useEffect(() => {
    if (isOpen) {
      const fresh = getDefaultIstScheduleInputs();
      setScheduleDate(fresh.date);
      setScheduleTime(fresh.time);
      setUserConfirmed(false);
      setDispatchMode(IS_STAGING_ENV ? 'dry_run' : 'live');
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#F8FAFC] backdrop-blur-sm p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="campaign-execution-modal-title"
    >
      <div className="bg-white border border-[#E2E8F0] rounded-2xl w-full max-w-2xl my-auto shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                mode === 'send_now'
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-sky-50 text-sky-700 border border-sky-200'
              }`}
            >
              {mode === 'send_now' ? <Send className="w-4 h-4" /> : <Calendar className="w-4 h-4" />}
            </div>
            <div>
              <h3
                id="campaign-execution-modal-title"
                className="text-sm sm:text-base font-bold text-[#172033]"
              >
                {mode === 'send_now' ? 'Confirm Send Campaign Now' : 'Schedule WhatsApp Campaign'}
              </h3>
              <p className="text-[11px] text-[#64748B]">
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
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#172033] hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Campaign & Approved Template Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3.5 text-xs">
            <div>
              <span className="text-[10px] uppercase font-mono text-[#64748B] block">Campaign</span>
              <span className="font-bold text-[#172033] break-words">{campaignName}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-mono text-[#64748B] block">
                Approved Template
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-mono text-amber-700 font-semibold">
                  {resolvedTemplateName}
                </span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${
                    isTemplateApproved
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-red-50 text-red-700 border border-red-200'
                  }`}
                >
                  {resolvedTemplateStatus}
                </span>
              </div>
            </div>
            <div>
              <span className="text-[10px] uppercase font-mono text-[#64748B] block">Language</span>
              <span className="font-mono text-[#172033]">{languageCode}</span>
            </div>
          </div>

          {/* Recipient Eligibility Counts & Exclusion Reasons */}
          <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#172033] flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-amber-700" />
                Audience Validation Summary
              </span>
              <span className="text-[11px] font-mono text-[#64748B]">
                Server re-validates on submit
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="bg-white border border-[#E2E8F0] rounded-lg p-2.5">
                <span className="text-[10px] text-[#64748B] block">Selected Contacts</span>
                <span className="text-base font-extrabold text-[#172033] font-mono">
                  {totalSelected.toLocaleString()}
                </span>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
                <span className="text-[10px] text-emerald-700 block">Eligible Contacts</span>
                <span className="text-base font-extrabold text-emerald-700 font-mono">
                  {eligibleCount.toLocaleString()}
                </span>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                <span className="text-[10px] text-amber-800 block">Excluded Contacts</span>
                <span className="text-base font-extrabold text-amber-800 font-mono">
                  {ineligibleCount.toLocaleString()}
                </span>
              </div>
            </div>

            {exclusionReasons.length > 0 && (
              <div className="border-t border-[#E2E8F0] pt-2.5">
                <span className="text-[10px] font-mono uppercase text-[#64748B] block mb-1.5">
                  Exclusion Reasons
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                  {exclusionReasons.map((reason) => (
                    <div
                      key={reason.label}
                      className="flex items-center justify-between bg-white border border-[#E2E8F0] rounded px-2.5 py-1.5"
                    >
                      <span className="text-slate-700">{reason.label}</span>
                      <span className="font-mono font-bold text-amber-800">{reason.count}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Schedule Picker Section */}
          {mode === 'scheduled' && (
            <div className="bg-[#F8FAFC] border border-sky-200 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-sky-700 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  Schedule Date &amp; Time
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 flex items-center gap-1">
                  <Globe className="w-3 h-3" />
                  Timezone: Asia/Kolkata (IST)
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="campaign-schedule-date"
                    className="text-[11px] font-semibold text-slate-700 block mb-1"
                  >
                    Date (IST)
                  </label>
                  <Input
                    id="campaign-schedule-date"
                    type="date"
                    min={minDate}
                    value={scheduleDate}
                    onChange={(e) => setScheduleDate(e.target.value)}
                    className="bg-white border-[#E2E8F0] text-[#172033] text-xs"
                  />
                </div>
                <div>
                  <label
                    htmlFor="campaign-schedule-time"
                    className="text-[11px] font-semibold text-slate-700 block mb-1"
                  >
                    Time (IST, 24-hour)
                  </label>
                  <Input
                    id="campaign-schedule-time"
                    type="time"
                    value={scheduleTime}
                    onChange={(e) => setScheduleTime(e.target.value)}
                    className="bg-white border-[#E2E8F0] text-[#172033] text-xs"
                  />
                </div>
              </div>

              <div className="bg-white border border-[#E2E8F0] rounded-lg p-3 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#64748B]">Scheduled Preview (IST):</span>
                  <span className="font-bold text-[#172033]">
                    {scheduleCheck.scheduledIstDisplay}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-[#64748B]">Backend Storage (UTC):</span>
                  <span className="font-mono text-[#64748B]">
                    {scheduleCheck.scheduledAtUtc || 'Invalid'}
                  </span>
                </div>
              </div>

              {!scheduleCheck.isValid && scheduleCheck.error && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-2.5 text-[11px] text-red-700 flex items-center gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 text-red-600 flex-shrink-0" />
                  <span>{scheduleCheck.error}</span>
                </div>
              )}
            </div>
          )}

          {/* Message Preview */}
          <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4 space-y-2">
            <span className="text-[10px] font-mono uppercase text-[#64748B] block">
              WhatsApp Message Preview
            </span>
            <div className="bg-emerald-50 border border-emerald-800/40 rounded-xl p-3 text-xs text-[#172033] space-y-1.5">
              {previewHeaderImageUrl && (
                <img
                  src={previewHeaderImageUrl}
                  alt="Template Header"
                  className="w-full max-h-36 object-cover rounded-lg border border-[#E2E8F0] mb-1.5"
                />
              )}
              {previewHeaderText && (
                <p className="font-bold text-[#172033]">{previewHeaderText}</p>
              )}
              <p className="whitespace-pre-line leading-relaxed">{previewBodyText}</p>
            </div>
          </div>

          {/* Dispatch Execution Mode */}
          {IS_STAGING_ENV ? (
            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#172033] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-700" />
                  Staging Simulation Mode
                </span>
                <span className="text-[10px] font-mono text-amber-800">
                  Live Meta sends blocked in staging
                </span>
              </div>
              <div className="text-[11px] text-[#64748B]">
                Records audit &amp; queue transitions in staging without calling Meta <code className="font-mono">/messages</code>.
              </div>
            </div>
          ) : (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 text-xs text-emerald-800 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-emerald-700 flex-shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-emerald-700">Live Meta WhatsApp Dispatch</div>
                <div className="text-[11px] opacity-90 mt-0.5">
                  Clicking confirm dispatches real WhatsApp messages directly to your {eligibleCount.toLocaleString()} verified opt-in contact(s) via Meta Cloud API.
                </div>
              </div>
            </div>
          )}

          {/* Explicit Confirmation Checkbox */}
          <label className="flex items-start gap-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3.5 cursor-pointer text-xs text-[#172033]">
            <input
              type="checkbox"
              checked={userConfirmed}
              onChange={(e) => setUserConfirmed(e.target.checked)}
              className="mt-0.5 accent-emerald-500 w-4 h-4 rounded"
            />
            <span>
              I confirm {mode === 'send_now' ? 'queueing and starting' : 'scheduling'} campaign{' '}
              <strong className="text-amber-800">{campaignName}</strong> for{' '}
              <strong className="text-emerald-700">{eligibleCount.toLocaleString()} eligible contact(s)</strong>{' '}
              ({ineligibleCount.toLocaleString()} excluded){IS_STAGING_ENV ? ' in Staging Simulation' : ' for Live WhatsApp delivery'}.
            </span>
          </label>

          {!isTemplateApproved && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-xs text-red-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>
                Only Meta-approved templates can be queued or scheduled. Current template status: {resolvedTemplateStatus}.
              </span>
            </div>
          )}

          {executionError && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-xs text-red-700 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
              <span>{executionError}</span>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-4 bg-[#F8FAFC] border-t border-[#E2E8F0] flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={isSubmitting}
            className="border-[#E2E8F0] text-slate-700 hover:bg-slate-100 text-xs"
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
