// ==============================================================================
// Guided Step-by-Step Campaign Composer Wizard (Stage 3)
// Strictly draft persistence, approved template gating, and live simulation
// ==============================================================================

import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Smartphone,
  Users,
  ShieldCheck,
  Save,
  Globe,
  Tag,
  Eye,
  Info,
  Image as ImageIcon,
  Upload,
  Calendar,
  Send,
  X
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  CampaignDraft,
  CampaignObjective,
  VariableMapping,
  WhatsAppTemplate,
  TemplateTranslation,
  CampaignAudienceStats,
} from '@/lib/campaignComposer/types';
import {
  NormalizedContact,
  AudienceFilterCriteria,
  ImportHistoryRecord,
} from '@/lib/campaignImport/types';
import {
  getApprovedTemplates,
  getTemplateById,
  getTemplatePlaceholders,
  interpolateComponentText,
  buildSmartVariableMappings,
  resolvePlaceholderDetails,
  analyzeTemplateRecipientConsistency,
  selectPreviewRecipient,
  resolveHeaderImageInfo,
  mergeApprovedComposerTemplates,
} from '@/lib/campaignComposer/templateService';
import { getTemplates } from '@/lib/templateManagementService';
import {
  calculateAudienceEligibility,
  validateCampaignDraft,
  saveCampaignDraft,
} from '@/lib/campaignComposer/campaignStorage';
import {
  createStagingCampaignDraft,
  prepareAndExecuteCampaign,
} from '@/lib/campaignStagingService';
import { VariableMapperCard } from './VariableMapperCard';
import { AudienceSelectionCard, Step5UploadMeta } from './AudienceSelectionCard';
import { WhatsAppPhonePreview } from './WhatsAppPhonePreview';
import { CampaignExecutionModal } from './CampaignExecutionModal';

interface CampaignComposerWizardProps {
  initialDraft?: CampaignDraft | null;
  allContacts: NormalizedContact[];
  isLoadingContacts?: boolean;
  onContactsSynced?: (incomingValid: NormalizedContact[], historyRec: ImportHistoryRecord) => void;
  onCancel: () => void;
  onSaved: (savedDraft: CampaignDraft) => void;
  onExecuted?: (
    executedDraft: CampaignDraft,
    execution: {
      campaignId: string;
      status: string;
      executionMode: 'send_now' | 'scheduled';
      scheduledAt?: string | null;
    }
  ) => void;
  onOpenTemplates?: () => void;
}

const STEPS = [
  { id: 1, title: 'Details', desc: 'Name & Objective' },
  { id: 2, title: 'Template', desc: 'Approved Meta Template' },
  { id: 3, title: 'Language', desc: 'Select Translation' },
  { id: 4, title: 'Variables', desc: 'Map Placeholders' },
  { id: 5, title: 'Audience', desc: 'Filter Recipients' },
  { id: 6, title: 'Preview', desc: 'Live Simulation' },
  { id: 7, title: 'Summary', desc: 'Validation & Save' },
];

const OBJECTIVES: Array<{ id: CampaignObjective; label: string; desc: string }> = [
  { id: 'project_launch', label: '🚀 Project Launch', desc: 'Announce new towers, luxury phases, or project kickoffs' },
  { id: 'lead_reengagement', label: '🔄 Lead Re-engagement', desc: 'Re-ignite inactive buyers with fresh updates' },
  { id: 'open_house', label: '🏡 Open House / Site Visit', desc: 'Drive weekend visits to experience centers' },
  { id: 'price_alert', label: '💰 Price Advantage Alert', desc: 'Time-sensitive pricing or pre-launch incentives' },
  { id: 'event_invitation', label: '🎟️ VIP Event Invitation', desc: 'Private showcases, groundbreakings, or cocktail previews' },
  { id: 'general_promotional', label: '📢 General Promotional', desc: 'Quarterly newsletters or brand campaigns' },
];

export const CampaignComposerWizard: React.FC<CampaignComposerWizardProps> = ({
  initialDraft,
  allContacts,
  isLoadingContacts = false,
  onContactsSynced,
  onCancel,
  onSaved,
  onExecuted,
  onOpenTemplates,
}) => {
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [approvedTemplates, setApprovedTemplates] = useState<WhatsAppTemplate[]>(() =>
    getApprovedTemplates()
  );

  // Synchronize approved templates from CRM Supabase table (read-only)
  useEffect(() => {
    let active = true;
    getTemplates()
      .then((dbTemplates) => {
        if (!active) return;
        const merged = mergeApprovedComposerTemplates(dbTemplates);
        if (merged.length > 0) {
          setApprovedTemplates(merged);
        }
      })
      .catch(() => {
        // Keep seeded approved templates on fallback
      });
    return () => {
      active = false;
    };
  }, []);

  // Wizard Form State
  const [name, setName] = useState<string>(initialDraft?.name || '');
  const [objective, setObjective] = useState<CampaignObjective>(
    initialDraft?.objective || 'project_launch'
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    initialDraft?.templateId || approvedTemplates[0]?.id || ''
  );
  const [languageCode, setLanguageCode] = useState<string>(
    initialDraft?.languageCode || approvedTemplates[0]?.defaultLanguage || 'en_US'
  );
  const [variableMappings, setVariableMappings] = useState<VariableMapping[]>(
    initialDraft?.variableMappings || []
  );
  const [headerMediaUrl, setHeaderMediaUrl] = useState<string>(
    initialDraft?.headerMediaUrl || ''
  );
  const [filterCriteria, setFilterCriteria] = useState<AudienceFilterCriteria>(
    initialDraft?.audienceFilters || { sourceType: 'all' }
  );
  const [campaignUploadedContacts, setCampaignUploadedContacts] = useState<NormalizedContact[] | null>(null);
  const [uploadedSheetMeta, setUploadedSheetMeta] = useState<Step5UploadMeta | null>(null);

  // Recipient Simulation State
  const [simulatedRecipientIndex, setSimulatedRecipientIndex] = useState<number>(0);

  // Active Template & Translation (match by ID or template name so DB-selected templates never fall back to wrong template)
  const selectedTemplate =
    getTemplateById(selectedTemplateId, approvedTemplates) ||
    (initialDraft?.templateName
      ? getTemplateById(initialDraft.templateName, approvedTemplates)
      : undefined) ||
    approvedTemplates[0];
  const activeTranslation =
    selectedTemplate?.translations.find((t) => t.code === languageCode) ||
    selectedTemplate?.translations[0];

  const lastMappingInitKeyRef = useRef<string | null>(null);

  // Initialize context-aware smart variable mappings when template, language, or placeholder signature changes
  useEffect(() => {
    if (!activeTranslation || !selectedTemplate) return;
    const placeholderSig = getTemplatePlaceholders(activeTranslation.components)
      .map((p) => `${p.componentType}:${p.placeholder}`)
      .join(',');
    const initKey = `${selectedTemplate.id}::${activeTranslation.code}::${placeholderSig}`;
    if (lastMappingInitKeyRef.current === initKey) return;

    const isInitialDraftMatch =
      Boolean(initialDraft) &&
      (selectedTemplate.id === initialDraft?.templateId ||
        selectedTemplate.name === initialDraft?.templateName) &&
      activeTranslation.code === initialDraft?.languageCode &&
      (initialDraft?.variableMappings?.length || 0) > 0 &&
      lastMappingInitKeyRef.current === null;

    const newMappings = buildSmartVariableMappings(
      activeTranslation.components,
      isInitialDraftMatch ? initialDraft?.variableMappings : [],
      isInitialDraftMatch
    );

    lastMappingInitKeyRef.current = initKey;
    setVariableMappings(newMappings);
  }, [selectedTemplate?.id, selectedTemplate?.name, activeTranslation?.code, activeTranslation?.components, approvedTemplates.length]);

  const effectiveContacts = campaignUploadedContacts !== null ? campaignUploadedContacts : allContacts;

  // Recalculate audience stats reactively
  const { stats: audienceStats, eligibleContacts } = calculateAudienceEligibility(
    effectiveContacts,
    filterCriteria
  );

  const handleApplyExcelContacts = (
    resultContacts: NormalizedContact[],
    meta: Step5UploadMeta,
    historyRec: ImportHistoryRecord
  ) => {
    const incomingValid = resultContacts.filter((c) => c.isValid && !c.isDuplicateInFile);

    if (meta.mode === 'replace_campaign') {
      setCampaignUploadedContacts(resultContacts);
      setFilterCriteria((prev) => ({ ...prev, sourceType: 'spreadsheet_imports' }));
    } else {
      const seen = new Set<string>();
      const merged = [...resultContacts, ...allContacts].filter((c) => {
        if (!c.normalizedPhone) return true; // Keep invalid rows for diagnostic reporting
        if (seen.has(c.normalizedPhone)) return false;
        seen.add(c.normalizedPhone);
        return true;
      });
      setCampaignUploadedContacts(merged);
      setFilterCriteria((prev) => ({ ...prev, sourceType: 'all' }));
    }

    setUploadedSheetMeta(meta);
    setSimulatedRecipientIndex(0);
    onContactsSynced?.(incomingValid, historyRec);
  };

  const handleResetUploadedSheet = () => {
    setCampaignUploadedContacts(null);
    setUploadedSheetMeta(null);
    setSimulatedRecipientIndex(0);
  };

  // Select preview recipient strictly matching the selected template's project (or neutral sample fallback)
  const previewSelection = selectPreviewRecipient(
    eligibleContacts,
    selectedTemplate?.name || templateId || '',
    activeTranslation?.components || [],
    variableMappings,
    simulatedRecipientIndex
  );

  const safeRecipientIndex = previewSelection.safeIndex;
  const isSampleFallbackRecipient = previewSelection.isSampleFallback;
  const previewMatchingRecipients = previewSelection.matchingRecipients;
  const activeRecipient = previewSelection.recipient;

  // Draft Validation Check
  const draftToValidate: CampaignDraft = {
    id: initialDraft?.id || `draft_${Date.now()}`,
    name,
    objective,
    templateId: selectedTemplate?.id || '',
    templateName: selectedTemplate?.name || '',
    languageCode,
    variableMappings,
    ...(headerMediaUrl ? { headerMediaUrl } : {}),
    audienceFilters: filterCriteria,
    audienceStats,
    status: 'draft',
    createdAt: initialDraft?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    auditTrail: initialDraft?.auditTrail || [],
  };

  const validation = validateCampaignDraft(draftToValidate, selectedTemplate);

  // Handle Save Draft (Persists to Staging PostgreSQL DB & Local State)
  const [isSaving, setIsSaving] = useState(false);

  const handleSaveDraft = async () => {
    if (!validation.isValid) {
      alert(`Please fix validation errors before saving:\n- ${validation.errors.join('\n- ')}`);
      return;
    }

    setIsSaving(true);
    try {
      // 1. Prepare recipients strictly from eligibleContacts (never bypass consent/suppression)
      const dbRecipients = eligibleContacts.map((c) => ({
        phone: c.formattedPhone || c.rawPhone || '',
        normalizedPhone: c.normalizedPhone || c.rawPhone.replace(/\D/g, ''),
        name: c.name || 'Valued Buyer',
        variables: variableMappings.reduce((acc, m) => {
          acc[m.placeholder] = resolvePlaceholderDetails(
            m.placeholder,
            m.componentType,
            variableMappings,
            c
          ).resolvedValue;
          return acc;
        }, {} as Record<string, string>),
        consentStatus: (c.consent?.status as any) || 'unverified',
        consentSource: c.consent?.source || 'staged_import',
      }));

      // 2. Persist to Staging PostgreSQL Database (status: 'draft')
      let stagingCampaignId = draftToValidate.id;
      try {
        const res = await createStagingCampaignDraft({
          name: draftToValidate.name,
          description: `WhatsApp campaign using ${draftToValidate.templateName}`,
          campaignType: draftToValidate.objective,
          templateName: draftToValidate.templateName,
          templateLanguage: draftToValidate.languageCode,
          templateSnapshot: selectedTemplate,
          variableMappings: draftToValidate.variableMappings,
          audienceSource: 'combined',
          recipients: dbRecipients,
        });
        if (res.success && res.campaignId) {
          stagingCampaignId = res.campaignId;
        }
      } catch (dbErr) {
        console.warn('[Composer] DB insert failed, falling back to local draft state:', dbErr);
      }

      const finalDraftToSave: CampaignDraft = {
        ...draftToValidate,
        id: stagingCampaignId,
      };

      const saved = saveCampaignDraft(
        finalDraftToSave,
        'Staff Admin',
        initialDraft ? 'Updated campaign draft configuration' : 'Created new campaign draft'
      );
      onSaved(saved);
    } finally {
      setIsSaving(false);
    }
  };

  // Gate B: Send Now & Schedule Campaign Execution State
  const [executionModalOpen, setExecutionModalOpen] = useState(false);
  const [executionModalMode, setExecutionModalMode] = useState<'send_now' | 'scheduled'>('send_now');
  const [isExecuting, setIsExecuting] = useState(false);
  const [executionError, setExecutionError] = useState<string | null>(null);

  const isActiveTranslationApproved =
    String(activeTranslation?.status || '').toUpperCase() === 'APPROVED';

  const canExecuteCampaign =
    validation.isValid &&
    isActiveTranslationApproved &&
    audienceStats.eligibleAudience > 0 &&
    !isSaving &&
    !isExecuting;

  const openExecutionModal = (mode: 'send_now' | 'scheduled') => {
    setExecutionError(null);
    setExecutionModalMode(mode);
    setExecutionModalOpen(true);
  };

  const handleConfirmExecution = async (opts: {
    mode: 'send_now' | 'scheduled';
    scheduledAtUtc: string | null;
    timezone: string;
    dryRun: boolean;
    liveDispatchConfirmed: boolean;
    userConfirmedExecution: boolean;
  }) => {
    setExecutionError(null);
    setIsExecuting(true);
    try {
      const dbRecipients = eligibleContacts.map((c) => ({
        phone: c.formattedPhone || c.rawPhone || '',
        normalizedPhone: c.normalizedPhone || c.rawPhone.replace(/\D/g, ''),
        name: c.name || 'Valued Buyer',
        variables: variableMappings.reduce((acc, m) => {
          acc[m.placeholder] = resolvePlaceholderDetails(
            m.placeholder,
            m.componentType,
            variableMappings,
            c
          ).resolvedValue;
          return acc;
        }, {} as Record<string, string>),
        consentStatus: (c.consent?.status as string) || 'unverified',
        consentSource: c.consent?.source || 'staged_import',
      }));

      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        draftToValidate.id
      );

      const res = await prepareAndExecuteCampaign({
        campaignId: isUuid ? draftToValidate.id : undefined,
        name: draftToValidate.name,
        description: `WhatsApp campaign using ${draftToValidate.templateName}`,
        campaignType: draftToValidate.objective,
        templateName: draftToValidate.templateName,
        templateLanguage: draftToValidate.languageCode,
        templateSnapshot: selectedTemplate,
        variableMappings: draftToValidate.variableMappings,
        headerMediaUrl: headerMediaUrl || null,
        audienceSource: 'combined',
        executionMode: opts.mode,
        scheduledAtUtc: opts.scheduledAtUtc,
        timezone: opts.timezone,
        dryRun: opts.dryRun,
        liveDispatchConfirmed: opts.liveDispatchConfirmed,
        userConfirmedExecution: opts.userConfirmedExecution,
        exclusionSummary: {
          totalSelected: audienceStats.totalContacts,
          eligibleCount: audienceStats.eligibleAudience,
          ineligibleCount: Math.max(0, audienceStats.totalContacts - audienceStats.eligibleAudience),
          reasons: {
            unverified: audienceStats.unverifiedContacts,
            suppressed: audienceStats.suppressedContacts,
            invalid_phone: audienceStats.invalidPhoneContacts || 0,
            duplicates: audienceStats.duplicateContacts,
            filter_excluded: audienceStats.filterExcludedContacts || 0,
          },
        },
        recipients: dbRecipients,
      });

      if (!res.success || !res.campaignId) {
        setExecutionError(res.error || 'Campaign execution failed on backend.');
        return;
      }

      const executedDraft: CampaignDraft = {
        ...draftToValidate,
        id: res.campaignId,
        status: (res.status as any) || (opts.mode === 'scheduled' ? 'scheduled' : 'running'),
      };

      const saved = saveCampaignDraft(
        executedDraft,
        'Staff Admin',
        opts.mode === 'scheduled'
          ? `Scheduled campaign for ${opts.scheduledAtUtc} (${opts.timezone})`
          : `Started campaign execution (${res.mode || 'dry_run'})`
      );

      setExecutionModalOpen(false);
      if (onExecuted) {
        onExecuted(saved, {
          campaignId: res.campaignId,
          status: res.status || executedDraft.status,
          executionMode: opts.mode,
          scheduledAt: res.scheduledAt,
        });
      } else {
        onSaved(saved);
      }
    } finally {
      setIsExecuting(false);
    }
  };

  // Resolve sample text for Execution Modal preview
  const modalPreviewRecipient = activeRecipient;
  const modalHeaderComp = activeTranslation?.components.find((c) => c.type === 'HEADER');
  const modalBodyComp = activeTranslation?.components.find((c) => c.type === 'BODY');
  const modalPreviewHeaderText =
    modalHeaderComp?.format === 'TEXT' && modalHeaderComp.text
      ? interpolateComponentText(modalHeaderComp.text, 'HEADER', variableMappings, modalPreviewRecipient)
      : undefined;
  const modalPreviewBodyText = modalBodyComp?.text
    ? interpolateComponentText(modalBodyComp.text, 'BODY', variableMappings, modalPreviewRecipient)
    : 'Select an approved template to preview message content.';

  return (
    <div className="space-y-6">
      {/* Wizard Header Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/30">
              Stage 3 Composer
            </span>
            <span className="text-xs text-slate-400">Step {currentStep} of {STEPS.length}</span>
          </div>
          <h2 className="text-lg font-bold text-slate-100">
            {initialDraft ? 'Edit Campaign Draft' : 'Create WhatsApp Campaign Draft'}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onCancel}
            className="border-slate-700 text-slate-300 hover:bg-slate-800 text-xs"
          >
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={handleSaveDraft}
            disabled={!name.trim()}
            className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs px-4 py-2 rounded-xl flex items-center gap-1.5 shadow"
          >
            <Save className="w-3.5 h-3.5" />
            Save as Draft
          </Button>
        </div>
      </div>

      {/* Progress Step Indicator */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 overflow-x-auto">
        <div className="flex items-center justify-between min-w-[620px] gap-2">
          {STEPS.map((s) => {
            const isDone = currentStep > s.id;
            const isCurrent = currentStep === s.id;
            return (
              <div
                key={s.id}
                onClick={() => setCurrentStep(s.id)}
                className={`flex-1 flex items-center gap-2.5 p-2 rounded-xl cursor-pointer transition-all ${
                  isCurrent
                    ? 'bg-amber-500/15 border border-amber-500/40 text-amber-300'
                    : isDone
                    ? 'text-emerald-400 hover:bg-slate-800/40'
                    : 'text-slate-500 hover:bg-slate-800/20'
                }`}
              >
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                    isCurrent
                      ? 'bg-amber-500 text-slate-950'
                      : isDone
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {isDone ? <Check className="w-3.5 h-3.5" /> : s.id}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate leading-tight">{s.title}</div>
                  <div className="text-[10px] text-slate-400 truncate">{s.desc}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Wizard Step Body */}
      <div className="min-h-[420px]">
        {/* STEP 1: Campaign Details */}
        {currentStep === 1 && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-6">
            <div className="border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-slate-100">Step 1: Campaign Name & Strategic Objective</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Define the promotional initiative title and internal classification for reporting.
              </p>
            </div>

            <div className="space-y-4 max-w-2xl">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Campaign Title <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. The Cascades Neopolis — Q4 Investor Showcase"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-2">
                  Campaign Objective <span className="text-red-400">*</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {OBJECTIVES.map((obj) => (
                    <div
                      key={obj.id}
                      onClick={() => setObjective(obj.id)}
                      className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                        objective === obj.id
                          ? 'bg-amber-500/10 border-amber-500 text-slate-100 ring-1 ring-amber-500/30'
                          : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      <div className="text-xs font-bold text-slate-200">{obj.label}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">{obj.desc}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: Template Selection */}
        {currentStep === 2 && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-6">
            <div className="border-b border-slate-800 pb-3 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-100">Step 2: Select Meta WhatsApp Template</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Only templates approved by Meta for marketing or utility can be attached to campaigns.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="text-xs font-mono text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/30">
                  {approvedTemplates.length} Approved Available
                </div>
                {onOpenTemplates && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={onOpenTemplates}
                    className="border-slate-700 text-slate-200 hover:bg-slate-800 text-xs h-7 px-2.5"
                  >
                    + Create / Submit Template
                  </Button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {approvedTemplates.map((tmpl) => {
                const defaultTrans = tmpl.translations.find((t) => t.code === tmpl.defaultLanguage) ||
                  tmpl.translations[0];
                const isSelected = selectedTemplateId === tmpl.id;

                return (
                  <div
                    key={tmpl.id}
                    onClick={() => {
                      setSelectedTemplateId(tmpl.id);
                      setLanguageCode(tmpl.defaultLanguage);
                      setHeaderMediaUrl('');
                    }}
                    className={`p-4 rounded-xl border cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-slate-950 border-amber-500 ring-1 ring-amber-500/40 shadow-lg shadow-amber-950/20'
                        : 'bg-slate-950/60 border-slate-800 hover:border-slate-700 hover:bg-slate-950/80'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="font-mono text-xs font-bold text-slate-100">{tmpl.name}</span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        Approved
                      </span>
                    </div>

                    <p className="text-xs text-slate-300 line-clamp-2 mb-3">
                      {defaultTrans.components.find((c) => c.type === 'BODY')?.text}
                    </p>

                    <div className="flex items-center justify-between text-[11px] text-slate-400 pt-2 border-t border-slate-800/80">
                      <span className="text-purple-300 font-medium">{tmpl.category}</span>
                      <span>{tmpl.translations.length} Language{tmpl.translations.length > 1 ? 's' : ''}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 3: Language Selection */}
        {currentStep === 3 && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-6">
            <div className="border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-slate-100">Step 3: Select Template Language</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Choose from approved Meta language translations configured for template <span className="font-mono text-amber-400">{selectedTemplate.name}</span>.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-xl">
              {selectedTemplate.translations.map((trans) => {
                const isSelected = languageCode === trans.code;
                return (
                  <div
                    key={trans.code}
                    onClick={() => setLanguageCode(trans.code)}
                    className={`p-4 rounded-xl border cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-amber-500/10 border-amber-500 ring-1 ring-amber-500/30'
                        : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-mono text-xs font-bold text-slate-200">{trans.code}</span>
                      <span className="text-[10px] font-medium text-emerald-400">{trans.status}</span>
                    </div>
                    <div className="text-xs font-bold text-slate-100">{trans.languageName}</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 4: Variable Mapping */}
        {currentStep === 4 && activeTranslation && (
          <VariableMapperCard
            components={activeTranslation.components}
            mappings={variableMappings}
            onChangeMappings={setVariableMappings}
          />
        )}

        {/* STEP 5: Audience Selection */}
        {currentStep === 5 && (
          <AudienceSelectionCard
            allContacts={effectiveContacts}
            isLoadingContacts={isLoadingContacts}
            filterCriteria={filterCriteria}
            onChangeFilterCriteria={setFilterCriteria}
            audienceStats={audienceStats}
            uploadedSheetMeta={uploadedSheetMeta}
            onApplyExcelContacts={handleApplyExcelContacts}
            onResetUploadedSheet={handleResetUploadedSheet}
          />
        )}

        {/* STEP 6: Live Simulation & Preview */}
        {currentStep === 6 && activeTranslation && (() => {
          const activePlaceholders = getTemplatePlaceholders(activeTranslation.components);
          const resolvedRows = activePlaceholders.map(({ placeholder, componentType }) =>
            resolvePlaceholderDetails(placeholder, componentType, variableMappings, activeRecipient)
          );
          const hasUnmappedOrMissing = resolvedRows.some((r) => !r.isMapped || r.isMissingValue);
          const consistency = analyzeTemplateRecipientConsistency(
            selectedTemplate?.name || '',
            activeTranslation.components,
            variableMappings,
            activeRecipient
          );
          const headerComp = activeTranslation.components.find((c) => c.type === 'HEADER');
          const headerImageInfo = resolveHeaderImageInfo(headerComp, headerMediaUrl || undefined);

          return (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                    <Eye className="w-4 h-4 text-emerald-400" />
                    Live Recipient Personalization Simulator
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Inspect how each verified recipient will view this WhatsApp message with personalized data.
                  </p>
                  <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-mono bg-slate-950 text-sky-300 border border-sky-500/30 px-2.5 py-1 rounded-lg">
                    <Info className="w-3.5 h-3.5 text-sky-400 flex-shrink-0" />
                    <span>
                      {isSampleFallbackRecipient
                        ? `Preview data source: Neutral Sample Preview (${previewSelection.sampleReason || 'sample data only'}).`
                        : 'Preview data source: Active Matching Recipient + Selected Campaign Template.'}
                    </span>
                  </div>
                </div>

                {previewMatchingRecipients.length > 0 && (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-slate-400">
                      Recipient {safeRecipientIndex + 1} of {previewMatchingRecipients.length}:
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={safeRecipientIndex === 0}
                      onClick={() => setSimulatedRecipientIndex((p) => Math.max(0, p - 1))}
                      className="h-7 px-2 border-slate-700 text-slate-300"
                    >
                      Previous
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={safeRecipientIndex >= previewMatchingRecipients.length - 1}
                      onClick={() => setSimulatedRecipientIndex((p) => p + 1)}
                      className="h-7 px-2 border-slate-700 text-slate-300"
                    >
                      Next
                    </Button>
                  </div>
                )}
              </div>

              {/* Project & Template Consistency Alert */}
              {consistency.hasMismatch && (
                <div
                  className={`rounded-xl p-3.5 text-xs flex items-start gap-2.5 border ${
                    consistency.isExplicitStaticOverride
                      ? 'bg-sky-500/10 border-sky-500/30 text-sky-200'
                      : 'bg-amber-500/10 border-amber-500/40 text-amber-200'
                  }`}
                >
                  {consistency.isExplicitStaticOverride ? (
                    <Info className="w-4 h-4 text-sky-400 flex-shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-1 flex-1">
                    <div className="font-bold">
                      {consistency.isExplicitStaticOverride
                        ? 'Intentional Cross-Project Campaign Mapping Active'
                        : 'Recipient Project & Template Content Mismatch'}
                    </div>
                    <p className="leading-relaxed opacity-90">{consistency.summary}</p>
                    <div className="flex flex-wrap gap-3 text-[11px] font-mono pt-0.5">
                      <span>
                        Recipient Project:{' '}
                        <strong className="text-slate-100">{consistency.recipientProject}</strong>
                      </span>
                      <span>
                        Template / Message Content:{' '}
                        <strong className="text-slate-100">{consistency.effectiveMessageProject}</strong>
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left Recipient Card & Variable Inspection (7 cols) */}
                <div className="lg:col-span-7 space-y-4">
                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <span className="text-xs font-bold text-slate-200">Active Simulated Recipient</span>
                      {isSampleFallbackRecipient ? (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                          Sample Preview (Not Real Contact)
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                          Verified Opt-In
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="text-slate-500 block text-[11px]">Name:</span>
                        <span className="font-semibold text-slate-200">{activeRecipient.name || '—'}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block text-[11px]">Phone:</span>
                        <span className="font-mono text-slate-200">
                          {activeRecipient.formattedPhone || activeRecipient.rawPhone || '—'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block text-[11px]">Location:</span>
                        <span className="text-slate-200">{activeRecipient.location || '—'}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block text-[11px]">Project:</span>
                        <span className="text-slate-200">{activeRecipient.propertyInterest || '—'}</span>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                      <span>
                        Selected Template:{' '}
                        <code className="text-amber-300 font-mono">{selectedTemplate?.name}</code> (
                        {activeTranslation.code})
                      </span>
                      <button
                        type="button"
                        onClick={() => setCurrentStep(2)}
                        className="text-amber-400 hover:text-amber-300 underline"
                      >
                        Change Template
                      </button>
                    </div>
                  </div>

                  {/* Image Header Status & Preview Media Override (only if template has IMAGE header) */}
                  {headerComp?.format === 'IMAGE' && (
                    <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                          <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
                          Header Image Source
                        </span>
                        <span
                          className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                            headerImageInfo.status === 'url_available'
                              ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                              : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                          }`}
                        >
                          {headerImageInfo.status === 'url_available'
                            ? 'Template Image Loaded'
                            : headerImageInfo.status === 'meta_handle_only'
                            ? 'Meta Handle Attached'
                            : 'Image Missing'}
                        </span>
                      </div>

                      {headerImageInfo.imageUrl ? (
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 bg-slate-900/70 px-2.5 py-1.5 rounded-lg border border-slate-800">
                          <span className="truncate font-mono">{headerImageInfo.imageUrl}</span>
                          {headerMediaUrl && (
                            <button
                              type="button"
                              onClick={() => setHeaderMediaUrl('')}
                              className="text-slate-400 hover:text-red-400 flex items-center gap-1 flex-shrink-0"
                            >
                              <X className="w-3 h-3" /> Reset
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg p-2.5 space-y-2">
                          <p>{headerImageInfo.reason}</p>
                          <div className="flex items-center gap-2">
                            <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-slate-200 hover:border-amber-500 cursor-pointer text-[11px]">
                              <Upload className="w-3 h-3 text-amber-400" />
                              Attach Local Preview Image
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) {
                                    setHeaderMediaUrl(URL.createObjectURL(f));
                                  }
                                }}
                              />
                            </label>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Interpolated Values Table */}
                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h5 className="text-xs font-bold text-slate-200">Interpolated Values Table</h5>
                      {activePlaceholders.length > 0 && (
                        <span className="text-[10px] font-mono text-slate-400">
                          {resolvedRows.length} variable{resolvedRows.length > 1 ? 's' : ''}
                        </span>
                      )}
                    </div>

                    {hasUnmappedOrMissing && (
                      <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-2.5 text-[11px] text-amber-300 flex items-start gap-2">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-400 flex-shrink-0 mt-0.5" />
                        <span>
                          One or more template variables are unmapped or missing resolved values. Update mappings in Step 4 before dispatch.
                        </span>
                      </div>
                    )}

                    {resolvedRows.length === 0 ? (
                      <div className="text-xs text-slate-400 bg-slate-900/60 border border-slate-800/80 rounded-lg p-3">
                        No personalization variables in this template.
                      </div>
                    ) : (
                      <div className="overflow-x-auto border border-slate-800/80 rounded-lg">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-900/90 text-[10px] font-mono uppercase text-slate-400 border-b border-slate-800">
                            <tr>
                              <th className="py-2 px-3">Variable</th>
                              <th className="py-2 px-3">Source Field</th>
                              <th className="py-2 px-3">Resolved Value</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/60">
                            {resolvedRows.map((row) => (
                              <tr
                                key={`${row.componentType}_${row.placeholder}`}
                                className={!row.isMapped || row.isMissingValue ? 'bg-amber-950/20' : ''}
                              >
                                <td className="py-2 px-3 font-mono text-amber-400 whitespace-nowrap">
                                  {row.placeholder}
                                  <span className="ml-1.5 text-[10px] text-slate-500">
                                    ({row.componentType})
                                  </span>
                                </td>
                                <td className="py-2 px-3 text-slate-300">
                                  {row.isMapped ? (
                                    <span>{row.sourceLabel}</span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-amber-400 font-semibold">
                                      <AlertTriangle className="w-3 h-3" />
                                      Unmapped
                                    </span>
                                  )}
                                </td>
                                <td className="py-2 px-3 font-medium">
                                  {row.isMissingValue ? (
                                    <span className="text-red-400 flex items-center gap-1">
                                      <AlertTriangle className="w-3 h-3 flex-shrink-0" />
                                      {row.resolvedValue}
                                    </span>
                                  ) : (
                                    <span className="text-slate-100">
                                      {row.resolvedValue}
                                      {row.usedFallback && (
                                        <span className="ml-1.5 text-[10px] text-slate-400 font-normal">
                                          (fallback)
                                        </span>
                                      )}
                                    </span>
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

                {/* Right Phone Simulator (5 cols) */}
                <div className="lg:col-span-5 flex justify-center">
                  <WhatsAppPhonePreview
                    components={activeTranslation.components}
                    variableMappings={variableMappings}
                    recipientData={activeRecipient}
                    highlightVariables={false}
                    businessName="Naani Projects"
                    senderPhone="+91 94939 43946"
                    headerPreviewUrl={headerMediaUrl || undefined}
                    imageAlt={`${selectedTemplate?.name || 'Template'} header preview`}
                  />
                </div>
              </div>
            </div>
          );
        })()}

        {/* STEP 7: Summary & Validation */}
        {currentStep === 7 && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-6">
            <div className="border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-slate-100">Step 7: Pre-Flight Summary & Validation</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Review all configuration parameters and audience eligibility diagnostics before saving draft. No messages will be dispatched.
              </p>
            </div>

            {/* Validation Alerts */}
            {!validation.isValid ? (
              <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 text-xs text-red-300 space-y-1.5">
                <div className="font-bold flex items-center gap-1.5 text-red-400">
                  <AlertTriangle className="w-4 h-4" />
                  Configuration Validation Failed
                </div>
                <ul className="list-disc list-inside space-y-0.5 pl-1">
                  {validation.errors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4 text-xs text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
                <span>All template variables, language translations, and configuration checks passed validation!</span>
              </div>
            )}

            {validation.warnings.length > 0 && (
              <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 text-xs text-amber-300 space-y-1">
                <div className="font-bold flex items-center gap-1.5 text-amber-400">
                  <Info className="w-4 h-4" />
                  Safety & Compliance Warnings
                </div>
                <ul className="list-disc list-inside space-y-0.5 pl-1">
                  {validation.warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Key Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
                <span className="text-[11px] text-slate-400 block">Campaign Title</span>
                <span className="text-xs font-bold text-slate-100 mt-0.5 block truncate">{name || '—'}</span>
              </div>
              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
                <span className="text-[11px] text-slate-400 block">Template Name</span>
                <span className="text-xs font-bold font-mono text-slate-100 mt-0.5 block truncate">
                  {selectedTemplate?.name || '—'}
                </span>
              </div>
              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
                <span className="text-[11px] text-slate-400 block">Language</span>
                <span className="text-xs font-bold font-mono text-slate-100 mt-0.5 block">
                  {languageCode}
                </span>
              </div>
              <div
                className={`bg-slate-950 p-4 rounded-xl border ${
                  audienceStats.eligibleAudience > 0 ? 'border-emerald-500/30' : 'border-amber-500/40'
                }`}
              >
                <span
                  className={`text-[11px] font-bold block ${
                    audienceStats.eligibleAudience > 0 ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  Final Sendable Audience
                </span>
                <span
                  className={`text-base font-extrabold mt-0.5 block ${
                    audienceStats.eligibleAudience > 0 ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                >
                  {audienceStats.eligibleAudience.toLocaleString()} verified contacts
                </span>
              </div>
            </div>

            {/* Read-Only Audience Eligibility Diagnostics Breakdown */}
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-sky-400" />
                  <h4 className="text-xs font-bold text-slate-100">
                    Audience Eligibility Breakdown (Read-Only Diagnostics)
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => setCurrentStep(5)}
                  className="text-[11px] text-amber-400 hover:text-amber-300 underline text-left sm:text-right"
                >
                  Review Filters in Step 5 →
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="bg-slate-900/70 border border-slate-800 rounded-lg p-2.5">
                  <span className="text-[10px] text-slate-400 block">Total matching contacts</span>
                  <span className="text-sm font-bold text-slate-100 font-mono">
                    {audienceStats.totalContacts.toLocaleString()}
                  </span>
                </div>
                <div className="bg-slate-900/70 border border-emerald-500/20 rounded-lg p-2.5">
                  <span className="text-[10px] text-emerald-400 block">Verified opt-in</span>
                  <span className="text-sm font-bold text-emerald-300 font-mono">
                    {audienceStats.verifiedOptInContacts.toLocaleString()}
                  </span>
                </div>
                <div className="bg-slate-900/70 border border-amber-500/20 rounded-lg p-2.5">
                  <span className="text-[10px] text-amber-400 block">Unverified consent</span>
                  <span className="text-sm font-bold text-amber-300 font-mono">
                    {audienceStats.unverifiedContacts.toLocaleString()}
                  </span>
                </div>
                <div className="bg-slate-900/70 border border-red-500/20 rounded-lg p-2.5">
                  <span className="text-[10px] text-red-400 block">Suppressed</span>
                  <span className="text-sm font-bold text-red-300 font-mono">
                    {audienceStats.suppressedContacts.toLocaleString()}
                  </span>
                </div>
                <div className="bg-slate-900/70 border border-orange-500/20 rounded-lg p-2.5">
                  <span className="text-[10px] text-orange-400 block">Invalid phone</span>
                  <span className="text-sm font-bold text-orange-300 font-mono">
                    {(audienceStats.invalidPhoneContacts || 0).toLocaleString()}
                  </span>
                </div>
                <div className="bg-slate-900/70 border border-slate-800 rounded-lg p-2.5">
                  <span className="text-[10px] text-slate-400 block">Duplicate contacts</span>
                  <span className="text-sm font-bold text-slate-300 font-mono">
                    {audienceStats.duplicateContacts.toLocaleString()}
                  </span>
                </div>
                <div className="bg-slate-900/70 border border-slate-800 rounded-lg p-2.5">
                  <span className="text-[10px] text-slate-400 block">Filter excluded</span>
                  <span className="text-sm font-bold text-slate-300 font-mono">
                    {(audienceStats.filterExcludedContacts || 0).toLocaleString()}
                  </span>
                </div>
                <div className="bg-emerald-950/30 border border-emerald-500/30 rounded-lg p-2.5">
                  <span className="text-[10px] text-emerald-300 font-semibold block">Final eligible audience</span>
                  <span className="text-sm font-extrabold text-emerald-300 font-mono">
                    {audienceStats.eligibleAudience.toLocaleString()}
                  </span>
                </div>
              </div>

              {audienceStats.eligibleAudience === 0 && (
                <div className="bg-amber-950/30 border border-amber-500/30 rounded-lg p-3 text-xs text-amber-200 space-y-1">
                  <div className="font-bold text-amber-300 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Why Eligible Audience Is 0
                  </div>
                  {(audienceStats.totalLoadedContacts ?? audienceStats.totalContacts) === 0 ? (
                    <p>
                      {isLoadingContacts
                        ? 'Loading saved contacts from your CRM Contact Pool...'
                        : 'No saved contacts exist in your CRM Contact Pool yet. Upload your Excel or CSV contact list once in the Contact Imports tab — after that, it stays saved for every future campaign.'}
                    </p>
                  ) : (
                    <ul className="list-disc list-inside space-y-0.5 text-[11px]">
                      {(audienceStats.filterExcludedContacts || 0) > 0 && (
                        <li>
                          <strong>{audienceStats.filterExcludedContacts}</strong> contact(s) excluded by Step 5 audience filters (loaded pool: {audienceStats.totalLoadedContacts}).
                        </li>
                      )}
                      {audienceStats.unverifiedContacts > 0 && (
                        <li>
                          <strong>{audienceStats.unverifiedContacts}</strong> contact(s) lack documented opt-in proof (require mapped <code className="font-mono">consent_status=opted_in</code> + <code className="font-mono">consent_proof</code> / <code className="font-mono">consent_source</code>, or documented Consent Proof Reference at import).
                        </li>
                      )}
                      {audienceStats.suppressedContacts > 0 && (
                        <li>
                          <strong>{audienceStats.suppressedContacts}</strong> contact(s) excluded by opt-out or Global Suppression List.
                        </li>
                      )}
                      {(audienceStats.invalidPhoneContacts || 0) > 0 && (
                        <li>
                          <strong>{audienceStats.invalidPhoneContacts}</strong> contact(s) failed E.164 phone number validation.
                        </li>
                      )}
                      {audienceStats.duplicateContacts > 0 && (
                        <li>
                          <strong>{audienceStats.duplicateContacts}</strong> contact(s) excluded as duplicate phone numbers.
                        </li>
                      )}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Execution Safety & Lifecycle Banner */}
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 text-xs text-slate-400 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div>
                  <span className="font-semibold text-slate-200">Execution &amp; Compliance Guard:</span>{' '}
                  Only Meta-approved templates and explicitly opted-in, non-suppressed contacts can be queued. Backend guards enforce human CRM inbox priority, rate pacing, and explicit confirmation before any live dispatch.
                </div>
                {(!canExecuteCampaign && validation.errors.length === 0) && (
                  <p className="text-amber-300 font-medium">
                    {!isActiveTranslationApproved
                      ? 'Send Now & Schedule require a Meta-approved template. You can still save as draft.'
                      : audienceStats.eligibleAudience <= 0
                      ? '0 eligible verified contacts — Send Now and Schedule are disabled until eligible contacts exist.'
                      : ''}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Navigation Controls Footer */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-900 border border-slate-800 rounded-2xl p-4">
        <Button
          variant="outline"
          size="sm"
          disabled={currentStep === 1}
          onClick={() => setCurrentStep((p) => Math.max(1, p - 1))}
          className="border-slate-700 text-slate-300 hover:bg-slate-800 text-xs flex items-center gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Previous Step
        </Button>

        <div className="flex flex-wrap items-center justify-end gap-2">
          {currentStep < STEPS.length ? (
            <Button
              size="sm"
              onClick={() => setCurrentStep((p) => Math.min(STEPS.length, p + 1))}
              disabled={currentStep === 1 && !name.trim()}
              className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs px-4 py-2 rounded-xl flex items-center gap-1.5"
            >
              Next Step
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          ) : (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={handleSaveDraft}
                disabled={!validation.isValid || isSaving || isExecuting}
                className="border-slate-700 text-slate-200 hover:bg-slate-800 font-semibold text-xs px-4 py-2 rounded-xl flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                Save as Draft
              </Button>
              <Button
                size="sm"
                onClick={() => openExecutionModal('scheduled')}
                disabled={!canExecuteCampaign}
                className="bg-sky-500 hover:bg-sky-600 text-slate-950 font-bold text-xs px-4 py-2 rounded-xl flex items-center gap-1.5 shadow-lg shadow-sky-950/40"
              >
                <Calendar className="w-3.5 h-3.5" />
                Schedule Campaign
              </Button>
              <Button
                size="sm"
                onClick={() => openExecutionModal('send_now')}
                disabled={!canExecuteCampaign}
                className="bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-xs px-5 py-2 rounded-xl flex items-center gap-1.5 shadow-lg shadow-emerald-950/40"
              >
                <Send className="w-3.5 h-3.5" />
                Send Campaign Now
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Gate B Execution Confirmation & Scheduling Modal */}
      <CampaignExecutionModal
        isOpen={executionModalOpen}
        mode={executionModalMode}
        campaignName={name || draftToValidate.name}
        template={selectedTemplate}
        templateStatus={activeTranslation?.status}
        languageCode={languageCode}
        audienceStats={audienceStats}
        previewBodyText={modalPreviewBodyText}
        previewHeaderText={modalPreviewHeaderText}
        previewHeaderImageUrl={
          modalHeaderComp?.format === 'IMAGE' ? headerMediaUrl || modalHeaderComp.exampleUrl || null : null
        }
        isSubmitting={isExecuting}
        executionError={executionError}
        onClose={() => !isExecuting && setExecutionModalOpen(false)}
        onConfirm={handleConfirmExecution}
      />
    </div>
  );
};
