// ==============================================================================
// Campaign Audience Selection & Eligibility Card (Stage 3)
// Multi-source segmentation with strict unverified quarantine & suppression gating
// ==============================================================================

import React, { useState, useRef } from 'react';
import {
  Users,
  ShieldCheck,
  ShieldAlert,
  Filter,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Copy,
  Layers,
  MapPin,
  Home,
  Tag,
  UploadCloud,
  FileSpreadsheet,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Loader2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  NormalizedContact,
  AudienceFilterCriteria,
  RawParsedRow,
  ColumnMapping,
  ConsentMetadata,
  StandardField,
  ImportHistoryRecord,
} from '@/lib/campaignImport/types';
import { CampaignAudienceStats } from '@/lib/campaignComposer/types';
import { parseSpreadsheetFile } from '@/lib/campaignImport/fileParser';
import { autoDetectColumnMappings } from '@/lib/campaignImport/columnMapper';
import { processSpreadsheetImport } from '@/lib/campaignImport/importEngine';
import { fetchAllSuppressedPhones } from '@/lib/campaignImport/importStorage';
import { ColumnMapper } from './ColumnMapper';
import { ConsentConfigCard } from './ConsentConfigCard';

export interface Step5UploadMeta {
  filename: string;
  validRows: number;
  eligibleRows: number;
  mode: 'replace_campaign' | 'merge_pool';
}

interface AudienceSelectionCardProps {
  allContacts: NormalizedContact[];
  isLoadingContacts?: boolean;
  filterCriteria: AudienceFilterCriteria;
  onChangeFilterCriteria: (newFilters: AudienceFilterCriteria) => void;
  audienceStats: CampaignAudienceStats;
  uploadedSheetMeta?: Step5UploadMeta | null;
  onApplyExcelContacts?: (
    resultContacts: NormalizedContact[],
    meta: Step5UploadMeta,
    historyRec: ImportHistoryRecord
  ) => void;
  onResetUploadedSheet?: () => void;
}

const POPULAR_LOCATIONS = [
  'Neopolis, Kokapet',
  'Kokapet',
  'Financial District',
  'Gachibowli',
  'Tellapur',
  'Miyapur',
  'Bachupally',
];

const BHK_OPTIONS = ['2 BHK', '3 BHK', '4 BHK', '5 BHK+'];

export const AudienceSelectionCard: React.FC<AudienceSelectionCardProps> = ({
  allContacts,
  isLoadingContacts = false,
  filterCriteria,
  onChangeFilterCriteria,
  audienceStats,
  uploadedSheetMeta = null,
  onApplyExcelContacts,
  onResetUploadedSheet,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [inlineStep, setInlineStep] = useState<'idle' | 'ready'>('idle');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [parsedRows, setParsedRows] = useState<RawParsedRow[]>([]);
  const [columnMappings, setColumnMappings] = useState<ColumnMapping[]>([]);
  const [showMappingEditor, setShowMappingEditor] = useState(false);
  const [uploadMode, setUploadMode] = useState<'replace_campaign' | 'merge_pool'>('replace_campaign');
  const [consentConfig, setConsentConfig] = useState<ConsentMetadata>({
    status: 'unverified',
    source: 'unverified_import',
    capturedAt: new Date().toISOString(),
  });
  const [isApplying, setIsApplying] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleFilePicked = async (file: File) => {
    setUploadError(null);
    const validExtensions = ['.csv', '.xlsx', '.xls'];
    if (!validExtensions.some((ext) => file.name.toLowerCase().endsWith(ext))) {
      setUploadError('Please upload a valid Excel (.xlsx, .xls) or CSV (.csv) file.');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setUploadError('File size exceeds the 25MB limit.');
      return;
    }

    try {
      setIsApplying(true);
      const parsed = await parseSpreadsheetFile(file);
      const mappings = autoDetectColumnMappings(parsed.headers, parsed.rows);
      setSelectedFile(file);
      setParsedRows(parsed.rows);
      setColumnMappings(mappings);
      setShowMappingEditor(!mappings.some((m) => m.targetField === 'phone'));
      setInlineStep('ready');
    } catch (err: any) {
      setUploadError(err?.message || 'Unable to parse spreadsheet file.');
    } finally {
      setIsApplying(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleCancelInlineUpload = () => {
    setInlineStep('idle');
    setSelectedFile(null);
    setParsedRows([]);
    setColumnMappings([]);
    setShowMappingEditor(false);
    setUploadError(null);
  };

  const handleApplyInlineUpload = async () => {
    if (!selectedFile || parsedRows.length === 0 || !onApplyExcelContacts) return;
    setUploadError(null);

    const hasPhoneMapped = columnMappings.some((m) => m.targetField === 'phone');
    if (!hasPhoneMapped) {
      setShowMappingEditor(true);
      setUploadError('Map at least one column to Phone Number before applying.');
      return;
    }

    if (consentConfig.status === 'opted_in') {
      const proofText = String(consentConfig.proofReference || consentConfig.proofNotes || '').trim();
      if (!proofText || consentConfig.source === 'unverified_import') {
        setUploadError(
          'Explicitly Opted-In requires a documented Consent Source and Consent Proof Reference.'
        );
        return;
      }
    }

    setIsApplying(true);
    try {
      const suppressedPhones = await fetchAllSuppressedPhones();
      const result = await processSpreadsheetImport({
        rows: parsedRows,
        columnMappings,
        defaultConsent: consentConfig,
        existingCrmPhones: new Map<string, string>(),
        suppressedPhones,
        chunkSize: 500,
      });

      const historyRec: ImportHistoryRecord = {
        id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
        originalFilename: selectedFile.name,
        fileSizeBytes: selectedFile.size,
        totalRows: result.report.totalRows,
        validRows: result.report.validRows,
        invalidRows: result.report.invalidRows,
        duplicateRows: result.report.duplicateInFileRows,
        excludedRows: result.report.suppressedRows,
        consentEligibleRows: result.report.consentEligibleRows,
        columnMapping: columnMappings.reduce((acc, m) => {
          acc[m.fileHeader] = m.targetField;
          return acc;
        }, {} as Record<string, StandardField>),
        errorReport: result.report.errors.slice(0, 100),
        importedBy: 'Staff Admin',
        createdAt: new Date().toISOString(),
      };

      onApplyExcelContacts(
        result.contacts,
        {
          filename: selectedFile.name,
          validRows: result.report.validRows,
          eligibleRows: result.report.consentEligibleRows,
          mode: uploadMode,
        },
        historyRec
      );

      handleCancelInlineUpload();
    } catch (err: any) {
      setUploadError(err?.message || 'Failed processing uploaded spreadsheet.');
    } finally {
      setIsApplying(false);
    }
  };
  const toggleLocation = (loc: string) => {
    const current = filterCriteria.locations || [];
    const updated = current.includes(loc)
      ? current.filter((l) => l !== loc)
      : [...current, loc];
    onChangeFilterCriteria({ ...filterCriteria, locations: updated.length ? updated : undefined });
  };

  const toggleBhk = (bhk: string) => {
    const current = filterCriteria.bhkTypes || [];
    const updated = current.includes(bhk)
      ? current.filter((b) => b !== bhk)
      : [...current, bhk];
    onChangeFilterCriteria({ ...filterCriteria, bhkTypes: updated.length ? updated : undefined });
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-400" />
            Audience Targeting &amp; Compliance Eligibility
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Only contacts with verified marketing opt-in consent, valid E.164 numbers, and no active suppression are eligible.
          </p>
        </div>
        <div className="text-xs text-slate-400 flex items-center gap-1.5 bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800">
          <ShieldAlert className="w-4 h-4 text-amber-400" />
          <span>
            {uploadedSheetMeta
              ? `Using Excel "${uploadedSheetMeta.filename}" (${uploadedSheetMeta.validRows.toLocaleString()} contacts)`
              : isLoadingContacts
                ? 'Loading saved contacts from CRM pool...'
                : allContacts.length > 0
                  ? `${allContacts.length.toLocaleString()} saved contacts loaded from CRM pool (no re-upload needed)`
                  : 'Unverified & Suppressed contacts excluded automatically'}
          </span>
        </div>
      </div>

      {/* KPI Counters Banner (Compliant Eligibility Breakdown) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {/* Total Matching Filters */}
        <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 text-center">
          <span className="text-[11px] text-slate-400 font-medium block">Matching Contacts</span>
          <span className="text-lg font-bold text-slate-200 mt-0.5 block">
            {audienceStats.totalContacts.toLocaleString()}
          </span>
        </div>

        {/* Filter Excluded */}
        <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 text-center">
          <span className="text-[11px] text-slate-400 font-medium block">Filter Excluded</span>
          <span className="text-lg font-bold text-slate-400 mt-0.5 block">
            {(audienceStats.filterExcludedContacts || 0).toLocaleString()}
          </span>
        </div>

        {/* Invalid Phone */}
        <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 text-center">
          <span className="text-[11px] text-slate-400 font-medium block">Invalid Phone</span>
          <span className="text-lg font-bold text-orange-400 mt-0.5 block">
            {(audienceStats.invalidPhoneContacts || 0).toLocaleString()}
          </span>
        </div>

        {/* Verified Opt-In */}
        <div className="bg-slate-950/80 border border-emerald-500/20 rounded-xl p-3 text-center">
          <span className="text-[11px] text-emerald-400 font-medium block flex items-center justify-center gap-1">
            <ShieldCheck className="w-3 h-3" />
            Verified Opt-In
          </span>
          <span className="text-lg font-bold text-emerald-400 mt-0.5 block">
            {audienceStats.verifiedOptInContacts.toLocaleString()}
          </span>
        </div>

        {/* Unverified Consent */}
        <div className="bg-slate-950/80 border border-amber-500/20 rounded-xl p-3 text-center">
          <span className="text-[11px] text-amber-400 font-medium block flex items-center justify-center gap-1">
            <AlertTriangle className="w-3 h-3" />
            Unverified
          </span>
          <span className="text-lg font-bold text-amber-400 mt-0.5 block">
            {audienceStats.unverifiedContacts.toLocaleString()}
          </span>
        </div>

        {/* Suppressed / Duplicates */}
        <div className="bg-slate-950/80 border border-red-500/20 rounded-xl p-3 text-center">
          <span className="text-[11px] text-red-400 font-medium block flex items-center justify-center gap-1">
            <XCircle className="w-3 h-3" />
            Suppressed / Dup
          </span>
          <span className="text-lg font-bold text-red-400 mt-0.5 block">
            {(audienceStats.suppressedContacts + audienceStats.duplicateContacts).toLocaleString()}
          </span>
        </div>

        {/* Final Eligible Audience (Hero Pill) */}
        <div className="bg-emerald-950/40 border border-emerald-500/40 rounded-xl p-3 text-center ring-1 ring-emerald-500/30">
          <span className="text-[11px] text-emerald-300 font-bold block flex items-center justify-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Eligible Audience
          </span>
          <span className="text-xl font-extrabold text-emerald-300 mt-0.5 block">
            {audienceStats.eligibleAudience.toLocaleString()}
          </span>
        </div>
      </div>

      {/* Target Filters Selection */}
      <div className="space-y-4 pt-2">
        {/* Source Selection */}
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-2 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-slate-400" />
            Contact Source
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {[
              { id: 'all', label: 'All Contacts (CRM + Imports)', desc: 'Combined audience' },
              { id: 'crm_leads', label: 'CRM Leads Only', desc: 'Direct website inquiries' },
              { id: 'spreadsheet_imports', label: 'Spreadsheet Imports Only', desc: 'Staged CSV / Excel lists' },
            ].map((src) => (
              <button
                key={src.id}
                type="button"
                onClick={() =>
                  onChangeFilterCriteria({
                    ...filterCriteria,
                    sourceType: src.id as any,
                  })
                }
                className={`p-3 rounded-xl border text-left transition-all ${
                  filterCriteria.sourceType === src.id
                    ? 'bg-amber-500/10 border-amber-500 text-slate-100 ring-1 ring-amber-500/30'
                    : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <div className="text-xs font-bold text-slate-200">{src.label}</div>
                <div className="text-[10px] text-slate-500 mt-0.5">{src.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Inline Excel / CSV Upload directly inside Step 5 (matches step UI/UX) */}
        {filterCriteria.sourceType === 'spreadsheet_imports' && (
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 space-y-4">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.[0]) {
                  void handleFilePicked(e.target.files[0]);
                }
              }}
            />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold text-slate-100 flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-amber-400" />
                  Upload Excel / CSV File for This Campaign
                </h4>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Upload <code className="font-mono text-amber-400">.xlsx</code>, <code className="font-mono text-amber-400">.xls</code>, or <code className="font-mono text-amber-400">.csv</code> right here — phone normalization, deduplication, suppression &amp; consent rules apply automatically.
                </p>
              </div>
              {uploadedSheetMeta && onResetUploadedSheet && inlineStep === 'idle' && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onResetUploadedSheet}
                  className="border-slate-700 text-slate-300 hover:text-white text-[11px] h-7 px-2.5 flex items-center gap-1.5 self-start sm:self-auto"
                >
                  <RotateCcw className="w-3 h-3" />
                  Use Saved CRM Pool
                </Button>
              )}
            </div>

            {uploadError && (
              <div className="bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2 text-xs text-red-300 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{uploadError}</span>
              </div>
            )}

            {uploadedSheetMeta && inlineStep === 'idle' && (
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-emerald-200">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>
                    Active Excel: <strong className="text-white">{uploadedSheetMeta.filename}</strong> ({uploadedSheetMeta.validRows.toLocaleString()} valid,{' '}
                    <strong className="text-emerald-300">{uploadedSheetMeta.eligibleRows.toLocaleString()}</strong> verified opt-in)
                  </span>
                </div>
                <span className="text-[11px] font-mono text-emerald-400">
                  {uploadedSheetMeta.mode === 'replace_campaign' ? 'Campaign Sheet Only' : 'Merged with Pool'}
                </span>
              </div>
            )}

            {inlineStep === 'idle' ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  setIsDragOver(false);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragOver(false);
                  if (e.dataTransfer.files?.[0]) {
                    void handleFilePicked(e.dataTransfer.files[0]);
                  }
                }}
                onClick={() => !isApplying && fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition-all ${
                  isDragOver
                    ? 'border-amber-400 bg-amber-500/10'
                    : 'border-slate-800 hover:border-amber-500/40 bg-slate-900/50 hover:bg-slate-900'
                }`}
              >
                <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center shrink-0">
                    {isApplying ? <Loader2 className="w-5 h-5 animate-spin" /> : <UploadCloud className="w-5 h-5" />}
                  </div>
                  <div className="text-center sm:text-left">
                    <p className="text-xs font-semibold text-slate-100">
                      {uploadedSheetMeta ? 'Upload Another Excel / CSV File' : 'Drag & drop your Excel / CSV file here'}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Supports up to 10,000 rows • Auto-detects Phone, Name, Location, Project &amp; Consent columns
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isApplying}
                    className="border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white text-xs sm:ml-auto"
                  >
                    Browse Excel / CSV
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-4 bg-slate-900/60 border border-slate-800 rounded-xl p-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center shrink-0">
                      <FileSpreadsheet className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-100">{selectedFile?.name}</p>
                      <p className="text-[11px] text-slate-400">
                        {parsedRows.length.toLocaleString()} row(s) parsed •{' '}
                        {columnMappings.filter((m) => m.targetField !== 'ignore').length} column(s) auto-mapped
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setShowMappingEditor((v) => !v)}
                      className="border-slate-700 text-slate-300 text-[11px] h-7 px-2.5 flex items-center gap-1"
                    >
                      {showMappingEditor ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                      Column Mapping
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleCancelInlineUpload}
                      className="border-slate-700 text-slate-300 text-[11px] h-7 px-2.5"
                    >
                      Cancel
                    </Button>
                  </div>
                </div>

                {/* Scope selector: use uploaded sheet only vs merge */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    {
                      id: 'replace_campaign' as const,
                      title: 'Use This Excel Sheet Only',
                      desc: 'Targets contacts from this uploaded file for this campaign',
                    },
                    {
                      id: 'merge_pool' as const,
                      title: 'Merge with Saved Contacts',
                      desc: 'Adds these contacts into your existing CRM audience',
                    },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setUploadMode(opt.id)}
                      className={`p-2.5 rounded-xl border text-left transition-all ${
                        uploadMode === opt.id
                          ? 'bg-amber-500/10 border-amber-500 text-slate-100 ring-1 ring-amber-500/30'
                          : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      <div className="text-xs font-bold text-slate-200">{opt.title}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5">{opt.desc}</div>
                    </button>
                  ))}
                </div>

                {showMappingEditor && (
                  <ColumnMapper
                    mappings={columnMappings}
                    onMappingChange={(fileHeader, newTarget) =>
                      setColumnMappings((prev) =>
                        prev.map((m) => (m.fileHeader === fileHeader ? { ...m, targetField: newTarget } : m))
                      )
                    }
                  />
                )}

                <ConsentConfigCard consent={consentConfig} onChange={setConsentConfig} />

                <div className="flex justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isApplying}
                    onClick={handleCancelInlineUpload}
                    className="border-slate-700 text-slate-300 text-xs"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={isApplying}
                    onClick={handleApplyInlineUpload}
                    className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs px-4 flex items-center gap-1.5"
                  >
                    {isApplying && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    {isApplying ? 'Processing Excel...' : 'Apply Excel Contacts'}
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Location Filtering */}
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-2 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-slate-400" />
            Target Localities (Multi-select)
          </label>
          <div className="flex flex-wrap gap-1.5">
            {POPULAR_LOCATIONS.map((loc) => {
              const isSelected = filterCriteria.locations?.includes(loc);
              return (
                <button
                  key={loc}
                  type="button"
                  onClick={() => toggleLocation(loc)}
                  className={`text-xs px-2.5 py-1 rounded-lg border font-medium transition-all ${
                    isSelected
                      ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {loc}
                </button>
              );
            })}
          </div>
        </div>

        {/* BHK Filtering */}
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-2 flex items-center gap-1.5">
            <Home className="w-3.5 h-3.5 text-slate-400" />
            BHK Preference (Multi-select)
          </label>
          <div className="flex flex-wrap gap-1.5">
            {BHK_OPTIONS.map((bhk) => {
              const isSelected = filterCriteria.bhkTypes?.includes(bhk);
              return (
                <button
                  key={bhk}
                  type="button"
                  onClick={() => toggleBhk(bhk)}
                  className={`text-xs px-3 py-1 rounded-lg border font-medium transition-all ${
                    isSelected
                      ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {bhk}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Safety Compliance Notice */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 flex items-start gap-3 text-xs text-slate-400">
        <ShieldCheck className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <span className="font-semibold text-slate-300">Documented Consent Enforcement:</span>{' '}
          Valid phone numbers without documented opt-in proof remain <span className="text-amber-400">Unverified</span>, and contacts on the{' '}
          <span className="text-red-400">Global Suppression List</span> or opted-out are automatically excluded. Re-import with mapped <code className="font-mono text-slate-300">consent_status</code> + <code className="font-mono text-slate-300">consent_proof</code> columns or documented proof reference.
        </div>
      </div>
    </div>
  );
};
