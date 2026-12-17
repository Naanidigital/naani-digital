// ==============================================================================
// Import Summary Card & Consent Verification Inspector
// ==============================================================================

import React, { useState } from 'react';
import { ImportValidationReport } from '@/lib/campaignImport/types';
import {
  CheckCircle2,
  AlertOctagon,
  Copy,
  ShieldCheck,
  ShieldAlert,
  Ban,
  ChevronDown,
  ChevronUp,
  Download,
  AlertCircle,
  Send,
  FileSpreadsheet,
} from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ImportSummaryCardProps {
  report: ImportValidationReport;
  filename: string;
  processingTimeMs?: number;
  onReset?: () => void;
  onViewAudience?: () => void;
  onCreateCampaign?: () => void;
}

export const ImportSummaryCard: React.FC<ImportSummaryCardProps> = ({
  report,
  filename,
  processingTimeMs,
  onCreateCampaign,
}) => {
  const [showErrors, setShowErrors] = useState(false);

  const downloadErrorReport = () => {
    if (report.errors.length === 0) return;
    const header = 'Row Index,Phone,Reason\n';
    const csvContent =
      header +
      report.errors
        .map((e) => `"${e.rowIndex}","${e.phone.replace(/"/g, '""')}","${e.reason.replace(/"/g, '""')}"`)
        .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${filename.replace(/\.[^/.]+$/, '')}_error_report.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
        <div>
          <h4 className="text-sm font-semibold text-[#172033] flex items-center gap-2">
            <span>Import Compliance Summary</span>
            <span
              className={`text-[10px] px-2 py-0.5 rounded font-mono border ${
                report.consentEligibleRows > 0
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}
            >
              {report.consentEligibleRows > 0 ? 'Opted-In Audience Ready' : 'Consent Proof Needed'}
            </span>
          </h4>
          <p className="text-xs text-[#64748B] mt-0.5">
            File: <span className="text-[#172033] font-mono">{filename}</span>
            {processingTimeMs !== undefined && (
              <span className="text-[#64748B] ml-2">({processingTimeMs} ms)</span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {report.errors.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={downloadErrorReport}
              className="border-[#E2E8F0] bg-slate-100 text-[#172033] hover:bg-slate-200 hover:text-[#172033] text-xs"
            >
              <Download className="w-3.5 h-3.5 mr-1.5" />
              Skipped / Error Report ({report.errors.length})
            </Button>
          )}
          {onCreateCampaign && report.consentEligibleRows > 0 && (
            <Button
              size="sm"
              onClick={onCreateCampaign}
              className="bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-xs"
            >
              <Send className="w-3.5 h-3.5 mr-1.5" />
              Create WhatsApp Campaign
            </Button>
          )}
        </div>
      </div>

      {/* Honest Import & Consent Breakdown */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-left">
        <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-3">
          <span className="text-[10px] font-mono uppercase text-[#64748B] flex items-center gap-1">
            <FileSpreadsheet className="w-3 h-3" /> Total Uploaded
          </span>
          <p className="text-lg font-bold text-[#172033] mt-0.5 font-mono">
            {report.totalRows.toLocaleString()}
          </p>
        </div>

        <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-3">
          <span className="text-[10px] font-mono uppercase text-slate-700 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3 text-[#64748B]" /> Valid Phones
          </span>
          <p className="text-lg font-bold text-[#172033] mt-0.5 font-mono">
            {report.validRows.toLocaleString()}
          </p>
        </div>

        <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3">
          <span className="text-[10px] font-mono uppercase text-emerald-700 flex items-center gap-1">
            <ShieldCheck className="w-3 h-3" /> Verified Opt-In
          </span>
          <p className="text-lg font-bold text-emerald-700 mt-0.5 font-mono">
            {report.consentEligibleRows.toLocaleString()}
          </p>
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
          <span className="text-[10px] font-mono uppercase text-amber-700 flex items-center gap-1">
            <ShieldAlert className="w-3 h-3" /> Unverified
          </span>
          <p className="text-lg font-bold text-amber-700 mt-0.5 font-mono">
            {report.unverifiedRows.toLocaleString()}
          </p>
        </div>

        <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-3">
          <span className="text-[10px] font-mono uppercase text-orange-400 flex items-center gap-1">
            <AlertOctagon className="w-3 h-3" /> Invalid / Dup
          </span>
          <p className="text-lg font-bold text-orange-400 mt-0.5 font-mono">
            {(report.invalidRows + report.duplicateInFileRows).toLocaleString()}
          </p>
        </div>

        <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-3">
          <span className="text-[10px] font-mono uppercase text-red-600 flex items-center gap-1">
            <Ban className="w-3 h-3" /> Suppressed
          </span>
          <p className="text-lg font-bold text-red-600 mt-0.5 font-mono">
            {report.suppressedRows.toLocaleString()}
          </p>
        </div>
      </div>

      {report.unverifiedRows > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-900 space-y-1">
          <div className="font-bold text-amber-800 flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4" />
            {report.unverifiedRows.toLocaleString()} Contact(s) Marked Unverified Consent (Not Eligible for Marketing Dispatch)
          </div>
          <p className="text-[11px] leading-relaxed">
            Valid phone formatting does not establish marketing opt-in. Required evidence: map{' '}
            <code className="font-mono text-amber-800">consent_status</code> (<code className="font-mono">opted_in</code>) alongside{' '}
            <code className="font-mono text-amber-800">consent_source</code> /{' '}
            <code className="font-mono text-amber-800">consent_proof</code> in your CSV, or select documented opt-in with a Proof Reference before importing.
          </p>
        </div>
      )}

      {/* Expandable Error Inspector */}
      {report.errors.length > 0 && (
        <div className="border border-[#E2E8F0] rounded-lg overflow-hidden bg-[#F8FAFC]">
          <button
            onClick={() => setShowErrors(!showErrors)}
            className="w-full px-4 py-2.5 flex items-center justify-between text-xs text-slate-700 hover:bg-slate-100 font-medium transition-colors"
          >
            <span className="flex items-center gap-2 text-amber-700">
              <AlertCircle className="w-4 h-4" />
              <span>View Skipped / Invalid Rows ({report.errors.length})</span>
            </span>
            {showErrors ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showErrors && (
            <div className="max-h-60 overflow-y-auto border-t border-[#E2E8F0]">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-white sticky top-0 text-[#64748B] uppercase text-[10px] font-mono">
                  <tr>
                    <th className="py-2 px-3">Row</th>
                    <th className="py-2 px-3">Phone Value</th>
                    <th className="py-2 px-3">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                  {report.errors.map((err, idx) => (
                    <tr key={idx} className="hover:bg-slate-100">
                      <td className="py-2 px-3 text-[#64748B]">#{err.rowIndex}</td>
                      <td className="py-2 px-3 text-slate-700">{err.phone}</td>
                      <td className="py-2 px-3 text-amber-800 font-sans">{err.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
