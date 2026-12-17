// ==============================================================================
// CRM WhatsApp Campaign Manager — Stage 5D Integration
// Route: /crm/campaigns
// Dedicated Navigation:
// 1. Campaign Dashboard
// 2. Create Campaign (7-Step Wizard)
// 3. Campaign History
// 4. Templates (Approved Meta Library)
// 5. Contact Imports (CSV/Excel Ingestion)
// 6. Suppression List
// 7. Campaign Settings
// ==============================================================================

import React, { useState, useEffect } from 'react';
import {
  Activity,
  Send,
  Plus,
  History,
  BookOpen,
  FileSpreadsheet,
  ShieldAlert,
  Settings,
  Users,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Layers,
  Sparkles,
  Download,
  RotateCw,
  Receipt,
  BarChart2
} from 'lucide-react';
import { Button } from '@/components/ui/button';

import { CampaignDashboardView } from '@/components/crm/campaigns/CampaignDashboardView';
import { CampaignHistoryView } from '@/components/crm/campaigns/CampaignHistoryView';
import { SuppressionListView } from '@/components/crm/campaigns/SuppressionListView';
import { CampaignSettingsView } from '@/components/crm/campaigns/CampaignSettingsView';
import { CampaignBillingView } from '@/components/crm/campaigns/CampaignBillingView';
import { CampaignIntelligenceView } from '@/components/crm/campaigns/CampaignIntelligenceView';
import { CampaignDeliveryAnalyticsView } from '@/components/crm/campaigns/CampaignDeliveryAnalyticsView';
import { TemplateLibraryPhase7bView } from '@/components/crm/campaigns/TemplateLibraryPhase7bView';
import { CampaignWorkflowWizardPhase7b } from '@/components/crm/campaigns/CampaignWorkflowWizardPhase7b';
import { CampaignApprovalsTab } from '@/components/crm/campaigns/CampaignApprovalsTab';
import { CRM_PROJECT_REF, IS_CRM_STAGING } from '@/integrations/supabase/crmClient';
import type { Phase7bTemplateRecord } from '@/lib/whatsappCampaignPhase7bService';
import { CampaignMonitoringDashboard } from '@/components/crm/campaigns/CampaignMonitoringDashboard';
import { FileDropzone } from '@/components/crm/campaigns/FileDropzone';
import { ColumnMapper } from '@/components/crm/campaigns/ColumnMapper';
import { ConsentConfigCard } from '@/components/crm/campaigns/ConsentConfigCard';
import { ImportProgressModal } from '@/components/crm/campaigns/ImportProgressModal';
import { ImportSummaryCard } from '@/components/crm/campaigns/ImportSummaryCard';
import { AudienceFilterPanel } from '@/components/crm/campaigns/AudienceFilterPanel';
import { AudiencePreviewTable } from '@/components/crm/campaigns/AudiencePreviewTable';

import { parseSpreadsheetFile } from '@/lib/campaignImport/fileParser';
import { autoDetectColumnMappings } from '@/lib/campaignImport/columnMapper';
import { processSpreadsheetImport } from '@/lib/campaignImport/importEngine';
import { filterCampaignAudience } from '@/lib/campaignImport/audienceFilter';
import {
  fetchExistingCrmLeadPhones,
  fetchAllSuppressedPhones,
  getImportHistory,
  saveImportRecord,
  getStagedContacts,
  saveStagedContacts,
  fetchPersistedCampaignContacts,
  upsertPersistedCampaignContacts,
  clearPersistedCampaignContacts,
  fetchPersistedImportHistory,
  savePersistedImportHistory
} from '@/lib/campaignImport/importStorage';

import {
  RawParsedRow,
  ColumnMapping,
  NormalizedContact,
  ImportValidationReport,
  ConsentMetadata,
  StandardField,
  AudienceFilterCriteria,
  ImportHistoryRecord
} from '@/lib/campaignImport/types';

import {
  CampaignDraft,
  WhatsAppTemplate,
} from '@/lib/campaignComposer/types';
import {
  getCampaignDrafts,
  deleteCampaignDraft,
} from '@/lib/campaignComposer/campaignStorage';
import {
  StagingCampaignRecord,
} from '@/lib/campaignStagingService';

type CampaignTab =
  | 'dashboard'
  | 'create'
  | 'approvals'
  | 'history'
  | 'templates'
  | 'delivery_analytics'
  | 'imports'
  | 'suppression'
  | 'billing'
  | 'intelligence'
  | 'settings';

export const CrmCampaignsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<CampaignTab>('dashboard');
  const [selectedPhase7bTemplate, setSelectedPhase7bTemplate] = useState<Phase7bTemplateRecord | null>(null);

  // Composer & Monitoring State
  const [drafts, setDrafts] = useState<CampaignDraft[]>([]);
  const [editingDraft, setEditingDraft] = useState<CampaignDraft | null>(null);
  const [monitoredDraft, setMonitoredDraft] = useState<CampaignDraft | null>(null);

  // Import State Machine: 'idle' | 'mapped' | 'processing' | 'completed'
  const [importStep, setImportStep] = useState<'idle' | 'mapped' | 'processing' | 'completed'>('idle');
  const [currentFile, setCurrentFile] = useState<File | null>(null);
  const [parsedRows, setParsedRows] = useState<RawParsedRow[]>([]);
  const [columnMappings, setColumnMappings] = useState<ColumnMapping[]>([]);

  // Strict Documented Consent Default (Never fabricate opted_in from phone validity)
  const [consentConfig, setConsentConfig] = useState<ConsentMetadata>({
    status: 'unverified',
    source: 'unverified_import',
    capturedAt: new Date().toISOString(),
  });

  // Progress & Report State
  const [isProcessing, setIsProcessing] = useState(false);
  const [processedCount, setProcessedCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [validationReport, setValidationReport] = useState<ImportValidationReport | null>(null);
  const [processingTimeMs, setProcessingTimeMs] = useState<number>(0);

  // Audience & Staged Contacts
  const [allContacts, setAllContacts] = useState<NormalizedContact[]>([]);
  const [isLoadingContacts, setIsLoadingContacts] = useState(true);
  const [contactSyncNotice, setContactSyncNotice] = useState<string | null>(null);
  const [filterCriteria, setFilterCriteria] = useState<AudienceFilterCriteria>({
    sourceType: 'all',
  });
  const [importHistory, setImportHistory] = useState<ImportHistoryRecord[]>([]);

  // Load persisted contacts from PostgreSQL (merging local staged fallback), history & campaign drafts
  useEffect(() => {
    let active = true;
    const localHistory = getImportHistory();
    setImportHistory(localHistory);
    const localStaged = getStagedContacts();
    if (localStaged.length > 0) {
      setAllContacts(localStaged);
    }
    const loadedDrafts = getCampaignDrafts();
    setDrafts(loadedDrafts);

    (async () => {
      setIsLoadingContacts(true);
      try {
        const [dbContacts, dbHistory] = await Promise.all([
          fetchPersistedCampaignContacts(),
          fetchPersistedImportHistory(),
        ]);

        if (!active) return;

        if (dbHistory.length > 0) {
          setImportHistory(dbHistory);
        }

        if (dbContacts.length > 0) {
          // Merge DB contacts (authoritative) + any local-only staged contacts
          const dbPhoneSet = new Set(dbContacts.map((c) => c.normalizedPhone));
          const localOnly = localStaged.filter(
            (c) => c.normalizedPhone && !dbPhoneSet.has(c.normalizedPhone)
          );
          const merged = [...dbContacts, ...localOnly];
          setAllContacts(merged);
          saveStagedContacts(merged);
          if (localOnly.length > 0) {
            void upsertPersistedCampaignContacts(localOnly);
          }
        } else if (localStaged.length > 0) {
          // Migrate existing browser-staged contacts to PostgreSQL automatically
          const syncRes = await upsertPersistedCampaignContacts(localStaged);
          if (active && syncRes.success && syncRes.savedCount > 0) {
            setContactSyncNotice(`Synced ${syncRes.savedCount} existing staged contacts to CRM Contact Pool.`);
          }
        }
      } catch (err) {
        console.warn('[CrmCampaignsPage] Contact hydration error:', err);
      } finally {
        if (active) setIsLoadingContacts(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  // Convert Staging Record to Draft for Monitoring
  const convertStagingToDraft = (camp: StagingCampaignRecord): CampaignDraft => {
    return {
      id: camp.id,
      name: camp.name,
      objective: (camp.campaign_type as any) || 'project_launch',
      templateId: camp.template_name,
      templateName: camp.template_name,
      languageCode: camp.template_language,
      variableMappings: [],
      audienceFilters: { sourceType: 'all' },
      audienceStats: {
        totalContacts: camp.total_recipients,
        validContacts: camp.eligible_recipients,
        verifiedOptInContacts: camp.eligible_recipients,
        unverifiedContacts: camp.excluded_count,
        suppressedContacts: camp.opted_out_count,
        duplicateContacts: 0,
        eligibleAudience: camp.eligible_recipients,
      },
      status: (camp.status as any) || 'draft',
      createdAt: camp.created_at,
      updatedAt: camp.updated_at,
      auditTrail: [
        {
          timestamp: camp.created_at,
          action: 'Loaded from Staging Database',
          actor: 'Staff Admin',
          details: `Campaign ID: ${camp.id}`,
        },
      ],
    };
  };

  // 1. Handle File Upload
  const handleFileSelected = async (file: File) => {
    try {
      setCurrentFile(file);
      setIsProcessing(true);
      const parsed = await parseSpreadsheetFile(file);
      setParsedRows(parsed.rows);
      const mappings = autoDetectColumnMappings(parsed.headers, parsed.rows);
      setColumnMappings(mappings);
      setImportStep('mapped');
    } catch (err: any) {
      alert(`Error reading file: ${err.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // 2. Handle Mapping Updates
  const handleMappingChange = (fileHeader: string, newTarget: StandardField) => {
    setColumnMappings((prev) =>
      prev.map((m) => (m.fileHeader === fileHeader ? { ...m, targetField: newTarget } : m))
    );
  };

  // 3. Execute Processing & Validation
  const handleStartImport = async () => {
    if (!currentFile || parsedRows.length === 0) return;

    setIsProcessing(true);
    setImportStep('processing');
    setTotalCount(parsedRows.length);
    setProcessedCount(0);

    try {
      const crmPhones = await fetchExistingCrmLeadPhones();
      const suppressedPhones = await fetchAllSuppressedPhones();

      const result = await processSpreadsheetImport({
        rows: parsedRows,
        columnMappings,
        defaultConsent: consentConfig,
        existingCrmPhones: crmPhones,
        suppressedPhones,
        chunkSize: 500,
        onProgress: (done, total) => {
          setProcessedCount(done);
          setTotalCount(total);
        },
      });

      setValidationReport(result.report);
      setProcessingTimeMs(result.processingTimeMs);

      // Keep valid unique contacts and automatically remove duplicate phone numbers across lists
      const incomingValid = result.contacts.filter((c) => c.isValid && !c.isDuplicateInFile);
      const seenMerged = new Set<string>();
      const mergedContacts = [...incomingValid, ...allContacts].filter((c) => {
        if (!c.normalizedPhone) return false;
        if (seenMerged.has(c.normalizedPhone)) return false;
        seenMerged.add(c.normalizedPhone);
        return true;
      });
      setAllContacts(mergedContacts);
      saveStagedContacts(mergedContacts);

      const persistResult = await upsertPersistedCampaignContacts(incomingValid);
      if (persistResult.success) {
        setContactSyncNotice(
          `Saved ${persistResult.savedCount} contacts to CRM Contact Pool — ready across all future campaigns without re-uploading.`
        );
      } else {
        setContactSyncNotice(
          `Contacts imported locally, but database pool sync failed: ${persistResult.error || 'Unknown error'}`
        );
      }

      const historyRec: ImportHistoryRecord = {
        id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
        originalFilename: currentFile.name,
        fileSizeBytes: currentFile.size,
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
      saveImportRecord(historyRec);
      void savePersistedImportHistory(historyRec);
      setImportHistory(getImportHistory());

      setImportStep('completed');
    } catch (err: any) {
      alert(`Import validation failed: ${err.message}`);
      setImportStep('mapped');
    } finally {
      setIsProcessing(false);
    }
  };

  // Sync contacts uploaded directly inside Campaign Wizard Step 5 to CRM Contact Pool
  const handleContactsSyncedFromWizard = async (
    incomingValid: NormalizedContact[],
    historyRec: ImportHistoryRecord
  ) => {
    const seen = new Set<string>();
    const mergedContacts = [...incomingValid, ...allContacts].filter((c) => {
      if (!c.normalizedPhone) return false;
      if (seen.has(c.normalizedPhone)) return false;
      seen.add(c.normalizedPhone);
      return true;
    });
    setAllContacts(mergedContacts);
    saveStagedContacts(mergedContacts);

    const persistResult = await upsertPersistedCampaignContacts(incomingValid);
    if (persistResult.success) {
      setContactSyncNotice(
        `Saved ${persistResult.savedCount} contacts from "${historyRec.originalFilename}" to CRM Contact Pool.`
      );
    } else {
      setContactSyncNotice(
        `Uploaded contacts active for this campaign, but DB sync failed: ${persistResult.error || 'Unknown error'}`
      );
    }

    saveImportRecord(historyRec);
    void savePersistedImportHistory(historyRec);
    setImportHistory(getImportHistory());
  };

  // Load Fixture Test Data for quick verification
  const loadDemoFixture = (fixtureType: 'sample' | 'large_stress') => {
    const isStress = fixtureType === 'large_stress';
    const rowCount = isStress ? 10000 : 25;

    const mockHeaders = ['Full Name', 'Mobile Number', 'Preferred Location', 'Budget', 'Property Interest', 'BHK'];
    const locations = ['Neopolis, Kokapet', 'Gachibowli', 'Financial District', 'Tellapur', 'Miyapur', 'Bachupally'];
    const budgets = ['₹1.5 - 2.5 Cr', '₹2.5 - 4 Cr', '₹4 - 7 Cr', '₹7 Cr+'];
    const properties = ['The Cascades', 'Rise with 9', 'Pavani Mirai', 'Aparna Serenity', 'Urbanrise On Cloud 33'];
    const bhks = ['2 BHK', '3 BHK', '4 BHK'];

    const rows: RawParsedRow[] = [];
    for (let i = 1; i <= rowCount; i++) {
      let phone = `9198${String(i).padStart(8, '0')}`;
      if (i === 3) phone = '9999999999'; // suppressed fixture
      if (i === 5) phone = '12345'; // invalid fixture
      if (i === 10) phone = '919800000001'; // duplicate
      if (i === 15) phone = '919000000001';

      rows.push({
        rowIndex: i,
        data: {
          'Full Name': `Lead ${i} Kumar`,
          'Mobile Number': phone,
          'Preferred Location': locations[i % locations.length],
          'Budget': budgets[i % budgets.length],
          'Property Interest': properties[i % properties.length],
          'BHK': bhks[i % bhks.length],
        },
      });
    }

    setParsedRows(rows);
    const mappings = autoDetectColumnMappings(mockHeaders, rows);
    setColumnMappings(mappings);
    setCurrentFile(new File([''], isStress ? '10k_recipients_stress_test.csv' : 'hyderabad_buyers_sample.xlsx'));
    setImportStep('mapped');
    setActiveTab('imports');
  };

  const handleResetImport = () => {
    setImportStep('idle');
    setCurrentFile(null);
    setParsedRows([]);
    setColumnMappings([]);
    setValidationReport(null);
  };

  const handleClearAllContacts = async () => {
    const confirmed = window.confirm(
      `Clear all ${allContacts.length.toLocaleString()} saved contacts from the CRM Contact Pool? Future campaigns will require a new upload until contacts are imported again.`
    );
    if (!confirmed) return;

    await clearPersistedCampaignContacts();
    setAllContacts([]);
    saveStagedContacts([]);
    setContactSyncNotice(null);
    handleResetImport();
  };

  // Composer Handlers
  const handleOpenComposer = (draft?: CampaignDraft | null) => {
    setEditingDraft(draft || null);
    setActiveTab('create');
  };

  const handleSelectTemplateForCampaign = (template: any, languageCode?: string) => {
    const tmplName = template.template_name || template.name || 'campaign_template';
    const tmplLang = languageCode || template.language || template.defaultLanguage || 'en';
    const tmplCategory = template.category || 'MARKETING';
    setEditingDraft({
      id: `draft_${Date.now()}`,
      name: `${tmplName.replace(/_/g, ' ')} Campaign`,
      objective: tmplCategory === 'MARKETING' ? 'project_launch' : 'lead_reengagement',
      templateId: template.id || tmplName,
      templateName: tmplName,
      languageCode: tmplLang,
      variableMappings: [],
      audienceFilters: { sourceType: 'all' },
      audienceStats: {
        totalContacts: allContacts.length,
        validContacts: allContacts.filter((c) => c.isValid).length,
        verifiedOptInContacts: allContacts.filter((c) => c.consent.status === 'opted_in').length,
        unverifiedContacts: allContacts.filter((c) => c.consent.status === 'unverified').length,
        suppressedContacts: allContacts.filter((c) => c.isSuppressed).length,
        duplicateContacts: 0,
        eligibleAudience: allContacts.filter(
          (c) => c.isValid && c.consent.status === 'opted_in' && !c.isSuppressed
        ).length,
      },
      status: 'draft',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      auditTrail: [
        {
          timestamp: new Date().toISOString(),
          action: 'Created draft from Template Library',
          actor: 'Staff Admin',
          details: `Selected template: ${tmplName} (${tmplLang})`,
        },
      ],
    });
    setActiveTab('create');
  };

  const handleDraftSaved = (_savedDraft: CampaignDraft) => {
    setDrafts(getCampaignDrafts());
    setEditingDraft(null);
    setActiveTab('history');
  };

  const handleCampaignExecuted = (
    executedDraft: CampaignDraft,
    execution: { campaignId: string; status: string; executionMode: 'send_now' | 'scheduled' }
  ) => {
    setDrafts(getCampaignDrafts());
    setEditingDraft(null);
    if (execution.executionMode === 'send_now') {
      setMonitoredDraft(executedDraft);
    } else {
      setActiveTab('history');
    }
  };

  const filteredAudience = filterCampaignAudience(allContacts, filterCriteria);

  // If currently monitoring a campaign, render the live dispatch telemetry view
  if (monitoredDraft) {
    return (
      <CampaignMonitoringDashboard
        draft={monitoredDraft}
        allContacts={allContacts}
        onBack={() => setMonitoredDraft(null)}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Main Navigation Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
              <Send className="w-5 h-5 text-amber-400" />
              WhatsApp Campaign Manager
            </h1>
            <span className="text-[10px] bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded font-mono uppercase font-bold">
              {IS_CRM_STAGING ? 'Staging: ' : 'Production: '}
              {CRM_PROJECT_REF}
            </span>
            {IS_CRM_STAGING && (
              <span className="text-[10px] bg-amber-500/15 text-amber-300 border border-amber-500/40 px-2 py-0.5 rounded font-mono uppercase font-bold">
                STAGING — CAMPAIGN EXECUTION DISABLED
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-1">
            WhatsApp campaign preparation &amp; governance connected to{' '}
            {IS_CRM_STAGING ? 'staging' : 'production'} Supabase backend (
            <code className="text-emerald-400">{CRM_PROJECT_REF}</code>
            ). Template authoring, audience snapshots, approvals, and scheduling are enabled; live message sending is disabled on staging.
          </p>
        </div>

        {/* Global Quick Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={() => loadDemoFixture('sample')}
            className="border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-700 text-xs h-8"
          >
            <Sparkles className="w-3.5 h-3.5 mr-1.5 text-amber-400" />
            Load Sample CSV
          </Button>

          <Button
            size="sm"
            onClick={() => handleOpenComposer()}
            className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs h-8 px-3.5 rounded-lg shadow flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Create Campaign
          </Button>
        </div>
      </div>

      {/* 7 Dedicated Sub-Navigation Tabs (Section 3 Requirement) */}
      <div className="flex border-b border-slate-800 gap-1 sm:gap-4 text-xs font-medium overflow-x-auto pb-px">
        {/* 1. Overview */}
        <button
          onClick={() => setActiveTab('dashboard')}
          className={`pb-3 px-2 flex items-center gap-1.5 transition-colors relative whitespace-nowrap ${
            activeTab === 'dashboard' ? 'text-amber-400 font-bold' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Activity className="w-4 h-4" />
          <span>Overview</span>
          {activeTab === 'dashboard' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-amber-400 rounded-t-full" />
          )}
        </button>

        {/* 2. Campaigns (Phase 7B Builder) */}
        <button
          onClick={() => handleOpenComposer()}
          className={`pb-3 px-2 flex items-center gap-1.5 transition-colors relative whitespace-nowrap ${
            activeTab === 'create' ? 'text-amber-400 font-bold' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Plus className="w-4 h-4" />
          <span>Campaigns</span>
          {activeTab === 'create' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-amber-400 rounded-t-full" />
          )}
        </button>

        {/* 3. Templates */}
        <button
          onClick={() => setActiveTab('templates')}
          className={`pb-3 px-2 flex items-center gap-1.5 transition-colors relative whitespace-nowrap ${
            activeTab === 'templates' ? 'text-amber-400 font-bold' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>Templates</span>
          {activeTab === 'templates' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-amber-400 rounded-t-full" />
          )}
        </button>

        {/* 4. Approvals */}
        <button
          onClick={() => setActiveTab('approvals')}
          className={`pb-3 px-2 flex items-center gap-1.5 transition-colors relative whitespace-nowrap ${
            activeTab === 'approvals' ? 'text-amber-400 font-bold' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>Approvals</span>
          {activeTab === 'approvals' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-amber-400 rounded-t-full" />
          )}
        </button>

        {/* 5. Campaign History */}
        <button
          onClick={() => setActiveTab('history')}
          className={`pb-3 px-2 flex items-center gap-1.5 transition-colors relative whitespace-nowrap ${
            activeTab === 'history' ? 'text-amber-400 font-bold' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <History className="w-4 h-4" />
          <span>Campaign History</span>
          {activeTab === 'history' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-amber-400 rounded-t-full" />
          )}
        </button>

        {/* 5. Contact Imports */}
        <button
          onClick={() => setActiveTab('imports')}
          className={`pb-3 px-2 flex items-center gap-1.5 transition-colors relative whitespace-nowrap ${
            activeTab === 'imports' ? 'text-amber-400 font-bold' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>Contact Imports</span>
          {activeTab === 'imports' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-amber-400 rounded-t-full" />
          )}
        </button>

        {/* 6. Suppression List */}
        <button
          onClick={() => setActiveTab('suppression')}
          className={`pb-3 px-2 flex items-center gap-1.5 transition-colors relative whitespace-nowrap ${
            activeTab === 'suppression' ? 'text-amber-400 font-bold' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <ShieldAlert className="w-4 h-4" />
          <span>Suppression List</span>
          {activeTab === 'suppression' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-amber-400 rounded-t-full" />
          )}
        </button>

        {/* 7. Billing & Observability */}
        <button
          onClick={() => setActiveTab('billing')}
          className={`pb-3 px-2 flex items-center gap-1.5 transition-colors relative whitespace-nowrap ${
            activeTab === 'billing' ? 'text-amber-400 font-bold' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Receipt className="w-4 h-4" />
          <span>Billing & Observability</span>
          {activeTab === 'billing' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-amber-400 rounded-t-full" />
          )}
        </button>

        {/* 7c. Delivery Analytics & ROI (Phase 7C) */}
        <button
          onClick={() => setActiveTab('delivery_analytics')}
          className={`pb-3 px-2 flex items-center gap-1.5 transition-colors relative whitespace-nowrap ${
            activeTab === 'delivery_analytics' ? 'text-amber-400 font-bold' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <BarChart2 className="w-4 h-4" />
          <span>Delivery Analytics &amp; ROI</span>
          {activeTab === 'delivery_analytics' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-amber-400 rounded-t-full" />
          )}
        </button>

        {/* 7b. Intelligence & Attribution */}
        <button
          onClick={() => setActiveTab('intelligence')}
          className={`pb-3 px-2 flex items-center gap-1.5 transition-colors relative whitespace-nowrap ${
            activeTab === 'intelligence' ? 'text-amber-400 font-bold' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <BarChart2 className="w-4 h-4" />
          <span>Intelligence &amp; Attribution</span>
          {activeTab === 'intelligence' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-amber-400 rounded-t-full" />
          )}
        </button>

        {/* 8. Campaign Settings */}
        <button
          onClick={() => setActiveTab('settings')}
          className={`pb-3 px-2 flex items-center gap-1.5 transition-colors relative whitespace-nowrap ${
            activeTab === 'settings' ? 'text-amber-400 font-bold' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>Campaign Settings</span>
          {activeTab === 'settings' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-amber-400 rounded-t-full" />
          )}
        </button>
      </div>

      {/* TAB 1: CAMPAIGN DASHBOARD */}
      {activeTab === 'dashboard' && (
        <CampaignDashboardView
          onNavigateToTab={(t) => setActiveTab(t as CampaignTab)}
          onMonitorCampaign={(camp) => setMonitoredDraft(convertStagingToDraft(camp))}
        />
      )}

      {/* TAB: DELIVERY ANALYTICS & ROI (PHASE 7C) */}
      {activeTab === 'delivery_analytics' && <CampaignDeliveryAnalyticsView />}

      {/* TAB: INTELLIGENCE & ATTRIBUTION */}
      {activeTab === 'intelligence' && <CampaignIntelligenceView />}

      {/* TAB 2: CAMPAIGN BUILDER (PHASE 7B) */}
      {activeTab === 'create' && (
        <CampaignWorkflowWizardPhase7b
          initialTemplate={selectedPhase7bTemplate}
          onSaved={() => {
            setSelectedPhase7bTemplate(null);
            setActiveTab('approvals');
          }}
          onCancel={() => {
            setSelectedPhase7bTemplate(null);
            setActiveTab('dashboard');
          }}
        />
      )}

      {/* TAB: APPROVALS */}
      {activeTab === 'approvals' && <CampaignApprovalsTab />}

      {/* TAB 3: CAMPAIGN HISTORY */}
      {activeTab === 'history' && (
        <CampaignHistoryView
          onNewCampaign={() => handleOpenComposer()}
          onMonitorCampaign={(camp) => setMonitoredDraft(convertStagingToDraft(camp))}
        />
      )}

      {/* TAB 4: TEMPLATES (PHASE 7B) */}
      {activeTab === 'templates' && (
        <TemplateLibraryPhase7bView
          onSelectForCampaign={(tmpl) => {
            setSelectedPhase7bTemplate(tmpl);
            setActiveTab('create');
          }}
        />
      )}

      {/* TAB 5: CONTACT IMPORTS & AUDIENCE INGESTION */}
      {activeTab === 'imports' && (
        <div className="space-y-6">
          {/* Compliant Audience Metric Pills */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <span className="text-[10px] font-mono uppercase text-slate-400">Total Filtered Audience</span>
              <p className="text-xl font-bold text-slate-100 font-mono mt-0.5">
                {filteredAudience.totalAudience.toLocaleString()}
              </p>
              <span className="text-[11px] text-slate-500">From CRM and imports</span>
            </div>

            <div className="bg-slate-900 border border-emerald-500/30 rounded-xl p-4">
              <span className="text-[10px] font-mono uppercase text-emerald-400 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" /> Verified Opt-In
              </span>
              <p className="text-xl font-bold text-emerald-400 font-mono mt-0.5">
                {filteredAudience.sendableCount.toLocaleString()}
              </p>
              <span className="text-[11px] text-slate-500">Eligible for campaign dispatch</span>
            </div>

            <div className="bg-slate-900 border border-amber-500/30 rounded-xl p-4">
              <span className="text-[10px] font-mono uppercase text-amber-400 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" /> Unverified Consent
              </span>
              <p className="text-xl font-bold text-amber-400 font-mono mt-0.5">
                {filteredAudience.unverifiedCount.toLocaleString()}
              </p>
              <span className="text-[11px] text-slate-500">Requires documented opt-in proof</span>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <span className="text-[10px] font-mono uppercase text-red-400">Suppressed / Opted-Out</span>
              <p className="text-xl font-bold text-red-400 font-mono mt-0.5">
                {filteredAudience.suppressedCount.toLocaleString()}
              </p>
              <span className="text-[11px] text-slate-500">Excluded from all sends</span>
            </div>
          </div>

          {/* Persistent Pool Sync Notice */}
          {contactSyncNotice && (
            <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-4 py-2.5 text-xs text-emerald-200 flex items-center justify-between gap-3">
              <span className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                {contactSyncNotice}
              </span>
              <button
                type="button"
                onClick={() => setContactSyncNotice(null)}
                className="text-emerald-400 hover:text-emerald-200 text-[11px] font-medium"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Import Flow Area */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                  <FileSpreadsheet className="w-5 h-5 text-amber-400" />
                  Import Spreadsheet (CSV / Excel)
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Contacts imported here are permanently saved to your CRM Contact Pool and automatically loaded for all future campaigns.
                </p>
              </div>

              {importStep !== 'idle' && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleResetImport}
                  className="border-slate-700 text-slate-300 text-xs"
                >
                  Upload Another File
                </Button>
              )}
            </div>

            {importStep === 'idle' && (
              <FileDropzone onFileSelected={handleFileSelected} isProcessing={isProcessing} />
            )}

            {importStep === 'mapped' && (
              <div className="space-y-6">
                <ColumnMapper
                  mappings={columnMappings}
                  onMappingChange={handleMappingChange}
                />

                <ConsentConfigCard
                  consent={consentConfig}
                  onChange={setConsentConfig}
                />

                <div className="flex justify-end gap-3 pt-2">
                  <Button
                    variant="outline"
                    onClick={handleResetImport}
                    className="border-slate-700 text-slate-300 text-xs"
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={handleStartImport}
                    className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs px-4"
                  >
                    Import Contacts
                  </Button>
                </div>
              </div>
            )}

            {importStep === 'processing' && (
              <ImportProgressModal
                isOpen={true}
                processedRows={processedCount}
                totalRows={totalCount}
                current={processedCount}
                total={totalCount}
                filename={currentFile?.name || 'spreadsheet.csv'}
              />
            )}

            {importStep === 'completed' && validationReport && (
              <ImportSummaryCard
                report={validationReport}
                processingTimeMs={processingTimeMs}
                filename={currentFile?.name || 'spreadsheet.csv'}
                onReset={handleResetImport}
                onViewAudience={() => setActiveTab('imports')}
                onCreateCampaign={() => setActiveTab('create')}
              />
            )}
          </div>

          {/* Imported Contacts Filtering & Preview */}
          <div className="space-y-4 pt-4 border-t border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                <Users className="w-5 h-5 text-amber-400" />
                Imported Contacts &amp; Audience Filter
              </h3>
              {allContacts.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleClearAllContacts}
                  className="border-slate-700 text-slate-300 hover:text-red-300 hover:border-red-500/40 text-xs"
                >
                  Clear Imported Contacts
                </Button>
              )}
            </div>

            <AudienceFilterPanel
              criteria={filterCriteria}
              onChange={setFilterCriteria}
              availableLocations={
                filteredAudience.availableLocations.length > 0
                  ? filteredAudience.availableLocations
                  : ['Neopolis, Kokapet', 'Gachibowli', 'Financial District', 'Tellapur', 'Miyapur', 'Bachupally']
              }
              availableProperties={
                filteredAudience.availableProperties.length > 0
                  ? filteredAudience.availableProperties
                  : ['The Cascades', 'Rise with 9', 'Pavani Mirai', 'Aparna Serenity', 'Urbanrise On Cloud 33']
              }
              availableBudgets={
                filteredAudience.availableBudgets.length > 0
                  ? filteredAudience.availableBudgets
                  : ['₹1.5 - 2.5 Cr', '₹2.5 - 4 Cr', '₹4 - 7 Cr', '₹7 Cr+']
              }
              availableBhkTypes={
                filteredAudience.availableBhkTypes.length > 0
                  ? filteredAudience.availableBhkTypes
                  : ['2 BHK', '3 BHK', '4 BHK']
              }
              availableSources={['all', 'crm_lead', 'csv_import', 'web_form', 'walk_in']}
              onReset={() => setFilterCriteria({ sourceType: 'all' })}
            />

            <AudiencePreviewTable contacts={filteredAudience.contacts} />
          </div>
        </div>
      )}

      {/* TAB 6: SUPPRESSION LIST */}
      {activeTab === 'suppression' && (
        <SuppressionListView />
      )}

      {/* TAB 7: BILLING & OBSERVABILITY */}
      {activeTab === 'billing' && (
        <CampaignBillingView />
      )}

      {/* TAB 8: CAMPAIGN SETTINGS */}
      {activeTab === 'settings' && (
        <CampaignSettingsView />
      )}
    </div>
  );
};
